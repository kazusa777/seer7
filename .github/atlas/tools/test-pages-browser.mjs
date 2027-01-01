import {createServer} from 'node:http';
import {readFile, stat, mkdir, writeFile} from 'node:fs/promises';
import {resolve, extname, sep} from 'node:path';
import {chromium} from 'playwright';
import assert from 'node:assert/strict';

const root=resolve('artifacts/github-pages');
const prefix='/seer-pages-test/';
const mime={'.html':'text/html','.js':'text/javascript','.css':'text/css','.json':'application/json','.webp':'image/webp','.png':'image/png','.svg':'image/svg+xml','.wasm':'application/wasm','.ico':'image/x-icon'};
const server=createServer(async(req,res)=>{
 try {
  const path=decodeURIComponent(new URL(req.url,'http://localhost').pathname);
  if(!path.startsWith(prefix)){res.writeHead(404).end();return;}
  const file=resolve(root,path.slice(prefix.length)||'index.html');
  if(!file.startsWith(root+sep)){res.writeHead(403).end();return;}
  const info=await stat(file);
  res.writeHead(200,{'Content-Type':mime[extname(file)]||'application/octet-stream','Content-Length':info.size});
  res.end(await readFile(file));
 }catch{res.writeHead(404).end();}
});
await new Promise(r=>server.listen(0,'127.0.0.1',r));
const origin='http://127.0.0.1:'+server.address().port;
const url=origin+prefix;
const browser=await chromium.launch({executablePath:process.env.ATLAS_CHROME,headless:true});
const errors=[],missing=[],escaped=[],requested=[];
try {
 const context=await browser.newContext({viewport:{width:1440,height:1000}});
 await context.route('**/*',route=>{
  const u=route.request().url();
  if(u.startsWith(url)||u.startsWith('data:')||u.startsWith('blob:'))return route.continue();
  escaped.push(u);return route.abort();
 });
 const page=await context.newPage();
 page.on('request',request=>requested.push(request.url()));
 page.on('pageerror',e=>errors.push(e.message));
 page.on('response',r=>{if(r.status()>=400)missing.push(new URL(r.url()).pathname.slice(prefix.length));});
 await page.goto(url);
 await page.click('#peakBackupGuide button');
 await page.locator('#ldRows .ld-titem.on').waitFor();
 const preset=JSON.parse(await readFile(resolve(root,'assets/peak/defaults.json'),'utf8'));
 assert.ok(Object.values(preset.teams).some(team=>team.id===preset.index.selected));
 assert.equal(await page.locator('#ldRows .ld-titem.on .ld-name').getAttribute('data-team'),preset.index.selected);
 await page.waitForFunction(()=>[...document.querySelectorAll('*')].some(e=>e.shadowRoot?.querySelector('#list .av img[src^="blob:"]')?.naturalWidth>0));
 const first=requested.map(u=>new URL(u).pathname);
 assert.equal(first.filter(p=>p.endsWith('/split/core.bin')).length,1,'Core must load only once');
 assert.equal(first.filter(p=>p.includes('/split/portraits-')).length,1,'Expected one portrait pack');
 assert.ok(!first.some(p=>p.endsWith('/catalog.json.bin')||p.endsWith('/workspace.json')),'Unexpected full/private catalog request');
 await page.click('button[data-lookup-mode=pet]');
 await page.waitForFunction(()=>document.querySelectorAll('#seer-lookup-results .seer-lookup-result').length>=72);
 await page.waitForFunction(()=>[...document.querySelectorAll('#seer-lookup-results .seer-lookup-result-thumbnail img')].slice(0,36).every(x=>x.complete&&x.naturalWidth>0&&x.src.endsWith('.webp')));
 await mkdir('tmp/pages-qa',{recursive:true});
 await page.screenshot({path:'tmp/pages-qa/desktop.png'});
 // Smaller initial batches must still expose the entire catalog when scrolling.
 const initialCount=await page.locator('#seer-lookup-results .seer-lookup-result').count();
 await page.locator('.seer-lookup-browse-sentinel').scrollIntoViewIfNeeded();
 await page.waitForFunction(count=>document.querySelectorAll('#seer-lookup-results .seer-lookup-result').length>count,initialCount);
 const ids=await page.locator('#seer-lookup-results .seer-lookup-result-id').allTextContents();
 assert.equal(new Set(ids).size,ids.length,'Duplicate paged results');
 await page.evaluate(()=>scrollTo(0,0));
 await page.locator('#seer-lookup-id').fill('5000');
 await page.waitForFunction(()=>document.querySelectorAll('#seer-lookup-results .seer-lookup-result').length===1);
 await page.locator('#seer-lookup-results .seer-lookup-result').click();
 await page.waitForFunction(()=>{const im=document.querySelector('#seer-pet-info-avatar');return im.src.includes('body/5000.webp')&&im.complete&&im.naturalWidth>0;});
 await page.waitForFunction(()=>[...document.querySelectorAll('.seer-pet-soulmark-image')].some(im=>im.complete&&im.naturalWidth>0&&im.src.includes('.webp')));
 await page.screenshot({path:'tmp/pages-qa/details.png'});
 await page.locator('#seer-pet-info-close').click();
 await page.locator('#atlas-clear-query').click();
 await page.locator('#seer-lookup-id').fill('4982');
 await page.waitForFunction(()=>document.querySelectorAll('#seer-lookup-results .seer-lookup-result').length===1);
 await page.locator('#seer-lookup-results .seer-lookup-result').click();
 await page.waitForFunction(()=>[...document.querySelectorAll('.matchup-row')].filter(r=>r.offsetWidth && r.querySelector('.matchup-tile')).length===2);
 await page.locator('#seer-pet-info-close').click();
 await page.locator('#atlas-clear-query').click();
 await page.locator('#seer-lookup-id').fill('4942');
 await page.waitForFunction(()=>document.querySelectorAll('#seer-lookup-results .seer-lookup-result').length===1);
 await page.locator('#seer-lookup-results .seer-lookup-result').click();
 const cycle=page.locator('.soul-cycle').first();
 await cycle.waitFor();
 assert.equal(await cycle.getAttribute('aria-expanded'),'true');
 for(const term of ['霜域血裝','支援','固定傷害']){
  assert.ok((await page.locator('.soul-glossary:visible b').allTextContents()).includes(term),term);
  await cycle.click();
 }
 assert.equal(await cycle.getAttribute('aria-expanded'),'true');
 assert.ok((await page.locator('.soul-glossary:visible b').allTextContents()).includes('霜域血裝'));
 await page.locator('#seer-pet-info-close').click();
 await page.locator('#atlas-clear-query').click();
 await page.locator('button[data-lookup-mode=seal]').click();
 await page.waitForFunction(()=>[...document.querySelectorAll('#seal-encyclopedia-content [data-mintmark-image-id] img')].some(x=>x.complete&&x.naturalWidth>0),null,{timeout:45000});
 assert.ok(!requested.some(url=>url.includes('/assets/vendor/ruffle/')),'Static mintmarks must not load the SWF runtime');
 const markSearch=page.locator('.seal-search input');
 assert.equal(await markSearch.getAttribute('placeholder'),'搜尋名稱或序號');
 await markSearch.fill('42357');
 const mark=page.locator('article.seal-card').filter({hasText:'42357'});
 await mark.waitFor();
 assert.deepEqual(await mark.locator('footer span').allTextContents(),['瓏域系列','全能刻印','二角']);
 assert.equal(await mark.locator('dd').last().textContent(),'175');
 await mark.click();
 assert.equal(await page.locator('dialog[open]').count(),0);
 await markSearch.fill('');
 await page.locator('button[data-lookup-mode=skin]').click();
 await page.waitForFunction(()=>document.querySelectorAll('#seer-lookup-results .seer-lookup-result').length>0);
 assert.equal(await page.locator('#seer-lookup-id').getAttribute('placeholder'),'搜尋名稱或序號');
 const skin=page.locator('#seer-lookup-results .seer-lookup-result').first();await skin.click();
 await page.locator('#atlas-skin-dialog').waitFor({state:'visible'});
 await page.waitForFunction(()=>{const im=document.querySelector('#seer-lookup-illustration-image');return im.complete&&im.naturalWidth>0&&im.src.includes('.webp');});
 await page.locator('#atlas-skin-dialog > button').click();
 await page.locator('button[data-lookup-mode=abnormal]').click();
 await page.waitForFunction(()=>document.querySelectorAll('.abnormal-card').length===45);
 await page.locator('.abnormal-card').first().click();
 assert.equal(await page.locator('#abnormal-detail-dialog,dialog[open]').count(),0);
 assert.ok(await page.locator('.abnormal-card .seal-card-description').first().isVisible());
 await page.locator('button[data-lookup-mode=pet]').click();
 for(const width of [900,390,320]){
  await page.setViewportSize({width,height:900});
  assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1),`overflow ${width}`);
 }
 await page.screenshot({path:'tmp/pages-qa/mobile.png'});
 await page.setViewportSize({width:1440,height:1000});
 await page.click('button[data-lookup-mode=peak]');

 assert.equal(await page.locator('#atlas-peak iframe').count(),0);
 const peak=page.locator('#atlas-peak');
 await peak.locator('.ld-name').first().waitFor();
 const rules=JSON.parse(await readFile('artifacts/github-pages/data/offline/peak-rules.json','utf8'));
 for(const code of ['tw','cn']){
  await peak.locator('#peak-region button[data-server='+code+']').click();
  for(const mode of ['competitive','expert','master']){
   await peak.locator('#peak-mode button[data-mode='+mode+']').click();
   assert.equal(await peak.locator('#ld-mode [aria-pressed=true]').getAttribute('data-mode'),mode);
   const badges=await peak.locator('#list li[data-k]').evaluateAll(cards=>Object.fromEntries(
    cards.map(card=>[card.dataset.k,card.querySelector('.corner-rule,.master-score')?.getAttribute('aria-label')])));
   for(const [key,ids] of Object.entries(rules[code][mode].groups)){
    const label=({ban:'禁止',ban2:'限2',ban3:'限3'})[key]||key+'點';
    for(const id of ids)assert.equal(badges[id],label,code+' '+mode+' #'+id);
   }
   if(mode==='master'){
    const total=await peak.locator('#ldRows [data-area=main] .master-score').evaluateAll(xs=>xs.reduce((a,b)=>a+parseInt(b.getAttribute('aria-label')),0));
    assert.equal(Number(await peak.locator('#ldStats b').first().textContent()),total);
   }
  }
 }
 await peak.locator('#peak-skills').getByText(/爆擊率/).first().waitFor({state:'attached'});
 await page.click('#btnEdit');await peak.locator('#editModal').waitFor();
 await page.keyboard.press('Escape');
 await page.click('button[data-lookup-mode=pet]');
 await page.click('button[data-lookup-mode=peak]');
 assert.equal(await peak.locator('.peak-page').count(),1);
 const known=new Set(JSON.parse(await readFile(resolve(root,'data/offline/media-report.json'),'utf8')).failures.flatMap(x=>[x.path,x.path.replace(/\.png$/,'.webp')]));
 for(const file of missing)assert.ok(known.has(file),'Unexpected missing asset: '+file);
 assert.deepEqual(errors,[]);assert.deepEqual(escaped,[]);
 const report={errors,escaped,knownMissing:[...new Set(missing)],checks:['repository subpath','WebP portraits','WebP full artwork','WebP soulmarks','search','soul glossary','mintmark rendering','skin artwork','abnormal summary cards','mobile layout','peak rules and totals']};
 await writeFile('tmp/pages-qa/results.json',JSON.stringify(report,null,2));console.log(JSON.stringify(report));
}finally{await browser.close();await new Promise(r=>server.close(r));}
