//============================================================================
//Перетаскивание задач

let pressed = null;
let pressTimer = null;
let dragRow = null;
let dragEnded = false;
let saveOrder = null;
let orderField = "day_order";
let redraw = null;



//Сохранение порядка
async function saveTaskOrder(ids)
{
    for (let i = 0; i < ids.length; i++)
    {
        let task = allTasks.find(function (item)
        {
            return item.id === ids[i];
        });
        if (task !== undefined && task[orderField] !== i + 1)
        {
            let fields = {};
            fields[orderField] = i + 1;
            await updateTask(task.id, fields);
        }
    }
}


//Задача вместе с раскрытыми подзадачами
function rowGroup(row)
{
    let group = [row];
    let next = row.nextElementSibling;
    while (next !== null && !next.classList.contains("task-level-0"))
    {
        group.push(next);
        next = next.nextElementSibling;
    }
    return group;
}


//Открытые задачи раздела
function openRows(list)
{
    return [...list.querySelectorAll(":scope > .task-level-0:not(.task-done)")];
}


//Нажатие на строку
function pressRow(event)
{
    dragEnded = false;
    let row = event.target.closest(".sort-list > .task-level-0:not(.task-done)");
    if (row === null || event.target.closest("button") !== null || event.button > 0)
    {
        return;
    }

    pressed = { x: event.clientX, y: event.clientY, row: row, isTouch: event.pointerType !== "mouse" };
    if (pressed.isTouch)
    {
        pressTimer = setTimeout(startDrag, 400);
    }
}


//Сдвиг задачи с подзадачами
function shiftGroup(group, offset)
{
    for (let i of group.rows)
    {
        i.style.transform = "";
        if (offset !== 0)
        {
            i.style.transform = "translateY(" + offset + "px)";
        }
    }
}


//Начало перетаскивания
function startDrag()
{
    let list = pressed.row.parentElement;
    let rows = openRows(list).filter(function (row)
    {
        return row.dataset.group === pressed.row.dataset.group;
    });
    let groups = rows.map(function (row)
    {
        let rows = rowGroup(row);
        let top = rows[0].getBoundingClientRect().top + window.scrollY;
        let bottom = rows[rows.length - 1].getBoundingClientRect().bottom + window.scrollY;
        return { rows: rows, top: top, height: bottom - top };
    });
    let index = groups.findIndex(function (group)
    {
        return group.rows[0] === pressed.row;
    });

    dragRow = { list: list, groups: groups, index: index, target: index, startY: pressed.y + window.scrollY };
    for (let i of groups)
    {
        for (let j of i.rows)
        {
            j.classList.add("row-shifting");
        }
    }
    for (let i of groups[index].rows)
    {
        i.classList.add("row-dragging");
    }
    if (navigator.vibrate)
    {
        navigator.vibrate(15);
    }
}


//Сброс нажатия
function cancelPress()
{
    clearTimeout(pressTimer);
    pressed = null;
}


//Движение с нажатием
function moveRow(event)
{
    if (pressed === null)
    {
        return;
    }

    if (dragRow === null)
    {
        let distance = Math.abs(event.clientX - pressed.x) + Math.abs(event.clientY - pressed.y);
        if (pressed.isTouch && distance > 8)
        {
            cancelPress();
        }
        else if (!pressed.isTouch && distance > 6)
        {
            startDrag();
        }
        return;
    }

    let groups = dragRow.groups;
    let moving = groups[dragRow.index];
    let first = groups[0].top;
    let last = groups[groups.length - 1].top + groups[groups.length - 1].height;
    let offset = event.clientY + window.scrollY - dragRow.startY;
    let highest = first - moving.top - 1;
    let lowest = last - moving.top - moving.height + 1;
    offset = Math.max(highest, Math.min(lowest, offset));

    let center = moving.top + moving.height / 2 + offset;
    dragRow.target = groups.filter(function (group, index)
    {
        return index !== dragRow.index && group.top + group.height / 2 < center;
    }).length;
    if (offset === highest)
    {
        dragRow.target = 0;
    }
    if (offset === lowest)
    {
        dragRow.target = groups.length - 1;
    }

    for (let i = 0; i < groups.length; i++)
    {
        let shift = 0;
        if (i === dragRow.index)
        {
            shift = offset;
        }
        else if (i > dragRow.index && i <= dragRow.target)
        {
            shift = -moving.height;
        }
        else if (i < dragRow.index && i >= dragRow.target)
        {
            shift = moving.height;
        }
        shiftGroup(groups[i], shift);
    }
}


//Конец перетаскивания
async function dropRow()
{
    clearTimeout(pressTimer);
    pressed = null;
    if (dragRow === null)
    {
        return;
    }

    let groups = dragRow.groups;
    let order = groups.filter(function (group, index)
    {
        return index !== dragRow.index;
    });
    order.splice(dragRow.target, 0, groups[dragRow.index]);

    let next = groups[groups.length - 1].rows[groups[groups.length - 1].rows.length - 1].nextElementSibling;
    for (let i of order)
    {
        for (let j of i.rows)
        {
            j.classList.remove("row-shifting", "row-dragging");
            j.style.transform = "";
            dragRow.list.insertBefore(j, next);
        }
    }
    dragRow = null;
    dragEnded = true;

    let ids = order.map(function (group)
    {
        return group.rows[0].dataset.id;
    });
    await saveOrder(ids);
    await redraw();
}


//Отмена перетаскивания
function cancelDrag()
{
    cancelPress();
    if (dragRow !== null)
    {
        dragRow = null;
        redraw();
    }
}


//Запуск перетаскивания
function startSorting(box)
{
    box.addEventListener("pointerdown", pressRow);
    box.addEventListener("dragstart", function (event)
    {
        event.preventDefault();
    });
    box.addEventListener("contextmenu", function (event)
    {
        if (pressed !== null || dragRow !== null)
        {
            event.preventDefault();
        }
    });
    box.addEventListener("click", function (event)
    {
        if (dragEnded)
        {
            event.preventDefault();
            event.stopPropagation();
            dragEnded = false;
        }
    }, true);
    document.addEventListener("pointermove", moveRow);
    document.addEventListener("pointerup", dropRow);
    document.addEventListener("pointercancel", cancelDrag);
    document.addEventListener("touchmove", function (event)
    {
        if (dragRow !== null)
        {
            event.preventDefault();
        }
    }, { passive: false });
}
