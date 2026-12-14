//============================================================================
//Тема

let savedTheme = "system";

try
{
    savedTheme = localStorage.getItem("theme") || "system";
}
catch (error)
{
    savedTheme = "system";
}

if (savedTheme === "light" || savedTheme === "dark")
{
    document.documentElement.dataset.theme = savedTheme;
}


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
