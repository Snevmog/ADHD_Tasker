//============================================================================
//Общее

let appVersion = "0.1";

let weekDays = ["вс", "пн", "вт", "ср", "чт", "пт", "сб"];
let monthShort = ["янв", "фев", "мар", "апр", "мая", "июн", "июл", "авг", "сен", "окт", "ноя", "дек"];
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
    else if (date.getFullYear() !== today.getFullYear())
    {
        result = result + " " + date.getFullYear();
    }
    return result;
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


//Сегодняшняя дата в шапке
function showTodayDate()
{
    let element = document.getElementById("today_date");
    if (element !== null)
    {
        element.textContent = dateText(new Date());
    }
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

//Окно подтверждения, по умолчанию «Отмена»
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

if (document.body.dataset.page !== "login")
{
    startPage();
}
