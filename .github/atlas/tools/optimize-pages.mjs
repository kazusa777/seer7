import {build,transform} from 'esbuild';
import {realpath,readFile,writeFile,mkdir,readdir} from 'node:fs/promises';
import {resolve,relative,dirname,posix} from 'node:path';
import {createHash} from 'node:crypto';
import {pathToFileURL} from 'node:url';
import assert from 'node:assert/strict';

const root=resolve(import.meta.dirname,'..'),out=await realpath(resolve(root,'artifacts/github-pages'));
const read=p=>readFile(resolve(root,p),'utf8');
const write=async(p,text)=>{const target=resolve(out,p);await mkdir(dirname(target),{recursive:true});await writeFile(target,text);};
const json=async p=>JSON.parse(await read(p));
const kinds=['pet','skill','soulmark','skill_activation_item','pet_advance','element_type_combination'];
const data=Object.fromEntries(await Promise.all(kinds.map(async kind=>[kind,await json('data/offline/'+kind+'.json')])));
const byKind=Object.fromEntries(Object.entries(data).map(([kind,rows])=>[kind,new Map(rows.map(row=>[row.id,row]))]));
const manifest=await json('data/offline/catalog/manifest.json');manifest.petDetails='details';
const marks=await json('data/offline/mintmark.json'),markChunks=new Map();
for(const mark of marks){const bucket=Math.floor(mark.id/100);if(!markChunks.has(bucket))markChunks.set(bucket,{});markChunks.get(bucket)[mark.id]=mark;}
await write('data/offline/catalog/mintmark.index.json',JSON.stringify(marks.map(({id,name,is_hidden})=>({id,name,is_hidden}))));
for(const [bucket,records] of markChunks)await write(`data/offline/catalog/mintmark/${bucket}.json`,JSON.stringify(records));
manifest.resources.mintmark={count:marks.length,index:'mintmark.index.json',chunkSize:100};
let detailBytes=0;
for(const pet of data.pet){
 const ids={skill:pet.skill?.map(x=>x.skill?.id)||[],soulmark:pet.soulmark?.map(x=>x.id)||[],skill_activation_item:pet.skill?.map(x=>x.skill_activation_item?.id)||[],pet_advance:[pet.advance?.id],element_type_combination:[pet.type?.id]};
 const related=Object.fromEntries(Object.entries(ids).map(([kind,list])=>[kind,[...new Set(list)].map(id=>byKind[kind].get(id)).filter(Boolean)]));
 const text=JSON.stringify({pet,related});detailBytes+=Buffer.byteLength(text);await write(`data/offline/details/${pet.id}.json`,text);
}
const index=data.pet.map(p=>({id:p.id,name:p.name,type:p.type?{id:p.type.id}:null,...(p.advance?{advance:{id:p.advance.id}}:{})}));
await write('data/offline/catalog/pet.index.json',JSON.stringify(index));
await write('data/offline/catalog/manifest.json',JSON.stringify(manifest));
await write('js/local-data.js',(await read('js/local-data.js')).replace(/let manifestPromise=Promise\.resolve\(.*\);/,`let manifestPromise=Promise.resolve(${JSON.stringify(manifest)});`));
// Soulmark lookup only needs the local path; omit long source URLs from browser downloads.
const soulmarks=await json('data/offline/soulmark-images.json');
await write('data/offline/soulmark-images.json',JSON.stringify(Object.fromEntries(Object.entries(soulmarks).map(([id,x])=>[id,{path:x.path?.replace(/\.png$/,'.webp')}]))));

// Retain the complete Taiwan-to-mainland search dictionaries. Limit display-only
// phrases to the shipped text corpus, checking parity against the full converter.
const strings=new Set();function collect(x){if(typeof x==='string'&&/[^\x00-\x7f]/.test(x))strings.add(x);else if(x&&typeof x==='object')Object.values(x).forEach(collect);}
for(const file of await readdir(resolve(root,'data/offline')))if(file.endsWith('.json'))collect(await json('data/offline/'+file));
collect(await json('data/abnormal.json'));
for(const file of ['index.html','js/atlas-main.js','js/lookup/pet-info-view.js'])strings.add(await read(file));
const corpus=[...strings].join('\n');
const originalOpencc=await read('assets/vendor/opencc.js');
let kept=0,total=0;
let opencc=originalOpencc.replace(/var STPhrases = (".*");/,(_,literal)=>{
 const phrases=JSON.parse(literal).split('|');total=phrases.length;
 const used=phrases.filter(x=>corpus.includes(x.split(' ')[0]));kept=used.length;
 return 'var STPhrases = '+JSON.stringify(used.join('|'))+';';
}).replace('const Converter = ConverterBuilder(Locale);','const Converter = ConverterBuilder({from:{cn:from_cn,tw:from_tw},to:{cn:to_cn,tw:to_tw}});')
 .replace('export { Converter, ConverterFactory, CustomConverter, HTMLConverter, Locale, Trie };','export { Converter };');
const fast=await transform(opencc,{loader:'js',minify:true,treeShaking:true,format:'esm'});
await write('assets/vendor/opencc-fast.mjs',fast.code);
const fullConverter=(await import(pathToFileURL(resolve(root,'assets/vendor/opencc.js')))).Converter({from:'cn',to:'tw'});
const fastConverter=(await import(pathToFileURL(resolve(out,'assets/vendor/opencc-fast.mjs')))).Converter({from:'cn',to:'tw'});
for(const value of strings)assert.equal(fastConverter(value),fullConverter(value),'Traditional Chinese conversion changed');
await write('js/atlas-main.js',(await read('js/atlas-main.js')).replace('../assets/vendor/opencc.js','../assets/vendor/opencc-fast.mjs'));

// Pre-rendered marks avoid loading Ruffle/WASM. Keep a lazy fallback for source gaps.
const staticMarks=(await readdir(resolve(out,'assets/offline/mintmarks'))).filter(name=>name.endsWith('.webp')).map(name=>Number(name.slice(0,-5)));
if(staticMarks.length>4){

 await write('js/seer-mintmark-images.js',`const ids=new Set(${JSON.stringify(staticMarks)});
let renderer; const fallback=()=>renderer??=import('./seer-mintmark-renderer.js');
export async function getMintmarkImage(id){return ids.has(Number(id))?new URL('../assets/offline/mintmarks/'+Number(id)+'.webp',import.meta.url).href:(await fallback()).getMintmarkImage(id);}
export function observeMintmarkImage(slot,id){slot.dataset.mintmarkImageId=id;if(!ids.has(Number(id))){void fallback().then(module=>{if(slot.isConnected)module.observeMintmarkImage(slot,id);});return;}const image=document.createElement('img');image.alt='';image.width=image.height=50;image.loading='lazy';image.decoding='async';image.src=new URL('../assets/offline/mintmarks/'+Number(id)+'.webp',import.meta.url).href;slot.replaceChildren(image);slot.setAttribute('aria-label','刻印圖片');}
export function unobserveMintmarkImages(root){if(renderer)void renderer.then(module=>module.unobserveMintmarkImages(root));}`);
}

// Bundle modules without breaking module-relative data and image URLs.
const built=await build({absWorkingDir:out,entryPoints:['js/atlas-main.js'],outdir:resolve(out,'js/runtime'),entryNames:'app-[hash]',chunkNames:'chunk-[hash]',bundle:true,splitting:true,format:'esm',target:'es2022',minify:true,metafile:true,plugins:[{name:'preserve-resource-bases',setup(api){api.onLoad({filter:/\.(js|mjs)$/},async args=>{let contents=await readFile(args.path,'utf8');const logical=relative(out,args.path).split('\\').join('/');contents=contents.replaceAll('import.meta.url',`new URL(${JSON.stringify('./'+logical)},document.baseURI).href`);return {contents,loader:'js'};});}}]});
const entry=Object.keys(built.metafile.outputs).find(name=>built.metafile.outputs[name].entryPoint==='js/atlas-main.js');assert.match(entry,/^js\/runtime\/app-[\w-]+\.js$/);

const html=await read('index.html');
const previous=html.match(/js\/runtime\/app-[\w-]+\.js/)?.[0];
assert.ok(previous);
await write('index.html',html.replaceAll(previous,entry));
console.log({detailBytes,kept,total,entry});