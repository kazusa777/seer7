// Best-effort bounded storage. A denied/quota-limited database must not block rendering.
const LIMIT=240;
let databasePromise,revisionPromise;
function database(){
 if(typeof indexedDB==='undefined')return Promise.resolve(null);
 return databasePromise??=new Promise(resolve=>{
  const request=indexedDB.open('seer-preview-cache-v1',1);
  request.onupgradeneeded=()=>{const store=request.result.createObjectStore('images',{keyPath:'key'});store.createIndex('savedAt','savedAt');};
  request.onsuccess=()=>resolve(request.result);request.onerror=()=>resolve(null);request.onblocked=()=>resolve(null);
 });
}
async function keyFor(kind,id){
 revisionPromise??=fetch(new URL('../../data/offline/catalog-manifest.json',import.meta.url)).then(r=>r.json()).then(x=>x.archiveSha256||x.downloadedAt).catch(()=>null);
 const revision=await revisionPromise;return revision?`${revision}:${kind}:${id}`:null;
}
export async function readPreview(kind,id){
 try{const [db,key]=await Promise.all([database(),keyFor(kind,id)]);if(!db||!key)return null;
 return await new Promise(resolve=>{const request=db.transaction('images').objectStore('images').get(key);request.onsuccess=()=>resolve(request.result?.image||null);request.onerror=()=>resolve(null);});
 }catch{return null;}
}
export async function savePreview(kind,id,image){
 if(!image?.startsWith('data:image/png'))return;
 try{const [db,key]=await Promise.all([database(),keyFor(kind,id)]);if(!db||!key)return;
 await new Promise(resolve=>{
  const transaction=db.transaction('images','readwrite'),store=transaction.objectStore('images');
  transaction.oncomplete=resolve;transaction.onerror=resolve;transaction.onabort=resolve;
  store.put({key,image,savedAt:Date.now()});
  const count=store.count();count.onsuccess=()=>{let remove=count.result-LIMIT;if(remove<=0)return;const cursor=store.index('savedAt').openCursor();cursor.onsuccess=()=>{if(remove--<=0||!cursor.result)return;cursor.result.delete();cursor.result.continue();};};
 });
 }catch{}
}
