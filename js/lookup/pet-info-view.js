import {createSkillSection} from './pet-skills.js';
import {appendMatchups} from './matchups.js';
import { typeIconUrl, genderIconUrl } from "../shared/assets.js";
import { SEER_TYPE_DATA } from "../seer-type-data.js";
import { cancelSkinImage, loadMonsterImage, monsterImageUrl } from "./skin-image.js";

export function createPetInfoView({ seerPetInfoPanel, seerPetInfoTitle, seerPetInfoAvatar, seerPetInfoMeta, convertToTraditionalChinese, openTypeLookup, closeSeerPetInfoModal, resolveSeerWikiSoulmarkImage }) {
    function renderSeerPetInfo(pet, skills, soulmarks, advanceStats, advanceLoadError, typeDetails, activationItemsById) {
        seerPetInfoPanel.replaceChildren();
        renderSeerPetInfoIdentity(pet, typeDetails);

        const statsSection = document.createElement("section");
        statsSection.className = "seer-pet-info-section";
        const statNames = [
            ["hp", "體力"], ["atk", "攻擊"], ["def", "防禦"],
            ["sp_atk", "特攻"], ["sp_def", "特防"], ["spd", "速度"]
        ];
        const createStatGrid = (stats) => {
            const grid = document.createElement("dl");
            grid.className = "seer-pet-stat-grid";
            statNames.forEach(([key, label]) => {
                const item = document.createElement("div");
                const term = document.createElement("dt");
                term.textContent = label;
                const value = document.createElement("dd");
                value.textContent = stats[key] === undefined || stats[key] === null
                    ? "—"
                    : String(stats[key]);
                item.append(term, value);
                grid.append(item);
            });
            const total = document.createElement("div");
            total.className = "seer-pet-stat-total";
            const totalTerm = document.createElement("dt");
            totalTerm.textContent = "總和";
            const totalValue = document.createElement("dd");
            totalValue.textContent = stats.total === undefined || stats.total === null
                ? "—"
                : String(stats.total);
            total.append(totalTerm, totalValue);
            grid.append(total);
            return grid;
        };
        const normalStats = pet.base_stats || {};
        if (advanceStats) {
            const tabList = document.createElement("div");
            tabList.className = "seer-pet-stat-tabs";
            tabList.setAttribute("role", "tablist");
            tabList.setAttribute("aria-label", "種族值狀態");
            const normalTab = document.createElement("button");
            const advancedTab = document.createElement("button");
            const normalPanel = createStatGrid(normalStats);
            const advancedPanel = createStatGrid(advanceStats);
            normalTab.className = "seer-pet-stat-tab";
            advancedTab.className = "seer-pet-stat-tab";
            normalTab.type = "button";
            advancedTab.type = "button";
            normalTab.id = `seer-stat-tab-${pet.id}-normal`;
            advancedTab.id = `seer-stat-tab-${pet.id}-advance`;
            normalPanel.id = `seer-stat-panel-${pet.id}-normal`;
            advancedPanel.id = `seer-stat-panel-${pet.id}-advance`;
            normalTab.setAttribute("role", "tab");
            advancedTab.setAttribute("role", "tab");
            normalTab.setAttribute("aria-controls", normalPanel.id);
            advancedTab.setAttribute("aria-controls", advancedPanel.id);
            normalTab.setAttribute("aria-selected", "true");
            advancedTab.setAttribute("aria-selected", "false");
            normalTab.tabIndex = 0;
            advancedTab.tabIndex = -1;
            normalTab.textContent = "覺醒前";
            advancedTab.textContent = "神諭覺醒";
            normalPanel.setAttribute("role", "tabpanel");
            advancedPanel.setAttribute("role", "tabpanel");
            normalPanel.setAttribute("aria-labelledby", normalTab.id);
            advancedPanel.setAttribute("aria-labelledby", advancedTab.id);
            normalPanel.tabIndex = 0;
            advancedPanel.tabIndex = 0;
            advancedPanel.hidden = true;
            const activateStatsTab = (isAdvanced, moveFocus = false) => {
                normalTab.setAttribute("aria-selected", String(!isAdvanced));
                advancedTab.setAttribute("aria-selected", String(isAdvanced));
                normalTab.tabIndex = isAdvanced ? -1 : 0;
                advancedTab.tabIndex = isAdvanced ? 0 : -1;
                normalPanel.hidden = isAdvanced;
                advancedPanel.hidden = !isAdvanced;
                if (moveFocus) (isAdvanced ? advancedTab : normalTab).focus();
            };
            [[normalTab, false], [advancedTab, true]].forEach(([tab, isAdvanced]) => {
                tab.addEventListener("click", () => activateStatsTab(isAdvanced));
                tab.addEventListener("keydown", (event) => {
                    let selectAdvanced;
                    if (event.key === "Home") {
                        selectAdvanced = false;
                    } else if (event.key === "End") {
                        selectAdvanced = true;
                    } else if (["ArrowLeft", "ArrowRight", "ArrowUp", "ArrowDown"].includes(event.key)) {
                        selectAdvanced = !isAdvanced;
                    } else {
                        return;
                    }
                    event.preventDefault();
                    activateStatsTab(selectAdvanced, true);
                });
            });
            tabList.append(normalTab, advancedTab);
            statsSection.append(tabList, normalPanel, advancedPanel);
        } else {
            statsSection.append(createStatGrid(normalStats));
            if (advanceLoadError) {
                const advanceMessage = document.createElement("p");
                advanceMessage.className = "seer-pet-info-message";
                advanceMessage.textContent = "神諭覺醒種族值暫時無法取得。";
                statsSection.append(advanceMessage);
            }
        }
        appendMatchups(statsSection, Number(typeDetails?.id ?? pet.type?.id));
        document.getElementById('atlas-stats').replaceChildren(statsSection);

        const skillsSection = createSkillSection(pet, skills, activationItemsById, convertToTraditionalChinese);
        seerPetInfoPanel.append(skillsSection);

        const soulmarkSection = document.createElement("section");
        soulmarkSection.className = "seer-pet-info-section";
        const soulmarkTitle = document.createElement("h3");
        soulmarkTitle.textContent = "魂印";
        soulmarkTitle.className = "seer-pet-soulmark-heading";
        soulmarkSection.append(soulmarkTitle);
        if (!soulmarks.length) {
            const empty = document.createElement("p");
            empty.className = "seer-pet-info-message";
            empty.textContent = "沒有魂印資料。";
            soulmarkSection.append(empty);
        }
        const soulmarkTabPrefix = `seer-soulmark-${String(pet.id || "pet").replace(/[^\w-]/g, "-")}`;
        const soulmarkCards = soulmarks.map(({ reference, record }, index) => {
            const soulmarkId = record && record.id || reference.id;
            const card = document.createElement("article");
            card.className = "seer-pet-soulmark-card";
            card.id = `${soulmarkTabPrefix}-panel-${index}`;
            const iconSlot = document.createElement("span");
            iconSlot.hidden = index !== 0;
            soulmarkTitle.append(iconSlot);
            if (soulmarkId) {
                const image = document.createElement("img");
                image.className = "seer-pet-soulmark-image";
                image.alt = `魂印 ${soulmarkId}`;
                image.loading = "lazy";
                resolveSeerWikiSoulmarkImage(soulmarkId)
                    .then((imageUrl) => {
                        if (imageUrl) image.src = imageUrl;
                        else image.hidden = true;
                    })
                    .catch((error) => {
                        console.warn(`Load wiki soulmark image ${soulmarkId} error:`, error);
                        image.hidden = true;
                    });
                image.addEventListener("error", () => {
                    image.hidden = true;
                }, { once: true });
                iconSlot.append(image);
            }
            const description = document.createElement("p");
            description.className = "seer-pet-soulmark";
            const descriptionText = [
                record && record.desc,
                record && record.desc_formatting_adjustment,
                record && record.analyze_desc
            ].find((value) => typeof value === "string" && value.trim());
            if (descriptionText) {
                const lines = convertToTraditionalChinese(descriptionText.trim())
                    .replace(/\s*\|\s*/g, "\n")
                    .split(/\n/)
                    .map((line) => line.trim().replace(/[;；]\s*$/u, ""))
                    .filter((line) => line && !/^[;；]+$/u.test(line));
                description.textContent = lines
                    .map((line) => /^\[[^\]]+\]\s*[：:]?$/.test(line) ? line : `• ${line}`)
                    .join("\n");
            } else {
                description.textContent = `魂印 #${soulmarkId || "?"} 描述未提供。`;
            }
            card.append(description);
            if (record && descriptionText) {
                import('./soul-glossary.js').then(({decorateSoul}) => decorateSoul(card, description, record, convertToTraditionalChinese)).catch(error => console.warn('無法載入魂印詞庫', error));
            }
            return {
                card,
                iconSlot,
                id: soulmarkId,
                name: record && record.name,
                index
            };
        });
        if (soulmarkCards.length > 1) {
            const tabList = document.createElement("div");
            tabList.className = "seer-pet-soulmark-tabs";
            tabList.setAttribute("role", "tablist");
            tabList.setAttribute("aria-label", "魂印");
            const activateTab = (selectedIndex, moveFocus = false) => {
                soulmarkCards.forEach(({ card, iconSlot }, tabIndex) => {
                    const tab = tabList.children[tabIndex];
                    const isSelected = tabIndex === selectedIndex;
                    tab.setAttribute("aria-selected", String(isSelected));
                    tab.tabIndex = isSelected ? 0 : -1;
                    card.hidden = !isSelected;
                    iconSlot.hidden = !isSelected;
                    if (moveFocus && isSelected) tab.focus();
                });
            };
            soulmarkCards.forEach(({ card }, tabIndex) => {
                const tab = document.createElement("button");
                const tabId = `${soulmarkTabPrefix}-tab-${tabIndex}`;
                tab.className = "seer-pet-soulmark-tab";
                tab.id = tabId;
                tab.type = "button";
                tab.setAttribute("role", "tab");
                tab.setAttribute("aria-controls", card.id);
                tab.setAttribute("aria-selected", String(tabIndex === 0));
                tab.tabIndex = tabIndex === 0 ? 0 : -1;
                tab.textContent = tabIndex === 0
                    ? "強化前"
                    : tabIndex === 1
                        ? "強化後"
                        : `強化後${tabIndex}`;
                card.setAttribute("role", "tabpanel");
                card.setAttribute("aria-labelledby", tabId);
                card.tabIndex = 0;
                card.hidden = tabIndex !== 0;
                tab.addEventListener("click", () => activateTab(tabIndex));
                tab.addEventListener("keydown", (event) => {
                    let nextIndex;
                    if (event.key === "ArrowRight" || event.key === "ArrowDown") {
                        nextIndex = (tabIndex + 1) % soulmarkCards.length;
                    } else if (event.key === "ArrowLeft" || event.key === "ArrowUp") {
                        nextIndex = (tabIndex - 1 + soulmarkCards.length) % soulmarkCards.length;
                    } else if (event.key === "Home") {
                        nextIndex = 0;
                    } else if (event.key === "End") {
                        nextIndex = soulmarkCards.length - 1;
                    } else {
                        return;
                    }
                    event.preventDefault();
                    activateTab(nextIndex, true);
                });
                tabList.append(tab);
            });
            soulmarkSection.append(tabList);
            soulmarkCards.forEach(({ card }) => soulmarkSection.append(card));
        } else {
            soulmarkCards.forEach(({ card }) => soulmarkSection.append(card));
        }
        seerPetInfoPanel.insertBefore(soulmarkSection, skillsSection);
    }

    function renderSeerPetInfoIdentity(pet, typeDetails) {
        const petId = String(pet.id || "");
        const petName = convertToTraditionalChinese(String(pet.name || "精靈"));
        seerPetInfoTitle.textContent = petName;
        seerPetInfoAvatar.hidden = !petId;
        seerPetInfoAvatar.alt = `${petName}立繪`;
        seerPetInfoAvatar.decoding = "async";
        if (petId) {
            if (seerPetInfoAvatar.dataset.petId !== petId) {
                seerPetInfoAvatar.dataset.petId = petId;
                loadMonsterImage(seerPetInfoAvatar, petId, {
                    kind: "body",
                    fallback: () => {
                        seerPetInfoAvatar.alt = `${petName}頭像（立繪缺漏）`;
                        return monsterImageUrl(petId, "head");
                    }
                });
            }
        } else {
            delete seerPetInfoAvatar.dataset.petId;
            cancelSkinImage(seerPetInfoAvatar);
            seerPetInfoAvatar.removeAttribute("src");
        }
        seerPetInfoMeta.replaceChildren();

        const addMeta = (label, value, iconUrl = "", onClick = null) => {
            const item = document.createElement(onClick ? "button" : "span");
            item.className = "seer-pet-info-meta-item";
            item.setAttribute("aria-label", `${label} ${value}`);
            if (onClick) {
                item.type = "button";
                item.classList.add("seer-pet-info-type-link");
                item.title = `查看${value}屬性克制`;
                item.setAttribute("aria-label", `查看${value}屬性克制`);
                item.addEventListener("click", onClick);
            }
            if (iconUrl) {
                const icon = document.createElement("img");
                icon.src = iconUrl;
                icon.alt = "";
                icon.loading = "lazy";
                icon.addEventListener("error", () => icon.remove(), { once: true });
                item.append(icon);
            }
            const text = document.createElement("span");
            text.textContent = value;
            item.append(text);
            seerPetInfoMeta.append(item);
        };

        addMeta("編號", `#${petId}`);
        const genderId = Number(pet.gender && pet.gender.id);
        const gender = {
            0: ["無性", genderIconUrl("sexless")],
            1: ["雄性", genderIconUrl("male")],
            2: ["雌性", genderIconUrl("female")]
        }[genderId];
        addMeta("性別", gender ? gender[0] : "未知", gender && gender[1]);
        const typeId = typeDetails && typeDetails.id || pet.type && pet.type.id;
        const typeName = typeDetails && typeDetails.name;
        addMeta(
            "屬性",
            typeName || "",
            typeId ? typeIconUrl(encodeURIComponent(typeId)) : "",
            openTypeLookup && SEER_TYPE_DATA.combinations.some(type => type.id === Number(typeId))
                ? () => {
                    closeSeerPetInfoModal(false);
                    window.setTimeout(() => openTypeLookup(Number(typeId)), 180);
                }
                : null
        );
    }
    return { renderSeerPetInfo, renderSeerPetInfoIdentity };
}
