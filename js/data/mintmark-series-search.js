import { positionPickerMenu } from "../shared/selection-picker.js";


export function matchingMintmarkSeries(choices, query) {
    const key = query.trim().toLocaleLowerCase();
    return choices.filter(choice => choice.value === "all"
        || choice.label.toLocaleLowerCase().includes(key) || choice.value.includes(key));
}

export function createMintmarkSeriesSearch(container) {
    const trigger = container.querySelector("button");
    const menu = document.createElement("div");
    menu.id = trigger.getAttribute("popovertarget");
    menu.popover = "auto";
    menu.className = "site-picker-options seal-picker-options";
    menu.innerHTML = '<input type="search" id="seal-series-search" aria-label="搜尋系列名稱或編號" placeholder="搜尋系列或編號"><div role="listbox" aria-label="系列" aria-multiselectable="true"></div>';
    document.body.append(menu);
    const [input,list] = menu.children;
    const selected = new Set();
    let choices = [{value:"all",label:"全部系列"}], message = "系列載入中…";
    function sync() {
        const labels = choices.filter(c => selected.has(c.value)).map(c => c.label);
        trigger.firstElementChild.textContent = labels.length > 1 ? "已選 " + labels.length + " 個系列" : labels[0] || "全部系列";
        trigger.title = labels.join("、") || "全部系列";
        for (const button of list.querySelectorAll("button")) {
            button.setAttribute("aria-selected", String(button.value === "all" ? !selected.size : selected.has(button.value)));
        }
    }
    function render() {
        list.replaceChildren(...matchingMintmarkSeries(choices,input.value).map(choice => {
            const button = document.createElement("button");
            button.type = "button";
            button.role = "option";
            button.value = choice.value;
            button.textContent = choice.label;
            button.onclick = () => {
                if (choice.value === "all") selected.clear();
                else if (!selected.delete(choice.value)) selected.add(choice.value);
                sync();
                container.dispatchEvent(new Event("change",{bubbles:true}));
            };
            return button;
        }));
        if (message) list.append(message);
        sync();
    }
    input.oninput = render;
    menu.onkeydown = event => {
        const buttons = [...list.querySelectorAll("button")];
        if (event.key === "Enter" && event.target === input) {
            event.preventDefault();
            if (input.value.trim()) buttons[1]?.click();
        }
        if (["ArrowDown","ArrowUp"].includes(event.key)) {
            event.preventDefault();
            const i = buttons.indexOf(event.target);
            buttons[event.key === "ArrowDown" ? (i+1)%buttons.length : i<=0 ? buttons.length-1 : i-1]?.focus();
        }
    };
    menu.onbeforetoggle = event => {
        const open = event.newState === "open";
        trigger.setAttribute("aria-expanded",String(open));
        if (open) {
            input.value = "";
            render();
            positionPickerMenu(trigger,menu);
            menu.scrollTop = 0;
        }
    };
    function reposition() {
        if (menu.matches(":popover-open")) positionPickerMenu(trigger,menu);
    }
    window.addEventListener("resize",reposition);
    window.addEventListener("scroll",reposition,true);
    return {
        get value() { return selected.size ? selected : "all"; },
        reset() { selected.clear(); sync(); },
        setOptions(next) { choices = next; message = ""; render(); },
        setError(text) { message = text; render(); }
    };
}
