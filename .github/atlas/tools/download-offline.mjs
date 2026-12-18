import { mkdir, readFile, writeFile, rename, stat } from 'node:fs/promises';
import { resolve, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = fileURLToPath(new URL('../', import.meta.url));
const resources = ['pet','pet_skin','pet_skin_category','element_type_combination','skill','skill_activation_item','soulmark','pet_advance','mintmark','mintmark_class'];
const base = resolve(root, 'data/offline');
await mkdir(base, { recursive: true });
async function json(path) { return JSON.parse(await readFile(path, 'utf8')); }
async function save(path, value) { await mkdir(dirname(path), { recursive:true }); await writeFile(path+'.part', typeof value==='string' || Buffer.isBuffer(value) ? value : JSON.stringify(value)); await rename(path+'.part',path); }
async function request(url) {
  for (let n=0;n<4;n++) {
    try {
      const r=await fetch(url,{signal:AbortSignal.timeout(45000)});
      if(r.ok) return r;
      if(r.status===404) throw Object.assign(new Error('HTTP 404'),{missing:true});
      throw new Error('HTTP '+r.status);
    } catch(e) { if(e.missing || n===3) throw e; await new Promise(r=>setTimeout(r,1000*(n+1))); }
  }
}
const catalogs={};
const manifest=await json(resolve(base,'catalog-manifest.json'));
for(const kind of resources) {
  const file=resolve(base,kind+'.json');
  catalogs[kind]=await json(file);
  if(catalogs[kind].length!==manifest.counts[kind]) throw new Error('本機資料不完整，請先匯入官方快照：'+kind);
  console.log(kind+': cached '+catalogs[kind].length);
}
if(process.argv.includes('--data-only')) process.exit(0);

const tasks=new Map();
function add(url,path) { tasks.set(path,{url,path}); }
for(const pet of catalogs.pet) for(const kind of ['head','body']) {
  for(const id of new Set([pet.id,pet.resource_id].filter(Boolean))) add(`https://newseer.61.com/web/monster/${kind}/${id}.png`,`assets/offline/monster/${kind}/${id}.png`);
}
for(const skin of catalogs.pet_skin) for(const kind of ['head','body']) {
  const id=kind==='head'&&skin.id===702?164:skin.id===840?1400812:skin.resource_id || `1400${skin.id}`;
  add(`https://newseer.61.com/web/monster/${kind}/${id}.png`,`assets/offline/monster/${kind}/${id}.png`);
}
for(const x of catalogs.mintmark) add(`https://seer.61.com/resource/countermark/icon/${x.id}.swf`,`assets/offline/mintmarks/${x.id}.swf`);
const failures=[]; let complete=0, bytes=0;
const previousFailures=new Map();
if(!process.argv.includes('--retry-missing')) {
  try { for(const failure of (await json(resolve(base,'media-report.json'))).failures) if(failure.error==='HTTP 404') previousFailures.set(failure.path,failure); } catch {}
}
async function download(task) {
  const file=resolve(root,task.path);
  const deployed=resolve(root,'artifacts/github-pages',task.path.replace(/\.png$/,'.webp'));
  try {const saved=await stat(deployed);if(saved.size){bytes+=saved.size;return;}}catch{}
  try { const s=await stat(file); if(s.size>0) { bytes+=s.size; return; } } catch {}
  if(previousFailures.has(task.path)) throw new Error('HTTP 404');
  const r=await request(task.url); const data=Buffer.from(await r.arrayBuffer());
  if(task.path.endsWith('.png') && data.subarray(0,8).toString('hex')!=='89504e470d0a1a0a') throw new Error('Invalid PNG');
  if(task.path.endsWith('.swf') && !['FWS','CWS','ZWS'].includes(data.subarray(0,3).toString())) throw new Error('Invalid SWF');
  await save(file,data); bytes+=data.length;
}
const queue=[...tasks.values()];
console.log('Media files: '+queue.length);
await Promise.all(Array.from({length:6},async()=>{
  while(queue.length) { const task=queue.shift(); try { await download(task); } catch(e) { failures.push({...task,error:e.message}); }
    complete++; if(complete%200===0) console.log(`Media ${complete}/${tasks.size}; ${(bytes/1024/1024).toFixed(1)} MB; missing ${failures.length}`);
  }
}));
await save(resolve(base,'media-report.json'),{downloadedAt:new Date().toISOString(),total:tasks.size,bytes,failures});
console.log(`Media complete: ${tasks.size-failures.length}/${tasks.size}, ${(bytes/1024/1024).toFixed(1)} MB`);
