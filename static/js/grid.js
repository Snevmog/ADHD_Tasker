//============================================================================
//Сетка по часам

let hourHeight = 48;
let dayView = "list";



//Минуты из времени
function minutesOf(time)
{
    return Number(time.slice(0, 2)) * 60 + Number(time.slice(3, 5));
}


//Время из минут
function timeOfMinutes(minutes)
{
    return String(Math.floor(minutes / 60)).padStart(2, "0") + ":" + String(minutes % 60).padStart(2, "0");
}


//Длительность текстом
function durationText(minutes)
{
    let hours = Math.floor(minutes / 60);
    let rest = minutes % 60;
    let parts = [];
    if (hours > 0)
    {
        parts.push(hours + " ч");
    }
    if (rest > 0)
    {
        parts.push(rest + " мин");
    }
    return parts.join(" ");
}


//Начало и конец дня в минутах
function dayBounds(days, day)
{
    let record = dayRecord(days, day) || dayRecord(days, null);
    let start = 8 * 60;
    let end = 23 * 60;
    if (record !== undefined)
    {
        start = minutesOf(record.day_start);
        end = minutesOf(record.day_end);
    }
    if (end <= start)
    {
        end = end + 24 * 60;
    }
    return { start: start, end: end };
}


//Поле времени дня
function boundField(value, isChanged, title, onChange)
{
    let old = timeOfMinutes(value % (24 * 60));
    let field = document.createElement("input");
    field.type = "text";
    field.inputMode = "numeric";
    field.className = "value-field bound";
    field.classList.toggle("bound-changed", isChanged);
    field.maxLength = 5;
    field.autocomplete = "off";
    field.value = old;
    field.setAttribute("aria-label", title);
    field.addEventListener("change", function ()
    {
        let time = parseTime(field.value);
        if (time === null || time === old)
        {
            field.value = old;
            return;
        }
        onChange(time);
    });
    field.addEventListener("keydown", function (event)
    {
        if (event.key === "Enter")
        {
            field.blur();
        }
    });

    let box = document.createElement("span");
    box.append(field);
    addClockButton(field);
    return box;
}


//Строка «Мой день» над сеткой
function boundsRow(days, day)
{
    let bounds = dayBounds(days, day);
    let isChanged = dayRecord(days, day) !== undefined;
    let start = timeOfMinutes(bounds.start % (24 * 60));
    let end = timeOfMinutes(bounds.end % (24 * 60));

    let row = document.createElement("div");
    row.className = "bounds-row";
    let title = document.createElement("span");
    title.textContent = "Мой день";

    let values = document.createElement("span");
    values.className = "bounds-values";
    let dash = document.createElement("span");
    dash.textContent = "–";
    values.append(boundField(bounds.start, isChanged, "Начало дня", async function (value)
    {
        await saveDay(days, day, value, end);
        showList();
    }), dash, boundField(bounds.end, isChanged, "Конец дня", async function (value)
    {
        await saveDay(days, day, start, value);
        showList();
    }));

    if (isChanged)
    {
        let reset = document.createElement("button");
        reset.type = "button";
        reset.className = "bounds-reset";
        reset.textContent = "Как обычно";
        reset.addEventListener("click", async function ()
        {
            await resetDay(days, day);
            showList();
        });
        values.append(reset);
    }

    row.append(title, values);
    return row;
}


//Отрезки задач дня
function dayBlocks(tasks)
{
    let blocks = tasks.map(function (task)
    {
        let start = minutesOf(task.time_start);
        let end = start + Math.round((task.estimate || 1) * 60);
        if (task.time_end !== null && minutesOf(task.time_end) > start)
        {
            end = minutesOf(task.time_end);
        }
        return { task: task, start: start, end: Math.min(end, 24 * 60), column: 0, columns: 1 };
    });
    blocks.sort(function (a, b)
    {
        return a.start - b.start || b.end - a.end;
    });
    return blocks;
}


//Колонки для пересекающихся задач
function placeBlocks(blocks)
{
    let group = [];
    let groupEnd = 0;
    for (let i of blocks.concat([null]))
    {
        if (i === null || i.start >= groupEnd)
        {
            let columns = 0;
            for (let j of group)
            {
                columns = Math.max(columns, j.column + 1);
            }
            for (let j of group)
            {
                j.columns = columns;
            }
            group = [];
            groupEnd = 0;
        }
        if (i === null)
        {
            break;
        }

        let used = group.filter(function (other)
        {
            return other.end > i.start;
        }).map(function (other)
        {
            return other.column;
        });
        while (used.includes(i.column))
        {
            i.column = i.column + 1;
        }
        group.push(i);
        groupEnd = Math.max(groupEnd, i.end);
    }
}


//Блок задачи
function gridBlock(block, top)
{
    let item = document.createElement("a");
    item.className = "grid-block";
    item.href = "/task.html?back=" + listBack + "&id=" + encodeURIComponent(block.task.id);
    item.classList.toggle("grid-busy", block.task.is_busy === true && !block.task.is_done);
    item.classList.toggle("task-done", block.task.is_done);
    item.classList.toggle("grid-short", block.end - block.start <= 60);
    item.classList.toggle("grid-tiny", block.end - block.start < 45);
    item.style.top = top(block.start) + 1 + "px";
    item.style.height = top(block.end) - top(block.start) - 2 + "px";
    item.style.left = "calc(54px + (100% - 56px) * " + block.column + " / " + block.columns + ")";
    item.style.width = "calc((100% - 56px) / " + block.columns + " - 2px)";

    let title = document.createElement("span");
    title.className = "task-title";
    let mark = document.createElement("span");
    mark.className = "strike-mark";
    title.append(mark, block.task.title);

    let meta = document.createElement("span");
    meta.className = "grid-meta";
    let time = document.createElement("span");
    time.textContent = timeOfMinutes(block.start) + "–" + timeOfMinutes(block.end);
    meta.append(time);

    let folder = listFolders.find(function (item)
    {
        return item.id === block.task.folder_id;
    });
    if (folder !== undefined && block.end - block.start > 60)
    {
        let part = metaPart("folder", folder.name);
        part.querySelector("svg").style.color = folder.color;
        meta.append(part);
    }

    item.append(title, meta);
    return item;
}


//Сетка дня
function dayGrid(tasks, day, bounds)
{
    let blocks = dayBlocks(tasks);
    placeBlocks(blocks);

    let from = Math.floor(bounds.start / 60) * 60;
    let to = Math.ceil(bounds.end / 60) * 60;
    for (let i of blocks)
    {
        from = Math.min(from, Math.floor(i.start / 60) * 60);
        to = Math.max(to, Math.ceil(i.end / 60) * 60);
    }

    let grid = document.createElement("div");
    grid.className = "grid-day";
    grid.style.height = (to - from) / 60 * hourHeight + 8 + "px";
    let top = function (minutes)
    {
        return (minutes - from) / 60 * hourHeight + 4;
    };

    for (let i = from; i <= to; i = i + 60)
    {
        let line = document.createElement("div");
        line.className = "grid-line";
        line.style.top = top(i) + "px";
        let hour = document.createElement("div");
        hour.className = "grid-hour";
        hour.style.top = top(i) + "px";
        hour.textContent = timeOfMinutes(i % (24 * 60));
        grid.append(line, hour);
    }

    let now = new Date().getHours() * 60 + new Date().getMinutes();
    let freeFrom = bounds.start;
    if (day === todayString())
    {
        freeFrom = Math.max(bounds.start, Math.ceil(now / 5) * 5);
    }
    if (day < todayString())
    {
        freeFrom = bounds.end;
    }

    let free = [];
    let cursor = freeFrom;
    for (let i of blocks)
    {
        if (Math.min(i.start, bounds.end) - cursor >= 30)
        {
            free.push([cursor, Math.min(i.start, bounds.end)]);
        }
        cursor = Math.max(cursor, i.end);
    }
    if (bounds.end - cursor >= 30)
    {
        free.push([cursor, bounds.end]);
    }
    for (let i of free)
    {
        let gap = document.createElement("div");
        gap.className = "grid-free";
        gap.style.top = top(i[0]) + "px";
        gap.style.height = top(i[1]) - top(i[0]) + "px";
        gap.textContent = "свободно " + durationText(i[1] - i[0]);
        grid.append(gap);
    }

    for (let i of blocks)
    {
        grid.append(gridBlock(i, top));
    }

    if (day === todayString() && now >= from && now <= to)
    {
        let past = document.createElement("div");
        past.className = "grid-past";
        past.style.height = top(now) + "px";
        let line = document.createElement("div");
        line.className = "grid-now";
        line.style.top = top(now) - 1 + "px";
        grid.append(past, line);
    }
    return grid;
}



//============================================================================
//Список или по часам

//Кнопки вида
function showViewTabs()
{
    for (let i of document.querySelectorAll(".view-tabs button"))
    {
        i.setAttribute("aria-pressed", String(i.dataset.view === dayView));
    }
}


//Выбор вида
function chooseView(name)
{
    dayView = name;
    try
    {
        localStorage.setItem("day_view", name);
    }
    catch (error)
    {
    }
    showList();
}


//Запуск переключателя
function startViewTabs()
{
    try
    {
        dayView = localStorage.getItem("day_view") || "list";
    }
    catch (error)
    {
    }
    for (let i of document.querySelectorAll(".view-tabs button"))
    {
        i.addEventListener("click", function ()
        {
            chooseView(i.dataset.view);
        });
    }
    setInterval(function ()
    {
        if (dayView === "grid")
        {
            showList();
        }
    }, 60000);
}
