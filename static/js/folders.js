//============================================================================
//Папки в карточке

let folderColors = [{ color: "#2E6E8E", name: "Синий" }, { color: "#3A9A9A", name: "Бирюзовый" }, { color: "#4E9A6B", name: "Зелёный" }, { color: "#D6B23A", name: "Жёлтый" }, { color: "#D98B3A", name: "Оранжевый" }, { color: "#E7A3BC", name: "Розовый" }, { color: "#6B5CA5", name: "Фиолетовый" }];
let folders = [];
let selectedFolder = null;
let editedFolder = null;
let editedFolderCategory = null;
let folderColor = folderColors[0].color;
let sheetFromList = false;
let hue = 0;
let saturation = 0;
let brightness = 0;
let hexValid = true;
let areaPressed = false;



//Кружок цвета папки
function folderDot(color)
{
    let dot = document.createElement("span");
    dot.className = "folder-dot";
    dot.style.background = color;
    return dot;
}


//Кнопки папок
function showFolders()
{
    let chips = document.getElementById("folder_chips");
    chips.innerHTML = "";

    for (let i of folders)
    {
        let chip = document.createElement("button");
        chip.type = "button";
        chip.className = "chip folder-chip";
        chip.classList.toggle("chip-selected", i.id === selectedFolder);
        chip.append(folderDot(i.color), i.name);
        chip.addEventListener("click", function ()
        {
            chooseFolder(i.id);
        });
        chips.append(chip);
    }

    let newChip = document.createElement("button");
    newChip.type = "button";
    newChip.className = "chip chip-new";
    newChip.textContent = "+ Новая";
    newChip.addEventListener("click", function ()
    {
        openFolderEditor(null, false);
    });
    chips.append(newChip);

    document.getElementById("folder_edit_link").hidden = folders.length === 0;
    showCategories();
}


//Выбор папки
function chooseFolder(id)
{
    if (selectedFolder === id)
    {
        selectedFolder = null;
        releaseFolderCategory();
    }
    else
    {
        selectedFolder = id;
        applyFolderCategory(id);
    }

    showFolders();
}


//Загрузка папок
async function loadFolders()
{
    folders = await getFolders();

    let found = folders.some(function (folder)
    {
        return folder.id === selectedFolder;
    });
    if (!found)
    {
        selectedFolder = null;
    }

    showFolders();
}



//============================================================================
//Окно папок

//Кнопки цветов
function showColors()
{
    let row = document.getElementById("folder_colors");
    row.innerHTML = "";

    for (let i of folderColors)
    {
        let button = document.createElement("button");
        button.type = "button";
        button.className = "color-button";
        button.style.background = i.color;
        button.setAttribute("aria-label", i.name);
        button.classList.toggle("color-selected", i.color.toLowerCase() === folderColor.toLowerCase());
        button.addEventListener("click", function ()
        {
            folderColor = i.color;
            hexValid = true;
            document.getElementById("hex_error").hidden = true;
            document.getElementById("custom_color_panel").hidden = true;
            showColors();
        });
        row.append(button);
    }

    let isPreset = isPresetColor(folderColor);
    let custom = document.getElementById("folder_custom");
    custom.classList.toggle("color-selected", !isPreset);
    custom.style.background = "";
    if (!isPreset)
    {
        custom.style.background = folderColor;
    }
}


//Кнопки категорий в окне папки
function showFolderCategories()
{
    let chips = document.getElementById("folder_category_chips");
    chips.innerHTML = "";

    for (let i of categories)
    {
        let chip = document.createElement("button");
        chip.type = "button";
        chip.className = "chip";
        chip.classList.toggle("chip-selected", i.id === editedFolderCategory);
        chip.textContent = i.name;
        chip.addEventListener("click", function ()
        {
            if (editedFolderCategory === i.id)
            {
                editedFolderCategory = null;
            }
            else
            {
                editedFolderCategory = i.id;
            }
            showFolderCategories();
        });
        chips.append(chip);
    }

    let newChip = document.createElement("button");
    newChip.type = "button";
    newChip.className = "chip chip-new";
    newChip.textContent = "+ Новая";
    newChip.addEventListener("click", function ()
    {
        openCategoryEditor(null, false, true);
    });
    chips.append(newChip);
}


//Готовый ли цвет
function isPresetColor(color)
{
    let isPreset = folderColors.some(function (preset)
    {
        return preset.color.toLowerCase() === color.toLowerCase();
    });
    return isPreset;
}



//============================================================================
//Своя палитра

//Оттенок, насыщенность и яркость из HEX
function readHsv(hex)
{
    let number = parseInt(hex.slice(1), 16);
    let red = ((number >> 16) & 255) / 255;
    let green = ((number >> 8) & 255) / 255;
    let blue = (number & 255) / 255;
    let max = Math.max(red, green, blue);
    let difference = max - Math.min(red, green, blue);

    brightness = max;
    saturation = 0;
    if (max > 0)
    {
        saturation = difference / max;
    }

    if (difference === 0)
    {
        return;
    }

    if (max === red)
    {
        hue = 60 * (((green - blue) / difference + 6) % 6);
    }
    else if (max === green)
    {
        hue = 60 * ((blue - red) / difference + 2);
    }
    else
    {
        hue = 60 * ((red - green) / difference + 4);
    }
}


//HEX из оттенка, насыщенности и яркости
function hsvToHex()
{
    let hex = "#";
    for (let i of [5, 3, 1])
    {
        let k = (i + hue / 60) % 6;
        let value = brightness - brightness * saturation * Math.max(0, Math.min(k, 4 - k, 1));
        hex = hex + Math.round(value * 255).toString(16).padStart(2, "0");
    }
    return hex.toUpperCase();
}


//Отрисовка палитры
function showPalette(updateField)
{
    let area = document.getElementById("color_area");
    area.style.background = "linear-gradient(to top, #000000, transparent), linear-gradient(to right, #FFFFFF, hsl(" + Math.round(hue) + ", 100%, 50%))";

    let knob = document.getElementById("color_area_knob");
    knob.style.left = (saturation * 100) + "%";
    knob.style.top = ((1 - brightness) * 100) + "%";
    knob.style.background = folderColor;

    document.getElementById("hue_slider").value = Math.round(hue);
    if (updateField)
    {
        document.getElementById("hex_field").value = folderColor.toUpperCase();
    }
}


//Новый цвет из палитры
function applyPalette()
{
    folderColor = hsvToHex();
    hexValid = true;
    document.getElementById("hex_error").hidden = true;
    showColors();
    showPalette(true);
}


//Открытие и закрытие палитры
function togglePalette()
{
    let panel = document.getElementById("custom_color_panel");
    panel.hidden = !panel.hidden;
    if (!panel.hidden)
    {
        readHsv(folderColor);
        showPalette(true);
    }
}


//Выбор на квадрате палитры
function moveOnArea(event)
{
    let rect = document.getElementById("color_area").getBoundingClientRect();
    saturation = Math.min(1, Math.max(0, (event.clientX - rect.left) / rect.width));
    brightness = 1 - Math.min(1, Math.max(0, (event.clientY - rect.top) / rect.height));
    applyPalette();
}


//Ввод HEX
function readHexField()
{
    let text = document.getElementById("hex_field").value.trim();
    if (!text.startsWith("#"))
    {
        text = "#" + text;
    }

    hexValid = /^#[0-9a-fA-F]{6}$/.test(text);
    document.getElementById("hex_error").hidden = true;
    if (hexValid)
    {
        folderColor = text.toUpperCase();
        readHsv(folderColor);
        showColors();
        showPalette(false);
    }
}


//Проверка HEX после ввода
function checkHexField()
{
    if (hexValid)
    {
        document.getElementById("hex_field").value = folderColor.toUpperCase();
    }
    document.getElementById("hex_error").hidden = hexValid;
}


//Список папок
function openFolderList()
{
    let list = document.getElementById("folder_list");
    list.innerHTML = "";

    for (let i of folders)
    {
        let row = document.createElement("button");
        row.type = "button";
        row.className = "row row-button";

        let name = document.createElement("span");
        name.className = "folder-name";
        name.append(folderDot(i.color), i.name);

        let arrow = document.createElement("span");
        arrow.className = "row-value";
        arrow.textContent = "›";

        row.append(name, arrow);
        row.addEventListener("click", function ()
        {
            openFolderEditor(i, true);
        });
        list.append(row);
    }

    document.getElementById("sheet_title").textContent = "Папки";
    document.getElementById("sheet_cancel").textContent = "Закрыть";
    document.getElementById("sheet_done").hidden = true;
    document.getElementById("folder_list_view").hidden = false;
    document.getElementById("folder_edit_view").hidden = true;
    document.getElementById("folder_sheet").hidden = false;
}


//Новая папка или изменение папки
function openFolderEditor(folder, fromList)
{
    editedFolder = folder;
    sheetFromList = fromList;

    let title = "Новая папка";
    let name = "";
    folderColor = folderColors[folders.length % folderColors.length].color;
    editedFolderCategory = null;
    if (folder !== null)
    {
        title = "Папка";
        name = folder.name;
        folderColor = folder.color;
        editedFolderCategory = folder.category_id || null;
    }

    document.getElementById("sheet_title").textContent = title;
    document.getElementById("sheet_cancel").textContent = "Отмена";
    document.getElementById("sheet_done").hidden = false;
    document.getElementById("folder_name").value = name;
    document.getElementById("folder_message").hidden = true;
    document.getElementById("folder_delete").hidden = folder === null;
    document.getElementById("custom_color_panel").hidden = isPresetColor(folderColor);
    document.getElementById("hex_error").hidden = true;
    hexValid = true;
    readHsv(folderColor);
    showPalette(true);
    document.getElementById("folder_list_view").hidden = true;
    document.getElementById("folder_edit_view").hidden = false;
    document.getElementById("folder_sheet").hidden = false;

    showColors();
    showFolderCategories();
    document.getElementById("folder_name").focus();
}


//Закрытие окна
function closeFolderSheet()
{
    if (!document.getElementById("folder_edit_view").hidden && sheetFromList)
    {
        openFolderList();
        return;
    }

    document.getElementById("folder_sheet").hidden = true;
}


//Сообщение в окне папки
function showFolderMessage(text)
{
    let message = document.getElementById("folder_message");
    message.textContent = text;
    message.hidden = false;
    document.getElementById("folder_name").focus();
}


//Сохранение папки
async function saveFolder()
{
    let name = document.getElementById("folder_name").value.trim();
    if (name === "")
    {
        showFolderMessage("Заполните название папки");
        return;
    }

    if (!hexValid)
    {
        document.getElementById("hex_error").hidden = false;
        document.getElementById("hex_field").focus();
        return;
    }

    let sameName = folders.some(function (folder)
    {
        return folder.name.toLowerCase() === name.toLowerCase() && folder !== editedFolder;
    });
    if (sameName)
    {
        showFolderMessage("Такая папка уже есть");
        return;
    }

    if (editedFolder === null)
    {
        let folder = await createFolder(name, folderColor, editedFolderCategory);
        selectedFolder = folder.id;
    }
    else
    {
        await updateFolder(editedFolder.id, { name: name, color: folderColor, category_id: editedFolderCategory });
    }

    await loadFolders();
    if (editedFolder === null || (editedFolder.id === selectedFolder && (selectedCategory === null || categoryFromFolder)))
    {
        applyFolderCategory(selectedFolder);
        showCategories();
    }
    closeFolderSheet();
}


//Удаление папки
async function removeFolder()
{
    if (!await askConfirm("Удалить папку «" + editedFolder.name + "»? Задачи из неё останутся, но без папки.", "Удалить"))
    {
        return;
    }

    await deleteFolder(editedFolder.id);
    if (startFolder === editedFolder.id)
    {
        startFolder = null;
    }

    await loadFolders();
    if (selectedFolder === null)
    {
        releaseFolderCategory();
        showCategories();
    }
    if (folders.length === 0)
    {
        sheetFromList = false;
    }
    closeFolderSheet();
}


//Запуск папок
async function startFolders()
{
    await loadFolders();

    document.getElementById("folder_edit_link").addEventListener("click", openFolderList);
    document.getElementById("sheet_cancel").addEventListener("click", closeFolderSheet);
    document.getElementById("sheet_done").addEventListener("click", saveFolder);
    document.getElementById("folder_delete").addEventListener("click", removeFolder);
    document.getElementById("folder_custom").addEventListener("click", togglePalette);
    document.getElementById("hue_slider").addEventListener("input", function ()
    {
        hue = Number(document.getElementById("hue_slider").value);
        applyPalette();
    });
    document.getElementById("hex_field").addEventListener("input", readHexField);
    document.getElementById("hex_field").addEventListener("blur", checkHexField);

    let area = document.getElementById("color_area");
    area.addEventListener("pointerdown", function (event)
    {
        areaPressed = true;
        area.setPointerCapture(event.pointerId);
        moveOnArea(event);
    });
    area.addEventListener("pointermove", function (event)
    {
        if (areaPressed)
        {
            moveOnArea(event);
        }
    });
    area.addEventListener("pointerup", function ()
    {
        areaPressed = false;
    });
    document.getElementById("folder_name").addEventListener("input", function ()
    {
        document.getElementById("folder_message").hidden = true;
    });
    document.getElementById("folder_name").addEventListener("keydown", function (event)
    {
        if (event.key === "Enter")
        {
            event.preventDefault();
            saveFolder();
        }
    });
    document.getElementById("folder_sheet").addEventListener("click", function (event)
    {
        if (event.target.id === "folder_sheet")
        {
            document.getElementById("folder_sheet").hidden = true;
        }
    });
}
