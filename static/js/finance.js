//============================================================================
//Обзор денег

let moneyCategories = [];
let moneyAccounts = [];
let moneySettings = null;
let moneyOperations = [];
let moneyReserves = [];
let moneyNames = {};
let financeTab = "overview";
let checkIcon = '<svg width="16" height="16" viewBox="0 -1 16 16" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M3.5 8.5 6.5 11.5 12.5 4.5"></path></svg>';
let arrowIcon = '<svg width="16" height="16" viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M4 6l4 4 4-4"></path></svg>';



//Строка с полоской
function fillBar(item, title, left, base, onTransfer)
{
    item.classList.add("money-item");

    let head = document.createElement("div");
    head.className = "money-head";
    let name = document.createElement("span");
    name.className = "money-name";
    name.textContent = title;
    let value = document.createElement("span");
    value.className = "money-value";
    value.classList.toggle("money-minus", left < 0);
    value.textContent = moneyText(left);
    if (left < 0 && onTransfer !== null)
    {
        let link = document.createElement("button");
        link.type = "button";
        link.className = "money-link";
        link.textContent = "Перевести";
        link.addEventListener("click", onTransfer);
        value.append(link);
    }
    else if (base > 0)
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


//Строка категории с полоской
function categoryBar(category, parts)
{
    let left = categoryLeft(category, moneyOperations);
    return fillBar(document.createElement("div"), category.name, left, categoryBase(category, parts), function ()
    {
        openTransferTo("category:" + category.id, -left);
    });
}


//Строка резерва с полоской
function reserveBar(reserve)
{
    let item = document.createElement("div");
    item.className = "row-button task-level-0";
    item.dataset.id = reserve.id;
    item.setAttribute("role", "button");
    item.tabIndex = 0;
    item.addEventListener("click", function ()
    {
        openReserveSheet(reserve);
    });
    fillBar(item, reserve.name, reserveMoney(reserve, moneyOperations), reserve.goal, null);
    if (reserve.due_date)
    {
        let date = document.createElement("div");
        date.className = "task-meta";
        date.textContent = "к " + dueText(reserve.due_date);
        item.querySelector(".money-head").after(date);
    }
    return item;
}


//Сохранение порядка резервов
async function saveReserveOrder(ids)
{
    for (let i = 0; i < ids.length; i++)
    {
        let reserve = moneyReserves.find(function (item)
        {
            return item.id === ids[i];
        });
        if (reserve !== undefined && reserve.list_order !== i + 1)
        {
            await updateReserve(reserve.id, { list_order: i + 1 });
        }
    }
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
    let firstDone = categories.length > 0 && settings.salary > 0;
    let steps = document.getElementById("start_steps");
    steps.replaceChildren();
    steps.append(startStep(1, "Зарплата и категории", firstDone, function ()
    {
        location.href = "/budget.html";
    }));
    steps.append(startStep(2, "Счета – сколько где лежит", moneyAccounts.length > 0, function ()
    {
        location.href = "/accounts.html";
    }));
    let third = startStep(3, "Сколько сейчас", false, openStartSheet);
    third.disabled = !firstDone;
    third.classList.toggle("money-faint", !firstDone);
    steps.append(third);
}


//Обзор
function showOverview()
{
    let categories = topCategories(moneyCategories);
    let parts = salaryParts(moneyOperations);
    let free = categoriesFree(moneyCategories, moneyOperations);
    let monthFree = document.getElementById("month_free");
    monthFree.textContent = moneyText(free);
    monthFree.classList.toggle("money-minus", free < 0);

    let bars = document.getElementById("category_bars");
    bars.replaceChildren();
    for (let i of categories)
    {
        bars.append(categoryBar(i, parts));
    }

    let reserves = document.getElementById("reserve_bars");
    reserves.replaceChildren();
    for (let i of moneyReserves)
    {
        reserves.append(reserveBar(i));
    }

    let left = leftOver(moneyCategories, moneyAccounts, moneyReserves, moneyOperations);
    let leftValue = document.getElementById("left_over");
    leftValue.textContent = moneyText(left);
    leftValue.classList.toggle("money-minus", left < 0);

    let untouchable = accountsOfKind(moneyAccounts, "untouchable");
    document.getElementById("untouchable_total").textContent = moneyText(freeTotal(untouchable, moneyReserves, moneyOperations));
    document.getElementById("untouchable_row").hidden = untouchable.length === 0;

    let uncounted = accountsOfKind(moneyAccounts, "uncounted");
    document.getElementById("uncounted_total").textContent = moneyText(freeTotal(uncounted, moneyReserves, moneyOperations));
    document.getElementById("uncounted_row").hidden = uncounted.length === 0;
}


//Вкладка обзора или истории
function showTab()
{
    for (let i of document.querySelectorAll("#finance_tabs button"))
    {
        i.setAttribute("aria-pressed", String(i.dataset.tab === financeTab));
    }
    document.getElementById("money_overview").hidden = financeTab !== "overview";
    document.getElementById("money_history").hidden = financeTab !== "history";
    if (financeTab === "overview")
    {
        showOverview();
    }
    else
    {
        showHistory();
    }
}


//Страница финансов
async function showMoney()
{
    moneyCategories = await getMoneyCategories();
    moneyAccounts = await getAccounts();
    moneySettings = await getMoneySettings();
    moneyOperations = await getOperations();
    moneyReserves = await getReserves();
    moneyNames = {};
    for (let i of (await dbGetAll("money_categories")).concat(await dbGetAll("accounts"), await dbGetAll("money_reserves")))
    {
        moneyNames[i.id] = i.name;
    }
    let started = moneySettings.is_started && topCategories(moneyCategories).length > 0;

    document.getElementById("money_start").hidden = started;
    document.getElementById("finance_tabs").hidden = !started;
    document.getElementById("add_operation").hidden = !started;
    if (started)
    {
        showTab();
    }
    else
    {
        document.getElementById("money_overview").hidden = true;
        document.getElementById("money_history").hidden = true;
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
//История

let historyFilter = [];
let historyFrom = "";
let historyTo = "";
let historySub = "";
let chartOpen = false;



//Название по id
function nameOf(id)
{
    if (id === null || id === undefined)
    {
        return "";
    }
    if (moneyNames[id] === undefined)
    {
        return "–";
    }
    return moneyNames[id];
}


//Название «Откуда» или «Куда»
function refName(ref)
{
    if (ref === "left")
    {
        return "Осталось";
    }
    return nameOf(ref.split(":")[1]);
}


//Заголовок дня
function dayTitle(day)
{
    let parts = day.split("-");
    let date = new Date(Number(parts[0]), Number(parts[1]) - 1, Number(parts[2]));
    let title = shortDate(day);
    if (title === "сегодня" || title === "вчера")
    {
        return title[0].toUpperCase() + title.slice(1);
    }
    title = dateText(date);
    if (date.getFullYear() !== new Date().getFullYear())
    {
        title = title + " " + date.getFullYear();
    }
    return title;
}


//Строка операции
function operationRow(operation)
{
    let title = "";
    let meta = [];
    let sum = moneyText(operation.amount);
    if (operation.kind === "expense")
    {
        let category = nameOf(operation.category_id);
        let subcategory = nameOf(operation.subcategory_id);
        title = category;
        if (subcategory !== "")
        {
            title = subcategory;
        }
        if (operation.note !== "")
        {
            title = operation.note;
        }
        if (title !== category)
        {
            meta.push(category);
        }
        if (operation.note !== "" && subcategory !== "")
        {
            meta.push(subcategory);
        }
        if (operation.source === "left")
        {
            meta.push("из «Осталось»");
        }
        if (operation.source.startsWith("reserve:"))
        {
            meta.push("из резерва «" + refName(operation.source) + "»");
        }
        meta.push(nameOf(operation.account_id));
        sum = "−" + sum;
    }
    else if (operation.kind === "transfer")
    {
        let sides = transferSides(operation);
        let fromPart = partName(sides[0], sides[1]);
        let toPart = partName(sides[2], sides[3]);
        if (sides[0] === sides[2])
        {
            title = fromPart + " → " + toPart;
            if (sides[0] !== "")
            {
                meta.push(nameOf(sides[0]));
            }
        }
        else
        {
            title = nameOf(sides[0]) + " → " + nameOf(sides[2]);
            if (fromPart !== toPart)
            {
                meta.push(fromPart + " → " + toPart);
            }
        }
        meta.push("перевод");
        if (operation.note !== "")
        {
            meta.push(operation.note);
        }
    }
    else
    {
        let kindName = "Зарплата";
        if (operation.kind === "extra")
        {
            kindName = "Другой доход";
        }
        if (operation.kind === "refund")
        {
            kindName = "Возврат";
        }
        title = kindName;
        if (operation.note !== "")
        {
            title = operation.note;
            meta.push(kindName);
        }
        if (operation.kind === "refund")
        {
            meta.push(nameOf(operation.category_id));
            if (operation.subcategory_id)
            {
                meta.push(nameOf(operation.subcategory_id));
            }
        }
        else if (operation.target !== "" && operation.target !== "left")
        {
            meta.push("в «" + refName(operation.target) + "»");
        }
        meta.push(nameOf(operation.account_id));
        sum = "+" + sum;
    }

    let row = document.createElement("button");
    row.type = "button";
    row.className = "row row-button";
    let text = document.createElement("span");
    text.className = "money-op";
    let name = document.createElement("span");
    name.className = "money-op-title";
    name.textContent = title;
    let line = document.createElement("span");
    line.className = "task-meta";
    line.textContent = meta.join(", ").replace(/-/g, "\u2011");
    text.append(name, line);
    let value = document.createElement("span");
    value.className = "money-value";
    value.textContent = sum;
    row.append(text, value);
    row.addEventListener("click", function ()
    {
        openOperationSheet(operation);
    });
    return row;
}


//Подходит ли операция под фильтр
function matchesFilter(operation)
{
    if (historyFilter.length > 0)
    {
        let key = operation.kind;
        if (operation.kind === "salary" || operation.kind === "extra")
        {
            key = "income";
        }
        if (operation.kind === "expense" || operation.kind === "refund")
        {
            key = operation.category_id;
        }
        if (!historyFilter.includes(key))
        {
            return false;
        }
    }
    if (historySub !== "" && (operation.kind === "expense" || operation.kind === "refund") && (operation.subcategory_id || "none") !== historySub)
    {
        return false;
    }
    return inPeriod(operation);
}


//Попадает ли операция в период
function inPeriod(operation)
{
    let day = dayString(operation.created_at);
    if (historyFrom !== "" && day < historyFrom)
    {
        return false;
    }
    if (historyTo !== "" && day > historyTo)
    {
        return false;
    }
    return true;
}


//Суммы за выбранное
function showTotals(operations)
{
    let isFiltered = historyFilter.length > 0 || historyFrom !== "" || historyTo !== "";
    let categories = topCategories(moneyCategories).some(function (category)
    {
        return historyFilter.includes(category.id);
    });
    let showIncome = isFiltered && (historyFilter.length === 0 || historyFilter.includes("income"));
    let showSpent = isFiltered && (historyFilter.length === 0 || categories);

    let income = 0;
    let spent = 0;
    for (let i of operations)
    {
        if (i.kind === "salary" || i.kind === "extra")
        {
            income += i.amount;
        }
        if (i.kind === "expense")
        {
            spent += i.amount;
        }
        if (i.kind === "refund")
        {
            spent -= i.amount;
        }
    }

    document.getElementById("history_income").textContent = moneyText(income);
    document.getElementById("history_spent").textContent = moneyText(spent);
    document.getElementById("history_income_box").hidden = !showIncome;
    document.getElementById("history_spent_box").hidden = !showSpent;
    document.getElementById("history_totals").hidden = !showIncome && !showSpent;
}


//Кнопка фильтра операций
function showFilterChip()
{
    let names = [];
    for (let i of topCategories(moneyCategories))
    {
        if (historyFilter.includes(i.id))
        {
            names.push(i.name);
        }
    }
    if (chartCategory() !== null && historySub !== "")
    {
        names.push(lowerFirst(subName(historySub)));
    }
    if (historyFilter.includes("income"))
    {
        names.push("доходы");
    }
    if (historyFilter.includes("transfer"))
    {
        names.push("переводы");
    }

    let text = "Все операции";
    if (names.length > 0)
    {
        text = names.join(", ");
        text = text[0].toUpperCase() + text.slice(1);
    }
    let button = document.getElementById("history_filter");
    let label = document.createElement("span");
    label.className = "folder-pick-text";
    label.textContent = text;
    button.replaceChildren(label);
    button.insertAdjacentHTML("beforeend", arrowIcon);
    button.classList.toggle("chip-selected", names.length > 0);
}


//Кнопка и строки периода
function showDatesChip()
{
    let text = "Любые даты";
    if (historyFrom !== "" && historyTo !== "")
    {
        text = rangeDate(historyFrom) + " – " + rangeDate(historyTo);
    }
    else if (historyFrom !== "")
    {
        text = "с " + rangeDate(historyFrom);
    }
    else if (historyTo !== "")
    {
        text = "по " + rangeDate(historyTo);
    }
    let button = document.getElementById("history_dates");
    let label = document.createElement("span");
    label.className = "folder-pick-text";
    label.textContent = text;
    button.replaceChildren(label);
    button.insertAdjacentHTML("beforeend", arrowIcon);
    button.classList.toggle("chip-selected", historyFrom !== "" || historyTo !== "");

    for (let i of [["date_from", historyFrom], ["date_to", historyTo]])
    {
        let field = document.getElementById(i[0]);
        let value = document.getElementById(i[0] + "_text");
        field.value = i[1];
        value.textContent = "–";
        if (i[1] !== "")
        {
            value.textContent = rangeDate(i[1]);
        }
        value.classList.toggle("value-empty", i[1] === "");
    }
    document.getElementById("date_from").max = historyTo;
    document.getElementById("date_to").min = historyFrom;

    let salary = lastSalary(moneyOperations);
    let salaryRow = document.getElementById("dates_salary");
    salaryRow.hidden = salary === null;
    let check = document.getElementById("dates_salary_check");
    check.innerHTML = "";
    if (salary !== null && historyFrom === dayString(salary.created_at) && historyTo === "")
    {
        check.innerHTML = checkIcon;
    }
}


//Первая буква строчная
function lowerFirst(text)
{
    if (text.length > 1 && text[1] === text[1].toLowerCase())
    {
        return text[0].toLowerCase() + text.slice(1);
    }
    return text;
}


//Название подкатегории в графике
function subName(key)
{
    if (key === "none")
    {
        return "Без подкатегории";
    }
    return nameOf(key);
}


//Категория, открытая в графике
function chartCategory()
{
    if (historyFilter.length !== 1)
    {
        return null;
    }
    for (let i of topCategories(moneyCategories))
    {
        if (i.id === historyFilter[0])
        {
            return i;
        }
    }
    return null;
}


//Полоска графика
function chartBar(name, amount, max, mark, onClick)
{
    let item = document.createElement("button");
    item.type = "button";
    item.className = "row-button money-item";
    let head = document.createElement("div");
    head.className = "money-head";
    let title = document.createElement("span");
    title.className = "money-name";
    title.textContent = name;
    let right = document.createElement("span");
    right.className = "money-right";
    let value = document.createElement("span");
    value.className = "money-value";
    value.textContent = moneyText(amount);
    right.append(value);
    if (mark === "arrow")
    {
        let arrow = document.createElement("span");
        arrow.className = "row-value";
        arrow.textContent = "›";
        right.append(arrow);
    }
    if (mark === "check")
    {
        let check = document.createElement("span");
        check.className = "filter-check";
        check.innerHTML = checkIcon;
        right.append(check);
    }
    head.append(title, right);

    let bar = document.createElement("div");
    bar.className = "money-bar";
    let fill = document.createElement("span");
    fill.style.width = amount / max * 100 + "%";
    bar.append(fill);
    item.append(head, bar);
    item.addEventListener("click", onClick);
    return item;
}


//Суммы трат за период
function chartSums(keyOf)
{
    let sums = {};
    let keys = [];
    for (let i of moneyOperations)
    {
        if ((i.kind !== "expense" && i.kind !== "refund") || !inPeriod(i))
        {
            continue;
        }
        let key = keyOf(i);
        if (key === null)
        {
            continue;
        }
        if (sums[key] === undefined)
        {
            sums[key] = 0;
            keys.push(key);
        }
        if (i.kind === "refund")
        {
            sums[key] -= i.amount;
        }
        else
        {
            sums[key] += i.amount;
        }
    }
    keys = keys.filter(function (key)
    {
        return sums[key] > 0;
    });
    keys.sort(function (a, b)
    {
        return sums[b] - sums[a];
    });
    return [sums, keys];
}


//График трат
function showChart()
{
    let box = document.getElementById("chart_box");
    let ids = topCategories(moneyCategories).map(function (item)
    {
        return item.id;
    });
    let chosen = historyFilter.filter(function (key)
    {
        return ids.includes(key);
    });
    let [sums, keys] = chartSums(function (operation)
    {
        return operation.category_id;
    });
    box.hidden = keys.length === 0 || (historyFilter.length > 0 && chosen.length === 0);
    document.getElementById("history_head").classList.toggle("money-plate", !box.hidden);
    if (box.hidden)
    {
        return;
    }

    document.getElementById("chart_title").textContent = "Траты по категориям";
    box.classList.toggle("chart-open", chartOpen);
    document.getElementById("chart_toggle").setAttribute("aria-expanded", String(chartOpen));
    let bars = document.getElementById("chart_bars");
    bars.replaceChildren();
    bars.hidden = !chartOpen;
    let category = chartCategory();
    for (let i of keys)
    {
        let mark = "arrow";
        if (chosen.includes(i))
        {
            mark = "check";
        }
        let bar = chartBar(nameOf(i), sums[i], sums[keys[0]], mark, function ()
        {
            if (mark === "check")
            {
                historyFilter = historyFilter.filter(function (key)
                {
                    return key !== i;
                });
            }
            else
            {
                historyFilter = [i];
            }
            historySub = "";
            showHistory();
        });
        bar.classList.toggle("chart-dim", chosen.length > 0 && mark !== "check");
        bars.append(bar);
        if (category !== null && category.id === i && subcategoriesOf(moneyCategories, i).length > 0)
        {
            showChartSubs(bars, i, sums[i]);
        }
    }
}


//Подкатегории в графике
function showChartSubs(bars, categoryId, total)
{
    let [sums, keys] = chartSums(function (operation)
    {
        if (operation.category_id !== categoryId)
        {
            return null;
        }
        return operation.subcategory_id || "none";
    });
    for (let i of keys)
    {
        let mark = "";
        if (historySub === i)
        {
            mark = "check";
        }
        let bar = chartBar(subName(i), sums[i], total, mark, function ()
        {
            if (mark === "check")
            {
                historySub = "";
            }
            else
            {
                historySub = i;
            }
            showHistory();
        });
        bar.classList.add("chart-sub");
        bar.classList.toggle("chart-dim", historySub !== "" && historySub !== i);
        bars.append(bar);
    }
}


//Отрисовка истории
function showHistory()
{
    let operations = moneyOperations.filter(matchesFilter);
    operations.sort(function (a, b)
    {
        return b.created_at - a.created_at;
    });

    let list = document.getElementById("history_list");
    list.replaceChildren();
    let group = null;
    let groupDay = "";
    for (let i of operations)
    {
        let day = dayString(i.created_at);
        if (day !== groupDay)
        {
            groupDay = day;
            let title = document.createElement("div");
            title.className = "section-title";
            title.textContent = dayTitle(day);
            group = document.createElement("div");
            group.className = "list";
            list.append(title, group);
        }
        group.append(operationRow(i));
    }

    let empty = document.getElementById("history_empty");
    empty.hidden = operations.length > 0;
    empty.textContent = "Ничего не нашлось";
    if (moneyOperations.length === 0)
    {
        empty.textContent = "Здесь будут траты, доходы и переводы – нажмите +, чтобы добавить";
    }

    showTotals(operations);
    showChart();
    showFilterChip();
    showDatesChip();
    try
    {
        sessionStorage.setItem("finance_history", JSON.stringify([historyFilter, historyFrom, historyTo, historySub, chartOpen]));
    }
    catch (error)
    {
    }
}


//Строка с галочкой
function checkRow(name, value, isChecked, onClick)
{
    let row = document.createElement("button");
    row.type = "button";
    row.className = "row row-button filter-row";
    let text = document.createElement("span");
    text.className = "money-name";
    text.textContent = name;
    let right = document.createElement("span");
    right.className = "money-right";
    if (value !== "")
    {
        let amount = document.createElement("span");
        amount.className = "money-value money-faint";
        amount.textContent = value;
        right.append(amount);
    }
    let mark = document.createElement("span");
    mark.className = "filter-check";
    if (isChecked)
    {
        mark.innerHTML = checkIcon;
    }
    right.append(mark);
    row.append(text, right);
    row.addEventListener("click", onClick);
    return row;
}


//Окно фильтра операций
function showFilterSheet()
{
    let lists = document.getElementById("filter_lists");
    lists.replaceChildren();
    let kinds = document.createElement("div");
    kinds.className = "list";
    for (let i of [["income", "Доходы"], ["transfer", "Переводы"]])
    {
        kinds.append(checkRow(i[1], "", historyFilter.includes(i[0]), function ()
        {
            toggleFilter(i[0]);
        }));
    }

    let title = document.createElement("div");
    title.className = "section-title";
    title.textContent = "Траты";
    let categories = document.createElement("div");
    categories.className = "list";
    for (let i of topCategories(moneyCategories))
    {
        categories.append(checkRow(i.name, "", historyFilter.includes(i.id), function ()
        {
            toggleFilter(i.id);
        }));
    }
    lists.append(kinds, title, categories);
    document.getElementById("filter_sheet").hidden = false;
}


//Отметка в фильтре
function toggleFilter(key)
{
    if (historyFilter.includes(key))
    {
        historyFilter = historyFilter.filter(function (item)
        {
            return item !== key;
        });
    }
    else
    {
        historyFilter.push(key);
    }
    historySub = "";
    showFilterSheet();
    showHistory();
}


//Выбор дат
function chooseDates(from, to)
{
    historyFrom = from;
    historyTo = to;
    showHistory();
}



//============================================================================
//Операция

let editedOperation = null;
let operationKind = "expense";
let incomeKind = "salary";
let incomeAccount = null;
let incomeTarget = "left";
let incomeRefund = false;
let refundSub = null;
let expenseAccount = null;
let expenseCategory = null;
let expenseSubcategory = null;
let expenseSource = "category";
let transferFrom = null;
let transferFromPart = "left";
let transferTo = null;
let transferToPart = "";
let transferToChosen = false;
let partsEdited = false;
let amountEdited = false;
let accountChosen = false;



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


//Поле суммы в окне операции
function startOperationField(field, onInput)
{
    field.addEventListener("focus", function ()
    {
        field.select();
    });
    field.addEventListener("input", function ()
    {
        document.getElementById("operation_message").hidden = true;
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


//Название счёта
function accountName(id)
{
    for (let i of moneyAccounts)
    {
        if (i.id === id)
        {
            return i.name;
        }
    }
    return "–";
}


//Счёт по id
function accountById(id)
{
    for (let i of moneyAccounts)
    {
        if (i.id === id)
        {
            return i;
        }
    }
    return null;
}


//Список счетов для выбора
function accountRows(accounts)
{
    return accounts.map(function (account)
    {
        return [account.id, account.name, ""];
    });
}


//Счёт последней операции из списка
function lastAccount(accounts, kinds)
{
    let ids = accounts.map(function (account)
    {
        return account.id;
    });
    let result = null;
    if (ids.length > 0)
    {
        result = ids[0];
    }
    for (let i of moneyOperations)
    {
        if (ids.includes(i.account_id) && kinds.includes(i.kind))
        {
            result = i.account_id;
        }
    }
    return result;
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
    startOperationField(field, function ()
    {
        partsEdited = true;
    });
    row.append(name, field);
    return row;
}


//Пересчёт «В «Осталось»»
function incomeLeft()
{
    let left = fieldMoney(document.getElementById("operation_amount"));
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
    let parts = planParts(topCategories(moneyCategories), fieldMoney(document.getElementById("operation_amount")));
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


//Можно ли положить доход в категорию или резерв
function incomeToPot()
{
    let account = accountById(incomeAccount);
    return incomeKind === "extra" && (account === null || account.kind === "");
}


//Куда другой доход
function showIncomeTarget()
{
    let toPot = incomeToPot();
    let isCategory = toPot && incomeTarget.startsWith("category:");
    let subs = [];
    if (isCategory)
    {
        subs = subcategoriesOf(moneyCategories, incomeTarget.split(":")[1]);
    }
    document.getElementById("income_target_row").hidden = !toPot;
    document.getElementById("income_target").textContent = refName(incomeTarget);
    document.getElementById("refund_row").hidden = !isCategory;
    document.getElementById("refund_switch").setAttribute("aria-pressed", String(incomeRefund));
    document.getElementById("refund_sub_row").hidden = !isCategory || !incomeRefund || subs.length === 0;
    let sub = "–";
    if (refundSub !== null)
    {
        sub = nameOf(refundSub);
    }
    document.getElementById("refund_sub").textContent = sub;
}


//Основная зарплата или другой доход
function showIncomeKind()
{
    let ids = incomeAccounts().map(function (account)
    {
        return account.id;
    });
    if (!accountChosen || !ids.includes(incomeAccount))
    {
        incomeAccount = lastAccount(incomeAccounts(), ["salary", "extra", "refund"]);
        let sameKind = moneyOperations.some(function (item)
        {
            return item.kind === incomeKind && ids.includes(item.account_id);
        });
        if (sameKind)
        {
            incomeAccount = lastAccount(incomeAccounts(), [incomeKind]);
        }
    }
    document.getElementById("income_account").textContent = accountName(incomeAccount);

    for (let i of document.querySelectorAll("#income_kind button"))
    {
        i.setAttribute("aria-pressed", String(i.dataset.kind === incomeKind));
    }
    document.getElementById("income_parts_block").hidden = incomeKind !== "salary";
    showIncomeTarget();
    if (!amountEdited)
    {
        let amount = 0;
        if (incomeKind === "salary")
        {
            amount = moneySettings.salary;
        }
        document.getElementById("operation_amount").value = moneyText(amount);
        fillParts();
    }
    incomeLeft();
}


//Кнопка-овал
function chip(name, isSelected, onClick)
{
    let button = document.createElement("button");
    button.type = "button";
    button.className = "chip";
    button.classList.toggle("chip-selected", isSelected);
    button.textContent = name;
    button.addEventListener("click", onClick);
    return button;
}


//Трата
function showExpense()
{
    let categories = document.getElementById("expense_categories");
    categories.replaceChildren();
    for (let i of topCategories(moneyCategories))
    {
        categories.append(chip(i.name, i.id === expenseCategory, function ()
        {
            expenseCategory = i.id;
            expenseSubcategory = null;
            document.getElementById("operation_message").hidden = true;
            showExpense();
        }));
    }

    let subcategories = document.getElementById("expense_subcategories");
    subcategories.replaceChildren();
    let list = [];
    if (expenseCategory !== null)
    {
        list = subcategoriesOf(moneyCategories, expenseCategory);
    }
    for (let i of list)
    {
        subcategories.append(chip(i.name, i.id === expenseSubcategory, function ()
        {
            if (expenseSubcategory === i.id)
            {
                expenseSubcategory = null;
            }
            else
            {
                expenseSubcategory = i.id;
            }
            showExpense();
        }));
    }
    document.getElementById("expense_sub_block").hidden = list.length === 0;

    let account = accountById(expenseAccount);
    document.getElementById("expense_source_row").hidden = account !== null && account.kind !== "" && !expenseSource.startsWith("reserve:");
    let source = categorySourceRow()[1];
    if (expenseSource !== "category")
    {
        source = refName(expenseSource);
    }
    document.getElementById("expense_source").textContent = source;
    document.getElementById("expense_account").textContent = accountName(expenseAccount);
}


//Категория в списке «Откуда»
function categorySourceRow()
{
    if (expenseCategory === null)
    {
        return ["category", "Категория", ""];
    }
    return ["category", nameOf(expenseCategory), moneyText(refMoney("category:" + expenseCategory))];
}


//Ссылки на резервы
function reserveRefs()
{
    return moneyReserves.map(function (reserve)
    {
        return "reserve:" + reserve.id;
    });
}


//Счёт по ссылке
function refAccount(ref)
{
    if (!ref.startsWith("account:"))
    {
        return null;
    }
    return accountById(ref.split(":")[1]);
}


//Сколько сейчас по ссылке
function refMoney(ref)
{
    if (ref === "left")
    {
        return leftOver(moneyCategories, moneyAccounts, moneyReserves, moneyOperations);
    }
    let account = refAccount(ref);
    if (account !== null)
    {
        return accountBalance(account, moneyOperations);
    }
    for (let i of topCategories(moneyCategories))
    {
        if ("category:" + i.id === ref)
        {
            return categoryLeft(i, moneyOperations);
        }
    }
    for (let i of moneyReserves)
    {
        if ("reserve:" + i.id === ref)
        {
            return reserveMoney(i, moneyOperations);
        }
    }
    return 0;
}


//Название места денег
function placeName(id)
{
    if (id === "")
    {
        return "Счёт не указан";
    }
    return accountName(id);
}


//Операции без той, что сейчас правится
function otherOperations()
{
    return moneyOperations.filter(function (item)
    {
        return editedOperation === null || item.id !== editedOperation.id;
    });
}


//Свободные деньги на счёте
function freeOn(id)
{
    let account = accountById(id);
    if (account === null)
    {
        return 0;
    }
    let operations = otherOperations();
    return accountBalance(account, operations) - reservedOn(account, moneyReserves, operations);
}


//Деньги в «Осталось» или категории без той операции, что сейчас правится
function potFree(ref)
{
    let operations = otherOperations();
    if (ref === "left")
    {
        return leftOver(moneyCategories, moneyAccounts, moneyReserves, operations);
    }
    let category = topCategories(moneyCategories).find(function (item)
    {
        return "category:" + item.id === ref;
    });
    if (category === undefined)
    {
        return 0;
    }
    return categoryLeft(category, operations);
}


//Название части денег на счёте
function partName(accountId, part)
{
    let account = accountById(accountId);
    if (part === "left" && account !== null && account.kind !== "")
    {
        return "Свободные";
    }
    return refName(part);
}


//Сколько есть в части денег на счёте
function partMoney(accountId, part)
{
    if (part.startsWith("reserve:"))
    {
        let reserve = moneyReserves.find(function (item)
        {
            return "reserve:" + item.id === part;
        });
        return reservePlaces(reserve, otherOperations())[accountId] || 0;
    }
    let account = accountById(accountId);
    if (account !== null && account.kind !== "")
    {
        return freeOn(accountId);
    }
    return potFree(part);
}


//Части денег на счёте
function accountParts(accountId, isSource)
{
    let parts = ["left"];
    let account = accountById(accountId);
    if (account !== null && account.kind === "")
    {
        for (let i of topCategories(moneyCategories))
        {
            parts.push("category:" + i.id);
        }
    }
    for (let i of reserveRefs())
    {
        parts.push(i);
    }
    if (!isSource)
    {
        return parts;
    }
    let withMoney = parts.filter(function (part)
    {
        return partMoney(accountId, part) > 0;
    });
    if (withMoney.length === 0)
    {
        return ["left"];
    }
    return withMoney;
}


//Выбор счёта в переводе
function showTransferAccounts(isSource)
{
    let title = "Куда";
    if (isSource)
    {
        title = "Откуда";
    }
    openPick(title, [], null, null);
    let list = document.createElement("div");
    list.className = "list";
    for (let i of moneyAccounts)
    {
        let row = document.createElement("button");
        row.type = "button";
        row.className = "row row-button filter-row";
        let name = document.createElement("span");
        name.className = "money-name";
        name.textContent = i.name;
        let right = document.createElement("span");
        right.className = "money-right";
        if (isSource)
        {
            let value = document.createElement("span");
            value.className = "money-value money-faint";
            value.textContent = moneyText(accountBalance(i, otherOperations()));
            right.append(value);
        }
        let arrow = document.createElement("span");
        arrow.className = "row-value";
        arrow.textContent = "›";
        right.append(arrow);
        row.append(name, right);
        row.addEventListener("click", function ()
        {
            showTransferParts(isSource, i.id);
        });
        list.append(row);
    }
    document.getElementById("pick_lists").append(list);
}


//Выбор части денег на счёте в переводе
function showTransferParts(isSource, accountId)
{
    let parts = accountParts(accountId, isSource);
    if (parts.length === 1)
    {
        pickTransferPart(isSource, accountId, parts[0]);
        closePick();
        return;
    }
    let chosen = "";
    if (isSource && transferFrom === accountId)
    {
        chosen = transferFromPart;
    }
    if (!isSource && transferTo === accountId)
    {
        chosen = transferToPart;
    }
    let rows = parts.map(function (part)
    {
        let value = "";
        if (isSource)
        {
            value = moneyText(partMoney(accountId, part));
        }
        return [part, partName(accountId, part), value];
    });
    openPick(accountName(accountId), [["", rows]], chosen, function (part)
    {
        pickTransferPart(isSource, accountId, part);
    });
    let back = document.getElementById("pick_back");
    back.hidden = false;
    back.onclick = function ()
    {
        showTransferAccounts(isSource);
    };
}


//Выбранная часть денег в переводе
function pickTransferPart(isSource, accountId, part)
{
    if (isSource)
    {
        transferFrom = accountId;
        transferFromPart = part;
    }
    else
    {
        transferTo = accountId;
        transferToPart = part;
        transferToChosen = true;
    }
    document.getElementById("operation_message").hidden = true;
    showTransfer();
}


//Одна сторона перевода в форме
function showTransferSide(side, accountId, part)
{
    let text = "–";
    let place = "";
    if (part !== "")
    {
        text = partName(accountId, part);
    }
    if (accountId !== null && part !== "")
    {
        place = accountName(accountId);
    }
    document.getElementById("transfer_" + side).textContent = text;
    document.getElementById("transfer_" + side + "_account").textContent = place;
    document.getElementById("transfer_" + side + "_account").hidden = place === "";
}


//Перевод
function showTransfer()
{
    if (!transferToChosen)
    {
        transferTo = transferFrom;
    }
    let account = accountById(transferTo);
    if (transferToPart.startsWith("category:") && account !== null && account.kind !== "")
    {
        transferToPart = "";
    }
    showTransferSide("source", transferFrom, transferFromPart);
    if (transferFrom === null)
    {
        document.getElementById("transfer_source").textContent = "–";
    }
    showTransferSide("target", transferTo, transferToPart);
}


//Вид операции
function showOperationKind()
{
    for (let i of document.querySelectorAll("#operation_kind button"))
    {
        i.setAttribute("aria-pressed", String(i.dataset.kind === operationKind));
    }
    let isIncome = operationKind === "income";
    let isTransfer = operationKind === "transfer";
    document.getElementById("income_kind_row").hidden = !isIncome;
    document.getElementById("income_account_row").hidden = !isIncome;
    document.getElementById("income_parts_block").hidden = !isIncome;
    document.getElementById("income_target_row").hidden = true;
    document.getElementById("refund_row").hidden = true;
    document.getElementById("refund_sub_row").hidden = true;
    document.getElementById("transfer_source_row").hidden = !isTransfer;
    document.getElementById("transfer_target_row").hidden = !isTransfer;
    document.getElementById("expense_fields").hidden = operationKind !== "expense";

    let note = document.getElementById("operation_note");
    note.placeholder = "Подпись";
    if (operationKind === "expense")
    {
        note.placeholder = "Подпись, например пятёрочка";
    }
    if (isIncome)
    {
        note.placeholder = "Подпись, например аванс";
    }

    if (!amountEdited)
    {
        document.getElementById("operation_amount").value = moneyText(0);
    }
    if (isIncome)
    {
        showIncomeKind();
    }
    showExpense();
    showTransfer();
}


//Открытие окна операции
function openOperationSheet(operation)
{
    editedOperation = operation;
    operationKind = "expense";
    incomeKind = "salary";
    incomeTarget = "left";
    incomeRefund = false;
    refundSub = null;
    partsEdited = false;
    amountEdited = false;
    accountChosen = false;
    incomeAccount = null;
    expenseCategory = null;
    expenseSubcategory = null;
    expenseSource = "category";
    transferFrom = lastAccount(accountsOfKind(moneyAccounts, ""), ["transfer", "expense", "salary", "extra", "refund"]);
    transferFromPart = "left";
    transferTo = null;
    transferToPart = "";
    transferToChosen = false;
    expenseAccount = lastAccount(moneyAccounts, ["expense"]);
    if (!moneyOperations.some(function (item)
    {
        return item.kind === "expense";
    }))
    {
        expenseAccount = lastAccount(accountsOfKind(moneyAccounts, ""), ["salary", "extra", "refund"]);
    }

    let list = document.getElementById("income_parts");
    let leftRow = document.getElementById("income_left_row");
    list.replaceChildren();
    for (let i of topCategories(moneyCategories))
    {
        list.append(partRow(i));
    }
    list.append(leftRow);

    let note = "";
    let title = "Новая операция";
    if (operation !== null)
    {
        amountEdited = true;
        accountChosen = true;
        note = operation.note;
        document.getElementById("operation_amount").value = moneyText(operation.amount);
        if (operation.kind === "expense")
        {
            title = "Трата";
            expenseAccount = operation.account_id;
            expenseCategory = operation.category_id;
            expenseSubcategory = operation.subcategory_id;
            if (operation.source === "left" || operation.source.startsWith("reserve:"))
            {
                expenseSource = operation.source;
            }
        }
        else if (operation.kind === "transfer")
        {
            title = "Перевод";
            operationKind = "transfer";
            let sides = transferSides(operation);
            transferFrom = sides[0] || null;
            transferFromPart = sides[1];
            transferTo = sides[2] || null;
            transferToPart = sides[3];
            transferToChosen = true;
        }
        else
        {
            title = "Доход";
            operationKind = "income";
            incomeKind = operation.kind;
            incomeAccount = operation.account_id;
            if (operation.kind !== "salary")
            {
                incomeKind = "extra";
                incomeTarget = operation.target || "left";
                incomeRefund = operation.kind === "refund";
                refundSub = operation.subcategory_id;
            }
            if (operation.parts !== "")
            {
                partsEdited = true;
                let parts = JSON.parse(operation.parts);
                for (let i of document.querySelectorAll("#income_parts input"))
                {
                    i.value = moneyText(parts[i.dataset.id] || 0);
                }
            }
        }
    }

    document.getElementById("operation_title").textContent = title;
    document.getElementById("operation_kind").hidden = operation !== null;
    document.getElementById("operation_delete").hidden = operation === null;
    let dateField = document.getElementById("operation_date");
    dateField.max = todayString();
    dateField.value = todayString();
    if (operation !== null)
    {
        dateField.value = dayString(operation.created_at);
    }
    showOperationDate();
    document.getElementById("operation_note").value = note;
    document.getElementById("operation_message").hidden = true;
    showOperationKind();
    document.getElementById("operation_sheet").hidden = false;
}


//Дата операции
function showOperationDate()
{
    let field = document.getElementById("operation_date");
    if (field.value === "" || field.value > todayString())
    {
        field.value = todayString();
    }
    document.getElementById("operation_date_text").textContent = lowerFirst(dayTitle(field.value));
}


//Время операции по выбранной дате
function operationTime()
{
    let day = document.getElementById("operation_date").value;
    if (editedOperation !== null && dayString(editedOperation.created_at) === day)
    {
        return editedOperation.created_at;
    }
    let now = new Date();
    if (day === todayString())
    {
        return now.getTime();
    }
    let parts = day.split("-");
    return new Date(Number(parts[0]), Number(parts[1]) - 1, Number(parts[2]), now.getHours(), now.getMinutes(), now.getSeconds()).getTime();
}


//Перевод из «Осталось»
function openTransferTo(ref, amount)
{
    openOperationSheet(null);
    operationKind = "transfer";
    transferToPart = ref;
    amountEdited = true;
    document.getElementById("operation_amount").value = moneyText(amount);
    showOperationKind();
}


//Закрытие окна операции
function closeOperationSheet()
{
    document.getElementById("operation_sheet").hidden = true;
}


//Ошибка в окне операции
function showOperationMessage(text, field)
{
    let message = document.getElementById("operation_message");
    message.textContent = text;
    message.hidden = false;
    if (field !== null)
    {
        field.focus();
    }
}


//Поля траты
function expenseFields(amount)
{
    if (expenseCategory === null)
    {
        showOperationMessage("Выберите категорию", null);
        return null;
    }
    let account = accountById(expenseAccount);
    if (account === null)
    {
        showOperationMessage("Сначала добавьте счёт", null);
        return null;
    }

    let source = "category:" + expenseCategory;
    if (expenseSource !== "category")
    {
        source = expenseSource;
    }
    if (account.kind !== "" && !source.startsWith("reserve:"))
    {
        source = "";
    }
    return { kind: "expense", amount: amount, account_id: account.id, category_id: expenseCategory, subcategory_id: expenseSubcategory, source: source, target: "", parts: "", place_id: null };
}


//Поля дохода
function incomeFields(amount)
{
    if (accountById(incomeAccount) === null)
    {
        showOperationMessage("Сначала добавьте счёт", null);
        return null;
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
                showOperationMessage("Введите сумму цифрами, например 10 000", i);
                return null;
            }
            values[i.dataset.id] = kopecks;
        }
        if (incomeLeft() < 0)
        {
            showOperationMessage("Разложено больше, чем пришло", null);
            return null;
        }
        parts = JSON.stringify(values);
    }
    if (!incomeToPot())
    {
        return { kind: incomeKind, amount: amount, account_id: incomeAccount, category_id: null, subcategory_id: null, source: "", target: "", parts: parts, place_id: null };
    }
    if (incomeRefund && incomeTarget.startsWith("category:"))
    {
        return { kind: "refund", amount: amount, account_id: incomeAccount, category_id: incomeTarget.split(":")[1], subcategory_id: refundSub, source: "", target: incomeTarget, parts: "", place_id: null };
    }
    return { kind: "extra", amount: amount, account_id: incomeAccount, category_id: null, subcategory_id: null, source: "", target: incomeTarget, parts: "", place_id: null };
}


//Поля перевода
function transferFields(amount)
{
    let amountField = document.getElementById("operation_amount");
    if (transferFrom === null)
    {
        showOperationMessage("Выберите, откуда перевести", null);
        return null;
    }
    if (transferToPart === "" || transferTo === null)
    {
        showOperationMessage("Выберите, куда перевести", null);
        return null;
    }
    if (transferFrom === transferTo && transferFromPart === transferToPart)
    {
        showOperationMessage("Откуда и куда совпадают", null);
        return null;
    }
    let from = accountById(transferFrom);
    let to = accountById(transferTo);
    let fromName = partName(transferFrom, transferFromPart);
    if (transferFromPart.startsWith("reserve:"))
    {
        let lying = partMoney(transferFrom, transferFromPart);
        if (amount > lying)
        {
            showOperationMessage("В «" + fromName + "» на счёте «" + from.name + "» только " + moneyText(Math.max(lying, 0)), amountField);
            return null;
        }
    }
    else
    {
        let free = freeOn(transferFrom);
        if (amount > free)
        {
            showOperationMessage("На счёте «" + from.name + "» свободно только " + moneyText(Math.max(free, 0)), amountField);
            return null;
        }
        let leavesPart = transferFromPart !== transferToPart || to.kind !== "";
        if (from.kind === "" && leavesPart && amount > potFree(transferFromPart))
        {
            showOperationMessage("В «" + fromName + "» только " + moneyText(Math.max(potFree(transferFromPart), 0)), amountField);
            return null;
        }
    }
    return { kind: "transfer", amount: amount, account_id: transferFrom, category_id: null, subcategory_id: null, source: transferFromPart, target: transferToPart, parts: "", place_id: transferTo };
}


//Сохранение операции
async function saveOperation()
{
    let amountField = document.getElementById("operation_amount");
    let amount = parseMoney(amountField.value);
    if (amount === null || amount === 0)
    {
        let example = "1 250";
        if (operationKind === "income")
        {
            example = "65 000";
        }
        if (operationKind === "transfer")
        {
            example = "5 000";
        }
        showOperationMessage("Введите сумму цифрами, например " + example, amountField);
        return;
    }

    let fields = null;
    if (operationKind === "expense")
    {
        fields = expenseFields(amount);
    }
    else if (operationKind === "income")
    {
        fields = incomeFields(amount);
    }
    else
    {
        fields = transferFields(amount);
    }
    if (fields === null)
    {
        return;
    }

    fields.note = document.getElementById("operation_note").value.trim();
    fields.created_at = operationTime();
    if (editedOperation === null)
    {
        await createOperation(fields);
    }
    else
    {
        await updateOperation(editedOperation.id, fields);
    }
    closeOperationSheet();
    await showMoney();
}


//Удаление операции
async function deleteOperation()
{
    if (!await askConfirm("Удалить операцию?", "Удалить"))
    {
        return;
    }
    await updateOperation(editedOperation.id, { is_deleted: true });
    closeOperationSheet();
    await showMoney();
}



//============================================================================
//Резерв

let editedReserve = null;



//Открытие окна резерва
function openReserveSheet(reserve)
{
    editedReserve = reserve;
    let name = "";
    let goal = 0;
    let title = "Новый резерв";
    if (reserve !== null)
    {
        name = reserve.name;
        goal = reserve.goal;
        title = "Резерв";
        document.getElementById("reserve_now").textContent = moneyText(reserveMoney(reserve, moneyOperations));
    }
    showReservePlaces(reserve);
    document.getElementById("reserve_title").textContent = title;
    document.getElementById("reserve_date").value = "";
    if (reserve !== null && reserve.due_date)
    {
        document.getElementById("reserve_date").value = reserve.due_date;
    }
    showReserveDate();
    document.getElementById("reserve_name").value = name;
    document.getElementById("reserve_goal").value = moneyText(goal);
    document.getElementById("reserve_now_row").hidden = reserve === null;
    document.getElementById("reserve_actions").hidden = reserve === null;
    document.getElementById("reserve_delete").hidden = reserve === null;
    document.getElementById("reserve_message").hidden = true;
    document.getElementById("reserve_sheet").hidden = false;
}


//Число, к которому нужен резерв
function dueText(value)
{
    let parts = value.split("-");
    let date = new Date(Number(parts[0]), Number(parts[1]) - 1, Number(parts[2]));
    let today = new Date();
    today.setHours(0, 0, 0, 0);
    let days = Math.round((date - today) / (24 * 60 * 60 * 1000));
    let text = date.getDate() + " " + monthNames[date.getMonth()];
    if (date.getFullYear() !== today.getFullYear() && (days < 0 || days > 330))
    {
        text = text + " " + date.getFullYear();
    }
    return text;
}


//Дата резерва
function showReserveDate()
{
    let value = document.getElementById("reserve_date").value;
    let text = "–";
    if (value !== "")
    {
        text = dueText(value);
    }
    document.getElementById("reserve_date_text").textContent = text;
}


//Где лежат деньги резерва
function showReservePlaces(reserve)
{
    let list = document.getElementById("reserve_places");
    list.replaceChildren();
    if (reserve !== null)
    {
        let places = reservePlaces(reserve, moneyOperations);
        let ids = Object.keys(places).filter(function (id)
        {
            return places[id] !== 0;
        });
        ids.sort(function (a, b)
        {
            return places[b] - places[a];
        });
        for (let i of ids)
        {
            let row = document.createElement("div");
            row.className = "row";
            let name = document.createElement("span");
            name.textContent = placeName(i);
            let value = document.createElement("span");
            value.className = "money-value";
            value.classList.toggle("money-minus", places[i] < 0);
            value.textContent = moneyText(places[i]);
            row.append(name, value);
            list.append(row);
        }
    }
    document.getElementById("reserve_places_block").hidden = list.children.length === 0;
}


//Закрытие окна резерва
function closeReserveSheet()
{
    document.getElementById("reserve_sheet").hidden = true;
}


//Ошибка в окне резерва
function showReserveMessage(text, field)
{
    let message = document.getElementById("reserve_message");
    message.textContent = text;
    message.hidden = false;
    field.focus();
}


//Сохранение резерва
async function saveReserve()
{
    let nameField = document.getElementById("reserve_name");
    let goalField = document.getElementById("reserve_goal");
    let name = nameField.value.trim();
    let goal = parseMoney(goalField.value);
    if (name === "")
    {
        showReserveMessage("Введите название", nameField);
        return false;
    }
    if (goal === null)
    {
        showReserveMessage("Введите сумму цифрами, например 20 000", goalField);
        return false;
    }

    let date = document.getElementById("reserve_date").value || null;
    if (editedReserve === null)
    {
        await createReserve({ name: name, goal: goal, due_date: date });
    }
    else if (name !== editedReserve.name || goal !== editedReserve.goal || date !== (editedReserve.due_date || null))
    {
        await updateReserve(editedReserve.id, { name: name, goal: goal, due_date: date });
    }
    closeReserveSheet();
    await showMoney();
    return true;
}


//Положить в резерв или потратить из него
async function useReserve(kind)
{
    let ref = "reserve:" + editedReserve.id;
    if (!await saveReserve())
    {
        return;
    }
    openOperationSheet(null);
    if (kind === "transfer")
    {
        operationKind = "transfer";
        transferFrom = null;
        transferToPart = ref;
    }
    else
    {
        expenseSource = ref;
        let places = reservePlaces(editedReserve, moneyOperations);
        let ids = Object.keys(places).filter(function (id)
        {
            return places[id] > 0 && accountById(id) !== null;
        });
        ids.sort(function (a, b)
        {
            return places[b] - places[a];
        });
        if (ids.length > 0)
        {
            expenseAccount = ids[0];
        }
    }
    showOperationKind();
}


//Удаление резерва
async function deleteReserve()
{
    let money = reserveMoney(editedReserve, moneyOperations);
    let question = "Удалить резерв?";
    if (money > 0)
    {
        question = "Удалить резерв? " + moneyText(money) + " вернутся в «Осталось»";
    }
    if (!await askConfirm(question, "Удалить"))
    {
        return;
    }
    await updateReserve(editedReserve.id, { is_deleted: true });
    closeReserveSheet();
    await showMoney();
}



//============================================================================
//Выбор из списка

//Открытие списка
function openPick(title, groups, chosen, onPick)
{
    let lists = document.getElementById("pick_lists");
    lists.replaceChildren();
    for (let i of groups)
    {
        if (i[1].length === 0)
        {
            continue;
        }
        if (i[0] !== "")
        {
            let header = document.createElement("div");
            header.className = "section-title";
            header.textContent = i[0];
            lists.append(header);
        }
        let list = document.createElement("div");
        list.className = "list";
        for (let j of i[1])
        {
            list.append(checkRow(j[1], j[2], j[0] === chosen, function ()
            {
                onPick(j[0]);
                closePick();
            }));
        }
        lists.append(list);
    }
    document.getElementById("pick_title").textContent = title;
    document.getElementById("pick_back").hidden = true;
    document.getElementById("pick_sheet").hidden = false;
}


//Закрытие списка
function closePick()
{
    document.getElementById("pick_sheet").hidden = true;
}


//Строки «Откуда» и «Куда» с суммами
function refRows(refs)
{
    return refs.map(function (ref)
    {
        return [ref, refName(ref), moneyText(refMoney(ref))];
    });
}



//============================================================================
//Запуск

try
{
    financeTab = sessionStorage.getItem("finance_tab") || "overview";
    let saved = JSON.parse(sessionStorage.getItem("finance_history") || "[[], \"\", \"\"]");
    historyFilter = saved[0];
    historyFrom = saved[1];
    historyTo = saved[2];
    historySub = saved[3] || "";
    chartOpen = saved[4] === true;
}
catch (error)
{
}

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
for (let i of document.querySelectorAll("#finance_tabs button"))
{
    i.addEventListener("click", function ()
    {
        financeTab = i.dataset.tab;
        try
        {
            sessionStorage.setItem("finance_tab", financeTab);
        }
        catch (error)
        {
        }
        showTab();
    });
}

document.getElementById("add_operation").addEventListener("click", function ()
{
    openOperationSheet(null);
});
document.getElementById("operation_cancel").addEventListener("click", closeOperationSheet);
document.getElementById("operation_done").addEventListener("click", saveOperation);
document.getElementById("operation_delete").addEventListener("click", deleteOperation);
document.getElementById("operation_sheet").addEventListener("click", function (event)
{
    if (event.target.id === "operation_sheet")
    {
        closeOperationSheet();
    }
});
document.getElementById("operation_sheet").addEventListener("keydown", function (event)
{
    if (event.key === "Enter" && event.target.tagName === "INPUT")
    {
        event.preventDefault();
        saveOperation();
    }
});
startOperationField(document.getElementById("operation_amount"), function ()
{
    amountEdited = true;
    fillParts();
});
for (let i of document.querySelectorAll("#operation_kind button"))
{
    i.addEventListener("click", function ()
    {
        operationKind = i.dataset.kind;
        document.getElementById("operation_message").hidden = true;
        showOperationKind();
    });
}
for (let i of document.querySelectorAll("#income_kind button"))
{
    i.addEventListener("click", function ()
    {
        incomeKind = i.dataset.kind;
        document.getElementById("operation_message").hidden = true;
        showIncomeKind();
    });
}
document.getElementById("income_account_row").addEventListener("click", function ()
{
    openPick("Счёт", [["", accountRows(incomeAccounts())]], incomeAccount, function (id)
    {
        incomeAccount = id;
        accountChosen = true;
        showIncomeKind();
    });
});
document.getElementById("income_target_row").addEventListener("click", function ()
{
    let pots = ["left"];
    for (let i of topCategories(moneyCategories))
    {
        pots.push("category:" + i.id);
    }
    openPick("Куда", [["", refRows(pots)], ["Резервы", refRows(reserveRefs())]], incomeTarget, function (ref)
    {
        if (ref !== incomeTarget)
        {
            refundSub = null;
        }
        incomeTarget = ref;
        showIncomeTarget();
    });
});
document.getElementById("refund_switch").addEventListener("click", function ()
{
    incomeRefund = !incomeRefund;
    if (!incomeRefund)
    {
        refundSub = null;
    }
    showIncomeTarget();
});
document.getElementById("refund_sub_row").addEventListener("click", function ()
{
    let rows = [["none", "Без подкатегории", ""]];
    for (let i of subcategoriesOf(moneyCategories, incomeTarget.split(":")[1]))
    {
        rows.push([i.id, i.name, ""]);
    }
    openPick("Подкатегория", [["", rows]], refundSub || "none", function (id)
    {
        refundSub = id;
        if (id === "none")
        {
            refundSub = null;
        }
        showIncomeTarget();
    });
});
document.getElementById("operation_date").addEventListener("click", function ()
{
    let field = document.getElementById("operation_date");
    if (field.showPicker)
    {
        field.showPicker();
    }
});
document.getElementById("operation_date").addEventListener("change", showOperationDate);
document.getElementById("reserve_date").addEventListener("click", function ()
{
    let field = document.getElementById("reserve_date");
    if (field.showPicker)
    {
        field.showPicker();
    }
});
document.getElementById("reserve_date").addEventListener("change", showReserveDate);
document.getElementById("expense_account_row").addEventListener("click", function ()
{
    openPick("Счёт", [["", accountRows(moneyAccounts)]], expenseAccount, function (id)
    {
        expenseAccount = id;
        showExpense();
    });
});
document.getElementById("expense_source_row").addEventListener("click", function ()
{
    openPick("Откуда", [["", [categorySourceRow()].concat(refRows(["left"]))], ["Резервы", refRows(reserveRefs())]], expenseSource, function (ref)
    {
        expenseSource = ref;
        showExpense();
    });
});
document.getElementById("transfer_source_row").addEventListener("click", function ()
{
    showTransferAccounts(true);
});
document.getElementById("transfer_target_row").addEventListener("click", function ()
{
    showTransferAccounts(false);
});
document.getElementById("pick_sheet").addEventListener("click", function (event)
{
    if (event.target.id === "pick_sheet")
    {
        closePick();
    }
});

document.getElementById("add_reserve").addEventListener("click", function ()
{
    openReserveSheet(null);
});
document.getElementById("reserve_cancel").addEventListener("click", closeReserveSheet);
document.getElementById("reserve_done").addEventListener("click", saveReserve);
document.getElementById("reserve_delete").addEventListener("click", deleteReserve);
document.getElementById("reserve_put").addEventListener("click", function ()
{
    useReserve("transfer");
});
document.getElementById("reserve_spend").addEventListener("click", function ()
{
    useReserve("expense");
});
document.getElementById("reserve_sheet").addEventListener("click", function (event)
{
    if (event.target.id === "reserve_sheet")
    {
        closeReserveSheet();
    }
});
document.getElementById("reserve_sheet").addEventListener("keydown", function (event)
{
    if (event.key === "Enter" && event.target.tagName === "INPUT")
    {
        event.preventDefault();
        saveReserve();
    }
});
document.getElementById("reserve_name").addEventListener("input", function ()
{
    document.getElementById("reserve_message").hidden = true;
});
let reserveGoal = document.getElementById("reserve_goal");
reserveGoal.addEventListener("focus", function ()
{
    reserveGoal.select();
});
reserveGoal.addEventListener("input", function ()
{
    document.getElementById("reserve_message").hidden = true;
});
reserveGoal.addEventListener("change", function ()
{
    let kopecks = parseMoney(reserveGoal.value);
    if (kopecks !== null)
    {
        reserveGoal.value = moneyText(kopecks);
    }
});

document.getElementById("history_filter").addEventListener("click", showFilterSheet);
document.getElementById("chart_toggle").addEventListener("click", function ()
{
    chartOpen = !chartOpen;
    showHistory();
});
document.getElementById("filter_done").addEventListener("click", function ()
{
    document.getElementById("filter_sheet").hidden = true;
});
document.getElementById("filter_reset").addEventListener("click", function ()
{
    historyFilter = [];
    historySub = "";
    showFilterSheet();
    showHistory();
});
document.getElementById("filter_sheet").addEventListener("click", function (event)
{
    if (event.target.id === "filter_sheet")
    {
        document.getElementById("filter_sheet").hidden = true;
    }
});
document.getElementById("history_dates").addEventListener("click", function ()
{
    document.getElementById("date_sheet").hidden = false;
});
document.getElementById("dates_done").addEventListener("click", function ()
{
    document.getElementById("date_sheet").hidden = true;
});
document.getElementById("dates_reset").addEventListener("click", function ()
{
    chooseDates("", "");
});
document.getElementById("dates_salary").addEventListener("click", function ()
{
    chooseDates(dayString(lastSalary(moneyOperations).created_at), "");
});
for (let i of [document.getElementById("date_from"), document.getElementById("date_to")])
{
    i.addEventListener("click", function ()
    {
        if (i.showPicker)
        {
            i.showPicker();
        }
    });
    i.addEventListener("change", function ()
    {
        chooseDates(document.getElementById("date_from").value, document.getElementById("date_to").value);
    });
}
document.getElementById("date_sheet").addEventListener("click", function (event)
{
    if (event.target.id === "date_sheet")
    {
        document.getElementById("date_sheet").hidden = true;
    }
});

document.addEventListener("keydown", function (event)
{
    if (event.key !== "Escape")
    {
        return;
    }
    if (!document.getElementById("pick_sheet").hidden)
    {
        closePick();
    }
    else if (!document.getElementById("filter_sheet").hidden)
    {
        document.getElementById("filter_sheet").hidden = true;
    }
    else if (!document.getElementById("date_sheet").hidden)
    {
        document.getElementById("date_sheet").hidden = true;
    }
    else if (!document.getElementById("operation_sheet").hidden)
    {
        closeOperationSheet();
    }
    else if (!document.getElementById("reserve_sheet").hidden)
    {
        closeReserveSheet();
    }
    else if (!document.getElementById("start_sheet").hidden)
    {
        closeStartSheet();
    }
});

window.addEventListener("datachange", showMoney);
saveOrder = saveReserveOrder;
redraw = showMoney;
startSorting(document.getElementById("reserve_bars"));
showMoney();
