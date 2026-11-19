//============================================================================
//Архив

let monthTitles = ["Январь", "Февраль", "Март", "Апрель", "Май", "Июнь", "Июль", "Август", "Сентябрь", "Октябрь", "Ноябрь", "Декабрь"];
let dayLength = 24 * 60 * 60 * 1000;
let dateFrom = "";
let dateTo = "";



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


//Группа закрытой задачи
function archiveGroup(task)
{
    let time = doneTime(task);
    let age = Date.now() - time;
    if (dateFrom === "" && dateTo === "")
    {
        if (age < dayLength)
        {
            return { name: "day", title: "За сутки" };
        }
        if (age < 7 * dayLength)
        {
            return { name: "week", title: "За неделю" };
        }
        if (age < 30 * dayLength)
        {
            return { name: "month", title: "За месяц" };
        }
    }

    let date = new Date(time);
    return { name: "month_" + date.getFullYear() + "_" + (date.getMonth() + 1), title: monthTitle(time) };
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


//Попадает ли в выбранные даты
function dateFits(task)
{
    let day = dayString(doneTime(task));
    return (dateFrom === "" || day >= dateFrom) && (dateTo === "" || day <= dateTo);
}



//============================================================================
//Фильтр по датам

//Дата для кнопки
function rangeDate(text)
{
    let parts = text.split("-");
    let result = Number(parts[2]) + " " + monthShort[Number(parts[1]) - 1];
    if (Number(parts[0]) !== new Date().getFullYear())
    {
        result = result + " " + parts[0];
    }
    return result;
}


//Кнопка и строки дат
function showDateFilter()
{
    let button = document.getElementById("date_filter");
    let text = "Любые даты";
    if (dateFrom !== "" && dateTo !== "")
    {
        text = rangeDate(dateFrom) + " – " + rangeDate(dateTo);
    }
    else if (dateFrom !== "")
    {
        text = "с " + rangeDate(dateFrom);
    }
    else if (dateTo !== "")
    {
        text = "по " + rangeDate(dateTo);
    }

    let label = document.createElement("span");
    label.className = "folder-pick-text";
    label.textContent = text;
    button.replaceChildren(label);
    button.insertAdjacentHTML("beforeend", expandArrow());
    button.classList.toggle("chip-selected", dateFrom !== "" || dateTo !== "");

    let fields = [["date_from", dateFrom], ["date_to", dateTo]];
    for (let i of fields)
    {
        let field = document.getElementById(i[0]);
        let value = document.getElementById(i[0] + "_text");
        field.value = i[1];
        value.textContent = "–";
        if (i[1] !== "")
        {
            value.textContent = rangeDate(i[1]);
        }
        value.classList.toggle("value-empty", i[1] === "");
    }
    document.getElementById("date_from").max = dateTo;
    document.getElementById("date_to").min = dateFrom;
}


//Выбор дат
function chooseDates()
{
    dateFrom = document.getElementById("date_from").value;
    dateTo = document.getElementById("date_to").value;
    try
    {
        sessionStorage.setItem("archive_dates", JSON.stringify([dateFrom, dateTo]));
    }
    catch (error)
    {
    }
    showList();
}


//Сброс дат
function resetDates()
{
    document.getElementById("date_from").value = "";
    document.getElementById("date_to").value = "";
    chooseDates();
}


//Открытие и закрытие окна дат
function toggleDateSheet(isOpen)
{
    document.getElementById("date_sheet").hidden = !isOpen;
}



//============================================================================
//Список архива

//Отрисовка архива
async function showList()
{
    await loadList();
    showFolderButton();
    showDateFilter();

    let text = document.getElementById("archive_search").value.trim().toLowerCase();
    let archived = allTasks.filter(function (task)
    {
        return task.parent_id === null && task.is_done;
    });
    let shown = archived.filter(function (task)
    {
        return folderFits(task) && dateFits(task) && (text === "" || hasText(task, text));
    });
    shown.sort(function (a, b)
    {
        return doneTime(b) - doneTime(a);
    });

    let groups = [];
    for (let i of shown)
    {
        let group = archiveGroup(i);
        if (groups.length === 0 || groups[groups.length - 1].name !== group.name)
        {
            group.tasks = [];
            groups.push(group);
        }
        groups[groups.length - 1].tasks.push(i);
    }

    sectionsClosed = groups.map(function (group)
    {
        return group.name;
    }).filter(function (name)
    {
        return name !== "day" && name !== "week";
    });

    let isFiltered = text !== "" || dateFrom !== "" || dateTo !== "";
    let box = document.getElementById("archive_list");
    box.replaceChildren();
    for (let i of groups)
    {
        if (isFiltered)
        {
            let header = document.createElement("div");
            header.className = "section-title";
            header.textContent = i.title;
            box.append(header, taskSection(i.name, "", i.tasks, null));
        }
        else
        {
            box.append(taskSection(i.name, i.title, i.tasks, null));
        }
    }

    let empty = document.getElementById("archive_empty");
    empty.hidden = shown.length > 0;
    empty.textContent = "Ничего не нашлось";
    if (archived.length === 0)
    {
        empty.textContent = "В архиве пока пусто – сюда попадают закрытые задачи";
    }
}



//============================================================================
//Запуск

listBack = "archive";
sectionsKey = "archive_toggled";
toggledSections = readSaved(sectionsKey);
filterKey = "archive_folders";
chosenFolders = readSaved(filterKey);
startFolderFilter();
try
{
    let saved = JSON.parse(sessionStorage.getItem("archive_dates") || "[\"\", \"\"]");
    dateFrom = saved[0];
    dateTo = saved[1];
}
catch (error)
{
}

for (let i of [document.getElementById("date_from"), document.getElementById("date_to")])
{
    i.addEventListener("click", function ()
    {
        if (i.showPicker)
        {
            i.showPicker();
        }
    });
    i.addEventListener("change", chooseDates);
}
document.getElementById("date_filter").addEventListener("click", function ()
{
    toggleDateSheet(true);
});
document.getElementById("dates_done").addEventListener("click", function ()
{
    toggleDateSheet(false);
});
document.getElementById("dates_reset").addEventListener("click", resetDates);
document.getElementById("date_sheet").addEventListener("click", function (event)
{
    if (event.target.id === "date_sheet")
    {
        toggleDateSheet(false);
    }
});
document.addEventListener("keydown", function (event)
{
    if (event.key === "Escape")
    {
        toggleDateSheet(false);
    }
});
document.getElementById("archive_search").addEventListener("input", showList);
window.addEventListener("pageshow", showList);
window.addEventListener("datachange", showList);
