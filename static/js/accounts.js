//============================================================================
//Счета

let accounts = [];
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

    let right = document.createElement("span");
    right.className = "money-right";
    let value = document.createElement("span");
    value.className = "money-value";
    value.textContent = moneyText(accountBalance(account));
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
    moneyStarted = (await getMoneySettings()).is_started;
    let list = document.getElementById("account_list");
    list.replaceChildren();
    for (let i of accounts)
    {
        list.append(accountRow(i));
    }

    document.getElementById("accounts_total_box").hidden = accounts.length === 0;
    document.getElementById("accounts_total").textContent = moneyText(sumOf(accounts, accountBalance));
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
        balance = accountBalance(account);
    }

    document.getElementById("account_title").textContent = title;
    document.getElementById("account_name").value = name;
    document.getElementById("account_balance").value = moneyText(balance);
    document.getElementById("account_hint").hidden = account !== null || !moneyStarted;
    document.getElementById("account_delete").hidden = account === null;
    document.getElementById("account_message").hidden = true;
    document.getElementById("account_sheet").hidden = false;
    document.getElementById("account_name").focus();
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

    let fields = { name: name, start_balance: balance };
    if (editedAccount === null)
    {
        await createAccount(fields);
    }
    else
    {
        fields.start_balance = editedAccount.start_balance + balance - accountBalance(editedAccount);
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
