import {initSelectionPickers} from './shared/selection-picker.js';
import {createChineseConverters} from './shared/chinese.js';
import {Converter} from '../assets/vendor/opencc-fast.mjs';
import {localJson} from './local-data.js';
import {initSeerLookup} from './seer-lookup.js';
import {initHomeSearch} from './app/home-search.js';
import {getSeerServerSettings,initLocalSettings} from './seer-server-settings.js';

const converters=createChineseConverters(Converter);
const sections={pet:'seer-lookup-section',skin:'seer-lookup-section',seal:'seal-encyclopedia-section',abnormal:'abnormal-encyclopedia-section'};
const labels={pet:'精靈圖鑑',skin:'皮膚圖鑑',seal:'刻印圖鑑',abnormal:'異常狀態圖鑑'};
const descriptions={pet:'尋找你的精靈，探索每一種可能。',skin:'不同的姿態，同樣耀眼的冒險夥伴。',seal:'探索刻印能力，找到適合精靈的搭配。',abnormal:'釐清每一種異常狀態，掌握戰局變化。'};
let current='pet';
const instances=new Map(),pending=new Map();
const lookup=initSeerLookup({activateTab,...converters,fetchSeerJson:localJson});
async function feature(mode) {
 if(instances.has(mode))return instances.get(mode);
 if(!pending.has(mode))pending.set(mode,(async()=>{
  const root=document.getElementById(sections[mode]);let instance;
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
 if(!sections[mode])mode='pet';
 current=mode;document.body.dataset.catalog=mode;
 document.getElementById('atlas-title').textContent=labels[mode];
 document.getElementById('atlas-subtitle').textContent=descriptions[mode];
 document.title=`${labels[mode]} · SEER INFO`;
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
initHomeSearch({simplified:converters.convertToSimplifiedChinese,traditional:converters.convertToTraditionalChinese});
document.getElementById('home-search-results').addEventListener('click',async event=>{
 const link=event.target.closest('a');if(!link)return;const url=new URL(link.href);if(url.origin!==location.origin)return;
 event.preventDefault();document.getElementById('home-search-dialog').close();
 const type=url.searchParams.get('tab'),id=url.searchParams.get('id'),mode=type==='mintmark'?'seal':type;
 await choose(mode);if(current!==mode)return;
 if(mode==='pet')lookup.openPetInfo(id);else if(mode==='skin')lookup.searchSkinById(id);
 else if(mode==='abnormal')(await feature(mode)).load(url.searchParams.get('abnormal'));
 else (await feature(mode)).searchById(id);
 syncClear();
});
const query=document.getElementById('seer-lookup-id'),clear=document.getElementById('atlas-clear-query');
function syncClear(){clear.hidden=!query.value;}
query.addEventListener('input',syncClear);
clear.addEventListener('click',()=>{query.value='';query.dispatchEvent(new Event('input',{bubbles:true}));query.focus();});
const info=document.getElementById('atlas-info-dialog');
document.getElementById('atlas-info-open').addEventListener('click',()=>info.showModal());
document.getElementById('atlas-info-close').addEventListener('click',()=>info.close());
const density=document.getElementById('atlas-density');
const menu=document.createElement('button');menu.id='atlas-menu-open';menu.type='button';menu.textContent='更多';menu.setAttribute('aria-expanded','false');menu.setAttribute('aria-controls','atlas-mobile-menu');
document.querySelector('.atlas-header-actions').append(menu);
const menuPanel=document.querySelector('.atlas-sidebar-bottom');menuPanel.id='atlas-mobile-menu';
// Use the existing tab controls in the top bar so switching keeps its state and handlers.
const topbar=document.querySelector('.atlas-topbar');
topbar.prepend(document.getElementById('encyclopedia-sub-tabs'));
topbar.append(menuPanel);
document.querySelector('.atlas-sidebar').hidden=true;
function closeMenu(){menuPanel.classList.remove('is-open');menu.setAttribute('aria-expanded','false');}
menu.addEventListener('click',()=>{const open=!menuPanel.classList.contains('is-open');menuPanel.classList.toggle('is-open',open);menu.setAttribute('aria-expanded',String(open));});
menuPanel.addEventListener('click',event=>{if(event.target.closest('button'))closeMenu();});
document.addEventListener('click',event=>{if(!menuPanel.contains(event.target)&&!menu.contains(event.target))closeMenu();});
function setDensity(compact){document.body.dataset.density=compact?'compact':'comfortable';density.setAttribute('aria-pressed',String(compact));density.textContent=compact?'舒適模式':'緊湊模式';try{localStorage.setItem('seer-ui-density',compact?'compact':'comfortable');}catch{}}
try{setDensity(localStorage.getItem('seer-ui-density')==='compact');}catch{setDensity(false);}
density.addEventListener('click',()=>setDensity(document.body.dataset.density!=='compact'));
document.addEventListener('keydown',event=>{
 if(event.key==='Escape'&&menuPanel.classList.contains('is-open')){closeMenu();menu.focus();return;}
 const editing=event.target.matches('input,textarea,select,[contenteditable=true]');
 if((event.ctrlKey||event.metaKey)&&event.key.toLowerCase()==='k'){
  if(document.querySelector('dialog[open],.admin-confirm-modal:not([hidden])'))return;
  event.preventDefault();document.getElementById('home-search-open').click();return;
 }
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
initSelectionPickers();initLocalSettings();
void choose('pet');
fetch('./data/offline/catalog-manifest.json').then(r=>r.json()).then(info=>{
 const names={pet:'pet',skin:'pet_skin',seal:'mintmark'};
 for(const [mode,kind] of Object.entries(names))document.querySelector(`[data-count="${mode}"]`).textContent=info.counts[kind].toLocaleString();
 document.querySelector('[data-count="abnormal"]').textContent='45';
 document.getElementById('offline-status').textContent=`本機資料：精靈 ${info.counts.pet.toLocaleString()}、皮膚 ${info.counts.pet_skin.toLocaleString()}、刻印 ${info.counts.mintmark.toLocaleString()}。下載日期：${new Date(info.downloadedAt).toLocaleDateString('zh-TW')}。`;
}).catch(()=>{document.getElementById('offline-status').textContent='資料版本尚未提供。';});
