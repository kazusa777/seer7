export const ABNORMAL_FILTERS = ["全部", "控制", "弱化", "附屬", "限制", "衍化", "其他"];
export const ABNORMAL_PAGE_SIZE = 48;
const escapeHtml = value => String(value ?? "").replace(/[&<>"']/g, char => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[char]);

export function filterAbnormals(abnormals, query = "", category = "全部", normalize = value => value) {
    const needle = normalize(query.normalize("NFKC").trim()).toLowerCase();
    return abnormals.filter(status => (category === "全部" || status.category === category || status.tags.includes(category))
        && normalize([status.name, status.summary, status.description, ...status.effects].join(" ")).toLowerCase().includes(needle))
        .sort((a, b) => b.id - a.id);
}

export function getAbnormalPage(items, requestedPage = 1) {
    const pages = Math.max(1, Math.ceil(items.length / ABNORMAL_PAGE_SIZE));
    const page = Math.min(pages, Math.max(1, Number.isSafeInteger(requestedPage) ? requestedPage : 1));
    const offset = (page - 1) * ABNORMAL_PAGE_SIZE;
    return { items: items.slice(offset, offset + ABNORMAL_PAGE_SIZE), page, pages, start: items.length ? offset + 1 : 0, end: Math.min(offset + ABNORMAL_PAGE_SIZE, items.length) };
}

export function abnormalUrl(id, href = window.location.href) {
    const url = new URL(href);
    for (const key of ["id", "build", "server"]) url.searchParams.delete(key);
    url.searchParams.set("tab", "abnormal");
    if (id !== null && id !== undefined) url.searchParams.set("abnormal", id);
    else url.searchParams.delete("abnormal");
    return url;
}

export function validateAbnormalCatalog(data) {
    if (!Array.isArray(data?.abnormals) || !data.abnormals.length) throw new Error("異常狀態資料格式不正確");
    const ids = new Set();
    for (const item of data.abnormals) {
        if (!Number.isSafeInteger(item.id) || item.id < 0 || ids.has(item.id)) throw new Error("異常狀態 ID 重複或無效");
        ids.add(item.id);
        if (!["控制", "弱化", "附屬", "其他"].includes(item.category)
            || !["tags", "effects", "removalConditions", "transformations", "relatedStatuses", "sources"].every(key => Array.isArray(item[key]))
            || !["name", "icon", "summary", "description", "verificationStatus"].every(key => typeof item[key] === "string" && item[key])
            || !item.tags.every(tag => ["限制", "衍化", "特殊"].includes(tag))
            || !["verified", "coreVerified", "pending"].includes(item.verificationStatus)) throw new Error("異常狀態欄位不完整");
    }
    for (const item of data.abnormals) {
        if (![...item.relatedStatuses, ...item.transformations.map(edge => edge.targetId)].every(id => ids.has(id))) throw new Error("異常狀態關聯不存在");
    }
    return data;
}

export function initSeerAbnormal(section, { normalize = value => value, fetchImpl = fetch } = {}) {
    const content = section.querySelector("#abnormal-encyclopedia-content");
    let catalog, request, generation = 0;
    let query = "", category = "全部", page = 1;

    function identity(item) {
        return `<span class="abnormal-icon"><img src="${escapeHtml(item.icon)}" alt="" width="48" height="48"></span>`;
    }
    function badges(item) {
        return `<span class="abnormal-badge">${escapeHtml(item.category)}</span>${item.tags.map(tag => `<span class="abnormal-badge abnormal-badge-special${tag === "特殊" ? " abnormal-badge-alert" : ""}">${escapeHtml(tag)}</span>`).join("")}`;
    }
    function renderCards() {
        const results = filterAbnormals(catalog.abnormals, query, category, normalize);
        const pagination = getAbnormalPage(results, page);
        page = pagination.page;
        content.querySelector(".abnormal-count").textContent = `共 ${results.length} 種異常狀態` + (pagination.pages > 1 ? ` · 顯示 ${pagination.start}–${pagination.end} 種` : "");
        content.querySelector(".abnormal-grid").innerHTML = pagination.items.map(item => `<article class="seal-card abnormal-card" data-abnormal-id="${escapeHtml(item.id)}"><span class="seal-card-header">${identity(item)}<span><strong>${escapeHtml(item.name)}</strong><span class="abnormal-badges">${badges(item)}</span></span></span><span class="seal-card-description">${escapeHtml(item.summary)}</span>${item.verificationStatus === "pending" ? '<small class="abnormal-verification">效果待確認</small>' : ""}</article>`).join("");
        content.querySelector(".abnormal-empty").hidden = results.length > 0;
        const navigation = content.querySelector(".abnormal-pagination");
        navigation.hidden = pagination.pages <= 1;
        navigation.querySelector("span").textContent = `${page} / ${pagination.pages}`;
        navigation.querySelector('[data-abnormal-page-step="-1"]').disabled = page === 1;
        navigation.querySelector('[data-abnormal-page-step="1"]').disabled = page === pagination.pages;
    }
    function mount() {
        content.innerHTML = `<div class="abnormal-toolbar"><div class="abnormal-filters" role="group" aria-label="異常狀態分類">${ABNORMAL_FILTERS.map(value => `<button type="button" data-abnormal-filter="${value}" aria-pressed="${value === category}">${value}</button>`).join("")}</div></div><p class="abnormal-count" role="status" aria-live="polite"></p><div class="abnormal-grid"></div><p class="abnormal-empty" hidden>找不到符合條件的狀態，請調整分類。</p><nav class="seal-pagination abnormal-pagination" aria-label="異常狀態分頁" hidden><button type="button" data-abnormal-page-step="-1">上一頁</button><span aria-live="polite"></span><button type="button" data-abnormal-page-step="1">下一頁</button></nav>`;
        content.addEventListener("click", event => {
            const filter = event.target.closest("[data-abnormal-filter]");
            if (filter) {
                category = filter.dataset.abnormalFilter;
                page = 1;
                content.querySelectorAll("[data-abnormal-filter]").forEach(button => button.setAttribute("aria-pressed", String(button === filter)));
                renderCards();
            }
            const pageButton = event.target.closest("[data-abnormal-page-step]");
            if (pageButton && !pageButton.disabled) {
                page += Number(pageButton.dataset.abnormalPageStep);
                renderCards();
                content.querySelector(".abnormal-grid").scrollIntoView({ block: "start" });
            }
        });
        renderCards();
    }
    async function load() {
        const current = ++generation;
        try {
            if (!catalog) {
                content.textContent = "正在載入異常狀態資料…";
                request ??= fetchImpl(new URL("../data/abnormal.json", import.meta.url)).then(response => {
                    if (!response.ok) throw new Error("載入失敗");
                    return response.json();
                }).then(validateAbnormalCatalog).catch(error => { request = null; throw error; });
                const data = await request;
                if (current !== generation) return;
                catalog = data;
                mount();
            }
            if (current !== generation) return;
        } catch {
            if (current !== generation) return;
            content.innerHTML = '<p role="alert">異常狀態資料暫時無法載入。</p><button type="button" class="abnormal-retry">重新載入</button>';
            content.querySelector("button").addEventListener("click", () => void load(), { once: true });
        }
    }
    function deactivate() {
        generation++;

    }
    return { load, deactivate };
}
