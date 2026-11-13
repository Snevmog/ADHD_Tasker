//============================================================================
//Подзадачи в карточке

let taskLevel = 0;
let parentTitle = "";



//Уровень задачи
async function readTaskLevel(task)
{
    taskLevel = 0;
    if (task === null || task.parent_id === null)
    {
        return;
    }

    taskLevel = 1;
    let parent = await dbGet("tasks", task.parent_id);
    if (parent !== undefined)
    {
        parentTitle = parent.title;
    }
    if (parent !== undefined && parent.parent_id !== null)
    {
        taskLevel = 2;
    }
}


//Строка подзадачи
function subtaskRow(task, isChild, parents)
{
    let row = document.createElement("div");
    row.className = "row task-row";
    row.classList.toggle("task-done", task.is_done);
    row.classList.toggle("subtask-child", isChild);

    let heat = taskHeat(task, parents);
    if (heat !== null)
    {
        row.classList.add("task-heat");
        row.style.setProperty("--heat", heat + "%");
    }

    let check = document.createElement("button");
    check.type = "button";
    check.className = "task-check";
    check.setAttribute("aria-label", "Выполнено");
    check.addEventListener("click", async function ()
    {
        await setTaskDone(task.id, !task.is_done);
        await showSubtasks();
    });

    let open = document.createElement("button");
    open.type = "button";
    open.className = "task-link subtask-open";
    open.addEventListener("click", function ()
    {
        saveTask(cardUrl(task.id, path.concat(cardId)));
    });

    let title = document.createElement("span");
    title.className = "task-title";
    let mark = document.createElement("span");
    mark.className = "strike-mark";
    title.append(mark, task.title);

    let text = document.createElement("span");
    text.className = "subtask-text";
    text.append(title);
    if (task.deadline_date !== null && !task.is_done)
    {
        let status = document.createElement("span");
        status.className = "meta-status";
        status.textContent = deadlineLabel(task);
        let line = document.createElement("span");
        line.className = "meta-line";
        line.append(status);
        let meta = document.createElement("span");
        meta.className = "task-meta";
        meta.append(line);
        text.append(meta);
        row.classList.add("list-row");
    }

    let arrow = document.createElement("span");
    arrow.className = "row-value";
    arrow.textContent = "›";

    open.append(text, arrow);
    row.append(check, open);
    return row;
}


//Список подзадач
async function showSubtasks()
{
    let list = document.getElementById("subtask_list");
    for (let i of list.querySelectorAll(".subtask-saved"))
    {
        i.remove();
    }

    if (taskId === null)
    {
        return;
    }

    let rows = [];
    let parents = [];
    if (originalTask !== null)
    {
        parents = [originalTask, ...await parentsOf(originalTask)];
    }
    let subtasks = await getSubtasks(taskId);
    for (let i of subtasks)
    {
        let row = subtaskRow(i, false, parents);
        row.classList.add("subtask-saved");
        rows.push(row);

        if (taskLevel === 0)
        {
            let children = await getSubtasks(i.id);
            for (let j of children)
            {
                let childRow = subtaskRow(j, true, [i, ...parents]);
                childRow.classList.add("subtask-saved");
                rows.push(childRow);
            }
        }
    }

    list.prepend(...rows);
}


//Новая строка для подзадачи
function addSubtaskField()
{
    let row = document.createElement("div");
    row.className = "row task-row subtask-new";
    row.dataset.id = newId();

    let check = document.createElement("span");
    check.className = "task-check";

    let field = document.createElement("input");
    field.type = "text";
    field.className = "subtask-field";
    field.placeholder = "Подзадача";
    field.maxLength = 200;
    field.autocomplete = "off";
    field.addEventListener("keydown", function (event)
    {
        if (event.key !== "Enter")
        {
            return;
        }

        event.preventDefault();
        if (field.value.trim() === "")
        {
            field.blur();
        }
        else
        {
            addSubtaskField();
        }
    });
    field.addEventListener("blur", function ()
    {
        if (field.value.trim() === "")
        {
            row.remove();
        }
    });

    let open = document.createElement("button");
    open.type = "button";
    open.className = "subtask-open row-value";
    open.textContent = "›";
    open.setAttribute("aria-label", "Открыть подзадачу");
    open.addEventListener("click", function ()
    {
        saveTask(cardUrl(row.dataset.id, path.concat(cardId)));
    });

    row.append(check, field, open);
    document.getElementById("subtask_list").insertBefore(row, document.getElementById("subtask_add"));
    field.focus();
}


//Названия новых подзадач
function newSubtaskTitles()
{
    let titles = [];
    for (let i of document.querySelectorAll(".subtask-field"))
    {
        let title = i.value.trim();
        if (title !== "")
        {
            titles.push(title);
        }
    }
    return titles;
}


//Сохранение новых подзадач
async function saveNewSubtasks(parentId)
{
    for (let i of document.querySelectorAll(".subtask-new"))
    {
        let title = i.querySelector(".subtask-field").value.trim();
        if (title !== "")
        {
            await createTask({ title: title, parent_id: parentId }, i.dataset.id);
        }
    }
}


//Запуск подзадач
async function startSubtasks()
{
    await readTaskLevel(originalTask);

    document.getElementById("subtask_section").hidden = taskLevel === 2;
    if (taskLevel > 0)
    {
        document.getElementById("folder_section").hidden = true;
        document.getElementById("category_section").hidden = true;
        document.getElementById("card_title").textContent = "Подзадача";
        let parentText = document.getElementById("card_parent");
        parentText.textContent = "в задаче «" + parentTitle + "» ›";
        if (taskLevel === 2)
        {
            parentText.textContent = "в подзадаче «" + parentTitle + "» ›";
        }
        parentText.hidden = parentTitle === "";
        document.getElementById("delete_button").textContent = "Удалить подзадачу";
    }

    await showSubtasks();
    document.getElementById("subtask_add").addEventListener("click", addSubtaskField);
}
