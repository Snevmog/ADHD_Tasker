//============================================================================
//Список в описании

let checklist = [];
let checkMark = '<svg width="12" height="12" viewBox="0 0 12 12" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M2.5 6.2 5 8.5 9.5 3.5"></path></svg>';



//Новый номер пункта
function checkItemId()
{
    return Math.random().toString(36).slice(2, 10);
}


//Строка пункта
function checkRow(item)
{
    let row = document.createElement("div");
    row.className = "check-row";
    row.classList.toggle("check-done", item.done);

    let box = document.createElement("button");
    box.type = "button";
    box.className = "check-box";
    box.setAttribute("aria-label", "Отмечено");
    box.setAttribute("aria-pressed", String(item.done));
    box.innerHTML = checkMark;
    box.addEventListener("click", function ()
    {
        toggleCheckItem(item.id);
    });

    let field = document.createElement("input");
    field.type = "text";
    field.className = "check-field";
    field.value = item.text;
    field.placeholder = "Пункт";
    field.maxLength = 200;
    field.autocomplete = "off";
    field.dataset.id = item.id;
    field.addEventListener("input", function ()
    {
        item.text = field.value;
    });
    field.addEventListener("keydown", function (event)
    {
        if (event.key === "Enter")
        {
            event.preventDefault();
            if (field.value.trim() === "")
            {
                field.blur();
            }
            else
            {
                addCheckItem(item.id);
            }
        }
        else if (event.key === "Backspace" && field.value === "")
        {
            event.preventDefault();
            removeCheckItem(item.id, true);
        }
    });
    field.addEventListener("blur", function ()
    {
        if (field.value.trim() === "" && checklist.includes(item))
        {
            removeCheckItem(item.id, false);
        }
        else if (item.done)
        {
            showCheckText(text, field);
        }
    });

    let text = document.createElement("span");
    text.className = "check-text";
    text.addEventListener("click", function ()
    {
        editCheckField(field);
    });
    showCheckText(text, field);
    field.hidden = item.done;
    text.hidden = !item.done;

    row.append(box, text, field);
    return row;
}


//Зачёркнутый текст пункта
function showCheckText(text, field)
{
    let mark = document.createElement("span");
    mark.className = "strike-mark";
    text.replaceChildren(mark, field.value.trim());
    text.hidden = false;
    field.hidden = true;
}


//Правка отмеченного пункта
function editCheckField(field)
{
    field.previousElementSibling.hidden = true;
    field.hidden = false;
    field.focus();
    field.setSelectionRange(field.value.length, field.value.length);
}


//Отрисовка списка
function showChecklist()
{
    let list = document.getElementById("check_list");
    list.replaceChildren(...checklist.map(checkRow));
    document.getElementById("check_add").textContent = "+ Пункт";
    if (checklist.length === 0)
    {
        document.getElementById("check_add").textContent = "+ Список";
    }
}


//Поле пункта
function checkField(id)
{
    return document.querySelector(".check-field[data-id='" + id + "']");
}


//Новый пункт
function addCheckItem(afterId)
{
    let item = { id: checkItemId(), text: "", done: false };
    let index = checklist.findIndex(function (other)
    {
        return other.id === afterId;
    });
    if (index === -1)
    {
        checklist.push(item);
    }
    else
    {
        checklist.splice(index + 1, 0, item);
    }

    showChecklist();
    checkField(item.id).focus();
}


//Удаление пункта
function removeCheckItem(id, focusPrevious)
{
    let index = checklist.findIndex(function (item)
    {
        return item.id === id;
    });
    if (index === -1)
    {
        return;
    }

    checklist.splice(index, 1);
    showChecklist();
    if (focusPrevious && index > 0)
    {
        editCheckField(checkField(checklist[index - 1].id));
    }
}


//Отметка пункта
async function toggleCheckItem(id)
{
    let item = checklist.find(function (other)
    {
        return other.id === id;
    });
    item.done = !item.done;
    showChecklist();

    if (originalTask === null)
    {
        return;
    }

    let saved = checklistItems(originalTask);
    let savedItem = saved.find(function (other)
    {
        return other.id === id;
    });
    if (savedItem !== undefined)
    {
        savedItem.done = item.done;
        originalTask.checklist = JSON.stringify(saved);
        await updateTask(taskId, { checklist: originalTask.checklist });
    }
}


//Список для сохранения
function checklistValue()
{
    let items = [];
    for (let i of checklist)
    {
        let text = i.text.trim();
        if (text !== "")
        {
            items.push({ id: i.id, text: text, done: i.done });
        }
    }

    if (items.length === 0)
    {
        return "";
    }
    return JSON.stringify(items);
}


//Снимок пунктов
function checklistState()
{
    let texts = checklist.map(function (item)
    {
        return item.text.trim();
    }).filter(function (text)
    {
        return text !== "";
    });
    return texts.join("\n");
}


//Запуск списка
function startChecklist()
{
    if (originalTask !== null)
    {
        checklist = checklistItems(originalTask);
    }
    showChecklist();
    document.getElementById("check_add").addEventListener("click", function ()
    {
        addCheckItem(null);
    });
}
