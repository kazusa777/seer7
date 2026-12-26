import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile,readdir,stat} from 'node:fs/promises';
import {resolve} from 'node:path';
const root=resolve(import.meta.dirname,'..');
import {gunzipSync} from 'node:zlib';
const read=async path=>{
 const file=resolve(root,path);
 if(path.startsWith('artifacts/github-pages/data/offline/details/'))
   return JSON.parse(gunzipSync(await readFile(file+'.bin')));
 return JSON.parse(await readFile(file,'utf8'));
};
test('deployment detail bundles retain every pet and all referenced effect records',async()=>{
 const kinds=['pet','skill','soulmark','skill_activation_item','pet_advance','element_type_combination'];
 const records=Object.fromEntries(await Promise.all(kinds.map(async kind=>[kind,await read(`data/offline/${kind}.json`)])));
 const maps=Object.fromEntries(Object.entries(records).map(([kind,rows])=>[kind,new Map(rows.map(row=>[row.id,row]))]));
 for(const pet of records.pet){
  const bundle=await read(`artifacts/github-pages/data/offline/details/${pet.id}.json`);
  assert.deepEqual(bundle.pet,pet);
  const refs={skill:pet.skill?.map(x=>x.skill?.id)||[],soulmark:pet.soulmark?.map(x=>x.id)||[],skill_activation_item:pet.skill?.map(x=>x.skill_activation_item?.id)||[],pet_advance:[pet.advance?.id],element_type_combination:[pet.type?.id]};
  for(const [kind,ids] of Object.entries(refs))assert.deepEqual(bundle.related[kind],[...new Set(ids)].map(id=>maps[kind].get(id)).filter(Boolean));
 }
 const index=await read('artifacts/github-pages/data/offline/catalog/pet.index.json');
 assert.deepEqual(index.map(x=>[x.id,x.name,x.type?.id,x.advance?.id]),records.pet.map(x=>[x.id,x.name,x.type?.id,x.advance?.id]));
});
test('published assets stay within the Pages budget without counting local Git history',async()=>{
 async function sizes(dir){let total=0;for(const entry of await readdir(dir,{withFileTypes:true})){if(entry.name==='.git')continue;const file=resolve(dir,entry.name);if(entry.isDirectory())total+=await sizes(file);else{const size=(await stat(file)).size;assert.ok(size<100*1024**2,file);total+=size;}}return total;}
 assert.ok(await sizes(resolve(root,'artifacts/github-pages'))<1_000_000_000);
});
test('packed catalogs, media aliases and public defaults are usable',async()=>{
 const site=resolve(root,'artifacts/github-pages');
 const raw=async p=>gunzipSync(await readFile(resolve(site,p+'.bin')));
 for(const kind of ['pet','skill','soulmark','mintmark']){
   const source=await readFile(resolve(root,'data/offline/'+kind+'.json'));
   assert.ok((await raw('data/offline/'+kind+'.json')).equals(source),kind);
   const items=JSON.parse(source);
   const folder='data/offline/catalog/'+kind;
   const chunks=new Map();
   for(const item of items){
     const bucket=Math.floor(item.id/100);
     if(!chunks.has(bucket))chunks.set(bucket,JSON.parse(await raw(folder+'/'+bucket+'.json')));
     assert.deepEqual(chunks.get(bucket)[item.id],item);
   }
 }
 const aliases=JSON.parse((await readFile(resolve(site,'js/media-map.js'),'utf8')).split('\n')[0].split('=')[1].split(';')[0]);
 for(const [kind,folder] of Object.entries({head:'monster/head',body:'monster/body',mark:'mintmarks',swf:'mintmarks'})){
   const names=new Set(await readdir(resolve(site,'assets/offline',folder)));
   for(const target of Object.values(aliases[kind]))assert.ok(names.has(target+(kind==='swf'?'.swf':'.webp')),kind+' '+target);
 }
 const seed=await read('artifacts/github-pages/assets/peak/defaults.json');
 assert.ok(!Object.values(seed.teams).some(team=>['樹海冰律','樹海冰律-2'].includes(team.name)));
 assert.ok(JSON.parse(await raw('assets/peak/catalog.json')).systems.length);
});
