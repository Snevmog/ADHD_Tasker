//============================================================================
//Календарь

let shownYear = 0;
let shownMonth = 0;
let selectedDay = "";
let sheetYear = 0;
let swipeStart = null;
let swiped = false;
let dayEmpty = document.getElementById("day_empty");
let shownTasks = [];



//Дата из строки
function dateFromKey(key)
{
    let parts = key.split("-");
    return new Date(Number(parts[0]), Number(parts[1]) - 1, Number(parts[2]));
}


//Выбор дня
function chooseDay(key)
{
    let date = dateFromKey(key);
    selectedDay = key;
    shownYear = date.getFullYear();
    shownMonth = date.getMonth();
    try
    {
        sessionStorage.setItem("calendar_day", key);
    }
    catch (error)
    {
    }
    showList();
}


//Переход на месяц
function openMonth(year, month)
{
    let date = new Date(year, month, 1);
    let today = dateFromKey(todayString());
    let key = dayString(date.getTime());
    if (date.getFullYear() === today.getFullYear() && date.getMonth() === today.getMonth())
    {
        key = todayString();
    }
    chooseDay(key);
}


//Листание на месяц
function shiftMonth(step)
{
    openMonth(shownYear, shownMonth + step);
}



//============================================================================
//Месяц

//Задачи и повторы на дни
function tasksWithRepeats(fromKey, toKey)
{
    let tasks = allTasks.slice();
    for (let i of allTasks)
    {
        if (i.is_done || !isRepeating(i))
        {
            continue;
        }

        let start = i.date;
        if (start < fromKey)
        {
            start = shiftKey(fromKey, -1);
        }
        let key = nextRepeatDate(i, start);
        while (key !== null && key <= toKey)
        {
            tasks.push(repeatCopy(i, key));
            key = nextRepeatDate(i, key);
        }
    }
    return tasks;
}


//Дедлайны дня
function deadlinesOf(key)
{
    let tasks = shownTasks.filter(function (task)
    {
        return !task.is_done && task.deadline_date === key;
    });
    tasks.sort(function (a, b)
    {
        return compareKeys(a.deadline_time, b.deadline_time) || a.created_at - b.created_at;
    });
    return tasks;
}


//Цвет папки задачи
function taskColor(task)
{
    let root = task;
    let parents = listParents(task);
    if (parents.length > 0)
    {
        root = parents[parents.length - 1];
    }

    let folder = listFolders.find(function (item)
    {
        return item.id === root.folder_id;
    });
    if (folder === undefined)
    {
        return "var(--muted)";
    }
    return folder.color;
}


//Кнопка дня
function dayButton(date)
{
    let key = dayString(date.getTime());
    let button = document.createElement("button");
    button.type = "button";
    button.className = "cal-day";
    button.classList.toggle("cal-other", date.getMonth() !== shownMonth);
    button.classList.toggle("cal-today", key === todayString());
    button.classList.toggle("cal-selected", key === selectedDay);
    button.setAttribute("aria-pressed", String(key === selectedDay));
    button.setAttribute("aria-label", date.getDate() + " " + monthNames[date.getMonth()]);

    let number = document.createElement("span");
    number.className = "cal-num";
    number.textContent = date.getDate();

    let busy = shownTasks.filter(function (task)
    {
        return busyOn(task, key);
    });
    button.classList.toggle("cal-busy", busy.length > 0);
    button.append(number);
    let marked = busy.find(function (task)
    {
        return task.busy_label;
    });
    if (marked !== undefined)
    {
        button.dataset.label = marked.busy_label;
    }

    let dots = document.createElement("span");
    dots.className = "cal-dots";
    for (let i of deadlinesOf(key).slice(0, 3))
    {
        let dot = document.createElement("span");
        dot.className = "cal-dot";
        dot.style.background = taskColor(i);
        dots.append(dot);
    }

    button.append(dots);
    button.addEventListener("click", function ()
    {
        chooseDay(key);
    });
    return button;
}


//Ссылка на сегодня
function showTodayLink()
{
    let today = dateFromKey(todayString());
    let difference = (shownYear - today.getFullYear()) * 12 + shownMonth - today.getMonth();
    let link = document.getElementById("go_today");
    link.hidden = difference === 0;
    link.classList.toggle("go-back", difference > 0);
}


//Отрисовка месяца
function showMonth()
{
    document.getElementById("month_title").textContent = monthTitles[shownMonth] + " " + shownYear;

    let grid = document.getElementById("month_grid");
    grid.replaceChildren();
    let shift = (new Date(shownYear, shownMonth, 1).getDay() + 6) % 7;
    shownTasks = tasksWithRepeats(dayString(new Date(shownYear, shownMonth, 1 - shift).getTime()), dayString(new Date(shownYear, shownMonth, 42 - shift).getTime()));
    for (let i = 0; i < 42; i++)
    {
        let date = new Date(shownYear, shownMonth, 1 - shift + i);
        if (i % 7 === 0 && i > 0 && date.getMonth() !== shownMonth)
        {
            break;
        }
        grid.append(dayButton(date));
    }

    showBusyLabels();
    showTodayLink();
}


//Подписи занятых дней
function showBusyLabels()
{
    let cells = [...document.querySelectorAll("#month_grid .cal-day")];
    for (let i = 0; i < cells.length; i++)
    {
        if (!cells[i].classList.contains("cal-busy"))
        {
            continue;
        }

        let startsRun = i % 7 === 0 || !cells[i - 1].classList.contains("cal-busy");
        let endsRun = i % 7 === 6 || i + 1 >= cells.length || !cells[i + 1].classList.contains("cal-busy");
        let cap = document.createElement("span");
        cap.className = "cal-cap";
        cap.classList.toggle("cap-start", startsRun);
        cap.classList.toggle("cap-end", endsRun);
        cells[i].prepend(cap);
        if (!startsRun)
        {
            continue;
        }

        let length = 1;
        while (i + length < cells.length && (i + length) % 7 !== 0 && cells[i + length].classList.contains("cal-busy"))
        {
            length = length + 1;
        }
        let label = "";
        for (let j = i; j < i + length && label === ""; j++)
        {
            label = cells[j].dataset.label || "";
        }
        if (label === "")
        {
            continue;
        }

        let run = document.createElement("span");
        run.className = "cal-run";
        run.style.width = "calc(" + length * 100 + "% - 8px)";
        run.textContent = label;
        cells[i].append(run);
    }
}



//============================================================================
//День

//Подпись раздела дня
function dayLabel(kind, text)
{
    let label = document.createElement("div");
    label.className = "cal-label";
    if (kind === "")
    {
        label.textContent = text;
    }
    else
    {
        label.append(metaPart(kind, text));
    }
    return label;
}


//Список задач дня
function dayList(tasks)
{
    let list = document.createElement("div");
    list.className = "list";
    for (let i of tasks)
    {
        list.append(...taskRows(i, 0));
    }
    return list;
}


//Место задачи в дне
function dayOrderOf(task)
{
    if (task.day_order === null || task.day_order === undefined)
    {
        return Number.MAX_SAFE_INTEGER;
    }
    return task.day_order;
}


//Порядок задач дня
function compareDayPlan(a, b)
{
    if (a.is_done !== b.is_done)
    {
        return Number(a.is_done) - Number(b.is_done);
    }
    if (a.is_done)
    {
        return doneTime(a) - doneTime(b);
    }
    if (busyAllDay(a) !== busyAllDay(b))
    {
        return Number(busyAllDay(b)) - Number(busyAllDay(a));
    }
    if ((a.time_start === null) !== (b.time_start === null))
    {
        return Number(a.time_start === null) - Number(b.time_start === null);
    }
    return compareKeys(a.time_start, b.time_start) || dayOrderOf(a) - dayOrderOf(b) || a.created_at - b.created_at;
}


//Отрисовка дня
async function showDay()
{
    shownDay = selectedDay;
    let date = dateFromKey(selectedDay);
    let title = weekDayNames[date.getDay()];
    if (selectedDay === todayString())
    {
        title = "Сегодня";
    }
    document.getElementById("day_title").textContent = title + ", " + date.getDate() + " " + monthNames[date.getMonth()];

    let deadlines = deadlinesOf(selectedDay).filter(function (task)
    {
        return task.date !== selectedDay;
    });
    let plan = shownTasks.filter(function (task)
    {
        return task.date === selectedDay || busyOn(task, selectedDay);
    });
    plan.sort(compareDayPlan);

    let box = document.getElementById("day_sections");
    box.replaceChildren();
    if (deadlines.length > 0)
    {
        box.append(dayLabel("deadline", "Дедлайны"), dayList(deadlines));
    }
    if (dayView === "grid")
    {
        let timed = plan.filter(function (task)
        {
            return task.date === selectedDay && task.time_start !== null;
        });
        let untimed = plan.filter(function (task)
        {
            return !timed.includes(task);
        });
        let days = await getDays();
        box.append(boundsRow(days, selectedDay), dayGrid(timed, selectedDay, dayBounds(days, selectedDay)));
        if (untimed.length > 0)
        {
            box.append(dayLabel("", "Без времени"), dayList(untimed));
        }
    }
    else if (plan.length > 0)
    {
        box.append(dayLabel("", "План на день"), dayList(plan));
    }
    showViewTabs();
    dayEmpty.hidden = deadlines.length + plan.length > 0 || dayView === "grid";
    box.append(dayEmpty);

    document.getElementById("add_task").href = "/task.html?back=calendar&date=" + selectedDay;
}


//Отрисовка календаря
async function showList()
{
    await loadList();
    showMonth();
    await showDay();
}



//============================================================================
//Выбор месяца

//Месяцы в окне
function showMonthList()
{
    document.getElementById("sheet_year").textContent = sheetYear;
    let today = dateFromKey(todayString());
    let list = document.getElementById("month_list");
    list.replaceChildren();
    for (let i = 0; i < 12; i++)
    {
        let button = document.createElement("button");
        button.type = "button";
        button.textContent = monthTitles[i];
        button.classList.toggle("month-now", sheetYear === today.getFullYear() && i === today.getMonth());
        button.classList.toggle("month-open", sheetYear === shownYear && i === shownMonth);
        button.addEventListener("click", function ()
        {
            toggleMonthSheet(false);
            openMonth(sheetYear, i);
        });
        list.append(button);
    }
}


//Открытие и закрытие окна месяцев
function toggleMonthSheet(isOpen)
{
    if (isOpen)
    {
        sheetYear = shownYear;
        showMonthList();
    }
    document.getElementById("month_sheet").hidden = !isOpen;
}


//Листание года
function shiftYear(step)
{
    sheetYear = sheetYear + step;
    showMonthList();
}



//============================================================================
//Листание пальцем

//Начало касания
function startSwipe(event)
{
    swiped = false;
    swipeStart = { x: event.clientX, y: event.clientY };
}


//Конец касания
function endSwipe(event)
{
    if (swipeStart === null)
    {
        return;
    }

    let dx = event.clientX - swipeStart.x;
    let dy = event.clientY - swipeStart.y;
    swipeStart = null;
    if (Math.abs(dx) > 50 && Math.abs(dx) > Math.abs(dy) * 1.5)
    {
        swiped = true;
        if (dx < 0)
        {
            shiftMonth(1);
        }
        else
        {
            shiftMonth(-1);
        }
    }
}



//============================================================================
//Запуск

listBack = "calendar";
startViewTabs();
selectedDay = todayString();
try
{
    selectedDay = sessionStorage.getItem("calendar_day") || todayString();
}
catch (error)
{
}
shownYear = dateFromKey(selectedDay).getFullYear();
shownMonth = dateFromKey(selectedDay).getMonth();

document.getElementById("month_prev").addEventListener("click", function ()
{
    shiftMonth(-1);
});
document.getElementById("month_next").addEventListener("click", function ()
{
    shiftMonth(1);
});
document.getElementById("go_today").addEventListener("click", function (event)
{
    event.preventDefault();
    chooseDay(todayString());
});
document.getElementById("month_button").addEventListener("click", function ()
{
    toggleMonthSheet(true);
});
document.getElementById("sheet_today").addEventListener("click", function ()
{
    toggleMonthSheet(false);
    chooseDay(todayString());
});
document.getElementById("year_prev").addEventListener("click", function ()
{
    shiftYear(-1);
});
document.getElementById("year_next").addEventListener("click", function ()
{
    shiftYear(1);
});
document.getElementById("month_sheet").addEventListener("click", function (event)
{
    if (event.target.id === "month_sheet")
    {
        toggleMonthSheet(false);
    }
});
document.addEventListener("keydown", function (event)
{
    if (event.key === "Escape")
    {
        toggleMonthSheet(false);
    }
});

let monthGrid = document.getElementById("month_grid");
monthGrid.addEventListener("pointerdown", startSwipe);
monthGrid.addEventListener("pointerup", endSwipe);
monthGrid.addEventListener("pointercancel", function ()
{
    swipeStart = null;
});
monthGrid.addEventListener("click", function (event)
{
    if (swiped)
    {
        event.preventDefault();
        event.stopPropagation();
        swiped = false;
    }
}, true);
window.addEventListener("pageshow", showList);
window.addEventListener("datachange", showList);
