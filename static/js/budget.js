//============================================================================
//Зарплата и категории

let budgetCategories = [];
let budgetSalary = 0;
let editedCategory = null;
let editedParent = null;



//Процент от зарплаты
function salaryShare(plan)
{
    if (budgetSalary === 0)
    {
        return "";
    }
    return Math.round(plan / budgetSalary * 100) + "%";
}


//Кнопка подкатегории
function subcategoryChip(category, parent)
{
    let chip = document.createElement("button");
    chip.type = "button";
    chip.className = "chip";
    chip.textContent = category.name;
    chip.addEventListener("click", function ()
    {
        openCategorySheet(category, parent.id);
    });
    return chip;
}


//Блок категории
function categoryBlock(category)
{
    let block = document.createElement("div");
    block.className = "list money-block";

    let row = document.createElement("div");
    row.className = "row";
    let name = document.createElement("button");
    name.type = "button";
    name.className = "money-name-button";
    name.textContent = category.name;
    name.addEventListener("click", function ()
    {
        openCategorySheet(category, null);
    });

    let right = document.createElement("span");
    right.className = "money-right";
    let share = document.createElement("span");
    share.className = "money-share";
    share.textContent = salaryShare(category.plan);
    let field = document.createElement("input");
    field.type = "text";
    field.inputMode = "decimal";
    field.className = "value-field money-field";
    field.autocomplete = "off";
    field.setAttribute("aria-label", category.name + " в месяц");
    field.dataset.id = category.id;
    fillMoneyField(field, category.plan);
    startMoneyField(field, async function (kopecks)
    {
        await updateMoneyCategory(category.id, { plan: kopecks });
        await showBudget();
    });
    right.append(share, field);
    row.append(name, right);

    let chips = document.createElement("div");
    chips.className = "money-chips";
    for (let i of subcategoriesOf(budgetCategories, category.id))
    {
        chips.append(subcategoryChip(i, category));
    }
    let newChip = document.createElement("button");
    newChip.type = "button";
    newChip.className = "chip chip-new";
    newChip.textContent = "+ Подкатегория";
    newChip.addEventListener("click", function ()
    {
        openCategorySheet(null, category.id);
    });
    chips.append(newChip);

    block.append(row, chips);
    return block;
}


//Страница зарплаты и категорий
async function showBudget()
{
    budgetCategories = await getMoneyCategories();
    budgetSalary = (await getMoneySettings()).salary;
    fillMoneyField(document.getElementById("field_salary"), budgetSalary);

    let box = document.getElementById("budget_categories");
    let focused = null;
    if (box.contains(document.activeElement) && document.activeElement.dataset.id !== undefined)
    {
        focused = { id: document.activeElement.dataset.id, value: document.activeElement.value, saved: document.activeElement.dataset.saved };
    }

    let categories = topCategories(budgetCategories);
    box.replaceChildren();
    for (let i of categories)
    {
        box.append(categoryBlock(i));
    }

    if (focused !== null)
    {
        let field = box.querySelector('input[data-id="' + focused.id + '"]');
        if (field !== null)
        {
            field.value = focused.value;
            field.dataset.saved = focused.saved;
            field.focus();
        }
    }

    let planned = sumOf(categories, function (category)
    {
        return category.plan;
    });
    document.getElementById("budget_sum").hidden = categories.length === 0;
    document.getElementById("budget_sum_value").textContent = moneyShort(planned) + " из " + moneyShort(budgetSalary);
}



//============================================================================
//Окно категории

//Открытие окна категории или подкатегории
function openCategorySheet(category, parentId)
{
    editedCategory = category;
    editedParent = parentId;

    let title = "Новая категория";
    if (parentId !== null)
    {
        title = "Новая подкатегория";
    }
    if (category !== null)
    {
        title = "Категория";
        if (parentId !== null)
        {
            title = "Подкатегория";
        }
    }

    let deleteButton = document.getElementById("category_delete");
    deleteButton.hidden = category === null;
    deleteButton.textContent = "Удалить категорию";
    if (parentId !== null)
    {
        deleteButton.textContent = "Удалить подкатегорию";
    }

    let plan = 0;
    let name = "";
    if (category !== null)
    {
        plan = category.plan;
        name = category.name;
    }

    document.getElementById("category_title").textContent = title;
    document.getElementById("category_name").value = name;
    document.getElementById("category_plan_row").hidden = parentId !== null;
    document.getElementById("category_plan").value = moneyText(plan);
    document.getElementById("category_message").hidden = true;
    document.getElementById("category_sheet").hidden = false;
    document.getElementById("category_name").focus();
}


//Закрытие окна категории
function closeCategorySheet()
{
    document.getElementById("category_sheet").hidden = true;
}


//Ошибка в окне категории
function showCategoryMessage(text, field)
{
    let message = document.getElementById("category_message");
    message.textContent = text;
    message.hidden = false;
    field.focus();
}


//Сохранение категории
async function saveCategory()
{
    let nameField = document.getElementById("category_name");
    let name = nameField.value.trim();
    if (name === "")
    {
        showCategoryMessage("Заполните название", nameField);
        return;
    }

    let sameName = budgetCategories.some(function (item)
    {
        return item.parent_id === editedParent && item.name.toLowerCase() === name.toLowerCase() && item !== editedCategory;
    });
    if (sameName)
    {
        showCategoryMessage("Такое название уже есть", nameField);
        return;
    }

    let plan = 0;
    if (editedParent === null)
    {
        let planField = document.getElementById("category_plan");
        plan = parseMoney(planField.value);
        if (plan === null)
        {
            showCategoryMessage("Введите сумму цифрами, например 20 000", planField);
            return;
        }
    }

    if (editedCategory === null)
    {
        await createMoneyCategory(name, editedParent, plan);
    }
    else
    {
        await updateMoneyCategory(editedCategory.id, { name: name, plan: plan });
    }

    closeCategorySheet();
    await showBudget();
}


//Удаление категории
async function removeCategory()
{
    let question = "Удалить подкатегорию «" + editedCategory.name + "»?";
    if (editedParent === null)
    {
        question = "Удалить категорию «" + editedCategory.name + "» вместе с подкатегориями?";
    }
    if (!await askConfirm(question, "Удалить"))
    {
        return;
    }

    await deleteMoneyCategory(editedCategory.id);
    closeCategorySheet();
    await showBudget();
}



//============================================================================
//Запуск

startMoneyField(document.getElementById("field_salary"), async function (kopecks)
{
    await saveMoneySettings({ salary: kopecks });
    await showBudget();
});

document.getElementById("category_plan").addEventListener("focus", function ()
{
    document.getElementById("category_plan").select();
});
document.getElementById("add_category").addEventListener("click", function ()
{
    openCategorySheet(null, null);
});
document.getElementById("category_cancel").addEventListener("click", closeCategorySheet);
document.getElementById("category_done").addEventListener("click", saveCategory);
document.getElementById("category_delete").addEventListener("click", removeCategory);
document.getElementById("category_sheet").addEventListener("click", function (event)
{
    if (event.target.id === "category_sheet")
    {
        closeCategorySheet();
    }
});
for (let i of [document.getElementById("category_name"), document.getElementById("category_plan")])
{
    i.addEventListener("input", function ()
    {
        document.getElementById("category_message").hidden = true;
    });
    i.addEventListener("keydown", function (event)
    {
        if (event.key === "Enter")
        {
            event.preventDefault();
            saveCategory();
        }
    });
}
document.addEventListener("keydown", function (event)
{
    if (event.key === "Escape" && !document.getElementById("category_sheet").hidden)
    {
        closeCategorySheet();
    }
});

window.addEventListener("datachange", showBudget);
showBudget();
