//============================================================================
//Задачи и папки

//Новый номер записи
function newId()
{
    let id = crypto.randomUUID();
    return id;
}


//Сохранение изменений и запись в очередь
async function saveChanges(storeName, id, changes)
{
    if (database === null)
    {
        await openDatabase();
    }

    let now = Date.now();
    let transaction = database.transaction([storeName, "queue"], "readwrite");
    let store = transaction.objectStore(storeName);

    let record = await requestToPromise(store.get(id));
    if (record === undefined)
    {
        record = { id: id };
    }

    Object.assign(record, changes);
    record.updated_at = now;
    store.put(record);
    transaction.objectStore("queue").add({ store: storeName, id: id, changes: changes, time: now });

    await transactionDone(transaction);
    scheduleSync();
    return record;
}



//============================================================================
//Задачи

//Новая задача
async function createTask(fields, id)
{
    if (id === undefined)
    {
        id = newId();
    }

    let task = { title: "", description: "", checklist: "", folder_id: null, category_id: null, parent_id: null, date: null, deadline_date: null, deadline_time: null, remind_days: null, time_start: null, time_end: null, day_order: null, list_order: null, estimate: null, is_busy: false, busy_until: null, busy_label: "", is_done: false, done_at: null, closed_by: null, is_deleted: false, created_at: Date.now() };
    Object.assign(task, fields);

    let savedTask = await saveChanges("tasks", id, task);
    return savedTask;
}


//Напоминание по умолчанию
function autoRemindDays(hours)
{
    if (hours === null || hours <= 2)
    {
        return 1;
    }
    if (hours <= 8)
    {
        return 3;
    }
    return 7;
}


//Когда задача начинает гореть
function burnStart(task)
{
    let day = task.deadline_date.split("-");
    let days = task.remind_days;
    if (days === null || days === undefined)
    {
        days = autoRemindDays(task.estimate);
    }

    let start = new Date(Number(day[0]), Number(day[1]) - 1, Number(day[2]) - days).getTime();
    return start;
}


//Насколько горит задача
function taskHeat(task, parents)
{
    if (task.is_done || task.deadline_date === null)
    {
        return null;
    }

    let day = task.deadline_date.split("-");
    let time = (task.deadline_time || "23:59").split(":");
    let deadline = new Date(Number(day[0]), Number(day[1]) - 1, Number(day[2]), Number(time[0]), Number(time[1])).getTime();

    let start = burnStart(task);
    for (let i of parents)
    {
        if (!i.is_done && i.deadline_date !== null && burnStart(i) < start)
        {
            start = burnStart(i);
        }
    }

    let now = Date.now();
    if (now >= deadline)
    {
        return 100;
    }
    if (now < start)
    {
        return null;
    }
    let daysLeft = (deadline - now) / (24 * 60 * 60 * 1000);
    return Math.round(90 - 80 * Math.min(daysLeft, 7) / 7);
}


//Задачи выше по цепочке
async function parentsOf(task)
{
    let parents = [];
    let parentId = task.parent_id;
    while (parentId !== null)
    {
        let parent = await dbGet("tasks", parentId);
        if (parent === undefined)
        {
            break;
        }
        parents.push(parent);
        parentId = parent.parent_id;
    }
    return parents;
}


//Изменение задачи
async function updateTask(id, changes)
{
    if (changes.is_done === true)
    {
        changes.done_at = Date.now();
    }
    if (changes.is_done === false)
    {
        changes.done_at = null;
    }

    let savedTask = await saveChanges("tasks", id, changes);
    return savedTask;
}


//Все задачи
async function getTasks()
{
    let allTasks = await dbGetAll("tasks");
    let tasks = allTasks.filter(function (task)
    {
        return !task.is_deleted;
    });
    return tasks;
}


//Закрытие и открытие задачи вместе с подзадачами
async function setTaskDone(id, isDone)
{
    await updateTask(id, { is_done: isDone, closed_by: null });
    await setSubtasksDone(id, id, isDone);

    if (!isDone)
    {
        let task = await dbGet("tasks", id);
        while (task !== undefined && task.parent_id !== null)
        {
            task = await dbGet("tasks", task.parent_id);
            if (task !== undefined && task.is_done)
            {
                await updateTask(task.id, { is_done: false, closed_by: null });
            }
        }
    }
}


//Подзадачи вслед за задачей
async function setSubtasksDone(parentId, rootId, isDone)
{
    for (let i of await getSubtasks(parentId))
    {
        if (isDone && !i.is_done)
        {
            await updateTask(i.id, { is_done: true, closed_by: rootId });
        }
        else if (!isDone && i.is_done && i.closed_by === rootId)
        {
            await updateTask(i.id, { is_done: false, closed_by: null });
        }

        await setSubtasksDone(i.id, rootId, isDone);
    }
}


//Подзадачи
async function getSubtasks(parentId)
{
    let allSubtasks = await dbGetByIndex("tasks", "parent_id", parentId);
    let subtasks = allSubtasks.filter(function (task)
    {
        return !task.is_deleted;
    });
    subtasks.sort(function (a, b)
    {
        return a.created_at - b.created_at;
    });
    return subtasks;
}


//Пункты списка задачи
function checklistItems(task)
{
    if (!task.checklist)
    {
        return [];
    }

    try
    {
        return JSON.parse(task.checklist);
    }
    catch (error)
    {
        return [];
    }
}


//Занят ли весь день
function busyAllDay(task)
{
    return task.is_busy === true && task.date !== null && task.time_start === null;
}


//Занимает ли задача день
function busyOn(task, key)
{
    if (!busyAllDay(task))
    {
        return false;
    }

    let last = task.busy_until || task.date;
    return key >= task.date && key <= last;
}


//Удаление задачи вместе с подзадачами
async function deleteTask(id)
{
    let subtasks = await getSubtasks(id);
    for (let i of subtasks)
    {
        await deleteTask(i.id);
    }

    await saveChanges("tasks", id, { is_deleted: true });
}



//============================================================================
//Папки

//Новая папка
async function createFolder(name, color, categoryId)
{
    let folder = { name: name, color: color, category_id: categoryId, is_deleted: false, created_at: Date.now() };
    let savedFolder = await saveChanges("folders", newId(), folder);
    return savedFolder;
}


//Все папки
async function getFolders()
{
    let allFolders = await dbGetAll("folders");
    let folders = allFolders.filter(function (folder)
    {
        return !folder.is_deleted;
    });
    folders.sort(function (a, b)
    {
        return a.created_at - b.created_at;
    });
    return folders;
}


//Изменение папки
async function updateFolder(id, changes)
{
    let savedFolder = await saveChanges("folders", id, changes);
    return savedFolder;
}


//Удаление папки
async function deleteFolder(id)
{
    let tasks = await getTasks();
    for (let i of tasks)
    {
        if (i.folder_id === id)
        {
            await saveChanges("tasks", i.id, { folder_id: null });
        }
    }

    await saveChanges("folders", id, { is_deleted: true });
}



//============================================================================
//Категории

//Новая категория
async function createCategory(name)
{
    let category = { name: name, is_deleted: false, created_at: Date.now() };
    let savedCategory = await saveChanges("categories", newId(), category);
    return savedCategory;
}


//Все категории
async function getCategories()
{
    let allCategories = await dbGetAll("categories");
    let categories = allCategories.filter(function (category)
    {
        return !category.is_deleted;
    });
    categories.sort(function (a, b)
    {
        return a.created_at - b.created_at;
    });
    return categories;
}


//Изменение категории
async function updateCategory(id, changes)
{
    let savedCategory = await saveChanges("categories", id, changes);
    return savedCategory;
}


//Удаление категории
async function deleteCategory(id)
{
    for (let i of await getTasks())
    {
        if (i.category_id === id)
        {
            await saveChanges("tasks", i.id, { category_id: null });
        }
    }
    for (let i of await getFolders())
    {
        if (i.category_id === id)
        {
            await saveChanges("folders", i.id, { category_id: null });
        }
    }

    await saveChanges("categories", id, { is_deleted: true });
}



//============================================================================
//Распорядок дня

//Все настройки дней
async function getDays()
{
    let days = await dbGetAll("days");
    days = days.filter(function (item)
    {
        return !item.is_deleted;
    });
    days.sort(function (a, b)
    {
        return a.created_at - b.created_at;
    });
    return days;
}


//Настройка на день или обычная
function dayRecord(days, date)
{
    let record = days.find(function (item)
    {
        return item.date === date;
    });
    return record;
}


//Сохранение начала и конца дня
async function saveDay(days, date, start, end)
{
    let record = dayRecord(days, date);
    if (record === undefined)
    {
        await saveChanges("days", newId(), { date: date, day_start: start, day_end: end, is_deleted: false, created_at: Date.now() });
    }
    else
    {
        await saveChanges("days", record.id, { day_start: start, day_end: end });
    }
}


//Удаление настройки дня
async function resetDay(days, date)
{
    let record = dayRecord(days, date);
    if (record !== undefined)
    {
        await saveChanges("days", record.id, { is_deleted: true });
    }
}
