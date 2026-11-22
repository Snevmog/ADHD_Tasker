//============================================================================
//Категории в карточке

let categories = [];
let selectedCategory = null;
let editedCategory = null;
let categorySheetFromList = false;
let categoryForFolder = false;
let categoryFromFolder = false;



//Категория папки
function categoryOfFolder(folderId)
{
    let folder = folders.find(function (item)
    {
        return item.id === folderId;
    });
    if (folder === undefined || !folder.category_id)
    {
        return null;
    }
    return folder.category_id;
}


//Категория папки в задачу
function applyFolderCategory(folderId)
{
    let category = categoryOfFolder(folderId);
    if (category !== null)
    {
        selectedCategory = category;
        categoryFromFolder = true;
    }
    else
    {
        releaseFolderCategory();
    }
}


//Снятие категории, пришедшей с папкой
function releaseFolderCategory()
{
    if (categoryFromFolder)
    {
        selectedCategory = null;
        categoryFromFolder = false;
    }
}


//Кнопки категорий
function showCategories()
{
    let chips = document.getElementById("category_chips");
    chips.innerHTML = "";

    for (let i of categories)
    {
        let chip = document.createElement("button");
        chip.type = "button";
        chip.className = "chip";
        chip.classList.toggle("chip-selected", i.id === selectedCategory);
        chip.textContent = i.name;
        chip.addEventListener("click", function ()
        {
            chooseCategory(i.id);
        });
        chips.append(chip);
    }

    let newChip = document.createElement("button");
    newChip.type = "button";
    newChip.className = "chip chip-new";
    newChip.textContent = "+ Новая";
    newChip.addEventListener("click", function ()
    {
        openCategoryEditor(null, false, false);
    });
    chips.append(newChip);

    document.getElementById("category_edit_link").hidden = categories.length === 0;
}


//Выбор категории
function chooseCategory(id)
{
    if (id === selectedCategory)
    {
        selectedCategory = null;
    }
    else
    {
        selectedCategory = id;
    }

    categoryFromFolder = false;
    showCategories();
}


//Загрузка категорий
async function loadCategories()
{
    categories = await getCategories();

    let found = categories.some(function (category)
    {
        return category.id === selectedCategory;
    });
    if (!found)
    {
        selectedCategory = null;
        categoryFromFolder = false;
    }

    showCategories();
}



//============================================================================
//Окно категорий

//Список категорий
function openCategoryList()
{
    let list = document.getElementById("category_list");
    list.innerHTML = "";

    for (let i of categories)
    {
        let row = document.createElement("button");
        row.type = "button";
        row.className = "row row-button";

        let name = document.createElement("span");
        name.className = "folder-name";
        name.textContent = i.name;

        let arrow = document.createElement("span");
        arrow.className = "row-value";
        arrow.textContent = "›";

        row.append(name, arrow);
        row.addEventListener("click", function ()
        {
            openCategoryEditor(i, true, false);
        });
        list.append(row);
    }

    document.getElementById("category_sheet_title").textContent = "Категории";
    document.getElementById("category_cancel").textContent = "Закрыть";
    document.getElementById("category_done").hidden = true;
    document.getElementById("category_list_view").hidden = false;
    document.getElementById("category_edit_view").hidden = true;
    document.getElementById("category_sheet").hidden = false;
}


//Новая категория или изменение категории
function openCategoryEditor(category, fromList, forFolder)
{
    editedCategory = category;
    categorySheetFromList = fromList;
    categoryForFolder = forFolder;

    let title = "Новая категория";
    let name = "";
    if (category !== null)
    {
        title = "Категория";
        name = category.name;
    }

    document.getElementById("category_sheet_title").textContent = title;
    document.getElementById("category_cancel").textContent = "Отмена";
    document.getElementById("category_done").hidden = false;
    document.getElementById("category_name").value = name;
    document.getElementById("category_message").hidden = true;
    document.getElementById("category_delete").hidden = category === null;
    document.getElementById("category_list_view").hidden = true;
    document.getElementById("category_edit_view").hidden = false;
    document.getElementById("category_sheet").hidden = false;
    document.getElementById("category_name").focus();
}


//Закрытие окна категорий
function closeCategorySheet()
{
    if (!document.getElementById("category_edit_view").hidden && categorySheetFromList)
    {
        openCategoryList();
        return;
    }

    document.getElementById("category_sheet").hidden = true;
}


//Сообщение в окне категории
function showCategoryMessage(text)
{
    let message = document.getElementById("category_message");
    message.textContent = text;
    message.hidden = false;
    document.getElementById("category_name").focus();
}


//Сохранение категории
async function saveCategory()
{
    let name = document.getElementById("category_name").value.trim();
    if (name === "")
    {
        showCategoryMessage("Заполните название категории");
        return;
    }

    let sameName = categories.some(function (category)
    {
        return category.name.toLowerCase() === name.toLowerCase() && category !== editedCategory;
    });
    if (sameName)
    {
        showCategoryMessage("Такая категория уже есть");
        return;
    }

    if (editedCategory === null)
    {
        let category = await createCategory(name);
        if (categoryForFolder)
        {
            editedFolderCategory = category.id;
        }
        else
        {
            selectedCategory = category.id;
        }
    }
    else
    {
        await updateCategory(editedCategory.id, { name: name });
    }

    await loadCategories();
    showFolderCategories();
    closeCategorySheet();
}


//Удаление категории
async function removeCategory()
{
    if (!await askConfirm("Удалить категорию «" + editedCategory.name + "»? Задачи и папки останутся, но без неё.", "Удалить"))
    {
        return;
    }

    await deleteCategory(editedCategory.id);
    if (startCategory === editedCategory.id)
    {
        startCategory = null;
    }

    folders = await getFolders();
    await loadCategories();
    if (categories.length === 0)
    {
        categorySheetFromList = false;
    }
    closeCategorySheet();
}


//Запуск категорий
async function startCategories()
{
    await loadCategories();
    categoryFromFolder = selectedCategory !== null && selectedCategory === categoryOfFolder(selectedFolder);

    document.getElementById("category_edit_link").addEventListener("click", openCategoryList);
    document.getElementById("category_cancel").addEventListener("click", closeCategorySheet);
    document.getElementById("category_done").addEventListener("click", saveCategory);
    document.getElementById("category_delete").addEventListener("click", removeCategory);
    document.getElementById("category_name").addEventListener("input", function ()
    {
        document.getElementById("category_message").hidden = true;
    });
    document.getElementById("category_name").addEventListener("keydown", function (event)
    {
        if (event.key === "Enter")
        {
            event.preventDefault();
            saveCategory();
        }
    });
    document.getElementById("category_sheet").addEventListener("click", function (event)
    {
        if (event.target.id === "category_sheet")
        {
            document.getElementById("category_sheet").hidden = true;
        }
    });
}
