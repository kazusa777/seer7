import {chromium} from 'playwright';
import {createDevServer} from './dev-server.mjs';
import {resolve} from 'node:path';
import {readdir,mkdir,writeFile,access} from 'node:fs/promises';
const root=resolve('artifacts/github-pages'),output=resolve('tmp/mintmark-prerender');await mkdir(output,{recursive:true});
const files=new Set(await readdir(resolve(root,'assets/offline/mintmarks')));
const ids=[...files].filter(x=>x.endsWith('.swf') && (!process.argv.includes('--missing-webp') || !files.has(x.replace(/\.swf$/,'.webp')))).map(x=>Number(x.slice(0,-4))).sort((a,b)=>b-a);
if (!ids.length) process.exit(0);
const renderer = await access(resolve(root,'js/seer-mintmark-renderer.js')).then(()=> './js/seer-mintmark-renderer.js',()=> './js/seer-mintmark-images.js');
const server=createDevServer(root);await new Promise(r=>server.listen(0,'127.0.0.1',r));const origin='http://127.0.0.1:'+server.address().port;
const browser=await chromium.launch({executablePath:process.env.ATLAS_CHROME,headless:true});
let done=0;const failures=[];
try{
 await Promise.all(Array.from({length:3},async()=>{
  const page=await browser.newPage({viewport:{width:300,height:250}});
  await page.route('**/render-test.html',route=>route.fulfill({contentType:'text/html',body:'<!doctype html><html><body></body></html>'}));
  await page.goto(origin+'/render-test.html');
  await page.evaluate(async (path)=>{globalThis.renderMintmark=(await import(path)).getMintmarkImage;},renderer);
  while(ids.length){const id=ids.shift();try{
   try{await access(resolve(output,id+'.png'));done++;continue;}catch{}
   const data=await page.evaluate(async id=>await globalThis.renderMintmark(id),id);
   if(!data?.startsWith('data:image/png;base64,'))throw new Error('No rendered pixels');
   await writeFile(resolve(output,id+'.png'),Buffer.from(data.split(',')[1],'base64'));done++;
  }catch(error){failures.push({id,message:error.message});}
  if((done+failures.length)%100===0)console.log(JSON.stringify({done,failed:failures.length,remaining:ids.length}));
  }
 }));
 await writeFile(resolve(output,'report.json'),JSON.stringify({done,failures},null,2));console.log(JSON.stringify({done,failures}));
}finally{await browser.close();await new Promise(r=>server.close(r));}
