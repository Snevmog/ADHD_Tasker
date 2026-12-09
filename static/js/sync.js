//============================================================================
//Связь с сервером

let serverAddress = "";
let requestTimeout = 5000;
let syncTimeout = 20000;
let checkInterval = 60000;
let networkState = "unknown";
let syncBatch = 100;
let syncRunning = false;
let syncAgain = false;
let syncTimer = null;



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


//Отправка на сервер
async function sendToServer(path, data, timeout = requestTimeout)
{
    let controller = new AbortController();
    let timer = setTimeout(function ()
    {
        controller.abort();
    }, timeout);

    let response = await fetch(serverAddress + path, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(data), signal: controller.signal, cache: "no-store" });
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

    if (answer !== null && answer.user === null)
    {
        await dbDelete("meta", "user_login");
        location.replace("/login.html");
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


//Проверка связи и синхронизация
async function checkAndSync()
{
    let state = await checkServer();
    if (state === "online")
    {
        await syncData();
    }
}


//Запуск проверок связи
function startSync()
{
    checkAndSync();
    setInterval(checkAndSync, checkInterval);
    window.addEventListener("online", checkAndSync);
    window.addEventListener("offline", checkServer);
    document.addEventListener("visibilitychange", function ()
    {
        if (document.visibilityState === "visible")
        {
            checkAndSync();
        }
    });
}



//============================================================================
//Синхронизация

//Синхронизация вскоре после правки
function scheduleSync()
{
    clearTimeout(syncTimer);
    syncTimer = setTimeout(syncData, 1000);
}


//Отправка своих правок и получение чужих
async function syncData()
{
    if (syncRunning)
    {
        syncAgain = true;
        return;
    }

    syncRunning = true;
    let changed = false;
    try
    {
        let hasMore = true;
        while (hasMore)
        {
            let sent = await dbGetFirst("queue", syncBatch);
            let cursor = await dbGet("meta", "sync_cursor");
            let answer = await sendToServer("/api/sync", { cursor: cursor || 0, sent_at: Date.now(), changes: sent.values }, syncTimeout);
            if (answer.status !== "ok")
            {
                break;
            }

            if (await saveServerRecords(answer, sent.keys))
            {
                changed = true;
            }
            await dbPut("meta", Date.now(), "last_sync");
            hasMore = sent.keys.length === syncBatch;
        }
    }
    catch (error)
    {
        networkState = "offline";
        showNetworkState();
    }

    syncRunning = false;
    if (changed)
    {
        window.dispatchEvent(new Event("datachange"));
    }
    if (syncAgain)
    {
        syncAgain = false;
        syncData();
    }
}


//Запись ответа сервера на устройство
async function saveServerRecords(answer, sentKeys)
{
    if (database === null)
    {
        await openDatabase();
    }

    let transaction = database.transaction(["tasks", "folders", "categories", "days", "money_categories", "accounts", "money_settings", "money_operations", "money_reserves", "queue", "meta"], "readwrite");
    let queue = transaction.objectStore("queue");
    for (let i of sentKeys)
    {
        queue.delete(i);
    }
    let waiting = await requestToPromise(queue.getAll());

    let changed = false;
    for (let storeName of ["tasks", "folders", "categories", "days", "money_categories", "accounts", "money_settings", "money_operations", "money_reserves"])
    {
        let store = transaction.objectStore(storeName);
        for (let record of answer.records[storeName])
        {
            for (let i of waiting)
            {
                if (i.store === storeName && i.id === record.id)
                {
                    Object.assign(record, i.changes);
                }
            }

            let oldRecord = await requestToPromise(store.get(record.id));
            if (oldRecord === undefined || recordDiffers(oldRecord, record))
            {
                changed = true;
            }
            store.put(record);
        }
    }

    transaction.objectStore("meta").put(answer.cursor, "sync_cursor");
    await transactionDone(transaction);
    return changed;
}


//Отличаются ли записи
function recordDiffers(oldRecord, newRecord)
{
    for (let i in newRecord)
    {
        if (i !== "updated_at" && oldRecord[i] !== newRecord[i])
        {
            return true;
        }
    }
    return false;
}
