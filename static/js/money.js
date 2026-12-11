//============================================================================
//Суммы

//Разряды числа
function groupDigits(number)
{
    return String(number).replace(/\B(?=(\d{3})+(?!\d))/g, " ");
}


//Сумма с копейками
function moneyText(kopecks)
{
    let sign = "";
    if (kopecks < 0)
    {
        sign = "−";
    }
    let amount = Math.abs(kopecks);
    return sign + groupDigits(Math.floor(amount / 100)) + "," + String(amount % 100).padStart(2, "0");
}


//Сумма без нулевых копеек
function moneyShort(kopecks)
{
    if (kopecks % 100 !== 0)
    {
        return moneyText(kopecks);
    }

    let sign = "";
    if (kopecks < 0)
    {
        sign = "−";
    }
    return sign + groupDigits(Math.abs(kopecks) / 100);
}


//Сумма из текста
function parseMoney(text)
{
    let value = text.replace(/[\s  ]/g, "").replace(",", ".");
    if (!/^\d{1,11}(\.\d{1,2})?$/.test(value))
    {
        return null;
    }
    return Math.round(Number(value) * 100);
}


//Поле суммы
function startMoneyField(field, onSave)
{
    field.addEventListener("focus", function ()
    {
        field.select();
    });
    field.addEventListener("keydown", function (event)
    {
        if (event.key === "Enter")
        {
            event.preventDefault();
            field.blur();
        }
    });
    field.addEventListener("change", function ()
    {
        let kopecks = parseMoney(field.value);
        if (kopecks === null)
        {
            field.value = field.dataset.saved;
            return;
        }
        field.value = moneyText(kopecks);
        field.dataset.saved = field.value;
        onSave(kopecks);
    });
}


//Значение в поле суммы
function fillMoneyField(field, kopecks)
{
    if (document.activeElement === field)
    {
        return;
    }
    field.value = moneyText(kopecks);
    field.dataset.saved = field.value;
}



//============================================================================
//Зарплата

//Настройка денег
async function getMoneySettings()
{
    let records = (await dbGetAll("money_settings")).filter(function (item)
    {
        return !item.is_deleted;
    });
    records.sort(function (a, b)
    {
        return a.created_at - b.created_at;
    });
    if (records.length === 0)
    {
        return { id: null, salary: 0, is_started: false };
    }
    return Object.assign({ salary: 0, is_started: false }, records[0]);
}


//Сохранение настройки денег
async function saveMoneySettings(changes)
{
    let settings = await getMoneySettings();
    if (settings.id === null)
    {
        let record = Object.assign({ salary: 0, is_started: false, is_deleted: false, created_at: Date.now() }, changes);
        return await saveChanges("money_settings", newId(), record);
    }
    return await saveChanges("money_settings", settings.id, changes);
}



//============================================================================
//Категории денег

//Все категории и подкатегории
async function getMoneyCategories()
{
    let list = (await dbGetAll("money_categories")).filter(function (item)
    {
        return !item.is_deleted;
    });
    list.sort(function (a, b)
    {
        return a.created_at - b.created_at;
    });
    return list;
}


//Только категории
function topCategories(list)
{
    return list.filter(function (item)
    {
        return item.parent_id === null;
    });
}


//Подкатегории категории
function subcategoriesOf(list, id)
{
    return list.filter(function (item)
    {
        return item.parent_id === id;
    });
}


//Новая категория или подкатегория
async function createMoneyCategory(name, parentId, plan)
{
    let record = { name: name, parent_id: parentId, plan: plan, start_left: 0, is_deleted: false, created_at: Date.now() };
    return await saveChanges("money_categories", newId(), record);
}


//Изменение категории
async function updateMoneyCategory(id, changes)
{
    return await saveChanges("money_categories", id, changes);
}


//Удаление категории с подкатегориями
async function deleteMoneyCategory(id)
{
    for (let i of subcategoriesOf(await getMoneyCategories(), id))
    {
        await saveChanges("money_categories", i.id, { is_deleted: true });
    }
    await saveChanges("money_categories", id, { is_deleted: true });
}


//Свободно в категории
function categoryLeft(category, operations)
{
    let salary = lastSalary(operations);
    let left = category.start_left;
    if (salary !== null)
    {
        left = categoryBase(category, JSON.parse(salary.parts));
    }

    let ref = "category:" + category.id;
    for (let i of operations)
    {
        if (salary === null || i.created_at > salary.created_at)
        {
            left += partChange(i, ref);
        }
    }
    return left;
}


//Сколько положено в категорию в этом месяце
function categoryBase(category, parts)
{
    if (parts === null)
    {
        return category.plan;
    }
    if (parts[category.id] === undefined)
    {
        return 0;
    }
    return parts[category.id];
}


//Раскладка зарплаты по плану
function planParts(categories, amount)
{
    let total = sumOf(categories, function (category)
    {
        return category.plan;
    });
    let parts = {};
    let rest = amount;
    for (let i of categories)
    {
        parts[i.id] = i.plan;
        if (amount < total)
        {
            parts[i.id] = Math.floor(i.plan * amount / total);
        }
        rest -= parts[i.id];
    }

    if (amount < total)
    {
        for (let i of categories)
        {
            if (rest > 0 && i.plan > 0)
            {
                parts[i.id] += 1;
                rest -= 1;
            }
        }
    }
    return parts;
}



//============================================================================
//Счета

//Все счета
async function getAccounts()
{
    let list = (await dbGetAll("accounts")).filter(function (item)
    {
        return !item.is_deleted;
    });
    list.sort(function (a, b)
    {
        return a.created_at - b.created_at;
    });
    return list;
}


//Новый счёт
async function createAccount(fields)
{
    let record = Object.assign({ name: "", start_balance: 0, kind: "", is_deleted: false, created_at: Date.now() }, fields);
    return await saveChanges("accounts", newId(), record);
}


//Изменение счёта
async function updateAccount(id, changes)
{
    return await saveChanges("accounts", id, changes);
}


//Деньги на счёте
function accountBalance(account, operations)
{
    let balance = account.start_balance;
    for (let i of operations)
    {
        if (i.account_id === account.id && (i.kind === "salary" || i.kind === "extra" || i.kind === "refund"))
        {
            balance += i.amount;
        }
        if (i.account_id === account.id && i.kind === "expense")
        {
            balance -= i.amount;
        }
        if (i.kind === "transfer")
        {
            let sides = transferSides(i);
            if (sides[0] === account.id)
            {
                balance -= i.amount;
            }
            if (sides[2] === account.id)
            {
                balance += i.amount;
            }
        }
    }
    return balance;
}


//Деньги на всех счетах
function accountsTotal(accounts, operations)
{
    return sumOf(accounts, function (account)
    {
        return accountBalance(account, operations);
    });
}


//Сумма по списку
function sumOf(list, getValue)
{
    let total = 0;
    for (let i of list)
    {
        total += getValue(i);
    }
    return total;
}


//Счета одного вида
function accountsOfKind(accounts, kind)
{
    return accounts.filter(function (account)
    {
        return (account.kind || "") === kind;
    });
}


//Счета в общем балансе
function countedAccounts(accounts)
{
    return accounts.filter(function (account)
    {
        return account.kind !== "uncounted";
    });
}


//Свободно во всех категориях
function categoriesFree(categories, operations)
{
    return sumOf(topCategories(categories), function (category)
    {
        return categoryLeft(category, operations);
    });
}


//Осталось с прошлых месяцев
function leftOver(categories, accounts, reserves, operations)
{
    return accountsTotal(accountsOfKind(accounts, ""), operations) - categoriesFree(categories, operations) - reservesCounted(reserves, accounts, operations);
}



//============================================================================
//Резервы

//Все резервы
async function getReserves()
{
    let list = (await dbGetAll("money_reserves")).filter(function (item)
    {
        return !item.is_deleted;
    });
    list.sort(function (a, b)
    {
        let first = a.list_order || Infinity;
        let second = b.list_order || Infinity;
        if (first !== second)
        {
            return first - second;
        }
        return a.created_at - b.created_at;
    });
    return list;
}


//Новый резерв
async function createReserve(fields)
{
    let record = Object.assign({ name: "", goal: 0, due_date: null, list_order: null, is_deleted: false, created_at: Date.now() }, fields);
    return await saveChanges("money_reserves", newId(), record);
}


//Изменение резерва
async function updateReserve(id, changes)
{
    return await saveChanges("money_reserves", id, changes);
}


//Деньги в резерве
function reserveMoney(reserve, operations)
{
    let money = 0;
    for (let i of operations)
    {
        money += partChange(i, "reserve:" + reserve.id);
    }
    return money;
}


//Откуда и куда перевод: счёт и часть денег с каждой стороны
function transferSides(operation)
{
    let source = operation.source;
    let target = operation.target;
    if (operation.account_id && operation.place_id && !source.startsWith("account:") && !target.startsWith("account:"))
    {
        return [operation.account_id, source, operation.place_id, target];
    }
    let from = "";
    let to = "";
    if (source.startsWith("account:"))
    {
        from = source.split(":")[1];
        source = "left";
    }
    if (target.startsWith("account:"))
    {
        to = target.split(":")[1];
        target = "left";
    }
    if (from === "")
    {
        from = operation.place_id || operation.account_id || "";
    }
    if (to === "")
    {
        to = from;
        if (target.startsWith("reserve:"))
        {
            to = operation.place_id || from;
        }
        else if (operation.source.startsWith("account:"))
        {
            to = operation.account_id || "";
        }
    }
    return [from, source, to, target];
}


//Насколько операция меняет часть денег
function partChange(operation, ref)
{
    if (operation.kind === "transfer")
    {
        let sides = transferSides(operation);
        let change = 0;
        if (sides[1] === ref)
        {
            change -= operation.amount;
        }
        if (sides[3] === ref)
        {
            change += operation.amount;
        }
        return change;
    }
    if (operation.kind === "expense" && operation.source === ref)
    {
        return -operation.amount;
    }
    if ((operation.kind === "extra" || operation.kind === "refund") && operation.target === ref)
    {
        return operation.amount;
    }
    return 0;
}


//Где лежат деньги резерва
function reservePlaces(reserve, operations)
{
    let places = {};
    let ref = "reserve:" + reserve.id;
    for (let i of operations)
    {
        let moves = [];
        if (i.kind === "transfer")
        {
            let sides = transferSides(i);
            if (sides[1] === ref)
            {
                moves.push([sides[0], -i.amount]);
            }
            if (sides[3] === ref)
            {
                moves.push([sides[2], i.amount]);
            }
        }
        else if (partChange(i, ref) !== 0)
        {
            moves.push([i.account_id || "", partChange(i, ref)]);
        }
        for (let j of moves)
        {
            places[j[0]] = (places[j[0]] || 0) + j[1];
        }
    }
    return places;
}


//Деньги резервов на обычных счетах
function reservesCounted(reserves, accounts, operations)
{
    let total = 0;
    for (let i of reserves)
    {
        let places = reservePlaces(i, operations);
        for (let id of Object.keys(places))
        {
            let account = accounts.find(function (item)
            {
                return item.id === id;
            });
            if (account === undefined || account.kind === "")
            {
                total += places[id];
            }
        }
    }
    return total;
}


//Деньги на счетах без отложенного в резервы
function freeTotal(accounts, reserves, operations)
{
    return sumOf(accounts, function (account)
    {
        return accountBalance(account, operations) - reservedOn(account, reserves, operations);
    });
}


//Деньги всех резервов на счёте
function reservedOn(account, reserves, operations)
{
    return sumOf(reserves, function (reserve)
    {
        return reservePlaces(reserve, operations)[account.id] || 0;
    });
}



//============================================================================
//Операции

//Все операции
async function getOperations()
{
    let list = (await dbGetAll("money_operations")).filter(function (item)
    {
        return !item.is_deleted;
    });
    list.sort(function (a, b)
    {
        return a.created_at - b.created_at;
    });
    return list;
}


//Новая операция
async function createOperation(fields)
{
    let record = Object.assign({ kind: "", amount: 0, account_id: null, category_id: null, subcategory_id: null, source: "", target: "", parts: "", note: "", is_deleted: false, created_at: Date.now() }, fields);
    return await saveChanges("money_operations", newId(), record);
}


//Изменение операции
async function updateOperation(id, changes)
{
    return await saveChanges("money_operations", id, changes);
}


//Последняя основная зарплата
function lastSalary(operations)
{
    let salary = null;
    for (let i of operations)
    {
        if (i.kind === "salary")
        {
            salary = i;
        }
    }
    return salary;
}


//Раскладка последней основной зарплаты
function salaryParts(operations)
{
    let salary = lastSalary(operations);
    if (salary === null)
    {
        return null;
    }
    return JSON.parse(salary.parts);
}
