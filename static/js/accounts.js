//============================================================================
//Счета

let accounts = [];
let operations = [];
let reserves = [];
let editedAccount = null;
let moneyStarted = false;



//Строка счёта
function accountRow(account)
{
    let row = document.createElement("button");
    row.type = "button";
    row.className = "row row-button";

    let name = document.createElement("span");
    name.className = "money-name";
    name.textContent = account.name;
    let reserved = reservedOn(account, reserves, operations);
    if (reserved !== 0)
    {
        let box = document.createElement("span");
        box.className = "money-op";
        name.className = "money-op-title";
        let meta = document.createElement("span");
        meta.className = "task-meta";
        meta.textContent = "из них в резервах " + moneyShort(reserved);
        box.append(name, meta);
        name = box;
    }

    let right = document.createElement("span");
    right.className = "money-right";
    let value = document.createElement("span");
    value.className = "money-value";
    value.textContent = moneyText(accountBalance(account, operations));
    let arrow = document.createElement("span");
    arrow.className = "row-value";
    arrow.textContent = "›";
    right.append(value, arrow);

    row.append(name, right);
    row.addEventListener("click", function ()
    {
        openAccountSheet(account);
    });
    return row;
}


//Страница счетов
async function showAccounts()
{
    accounts = await getAccounts();
    operations = await getOperations();
    reserves = await getReserves();
    moneyStarted = (await getMoneySettings()).is_started;
    for (let i of [["", "account_list"], ["untouchable", "untouchable_list"], ["uncounted", "uncounted_list"]])
    {
        let list = document.getElementById(i[1]);
        list.replaceChildren();
        for (let j of accountsOfKind(accounts, i[0]))
        {
            list.append(accountRow(j));
        }
    }
    document.getElementById("untouchable_box").hidden = document.getElementById("untouchable_list").children.length === 0;
    document.getElementById("uncounted_box").hidden = document.getElementById("uncounted_list").children.length === 0;

    document.getElementById("accounts_total_box").hidden = accounts.length === 0;
    document.getElementById("accounts_total").textContent = moneyText(accountsTotal(countedAccounts(accounts), operations));
}



//============================================================================
//Окно счёта

//Открытие окна счёта
function openAccountSheet(account)
{
    editedAccount = account;
    let title = "Новый счёт";
    let name = "";
    let balance = 0;
    if (account !== null)
    {
        title = "Счёт";
        name = account.name;
        balance = accountBalance(account, operations);
    }

    document.getElementById("account_title").textContent = title;
    document.getElementById("account_name").value = name;
    document.getElementById("account_balance").value = moneyText(balance);
    let kind = "";
    if (account !== null)
    {
        kind = account.kind || "";
    }
    document.getElementById("account_untouchable").setAttribute("aria-pressed", String(kind === "untouchable"));
    document.getElementById("account_uncounted").setAttribute("aria-pressed", String(kind === "uncounted"));
    showAccountHint();
    document.getElementById("account_delete").hidden = account === null;
    document.getElementById("account_message").hidden = true;
    document.getElementById("account_sheet").hidden = false;
    document.getElementById("account_name").focus();
}


//Вид счёта по переключателям
function chosenKind()
{
    if (document.getElementById("account_untouchable").getAttribute("aria-pressed") === "true")
    {
        return "untouchable";
    }
    if (document.getElementById("account_uncounted").getAttribute("aria-pressed") === "true")
    {
        return "uncounted";
    }
    return "";
}


//Подсказка про «Осталось» у нового счёта
function showAccountHint()
{
    document.getElementById("account_hint").hidden = editedAccount !== null || !moneyStarted || chosenKind() !== "";
}


//Закрытие окна счёта
function closeAccountSheet()
{
    document.getElementById("account_sheet").hidden = true;
}


//Ошибка в окне счёта
function showAccountMessage(text, field)
{
    let message = document.getElementById("account_message");
    message.textContent = text;
    message.hidden = false;
    field.focus();
}


//Сохранение счёта
async function saveAccount()
{
    let nameField = document.getElementById("account_name");
    let name = nameField.value.trim();
    if (name === "")
    {
        showAccountMessage("Заполните название", nameField);
        return;
    }

    let sameName = accounts.some(function (item)
    {
        return item.name.toLowerCase() === name.toLowerCase() && item !== editedAccount;
    });
    if (sameName)
    {
        showAccountMessage("Такой счёт уже есть", nameField);
        return;
    }

    let balanceField = document.getElementById("account_balance");
    let balance = parseMoney(balanceField.value);
    if (balance === null)
    {
        showAccountMessage("Введите сумму цифрами, например 16 000,50", balanceField);
        return;
    }

    let fields = { name: name, start_balance: balance, kind: chosenKind() };
    if (editedAccount === null)
    {
        await createAccount(fields);
    }
    else
    {
        fields.start_balance = editedAccount.start_balance + balance - accountBalance(editedAccount, operations);
        await updateAccount(editedAccount.id, fields);
    }

    closeAccountSheet();
    await showAccounts();
}


//Удаление счёта
async function removeAccount()
{
    if (!await askConfirm("Удалить счёт «" + editedAccount.name + "»?", "Удалить"))
    {
        return;
    }

    await updateAccount(editedAccount.id, { is_deleted: true });
    closeAccountSheet();
    await showAccounts();
}



//============================================================================
//Запуск

document.getElementById("add_account").addEventListener("click", function ()
{
    openAccountSheet(null);
});
document.getElementById("account_cancel").addEventListener("click", closeAccountSheet);
document.getElementById("account_done").addEventListener("click", saveAccount);
document.getElementById("account_delete").addEventListener("click", removeAccount);
document.getElementById("account_sheet").addEventListener("click", function (event)
{
    if (event.target.id === "account_sheet")
    {
        closeAccountSheet();
    }
});
for (let i of document.querySelectorAll("#account_sheet input"))
{
    i.addEventListener("input", function ()
    {
        document.getElementById("account_message").hidden = true;
    });
    i.addEventListener("keydown", function (event)
    {
        if (event.key === "Enter")
        {
            event.preventDefault();
            saveAccount();
        }
    });
}
for (let i of document.querySelectorAll("#account_sheet .switch"))
{
    i.addEventListener("click", function ()
    {
        let pressed = i.getAttribute("aria-pressed") !== "true";
        for (let j of document.querySelectorAll("#account_sheet .switch"))
        {
            j.setAttribute("aria-pressed", "false");
        }
        i.setAttribute("aria-pressed", String(pressed));
        showAccountHint();
    });
}
document.getElementById("account_balance").addEventListener("focus", function ()
{
    document.getElementById("account_balance").select();
});
document.addEventListener("keydown", function (event)
{
    if (event.key === "Escape" && !document.getElementById("account_sheet").hidden)
    {
        closeAccountSheet();
    }
});

window.addEventListener("datachange", showAccounts);
showAccounts();
