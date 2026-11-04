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
