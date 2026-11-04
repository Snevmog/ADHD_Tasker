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
