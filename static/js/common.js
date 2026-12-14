//============================================================================
//Общее

let appVersion = "0.1";

let weekDays = ["вс", "пн", "вт", "ср", "чт", "пт", "сб"];
let weekDayNames = ["Воскресенье", "Понедельник", "Вторник", "Среда", "Четверг", "Пятница", "Суббота"];
let monthShort = ["янв", "фев", "мар", "апр", "мая", "июн", "июл", "авг", "сен", "окт", "ноя", "дек"];
let metaIcons = { repeat: '<svg width="12" height="12" viewBox="0 -1.45 12 12" fill="none" stroke="currentColor" stroke-width="1.4" stroke-linecap="round" stroke-linejoin="round"><path d="M9.8 4.6A4 4 0 0 0 2.4 4"></path><path d="M2.2 1.8v2.4h2.4"></path><path d="M2.2 7.4A4 4 0 0 0 9.6 8"></path><path d="M9.8 10.2V7.8H7.4"></path></svg>', folder: '<svg width="12" height="12" viewBox="0 -1.45 12 12"><circle cx="6" cy="6" r="4" fill="currentColor"></circle></svg>', deadline: '<svg width="12" height="12" viewBox="0 -1.45 12 12" fill="none" stroke="currentColor" stroke-width="1.4" stroke-linecap="round" stroke-linejoin="round"><path d="M3 11V1.5"></path><path d="M3 2h6.5L8 4.25 9.5 6.5H3" fill="currentColor"></path></svg>', count: '<svg width="12" height="12" viewBox="0 -1.45 12 12" fill="none" stroke="currentColor" stroke-width="1.4"><circle cx="6" cy="6" r="4.3"></circle></svg>', list: '<svg width="12" height="12" viewBox="0 -1.45 12 12" fill="none" stroke="currentColor" stroke-width="1.4"><rect x="1.9" y="1.9" width="8.2" height="8.2" rx="1.6"></rect></svg>', parent: '<svg width="12" height="12" viewBox="0 -1.45 12 12" fill="none" stroke="currentColor" stroke-width="1.4" stroke-linecap="round" stroke-linejoin="round"><path d="M2.5 1.5v4.5a2 2 0 0 0 2 2h5"></path><path d="M7.5 5.5 10 8l-2.5 2.5"></path></svg>', date: '<svg width="12" height="12" viewBox="0 -1.45 12 12" fill="none" stroke="currentColor" stroke-width="1.4" stroke-linecap="round" stroke-linejoin="round"><rect x="1.5" y="2.5" width="9" height="8" rx="1.5"></rect><path d="M1.5 5h9"></path></svg>', done: '<svg width="12" height="12" viewBox="0 -1.45 12 12" fill="none" stroke="currentColor" stroke-width="1.4" stroke-linecap="round" stroke-linejoin="round"><path d="M2.5 6.2 5 8.5 9.5 3.5"></path></svg>' };
let monthTitles = ["Январь", "Февраль", "Март", "Апрель", "Май", "Июнь", "Июль", "Август", "Сентябрь", "Октябрь", "Ноябрь", "Декабрь"];
let monthNames = ["января", "февраля", "марта", "апреля", "мая", "июня", "июля", "августа", "сентября", "октября", "ноября", "декабря"];

let menuItems = [{ page: "today", file: "/today.html", title: "Сегодня", icon: "<rect x='3' y='4.5' width='16' height='14' rx='2.5'></rect><path d='M3 9h16'></path><circle cx='11' cy='13.5' r='2' fill='currentColor' stroke='none'></circle>" }, { page: "calendar", file: "/calendar.html", title: "Календарь", icon: "<rect x='3' y='4.5' width='16' height='14' rx='2.5'></rect><path d='M3 9h16'></path><path d='M7 3v3'></path><path d='M15 3v3'></path>" }, { page: "all", file: "/all.html", title: "Все задачи", icon: "<path d='M4 6.5 5.5 8 8 5'></path><path d='M11 6.5h7'></path><path d='M4 12.5 5.5 14 8 11'></path><path d='M11 12.5h7'></path><path d='M11 18.5h7'></path><circle cx='5.8' cy='18' r='1.6'></circle>" }, { page: "finance", file: "/finance.html", title: "Финансы", icon: "<rect x='3' y='6' width='16' height='12' rx='2.5'></rect><path d='M15 12h4'></path><path d='M6 6V5a2 2 0 0 1 2-2h8'></path>" }, { page: "more", file: "/more.html", title: "Ещё", icon: "<circle cx='5' cy='11' r='1.2' fill='currentColor'></circle><circle cx='11' cy='11' r='1.2' fill='currentColor'></circle><circle cx='17' cy='11' r='1.2' fill='currentColor'></circle>" }];



//============================================================================
//Страница

//Нижнее меню
function drawMenu()
{
    let menu = document.getElementById("bottom_menu");
    if (menu === null)
    {
        return;
    }

    let currentPage = document.body.dataset.page;
    let menuHtml = "";

    for (let i of menuItems)
    {
        let currentMark = "";
        if (i.page === currentPage)
        {
            currentMark = " aria-current='page'";
        }

        menuHtml += "<a href='" + i.file + "'" + currentMark + "><svg width='22' height='22' viewBox='0 0 22 22' fill='none' stroke='currentColor' stroke-width='1.8' stroke-linecap='round' stroke-linejoin='round'>" + i.icon + "</svg><span>" + i.title + "</span></a>";
    }

    menu.innerHTML = "<div class='bottom-nav-inner'>" + menuHtml + "</div>";
}


//Дата текстом
function dateText(date)
{
    let text = weekDays[date.getDay()] + ", " + date.getDate() + " " + monthNames[date.getMonth()];
    return text;
}


//Дата строкой из времени
function dayString(time)
{
    let date = new Date(time);
    let text = date.getFullYear() + "-" + String(date.getMonth() + 1).padStart(2, "0") + "-" + String(date.getDate()).padStart(2, "0");
    return text;
}


//Дата и время строкой из времени
function timeKey(time)
{
    let date = new Date(time);
    let text = dayString(time) + " " + String(date.getHours()).padStart(2, "0") + ":" + String(date.getMinutes()).padStart(2, "0");
    return text;
}


//Сегодняшняя дата строкой
function todayString()
{
    return dayString(Date.now());
}


//Дата коротко
function shortDate(text)
{
    let parts = text.split("-");
    let date = new Date(Number(parts[0]), Number(parts[1]) - 1, Number(parts[2]));
    let today = new Date();
    today.setHours(0, 0, 0, 0);
    let days = Math.round((date - today) / (24 * 60 * 60 * 1000));

    let result = date.getDate() + " " + monthShort[date.getMonth()];
    if (days === 0)
    {
        result = "сегодня";
    }
    else if (days === 1)
    {
        result = "завтра";
    }
    else if (days === -1)
    {
        result = "вчера";
    }
    else if (date.getFullYear() !== today.getFullYear())
    {
        result = result + " " + date.getFullYear();
    }
    return result;
}


//Дата для кнопки
function rangeDate(text)
{
    let parts = text.split("-");
    let result = Number(parts[2]) + " " + monthShort[Number(parts[1]) - 1];
    if (Number(parts[0]) !== new Date().getFullYear())
    {
        result = result + " " + parts[0];
    }
    return result;
}


//Форма слова по числу
function wordForm(number, one, few, many)
{
    let lastTwo = number % 100;
    let last = number % 10;
    let word = many;

    if (lastTwo < 11 || lastTwo > 14)
    {
        if (last === 1)
        {
            word = one;
        }
        else if (last >= 2 && last <= 4)
        {
            word = few;
        }
    }

    return word;
}


//Сколько времени прошло
function agoText(seconds)
{
    let text = "только что";

    if (seconds >= 86400)
    {
        let days = Math.floor(seconds / 86400);
        text = days + " " + wordForm(days, "день", "дня", "дней") + " назад";
    }
    else if (seconds >= 3600)
    {
        let hours = Math.floor(seconds / 3600);
        text = hours + " " + wordForm(hours, "час", "часа", "часов") + " назад";
    }
    else if (seconds >= 60)
    {
        let minutes = Math.floor(seconds / 60);
        text = minutes + " мин назад";
    }

    return text;
}


//Строка списка входов
function sessionRow(session, serverTime, onEnd)
{
    let row = document.createElement("div");
    row.className = "row";

    let info = document.createElement("div");
    let device = document.createElement("div");
    device.textContent = session.device;
    info.append(device);

    let right = null;
    if (session.current)
    {
        right = document.createElement("span");
        right.className = "row-value";
        right.textContent = "это устройство";
    }
    else
    {
        let when = document.createElement("div");
        when.className = "row-note";
        when.textContent = agoText(serverTime - session.last_seen);
        info.append(when);

        right = document.createElement("button");
        right.type = "button";
        right.className = "row-action";
        right.textContent = "Завершить";
        right.addEventListener("click", function ()
        {
            onEnd(session.id);
        });
    }

    row.append(info, right);
    return row;
}


//Заголовок дня
function dayTitle(day)
{
    let parts = day.split("-");
    let date = new Date(Number(parts[0]), Number(parts[1]) - 1, Number(parts[2]));
    let title = shortDate(day);
    if (title === "сегодня" || title === "вчера")
    {
        return title[0].toUpperCase() + title.slice(1);
    }
    title = dateText(date);
    if (date.getFullYear() !== new Date().getFullYear())
    {
        title = title + " " + date.getFullYear();
    }
    return title;
}


//Дедлайн задачи текстом
function deadlineText(task)
{
    let text = shortDate(task.deadline_date);
    if (task.deadline_time !== null)
    {
        text = text + ", " + task.deadline_time;
    }
    return text;
}


//Дедлайн задачи со словом «до»
function deadlineLabel(task)
{
    if (task.deadline_date + " " + (task.deadline_time || "23:59") <= timeKey(Date.now()))
    {
        return "дедлайн был " + deadlineText(task);
    }

    let day = shortDate(task.deadline_date);
    if (day !== "сегодня" && day !== "завтра")
    {
        return "до " + deadlineText(task);
    }

    if (task.deadline_time !== null)
    {
        day = day + " до " + task.deadline_time;
    }
    return day;
}


//Часть второй строки задачи со значком
function metaPart(kind, text)
{
    let part = document.createElement("span");
    part.className = "meta-part meta-" + kind;
    part.innerHTML = metaIcons[kind];

    let words = document.createElement("span");
    words.textContent = text;
    part.append(words);
    return part;
}


//Сегодняшняя дата в шапке
function showTodayDate()
{
    let element = document.getElementById("today_date");
    if (element !== null)
    {
        let date = new Date();
        element.textContent = weekDayNames[date.getDay()] + ", " + date.getDate() + " " + monthNames[date.getMonth()];
    }
}


//Время из текста
function parseTime(text)
{
    let parts = text.trim().match(/^(\d{1,2})(?:[:.,\s]?(\d{2})|[:.,\s])?$/);
    if (parts === null)
    {
        return null;
    }

    let hours = Number(parts[1]);
    let minutes = Number(parts[2] || 0);
    if (hours > 23 || minutes > 59)
    {
        return null;
    }
    return String(hours).padStart(2, "0") + ":" + String(minutes).padStart(2, "0");
}


//Кнопка выбора времени у поля
function addClockButton(field)
{
    let wrap = document.createElement("span");
    wrap.className = "time-wrap";
    field.before(wrap);

    let button = document.createElement("span");
    button.className = "clock-button";
    button.innerHTML = '<svg width="16" height="16" viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="8" cy="8" r="6.2"></circle><path d="M8 4.6V8l2.3 1.5"></path></svg>';

    let picker = document.createElement("input");
    picker.type = "time";
    picker.className = "hidden-picker";
    picker.setAttribute("aria-label", "Выбрать время");
    picker.addEventListener("click", function ()
    {
        picker.value = parseTime(field.value) || "";
        if (picker.showPicker)
        {
            picker.showPicker();
        }
    });
    picker.addEventListener("change", function ()
    {
        if (picker.value === "")
        {
            return;
        }
        field.value = picker.value;
        field.dispatchEvent(new Event("input"));
        field.dispatchEvent(new Event("change"));
        field.dispatchEvent(new Event("blur"));
    });

    button.append(picker);
    wrap.append(button, field);
}


//Показать или скрыть пароль в своём поле
function togglePassword(button)
{
    let field = document.getElementById(button.dataset.field);
    let show = field.type === "password";
    let type = "password";
    let label = "Показать пароль";
    if (show)
    {
        type = "text";
        label = "Скрыть пароль";
    }

    field.type = type;
    button.classList.toggle("eye-open", show);
    button.setAttribute("aria-label", label);
}


//Глазки у полей пароля
function startEyeButtons()
{
    for (let i of document.querySelectorAll(".eye-button"))
    {
        i.addEventListener("click", function ()
        {
            togglePassword(i);
        });
    }
}


//Регистрация service worker
function registerServiceWorker()
{
    if ("serviceWorker" in navigator)
    {
        let hadOldVersion = navigator.serviceWorker.controller !== null;
        navigator.serviceWorker.addEventListener("controllerchange", function ()
        {
            if (hadOldVersion)
            {
                location.reload();
            }
        });

        navigator.serviceWorker.register("/sw.js").then(function (registration)
        {
            console.log("Service worker зарегистрирован:", registration.scope);
        }, function (error)
        {
            console.log("Service worker не зарегистрирован:", error);
        });
    }
}


//Запуск страницы
async function startPage()
{
    let userLogin = await dbGet("meta", "user_login");
    if (userLogin === undefined)
    {
        location.replace("/login.html");
        return;
    }

    drawMenu();
    showTodayDate();
    registerServiceWorker();
    startSync();
}



//============================================================================
//Подтверждение

//Окно подтверждения
function askConfirm(question, actionText, saveText)
{
    return new Promise(function (resolve)
    {
        let lastFocus = document.activeElement;
        let pageParts = [...document.body.children];

        let backdrop = document.createElement("div");
        backdrop.className = "sheet-backdrop confirm-backdrop";

        let sheet = document.createElement("div");
        sheet.className = "confirm-sheet";
        sheet.setAttribute("role", "alertdialog");
        sheet.setAttribute("aria-modal", "true");
        sheet.setAttribute("aria-describedby", "confirm_text");

        let box = document.createElement("div");
        box.className = "confirm-box";

        let text = document.createElement("div");
        text.className = "confirm-text";
        text.id = "confirm_text";
        text.textContent = question;

        let action = document.createElement("button");
        action.type = "button";
        action.className = "confirm-button confirm-action";
        action.textContent = actionText;

        let cancel = document.createElement("button");
        cancel.type = "button";
        cancel.className = "confirm-button confirm-cancel";
        cancel.textContent = "Отмена";

        let buttons = [action, cancel];
        box.append(text);
        if (saveText !== undefined)
        {
            let save = document.createElement("button");
            save.type = "button";
            save.className = "confirm-button confirm-save";
            save.textContent = saveText;
            save.addEventListener("click", function ()
            {
                close("save");
            });
            box.append(save);
            buttons.unshift(save);
        }
        box.append(action);
        sheet.append(box, cancel);
        backdrop.append(sheet);

        function close(answer)
        {
            window.removeEventListener("keydown", onKey, true);
            backdrop.remove();
            for (let i of pageParts)
            {
                i.inert = false;
            }
            if (lastFocus !== null)
            {
                lastFocus.focus();
            }
            resolve(answer);
        }

        function onKey(event)
        {
            if (event.key === "Escape")
            {
                event.preventDefault();
                event.stopPropagation();
                close(false);
            }
            else if (event.key === "Tab")
            {
                event.preventDefault();
                let next = buttons.indexOf(document.activeElement) + 1;
                buttons[next % buttons.length].focus();
            }
        }

        action.addEventListener("click", function ()
        {
            close(true);
        });
        cancel.addEventListener("click", function ()
        {
            close(false);
        });
        backdrop.addEventListener("click", function (event)
        {
            if (event.target === backdrop)
            {
                close(false);
            }
        });
        window.addEventListener("keydown", onKey, true);

        for (let i of pageParts)
        {
            i.inert = true;
        }
        document.body.append(backdrop);
        cancel.focus();
    });
}



//============================================================================
//Запуск

if (document.body.dataset.page !== "login" && document.body.dataset.page !== "admin")
{
    startPage();
}
