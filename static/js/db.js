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

        request.onupgradeneeded = function ()
        {
            let newDatabase = request.result;
            if (!newDatabase.objectStoreNames.contains("meta"))
            {
                newDatabase.createObjectStore("meta");
            }
            if (!newDatabase.objectStoreNames.contains("queue"))
            {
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

//Запрос к базе в виде промиса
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
