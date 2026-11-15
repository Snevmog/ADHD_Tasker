//============================================================================
//Строки списков задач

let allTasks = [];
let listFolders = [];
let expandedTasks = [];
let listBack = "all";
let toggledSections = [];
let sectionsKey = "open_sections";
let sectionsOpen = false;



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


//Сравнение дедлайнов, без дедлайна ниже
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

    if (!task.is_done && task.date !== null && task.date < todayString())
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

    let children = childrenOf(task.id);
    if (children.length > 0)
    {
        let done = children.filter(function (child)
        {
            return child.is_done;
        });
        parts.push(metaPart("count", done.length + " из " + children.length));
    }

    let own = deadlineKey(task);
    let child = nearestChild(task);
    if (own !== null && child !== null && deadlineKey(child) < own)
    {
        parts.push(metaPart("deadline", shortDate(child.deadline_date) + " → " + deadlineText(task)));
    }
    else if (own !== null)
    {
        parts.push(metaPart("deadline", deadlineLabel(task)));
    }
    else if (child !== null)
    {
        parts.push(metaPart("deadline", deadlineLabel(child)));
    }

    if (level === 0 && task.is_done && listBack !== "today")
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
            line.append(folderLabel(folder));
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


//Насколько горит строка вместе с подзадачами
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
    row.classList.toggle("task-done", task.is_done);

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
        await setTaskDone(task.id, !task.is_done);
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

    if (listBack === "today" && level === 0 && task.date === todayString() && task.time_start !== null)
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

    let isOpen = title === "" || toggledSections.includes(name) !== sectionsOpen;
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
//Запуск

expandedTasks = readSaved("expanded_tasks");
