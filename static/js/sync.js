//============================================================================
//Связь с сервером

let serverAddress = "";
let requestTimeout = 5000;
let checkInterval = 60000;
let networkState = "unknown";



//Запрос к серверу
async function askServer(path)
{
    let controller = new AbortController();
    let timer = setTimeout(function ()
    {
        controller.abort();
    }, requestTimeout);

    let response = await fetch(serverAddress + path, { signal: controller.signal, cache: "no-store" });
    clearTimeout(timer);
    let answer = await response.json();
    return answer;
}



//Проверка связи
async function checkServer()
{
    let answer = null;

    try
    {
        answer = await askServer("/api/status");
        networkState = "online";
    }
    catch (error)
    {
        networkState = "offline";
    }

    showNetworkState();

    if (answer !== null)
    {
        await dbPut("meta", answer.server_time, "last_server_contact");
    }

    return networkState;
}


//Значок связи в шапке
function showNetworkState()
{
    let element = document.getElementById("network_status");
    if (element === null)
    {
        return;
    }

    element.dataset.state = networkState;
    if (networkState === "online")
    {
        element.querySelector(".network-text").textContent = "онлайн";
    }
    else if (networkState === "offline")
    {
        element.querySelector(".network-text").textContent = "офлайн";
    }
    else
    {
        element.querySelector(".network-text").textContent = "…";
    }
}


//Запуск проверок связи
function startSync()
{
    checkServer();
    setInterval(checkServer, checkInterval);
    window.addEventListener("online", checkServer);
    window.addEventListener("offline", checkServer);
}
