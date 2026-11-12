//============================================================================
//Карточка задачи

let backPages = { all: "/all.html", today: "/today.html" };
let backPage = "/all.html";
let backName = "all";
let taskId = null;
let originalTask = null;
let deadlineTime = null;
let timeValid = true;
let estimate = null;
let estimateValid = true;
let startState = "";
let startFolder = null;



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


//Сегодняшняя дата строкой
function todayString()
{
    let date = new Date();
    let text = date.getFullYear() + "-" + String(date.getMonth() + 1).padStart(2, "0") + "-" + String(date.getDate()).padStart(2, "0");
    return text;
}


//Дата из строки
function dateFromString(text)
{
    let parts = text.split("-");
    let date = new Date(Number(parts[0]), Number(parts[1]) - 1, Number(parts[2]));
    return date;
}


//Подписи дат и времени
function showPickerTexts()
{
    let dateValue = document.getElementById("field_date").value;
    let deadlineValue = document.getElementById("field_deadline_date").value;

    document.getElementById("date_text").textContent = "–";
    if (dateValue !== "")
    {
        document.getElementById("date_text").textContent = dateText(dateFromString(dateValue));
    }

    document.getElementById("deadline_text").textContent = "–";
    document.getElementById("deadline_time_row").hidden = deadlineValue === "";
    document.getElementById("time_chips").hidden = deadlineValue === "";
    if (deadlineValue !== "")
    {
        document.getElementById("deadline_text").textContent = dateText(dateFromString(deadlineValue));
    }

    for (let i of document.querySelectorAll("#time_chips [data-time]"))
    {
        i.classList.toggle("chip-selected", i.dataset.time === deadlineTime);
    }
}


//Сообщение под названием
function showMessage(text)
{
    let message = document.getElementById("card_message");
    message.textContent = text;
    message.hidden = text === "";
}


//Ввод времени дедлайна
function readTimeField()
{
    let text = document.getElementById("field_deadline_time").value.trim();
    let parts = text.match(/^(\d{1,2})(?:[:.,\s]?(\d{2}))?$/);

    deadlineTime = null;
    timeValid = text === "";
    if (parts !== null)
    {
        let hours = Number(parts[1]);
        let minutes = Number(parts[2] || 0);
        if (hours < 24 && minutes < 60)
        {
            deadlineTime = String(hours).padStart(2, "0") + ":" + String(minutes).padStart(2, "0");
            timeValid = true;
        }
    }

    document.getElementById("time_error").hidden = true;
    showPickerTexts();
}


//Проверка времени после ввода
function checkTimeField()
{
    if (timeValid)
    {
        document.getElementById("field_deadline_time").value = deadlineTime || "";
    }
    document.getElementById("time_error").hidden = timeValid;
}


//Выбор готового времени
function chooseTime(time)
{
    if (deadlineTime === time)
    {
        deadlineTime = null;
    }
    else
    {
        deadlineTime = time;
    }

    timeValid = true;
    document.getElementById("field_deadline_time").value = deadlineTime || "";
    document.getElementById("time_error").hidden = true;
    showPickerTexts();
}


//Нужно времени
function showEstimate(updateField)
{
    let field = document.getElementById("field_estimate");
    if (updateField)
    {
        field.value = "";
        if (estimate !== null)
        {
            field.value = String(estimate).replace(".", ",");
        }
    }

    document.getElementById("estimate_unit").hidden = estimate === null;

    for (let i of document.querySelectorAll("#estimate_chips [data-hours]"))
    {
        i.classList.toggle("chip-selected", Number(i.dataset.hours) === estimate);
    }
}


//Ввод часов цифрами
function readEstimateField()
{
    let text = document.getElementById("field_estimate").value.replace(",", ".").trim();
    let hours = Number(text);

    estimate = null;
    estimateValid = text === "";
    if (text !== "" && !isNaN(hours) && hours > 0 && hours < 1000)
    {
        estimate = Math.round(hours * 100) / 100;
        estimateValid = true;
    }

    document.getElementById("estimate_error").hidden = true;
    showEstimate(false);
}


//Проверка часов после ввода
function checkEstimateField()
{
    if (estimateValid)
    {
        showEstimate(true);
    }
    document.getElementById("estimate_error").hidden = estimateValid;
}


//Выбор готовых часов
function chooseEstimate(hours)
{
    if (estimate === hours)
    {
        estimate = null;
    }
    else
    {
        estimate = hours;
    }

    estimateValid = true;
    document.getElementById("estimate_error").hidden = true;
    showEstimate(true);
}


//Высота описания
function fitDescription()
{
    let field = document.getElementById("field_description");
    field.style.height = "auto";
    field.style.height = field.scrollHeight + "px";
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
    let fields = { title: document.getElementById("field_title").value.trim(), description: document.getElementById("field_description").value.trim(), folder_id: selectedFolder, date: document.getElementById("field_date").value || null, deadline_date: document.getElementById("field_deadline_date").value || null, deadline_time: deadlineTime, estimate: estimate, is_important: document.getElementById("field_important").checked, is_quick: document.getElementById("field_quick").checked };

    if (fields.deadline_date === null)
    {
        fields.deadline_time = null;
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
    document.getElementById("field_deadline_time").value = task.deadline_time || "";
    deadlineTime = task.deadline_time;
    selectedFolder = task.folder_id;
    document.getElementById("field_important").checked = task.is_important;
    document.getElementById("field_quick").checked = task.is_quick;
    estimate = task.estimate;

    showPickerTexts();
    showEstimate(true);
    fitDescription();
}


//Снимок полей
function fieldsState()
{
    let fields = readFields();
    delete fields.folder_id;
    let state = JSON.stringify(fields) + newSubtaskTitles().join("\n") + document.getElementById("field_deadline_time").value + document.getElementById("field_estimate").value;
    return state;
}


//Выход без сохранения
function cancelCard(event)
{
    let changed = fieldsState() !== startState || selectedFolder !== startFolder;
    if (changed && !confirm("Выйти без сохранения?"))
    {
        event.preventDefault();
        return;
    }

    if (event.type === "keydown")
    {
        location.replace(backPage);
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

    if (fields.deadline_date !== null && !timeValid)
    {
        document.getElementById("time_error").hidden = false;
        document.getElementById("field_deadline_time").focus();
        return;
    }

    if (!estimateValid)
    {
        document.getElementById("estimate_error").hidden = false;
        document.getElementById("field_estimate").focus();
        return;
    }

    try
    {
        let parentId = taskId;
        if (originalTask === null)
        {
            let task = await createTask(fields);
            parentId = task.id;
        }
        else
        {
            let changes = {};
            for (let i in fields)
            {
                if (fields[i] !== originalTask[i])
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

    if (!confirm(question))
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

    if (taskId !== null)
    {
        originalTask = await dbGet("tasks", taskId);
        if (originalTask === undefined || originalTask.is_deleted)
        {
            location.replace(backPage);
            return;
        }

        if (originalTask.parent_id !== null)
        {
            backPage = "/task.html?back=" + backName + "&id=" + encodeURIComponent(originalTask.parent_id);
            document.getElementById("cancel_link").href = backPage;
        }

        fillFields(originalTask);
        document.getElementById("delete_button").hidden = false;
    }
    else
    {
        if (params.get("date") === "today")
        {
            document.getElementById("field_date").value = todayString();
        }

        showPickerTexts();
        showEstimate(true);
        document.getElementById("field_title").focus();
    }

    await startFolders();
    await startSubtasks();
    startFolder = selectedFolder;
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

    for (let i of document.querySelectorAll("#time_chips [data-time]"))
    {
        i.addEventListener("click", function ()
        {
            chooseTime(i.dataset.time);
        });
    }

    for (let i of document.querySelectorAll("#estimate_chips [data-hours]"))
    {
        i.addEventListener("click", function ()
        {
            chooseEstimate(Number(i.dataset.hours));
        });
    }

    document.getElementById("field_deadline_time").addEventListener("input", readTimeField);
    document.getElementById("field_deadline_time").addEventListener("blur", checkTimeField);
    document.getElementById("field_estimate").addEventListener("input", readEstimateField);
    document.getElementById("field_estimate").addEventListener("blur", checkEstimateField);
    document.getElementById("field_title").addEventListener("input", function ()
    {
        showMessage("");
    });

    document.getElementById("field_description").addEventListener("input", fitDescription);
    document.getElementById("done_button").addEventListener("click", function ()
    {
        saveTask(backPage);
    });
    document.getElementById("cancel_link").addEventListener("click", cancelCard);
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

        if (document.getElementById("folder_sheet").hidden)
        {
            cancelCard(event);
        }
        else
        {
            closeFolderSheet();
        }
    });
    document.getElementById("delete_button").addEventListener("click", removeTask);
}



//============================================================================
//Запуск

startCard();
