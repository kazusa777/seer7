import {typeIconUrl} from '../shared/assets.js';
import {SEER_TYPE_DATA} from '../seer-type-data.js';

const {singleRelations,combinations}=SEER_TYPE_DATA;
const combinationsById=new Map(combinations.map(t=>[t.id,t]));
// 單屬性對單屬性基礎判定
function getSingleVsSingle(atk, def) {
    const rel = singleRelations[atk];
    if (!rel) return 1.0;
    if (rel.eff_2x && rel.eff_2x.includes(def)) return 2.0;
    if (rel.eff_05x && rel.eff_05x.includes(def)) return 0.5;
    if (rel.eff_0x && rel.eff_0x.includes(def)) return 0.0;
    return 1.0;
}

/**
 * 計算攻擊方對防守方的克制倍率
 * @param {string[]} atkTypes 攻擊方屬性陣列 (單屬性為 [name], 雙屬性為 [name1, name2])
 * @param {string[]} defTypes 防守方屬性陣列 (單屬性為 [name], 雙屬性為 [name1, name2])
 * @returns {number} 克制係數
 */
export function calculateTypeMultiplier(atkTypes, defTypes) {
    if (!atkTypes || !defTypes || atkTypes.length === 0 || defTypes.length === 0) return 1.0;

    // 公式來源：https://www.bilibili.com/opus/393640212312106869
    if (atkTypes.length === 1 && defTypes.length === 1) {
        return getSingleVsSingle(atkTypes[0], defTypes[0]);
    }

    if (atkTypes.length === 1) {
        return combineSingleMatchups(
            getSingleVsSingle(atkTypes[0], defTypes[0]),
            getSingleVsSingle(atkTypes[0], defTypes[1]),
        );
    }

    if (defTypes.length === 1) {
        return combineSingleMatchups(
            getSingleVsSingle(atkTypes[0], defTypes[0]),
            getSingleVsSingle(atkTypes[1], defTypes[0]),
        );
    }

    // 雙打雙必須拆防守方；最後一層直接平均，不再套用無效減半規則。
    return (
        calculateTypeMultiplier(atkTypes, [defTypes[0]])
        + calculateTypeMultiplier(atkTypes, [defTypes[1]])
    ) / 2;
}

// 單打雙與雙打單共用：雙克制為 4；含無效時總和 / 4；其餘總和 / 2。
function combineSingleMatchups(first, second) {
    if (first === 2 && second === 2) return 4;
    return (first + second) / (first === 0 || second === 0 ? 4 : 2);
}

/**
 * 取得指定屬性對全屬性的完整分析（進攻克制與防守受擊）
 * @param {number} typeId 屬性 ID
 */
export function getTypeMatchupAnalysis(typeId) {
    const activeType = combinationsById.get(typeId) || combinations[0];
    const attackResults = [];
    const defenseResults = [];

    combinations.forEach((target) => {
        // 進攻：activeType 打 target
        const atkMult = calculateTypeMultiplier(activeType.types, target.types);
        attackResults.push({
            type: target,
            multiplier: atkMult
        });

        // 防守：target 打 activeType
        const defMult = calculateTypeMultiplier(target.types, activeType.types);
        defenseResults.push({
            type: target,
            multiplier: defMult
        });
    });

    // 排序：倍率由高至低
    attackResults.sort((a, b) => b.multiplier - a.multiplier || a.type.id - b.type.id);
    defenseResults.sort((a, b) => b.multiplier - a.multiplier || a.type.id - b.type.id);

    return {
        activeType,
        attackResults,
        defenseResults
    };
}


function node(tag, text, className) {
    const el = document.createElement(tag);
    if (text) el.textContent = text;
    if (className) el.className = className;
    return el;
}
function icon(type, multiplier, setIcon = (img,src)=>{img.src=src}) {
    const img = new Image(26,26);
    setIcon(img,typeIconUrl(type.id));
    img.alt = type.name;
    img.title = type.name + ' ' + multiplier + '×';
    return img;
}
function showList(active, label, rows) {
    const dialog = node('dialog', '', 'matchup-dialog');
    const header = node('header');
    const close = node('button','','matchup-close');
    close.type = 'button';
    close.setAttribute('aria-label','關閉克制清單');
    close.onclick = () => dialog.close();
    dialog.setAttribute('aria-label',active.name + ' ' + label);
    header.append(node('h2',active.name + ' · ' + label),close);
    dialog.append(header,node('p',label==='克制面'?'以此屬性技能攻擊下列屬性時的倍率':'受到下列屬性技能攻擊時的倍率'));
    let current, grid;
    for (const {type,multiplier} of rows) {
        if (current !== multiplier) {
            current = multiplier;
            grid = node('div','','matchup-grid');
            dialog.append(node('h3',multiplier+'×'),grid);
        }
        const item=node('span');
        item.append(icon(type,multiplier),type.name);
        grid.append(item);
    }
    const outside = event => {
        if (event.target !== dialog) return false;
        const rect = dialog.getBoundingClientRect();
        return event.clientX < rect.left || event.clientX >= rect.right
            || event.clientY < rect.top || event.clientY >= rect.bottom;
    };
    let startedOutside = false;
    dialog.addEventListener('pointerdown', event => {
        startedOutside = event.button === 0 && outside(event);
    });
    dialog.addEventListener('pointercancel', () => { startedOutside = false; });
    dialog.addEventListener('click', event => {
        if (startedOutside && outside(event)) dialog.close();
        startedOutside = false;
    });
    document.body.append(dialog);
    dialog.addEventListener('close',()=>dialog.remove(),{once:true});
    dialog.showModal();
}
export function appendMatchups(parent,id,setIcon) {
    if (!combinationsById.has(id)) return;
    const {activeType,attackResults,defenseResults}=getTypeMatchupAnalysis(id);
    const box=node('div','','matchup-box');
    for(const [label,results] of [['克制面',attackResults],['被克制',defenseResults]]) {
        const rows=results.filter(x=>x.multiplier>1);
        const row=node('button','','matchup-row');
        row.type='button';
        row.append(node('b',label));
        if(rows.length){
            const icons=node('span','','matchup-icons');
            for(const {type,multiplier} of rows.slice(0,11)){
                const tile=node('span','','matchup-tile');
                tile.title=type.name+' '+multiplier+'×';
                tile.append(icon(type,multiplier,setIcon),node('span',String(multiplier)));
                icons.append(tile);
            }
            row.append(icons,node('span','全部 '+rows.length+' ›','matchup-more'));
            row.setAttribute('aria-haspopup','dialog');
            row.onclick=()=>showList(activeType,label,rows);
        }else{
            row.disabled=true;
            row.append('無');
        }
        box.append(row);
    }
    parent.append(box);
}
