//============================================================================
//Сегодня

let todayCategories = [];
let todayEmpty = document.getElementById("today_empty");
let doneToggle = document.getElementById("done_toggle");
let showDone = true;
let pressed = null;
let pressTimer = null;
let dragRow = null;
let dragEnded = false;



//Дедлайн для сравнения
function deadlineMoment(task)
{
    if (task.deadline_date === null)
    {
        return null;
    }
    return task.deadline_date + " " + (task.deadline_time || "23:59");
}


//Место задачи в дне
function dayOrder(task)
{
    if (task.day_order === null || task.day_order === undefined)
    {
        return Number.MAX_SAFE_INTEGER;
    }
    return task.day_order;
}


//Сравнение по месту в дне
function compareDayOrder(a, b)
{
    return dayOrder(a) - dayOrder(b);
}


//Раздел с перетаскиванием
function sortableSection(name, title, tasks)
{
    let section = taskSection(name, title, sortDay(tasks, compareDayOrder), null);
    let list = section.querySelector(".list");
    if (list !== null)
    {
        list.classList.add("day-list");
    }
    return section;
}


//Пропущена ли задача
function isMissed(task)
{
    if (task.is_done)
    {
        return false;
    }

    let deadline = deadlineMoment(task);
    let isLate = task.date !== null && task.date < todayString();
    return isLate || (deadline !== null && deadline <= timeKey(Date.now()));
}


//Закрыта ли сегодня
function isClosedToday(task)
{
    return task.is_done && dayString(doneTime(task)) === todayString();
}


//Есть ли задача в плане на день
function inDayPlan(task)
{
    if (task.date === todayString())
    {
        return true;
    }
    if (!isClosedToday(task))
    {
        return false;
    }
    return !listParents(task).some(isClosedToday);
}


//Категория задачи
function taskCategory(task)
{
    let root = task;
    let parents = listParents(task);
    if (parents.length > 0)
    {
        root = parents[parents.length - 1];
    }

    let id = root.category_id || null;
    if (id === null && root.folder_id !== null)
    {
        let folder = listFolders.find(function (item)
        {
            return item.id === root.folder_id;
        });
        if (folder !== undefined)
        {
            id = folder.category_id || null;
        }
    }

    let category = todayCategories.find(function (item)
    {
        return item.id === id;
    });
    return category;
}


//Порядок задач в разделе
function sortDay(tasks, compare)
{
    tasks.sort(function (a, b)
    {
        if (a.is_done !== b.is_done)
        {
            return Number(a.is_done) - Number(b.is_done);
        }
        if (a.is_done)
        {
            return doneTime(a) - doneTime(b);
        }
        return compare(a, b) || a.created_at - b.created_at;
    });
    return tasks;
}


//Порядок пропущенных
function compareMissed(a, b)
{
    let aDeadline = deadlineMoment(a);
    let bDeadline = deadlineMoment(b);
    let now = timeKey(Date.now());
    if (aDeadline !== null && aDeadline > now)
    {
        aDeadline = null;
    }
    if (bDeadline !== null && bDeadline > now)
    {
        bDeadline = null;
    }
    return compareKeys(aDeadline, bDeadline) || compareKeys(a.date, b.date);
}


//Горит ли задача
function isBurning(task)
{
    if (task.is_done || task.deadline_date === null || task.date === todayString() || isMissed(task))
    {
        return false;
    }
    return taskHeat(task, listParents(task)) !== null;
}


//Горящие задачи
function burningTasks()
{
    let burning = allTasks.filter(isBurning);
    let ids = burning.map(function (task)
    {
        return task.id;
    });

    burning = burning.filter(function (task)
    {
        return !listParents(task).some(function (parent)
        {
            return ids.includes(parent.id);
        });
    });
    burning.sort(function (a, b)
    {
        return compareKeys(nearestKey(a), nearestKey(b)) || a.created_at - b.created_at;
    });
    return burning;
}


//Показ выполненных
function toggleDone()
{
    showDone = !showDone;
    try
    {
        localStorage.setItem("today_show_done", String(showDone));
    }
    catch (error)
    {
    }
    showList();
}


//Линия перед планом на день
function dayDivider()
{
    let line = document.createElement("div");
    line.className = "day-divider";
    let text = document.createElement("span");
    text.textContent = "План на день";
    line.append(text);
    return line;
}



//============================================================================
//Список дня

//Отрисовка страницы
async function showList()
{
    await loadList();
    todayCategories = await getCategories();

    let today = todayString();
    let missed = [];
    let timed = [];
    let byCategory = new Map();
    let noCategory = [];
    let doneCount = 0;
    for (let i of allTasks)
    {
        if (isMissed(i))
        {
            missed.push(i);
            continue;
        }
        if (!inDayPlan(i))
        {
            continue;
        }
        if (i.is_done)
        {
            doneCount = doneCount + 1;
            if (!showDone)
            {
                continue;
            }
        }

        if (i.date === today && i.time_start !== null)
        {
            timed.push(i);
        }
        else
        {
            let category = taskCategory(i);
            if (category === undefined)
            {
                noCategory.push(i);
            }
            else
            {
                if (!byCategory.has(category.id))
                {
                    byCategory.set(category.id, []);
                }
                byCategory.get(category.id).push(i);
            }
        }
    }

    sortDay(missed, compareMissed);
    timed.sort(function (a, b)
    {
        return compareKeys(a.time_start, b.time_start) || a.created_at - b.created_at;
    });

    let burning = burningTasks();

    let box = document.getElementById("today_sections");
    box.replaceChildren(taskSection("missed", "Пропущено", missed, null), taskSection("burning", "Горит", burning, null));
    if (missed.length + burning.length > 0)
    {
        box.append(dayDivider());
    }

    box.append(taskSection("time", "По времени", timed, null));
    let dayCount = timed.length + noCategory.length;
    for (let i of todayCategories)
    {
        let tasks = byCategory.get(i.id) || [];
        box.append(sortableSection("category_" + i.id, i.name, tasks));
        dayCount = dayCount + tasks.length;
    }
    box.append(sortableSection("no_category", "Без категории", noCategory));

    todayEmpty.hidden = dayCount > 0;
    todayEmpty.textContent = "На сегодня задач нет – нажмите +, чтобы добавить";
    if (doneCount > 0 && !showDone)
    {
        todayEmpty.textContent = "Всё на сегодня сделано";
    }
    doneToggle.hidden = doneCount === 0;
    doneToggle.textContent = "Показать выполненные";
    if (showDone)
    {
        doneToggle.textContent = "Скрыть выполненные";
    }
    box.append(todayEmpty, doneToggle);
}



//============================================================================
//Порядок задач дня

//Задача вместе с раскрытыми подзадачами
function rowGroup(row)
{
    let group = [row];
    let next = row.nextElementSibling;
    while (next !== null && !next.classList.contains("task-level-0"))
    {
        group.push(next);
        next = next.nextElementSibling;
    }
    return group;
}


//Открытые задачи раздела
function openRows(list)
{
    return [...list.querySelectorAll(":scope > .task-level-0:not(.task-done)")];
}


//Нажатие на строку
function pressRow(event)
{
    dragEnded = false;
    let row = event.target.closest(".day-list > .task-level-0:not(.task-done)");
    if (row === null || event.target.closest("button") !== null || event.button > 0)
    {
        return;
    }

    pressed = { x: event.clientX, y: event.clientY, row: row, isTouch: event.pointerType !== "mouse" };
    if (pressed.isTouch)
    {
        pressTimer = setTimeout(startDrag, 400);
    }
}


//Сдвиг задачи с подзадачами
function shiftGroup(group, offset)
{
    for (let i of group.rows)
    {
        i.style.transform = "";
        if (offset !== 0)
        {
            i.style.transform = "translateY(" + offset + "px)";
        }
    }
}


//Начало перетаскивания
function startDrag()
{
    let list = pressed.row.parentElement;
    let groups = openRows(list).map(function (row)
    {
        let rows = rowGroup(row);
        let top = rows[0].getBoundingClientRect().top + window.scrollY;
        let bottom = rows[rows.length - 1].getBoundingClientRect().bottom + window.scrollY;
        return { rows: rows, top: top, height: bottom - top };
    });
    let index = groups.findIndex(function (group)
    {
        return group.rows[0] === pressed.row;
    });

    dragRow = { list: list, groups: groups, index: index, target: index, startY: pressed.y + window.scrollY };
    for (let i of groups)
    {
        for (let j of i.rows)
        {
            j.classList.add("row-shifting");
        }
    }
    for (let i of groups[index].rows)
    {
        i.classList.add("row-dragging");
    }
    if (navigator.vibrate)
    {
        navigator.vibrate(15);
    }
}


//Сброс нажатия
function cancelPress()
{
    clearTimeout(pressTimer);
    pressed = null;
}


//Движение с нажатием
function moveRow(event)
{
    if (pressed === null)
    {
        return;
    }

    if (dragRow === null)
    {
        let distance = Math.abs(event.clientX - pressed.x) + Math.abs(event.clientY - pressed.y);
        if (pressed.isTouch && distance > 8)
        {
            cancelPress();
        }
        else if (!pressed.isTouch && distance > 6)
        {
            startDrag();
        }
        return;
    }

    let groups = dragRow.groups;
    let moving = groups[dragRow.index];
    let first = groups[0].top;
    let last = groups[groups.length - 1].top + groups[groups.length - 1].height;
    let offset = event.clientY + window.scrollY - dragRow.startY;
    offset = Math.max(first - moving.top - 1, Math.min(last - moving.top - moving.height + 1, offset));

    let center = moving.top + moving.height / 2 + offset;
    dragRow.target = groups.filter(function (group, index)
    {
        return index !== dragRow.index && group.top + group.height / 2 < center;
    }).length;

    for (let i = 0; i < groups.length; i++)
    {
        let shift = 0;
        if (i === dragRow.index)
        {
            shift = offset;
        }
        else if (i > dragRow.index && i <= dragRow.target)
        {
            shift = -moving.height;
        }
        else if (i < dragRow.index && i >= dragRow.target)
        {
            shift = moving.height;
        }
        shiftGroup(groups[i], shift);
    }
}


//Конец перетаскивания
async function dropRow()
{
    clearTimeout(pressTimer);
    pressed = null;
    if (dragRow === null)
    {
        return;
    }

    let groups = dragRow.groups;
    let order = groups.filter(function (group, index)
    {
        return index !== dragRow.index;
    });
    order.splice(dragRow.target, 0, groups[dragRow.index]);

    let next = groups[groups.length - 1].rows[groups[groups.length - 1].rows.length - 1].nextElementSibling;
    for (let i of order)
    {
        for (let j of i.rows)
        {
            j.classList.remove("row-shifting", "row-dragging");
            j.style.transform = "";
            dragRow.list.insertBefore(j, next);
        }
    }
    dragRow = null;
    dragEnded = true;

    for (let i = 0; i < order.length; i++)
    {
        let id = order[i].rows[0].dataset.id;
        let task = allTasks.find(function (item)
        {
            return item.id === id;
        });
        if (task !== undefined && task.day_order !== i + 1)
        {
            await updateTask(task.id, { day_order: i + 1 });
        }
    }
    await showList();
}


//Отмена перетаскивания
function cancelDrag()
{
    cancelPress();
    if (dragRow !== null)
    {
        dragRow = null;
        showList();
    }
}



//============================================================================
//Запуск

listBack = "today";
sectionsKey = "today_closed";
sectionsOpen = true;
toggledSections = readSaved(sectionsKey);
try
{
    showDone = localStorage.getItem("today_show_done") !== "false";
}
catch (error)
{
}
doneToggle.addEventListener("click", toggleDone);

let todaySections = document.getElementById("today_sections");
todaySections.addEventListener("pointerdown", pressRow);
todaySections.addEventListener("dragstart", function (event)
{
    event.preventDefault();
});
todaySections.addEventListener("contextmenu", function (event)
{
    if (pressed !== null || dragRow !== null)
    {
        event.preventDefault();
    }
});
todaySections.addEventListener("click", function (event)
{
    if (dragEnded)
    {
        event.preventDefault();
        event.stopPropagation();
        dragEnded = false;
    }
}, true);
document.addEventListener("pointermove", moveRow);
document.addEventListener("pointerup", dropRow);
document.addEventListener("pointercancel", cancelDrag);
document.addEventListener("touchmove", function (event)
{
    if (dragRow !== null)
    {
        event.preventDefault();
    }
}, { passive: false });
window.addEventListener("pageshow", showList);
window.addEventListener("datachange", showList);
