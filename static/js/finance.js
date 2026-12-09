//============================================================================
//Обзор денег

let moneyCategories = [];
let moneyAccounts = [];
let moneySettings = null;
let checkIcon = '<svg width="16" height="16" viewBox="0 -1 16 16" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M3.5 8.5 6.5 11.5 12.5 4.5"></path></svg>';



//Строка категории с полоской
function categoryBar(category)
{
    let left = categoryLeft(category);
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
    if (left >= 0 && category.plan > 0)
    {
        let plan = document.createElement("span");
        plan.className = "money-of";
        plan.textContent = " из " + moneyShort(category.plan);
        value.append(plan);
    }
    head.append(name, value);

    let bar = document.createElement("div");
    bar.className = "money-bar";
    let fill = document.createElement("span");
    let share = 0;
    if (category.plan > 0)
    {
        share = Math.min(Math.max(left / category.plan, 0), 1);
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
    let free = sumOf(categories, categoryLeft);
    let monthFree = document.getElementById("month_free");
    monthFree.textContent = moneyText(free);
    monthFree.classList.toggle("money-minus", free < 0);

    let bars = document.getElementById("category_bars");
    bars.replaceChildren();
    for (let i of categories)
    {
        bars.append(categoryBar(i));
    }

    let left = leftOver(moneyCategories, moneyAccounts, moneySettings.untouchable);
    let leftValue = document.getElementById("left_over");
    leftValue.textContent = moneyText(left);
    leftValue.classList.toggle("money-minus", left < 0);

    document.getElementById("untouchable_total").textContent = moneyText(moneySettings.untouchable);
    document.getElementById("untouchable_row").hidden = moneySettings.untouchable === 0;
}


//Страница финансов
async function showMoney()
{
    moneyCategories = await getMoneyCategories();
    moneyAccounts = await getAccounts();
    moneySettings = await getMoneySettings();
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
    let free = sumOf(moneyAccounts, accountBalance);
    for (let i of document.querySelectorAll("#start_fields input"))
    {
        let kopecks = parseMoney(i.value);
        if (kopecks !== null)
        {
            free -= kopecks;
        }
    }

    let field = document.getElementById("start_untouchable");
    if (field.dataset.edited !== "1")
    {
        field.value = moneyText(Math.max(free, 0));
    }
    let untouchable = parseMoney(field.value);
    if (untouchable !== null)
    {
        free -= untouchable;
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

    delete document.getElementById("start_untouchable").dataset.edited;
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

    let untouchableField = document.getElementById("start_untouchable");
    let untouchable = parseMoney(untouchableField.value);
    if (untouchable === null)
    {
        showStartMessage("Введите сумму цифрами, например 120 000", untouchableField);
        return;
    }
    if (startLeftOver() < 0)
    {
        showStartMessage("В категориях и неприкасаемом получилось больше, чем на счетах", untouchableField);
        return;
    }

    for (let i of values)
    {
        await updateMoneyCategory(i.id, { start_left: i.kopecks });
    }
    await saveMoneySettings({ untouchable: untouchable, is_started: true });
    closeStartSheet();
    await showMoney();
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
let startUntouchable = document.getElementById("start_untouchable");
startUntouchable.addEventListener("focus", function ()
{
    startUntouchable.select();
});
startUntouchable.addEventListener("input", function ()
{
    startUntouchable.dataset.edited = "1";
    document.getElementById("start_message").hidden = true;
    startLeftOver();
});
startUntouchable.addEventListener("change", function ()
{
    let kopecks = parseMoney(startUntouchable.value);
    if (kopecks !== null)
    {
        startUntouchable.value = moneyText(kopecks);
    }
});
document.addEventListener("keydown", function (event)
{
    if (event.key === "Escape" && !document.getElementById("start_sheet").hidden)
    {
        closeStartSheet();
    }
});

window.addEventListener("datachange", showMoney);
showMoney();
