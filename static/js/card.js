//============================================================================
//Карточка задачи

let backPages = { all: "/all.html", today: "/today.html", archive: "/archive.html", calendar: "/calendar.html" };
let backPage = "/all.html";
let backName = "all";
let taskId = null;
let originalTask = null;
let timeFields = { start: "field_start", end: "field_end", deadline: "field_deadline_time" };
let timeErrors = { start: "start_error", end: "end_error", deadline: "time_error" };
let times = { start: null, end: null, deadline: null };
let timesValid = { start: true, end: true, deadline: true };
let estimate = null;
let estimateValid = true;
let remindDays = null;
let remindValid = true;
let startState = "";
let startFolder = null;
let startCategory = null;
let path = [];
let cardId = null;
let parentLimits = [];
let childLimits = [];



//Адрес возврата
function readBackPage()
{
    let params = new URLSearchParams(location.search);
    let name = params.get("back");
    if (name !== null && backPages[name] !== undefined)
    {
        backName = name;
        backPage = backPages[name];
    }

    document.getElementById("cancel_link").href = backPage;
}


//Адрес карточки с путём возврата
function cardUrl(id, ids)
{
    let url = "/task.html?back=" + backName + "&id=" + encodeURIComponent(id);
    if (ids.length > 0)
    {
        url = url + "&path=" + ids.map(encodeURIComponent).join(",");
    }
    return url;
}


//Дата из строки
function dateFromString(text)
{
    let parts = text.split("-");
    let date = new Date(Number(parts[0]), Number(parts[1]) - 1, Number(parts[2]));
    return date;
}


//Дата в сером поле
function showDateText(id, value)
{
    let text = document.getElementById(id);
    text.textContent = "–";
    if (value !== "")
    {
        text.textContent = shortDate(value);
    }
    text.classList.toggle("value-empty", value === "");
}


//Подписи дат и строки времени
function showPickerTexts()
{
    let dateValue = document.getElementById("field_date").value;
    let deadlineValue = document.getElementById("field_deadline_date").value;

    showDateText("date_text", dateValue);
    showDateText("deadline_text", deadlineValue);
    document.getElementById("start_row").hidden = dateValue === "";
    document.getElementById("repeat_row").hidden = dateValue === "" || taskLevel > 0;
    document.getElementById("end_row").hidden = dateValue === "" || times.start === null;
    document.getElementById("deadline_time_row").hidden = deadlineValue === "";
    showBusyRows();
    document.getElementById("remind_row").hidden = deadlineValue === "";

    let error = deadlineError();
    document.getElementById("deadline_error").textContent = error;
    document.getElementById("deadline_error").hidden = error === "";
}


//Строки занятости
function showBusyRows()
{
    let dateValue = document.getElementById("field_date").value;
    let isBusy = document.getElementById("busy_switch").getAttribute("aria-pressed") === "true";
    let allDay = isBusy && times.start === null;
    let until = document.getElementById("field_busy_until");
    until.min = dateValue;
    document.getElementById("busy_group").hidden = dateValue === "";
    document.getElementById("busy_until_row").hidden = !allDay;
    document.getElementById("busy_label_row").hidden = !allDay;
    showDateText("busy_until_text", until.value);
}


//Переключение занятости
function toggleBusy()
{
    let button = document.getElementById("busy_switch");
    button.setAttribute("aria-pressed", String(button.getAttribute("aria-pressed") !== "true"));
    showBusyRows();
}


//Дедлайн текстом
function limitText(task)
{
    let text = dateText(dateFromString(task.deadline_date));
    if (task.deadline_time !== null)
    {
        text = text + ", " + task.deadline_time;
    }
    return text;
}


//Позже ли первый дедлайн второго
function isLater(first, second)
{
    if (first.deadline_date !== second.deadline_date)
    {
        return first.deadline_date > second.deadline_date;
    }
    if (first.deadline_time === null || second.deadline_time === null)
    {
        return false;
    }
    return first.deadline_time > second.deadline_time;
}


//Проверка дедлайна по задаче и подзадачам
function deadlineError()
{
    let own = { deadline_date: document.getElementById("field_deadline_date").value || null, deadline_time: times.deadline };
    if (own.deadline_date === null)
    {
        return "";
    }

    for (let i of parentLimits)
    {
        if (isLater(own, i))
        {
            return "Дедлайн не может быть позже, чем у задачи «" + i.title + "» – " + limitText(i);
        }
    }

    for (let i of childLimits)
    {
        if (isLater(i, own))
        {
            return "Дедлайн не может быть раньше, чем у подзадачи «" + i.title + "» – " + limitText(i);
        }
    }

    return "";
}


//Дедлайны задач выше и подзадач ниже
async function loadDeadlineLimits()
{
    parentLimits = [];
    childLimits = [];
    if (originalTask === null)
    {
        return;
    }

    let parentId = originalTask.parent_id;
    while (parentId !== null)
    {
        let parent = await dbGet("tasks", parentId);
        if (parent === undefined)
        {
            break;
        }
        if (parent.deadline_date !== null)
        {
            parentLimits.push(parent);
        }
        parentId = parent.parent_id;
    }

    let queue = await getSubtasks(taskId);
    while (queue.length > 0)
    {
        let task = queue.shift();
        if (task.deadline_date !== null && !task.is_done)
        {
            childLimits.push(task);
        }
        queue.push(...await getSubtasks(task.id));
    }
}


//Сообщение под названием
function showMessage(text)
{
    let message = document.getElementById("card_message");
    message.textContent = text;
    message.hidden = text === "";
}


//Ввод времени
function readTimeField(name, event)
{
    let field = document.getElementById(timeFields[name]);
    if (event.inputType === "insertText" && /^\d{2}$/.test(field.value))
    {
        field.value = field.value + ":";
    }
    field.value = field.value.replace(/^(\d{2}):[:.,\s]/, "$1:");

    let text = field.value.trim();
    times[name] = parseTime(text);
    timesValid[name] = text === "" || times[name] !== null;

    document.getElementById(timeErrors[name]).hidden = true;
    showPickerTexts();
}


//Ошибка в поле времени
function timeError(name)
{
    if (!timesValid[name])
    {
        return "Укажите время, например 14:30";
    }
    if (name === "end" && times.start !== null && times.end !== null && times.end <= times.start)
    {
        return "Конец должен быть позже начала";
    }
    return "";
}


//Показ ошибки времени
function showTimeError(name)
{
    let error = document.getElementById(timeErrors[name]);
    error.textContent = timeError(name);
    error.hidden = error.textContent === "";
}


//Проверка времени после ввода
function checkTimeField(name)
{
    if (timesValid[name])
    {
        document.getElementById(timeFields[name]).value = times[name] || "";
    }

    showTimeError(name);
    if (name === "start" && times.end !== null)
    {
        showTimeError("end");
    }
}


//Нужно времени
function showEstimate()
{
    let field = document.getElementById("field_estimate");
    field.value = "";
    if (estimate !== null)
    {
        field.value = String(estimate).replace(".", ",") + " ч";
    }
}


//Ввод часов цифрами
function readEstimateField()
{
    let text = document.getElementById("field_estimate").value.replace("ч", "").replace(",", ".").trim();
    let hours = Number(text);

    estimate = null;
    estimateValid = text === "";
    if (text !== "" && !isNaN(hours) && hours > 0 && hours < 1000)
    {
        estimate = Math.round(hours * 100) / 100;
        estimateValid = true;
    }

    document.getElementById("estimate_error").hidden = true;
    document.getElementById("field_remind").placeholder = autoRemindDays(estimate) + " дн.";
}


//Проверка часов после ввода
function checkEstimateField()
{
    if (estimateValid)
    {
        showEstimate();
    }
    document.getElementById("estimate_error").hidden = estimateValid;
}


//Напоминать за
function showRemind()
{
    let field = document.getElementById("field_remind");
    field.value = "";
    if (remindDays !== null)
    {
        field.value = remindDays + " дн.";
    }
    field.placeholder = autoRemindDays(estimate) + " дн.";
}


//Ввод дней
function readRemindField()
{
    let text = document.getElementById("field_remind").value.replace("дн.", "").replace("дн", "").trim();
    let days = Number(text);

    remindDays = null;
    remindValid = text === "";
    if (text !== "" && Number.isInteger(days) && days >= 0 && days <= 365)
    {
        remindDays = days;
        remindValid = true;
    }

    document.getElementById("remind_error").hidden = true;
}


//Проверка дней после ввода
function checkRemindField()
{
    if (remindValid)
    {
        showRemind();
    }
    document.getElementById("remind_error").hidden = remindValid;
}


//Высота названия и описания
function fitTextFields()
{
    for (let i of ["field_title", "field_description"])
    {
        let field = document.getElementById(i);
        field.style.height = "auto";
        field.style.height = field.scrollHeight + "px";
    }
}


//Открытие календаря или часов
function openPicker(input)
{
    if (input.showPicker)
    {
        input.showPicker();
    }
}


//Значения полей
function readFields()
{
    let fields = { title: document.getElementById("field_title").value.trim(), description: document.getElementById("field_description").value.trim(), checklist: checklistValue(), folder_id: selectedFolder, category_id: selectedCategory, date: document.getElementById("field_date").value || null, time_start: times.start, time_end: times.end, deadline_date: document.getElementById("field_deadline_date").value || null, deadline_time: times.deadline, remind_days: remindDays, estimate: estimate, is_busy: document.getElementById("busy_switch").getAttribute("aria-pressed") === "true", busy_until: document.getElementById("field_busy_until").value || null, busy_label: document.getElementById("field_busy_label").value.trim() };
    Object.assign(fields, repeatFields());

    if (fields.date === null)
    {
        fields.time_start = null;
    }
    if (fields.time_start === null)
    {
        fields.time_end = null;
    }
    if (fields.deadline_date === null)
    {
        fields.deadline_time = null;
        fields.remind_days = null;
    }
    if (fields.date === null)
    {
        fields.is_busy = false;
        fields.repeat_unit = "";
    }
    if (!fields.is_busy || fields.time_start !== null)
    {
        fields.busy_until = null;
        fields.busy_label = "";
    }
    if (fields.busy_until !== null && fields.busy_until <= fields.date)
    {
        fields.busy_until = null;
    }

    return fields;
}


//Заполнение полей
function fillFields(task)
{
    document.getElementById("field_title").value = task.title;
    document.getElementById("field_description").value = task.description;
    document.getElementById("field_date").value = task.date || "";
    document.getElementById("field_deadline_date").value = task.deadline_date || "";
    times = { start: task.time_start || null, end: task.time_end || null, deadline: task.deadline_time };
    for (let i in timeFields)
    {
        document.getElementById(timeFields[i]).value = times[i] || "";
    }
    selectedFolder = task.folder_id;
    selectedCategory = task.category_id || null;
    estimate = task.estimate;
    fillRepeat(task);
    document.getElementById("busy_switch").setAttribute("aria-pressed", String(task.is_busy === true));
    document.getElementById("field_busy_until").value = task.busy_until || "";
    document.getElementById("field_busy_label").value = task.busy_label || "";
    remindDays = task.remind_days;
    if (remindDays === undefined)
    {
        remindDays = null;
    }

    showPickerTexts();
    showEstimate();
    showRemind();
    fitTextFields();
}


//Снимок полей
function fieldsState()
{
    let fields = readFields();
    delete fields.folder_id;
    delete fields.category_id;
    delete fields.checklist;
    let state = JSON.stringify(fields) + checklistState() + newSubtaskTitles().join("\n") + document.getElementById("field_start").value + document.getElementById("field_end").value + document.getElementById("field_deadline_time").value + document.getElementById("field_estimate").value + document.getElementById("field_remind").value;
    return state;
}


//Есть ли несохранённые правки
function cardChanged()
{
    let changed = fieldsState() !== startState || selectedFolder !== startFolder || selectedCategory !== startCategory;
    return changed;
}


//Выход без сохранения
async function cancelCard(event, target)
{
    if (!cardChanged())
    {
        if (event.type === "keydown")
        {
            location.replace(target);
        }
        return;
    }

    event.preventDefault();
    if (await askConfirm("Выйти без сохранения?", "Выйти"))
    {
        location.replace(target);
    }
}


//Сохранение
async function saveTask(nextPage)
{
    let fields = readFields();
    if (fields.title === "")
    {
        showMessage("Заполните название задачи");
        document.getElementById("field_title").focus();
        return;
    }

    for (let i in timeFields)
    {
        let field = document.getElementById(timeFields[i]);
        if (!field.closest(".row").hidden && timeError(i) !== "")
        {
            showTimeError(i);
            field.focus();
            return;
        }
    }

    if (!estimateValid)
    {
        document.getElementById("estimate_error").hidden = false;
        document.getElementById("field_estimate").focus();
        return;
    }

    if (fields.deadline_date !== null && !remindValid)
    {
        document.getElementById("remind_error").hidden = false;
        document.getElementById("field_remind").focus();
        return;
    }

    if (deadlineError() !== "")
    {
        showPickerTexts();
        document.getElementById("deadline_error").scrollIntoView({ block: "center" });
        return;
    }

    try
    {
        let parentId = taskId;
        if (originalTask === null)
        {
            let task = await createTask(fields, cardId);
            parentId = task.id;
        }
        else
        {
            let changes = {};
            for (let i in fields)
            {
                let oldValue = originalTask[i];
                if (oldValue === undefined)
                {
                    oldValue = null;
                }
                if ((i === "checklist" || i === "busy_label" || i === "repeat_unit" || i === "repeat_days") && oldValue === null)
                {
                    oldValue = "";
                }
                if (i === "repeat_every" && oldValue === null)
                {
                    oldValue = 1;
                }
                if (i === "is_busy" && oldValue === null)
                {
                    oldValue = false;
                }
                if (fields[i] !== oldValue)
                {
                    changes[i] = fields[i];
                }
            }

            if (Object.keys(changes).length > 0)
            {
                await updateTask(taskId, changes);
            }
        }

        await saveNewSubtasks(parentId);
    }
    catch (error)
    {
        showMessage("Не получилось сохранить задачу, попробуйте ещё раз");
        return;
    }

    location.replace(nextPage);
}


//Переход к задаче из подзадачи
async function openParent(event)
{
    if (!cardChanged())
    {
        return;
    }

    event.preventDefault();
    let target = document.getElementById("card_parent").href;
    let answer = await askConfirm("Сохранить изменения?", "Не сохранять", "Сохранить");
    if (answer === "save")
    {
        saveTask(target);
    }
    else if (answer === true)
    {
        location.replace(target);
    }
}


//Удаление
async function removeTask()
{
    let subtasks = await getSubtasks(taskId);
    let question = "Удалить задачу?";
    if (taskLevel > 0)
    {
        question = "Удалить подзадачу?";
    }
    if (subtasks.length > 0)
    {
        question = question.slice(0, -1) + " вместе с подзадачами?";
    }

    if (!await askConfirm(question, "Удалить"))
    {
        return;
    }

    await deleteTask(taskId);
    location.replace(backPage);
}


//Запуск карточки
async function startCard()
{
    readBackPage();

    let params = new URLSearchParams(location.search);
    taskId = params.get("id");
    cardId = taskId || newId();
    if (params.get("path"))
    {
        path = params.get("path").split(",");
        backPage = cardUrl(path[path.length - 1], path.slice(0, -1));
        document.getElementById("cancel_link").href = backPage;
    }

    if (taskId !== null)
    {
        originalTask = await dbGet("tasks", taskId);
        if (originalTask === undefined || originalTask.is_deleted)
        {
            location.replace(backPage);
            return;
        }

        await loadDeadlineLimits();
        fillFields(originalTask);
        document.getElementById("delete_button").hidden = false;
    }
    else
    {
        if (params.get("date") === "today")
        {
            document.getElementById("field_date").value = todayString();
        }
        else if (/^\d{4}-\d{2}-\d{2}$/.test(params.get("date") || ""))
        {
            document.getElementById("field_date").value = params.get("date");
        }

        showPickerTexts();
        showEstimate();
        showRemind();
        document.getElementById("field_title").focus();
    }

    await startFolders();
    await startCategories();
    await startSubtasks();
    startChecklist();
    startRepeat();
    showPickerTexts();
    if (originalTask !== null && originalTask.parent_id !== null)
    {
        let parentLink = document.getElementById("card_parent");
        parentLink.href = cardUrl(originalTask.parent_id, path.concat(cardId));
        if (path[path.length - 1] === originalTask.parent_id)
        {
            parentLink.href = backPage;
        }
        parentLink.addEventListener("click", openParent);
    }
    startFolder = selectedFolder;
    startCategory = selectedCategory;
    startState = fieldsState();

    for (let i of document.querySelectorAll(".hidden-picker"))
    {
        i.addEventListener("click", function ()
        {
            openPicker(i);
        });
        i.addEventListener("input", showPickerTexts);
        i.addEventListener("change", showPickerTexts);
    }

    for (let i in timeFields)
    {
        let field = document.getElementById(timeFields[i]);
        addClockButton(field);
        field.addEventListener("input", function (event)
        {
            readTimeField(i, event);
        });
        field.addEventListener("blur", function ()
        {
            checkTimeField(i);
        });
    }

    document.getElementById("field_estimate").addEventListener("focus", function ()
    {
        let field = document.getElementById("field_estimate");
        field.value = field.value.replace(/\s*ч$/, "");
    });
    document.getElementById("field_estimate").addEventListener("input", readEstimateField);
    document.getElementById("field_remind").addEventListener("focus", function ()
    {
        let field = document.getElementById("field_remind");
        field.value = field.value.replace(/\s*дн\.?$/, "");
    });
    document.getElementById("field_remind").addEventListener("input", readRemindField);
    document.getElementById("field_remind").addEventListener("blur", checkRemindField);
    document.getElementById("field_estimate").addEventListener("blur", checkEstimateField);
    document.getElementById("field_title").addEventListener("input", function ()
    {
        let field = document.getElementById("field_title");
        if (field.value.includes("\n"))
        {
            field.value = field.value.replace(/\n/g, " ");
        }
        showMessage("");
        fitTextFields();
    });

    document.getElementById("field_description").addEventListener("input", fitTextFields);
    document.getElementById("done_button").addEventListener("click", function ()
    {
        saveTask(backPage);
    });
    document.getElementById("cancel_link").addEventListener("click", function (event)
    {
        cancelCard(event, backPage);
    });
    document.getElementById("field_title").addEventListener("keydown", function (event)
    {
        if (event.key === "Enter")
        {
            event.preventDefault();
            saveTask(backPage);
        }
    });
    document.addEventListener("keydown", function (event)
    {
        if (event.key !== "Escape")
        {
            return;
        }

        if (!document.getElementById("repeat_sheet").hidden)
        {
            toggleRepeatSheet(false);
        }
        else if (!document.getElementById("category_sheet").hidden)
        {
            closeCategorySheet();
        }
        else if (!document.getElementById("folder_sheet").hidden)
        {
            closeFolderSheet();
        }
        else
        {
            cancelCard(event, backPage);
        }
    });
    document.getElementById("delete_button").addEventListener("click", removeTask);
    document.getElementById("busy_switch").addEventListener("click", toggleBusy);
}



//============================================================================
//Запуск

startCard();
