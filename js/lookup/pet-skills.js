import {ASSETS, typeIconUrl} from '../shared/assets.js';

export function createSkillSection(pet, skills, activationItemsById, convertToTraditionalChinese, setIcon = (img,src)=>{img.src=src}) {
    const skillsSection = document.createElement("section");
    skillsSection.className = "seer-pet-info-section";
    const skillsTitle = document.createElement("h3");
    skillsTitle.textContent = `技能（${skills.length}）`;
    const skillCategories = [
        { key: "normal", label: "普通技能", skills: [] },
        { key: "advanced", label: "神諭覺醒", skills: [] },
        { key: "special", label: "特殊學習", skills: [] }
    ];
    skills.forEach((skill) => {
        const { is_advanced: isAdvanced, is_special: isSpecial } = skill.reference;
        if (isAdvanced) {
            skillCategories.find((item) => item.key === "advanced").skills.push(skill);
        }
        if (isSpecial) {
            skillCategories.find((item) => item.key === "special").skills.push(skill);
        }
        if (!isAdvanced && !isSpecial) {
            skillCategories.find((item) => item.key === "normal").skills.push(skill);
        }
    });
    const visibleSkillCategories = skillCategories.filter((category) => category.skills.length);
    const hasClassifiedSkills = skills.some(({ reference }) => reference.is_advanced || reference.is_special);
    const renderSkillList = (categorySkills) => {
        const skillList = document.createElement("div");
        skillList.className = "seer-pet-skill-list";
        categorySkills
            .slice()
            .reverse()
            .sort(({ reference: a }, { reference: b }) =>
                Number(Boolean(b.is_fifth)) - Number(Boolean(a.is_fifth)) ||
                Number(b.learning_level) - Number(a.learning_level)
            )
            .forEach(({ reference, record }) => {
                const item = document.createElement("article");
                item.className = "seer-pet-skill";
                const heading = document.createElement("div");
                heading.className = "seer-pet-skill-heading";
                const nameGroup = document.createElement("div");
                nameGroup.className = "seer-pet-skill-name";
                const typeId = Number(record && record.type && record.type.id);
                if (Number.isSafeInteger(typeId) && typeId > 0) {
                    const typeIcon = document.createElement("img");
                    typeIcon.className = "seer-pet-skill-type-icon";
                    setIcon(typeIcon, Number(record && record.category && record.category.id) === 4
                        ? ASSETS.attributeSkill
                        : typeIconUrl(typeId));
                    typeIcon.alt = "";
                    typeIcon.setAttribute("aria-hidden", "true");
                    typeIcon.loading = "lazy";
                    typeIcon.addEventListener("error", () => typeIcon.remove(), { once: true });
                    nameGroup.append(typeIcon);
                }
                const name = document.createElement("strong");
                name.textContent = convertToTraditionalChinese(record && record.name || "技能資料未提供");
                nameGroup.append(name);
                if (reference.is_fifth) {
                    const fifth = document.createElement("span");
                    fifth.className = "seer-pet-skill-badge";
                    fifth.textContent = "第五技能";
                    nameGroup.append(fifth);
                }
                heading.append(nameGroup);
                const learningLevel = Number(reference.learning_level);
                const learningLevelText = Number.isFinite(learningLevel)
                    ? `學習等級：${learningLevel}級`
                    : "學習等級：特殊";
                const statsText = document.createElement("p");
                const power = record && record.power !== null && record.power !== undefined ? record.power : "—";
                const pp = record && record.max_pp !== null && record.max_pp !== undefined ? record.max_pp : "—";
                const accuracy = record?.accuracy == null ? "—" : `${record.accuracy}%`;
                const hitText = record?.must_hit ? "必中" : `命中 ${accuracy}`;
                const critText = record?.crit_rate == null ? "" : ` · 爆擊率 ${record.crit_rate}%`;
                const priority = Number(record?.priority);
                const priorityText = Number.isFinite(priority) && priority !== 0
                    ? ` · 先制 ${priority > 0 ? "+" : ""}${priority}`
                    : "";
                statsText.textContent = `威力 ${power}${priorityText} · ${hitText}${critText} · PP ${pp} · ${learningLevelText}`;
                item.append(heading, statsText);
                const activationItemId = reference.skill_activation_item
                    && reference.skill_activation_item.id;
                const activationItem = activationItemId === undefined || activationItemId === null
                    ? null
                    : activationItemsById.get(String(activationItemId));
                const skillEffects = Array.isArray(record && record.skill_effect)
                    ? record.skill_effect
                    : [];
                const effectTexts = skillEffects
                    .map((effect) => {
                        if (effect && typeof effect.info === "string" && effect.info.trim()) {
                            return effect.info.trim();
                        }
                        if (!effect || typeof effect.analyze_info !== "string" || !effect.analyze_info.trim()) {
                            return "";
                        }
                        return effect.analyze_info
                            .replace(/\[(?:sprite\s+[^\]]+|\/?color(?:=[^\]]*)?)\]/gi, "")
                            .trim();
                    })
                    .filter(Boolean);
                if (effectTexts.length) {
                    const effects = document.createElement("ul");
                    effects.className = "seer-pet-skill-effects";
                    effectTexts.forEach((effectText) => {
                        const effectItem = document.createElement("li");
                        effectItem.textContent = convertToTraditionalChinese(effectText);
                        effects.append(effectItem);
                    });
                    item.append(effects);
                }
                if (record && record.info) {
                    const description = document.createElement("p");
                    description.className = "seer-pet-skill-description";
                    description.textContent = convertToTraditionalChinese(String(record.info));
                    item.append(description);
                }
                if (activationItem && activationItem.name) {
                    const activationItemText = document.createElement("p");
                    activationItemText.className = "seer-pet-skill-activation-item";
                    const itemNumber = Number(activationItem.item_number);
                    const itemCount = Number.isFinite(itemNumber) && itemNumber > 1
                        ? ` ×${itemNumber}`
                        : "";
                    activationItemText.textContent =
                        `學習道具：${convertToTraditionalChinese(String(activationItem.name))}${itemCount}`;
                    item.append(activationItemText);
                }
                skillList.append(item);
            });
        if (!categorySkills.length) {
            const empty = document.createElement("p");
            empty.className = "seer-pet-info-message";
            empty.textContent = "沒有技能資料。";
            skillList.append(empty);
        }
        return skillList;
    };
    if (hasClassifiedSkills) {
        const tabList = document.createElement("div");
        tabList.className = "seer-pet-stat-tabs seer-pet-skill-tabs";
        tabList.setAttribute("role", "tablist");
        tabList.setAttribute("aria-label", "技能分類");
        const panels = visibleSkillCategories.map((category) => {
            const tab = document.createElement("button");
            const panel = renderSkillList(category.skills);
            const categoryId = `seer-skill-${String(pet.id || "pet").replace(/[^\w-]/g, "-")}-${category.key}`;
            tab.className = "seer-pet-stat-tab";
            tab.type = "button";
            tab.id = `${categoryId}-tab`;
            tab.setAttribute("role", "tab");
            tab.setAttribute("aria-controls", `${categoryId}-panel`);
            tab.setAttribute("aria-selected", "false");
            tab.tabIndex = -1;
            tab.textContent = `${category.label}（${category.skills.length}）`;
            panel.id = `${categoryId}-panel`;
            panel.setAttribute("role", "tabpanel");
            panel.setAttribute("aria-labelledby", tab.id);
            panel.tabIndex = 0;
            panel.hidden = true;
            tab.addEventListener("click", () => activateSkillTab(category.key));
            tab.addEventListener("keydown", (event) => {
                const currentIndex = visibleSkillCategories.findIndex((item) => item.key === category.key);
                let nextIndex;
                if (event.key === "Home") nextIndex = 0;
                else if (event.key === "End") nextIndex = visibleSkillCategories.length - 1;
                else if (event.key === "ArrowRight" || event.key === "ArrowDown") {
                    nextIndex = (currentIndex + 1) % visibleSkillCategories.length;
                } else if (event.key === "ArrowLeft" || event.key === "ArrowUp") {
                    nextIndex = (currentIndex - 1 + visibleSkillCategories.length) % visibleSkillCategories.length;
                } else return;
                event.preventDefault();
                activateSkillTab(visibleSkillCategories[nextIndex].key, true);
            });
            tabList.append(tab);
            return { category, tab, panel };
        });
        const activateSkillTab = (selectedKey, moveFocus = false) => {
            panels.forEach(({ category, tab, panel }) => {
                const selected = category.key === selectedKey;
                tab.setAttribute("aria-selected", String(selected));
                tab.tabIndex = selected ? 0 : -1;
                panel.hidden = !selected;
                if (selected && moveFocus) tab.focus();
            });
        };
        skillsSection.append(skillsTitle, tabList, ...panels.map(({ panel }) => panel));
        activateSkillTab(visibleSkillCategories[0].key);
    } else {
        skillsSection.append(skillsTitle, renderSkillList(skills));
    }
    return skillsSection;
}
