//============================================================================
//Архив

let monthTitles = ["Январь", "Февраль", "Март", "Апрель", "Май", "Июнь", "Июль", "Август", "Сентябрь", "Октябрь", "Ноябрь", "Декабрь"];
let archiveWeek = 7 * 24 * 60 * 60 * 1000;
let chosenFolders = [];



//Название месяца для группы
function monthTitle(time)
{
    let date = new Date(time);
    let title = monthTitles[date.getMonth()];
    if (date.getFullYear() !== new Date().getFullYear())
    {
        title = title + " " + date.getFullYear();
    }
    return title;
}


//Есть ли слово в задаче или её подзадачах
function hasText(task, text)
{
    if (task.title.toLowerCase().includes(text))
    {
        return true;
    }

    let found = childrenOf(task.id).some(function (child)
    {
        return hasText(child, text);
    });
    return found;
}


//Кнопки папок для фильтра
function showFolderFilter()
{
    let box = document.getElementById("archive_folders");
    box.replaceChildren();
    box.hidden = listFolders.length === 0;

    for (let i of listFolders)
    {
        let chip = document.createElement("button");
        chip.type = "button";
        chip.className = "chip folder-chip";
        chip.classList.toggle("chip-selected", chosenFolders.includes(i.id));
        chip.append(folderLabel(i));
        chip.addEventListener("click", function ()
        {
            chooseFilterFolder(i.id);
        });
        box.append(chip);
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

    showList();
}


//Отрисовка архива
async function showList()
{
    await loadList();
    showFolderFilter();

    let text = document.getElementById("archive_search").value.trim().toLowerCase();
    let archived = allTasks.filter(function (task)
    {
        return task.parent_id === null && task.is_done && doneTime(task) < Date.now() - archiveWeek;
    });
    let shown = archived.filter(function (task)
    {
        let folderFits = chosenFolders.length === 0 || chosenFolders.includes(task.folder_id);
        return folderFits && (text === "" || hasText(task, text));
    });
    shown.sort(function (a, b)
    {
        return doneTime(b) - doneTime(a);
    });

    let box = document.getElementById("archive_list");
    box.replaceChildren();
    let list = null;
    let lastTitle = "";
    for (let i of shown)
    {
        let title = monthTitle(doneTime(i));
        if (title !== lastTitle)
        {
            let header = document.createElement("div");
            header.className = "section-title";
            header.textContent = title;
            list = document.createElement("div");
            list.className = "list";
            box.append(header, list);
            lastTitle = title;
        }
        list.append(...taskRows(i, 0));
    }

    let empty = document.getElementById("archive_empty");
    empty.hidden = shown.length > 0;
    empty.textContent = "Ничего не нашлось";
    if (archived.length === 0)
    {
        empty.textContent = "В архиве пока пусто – здесь будут задачи, закрытые больше недели назад";
    }
}



//============================================================================
//Запуск

listBack = "archive";
document.getElementById("archive_search").addEventListener("input", showList);
window.addEventListener("pageshow", showList);
window.addEventListener("datachange", showList);
