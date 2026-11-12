//============================================================================
//Общее

let appVersion = "0.1";

let weekDays = ["вс", "пн", "вт", "ср", "чт", "пт", "сб"];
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


//Сегодняшняя дата в шапке
function showTodayDate()
{
    let element = document.getElementById("today_date");
    if (element !== null)
    {
        element.textContent = dateText(new Date());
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
//Запуск

if (document.body.dataset.page !== "login")
{
    startPage();
}
