//============================================================================
//Строки списков задач

let monthShort = ["янв", "фев", "мар", "апр", "мая", "июн", "июл", "авг", "сен", "окт", "ноя", "дек"];
let allTasks = [];
let listFolders = [];
let expandedTasks = [];
let listBack = "all";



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


//Дата коротко
function shortDate(text)
{
    let parts = text.split("-");
    let date = new Date(Number(parts[0]), Number(parts[1]) - 1, Number(parts[2]));
    let today = new Date();
    today.setHours(0, 0, 0, 0);
    let days = Math.round((date - today) / (24 * 60 * 60 * 1000));

    let result = date.getDate() + " " + monthShort[date.getMonth()];
    if (days === 0)
    {
        result = "сегодня";
    }
    else if (days === 1)
    {
        result = "завтра";
    }
    else if (date.getFullYear() !== today.getFullYear())
    {
        result = result + " " + date.getFullYear();
    }
    return result;
}


//Дата строкой из времени
function dayString(time)
{
    let date = new Date(time);
    let text = date.getFullYear() + "-" + String(date.getMonth() + 1).padStart(2, "0") + "-" + String(date.getDate()).padStart(2, "0");
    return text;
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


//Дедлайн задачи текстом
function deadlineText(task)
{
    let text = shortDate(task.deadline_date);
    if (task.deadline_time !== null)
    {
        text = text + ", " + task.deadline_time;
    }
    return text;
}


//Дедлайн задачи со словом «до»
function deadlineLabel(task)
{
    let day = shortDate(task.deadline_date);
    if (day !== "сегодня" && day !== "завтра")
    {
        return "до " + deadlineText(task);
    }

    if (task.deadline_time !== null)
    {
        day = day + " до " + task.deadline_time;
    }
    return day;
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

    let children = childrenOf(task.id);
    if (children.length > 0)
    {
        let done = children.filter(function (child)
        {
            return child.is_done;
        });
        parts.push(done.length + " из " + children.length);
    }

    let own = deadlineKey(task);
    let child = nearestChild(task);
    if (own !== null && child !== null && deadlineKey(child) < own)
    {
        parts.push(shortDate(child.deadline_date) + " → " + deadlineText(task));
    }
    else if (own !== null)
    {
        parts.push(deadlineLabel(task));
    }
    else if (child !== null)
    {
        parts.push(deadlineLabel(child));
    }

    if (level === 0 && task.is_done)
    {
        parts.push("закрыта " + shortDate(dayString(doneTime(task))));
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

    if (parts.length > 0)
    {
        let status = document.createElement("span");
        status.className = "meta-status";
        status.textContent = parts.join(" · ");
        line.append(status);
    }

    let meta = document.createElement("span");
    meta.className = "task-meta";
    if (line.childNodes.length > 0)
    {
        meta.append(line);
    }
    return meta;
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
//Запуск

expandedTasks = readSaved("expanded_tasks");
