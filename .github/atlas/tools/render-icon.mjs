import {createDevServer} from './dev-server.mjs';
import {readFileSync} from 'node:fs';
import {resolve} from 'node:path';
const {chromium}=await import(process.env.ATLAS_PLAYWRIGHT||'playwright');
const data=readFileSync(0);
const server=createDevServer(resolve(process.argv[2]));
await new Promise(r=>server.listen(0,'127.0.0.1',r));
const origin='http://127.0.0.1:'+server.address().port;
const browser=await chromium.launch({executablePath:process.env.ATLAS_CHROME,headless:true});
try{
 const page=await browser.newPage();
 await page.route('**/*',route=>{
   const u=route.request().url();
   if(u===origin+'/icon.html')return route.fulfill({contentType:'text/html',body:'<!doctype html><body></body>'});
   if(u===origin+'/assets/offline/mintmarks/1.swf')return route.fulfill({contentType:'application/x-shockwave-flash',body:data});
   if(u.startsWith(origin+'/js/')||u.startsWith(origin+'/assets/vendor/'))return route.continue();
   return route.abort();
 });
 await page.goto(origin+'/icon.html');
 const png=await page.evaluate(async()=> (await import('./js/seer-mintmark-renderer.js')).getMintmarkImage(1));
 if(!png?.startsWith('data:image/png;base64,'))throw Error('No icon pixels');
 process.stdout.write(Buffer.from(png.split(',')[1],'base64'));
}finally{await browser.close();server.close()}
