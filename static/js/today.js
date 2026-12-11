//============================================================================
//Сегодня

let todayCategories = [];
let todayEmpty = document.getElementById("today_empty");
let doneToggle = document.getElementById("done_toggle");
let showDone = true;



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
        list.classList.add("sort-list");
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
    let isLate = task.date !== null && task.date < todayString() && !task.is_busy;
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
    if (task.date === todayString() || busyOn(task, todayString()))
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


//Задачи без времени под сеткой
function untimedList(tasks)
{
    let section = document.createElement("div");
    if (tasks.length === 0)
    {
        return section;
    }

    let label = document.createElement("div");
    label.className = "cal-label";
    label.textContent = "Без времени";
    let list = document.createElement("div");
    list.className = "list";
    for (let i of tasks)
    {
        list.append(...taskRows(i, 0));
    }
    section.append(label, list);
    return section;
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
    shownDay = todayString();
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

    let dayCount = timed.length + noCategory.length;
    if (dayView === "grid")
    {
        let untimed = [];
        for (let i of todayCategories)
        {
            untimed = untimed.concat(sortDay(byCategory.get(i.id) || [], compareDayOrder));
        }
        untimed = untimed.concat(sortDay(noCategory, compareDayOrder));
        untimed.sort(function (a, b)
        {
            return Number(busyAllDay(b)) - Number(busyAllDay(a));
        });
        dayCount = timed.length + untimed.length;
        let days = await getDays();
        box.append(boundsRow(days, today), dayGrid(timed, today, dayBounds(days, today)), untimedList(untimed));
    }
    else
    {
        box.append(taskSection("time", "По времени", timed, null));
        for (let i of todayCategories)
        {
            let tasks = byCategory.get(i.id) || [];
            box.append(sortableSection("category_" + i.id, i.name, tasks));
            dayCount = dayCount + tasks.length;
        }
        box.append(sortableSection("no_category", "Без категории", noCategory));
    }
    showViewTabs();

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
//Запуск

listBack = "today";
sectionsKey = "today_closed";
toggledSections = readSaved(sectionsKey);
try
{
    showDone = localStorage.getItem("today_show_done") !== "false";
}
catch (error)
{
}
doneToggle.addEventListener("click", toggleDone);
startViewTabs();
saveOrder = saveTaskOrder;
redraw = showList;
startSorting(document.getElementById("today_sections"));
window.addEventListener("pageshow", showList);
window.addEventListener("datachange", showList);
