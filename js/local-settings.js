import { TAIWAN_CONTENT_KINDS, normalizeTaiwanExclusions, parseTaiwanExclusions } from './shared/taiwan-availability.js';
const KEY='seer-offline-server-settings-v1';
async function rawSettings() {
    const local=localStorage.getItem(KEY);
    if(local) return JSON.parse(local);
    const response=await fetch(new URL('../data/offline/server-settings.json',import.meta.url));
    if(!response.ok) throw new Error('無法載入台服進度資料。');
    return response.json();
}
export async function getSeerServerSettings() {
    const data=await rawSettings(), exclusions=normalizeTaiwanExclusions(data.taiwan_exclusions||{});
    return {exclusions,excludedRanges:Object.fromEntries(TAIWAN_CONTENT_KINDS.map(kind=>[kind,parseTaiwanExclusions(exclusions[kind])])),latestSuitId:exclusions.latestSuitId??null,hasExclusionsField:true,latestPetId:data.latest_pet_id??null,latestSkinId:data.latest_skin_id??null,latestMintmarkId:data.latest_mintmark_id??null,hasMintmarkProgressField:true};
}
