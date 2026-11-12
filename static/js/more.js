//============================================================================
//Тема

//Кнопки темы
function showThemeButtons()
{
    let buttons = document.querySelectorAll("#theme_switch button");
    for (let i of buttons)
    {
        if (i.dataset.themeValue === savedTheme)
        {
            i.setAttribute("aria-pressed", "true");
        }
        else
        {
            i.setAttribute("aria-pressed", "false");
        }
    }
}


//Выбор темы
function chooseTheme(theme)
{
    savedTheme = theme;

    try
    {
        localStorage.setItem("theme", theme);
    }
    catch (error)
    {
        console.log("Тему не удалось запомнить:", error);
    }

    if (theme === "system")
    {
        delete document.documentElement.dataset.theme;
    }
    else
    {
        document.documentElement.dataset.theme = theme;
    }

    showThemeButtons();
}


for (let i of document.querySelectorAll("#theme_switch button"))
{
    i.addEventListener("click", function ()
    {
        chooseTheme(i.dataset.themeValue);
    });
}

showThemeButtons();



//============================================================================
//Сведения

//Сведения о связи и данных
async function showInfo()
{
    let networkNames = { online: "есть", offline: "нет", unknown: "проверяю…" };
    document.getElementById("info_network").textContent = networkNames[networkState];
    document.getElementById("info_version").textContent = appVersion;

    let lastContact = await dbGet("meta", "last_server_contact");
    if (lastContact)
    {
        let date = new Date(lastContact * 1000);
        let timeText = String(date.getHours()).padStart(2, "0") + ":" + String(date.getMinutes()).padStart(2, "0");
        document.getElementById("info_last_contact").textContent = dateText(date) + ", " + timeText;
    }

    document.getElementById("info_queue").textContent = await dbCount("queue");
}


setInterval(showInfo, 3000);
setTimeout(showInfo, 300);



//============================================================================
//Входы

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
function sessionRow(session, serverTime)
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
            endSession(session.id);
        });
    }

    row.append(info, right);
    return row;
}


//Список входов
async function showSessions()
{
    let list = document.getElementById("sessions_list");
    let answer = null;

    try
    {
        answer = await askServer("/api/sessions");
    }
    catch (error)
    {
        answer = null;
    }

    list.replaceChildren();

    if (answer === null || answer.status !== "ok")
    {
        let row = document.createElement("div");
        row.className = "row";
        let note = document.createElement("span");
        note.className = "row-value";
        note.textContent = "Список входов виден только с интернетом";
        row.append(note);
        list.append(row);
        return;
    }

    for (let i of answer.sessions)
    {
        list.append(sessionRow(i, answer.server_time));
    }

    let everywhereButton = document.createElement("button");
    everywhereButton.type = "button";
    everywhereButton.className = "list-button";
    everywhereButton.textContent = "Выйти на всех устройствах";
    everywhereButton.addEventListener("click", function ()
    {
        logout(true);
    });
    list.append(everywhereButton);
}


//Завершение входа на другом устройстве
async function endSession(sessionId)
{
    try
    {
        await sendToServer("/api/sessions/end", { id: sessionId });
    }
    catch (error)
    {
        alert("Нет связи с сервером");
    }

    await showSessions();
}


//Выход
async function logout(everywhere)
{
    let question = "Выйти из аккаунта?";
    if (everywhere)
    {
        question = "Выйти на всех устройствах?";
    }

    let count = await dbCount("queue");
    if (count > 0)
    {
        question = "Не отправлено изменений: " + count + ". После выхода они пропадут. Всё равно выйти?";
    }

    if (!await askConfirm(question, "Выйти"))
    {
        return;
    }

    try
    {
        await sendToServer("/api/logout", { everywhere: everywhere });
    }
    catch (error)
    {
        alert("Нет связи с сервером – выйти можно только с интернетом");
        return;
    }

    await dbDeleteAll();
    location.replace("/login.html");
}


//Логин в шапке
async function showUserLogin()
{
    let userLogin = await dbGet("meta", "user_login");
    if (userLogin !== undefined)
    {
        document.getElementById("user_login").textContent = userLogin;
    }
}


document.getElementById("logout_button").addEventListener("click", function ()
{
    logout(false);
});

window.addEventListener("online", showSessions);
showUserLogin();
showSessions();
