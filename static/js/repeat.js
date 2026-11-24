//============================================================================
//Повтор в карточке

let repeatState = { unit: "", every: 1, days: "" };
let repeatCustom = false;
let repeatPresets = [{ title: "не повторять", unit: "", every: 1, days: "" }, { title: "каждый день", unit: "day", every: 1, days: "" }, { title: "по будням", unit: "week", every: 1, days: "1,2,3,4,5" }, { title: "каждую неделю", unit: "week", every: 1, days: "" }, { title: "каждый месяц", unit: "month", every: 1, days: "" }, { title: "каждый год", unit: "year", every: 1, days: "" }];



//Готовый вариант для повтора
function repeatPreset(state)
{
    return repeatPresets.find(function (item)
    {
        return item.unit === state.unit && item.every === state.every && item.days === state.days;
    });
}


//Строка повтора в карточке
function showRepeatRow()
{
    let text = document.getElementById("repeat_text");
    text.textContent = "–";
    text.classList.toggle("value-empty", repeatState.unit === "");
    if (repeatState.unit !== "")
    {
        text.textContent = repeatText(repeatState.unit, repeatState.every, repeatState.days);
    }
}


//Окно выбора повтора
function showRepeatSheet()
{
    let list = document.getElementById("repeat_list");
    list.replaceChildren();
    let preset = repeatPreset(repeatState);
    let options = repeatPresets.concat([{ title: "свой…", custom: true }]);
    for (let i of options)
    {
        let row = document.createElement("button");
        row.type = "button";
        row.className = "row row-button filter-row";
        let isChosen = (i.custom === true && (repeatCustom || preset === undefined)) || (i.custom !== true && !repeatCustom && preset === i);
        row.setAttribute("aria-pressed", String(isChosen));

        let title = document.createElement("span");
        title.textContent = i.title;
        let mark = document.createElement("span");
        mark.className = "filter-check";
        if (isChosen)
        {
            mark.innerHTML = '<svg width="16" height="16" viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M3.5 8.5 6.5 11.5 12.5 4.5"></path></svg>';
        }
        row.append(title, mark);
        row.addEventListener("click", function ()
        {
            chooseRepeat(i);
        });
        list.append(row);
    }

    let custom = repeatCustom || preset === undefined;
    document.getElementById("repeat_custom").hidden = !custom;
    if (custom)
    {
        showRepeatCustom();
    }
}


//Свой повтор
function showRepeatCustom()
{
    let unit = repeatState.unit || "day";
    let word = everyWord(repeatState.every, unit);
    document.getElementById("repeat_every_label").textContent = word.charAt(0).toUpperCase() + word.slice(1);
    let field = document.getElementById("repeat_every");
    if (document.activeElement !== field)
    {
        field.value = repeatState.every;
    }

    for (let i of document.querySelectorAll("#repeat_units button"))
    {
        let words = unitWords[i.dataset.unit];
        i.textContent = wordForm(repeatState.every, words[0], words[1], words[2]);
        i.setAttribute("aria-pressed", String(i.dataset.unit === unit));
    }

    let days = repeatWeekdays({ repeat_days: repeatState.days, date: document.getElementById("field_date").value || todayString() });
    document.getElementById("repeat_weekdays").hidden = unit !== "week";
    for (let i of document.querySelectorAll("#repeat_weekdays button"))
    {
        let chosen = days.includes(Number(i.dataset.day));
        i.classList.toggle("chip-selected", chosen);
        i.setAttribute("aria-pressed", String(chosen));
    }
}


//Выбор варианта
function chooseRepeat(option)
{
    if (option.custom === true)
    {
        repeatCustom = true;
        if (repeatState.unit === "")
        {
            repeatState = { unit: "day", every: 2, days: "" };
        }
        showRepeatRow();
        showRepeatSheet();
        return;
    }

    repeatCustom = false;
    repeatState = { unit: option.unit, every: option.every, days: option.days };
    showRepeatRow();
    toggleRepeatSheet(false);
}


//Число в своём повторе
function readRepeatEvery()
{
    let field = document.getElementById("repeat_every");
    field.value = field.value.replace(/\D/g, "");
    let every = Number(field.value);
    if (every >= 1 && every <= 99)
    {
        repeatState.every = every;
        showRepeatRow();
        showRepeatCustom();
    }
}


//Единица своего повтора
function chooseRepeatUnit(unit)
{
    repeatState.unit = unit;
    repeatState.days = "";
    showRepeatRow();
    showRepeatCustom();
}


//День недели своего повтора
function toggleRepeatDay(day)
{
    let date = document.getElementById("field_date").value || todayString();
    let days = repeatWeekdays({ repeat_days: repeatState.days, date: date });
    if (days.includes(day))
    {
        if (days.length === 1)
        {
            return;
        }
        days = days.filter(function (item)
        {
            return item !== day;
        });
    }
    else
    {
        days.push(day);
    }
    days.sort();
    repeatState.days = days.join(",");
    showRepeatRow();
    showRepeatCustom();
}


//Открытие и закрытие окна повтора
function toggleRepeatSheet(isOpen)
{
    if (isOpen)
    {
        repeatCustom = repeatState.unit !== "" && repeatPreset(repeatState) === undefined;
        showRepeatSheet();
    }
    document.getElementById("repeat_sheet").hidden = !isOpen;
}


//Повтор из задачи
function fillRepeat(task)
{
    repeatState = { unit: task.repeat_unit || "", every: task.repeat_every || 1, days: task.repeat_days || "" };
    showRepeatRow();
}


//Поля повтора для сохранения
function repeatFields()
{
    return { repeat_unit: repeatState.unit, repeat_every: repeatState.every, repeat_days: repeatState.days };
}


//Запуск повтора
function startRepeat()
{
    showRepeatRow();
    document.getElementById("repeat_row").addEventListener("click", function ()
    {
        toggleRepeatSheet(true);
    });
    document.getElementById("repeat_done").addEventListener("click", function ()
    {
        toggleRepeatSheet(false);
    });
    document.getElementById("repeat_sheet").addEventListener("click", function (event)
    {
        if (event.target.id === "repeat_sheet")
        {
            toggleRepeatSheet(false);
        }
    });
    document.getElementById("repeat_every").addEventListener("input", readRepeatEvery);
    document.getElementById("repeat_every").addEventListener("blur", showRepeatCustom);
    for (let i of document.querySelectorAll("#repeat_units button"))
    {
        i.addEventListener("click", function ()
        {
            chooseRepeatUnit(i.dataset.unit);
        });
    }
    for (let i of document.querySelectorAll("#repeat_weekdays button"))
    {
        i.addEventListener("click", function ()
        {
            toggleRepeatDay(Number(i.dataset.day));
        });
    }
}
