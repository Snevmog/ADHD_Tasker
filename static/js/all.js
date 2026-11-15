//============================================================================
//Все задачи

let week = 7 * 24 * 60 * 60 * 1000;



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
        else if (nearestKey(i) !== null)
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
        return compareKeys(nearestKey(a), nearestKey(b)) || b.created_at - a.created_at;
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
toggledSections = readSaved(sectionsKey);
window.addEventListener("pageshow", showList);
window.addEventListener("datachange", showList);
