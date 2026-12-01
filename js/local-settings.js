import { TAIWAN_CONTENT_KINDS, normalizeTaiwanExclusions, parseTaiwanExclusions } from './shared/taiwan-availability.js';
const KEY='seer-offline-server-settings-v1';
async function rawSettings() {
    const local=localStorage.getItem(KEY);
    if(local) return JSON.parse(local);
    const response=await fetch(new URL('../data/offline/server-settings.json',import.meta.url));
    if(!response.ok) throw new Error('尚未設定本機台服進度，請使用「本機進度設定」。');
    return response.json();
}
export async function getSeerServerSettings() {
    const data=await rawSettings(), exclusions=normalizeTaiwanExclusions(data.taiwan_exclusions||{});
    return {exclusions,excludedRanges:Object.fromEntries(TAIWAN_CONTENT_KINDS.map(kind=>[kind,parseTaiwanExclusions(exclusions[kind])])),latestSuitId:exclusions.latestSuitId??null,hasExclusionsField:true,latestPetId:data.latest_pet_id??null,latestSkinId:data.latest_skin_id??null,latestMintmarkId:data.latest_mintmark_id??null,hasMintmarkProgressField:true};
}
export function initLocalSettings() {
    const dialog=document.getElementById('local-settings-dialog'),form=document.getElementById('local-settings-form'),fields=document.getElementById('local-settings-fields'),message=document.getElementById('local-settings-message');
    const kinds=[['pet','精靈'],['skin','皮膚'],['mintmark','刻印']];
    for(const [key,label] of kinds) {
        const group=document.createElement('fieldset'),legend=document.createElement('legend');legend.textContent=label;group.append(legend);
        const latest=document.createElement('label');latest.textContent='最新實裝編號（空白表示未設定）';
        const input=document.createElement('input');input.name=key;input.type='number';input.min='1';input.step='1'; latest.append(input);
        const exclude=document.createElement('label');exclude.textContent='未實裝排除清單（每行編號或範圍，例如 41001-41020）';
        const area=document.createElement('textarea');area.name=key+'Exclusions';area.rows=3;exclude.append(area);group.append(latest,exclude);fields.append(group);
    }
    document.getElementById('local-settings-open').addEventListener('click',async()=>{
        const data=await rawSettings().catch(()=>({}));
        for(const [key] of kinds) {form.elements[key].value=(key==='suit'?data.taiwan_exclusions?.latestSuitId:data['latest_'+key+'_id'])??'';form.elements[key+'Exclusions'].value=data.taiwan_exclusions?.[key]||'';}
        message.textContent='';dialog.showModal();
    });
    document.getElementById('local-settings-close').addEventListener('click',()=>dialog.close());
    form.addEventListener('submit',event=>{
        event.preventDefault();
        try {
            const data={taiwan_exclusions:{}};
            for(const [key] of kinds) {
                const text=form.elements[key].value.trim(),value=text?Number(text):null;
                if(value!==null&&(!Number.isSafeInteger(value)||value<1)) throw new Error('編號必須為正整數');
                const exclusions=form.elements[key+'Exclusions'].value;parseTaiwanExclusions(exclusions);
                data.taiwan_exclusions[key]=exclusions;
                if(key==='suit') data.taiwan_exclusions.latestSuitId=value; else data['latest_'+key+'_id']=value;
            }
            localStorage.setItem(KEY,JSON.stringify(data));location.reload();
        } catch(error) {message.textContent=error.message;}
    });
}
