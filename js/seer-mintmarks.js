import { mintmarkCornerCount, selectMintmarks } from "./data/mintmark-catalog.js";
import { isTaiwanExcluded } from "./shared/taiwan-availability.js";
import { bindTaiwanProgressToggle, setTaiwanProgressOnly } from "./shared/taiwan-progress-toggle.js";
export { mintmarkCornerCount, selectMintmarks, fetchMintmarkSeries, fetchMintmarkCatalog } from "./data/mintmark-catalog.js";
import { createMintmarkSeriesSearch } from "./data/mintmark-series-search.js";
import { observeMintmarkImage, unobserveMintmarkImages } from "./seer-mintmark-images.js";
import { mintmarkFinalStats } from "./seer-mintmark-stats.js";
import { mintmarkSnapshot as snapshot, mintmarkCategories } from "./data/mintmark-snapshot.js";

const TYPES = { 0: "能力刻印", 1: "技能刻印", 3: "全能刻印" };
const STATS = [["atk", "攻擊"], ["sp_atk", "特攻"], ["def", "防禦"], ["sp_def", "特防"], ["spd", "速度"], ["hp", "體力"]];

export function initSeerMintmarks(root, { convertToTraditionalChinese = value => value, getSeerServerSettings }) {
    const pageSize = matchMedia('(max-width: 760px)').matches ? 30 : 72;
    const content = root.querySelector("#seal-encyclopedia-content");
    content.innerHTML = `<div class="seal-toolbar">
        <label class="seal-search">搜尋<input type="search" placeholder="搜尋名稱或序號" autocomplete="off"></label>
        <div class="seal-series-filter"><label for="seal-series-search">系列</label><div class="mint-series-combobox" data-seal-series-combobox><input id="seal-series-search" type="text" role="combobox" aria-autocomplete="list" aria-expanded="false" autocomplete="off" value="全部系列" placeholder="搜尋或選擇系列…"><div class="mint-series-options" role="listbox" hidden></div><select data-seal-series hidden aria-hidden="true" tabindex="-1"><option value="all">全部系列</option></select></div></div>
        <label>分類<select data-seal-type><option value="3">全能刻印</option><option value="0">能力刻印</option><option value="1">技能刻印</option><option value="all">全部刻印</option></select></label>
        <label>排序<select data-seal-sort><option value="id">ID 由大到小</option><option value="total">能力總和</option>${STATS.map(([key, label]) => `<option value="${key}">${label}由高到低</option>`).join("")}</select></label>
    </div><div class="seal-filter-options">
        <div class="seal-corner-filter" role="group" aria-label="角數" title="能力與全能刻印依非零能力項目數計算"><span>角數</span><div class="seal-corner-buttons">${[["all", "全部"], [2, "二角"], [3, "三角"], [4, "四角"], [5, "五角"]].map(([count, label]) => `<button type="button" data-seal-corner="${count}" aria-pressed="${count === "all"}">${label}</button>`).join("")}</div></div>
        <div class="seal-filter-toggles"><label class="seal-exclusive-toggle"><input type="checkbox" data-seal-exclusive>顯示專屬刻印</label></div>
    </div><div class="seal-status-row"><p class="seal-status" role="status" aria-live="polite"></p><button type="button" data-seal-retry hidden>重新載入</button></div>
    <div class="seal-grid"></div><nav class="seal-pagination" aria-label="刻印分頁" hidden><button type="button" data-seal-prev>上一頁</button><span></span><button type="button" data-seal-next>下一頁</button></nav>`;
    const input = content.querySelector("input");
    const type = content.querySelector("[data-seal-type]");
    const sort = content.querySelector("[data-seal-sort]");
    const cornerButtons = [...content.querySelectorAll("[data-seal-corner]")];
    const series = content.querySelector("[data-seal-series]");
    const seriesSearch = createMintmarkSeriesSearch(content.querySelector("[data-seal-series-combobox]"));
    const exclusive = content.querySelector("[data-seal-exclusive]");
    const taiwanOnly = root.querySelector("#seal-taiwan-progress-only");
    if (taiwanOnly) content.querySelector(".seal-filter-toggles").prepend(taiwanOnly.closest("label"));
    const status = content.querySelector(".seal-status");
    const grid = content.querySelector(".seal-grid");
    const pagination = content.querySelector(".seal-pagination");
    const retry = content.querySelector("[data-seal-retry]");
    const previous = content.querySelector("[data-seal-prev]");
    const next = content.querySelector("[data-seal-next]");
    let records = [];
    let pending = null;
    let loaded = false;
    let page = 1;
    let latestMintmarkId = null;
    let excludedMintmarkRanges = [];
    let settingsPending = null;
    let settingsMessage = "正在讀取台服刻印進度…";
    let seriesNames = new Map();
    let selectedCorners = "all";
    let loadRequest = 0, loadKey = '', pendingKey = '', loadError = false;

    const localizeRecords = catalog => catalog.map(record => ({ ...record, searchName: record.name, name: convertToTraditionalChinese(record.name) }));

    function currentMatches() {
        const eligible = taiwanOnly?.checked ? records.filter(record => !isTaiwanExcluded(record.id, excludedMintmarkRanges)) : records;
        return selectMintmarks(eligible, { query: input.value, type: type.value, sort: sort.value, corners: selectedCorners, series: series.value, showExclusive: exclusive.checked, maxId: taiwanOnly?.checked ? latestMintmarkId : null });
    }
    function updateCornerButtons() {
        cornerButtons.forEach(button => {
            button.disabled = type.value === "1";
            button.setAttribute("aria-pressed", String(button.dataset.sealCorner === selectedCorners));
        });
    }
    cornerButtons.forEach(button => button.addEventListener("click", () => {
        selectedCorners = button.dataset.sealCorner;
        page = 1;
        updateCornerButtons();
        if (loaded) render();
    }));

    function populateSeries() {
        const ids = [...new Set([...seriesNames.keys(), ...records.map(record => record.mintmark_class?.id)].filter(id => Number.isSafeInteger(id) && id > 0))].sort((a, b) => a - b);
        const choices = [{value:"all",label:"全部系列"},...ids.map(id => ({value:String(id),label:seriesNames.get(id) || `系列 #${id}`}))];
        choices.push({value:"none",label:"未分類"});
        seriesSearch.setOptions(choices);
    }

    function imageSlot(record) {
        const slot = document.createElement("span");
        slot.className = "seal-image-slot";
        slot.setAttribute("aria-label", "刻印圖片尚未提供");
        slot.textContent = "◇";
        observeMintmarkImage(slot, record.id);
        return slot;
    }
    function stats(record, values = mintmarkFinalStats(record)) {
        const list = document.createElement("dl");
        list.className = "seal-stats";
        [STATS[0], STATS[2], STATS[1], ...STATS.slice(3), ["total", "總和"]].forEach(([key, label]) => {
            const pair = document.createElement("div");
            const term = document.createElement("dt");
            term.textContent = label;
            const value = document.createElement("dd");
            value.textContent = values ? `${values[key] ?? 0}${values.percent ? "%" : ""}` : "—";
            if (values?.[key] === 0) pair.className = "is-zero";
            pair.append(term, value);
            list.append(pair);
        });
        return list;
    }
    function render() {
        retry.hidden = !loadError;
        if (!loaded) {
            unobserveMintmarkImages(grid);
            grid.replaceChildren();
            pagination.hidden = true;
            status.textContent = loadError ? '刻印資料載入失敗，請重試，或調整分類與專屬刻印條件。' : '正在載入刻印列表…';
            return;
        }
        if (taiwanOnly?.checked && latestMintmarkId === null) {
            unobserveMintmarkImages(grid);
            grid.replaceChildren();
            pagination.hidden = true;
            status.textContent = settingsMessage;
            return;
        }
        const matches = currentMatches();
        const pages = Math.max(1, Math.ceil(matches.length / pageSize));
        page = Math.min(page, pages);
        unobserveMintmarkImages(grid);
        grid.replaceChildren();
        matches.slice((page - 1) * pageSize, page * pageSize).forEach(record => {
            const card = document.createElement("article");
            card.className = "seal-card";
            const header = document.createElement("header");
            const name = document.createElement("strong");
            name.textContent = record.name;
            const code = document.createElement("small");
            code.textContent = String(record.id);
            header.append(name, code);
            const body = document.createElement("div");
            body.className = "mark-body";
            if (record.max_attr_value) body.append(stats(record));
            else {
                const desc = document.createElement("span");
                desc.textContent = convertToTraditionalChinese(record.desc || "暫無效果說明");
                body.append(desc);
            }
            body.append(imageSlot(record));
            const footer = document.createElement("footer");
            const id = record.mintmark_class?.id;
            const corners = mintmarkCornerCount(record);
            const labels = [seriesNames.get(id) || (id ? '系列 #' + id : '無系列'), TYPES[record.type?.id] || '刻印'];
            if (corners) labels.push('一二三四五六'[corners-1] + '角');
            for (const label of labels) {
                const tag = document.createElement("span");
                tag.textContent = label;
                footer.append(tag);
            }
            card.append(header, body, footer);
            grid.append(card);
        });
        status.textContent = matches.length ? `${matches.length.toLocaleString()} 個刻印${taiwanOnly?.checked ? ` · 台服進度至 #${latestMintmarkId}` : ""}` : taiwanOnly?.checked ? "找不到符合台服進度及目前條件的刻印。" : "找不到符合條件的刻印。";
        pagination.hidden = pages <= 1;
        pagination.querySelector("span").textContent = `${page} / ${pages}`;
        previous.disabled = page === 1;
        next.disabled = page === pages;
    }
    [input, type, sort, series].forEach(control => control.addEventListener(control === input ? "input" : "change", () => {
        page = 1;
        if (control === type) {
            if (type.value === "1") selectedCorners = "all";
            updateCornerButtons();
        }
        if (control === type) load();
        else if (loaded) render();
    }));
    exclusive.addEventListener("change", () => {
        page = 1;
        load();
    });
    async function updateTaiwanFilter() {
        page = 1;
        if (!taiwanOnly.checked || latestMintmarkId !== null) { if (loaded) render(); return; }
        settingsMessage = "正在讀取台服刻印進度…";
        if (loaded) render();
        if (!settingsPending) settingsPending = (async () => {
            try {
                const settings = await getSeerServerSettings();
                const id = settings.latestMintmarkId;
                if (!Number.isSafeInteger(id) || id < 1) {
                    settingsMessage = "後台尚未設定台服最新刻印編號，可取消台服篩選查看全部資料。";
                    return;
                }
                latestMintmarkId = id;
                excludedMintmarkRanges = settings.excludedRanges?.mintmark ?? [];
            } catch (error) {
                console.error("Mintmark Taiwan settings error:", error);
                settingsMessage = "台服刻印進度讀取失敗，請重新勾選重試，或取消篩選。";
            }
        })().finally(() => { settingsPending = null; });
        await settingsPending;
        if (loaded) render();
    }
    bindTaiwanProgressToggle(taiwanOnly, () => { if (loaded) void updateTaiwanFilter(); });
    function changePage(delta) { page += delta; render(); content.scrollIntoView({ block: "start", behavior: "smooth" }); }
    previous.addEventListener("click", () => changePage(-1));
    next.addEventListener("click", () => changePage(1));
    async function load() {
        const categories = mintmarkCategories(type.value, exclusive.checked);
        const key = categories.join(',');
        if (loaded && loadKey === key) return;
        if (pending && pendingKey === key) return pending;
        const request = ++loadRequest;
        pendingKey = key; loaded = false; loadError = false;
        render();
        content.setAttribute("aria-busy", "true");
        pending = (async () => {
            try {
                const data = await snapshot.lists(categories);
                if (request !== loadRequest) return;
                seriesNames = new Map(data.series.map(item => [item.id, convertToTraditionalChinese(item.name)]));
                records = localizeRecords(data.records);
                populateSeries();
                loaded = true;
                loadKey = key;
                if (taiwanOnly?.checked) await updateTaiwanFilter();
                else render();
            } catch (error) {
                if (request !== loadRequest) return;
                console.error("Mintmark catalog error:", error);
                loadError = true;
                render();
            } finally {
                if (request === loadRequest) { pending = null; content.removeAttribute("aria-busy"); }
            }
        })();
        return pending;
    }
    retry.addEventListener("click", load);
    let routeRequest = 0;
    async function searchById(value) {
        const id = String(value || '').trim();
        if (!/^[1-9][0-9]{0,9}$/.test(id)) return;
        const request = ++routeRequest;
        input.value = id; type.value = 'all'; series.value = 'all'; sort.value = 'id';
        selectedCorners = 'all'; exclusive.checked = true;
        setTaiwanProgressOnly(false);
        await load();
        if (!loaded || request !== routeRequest || root.hidden) return;
        populateSeries();
        page = 1; updateCornerButtons(); render();
        const record = records.find(item => String(item.id) === id && !item.is_hidden);
        if (!record) status.textContent = `找不到刻印 #${id}。`;
    }
    return { load, searchById };
}
