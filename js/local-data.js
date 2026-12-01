import { matchesPetAlias } from './data/pet-aliases.js';

const base = new URL('../data/offline/', import.meta.url);
const cache = new Map();
const indexes = new WeakMap();
const chunks = new Map();
let manifestPromise=Promise.resolve({"version":1,"signature":"pet:18399918:1795943892117.9785|skill:26940303:1795943892340.4734|soulmark:2880968:1795943892361.4885","resources":{"pet":{"count":4959,"index":"pet.index.json","chunkSize":100},"skill":{"count":27468,"index":"skill.index.json","chunkSize":100},"soulmark":{"count":2170,"index":"soulmark.index.json","chunkSize":100},"mintmark":{"count":3844,"index":"mintmark.index.json","chunkSize":100}},"petDetails":"details"});
const detailBundles = new Map();
const bundledRecords = new Map();
async function petBundle(id, info) {
    if (!detailBundles.has(id)) {
        detailBundles.set(id, fetch(new URL(`${info.petDetails}/${id}.json`, base)).then(async response => {
            if (!response.ok) throw Object.assign(new Error('本機圖鑑找不到此編號'), {status: response.status});
            const bundle = await response.json();
            for (const [resource, records] of Object.entries(bundle.related || {})) {
                for (const record of records) bundledRecords.set(`${resource}/${record.id}`, record);
            }
            // Bounded across long browsing sessions. Ordinary chunk requests remain the fallback.
            while (bundledRecords.size > 4000) bundledRecords.delete(bundledRecords.keys().next().value);
            return bundle.pet;
        }).catch(error => {detailBundles.delete(id); throw error;}));
        while (detailBundles.size > 48) detailBundles.delete(detailBundles.keys().next().value);
    }
    return detailBundles.get(id);
}
async function manifest() {
    return manifestPromise ??= fetch(new URL('catalog/manifest.json',base)).then(response=>response.ok?response.json():null).catch(()=>null);
}
function indexFor(records) {
    if(!indexes.has(records)) indexes.set(records,{byId:new Map(records.map(record=>[String(record.id),record])),names:records.map(record=>(record.name||'').toLowerCase())});
    return indexes.get(records);
}
export async function catalog(resource) {
    if (!/^[a-z_]+$/.test(resource)) throw new Error('無效的本機資料類別');
    if (!cache.has(resource)) cache.set(resource, manifest().then(info=>fetch(new URL(info?.resources[resource]?'catalog/'+info.resources[resource].index:resource+'.json',base))).then(async response => {
        if (!response.ok) throw new Error(`缺少本機資料：${resource}`);
        const data=await response.json();
        if (!Array.isArray(data)) throw new Error('本機資料格式錯誤');
        return data;
    }).catch(error=>{ cache.delete(resource); throw error; }));
    return cache.get(resource);
}
export function queryCatalog(records, url) {
    const parsed=new URL(url), parts=parsed.pathname.split('/').filter(Boolean);
    if(parts[2]!==undefined) {
        const found=indexFor(records).byId.get(parts[2]);
        if(!found) throw Object.assign(new Error('本機圖鑑找不到此編號'),{status:404});
        return found;
    }
    const name=parsed.searchParams.get('name');
    const needle=name?.toLowerCase(),index=indexFor(records);
    const matches=name ? records.filter((record,i)=>index.names[i].includes(needle)
        || (parts[1]==='pet' && matchesPetAlias(record.id,name))) : records;
    // User preference: every search category prioritizes the larger ID.
    if(name) matches.sort((a,b)=>b.id-a.id);
    const offset=Math.max(0,Number(parsed.searchParams.get('offset'))||0);
    const limit=Math.min(20000,Math.max(1,Number(parsed.searchParams.get('limit'))||20));
    const page=at=>{ const next=new URL(parsed); next.searchParams.set('offset',at); next.searchParams.set('limit',limit); return next.href; };
    return {count:matches.length,results:matches.slice(offset,offset+limit),next:offset+limit<matches.length?page(offset+limit):null,previous:offset?page(Math.max(0,offset-limit)):null};
}
export async function localJson(url, options={}) {
    options.signal?.throwIfAborted();
    const parsed=new URL(url,base);
    if(parsed.origin==='https://api.seerapi.com') {
        const [, , resource, id]=parsed.pathname.split('/');
        const info=await manifest();
        if (id && /^\d+$/.test(id)) {
            const bundled = bundledRecords.get(`${resource}/${id}`);
            if (bundled) return bundled;
            if (resource === 'pet' && info?.petDetails) {
                const pet = await petBundle(id, info); options.signal?.throwIfAborted(); return pet;
            }
        }
        if(id&&info?.resources[resource]&&/^\d+$/.test(id)) {
            const key=resource+'/'+Math.floor(Number(id)/info.resources[resource].chunkSize);
            if(!chunks.has(key)) {
                chunks.set(key,fetch(new URL('catalog/'+key+'.json',base)).then(async response=>{
                    if(!response.ok) throw Object.assign(new Error('本機圖鑑找不到此編號'),{status:response.status});
                    return response.json();
                }).catch(error=>{chunks.delete(key);throw error;}));
                while(chunks.size>48)chunks.delete(chunks.keys().next().value);
            }
            const request=chunks.get(key);chunks.delete(key);chunks.set(key,request);
            const record=(await request)[id];options.signal?.throwIfAborted();
            if(!record)throw Object.assign(new Error('本機圖鑑找不到此編號'),{status:404});
            return record;
        }
        const records=await catalog(resource);
        options.signal?.throwIfAborted();
        return queryCatalog(records,parsed);
    }
    if(parsed.origin!==base.origin) throw new Error('離線圖鑑不會連線外部資料服務');
    const response=await fetch(parsed,options);
    if(!response.ok) throw Object.assign(new Error(`本機資料讀取失敗（${response.status}）`),{status:response.status});
    return response.json();
}
export async function localFetch(url,options={}) {
    try { return new Response(JSON.stringify(await localJson(url,options)),{headers:{'Content-Type':'application/json'}}); }
    catch(error) { if(error.status===404) return new Response('{}',{status:404}); throw error; }
}
