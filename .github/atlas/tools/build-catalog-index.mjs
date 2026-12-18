import {readFile,writeFile,mkdir,stat,rename} from 'node:fs/promises';
const base=new URL('../data/offline/',import.meta.url),output=new URL('catalog/',base);
const kinds=['pet','skill','soulmark'];
const fingerprint=[];
for(const kind of kinds){const info=await stat(new URL(kind+'.json',base));fingerprint.push(`${kind}:${info.size}:${info.mtimeMs}`);}
const signature=fingerprint.join('|');
try{if(JSON.parse(await readFile(new URL('manifest.json',output),'utf8')).signature===signature){console.log('本機圖鑑索引已就緒');process.exit(0);}}catch{}
const manifest={version:1,signature,resources:{}};
for(const kind of kinds){
 const records=JSON.parse(await readFile(new URL(kind+'.json',base),'utf8'));
 const chunks=new Map();
 const index=records.map(record=>{
  const bucket=Math.floor(record.id/100);if(!chunks.has(bucket))chunks.set(bucket,{});chunks.get(bucket)[record.id]=record;
  return kind==='pet'?{id:record.id,name:record.name,type:record.type,resource_id:record.resource_id,advance:record.advance}: {id:record.id,...(record.name?{name:record.name}:{})};
 });
 const directory=new URL(kind+'/',output);await mkdir(directory,{recursive:true});
 await writeFile(new URL(kind+'.index.json',output),JSON.stringify(index));
 for(const [id,data] of chunks)await writeFile(new URL(id+'.json',directory),JSON.stringify(data));
 manifest.resources[kind]={count:records.length,index:kind+'.index.json',chunkSize:100};
}
await writeFile(new URL('manifest.json.part',output),JSON.stringify(manifest));await rename(new URL('manifest.json.part',output),new URL('manifest.json',output));
console.log('已建立精簡清單與按需載入的詳細資料');
