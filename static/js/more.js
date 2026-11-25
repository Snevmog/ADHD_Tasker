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
//Мой день

//Обычные начало и конец дня
async function showMyDay()
{
    let record = dayRecord(await getDays(), null);
    let start = "08:00";
    let end = "23:00";
    if (record !== undefined)
    {
        start = record.day_start;
        end = record.day_end;
    }
    document.getElementById("field_day_start").value = start;
    document.getElementById("field_day_end").value = end;
}


//Сохранение обычного дня
async function saveMyDay()
{
    let start = parseTime(document.getElementById("field_day_start").value);
    let end = parseTime(document.getElementById("field_day_end").value);
    if (start !== null && end !== null)
    {
        await saveDay(await getDays(), null, start, end);
    }
    await showMyDay();
}



//============================================================================
//Сведения

//Сведения о связи и данных
async function showInfo()
{
    let networkNames = { online: "есть", offline: "нет", unknown: "проверяю…" };
    document.getElementById("info_network").textContent = networkNames[networkState];
    document.getElementById("info_version").textContent = appVersion;

    let lastSync = await dbGet("meta", "last_sync");
    if (lastSync)
    {
        let date = new Date(lastSync);
        let timeText = String(date.getHours()).padStart(2, "0") + ":" + String(date.getMinutes()).padStart(2, "0");
        document.getElementById("info_last_sync").textContent = dateText(date) + ", " + timeText;
    }

    document.getElementById("info_queue").textContent = await dbCount("queue");
}


setInterval(showInfo, 3000);
setTimeout(showInfo, 300);



//============================================================================
//Входы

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

    await syncData();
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


//============================================================================
//Смена пароля

let passwordFields = ["field_current", "field_new", "field_new_repeat"];
let passwordNote = "Не меньше 8 символов. На других устройствах после смены нужно будет войти заново.";



//Сообщение в окне смены пароля
function showPasswordMessage(text, type)
{
    let element = document.getElementById("password_message");
    element.textContent = text;
    element.dataset.type = type;
}


//Очистка окна смены пароля
function clearPasswordSheet()
{
    document.getElementById("password_form").reset();
    for (let i of document.querySelectorAll("#password_form .eye-open"))
    {
        togglePassword(i);
    }
    showPasswordMessage(passwordNote, "note");
}


//Открытие окна смены пароля
async function openPasswordSheet()
{
    clearPasswordSheet();
    document.getElementById("password_login").value = await dbGet("meta", "user_login") || "";
    document.getElementById("password_done").hidden = true;
    document.getElementById("password_sheet").hidden = false;
    document.getElementById("field_current").focus();
}


//Закрытие окна смены пароля
async function closePasswordSheet()
{
    let typed = passwordFields.some(function (id)
    {
        return document.getElementById(id).value !== "";
    });
    if (typed && !await askConfirm("Выйти без сохранения?", "Выйти"))
    {
        return;
    }

    document.getElementById("password_sheet").hidden = true;
    clearPasswordSheet();
    document.getElementById("password_button").focus();
}


//Сохранение нового пароля
async function savePassword(event)
{
    event.preventDefault();

    let currentPassword = document.getElementById("field_current").value;
    let newPassword = document.getElementById("field_new").value;
    let repeat = document.getElementById("field_new_repeat").value;

    if (currentPassword === "")
    {
        showPasswordMessage("Введите текущий пароль", "error");
        document.getElementById("field_current").focus();
        return;
    }
    if (newPassword.length < 8)
    {
        showPasswordMessage("Новый пароль – не меньше 8 символов", "error");
        document.getElementById("field_new").focus();
        return;
    }
    if (newPassword === currentPassword)
    {
        showPasswordMessage("Новый пароль совпадает с текущим – придумайте другой", "error");
        document.getElementById("field_new").focus();
        return;
    }
    if (newPassword !== repeat)
    {
        showPasswordMessage("Пароли не совпадают", "error");
        document.getElementById("field_new_repeat").focus();
        return;
    }

    let button = document.getElementById("password_save");
    button.disabled = true;
    let answer = null;

    try
    {
        answer = await sendToServer("/api/password", { current_password: currentPassword, new_password: newPassword });
    }
    catch (error)
    {
        showPasswordMessage("Нет связи с сервером – сменить пароль можно только с интернетом", "error");
    }

    button.disabled = false;
    if (answer === null)
    {
        return;
    }

    if (answer.status !== "ok")
    {
        showPasswordMessage(answer.message, "error");
        document.getElementById("field_current").focus();
        await checkServer();
        return;
    }

    document.getElementById("password_sheet").hidden = true;
    clearPasswordSheet();
    document.getElementById("password_done").hidden = false;
    await showSessions();
}


document.getElementById("password_button").addEventListener("click", openPasswordSheet);
document.getElementById("password_cancel").addEventListener("click", closePasswordSheet);
document.getElementById("password_form").addEventListener("submit", savePassword);
startEyeButtons();
document.getElementById("password_sheet").addEventListener("click", function (event)
{
    if (event.target.id === "password_sheet")
    {
        closePasswordSheet();
    }
});
document.addEventListener("keydown", function (event)
{
    if (event.key === "Escape" && !document.getElementById("password_sheet").hidden)
    {
        closePasswordSheet();
    }
});



//============================================================================
//Запуск

document.getElementById("logout_button").addEventListener("click", function ()
{
    logout(false);
});

for (let i of [document.getElementById("field_day_start"), document.getElementById("field_day_end")])
{
    addClockButton(i);
    i.addEventListener("change", saveMyDay);
    i.addEventListener("keydown", function (event)
    {
        if (event.key === "Enter")
        {
            i.blur();
        }
    });
}

window.addEventListener("online", showSessions);
window.addEventListener("datachange", showMyDay);
showUserLogin();
showSessions();
showMyDay();
