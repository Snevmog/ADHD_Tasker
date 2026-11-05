//============================================================================
//База на устройстве

let databaseName = "adhd_tasker";
let databaseVersion = 1;
let database = null;



//Открытие базы
function openDatabase()
{
    return new Promise(function (resolve, reject)
    {
        let request = indexedDB.open(databaseName, databaseVersion);

        request.onupgradeneeded = function (event)
        {
            let newDatabase = request.result;
            let oldVersion = event.oldVersion;

            if (oldVersion < 1)
            {
                newDatabase.createObjectStore("meta");
                newDatabase.createObjectStore("queue", { autoIncrement: true });
            }
        };

        request.onsuccess = function ()
        {
            database = request.result;
            resolve(database);
        };

        request.onerror = function ()
        {
            reject(request.error);
        };
    });
}



//============================================================================
//Чтение и запись

//Запрос к базе
function requestToPromise(request)
{
    return new Promise(function (resolve, reject)
    {
        request.onsuccess = function ()
        {
            resolve(request.result);
        };

        request.onerror = function ()
        {
            reject(request.error);
        };
    });
}


//Чтение значения
async function dbGet(storeName, key)
{
    if (database === null)
    {
        await openDatabase();
    }

    let store = database.transaction(storeName, "readonly").objectStore(storeName);
    let value = await requestToPromise(store.get(key));
    return value;
}


//Запись значения
async function dbPut(storeName, value, key)
{
    if (database === null)
    {
        await openDatabase();
    }

    let store = database.transaction(storeName, "readwrite").objectStore(storeName);
    let savedKey = await requestToPromise(store.put(value, key));
    return savedKey;
}


//Количество записей
async function dbCount(storeName)
{
    if (database === null)
    {
        await openDatabase();
    }

    let store = database.transaction(storeName, "readonly").objectStore(storeName);
    let count = await requestToPromise(store.count());
    return count;
}


//Удаление значения
async function dbDelete(storeName, key)
{
    if (database === null)
    {
        await openDatabase();
    }

    let store = database.transaction(storeName, "readwrite").objectStore(storeName);
    await requestToPromise(store.delete(key));
}


//Удаление всей базы
function dbDeleteAll()
{
    if (database !== null)
    {
        database.close();
        database = null;
    }

    return new Promise(function (resolve, reject)
    {
        let request = indexedDB.deleteDatabase(databaseName);

        request.onsuccess = function ()
        {
            resolve();
        };

        request.onblocked = function ()
        {
            resolve();
        };

        request.onerror = function ()
        {
            reject(request.error);
        };
    });
}
