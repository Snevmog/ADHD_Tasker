//============================================================================
//Все задачи

let currentTab = "all";
let taskEmpty = document.getElementById("task_empty");
let tabEmpty = { all: "Пока пусто – добавьте первую задачу", no_date: "Задач без срока нет", deadlines: "Задач с дедлайном нет", dates: "Задач с датой нет" };



//Место задачи без срока
function listOrder(task)
{
    if (task.list_order === null || task.list_order === undefined)
    {
        return 0;
    }
    return task.list_order;
}


//Сравнение задач без срока
function compareNoDate(a, b)
{
    return listOrder(a) - listOrder(b) || b.created_at - a.created_at;
}

//День дедлайна
function deadlineDay(task)
{
    return nearestKey(task).slice(0, 10);
}


//Место задачи среди дедлайнов одного дня
function deadlineOrder(task)
{
    if (task.deadline_order === null || task.deadline_order === undefined)
    {
        return Infinity;
    }
    return task.deadline_order;
}


//Сравнение задач с дедлайном
function compareDeadlines(a, b)
{
    let dayA = deadlineDay(a);
    let dayB = deadlineDay(b);
    if (dayA !== dayB)
    {
        return compareKeys(dayA, dayB);
    }
    let orderA = deadlineOrder(a);
    let orderB = deadlineOrder(b);
    if (orderA < orderB)
    {
        return -1;
    }
    if (orderA > orderB)
    {
        return 1;
    }
    return compareKeys(nearestKey(a), nearestKey(b)) || a.title.localeCompare(b.title, "ru", { numeric: true }) || b.created_at - a.created_at;
}


//Раздел дедлайнов
function deadlineSection(title, tasks)
{
    let section = taskSection("deadlines", title, tasks, null);
    let list = section.querySelector(".list");
    if (list === null)
    {
        return section;
    }
    list.classList.add("sort-list");
    for (let i of list.querySelectorAll(":scope > .task-level-0"))
    {
        let task = allTasks.find(function (item)
        {
            return item.id === i.dataset.id;
        });
        if (task !== undefined)
        {
            i.dataset.group = deadlineDay(task);
        }
    }
    return section;
}


//Сохранение порядка в одном дне дедлайна
async function saveDeadlineOrder(ids)
{
    orderField = "deadline_order";
    await saveTaskOrder(ids);
    orderField = "list_order";
}


//Сохранение порядка после перетаскивания
async function saveListOrder(ids)
{
    let task = allTasks.find(function (item)
    {
        return item.id === ids[0];
    });
    if (task !== undefined && nearestKey(task) !== null)
    {
        await saveDeadlineOrder(ids);
        return;
    }
    await saveNoDateOrder(ids);
}


//Раздел без срока
function noDateSection(title, tasks)
{
    let section = taskSection("no_date", title, tasks, null);
    let list = section.querySelector(".list");
    if (list !== null)
    {
        list.classList.add("sort-list");
    }
    return section;
}


//Сохранение порядка без срока
async function saveNoDateOrder(ids)
{
    let all = allTasks.filter(function (task)
    {
        return task.parent_id === null && !task.is_done && task.date === null && nearestKey(task) === null;
    });
    all.sort(compareNoDate);

    let next = 0;
    let order = all.map(function (task)
    {
        if (!ids.includes(task.id))
        {
            return task.id;
        }
        next = next + 1;
        return ids[next - 1];
    });
    await saveTaskOrder(order);
}



//Выбор вкладки
function chooseTab(name)
{
    currentTab = name;
    try
    {
        localStorage.setItem("all_tab", name);
    }
    catch (error)
    {
    }
    showList();
}


//Кнопки вкладок
function showTabs()
{
    for (let i of document.querySelectorAll("#all_tabs button"))
    {
        i.setAttribute("aria-pressed", String(i.dataset.tab === currentTab));
    }
}



//============================================================================
//Список задач

//Отрисовка страницы
async function showList()
{
    await loadList();
    showTabs();
    showFolderButton();

    let groups = { deadlines: [], dates: [], no_date: [] };
    for (let i of allTasks)
    {
        if (i.parent_id !== null || i.is_done || !folderFits(i))
        {
            continue;
        }

        if (nearestKey(i) !== null)
        {
            groups.deadlines.push(i);
        }
        else if (i.date !== null)
        {
            groups.dates.push(i);
        }
        else
        {
            groups.no_date.push(i);
        }
    }

    groups.deadlines.sort(compareDeadlines);
    groups.dates.sort(function (a, b)
    {
        return compareKeys(a.date, b.date) || b.created_at - a.created_at;
    });
    groups.no_date.sort(compareNoDate);

    let box = document.getElementById("task_sections");
    let count = 0;
    if (currentTab === "all")
    {
        box.replaceChildren(deadlineSection("Дедлайны", groups.deadlines), taskSection("dates", "Даты", groups.dates, null), noDateSection("Без срока", groups.no_date));
        count = groups.deadlines.length + groups.dates.length + groups.no_date.length;
    }
    else if (currentTab === "no_date")
    {
        box.replaceChildren(noDateSection("", groups.no_date));
        count = groups.no_date.length;
    }
    else if (currentTab === "deadlines")
    {
        box.replaceChildren(deadlineSection("", groups.deadlines));
        count = groups.deadlines.length;
    }
    else
    {
        box.replaceChildren(taskSection(currentTab, "", groups[currentTab], null));
        count = groups[currentTab].length;
    }

    taskEmpty.hidden = count > 0;
    taskEmpty.textContent = tabEmpty[currentTab];
    if (chosenFolders.length > 0)
    {
        taskEmpty.textContent = "В выбранных папках таких задач нет";
    }
    box.append(taskEmpty);
}



//============================================================================
//Запуск

listBack = "all";
sectionsKey = "all_toggled";
toggledSections = readSaved(sectionsKey);
filterKey = "all_folders";
chosenFolders = readSaved(filterKey);
try
{
    currentTab = localStorage.getItem("all_tab") || "all";
}
catch (error)
{
}
if (tabEmpty[currentTab] === undefined)
{
    currentTab = "all";
}
for (let i of document.querySelectorAll("#all_tabs button"))
{
    i.addEventListener("click", function ()
    {
        chooseTab(i.dataset.tab);
    });
}
startFolderFilter();
saveOrder = saveListOrder;
redraw = showList;
orderField = "list_order";
startSorting(document.getElementById("task_sections"));
window.addEventListener("pageshow", showList);
window.addEventListener("datachange", showList);
