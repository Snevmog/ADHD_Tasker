//============================================================================
//Все задачи

let monthShort = ["янв", "фев", "мар", "апр", "мая", "июн", "июл", "авг", "сен", "окт", "ноя", "дек"];
let allTasks = [];
let listFolders = [];
let expandedTasks = [];
let openSections = [];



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
//Строки списка

//Вторая строка задачи
function taskMeta(task, level)
{
    let parts = [];

    if (level === 0 && task.folder_id !== null)
    {
        let folder = listFolders.find(function (item)
        {
            return item.id === task.folder_id;
        });
        if (folder !== undefined)
        {
            let part = document.createElement("span");
            part.className = "folder-name";
            let dot = document.createElement("span");
            dot.className = "folder-dot";
            dot.style.background = folder.color;
            part.append(dot, folder.name);
            parts.push(part);
        }
    }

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

    let meta = document.createElement("span");
    meta.className = "task-meta";
    for (let i = 0; i < parts.length; i++)
    {
        if (i > 0)
        {
            meta.append(" · ");
        }
        meta.append(parts[i]);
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
    row.className = "row task-row task-level-" + level;
    row.classList.toggle("task-done", task.is_done);

    let check = document.createElement("button");
    check.type = "button";
    check.className = "task-check";
    check.setAttribute("aria-label", "Выполнено");
    check.addEventListener("click", async function ()
    {
        await updateTask(task.id, { is_done: !task.is_done });
        await showTasks();
    });

    let link = document.createElement("a");
    link.className = "list-link";
    link.href = "/task.html?back=all&id=" + encodeURIComponent(task.id);

    let title = document.createElement("span");
    title.className = "task-title";
    title.textContent = task.title;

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
    showTasks();
}


//Раскрытие раздела
function toggleSection(name)
{
    if (openSections.includes(name))
    {
        openSections = openSections.filter(function (item)
        {
            return item !== name;
        });
    }
    else
    {
        openSections.push(name);
    }

    writeSaved("open_sections", openSections);
    showTasks();
}


//Раздел списка
function taskSection(name, title, tasks)
{
    let section = document.createElement("div");
    if (tasks.length === 0)
    {
        return section;
    }

    let isOpen = title === "" || openSections.includes(name);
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
        count.textContent = tasks.length;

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
        section.append(list);
    }

    return section;
}



//============================================================================
//Список задач

//Отрисовка всех разделов
async function showTasks()
{
    allTasks = await getTasks();
    listFolders = await getFolders();

    let urgent = [];
    let noDeadline = [];
    let done = [];
    for (let i of allTasks)
    {
        if (i.parent_id !== null)
        {
            continue;
        }

        if (i.is_done)
        {
            done.push(i);
        }
        else if (nearestKey(i) !== null || i.is_important)
        {
            urgent.push(i);
        }
        else if (i.date === null)
        {
            noDeadline.push(i);
        }
    }

    urgent.sort(function (a, b)
    {
        return compareKeys(nearestKey(a), nearestKey(b)) || Number(b.is_important) - Number(a.is_important) || b.created_at - a.created_at;
    });
    noDeadline.sort(function (a, b)
    {
        return b.created_at - a.created_at;
    });
    done.sort(function (a, b)
    {
        return (b.updated_at || 0) - (a.updated_at || 0);
    });

    let box = document.getElementById("task_sections");
    box.replaceChildren(taskSection("urgent", "", urgent), taskSection("no_deadline", "Без срока", noDeadline), taskSection("done", "Выполненные", done));

    let isEmpty = urgent.length + noDeadline.length + done.length === 0;
    box.hidden = isEmpty;
    document.getElementById("task_empty").hidden = !isEmpty;
}



//============================================================================
//Запуск

expandedTasks = readSaved("expanded_tasks");
openSections = readSaved("open_sections");
window.addEventListener("pageshow", showTasks);
