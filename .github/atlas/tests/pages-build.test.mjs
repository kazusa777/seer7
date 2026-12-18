import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile,readdir,stat} from 'node:fs/promises';
import {resolve} from 'node:path';
const root=resolve(import.meta.dirname,'..');
const read=async path=>JSON.parse(await readFile(resolve(root,path),'utf8'));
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
