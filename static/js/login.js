//============================================================================
//Вход и регистрация

let loginMode = "login";



//Переключение входа и регистрации
function chooseMode(mode)
{
    loginMode = mode;

    let buttons = document.querySelectorAll("#login_mode button");
    for (let i of buttons)
    {
        if (i.dataset.mode === mode)
        {
            i.setAttribute("aria-pressed", "true");
        }
        else
        {
            i.setAttribute("aria-pressed", "false");
        }
    }

    if (mode === "register")
    {
        document.getElementById("login_subtitle").textContent = "новый аккаунт";
        document.getElementById("login_button").textContent = "Создать аккаунт";
        document.getElementById("repeat_row").hidden = false;
        document.getElementById("login_hint").hidden = true;
        document.getElementById("field_password").autocomplete = "new-password";
        showMessage("Логин – латиница и цифры. Пароль – не меньше 8 символов.", "note");
    }
    else
    {
        document.getElementById("login_subtitle").textContent = "вход в аккаунт";
        document.getElementById("login_button").textContent = "Войти";
        document.getElementById("repeat_row").hidden = true;
        document.getElementById("login_hint").hidden = false;
        document.getElementById("field_password").autocomplete = "current-password";
        showMessage("", "note");
    }
}


//Сообщение под полями
function showMessage(text, type)
{
    let element = document.getElementById("login_message");
    element.textContent = text;
    element.dataset.type = type;
}


//Показать или скрыть пароль
function togglePassword()
{
    let button = document.getElementById("eye_button");
    let show = document.getElementById("field_password").type === "password";
    let type = "password";
    let label = "Показать пароль";
    if (show)
    {
        type = "text";
        label = "Скрыть пароль";
    }

    document.getElementById("field_password").type = type;
    document.getElementById("field_repeat").type = type;
    button.classList.toggle("eye-open", show);
    button.setAttribute("aria-label", label);
}


//Отправка формы
async function sendLoginForm(event)
{
    event.preventDefault();

    let login = document.getElementById("field_login").value.trim().toLowerCase();
    let password = document.getElementById("field_password").value;
    let repeat = document.getElementById("field_repeat").value;

    if (loginMode === "register" && password !== repeat)
    {
        showMessage("Пароли не совпадают", "error");
        return;
    }

    let path = "/api/login";
    if (loginMode === "register")
    {
        path = "/api/register";
    }

    let button = document.getElementById("login_button");
    button.disabled = true;
    let answer = null;

    try
    {
        answer = await sendToServer(path, { login: login, password: password });
    }
    catch (error)
    {
        showMessage("Нет связи с сервером – войти можно только с интернетом", "error");
    }

    button.disabled = false;
    if (answer === null)
    {
        return;
    }

    if (answer.status !== "ok")
    {
        showMessage(answer.message, "error");
        return;
    }

    let dataOwner = await dbGet("meta", "data_owner");
    if (dataOwner !== undefined && dataOwner !== answer.login)
    {
        await dbDeleteAll();
    }

    await dbPut("meta", answer.login, "data_owner");
    await dbPut("meta", answer.login, "user_login");
    location.replace("/today.html");
}


//Запуск страницы входа
async function startLoginPage()
{
    registerServiceWorker();

    let userLogin = await dbGet("meta", "user_login");
    if (userLogin !== undefined)
    {
        location.replace("/today.html");
        return;
    }

    let buttons = document.querySelectorAll("#login_mode button");
    for (let i of buttons)
    {
        i.addEventListener("click", function ()
        {
            chooseMode(i.dataset.mode);
        });
    }

    document.getElementById("eye_button").addEventListener("click", togglePassword);
    document.getElementById("login_form").addEventListener("submit", sendLoginForm);
    chooseMode("login");
}



//============================================================================
//Запуск

startLoginPage();
