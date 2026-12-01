let manifest;
export function createSoulmarkImageResolver() {
    return async id=>{
        manifest ??= fetch(new URL('../../data/offline/soulmark-images.json',import.meta.url)).then(r=>{if(!r.ok) throw new Error('魂印圖示清單尚未建立');return r.json();}).catch(error=>{manifest=null;throw error;});
        const entry=(await manifest)[String(id)];
        return entry?.path ? new URL('../../'+entry.path,import.meta.url).href : null;
    };
}
