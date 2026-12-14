//============================================================================
//Кэш

let cacheName = "adhd-tasker-v112";

let filesForOffline = ["/login.html", "/today.html", "/task.html", "/calendar.html", "/all.html", "/archive.html", "/finance.html", "/budget.html", "/accounts.html", "/more.html", "/admin.html", "/style.css", "/manifest.json", "/js/theme.js", "/js/common.js", "/js/db.js", "/js/sync.js", "/js/more.js", "/js/login.js", "/js/tasks.js", "/js/card.js", "/js/folders.js", "/js/categories.js", "/js/subtasks.js", "/js/checklist.js", "/js/repeat.js", "/js/list.js", "/js/drag.js", "/js/grid.js", "/js/all.js", "/js/today.js", "/js/archive.js", "/js/calendar.js", "/js/money.js", "/js/finance.js", "/js/budget.js", "/js/accounts.js", "/js/admin.js", "/icons/icon-180.png", "/icons/icon-192.png", "/icons/icon-512.png"];



//============================================================================
//Установка

self.addEventListener("install", function (event)
{
    event.waitUntil(saveFiles());
    self.skipWaiting();
});


//Сохранение файлов в кэш
async function saveFiles()
{
    let cache = await caches.open(cacheName);
    await cache.addAll(filesForOffline);
}



//============================================================================
//Удаление старых версий

self.addEventListener("activate", function (event)
{
    event.waitUntil(deleteOldCaches());
});


//Удаление старых кэшей
async function deleteOldCaches()
{
    let names = await caches.keys();
    for (let i of names)
    {
        if (i !== cacheName)
        {
            await caches.delete(i);
        }
    }
    await self.clients.claim();
}



//============================================================================
//Ответы на запросы

self.addEventListener("fetch", function (event)
{
    let url = new URL(event.request.url);
    if (url.origin !== self.location.origin)
    {
        return;
    }
    if (url.pathname.startsWith("/api/"))
    {
        return;
    }
    event.respondWith(answerFromCache(event.request, url));
});


//Ответ из кэша
async function answerFromCache(request, url)
{
    let path = url.pathname;
    if (path === "/")
    {
        path = "/today.html";
    }

    let cached = await caches.match(path);
    if (cached)
    {
        return cached;
    }

    let response = await fetch(request);
    return response;
}
