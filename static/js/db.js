//============================================================================
//База на устройстве

let databaseName = "adhd_tasker";
let databaseVersion = 7;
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

            if (oldVersion < 2)
            {
                let tasks = newDatabase.createObjectStore("tasks", { keyPath: "id" });
                tasks.createIndex("parent_id", "parent_id");
                newDatabase.createObjectStore("folders", { keyPath: "id" });
            }

            if (oldVersion < 3)
            {
                newDatabase.createObjectStore("categories", { keyPath: "id" });
            }

            if (oldVersion < 4)
            {
                newDatabase.createObjectStore("days", { keyPath: "id" });
            }

            if (oldVersion < 5)
            {
                newDatabase.createObjectStore("money_categories", { keyPath: "id" });
                newDatabase.createObjectStore("accounts", { keyPath: "id" });
                newDatabase.createObjectStore("money_settings", { keyPath: "id" });
            }
            if (oldVersion < 6)
            {
                newDatabase.createObjectStore("money_operations", { keyPath: "id" });
            }
            if (oldVersion < 7)
            {
                newDatabase.createObjectStore("money_reserves", { keyPath: "id" });
            }
        };

        request.onsuccess = function ()
        {
            let openedDatabase = request.result;
            openedDatabase.onversionchange = function ()
            {
                openedDatabase.close();
                if (database === openedDatabase)
                {
                    database = null;
                }
            };

            database = openedDatabase;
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


//Конец транзакции
function transactionDone(transaction)
{
    return new Promise(function (resolve, reject)
    {
        transaction.oncomplete = function ()
        {
            resolve();
        };

        transaction.onerror = function ()
        {
            reject(transaction.error);
        };

        transaction.onabort = function ()
        {
            reject(transaction.error);
        };
    });
}


//Чтение всех записей
async function dbGetAll(storeName)
{
    if (database === null)
    {
        await openDatabase();
    }

    let store = database.transaction(storeName, "readonly").objectStore(storeName);
    let values = await requestToPromise(store.getAll());
    return values;
}


//Чтение записей по индексу
async function dbGetByIndex(storeName, indexName, value)
{
    if (database === null)
    {
        await openDatabase();
    }

    let index = database.transaction(storeName, "readonly").objectStore(storeName).index(indexName);
    let values = await requestToPromise(index.getAll(value));
    return values;
}


//Первые записи вместе с номерами
async function dbGetFirst(storeName, count)
{
    if (database === null)
    {
        await openDatabase();
    }

    let store = database.transaction(storeName, "readonly").objectStore(storeName);
    let keys = await requestToPromise(store.getAllKeys(null, count));
    let values = await requestToPromise(store.getAll(null, count));
    return { keys: keys, values: values };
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
