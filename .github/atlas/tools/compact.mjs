// Run on a deployment tree, never on the editable PNG source.
import {readFileSync as read, writeFileSync as write, existsSync, readdirSync, unlinkSync, realpathSync, copyFileSync} from 'node:fs';
import {resolve,relative,dirname} from 'node:path';
import {createHash} from 'node:crypto';
import {gzipSync,gunzipSync} from 'node:zlib';
import {build} from 'esbuild';
import assert from 'node:assert/strict';
const root=realpathSync(process.argv[2]), expand=process.argv[3]==='expand';
process.chdir(root);
assert(existsSync('js/runtime') && existsSync('assets/peak/local.js'));
const groups={head:'monster/head',body:'monster/body',mark:'mintmarks',swf:'mintmarks'};
const mapFile='js/media-map.js', prefix='const aliases=';
const old=existsSync(mapFile)?JSON.parse(read(mapFile,'utf8').split('\n')[0].trimEnd().slice(prefix.length,-1)):{};
const aliases={}, pending=[];
let saved=0;
for(const [kind,folder] of Object.entries(groups)){
 const dir='assets/offline/'+folder,ext=kind==='swf'?'.swf':'.webp';
 const path=id=>{assert(/^\d+$/.test(id));return dir+'/'+id+ext};
 for(const [id,target] of Object.entries(old[kind]||{})){
  if(!existsSync(path(id)))copyFileSync(path(target),path(id));
 }
 if(expand)continue;
 const seen=new Map(),map=aliases[kind]={};
 for(const file of readdirSync(dir).filter(x=>x.endsWith(ext)).sort((a,b)=>parseInt(a)-parseInt(b))){
  const id=file.slice(0,-ext.length),p=path(id),bytes=read(p);
  const hash=createHash('sha256').update(bytes).digest('hex');
  if(!seen.has(hash)){seen.set(hash,id);continue}
  const target=seen.get(hash);
  assert(bytes.equals(read(path(target))));
  map[id]=target;pending.push([p,path(target)]);saved+=bytes.length;
 }
 console.log(kind,Object.keys(map).length);
}
const base='data/offline/';
const selected=['pet','skill','soulmark','mintmark'].map(x=>base+x+'.json');
selected.push('assets/peak/catalog.json');
for(const dir of ['details','catalog/pet','catalog/skill','catalog/soulmark','catalog/mintmark']){
 const folder=base+dir;
 for(const name of readdirSync(folder))if(/^\d+\.json(?:\.bin)?$/.test(name))selected.push(folder+'/'+name.replace(/\.bin$/,''));
}
for(const p of new Set(selected)){
 const packed=p+'.bin';
 if(expand){if(!existsSync(p)&&existsSync(packed))write(p,gunzipSync(read(packed)));continue}
 if(!existsSync(p)){JSON.parse(gunzipSync(read(packed)));continue}
 const raw=read(p);JSON.parse(raw);
 const compressed=gzipSync(raw,{level:9});
 write(packed,compressed);
 assert(gunzipSync(read(packed)).equals(raw));
 pending.push([p,packed]);saved+=raw.length-compressed.length;
}
if(expand)process.exit(0);
write(mapFile,prefix+JSON.stringify(aliases)+';\nexport function mediaId(kind,id){return aliases[kind]?.[id] ?? id;}\n');
function patch(p,fn){const s=read(p,'utf8');const next=fn(s);if(next!==s)write(p,next)}
for(const p of ['js/lookup/skin-image.js','js/seer-lookup.js','js/seer-mintmark-images.js','js/seer-mintmark-renderer.js']){
 patch(p,s=>{
 if(s.includes('import {mediaId}'))return s;
 const src=p.includes('/lookup/')?'../':'./';
 return "import {mediaId} from '"+src+"media-map.js';\n"+s
 .replace(/monster\/(head|\$\{(?:kind|part)\})\/\$\{encodeURIComponent\(([^)]+)\)/g,(all,kind,id)=>all.replace('encodeURIComponent('+id+')','encodeURIComponent(mediaId('+(kind==='head'?"'head'":kind.slice(2,-1))+','+id+'))'))
 .replaceAll("mintmarks/'+Number(id)+'.webp","mintmarks/'+mediaId('mark',Number(id))+'.webp")
 .replace('${Number(id)}.swf',"${mediaId('swf',Number(id))}.swf");
 });
}
for(const [file,count] of [['js/lookup/skin-image.js',1],['js/seer-lookup.js',4],['js/seer-mintmark-images.js',2],['js/seer-mintmark-renderer.js',1]]){
 assert.equal(read(file,'utf8').split('mediaId(').length-1,count,file);
}
patch('assets/peak/local.js',s=>s.includes('window.peakMediaId')?s:
 "import {mediaId} from '../../js/media-map.js';\nimport {unpack} from '../../js/unpack.js';\nwindow.peakMediaId=mediaId;\n"+s.replace("read('catalog.json')","fetch('catalog.json.bin').then(unpack)"));
patch('assets/peak/view.js',s=>s.replace("'+kind+'/'+Number(id)+'.'+window.peakFormat","'+kind+'/'+window.peakMediaId(kind,Number(id))+'.'+window.peakFormat"));
patch('js/local-data.js',s=>s.includes("import {unpack}")?s:"import {unpack} from './unpack.js';\n"+s
 .replace('${info.petDetails}/${id}.json','${info.petDetails}/${id}.json.bin')
 .replace("catalog/'+key+'.json'","catalog/'+key+'.json.bin'")
 .replace('const bundle = await response.json()','const bundle = await unpack(response)')
 .replace(/(chunks\.set\(key,[\s\S]*?)return response\.json\(\);/,'$1return unpack(response);'));
// Keep matchup rows in sync with new combinations, preserving manual single-type rules.
const chartFile='js/seer-type-data.js';
const chartText=read(chartFile,'utf8');
const start=chartText.indexOf('{',chartText.indexOf('export const SEER_TYPE_DATA'));
assert(start>=0);
const chart=JSON.parse(chartText.slice(start).trim().replace(/;$/,''));
const byId=new Map(chart.combinations.map(row=>[row.id,row]));
const elements=JSON.parse(read('data/offline/element_type_combination.json','utf8'));
let added=0;
for(const row of elements){
 if(byId.has(row.id))continue;
 const parts=[row.primary,row.secondary].map(part=>byId.get(part?.id));
 assert(row.is_double && parts.every(p=>p && !p.isDouble && chart.singleRelations[p.name]),'缺少單屬性克制規則 '+row.id);
 const types=parts.map(p=>p.name);
 const item={id:row.id,name:types.join(' '),isDouble:true,primary:types[0],secondary:types[1],types};
 chart.combinations.push(item);
 byId.set(item.id,item);
 added++;
}
if(added){
 chart.combinations.sort((a,b)=>a.id-b.id);
 write(chartFile,chartText.slice(0,start)+JSON.stringify(chart,null,2)+';\n');
 console.log('新增克制組合',added);
}
const out=root;
const built=await build({absWorkingDir:out,entryPoints:['js/atlas-main.js'],outdir:resolve(out,'js/runtime'),entryNames:'app-[hash]',chunkNames:'chunk-[hash]',bundle:true,splitting:true,format:'esm',target:'es2022',minify:true,metafile:true,plugins:[{name:'preserve-resource-bases',setup(api){api.onLoad({filter:/\.(js|mjs)$/},async args=>{let contents=read(args.path,'utf8');const logical=relative(out,args.path).split('\\').join('/');contents=contents.replaceAll('import.meta.url',`new URL(${JSON.stringify('./'+logical)},document.baseURI).href`);return {contents,loader:'js'};});}}]});
const entry=Object.keys(built.metafile.outputs).find(name=>built.metafile.outputs[name].entryPoint==='js/atlas-main.js');assert.match(entry,/^js\/runtime\/app-[\w-]+\.js$/);

patch('index.html',html=>{
 const previous=html.match(/js\/runtime\/app-[\w-]+\.js/)?.[0];assert(previous);
 // Regenerate hints on every build so hashes always match the active entry.
 const hints=Object.entries(built.metafile.outputs)
   .filter(([name,output])=>name!==entry && (output.entryPoint==='assets/peak/local.js'||!output.entryPoint))
   .filter(([name])=>built.metafile.outputs[entry].imports.some(i=>i.path===name && i.kind==='import-statement') || built.metafile.outputs[name].entryPoint==='assets/peak/local.js')
   .map(([name])=>'<link data-atlas-hint rel="modulepreload" href="./'+name+'"/>').join('');
 return html.replaceAll(previous,entry).replace(/<link data-atlas-hint [^>]+>/g,'').replace('</head>',hints+'</head>');
});
for(const [p,target] of pending){
 assert(realpathSync(p)===resolve(p) && !relative(root,p).startsWith('..'));
 assert(read(p).equals(target.endsWith('.bin')?gunzipSync(read(target)):read(target)));
}
for(const [p] of pending)unlinkSync(p);
const active=new Set(Object.keys(built.metafile.outputs).map(p=>resolve(p)));
const retained=new Set(JSON.parse(process.env.ATLAS_RETAIN_RUNTIME || '[]'));
for(const file of readdirSync('js/runtime')){
 const p=resolve('js/runtime',file);
 if(!retained.has(file) && /^(app|chunk)-[A-Z0-9]{8}\.js$/.test(file)&&!active.has(p)&&realpathSync(p)===p)unlinkSync(p);
}
console.log('Active entry',entry,'saved',saved);
