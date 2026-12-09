//============================================================================
//Обзор денег

let moneyCategories = [];
let moneyAccounts = [];
let moneySettings = null;
let moneyOperations = [];
let incomeKind = "salary";
let incomeAccount = null;
let partsEdited = false;
let amountEdited = false;
let accountChosen = false;
let checkIcon = '<svg width="16" height="16" viewBox="0 -1 16 16" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M3.5 8.5 6.5 11.5 12.5 4.5"></path></svg>';



//Строка категории с полоской
function categoryBar(category, parts)
{
    let left = categoryLeft(category, parts);
    let base = categoryBase(category, parts);
    let item = document.createElement("div");
    item.className = "money-item";

    let head = document.createElement("div");
    head.className = "money-head";
    let name = document.createElement("span");
    name.className = "money-name";
    name.textContent = category.name;
    let value = document.createElement("span");
    value.className = "money-value";
    value.classList.toggle("money-minus", left < 0);
    value.textContent = moneyText(left);
    if (left >= 0 && base > 0)
    {
        let word = document.createElement("span");
        word.className = "money-of";
        word.textContent = "из";
        let plan = document.createElement("span");
        plan.className = "money-of";
        plan.textContent = moneyShort(base);
        value.append(word, plan);
    }
    head.append(name, value);

    let bar = document.createElement("div");
    bar.className = "money-bar";
    let fill = document.createElement("span");
    let share = 0;
    if (base > 0)
    {
        share = Math.min(Math.max(left / base, 0), 1);
    }
    fill.style.width = share * 100 + "%";
    bar.append(fill);

    item.append(head, bar);
    return item;
}


//Шаг первого запуска
function startStep(number, title, isDone, onClick)
{
    let row = document.createElement("button");
    row.type = "button";
    row.className = "row row-button";

    let step = document.createElement("span");
    step.className = "money-step";
    let mark = document.createElement("span");
    mark.className = "money-step-num";
    mark.textContent = number;
    if (isDone)
    {
        mark.classList.add("money-step-done");
        mark.innerHTML = checkIcon;
    }
    let text = document.createElement("span");
    text.textContent = title;
    step.append(mark, text);

    let arrow = document.createElement("span");
    arrow.className = "row-value";
    arrow.textContent = "›";

    row.append(step, arrow);
    row.addEventListener("click", onClick);
    return row;
}


//Первый запуск
function showStart(settings)
{
    let categories = topCategories(moneyCategories);
    let steps = document.getElementById("start_steps");
    steps.replaceChildren();
    steps.append(startStep(1, "Зарплата и категории", categories.length > 0 && settings.salary > 0, function ()
    {
        location.href = "/budget.html";
    }));
    steps.append(startStep(2, "Счета – сколько где лежит", moneyAccounts.length > 0, function ()
    {
        location.href = "/accounts.html";
    }));
    steps.append(startStep(3, "Сколько сейчас", false, function ()
    {
        if (categories.length === 0)
        {
            location.href = "/budget.html";
            return;
        }
        openStartSheet();
    }));
}


//Обзор
function showOverview()
{
    let categories = topCategories(moneyCategories);
    let parts = salaryParts(moneyOperations);
    let free = categoriesFree(moneyCategories, parts);
    let monthFree = document.getElementById("month_free");
    monthFree.textContent = moneyText(free);
    monthFree.classList.toggle("money-minus", free < 0);

    let bars = document.getElementById("category_bars");
    bars.replaceChildren();
    for (let i of categories)
    {
        bars.append(categoryBar(i, parts));
    }

    let left = leftOver(moneyCategories, moneyAccounts, moneyOperations);
    let leftValue = document.getElementById("left_over");
    leftValue.textContent = moneyText(left);
    leftValue.classList.toggle("money-minus", left < 0);

    let untouchable = accountsOfKind(moneyAccounts, "untouchable");
    document.getElementById("untouchable_total").textContent = moneyText(accountsTotal(untouchable, moneyOperations));
    document.getElementById("untouchable_row").hidden = untouchable.length === 0;

    let uncounted = accountsOfKind(moneyAccounts, "uncounted");
    document.getElementById("uncounted_total").textContent = moneyText(accountsTotal(uncounted, moneyOperations));
    document.getElementById("uncounted_row").hidden = uncounted.length === 0;
}


//Страница финансов
async function showMoney()
{
    moneyCategories = await getMoneyCategories();
    moneyAccounts = await getAccounts();
    moneySettings = await getMoneySettings();
    moneyOperations = await getOperations();
    let started = moneySettings.is_started && topCategories(moneyCategories).length > 0;

    document.getElementById("money_start").hidden = started;
    document.getElementById("money_overview").hidden = !started;
    if (started)
    {
        showOverview();
    }
    else
    {
        showStart(moneySettings);
    }
}



//============================================================================
//Сколько сейчас

//Пересчёт окна по введённым суммам
function startLeftOver()
{
    let free = accountsTotal(accountsOfKind(moneyAccounts, ""), moneyOperations);
    for (let i of document.querySelectorAll("#start_fields input"))
    {
        let kopecks = parseMoney(i.value);
        if (kopecks !== null)
        {
            free -= kopecks;
        }
    }

    let value = document.getElementById("start_left_over");
    value.textContent = moneyText(free);
    value.classList.toggle("money-minus", free < 0);
    document.getElementById("start_left_box").hidden = free === 0;
    return free;
}


//Открытие окна остатков
function openStartSheet()
{
    let list = document.getElementById("start_fields");
    list.replaceChildren();
    for (let i of topCategories(moneyCategories))
    {
        let row = document.createElement("div");
        row.className = "row";
        let name = document.createElement("span");
        name.className = "money-name";
        name.textContent = i.name;
        let field = document.createElement("input");
        field.type = "text";
        field.inputMode = "decimal";
        field.className = "value-field money-field";
        field.autocomplete = "off";
        field.setAttribute("aria-label", i.name);
        field.dataset.id = i.id;
        field.value = moneyText(i.start_left);
        field.addEventListener("focus", function ()
        {
            field.select();
        });
        field.addEventListener("input", function ()
        {
            document.getElementById("start_message").hidden = true;
            startLeftOver();
        });
        field.addEventListener("change", function ()
        {
            let kopecks = parseMoney(field.value);
            if (kopecks !== null)
            {
                field.value = moneyText(kopecks);
            }
        });
        row.append(name, field);
        list.append(row);
    }

    startLeftOver();
    document.getElementById("start_message").hidden = true;
    document.getElementById("start_sheet").hidden = false;
}


//Закрытие окна остатков
function closeStartSheet()
{
    document.getElementById("start_sheet").hidden = true;
}


//Ошибка в окне остатков
function showStartMessage(text, field)
{
    let message = document.getElementById("start_message");
    message.textContent = text;
    message.hidden = false;
    field.focus();
}


//Сохранение остатков
async function saveStart()
{
    let values = [];
    for (let i of document.querySelectorAll("#start_fields input"))
    {
        let kopecks = parseMoney(i.value);
        if (kopecks === null)
        {
            showStartMessage("Введите сумму цифрами, например 7 812,40", i);
            return;
        }
        values.push({ id: i.dataset.id, kopecks: kopecks });
    }

    if (startLeftOver() < 0)
    {
        let fields = document.querySelectorAll("#start_fields input");
        showStartMessage("В категориях получилось больше, чем на счетах", fields[fields.length - 1]);
        return;
    }

    for (let i of values)
    {
        await updateMoneyCategory(i.id, { start_left: i.kopecks });
    }
    await saveMoneySettings({ is_started: true });
    closeStartSheet();
    await showMoney();
}



//============================================================================
//Доход

//Сумма из поля или ноль
function fieldMoney(field)
{
    let kopecks = parseMoney(field.value);
    if (kopecks === null)
    {
        return 0;
    }
    return kopecks;
}


//Поле суммы в окне дохода
function startIncomeField(field, onInput)
{
    field.addEventListener("focus", function ()
    {
        field.select();
    });
    field.addEventListener("input", function ()
    {
        document.getElementById("income_message").hidden = true;
        onInput();
        incomeLeft();
    });
    field.addEventListener("change", function ()
    {
        let kopecks = parseMoney(field.value);
        if (kopecks !== null)
        {
            field.value = moneyText(kopecks);
        }
    });
}


//Строка категории в раскладке
function partRow(category)
{
    let row = document.createElement("div");
    row.className = "row";
    let name = document.createElement("span");
    name.className = "money-name";
    name.textContent = category.name;
    let field = document.createElement("input");
    field.type = "text";
    field.inputMode = "decimal";
    field.className = "value-field money-field";
    field.autocomplete = "off";
    field.setAttribute("aria-label", category.name);
    field.dataset.id = category.id;
    startIncomeField(field, function ()
    {
        partsEdited = true;
    });
    row.append(name, field);
    return row;
}


//Пересчёт «В «Осталось»»
function incomeLeft()
{
    let left = fieldMoney(document.getElementById("income_amount"));
    if (incomeKind === "salary")
    {
        for (let i of document.querySelectorAll("#income_parts input"))
        {
            left -= fieldMoney(i);
        }
    }

    let value = document.getElementById("income_left");
    value.textContent = moneyText(left);
    value.classList.toggle("money-minus", left < 0);
    return left;
}


//Раскладка по плану
function fillParts()
{
    if (partsEdited)
    {
        return;
    }
    let parts = planParts(topCategories(moneyCategories), fieldMoney(document.getElementById("income_amount")));
    for (let i of document.querySelectorAll("#income_parts input"))
    {
        i.value = moneyText(parts[i.dataset.id]);
    }
}


//Счета, на которые может прийти доход
function incomeAccounts()
{
    if (incomeKind === "extra")
    {
        return moneyAccounts;
    }
    return accountsOfKind(moneyAccounts, "");
}


//Счёт по умолчанию
function pickIncomeAccount()
{
    let ids = incomeAccounts().map(function (account)
    {
        return account.id;
    });
    if (!accountChosen || !ids.includes(incomeAccount))
    {
        incomeAccount = null;
        if (ids.length > 0)
        {
            incomeAccount = ids[0];
        }
        for (let i of moneyOperations)
        {
            if (ids.includes(i.account_id))
            {
                incomeAccount = i.account_id;
            }
        }
        for (let i of moneyOperations)
        {
            if (ids.includes(i.account_id) && i.kind === incomeKind)
            {
                incomeAccount = i.account_id;
            }
        }
    }
    showIncomeAccount();
}


//Основная зарплата или подработка
function showIncomeKind()
{
    pickIncomeAccount();
    for (let i of document.querySelectorAll("#income_kind button"))
    {
        i.setAttribute("aria-pressed", String(i.dataset.kind === incomeKind));
    }
    for (let i of document.querySelectorAll("#income_parts .row"))
    {
        if (i.id !== "income_left_row")
        {
            i.hidden = incomeKind !== "salary";
        }
    }
    if (!amountEdited)
    {
        let amount = 0;
        if (incomeKind === "salary")
        {
            amount = moneySettings.salary;
        }
        document.getElementById("income_amount").value = moneyText(amount);
        fillParts();
    }
    incomeLeft();
}


//Название выбранного счёта
function showIncomeAccount()
{
    let text = "–";
    for (let i of moneyAccounts)
    {
        if (i.id === incomeAccount)
        {
            text = i.name;
        }
    }
    document.getElementById("income_account").textContent = text;
}


//Открытие окна дохода
function openIncomeSheet()
{
    incomeKind = "salary";
    partsEdited = false;
    amountEdited = false;
    accountChosen = false;

    incomeAccount = null;

    let list = document.getElementById("income_parts");
    let leftRow = document.getElementById("income_left_row");
    list.replaceChildren();
    for (let i of topCategories(moneyCategories))
    {
        list.append(partRow(i));
    }
    list.append(leftRow);

    document.getElementById("income_note").value = "";
    document.getElementById("income_message").hidden = true;
    showIncomeKind();
    document.getElementById("income_sheet").hidden = false;
}


//Закрытие окна дохода
function closeIncomeSheet()
{
    document.getElementById("income_sheet").hidden = true;
}


//Ошибка в окне дохода
function showIncomeMessage(text, field)
{
    let message = document.getElementById("income_message");
    message.textContent = text;
    message.hidden = false;
    if (field !== null)
    {
        field.focus();
    }
}


//Сохранение дохода
async function saveIncome()
{
    let amountField = document.getElementById("income_amount");
    let amount = parseMoney(amountField.value);
    if (amount === null || amount === 0)
    {
        showIncomeMessage("Введите сумму цифрами, например 65 000", amountField);
        return;
    }
    if (incomeAccount === null)
    {
        showIncomeMessage("Сначала добавьте счёт", null);
        return;
    }

    let parts = "";
    if (incomeKind === "salary")
    {
        let values = {};
        for (let i of document.querySelectorAll("#income_parts input"))
        {
            let kopecks = parseMoney(i.value);
            if (kopecks === null)
            {
                showIncomeMessage("Введите сумму цифрами, например 10 000", i);
                return;
            }
            values[i.dataset.id] = kopecks;
        }
        if (incomeLeft() < 0)
        {
            showIncomeMessage("Разложено больше, чем пришло", null);
            return;
        }
        parts = JSON.stringify(values);
    }

    await createOperation({ kind: incomeKind, amount: amount, account_id: incomeAccount, parts: parts, note: document.getElementById("income_note").value.trim() });
    closeIncomeSheet();
    await showMoney();
}



//============================================================================
//Выбор счёта

//Открытие списка счетов
function openAccountPick()
{
    let list = document.getElementById("account_pick_list");
    list.replaceChildren();
    for (let i of incomeAccounts())
    {
        let row = document.createElement("button");
        row.type = "button";
        row.className = "row row-button filter-row";
        let name = document.createElement("span");
        name.textContent = i.name;
        let mark = document.createElement("span");
        mark.className = "filter-check";
        if (i.id === incomeAccount)
        {
            mark.innerHTML = checkIcon;
        }
        row.append(name, mark);
        row.addEventListener("click", function ()
        {
            incomeAccount = i.id;
            accountChosen = true;
            showIncomeAccount();
            closeAccountPick();
        });
        list.append(row);
    }
    document.getElementById("account_pick").hidden = false;
}


//Закрытие списка счетов
function closeAccountPick()
{
    document.getElementById("account_pick").hidden = true;
}



//============================================================================
//Запуск

document.getElementById("start_cancel").addEventListener("click", closeStartSheet);
document.getElementById("start_done").addEventListener("click", saveStart);
document.getElementById("start_sheet").addEventListener("click", function (event)
{
    if (event.target.id === "start_sheet")
    {
        closeStartSheet();
    }
});
document.getElementById("start_sheet").addEventListener("keydown", function (event)
{
    if (event.key === "Enter" && event.target.tagName === "INPUT")
    {
        event.preventDefault();
        saveStart();
    }
});
document.getElementById("add_operation").addEventListener("click", openIncomeSheet);
document.getElementById("income_cancel").addEventListener("click", closeIncomeSheet);
document.getElementById("income_done").addEventListener("click", saveIncome);
document.getElementById("income_sheet").addEventListener("click", function (event)
{
    if (event.target.id === "income_sheet")
    {
        closeIncomeSheet();
    }
});
document.getElementById("income_sheet").addEventListener("keydown", function (event)
{
    if (event.key === "Enter" && event.target.tagName === "INPUT")
    {
        event.preventDefault();
        saveIncome();
    }
});
startIncomeField(document.getElementById("income_amount"), function ()
{
    amountEdited = true;
    fillParts();
});
for (let i of document.querySelectorAll("#income_kind button"))
{
    i.addEventListener("click", function ()
    {
        incomeKind = i.dataset.kind;
        document.getElementById("income_message").hidden = true;
        showIncomeKind();
    });
}
document.getElementById("income_account_row").addEventListener("click", openAccountPick);
document.getElementById("account_pick").addEventListener("click", function (event)
{
    if (event.target.id === "account_pick")
    {
        closeAccountPick();
    }
});
document.addEventListener("keydown", function (event)
{
    if (event.key !== "Escape")
    {
        return;
    }
    if (!document.getElementById("account_pick").hidden)
    {
        closeAccountPick();
    }
    else if (!document.getElementById("income_sheet").hidden)
    {
        closeIncomeSheet();
    }
    else if (!document.getElementById("start_sheet").hidden)
    {
        closeStartSheet();
    }
});

window.addEventListener("datachange", showMoney);
showMoney();
