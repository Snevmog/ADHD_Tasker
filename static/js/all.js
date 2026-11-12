//============================================================================
//Все задачи

let openSections = [];
let week = 7 * 24 * 60 * 60 * 1000;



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
    showList();
}


//Строка перехода в архив
function archiveRow(count)
{
    let row = document.createElement("a");
    row.className = "row archive-row";
    row.href = "/archive.html";

    let title = document.createElement("span");
    title.textContent = "Архив";

    let value = document.createElement("span");
    value.className = "row-value";
    value.textContent = "›";
    if (count > 0)
    {
        value.textContent = count + " ›";
    }

    row.append(title, value);
    return row;
}


//Раздел списка
function taskSection(name, title, tasks, footer)
{
    let section = document.createElement("div");
    if (tasks.length === 0 && footer === null)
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
//Список задач

//Отрисовка всех разделов
async function showList()
{
    await loadList();

    let urgent = [];
    let noDeadline = [];
    let done = [];
    let archived = 0;
    for (let i of allTasks)
    {
        if (i.parent_id !== null)
        {
            continue;
        }

        if (i.is_done && doneTime(i) < Date.now() - week)
        {
            archived = archived + 1;
        }
        else if (i.is_done)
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
        return doneTime(b) - doneTime(a);
    });

    let footer = null;
    if (done.length > 0 || archived > 0)
    {
        footer = archiveRow(archived);
    }

    let box = document.getElementById("task_sections");
    box.replaceChildren(taskSection("urgent", "", urgent, null), taskSection("no_deadline", "Без срока", noDeadline, null), taskSection("done", "Выполненные", done, footer));

    let isEmpty = urgent.length + noDeadline.length + done.length + archived === 0;
    box.hidden = isEmpty;
    document.getElementById("task_empty").hidden = !isEmpty;
}



//============================================================================
//Запуск

listBack = "all";
openSections = readSaved("open_sections");
window.addEventListener("pageshow", showList);
window.addEventListener("datachange", showList);
