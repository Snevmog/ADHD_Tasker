//============================================================================
//Все задачи

//Дата дедлайна коротко
function deadlineText(task)
{
    let text = "";
    if (task.deadline_date !== null)
    {
        let parts = task.deadline_date.split("-");
        let date = new Date(Number(parts[0]), Number(parts[1]) - 1, Number(parts[2]));
        text = date.getDate() + " " + monthNames[date.getMonth()];
        if (task.deadline_time !== null)
        {
            text = text + ", " + task.deadline_time;
        }
    }

    return text;
}


//Строка задачи
function taskRow(task)
{
    let row = document.createElement("div");
    row.className = "row task-row";
    if (task.is_done)
    {
        row.classList.add("task-done");
    }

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
    link.className = "task-link";
    link.href = "/task.html?back=all&id=" + encodeURIComponent(task.id);

    let title = document.createElement("span");
    title.className = "task-title";
    title.textContent = task.title;

    let deadline = document.createElement("span");
    deadline.className = "row-value";
    deadline.textContent = deadlineText(task);

    link.append(title, deadline);
    row.append(check, link);
    return row;
}


//Список задач
async function showTasks()
{
    let tasks = await getTasks();
    let rootTasks = tasks.filter(function (task)
    {
        return task.parent_id === null;
    });

    rootTasks.sort(function (a, b)
    {
        if (a.is_done !== b.is_done)
        {
            return Number(a.is_done) - Number(b.is_done);
        }
        return b.created_at - a.created_at;
    });

    let list = document.getElementById("task_list");
    list.replaceChildren();
    for (let i of rootTasks)
    {
        list.append(taskRow(i));
    }

    list.hidden = rootTasks.length === 0;
    document.getElementById("task_empty").hidden = rootTasks.length > 0;
}



//============================================================================
//Запуск

window.addEventListener("pageshow", showTasks);
