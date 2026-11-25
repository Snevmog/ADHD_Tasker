//============================================================================
//Строки списков задач

let allTasks = [];
let listFolders = [];
let expandedTasks = [];
let listBack = "all";
let shownDay = null;
let toggledSections = [];
let sectionsKey = "open_sections";
let sectionsClosed = [];
let chosenFolders = [];
let filterKey = "chosen_folders";
let checkIcon = '<svg width="16" height="16" viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M3.5 8.5 6.5 11.5 12.5 4.5"></path></svg>';



//Сохранённое на устройстве
function readSaved(name)
{
    try
    {
        let saved = JSON.parse(localStorage.getItem(name));
        if (Array.isArray(saved))
        {
            return saved;
        }
    }
    catch (error)
    {
    }
    return [];
}


//Сохранение на устройстве
function writeSaved(name, value)
{
    try
    {
        localStorage.setItem(name, JSON.stringify(value));
    }
    catch (error)
    {
    }
}


//Загрузка задач и папок
async function loadList()
{
    allTasks = await getTasks();
    listFolders = await getFolders();
}


//Когда задача закрыта
function doneTime(task)
{
    let time = task.done_at || task.updated_at || task.created_at;
    return time;
}


//Дедлайн задачи для сравнения
function deadlineKey(task)
{
    if (task.deadline_date === null || task.is_done)
    {
        return null;
    }

    let key = task.deadline_date + " " + (task.deadline_time || "23:59");
    return key;
}


//Сравнение дедлайнов
function compareKeys(a, b)
{
    if (a === b)
    {
        return 0;
    }
    if (a === null)
    {
        return 1;
    }
    if (b === null)
    {
        return -1;
    }
    if (a < b)
    {
        return -1;
    }
    return 1;
}


//Подзадачи по срочности
function childrenOf(id)
{
    let children = allTasks.filter(function (task)
    {
        return task.parent_id === id;
    });

    children.sort(function (a, b)
    {
        if (a.is_done !== b.is_done)
        {
            return Number(a.is_done) - Number(b.is_done);
        }
        return compareKeys(nearestKey(a), nearestKey(b)) || a.created_at - b.created_at;
    });
    return children;
}


//Подзадача с ближайшим открытым дедлайном
function nearestChild(task)
{
    let nearest = null;
    for (let i of childrenOf(task.id))
    {
        for (let j of [i, nearestChild(i)])
        {
            if (j !== null && deadlineKey(j) !== null && (nearest === null || deadlineKey(j) < deadlineKey(nearest)))
            {
                nearest = j;
            }
        }
    }
    return nearest;
}


//Ближайший дедлайн задачи вместе с подзадачами
function nearestKey(task)
{
    let key = deadlineKey(task);
    let child = nearestChild(task);
    if (child !== null && (key === null || deadlineKey(child) < key))
    {
        key = deadlineKey(child);
    }
    return key;
}



//============================================================================
//Строки

//Папка с кружком цвета
function folderLabel(folder)
{
    let label = document.createElement("span");
    label.className = "folder-name";

    let dot = document.createElement("span");
    dot.className = "folder-dot";
    dot.style.background = folder.color;

    label.append(dot, folder.name);
    return label;
}


//Дни занятости текстом
function busyDays(task)
{
    let first = task.date.split("-");
    let last = task.busy_until.split("-");
    let text = Number(first[2]) + "–" + Number(last[2]) + " " + monthShort[Number(last[1]) - 1];
    if (first[1] !== last[1])
    {
        text = Number(first[2]) + " " + monthShort[Number(first[1]) - 1] + " – " + Number(last[2]) + " " + monthShort[Number(last[1]) - 1];
    }
    return text;
}


//Вторая строка задачи
function taskMeta(task, level)
{
    let parts = [];

    if (level === 0 && task.parent_id !== null)
    {
        let parent = allTasks.find(function (item)
        {
            return item.id === task.parent_id;
        });
        if (parent !== undefined)
        {
            parts.push(metaPart("parent", "в задаче «" + parent.title + "»"));
        }
    }

    let manyDays = busyAllDay(task) && task.busy_until !== null && task.busy_until !== undefined && task.busy_until > task.date;
    if (manyDays)
    {
        parts.push(metaPart("date", busyDays(task)));
    }
    else if (busyAllDay(task) && task.date === shownDay)
    {
        parts.push(metaPart("date", "весь день"));
    }
    else if (!task.is_done && task.date !== null && task.date >= todayString() && listBack !== "today" && task.date !== shownDay)
    {
        parts.push(metaPart("date", "на " + shortDate(task.date)));
    }

    if (!task.is_done && task.date !== null && task.date < todayString() && !manyDays)
    {
        let day = shortDate(task.date);
        if (day === "вчера")
        {
            parts.push(metaPart("date", "была вчера"));
        }
        else
        {
            parts.push(metaPart("date", "была на " + day));
        }
    }

    if (isRepeating(task) && !task.is_done)
    {
        parts.push(metaPart("repeat", repeatText(task.repeat_unit, task.repeat_every, task.repeat_days)));
    }

    let children = childrenOf(task.id);
    if (children.length > 0)
    {
        let done = children.filter(function (child)
        {
            return child.is_done;
        });
        parts.push(metaPart("count", done.length + " из " + children.length));
    }

    let items = checklistItems(task);
    if (items.length > 0)
    {
        let checked = items.filter(function (item)
        {
            return item.done;
        });
        parts.push(metaPart("list", checked.length + " из " + items.length));
    }

    let own = deadlineKey(task);
    let child = nearestChild(task);
    if (own !== null && child !== null && deadlineKey(child) < own)
    {
        parts.push(metaPart("deadline", shortDate(child.deadline_date) + " → " + deadlineText(task)));
    }
    else if (own !== null && listBack === "calendar" && task.deadline_date === shownDay)
    {
        if (task.deadline_time !== null)
        {
            parts.push(metaPart("deadline", "до " + task.deadline_time));
        }
    }
    else if (own !== null)
    {
        parts.push(metaPart("deadline", deadlineLabel(task)));
    }
    else if (child !== null)
    {
        parts.push(metaPart("deadline", deadlineLabel(child)));
    }

    if (level === 0 && task.is_done && listBack !== "today" && listBack !== "calendar")
    {
        parts.push(metaPart("done", "закрыта " + shortDate(dayString(doneTime(task)))));
    }

    let line = document.createElement("span");
    line.className = "meta-line";

    if (level === 0 && task.folder_id !== null)
    {
        let folder = listFolders.find(function (item)
        {
            return item.id === task.folder_id;
        });
        if (folder !== undefined)
        {
            let part = metaPart("folder", folder.name);
            part.querySelector("svg").style.color = folder.color;
            line.append(part);
        }
    }

    line.append(...parts);

    let meta = document.createElement("span");
    meta.className = "task-meta";
    if (line.childNodes.length > 0)
    {
        meta.append(line);
    }
    return meta;
}


//Задачи выше в списке
function listParents(task)
{
    let parents = [];
    let parent = task;
    while (parent.parent_id !== null)
    {
        parent = allTasks.find(function (item)
        {
            return item.id === parent.parent_id;
        });
        if (parent === undefined)
        {
            break;
        }
        parents.push(parent);
    }
    return parents;
}


//Насколько горит строка
function rowHeat(task)
{
    if (task.is_done)
    {
        return null;
    }

    let heat = taskHeat(task, listParents(task));
    for (let i of childrenOf(task.id))
    {
        let childHeat = rowHeat(i);
        if (childHeat !== null && (heat === null || childHeat > heat))
        {
            heat = childHeat;
        }
    }
    return heat;
}


//Стрелка раскрытия
function expandArrow()
{
    let arrow = '<svg width="16" height="16" viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M4 6l4 4 4-4"></path></svg>';
    return arrow;
}


//Строка задачи с раскрытыми подзадачами
function taskRows(task, level)
{
    let row = document.createElement("div");
    row.className = "row task-row list-row task-level-" + level;
    row.dataset.id = task.id;
    row.classList.toggle("task-done", task.is_done);
    row.classList.toggle("busy-row", task.is_busy === true && !task.is_done);

    let heat = rowHeat(task);
    if (heat !== null)
    {
        row.classList.add("task-heat");
        row.style.setProperty("--heat", heat + "%");
    }

    let check = document.createElement("button");
    check.type = "button";
    check.className = "task-check";
    check.setAttribute("aria-label", "Выполнено");
    check.addEventListener("click", async function ()
    {
        if (task.repeatOn !== undefined)
        {
            await closeRepeat(allTasks.find(function (item)
            {
                return item.id === task.id;
            }), task.repeatOn);
        }
        else
        {
            await setTaskDone(task.id, !task.is_done);
        }
        await showList();
    });

    let link = document.createElement("a");
    link.className = "list-link";
    link.href = "/task.html?back=" + listBack + "&id=" + encodeURIComponent(task.id);

    let title = document.createElement("span");
    title.className = "task-title";
    let mark = document.createElement("span");
    mark.className = "strike-mark";
    title.append(mark, task.title);

    let meta = taskMeta(task, level);
    link.append(title);
    if (meta.childNodes.length > 0)
    {
        link.append(meta);
    }
    row.append(check, link);

    if (level === 0 && task.date === shownDay && task.time_start !== null)
    {
        let time = document.createElement("span");
        time.className = "time-column";
        let start = document.createElement("span");
        start.className = "time-start";
        start.textContent = task.time_start;
        time.append(start);
        if (task.time_end !== null)
        {
            let end = document.createElement("span");
            end.className = "time-end";
            end.textContent = "до " + task.time_end;
            time.append(end);
        }
        row.insertBefore(time, link);
    }

    let rows = [row];
    let children = childrenOf(task.id);
    if (children.length > 0)
    {
        let expanded = expandedTasks.includes(task.id);
        let button = document.createElement("button");
        button.type = "button";
        button.className = "expand-button";
        button.classList.toggle("expand-open", expanded);
        button.setAttribute("aria-label", "Подзадачи");
        button.setAttribute("aria-expanded", String(expanded));
        button.innerHTML = expandArrow();
        button.addEventListener("click", function ()
        {
            toggleExpanded(task.id);
        });
        row.append(button);

        if (expanded)
        {
            for (let i of children)
            {
                rows.push(...taskRows(i, level + 1));
            }
        }
    }

    return rows;
}


//Раскрытие подзадач
function toggleExpanded(id)
{
    if (expandedTasks.includes(id))
    {
        expandedTasks = expandedTasks.filter(function (item)
        {
            return item !== id;
        });
    }
    else
    {
        expandedTasks.push(id);
    }

    writeSaved("expanded_tasks", expandedTasks);
    showList();
}



//============================================================================
//Разделы

//Раскрытие раздела
function toggleSection(name)
{
    if (toggledSections.includes(name))
    {
        toggledSections = toggledSections.filter(function (item)
        {
            return item !== name;
        });
    }
    else
    {
        toggledSections.push(name);
    }

    writeSaved(sectionsKey, toggledSections);
    showList();
}


//Раздел списка
function taskSection(name, title, tasks, footer)
{
    let section = document.createElement("div");
    if (tasks.length === 0 && footer === null)
    {
        return section;
    }

    let isOpen = title === "" || toggledSections.includes(name) === sectionsClosed.includes(name);
    if (title !== "")
    {
        let header = document.createElement("button");
        header.type = "button";
        header.className = "section-toggle";
        header.classList.toggle("expand-open", isOpen);
        header.setAttribute("aria-expanded", String(isOpen));

        let nameText = document.createElement("span");
        nameText.className = "section-name";
        nameText.textContent = title;

        let count = document.createElement("span");
        count.className = "section-count";
        if (tasks.length > 0)
        {
            count.textContent = tasks.length;
        }

        header.append(nameText, count);
        header.insertAdjacentHTML("beforeend", expandArrow());
        header.addEventListener("click", function ()
        {
            toggleSection(name);
        });
        section.append(header);
    }

    if (isOpen)
    {
        let list = document.createElement("div");
        list.className = "list";
        for (let i of tasks)
        {
            list.append(...taskRows(i, 0));
        }
        if (footer !== null)
        {
            list.append(footer);
        }
        section.append(list);
    }

    return section;
}



//============================================================================
//Фильтр по папкам

//Подходит ли задача под фильтр
function folderFits(task)
{
    return chosenFolders.length === 0 || chosenFolders.includes(task.folder_id || "none");
}


//Кнопка фильтра
function showFolderButton()
{
    let button = document.getElementById("folder_filter");
    chosenFolders = chosenFolders.filter(function (id)
    {
        return id === "none" || listFolders.some(function (folder)
        {
            return folder.id === id;
        });
    });

    button.replaceChildren();
    button.classList.toggle("chip-selected", chosenFolders.length > 0);
    let names = [];
    for (let i of listFolders)
    {
        if (chosenFolders.includes(i.id))
        {
            if (names.length < 3)
            {
                let dot = document.createElement("span");
                dot.className = "folder-dot";
                dot.style.background = i.color;
                button.append(dot);
            }
            names.push(i.name);
        }
    }
    if (chosenFolders.includes("none"))
    {
        names.push("Без папки");
    }

    let text = document.createElement("span");
    text.className = "folder-pick-text";
    text.textContent = names.join(", ") || "Все папки";
    if (names.length > 2)
    {
        text.textContent = names.length + " " + wordForm(names.length, "папка", "папки", "папок");
    }
    button.append(text);
    button.insertAdjacentHTML("beforeend", expandArrow());
}


//Список папок в окне фильтра
function showFilterList()
{
    let list = document.getElementById("filter_list");
    list.replaceChildren();

    let options = listFolders.map(function (folder)
    {
        return { id: folder.id, label: folderLabel(folder) };
    });
    let none = document.createElement("span");
    none.className = "folder-name";
    none.textContent = "Без папки";
    options.push({ id: "none", label: none });

    for (let i of options)
    {
        let row = document.createElement("button");
        row.type = "button";
        row.className = "row row-button filter-row";
        row.setAttribute("aria-pressed", String(chosenFolders.includes(i.id)));

        let mark = document.createElement("span");
        mark.className = "filter-check";
        if (chosenFolders.includes(i.id))
        {
            mark.innerHTML = checkIcon;
        }

        row.append(i.label, mark);
        row.addEventListener("click", function ()
        {
            chooseFilterFolder(i.id);
        });
        list.append(row);
    }
}


//Выбор папки в фильтре
function chooseFilterFolder(id)
{
    if (chosenFolders.includes(id))
    {
        chosenFolders = chosenFolders.filter(function (item)
        {
            return item !== id;
        });
    }
    else
    {
        chosenFolders.push(id);
    }

    writeSaved(filterKey, chosenFolders);
    showFilterList();
    showList();
}


//Сброс фильтра
function resetFilter()
{
    chosenFolders = [];
    writeSaved(filterKey, chosenFolders);
    showFilterList();
    showList();
}


//Открытие и закрытие окна фильтра
function toggleFilterSheet(isOpen)
{
    if (isOpen)
    {
        showFilterList();
    }
    document.getElementById("filter_sheet").hidden = !isOpen;
}


//Запуск фильтра
function startFolderFilter()
{
    document.getElementById("folder_filter").addEventListener("click", function ()
    {
        toggleFilterSheet(true);
    });
    document.getElementById("filter_done").addEventListener("click", function ()
    {
        toggleFilterSheet(false);
    });
    document.getElementById("filter_reset").addEventListener("click", resetFilter);
    document.getElementById("filter_sheet").addEventListener("click", function (event)
    {
        if (event.target.id === "filter_sheet")
        {
            toggleFilterSheet(false);
        }
    });
    document.addEventListener("keydown", function (event)
    {
        if (event.key === "Escape")
        {
            toggleFilterSheet(false);
        }
    });
}



//============================================================================
//Запуск

expandedTasks = readSaved("expanded_tasks");
