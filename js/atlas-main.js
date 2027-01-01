import {initLanguage} from './atlas-language.js';
import {initSelectionPickers} from './shared/selection-picker.js';
import {createChineseConverters} from './shared/chinese.js';
import {Converter} from '../assets/vendor/opencc-fast.mjs';
import {localJson} from './local-data.js';
import {initSeerLookup} from './seer-lookup.js';
import {getSeerServerSettings} from './seer-server-settings.js';

const converters=createChineseConverters(Converter);
const sections={pet:'seer-lookup-section',skin:'seer-lookup-section',seal:'seal-encyclopedia-section',abnormal:'abnormal-encyclopedia-section',peak:'atlas-peak'};
const labels={pet:'精靈圖鑑',skin:'皮膚圖鑑',seal:'刻印圖鑑',abnormal:'抗性圖鑑',peak:'巔峰圖鑑'};
let current='pet';
const instances=new Map(),pending=new Map();
const lookup=initSeerLookup({activateTab,...converters,fetchSeerJson:localJson});
async function feature(mode) {
 if(instances.has(mode))return instances.get(mode);
 if(!pending.has(mode))pending.set(mode,(async()=>{
  const root=document.getElementById(sections[mode]);let instance;
  if(mode==='peak'){
   root.setAttribute('aria-busy','true');
   const placeholder=document.createElement('progress');
   placeholder.setAttribute('aria-label','載入巔峰圖鑑');
   placeholder.style.cssText='display:block;width:100%;height:4px;accent-color:var(--primary)';
   const delay=setTimeout(()=>root.prepend(placeholder),180);
   try{
    const {mountPeak}=await import('../assets/peak/local.js');
    instance=await mountPeak(root,converters,syncLanguage);
   }finally{
    clearTimeout(delay);
    placeholder.remove();
    root.removeAttribute('aria-busy');
   }
  }
  if(mode==='seal'){const {initSeerMintmarks}=await import('./seer-mintmarks.js');instance=initSeerMintmarks(root,{...converters,getSeerServerSettings});}

  if(mode==='abnormal'){const {initSeerAbnormal}=await import('./seer-abnormal.js');instance=initSeerAbnormal(root,{normalize:converters.convertToSimplifiedChinese});}
  instances.set(mode,instance);initSelectionPickers();return instance;
 })().finally(()=>pending.delete(mode)));
 return pending.get(mode);
}
async function activateTab(id) {
 const mode=id===sections.pet?lookup.getMode():Object.keys(sections).find(key=>sections[key]===id);
 if(mode)return choose(mode);
}
async function choose(mode) {
 if(!Object.hasOwn(sections,mode))mode='pet';
 try{if(window.parent===window)localStorage.setItem('seer7.lastCatalog',mode)}catch{}
 current=mode;document.body.dataset.catalog=mode;
 updateDensityButton();
 document.title=mode==='peak'?'賽爾號圖鑑｜精靈、皮膚、刻印與巔峰圖鑑 seer7':`${labels[mode]}｜賽爾號圖鑑 · seer7`;
 document.getElementById('atlas-feedback').hidden=true;
 for(const id of new Set(Object.values(sections)))document.getElementById(id).hidden=id!==sections[mode];
 for(const button of document.querySelectorAll('[data-lookup-mode]')){
  const active=button.dataset.lookupMode===mode;button.classList.toggle('is-active',active);button.setAttribute('aria-selected',String(active));
 }
 if(mode!=='abnormal')instances.get('abnormal')?.deactivate();
 if(mode==='pet'||mode==='skin'){
  lookup.setMode(mode);lookup.browseLatestIfEmpty();syncClear();return;
 }
 try{
  const instance=await feature(mode);if(current===mode)await instance.load();
 }catch(error){
  if(current!==mode)return;
  const message=document.getElementById('atlas-feedback');message.hidden=false;message.textContent='載入失敗，請再次點選圖鑑重試：'+error.message;
 }
}
document.querySelectorAll('[data-lookup-mode]').forEach(button=>button.addEventListener('click',()=>void choose(button.dataset.lookupMode)));
document.addEventListener('atlas:systems',async ({detail})=>{
 await choose('peak');
 if(current==='peak')instances.get('peak')?.showSystems(detail);
});
const query=document.getElementById('seer-lookup-id'),clear=document.getElementById('atlas-clear-query');
function syncClear(){clear.hidden=!query.value;}
query.addEventListener('input',syncClear);
clear.addEventListener('click',()=>{query.value='';query.dispatchEvent(new Event('input',{bubbles:true}));query.focus();});
const density=document.getElementById('atlas-density');
const themeButton=document.getElementById('atlas-theme');
function setTheme(dark){
 document.body.dataset.theme=dark?'dark':'light';
 themeButton.innerHTML='<svg viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round">'+(dark?'<circle cx="12" cy="12" r="4"/><path d="M12 2v2m0 16v2M2 12h2m16 0h2M5 5l1.5 1.5m11 11L19 19M5 19l1.5-1.5m11-11L19 5"/>':'<path d="M20 14a9 9 0 0 1-10-11 9 9 0 1 0 10 11Z"/>')+'</svg>'+(dark?'淺色模式':'深色模式');
 try{localStorage.setItem('seer-theme',document.body.dataset.theme)}catch{}
}
let dark=false;
try{dark=localStorage.getItem('seer-theme')==='dark'}catch{}
setTheme(dark);
themeButton.addEventListener('click',()=>setTheme(document.body.dataset.theme!=='dark'));
const mobileDensity = matchMedia('(max-width: 960px)');
const densityKey = () => mobileDensity.matches ? 'seer-ui-density-mobile' : 'seer-ui-density';
function setDensity(compact) {
 document.body.dataset.density = compact ? 'compact' : 'comfortable';
 density.setAttribute('aria-pressed', String(compact));
 density.textContent = compact ? '舒適模式' : '緊湊模式';
}
function restoreDensity() {
 let saved;
 try { saved = localStorage.getItem(densityKey()); } catch {}
 setDensity(saved === 'compact');
}
restoreDensity();
function updateDensityButton(){
 density.disabled=current==='peak'||(!mobileDensity.matches&&!['pet','skin'].includes(current));
 density.title=density.disabled?'此頁面不支援切換疏密':'切換清單疏密';
}
mobileDensity.addEventListener('change',()=>{restoreDensity();updateDensityButton()});
const tileSelector='.seal-grid > article.seal-card,.abnormal-grid > article.abnormal-card';
function prepareTile(card){
 if(mobileDensity.matches){
  card.tabIndex=0;
  card.setAttribute('role','button');
  card.setAttribute('aria-haspopup','dialog');
 }else for(const key of ['role','tabindex','aria-haspopup'])card.removeAttribute(key);
}
for(const grid of document.querySelectorAll('#seal-encyclopedia-content,#abnormal-encyclopedia-content')){
 const refresh=()=>grid.querySelectorAll(tileSelector).forEach(prepareTile);
 mobileDensity.addEventListener('change',refresh);
 new MutationObserver(changes=>{
  if(changes.some(c=>c.target.matches('.seal-grid,.abnormal-grid')||c.target===grid))refresh();
 }).observe(grid,{childList:true,subtree:true});
 grid.addEventListener('keydown',event=>{
  if(event.target.matches(tileSelector)&&mobileDensity.matches&&['Enter',' '].includes(event.key)){
   event.preventDefault();event.target.click();
  }
 });
 grid.addEventListener('click',event=>{
  const card=event.target.closest(tileSelector);
  if(!mobileDensity.matches||!card)return;
  const dialog=document.createElement('dialog'),close=document.createElement('button');
  dialog.className='catalog-detail';
  dialog.setAttribute('aria-label',card.querySelector('strong').textContent);
  close.textContent='關閉';close.type='button';
  close.onclick=()=>dialog.close();
  const detail=card.cloneNode(true);
  for(const key of ['role','tabindex','aria-haspopup'])detail.removeAttribute(key);
  dialog.append(detail,close);grid.append(dialog);
  dialog.onclick=e=>{if(e.target===dialog)dialog.close()};
  dialog.onclose=()=>dialog.remove();
  dialog.showModal();
 });
}
density.addEventListener('click', () => {
 setDensity(document.body.dataset.density !== 'compact');
 try { localStorage.setItem(densityKey(), document.body.dataset.density); } catch {}
});
document.addEventListener('keydown',event=>{
 if(current==='peak')return;
 const editing=event.target.matches('input,textarea,select,[contenteditable=true]');
 if(event.key==='/'&&!editing&&!event.ctrlKey&&!event.metaKey&&!document.querySelector('dialog[open],.admin-confirm-modal:not([hidden])')){
  event.preventDefault();const input=document.getElementById(sections[current]).querySelector('input[type=search]');input?.focus();input?.select();
 }
});
document.getElementById('seer-lookup-results').addEventListener('keydown',event=>{
 if(!['ArrowDown','ArrowUp','ArrowLeft','ArrowRight','Home','End'].includes(event.key))return;
 const buttons=[...event.currentTarget.querySelectorAll('button:not([disabled])')];const at=buttons.indexOf(document.activeElement);if(at<0)return;
 event.preventDefault();
 const columns=current==='pet'?getComputedStyle(event.currentTarget).gridTemplateColumns.split(' ').length:1;
 const step={ArrowDown:columns,ArrowUp:-columns,ArrowLeft:-1,ArrowRight:1}[event.key];
 const next=event.key==='Home'?0:event.key==='End'?buttons.length-1:Math.max(0,Math.min(buttons.length-1,at+step));
 buttons[next]?.focus();
});
initSelectionPickers();
let initialCatalog=document.documentElement.dataset.initialCatalog||'peak';
const route=new URL(location.href);
if(route.searchParams.get('catalog')==='peak'){
 initialCatalog='peak';
 route.searchParams.delete('catalog');
 history.replaceState(history.state,'',route);
}
const syncLanguage=initLanguage(converters);
if(window.parent!==window && route.searchParams.get('preview')==='peak'){
 initialCatalog='peak';setDensity(false);
}
void choose(initialCatalog);

// Warm static resources only. Read personal data on first visit.
const peakTab=document.querySelector('[data-lookup-mode=peak]');
const warmPeak=()=>!instances.has("peak")&&!pending.has("peak")&&import('../assets/peak/local.js').then(m=>m.preparePeak()).catch(()=>{});
peakTab.addEventListener('pointerenter',warmPeak,{once:true});
peakTab.addEventListener('focus',warmPeak,{once:true});
if(initialCatalog!=='peak' && !navigator.connection?.saveData && !/2g/.test(navigator.connection?.effectiveType||'')){
 setTimeout(()=>{if(!document.hidden&&!instances.has('peak'))warmPeak()},1600);
}
