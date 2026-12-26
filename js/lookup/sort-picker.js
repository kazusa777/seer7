export function initSortPicker(button, refresh) {
    const label = button.querySelector("span");
    button.addEventListener("click", () => {
        const ascending = button.value === "id-desc";
        button.value = ascending ? "id-asc" : "id-desc";
        label.textContent = ascending ? "正序" : "倒序";
        button.title = ascending ? "按編號由小到大，點擊切換倒序" : "按編號由大到小，點擊切換正序";
        refresh();
    });
}
