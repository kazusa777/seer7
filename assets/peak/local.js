import {mediaId} from '../../js/media-map.js';
import {unpack} from '../../js/unpack.js';
window.peakMediaId=mediaId;
import {matchesPetAlias} from '../../js/data/pet-aliases.js';
import {createSkillSection} from '../../js/lookup/pet-skills.js';
import {decorateSoul,atlasMatches} from '../../js/lookup/soul-glossary.js';
import {appendMatchups} from '../../js/lookup/matchups.js';
import {entries as glossary} from '../../js/lookup/soul-dictionary.js';
// Local adapter for the supplied SeerPeak web view. All edits stay in this browser.
import {catalog,localJson} from '../../js/local-data.js';

const read=async path=>{const r=await fetch(path);if(!r.ok)throw Error(path);return r.json()};
const key='seer7.peak.workspace.v1';
import {mountView} from './view.js';
import {readPacked} from './packed.js';
async function readCore(){
 try{
   const data=await (window.seerPeakCore || readPacked('core'));
   if(!Array.isArray(data.library?.spirits)||!Array.isArray(data.nodes))throw Error('巔峰資料不完整');
   return data;
 }catch{
   return fetch('./assets/peak/catalog.json.bin').then(unpack);
 }
}
let resources;
export function preparePeak(){
 return resources??=Promise.all([readCore(),read('./assets/peak/defaults.json'),catalog('pet'),catalog('element_type_combination'),read('./data/offline/soulmark-images.json').catch(()=>({})),read('./data/offline/peak-rules.json'),
  fetch('./assets/peak/panel.html').then(r=>{if(!r.ok)throw Error('巔峰版面');return r.text()}),
  fetch('./assets/peak/peak.css').then(r=>{if(!r.ok)throw Error('巔峰樣式');return r.text()})
 ]).catch(error=>{resources=null;throw error});
}
async function consolidateSystems(storage,seed,data,key){
 const prefix=(data.editor.schema?.storage?.key||'seer_peak_view_edits_v1')+'_r2';
 const sysKey=prefix+'_systems',edgeKey=prefix+'_edges';
 const raw=localStorage.getItem(sysKey),patch=JSON.parse(raw||'null')||{};
 const suffix=/[（(]重畫版[）)]$/;
 const canonical=x=>String(x).replace(suffix,'');
 const defaults=Object.values(seed.systems||{});
 const known=new Set(defaults.map(s=>s.key));
 const prior=Object.values(storage.systems||{}).map(s=>s.system||s);
 const created=patch.create||[],overrides=patch.overwrite||[],deleted=new Set(patch.delete||[]);
 const edited=patch.edits||{};
 const old=[...prior,...created,...overrides];
 if(storage.systemSetVersion===4 && !old.some(s=>suffix.test(s.key)))return;
 if(!old.length&&!raw){storage.systemSetVersion=4;localStorage.setItem(key,JSON.stringify(storage));return}
 const originals=[key,sysKey,edgeKey].map(k=>[k,localStorage.getItem(k)]);
 // Keep a local recovery copy before changing any browser records.
 await new Promise((ok,fail)=>{
   const open=indexedDB.open('seer7-system-recovery',1);
   open.onupgradeneeded=()=>open.result.createObjectStore('snapshots',{autoIncrement:true});
   open.onerror=()=>fail(open.error);
   open.onsuccess=()=>{
     const db=open.result,tx=db.transaction('snapshots','readwrite');
     tx.objectStore('snapshots').add({time:Date.now(),originals});
     tx.oncomplete=()=>{db.close();ok()};tx.onabort=()=>{db.close();fail(tx.error)};
   };
 });
 const next={},edges=[];
 const names=new Set([...old.map(x=>canonical(x.key)),...known]);
 for(const name of names){
   const base=defaults.find(x=>x.key===name);
   const redraw=old.find(x=>suffix.test(x.key)&&canonical(x.key)===name);
   const source=redraw?.key||name+'（重畫版）';
   if(deleted.has(source)||(!base&&!redraw&&deleted.has(name)))continue;
   const useKey=base||redraw?source:name;
   const saved=prior.find(x=>x.key===useKey);
   const row=Object.assign({},base,saved,overrides.find(x=>x.key===useKey),created.find(x=>x.key===useKey),edited[useKey]);
   if(!row.canvas&&!row.core)continue;
   row.key=row.name=name;
   if(row.section)row.section=row.section.replaceAll(useKey,name);
   const file=name.replaceAll('/','_')+'.json';
   if(next[file])throw Error('體系檔名重複');
   next[file]=row;
   for(const [a,b] of row.chain_edges||[])edges.push({system_key:name,system_name:name,a,b,...row.edge_meta?.[a+'-'+b]});
 }
 const merged={...storage,systems:next,systemSetVersion:4};
 try{
   localStorage.removeItem(sysKey);
   localStorage.setItem(edgeKey,JSON.stringify(edges));
   localStorage.setItem(key,JSON.stringify(merged));
   Object.assign(storage,merged);
 }catch(err){
   for(const [k] of originals)localStorage.removeItem(k);
   for(const [k,v] of originals)if(v!==null)localStorage.setItem(k,v);
   throw err;
 }
}
export async function mountPeak(panel,converters,syncLanguage){
 const [data,seed,index,types,icons,rules,markup,css]=await preparePeak();
 const peakContext={peakRuleSnapshot:rules,teamLabel:name=>document.documentElement.lang==="zh-Hans"?converters.convertToSimplifiedChinese(name):name.split("霉").map(part=>converters.convertToTraditionalChinese(part)).join("霉")};
 const tw=converters.convertToTraditionalChinese;
 const hostElement=document.createElement('div');
 const root=hostElement.attachShadow({mode:'open'});
 root.innerHTML=markup;
 const page=root.querySelector('.peak-page'),surface=root.querySelector('.peak-body');
 const style=document.createElement('style');
 style.textContent=css.replace(/url\((['"]?)(?!data:)([^)'"]+)\1\)/g,(_,q,file)=>'url("'+new URL(file,new URL('./assets/peak/',document.baseURI)).href+'")');
 root.prepend(style);
 function size(){
   if(panel.hidden)return;
   const height=Math.max(360,innerHeight-panel.getBoundingClientRect().top);
   panel.style.height=height+'px';
   page.style.setProperty('--peak-height',height+'px');
 }
 function theme(){
   const body=document.body,styles=getComputedStyle(body);
   page.dataset.theme=body.dataset.theme||'light';
   for(const key of ['paper','soft','edge','text','primary','muted'])
     page.style.setProperty('--host-'+key,styles.getPropertyValue('--'+key));
   page.style.setProperty('--host-bg',styles.backgroundColor);
 }
 theme();
 size();
 hostElement.style.visibility='hidden';
 panel.replaceChildren(hostElement);
 const storage=JSON.parse(localStorage.getItem(key)||'{}');
 try{await consolidateSystems(storage,seed,data,key)}catch(error){
   console.error('體系整理失敗，保留原資料',error);
   alert('體系整理未完成，已保留原資料。請先備份，並確認瀏覽器允許網站儲存。');
 }
 peakContext.peakSnapshot=()=>({
   ...storage,
   state:{...seed.state,...storage.state},
   edits:{...data.editor.persisted,...seed.edits,...storage.edits}
 });
 const teams=storage.teams??=seed.teams||{};
 const systems=storage.systems??=seed.systems||Object.fromEntries(data.systems.map(s=>[s.key+'.json',s]));
 // Replace only untouched generated drafts. Browser edits take precedence.

 const state=storage.state??={};
 storage.index??=seed.index||{order:[]};
 const persist=()=>localStorage.setItem(key,JSON.stringify(storage));
 // Commit the entire lineup and its order in a single synchronous storage write.
 peakContext.storePeakTeams=(next,index)=>{
   localStorage.setItem(key,JSON.stringify({...storage,teams:next,index}));
   for(const name of Object.keys(teams))delete teams[name];
   Object.assign(teams,next);
   storage.index=index;
 };
 const presets={...seed.state,...state};
 if(Array.isArray(presets['view_edges.json']))data.edges=presets['view_edges.json'];
 Object.assign(data.editor.persisted,seed.edits,storage.edits);
 for(const {id,key,...vals} of state.edits?.edits||[])data.editor.persisted[key??id]=vals;
 data.systems=Object.values(systems).map(x=>x.system||x);
 for(const x of data.systems)x.key||=x.name;
 for(const name of ['role_adds','counter_adds']){
   const file='view_'+name+'.json';
   const base=seed.state?.[file] || data[name];
   data[name]={...base,savedGroups:state[file]?.groups};
 }
 data.library.adds=[...new Set([...data.library.adds,...(presets['view_library_adds.json']?.ids||[])])];
 if(presets['view_deletions.json'])data.deletions=Object.fromEntries(presets['view_deletions.json'].deleted.map(i=>[i,true]));
 if(presets['role_presets.json'])data.editor.role_presets=presets['role_presets.json'].role_presets;
 const names=new Map(types.map(x=>[x.id,tw(x.name)]));

   data.attr_types??={};
   for(const [typeId,label] of names){
     const key=String(label).replace(/[\s·・/、,，+]+/g,'');
     if(key&&Number(typeId)>0)data.attr_types[key]=typeId;
   }
   const existing=new Map(data.library.spirits.map(x=>[x.id,x]));
 for(const x of index){
   const row=existing.get(x.id)||{id:x.id,skills:[],soulmarks:[],listed:false};
   row.typeId=x.type?.id;
   row.name=tw(x.name);row.attr=names.get(x.type?.id)||row.attr||'—';
   if(!existing.has(x.id)){existing.set(x.id,row);data.library.spirits.push(row)}
 }
 // Use atlas names for list, detail, lineup and relationship cards.
 for(const n of [...data.nodes,...Object.values(data.outside||{})]){
   const row=existing.get(Number(n.id??n.k));
   if(row){n.name=row.name;n.attr=row.attr}
 }
 const exclusive=new Set(glossary.filter(r=>r[1]===1).map(r=>r[0]));
 peakContext.exclusive=exclusive;
 const definitions=new Map();
 for(const old of ['羣輝加護','羣芳加護'])delete data.terms.terms[old];
 for(const [name,kind,desc] of glossary){
   const category=kind===1?'ex':kind===5?'timing':'eff';
   if(kind!==1&&exclusive.has(name))continue;
   const original=data.terms.terms[name];
   if(!original && kind!==1)continue;
   if(original && original[2]!==category && kind!==1)continue;
   if(!definitions.has(name)||kind===1&&definitions.get(name)[1]!=="ex")definitions.set(name,[new Set(),category]);
   definitions.get(name)[0].add(desc);
 }
 for(const [name,[texts,category]] of definitions){
   data.terms.terms[name]=[[...texts].join('\n'),'g',category];
 }
 data.library.total=data.library.spirits.length;
 const rawNames = new Map(index.map(row=>[Number(row.id),row.name.toLowerCase()]));
 peakContext.peakMatchesAlias=(id,q)=>matchesPetAlias(id,q)||Boolean(rawNames.get(Number(id))?.includes(q));
 peakContext.peakData=data;
 peakContext.peakFormat=document.querySelector('script[src*="js/runtime/"]')?'webp':'png';
 peakContext.peakLocal=url=>localJson(url);
 data.sealImages=icons;
 const local=path=>localJson('https://api.seerapi.com/v1/'+path);
 const readSouls=pet=>Promise.all((pet.soulmark||[]).map(async r=>{const sm=await local('soulmark/'+r.id);return {id:r.id,analyze_desc:sm.analyze_desc,text:tw([sm.desc,sm.desc_formatting_adjustment,sm.analyze_desc].find(x=>x?.trim())?.trim()||'').split(/\s*\|\s*|\n/).map(line=>line.trim().replace(/[;；]\s*$/u,'')).filter(Boolean).join('\n')}}));
 peakContext.readLibrarySouls=async id=>{
   const pet=await local('pet/'+id);
   if(Number(pet?.id)!==Number(id)||!Array.isArray(pet.soulmark))throw Error('精靈資料不完整');
   const rows=await readSouls(pet);
   if(rows.some(row=>!row.text))throw Error('魂印內容不完整');
   return rows;
 };
 // Use the same glossary, category order and animations as the atlas.
 peakContext.stylePeakSoul=(text,record)=>{
   if(text && record)decorateSoul(root.getElementById('peak-soul'),text,record,tw);
 };
 const profiles=new Map();
 let previewObserver;
 peakContext.renderPeakSkills=(id,fallback)=>{
   previewObserver?.disconnect();
   previewObserver=new ResizeObserver(entries=>{
     for(const {target:card} of entries){
       if(!card.offsetWidth)continue;
       const toggle=card.parentElement?.querySelector('.peak-expand');
       if(!toggle||toggle.getAttribute('aria-expanded')==='true')continue;
       const range=document.createRange(),walker=document.createTreeWalker(card,NodeFilter.SHOW_TEXT);
       let last=-Infinity,bottom=0,count=0,cut=0;
       lines:while(walker.nextNode()){
         if(!walker.currentNode.textContent.trim())continue;
         range.selectNodeContents(walker.currentNode);
         for(const r of range.getClientRects()){
           if(!r.width)continue;
           const mid=(r.top+r.bottom)/2;
           if(mid>last+9){
             if(++count===5){cut=(bottom+r.top)/2-card.getBoundingClientRect().top;break lines}
             last=mid;
           }
           bottom=Math.max(bottom,r.bottom);
         }
       }
       const value=cut?Math.floor(cut)+'px':'';
       if(card.style.maxHeight!==value)card.style.maxHeight=value;
       toggle.hidden=!cut&&toggle.dataset.single==='true';
     }
   });
   const profile=profiles.get(Number(id));
   const rows=profile?.skills||fallback.map(sk=>({
     reference:{is_fifth:sk.f,is_advanced:sk.a,is_special:sk.sp,learning_level:sk.lv},
     record:{name:sk.n,power:sk.p,max_pp:sk.pp,priority:sk.pr,info:sk.d,skill_effect:[{info:sk.e}]}
   }));
   const target=root.getElementById('peak-skills');
   target.replaceChildren(createSkillSection({id},rows,profile?.items||new Map(),profile?.skills?tw:String,peakContext.setIcon));
   for(const list of target.querySelectorAll('.seer-pet-skill-list')){
     const cards=[...list.querySelectorAll(':scope > .seer-pet-skill')];
     if(!cards.length)continue;
     const toggle=document.createElement('button');
     toggle.type='button';
     toggle.className='peak-expand';
     toggle.dataset.single=String(cards.length===1);
     const first=cards[0];
     first.style.boxSizing='border-box';
     first.style.overflow='clip';
     const expand=open=>{
       for(const card of cards.slice(1))card.hidden=!open;
       if(open){previewObserver.unobserve(first);first.style.maxHeight=''}
       else previewObserver.observe(first);
       toggle.setAttribute('aria-expanded',String(open));
       toggle.textContent=open?'收合技能':cards.length===1?'展開完整技能':`展開全部技能（${cards.length}）`;
     };
     toggle.addEventListener('click',()=>{
       const open=toggle.getAttribute('aria-expanded')!=='true';
       expand(open);
       if(!open)list.scrollIntoView({block:'nearest'});
     });
     expand(false);
     list.append(toggle);
   }
 };
 peakContext.renderPeakStats=(id, linked)=>{
   const profile=profiles.get(Number(id));
   if(profile)return renderStats(root,profile.pet,profile.advanceStats,profile.advanceLoadError,linked,peakContext.setIcon);
   // Display the snapshot while the full skill and awakening records are in flight.
   const race=data.race[id], row=existing.get(Number(id));
   if(row && race?.length===7){
     const [hp,atk,def,sp_atk,sp_def,spd,total]=race;
     renderStats(root,{id,type:{id:row.typeId},base_stats:{hp,atk,def,sp_atk,sp_def,spd,total}},null,null,linked,peakContext.setIcon);
   }
 };
 const matchedTerms=new Map();
 peakContext.matchedTerms=matchedTerms;
 peakContext.warmPet=id=>local('pet/'+id).catch(()=>{});
 const skillGroups=new Map();
 let fullLibrary;
 async function restoreSnapshot(id){
   const row=existing.get(id);
   const group=row?.skillGroup;
   if(group==null)return;
   if(fullLibrary){
     row.skills=(await fullLibrary).get(id)||[];
     delete row.skillGroup;
     return;
   }
   try{
     if(!skillGroups.has(group))skillGroups.set(group,readPacked('skills-'+group));
     const skills=(await skillGroups.get(group))[id];
     if(!Array.isArray(skills))throw Error('技能分組缺少精靈');
     row.skills=skills;
   }catch{
     skillGroups.delete(group);
     fullLibrary??=fetch('./assets/peak/catalog.json.bin').then(unpack).then(d=>new Map(d.library.spirits.map(p=>[p.id,p.skills]))).catch(e=>{fullLibrary=null;throw e});
     row.skills=(await fullLibrary).get(id)||[];
   }
   delete row.skillGroup;
 }
 const loaded=new Set();
 peakContext.readPeakPet=async id=>{
   id=Number(id);if(loaded.has(id))return;
   loaded.add(id);
   try{
    const [record]=await Promise.allSettled([local('pet/'+id),restoreSnapshot(id)]);
    if(record.status==='rejected')throw record.reason;
    const pet=record.value;
    const s=pet.base_stats;
    if(s)data.race[id]=[s.hp,s.atk,s.def,s.sp_atk,s.sp_def,s.spd,s.total];
    const profile={pet,advanceStats:null,advanceLoadError:null};
    profiles.set(id,profile);
    const records=new Map(),items=new Map();
    const [skills,souls]=await Promise.all([
      Promise.all((pet.skill||[]).map(async ref=>{
       const sk=await local('skill/'+ref.skill.id);
       records.set(sk.id,sk);
       const itemId=ref.skill_activation_item?.id;
       if(itemId!=null){
         const item=await local('skill_activation_item/'+itemId).catch(()=>null);
         if(item)items.set(String(itemId),item);
       }
       const effects=(sk.skill_effect||[]).map(effect=>({
         t:tw(effect?.info?.trim()||effect?.analyze_info?.replace(/\[(?:sprite\s+[^\]]+|\/?color(?:=[^\]]*)?)\]/gi,'').trim()||''),
         id:effect?.effect?.id??''
       })).filter(x=>x.t);
       return {id:sk.id,n:tw(sk.name),p:sk.power,pp:sk.max_pp,pr:sk.priority,cat:({1:'物理攻擊',2:'特殊攻擊',4:'屬性技能'})[sk.category?.id]||'',t:names.get(sk.type?.id)||'',effects,e:effects.map(x=>x.t).join('；'),d:tw(sk.info||''),f:+!!ref.is_fifth,a:+!!ref.is_advanced,sp:+!!ref.is_special,lv:ref.learning_level};
      })),
      readSouls(pet)
    ]);
    const found=new Set();
    for(const soul of souls)for(const hit of atlasMatches(soul.text,soul,tw))if(hit.group===0)found.add(hit.name);
    for(const record of records.values())for(const effect of record.skill_effect||[]){
      const annotated=effect.analyze_info||'';
      const text=tw(annotated.replace(/\[[^\]]+\]/g,'')||effect.info||'');
      for(const hit of atlasMatches(text,{analyze_desc:annotated},tw))if(hit.group===0)found.add(hit.name);
    }
    matchedTerms.set(id,[...found]);
    profile.skills=(pet.skill||[]).map(reference=>({reference,record:records.get(reference.skill.id)}));
    profile.items=items;
    if(pet.advance?.id){
      try{profile.advanceStats=(await local('pet_advance/'+pet.advance.id)).base_stats}
      catch(error){profile.advanceLoadError=error}
    }
    return {skills,soulmarks:souls.filter(x=>x.text)};
   }catch(e){loaded.delete(id);console.warn('保留巔峰快照',id,e)}
 };
 peakContext.peakRequest=async(url,opt={})=>{
   const u=new URL(url,location.href);
   if(!u.pathname.startsWith('/api/')||u.origin!==location.origin)return fetch(url,opt);
   const [route,...rest]=u.pathname.slice(5).split('/'),name=decodeURIComponent(rest.join('/'));
   if(["__proto__","constructor","prototype"].includes(name))return new Response(null,{status:400});
   const body=opt.body?JSON.parse(opt.body):null;
   const reply=payload=>Response.json({ok:true,...payload});
   switch(route){
    case 'ping':return reply({});
    case 'lineups':return reply({teams:Object.entries(teams).map(([file,t])=>({...t,file})),index:storage.index});
    case 'lineup':if(opt.method==='DELETE')delete teams[name];else teams[name]=body;break;
    case 'lineups-index':storage.index=body;break;
    case 'systems':return reply({dir:'本機瀏覽器',items:Object.entries(systems).map(([name,x])=>({name,key:x.key||x.name,title:x.name}))});
    case 'system-file':return reply({text:JSON.stringify(systems[name])});
    case 'system':for(const [k,x] of Object.entries(systems))if(body.key&&x.key===body.key)delete systems[k];systems[name.endsWith('.json')?name:name+'.json']=body;break;
    case 'system-delete':for(const [k,x] of Object.entries(systems))if(k===name||x.key===name||x.name===name||k===name+'.json')delete systems[k];break;
    case 'state':if(!body)return reply(presets[name]||{});state[name]=presets[name]=body;break;
    default:return new Response('{}',{status:404});
   }
   persist();return reply({file:name});
 };
 await mountView(root,page,surface,panel,peakContext);
 hostElement.style.visibility='';
 syncLanguage(page);
 new MutationObserver(theme).observe(document.body,{attributes:true,attributeFilter:['data-theme']});
 window.addEventListener('resize',size);
 new ResizeObserver(size).observe(document.querySelector('.atlas-topbar'));
 {
   const host=document;
   const viewport=host.getElementById('atlas-peak');
   if(viewport){
     const modal=root.getElementById('libModal');
     const fitLibrary=()=>{
       modal.style.width=viewport.clientWidth+'px';
       modal.style.left=viewport.getBoundingClientRect().left+'px';
     };
     new ResizeObserver(fitLibrary).observe(viewport);
     viewport.addEventListener('scroll',fitLibrary,{passive:true});
     fitLibrary();
   }
   const actions=host.querySelector('.atlas-topbar .atlas-header-actions');
   if(!actions)return {load:size};
   host.getElementById('peak-tools')?.remove();
   const tools=host.createElement('div');
   tools.id='peak-tools';
   tools.setAttribute('role','group');
   tools.setAttribute('aria-label','巔峰圖鑑操作');
   const source=root.querySelector('main > header');
   tools.append(...source.querySelectorAll('button:not([hidden])'));
   source.remove();
   const help=host.createElement('button');
   help.type='button';
   help.textContent='說明';
   help.id='peakBackupHelp';
   help.setAttribute('aria-haspopup','dialog');
   help.setAttribute('aria-label','備份與還原說明');
   tools.querySelector('#peakRestore').after(help);
   host.getElementById('peakBackupGuide')?.remove();
   const guide=host.createElement('dialog');
   guide.id='peakBackupGuide';
   guide.setAttribute('aria-labelledby','peakGuideTitle');
   guide.innerHTML='<h2 id="peakGuideTitle">備份與還原</h2>'+
     '<p><strong>備份</strong>會下載一份私人 JSON 檔，包含精靈編輯、個人備註、相似定位、劣勢對位、優勢對位、陣容和體系。</p>'+
     '<p><strong>還原</strong>時，請選擇自己備份的檔案。確認後會先下載目前的備份，再用匯入的資料取代本站的巔峰紀錄。</p>'+
     '<p class="guide-tip">從本機換到線上版或更換裝置時，請先在原本的瀏覽器備份，再到新網站還原。資料不會自動同步，請勿公開備份檔。</p>'+
     '<form method="dialog"><button type="submit">知道了</button></form>';
   host.body.append(guide);
   help.onclick=()=>guide.showModal();
   guide.onclick=e=>{
     if(e.target!==guide)return;
     const r=guide.getBoundingClientRect();
     if(e.clientX<r.left||e.clientX>r.right||e.clientY<r.top||e.clientY>r.bottom)guide.close();
   };
   if(!host.getElementById('peak-tools-style')){
     const style=host.createElement('style');
     style.id='peak-tools-style';
     style.textContent=`
       #peak-tools{display:none}
       :is(#peakBackupGuide,#peakMobileTip){width:min(460px,92vw);max-height:85dvh;margin:auto;box-sizing:border-box;padding:22px;border:1px solid var(--edge);border-radius:16px;background:var(--paper);color:var(--text);line-height:1.75;font-size:15px;overflow:auto;overscroll-behavior:contain}
       :is(#peakBackupGuide,#peakMobileTip)::backdrop{background:#08152980}
       :is(#peakBackupGuide,#peakMobileTip) h2{font-size:20px;margin:0}
       :is(#peakBackupGuide,#peakMobileTip) p{margin:14px 0}
       :is(#peakBackupGuide,#peakMobileTip) .guide-tip{padding:12px;background:var(--soft);border-radius:9px}
       :is(#peakBackupGuide,#peakMobileTip) form{text-align:right}
       :is(#peakBackupGuide,#peakMobileTip) button{color:var(--text);background:var(--soft);border:1px solid var(--edge);padding:8px 16px;border-radius:8px;cursor:pointer}
       body[data-catalog=peak] .atlas-topbar #peak-tools{display:flex;align-items:center;flex:none;gap:5px;margin-right:auto}
       .atlas-topbar #peak-tools button{font:600 14px/1 system-ui,"Microsoft JhengHei",sans-serif;height:38px;min-height:0;min-width:0;padding:0 12px;background:var(--soft);color:var(--text);border:1px solid var(--edge);border-radius:9px;white-space:nowrap;box-shadow:none;transition:background .16s}
       .atlas-topbar #peak-tools button.primary{background:var(--chosen);color:var(--ink);border-color:transparent}
       .atlas-topbar #peak-tools button:hover{background:var(--hover);color:var(--text)}
       @media(max-width:1190px){
         body.atlas-app[data-catalog=peak] .site-header.atlas-topbar{flex-wrap:wrap}
         body.atlas-app[data-catalog=peak] .atlas-topbar #peak-tools{order:3;flex:1 0 100%;min-width:0;overflow-x:auto}
         .atlas-topbar #peak-tools button{flex:none;padding:0 6px;height:34px}
       }
     `;
     host.head.append(style);
   }
   actions.closest('.contact-actions').before(tools);

   installBackupGuard(peakContext,host,tools.querySelector('#peakBackup'));
   const guideKey='seer7.peak.backupGuideSeen';
   const phone=matchMedia('(max-width:660px), (max-width:960px) and (pointer:coarse)');
   let firstVisit=true, advised=false;
   try {firstVisit=!localStorage.getItem(guideKey)} catch {}
   const advice=host.createElement('p');
   advice.className='guide-tip';
   advice.innerHTML='<strong>建議使用電腦瀏覽巔峰圖鑑</strong><br>電腦螢幕能同時顯示精靈列表、詳情與陣容，拖曳配隊和編輯體系也更方便。手機仍可繼續瀏覽。';
   function showGuide(){
     if(window.parent!==window && new URL(location.href).searchParams.get('preview')==='peak')return;
     if(host.body.dataset.catalog!=='peak')return;
     if(firstVisit){
       if(phone.matches){
         guide.querySelector('h2').after(advice);
         advised=true;
       }
       firstVisit=false;
       guide.showModal();
       try {localStorage.setItem(guideKey,'1')} catch {}
     }else if(phone.matches&&!advised){
       advised=true;
       const tip=guide.cloneNode(false);
       tip.id='peakMobileTip';
       tip.removeAttribute('aria-labelledby');
       tip.setAttribute('aria-label','巔峰圖鑑瀏覽建議');
       tip.append(advice,guide.querySelector('form').cloneNode(true));
       host.body.append(tip);
       tip.addEventListener('close',()=>tip.remove(),{once:true});
       tip.showModal();
     }
   }
   new MutationObserver(showGuide).observe(host.body,{attributes:true,attributeFilter:['data-catalog']});
   showGuide();
   window.dispatchEvent(new Event('resize'));
   window.addEventListener('pagehide',()=>tools.remove(),{once:true});
 }
 return {showSystems:peakContext.showSystems,load(){size();requestAnimationFrame(()=>window.dispatchEvent(new Event('resize')))}};
}
// Mirror the atlas stats panel and reuse its matchup calculations and dialogs.
function renderStats(root,pet,advanceStats,advanceLoadError,linked,setIcon){
  const statsSection = document.createElement("section");
  statsSection.className = "seer-pet-info-section";
  const statNames = [
      ["hp", "體力"], ["atk", "攻擊"], ["def", "防禦"],
      ["sp_atk", "特攻"], ["sp_def", "特防"], ["spd", "速度"]
  ];
  const createStatGrid = (stats) => {
      const grid = document.createElement("dl");
      grid.className = "seer-pet-stat-grid";
      statNames.forEach(([key, label]) => {
          const item = document.createElement("div");
          const term = document.createElement("dt");
          term.textContent = label;
          const value = document.createElement("dd");
          value.textContent = stats[key] === undefined || stats[key] === null
              ? "—"
              : String(stats[key]);
          item.append(term, value);
          grid.append(item);
      });
      const total = document.createElement("div");
      total.className = "seer-pet-stat-total";
      const totalTerm = document.createElement("dt");
      totalTerm.textContent = "總和";
      const totalValue = document.createElement("dd");
      totalValue.textContent = stats.total === undefined || stats.total === null
          ? "—"
          : String(stats.total);
      total.append(totalTerm, totalValue);
      grid.append(total);
      return grid;
  };
  const normalStats = pet.base_stats || {};
  if (advanceStats) {
      const tabList = document.createElement("div");
      tabList.className = "seer-pet-stat-tabs";
      tabList.setAttribute("role", "tablist");
      tabList.setAttribute("aria-label", "種族值狀態");
      const normalTab = document.createElement("button");
      const advancedTab = document.createElement("button");
      const normalPanel = createStatGrid(normalStats);
      const advancedPanel = createStatGrid(advanceStats);
      normalTab.className = "seer-pet-stat-tab";
      advancedTab.className = "seer-pet-stat-tab";
      normalTab.type = "button";
      advancedTab.type = "button";
      normalTab.id = `seer-stat-tab-${pet.id}-normal`;
      advancedTab.id = `seer-stat-tab-${pet.id}-advance`;
      normalPanel.id = `seer-stat-panel-${pet.id}-normal`;
      advancedPanel.id = `seer-stat-panel-${pet.id}-advance`;
      normalTab.setAttribute("role", "tab");
      advancedTab.setAttribute("role", "tab");
      normalTab.setAttribute("aria-controls", normalPanel.id);
      advancedTab.setAttribute("aria-controls", advancedPanel.id);
      normalTab.setAttribute("aria-selected", "true");
      advancedTab.setAttribute("aria-selected", "false");
      normalTab.tabIndex = 0;
      advancedTab.tabIndex = -1;
      normalTab.textContent = "覺醒前";
      advancedTab.textContent = "神諭覺醒";
      normalPanel.setAttribute("role", "tabpanel");
      advancedPanel.setAttribute("role", "tabpanel");
      normalPanel.setAttribute("aria-labelledby", normalTab.id);
      advancedPanel.setAttribute("aria-labelledby", advancedTab.id);
      normalPanel.tabIndex = 0;
      advancedPanel.tabIndex = 0;
      advancedPanel.hidden = true;
      const activateStatsTab = (isAdvanced, moveFocus = false) => {
          normalTab.setAttribute("aria-selected", String(!isAdvanced));
          advancedTab.setAttribute("aria-selected", String(isAdvanced));
          normalTab.tabIndex = isAdvanced ? -1 : 0;
          advancedTab.tabIndex = isAdvanced ? 0 : -1;
          normalPanel.hidden = isAdvanced;
          advancedPanel.hidden = !isAdvanced;
          if (moveFocus) (isAdvanced ? advancedTab : normalTab).focus();
      };
      activateStatsTab(linked?.advanced ?? false);
      const chooseTab = (advanced, moveFocus=false) => {
          if (!linked || linked.advanced === advanced) return activateStatsTab(advanced, moveFocus);
          linked.change(advanced);
          // 切換魂印會重建詳情，將焦點交給新分頁。
          root.getElementById(advanced ? advancedTab.id : normalTab.id)?.focus({preventScroll:true});
      };
      [[normalTab, false], [advancedTab, true]].forEach(([tab, isAdvanced]) => {
          tab.addEventListener("click", () => chooseTab(isAdvanced));
          tab.addEventListener("keydown", (event) => {
              let selectAdvanced;
              if (event.key === "Home") {
                  selectAdvanced = false;
              } else if (event.key === "End") {
                  selectAdvanced = true;
              } else if (["ArrowLeft", "ArrowRight", "ArrowUp", "ArrowDown"].includes(event.key)) {
                  selectAdvanced = !isAdvanced;
              } else {
                  return;
              }
              event.preventDefault();
              chooseTab(selectAdvanced, true);
          });
      });
      tabList.append(normalTab, advancedTab);
      statsSection.append(tabList, normalPanel, advancedPanel);
  } else {
      statsSection.append(createStatGrid(normalStats));
      if (advanceLoadError) {
          const advanceMessage = document.createElement("p");
          advanceMessage.className = "seer-pet-info-message";
          advanceMessage.textContent = "神諭覺醒種族值暫時無法取得。";
          statsSection.append(advanceMessage);
      }
  }
  appendMatchups(statsSection, Number(pet.type?.id),setIcon);
  root.getElementById('atlas-stats').replaceChildren(statsSection);
}

// Only saved content changes count. Navigation preferences never set this flag.
function installBackupGuard(peakContext,host,button){
 const key='seer7.peak.unbacked.v1';
 const read=()=>{try{return localStorage.getItem(key)==='1'}catch{return false}};
 let draft=false,dirty=read(),target=null,skip=false;
 const win=host.defaultView;
 const logKey=key+'.summary';
 let log=new Set();
 try{log=new Set(JSON.parse(localStorage.getItem(logKey)||'[]'))}catch{}
 const summary=host.createElement('button');
 summary.type='button';summary.className=button.className;button.before(summary);
 const dialog=host.createElement('dialog');
 dialog.id='peakLeaveGuard';
 dialog.setAttribute('aria-labelledby','peakLeaveTitle');
 dialog.innerHTML='<h2 id="peakLeaveTitle">離開前要備份巔峰圖鑑嗎？</h2>'+
  '<p>你有尚未備份的修改。資料只保存在這個瀏覽器，清除網站資料或更換裝置後可能無法取回。</p>'+
  '<strong>修改紀錄</strong><ul></ul>'+
  '<div role="alert" hidden>備份未完成，請檢查儲存空間後再試。</div>'+
  '<footer><button autofocus>取消</button><button>直接離開</button><button>備份並離開</button></footer>';
 const style=host.createElement('style');
 style.textContent=`
 #peakLeaveGuard ul{max-height:30vh;overflow:auto;line-height:1.8;padding-left:22px}
 #peakLeaveGuard{max-height:90dvh;overflow:auto}
 @media(prefers-reduced-motion:no-preference){#peakBackup[data-unbacked]{animation:backupHint 1.6s ease-in-out infinite}}
 @keyframes backupHint{50%{box-shadow:0 0 0 4px #ee9b3577}}
 #peakBackup[data-unbacked]{position:relative;overflow:visible}
 #peakBackup[data-unbacked]::after{content:"";position:absolute;right:1px;top:1px;width:9px;height:9px;border-radius:50%;background:#ff902e;box-shadow:0 0 0 2px var(--soft);pointer-events:none}
 #peakLeaveGuard{box-sizing:border-box;width:min(440px,94vw);border:1px solid var(--edge);background:var(--panel,var(--soft));color:var(--text);border-radius:16px;padding:24px;box-shadow:0 16px 52px #0003}
 #peakLeaveGuard::backdrop{background:#07142680}
 #peakLeaveGuard h2{font-size:19px;margin:0}
 #peakLeaveGuard p{font-size:15px;line-height:1.75;margin:12px 0 22px}
 #peakLeaveGuard footer{display:flex;flex-wrap:wrap;justify-content:flex-end;gap:8px}
 #peakLeaveGuard button{font:inherit;font-size:14px;cursor:pointer;color:var(--text);background:var(--soft);border:1px solid var(--edge);border-radius:9px;min-height:40px;padding:0 12px}
 #peakLeaveGuard button:last-child{background:var(--chosen);color:var(--ink)}
 #peakLeaveGuard [role=alert]{color:#dc562d;margin-bottom:12px}
 `;
 host.head.append(style);host.body.append(dialog);
 function warn(e){e.preventDefault();e.returnValue=true}
 function render(){
   summary.hidden=!(dirty||draft||log.size);
   summary.style.display=summary.hidden?'none':'';
   summary.textContent='修改紀錄';
   button.toggleAttribute('data-unbacked',dirty||draft);
   button.title=(dirty||draft)?'有尚未備份的修改':'下載私人備份';
   if(dirty||draft)win.addEventListener('beforeunload',warn);
   else win.removeEventListener('beforeunload',warn);
 }
 function set(value){
   dirty=value;
   try{if(value)localStorage.setItem(key,'1');else localStorage.removeItem(key)}catch{}
   render();
 }
 const [cancel,leave,backup]=dialog.querySelectorAll('button');
 function showLog(tab){
   target=tab;
   dialog.querySelector('h2').textContent=tab?'離開前要備份巔峰圖鑑嗎？':'巔峰修改紀錄';
   dialog.querySelector('p').textContent=dirty||draft?'你有尚未備份的修改。資料只保存在這個瀏覽器，清除網站資料或更換裝置後可能無法取回。':'目前沒有待備份的修改。下方保留過去的修改紀錄。';
   leave.hidden=!tab;backup.textContent=tab?'備份並離開':'立即備份';
   const rows=[...log].filter(label=>!label.startsWith("精靈資料 · ")||![...log].some(x=>x.startsWith(label.split(" · ")[1]+" · ")));if(draft)rows.push('正在編輯精靈資料');
   dialog.querySelector('ul').replaceChildren(...(rows.length?rows:['先前有未備份修改，尚無明細']).map(text=>{const li=host.createElement('li');li.textContent=text;return li}));
   dialog.querySelector('[role=alert]').hidden=true;
   if(!dialog.open)dialog.showModal();
 }
 summary.onclick=()=>showLog(null);
 function intercept(e){
   const tab=e.target.closest?.('button[data-lookup-mode]');
   if(skip||(!dirty&&!draft)||!tab||tab.dataset.lookupMode==='peak'||host.body.dataset.catalog!=='peak')return;
   e.preventDefault();e.stopImmediatePropagation();
   if(draft&&!peakContext.commitPeakEditor())return;
   showLog(tab);
 }
 function proceed(){
   dialog.close();if(!target)return;skip=true;
   try{target.click()}finally{skip=false}
 }
 cancel.onclick=()=>dialog.close();
 leave.onclick=proceed;
 backup.onclick=async()=>{
   backup.disabled=leave.disabled=true;
   try{
     if(await peakContext.exportPeakBackup()){if(dialog.open)proceed()}
     else dialog.querySelector('[role=alert]').hidden=false;
   }finally{backup.disabled=leave.disabled=false}
 };
 host.addEventListener('click',intercept,true);
 window.addEventListener('pagehide',()=>{
   host.removeEventListener('click',intercept,true);
   win.removeEventListener('beforeunload',warn);
   dialog.remove();style.remove();
 },{once:true});
 peakContext.peakGuard={
   changed:(...labels)=>{
     for(const label of labels)log.add(label);
     try{localStorage.setItem(logKey,JSON.stringify([...log]))}catch{}
     set(true);
   },
   draft:value=>{if(draft!==value){draft=value;render()}},
   exported:()=>{draft=false;set(false)}
 };
 render();
}
