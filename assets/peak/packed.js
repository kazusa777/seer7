// Only static catalog packs use this cache. Never include workspace data.
const base=new URL('./split/',import.meta.url);
let versions,core;
async function fetchPack(name){
  versions??=fetch(new URL('versions.json',base),{cache:'no-cache'}).then(response=>{
    if(!response.ok)throw Error('無法讀取巔峰資料版本');
    return response.json();
  }).catch(error=>{versions=null;throw error});
  const hash=(await versions)[name];
  if(!/^[A-Za-z0-9+/]{43}=$/.test(hash))throw Error('缺少巔峰資料版本 '+name);
  const url=new URL(name+'.bin',base);
  url.searchParams.set('v',hash);
  const response=await fetch(url,{cache:'force-cache',integrity:'sha256-'+hash});
  if(!response.ok)throw Error('缺少巔峰資料 '+name);
  return new Response(response.body.pipeThrough(new DecompressionStream('gzip'))).json();
}
export function preloadCore(){
  return core??=fetchPack('core');
}
export async function readPacked(name){
  if(name!=='core')return fetchPack(name);
  // Share the early request even when it failed before the view mounted.
  const pending=preloadCore();
  try{return await pending}finally{if(core===pending)core=null}
}
