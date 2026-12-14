//============================================================================
//Админка

let checkIcon = '<svg width="16" height="16" viewBox="0 -1 16 16" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M3.5 8.5 6.5 11.5 12.5 4.5"></path></svg>';
let arrowIcon = '<svg width="16" height="16" viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M4 6l4 4 4-4"></path></svg>';

let adminTab = "users";
let adminId = null;
let serverNow = 0;
let searchTimer = null;

let usersShown = [];
let openedUser = null;
let codeUserId = null;

let logOffset = 0;
let logFrom = "";
let logTo = "";
let logDay = "";
let logGroup = null;

let tableName = "tasks";
let tableOffset = 0;
let tableData = null;
let openedRecord = null;



//============================================================================
//Общее

//Запрос к серверу админки
async function askAdmin(path, data)
{
    let answer = null;

    try
    {
        if (data === undefined)
        {
            answer = await askServer(path);
        }
        else
        {
            answer = await sendToServer(path, data);
        }
    }
    catch (error)
    {
        answer = { status: "error", message: "Нет связи с сервером – управление работает только с интернетом" };
    }

    if (answer.status === "error" && answer.message === "Нужен вход администратора")
    {
        location.replace("/login.html");
    }

    return answer;
}


//Время часами и минутами
function clockText(seconds)
{
    let date = new Date(seconds * 1000);
    let text = String(date.getHours()).padStart(2, "0") + ":" + String(date.getMinutes()).padStart(2, "0");
    return text;
}


//Дата полностью
function fullDate(seconds)
{
    let date = new Date(seconds * 1000);
    let text = date.getDate() + " " + monthNames[date.getMonth()];
    if (date.getFullYear() !== new Date().getFullYear())
    {
        text = text + " " + date.getFullYear();
    }
    return text;
}


//Число с пробелами
function numberText(value)
{
    let text = String(value).replace(/\B(?=(\d{3})+(?!\d))/g, "\u00a0");
    return text;
}


//Строка «название – значение»
function infoRow(name, value)
{
    let row = document.createElement("div");
    row.className = "row";

    let label = document.createElement("span");
    label.textContent = name;

    let text = document.createElement("span");
    text.className = "row-value admin-info";
    text.textContent = value;

    row.append(label, text);
    return row;
}


//Строка с подписью снизу
function metaRow(title, meta, right, isButton, isFaint)
{
    let row = document.createElement("div");
    if (isButton)
    {
        row = document.createElement("button");
        row.type = "button";
    }
    row.className = "row";
    if (isButton)
    {
        row.classList.add("row-button");
    }

    let text = document.createElement("span");
    text.className = "money-op";

    let name = document.createElement("span");
    name.className = "money-op-title";
    if (isFaint)
    {
        name.classList.add("money-faint");
    }
    name.textContent = title;

    let line = document.createElement("span");
    line.className = "task-meta";
    line.textContent = meta.join(", ");

    let value = document.createElement("span");
    value.className = "row-value";
    value.textContent = right;

    text.append(name, line);
    row.append(text, value);
    return row;
}


//Строка с галочкой
function checkRow(name, value, isChecked, onClick)
{
    let row = document.createElement("button");
    row.type = "button";
    row.className = "row row-button filter-row";

    let text = document.createElement("span");
    text.className = "money-name";
    text.textContent = name;

    let right = document.createElement("span");
    right.className = "money-right";
    if (value !== "")
    {
        let amount = document.createElement("span");
        amount.className = "money-value money-faint";
        amount.textContent = value;
        right.append(amount);
    }

    let mark = document.createElement("span");
    mark.className = "filter-check";
    if (isChecked)
    {
        mark.innerHTML = checkIcon;
    }

    right.append(mark);
    row.append(text, right);
    row.addEventListener("click", onClick);
    return row;
}


//Открыть окно
function openSheet(id)
{
    document.getElementById(id).hidden = false;
}


//Закрыть окно
function closeSheet(id)
{
    document.getElementById(id).hidden = true;
}


//Поиск с задержкой
function searchLater(action)
{
    clearTimeout(searchTimer);
    searchTimer = setTimeout(action, 300);
}


//Переключение вкладок
function chooseTab(tab)
{
    adminTab = tab;
    localStorage.setItem("admin_tab", tab);

    for (let i of document.querySelectorAll("#admin_tabs button"))
    {
        if (i.dataset.tab === tab)
        {
            i.setAttribute("aria-pressed", "true");
        }
        else
        {
            i.setAttribute("aria-pressed", "false");
        }
    }

    document.getElementById("tab_users").hidden = tab !== "users";
    document.getElementById("tab_log").hidden = tab !== "log";
    document.getElementById("tab_base").hidden = tab !== "base";

    if (tab === "users")
    {
        showUsers(false);
    }
    if (tab === "log")
    {
        showLog(false);
    }
    if (tab === "base")
    {
        showTable(false);
    }
}



//============================================================================
//Пользователи

//Список пользователей
async function showUsers(more)
{
    if (!more)
    {
        usersShown = [];
    }

    let search = document.getElementById("users_search").value;
    let answer = await askAdmin("/api/admin/users?q=" + encodeURIComponent(search) + "&offset=" + usersShown.length);
    if (answer.status !== "ok")
    {
        return;
    }

    serverNow = answer.server_time;
    usersShown = usersShown.concat(answer.users);
    document.getElementById("users_count").textContent = numberText(answer.total) + " " + wordForm(answer.total, "пользователь", "пользователя", "пользователей");
    if (answer.total === 0)
    {
        document.getElementById("users_count").textContent = "Никого не нашлось";
    }

    let list = document.getElementById("users_list");
    list.replaceChildren();
    for (let user of usersShown)
    {
        let right = "–";
        if (user.last_seen > 0)
        {
            right = agoText(serverNow - user.last_seen);
        }
        if (user.is_blocked === 1)
        {
            right = "заблокирован";
        }

        let meta = [numberText(user.count_tasks) + " " + wordForm(user.count_tasks, "задача", "задачи", "задач"), numberText(user.count_operations) + " " + wordForm(user.count_operations, "операция", "операции", "операций")];
        if (user.role === "admin")
        {
            meta = ["администратор"];
        }

        let row = metaRow(user.login, meta, right, true, user.is_blocked === 1);
        row.addEventListener("click", function ()
        {
            openUser(user.id);
        });
        list.append(row);
    }

    document.getElementById("users_more").hidden = usersShown.length >= answer.total;
}


//Окно пользователя
async function openUser(userId)
{
    let answer = await askAdmin("/api/admin/user?id=" + userId);
    if (answer.status !== "ok")
    {
        return;
    }

    serverNow = answer.server_time;
    openedUser = answer.user;
    let user = answer.user;
    let isAdmin = user.role === "admin";
    document.getElementById("user_title").textContent = user.login;
    document.getElementById("user_message").textContent = "";

    let info = document.getElementById("user_info");
    info.replaceChildren();
    info.append(infoRow("Зарегистрирован", fullDate(user.created_at)));
    if (isAdmin)
    {
        info.append(infoRow("Роль", "администратор"));
    }
    else
    {
        info.append(infoRow("Задач", numberText(user.count_tasks)));
        info.append(infoRow("Операций", numberText(user.count_operations)));
    }
    if (user.is_blocked === 1)
    {
        info.append(infoRow("Вход", "заблокирован"));
    }

    let list = document.getElementById("user_sessions");
    list.replaceChildren();
    for (let session of answer.sessions)
    {
        let row = document.createElement("div");
        row.className = "row";

        let text = document.createElement("div");
        let device = document.createElement("div");
        device.textContent = session.device;
        let when = document.createElement("div");
        when.className = "row-note";
        when.textContent = agoText(serverNow - session.last_seen);
        text.append(device, when);

        let button = document.createElement("button");
        button.type = "button";
        button.className = "row-action";
        button.textContent = "Завершить";
        button.addEventListener("click", function ()
        {
            endSessions(session.id);
        });

        row.append(text, button);
        list.append(row);
    }
    list.hidden = answer.sessions.length === 0;
    document.getElementById("user_devices").hidden = answer.sessions.length === 0;

    document.getElementById("user_code").hidden = isAdmin;
    document.getElementById("user_end").hidden = answer.sessions.length === 0;
    document.getElementById("user_block").hidden = isAdmin;
    document.getElementById("user_unadmin").hidden = !isAdmin || user.id === adminId;
    document.getElementById("user_actions").hidden = isAdmin && user.id === adminId && answer.sessions.length === 0;
    document.getElementById("user_delete").hidden = isAdmin;
    document.getElementById("user_block").textContent = "Заблокировать";
    if (user.is_blocked === 1)
    {
        document.getElementById("user_block").textContent = "Разблокировать";
    }

    openSheet("user_sheet");
}


//Завершить вход или все входы
async function endSessions(sessionId)
{
    await askAdmin("/api/admin/sessions/end", { user_id: openedUser.id, session_id: sessionId });
    openUser(openedUser.id);
    showUsers(false);
}


//Блокировка
async function toggleBlock()
{
    let blocked = openedUser.is_blocked !== 1;
    if (blocked && !await askConfirm("Заблокировать " + openedUser.login + "? Он выйдет на всех устройствах и не сможет войти.", "Заблокировать"))
    {
        return;
    }

    await askAdmin("/api/admin/block", { id: openedUser.id, blocked: blocked });
    openUser(openedUser.id);
    showUsers(false);
}


//Снять права админа
async function removeAdmin()
{
    if (!await askConfirm("Снять с " + openedUser.login + " права админа? Он выйдет на всех устройствах и станет обычным пользователем.", "Снять права"))
    {
        return;
    }

    let answer = await askAdmin("/api/admin/remove_admin", { id: openedUser.id });
    if (answer.status !== "ok")
    {
        document.getElementById("user_message").textContent = answer.message;
        document.getElementById("user_message").dataset.type = "error";
        return;
    }

    openUser(openedUser.id);
    showUsers(false);
}


//Показ кода
function showCode(login, code, userId)
{
    codeUserId = userId;
    document.getElementById("code_title").textContent = "Код для " + login;
    document.getElementById("code_value").textContent = code.slice(0, 3) + " " + code.slice(3, 6) + " " + code.slice(6);
    openSheet("code_sheet");
}


//Код для нового пароля
async function giveCode()
{
    if (!await askConfirm("Выдать " + openedUser.login + " код для нового пароля? Он выйдет на всех устройствах.", "Выдать код"))
    {
        return;
    }

    let answer = await askAdmin("/api/admin/reset_code", { id: openedUser.id });
    if (answer.status !== "ok")
    {
        return;
    }

    closeSheet("user_sheet");
    showCode(openedUser.login, answer.code, openedUser.id);
}


//Окно нового админа
function askNewAdmin()
{
    document.getElementById("admin_new_login").value = "";
    document.getElementById("admin_message").textContent = "";
    openSheet("admin_sheet");
    document.getElementById("admin_new_login").focus();
}


//Создание админа
async function createAdmin(event)
{
    event.preventDefault();

    let login = document.getElementById("admin_new_login").value.trim().toLowerCase();
    let answer = await askAdmin("/api/admin/new_admin", { login: login });
    if (answer.status !== "ok")
    {
        document.getElementById("admin_message").textContent = answer.message;
        document.getElementById("admin_message").dataset.type = "error";
        return;
    }

    closeSheet("admin_sheet");
    showUsers(false);
    showCode(login, answer.code, answer.id);
}


//Окно удаления
function askDelete()
{
    document.getElementById("delete_title").textContent = "Удалить " + openedUser.login + "?";
    document.getElementById("delete_login").value = "";
    document.getElementById("delete_message").textContent = "";
    document.getElementById("delete_confirm").disabled = true;
    closeSheet("user_sheet");
    openSheet("delete_sheet");
    document.getElementById("delete_login").focus();
}


//Удаление пользователя
async function deleteUser()
{
    let login = document.getElementById("delete_login").value.trim().toLowerCase();
    let answer = await askAdmin("/api/admin/delete_user", { id: openedUser.id, login: login });
    if (answer.status !== "ok")
    {
        document.getElementById("delete_message").textContent = answer.message;
        document.getElementById("delete_message").dataset.type = "error";
        return;
    }

    closeSheet("delete_sheet");
    openedUser = null;
    showUsers(false);
}



//============================================================================
//Входы

//Секунды начала дня
function dayStart(day)
{
    let parts = day.split("-");
    let date = new Date(Number(parts[0]), Number(parts[1]) - 1, Number(parts[2]));
    return Math.floor(date.getTime() / 1000);
}


//День на несколько дней назад
function daysAgo(count)
{
    let date = new Date();
    date.setDate(date.getDate() - count);
    return dayString(date.getTime());
}


//Кнопка и окно периода
function showDatesChip()
{
    let text = "Любые даты";
    if (logFrom !== "" && logTo !== "")
    {
        text = rangeDate(logFrom) + " – " + rangeDate(logTo);
    }
    else if (logFrom !== "")
    {
        text = "с " + rangeDate(logFrom);
    }
    else if (logTo !== "")
    {
        text = "по " + rangeDate(logTo);
    }
    if (logFrom !== "" && logFrom === logTo && logTo === todayString())
    {
        text = "Сегодня";
    }

    let button = document.getElementById("log_dates");
    let label = document.createElement("span");
    label.className = "folder-pick-text";
    label.textContent = text;
    button.replaceChildren(label);
    button.insertAdjacentHTML("beforeend", arrowIcon);
    button.classList.toggle("chip-selected", logFrom !== "" || logTo !== "");

    for (let i of [["date_from", logFrom], ["date_to", logTo]])
    {
        let field = document.getElementById(i[0]);
        let value = document.getElementById(i[0] + "_text");
        field.value = i[1];
        value.textContent = "–";
        if (i[1] !== "")
        {
            value.textContent = rangeDate(i[1]);
        }
        value.classList.toggle("value-empty", i[1] === "");
    }
    document.getElementById("date_from").max = logTo;
    document.getElementById("date_to").min = logFrom;

    let quick = document.getElementById("dates_quick");
    quick.replaceChildren();
    for (let i of [["Сегодня", 0], ["7 дней", 6], ["30 дней", 29]])
    {
        let from = daysAgo(i[1]);
        quick.append(checkRow(i[0], "", logFrom === from && logTo === todayString(), function ()
        {
            chooseDates(from, todayString());
        }));
    }
}


//Выбор периода
function chooseDates(from, to)
{
    logFrom = from;
    logTo = to;
    sessionStorage.setItem("admin_dates", JSON.stringify([logFrom, logTo]));
    showLog(false);
}


//Журнал входов
async function showLog(more)
{
    if (!more)
    {
        logOffset = 0;
        logDay = "";
    }
    showDatesChip();

    let path = "/api/admin/log?q=" + encodeURIComponent(document.getElementById("log_search").value) + "&offset=" + logOffset;
    if (logFrom !== "")
    {
        path = path + "&from=" + dayStart(logFrom);
    }
    if (logTo !== "")
    {
        path = path + "&to=" + (dayStart(logTo) + 86400);
    }

    let answer = await askAdmin(path);
    if (answer.status !== "ok")
    {
        return;
    }

    serverNow = answer.server_time;
    document.getElementById("log_success").textContent = answer.stats.success;
    document.getElementById("log_failed").textContent = answer.stats.failed;
    document.getElementById("log_new").textContent = answer.stats.new_users;

    let locked = document.getElementById("log_locked");
    locked.replaceChildren();
    for (let i of answer.stats.locked)
    {
        let login = i.login;
        if (login === "")
        {
            login = "без логина";
        }
        locked.append(metaRow(login, ["вход закрыт после 5 попыток"], "до " + clockText(i.until), false, i.login === ""));
    }
    locked.hidden = answer.stats.locked.length === 0;

    let list = document.getElementById("log_list");
    if (!more)
    {
        list.replaceChildren();
    }

    for (let i of answer.log)
    {
        let day = dayString(i.created_at * 1000);
        if (day !== logDay)
        {
            logDay = day;
            let title = document.createElement("div");
            title.className = "section-title";
            title.textContent = dayTitle(day);
            logGroup = document.createElement("div");
            logGroup.className = "list";
            list.append(title, logGroup);
        }

        let meta = [i.device];
        if (i.success === 0)
        {
            meta = ["не вошёл", i.device];
        }
        let login = i.login;
        if (login === "")
        {
            login = "без логина";
        }
        logGroup.append(metaRow(login, meta, clockText(i.created_at), false, i.login === ""));
    }

    logOffset = logOffset + answer.log.length;
    document.getElementById("log_empty").hidden = logOffset > 0;
    document.getElementById("log_more").hidden = !answer.more;
}



//============================================================================
//База

//Строки таблицы
async function showTable(more)
{
    if (!more)
    {
        tableOffset = 0;
    }

    let search = document.getElementById("table_search").value;
    let answer = await askAdmin("/api/admin/table?name=" + encodeURIComponent(tableName) + "&q=" + encodeURIComponent(search) + "&offset=" + tableOffset);
    if (answer.status !== "ok")
    {
        return;
    }

    tableData = answer;
    document.getElementById("table_name").textContent = tableName;
    document.getElementById("table_file").textContent = "Скачать таблицу " + tableName;
    document.getElementById("table_file").href = "/api/admin/table_file?name=" + encodeURIComponent(tableName);
    document.getElementById("table_count").textContent = numberText(answer.total) + " " + wordForm(answer.total, "строка", "строки", "строк");

    let table = document.getElementById("table_rows");
    if (!more)
    {
        table.replaceChildren();
        let head = document.createElement("tr");
        for (let column of answer.columns)
        {
            let cell = document.createElement("th");
            cell.textContent = column;
            head.append(cell);
        }
        table.append(head);
    }

    for (let row of answer.rows)
    {
        let line = document.createElement("tr");
        for (let column of answer.columns)
        {
            let cell = document.createElement("td");
            if (row[column] !== null)
            {
                cell.textContent = String(row[column]);
            }
            line.append(cell);
        }
        line.addEventListener("click", function ()
        {
            openRecord(row);
        });
        table.append(line);
    }

    tableOffset = tableOffset + answer.rows.length;
    document.getElementById("table_more").hidden = tableOffset >= answer.total;
}


//Выбор таблицы
async function openTables()
{
    let answer = await askAdmin("/api/admin/tables");
    if (answer.status !== "ok")
    {
        return;
    }

    let list = document.getElementById("tables_list");
    list.replaceChildren();
    for (let table of answer.tables)
    {
        list.append(checkRow(table.name, String(table.rows), table.name === tableName, function ()
        {
            tableName = table.name;
            localStorage.setItem("admin_table", tableName);
            document.getElementById("table_search").value = "";
            closeSheet("tables_sheet");
            showTable(false);
        }));
    }

    openSheet("tables_sheet");
}


//Окно записи
function openRecord(row)
{
    openedRecord = row;
    document.getElementById("record_title").textContent = tableName;
    document.getElementById("record_message").textContent = "";

    let list = document.getElementById("record_fields");
    list.replaceChildren();

    let canEdit = false;
    for (let column of tableData.columns)
    {
        let value = "";
        if (row[column] !== null)
        {
            value = String(row[column]);
        }

        if (tableData.editable[column] === undefined || row.is_deleted === 1)
        {
            let line = infoRow(column, value);
            line.lastChild.className = "admin-info record-field";
            list.append(line);
            continue;
        }

        canEdit = true;
        let line = document.createElement("label");
        line.className = "row value-row";

        let label = document.createElement("span");
        label.textContent = column;

        let field = document.createElement("input");
        field.type = "text";
        field.className = "value-field record-field";
        field.dataset.column = column;
        field.value = value;
        field.autocomplete = "off";

        line.append(label, field);
        list.append(line);
    }

    document.getElementById("record_save").hidden = !canEdit;
    document.getElementById("record_delete").hidden = !tableData.can_delete || row.is_deleted === 1;
    openSheet("record_sheet");
}


//Сохранение записи
async function saveRecord(isDelete)
{
    if (isDelete && !await askConfirm("Удалить запись? Она пропадёт и у пользователя.", "Удалить"))
    {
        return;
    }

    let values = {};
    for (let field of document.querySelectorAll(".record-field"))
    {
        let old = "";
        if (openedRecord[field.dataset.column] !== null)
        {
            old = String(openedRecord[field.dataset.column]);
        }
        if (field.value !== old)
        {
            values[field.dataset.column] = field.value;
        }
    }

    if (!isDelete && Object.keys(values).length === 0)
    {
        closeSheet("record_sheet");
        return;
    }

    let answer = await askAdmin("/api/admin/record", { table: tableName, id: openedRecord.id, values: values, delete: isDelete });
    if (answer.status !== "ok")
    {
        document.getElementById("record_message").textContent = answer.message;
        document.getElementById("record_message").dataset.type = "error";
        return;
    }

    closeSheet("record_sheet");
    showTable(false);
}



//============================================================================
//Страница

//Мои входы
async function showMySessions()
{
    let list = document.getElementById("sessions_list");
    let answer = await askAdmin("/api/sessions");
    list.replaceChildren();
    if (answer.status !== "ok")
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
        list.append(sessionRow(i, answer.server_time, endMySession));
    }

    let everywhereButton = document.createElement("button");
    everywhereButton.type = "button";
    everywhereButton.className = "list-button";
    everywhereButton.textContent = "Выйти на всех устройствах";
    everywhereButton.addEventListener("click", function ()
    {
        logoutAdmin(true);
    });
    list.append(everywhereButton);
}


//Завершение своего входа на другом устройстве
async function endMySession(sessionId)
{
    await askAdmin("/api/sessions/end", { id: sessionId });
    await showMySessions();
}


//Выход
async function logoutAdmin(everywhere)
{
    let question = "Выйти из аккаунта?";
    if (everywhere)
    {
        question = "Выйти на всех устройствах?";
    }
    if (!await askConfirm(question, "Выйти"))
    {
        return;
    }

    let answer = await askAdmin("/api/logout", { everywhere: everywhere });
    if (answer.status !== "ok")
    {
        alert(answer.message);
        return;
    }
    location.replace("/login.html");
}


//Кнопки и поля
function startControls()
{
    for (let i of document.querySelectorAll("#admin_tabs button"))
    {
        i.addEventListener("click", function ()
        {
            chooseTab(i.dataset.tab);
        });
    }

    for (let i of document.querySelectorAll(".sheet-backdrop"))
    {
        i.addEventListener("click", function (event)
        {
            if (event.target === i)
            {
                closeSheet(i.id);
            }
        });
    }

    document.getElementById("users_search").addEventListener("input", function ()
    {
        searchLater(function ()
        {
            showUsers(false);
        });
    });
    document.getElementById("log_search").addEventListener("input", function ()
    {
        searchLater(function ()
        {
            showLog(false);
        });
    });
    document.getElementById("table_search").addEventListener("input", function ()
    {
        searchLater(function ()
        {
            showTable(false);
        });
    });
    document.getElementById("admin_add").addEventListener("click", askNewAdmin);
    document.getElementById("users_more").addEventListener("click", function ()
    {
        showUsers(true);
    });
    document.getElementById("log_more").addEventListener("click", function ()
    {
        showLog(true);
    });
    document.getElementById("table_more").addEventListener("click", function ()
    {
        showTable(true);
    });
    document.getElementById("admin_more").addEventListener("click", function ()
    {
        openSheet("more_sheet");
        showMySessions();
    });
    document.getElementById("more_done").addEventListener("click", function ()
    {
        closeSheet("more_sheet");
    });
    for (let i of document.querySelectorAll("#theme_switch button"))
    {
        i.addEventListener("click", function ()
        {
            chooseTheme(i.dataset.themeValue);
        });
    }
    showThemeButtons();
    document.getElementById("admin_logout").addEventListener("click", function ()
    {
        logoutAdmin(false);
    });

    document.getElementById("user_done").addEventListener("click", function ()
    {
        closeSheet("user_sheet");
    });
    document.getElementById("user_code").addEventListener("click", giveCode);
    document.getElementById("user_end").addEventListener("click", function ()
    {
        endSessions(null);
    });
    document.getElementById("user_block").addEventListener("click", toggleBlock);
    document.getElementById("user_unadmin").addEventListener("click", removeAdmin);
    document.getElementById("user_delete").addEventListener("click", askDelete);
    document.getElementById("admin_cancel").addEventListener("click", function ()
    {
        closeSheet("admin_sheet");
    });
    document.getElementById("admin_form").addEventListener("submit", createAdmin);
    document.getElementById("code_done").addEventListener("click", function ()
    {
        closeSheet("code_sheet");
        openUser(codeUserId);
    });
    document.getElementById("delete_cancel").addEventListener("click", function ()
    {
        closeSheet("delete_sheet");
        openUser(openedUser.id);
    });
    document.getElementById("delete_login").addEventListener("input", function ()
    {
        let login = document.getElementById("delete_login").value.trim().toLowerCase();
        document.getElementById("delete_confirm").disabled = login !== openedUser.login;
    });
    document.getElementById("delete_confirm").addEventListener("click", deleteUser);

    document.getElementById("log_dates").addEventListener("click", function ()
    {
        openSheet("date_sheet");
    });
    document.getElementById("dates_done").addEventListener("click", function ()
    {
        closeSheet("date_sheet");
    });
    document.getElementById("dates_reset").addEventListener("click", function ()
    {
        chooseDates("", "");
    });
    for (let i of [document.getElementById("date_from"), document.getElementById("date_to")])
    {
        i.addEventListener("click", function ()
        {
            if (i.showPicker)
            {
                i.showPicker();
            }
        });
        i.addEventListener("change", function ()
        {
            chooseDates(document.getElementById("date_from").value, document.getElementById("date_to").value);
        });
    }

    document.getElementById("table_button").addEventListener("click", openTables);
    document.getElementById("record_cancel").addEventListener("click", function ()
    {
        closeSheet("record_sheet");
    });
    document.getElementById("record_save").addEventListener("click", function ()
    {
        saveRecord(false);
    });
    document.getElementById("record_delete").addEventListener("click", function ()
    {
        saveRecord(true);
    });
}


//Запуск админки
async function startAdmin()
{
    let status = await askAdmin("/api/status");
    if (status.user === null || status.user === undefined)
    {
        location.replace("/login.html");
        return;
    }
    document.getElementById("admin_login").textContent = status.user;

    let me = await askAdmin("/api/admin/users?q=" + encodeURIComponent(status.user));
    if (me.status !== "ok")
    {
        return;
    }
    for (let i of me.users)
    {
        if (i.login === status.user)
        {
            adminId = i.id;
        }
    }

    startControls();

    let savedTable = localStorage.getItem("admin_table");
    if (savedTable !== null)
    {
        tableName = savedTable;
    }

    let savedDates = sessionStorage.getItem("admin_dates");
    if (savedDates !== null)
    {
        [logFrom, logTo] = JSON.parse(savedDates);
    }

    let savedTab = localStorage.getItem("admin_tab");
    if (savedTab === "log" || savedTab === "base")
    {
        adminTab = savedTab;
    }
    chooseTab(adminTab);
}



//============================================================================
//Запуск

startAdmin();
