import {tags as atlasSoulTags} from '../../js/lookup/soul-dictionary.js';
import {assignPeakImage} from './portraits.js';
export function mountView(peakRoot,peakPage,peakBody,panel,peakContext){
peakRoot.addEventListener('error',e=>{if(e.target.hasAttribute?.('data-hide-missing'))e.target.hidden=true;else if(e.target.hasAttribute?.('data-peak-fallback'))imgFallback(e.target)},true);
peakRoot.addEventListener('contextmenu',e=>{if(e.target.closest('[data-edit-note]')&&editNoteFromHero(e)===false)e.preventDefault()});
const DATA=peakContext.peakData;
// 顯示序號及限制池共用原型編號，詳情仍以各型態的資料編號讀取。
function peakBaseKey(id){return String(id)==="13311" ? "3311" : String(id)}
function formAliases(id){return Number(id)===3311 ? "13311 聖光靈神SP" : ""}
function peakFormsHtml(id){
  if(peakBaseKey(id)!=="3311")return "";
  return `<div class="peak-toggle peak-forms" role="group" aria-label="聖光靈神型態">
    <button type="button" data-peak-form="3311" aria-pressed="${Number(id)===3311}">原型態</button>
    <button type="button" data-peak-form="13311" aria-pressed="${Number(id)===13311}">SP 型態</button>
  </div>`;
}
const SCHEMA = (DATA.editor && DATA.editor.schema) || {};
const TERMS = SCHEMA.terms || {};
const FIELDS = SCHEMA.fields || [];
/* 定位相關的詞表與上限：都從 schema 派生，頁面生命週期內不變，統一在這裏算一次。
   詞表增刪、上限調整隻需改 editor_schema.json / core_roles.json。 */
const ROLE_CLASS_KEYS = Object.keys(TERMS.classes || {});
const ROLE_CLASS_SET = new Set(ROLE_CLASS_KEYS);
const ROLE_LIMIT_KEYS = {custom_len:["custom_len","role_custom_len",20]};
const ROLE_FIELD = FIELDS.find(f => f.key === "roles") || {};
/* 快捷特色詞的運行時列表：預設讀 schema（editor_schema.json#fields[roles].custom_presets），
   用戶在面板裏增刪後以 state/role_presets.json 為準（2026-12-11 用戶要求可編輯）。 */
let ROLE_PRESETS = null;
function rolePresets(){
  if(!ROLE_PRESETS){
    const fromState = DATA.editor && DATA.editor.role_presets;
    const arr = Array.isArray(fromState) ? fromState : (ROLE_FIELD.custom_presets || []);
    ROLE_PRESETS = arr.map(x => String(x == null ? "" : x).trim()).filter(Boolean);
  }
  return ROLE_PRESETS.slice();
}
const SYS_CFG = SCHEMA.system_edit || {};
/* 體系名稱可否在編輯態修改：只認 schema（system_edit.name_editable），
   缺字段時按可改處理；代碼裏不再寫死 disabled。名稱長度上限同樣取 schema。 */
const NAME_EDITABLE = SYS_CFG.name_editable !== false;
const SYS_NAME_MAX = (SYS_CFG.limits && typeof SYS_CFG.limits.name_max === "number")
  ? SYS_CFG.limits.name_max : 60;
const EDGE_TYPES = TERMS.edge_types || {};
const EDGE_NOTE_MAX = (SCHEMA.limits && typeof SCHEMA.limits.edge_note_max === "number")
  ? SCHEMA.limits.edge_note_max : 800;
/* 畫布容量/長度上限：數值只在 editor_schema.json#system_edit.canvas 定一次，
   Python 側 canvas_limits() 讀的是同一份資料，兩端不再各寫一套字面量。 */
const CANVAS_CFG = SYS_CFG.canvas || {};
const cnum = (key, dflt) => (typeof CANVAS_CFG[key] === "number" ? CANVAS_CFG[key] : dflt);
const NOTE_TEXT_MAX = cnum("note_text_max", 300);
const NODES_MAX = cnum("nodes_max", 24);
const NOTES_MAX = cnum("notes_max", 24);
const SKILLS_MAX = cnum("skills_max", 24);
const SKILL_LINKS_MAX = cnum("skill_links_max", 48);
const NOTE_LINKS_MAX = cnum("note_links_max", 48);
const TERMS_MAX = cnum("terms_max", 12);
const COORD_MAX = cnum("coord_max", 4000);
const SYS_CAND_BATCH = 40;
// 2026-11-12 清空全部精靈/體系後換一代存儲鍵，避免舊 localStorage 把資料補回來。
const STORAGE = ((SCHEMA.storage && SCHEMA.storage.key) || "seer_peak_view_edits_v1") + "_r2";
const EDIT_KEY = STORAGE;
const SYS_KEY = EDIT_KEY + "_systems";
const DEL_KEY = EDIT_KEY + "_deleted_initial";
const EDGE_KEY = EDIT_KEY + "_edges";

const OUTSIDE_NODES = (DATA.outside && typeof DATA.outside === "object") ? Object.values(DATA.outside) : [];
const allMap = new Map([...(DATA.nodes || []), ...OUTSIDE_NODES].map(n => [n.k, n]));
const BASE_SYSTEMS = JSON.parse(JSON.stringify(DATA.systems || []));
const BASE_NODES = JSON.parse(JSON.stringify(DATA.nodes || []));
const LIB_KEY = EDIT_KEY + "_library_v2";
// 舊鍵是早期從 localStorage 恢復的歷史添加（14 個，其中 8 個不在名冊，會讓舊名單多出 14 隻）。
// 新代碼不再讀它，順手清掉，避免舊頁面/舊資料繼續迴流。
try { localStorage.removeItem(EDIT_KEY + "_library"); } catch(e) {}
// 2026-12-09：舊 v3/v1/v2 鍵和舊刪除鍵全部清掉；它們會讓 3398 等被隱藏或把庫添加帶回來。
// 保留當前 EDIT_KEY 的 _systems/_edges/_roles/_counters/_library_v2/_pulled/_raw/_shownote。
const LEGACY_KEYS = [
  "seer_peak_view_edits_v1", "seer_peak_view_edits_v1_deleted",
  "seer_peak_view_edits_v2_edges",
  "seer_peak_view_edits_v3", "seer_peak_view_edits_v3_library",
  "seer_peak_view_edits_v3_deleted", "seer_peak_view_edits_v3_roles",
  "seer_peak_view_edits_v3_edges", "seer_peak_view_edits_v3_systems",
  "seer_peak_view_edits_v3_pulled",
  "seer_peak_view_edits_v3_r2_library", "seer_peak_view_edits_v3_r2_deleted",
  EDIT_KEY + "_deleted", EDIT_KEY + "_library"
];
for (const k of LEGACY_KEYS) { try { localStorage.removeItem(k); } catch(e) {} }
const LIBRARY = (DATA.library && DATA.library.spirits) || [];
const LIB_ADDS_BASE = ((DATA.library && DATA.library.adds) || []).map(Number);
const LIB_MAP = new Map(LIBRARY.map(x => [Number(x.id), x]));
// 內置庫的序號快照：拉取時新出現的序號在選擇器裏標「新」。
const PULL_BASE_IDS = new Set(LIBRARY.map(x => Number(x.id)));
const LIB_PAGE = 240;
let libHasMore = false;
let libLimit = LIB_PAGE, libOnly = false, libSort = "desc";   // 預設倒序：新序號在前
let libraryAdds = (() => {
  const v = loadJSON(LIB_KEY);
  return Array.isArray(v) ? [...new Set([...LIB_ADDS_BASE, ...v.map(Number)])] : LIB_ADDS_BASE.slice();
})();
// 同定位精靈：用戶往當前精靈的相似定位組裏添加的成員與備註，可導出補丁落庫。
// Personal rows, including explicit hides and cleared notes, override new defaults.
function loadPickGroups(key, saved, defaults){
  const groups = {};
  for(const source of [loadJSON(key), saved, defaults]){
    if(!source || typeof source !== 'object' || Array.isArray(source)) continue;
    for(const [owner,rows] of Object.entries(source)){
      if(!/^\d+$/.test(owner) || !Array.isArray(rows)) continue;
      const list = groups[owner] ??= [];
      const seen = new Set(list.map(row=>String(row.id)));
      for(const row of rows){
        if(!row || seen.has(String(row.id))) continue;
        list.push({...row});
        seen.add(String(row.id));
      }
    }
  }
  return groups;
}
const ROLE_KEY = EDIT_KEY + "_roles";
const ROLE_ADDS_BASE = (DATA.role_adds && DATA.role_adds.groups) || {};
let roleAdds = loadPickGroups(ROLE_KEY, DATA.role_adds?.savedGroups, ROLE_ADDS_BASE);
let roleDirty = false;   // 只有用戶真的改過纔回寫，避免開頁時用舊 DATA 覆蓋目錄
/* 被剋制精靈：剋制這隻精靈的對手（天敵）。與相似定位同一套交互，
   但資料沒有內置分組（屬性相剋表不在本地），所以整組都由用戶維護。 */
const COUNTER_KEY = EDIT_KEY + "_counters";
const COUNTER_ADDS_BASE = (DATA.counter_adds && DATA.counter_adds.groups) || {};
let counterAdds = loadPickGroups(COUNTER_KEY, DATA.counter_adds?.savedGroups, COUNTER_ADDS_BASE);
let counterDirty = false;
let libContext = "list";        // "list"＝列表末尾＋；"role"＝同定位；"counter"＝被剋制；"lineup"＝陣容空位
let catalogPreview=null;
const nodeOf = k => allMap.get(String(k)) || (catalogPreview?.k===String(k)?catalogPreview:null);
/* 「這隻精靈現在在不在左側列表」的唯一判定：資料層存在 **且** 沒被軟刪除。
   注意 nodeOf() 對已刪精靈仍然為真（刪除只寫 deletions 標記、不刪節點），
   所以庫面板的「已添加」／「只看未添加」／重複添加攔截／標籤浮層跳轉／hash 選擇
   一律用 inListOf()；只有「畫布成員／連線端點／導入缺員」這類看資料層的地方纔用 nodeOf()。 */
const inListOf = k => { const n = nodeOf(k); return !!n && n!==catalogPreview && !isDeleted(n.k); };
const ratingOf = n => String((n && n.rating) || "").trim() || "未評級";
/* ---------- 小工具（全文件共用） ---------- */
const peakControls = new Map([...peakRoot.querySelectorAll('main > header button')].map(btn=>[btn.id,btn]));
const $ = id => peakControls.get(id) || peakRoot.getElementById(id);
const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));
const sid = v => String(v == null ? "" : v);
const esc = v => String(v == null ? "" : v).replace(/[&<>"']/g, c => ({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
const short = (s,n) => { s = String(s||""); return s.length > n ? s.slice(0,n) + "…" : s; };

/* 存檔形狀兜底：JSON 能解析但類型不對（手改過、舊版本殘留）不能讓整頁起不來。
   語法錯由 loadJSON 的 try/catch 兜住；這裏再兜一層「能解析、類型錯」。 */
const objOr = (v, fb) => (v && typeof v === "object" && !Array.isArray(v)) ? v : fb;
const arrOr = v => Array.isArray(v) ? v : [];
let edits = objOr(loadJSON(EDIT_KEY), {});
const LOCAL_DELETIONS = loadJSON(DEL_KEY);
let deletions = (LOCAL_DELETIONS && typeof LOCAL_DELETIONS === "object" && !Array.isArray(LOCAL_DELETIONS))
  ? LOCAL_DELETIONS
  : Object.assign({}, (DATA.deletions && typeof DATA.deletions === "object") ? DATA.deletions : {});
let systemState = Object.assign({create: [], edits: {}, overwrite: [], delete: []},
  objOr(loadJSON(SYS_KEY), {}));
systemState.create = arrOr(systemState.create).filter(x => x && typeof x === "object");
systemState.overwrite = arrOr(systemState.overwrite).filter(x => x && typeof x === "object");
systemState.delete = arrOr(systemState.delete);
systemState.edits = objOr(systemState.edits, {});
const edgeRaw = loadJSON(EDGE_KEY);
let edgeState = Array.isArray(edgeRaw) ? edgeRaw : null;
const BASE_EDGES = (DATA.edges || []).map(e => Object.assign({}, e));
const curEdges = () => edgeState || BASE_EDGES;
const state = {q:"", sel:null, cursor:0, visible:[], kbd:false};   // kbd＝鍵盤導航中，才顯示 cursor 框

let saveWarnAt = 0;
function loadJSON(k){ try{ const v = localStorage.getItem(k); return v ? JSON.parse(v) : null; }catch(e){ return null; } }
/* 寫失敗必須讓用戶知道：配額滿 / 隱私模式 / file:// 禁寫時以前是靜默丟改動 */
function saveJSON(k,v){
  try{
    const next = v == null ? null : JSON.stringify(v);
    const previous=localStorage.getItem(k),changed=previous!==next;
    next == null ? localStorage.removeItem(k) : localStorage.setItem(k,next);
    if(changed && peakContext.peakGuard && peakBackupKeys().includes(k)){
      let label=new Map([[EDIT_KEY,'精靈資料'],[SYS_KEY,'體系'],[DEL_KEY,'精靈移除或復原'],[EDGE_KEY,'體系連線'],[LIB_KEY,'精靈清單'],[ROLE_KEY,'相似定位'],[COUNTER_KEY,'對位關係'],[SOUL_TAGS_KEY,'魂印標籤'],[GLOSSARY_EXTRA_KEY,'名詞'],[RACE_ADV_KEY,'種族值']]).get(k)||'巔峰資料';
      let labels=[];
      try{
        const old=JSON.parse(previous)||{},cur=v||{};
        const diff=(a,b)=>[...new Set([...Object.keys(a),...Object.keys(b)])].filter(i=>JSON.stringify(a[i])!==JSON.stringify(b[i]));
        if(k===SYS_KEY){
          const byName=o=>Object.fromEntries([...(o.create||[]),...(o.overwrite||[]),...(o.delete||[])].map(x=>[x.key||x.name||x,x]).concat(Object.entries(o.edits||{})));
          labels=diff(byName(old),byName(cur)).map(x=>label+' · '+x);
        }else if(k===EDIT_KEY){
          labels=diff(old,cur).map(id=>label+' · '+(nodeOf(id)?.name||id));
        }else if([ROLE_KEY,COUNTER_KEY].includes(k))labels=[label+' · '+(nodeOf(state.sel)?.name||state.sel)];
      }catch{}
      peakContext.peakGuard.changed(...(labels.length?labels:[label]));
    }
    if([EDIT_KEY, DEL_KEY, SYS_KEY, LIB_KEY, ROLE_KEY, COUNTER_KEY, EDGE_KEY].includes(k)){
      try{ scheduleProjectSave(); }catch(e){}
    }
    return true;
  }catch(e){
    const now = Date.now();
    if(now - saveWarnAt > 8000){
      saveWarnAt = now;
      try{ toast("瀏覽器存儲寫入失敗：這次改動不會被記住（容量已滿或存儲被禁用）"); }catch(_){}
    }
    return false;
  }
}
function saveEdits(){ saveJSON(EDIT_KEY, edits); }
function saveDeletions(){ saveJSON(DEL_KEY, deletions); }
function saveSystems(){
  const busy = (systemState.create||[]).length || Object.keys(systemState.edits||{}).length ||
    (systemState.overwrite||[]).length || (systemState.delete||[]).length;
  return saveJSON(SYS_KEY, busy ? systemState : null);
}
function saveEdges(){ edgeState = Array.isArray(edgeState) ? edgeState : []; saveJSON(EDGE_KEY, edgeState); }
/* 畫布裏「真正的內容量」：備註卡 / 技能卡 / 三類連線 / 名詞卡。
   注意**不算節點座標**——座標哪份都有，不能用來判斷新舊。
   2026-12-06 事故：頁面早先「更新體系」拉進來的體系一直留在 systemState.create 裏，
   後來構建也帶了同名體系，舊副本在 applySystemState 裏把新資料整條蓋掉 →
   備註卡不見了、連線少了幾根。
   判斷條件刻意收窄：只有「頁面副本一個內容都沒有、構建裏有」才換成構建那份，
   頁面副本自己帶備註/技能/連線時一律保留（那是用戶在本機編輯過的）。 */
function canvasContent(cv){
  if(!cv || typeof cv !== "object") return 0;
  const n = v => Array.isArray(v) ? v.length : 0;
  return n(cv.notes) + n(cv.skills) + n(cv.skill_links) + n(cv.note_links)
    + n(cv.terms) + n(cv.term_links);
}
let staleCanvasFixed = 0, staleCanvasNoticed = false;

/* 體系成員裏沒進總表的精靈，運行時也要有節點：新建/導入體系後立刻能顯示。
   節點集合以 DATA.systems 的成員名單為準補，不依賴構建時算好。 */
function ensureOutsideNodes(){
  const pageIds = new Set((DATA.nodes||[]).map(n => String(n.id)));
  // 某隻參照精靈後來被加進列表：刪掉 outside 副本，別讓舊節點蓋住正式節點。
  for(let i = OUTSIDE_NODES.length - 1; i >= 0; i--){
    const n = OUTSIDE_NODES[i];
    if(!pageIds.has(String(n.k))) continue;
    OUTSIDE_NODES.splice(i, 1);
    if(DATA.outside) delete DATA.outside[n.k];
    if(allMap.get(n.k) === n) allMap.delete(n.k);
  }
  (DATA.nodes||[]).forEach(n => { if(pageIds.has(String(n.k))) allMap.set(String(n.k), n); });
  const have = new Set(allMap.keys());
  const need = new Set();
  (DATA.systems||[]).forEach(s => memberIds(s).forEach(id => need.add(id)));
  Object.entries(DATA.links||{}).forEach(([a, rows]) => {
    need.add(a);
    (rows||[]).forEach(r => need.add(r && r.to));
  });
  let added = 0;
  need.forEach(id => {
    if(have.has(String(id))) return;
    const e = LIB_MAP.get(Number(id)) || {};
    const n = {
      k:String(id), id:Number(id), outside:true,
      name:e.name || ("序號 " + id), attr:e.attr || "—",
      hint:"體系/連線點名的組件或對位對象，未進入可選精靈列表，僅作參照",
      classes:[], custom_fields:{}, key_skills:[], marked_deleted:false,
      note:"", portrait:"", rating:"", rel_count:0,
      roles:[], skills:[], soul_mark:"", aliases:[]
    };
    OUTSIDE_NODES.push(n);
    allMap.set(n.k, n);
    DATA.outside = DATA.outside || {};
    DATA.outside[n.k] = n;
    added++;
  });
  return added;
}
function correctDuo(s){
 if(!/^大[姊姐]豬公式(?:（重畫版）)?$/.test(s.key))return;
 if(['同步體力／PP → 先三爆發','同步體力上限與PP後由庫坦出手'].includes(s.carrier))s.carrier='斯布林蒂主動下場 → 庫坦以殘戮砍殺先制 +3 出手';
 for(const n of s.canvas?.notes||[]){
 if(n.text==='庫坦先三在對手免固傷時轉等量真傷'){
 n.text='已損失的 PP 總和 × 30 ＝ 追加固定傷害。對手免疫固定傷害時，額外附加等量真實傷害。';
 const sizes=s.canvas.note_sizes??={};const size=sizes[n.id]??={};size.boxH=Math.max(size.boxH||0,148);
 }}
 for(const m of Object.values(s.edge_meta||{}))if(m.note==='同步體力上限／PP → 先三粉傷真傷')m.note='未來鏈接達 3／2／1 級，依次同步體力上限、體力、PP';
 if(s.body?.includes('免固傷時轉真傷'))s.body=s.body.replace('免固傷時轉真傷','免疫固定傷害時額外附加等量真實傷害').replace('先三粉傷真傷','先制 +3 追加固定傷害');
}
function applySystemState(){
  const base = BASE_SYSTEMS.map(x => JSON.parse(JSON.stringify(x)));
  const gone = new Set((systemState.delete||[]).map(String));
  let list = base.filter(x => !gone.has(String(x.key)));
  (systemState.overwrite||[]).forEach(p => {
    const i = list.findIndex(x => String(x.key) === String(p.key));
    if(i >= 0) list[i] = Object.assign({}, list[i], p);
  });
  (systemState.create||[]).forEach(item => {
    const i = list.findIndex(x => String(x.key) === String(item.key));
    if(i < 0){ list.push(JSON.parse(JSON.stringify(item))); return; }
    // 同 key 已在構建裏：其餘字段仍用頁面那份（本機改動優先），
    // 但頁面那份是「空畫布」而構建裏有內容時，畫布與連線歸屬取構建的。
    if(canvasContent(item.canvas) === 0 && canvasContent(list[i].canvas) > 0){
      staleCanvasFixed++;
      list[i] = Object.assign({}, item, {
        canvas: list[i].canvas, chain_edges: list[i].chain_edges, edge_meta: list[i].edge_meta
      });
    }else{
      list[i] = Object.assign({}, list[i], item);
    }
  });
  Object.entries(systemState.edits||{}).forEach(([k,v]) => {
    const item = list.find(x => String(x.key) === String(k));
    if(item) Object.assign(item, v);
  });
  // Reconcile the first generated duo diagram after browser overrides.
  for(const duo of list.filter(s=>/^大[姊姐]豬公式(?:（重畫版）)?$/.test(s.key))){

  const prior=duo?.canvas?.notes?.find(n=>String(n.text).replace(/\s/g,"")==="依已損失的PP追加固定傷害，對手免疫固定傷害時額外附加等量真實傷害。");
  if(prior && [4600,4503].every(id=>duo.canvas.nodes.some(n=>Number(n.id)===id))){
    const canvas=duo.canvas=structuredClone(duo.canvas);
    canvas.notes.find(n=>n.id===prior.id).text="庫坦先三在對手免固傷時轉等量真傷";
    const sizes=canvas.note_sizes??={};
    sizes[prior.id]={...sizes[prior.id],boxW:sizes[prior.id]?.boxW||266};
    if(!duo.carrier||duo.carrier.startsWith("斯布林蒂三級連結")||duo.carrier==="同步體力上限與PP後由庫坦出手")duo.carrier="同步體力／PP → 先三爆發";
    const edges=duo.chain_edges||[];
    if(!edges.some(([a,b])=>edgeKeyOf(a,b)==="4503|4600")){
      duo.chain_edges=[...edges,[4600,4503]];
      (canvas.wire_styles??={})["4503|4600"]={pattern:"solid",arrow:"end"};
      (canvas.edge_colors??={})["4503|4600"]="#397AC5";
    }
    const pair=duo.chain_edges.find(([a,b])=>edgeKeyOf(a,b)==="4503|4600").join("-");
    const meta=duo.edge_meta?.[pair];
    if(!meta?.note)duo.edge_meta={...duo.edge_meta,[pair]:{type:"resource",...meta,note:"同步體力上限／PP → 先三粉傷真傷"}};
  }
  }
  for(const s of list){
    if(s.canvas?.terms?.some(r=>/羣[輝芳]加護/.test(r.t))){
      s.canvas=JSON.parse(JSON.stringify(s.canvas).replaceAll('羣輝加護','群輝加護').replaceAll('羣芳加護','群芳加護'));
    }
  }
  list.forEach(correctDuo);
  DATA.systems = list;
  ensureOutsideNodes();
  // 節點上不再緩存所屬體系（見 systemsOfSpirit）：緩存是之前 outside 顯示 0 的根因。
}

function libraryNode(id){
  const e = LIB_MAP.get(Number(id)); if(!e) return null;
  return {
    k:String(id), id:Number(id), name:e.name, attr:e.attr,
    tier:"—", strength:"未評級", audit:{}, note:"",
    aliases:[], systems:[], rating:"暫無評級", key_skills:[],
    soul_mark:"", portrait:"", skills:[], custom_fields:[],
    rel_count:0, library_added:true
  };
}
function applyLibraryAdds(){
  libraryAdds = [...new Set(libraryAdds.map(Number))].filter(id => LIB_MAP.has(id));
  // 淺拷貝足夠：這裏只改 soul_mark，systems 由 applySystemState 整體賦值，不會改嵌套數組
  const list = BASE_NODES.map(x => Object.assign({}, x));
  // 拉取覆蓋層：同一隻精靈在 SeerAPI 有了更新的魂印時，內聯快照（DATA.media）已經過時，
  // 這裏把它疊到 soul_mark（soulOf 的第一優先字段）；編輯器補丁仍由 effective() 壓在上面。
  list.forEach(n => {
    const raw = rawSoul[String(n.id)] || rawSoul[String(n.k)];
    if(!raw) return;
    if(raw.soul) n.soul_mark = String(raw.soul);
    // 有兩條以上才掛版本表；只有一條時也要掛一條，否則 soulVersionsOf 會拿資料層/庫裏的
    // 老版本來算，soulOf 直接返回老文本，剛拉到的強化魂印和新名詞永遠不出現。
    if(Array.isArray(raw.versions) && raw.versions.length >= 2) n.soul_r = raw.versions;
    else if(raw.soul && Number.isFinite(Number(raw.sid)) && String(raw.sid) !== "")
      n.soul_r = [{id: Number(raw.sid), text: String(raw.soul)}];
  });
  const seen = new Set(list.map(n => String(n.k)));
  modeOnlyIds.clear();
  for(const id of Object.values(serverRules).flatMap(server=>[...Object.keys(server.master.costs).map(Number),...server.expert.ban,...Object.values(server.rules).flat()])){
    if(!seen.has(String(id)) && !libraryAdds.includes(id))modeOnlyIds.add(id);
  }
  [...libraryAdds,...modeOnlyIds].forEach(id => {
    if(seen.has(String(id))) return;
    const node = libraryNode(id);
    if(!node || !soulOf(node).trim()) return;   // 無魂印精靈不進入列表
    list.push(node); seen.add(String(node.k));
  });
  // allMap 保留 SP 供切換型態及舊連結使用。
  DATA.nodes = list.filter(n=>Number(n.id)!==13311);
  if(DATA.stats) DATA.stats.spirits = DATA.nodes.length;   // 運行態含庫添加，stats 跟着走（文件裏的口徑不動）
  allMap.clear();
  list.forEach(n => allMap.set(String(n.k), n));
  OUTSIDE_NODES.forEach(n => allMap.set(String(n.k), n));
  applySystemState();                 // 順帶重算每個節點的所屬體系
}
function saveLibraryAdds(){
  const changed = JSON.stringify(libraryAdds) !== JSON.stringify(LIB_ADDS_BASE);
  saveJSON(LIB_KEY, changed ? libraryAdds : null);

}
function saveRoleAdds(){
  roleDirty = true;
  const changed = JSON.stringify(roleAdds) !== JSON.stringify(ROLE_ADDS_BASE);
  saveJSON(ROLE_KEY, changed ? roleAdds : null);

}
function saveCounterAdds(){
  counterDirty = true;
  const changed = JSON.stringify(counterAdds) !== JSON.stringify(COUNTER_ADDS_BASE);
  saveJSON(COUNTER_KEY, changed ? counterAdds : null);
}
/* 「相似定位」與「被剋制精靈」共用同一套讀寫：只有 store 不同
   （role 有內置分組可疊，counter 純手動）。避免兩塊各寫一套增刪規則。 */
// 對局只存在被剋制方的劣勢對位，優勢對位反向讀寫同一筆。
const isMatchup = kind => kind === "advantage" || kind === "counter";
const pairFor = (kind,owner,id) => kind === "advantage" ? [String(id),Number(owner)] : [String(owner),Number(id)];
const pickStore = kind => isMatchup(kind) ? counterAdds : roleAdds;
const pickSave = kind => isMatchup(kind) ? saveCounterAdds : saveRoleAdds;
const pickLabel = kind => kind === "advantage" ? "優勢對位" : kind === "counter" ? "劣勢對位" : "同定位精靈";
function pickRows(kind, owner){
  if(kind === "advantage"){
    const matches = [];
    for(const [id, rows] of Object.entries(counterAdds)){
      const row = rows.find(x => !x.hidden && String(x.id) === String(owner));
      if(row) matches.push({...row, id});
    }
    return matches;
  }
  return (pickStore(kind)[String(owner)] || []).filter(x => !x.hidden);
}
function pickActiveIds(kind, owner){
  const own = String(owner);
  // 劣勢對位可記錄同精靈對戰，相似定位仍排除自身。
  if(isMatchup(kind)) return pickRows(kind, own).map(x => String(x.id));
  const hidden = new Set((roleAdds[own] || []).filter(x => x.hidden).map(x => String(x.id)));
  const ids = [];
  const push = k => { if(k === own || hidden.has(k) || ids.includes(k)) return; ids.push(k); };
  // 1 內置分組：組內成員本來就互相顯示
  (DATA.roles || []).forEach(g => {
    if(!(g.members||[]).map(String).includes(own)) return;
    (g.members||[]).forEach(id => push(String(id)));
  });
  // 2 自己加的
  pickRows("role", own).forEach(a => push(String(a.id)));
  // 3 別人把「我」加進了他的相似定位 → 我這邊也顯示他（2026-12-06 雙向）
  //   關係只存單向（A 的數組裏有 B），顯示時對稱推導；被剋制不做這一步（不對稱）。
  Object.keys(roleAdds).forEach(other => {
    if(other === own) return;
    const hit = (roleAdds[other] || []).some(x => String(x.id) === own && !x.hidden);
    if(hit) push(other);
  });
  return ids;
}
function addToPick(kind, target){
  const [owner,sid] = pairFor(kind,state.sel,target);
  if(!isMatchup(kind) && String(sid) === owner){
    toast("不能把自己加進" + pickLabel(kind));
    return false;
  }
  const store = pickStore(kind);
  const list = store[owner] || (store[owner] = []);
  const row = list.find(x => String(x.id) === String(sid));
  if(row && !row.hidden){ toast("這隻精靈已經在" + pickLabel(kind) + "裏了"); return false; }
  if(row) delete row.hidden; else list.push({id: sid, note: ""});
  // 相似定位是雙向關係：對方之前要是把「我」刪掉過（留了 hidden），這次添加要一併恢復
  if(kind === "role"){
    const back = store[String(sid)] || [];
    const mirror = back.find(x => String(x.id) === owner);
    if(mirror && mirror.hidden) delete mirror.hidden;
  }
  pickSave(kind)();
  return true;
}
/* 隱藏一條成員關係：同一 id 只留一行 hidden，避免反覆增刪把數組堆成垃圾 */
function hidePickRow(store, who, target){
  const list = store[who] || (store[who] = []);
  const row = list.find(x => String(x.id) === String(target));
  store[who] = list.filter(x => String(x.id) !== String(target))
    .concat([{id: Number(target), note: (row && row.note) || "", noteCleared: row?.noteCleared, hidden: true}]);
}
function removeFromPick(kind, id){
  const [owner,sid] = pairFor(kind,state.sel,id);
  const store = pickStore(kind);
  hidePickRow(store, owner, sid);
  // 相似定位是雙向關係：從我這刪掉，對方那邊也不顯示我（被剋制不對稱，只刪一邊）
  if(kind === "role") hidePickRow(store, String(sid), owner);
  pickSave(kind)();
  if(isMatchup(kind)) renderCounters(); else renderRoles();
  if($("libModal").classList.contains("on")) renderLibraryResults();   // 庫面板沒開就別白渲染一遍
}
const loadingSouls=new Map();
let librarySession=0;
async function readLibrarySouls(id){
  const sid=Number(id),row=LIB_MAP.get(sid);
  if(!row)return false;
  if(!loadingSouls.has(sid)){
    const request=peakContext.readLibrarySouls(sid).then(souls=>{
      if(!souls.length)return false;
      row.soulmarks=souls;
      row.soul=souls.at(-1).text;
      soulCacheInvalidate();
      return true;
    }).finally(()=>loadingSouls.delete(sid));
    loadingSouls.set(sid,request);
  }
  return loadingSouls.get(sid);
}
async function addFromLibrary(id,button){
  const sid = Number(id);
  if(!LIB_MAP.has(sid)) return;
  if(libContext === "lineup"){
    if(!ldPickTarget){ closeLibrary(); return; }
    if(!inListOf(String(sid))){ toast("請先把這隻精靈加入左側列表"); return; }
    const area = ldPickTarget.area;
    ldSelected = ldPickTarget.team;
    ldSetSlot(ldPickTarget.team, ldPickTarget.slot, String(sid), area);
    closeLibrary();
    return;
  }
  const session=librarySession,owner=state.sel;
  const current=()=>session===librarySession && owner===state.sel && $("libModal").classList.contains("on");
  let hasSoul;
  if(button){button.disabled=true;button.textContent="讀取中…";}
  try{
    hasSoul=await readLibrarySouls(sid);
  }catch{
    if(current())toast("魂印資料載入失敗，請重試");
    return;
  }finally{
    if(button){button.disabled=false;button.textContent="添加";}
  }
  if(!current())return;
  if(!hasSoul){toast("這隻精靈沒有魂印，不加入列表");return;}
  if(libContext === "role" || isMatchup(libContext)){
    const kind = libContext;
    if(!addToPick(kind, sid)) return;
    const grown = ensureInList(sid, hasSoul);      // 不在列表就（恢復／）加入列表
    if(isMatchup(kind)) renderLibraryResults(false);
    else closeLibrary();
    if(grown !== "present") renderList();
    if(isMatchup(kind)) renderCounters(); else renderRoles();
    hydrateSkills(sid);
    return;
  }
  if(inListOf(String(sid))){ toast("這隻精靈已經在列表裏了"); return; }
  const grown = ensureInList(sid, hasSoul);
  if(grown === "none"){ toast("這隻精靈沒有魂印，不加入列表"); return; }
  renderAll();
  if($("libModal").classList.contains("on")) renderLibraryResults();
  select(String(sid));
  hydrateSkills(sid);
}
/* 讓一隻精靈出現在左側列表，四種情況收斂在這一處（庫面板與同定位面板共用）：
   present＝本來就在；restored＝節點還在、只是被軟刪除，清標記即可；
   added＝不在資料層，寫 libraryAdds 再由 applyLibraryAdds() 建節點；
   none＝不在資料層且沒有魂印（無魂印精靈不進列表）。 */
function ensureInList(id, hasSoul){
  const key = String(id);
  if(inListOf(key)) return "present";
  if(nodeOf(key)){ markDeleted(key, false); return "restored"; }
  if(!hasSoul) return "none";
  libraryAdds = [...new Set([...libraryAdds.map(Number), Number(id)])];
  saveLibraryAdds(); applyLibraryAdds();
  return "added";
}
function openLibrary(){
  librarySession++;
  $("libQ").value = "";
  const pick = isMatchup(libContext) || libContext === "role" ? pickLabel(libContext) : "";
  const lineupMode = libContext === "lineup";
  // 「挑一組」模式預設只看左側列表（2026-12-06 用戶要求）：候選基本都在列表裏，
  // 全庫近兩千只一打開就刷屏；本組已有的成員恆保留（inList || 已在組裏），方便直接刪。
  // 列表模式（從精靈庫添加）仍是「只看未添加」預設關。開關照舊可手動切。
  libOnly = !!pick || lineupMode;
  const only = $("libOnly");
  if(only){ only.checked = libOnly; only.disabled = lineupMode; }
  resetLibFilter();                     // 每次打開從零開始，避免上次條件殘留
  closeLibFilterPanel();
  $("libTitle").textContent = lineupMode ? "添加精靈" : pick ? ("編輯" + pick) : "從精靈庫添加";
  const onlyText = $("libOnlyText");
  if(onlyText) onlyText.textContent = (pick || lineupMode) ? "只看左側列表" : "只看未添加";
  $("libModal").classList.add("on");
  renderLibraryResults(true);
}
function openRoleLibrary(){ libContext = "role"; openLibrary(); }
function openCounterLibrary(kind = "counter"){ libContext = kind; openLibrary(); }
function closeLibrary(){
  librarySession++;
  closeLibFilterPanel();
  $("libModal").classList.remove("on");
  libContext = "list";
  ldPickTarget = null;
}
/* ---------- 精靈庫篩選：與主列表同款「屬性 / 魂印標籤 / 評級」 ---------- */
/* 頂部「備註」開關：控制圖鑑裏是否顯示備註塊。預設開；亮色＝白底常規按鈕，
   暗色跟隨主題（.btn 用 --field），開啟態複用 .btn.primary 的藍色，與「精靈拉取」一致。 */
const NOTE_SHOW_KEY = EDIT_KEY + "_shownote"; // Legacy backups only
let showNote=true;
function applyNoteSwitch(){
  const btn = $("btnNote");
  if(!btn) return;
  btn.classList.toggle("primary", showNote);
  btn.setAttribute("aria-pressed", String(showNote));
  btn.title = showNote ? "隱藏圖鑑裏的備註" : "顯示圖鑑裏的備註";
}
function toggleShowNote(){
  showNote = !showNote;
  applyNoteSwitch();
  peakRoot.querySelector('.role-notes .noteblock')?.classList.toggle('note-off',!showNote);
}
const LIB_FILTER = {attr:new Set(), tags:new Set(), rating:""};
/* 體系畫布的候選篩選：只有屬性（體系是手工搭隊，標籤/評級在這裏沒有意義）。
   與主列表的 FILTER 互不影響。 */
const SYS_FILTER = {attr:new Set()};
function libRating(x){
  const n = nodeOf(String(x.id));
  return n ? ratingOf(effective(n.k) || n) : "暫無評級";
}
function libFilterItems(){
  const items = [];
  LIB_FILTER.attr.forEach(v => items.push(["attr", v, v]));
  LIB_FILTER.tags.forEach(v => items.push(["tags", v, v]));
  if(LIB_FILTER.rating) items.push(["rating", LIB_FILTER.rating, "評級 " + LIB_FILTER.rating]);
  return items;
}
function renderLibFilterBar(){
  const btn = $("libFilterBtn"), cnt = $("libFCount"),
    chips = $("libChips");
  if(!btn) return;
  const items = libFilterItems(), n = items.length;
  cnt.textContent = n; cnt.hidden = !n;
  btn.classList.toggle("on", !!n);
  chips.innerHTML = items.map(([g,v,l]) =>
    `<span class="fchip" data-g="${g}" data-v="${esc(v)}" title="移除">${g === "attr" ? attrIconHtml(v, "fic chipic") : ""}<b>${esc(l)}</b><i>×</i></span>`).join("");
}
function renderLibFilterPanel(){
  const body = $("libFBody");
  if(!body) return;
  const attrCount = new Map();
  LIBRARY.forEach(x => attrParts(x.attr).forEach(a => attrCount.set(a, (attrCount.get(a) || 0) + 1)));
  const attrs = [...attrCount.keys()].sort(attrCmp);   // 按屬性序號排，見 attrCmp
  const tagOrder = [...new Set(Object.values(SOUL_TAGS).flat())];
  body.innerHTML = `
    <div class="fgroup"><div class="fopts">${attrs.map(a => foptHtml("attr", a, LIB_FILTER.attr.has(a))).join("")}</div></div>
    <div class="fgroup"><h5>魂印標籤（多選＝同時包含）</h5><div class="fopts">${tagOrder.map(t => foptHtml("tags", t, LIB_FILTER.tags.has(t))).join("")}</div></div>
    <div class="fgroup"><h5>強度評級（輸入文字篩選，僅列表內精靈有評級）</h5>
      <input class="finput" id="libFRating" type="search" placeholder="如 九星 / 七星 / 六星 / 暫無" value="${esc(LIB_FILTER.rating)}"></div>`;
  const inp = $("libFRating");
  inp.addEventListener("input", e => { LIB_FILTER.rating = e.target.value.trim(); applyLibFilter(); });
}
function applyLibFilter(){
  renderLibFilterBar();
  renderLibraryResults(true);
}
function openLibFilterPanel(){
  const p = $("libFilterPanel");
  if(!p) return;
  renderLibFilterPanel();
  const st = $("libFStat");
  if(st) st.textContent = "篩選結果 " + libMatched().length + " 隻";
  p.hidden = false;
  const r = $("libFilterBtn").getBoundingClientRect();
  const bounds = $("libModal").getBoundingClientRect();
  p.style.maxWidth = Math.max(0, bounds.width - 20) + "px";
  const w = p.offsetWidth, h = p.offsetHeight;
  const left = Math.max(bounds.left + 10, Math.min(r.right - w, bounds.right - w - 10));
  let top = r.bottom + 6;
  if(top + h > window.innerHeight - 10) top = Math.max(10, r.top - h - 6);
  p.style.left = left + "px"; p.style.top = top + "px";
}
function closeLibFilterPanel(){ const p = $("libFilterPanel"); if(p) p.hidden = true; }
function resetLibFilter(){
  LIB_FILTER.attr.clear(); LIB_FILTER.tags.clear(); LIB_FILTER.rating = "";
  const i = $("libFRating"); if(i) i.value = "";
  const body = $("libFBody");
  if(body) body.querySelectorAll(".fopt.on").forEach(x => x.classList.remove("on"));
  renderLibFilterBar();
}
function libMatched(){
  const q = String($("libQ").value || "").trim().toLowerCase();
  // 相似定位 / 被剋制 兩種「挑一組」模式共用一套篩選與頂置邏輯，只有 store 不同
  const pickKind = isMatchup(libContext) || libContext === "role" ? libContext : "";
  const lineupMode = libContext === "lineup";
  const memberIds = pickKind ? new Set(pickActiveIds(pickKind, state.sel)) : null;
  const out = LIBRARY.filter(x => {
    if(!lineupMode && Number(x.id)===13311)return false;
    if(q && !peakContext.peakMatchesAlias(peakBaseKey(x.id),q) && ![x.name, x.id, x.attr, formAliases(x.id)].join(" ").toLowerCase().includes(q)) return false;
    if(LIB_FILTER.attr.size && !attrFilterHit(x.attr, LIB_FILTER.attr)) return false;
    if(LIB_FILTER.tags.size && !tagFilterHit(SOUL_TAGS[String(x.id)] || [], LIB_FILTER.tags)) return false;
    if(LIB_FILTER.rating && !libRating(x).includes(LIB_FILTER.rating)) return false;
    if(lineupMode) return inListOf(x.id);   // 陣容空位只能挑左側列表裏已有的精靈
    if(!libOnly) return true;
    // 同一個開關，兩處語義：
    //   列表模式「只看未添加」＝還沒加入左側列表；
    //   同定位模式「只看左側列表」＝只要左側列表裏那批（本組已有的恆保留，方便直接刪除）。
    const inList = inListOf(x.id);          // 軟刪除後應重新出現在「未添加」裏
    return pickKind ? (inList || memberIds.has(String(x.id))) : !inList;
  });
  // 新拉取的精靈序號最大，倒序即可讓它們排在最前。
  out.sort(libSort === "desc"
    ? (a, b) => Number(b.id) - Number(a.id)
    : (a, b) => Number(a.id) - Number(b.id));
  if(!pickKind) return out;
  // 已加入本組（同定位／被剋制）的頂置，其餘保持所選排序
  const head = [], rest = [];
  out.forEach(x => (memberIds.has(String(x.id)) ? head : rest).push(x));
  return head.concat(rest);
}
function renderLibraryResults(reset, appendFrom = 0){
  if(reset) libLimit = LIB_PAGE;
  const pickKind = isMatchup(libContext) || libContext === "role" ? libContext : "";
  const own = new Set(pickKind ? pickActiveIds(pickKind, state.sel) : []);
  const all = libMatched();
  $("libFStat").textContent = "篩選結果 " + all.length + " 隻";
  const rows = all.slice(0, libLimit);
  const countEl = $("libCount");
  if(countEl){
    countEl.innerHTML = all.length === 0 ? "找不到符合條件的精靈"
      : rows.length === all.length ? `已全部載入 <strong>${all.length}</strong> 隻`
      : `已載入 <strong>${rows.length} / ${all.length}</strong> 隻 · 往下滑自動載入`;
  }
  libHasMore = rows.length < all.length;
  const box = $("libResults");
  const keepTop = box.scrollTop;
  const lineupMode = libContext === "lineup";
  const html = rows.slice(appendFrom).map(x => {
    const inList = inListOf(x.id);
    const inPick = pickKind && own.has(String(x.id));
    const disabled = !pickKind && !lineupMode && inList;
    const isNew = !PULL_BASE_IDS.has(Number(x.id));
    const btn = pickKind
      ? (inPick ? `<button type="button" class="danger" data-remove="${esc(x.id)}" data-pick="${pickKind}">刪除</button>`
                : `<button type="button" data-add="${esc(x.id)}">添加</button>`)
      : `<button type="button" data-add="${esc(x.id)}"${disabled ? " disabled" : ""}>${disabled ? "已添加" : "添加"}</button>`;
    const av = imgChain([x.avatar], "head", x.id);
    const img = av.src
      ? `<img src="${esc(av.src)}" data-fb="${esc(av.fb)}" data-name="${esc(x.name)}" loading="lazy" decoding="async" alt="" data-peak-fallback>`
      : `<i>${esc(String(x.name || "?").slice(0, 1))}</i>`;
    return `<div class="lrow" data-id="${esc(x.id)}" title="${esc(x.name)} · #${esc(x.id)} · ${esc(x.attr || "")}">
      <span class="lav">${img}</span>
      <span class="lib-id">${pickKind || lineupMode ? "#" : ""}${esc(x.id)}</span>
      <span class="lib-type">${attrIconHtml(x.attr,"fic",x.typeId)}</span>
      <span class="lname">${esc(x.name)}${isNew ? '<span class="lnew">新</span>' : ""}</span>
      ${btn.replace('<button ', '<button aria-label="'+esc(x.name)+' '+(inPick?'刪除':disabled?'已添加':'添加')+'" ')}
    </div>`;
  }).join("") || `<div class="empty" style="padding:8px">沒有匹配的精靈</div>`;
  if(appendFrom) box.insertAdjacentHTML("beforeend", html);
  else box.innerHTML = html;
  box.scrollTop = reset ? 0 : keepTop;
}

function effective(k){
  const base = nodeOf(k);
  if(!base) return null;
  const local = edits[k];
  if(local !== undefined) return Object.assign({}, base, local);
  const patch = (DATA.editor && DATA.editor.persisted && DATA.editor.persisted[k]) || {};
  return Object.assign({}, base, patch);
}
/* 備註顯示口徑：note 為空且**從沒存過**時才退回舊的 mechanics / editor_note。
   一旦用戶在編輯裏儲存過 note（哪怕是空串＝明確刪光），就以 note 為準，
   否則刪完又被兜底文本頂回來，看着像「刪不掉」。編輯器預填也用這一份。 */
function noteIsSet(n){
  const k = n && (n.k != null ? n.k : n.id);
  if(k == null) return false;
  const local = edits[String(k)] || edits[k];
  if(local && Object.prototype.hasOwnProperty.call(local, "note")) return true;
  const p = (DATA.editor && DATA.editor.persisted && (DATA.editor.persisted[String(k)] || DATA.editor.persisted[k])) || {};
  return Object.prototype.hasOwnProperty.call(p, "note");
}
function displayNoteOf(n){
  n = n || {};
  if(noteIsSet(n)) return String(n.note || "").trim();
  return [].concat(n.mechanics || []).map(x => String(x || "").trim()).filter(Boolean).join("\n") ||
    String(n.editor_note || "").trim();
}
/* 所屬體系只從 DATA.systems 的成員名單現算：不在節點上存副本。
   這樣無論節點來自總表、outside 參照還是運行期庫添加，口徑都只有一處。 */
function memberIds(s){
  return [].concat(s.core||[], s.support||[], s.counter||[]).map(String);
}
function systemsOfSpirit(id){
  const key = String(id);
  return (DATA.systems||[]).filter(s => memberIds(s).includes(key));
}
function sysOf(k){
  const n = nodeOf(k);
  return n ? systemsOfSpirit(n.id) : [];
}
function isDeleted(k){
  const n = nodeOf(k); if(!n) return false;
  return !!(deletions[String(n.id)] || deletions[k]);
}
function markDeleted(k, on){
  const n = nodeOf(k); if(!n) return;
  const id = n.id == null ? k : String(n.id);
  if(on) deletions[id] = true; else delete deletions[id];
  saveDeletions();
}
function mediaRow(n){ return n ? (((DATA.media && DATA.media.spirits) || {})[n.k] || {}) : {}; }
function libOf(n){ return LIB_MAP.get(Number(n && n.id)) || {}; }
// 庫內 1977 只只有 234 只有本地資料圖，官方 H5 立繪只覆蓋老序號，
// 因此按「官方 H5 → jsDelivr → ghfast → gh-proxy」給每張圖排兜底鏈。
const H5_PET = "https://seerh5.61.com/resource/assets/";
const GH_PET = "https://gcore.jsdelivr.net/gh/SeerAPI/seer-unity-assets@main/newseer/assets/art/ui/assets/pet/";
const GH_PET_ALT = [
  "https://ghfast.top/https://raw.githubusercontent.com/SeerAPI/seer-unity-assets/main/newseer/assets/art/ui/assets/pet/",
  "https://gh-proxy.com/https://raw.githubusercontent.com/SeerAPI/seer-unity-assets/main/newseer/assets/art/ui/assets/pet/"
];
const IMG_URLS = new Map();   // 拉取時補齊的圖像：kind:id -> blob URL
function imgChain(primary,kind,id){
  const src='./assets/offline/monster/'+kind+'/'+window.peakMediaId(kind,Number(id))+'.'+peakContext.peakFormat;
  return {src,fb:primary.filter(x=>x&&x.startsWith('data:image/')).join('|')};
}
function imageMemo(kind, id){ return IMG_URLS.get(kind + ":" + Number(id)) || ""; }
function avatarOf(n){
  const im = (mediaRow(n).images)||{}, lib = libOf(n);
  return imgChain([imageMemo("head", n && n.id), im.avatar, lib.avatar], "head", n && n.id);
}
// Warm only the intended portrait, keeping decoded images bounded.
const warmPortraits = new Map();
let portraitTimer;
function warmPeakPortrait(event){
  const item = event.target.closest('#list li[data-k], .ld-slot[data-k]');
  if(!item || item.contains(event.relatedTarget) || navigator.connection?.saveData) return;
  clearTimeout(portraitTimer);
  const warm = () => {
    const n = effective(item.dataset.k);
    if(!n || (event.type === 'pointerover' && !item.matches(':hover'))) return;
    peakContext.warmPet(n.id);
    const {src} = portraitOf(n);
    if(!src || warmPortraits.has(src)) return;
    const img = new Image();
    img.fetchPriority = 'high';
    img.decoding = 'async';
    img.onerror = () => warmPortraits.delete(src);
    img.src = src;
    img.decode?.().catch(()=>{});
    warmPortraits.set(src,img);
    if(warmPortraits.size > 6) warmPortraits.delete(warmPortraits.keys().next().value);
  };
  if(event.type === 'pointerover') portraitTimer = setTimeout(warm, 55);
  else warm();
}
for(const type of ['pointerover','pointerdown','focusin']) peakRoot.addEventListener(type,warmPeakPortrait);
function portraitOf(n){
  const im = (mediaRow(n).images)||{}, lib = libOf(n);
  return imgChain([imageMemo("body", n && n.id), im.portrait, n.portrait, lib.portrait], "body", n && n.id);
}
const SOUL_CACHE = new WeakMap();   // 同一節點只算一次；節點對象重建後自然失效
const SOUL_VERSION_CACHE = new WeakMap();
/* 拉取是就地改庫行（LIB_MAP）和 rawSoul 覆蓋層，節點對象不換新，WeakMap 裏的舊結果
   會一直擋着——表現就是「拉取更新完，魂印強化切換不出現」。動過魂印資料就 soulCacheEpoch++，
   所有緩存當場失效，不用遍歷節點。 */
let soulCacheEpoch = 0;
/* 專屬名詞歸屬表是按「當前魂印正文」反查出來的，魂印一變（拉取到強化版、
   切換 UP/--）就必須一起失效，否則新詞歸不到這隻精靈身上，術語區整段不顯示。 */
function soulCacheInvalidate(){
  soulCacheEpoch++;
  termOwnerCache = null;
  termOwnerSig = "";
  termRuntimeSig = "";
}
/* 魂印強化預設開（2026-12-12 用戶口徑）：每次打開都從最新版（強化版）開始，
   不恢復上次會話點過的舊版選擇；同一次會話內點 UP/-- 仍可臨時切換。 */
let soulPicks = {};
/* 同一隻精靈可能有多條魂印（老版 id 小、新版 id 大）。這裏把資料層和隱藏庫
   裏的版本合起來；只有真正多於一條時纔給界面出切換。 */
function soulVersionsOf(n){
  if(!n) return [];
  const hit = SOUL_VERSION_CACHE.get(n);
  if(hit && hit.e === soulCacheEpoch) return hit.v;
  const out = [], seenIds = new Set(), seenText = new Set();
  const add = raw => {
    const rows = Array.isArray(raw) ? raw : (raw ? [raw] : []);
    rows.forEach(x => {
      if(!x || typeof x !== "object") return;
      const sid = Number(x.id);
      const text = String(x.text || "").trim();
      if(!Number.isFinite(sid) || !text) return;
      // 同一個魂印 id 在資料層和庫裏可能各存一份（文本換行格式不同），
      // 必須按 id 去重，否則單魂印精靈也會被算成兩版、冒出切換開關。
      if(seenIds.has(sid)) return;
      const norm = text.replace(/\s+/g, "");
      if(seenText.has(norm)) return;
      seenIds.add(sid);
      seenText.add(norm);
      out.push(Object.assign({}, x, {id: sid, text}));
    });
  };
  // 拉取結果最鮮：內聯快照（DATA.media）只是構建期的一張舊照片。
  add(libOf(n).soulmarks);
  add(n.soul_r);
  add(mediaRow(n).soul);
  out.sort((a, b) => a.id - b.id);
  SOUL_VERSION_CACHE.set(n, {e: soulCacheEpoch, v: out});
  return out;
}
function chosenSoulVersion(n){
  const rows = soulVersionsOf(n);
  if(!rows.length) return null;
  const want = soulPicks[String(n.id)];
  return rows.find(x => String(x.id) === String(want)) || rows[rows.length - 1];
}
function soulOf(n){
  if(!n) return "";
  // 有明確版本時先走版本選擇；預設最新（id 最大），用戶點了老版纔回老版。
  const versions = soulVersionsOf(n);
  if(versions.length) return chosenSoulVersion(n).text;
  if(n.soul_mark) return String(n.soul_mark);
  const hit = SOUL_CACHE.get(n);
  if(hit && hit.e === soulCacheEpoch) return hit.v;
  // 「當前魂印」只有一條規則：**id 最大＝最新**（SeerAPI 老版在前、強化/新版在後）。
  // 2026-12-05：以前直接信資料層的 primary，而且是資料層優先於庫——資料層若比庫舊
  // （災厄女神 3396：資料層停在 709、庫裏已有 2170），頁面就會顯示舊魂印。
  // 現在兩邊各取 id 最大的那條，誰新用誰。
  const pick = list => {
    const rows = (list || []).filter(x => x && x.id != null);
    return rows.length
      ? rows.reduce((a, b) => (Number(b.id) || 0) > (Number(a.id) || 0) ? b : a)
      : null;
  };
  const mRow = pick(mediaRow(n).soul), lRow = pick(libOf(n).soulmarks);
  let val = "";
  if(mRow && lRow) val = String(((Number(lRow.id) || 0) > (Number(mRow.id) || 0) ? lRow : mRow).text || "");
  else if(mRow) val = String(mRow.text || "");
  else if(lRow) val = String(lRow.text || "");
  else val = String(libOf(n).soul || "");
  SOUL_CACHE.set(n, {e: soulCacheEpoch, v: val});
  return val;
}
function soulVariantToggleHtml(n){
  const rows = soulVersionsOf(n);
  if(rows.length < 2) return "";
  const cur = chosenSoulVersion(n);
  const options=rows.map((row,i)=>{
    const label=i===0?'強化前':rows.length===2?'強化後':'強化後'+i;
    return `<button type="button" data-soul-pet="${esc(String(n.id))}" data-soul-toggle="${esc(String(row.id))}" aria-pressed="${String(cur.id)===String(row.id)}">${label}</button>`;
  });
  return `<div class="soulboost" role="group" aria-label="魂印版本">${options.join('')}</div>`;
}
function setSoulVariant(petId, soulId){
  const n = nodeOf(String(petId)) || effective(String(petId));
  if(!n) return;
  const previous=peakRoot.querySelector('.soulboost [aria-pressed=true]');
  const from=previous?.offsetLeft;
  soulPicks[String(n.id)] = String(soulId);
  // 不寫 localStorage：預設永遠是強化版，手動切換隻在本次會話有效
  // 版本變了＝魂印正文變了：專屬名詞歸屬表也要重算
  termOwnerCache = null;
  termOwnerSig = "";
  termRuntimeSig = "";
  renderHero();
  const active=peakRoot.querySelector('.soulboost [aria-pressed=true]');
  if(active && previous && !matchMedia('(prefers-reduced-motion: reduce)').matches){
    active.style.setProperty('--slide-x',(from-active.offsetLeft)+'px');
    active.style.setProperty('--slide-scale',previous.offsetWidth/active.offsetWidth);
    active.classList.add('slide-in');
    peakRoot.querySelector('#hero .soul')?.animate([{opacity:.55},{opacity:1}],{duration:190});
  }
}
/* 預設只顯示**最新一版**；只有確實存在多條魂印的精靈（如 3592 幽冥帝尊·修羅）
   纔在魂印標題旁出「老魂印 / 新魂印」切換。單版本精靈不受影響。
   node.soul_mark 是當前結算文本；沒有多版本時仍按舊邏輯回落到資料層/庫。 */
function soulBlockHtml(text){
  const t = String(text || "");
  if(!t.trim()) return `<span class="muted">未取回魂印文本</span>`;
  return esc(soulClean(t).split(/\n+/).map(line=>line.trim()).filter(Boolean)
    .map(line=>/^\[[^\]]+\]\s*[：:]?$/.test(line)||/^[•·]/.test(line)?line:"• "+line).join("\n"));
}
/* ---------- 魂印效果標籤：SeerAPI 官方 soulmark.tag 20 類，構建時按精靈算好內聯 ---------- */
const SOUL_TAGS = DATA.soul_tags || {};
/* 內聯快照缺標籤的精靈，打開時先並本機緩存（拉取時補抓的增量） */
const SOUL_TAGS_KEY = EDIT_KEY + "_soul_tags";
let soulTagsExtra = (() => {
  const v = loadJSON(SOUL_TAGS_KEY);
  return v && typeof v === "object" && !Array.isArray(v) ? v : {};
})();
Object.keys(soulTagsExtra).forEach(k => {
  const v = soulTagsExtra[k];
  if(Array.isArray(v) && v.length && !(SOUL_TAGS[k] || []).length) SOUL_TAGS[k] = v;
});
const TAG_KIND = (() => {
  const map = {};
  ["強攻","額外傷害","先制","控制","弱化","干擾","消回合","封屬","減pp"].forEach(t => map[t] = "atk");
  ["護盾","減傷","免傷","護罩","閃避","免疫異常","恢復","體力上限"].forEach(t => map[t] = "def");
  ["輔助","強化","PVE"].forEach(t => map[t] = "fun");
  return map;
})();
function soulTagsOf(n){ return (n && SOUL_TAGS[String(n.id)]) || []; }
function heroSoulTags(n){
  const v = chosenSoulVersion(n);
  return (v && Array.isArray(v.tags) && v.tags.length) ? v.tags : soulTagsOf(n);
}
function soulTagsHtml(n){
  const chosen = chosenSoulVersion(n);
  const saved = heroSoulTags(n);
  const tags = [...new Set(saved.length ? saved : atlasSoulTags[chosen?.id] || [])];
  if(!tags.length) return "";
  return `<div class="soultags">${tags.map(t =>
    `<span class="stag ${TAG_KIND[t] || "fun"}" data-tag="${esc(t)}" role="button" tabindex="0" title="查看有「${esc(t)}」的精靈">${esc(t.replace(/pp/gi,"PP"))}</span>`).join("")}</div>`;
}
/* ---------- 魂印名詞解釋：三種顯示模式（參考官方客戶端三色圓環） ---------- */
const TERM_DATA = (DATA.terms && DATA.terms.terms) || {};
/* 術語表會隨遊戲更新追加條目（新精靈的新專屬名詞），內聯 DATA.terms 只是構建期快照。
   拉取精靈時順手把術語表增量抓回來，存本機；下次打開先並進詞典再建正則。 */
const GLOSSARY_EXTRA_KEY = EDIT_KEY + "_glossary";
const GLOSSARY_KIND = {1: "ex", 2: "eff", 3: "eff", 5: "timing", 6: "eff"};
let glossaryExtra = (() => {
  const v = loadJSON(GLOSSARY_EXTRA_KEY);
  return v && typeof v === "object" && !Array.isArray(v) ? v : {};
})();
Object.keys(glossaryExtra).forEach(name => {
  const row = glossaryExtra[name];
  if(!Array.isArray(row) || String(row[0] || "").length < 6) return;
  if(!TERM_DATA[name]) TERM_DATA[name] = [String(row[0]), "g", String(row[1] || "ex")];
});
// 三扇圓環 = 三檔名詞：精靈專屬 / 通用效果 / 時點。順序＝環上順時針排列。
const TERM_MODES = ["ex", "eff", "timing"];
const MODE_META = {
  ex:    {name:"專屬名詞解釋", color:"#f35555", deep:"#8e2450"},
  eff:   {name:"通用效果名詞", color:"#19bd78", deep:"#166b44"},
  timing:{name:"時點名詞",     color:"#348af5", deep:"#1f4f8a"}
};
// 每個模式單獨一套「長詞優先」正則，互不干擾；運行期補詞後要重建。
const TERM_MODE_RE = {};
function buildTermModes(){
  TERM_MODES.forEach(m => {
    const keys = Object.keys(TERM_DATA).filter(k => (TERM_DATA[k][2] || "ex") === m)
      .sort((a, b) => b.length - a.length);
    TERM_MODE_RE[m] = keys.length
      // 負向斷言：`生命` 後面若接「力/值/量…」說明是「生命力」這類複合詞，不單獨當名詞。
      ? new RegExp("(" + keys.map(k => k.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")).join("|") + ")(?![力值量數率度])", "g")
      : null;
  });
}
buildTermModes();
/* 運行期補詞：拉取到的強化魂印如果自帶 `名稱：釋義` 段，而離線詞典裏還沒有這個詞，
   就按魂印原文的釋義補進詞典。這樣「更新出強化版」的當場就能顯示它的專屬名詞，
   不用等下次重跑 build_soul_terms.py + rebuild_view.py。 */
let termRuntimeSig = "";
function ensureRuntimeTerms(){
  const sig = soulCacheEpoch + "|" + ((DATA.nodes || []).length);
  if(termRuntimeSig === sig) return;
  termRuntimeSig = sig;
  const STOP_SUF = /(狀態|效果|技能|能力|傷害|體力|精靈|屬性|等級)$/;
  const STOP_PRE = /^(該|此|若|當|每|所有|無法|可以|己方|對方|對手|自身)/;
  const names = new Set((DATA.nodes || []).map(n =>
    String((n && n.name) || "").split("·").pop().trim()).filter(Boolean));
  let added = 0;
  (DATA.nodes || []).forEach(n => {
    if(!n || isDeleted(n.k)) return;
    String(soulOf(n) || "").split(/[\n|;；]/).forEach(seg => {
      const m = /^([\u4e00-\u9fa5·]{2,8})[：:](.{8,})$/.exec(seg.trim());
      if(!m) return;
      const name = m[1].trim(), body = m[2].trim();
      if(TERM_DATA[name] || names.has(name) || STOP_SUF.test(name) || STOP_PRE.test(name)) return;
      TERM_DATA[name] = [body.slice(0, 140), "i", "ex"];
      added++;
    });
  });
  if(added) buildTermModes();
}
/* 拉取時補抓術語表增量：只收內聯詞典沒有的詞，按官方 kind 分檔，
   成功新增就重建匹配正則；抓取失敗不影響精靈拉取。 */
async function pullGlossaryTerms(){
  let url = `${SEER_API}/glossary_entry?expand=true&offset=0&limit=100`, pages = 0, added = 0;
  while(url && pages++ < 12){
    const doc = await apiJSON(url).catch(() => null);
    if(!doc) break;
    (doc.results || []).forEach(r => {
      const name = String((r && r.name) || "").trim();
      const desc = String((r && r.desc) || "").trim();
      const mode = GLOSSARY_KIND[Number(r && r.kind)];
      if(!name || desc.length < 6 || !mode || TERM_DATA[name]) return;
      TERM_DATA[name] = [desc.slice(0, 140), "g", mode];
      glossaryExtra[name] = [desc.slice(0, 140), mode];
      added++;
    });
    url = doc.next;
  }
  if(added){
    try{ saveJSON(GLOSSARY_EXTRA_KEY, glossaryExtra); }catch(e){}
    buildTermModes();
  }
  return added;
}
/* 覺醒種族值增量：覺醒形態自帶六維，和魂印強化 UP/-- 無關；拉取時更新緩存。 */
async function pullAwakenStats(){
  let url = `${SEER_API}/pet_advance?expand=true&limit=100&offset=0`, pages = 0, added = 0;
  while(url && pages++ < 5){
    const doc = await apiJSON(url).catch(() => null);
    if(!doc) break;
    (doc.results || []).forEach(r => {
      const id = (r.pet || {}).id, s = (r.soulmark || {}).id, bs = r.base_stats || {};
      const v = [bs.hp, bs.atk, bs.def, bs.sp_atk, bs.sp_def, bs.spd, bs.total];
      if(!id || !s || v.slice(0, 6).some(x => !Number.isFinite(x))) return;
      raceAdvExtra[id] = {s: Number(s), v};
      added++;
    });
    url = doc.next;
  }
  if(added){
    try{ saveJSON(RACE_ADV_KEY, raceAdvExtra); }catch(e){}
  }
  return added;
}
/* 魂印標籤增量：20 個標籤接口各自帶成員魂印列表，反查成 魂印→標籤名，
   給內聯快照裏沒標籤的精靈補上（新精靈尤其需要）。 */
async function pullSoulTags(){
  const doc = await apiJSON(`${SEER_API}/soulmark_tag?expand=true&limit=100&offset=0`).catch(() => null);
  if(!doc) return 0;
  const map = {};
  (doc.results || []).forEach(r => {
    const name = String((r && r.name) || "").trim();
    if(!name) return;
    (r.soulmark || []).forEach(ref => {
      const id = ref && ref.id;
      if(id == null) return;
      (map[id] || (map[id] = [])).push(name);
    });
  });
  let added = 0;
  (DATA.nodes || []).forEach(n => {
    const key = String(n.id == null ? n.k : n.id);
    if((SOUL_TAGS[key] || []).length) return;
    const rows = soulVersionsOf(n);
    for(const v of rows){
      const hit = map[v.id];
      if(hit && hit.length){
        SOUL_TAGS[key] = [...new Set(hit)].slice(0, 8);
        soulTagsExtra[key] = SOUL_TAGS[key];
        added++;
        break;
      }
    }
  });
  if(added){
    try{ saveJSON(SOUL_TAGS_KEY, soulTagsExtra); }catch(e){}
  }
  return added;
}
function soulClean(t){
  return String(t || "")
    .replace(/\[sprite[^\]]*\]/g, "")   // 圖標占位不參與正文，刪掉而不是留「·」
    .replace(/\[color=[^\]]*\]|\[\/color\]/g, "")
    .replace(/[（(]\s*\d+\s*[)）]/g, "")  // SeerAPI analyze 的術語錨點 id（塗蝶的「(329)」＝術語表「回合結束後」）
    .replace(/<br\s*\/?>/gi, "\n")
    .replace(/[{}]/g, "")
    .replace(/\|/g, "\n")          // 庫內魂印用 | 分段，顯示成換行而不是豎線
    .replace(/\u3000/g, " ")
    .trim();
}
/* 專屬名詞歸屬：先在當前頁面每隻精靈的魂印正文裏反查詞條。
   只有“整詞命中且全頁只有一隻精靈的魂印用到”纔算它的專屬名詞；同名多隻（如「能量」）、
   只出現在別人魂印裏的詞（如「謐夜之幕」裏的「幕」）都不算。
   技能文本只補“釋義裏點名這隻精靈、且全頁只有它一個技能用到”的詞（塗蝶的「虛之彩」），
   其餘技能裏撞到的別家專屬詞（聖甲·蓋亞技能裏的「戰意」）不再掛到它身上。 */
let termOwnerCache = null, termOwnerSig = "";
const TERM_PHRASE_RE = /^(該|此|若|當|每|所有|無法|可以)|^\d+[層枚]|(效果|狀態|技能|能力|傷害|體力|精靈|屬性)$/;
const TERM_BAD_DIRECT_RE = /^(該|此)|^\d+[層枚]/;
function termOwnerMap(){
  ensureRuntimeTerms();
  const nodes = (DATA.nodes || []).filter(n => !isDeleted(n.k));
  const sig = nodes.length + "|" + Object.keys(deletions || {}).length + "|"
    + String((nodes[0] || {}).k || "") + "|" + String((nodes[nodes.length - 1] || {}).k || "");
  if(termOwnerCache && termOwnerSig === sig) return termOwnerCache;
  const map = Object.create(null);
  const inlineOwned = Object.create(null);   // 魂印裏自帶「名稱：釋義」的詞，就是這隻精靈的機制
  const re = TERM_MODE_RE.ex;
  const add = (name, id) => {
    if(!TERM_DATA[name] || (TERM_DATA[name][2] || "ex") !== "ex") return;
    const ids = map[name] || (map[name] = []);
    if(!ids.includes(id)) ids.push(id);
  };
  if(re) nodes.forEach(n => {
    const text = soulClean(soulOf(n));
    const rx = new RegExp(re.source, "g");
    let m;
    while((m = rx.exec(text)) !== null) add(m[1] || m[0], String(n.id));
    text.split(/[\n;；]/).forEach(seg => {
      const d = /^([\u4e00-\u9fa5·]{2,8})[：:](.{8,})$/.exec(seg.trim());
      if(d && TERM_DATA[d[1].trim()]) inlineOwned[d[1].trim()] = String(n.id);
    });
  });
  // 技能裏纔出現的專屬詞：釋義點名了某隻精靈，且全頁只有它一個技能文本提到，才補歸屬。
  const skillOnly = Object.create(null);
  if(re) nodes.forEach(n => {
    const text = (skillsOf(n) || []).map(s => s.e).filter(Boolean).join("\n");
    const rx = new RegExp(re.source, "g");
    let m;
    while((m = rx.exec(text)) !== null){
      const name = m[1] || m[0];
      if(map[name] || (TERM_DATA[name] || [])[2] !== "ex") continue;
      (skillOnly[name] || (skillOnly[name] = new Set())).add(String(n.id));
    }
  });
  Object.keys(skillOnly).forEach(name => {
    if(TERM_PHRASE_RE.test(name)) return;
    if(skillOnly[name].size !== 1) return;
    const id = [...skillOnly[name]][0];
    const n = nodes.find(x => String(x.id) === id);
    if(!n || !String(n.name || "").trim()) return;
    map[name] = [id];   // 已排除正文短語，剩下一隻精靈獨有的技能詞歸它
  });
  // 自帶釋義的詞優先歸釋義所在的精靈，避免同名詞撞到別家後整詞不顯示
  Object.keys(inlineOwned).forEach(name => {
    map[name] = [inlineOwned[name]];
  });
  termOwnerCache = map;
  termOwnerSig = sig;
  return map;
}
function termOwns(name, node){
  if(!node) return false;
  const ids = termOwnerMap()[name];
  if(!ids || !ids.includes(String(node.id))) return false;
  if(ids.length === 1) return true;
  // 同一精靈的不同形態（如怒雷神裁·雷伊 / 萬霆神律·雷伊）共用魂印機制，
  // 允許它們共享同一個專屬詞；跨精靈的同名詞仍不顯示。
  const base = n => String((n && n.name) || "").split("·").pop().trim();
  const own = base(node);
  return !!own && ids.every(id => {
    const n = nodeOf(String(id));
    return !!n && base(n) === own;
  });
}
function skillTermText(n, mode){
  if((mode || "ex") !== "ex") return "";
  return (skillsOf(n) || []).map(s => s.e).filter(Boolean).join("\n");
}
/* 當前檔命中的全部名詞：魂印正文（+ 專屬檔的技能效果），再按釋義裏點名的同族詞補齊。
   按首次出現順序，同詞只算一次。
   mode 可顯式傳入——畫布「專屬名詞」選擇器要按 ex 檔取詞，不能跟着右側圖鑑當前檔位走。
   node 用於專屬檔的歸屬校驗：不屬於這隻精靈的 ex 詞，即使魂印/技能文本里撞到了也不顯示。 */
function termHits(text, extras, mode, node){
  ensureRuntimeTerms();
  const m = mode || "ex";
  const re = TERM_MODE_RE[m];
  if(!re) return [];
  const out = [], seen = new Set();
  const owns = name => m !== "ex" || (!TERM_BAD_DIRECT_RE.test(name) && termOwns(name, node));
  const scan = src => {
    if(!src) return;
    const rx = new RegExp(re.source, "g");
    let hit;
    while((hit = rx.exec(soulClean(src))) !== null){
      const name = hit[1] || hit[0];
      if(seen.has(name) || !TERM_DATA[name] || !owns(name)) continue;
      seen.add(name); out.push(name);
    }
  };
  scan(text);
  const extraList = Array.isArray(extras) ? extras : (extras ? [extras] : []);
  if(m === "ex") extraList.forEach(scan);   // 技能效果只算專屬檔
  // 同族補齊：只從**單字總稱**補**以該字結尾**的同族詞（「幕」→白幕／紅幕／藍幕／黃幕／黑幕）。
  // 不再對「致命印記」「回合類效果」這類長詞做釋義包含展開，避免把 3枚致命印記、
  // 該效果為回合類效果這類正文短語當成專屬名詞；同族詞仍須沒有別家歸屬。
  if(m === "ex") out.slice().forEach(k => {
    if(k.length > 1 || !termOwns(k, node)) return;
    const desc = String((TERM_DATA[k] || [])[0] || "");
    Object.keys(TERM_DATA).forEach(t2 => {
      if(seen.has(t2) || t2.length <= k.length || !t2.endsWith(k)) return;
      if((TERM_DATA[t2][2] || "ex") !== "ex") return;
      if(!desc.includes(t2)) return;
      const owners = termOwnerMap()[t2];
      if(owners && owners.length && !termOwns(t2, node)) return;
      seen.add(t2); out.push(t2);
    });
  });
  return out;
}
/* 官方效果編號：一條效果一行，編號靠右（構建時 data/seerapi/skill_effects.json 內聯成
   DATA.skill_effects：技能 id → [{i:效果原文, id:官方編號}]，不顯示來源）。 */
function skillEffectRows(sk){
  if(sk?.effects)return sk.effects;
  const map = DATA.skill_effects || {};
  const raw = map[String(sk && sk.id != null ? sk.id : "")];
  if(!Array.isArray(raw) || !raw.length) return [];
  const parts = String((sk && sk.e) || "").split(/[；;\n]+/).map(x => x.trim()).filter(Boolean);
  return raw.map((x, i) => {
    if(Array.isArray(x)) return { t: String(x[0] || "").trim() || parts[i] || "", id: x[1] == null ? "" : x[1] };
    if(x && typeof x === "object"){
      const t = String(x.i || "").trim();
      return { t: t || parts[i] || "", id: x.id == null ? "" : x.id };
    }
    return { t: parts[i] || "", id: x };
  });
}
function skillEffectHtml(sk){
  const rows = skillEffectRows(sk);
  if(!rows.length) return "";
  return rows.map(r => `<div class="eline"><span class="etxt">${esc(r.t) || '<span class="muted">—</span>'}</span><span class="eid">${r.id === "" ? "" : "#" + esc(r.id)}</span></div>`).join("");
}
function skillsOf(n){
  if(!n) return [];
  const m = mediaRow(n);
  if((m.skills||[]).length) return m.skills;
  const lib = libOf(n);
  if((lib.skills||[]).length) return lib.skills;   // 庫內已是 SeerAPI 短鍵格式
  return (n.skills||[]).map(line => { const p = String(line).split(/｜|\|/).map(x=>x.trim());
    // 資料位格式：名稱｜分類·屬性｜威力x｜PPx｜先制x｜[標記]｜效果；只取尾段當效果。
    const meta = /^威力|^PP|^先制|^第五$|^神諭$|^特訓$/;
    const rest = p.slice(1).filter(x => x && !meta.test(x) && !/·/.test(x));
    return {n:(p[0]||"").trim(), e:rest.join("；").trim(), p:null, pp:null, pr:null, d:""}; }).filter(x=>x.n);
}
/* 技能展示順序（圖鑑與技能選擇器共用）：
   重點技能 → 第五 → 神諭 → 特訓 → 其餘；同一檔內按**學習等級降序**（高等級／後解鎖在前），
   等級相同再按源順序倒序（2026-11-18 用戶要求技能表倒序）。
   2026-12-05：以前只靠「源順序倒序」實現，預設源資料永遠是升序——但庫裏有些行被構建腳本
   排成降序（月冕 4147 存的是 77,76,61…），前端再倒一次就變成 1 級小技能在最前，
   與 media 來源的精靈完全相反。現在顯式按 `lv` 排，不再賭資料順序。 */
function orderedSkills(n){
  const rows = skillsOf(n), keys = keySkillsOf(n);
  const pos = new Map(rows.map((r, i) => [r, i]));
  const rank = sk => {
    const i = keys.indexOf(sk.n);
    if(i >= 0) return i;
    if(sk.f || sk.a || sk.sp) return 100 + (sk.f ? 0 : sk.a ? 1 : 2);
    return 999;
  };
  return rows.slice().sort((a, b) => {
    const ra = rank(a), rb = rank(b);
    if(ra !== rb) return ra - rb;
    const la = Number(a.lv) || 0, lb = Number(b.lv) || 0;
    if(la !== lb) return lb - la;
    return (pos.get(b) || 0) - (pos.get(a) || 0);   // 同等級：源順序倒序
  });
}
const skillAliases=new Map();
function keySkillsOf(n){
  if(!n)return [];
  const names=skillAliases.get(String(n.id));
  return ((effective(n.k)||n).key_skills||[]).map(key=>names?.get(String(key))||String(key));
}
/* 重點技能的唯一判定：只認編輯面板勾選的 key_skills（按名稱匹配）。
   「第五 / 神諭 / 特訓」只是技能標記，用於顯示小節與排序，不再自動算重點。
   2026-11-18 用戶反饋：編輯裏只勾了 1 條，圖鑑卻標出 4-5 條重點——就是自動判定造成的。
   圖鑑、技能卡選擇器、編輯面板候選都走這一份，別再各寫一套。 */
function keyStateOf(n){
  const list = keySkillsOf(n);
  return {list, set: new Set(list)};
}
function isKeySkill(state, sk){ return state.set.has(String(sk && sk.n)); }
function imgFallback(el){
  // data-fb 支持「|」分隔的多級兜底：官方 H5 → jsDelivr → ghfast → gh-proxy。
  const chain = String(el.getAttribute("data-fb") || "").split("|").filter(Boolean);
  const i = Number(el.dataset.fi || 0);
  if(i < chain.length){ el.dataset.fi = i + 1; el.src = chain[i]; return; }
  el.style.display = "none";
  // 圖片與兜底都取不到時用名稱首字佔位，避免留下空白灰塊。
  const box = el.parentElement, name = el.getAttribute("data-name") || "";
  if(box && (box.classList.contains("portrait") || box.classList.contains("pframe")) && !box.querySelector(".none")){
    const d = document.createElement("div"); d.className = "none"; d.textContent = "暫無立繪";
    box.appendChild(d);
  }else if(box && name && !box.querySelector("i")){
    const i = document.createElement("i"); i.textContent = name.slice(0, 1); box.appendChild(i);
  }
}
/* ---------- 篩選：屬性 / 魂印標籤 / 強度評級 / 定位 ---------- */
/* 節點裏的 attr 是連寫的複合屬性（如「聖靈戰鬥」「水龍」），用屬性名最長匹配拆開。 */
const ATTR_WORDS = ["聖靈","混沌","遠古","自然","邪靈","次元","虛空","輪迴","機械","戰鬥","地面","超能",
  "暗影","神祕","飛行","電","冰","火","水","草","光","龍","蟲","普通","王","神靈"];
const ATTR_SORTED = ATTR_WORDS.slice().sort((a,b) => b.length - a.length);
function attrParts(v){
  let rest = String(v == null ? "" : v).trim();
  if(!rest || rest === "—" || rest === "-") return [];
  const out = [];
  let guard = 0;
  // 技能裏的雙屬性常寫成「次元 龍」「次元·龍」，逐段喫掉分隔符再匹配，否則第二枚圖標會丟
  while(rest && guard++ < 4){
    rest = rest.replace(/^[\s·・/、,，+]+/, "");
    const w = ATTR_SORTED.find(x => rest.startsWith(x));
    if(!w) break;
    out.push(w); rest = rest.slice(w.length);
  }
  return out;
}
const FILTER = {attr:new Set(), tags:new Set(), rating:"", roles:new Set(),
  bans:new Set(), costs:new Set(), expert:new Set()};

/* 點魂印標籤查看同標籤精靈：全庫 soul_tags 裏查 id（只讀）。
   「同標籤」開關只把左側列表收窄到「列表內且帶該標籤」的精靈，絕不往 DATA.nodes 里加節點。 */
let tagOnly = "";                       // 非空＝左側只顯示該標籤
function tagIds(tag){
  return Object.keys(SOUL_TAGS).filter(k => (SOUL_TAGS[k] || []).includes(tag))
    .sort((a,b) => Number(a) - Number(b));
}

/* 屬性圖標：官方 pettype 資源按 element_type_combination 單屬性 id 落盤 */
const ATTR_ICON = {"草":1,"水":2,"火":3,"飛行":4,"電":5,"機械":6,"地面":7,"普通":8,"冰":9,
  "超能":10,"戰鬥":11,"光":12,"暗影":13,"神祕":14,"龍":15,"聖靈":16,"次元":17,"遠古":18,
  "邪靈":19,"自然":20,"王":221,"混沌":222,"神靈":223,"輪迴":224,"蟲":225,"虛空":226};
/* 屬性 → 圖標 id：DATA.attr_types 裏同時有單屬性與雙屬性（組合）id，
   雙屬性因此只畫一枚「合併圖標」，不再是兩枚並排。 */
/* 屬性技能（分類=4）不參與元素剋制，資料裏的 type 一律是佔位的「普通」，
   遊戲裏給它一枚專屬圖標（pettype/prop.png，藍色六角星）。 */
const SPECIAL_ATTR_ICON = {"屬性技能": "prop"};
/* 屬性圖標的 CDN 兜底（與立繪同一套倉庫與鏡像順序）：pettype 目錄在
   SeerAPI/seer-unity-assets 的 newseer/assets/art/ui/assets/pettype/<id>.png */
const GH_TYPE = "https://gcore.jsdelivr.net/gh/SeerAPI/seer-unity-assets@main/newseer/assets/art/ui/assets/pettype/";
const GH_TYPE_ALT = [
  "https://fastly.jsdelivr.net/gh/SeerAPI/seer-unity-assets@main/newseer/assets/art/ui/assets/pettype/",
  "https://ghfast.top/https://raw.githubusercontent.com/SeerAPI/seer-unity-assets/main/newseer/assets/art/ui/assets/pettype/",
  "https://gh-proxy.com/https://raw.githubusercontent.com/SeerAPI/seer-unity-assets/main/newseer/assets/art/ui/assets/pettype/"
];
function attrTypeId(name){
  const key = String(name == null ? "" : name).replace(/[\s·・/、,，+]+/g, "");
  if(!key) return 0;
  if(SPECIAL_ATTR_ICON[key]) return SPECIAL_ATTR_ICON[key];
  const map = (DATA && DATA.attr_types) || {};
  return map[key] || ATTR_ICON[key] || ATTR_ICON[name] || 0;
}
/* 屬性排序：按官方屬性序號（DATA.attr_types / ATTR_ICON 裏的 id）從小到大，
   和遊戲裏的屬性表順序一致；取不到序號的（「屬性技能」等）排最後，再按名字兜底。
   2026-12-08 用戶口徑：篩選面板裏的屬性按序號排，不再按出現次數排。 */
function attrRank(name){
  const id = attrTypeId(name);
  return typeof id === "number" && id > 0 ? id : 1e9;
}
function attrCmp(a, b){
  const ra = attrRank(a), rb = attrRank(b);
  if(ra !== rb) return ra - rb;
  return String(a).localeCompare(String(b), "zh");
}
function attrIconHtml(name, cls, typeId){
  const id = Number(typeId) || attrTypeId(name);
  if(!id) return "";
  // 本地 assets 優先（離線可用），取不到就走 CDN 兜底：桌面版「純程序沒素材」打包
  // 不帶 assets/，屬性圖標全靠這條鏈（2026-12-06）。不帶 data-name，兜底全失敗時
  // imgFallback 只隱藏圖標、不塞首字佔位（徽標裏已經有文字）。
  const fb = [GH_TYPE, ...GH_TYPE_ALT].map(b => `${b}${id}.png`).join("|");
  return `<img class="${cls || "fic"}" src="${id=='prop'?'./assets/icons/skills/attribute.png':'./assets/icons/types/'+id+'.png'}"` +
    ` data-fb="" data-peak-fallback alt="">`;
}
/* 屬性徽標：圖標 + 文字。多屬性（如「次元龍」）拆成兩枚圖標，文字仍連寫。 */
function attrChipHtml(attr, opts){
  const text = String(attr == null ? "" : attr).trim();
  if(!text) return "";
  const parts = attrParts(text);
  const cls = "attrchip" + (opts && opts.onDark ? " on-dark" : "") + (opts && opts.small ? " sm" : "");
  // 有組合圖標就只用一枚；實在沒有（生僻組合缺圖）才退回逐屬性小圖標
  const combo = attrIconHtml(text, "aic");
  const icons = combo || parts.slice(0, 2).map(a => attrIconHtml(a, "aic")).join("");
  return `<span class="${cls}" title="${esc(parts.length ? parts.join(" · ") : text)}">${icons}<b>${esc(text)}</b></span>`;
}
/* 技能用徽標：屬性技能顯示專屬圖標 + 「屬性技能」，物攻/特攻才顯示元素 */
function skillAttrChipHtml(sk, opts){
  const cat = String((sk && sk.cat) || "").trim();
  if(cat === "屬性技能") return attrChipHtml("屬性技能", opts);
  return attrChipHtml(sk && sk.t, opts);
}
function foptHtml(g, v, on, label){
  const ic = g === "attr" ? attrIconHtml(v) : "";
  return `<button type="button" class="fopt${ic ? " hasic" : ""}${on ? " on" : ""}" data-g="${g}" data-v="${esc(v)}">${ic}${esc(label == null ? v : label)}</button>`;
}
function renderFilterPanel(){
  const body = $("fBody");
  if(!body) return;
  const attrCount = new Map(), roleCount = new Map();
  (DATA.nodes || []).forEach(n => {
    const e = effNode(n);              // 與英雄區同口徑：含本頁編輯，別讓改過的定位在篩選裏消失
    attrParts(e.attr).forEach(a => attrCount.set(a, (attrCount.get(a) || 0) + 1));
    roleTagsOf(e).forEach(r => roleCount.set(r, (roleCount.get(r) || 0) + 1));
  });
  const attrs = [...attrCount.keys()].sort(attrCmp);   // 按屬性序號排，見 attrCmp
  // 定位選項：分類按詞表順序（core_roles.json#role_classes，隨詞表增刪自動跟隨），
  // 其它是用戶自寫的「特色」，按出現次數排在後面。
  const classOrder = ROLE_CLASS_KEYS;
  const roles = [...roleCount.keys()].sort((a,b) => {
    const ia = classOrder.indexOf(a), ib = classOrder.indexOf(b);
    if(ia >= 0 || ib >= 0) return (ia < 0 ? 99 : ia) - (ib < 0 ? 99 : ib);
    return roleCount.get(b) - roleCount.get(a) || a.localeCompare(b, "zh");
  });
  const tagOrder = [...new Set(Object.values(SOUL_TAGS).flat())];
  body.innerHTML = `
    <div class="fgroup"><div class="fopts">${attrs.map(a => foptHtml("attr", a, FILTER.attr.has(a))).join("")}</div></div>
    ${roles.length ? `<div class="fgroup"><h5>定位（多選＝任一命中）</h5><div class="fopts">${roles.map(r => foptHtml("roles", r, FILTER.roles.has(r))).join("")}</div></div>` : ""}
    <div class="fgroup"><h5>魂印標籤（多選＝同時包含）</h5><div class="fopts">${tagOrder.map(t => foptHtml("tags", t, FILTER.tags.has(t))).join("")}</div></div>
    <div class="fgroup"><h5>強度評級（輸入文字篩選）</h5>
      <input class="finput" id="fRating" type="search" placeholder="如 九星 / 七星 / 六星 / 暫無" value="${esc(FILTER.rating)}"></div>`;
  const input = $("fRating");
  input.addEventListener("input", e => { FILTER.rating = e.target.value.trim(); applyFilter(); });
}
function renderQuickFilters(){
  const bar=$("peak-quick");
  const group=peakMode==="master"?"costs":"bans";
  const selected=FILTER[group];
  const key=region+":"+peakMode;
  if(bar.dataset.key!==key){
    bar.dataset.key=key;
    const options=[["all","全部"]];
    if(group==="costs"){
      const points=[...new Set([0,...Object.values(activeRules?.costs||{})])];
      for(const v of points.sort((a,b)=>b-a)) options.push([String(v),v+"點"]);
    }else{
      options.push(["ban","禁止"]);
      if(peakMode==="competitive")options.push(["ban2","限2"],["ban3","限3"]);
    }
    bar.replaceChildren(...options.map(([value,label])=>{
      const button=document.createElement("button");
      button.type="button";
      button.dataset.v=value;
      button.textContent=label;
      button.onclick=()=>{
        const set=FILTER[group];
        if(value==="all")set.clear();
        else if(!set.delete(value))set.add(value);
        applyFilter();
      };
      return button;
    }));
  }
  for(const b of bar.children){
    b.setAttribute("aria-pressed",String(b.dataset.v==="all" ? !selected.size : selected.has(b.dataset.v)));
  }
}
function renderFilterBar(){
  renderQuickFilters();
  const btn = $("btnFilter"), cnt = $("fCount"),
    chips = $("fChips"), clear = $("fClear");
  if(!btn) return;
  const items = [];
  FILTER.attr.forEach(v => items.push(["attr", v, v]));
  FILTER.tags.forEach(v => items.push(["tags", v, v]));
  if(tagOnly) items.push(["tagOnly", tagOnly, "僅同標籤 " + tagOnly]);
  if(FILTER.rating) items.push(["rating", FILTER.rating, "評級 " + FILTER.rating]);
  FILTER.roles.forEach(v => items.push(["roles", v, v]));
  const n = items.length;
  cnt.textContent = n; cnt.hidden = !n;
  btn.classList.toggle("on", !!n);
  clear.hidden = !n;
  $("filterRow").hidden = !n;
  chips.innerHTML = items.map(([g,v,l]) =>
    `<span class="fchip" data-g="${g}" data-v="${esc(v)}" title="移除">${g === "attr" ? attrIconHtml(v, "fic chipic") : ""}<b>${esc(l)}</b><i>×</i></span>`).join("");
}
function applyFilter(){
  renderFilterBar();
  renderList();
  const st = $("fStat");
  if(st) st.textContent = "篩選結果 " + (state.visible || []).length + " 隻";
}
function openFilterPanel(){
  const p = $("filterPanel");
  renderFilterPanel();
  p.hidden = false;
  const r = $("btnFilter").getBoundingClientRect();
  const w = p.offsetWidth, h = p.offsetHeight;
  const left = Math.max(10, Math.min(r.left, window.innerWidth - w - 10));
  let top = r.bottom + 6;
  if(top + h > window.innerHeight - 10) top = Math.max(10, r.top - h - 6);
  p.style.left = left + "px"; p.style.top = top + "px";
  const st = $("fStat");
  if(st) st.textContent = "篩選結果 " + filtered().length + " 隻";
}
function closeFilterPanel(){ const p = $("filterPanel"); if(p) p.hidden = true; }
function resetFilter(){
  FILTER.attr.clear(); FILTER.tags.clear(); FILTER.roles.clear(); FILTER.rating = "";
  FILTER.bans.clear(); FILTER.costs.clear(); FILTER.expert.clear();
  tagOnly = "";
  const i = $("fRating"); if(i) i.value = "";
  peakRoot.querySelectorAll("#fBody .fopt.on").forEach(x => x.classList.remove("on"));
  const tp = $("tagPeek");
  if(tp && !tp.hidden) renderTagPeek();
  applyFilter();
}

/* ---------- 魂印標籤浮層：查看同標籤精靈 + 是否也顯示在左側列表 ---------- */
let tpTag = "";
function tpRowHtml(id){
  const k = String(id), lib = LIB_MAP.get(Number(id)) || {};
  const node = nodeOf(k), img = imgChain([lib.avatar], "head", id);
  const inList = !!node;
  const rt = node ? ratingOf(effective(k) || node) : "";
  return `<li class="tpitem${state.sel === k ? " on" : ""}" data-k="${esc(k)}">
    <span class="av">${img.src
      ? `<img src="${esc(img.src)}" data-fb="${esc(img.fb)}" data-name="${esc(lib.name || "")}" data-peak-fallback>`
      : `<i>${esc(String(lib.name || "?").slice(0,1))}</i>`}</span>
    <span class="nm">${esc(lib.name || ("#" + id))}</span>
    <span class="idn">#${esc(id)}</span>
    ${inList ? `<span class="inn">列表內</span>` : ""}
    ${rt && node ? `<span class="rt${[...rt].length>4?" rt-long":""}" title="${esc(rt)}">${esc(rt)}</span>` : ""}
  </li>`;
}
function renderTagPeek(){
  const ids = tagIds(tpTag);
  const inListCount = (DATA.nodes || [])
    .filter(n => !isDeleted(n.k) && soulTagsOf(n).includes(tpTag)).length;
  $("tpTitle").textContent = "魂印標籤 · " + tpTag;
  $("tpSub").textContent = "共 " + ids.length + " 隻 · 列表內 " + inListCount + " 隻";
  $("tpList").innerHTML = ids.length
    ? ids.map(tpRowHtml).join("")
    : `<li class="tpitem"><span class="nm">沒有同標籤精靈</span></li>`;
  const sw = $("tpAdd");
  sw.disabled = !inListCount;
  sw.checked = tagOnly === tpTag;
}
function openTagPeek(tag, anchor){
  if(tagOnly && tagOnly !== tag){ tagOnly = ""; applyFilter(); }   // 換標籤＝重新查，先恢復整表
  tpTag = tag;
  renderTagPeek();
  const p = $("tagPeek");
  p.hidden = false;
  const r = anchor.getBoundingClientRect();
  const w = p.offsetWidth, h = p.offsetHeight;
  const left = Math.max(10, Math.min(r.left, window.innerWidth - w - 10));
  let top = r.bottom + 6;
  if(top + h > window.innerHeight - 10) top = Math.max(10, r.top - h - 6);
  p.style.left = left + "px"; p.style.top = top + "px";
}
function closeTagPeek(){ const p = $("tagPeek"); if(p) p.hidden = true; }

/* ---------- list ---------- */
function attrFilterHit(attrText, want, strict = false){
  if(!want || !want.size) return true;
  const parts = attrParts(attrText);
  return strict
    ? parts.length === want.size && parts.every(a => want.has(a))
    : [...want].every(a => parts.includes(a));
}
/* 屬性最多保留兩個：選第三個時淘汰最早選的那個（先進先出），再選第四個淘汰第二個。 */
function toggleAttrRolling(set, v, limit = 2){
  if(set.has(v)){ set.delete(v); return; }
  set.add(v);
  while(set.size > limit) set.delete(set.values().next().value);
}
/* 淘汰舊屬性後，把面板裏所有屬性按鈕的 on 狀態同步一遍，不能只改剛點的那個。 */
function syncAttrButtons(panelId, set){
  const body = $(panelId);
  if(!body) return;
  body.querySelectorAll('.fopt[data-g="attr"]').forEach(b => {
    b.classList.toggle("on", set.has(b.dataset.v));
  });
}
/* 魂印標籤篩選：多選＝必須同時包含所有選中標籤。 */
function tagFilterHit(tags, want){
  if(!want || !want.size) return true;
  return [...want].every(t => tags.includes(t));
}
/* 關鍵字搜尋的統一字段：名稱 / 序號 / 屬性 / 別名 / 定位 / 體系 / 魂印標籤。
   左側列表與體系畫布的「搜尋精靈」共用同一份拼接，避免兩處口徑漂移。 */
function searchTextOf(n){
  const e = effNode(n);
  return [e.name, e.id, e.attr, formAliases(e.id), (e.aliases||[]).join(" "), (e.roles||[]).join(" "),
    (e.classes||[]).join(" "), systemsOfSpirit(e.id).map(s => s.name).join(" "), (soulTagsOf(n)||[]).join(" ")]
    .join(" ").toLowerCase();
}
function peakFilterRank(id){
  if(FILTER.costs.size)return peakRowOf(id)?.cost ?? 0;
  if(!FILTER.bans.size)return 0;
  const states=peakRowOf(id)?.states || [];
  return states.includes("ban") ? 3 : states.includes("ban2") ? 2 : states.includes("ban3") ? 1 : 0;
}
function filtered(){
  const q = state.q.trim().toLowerCase();
  return (DATA.nodes||[]).filter(n => {
    if(modeOnlyIds.has(Number(n.id)) && !peakRowOf(n.id))return false;
    const e = effNode(n);                     // 定位/屬性/評級都認本頁編輯，和英雄區一致
    if(isDeleted(n.k)) return false;
    if(!soulOf(n).trim()) return false;      // 無魂印精靈不出現在列表
    if(tagOnly && !soulTagsOf(n).includes(tagOnly)) return false;   // 同標籤開關：只收窄，不新增
    if(!attrFilterHit(e.attr, FILTER.attr)) return false;
    if(!tagFilterHit(soulTagsOf(n), FILTER.tags)) return false;
    if(FILTER.rating && !ratingOf(e).includes(FILTER.rating)) return false;
    if(FILTER.roles.size && !roleTagsOf(e).some(r => FILTER.roles.has(r))) return false;
    const pr = peakRowOf(n.id), pst = pr ? (pr.states || []) : [];
    if(FILTER.bans.size && !pst.some(s => FILTER.bans.has(s))) return false;
    if(FILTER.costs.size){
      const cost = pr && pr.cost != null ? String(pr.cost) : "0";
      if(!FILTER.costs.has(cost)) return false;
    }
    if(FILTER.expert.size){
      const ex = pst.includes("expert") ? "yes" : "no";
      if(!FILTER.expert.has(ex)) return false;
    }
    return !q || searchTextOf(n).includes(q) || peakContext.peakMatchesAlias(peakBaseKey(n.id),q);
  }).sort((a,b)=>{
    const byId=(Number(b.id)||0)-(Number(a.id)||0);
    if(FILTER.bans.size<2 && FILTER.costs.size<2)return byId;
    return peakFilterRank(b.id)-peakFilterRank(a.id) || byId;
  });
}
function peakCardHtml(n){
    const av = avatarOf(n);   // 每隻只算一次，避免 map 裏重複取同一份頭像資訊
    const pk = peakCornerBadge(n.id);
    const pc = peakMode==="master" ? "" : peakCostBadgeHtml(n.id);
    return `<span class="av">${av.src?`<img src="${esc(av.src)}" data-fb="${esc(av.fb)}" data-name="${esc(n.name)}" loading="lazy" decoding="async" data-peak-fallback>`:`<i>${esc(n.name.slice(0,1))}</i>`}</span>
      <span class="corner-type">${attrIconHtml(n.attr,"fic",LIB_MAP.get(Number(n.id))?.typeId)}</span>
      ${pk}<span class="limits">${peakExpertBadgeHtml(n.id)}</span>
      <span class="nm">${esc(n.name)}</span>
      <span class="meta"><span class="rt${[...ratingOf(effective(n.k)||n)].length>4?" rt-long":""}" title="${esc(ratingOf(effective(n.k)||n))}">${esc(ratingOf(effective(n.k)||n))}</span>${pc}</span>`;
}
// Native lazy loading can fetch several screens of portraits ahead of the selection.
// Only enqueue cards inside the viewport and their scroll container.
// A new selection's high-priority portrait starts before these batches.
const imageBatches = [new Set(),new Set(),new Set()];
let imageFrame = 0;
function drainImages(){
  imageFrame = 0;
  let remaining = 20;
  for(const batch of imageBatches){
    for(const img of batch){
      batch.delete(img);
      if(!img.isConnected || !img.dataset.peakSrc)continue;
      img.decoding = "async";
      img.fetchPriority = batch===imageBatches[2] ? "low" : "auto";
      assignPeakImage(img,img.dataset.peakSrc);
      delete img.dataset.peakSrc;
      if(!--remaining){
        imageFrame=requestAnimationFrame(drainImages);
        return;
      }
    }
  }
}
function visibleImages(priority){
  if(typeof IntersectionObserver!=="function")return null;
  return new IntersectionObserver(entries=>{
    for(const {target,isIntersecting} of entries){
      for(const img of target.tagName==="IMG" ? [target] : target.querySelectorAll("img[data-peak-src]")){
        const batch=imageBatches[img.closest(".av") ? priority : 2];
        if(isIntersecting && target.isConnected && img.dataset.peakSrc)batch.add(img);
        else batch.delete(img);
      }
    }
    if(!imageFrame && imageBatches.some(batch=>batch.size))imageFrame=requestAnimationFrame(drainImages);
  });
}
const listImages=visibleImages(0),teamImages=visibleImages(1),systemImages=visibleImages(2);
const iconImages=visibleImages(2);
peakContext.setIcon=(img,src)=>{
  if(!iconImages){img.src=src;return}
  img.dataset.peakSrc=src;
  iconImages.observe(img);
};
function deferImages(html,observer){
  return observer ? html.replace(/<img\b([^>]*?) src="/g,'<img$1 data-peak-src="') : html;
}
function watchTeamImages(){
  teamImages?.disconnect();
  if(teamImages)for(const slot of peakRoot.querySelectorAll(".ld-slot.filled"))teamImages.observe(slot);
}
let lightForm="3311";
function renderList(reveal=true){
  state.visible = filtered();
  if(state.cursor >= state.visible.length) state.cursor = 0;
  $("count").textContent = tagOnly ? "僅同標籤：" + tagOnly : "";
  const body = state.visible.length ? state.visible.map((n, i) => {
    const cls = ((n.k === peakBaseKey(state.sel) ? "on" : "") + (state.kbd && i === state.cursor ? " cursor" : "")).trim();
    if(String(n.id)==="3311")n=nodeOf(lightForm)||n;
    return `<li title="${esc(n.name)} · ${esc(n.attr)}" data-k="${esc(n.k)}" data-i="${i}" class="${cls}" draggable="${ldNativeDrag() ? "true" : "false"}">
      ${peakCardHtml(n)}</li>`;
  }).join("")
    : `<li class="empty">${(DATA.nodes||[]).length ? "沒有匹配" : "暫無精靈，點下方 ＋ 從精靈庫添加"}</li>`;
  listImages?.disconnect();
  $("list").innerHTML = deferImages(body,listImages)
    + `<li class="addrow" id="addSpirit" title="從精靈庫添加新精靈">＋</li>`;
  const cur = peakRoot.querySelector("#list li.on");
  if(reveal && cur) cur.scrollIntoView({block:"nearest"});
  if(listImages)for(const card of $("list").querySelectorAll("li[data-k]"))listImages.observe(card);
}
/* 選中不重建列表：當前名單行 × 頭像，每換一隻就 innerHTML 一次要 30ms。
   這裏只翻轉 .on，列表行數對不上（篩選/搜尋變了）才退回整繪。 */
function renderListSelection(reveal){
  const rows = peakRoot.querySelectorAll("#list li[data-k]");
  // 首屏 select() 早於第一次 renderList：visible 為空時先把列表鋪出來
  if(!state.visible.length || rows.length !== state.visible.length){ renderList(reveal); return; }
  rows.forEach(el => {
    el.classList.toggle("on", peakBaseKey(el.dataset.k) === peakBaseKey(state.sel));
    el.classList.toggle("cursor", state.kbd && Number(el.getAttribute("data-i")) === state.cursor);
  });
  const on = peakRoot.querySelector("#list li.on");
  if(reveal && on) on.scrollIntoView({block:"nearest"});
}
/* ↑↓ 只換 cursor 高亮，不重繪列表 */
function renderCursor(){
  state.kbd = true;
  peakRoot.querySelectorAll("#list li[data-k]").forEach(el => {
    el.classList.toggle("cursor", state.kbd && Number(el.getAttribute("data-i")) === state.cursor);
  });
  const cur = peakRoot.querySelector("#list li.cursor");
  if(cur) cur.scrollIntoView({block:"nearest"});
}

/* ---------- detail ---------- */
// 覺醒種族值由本機圖鑑提供，雙版本精靈跟隨魂印選擇。
const RACE_ADV = DATA.race_adv || {};
const RACE_ADV_KEY = EDIT_KEY + "_race_adv";
let raceAdvExtra = (() => {
  const v = loadJSON(RACE_ADV_KEY);
  return v && typeof v === "object" && !Array.isArray(v) ? v : {};
})();
// Per-server rules use pet IDs. null means unpublished, not an empty ban list.
function masterCosts(groups){
  return Object.fromEntries(Object.entries(groups).flatMap(
    ([points,ids])=>ids.map(id=>[id,Number(points)])));
}
const modeOnlyIds = new Set();
const serverRules = Object.fromEntries(Object.entries(peakContext.peakRuleSnapshot).map(([region, data])=>[
  region, {
    label:region==="tw"?"台服":"陸服",
    periods:Object.fromEntries(Object.entries(data).map(([mode,row])=>[mode,row.display])),
    rules:data.competitive.groups, expert:data.expert.groups,
    master:{costs:masterCosts(data.master.groups)}
  }
]));
const regionKey = "seer7.peak.region";
let region = "tw";
try{if(localStorage.getItem(regionKey)==="cn")region="cn"}catch{}
const peakModes={competitive:"競技模式",expert:"專家模式",master:"大師模式"};
let peakMode="competitive";
function rulesFor(server){
  return peakMode==="competitive" ? server.rules : server[peakMode] || null;
}
function pendingMode(){return serverRules[region].label+" "+peakModes[peakMode]+"規則待補"}
let activeRules, regionalPets;
function useRegion(code){
  region=code;
  activeRules=rulesFor(serverRules[code]);
  peakRoot.querySelectorAll("#peak-mode button,#ld-mode button").forEach(btn=>{
    btn.setAttribute("aria-pressed",String(btn.dataset.mode===peakMode));
    btn.title=serverRules[code].label+peakModes[btn.dataset.mode]+" · 圖鑑期次 "+serverRules[code].periods[btn.dataset.mode];
  });
  regionalPets=new Map();
  const row=id=>{
    const key=String(id);
    if(!regionalPets.has(key))regionalPets.set(key,{states:[],cost:null});
    return regionalPets.get(key);
  };
  if(activeRules){
    for(const state of ["ban","ban2","ban3","expert"])
      for(const id of activeRules[state]||[])row(id).states.push(state);
    for(const [id,cost] of Object.entries(activeRules.costs||{}))row(id).cost=cost;
  }
  peakRoot.querySelectorAll("#peak-region button,#ld-region button").forEach(btn=>btn.setAttribute("aria-pressed",String(btn.dataset.server===code)));
}
function peakRowOf(id){return regionalPets.get(peakBaseKey(id))||null}
function peakCornerBadge(id){
  if(peakMode==="master"){
    const cost=peakRowOf(id)?.cost;
    return cost ? `<span class="master-score score-${cost}" role="img" aria-label="${cost}點" title="大師模式 ${cost} 點"></span>` : "";
  }
  const type=peakRowOf(id)?.states.find(s=>s==="ban"||s==="ban2"||s==="ban3");
  if(!type)return "";
  const label={ban:"禁止",ban2:"限2",ban3:"限3"}[type];
  return '<span class="corner-rule '+type+'" role="img" aria-label="'+label+'" title="'+label+'"></span>';
}
function peakTagsHtml(id){
  const levels = [["ban","ban","禁止"],["ban2","2","限2"],["ban3","3","限3"]];
  const groups = [[],[],[]];
  for(const region of ["tw","cn"]){
    const {label,rules,expert,master}=serverRules[region];
    const hit=levels.find(([key])=>rules?.[key]?.includes(Number(id)));
    if(hit) groups[0].push(`<span data-region="${region}" class="pk pk-${hit[1]}">${label} ${hit[2]}</span>`);
    if(expert?.ban?.includes(Number(id))) groups[1].push(`<span data-region="${region}" class="pk pk-exp">${label} 禁止</span>`);
    const points=master?.costs?.[id];
    if(points) groups[2].push(`<span data-region="${region}" class="pk pk-cost">${label} ${points}點</span>`);
  }
  return groups.map((g,i)=>g.length ? `<span class="peak-pair"><strong>${["競技","專家","大師"][i]}</strong>${g.join("")}</span>` : "").join("");
}
function peakExpertBadgeHtml(id){
  const row = peakRowOf(id);
  if(!row || !(row.states || []).includes("expert")) return "";
  return `<span class="pk pk-exp" title="專家模式禁止池">專家禁</span>`;
}
function peakCostBadgeHtml(id){
  if(peakMode==="master")return "";
  const row = peakRowOf(id);
  if(!row || row.cost == null) return "";
  return `<span class="pk pk-cost" title="專家點數：${esc(row.cost)} 點">${esc(row.cost)}點</span>`;
}
function peakStatusHtml(id){
  const tags=peakTagsHtml(peakBaseKey(id));
  return tags ? `<div class="peakline">${tags}</div>` : "";
}
/* 關聯區塊為 0：整行寬空框，中間一個＋（點它去登記，不寫解釋性文案） */
function emptyPlus(kind, title){
  return `<div class="addempty" data-plus="${esc(kind)}" role="button" tabindex="0" title="${esc(title)}" aria-label="${esc(title)}"><span>＋</span></div>`;
}
/* 所屬體系一律直接查體系註冊表：複用 systemsOfSpirit，別在這裏再抄一份成員判定 */
function systemsContaining(k){
  const n = nodeOf(k); if(!n || n.id == null) return [];
  return systemsOfSpirit(n.id);
}
function openSystemWithSpirit(){
  const n = nodeOf(state.sel); if(!n || n.id == null) return;
  openSystemManager("create");
  addNode(n.id);          // 新建體系時把當前精靈先放上畫布
  $("sysName").focus();   // 畫布已經起好手，直接讓用戶填名字
}
function renderHero(){
  iconImages?.disconnect();
  const selected=state.sel;
  if(selected)hydrateSkills(selected);

  const n = effective(state.sel);
  const box = $("hero");
  if(!n){ box.innerHTML = `<div class="empty">左邊選一隻精靈</div>`; return; }
  // 預設最新魂印；有多版本時標題旁出老/新切換
  const soul = soulOf(n);
  const chosen = chosenSoulVersion(n);
  const po = portraitOf(n), rows = skillsOf(n);
  // 定位＝classes（詞表分類）＋ roles（自定義特色），與編輯器同源；備註＝note（備註合併字段）
  const tags = roleTagsOf(n), clsSet = roleClassSet();
  // 備註：新資料看 note；舊補丁可能只存了 mechanics/editor_note，這裏兜底拼接
  const noteText = displayNoteOf(n);
  box.innerHTML = `<div class="hero">
      <div class="portrait">
        <div class="pframe">${po.src?`<img fetchpriority="high" decoding="async" src="${esc(po.src)}" data-fb="${esc(po.fb)}" data-name="${esc(n.name)}" data-peak-fallback>`:`<div class="none">暫無立繪</div>`}
          <div class="povl"><h2>${esc(n.name)} <span class="peak-id">${esc(peakBaseKey(n.id))}</span></h2>${attrChipHtml(n.attr, {onDark:true})}<span class="rt-big">${esc(ratingOf(n))}</span>${peakFormsHtml(n.id)}${peakStatusHtml(n.id)}</div>
        </div>
        <div class="stats-column">
          <div id="atlas-stats"></div>
        </div>
      </div>
      <div>
        <div class="role-notes"><div><div class="soulhead"><h4 class="sub">定位</h4></div>
        <div class="deftags">${tags.length
          ? tags.map(t => `<span class="dtag${clsSet.has(t) ? "" : " own"}">${esc(t)}</span>`).join("")
          : `<span class="muted">未標註</span>`}</div>
        </div><div class="noteblock${showNote?"":" note-off"}"><div class="soulhead"><h4 class="sub">備註</h4></div>
      <div class="dnote" tabindex="0" aria-label="備註，右鍵編輯" data-edit-note>${esc(noteText)}</div><div class="note-full" translate="no">${esc(noteText)}</div></div></div>
        <div class="soulhead"><h4 class="sub">魂印</h4>${chosen && DATA.sealImages[chosen.id]?.path ? `<img class="seal-icon" src="./${esc(DATA.sealImages[chosen.id].path)}" alt="魂印 #${esc(chosen.id)}" data-hide-missing>` : ""}${soulVariantToggleHtml(n)}${soulTagsHtml(n)}</div>
        <div class="soul">${soulBlockHtml(soul)}</div>
        <button type="button" class="soultoggle" id="soulToggle" hidden>展開全文</button>
        <div id="peak-soul" class="seer-pet-soulmark-card"></div>
        <div id="peak-skills"></div>
      </div>
    </div>
    `;
  peakContext.renderPeakSkills(n.id,rows);
  peakContext.stylePeakSoul(box.querySelector(".soul"),chosen);
  const versions = soulVersionsOf(n);
  peakContext.renderPeakStats(n.id, versions.length < 2 ? null : {
    advanced: chosen.id !== versions[0].id,
    change(advanced){
      setSoulVariant(n.id, versions[advanced ? versions.length-1 : 0].id);
    }
  });
  syncSoulToggle();
}
/* 魂印框預設封頂（長文本會把右列撐高、左側立繪下方留一大片空白）；
   內容真的溢出時才顯示「展開全文」，點開恢復完整閱讀，再點收起。 */
function syncSoulToggle(){
  const box = peakRoot.querySelector(".hero .soul"), btn = $("soulToggle");
  if(!box || !btn) return;
  if(box.classList.contains("soulfull")){ btn.hidden = false; btn.textContent = "收起"; return; }
  btn.hidden = box.scrollHeight <= box.clientHeight + 4;
  btn.textContent = "展開全文";
}
function toggleSoulFull(){
  const box = peakRoot.querySelector(".hero .soul");
  if(!box) return;
  box.classList.toggle("soulfull");
  syncSoulToggle();
}
/* ---------- 畫布幾何常量 ----------
   卡片寬高與網格間距的唯一定義在 CSS 變量裏（--node-w/--card-w/--grid-gap），
   這裏讀一次轉成數字供佈局算法用；要改卡片尺寸只改 :root，不要在下面各處寫數字。 */
const GEO = (() => {
  const cs = getComputedStyle(peakPage);
  const num = (name, fallback) => {
    const v = parseFloat(cs.getPropertyValue(name));
    return Number.isFinite(v) ? v : fallback;
  };
  const nodeW = num("--node-w", 110), nodeH = num("--node-h", 112);
  const editW = num("--card-w", 110), editH = num("--card-h", 112);
  const skW = num("--sk-w", 212), skH = num("--sk-h", 64);
  return {
    nodeW, nodeH,
    nodeCx: nodeW / 2, nodeCy: nodeH / 2,        // 連線端點用卡片中心
    editW, editH,
    editCx: editW / 2, editCy: editH / 2,        // 與圖鑑 nodeCx/nodeCy 同一套（卡片同尺寸，中心必須同點）
    skW, skH,
    gap: num("--grid-gap", 150),                 // 自動佈局網格間距
    noteW: num("--note-w", 210),                 // 備註文本最大寬（CSS .cnote max-width）
    noteH: 70,                                   // 備註文本預設高（渲染後以實測 offsetHeight 為準）
    origin: 16,                                  // 整體平移後的左上留白
    edgeGap: 5,                                  // 連線端點與卡片/備註文本邊框的固定間距（見 edgeSegment）
    labelPad: 16,                                // 標籤/備註文本外擴餘量
  };
})();
function graphLayout(ids, canvas, extra){
  // 2026-11-09：嚴格保留創建時的幾何位置關係。
  // 已儲存座標只做「整體等比縮放 + 整體平移」這種保形變換，不再逐點右移或截斷；
  // 只有確實沒有座標的成員（老體系 / 新增邊端點）才用網格補在下方。
  const saved = (canvas && Array.isArray(canvas.nodes))
    ? new Map(canvas.nodes.map(x => [String(x.id), x])) : new Map();
  const have = [], missing = [];
  ids.forEach(id => {
    const v = saved.get(String(id));
    const x = v ? Number(v.x) : NaN, y = v ? Number(v.y) : NaN;
    if(Number.isFinite(x) && Number.isFinite(y)) have.push({id:String(id), x, y});
    else missing.push(String(id));
  });
  const MIN_GAP = GEO.gap;             // 網格間距；等比放大不改變相對位置
  let pts = have;
  let scale = 1, ox = 0, oy = 0;      // 保形縮放參數：技能卡要跟着一起變換
  if(pts.length > 1){
    let minD = Infinity;
    for(let i=0;i<pts.length;i++) for(let j=i+1;j<pts.length;j++){
      minD = Math.min(minD, Math.hypot(pts[i].x-pts[j].x, pts[i].y-pts[j].y));
    }
    if(minD > 0 && minD < MIN_GAP){
      scale = Math.min(30, MIN_GAP / minD);
      ox = Math.min(...pts.map(p=>p.x)); oy = Math.min(...pts.map(p=>p.y));
      pts = pts.map(p => ({id:p.id, x:ox+(p.x-ox)*scale, y:oy+(p.y-oy)*scale}));
    }
  }
  // 完全重合的座標等比縮放也無法分開，按序號做確定性微移（隻影響重合點）。
  for(let i=1;i<pts.length;i++){
    let guard = 0;
    while(guard < 12 && pts.slice(0,i).some(q => Math.hypot(q.x-pts[i].x, q.y-pts[i].y) < 4)){
      pts[i] = {id:pts[i].id, x:pts[i].x + MIN_GAP, y:pts[i].y};
      guard++;
    }
  }
  // 技能卡與備註文本先做同一套縮放（還不平移），它們也要參與包圍盒計算，
  // 否則備註文本落在負數座標上會被畫布裁掉（圖鑑裏看起來"位置不一樣"）。
  const scaled = (e) => Object.assign({}, e, {
    x: (Number(e.x) || 0) * scale + ox * (1 - scale),
    y: (Number(e.y) || 0) * scale + oy * (1 - scale),
  });
  const rawExtra = (extra || []).map(scaled);
  const rawNotes = ((canvas && Array.isArray(canvas.notes)) ? canvas.notes : []).map(scaled);
  // 2026-12-01：名詞卡也必須走同一套「等比縮放 + 平移」，否則圖鑑裏卡片留在原始座標、
  // 節點卻被縮放過，幾何關係就和編輯器對不上了。
  const rawTerms = ((canvas && Array.isArray(canvas.terms)) ? canvas.terms : [])
    .filter(r => r && r.t).map(scaled);
  // 整體平移到留白起點（平移不改變任何兩點之間的相對位置）。
  const xs = pts.map(p => p.x).concat(rawExtra.map(e => e.x), rawNotes.map(n => n.x),
    rawTerms.map(r => r.x));
  const ys = pts.map(p => p.y).concat(rawExtra.map(e => e.y), rawNotes.map(n => n.y),
    rawTerms.map(r => r.y));
  const bx = xs.length ? Math.min(...xs) : 0;
  const by = ys.length ? Math.min(...ys) : 0;
  const dx = GEO.origin - bx, dy = GEO.origin - by;
  pts = pts.map(p => ({id:p.id, x:p.x + dx, y:p.y + dy}));
  const maxY = pts.length ? Math.max(...pts.map(p=>p.y)) : 0;
  missing.forEach((id, i) => {
    pts.push({id, x:GEO.origin + (i%4)*GEO.gap, y:maxY + GEO.gap + Math.floor(i/4)*GEO.gap});
  });
  const moved = (e) => Object.assign({}, e, {x: e.x + dx, y: e.y + dy});
  return {pts, extra: rawExtra.map(moved), notes: rawNotes.map(moved),
    terms: rawTerms.map(moved)};
}
/* 連線備註標籤：全文換行，並避開其它標籤與精靈卡片，避免互相重疊/遮擋。 */
function layoutEdgeLabels(items, nodeRects){
  // 標籤優先貼住連線中點；衝突時上下交替小步讓位，多個位置都衝突就取
  // 「與卡片/其它標籤重疊面積最小」的那個，並標記 lead 供渲染虛線引線。
  const placed = [];
  const DIRS = [0, 1, -1, 2, -2, 3, -3, 4, -4, 5, -5, 6, -6, 7, -7, 8, -8];
  const areaWith = (r, list) => {
    let sum = 0;
    for(const q of list){
      const w = Math.min(r.x + r.w, q.x + q.w) - Math.max(r.x, q.x);
      const h = Math.min(r.y + r.h, q.y + q.h) - Math.max(r.y, q.y);
      if(w > 0 && h > 0) sum += w * h;
    }
    return sum;
  };
  // 圖區右邊界：實在塞不下的長備註統一排到右側備註列，永不壓住卡片。
  const graphRight = nodeRects.length ? Math.max(...nodeRects.map(r => r.x + r.w)) : 0;
  let sideY = 34;
  return items.map(it => {
    const text = String(it.text || "");
    const font=noteFont(it.size);
    const lines = text.split("\n").reduce((s,l)=>s+Math.max(1,Math.ceil(l.length*font/195)),0);
    const h = boxPrefs(it.size).boxH || Math.min(260, lines * Math.ceil(font*1.6) + 14);     // 與 CSS max-height 一致，超出時標籤內滾動
    const w = boxPrefs(it.size).boxW || Math.min(220, Math.max(96, text.length * font + 26));
    const step = 26;
    let best = null;
    for(const d of DIRS){
      const yy = Math.max(h / 2 + 6, it.y + d * step);
      const rect = {x: Math.max(6,it.x - w/2), y: yy - h/2, w, h};
      const area = areaWith(rect, placed) + areaWith(rect, nodeRects);
      if(!best || area < best.area) best = {rect, y: yy, area};
      if(area === 0) break;
    }
    let lead = best.area > 0 || Math.abs(best.y - it.y) > 52, side = false;
    if(best.area > 0 && graphRight > 0){
      const cx = graphRight + 18 + w/2;
      let yy = Math.max(h / 2 + 6, sideY + h/2);
      for(let guard = 0; guard < 40; guard++){
        const rect = {x: cx - w/2, y: yy - h/2, w, h};
        if(!areaWith(rect, placed)){
          best = {rect, y: yy, area: 0};
          sideY = yy + h/2 + 10;
          lead = true; side = true;
          break;
        }
        yy += h + 10;
      }
    }
    placed.push(best.rect);
    return {x: best.rect.x + w/2, y: best.y, w, h, lead, side};
  });
}
function graphCard(n, x, y){
  if(!n) return "";
  const av = avatarOf(n);
  const img = av.src
    ? `<img src="${esc(av.src)}" data-fb="${esc(av.fb)}" data-name="${esc(n.name)}" data-peak-fallback>`
    : `<span>${esc(n.name.slice(0,1))}</span>`;
  return `<div class="gnode" data-k="${esc(n.k)}" style="left:${x}px;top:${y}px">
    <div class="im">${img}</div><div class="nm">${esc(n.name)}</div>
    <div class="rid">${n.id==null?"—":"#"+esc(n.id)}</div></div>`;
}
/* ---------- 畫布縮放：放大鏡 / 縮小鏡 ---------- */
const ZOOM_KEY = "seer_peak_view_zoom";
const ZOOM_MIN = 0.4, ZOOM_MAX = 1.8, ZOOM_STEP = 1.15;

const ICON_ZIN  = `<svg viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.4" aria-hidden="true"><circle cx="6.9" cy="6.9" r="4.3"/><path d="M10.1 10.1 13.6 13.6" stroke-linecap="round"/><path d="M4.9 6.9h4M6.9 4.9v4" stroke-linecap="round"/></svg>`;
let zoomStore = (() => {
  const v = loadJSON(ZOOM_KEY);
  return (v && typeof v === "object" && !Array.isArray(v)) ? v : {};
})();
function graphKey(box){
  return (PHONE_MQ.matches ? "mobile:" : "") + "sys:" + (box.dataset.gkey || "");
}
function zoomDefault(id){return id.startsWith("mobile:sys:") ? 0.5 : 1}
function zoomGet(id){
  const k = Number(zoomStore[id]);
  return (Number.isFinite(k) && k >= ZOOM_MIN - 1e-6 && k <= ZOOM_MAX + 1e-6) ? k : zoomDefault(id);
}
function zoomSet(id, k){
  if(!id) return;
  if(Math.abs(k - zoomDefault(id)) < 1e-6) delete zoomStore[id]; else zoomStore[id] = k;
  saveJSON(ZOOM_KEY, Object.keys(zoomStore).length ? zoomStore : null);
}
function zoomPct(k){ return Math.round(k * 100) + "%"; }
function zoomBarHtml(){
  return `<div class="gzoom" role="group" aria-label="畫布縮放">
    <button class="zbtn" type="button" data-z="out" title="縮小畫布" aria-label="縮小畫布">−</button>
    <button class="zbtn zv" type="button" data-z="reset" title="恢復 100%">100%</button>
    <button class="zbtn" type="button" data-z="in" title="放大畫布" aria-label="放大畫布">＋</button>
    <button class="zbtn zfit" type="button" data-z="fit" title="縮放到適合窗口">適應畫布</button>
  </div>`;
}
function paintZoomBar(bar, k){
  if(!bar) return;
  const zv = bar.querySelector(".zv"); if(zv) zv.textContent = zoomPct(k);
  const zin = bar.querySelector('[data-z="in"]'); if(zin) zin.disabled = k >= ZOOM_MAX - 1e-6;
  const zout = bar.querySelector('[data-z="out"]'); if(zout) zout.disabled = k <= ZOOM_MIN + 1e-6;
}
/* 詳情頁體系圖：用 zoom（改變佈局尺寸），縮小時 .gwrap 的滾動範圍跟着縮小，
   放大時自動出現滾動條；節點座標仍按原始 px，不受影響。 */
function applyGraphZoom(box, k){
  if(!box) return 1;
  const v = Math.max(ZOOM_MIN, Math.min(ZOOM_MAX, Number(k) || 1));
  const inner = box.querySelector(".ginner");
  if(inner) inner.style.zoom = v;
  paintZoomBar(box.querySelector(".gzoom"), v);
  return v;
}
function applyGraphZoomAll(){
  peakRoot.querySelectorAll("#systemsView .gbox").forEach(box => {
    applyGraphZoom(box, zoomGet(graphKey(box)));
  });
}
/* 體系管理畫布：縮放掛在 #sysStage 上（畫布自身尺寸不變，放大後可滾動平移） */
let sysZoom = zoomGet("editor");
// 用戶沒手動調過縮放時，打開體系就自動縮到「看得全」（只縮不放）
let sysZoomAuto = !Object.prototype.hasOwnProperty.call(zoomStore, "editor");
function applySysZoom(){
  const stage = $("sysStage");
  if(stage){
    stage.style.transform = Math.abs(sysZoom - 1) < 1e-6 ? "" : "scale(" + sysZoom + ")";
  }
  paintZoomBar($("sysZoomBar"), sysZoom);
}
function setSysZoom(k){
  sysZoomAuto = false;                       // 手動調過就不再自動適配
  sysZoom = Math.max(ZOOM_MIN, Math.min(ZOOM_MAX, Math.round(k * 100) / 100));
  zoomSet("editor", sysZoom);
  applySysZoom();
}
function autoFitSysZoom(){
  if(!sysZoomAuto) return;
  const k = Math.max(ZOOM_MIN, Math.min(1, Math.round(sysFitK() * 100) / 100));
  if(Math.abs(k - sysZoom) < 0.005) return;
  sysZoom = k;
  applySysZoom();
}
function graphFitK(box){
  const wrap = box.querySelector(".gwrap"), inner = box.querySelector(".ginner");
  if(!wrap || !inner || !inner.offsetWidth) return 1;
  return Math.min(1, (wrap.clientWidth - 6) / inner.offsetWidth);
}
function sysFitK(){
  const canvas = $("sysCanvas");
  if(!canvas) return 1;
  const cw = canvas.clientWidth, ch = canvas.clientHeight;
  if(!cw || !ch) return 1;
  const bw = Math.max(140, ...(graph.nodes || []).map(n => (Number(n.x) || 0) + GEO.editW + 10),
    ...((graph.skills || []).map(s => (Number(s.x) || 0) + (s.w || GEO.skW) + 10)),
    ...((graph.notes || []).map(n => (Number(n.x) || 0) + (n.boxW||n.w||210)+20)));
  const bh = Math.max(140, ...(graph.nodes || []).map(n => (Number(n.y) || 0) + GEO.editH + 24),
    ...((graph.skills || []).map(s => (Number(s.y) || 0) + (s.h || GEO.skH) + 24)),
    ...((graph.notes || []).map(n => (Number(n.y) || 0) + (n.boxH||n.h||70)+20)));
  return Math.min(1, cw / bw, ch / bh);
}
/* 備註文本寬度隨文本變化，圖鑑是拼字符串渲染的，拿不到實測尺寸；
   先在隱藏容器裏用同一套 .cnote 樣式量一遍，端點才能像編輯器那樣貼邊。 */
function measureNotes(rows){
  const out = new Map();
  if(!rows.length) return out;
  const box = document.createElement("div");
  box.style.cssText = "position:absolute;left:-9999px;top:0;visibility:hidden;pointer-events:none";
  peakBody.appendChild(box);
  try{
    rows.forEach(n => {
      const el = document.createElement("div");
      el.className = "cnote";
      el.style.cssText="position:static"+boxCSS(n);
      el.textContent = String(n.text || "");
      box.appendChild(el);
      out.set(String(n.id), {w: el.offsetWidth || GEO.noteW, h: el.offsetHeight || GEO.noteH});
    });
  }finally{ box.remove(); }
  return out;
}
function graphView(ids, edges, canvas, key){
  canvas = fixCanvas(canvas, ids);  // 圖鑑與編輯器同源：老格式的 canvas 在這裏也歸一化
  const uniq = [...new Set(ids.map(String))];
  const canvasSkills = (canvas && Array.isArray(canvas.skills)) ? canvas.skills : [];
  const skillSeed = canvasSkills.map(s => ({key: String(s.key), pet: Number(s.pet),
    sid: Number(s.sid) || 0, name: String(s.name || ""),
    x: Number(s.x) || 0, y: Number(s.y) || 0}));
  const layout = graphLayout(uniq, canvas, skillSeed);
  for(const n of layout.notes) Object.assign(n,boxPrefs(canvas.note_sizes?.[n.id]));
  const pos = layout.pts, skillPos = layout.extra || [];
  const byId = new Map(pos.map(p => [p.id, p]));
  // 圖鑑只讀回放編輯器裏設過的線色；沒設色的線仍是主題預設色
  const styleOf=e=>canvas?.wire_styles?.[edgeKeyOf(e.a,e.b)];
  const canvasColors = (canvas && canvas.edge_colors) || {};
  const colorOf = (a, b) => normColor(canvasColors[edgeKeyOf(a, b)]);
  const lines = [], labelItems = [];
  // 三類邊（精靈↔精靈／技能卡／備註文本）統一走 edgeModels：
  // 端點一律按「卡片邊框 + 5px」內縮，編輯器與圖鑑因此完全一致。
  const SK_W = GEO.skW, SK_H = GEO.skH;
  const byKey = new Map(skillPos.map(s => [s.key, s]));
  const notePos = new Map(((layout && layout.notes) || []).map(n => [String(n.id), n]));
  // 名詞卡：用佈局後的座標（與節點同一套縮放/平移），連線端點也取它
  const termRows = (layout && Array.isArray(layout.terms)) ? layout.terms : [];
  const termPos = new Map(termRows.map(r => [String(r.t), {x: Number(r.x) || 0, y: Number(r.y) || 0}]));
  const noteSize = measureNotes(layout.notes || []);
  const skPet = new Map(skillPos.map(s => [s.key, String(s.pet)]));
  const skPetOf = k => skPet.get(String(k));
  const linkNotes = (canvas && canvas.link_notes) || {};
  const linkNoteOf = (a, b) => String(linkNotes[edgeKeyOf(a, b)] || "").trim();
  const endName = k => {
    const pet = byId.get(String(k));
    if(pet) return (nodeOf(String(k)) || {}).name || ("#" + k);
    const sk = byKey.get(String(k));
    if(sk) return ((resolveSkill(sk) || {}).n) || sk.name || "技能";
    const nt = notePos.get(String(k));
    if(nt) return "備註文本：" + short(String(nt.text || ""), 12);
    if(String(k).startsWith(TERM_KEY_PREFIX)){
      const tn = String(k).slice(TERM_KEY_PREFIX.length);
      if(termPos.has(tn)) return "名詞：" + tn;
    }
    return String(k);
  };
  const endOf = k => {
    const pet = byId.get(String(k));
    if(pet) return {x: pet.x + GEO.nodeCx, y: pet.y + GEO.nodeCy, w: GEO.nodeW, h: GEO.nodeH};
    const sk = byKey.get(String(k));
    if(sk) return {x: sk.x + SK_W/2, y: sk.y + SK_H/2, w: SK_W, h: SK_H};
    const nt = notePos.get(String(k));
    if(nt){
      const sz = noteSize.get(String(k)) || {w: GEO.noteW, h: GEO.noteH};
      return {x: (Number(nt.x) || 0) + sz.w/2, y: (Number(nt.y) || 0) + sz.h/2, w: sz.w, h: sz.h};
    }
    if(String(k).startsWith(TERM_KEY_PREFIX)){
      const tp = termPos.get(String(k).slice(TERM_KEY_PREFIX.length));
      if(!tp) return null;
      const th = termCardEstHeight((TERM_DATA[String(k).slice(TERM_KEY_PREFIX.length)] || [])[0], true);
      return {x: tp.x + TERM_CARD_W/2, y: tp.y + th/2, w: TERM_CARD_W, h: th};
    }
    return null;
  };
  edgeModels(edges, endOf, skPetOf).forEach(m => {
    const {e, seg} = m;
    lines.push(`<line${edgeStyleAttr(colorOf(e.a, e.b), "pet",styleOf(e))} x1="${seg.sx}" y1="${seg.sy}" x2="${seg.ex}" y2="${seg.ey}"></line>`);
    lines.push(wireArrows(seg,styleOf(e),colorOf(e.a,e.b)));
    const note = String(e.note || "").trim();
    // 無字備註不畫氣泡（以前會留一個「—」佔位），連線本身照常畫。
    if(!note) return;
    const la = nodeOf(String(e.a)), lb = nodeOf(String(e.b));
    // 全文顯示 + CSS 自動換行，不再截斷成 18 字；圖下方純文字關係列表已刪除。
    labelItems.push({size:styleOf(e),x: seg.mx, y: seg.my - 12, text:note,
      label: (la ? la.name : "#" + e.a) + " → " + (lb ? lb.name : "#" + e.b)});
  });
  // 技能卡連線：與編輯器同一套端點/筆型判定
  ((canvas && canvas.skill_links) || []).forEach(pair => {
    if(!Array.isArray(pair) || pair.length !== 2) return;
    edgeModels([{a: pair[0], b: pair[1]}], endOf, skPetOf).forEach(m => {
      const {e, own, seg} = m;
      lines.push(`<line class="gskill${own ? " own" : ""}"${edgeStyleAttr(colorOf(e.a, e.b), "skill",styleOf(e))} x1="${seg.sx}" y1="${seg.sy}" x2="${seg.ex}" y2="${seg.ey}"></line>`);
    lines.push(wireArrows(seg,styleOf(e),colorOf(e.a,e.b)));
      const skNote = linkNoteOf(e.a, e.b);
      if(skNote) labelItems.push({size:styleOf(e),x: seg.mx, y: seg.my - 12, text: skNote,
        label: endName(e.a) + " → " + endName(e.b)});
    });
  });
  // 備註文本連線：編輯器裏備註文本可當端點，圖鑑按 canvas.note_links 只讀回放
  const noteLinks = (canvas && Array.isArray(canvas.note_links)) ? canvas.note_links : [];
  noteLinks.forEach(l => {
    if(!l || !l.a || !l.b) return;
    edgeModels([{a: l.a, b: l.b}], endOf, skPetOf).forEach(m => {
      const {e, seg} = m;
      lines.push(`<line class="gnote"${edgeStyleAttr(colorOf(e.a, e.b), "note",styleOf(e))} x1="${seg.sx}" y1="${seg.sy}" x2="${seg.ex}" y2="${seg.ey}"></line>`);
    lines.push(wireArrows(seg,styleOf(e),colorOf(e.a,e.b)));
      const ntNote = linkNoteOf(e.a, e.b) || String(l.note || "").trim();
      if(ntNote) labelItems.push({size:styleOf(e),x: seg.mx, y: seg.my - 12, text: ntNote,
        label: endName(e.a) + " → " + endName(e.b)});
    });
  });
  // 名詞卡連線：canvas.term_links（編輯器里名詞卡可當端點）
  const termLinks = (canvas && Array.isArray(canvas.term_links)) ? canvas.term_links : [];
  termLinks.forEach(pair => {
    if(!Array.isArray(pair) || pair.length !== 2) return;
    edgeModels([{a: pair[0], b: pair[1]}], endOf, skPetOf).forEach(m => {
      const {e, seg} = m;
      lines.push(`<line class="gterm"${edgeStyleAttr(colorOf(e.a, e.b), "term",styleOf(e))} x1="${seg.sx}" y1="${seg.sy}" x2="${seg.ex}" y2="${seg.ey}"></line>`);
    lines.push(wireArrows(seg,styleOf(e),colorOf(e.a,e.b)));
      const tmNote = linkNoteOf(e.a, e.b);
      if(tmNote) labelItems.push({size:styleOf(e),x: seg.mx, y: seg.my - 12, text: tmNote,
        label: endName(e.a) + " → " + endName(e.b)});
    });
  });
  const linkedNoteIds = new Set();
  noteLinks.forEach(l => {
    if(!l) return;
    if(notePos.has(String(l.a))) linkedNoteIds.add(String(l.a));
    if(notePos.has(String(l.b))) linkedNoteIds.add(String(l.b));
  });
  const labelPos = layoutEdgeLabels(labelItems, pos.map(p2 => ({x:p2.x, y:p2.y, w:GEO.nodeW, h:GEO.nodeH}))
    .concat(skillPos.map(s => ({x:s.x, y:s.y, w:SK_W, h:SK_H})))
    .concat(((layout && layout.notes) || []).filter(n => linkedNoteIds.has(String(n.id)))
      .map(n => ({x:Number(n.x)||0, y:Number(n.y)||0, w:GEO.noteW, h:GEO.noteH}))));
  labelItems.forEach((it, i) => {
    const r = labelPos[i];
    if(!r.lead || r.side) return;
    lines.push(`<line class="glead"${edgeStyleAttr("", "lead")} x1="${it.x}" y1="${it.y + 12}" x2="${r.x}" y2="${r.y}"></line>`);
  });
  const labels = labelItems.map((it,i) => {
    const r = labelPos[i];
    const head = r.side && it.label ? `<div class="gl-head">${esc(it.label)}</div>` : "";
    return `<div class="glabel" style="left:${r.x}px;top:${r.y}px${boxCSS(it.size)}">${head}${esc(it.text)}</div>`;
  });
  // 備註文本跟着節點一起縮放/平移（否則圖鑑裏的位置會和編輯器差一個位移）
  const noteRows = layout.notes || [];
  const noteCards = noteRows.filter(x=>!anchor(x.id)).map(x => `<div class="cnote" style="left:${Number(x.x)||0}px;top:${Number(x.y)||0}px${boxCSS(x)}">${esc(String(x.text||""))}</div>`).join("");
  // 專屬名詞卡：只讀回放，位置沿用 canvas.terms
  const termCards = termRows.map(r =>
    termCardHtml({t: String(r.t), x: Number(r.x)||0, y: Number(r.y)||0}, false)).join("");
  const W = Math.max(360, ...pos.map(p2 => p2.x + GEO.nodeW + 26), ...labelPos.map(r => r.x + r.w/2 + GEO.labelPad),
    ...noteRows.map(n => (Number(n.x)||0) + (n.boxW||GEO.noteW) + 20),
    ...termRows.map(r => (Number(r.x)||0) + TERM_CARD_W + 22),
    ...skillPos.map(s => s.x + SK_W + 20));
  const H = Math.max(230, ...pos.map(p2 => p2.y + GEO.nodeH + 46), ...labelPos.map(r => r.y + r.h/2 + GEO.labelPad),
    ...noteRows.map(n => (Number(n.y)||0) + (n.boxH||90)),
    ...termRows.map(r => (Number(r.y)||0)
      + termCardEstHeight((TERM_DATA[String(r.t)] || [])[0], true) + 12),
    ...skillPos.map(s => s.y + SK_H + 20));
  const cards = pos.map(p => graphCard(nodeOf(p.id), p.x, p.y)).join("")
    + skillPos.map(s => skillCardHtml(s, "skcard in-graph")).join("");
  return `<div class="gbox" data-gkey="${esc(key || "")}">
    <div class="gwrap"><div class="ginner" style="width:${W}px;height:${H}px">
      <svg class="gsvg" viewBox="0 0 ${W} ${H}" preserveAspectRatio="none">${lines.join("")}</svg>
      ${cards}${labels.join("")}${noteCards}${termCards}
    </div></div>
    ${zoomBarHtml()}
  </div>`;
}
function renderSystems(){
  const n = nodeOf(state.sel);
  const box = $("systemsView");
  if(!n){ box.innerHTML = ""; return; }
  const systems = sysOf(n.k);
  refreshCanvasSkills(systems,()=>{if(state.sel===n.k||String(state.sel)===String(n.k))renderSystems()});
  const parts = [];
  parts.push(`<h4 class="sub">所屬體系 / 聯動 · ${systems.length}</h4>`);
  if(!systems.length) parts.push(`<p class="system-empty-name">${esc(n.name)} 尚未加入任何體系</p>`,emptyPlus("systems", "把這隻精靈加入體系"));  // 唯一剩餘的＋空框
  systems.forEach(s => {
    // 畫布節點只由成員（core/support/counter）決定：chain_edges 裏指向非成員的懸空邊
    // （例如「二選一」的備選位）不再順手補出一張卡，否則圖鑑會比體系本身多一隻精靈。
    const ids = [...new Set([].concat(s.core||[], s.support||[], s.counter||[]).map(Number).filter(Boolean))];
    const idSet = new Set(ids);
    const edges = (s.chain_edges||[]).map(e => {
      const meta = (s.edge_meta||{})[e[0]+"-"+e[1]] || (s.edge_meta||{})[e[0]+">"+e[1]] || {};
      return {a: Number(e[0]), b: Number(e[1]), note: meta.note || ""};
    }).filter(ed => idSet.has(ed.a) && idSet.has(ed.b));
    const uniq = [...new Set(ids)].filter(id => nodeOf(String(id)))
      .sort((a, b) => Number(b) - Number(a));   // 畫布缺座標時按序號倒序補格
    parts.push(`<div class="gseg" data-sys-key="${esc(s.key)}" title="右鍵編輯這個體系">
      <div class="ghead"><b>${esc(s.name)}</b>
        ${s.carrier?`<span>${esc(short(s.carrier,44))}</span>`:""}
        <button type="button" class="btn edit-system" title="編輯本體系" aria-label="編輯本體系：${esc(s.name)}">編輯本體系</button>
      </div>
      ${uniq.length ? graphView(uniq, edges, s.canvas, s.key) : `<div class="empty">成員未進入總表。</div>`}
    </div>`);
  });
  systemImages?.disconnect();
  box.innerHTML = deferImages(parts.join(""),systemImages);
  if(systemImages)for(const node of box.querySelectorAll(".gseg img[data-peak-src]"))systemImages.observe(node.parentElement);
  applyGraphZoomAll();
}
/* 縮放按鈕：詳情頁每個體系圖各一套，狀態按體系 key 記在本機 */
$("systemsView").addEventListener("click", e => {
  const btn = e.target.closest(".gzoom [data-z]");
  if(!btn) return;
  const box = btn.closest(".gbox");
  if(!box) return;
  const key = graphKey(box);
  const act = btn.getAttribute("data-z");
  const cur = zoomGet(key);
  let k = act === "in" ? cur * ZOOM_STEP
    : act === "out" ? cur / ZOOM_STEP
    : act === "fit" ? graphFitK(box) : 1;
  k = Math.max(ZOOM_MIN, Math.min(ZOOM_MAX, Math.round(k * 100) / 100));
  zoomSet(key, k);
  applyGraphZoom(box, k);
});
/* 成員卡備註的預設值：相似定位可以回落「這隻精靈自己的實戰備註 / 定位組差異說明」，
   被剋制不能——那兩段話講的是它自己怎麼用，不是「它剋制誰」，套上去等於顯示錯文案。
   2026-12-06：以前兩塊共用 roleNoteOf，被剋制卡會把對方的實戰備註當成剋制說明。 */
function roleNoteOf(id, note, kind){
  if(note) return String(note);
  if(isMatchup(kind)) return "";
  const e = effective(String(id));
  if(e && e.note) return String(e.note);
  if(e && e.editor_note) return String(e.editor_note);
  for(const g of (DATA.roles||[])){
    for(const line of (g.differences||[])){
      const t = String(line).trim();
      if(t.indexOf(String(id) + " ") === 0){
        const i = t.indexOf("：");
        return i >= 0 ? t.slice(i + 1).trim() : t;
      }
    }
  }
  return "";
}
/* 一張成員卡（相似定位／被剋制共用同一份 DOM 結構、同一套備註字段） */
function memberCardHtml(c){
  const node = nodeOf(c.id), lib = LIB_MAP.get(Number(c.id)) || {};
  const name = node ? node.name : (lib.name || ("#" + c.id));
  // 走完整的兜底鏈（本地 assets → CDN）：以前只取 .src、沒帶 data-fb，
  // 「純程序沒素材」的桌面版裏這些卡片頭像會直接空掉（2026-12-06）。
  const av = node ? avatarOf(node) : imgChain([lib.avatar], "head", c.id);
  const img = av.src ? `<img src="${esc(av.src)}" data-fb="${esc(av.fb)}" data-peak-fallback>`
    : `<span>${esc(String(name).slice(0,1))}</span>`;
  // 屬性只留圖標、貼在名字同行最右（2026-12-08 用戶口徑：壓在頭像上的膠囊不好看）；
  // 組合屬性優先用合併圖標，沒有就退回第一個屬性的圖標，文字放進 title 懸浮提示。
  const attrText = String((node ? node.attr : lib.attr) || "");
  const atIcon = attrIconHtml(attrText, "sic") ||
    (attrParts(attrText)[0] ? attrIconHtml(attrParts(attrText)[0], "sic") : "");
  return `<div class="rolecard" data-id="${esc(c.id)}" title="${esc(name)}（右鍵移出）">
    <div class="rc-av">${img}</div>
    <div class="rc-line"><span class="rc-nm">${esc(name)}</span>${
      atIcon ? `<span class="rc-at" title="${esc(attrText)}">${atIcon}</span>` : ""}</div>
    <button type="button" class="btn rc-note" data-note="${esc(c.note)}" title="編輯備註" aria-label="${esc(name)}的備註">${c.note ? "查看備註" : "＋ 備註"}</button></div>`;
}
/* 相似定位 / 被剋制 兩塊只差一個 store 與文案，渲染走同一條路：
   有成員 → 卡片列表；沒有成員 → 與「所屬體系 / 聯動」同款的虛線＋空框（整塊可點＝添加）。 */
const memberImages=new Map();
function renderPickBlock(kind, boxId, title, addText){
  if(!memberImages.has(boxId))memberImages.set(boxId,visibleImages(2));
  const memberObserver=memberImages.get(boxId);
  memberObserver?.disconnect();
  const n = nodeOf(state.sel);
  const box = $(boxId);
  if(!n){ box.innerHTML = ""; return; }
  const own = String(state.sel);
  const adds = pickRows(kind, own);
  const ids = pickActiveIds(kind, own);
  const cards = ids.map(k => {
    const a = adds.find(x => String(x.id) === k);
    return {id: k, note: a?.noteCleared ? "" : roleNoteOf(k, a && a.note, kind)};
  });
  cards.sort((a, b) => (Number(b.id) || 0) - (Number(a.id) || 0));   // 成員卡按序號從大到小
  // 標題行只留文字：標題右側的「編輯」按鈕已去掉（2026-12-08 用戶口徑），
  // 加成員走行尾的「＋」，移出還走右鍵菜單。
  const head = `<div class="subrow"><h4 class="sub">${title} · ${cards.length}</h4></div>`;
  if(!cards.length){
    box.innerHTML = head + emptyPlus(boxId, addText);
    return;
  }
  box.innerHTML = head +
    '<div class="rolecards">' +
    deferImages(cards.map(memberCardHtml).join(""),memberObserver) +
    `<div class="addtile" data-plus="${esc(boxId)}" role="button" tabindex="0" title="${esc(addText)}" aria-label="${esc(addText)}"><span>＋</span></div>` +
    `</div>`;
  if(memberObserver)for(const img of box.querySelectorAll("img[data-peak-src]"))memberObserver.observe(img.parentElement);
}
function renderRoles(){
  renderPickBlock("role", "roles", "相似定位", "添加同定位精靈");
}
function renderCounters(){
  renderPickBlock("counter", "counters", "劣勢對位", "添加剋制它的對手");
  renderPickBlock("advantage", "advantages", "優勢對位", "添加它能剋制的對手");
}
function renderAll(){ renderList(); renderHero(); renderSystems(); renderRoles(); renderCounters(); }
const peakVisitKey = "seer7.peak.lastVisit";
function rememberPeakVisit(){
  const list = $("list");
  if(!state.sel || !list.clientHeight || !inListOf(state.sel)) return;
  saveJSON(peakVisitKey,{grid:true,sel:state.sel,top:state.q ? null : list.scrollTop});
}
function select(k, push, {reveal=true}={}){
  const n = nodeOf(k); if(!n) return;
  const fromList = phoneIsList();      // 從列表點進卡片才壓歷史棧，詳情裏換選中不疊層
  state.sel = String(k);
  if(peakBaseKey(k)==="3311" && lightForm!==state.sel){lightForm=state.sel;renderList(reveal)}
  if(!phoneBooting) requestAnimationFrame(rememberPeakVisit);
  const i = state.visible.findIndex(x => String(x.k) === peakBaseKey(state.sel));
  if(i >= 0) state.cursor = i;      // 點選/回車後 cursor 跟着走，↑↓ 別從別處開始
  state.kbd = false;                // 選中後撤掉鍵盤框，只留 .on
  if(push !== false) phonePushHash(state.sel, fromList);
  renderListSelection(reveal); renderHero(); renderSystems(); renderRoles(); renderCounters();
  if(isPhone() && fromList && !phoneBooting) setPhoneView("detail");
}

/* ---------- editor ---------- */
const EDIT_FIELDS = ["roles","rating","note"];
const EDIT_FIELD_SET = new Set(EDIT_FIELDS);
function termEntries(spec){
  const v = spec.terms === "systems"
    ? Object.fromEntries((DATA.systems||[]).map(s => [s.key, s.name]))
    : (spec.terms ? (TERMS[spec.terms] || {}) : {});
  return Array.isArray(v) ? v.map(x=>[x,""]) : Object.entries(v);
}
/* 定位＝定位分類（詞表，來自 core_roles.json#role_classes）＋「特色」自定義文本。
   資料層仍是 classes / roles 兩個字段：分類值寫 classes、自定義寫 roles，
   但界面只有一個「定位」組；讀的時候合併，保證圖鑑、篩選、編輯三處同源。
   排序按詞表順序（主力→突破手→攔截→輔助→干擾→特殊，即菜單從上到下／圖片從左到右），
   詞表外的自定義「特色」排在後面並保持錄入順序。 */
function roleTagsOf(n){
  const cls = ((n && n.classes) || []).filter(Boolean);
  const idx = v => {
    const i = ROLE_CLASS_KEYS.indexOf(v);
    return i < 0 ? ROLE_CLASS_KEYS.length : i;
  };
  cls.sort((a, b) => idx(a) - idx(b));
  return [].concat(cls, ((n && n.roles) || []).filter(Boolean));
}
/* 英雄區走 effective（項目值 + 本頁編輯），篩選/搜尋以前只看 DATA.nodes 的項目值，
   於是同一隻精靈「英雄區顯示亡語攔截、篩選列表裏沒有亡語攔截」。統一收在這一處。 */
function effNode(n){
  if(!n) return n;
  const k = n.k != null ? n.k : n.id;
  return (k != null && effective(k)) || n;
}
function roleClassSet(){ return ROLE_CLASS_SET; }
function splitRoleTags(tags){
  const cls = roleClassSet(), outC = [], outR = [];
  (tags || []).forEach(v => {
    const t = String(v || "").trim();
    if(!t) return;
    const bucket = cls.has(t) ? outC : outR;
    if(!bucket.includes(t)) bucket.push(t);
  });
  return {classes: outC, roles: outR};
}
/* 從編輯器 DOM 讀定位：已選 chip ＋ 還沒提交的輸入框，統一拆分回兩個字段。
   編輯器沒打開（box 不存在）時返回 null，調用方保留原值，避免誤清空。 */
function readRoleChips(){
  const box = peakRoot.querySelector('#fields .chipeditor[data-key="roles"]');
  if(!box) return null;
  const picked = Array.from(box.querySelectorAll(".echip")).map(x => x.getAttribute("data-v"));
  const pending = Array.from(box.querySelectorAll(".owninput"))
    .map(x => String(x.value || "").trim()).filter(Boolean);
  return splitRoleTags([...picked, ...pending]);
}
/* 快捷詞列表見頂部 rolePresets()（schema 預設 + state 覆蓋） */

function roleEditor(spec, cur, entries){
  const clsSet = roleClassSet();
  const chips = cur.map(v => {
    const own = !clsSet.has(v);
    return `<span class="echip${own ? " own" : ""}" data-v="${esc(v)}"${own ? ' title="點文字可修改"' : ""}>${esc(v)}<b>×</b></span>`;
  }).join("");
  const opts = entries.map(([k]) => `<button type="button" class="chipopt" data-v="${esc(k)}"${cur.includes(k)?" disabled":""}>${esc(k)}</button>`).join("");
  // 「特色」的快捷詞跟「＋分類」用同一個菜單組件（搜尋＋列表），只是列的是常用特色詞
  const ownOpts = ownOptsHtml(cur);
  return `<div class="chipeditor roles" data-key="${esc(spec.key)}">
    <div class="chipbox">${chips}<button type="button" class="addchip" data-add="class">＋分類</button><button type="button" class="addown" data-add="custom">＋${esc(spec.custom_label || "特色")}</button></div>
    <div class="chipmenu" hidden><input type="text" class="chipq" placeholder="搜尋…"><div class="chipopts">${opts||'<div class="empty" style="padding:4px">無可選項</div>'}</div></div>
    <div class="chipmenu ownmenu" hidden><input type="text" class="chipq" placeholder="搜尋…"><div class="chipopts">${ownOpts}</div></div>
  </div>`;
}
/* 快捷詞列表：每項後面一個 × 刪掉它，末尾一行「編輯」點開變輸入框加新詞 */
function ownOptsHtml(cur){
  const chips = Array.isArray(cur) ? cur : [];
  return rolePresets().map(v =>
    `<button type="button" class="chipopt ownp${chips.includes(v) ? " used" : ""}" data-v="${esc(v)}">${esc(v)}<b class="px" title="刪掉這個快捷詞">×</b></button>`).join("") +
    `<button type="button" class="chipopt chipeditrow" data-edit="1">編輯</button>`;
}
function chipEditor(spec, cur, entries){
  const chips = cur.map(v => `<span class="echip" data-v="${esc(v)}">${esc(v)}<b>×</b></span>`).join("");
  const opts = entries.map(([k,d]) => `<button type="button" class="chipopt" data-v="${esc(k)}"${cur.includes(k)?" disabled":""}>${esc(k)}${d?`<small>${esc(short(d,40))}</small>`:""}</button>`).join("");
  return `<div class="chipeditor" data-key="${esc(spec.key)}">
    <div class="chipbox">${chips}<button type="button" class="addchip">＋</button></div>
    <div class="chipmenu" hidden><input type="text" class="chipq" placeholder="搜尋…"><div class="chipopts">${opts||'<div class="empty" style="padding:4px">無可選項</div>'}</div></div>
  </div>`;
}
/* 重點技能：全部技能平鋪成勾選清單（預設就顯示全部，無需再點「＋」翻菜單） */
function keySkillsEditor(n, cur){
  const rows = orderedSkills(n), set = new Set((cur||[]).map(String));
  const list = rows.map(r => {
    const checked = set.has(String(r.n));
    return `<label class="skrow${checked ? " on" : ""}" data-name="${esc(r.n)}">
      <input type="checkbox" value="${esc(r.n)}"${checked ? " checked" : ""}>
      <span class="skmain"><span class="sktop"><span class="skn">${esc(r.n)}</span>
        ${r.f ? `<em class="skf">第五</em>` : ""}
        ${skillAttrChipHtml(r, {small: true})}
        ${Number(r.p) > 0 ? `<em class="sktag">威力 ${esc(String(r.p))}</em>` : ""}
        ${r.pr !== null && r.pr !== undefined && r.pr !== "" && Number.isFinite(Number(r.pr))
          ? `<em class="sktag${Number(r.pr) > 0 ? " skpr" : ""}">先制+${esc(String(r.pr))}</em>` : ""}</span>
      <small>${esc(r.e || "（無效果描述）")}</small></span></label>`;
  }).join("") || `<div class="empty" style="padding:6px">這隻精靈沒有技能資料</div>`;
  return `<div class="skpick" data-key="key_skills">
    <div class="skpick-bar"><span class="skpick-count">已選 ${set.size} / ${rows.length}</span></div>
    <div class="skpick-list">${list}</div></div>`;
}
/* 備註區右鍵：直接開編輯面板並落到「備註」字段，省得再去翻長表單 */
function editNoteFromHero(ev){
  if(ev) ev.preventDefault();
  openEditor("note");
  return false;
}
let editorBefore;
peakContext.commitPeakEditor=commitEditor;
function updateEditorDraft(){
  if($("editModal").classList.contains("on"))
    peakContext.peakGuard?.draft(JSON.stringify(collectEditor())!==editorBefore);
}
$("fields").addEventListener("input",updateEditorDraft);
$("fields").addEventListener("click",()=>queueMicrotask(updateEditorDraft));
function openEditor(focusKey){
  const n = effective(state.sel); if(!n) return;
  $("editTitle").textContent = "編輯 " + n.name;
  $("editErr").textContent = "";
  const box = $("fields");
  const ordered = FIELDS.filter(f => EDIT_FIELD_SET.has(f.key))
    .slice().sort((a, b) => EDIT_FIELDS.indexOf(a.key) - EDIT_FIELDS.indexOf(b.key));
  box.innerHTML = ordered.map(spec => {
    // 定位：資料在 classes / roles 兩個字段，界面合成一組顯示
    const val = spec.type === "roles" ? roleTagsOf(n) : n[spec.key];
    let ctrl = "";
    if(spec.type === "roles"){
      ctrl = roleEditor(spec, Array.isArray(val)?val:[], termEntries(spec));
    }else if(spec.type === "multi_enum"){
      ctrl = chipEditor(spec, Array.isArray(val)?val:[], termEntries(spec));
    }else if(spec.uitype === "skills"){
      // 重點技能：與圖鑑同一套排序（重點/第五在前），但改成內聯勾選清單
      ctrl = keySkillsEditor(n, Array.isArray(val)?val:[]);
    }else if(spec.type === "textarea" || spec.type === "lines"){
      const val0 = spec.key === "note" ? displayNoteOf(n) : val;
      const cur = Array.isArray(val0) ? val0.join("\n") : String(val0||"");
      // 長文本字段給更高的編輯區（以 schema 的 tall:true 為準）
      const tall = spec.tall ? ' class="tall"' : "";
      ctrl = `<textarea data-f="${esc(spec.key)}"${tall}>${esc(cur)}</textarea>`;
    }else{
      ctrl = `<input type="text" data-f="${esc(spec.key)}" value="${esc(val||"")}">`;
    }
    return `<div class="frow"><label class="fl">${esc(spec.label)}</label>${ctrl}</div>`;
  }).join("");
  (function ratingPresets(box){
  const input=box.querySelector('input[data-f="rating"]');
  if(!input)return;
  const group=document.createElement('div');
  group.className='rating-presets';
  group.setAttribute('role','group');
  group.setAttribute('aria-label','快速選擇評級');
  group.style.cssText='display:flex;flex-wrap:wrap;gap:6px;margin-top:8px';
  function sync(){
    for(const button of group.children){
      const active=input.value.trim()===button.textContent;
      button.classList.toggle('primary',active);
      button.setAttribute('aria-pressed',String(active));
    }
  }
  for(const label of ['四星','四星半','五星','五星半','六星','六星半','七星','七星半','八星','八星半','九星','特殊','暫無評級']){
    const button=document.createElement('button');
    button.type='button';
    button.className='btn';
    button.style.cssText='min-height:30px;padding:5px 10px;font-size:13px';
    button.textContent=label;
    button.addEventListener('click',()=>{
      input.value=label;
      input.dispatchEvent(new Event('input',{bubbles:true}));
    });
    group.append(button);
  }
  input.addEventListener('input',sync);
  input.after(group);
  sync();
})(box);
  // 重點技能清單：篩選 + 已選計數 + 選中高亮
  const pick = box.querySelector(".skpick");
  if(pick){
    const cnt = pick.querySelector(".skpick-count");
    const rows = () => Array.from(pick.querySelectorAll(".skrow"));
    const upd = () => {
      const all = rows(), on = all.filter(r => r.querySelector("input").checked);
      if(cnt) cnt.textContent = "已選 " + on.length + " / " + all.length;
      all.forEach(r => r.classList.toggle("on", r.querySelector("input").checked));
    };
    pick.addEventListener("change", upd);
    upd();
  }
  const own = systemsContaining(state.sel);
  box.insertAdjacentHTML("beforeend", `<div class="frow"><label class="fl">所屬體系</label>
    <div class="readonly">${own.length ? own.map(x => `<span class="chip b">${esc(x.name)}</span>`).join("")
      : `<span class="empty" style="padding:2px">—</span>`}</div></div>`);
  $("btnDelSpirit").textContent = isDeleted(n.k) ? "恢復精靈" : "刪除精靈";
  $("editModal").classList.add("on");
  $("editX").focus({preventScroll:true});
  editorBefore = JSON.stringify(collectEditor());
  // 從某塊內容右鍵進來時（目前只有備註），滾到那個字段並聚焦，光標放到末尾
  if(focusKey){
    const el = box.querySelector(`[data-f="${focusKey}"]`);
    if(el){
      el.scrollIntoView({block:"center"});
      el.focus();
      if(el.setSelectionRange && typeof el.value === "string"){
        el.setSelectionRange(el.value.length, el.value.length);
      }
    }
  }
}
/* 關閉即儲存：× / ESC / 點遮罩 都走這裏；校驗不過就不關，錯誤留在面板底部 */
function closeEditor(autoSave){
  if(autoSave !== false && $("editModal").classList.contains("on")){
    if(!commitEditor()) return;
    renderAll();
  }
  $("editModal").classList.remove("on");
  peakContext.peakGuard?.draft(false);
}
function collectEditor(){
  const n = effective(state.sel) || {};
  const out = {};
  const split = readRoleChips();
  FIELDS.forEach(spec => {
    const key = spec.key;
    // 定位在界面上是一組，落庫要拆回 roles / classes 兩個字段（classes 是隱藏字段）
    if(key === "roles" || key === "classes"){
      out[key] = split ? split[key] : (n[key] !== undefined ? n[key] : []);
      return;
    }
    if(!EDIT_FIELD_SET.has(key)){ out[key] = n[key] !== undefined ? n[key] : (spec.type==="multi_enum"||spec.type==="lines"?[]:""); return; }
    if(spec.uitype === "skills"){
      out[key] = Array.from(peakRoot.querySelectorAll(`#fields .skpick[data-key="${key}"] input[type=checkbox]`))
        .filter(x => x.checked).map(x => x.value);
    }else if(spec.type === "multi_enum"){
      out[key] = Array.from(peakRoot.querySelectorAll(`#fields .chipeditor[data-key="${key}"] .echip`)).map(x=>x.getAttribute("data-v"));
    }else{
      const el = peakRoot.querySelector(`#fields [data-f="${key}"]`);
      const raw = el ? el.value : "";
      out[key] = (spec.type === "lines") ? String(raw).split("\n").map(x=>x.trim()).filter(Boolean) : String(raw).trim();
    }
  });
  delete out.system_keys;      // 所屬體系只讀派生，不把手工勾選結果寫回補丁
  return out;
}
function commitEditor(){
  const n = nodeOf(state.sel); if(!n) return false;
  const v = collectEditor();
  if(JSON.stringify(v)===editorBefore)return true;
  const spec = FIELDS.find(f => f.key === "roles") || {};
  const lim = SCHEMA.limits || {};
  const ownLen = spec.custom_len != null ? spec.custom_len : (lim.role_custom_len || 20);
  const tooLong = (v.roles || []).find(x => String(x).length > ownLen);
  if(tooLong){ $("editErr").textContent = "特色「" + tooLong + "」超過 " + ownLen + " 字"; return false; }
  const prev = edits[state.sel];
  const before=JSON.parse(editorBefore);
  for(const [f,title] of Object.entries({roles:'定位',classes:'分類',rating:'評級',note:'備註'})){
    if(JSON.stringify(before[f])!==JSON.stringify(v[f]))peakContext.peakGuard?.changed(n.name+' · '+title);
  }
  if(!prev || JSON.stringify(prev) !== JSON.stringify(v)){ edits[state.sel] = v; saveEdits(); }
  editorBefore=JSON.stringify(v);
  peakContext.peakGuard?.draft(false);
  return true;
}

/* ---------- systems ---------- */
let sysEditing = null;
let graph = {nodes:[], edges:[], notes:[], skills:[], terms:[]};
let linkFrom = null, drag = null, noteDrag = null, pointer = null;
function sysErr(msg){
  const el=$("sysErr"); if(!el) return;
  el.textContent=msg||""; el.style.color=msg?"var(--red)":"var(--green)";
  if(msg) el.scrollIntoView({block:"center", behavior:"smooth"});
}
function toast(msg){
  const el=$("toast"); if(!el) return;
  el.textContent=msg; el.hidden=false;
  clearTimeout(el._t); el._t=setTimeout(()=>{ el.hidden=true; }, 2600);
}
/* 體系候選：關鍵字與主列表同口徑（定位／體系／魂印標籤都能搜），再疊加屬性篩選。
   返回完整候選，sysResults 分批顯示，面板底部統計用完整長度。 */
function sysCandidates(){
  const q = String($("sysQ").value||"").trim().toLowerCase();
  return [...DATA.nodes,nodeOf("13311")].filter(n => n && !isDeleted(n.k)
    && (!q || searchTextOf(n).includes(q) || peakContext.peakMatchesAlias(peakBaseKey(n.id),q))
    && attrFilterHit(n.attr, SYS_FILTER.attr))
    .sort((a, b) => (Number(b.id) || 0) - (Number(a.id) || 0));   // 體系管理的精靈候選同樣序號倒序
}
const sysGrid = $("sysResults");
let sysRows = [], sysLoaded = 0;
const sysMore = new IntersectionObserver(entries => {
  if(entries.some(e => e.isIntersecting && e.target === sysGrid.lastElementChild)){
    appendSysRows(SYS_CAND_BATCH);
  }
}, {root:sysGrid, rootMargin:"0px 0px 280px 0px"});
function sysResults(reset = false){
  sysMore.disconnect();
  const top = reset ? 0 : sysGrid.scrollTop;
  const limit = reset ? SYS_CAND_BATCH : Math.max(SYS_CAND_BATCH, sysLoaded);
  sysRows = sysCandidates();
  sysLoaded = 0;
  sysGrid.replaceChildren();
  if(!sysRows.length) sysGrid.innerHTML = '<div class="empty" style="padding:6px">沒有匹配</div>';
  else appendSysRows(limit);
  sysGrid.scrollTop = top;
}
function appendSysRows(limit){
  sysMore.disconnect();
  const rows = sysRows.slice(sysLoaded, sysLoaded + limit);
  sysLoaded += rows.length;
  sysGrid.insertAdjacentHTML("beforeend", rows.map(n => {
    const used = graph.nodes.some(x => String(x.id)===String(n.id));
    const av = avatarOf(n);
    return `<button type="button" class="sres${used?" used":""}" title="${esc(n.name)} · #${esc(n.id)}" data-id="${esc(n.id)}" draggable="true"${used?" disabled":""}>
      <span class="simg">${av.src?`<img loading="lazy" decoding="async" src="${esc(av.src)}" data-fb="${esc(av.fb)}" data-peak-fallback>`:`<i>${esc(n.name.slice(0,1))}</i>`}</span>
      <span class="sname">${esc(n.name)}</span><span class="srt">#${esc(n.id)}</span></button>`;
  }).join(""));
  if(sysLoaded < sysRows.length) sysMore.observe(sysGrid.lastElementChild);
}
/* ---------- 體系候選的屬性篩選 ---------- */
function renderSysFilterBar(){
  const btn = $("sysFilterBtn"), cnt = $("sysFCount");
  if(!btn) return;
  const n = SYS_FILTER.attr.size;
  if(cnt){ cnt.textContent = n; cnt.hidden = !n; }
  btn.classList.toggle("on", !!n);
}
function syncSysFStat(){
  const st = $("sysFStat");
  if(st) st.textContent = "候選 " + sysCandidates().length + " 隻" + (SYS_FILTER.attr.size ? "" : "（未篩屬性）");
}
function renderSysFilterPanel(){
  const body = $("sysFBody");
  if(!body) return;
  const attrCount = new Map();
  (DATA.nodes||[]).forEach(n => {
    if(isDeleted(n.k)) return;
    attrParts(n.attr).forEach(a => attrCount.set(a, (attrCount.get(a) || 0) + 1));
  });
  const attrs = [...attrCount.keys()].sort(attrCmp);   // 按屬性序號排，見 attrCmp
  body.innerHTML =
    `<div class="fgroup"><div class="fopts">` +
    attrs.map(a => foptHtml("attr", a, SYS_FILTER.attr.has(a))).join("") + `</div></div>`;
  syncSysFStat();
}
function applySysFilter(){
  renderSysFilterBar();
  sysResults(true);
  syncSysFStat();
}
function openSysFilterPanel(){
  const p = $("sysFilterPanel");
  if(!p) return;
  renderSysFilterPanel();
  p.hidden = false;
  const r = $("sysFilterBtn").getBoundingClientRect();
  const w = p.offsetWidth, h = p.offsetHeight;
  const left = Math.max(10, Math.min(r.right - w, window.innerWidth - w - 10));
  let top = r.bottom + 6;
  if(top + h > window.innerHeight - 10) top = Math.max(10, r.top - h - 6);
  p.style.left = left + "px"; p.style.top = top + "px";
}
function closeSysFilterPanel(){ const p = $("sysFilterPanel"); if(p) p.hidden = true; }
function resetSysFilter(){
  SYS_FILTER.attr.clear();
  const body = $("sysFBody");
  if(body) body.querySelectorAll(".fopt.on").forEach(x => x.classList.remove("on"));
  applySysFilter();
}
function layout(i){ return {x:20+(i%3)*132, y:20+Math.floor(i/3)*128}; }
/* ---------- 技能卡：體系畫布裏的「技能節點」 ----------
   畫布上只有兩種節點：精靈卡（graph.nodes，id 為數字）與技能卡（graph.skills，key 為 s:精靈:sid）。
   連線（graph.edges）兩端既可以是數字也可以是技能 key，其餘邏輯一律按字符串比較。 */
const SKILL_KEY_RE = /^s:/;
const isSkillKey = k => SKILL_KEY_RE.test(String(k));
const skillKeyOf = (pet, row) => "s:" + pet + ":" + (row && row.id ? row.id : "n" + String((row && row.n) || ""));
function skillByKey(k){ return (graph.skills || []).find(x => String(x.key) === String(k)) || null; }
/* 備註文本（備註文本）：id 形如 n<base36>，只在 graph.notes 裏存在。
   2026-11-17 用戶口徑：備註文本也能像精靈卡一樣當連線端點。 */
function noteByKey(k){ return (graph.notes || []).find(x => String(x.id) === String(k)) || null; }
/* ---------- 專屬名詞卡（2026-11-30）：畫布註解，只標註釋義，不參與連線 ---------- */
const TERM_CARD_MAX = TERMS_MAX;
const TERM_CARD_W = 200;
// 卡片高度按內容自適應；只讀 SVG 先於 DOM 生成，只能按字數估算（12px 字 / 166px 內容寬 ≈ 13 字每行）
const TERM_FOLD_LINES = 4;
function termIsLong(desc){ return String(desc || "").length > 70; }   // 超過 4 行纔給摺疊
function termCardEstHeight(desc, open){
  // 實測校準（2026-11-30）：8 字→60px、34 字→96px、236 字→366px，
  // 即「42px 基礎 + 每行 18px」、約 13.2 字一行（12px 字體 / 166px 內容寬）。
  const n = String(desc || "").length;
  const lines = Math.max(1, Math.ceil(n / 13.2));
  const shown = (!open && termIsLong(desc)) ? Math.min(lines, TERM_FOLD_LINES) : lines;
  return 42 + shown * 18;
}
function termCardHtml(row, editable){
  const info = TERM_DATA[String(row.t)] || [];
  const desc = String(info[0] || "詞典裏沒有這條釋義");
  const long = termIsLong(desc);
  // 圖鑑是隻讀的，沒有展開按鈕 → 直接全文顯示，別用省略號糊掉
  const open = editable ? !!row.open : true;
  const cls = `cterm${editable ? "" : " ro"}${long && !open ? " clamp" : ""}`;
  return `<div class="${cls}" data-t="${esc(row.t)}" title="${esc(row.t + "：" + desc)}"
    style="left:${Number(row.x)||0}px;top:${Number(row.y)||0}px">
    <b>${esc(row.t)}</b><span>${esc(desc)}</span>
    ${editable && long ? `<button class="more" type="button">${open ? "收起" : "展開全文"}</button>` : ""}
    ${editable ? `<button class="tx" type="button" title="刪除這張名詞卡" aria-label="刪除">×</button>` : ""}</div>`;
}
function drawTermCards(editable){
  const box = $("sysTerms");
  if(!box) return;
  box.innerHTML = (graph.terms || []).map(r => termCardHtml(r, editable)).join("");
  if(!editable) return;
  box.querySelectorAll(".cterm").forEach(el => {
    const key = el.getAttribute("data-t");
    const row = (graph.terms || []).find(x => String(x.t) === String(key));
    if(!row) return;
    row.h = el.offsetHeight || termCardEstHeight((TERM_DATA[String(row.t)] || [])[0], row.open);
    el.addEventListener("pointerdown", ev => {
      if(ev.target.closest(".tx, .more")) return;
      ev.preventDefault();
      const p0 = canvasPos(ev);
      const grabX = p0.x - row.x, grabY = p0.y - row.y;
      el.classList.add("drag");
      try{ el.setPointerCapture(ev.pointerId); }catch(e){}
      const move = e2 => {
        if(!Number.isFinite(e2.clientX) || !Number.isFinite(e2.clientY)) return;
        autoScrollCanvas(e2);
        const p = canvasPos(e2);
        row.x = Math.max(4, p.x - grabX);
        row.y = Math.max(4, p.y - grabY);
        el.style.left = row.x + "px"; el.style.top = row.y + "px";
        scheduleEdges();      // 舞臺按內容撐開 + 連線跟隨（16ms 合併）
      };
      const up = () => {
        el.classList.remove("drag");
        el.removeEventListener("pointermove", move);
        el.removeEventListener("pointerup", up);
        drawGraph();
      };
      el.addEventListener("pointermove", move);
      el.addEventListener("pointerup", up);
    });
    const more = el.querySelector(".more");
    // 按鈕在可拖拽卡片裏：不攔 pointerdown 會先進入拖拽，click 就“點不動”了
    if(more) more.addEventListener("pointerdown", ev => ev.stopPropagation());
    if(more) more.addEventListener("click", ev => {
      ev.stopPropagation();
      row.open = !row.open;
      drawGraph();               // 高度變了，重算卡片與連線
    });
    const del = el.querySelector(".tx");
    if(del) del.addEventListener("click", ev => {
      ev.stopPropagation();
      removeTermCard(key);
    });
  });
}
/* 這隻精靈魂印裏出現過的「精靈專屬」名詞（用原文包含判斷，和渲染高亮同一套詞表） */
function termsOfSpirit(petId){return peakContext.matchedTerms.get(Number(petId))||[];}
/* 名詞卡預設放在精靈卡右側，避開已有卡片 */
function posNearSpirit(petId, termName){
  const pet = (graph.nodes || []).find(x => String(x.id) === String(petId));
  if(!pet) return null;
  const hEst = termCardEstHeight((TERM_DATA[String(termName)] || [])[0], false);
  const boxes = canvasBoxes();
  let x = (Number(pet.x) || 0) + GEO.editW + 18;
  let y = (Number(pet.y) || 0) + ((graph.terms || []).length % 3) * 16;
  for(let i = 0; i < 10; i++){
    if(boxFree(x, y, TERM_CARD_W, hEst, boxes)) break;
    x += 22; y += 28;
  }
  return {x: Math.max(8, x), y: Math.max(8, y)};
}
function addTermCard(name, at){
  const t = String(name || "").trim();
  if(!t) return;
  graph.terms = graph.terms || [];
  if(graph.terms.some(r => String(r.t) === t)){ toast("這張名詞卡已經在畫布上了"); return; }
  if(graph.terms.length >= TERM_CARD_MAX){ toast("一張體系圖最多放 " + TERM_CARD_MAX + " 張名詞卡"); return; }
  const canvas = $("sysCanvas"), n = graph.terms.length;
  const x = (at && Number.isFinite(at.x)) ? at.x
    : Math.max(8, (canvas.scrollLeft + canvas.clientWidth / 2) / (sysZoom || 1) - 79 + (n % 4) * 14);
  const y = (at && Number.isFinite(at.y)) ? at.y
    : Math.max(8, (canvas.scrollTop + canvas.clientHeight / 2) / (sysZoom || 1) - 30 + (n % 4) * 14);
  graph.terms.push({t, x, y});
  drawGraph();
}
function renderTermPick(q){
  const box = $("termPickList");
  if(!box) return;
  const kw = String(q || "").trim().toLowerCase();
  // 指定精靈時：只列「這隻精靈自己的專屬名詞」（與圖鑑名詞塊同口徑），避免在幾百條裏翻
  const base = termPickPet ? termsOfSpirit(termPickPet) : [...peakContext.exclusive];
  const names = base
    .filter(k => peakContext.exclusive.has(k))
    .filter(k => (TERM_DATA[k][2] || "ex") === "ex")
    .filter(k => !kw || k.toLowerCase().includes(kw) ||
      String((TERM_DATA[k] || [])[0] || "").toLowerCase().includes(kw))
    .sort((a, b) => a.localeCompare(b, "zh"));
  box.innerHTML = (names.length ? `<div class="muted" style="font-size:11px;padding:0 2px 4px">共 ${names.length} 條` +
      ("") + `</div>` : "") +
    (names.length ? names.map(k =>
    `<button type="button" class="tp-item" data-term="${esc(k)}">
      <b>${esc(k)}</b><span>${esc(String((TERM_DATA[k] || [])[0] || "（詞典裏沒有這條釋義）"))}</span>
    </button>`).join("")
    : `<div class="muted" style="padding:8px">${termPickPet
        ? "這隻精靈的魂印和技能效果裏都沒有識別到專屬名詞（也可能還沒取回魂印/技能）"
        : "沒有匹配的名詞"}</div>`);
  box.querySelectorAll("[data-term]").forEach(b => {
    b.addEventListener("pointerdown", e => {
      pickCarried = false;
      pickPress = {kind: "term", name: b.getAttribute("data-term"),
        row: null, x: e.clientX, y: e.clientY, timer: null};
    });
    b.addEventListener("click", () => {
      if(pickCarried){ pickCarried = false; return; }   // 剛纔是拖拽，不當作點選
      const tn = b.getAttribute("data-term");
      addTermCard(tn, termPickPet ? posNearSpirit(termPickPet, tn) : termDrop);
      const m = $("termPick"); if(m) m.classList.remove("on");
    });
  });
}
let termMenuId = null;
function removeTermCard(name){
  const tk = termKeyOf(name);
  graph.terms = (graph.terms || []).filter(t => String(t.t) !== String(name));
  graph.edges = (graph.edges || []).filter(e => String(e.a) !== tk && String(e.b) !== tk);
  drawGraph();
}
function closeTermMenu(){ termMenuId = null; $("termMenu").hidden = true; }
/* 所有右鍵菜單統一收起：開新菜單前先關舊的，避免兩個同時掛在畫布上 */
function closeAllMenus(){
  closeEdgeMenu(); closeNodeMenu(); closeSkMenu(); closeNoteMenu(); closeTermMenu();
  closeSysCtxMenu(); closeEdgeColor(); closePickMenu();
}
/* 相似定位／被剋制的成員卡右鍵菜單：只記上下文，真正刪除由菜單項觸發 */
let pickMenuCtx = null;
function openPickMenu(kind, id, x, y){
  closeAllMenus();
  pickMenuCtx = {kind, id: String(id)};
  const menu = $("pickMenu");
  menu.hidden = false;
  const w = menu.offsetWidth || 110, h = menu.offsetHeight || 40;
  menu.style.left = Math.min(x + 8, window.innerWidth - w - 8) + "px";
  menu.style.top = Math.min(y + 8, window.innerHeight - h - 8) + "px";
  const b = menu.querySelector("button"); if(b) b.focus();
}
function closePickMenu(){
  pickMenuCtx = null;
  const m = $("pickMenu"); if(m) m.hidden = true;
}
function openPickNote(kind, id){
  const box = $(kind === "advantage" ? "advantages" : kind === "counter" ? "counters" : "roles");
  const card = [...box.querySelectorAll(".rolecard")].find(c => c.dataset.id === String(id));
  if(!card) return;
  const button = card.querySelector(".rc-note"), owner = String(state.sel);
  const dialog = document.createElement("dialog");
  dialog.className = "pick-note";
  dialog.setAttribute("aria-labelledby","pick-note-title");
  dialog.innerHTML = `<form method="dialog">
    <h3 id="pick-note-title"></h3>
    <textarea autofocus aria-labelledby="pick-note-title" maxlength="300" placeholder="輸入備註…" spellcheck="false"></textarea>
    <div class="pick-actions"><output></output><button class="btn" value="cancel">取消</button><button class="btn primary" value="save">儲存</button></div>
  </form>`;
  dialog.querySelector("h3").textContent = card.querySelector(".rc-nm").textContent + " · " + (isMatchup(kind) ? pickLabel(kind) : "相似定位") + "備註";
  const field = dialog.querySelector("textarea");
  field.value = button.dataset.note;
  const count = () => dialog.querySelector("output").textContent = field.value.length + " / 300";
  field.oninput = count;
  count();
  let outside = false;
  dialog.onpointerdown = e => outside = e.target === dialog;
  dialog.onclick = e => { if(outside && e.target === dialog) dialog.close(); };
  dialog.onkeydown = e => {
    e.stopPropagation();
    if(!e.isComposing && (e.ctrlKey || e.metaKey) && e.key === "Enter"){
      e.preventDefault();
      dialog.close("save");
    }
  };
  dialog.onclose = () => {
    if(dialog.returnValue === "save" && field.value !== button.dataset.note){
      const [source,target] = pairFor(kind,owner,id);
      const store = pickStore(kind), list = store[source] ||= [];
      let row = list.find(x => String(x.id) === String(target));
      const text = field.value.trim();
      if(!row){ row = {id:target}; list.push(row); }
      row.note = text;
      if(!text) row.noteCleared = true; else delete row.noteCleared;
      pickSave(kind)();
      if(isMatchup(kind) && owner === String(id)) renderCounters();
      button.dataset.note = text;
      button.textContent = button.dataset.note ? "查看備註" : "＋ 備註";
    }
    dialog.remove();
  };
  peakBody.append(dialog);
  dialog.showModal();
  field.setSelectionRange(field.value.length,field.value.length);
};
function openTermMenu(name, x, y){
  closeAllMenus();
  termMenuId = String(name);
  const menu = $("termMenu");
  menu.hidden = false;
  const w = menu.offsetWidth || 110, h = menu.offsetHeight || 70;
  menu.style.left = Math.min(x + 8, window.innerWidth - w - 8) + "px";
  menu.style.top = Math.min(y + 8, window.innerHeight - h - 8) + "px";
}
function closeTermPicker(){
  const m = $("termPick"); if(m) m.classList.remove("on");
}
let termPickPet = null;
let termDrop=null;
function openTermPicker(petId,at=null){
  termDrop=at;
  // 注意：直接 addEventListener("click", openTermPicker) 會把事件對象當 petId 傳進來，
  // 於是按“不存在的精靈”過濾、列表全空。這裏只認數字 id。
  const ok = petId != null && /^\d+$/.test(String(petId));
  termPickPet = ok ? String(petId) : null;
  if(ok)hydrateSkills(petId).then(()=>{if(termPickPet===String(petId)&&$("termPick")?.classList.contains("on"))renderTermPick($("termPickQ").value)});
  let box = $("termPick");
  if(!box){
    box = document.createElement("div");
    box.className = "modal"; box.id = "termPick";
    box.innerHTML = `<div class="box" style="width:min(520px,100%);max-height:80vh;overflow:auto">
      <button class="xclose" type="button" aria-label="關閉">×</button>
      <h3 style="margin:0 0 10px">添加專屬名詞卡</h3>
      <input type="search" id="termPickQ" placeholder="搜尋名詞，如 天機" style="width:100%;margin-bottom:8px">
      <div id="termPickList" style="display:flex;flex-direction:column;gap:4px"></div></div>`;
    peakBody.appendChild(box);
    box.addEventListener("click", e => {
      if(e.target === box || e.target.closest(".xclose")) box.classList.remove("on");
    });
    box.querySelector("#termPickQ").addEventListener("input", e => renderTermPick(e.target.value));
  }
  const pet = termPickPet ? nodeOf(termPickPet) : null;
  const title = box.querySelector("h3");
  if(title) title.textContent = pet ? ("添加專屬名詞 · " + pet.name) : "添加專屬名詞卡";
  const q = $("termPickQ"); if(q) q.value = "";
  renderTermPick("");
  box.classList.add("on");
  setTimeout(() => { const q2 = $("termPickQ"); if(q2) q2.focus(); }, 30);
}
const isNoteKey = k => !!noteByKey(k);
/* 名詞卡端點：key 形如 "T:洞天機"，與技能卡 s:pet:sid、備註 n* 區分開 */
const TERM_KEY_PREFIX = "T:";
const termKeyOf = name => TERM_KEY_PREFIX + String(name);
function termByKey(k){
  const s = String(k);
  if(!s.startsWith(TERM_KEY_PREFIX)) return null;
  const name = s.slice(TERM_KEY_PREFIX.length);
  return (graph.terms || []).find(x => String(x.t) === name) || null;
}
const isTermKey = k => !!termByKey(k);
function objByKey(k){
  const pet = graph.nodes.find(x => String(x.id) === String(k));
  return pet || skillByKey(k) || noteByKey(k);
}
/* 按 id（或退回名稱）從當前精靈的技能表裏取出技能資料，保證渲染的是最新資料 */
function resolveSkill(sk){
  const n = nodeOf(String(sk.pet)); if(!n) return null;
  const rows = skillsOf(n);
  if(sk.sid) {
    const hit = rows.find(r => Number(r.id) === Number(sk.sid));
    if(hit) return hit;
  }
  return rows.find(r => String(r.n) === String(sk.name)) || null;
}
function skillCardHtml(sk, cls){
  const row = resolveSkill(sk) || {n: sk.name, t: "", cat: "", e: ""};
  const meta = [row.p ? ("威力 " + row.p) : "威力 —", "PP " + (row.pp == null ? "—" : row.pp),
                "先制 " + (row.pr == null ? "—" : row.pr)].join(" · ");
  // 卡片只放「名稱／分類／屬性／數值」；效果文本靠停留或點選時的 .sktip 小卡展示
  return `<div class="${cls || "skcard"}${String(linkFrom)===String(sk.key)?" linking":""}" data-skey="${esc(sk.key)}" ` +
    `style="left:${Number(sk.x)||0}px;top:${Number(sk.y)||0}px">` +
    `<div class="sk-h"><b>${esc(row.n || sk.name || "技能")}</b><span class="sk-cat">${esc(row.cat || "技能")}</span></div>` +
    `<div class="sk-m">${skillAttrChipHtml(row, {small:true})}<span class="sk-num">${esc(meta)}</span></div></div>`;
}
function anchor(id){return String(id).startsWith("nwire_")}
function drawGraph(){
  graph.notes=(graph.notes||[]).filter(n=>!anchor(n.id)||graph.edges.some(e=>e.a===n.id||e.b===n.id));
  const nodesBox = $("sysNodes");
  nodesBox.innerHTML = graph.nodes.map(nd => {
    const n = nodeOf(String(nd.id)); if(!n) return "";
    const av = avatarOf(n);
    return `<div class="cnode${String(linkFrom)===String(nd.id)?" linking":""}" data-id="${esc(nd.id)}" style="left:${nd.x}px;top:${nd.y}px">
      <div class="cimg">${av.src?`<img src="${esc(av.src)}" data-fb="${esc(av.fb)}" data-peak-fallback>`:`<span>${esc(n.name.slice(0,1))}</span>`}</div>
      <div class="cname">${esc(n.name)}</div><div class="crid">#${esc(nd.id)}</div></div>`;
  }).join("");
  const skBox = $("sysSkills");
  skBox.innerHTML = (graph.skills||[]).map(sk => skillCardHtml(sk)).join("");
  // 頭像/立繪晚到時卡片高度會變，線要跟着重量一次，避免端點停在舊位置
  nodesBox.querySelectorAll("img").forEach(img => {
    img.addEventListener("load", scheduleEdges);
    img.addEventListener("error", scheduleEdges);
  });
  // 卡片高度由內容決定，渲染後量一次，連線取中心纔有準確座標
  skBox.querySelectorAll(".skcard").forEach(el => {
    const sk = skillByKey(el.getAttribute("data-skey")); if(!sk) return;
    sk.w = el.offsetWidth || GEO.skW; sk.h = el.offsetHeight || GEO.skH;
  });
  const noteBox = $("sysNotes");
  noteBox.innerHTML = (graph.notes||[]).map(n =>
    `<div class="cnote${String(linkFrom)===String(n.id)?" linking":""}" data-id="${esc(n.id)}" style="left:${Number(n.x)||0}px;top:${Number(n.y)||0}px${boxCSS(n)}">${esc(String(n.text||""))}</div>`).join("");
  // 備註文本寬高隨文本換行變化，連線端點要取實測中心，不能寫死
  noteBox.querySelectorAll(".cnote").forEach(el => {
    const n = noteByKey(el.getAttribute("data-id")); if(!n) return;
    n.w = el.offsetWidth || GEO.noteW; n.h = el.offsetHeight || GEO.noteH;
  });
  drawTermCards(true);
  $("sysHint").style.display =
    (graph.nodes.length || (graph.skills||[]).length || (graph.notes||[]).length ||
     (graph.terms||[]).length) ? "none" : "";
  drawEdges();
  applySysZoom();
  autoFitSysZoom();
  remember();
}
/* 畫布座標換算：必須計入滾動量與縮放，否則滾過之後落點/連線都會偏 */
function canvasPos(ev){
  const c = $("sysCanvas");
  if(!c) return {x: 0, y: 0};
  const r = c.getBoundingClientRect(), k = sysZoom || 1;
  return {x: (ev.clientX - r.left + c.scrollLeft) / k,
          y: (ev.clientY - r.top + c.scrollTop) / k};
}
/* 拖到畫布邊緣時自動滾動，否則指針停在屏幕邊就再也拖不過去 */
const AUTO_SCROLL_EDGE = (SCHEMA.limits && typeof SCHEMA.limits.autoscroll_edge === "number")
  ? SCHEMA.limits.autoscroll_edge : 44;
const AUTO_SCROLL_STEP = (SCHEMA.limits && typeof SCHEMA.limits.autoscroll_step === "number")
  ? SCHEMA.limits.autoscroll_step : 18;
function autoScrollCanvas(ev){
  if(overDock(ev))return false;
  const c = $("sysCanvas");
  if(!c) return false;
  const r = c.getBoundingClientRect(), EDGE = AUTO_SCROLL_EDGE, STEP = AUTO_SCROLL_STEP;
  let moved = false;
  if(ev.clientX > r.right - EDGE){ c.scrollLeft += STEP; moved = true; }
  else if(ev.clientX < r.left + EDGE){ c.scrollLeft -= STEP; moved = true; }
  if(ev.clientY > r.bottom - EDGE){ c.scrollTop += STEP; moved = true; }
  else if(ev.clientY < r.top + EDGE){ c.scrollTop -= STEP; moved = true; }
  return moved;
}
/* 拖動時 pointermove 一秒能來上百次，全量 drawEdges 太浪費；16ms 合併一次。
   不用 requestAnimationFrame：標籤頁在後臺時它會被掛起，線會“卡住不動”。 */
let edgesTimer = 0, edgesAt = 0;
function scheduleEdges(){
  const now = Date.now();
  if(edgesTimer) return;
  const wait = Math.max(0, 16 - (now - edgesAt));
  edgesTimer = setTimeout(() => {
    edgesTimer = 0; edgesAt = Date.now(); drawEdges();
  }, wait);
}
function flushEdges(){
  if(edgesTimer){ clearTimeout(edgesTimer); edgesTimer = 0; }
  edgesAt = Date.now();
  drawEdges();
}
// 窗口尺寸變了，卡片換行/位置會跟着變，連線必須在同一幀後重量
window.addEventListener("resize", () => {
  if($("sysModal") && $("sysModal").classList.contains("on")) scheduleEdges();
});
function center(nd){ return {x:nd.x + GEO.editCx, y:nd.y + GEO.editCy}; }
/* 精靈卡的實際盒子：高度隨名字換行變化，能取 DOM 就不按固定尺寸猜。 */
function petBox(n){
  const el = peakRoot.querySelector(`#sysNodes .cnode[data-id="${String(n.id)}"]`);
  if(el && el.offsetWidth && el.offsetHeight)
    return {x: el.offsetLeft, y: el.offsetTop, w: el.offsetWidth, h: el.offsetHeight};
  return {x: Number(n.x) || 0, y: Number(n.y) || 0, w: GEO.editW, h: GEO.editH};
}
/* 連線端點：精靈卡用實測尺寸，技能卡用實測尺寸 */
function edgeEnd(k){
  const pet = graph.nodes.find(x => String(x.id) === String(k));
  if(pet){
    const n = nodeOf(String(pet.id));
    const b = petBox(pet);
    return {x: b.x + b.w / 2, y: b.y + b.h / 2, w: b.w, h: b.h,
      name: n ? n.name : ("#" + pet.id)};
  }
  const tm = termByKey(k);
  if(tm){
    const w = TERM_CARD_W;
    const h = Number(tm.h) || termCardEstHeight((TERM_DATA[String(tm.t)] || [])[0], tm.open);
    return {x: (Number(tm.x) || 0) + w/2, y: (Number(tm.y) || 0) + h/2, w, h, name: String(tm.t)};
  }
  const sk = skillByKey(k);
  if(sk){
    const row = resolveSkill(sk) || {};
    const w = sk.w || GEO.skW, h = sk.h || GEO.skH;
    return {x: (Number(sk.x) || 0) + w/2, y: (Number(sk.y) || 0) + h/2, w, h,
      name: row.n || sk.name || "技能"};
  }
  const note = noteByKey(k);
  if(note){
    const w = note.w || GEO.noteW, h = note.h || GEO.noteH;
    return {x: (Number(note.x) || 0) + w/2, y: (Number(note.y) || 0) + h/2, w, h,
      name: "備註文本：" + short(note.text || "（空）", 12)};
  }
  return null;
}
/* 連線顏色：預設跟隨主題（--edge），用戶可逐條覆蓋。
   顏色存 canvas.edge_colors，鍵為兩端 key 排序拼接，精靈/技能卡/備註文本三類邊共用；
   沒設過顏色的邊不寫字段，歷史資料渲染結果與改動前完全一致。 */
const cssVar = name => (getComputedStyle(peakPage).getPropertyValue(name) || "").trim();
const EDGE_ACCENT = cssVar("--edge-own") || "#f59e0b";        // 與 CSS --edge-own 同源
const EDGE_HOVER_LIGHTEN = 0.34;                              // 懸停提亮比例（0–1）
const EDGE_PALETTE = [
  ["", "預設（跟隨主題）"], ["#ef4444", "紅"], ["#f97316", "橙"], [EDGE_ACCENT, "琥珀"],
  ["#eab308", "黃"], ["#22c55e", "綠"], ["#14b8a6", "青"], ["#3b82f6", "藍"],
  ["#8b5cf6", "紫"], ["#64748b", "灰"]
];
function edgeKeyOf(a, b){ return [String(a), String(b)].sort().join("|"); }
function normColor(v){
  const s = String(v || "").trim();
  return /^#[0-9a-fA-F]{6}$/.test(s) ? s.toLowerCase() : "";
}
function lightenHex(hex, p){
  const m = /^#([0-9a-f]{2})([0-9a-f]{2})([0-9a-f]{2})$/i.exec(String(hex || ""));
  if(!m) return hex;
  const f = v => Math.round(parseInt(v,16) + (255 - parseInt(v,16)) * p).toString(16).padStart(2,"0");
  return "#" + f(m[1]) + f(m[2]) + f(m[3]);
}
function edgeColorOf(e){ return normColor(e && e.color); }
/* 連線的內聯樣式：筆型（寬/虛線）取自 LINK_PEN，顏色覆蓋走 --ec。
   兩處共用同一個函數，隨畫布一起縮放——不按縮放反補償，避免「卡片縮小、線不變粗」的割裂感。 */

function wirePrefs(e){
 return {pattern:["solid","dash","dot"].includes(e?.pattern)?e.pattern:"auto",
 arrow:["end","start","both"].includes(e?.arrow)?e.arrow:"none",
 ...boxPrefs(e)};
}
function noteFont(e){return clamp(Math.round(Number(e?.fontSize)||14),10,32)}
function setNoteFont(field,size){
 const key=field+"Size";
 $(key).value=size;
 $(key+"Out").textContent=size+" px";
 $(field).style.fontSize=size+"px";
}
function boxPrefs(e){
 const font=e?.fontSize?{fontSize:noteFont(e)}:{};
 if(["step","condition","goal","plain"].includes(e?.tone))font.tone=e.tone;
 return Number(e?.boxW)>0 && Number(e?.boxH)>0 ? {...font,boxW:clamp(Math.round(e.boxW),72,700),boxH:clamp(Math.round(e.boxH),36,520)}:font;
}
function boxCSS(e){
 if(anchor(e?.id))return ";width:12px;height:12px;min-width:0;min-height:0;padding:0;box-sizing:border-box;resize:none";
 const tone=boxPrefs(e).tone;
 const tint=tone?";--tone:var(--flow-"+tone+");background-color:color-mix(in srgb,var(--tone) 9%,var(--card));color:var(--text);border-color:color-mix(in srgb,var(--tone) 36%,var(--line));border-left:4px solid var(--tone);border-radius:10px;padding:9px 13px":"";

 const {boxW:w,boxH:h}=boxPrefs(e);
 return tint+";font-size:"+noteFont(e)+"px"+(w ? ";box-sizing:border-box;width:"+w+"px;height:"+h+"px;max-width:none;max-height:none;overflow:auto" : "");
}
function wireArrows(seg,style,color){
 const dir=wirePrefs(style).arrow;
 const ang=Math.atan2(seg.ey-seg.sy,seg.ex-seg.sx)*180/Math.PI;
 const scale=Math.min(1,Math.hypot(seg.ey-seg.sy,seg.ex-seg.sx)/(dir==="both"?25:13));
 const tip=(x,y,a)=>'<path class="wireTip" pointer-events="none" transform="translate('+x+' '+y+') rotate('+a+') scale('+scale+')" style="stroke:none;fill:'+(normColor(color)||'var(--blue)')+'" d="M1 0 -11 -5 -8 0 -11 5Z"/>';
 return (dir==="both"||dir==="end"?tip(seg.ex,seg.ey,ang):"")+(dir==="both"||dir==="start"?tip(seg.sx,seg.sy,ang+180):"");
}
function edgeStyleAttr(color, penKind, style){
  const dec = [];
  if(penKind) dec.push(penStyle(penKind));
  if(style?.pattern==="solid") dec.push("stroke-dasharray:none");
  if(style?.pattern==="dot") dec.push("stroke-dasharray:1 6;stroke-linecap:round;stroke-width:2.3px");
  if(style?.pattern==="dash") dec.push("stroke-dasharray:7 4");
  const c = normColor(color);
  if(c) dec.push(`--ec:${c};--ec-h:${lightenHex(c, EDGE_HOVER_LIGHTEN)}`);
  return dec.length ? ` style="${dec.join(";")}"` : "";
}
/* 連線筆型（唯一來源）：線寬與虛線只寫在這裏。
   CSS 只管顏色/透明度；實際數值由 penValues() 寫成內聯樣式，並按畫布縮放反補償，
   這樣編輯畫布（scale 縮放）與詳情圖鑑（zoom 縮放）在任何縮放比例下都是同一根線。 */
const LINK_PEN = {
  pet:   {w:2,   d:""},
  skill: {w:1.5, d:"5 3"},
  note:  {w:1.4, d:"2 4"},
  lead:  {w:1,   d:"3 3"},
  temp:  {w:2,   d:"5 4"}
};
function penStyle(kind){
  const p = LINK_PEN[kind] || LINK_PEN.pet;
  return `stroke-width:${p.w}px` + (p.d ? `;stroke-dasharray:${p.d}` : "");
}
/* 連線幾何（兩處共用的唯一實現）：端點取「卡片中心向對方引的射線與卡片邊框」的交點，
   再各留 EDGE_GAP，線正好貼到卡片邊上。
   舊寫法用固定內縮 min(56, 長度×0.32)：短連線和小備註文本會離出一大截空白，看起來像斷線。 */
function boxExit(cx, cy, w, h, ux, uy){
  const hw = (Number(w) || 0) / 2, hh = (Number(h) || 0) / 2;
  if(!hw || !hh) return {x: cx, y: cy};
  const tx = Math.abs(ux) > 1e-6 ? hw / Math.abs(ux) : Infinity;
  const ty = Math.abs(uy) > 1e-6 ? hh / Math.abs(uy) : Infinity;
  const t = Math.min(tx, ty);
  return {x: cx + ux * t, y: cy + uy * t};
}
function edgeSegment(a, b){
  const dlen = Math.hypot(b.x - a.x, b.y - a.y) || 1;
  const ux = (b.x - a.x) / dlen, uy = (b.y - a.y) / dlen;
  const p1 = boxExit(a.x, a.y, a.w, a.h, ux, uy);
  const p2 = boxExit(b.x, b.y, b.w, b.h, -ux, -uy);
  const gap = Math.min(GEO.edgeGap || 5, dlen * 0.15);   // 線段極短時不至於把線喫掉
  return {sx: p1.x + ux * gap, sy: p1.y + uy * gap,
          ex: p2.x - ux * gap, ey: p2.y - uy * gap,
          mx: (a.x + b.x) / 2, my: (a.y + b.y) / 2};
}

/* 連線的渲染模型（唯一實現）：解析兩端 → 判定筆型／歸屬 → 算線段。
   編輯器與圖鑑都從這裏取資料，只有「端點解析」和「DOM 怎麼拼」不同，
   避免兩處各算一套 own/kind/端點而慢慢漂移。
   endsOf(key) 由調用方注入；skillPetOf 缺省用本地畫布的 graph.skills。 */
function edgeModels(edges, endsOf, skillPetOf){
  const petOf = skillPetOf || (k => { const s = skillByKey(k); return s ? s.pet : null; });
  const out = [];
  (edges || []).forEach((e, i) => {
    const a = endsOf(e.a), b = endsOf(e.b);
    if(!a || !b) return;
    const isSk = isSkillKey(e.a) || isSkillKey(e.b);
    const isNt = isNoteKey(e.a) || isNoteKey(e.b);
    const isTm = isTermKey(e.a) || isTermKey(e.b);
    const own = isSk && (String(petOf(e.a) ?? "") === String(e.b) ||
                         String(petOf(e.b) ?? "") === String(e.a));
    out.push({i, e, a, b, own,
      kind: isSk ? "skill" : (isNt ? "note" : (isTm ? "term" : "pet")),
      seg: edgeSegment(a, b)});
  });
  return out;
}
function drawEdges(){
  const svg = $("sysLinks"), canvas = $("sysCanvas");
  const parts = [], labelItems = [];
  edgeModels(graph.edges, edgeEnd).forEach(m => {
    const {i, e, a, b, own, kind, seg} = m;
    // 精靈與「它自己的」技能卡之間用黃線，便於一眼區分技能歸屬
    const cls = "clink" + (kind === "skill" ? " sk" : "") + (kind === "note" ? " nt" : "")
      + (kind === "term" ? " tm" : "")
      + (own ? " own" : "");
    const pen = kind;
    parts.push(`<line class="chit" data-i="${i}" x1="${seg.sx}" y1="${seg.sy}" x2="${seg.ex}" y2="${seg.ey}"></line>`);
    parts.push(`<line class="${cls}" data-i="${i}"${edgeStyleAttr(edgeColorOf(e), pen,e)} x1="${seg.sx}" y1="${seg.sy}" x2="${seg.ex}" y2="${seg.ey}"></line>`);
    parts.push(wireArrows(seg,e,edgeColorOf(e)));
    const note = String(e.note || "").trim();
    if(note){
      labelItems.push({i, size:e, x: seg.mx, y: seg.my - 12, text: note,
        label: a.name + " → " + b.name});
    }
  });
  const linkedNoteIds = new Set();
  graph.edges.forEach(e => {
    if(isNoteKey(e.a)) linkedNoteIds.add(String(e.a));
    if(isNoteKey(e.b)) linkedNoteIds.add(String(e.b));
  });
  const rects = graph.nodes.map(n => petBox(n))
    .concat((graph.skills||[]).map(s => ({x:Number(s.x)||0, y:Number(s.y)||0, w:s.w||GEO.skW, h:s.h||GEO.skH})))
    .concat((graph.notes||[]).filter(n => linkedNoteIds.has(String(n.id)))
      .map(n => ({x:Number(n.x)||0, y:Number(n.y)||0, w:n.w||GEO.noteW, h:n.h||GEO.noteH})))
    // 名詞卡也算佔位，否則連線標籤會壓到卡片上
    .concat((graph.terms||[]).map(x => ({x:Number(x.x)||0, y:Number(x.y)||0, w:TERM_CARD_W,
      h:Number(x.h) || termCardEstHeight((TERM_DATA[String(x.t)] || [])[0])})));
  const labelPos = layoutEdgeLabels(labelItems, rects);
  labelItems.forEach((it, k) => {
    const r = labelPos[k];
    if(!r.lead || r.side) return;
    parts.push(`<line class="glead"${edgeStyleAttr("", "lead")} x1="${it.x}" y1="${it.y + 4}" x2="${r.x}" y2="${r.y}"></line>`);
  });
  const labels = labelItems.map((it,k) => {
    const r = labelPos[k];
    const head = r.side && it.label ? `<div class="gl-head">${esc(it.label)}</div>` : "";
    return `<div class="clabel" data-i="${it.i}" style="left:${r.x}px;top:${r.y}px${boxCSS(it.size)}">${head}${esc(it.text)}</div>`;
  });
  const needH = Math.max(430, ...graph.nodes.map(n => { const b = petBox(n); return b.y + b.h + 24; }),
    ...(graph.skills||[]).map(s => (Number(s.y)||0) + (s.h||GEO.skH) + 24),
    ...labelPos.map(r => r.y + r.h/2 + 20), ...(graph.notes||[]).map(n => (Number(n.y)||0) + (n.h||80)),
    ...(graph.terms||[]).map(x => (Number(x.y)||0)
      + (Number(x.h) || termCardEstHeight((TERM_DATA[String(x.t)] || [])[0], x.open)) + 18));
  // 舞臺按內容撐開（寬高都算），畫布本身尺寸固定：內容超出就內部滾動 + 用縮放看全
  const needW = Math.max(canvas.clientWidth || 800,
    ...graph.nodes.map(n => { const b = petBox(n); return b.x + b.w + 12; }),
    ...(graph.skills||[]).map(s => (Number(s.x)||0) + (s.w||GEO.skW) + 12),
    ...labelPos.map(r => r.x + r.w/2 + 14),
    ...(graph.notes||[]).map(n => (Number(n.x)||0) + (n.w||GEO.noteW) + 16),
    ...(graph.terms||[]).map(x => (Number(x.x)||0) + TERM_CARD_W + 18));
  const stage = $("sysStage");
  if(stage){
    stage.style.height = needH + "px";
    stage.style.width = needW + "px";
  }
  canvas.style.minHeight = needH + "px";
  // viewBox 必須和舞臺「實際佈局尺寸」逐像素對齊：
  // 以前用 Math.max(needH, stage.offsetHeight)，舊高度偏大時瀏覽器會按 preserveAspectRatio
  // 把整層等比縮小並水平居中——線條整體右移 + 縮短，永遠貼不到卡片（2026-11-17 修）。
  // 用 SVG 的 width/height 屬性（不是 CSS）鎖成內容尺寸，viewBox 同值 → 1:1 不做任何縮放。
  // 卡片按同一套座標絕對定位，線端因此永遠貼着卡片邊框。
  svg.setAttribute("width", needW);
  svg.setAttribute("height", needH);
  svg.setAttribute("preserveAspectRatio", "none");
  svg.setAttribute("viewBox", `0 0 ${needW} ${needH}`);
  if(linkFrom && pointer){
    const a = edgeEnd(linkFrom);
    if(a) parts.push(`<line class="clink tmp"${edgeStyleAttr("", "temp")} x1="${a.x}" y1="${a.y}" x2="${pointer.x}" y2="${pointer.y}"></line>`);
  }
  svg.innerHTML = parts.join("");
  $("sysEdgeLabels").innerHTML = labels.join("");
  const bindEdgeMenu = el => el.addEventListener("contextmenu", ev => {
    ev.preventDefault(); ev.stopPropagation();
    openEdgeMenu(Number(el.getAttribute("data-i")), ev.clientX, ev.clientY);
  });
  svg.querySelectorAll("[data-i]").forEach(bindEdgeMenu);
  peakRoot.querySelectorAll("#sysEdgeLabels [data-i]").forEach(bindEdgeMenu);
}
/* 畫布空白處右鍵：添加備註文本（不綁定任何精靈或連線） */
let noteEditCtx = null, noteMenuId = null, noteBoxPos = null, noteBoxDrag = null;
function openCanvasNote(x, y, id){
  clearBrush();
  stopPaste();closeEdgeEditor();
  noteEditCtx = {id: id == null ? null : String(id), x: Math.max(4, x), y: Math.max(4, y)};
  const row = id == null ? null : (graph.notes||[]).find(n => String(n.id) === String(id));
  const box = $("canvasNoteEdit");
  $("noteTone").value=boxPrefs(row).tone||"";
  setNoteFont("canvasNoteText",noteFont(row));
  $("canvasNoteText").placeholder="輸入備註，可換行";
  $("canvasNoteText").value = row ? String(row.text||"") : "";
  box.hidden = false;
  // 浮層位置：首次居中，之後保留用戶拖到的位置（同一會話內）。
  const p = noteBoxPos || {x:(window.innerWidth-box.offsetWidth)/2,
                           y: clamp(window.innerHeight/2 - 100, 8, window.innerHeight - 220)};
  box.style.left = clamp(p.x, 8, window.innerWidth - box.offsetWidth - 8) + "px";
  box.style.top = clamp(p.y, 8, window.innerHeight - box.offsetHeight - 8) + "px";
  $("canvasNoteText").focus();
}
function closeCanvasNote(){ $("canvasNoteEdit").hidden = true; noteEditCtx = null; }
function saveCanvasNote(){
  if(!noteEditCtx) return;
  const text = String($("canvasNoteText").value||"").trim().slice(0, 300);
  if(!text){ $("canvasNoteText").focus(); $("canvasCount").textContent="請輸入備註或按取消";return; }
  graph.notes = graph.notes || [];
  if(noteEditCtx.id != null){
    const row = graph.notes.find(n => String(n.id) === noteEditCtx.id);
    if(row) Object.assign(row,{text,tone:$("noteTone").value,fontSize:Number($("canvasNoteTextSize").value)});
  }else{
    if((graph.notes||[]).length >= NOTES_MAX){ toast("一張體系圖最多 " + NOTES_MAX + " 張備註"); return; }
    const preset={step:[225,114],condition:[260,118],goal:[258,118],plain:[405,76]}[$("noteTone").value];
    graph.notes.push({...(preset?{boxW:preset[0],boxH:preset[1]}:{}),id:"n"+Date.now().toString(36), x:Math.round(noteEditCtx.x),
      y:Math.round(noteEditCtx.y), tone:$("noteTone").value, fontSize:Number($("canvasNoteTextSize").value), text});
  }
  selected={kind:"notes",row:noteEditCtx.id!=null?noteByKey(noteEditCtx.id):graph.notes.at(-1)};
  closeCanvasNote(); drawGraph();
}
function openNoteMenu(id, x, y){
  closeAllMenus();
  noteMenuId = String(id);
  const menu = $("noteMenu");
  menu.hidden = false;
  const w = menu.offsetWidth || 110, h = menu.offsetHeight || 80;
  menu.style.left = Math.min(x, window.innerWidth - w - 8) + "px";
  menu.style.top = Math.min(y, window.innerHeight - h - 8) + "px";
}
function closeNoteMenu(){ noteMenuId = null; $("noteMenu").hidden = true; }
/* 圖鑑裏右鍵體系區塊：直接打開該體系的編輯器 */
let sysCtxKey = null;
function openSysCtxMenu(key, x, y){
  closeAllMenus();
  sysCtxKey = String(key);
  const menu = $("sysCtxMenu");
  menu.hidden = false;
  const w = menu.offsetWidth || 90, h = menu.offsetHeight || 40;
  menu.style.left = Math.min(x, window.innerWidth - w - 8) + "px";
  menu.style.top = Math.min(y, window.innerHeight - h - 8) + "px";
  const b = menu.querySelector("button"); if(b) b.focus();
}
function closeSysCtxMenu(){
  sysCtxKey = null;
  $("sysCtxMenu").hidden = true;
}
function addNode(id){
  if(graph.nodes.some(x=>String(x.id)===String(id))) return;
  if(graph.nodes.length >= NODES_MAX){ toast("一張體系圖最多 " + NODES_MAX + " 隻精靈"); return; }
  const p = layout(graph.nodes.length);
  graph.nodes.push({id:Number(id), x:p.x, y:p.y});
  drawGraph(); sysResults();
}
function addNodeAt(id, x, y){
  if(graph.nodes.some(x=>String(x.id)===String(id))) return;
  if(graph.nodes.length >= NODES_MAX){ toast("一張體系圖最多 " + NODES_MAX + " 隻精靈"); return; }
  const canvas = $("sysCanvas");
  graph.nodes.push({id:Number(id),
    x: clamp(x - GEO.editCx, 4, canvas.clientWidth - GEO.editW - 8),
    y: clamp(y - GEO.editCy, 4, canvas.clientHeight - GEO.editH - 12)});
  drawGraph(); sysResults();
}
function removeNode(id){
  const owned=new Set(graph.skills.filter(s=>String(s.pet)===String(id)).map(s=>s.key));
  graph.edges=graph.edges.filter(e=>!owned.has(e.a)&&!owned.has(e.b));
  graph.nodes = graph.nodes.filter(x=>String(x.id)!==String(id));
  // 精靈刪掉時，它的技能卡一起走，避免留下無主的卡和線
  graph.skills = (graph.skills||[]).filter(s => String(s.pet) !== String(id));
  graph.edges = graph.edges.filter(e => String(e.a) !== String(id) && String(e.b) !== String(id));
  drawGraph(); sysResults();
}
function removeSkill(key){
  graph.skills = (graph.skills||[]).filter(s => String(s.key) !== String(key));
  graph.edges = graph.edges.filter(e => String(e.a) !== String(key) && String(e.b) !== String(key));
  drawGraph();
}
function addEdge(a,b,prefs={}){
  if(String(a)===String(b)) return;
  const norm = k => (isSkillKey(k) || isNoteKey(k) || isTermKey(k)) ? String(k) : Number(k);
  const A = norm(a), B = norm(b);
  const pair = [String(A),String(B)].sort().join("|");
  if(graph.edges.some(e=>[String(e.a),String(e.b)].sort().join("|")===pair)) return;
  const kind = isTermKey(A)||isTermKey(B) ? "term" : (isNoteKey(A)||isNoteKey(B) ? "note" : "skill");
  const cap = kind === "term" ? TERMS_MAX : (kind === "note" ? NOTE_LINKS_MAX : SKILL_LINKS_MAX);
  const used = graph.edges.filter(e => (kind === "term" ? (isTermKey(e.a)||isTermKey(e.b))
    : kind === "note" ? (isNoteKey(e.a)||isNoteKey(e.b))
    : (!isTermKey(e.a) && !isTermKey(e.b) && !isNoteKey(e.a) && !isNoteKey(e.b)))).length;
  if(used >= cap){ toast("這類連線最多 " + cap + " 條"); return; }
  graph.edges.push({a:A, b:B, type:Object.keys(EDGE_TYPES)[0]||"resource", note:"",...prefs});
  drawGraph();
}
/* ---------- 技能選擇器（右鍵精靈卡 → 添加該精靈技能） ---------- */
let skillPickerPet = null, skillPickerRows = [];
let skillOnlyKey = (() => {
  try{ return localStorage.getItem("seer.skillOnlyKey") === "1"; }catch(e){ return false; }
})();
/* 只看重點技能：只認編輯面板勾選的 key_skills（與圖鑑同一套判定） */
function renderSkillList(){
  const n = nodeOf(skillPickerPet);
  if(!n) return;
  const ks = keyStateOf(n);
  // 這隻精靈一條重點都沒勾時，即使開關是開的也顯示全部——否則彈層空白像壞了
  const only = skillOnlyKey && ks.list.length > 0;
  const used = new Set((graph.skills||[]).map(s => String(s.key)));
  const items = skillPickerRows.map((r, i) => ({r, i}))
    .filter(x => !only || isKeySkill(ks, x.r));
  $("skillList").innerHTML = items.map(({r, i}) => {
    const key = skillKeyOf(skillPickerPet, r);
    const has = used.has(key);
    const meta = [r.p ? ("威力 " + r.p) : "威力 —", "PP " + (r.pp == null ? "—" : r.pp),
                  "先制 " + (r.pr == null ? "—" : r.pr)].join(" · ");
    return `<button type="button" class="spick" data-i="${i}"${has ? " disabled" : ""}>` +
      `<span class="sp-main"><span class="sp-top"><span class="sp-n">${esc(r.n)}</span>` +
      `${skillAttrChipHtml(r, {small:true})}<span class="sp-num">${esc(meta)}</span></span>` +
      `<span class="sp-e">${esc(String(r.e || "").trim() || "（無效果描述）")}</span></span>` +
      `<span class="sp-go">${has ? "已添加" : "添加"}</span></button>`;
  }).join("") || `<div class="empty" style="padding:12px">${
    only ? "這隻精靈還沒勾重點技能（在「編輯」裏勾選後再看）" : "這隻精靈還沒有取回技能資料"}</div>`;
  const cb = $("skillOnlyKey");
  if(cb) cb.checked = skillOnlyKey;
  const hint = $("skillOnlyHint");
  if(hint) hint.textContent = only ? `（${items.length} / ${skillPickerRows.length}）`
    : (skillOnlyKey ? "（這隻精靈沒勾重點，先顯示全部）" : "");
}
function openSkillPicker(petId){
  hydrateSkills(petId).then(()=>{if(skillPickerPet===String(petId)&&$("skillModal").classList.contains("on")){skillPickerRows=orderedSkills(nodeOf(String(petId)));renderSkillList()}});
  const n = nodeOf(String(petId)); if(!n) return;
  skillPickerPet = String(petId);
  skillPickerRows = orderedSkills(n);        // 與圖鑑技能表同一套排序
  $("skillTitle").textContent = "添加技能 · " + n.name;
  renderSkillList();
  $("skillModal").classList.add("on");
}
function closeSkillPicker(){ $("skillModal").classList.remove("on"); }
/* 畫布上現有卡片的佔位矩形（精靈卡 / 技能卡 / 備註文本），用於給新卡找不壓住別人的位置 */
function canvasBoxes(){
  const out = [];
  (graph.nodes || []).forEach(n => out.push({x:Number(n.x)||0, y:Number(n.y)||0, w:GEO.editW, h:GEO.editH}));
  (graph.skills || []).forEach(s => out.push({x:Number(s.x)||0, y:Number(s.y)||0,
    w:s.w || GEO.skW, h:s.h || GEO.skH}));
  (graph.notes || []).forEach(n => out.push({x:Number(n.x)||0, y:Number(n.y)||0,
    w:GEO.noteW, h:70}));
  (graph.terms || []).forEach(x => out.push({x:Number(x.x)||0, y:Number(x.y)||0,
    w:TERM_CARD_W, h:Number(x.h) || termCardEstHeight((TERM_DATA[String(x.t)] || [])[0], x.open)}));
  return out;
}
const BOX_PAD = 10;
function boxFree(x, y, w, h, boxes){
  return !boxes.some(b => x < b.x + b.w + BOX_PAD && x + w + BOX_PAD > b.x &&
                          y < b.y + b.h + BOX_PAD && y + h + BOX_PAD > b.y);
}
function addSkillToCanvas(petId, row, at){
  const key = skillKeyOf(petId, row);
  if(!row) return;
  if(skillByKey(key)){ toast("這張技能卡已經在畫布上了"); return; }
  if((graph.skills||[]).length >= SKILLS_MAX){ toast("一張體系圖最多 " + SKILLS_MAX + " 張技能卡"); return; }
  const pet = graph.nodes.find(x => String(x.id) === String(petId));
  const canvas = $("sysCanvas");
  const w = GEO.skW, cw = canvas ? canvas.clientWidth : 800, ch = canvas ? canvas.clientHeight : 600;
  if(at && Number.isFinite(at.x) && Number.isFinite(at.y)){
    // 長按拖進來的位置：以光標為卡片中心，只做畫布內夾取
    graph.skills.push({key, pet: Number(petId), sid: Number(row.id) || 0, name: String(row.n || ""),
      x: clamp(at.x, 4, Math.max(4, cw - w - 8)),
      y: clamp(at.y, 4, Math.max(4, ch - GEO.skH - 14))});
    addEdge(petId, key);
    drawGraph();
    muteTipFor(key);
    popSkillCard(key);
    return;
  }
  // 依次試「已有技能卡下方 → 右側 → 下方 → 左側 → 上方」，取第一處不壓住任何卡的位置；
  // 全部被佔才退回右側（此時靠 z-index 保證精靈卡仍在上層，不會被技能卡蓋住）。
  const mine = (graph.skills||[]).filter(s => String(s.pet) === String(petId));
  const boxes = canvasBoxes();
  const clampX = v => clamp(v, 8, Math.max(8, cw - w - 8));
  const clampY = v => clamp(v, 8, Math.max(8, ch - GEO.skH - 14));
  const bottom = mine.reduce((m, s) => Math.max(m, (Number(s.y)||0) + (s.h||GEO.skH)),
    pet ? pet.y : 40);
  const cands = [];
  if(pet){
    if(mine.length) cands.push([pet.x + GEO.editW + 16, bottom + 12]);
    cands.push([pet.x + GEO.editW + 16, pet.y]);        // 右側
    cands.push([pet.x, pet.y + GEO.editH + 16]);        // 下方
    cands.push([pet.x - w - 16, pet.y]);                // 左側
    cands.push([pet.x, pet.y - GEO.skH - 16]);          // 上方
  } else {
    cands.push([40, 40], [40, 40 + GEO.skH + 16]);
  }
  let x = clampX(cands[0][0]), y = clampY(cands[0][1]);
  for(const [cx0, cy0] of cands){
    const px = clampX(cx0), py = clampY(cy0);
    if(boxFree(px, py, w, GEO.skH, boxes)){ x = px; y = py; break; }
  }
  graph.skills.push({key, pet: Number(petId), sid: Number(row.id) || 0,
    name: String(row.n || ""), x, y});
  addEdge(petId, key);                       // 預設與所屬精靈連線
  drawGraph();
  muteTipFor(key);                           // 添加完不要自己彈效果卡
  popSkillCard(key);
}
/* 新卡片的入場動畫：只在新增時加一次 class，避免每次重繪都閃 */
function popSkillCard(key){
  const el = peakRoot.querySelector(`#sysSkills .skcard[data-skey="${CSS.escape(String(key))}"]`);
  if(!el || !el.classList) return;
  el.classList.add("pop");
  el.addEventListener("animationend", () => el.classList.remove("pop"), {once:true});
}

let wireClip=null, pasteFrom=null, pasting=false;
function stopPaste(){
 if(!pasting)return;
 pasting=false; pasteFrom=null;
 $("pasteWire").textContent="貼上連線";
 $("linkHint").hidden=true;
 $("linkHint").textContent="點另一張卡完成連線";
 $("sysCanvas").classList.remove("wire-pasting");
}
function copyWire(cut){
 const e=graph.edges[edgeMenuIndex]; if(!e)return;
 board.focus({preventScroll:true});
 cardClip=null;
 wireClip={...wirePrefs(e),note:e.note||"",color:e.color||"",type:e.type};
 $("pasteWire").hidden=false;
 closeEdgeMenu();
 if(cut)deleteEdge();
 paintSelection();
}
function beginPaste(){
 clearBrush();
 if(!wireClip)return;
 if(pasting){stopPaste();return}
 closeAllMenus();cancelLinkMode();
 pasting=true;pasteFrom=null;
 $("sysCanvas").classList.add("wire-pasting");
 $("pasteWire").textContent="取消貼上";
 $("linkHint").textContent="貼上連線 · 點選起點";
 $("linkHint").hidden=false;
}
$("pasteWire").onclick=beginPaste;
const board=$("sysCanvas");
const dock=$("flowPanel"),actions=$("flowActions");
let selected=null,cardClip=null,currentFrame=null,historyStack=[],activeMove=null;
function frame(){
 return JSON.stringify({graph,name:$("sysName").value,carrier:$("sysCarrier").value},(k,x)=>k==="w"||k==="h"?undefined:x);
}
function remember(){
 if(!$("sysModal").classList.contains("on")||activeMove)return;
 const value=frame();
 if(currentFrame&&currentFrame!==value){
  historyStack.push(currentFrame);
  if(historyStack.length>60)historyStack.shift();
 }
 currentFrame=value;
 paintSelection();
}
function actionHint(text){$("flowStatus").textContent=text}
function paintSelection(){
 if(selected&&!graph[selected.kind].includes(selected.row))selected=null;
 board.querySelectorAll(".flowSelected").forEach(el=>el.classList.remove("flowSelected"));
 if(selected){
  const {kind,row}=selected;
  const i=graph[kind].indexOf(row);
  if(kind==="edges")board.querySelectorAll('[data-i="'+i+'"]').forEach(el=>el.classList.add("flowSelected"));
  else board.querySelectorAll({nodes:".cnode",notes:".cnote",skills:".skcard",terms:".cterm"}[kind])[i]?.classList.add("flowSelected");
 }
 for(const b of actions.querySelectorAll("button")){
  b.disabled=b.dataset.op==="undo"?!historyStack.length:b.dataset.op==="paste"?!cardClip&&!wireClip:!selected;
 }
 actionHint(selected?"已選取"+({nodes:"精靈",notes:"備註",terms:"名詞",skills:"技能",edges:"連線"})[selected.kind]:"先選取卡片或連線");
}
function undoFlow(){
 if(!historyStack.length)return;
 const prev=JSON.parse(historyStack.pop());
 activeMove=null;selected=null;currentFrame=null;clearBrush();stopPaste();closeAllMenus();
 linkFrom=null;pointer=null;$("linkHint").hidden=true;
 graph=prev.graph;$("sysName").value=prev.name;$("sysCarrier").value=prev.carrier;
 drawGraph();sysResults();
}
function rowKey(kind,row){
 return String(kind==="terms"?termKeyOf(row.t):kind==="skills"?row.key:row.id);
}
function dropSelection(){
 if(!selected)return;
 const {kind,row}=selected;
 selected=null;
 if(kind!=="edges"){
  const removed=new Set([rowKey(kind,row)]);
  if(kind==="nodes")for(const sk of graph.skills)if(String(sk.pet)===String(row.id))removed.add(String(sk.key));
  graph.skills=graph.skills.filter(s=>!removed.has(String(s.key)));
  graph.edges=graph.edges.filter(e=>!removed.has(String(e.a))&&!removed.has(String(e.b)));
 }
 graph[kind]=graph[kind].filter(x=>x!==row);
 drawGraph();if(kind==="nodes")sysResults();
}
function pasteCard(){
 if(!cardClip)return;
 const {kind,row:source}=cardClip,row=structuredClone(source);
 if(kind==="notes")row.id="n"+Date.now().toString(36)+Math.random().toString(36).slice(2,7);
 else if(graph[kind].some(x=>rowKey(kind,x)===rowKey(kind,row))){
  actionHint("這張卡已在畫布上，請切換體系後貼上");return;
 }
 if(kind==="skills"&&!graph.nodes.some(n=>String(n.id)===String(row.pet))){actionHint("請先加入技能所屬的精靈");return}
 if(graph[kind].length>=({nodes:NODES_MAX,notes:NOTES_MAX,skills:SKILLS_MAX,terms:TERMS_MAX})[kind]){actionHint("已達此類卡片上限");return}
 const center=canvasPos({clientX:board.getBoundingClientRect().left+board.clientWidth/2,clientY:board.getBoundingClientRect().top+board.clientHeight/2});
 row.x=Math.max(4,center.x-(row.boxW||row.w||110)/2);row.y=Math.max(4,center.y-45);
 while(graph[kind].some(x=>Math.abs(x.x-row.x)<14&&Math.abs(x.y-row.y)<14)){row.x+=22;row.y+=22}
 graph[kind].push(row);selected={kind,row};drawGraph();if(kind==="nodes")sysResults();
}
function editFlow(op){
 board.focus({preventScroll:true});
 clearBrush();closeAllMenus();
 if(op==="undo"){undoFlow();return}
 if(op==="paste"&&wireClip){beginPaste();return}
 stopPaste();cancelLinkMode();
 if(op==="paste"){pasteCard();return}
 if(!selected)return;
 if(op==="delete"){dropSelection();return}
 if(selected.kind==="edges"){
  edgeMenuIndex=graph.edges.indexOf(selected.row);copyWire(op==="cut");paintSelection();return;
 }
 cardClip=structuredClone(selected);wireClip=null;$("pasteWire").hidden=true;
 if(op==="cut")dropSelection();
 paintSelection();actionHint(op==="cut"?"已剪下卡片":"已複製卡片");
}
for(const input of [$("sysName"),$("sysCarrier")]) input.addEventListener("change",remember);
actions.onclick=e=>{const b=e.target.closest("[data-op]");if(b)editFlow(b.dataset.op)};
function overDock(ev){
 const r=dock.getBoundingClientRect();
 return ev.clientX>=r.left&&ev.clientX<=r.right&&ev.clientY>=r.top&&ev.clientY<=r.bottom;
}
board.addEventListener("pointerdown",ev=>{
 const handle=ev.target.closest('[data-id^="nwire_"]');
 const hit=ev.target.closest("[data-i]");
 const wire=handle?graph.edges.find(e=>e.a===handle.dataset.id||e.b===handle.dataset.id):hit&&graph.edges[Number(hit.dataset.i)];
 if(wire&&anchor(wire.a)&&anchor(wire.b)&&!flowBrush&&!pasting&&ev.button===0&&!ev.target.closest(".clabel")){
  ev.preventDefault();ev.stopImmediatePropagation();
  selected={kind:"edges",row:wire};paintSelection();board.focus({preventScroll:true});
  const start=canvasPos(ev),points=(handle?[handle.dataset.id]:[wire.a,wire.b]).map(id=>{
   const n=noteByKey(id);return {n,x:n.x,y:n.y,el:board.querySelector('.cnote[data-id="'+CSS.escape(id)+'"]')};
  });
  const target=handle||board;
  target.setPointerCapture(ev.pointerId);
  function move(e){
   const p=canvasPos(e);
   for(const {n,x,y,el} of points){
    n.x=Math.max(0,x+p.x-start.x);n.y=Math.max(0,y+p.y-start.y);
    el.style.left=n.x+"px";el.style.top=n.y+"px";
   }
   drawEdges();dock.classList.toggle("dropping",overDock(e));
  }
  function finish(e){
   target.removeEventListener("pointermove",move);
   target.removeEventListener("pointerup",finish);
   target.removeEventListener("pointercancel",finish);
   dock.classList.remove("dropping");
   if(e.type==="pointerup"&&overDock(e))dropSelection();else remember();
  }
  target.addEventListener("pointermove",move);target.addEventListener("pointerup",finish);target.addEventListener("pointercancel",finish);
  return;
 }
 if(ev.button!==0||linkFrom!=null||pasting||flowBrush)return;
 const el=ev.target.closest(".cnode,.cnote,.skcard,.cterm,[data-i]");
 selected=null;
 if(el){
  const kind=el.hasAttribute("data-i")?"edges":el.matches(".cnode")?"nodes":el.matches(".skcard")?"skills":el.matches(".cterm")?"terms":"notes";
  const row=kind==="edges"?graph.edges[Number(el.dataset.i)]:graph[kind].find(x=>rowKey(kind,x)===String(el.dataset.skey||el.dataset.id||termKeyOf(el.dataset.t)));
  if(row)selected={kind,row};
  if(row&&kind!=="edges"&&!ev.target.closest(".more,.tx")){
   const r=el.getBoundingClientRect();
   if(kind!=="notes"||r.right-ev.clientX>17*sysZoom||r.bottom-ev.clientY>17*sysZoom)activeMove={id:ev.pointerId,x:ev.clientX,y:ev.clientY,selection:selected};
  }
  board.focus({preventScroll:true});
 }
 paintSelection();
},true);
peakRoot.addEventListener("pointermove",ev=>{
 if(activeMove?.id===ev.pointerId)dock.classList.toggle("dropping",overDock(ev));
},true);
function finishFlowMove(ev){
 if(activeMove?.id!==ev.pointerId)return;
 const moved=activeMove;
 const del=ev.type==="pointerup"&&overDock(ev)&&Math.hypot(ev.clientX-moved.x,ev.clientY-moved.y)>8;
 dock.classList.remove("dropping");
 queueMicrotask(()=>{
  if(activeMove!==moved)return;
  activeMove=null;
  if(del){selected=moved.selection;dropSelection();actionHint("已刪除，可按撤回復原")}
  else remember();
 });
}
peakRoot.addEventListener("pointerup",finishFlowMove,true);
peakRoot.addEventListener("pointercancel",finishFlowMove,true);
dock.addEventListener("dragstart",ev=>{
 if(ev.target.closest("#sysAddTerm")){ev.dataTransfer.setData("application/x-peak-term","term");ev.dataTransfer.effectAllowed="copy";return}
 const pen=ev.target.closest("[data-pen]");
 if(pen){ev.dataTransfer.setData("application/x-peak-pen",pen.dataset.pen+"|"+pen.dataset.dir);ev.dataTransfer.effectAllowed="copy";return}
 const card=ev.target.closest("[data-tone]");if(!card)return;
 ev.dataTransfer.setData("application/x-peak-tone",card.dataset.tone);
 ev.dataTransfer.effectAllowed="copy";
});
board.addEventListener("drop",ev=>{
 if(ev.dataTransfer.getData("application/x-peak-term")==="term"){
  ev.preventDefault();ev.stopImmediatePropagation();clearBrush();stopPaste();cancelLinkMode();openTermPicker(null,canvasPos(ev));return;
 }
 const [pen,dir]=ev.dataTransfer.getData("application/x-peak-pen").split("|");
 if(["solid","dash","dot"].includes(pen)){
  ev.preventDefault();ev.stopImmediatePropagation();clearBrush();
  const line=ev.target.closest("[data-i]");
  if(!line){
   const p=canvasPos(ev),x=Math.max(0,p.x-82),y=Math.max(0,p.y-6);
   const id="nwire_"+Date.now()+"_";
   graph.notes.push({id:id+"a",x,y,text:""},{id:id+"b",x:x+152,y,text:""});
   const row={a:id+"a",b:id+"b",type:Object.keys(EDGE_TYPES)[0]||"resource",note:"",...penPrefs(pen,dir)};
   graph.edges.push(row);selected={kind:"edges",row};drawGraph();return;
  }
  const row=graph.edges[Number(line.dataset.i)];
  if(row){Object.assign(row,penPrefs(pen,dir));selected={kind:"edges",row};drawEdges();remember()}
  return;
 }
 const tone=ev.dataTransfer.getData("application/x-peak-tone");
 const btn=[...dock.querySelectorAll("[data-tone]")].find(b=>b.dataset.tone===tone);
 if(!btn)return;
 ev.preventDefault();ev.stopImmediatePropagation();
 const p=canvasPos(ev);clearBrush();cancelLinkMode();openCanvasNote(p.x,p.y,null);
 $("noteTone").value=tone;setNoteFont("canvasNoteText",14);$("canvasNoteText").placeholder=btn.dataset.example;
},true);
board.tabIndex=0;
function noteLayer(){
 return !$("edgeEdit").hidden ? $("edgeEdit") : !$("canvasNoteEdit").hidden ? $("canvasNoteEdit") : null;
}
for(const evt of ["pointerdown","click","contextmenu","dblclick"]){
 peakRoot.addEventListener(evt,e=>{
  const layer=noteLayer();
  if(layer&&!layer.contains(e.target)){
   e.stopImmediatePropagation();e.preventDefault();
   layer.querySelector("textarea").focus({preventScroll:true});
  }
 },true);
}
board.addEventListener("pointerdown",ev=>{
 if(ev.button!==0)return;
 const el=ev.target.closest(".cnode,.cnote,.cterm,.skcard");
 if(flowBrush&&el){
  ev.preventDefault();ev.stopImmediatePropagation();
  const key=el.matches(".cterm")?termKeyOf(el.dataset.t):el.dataset.skey||el.dataset.id;
  if(!brushStart){
   brushStart=key;el.classList.add("brushStart");brushHint("點選終點");return;
  }
  if(brushStart===key){resetBrushStart();return}
  const e=graph.edges.find(x=>edgeKeyOf(x.a,x.b)===edgeKeyOf(brushStart,key));
  if(e){
   const prefs={...flowBrush};
   if(String(e.a)!==String(brushStart))prefs.arrow=({start:"end",end:"start"})[prefs.arrow]||prefs.arrow;
   Object.assign(e,prefs);drawEdges();remember();
  }else addEdge(brushStart,key,flowBrush);
  resetBrushStart();return;
 }
 if(pasting && el){
  ev.stopImmediatePropagation();ev.preventDefault();
  const k=el.matches(".cterm")?termKeyOf(el.dataset.t):el.dataset.skey||el.dataset.id;
  if(!k)return;
  if(pasteFrom===null){pasteFrom=k;$("linkHint").textContent="貼上連線 · 點選終點";return}
  if(k===pasteFrom||graph.edges.some(e=>edgeKeyOf(e.a,e.b)===edgeKeyOf(pasteFrom,k))){
   $("linkHint").textContent="相同或已有連線，請選其他終點";return;
  }
  const n=graph.edges.length;
  addEdge(pasteFrom,k,wireClip);
  if(graph.edges.length>n){selected={kind:"edges",row:graph.edges[n]};stopPaste();paintSelection()}
  return;
 }
 const box=ev.target.closest(".cnote,.clabel");
 if(!box)return;
 const rect=box.getBoundingClientRect();
 if(rect.right-ev.clientX>17*sysZoom||rect.bottom-ev.clientY>17*sysZoom)return;
 const row=box.matches(".cnote")?noteByKey(box.dataset.id):graph.edges[Number(box.dataset.i)];
 if(!row)return;
 ev.preventDefault();ev.stopImmediatePropagation();
 const w=box.offsetWidth,h=box.offsetHeight;
 box.setPointerCapture(ev.pointerId);
 box.onpointermove=m=>{
  const dims=boxPrefs({boxW:Math.max(72,w+(m.clientX-ev.clientX)/sysZoom),boxH:Math.max(36,h+(m.clientY-ev.clientY)/sysZoom)});
  Object.assign(row,dims);
  Object.assign(box.style,{width:dims.boxW+"px",height:dims.boxH+"px",maxWidth:"none",maxHeight:"none",overflow:"auto"});
 };
 box.onpointerup=box.onpointercancel=()=>{box.onpointermove=null;drawGraph()};
},true);
board.addEventListener("click",ev=>{
 if(pasting)return;
 const el=ev.target.closest(".clabel[data-i],#sysLinks line[data-i]");
 if(el){ev.stopPropagation();edgeMenuIndex=Number(el.dataset.i);
 if(flowBrush){
  Object.assign(graph.edges[edgeMenuIndex],flowBrush);resetBrushStart();
  drawEdges();remember();return;
 }
 if(ev.detail>=2)openEdgeEditor()}
});
board.addEventListener("dblclick",ev=>{
 const el=ev.target.closest(".cnote");
 if(el&&!pasting)openCanvasNote(0,0,el.dataset.id);
});
for(const [field,count] of [["edgeNote","edgeCount"],["canvasNoteText","canvasCount"]]){
 const input=$(field);
 const size=$(field+"Size");
 size.oninput=()=>setNoteFont(field,Number(size.value));
 $(field+"SizeReset").onclick=()=>setNoteFont(field,14);
 const update=()=>$(count).textContent=input.value.length+" / "+input.maxLength;
 input.addEventListener("input",update);input.addEventListener("focus",update);
}
peakRoot.addEventListener("keydown",ev=>{
 if(!$("sysModal").classList.contains("on")||ev.isComposing)return;
 if(ev.key==="Escape"&&flowBrush){clearBrush();ev.preventDefault();ev.stopPropagation();return}
 const key=ev.key.toLowerCase(),mod=ev.ctrlKey||ev.metaKey;
 const editor=!$("edgeEdit").hidden?"edge":!$("canvasNoteEdit").hidden?"note":null;
 if(editor){
  if(key==="escape"&&!ev.target.matches("select"))editor==="edge"?closeEdgeEditor():closeCanvasNote();
  else if(mod&&key==="enter")editor==="edge"?saveEdgeNote():saveCanvasNote();
  else {ev.stopPropagation();return}
 }else if(key==="escape"&&pasting)stopPaste();
 else if(ev.target.closest("input,textarea,select,[contenteditable]")||peakRoot.querySelector("dialog[open],#skillModal.on,#termPick.on,#libModal.on"))return;
 else if(mod&&key==="z")editFlow("undo");
 else if(!mod&&key==="delete"&&selected)editFlow("delete");
 else if(mod&&(key==="c"||key==="x")&&selected&&$("edgeMenu").hidden)editFlow(key==="c"?"copy":"cut");
 else if(mod&&key==="v"&&cardClip)editFlow("paste");
 else if(!mod)return;
 else if(key==="v"&&wireClip)beginPaste();
 else if((key==="c"||key==="x")&&!$("edgeMenu").hidden)copyWire(key==="x");
 else return;
 ev.preventDefault();ev.stopPropagation();
},true);
let edgeMenuIndex = -1, edgeMenuPos = {x:0, y:0};
function openEdgeMenu(i, x, y){
  clearBrush();
  stopPaste();
  closeAllMenus();
  const menu = $("edgeMenu");
  board.focus({preventScroll:true});
  edgeMenuIndex = i; edgeMenuPos = {x, y};
  menu.hidden = false;
  const w = menu.offsetWidth || 110, h = menu.offsetHeight || 80;
  menu.style.left = Math.min(x, window.innerWidth - w - 8) + "px";
  menu.style.top = Math.min(y, window.innerHeight - h - 8) + "px";
}
function closeEdgeMenu(){ $("edgeMenu").hidden = true; }
/* 連線取色面板：右鍵線 →「設定線條顏色」，選中即生效；空值＝恢復預設主題色 */
let edgeColorIndex = -1;
function buildEdgeColorGrid(current){
  const cur = normColor(current);
  $("edgeColorGrid").innerHTML = EDGE_PALETTE.map(([c, name]) =>
    `<button type="button" class="sw${c ? "" : " def"}${cur === c ? " on" : ""}" data-color="${c}"` +
    ` title="${esc(name)}" aria-label="${esc(name)}"${c ? ` style="--sw:${c}"` : ""}></button>`).join("");
  $("edgeColorInput").value = cur || EDGE_ACCENT;
}
function openEdgeColor(i, x, y){
  const e = graph.edges[i]; if(!e) return;
  edgeColorIndex = i;
  buildEdgeColorGrid(edgeColorOf(e));
  const box = $("edgeColor");
  box.hidden = false;
  const w = box.offsetWidth || 190, h = box.offsetHeight || 150;
  box.style.left = Math.min(x, window.innerWidth - w - 8) + "px";
  box.style.top = Math.min(y, window.innerHeight - h - 8) + "px";
}
function closeEdgeColor(){ edgeColorIndex = -1; $("edgeColor").hidden = true; }
function setEdgeColor(color){
  const e = graph.edges[edgeColorIndex]; if(!e) return;
  const c = normColor(color);
  if(c) e.color = c; else delete e.color;   // 恢復預設＝刪字段，不寫死主題色
  closeEdgeColor(); drawGraph();
}
let nodeMenuId = null;
function openNodeMenu(id, x, y){
  closeAllMenus();
  const menu = $("nodeMenu");
  nodeMenuId = String(id);
  menu.hidden = false;
  const w = menu.offsetWidth || 110, h = menu.offsetHeight || 80;
  menu.style.left = Math.min(x + 8, window.innerWidth - w - 8) + "px";
  menu.style.top = Math.min(y + 8, window.innerHeight - h - 8) + "px";
}
function closeNodeMenu(){ nodeMenuId = null; $("nodeMenu").hidden = true; }
function openSkMenu(key, x, y){
  closeAllMenus();
  const menu = $("skMenu");
  nodeMenuId = String(key);
  menu.hidden = false;
  const w = menu.offsetWidth || 110, h = menu.offsetHeight || 80;
  menu.style.left = Math.min(x + 8, window.innerWidth - w - 8) + "px";
  menu.style.top = Math.min(y + 8, window.innerHeight - h - 8) + "px";
}
function closeSkMenu(){ $("skMenu").hidden = true; }

let flowBrush="",brushStart=null;
function penPrefs(pattern,arrow){
 return {pattern,arrow:wirePrefs({arrow}).arrow,color:({solid:"#537BAA",dash:"#BD791F",dot:"#168777"})[pattern]};
}
function brushHint(msg){
 const hint=$("stopBrush");
 hint.style.setProperty("--pen",flowBrush.color);
 const name=({solid:"實線",dash:"虛線",dot:"點線"})[flowBrush.pattern];
 hint.innerHTML="<b>"+name+" "+({none:"─",start:"←",end:"→",both:"↔"})[flowBrush.arrow]+"</b><span>"+msg+"</span><span>結束 ×</span>";
}
function resetBrushStart(){
 brushStart=null;
 board.querySelector(".brushStart")?.classList.remove("brushStart");
 if(flowBrush)brushHint("點選起點");
}
function clearBrush(){
 flowBrush="";resetBrushStart();dock.querySelectorAll("[data-pen]").forEach(b=>b.setAttribute("aria-pressed","false"));
 $("stopBrush").hidden=true;
 board.classList.remove("painting");
}
$("stopBrush").onclick=clearBrush;
const flowPanel=$("flowPanel");
flowPanel.addEventListener("click",ev=>{
 const pen=ev.target.closest("[data-pen]");
 if(pen){
  stopPaste();cancelLinkMode();
  const same=pen.getAttribute("aria-pressed")==="true";
  clearBrush();if(same)return;
  flowBrush=penPrefs(pen.dataset.pen,pen.dataset.dir);pen.setAttribute("aria-pressed","true");
  brushHint("點選起點");
  $("stopBrush").hidden=false;
  board.classList.add("painting");board.focus({preventScroll:true});return;
 }
 const btn=ev.target.closest("[data-tone]");
 if(!btn)return;
 clearBrush();stopPaste();cancelLinkMode();
 const canvas=$("sysCanvas");
 const x=(canvas.scrollLeft+canvas.clientWidth*.5)/sysZoom-(btn.dataset.tone==="plain"?202:120);
 const y=(canvas.scrollTop+canvas.clientHeight*.5)/sysZoom-42;

 openCanvasNote(x,y,null);
 $("noteTone").value=btn.dataset.tone;setNoteFont("canvasNoteText",14);
 $("canvasNoteText").placeholder=btn.dataset.example;
});
function startLinkMode(id){
  clearBrush();
  stopPaste();
  linkFrom = String(id); pointer = null;
  $("linkHint").hidden = false;
  closeNodeMenu(); drawGraph();
}
function cancelLinkMode(){
  if(linkFrom == null && $("linkHint").hidden) return;
  linkFrom = null; pointer = null;
  $("linkHint").hidden = true;
  drawGraph();
}
function openEdgeEditor(){
  stopPaste();closeCanvasNote();
  const e = graph.edges[edgeMenuIndex]; if(!e) return;
  $("wireDash").value=wirePrefs(e).pattern;
  $("wireArrow").value=wirePrefs(e).arrow;
  $("wireEnds").textContent=(edgeEnd(e.a)?.name||e.a)+" → "+(edgeEnd(e.b)?.name||e.b);
  setNoteFont("edgeNote",noteFont(e));
  $("edgeNote").value = e.note || "";
  $("edgeEdit").hidden = false;
  $("edgeNote").focus();
  closeEdgeMenu();
}
function closeEdgeEditor(){ $("edgeEdit").hidden = true; }
function saveEdgeNote(){
  const e = graph.edges[edgeMenuIndex]; if(!e) return;
  e.fontSize=Number($("edgeNoteSize").value);
  e.pattern=$("wireDash").value;e.arrow=$("wireArrow").value;
  const v = $("edgeNote").value.trim();
  e.note = v.slice(0, EDGE_NOTE_MAX);   // 允許留空，不再有字數下限
  closeEdgeEditor(); drawGraph(); sysErr("");
}
function deleteEdge(){
  if(edgeMenuIndex < 0) return;
  graph.edges.splice(edgeMenuIndex, 1);drawGraph();
  closeEdgeMenu(); closeEdgeEditor(); drawGraph();
}
function fillSystem(item){
  // 內聯 DATA / localStorage 裏的體系也要過一遍兼容層：references/systems/*.json
  // 由 Python 側原樣內聯，格式偏舊時編輯器同樣會「備註卡空白、連線變少」。
  item = Object.assign({}, item, {canvas: fixCanvas(item.canvas,
    [].concat(item.core || [], item.support || [], item.counter || []))});
  $("sysName").value = item.name || "";
  $("sysCarrier").value = item.carrier || "";
  graph = {nodes:[], edges:[], notes: [], skills: [], terms: []};
  const saved = (item.canvas && Array.isArray(item.canvas.nodes))
    ? new Map(item.canvas.nodes.map(x=>[String(x.id), x])) : new Map();
  [...new Set([].concat(item.core||[], item.support||[], item.counter||[]).map(Number).filter(id=>Number.isInteger(id)&&id>0))].forEach((id,i) => {
    const v = saved.get(String(id)), p = v ? {x:Number(v.x)||0, y:Number(v.y)||0} : layout(i);
    graph.nodes.push({id:Number(id), x:p.x, y:p.y});
  });
  (item.chain_edges||[]).forEach(e => {
    if(!Array.isArray(e)||e.length!==2) return;
    const meta = (item.edge_meta||{})[e[0]+"-"+e[1]] || {};
    // 沒寫過備註的線就是沒備註，不再塞佔位文字（右鍵「編輯備註」才產生備註）
    graph.edges.push({a:Number(e[0]), b:Number(e[1]), type:meta.type||Object.keys(EDGE_TYPES)[0]||"resource",
      note: meta.note || ""});
  });
  // 技能卡 + 技能連線（技能 key 形如 s:精靈:sid，只在 canvas 裏存在）
  (item.canvas && Array.isArray(item.canvas.skills) ? item.canvas.skills : []).forEach(s => {
    if(!s || !s.pet) return;
    const sid = Number(s.sid) || 0;
    graph.skills.push({key: String(s.key || skillKeyOf(s.pet, {id: sid, n: s.name})),
      pet: Number(s.pet), sid, name: String(s.name || ""),
      x: Number(s.x) || 0, y: Number(s.y) || 0});
  });
  (item.canvas && Array.isArray(item.canvas.skill_links) ? item.canvas.skill_links : []).forEach(pair => {
    if(!Array.isArray(pair) || pair.length !== 2) return;
    graph.edges.push({a: pair[0], b: pair[1], type: Object.keys(EDGE_TYPES)[0]||"resource", note: ""});
  });
  (item.canvas && Array.isArray(item.canvas.term_links) ? item.canvas.term_links : []).forEach(pair => {
    if(!Array.isArray(pair) || pair.length !== 2) return;
    graph.edges.push({a:String(pair[0]), b:String(pair[1]),
      type:String(Object.keys(EDGE_TYPES)[0] || "resource"), note:""});
  });
  (item.canvas && Array.isArray(item.canvas.note_links) ? item.canvas.note_links : []).forEach(l => {
    if(!l || !l.a || !l.b) return;
    graph.edges.push({a:String(l.a), b:String(l.b),
      type:String(l.type || Object.keys(EDGE_TYPES)[0] || "resource"), note:String(l.note || "")});
  });
  const savedNotes = (item.canvas && Array.isArray(item.canvas.notes)) ? item.canvas.notes : [];
  graph.notes = savedNotes.map((n,i) => ({id:String(n.id || ("n"+i)),
    x:Number(n.x)||0, y:Number(n.y)||0, text:String(n.text||"").slice(0, NOTE_TEXT_MAX)}));
  // 專屬名詞卡（2026-11-30）：只做註解，不參與連線，存 canvas.terms
  graph.terms = ((item.canvas && Array.isArray(item.canvas.terms)) ? item.canvas.terms : [])
    .map(r => ({t: String((r && r.t) || ""), x: Number(r && r.x) || 0, y: Number(r && r.y) || 0}))
    .filter(r => r.t);
  // 連線顏色：canvas.edge_colors 以兩端排序 key 存，精靈/技能卡/備註文本三類邊共用
  // 連線備註：技能卡／備註文本的邊從 canvas.link_notes 讀回（舊文件回落到 note_links.note）
  const savedLinkNotes = (item.canvas && item.canvas.link_notes) || {};
  graph.edges.forEach(e => {
    if(String(e.note || "").trim()) return;
    const t = String(savedLinkNotes[edgeKeyOf(e.a, e.b)] || "").trim();
    if(t) e.note = t;
  });
  for(const e of graph.edges) Object.assign(e,wirePrefs(item.canvas?.wire_styles?.[edgeKeyOf(e.a,e.b)]));
  for(const n of graph.notes) Object.assign(n,boxPrefs(item.canvas?.note_sizes?.[n.id]));
  const savedColors = (item.canvas && item.canvas.edge_colors) || {};
  graph.edges.forEach(e => {
    const c = normColor(savedColors[edgeKeyOf(e.a, e.b)]);
    if(c) e.color = c;
  });
  drawGraph(); sysResults();
}
function sysData(){ return (DATA.systems||[]).find(s=>s.key===sysEditing||s.name===sysEditing) || null; }
function setSysMode(mode, key){
  $("sysSaved").hidden=true;
  clearBrush();
  stopPaste();closeAllMenus();closeEdgeEditor();closeCanvasNote();
  sysEditing = mode === "edit" ? String(key) : null;
  const editing = !!sysEditing;
  // 名稱能不能改由 editor_schema.json#system_edit.name_editable 決定（唯一來源，
  // 不在代碼裏寫死）。2026-12-06 用戶反饋「體系名稱無法簡單正常更改」：schema 原來是
  // false、代碼又直接 disabled，兩處一起鎖死。現在 schema 放開，名字就是體系的身份
  // （key 與文件名都跟着名字走），改名會連同本機文件一起搬，標題上寫清楚。
  const nameBox = $("sysName");
  nameBox.disabled = editing && !NAME_EDITABLE;
  nameBox.maxLength = SYS_NAME_MAX;         // 長度上限跟着 schema 走，不寫死 60
  nameBox.title = editing ? "改名會同步改體系文件與連線歸屬" : "";
  const item = editing ? sysData() : null;
  $("sysDelete").hidden = !editing;
  $("sysSave").textContent = editing ? "儲存體系改動" : "創建體系";
  sysErr("");
  selected=null; activeMove=null; historyStack=[]; currentFrame=null;


  if(editing){ if(item){
    fillSystem(item);
    refreshCanvasSkills([item],()=>{if(sysEditing===item.key&&$("sysModal").classList.contains("on"))drawGraph()});
  } }

  else fillSystem({});
  if(item?.key==="表阿克")requestAnimationFrame(()=>{sysZoomAuto=true;autoFitSysZoom()});
  renderSysList();
}
const sysNames=new Intl.Collator('zh-Hant-TW',{numeric:true});
let sysDirection=1;
const sysSize=s=>(s.core||[]).length+(s.support||[]).length;
const sysLines=s=>new Set([...(s.chain_edges||[]),...(s.canvas?.skill_links||[]),...(s.canvas?.term_links||[]),...(s.canvas?.note_links||[]).map(e=>[e.a,e.b])].map(p=>edgeKeyOf(...p))).size;
function orderSystems(d){
 sysDirection=d;$("sysDir").textContent=d===1?"↑":"↓";$("sysList").scrollTop=0;renderSysList();
}
$("sysSort").onchange=e=>orderSystems(["name","order"].includes(e.target.value)?1:-1);
$("sysDir").onclick=()=>orderSystems(-sysDirection);
function renderSysList(){
  const normalizeQuery = text => String(text).toLowerCase().replaceAll("姊","姐").replaceAll("猪","豬").replaceAll("重製版","重畫版");
  const q = normalizeQuery($("sysFilter").value.trim());
  const rows = (DATA.systems||[]).filter(s => !q || normalizeQuery([s.name,s.key,...(s.core||[]),...(s.support||[]),...(s.members||[]).map(m=>m.name)].join(" ")).includes(q));
  const count={size:sysSize,links:sysLines}[$("sysSort").value];
  if($("sysSort").value==="order"){if(sysDirection<0)rows.reverse()}else rows.sort((a,b)=>{const byName=sysNames.compare(a.name,b.name);return count?(count(a)-count(b))*sysDirection||byName:byName*sysDirection});
  $("sysList").innerHTML = rows.map(s =>
    `<div class="sitem${sysEditing&&s.key===sysEditing?" on":""}" data-key="${esc(s.key)}"><b>${esc(s.name)}</b>
      <div class="meta">成員 ${(s.core||[]).length+(s.support||[]).length} · 連線 ${sysLines(s)}</div></div>`).join("")
    || `<div class="empty" style="padding:6px">沒有匹配</div>`;
  peakRoot.querySelectorAll("#sysList .sitem").forEach(el => el.onclick = () => setSysMode("edit", el.getAttribute("data-key")));
}
const sysGuide = $("sysGuide");
const sysGuideKey = "seer7.peak.systemGuideSeen";
let sysGuideShown = false;
try { sysGuideShown = localStorage.getItem(sysGuideKey) === "1"; } catch {}
function showSystemGuide(){
  if(!sysGuide.open) sysGuide.showModal();
  sysGuideShown = true;
  try { localStorage.setItem(sysGuideKey, "1"); } catch {}
}
$("sysHelp").addEventListener("click", showSystemGuide);
sysGuide.addEventListener("keydown", e => e.stopPropagation());
sysGuide.addEventListener("click", e => {
  if(e.target !== sysGuide) return;
  const r = sysGuide.getBoundingClientRect();
  if(e.clientX < r.left || e.clientX > r.right || e.clientY < r.top || e.clientY > r.bottom) sysGuide.close();
});
function openSystemManager(mode, key){
  sysLoaded = 0; sysGrid.scrollTop = 0;
  $("sysQ").value = "";
  $("sysFilter").value = "";
  SYS_FILTER.attr.clear(); closeSysFilterPanel(); renderSysFilterBar();
  $("sysModal").classList.add("on");
  refreshDirCount(false);      // 標題後的「目錄 N 個」：有授權就直接讀磁盤
  linkFrom = null; pointer = null; drag = null; noteDrag = null;
  setSysMode(mode||"create", key);
  $("sysName").focus({preventScroll:true});
  if(!sysGuideShown) showSystemGuide();
}
function closeSystemManager(){
  clearBrush();
  stopPaste();
  $("sysModal").classList.remove("on");
  closeSysFilterPanel();
  // 關窗時清掉待觸發的節流重繪，避免在隱藏畫布上白跑一次
  if(edgesTimer){ clearTimeout(edgesTimer); edgesTimer = 0; }
  cancelLinkMode(); closeNodeMenu(); closeEdgeMenu(); closeEdgeEditor(); closeEdgeColor();
  closeCanvasNote(); closeNoteMenu();
}
function sysValues(){
  const ids = graph.nodes.map(n=>Number(n.id));
  const lim = SYS_CFG.limits || {};
  const today = new Date().toISOString().slice(0,10);
  // 精靈↔精靈的邊仍走 chain_edges/edge_meta（校驗腳本按精靈 id 檢查）；
  // 涉及技能卡的邊另存 canvas.skill_links，涉及備註文本的邊另存 canvas.note_links，
  // 兩類都不能進 chain_edges，否則校驗腳本會把字符串 key 當精靈 id 報錯。
  const noteEdges = graph.edges.filter(e => isNoteKey(e.a) || isNoteKey(e.b));
  const termEdges = graph.edges.filter(e => !isNoteKey(e.a)&&!isNoteKey(e.b)&&(isTermKey(e.a) || isTermKey(e.b)));
  const petEdges = graph.edges.filter(e => !isNoteKey(e.a) && !isNoteKey(e.b) && !isTermKey(e.a) && !isTermKey(e.b)
    && !isSkillKey(e.a) && !isSkillKey(e.b));
  const skillEdges = graph.edges.filter(e => !isNoteKey(e.a) && !isNoteKey(e.b) && !isTermKey(e.a) && !isTermKey(e.b)
    && (isSkillKey(e.a) || isSkillKey(e.b)));
  const pairs = petEdges.map(e=>[Number(e.a), Number(e.b)]);
  const edgeColors = {};
  graph.edges.forEach(e => {
    const c = normColor(e.color);
    if(c) edgeColors[edgeKeyOf(e.a, e.b)] = c;
  });
  // 技能卡／備註文本這兩類邊的備註不能寫進 edge_meta（那裏的鍵必須是精靈 id），
  // 以前只存了連線兩端，備註儲存後就丟了——統一放 canvas.link_notes。
  const linkNotes = {};
  [...skillEdges, ...noteEdges, ...termEdges].forEach(e => {
    const t = String(e.note || "").trim();
    if(t) linkNotes[edgeKeyOf(e.a, e.b)] = t;
  });
  const meta = {};
  petEdges.forEach(e=>{
    meta[Number(e.a)+"-"+Number(e.b)] = {type:e.type, note:String(e.note||"").trim()};
  });
  const canvasOut = {
    nodes: graph.nodes.map(n=>({id:Number(n.id), x:Math.round(n.x), y:Math.round(n.y)})),
    notes: (graph.notes||[]).map(n=>({id:String(n.id), x:Math.round(Number(n.x)||0),
      y:Math.round(Number(n.y)||0), text:String(n.text||"").slice(0, NOTE_TEXT_MAX)})),
    skills: (graph.skills||[]).map(s=>({key:String(s.key), pet:Number(s.pet), sid:Number(s.sid)||0,
      name:String(s.name||""), x:Math.round(Number(s.x)||0), y:Math.round(Number(s.y)||0)})),
    skill_links: skillEdges.map(e=>[String(e.a), String(e.b)]),
    terms: (graph.terms||[]).map(r=>({t:String(r.t), x:Math.round(Number(r.x)||0), y:Math.round(Number(r.y)||0)})),
    term_links: termEdges.map(e=>[String(e.a), String(e.b)]),
    note_links: noteEdges.map(e=>({a:String(e.a), b:String(e.b),
      type:String(e.type||""), note:String(e.note||"").trim()}))
  };
  canvasOut.wire_styles=Object.fromEntries(graph.edges.filter(e=>e.boxW||e.fontSize!=null||e.pattern&&e.pattern!=="auto"||e.arrow&&e.arrow!=="none").map(e=>[edgeKeyOf(e.a,e.b),wirePrefs(e)]));
  canvasOut.note_sizes=Object.fromEntries(graph.notes.filter(n=>n.tone||n.boxW||n.fontSize!=null).map(n=>[n.id,boxPrefs(n)]));
  if(Object.keys(edgeColors).length) canvasOut.edge_colors = edgeColors;
  if(Object.keys(linkNotes).length) canvasOut.link_notes = linkNotes;
  return {
    name: $("sysName").value.trim(),
    kind: (SYS_CFG.defaults||{}).kind || "同隊聯動",   // 類型不再由 UI 選擇，取註冊表預設值
    core: ids.slice(0, lim.core_max||6),
    support: ids.slice(lim.core_max||6, (lim.core_max||6)+(lim.support_max||8)),
    counter: ids.slice((lim.core_max||6)+(lim.support_max||8)),
    canvas: canvasOut,
    chain_edges: pairs, edge_meta: meta,
    carrier: $("sysCarrier").value.trim(),
    status:"", aliases:[],
  };
}
function edgeNotesValid(){
  // 2026-11-09：備註不設下限，只保留上限保護。
  for(const e of graph.edges){
    if(String(e.note||"").trim().length > EDGE_NOTE_MAX) return false;
  }
  return true;
}
function syncEdgesFor(key, name, payload){
  const pairs = payload.chain_edges || [];
  // 每個體系分別保存自己的連線與備註。
  const seen = new Set();
  for(const [a,b] of pairs){
    const pair = edgeKeyOf(a,b);
    if(seen.has(pair)) throw new Error("本體系已有相同連線：" + a + "-" + b);
    seen.add(pair);
  }
  const meta = payload.edge_meta || {};
  edgeState = curEdges().filter(e => String(e.system_key) !== String(key)).concat(pairs.map(p => {
    const m = meta[p[0]+"-"+p[1]] || {};
    return {system_key:key, system_name:name, a:Number(p[0]), b:Number(p[1]),
      type:m.type || Object.keys(EDGE_TYPES)[0] || "resource", note:m.note || ""};
  }));
  saveEdges();
}
/* 體系改名：把「舊 key」整體搬成「新名字」。
   體系的身份就是名字——key、references/systems 裏的文件名、連線上的 system_key
   全都從名字來。只改顯示名會留下「舊名.json 裏裝着新名」的怪文件，下次掃目錄
   就變成兩個體系；所以這裏登記、連線、本機文件三處一起搬（2026-12-06）。

   庫內體系（BASE_SYSTEMS 裏的）沒法直接改 key：applySystemState 的 overwrite 補丁
   按 key 匹配，改了 key 就匹配不上。做法是「舊 key 標記刪除 + 新 key 整條新建」，
   新條目是當前這一條的完整克隆，一個字段都不丟。 */
function renameSystemInState(oldKey, newName){
  const oldK = String(oldKey), newK = String(newName);
  const cur = (DATA.systems || []).find(s => String(s.key) === oldK);
  if(!cur) return null;
  const item = JSON.parse(JSON.stringify(cur));
  const oldName = String(cur.name || oldK);
  item.key = newK; item.name = newK;
  // 章節首行通常以體系名開頭（「XX體系（2026-11-13 用戶口徑錄入）」），跟着改
  if(typeof item.section === "string" && item.section.indexOf(oldName) === 0)
    item.section = newK + item.section.slice(oldName.length);
  const st = systemState;
  st.overwrite = (st.overwrite || []).filter(x => String(x.key) !== oldK);
  if(st.edits){ delete st.edits[oldK]; delete st.edits[newK]; }
  const i = (st.create || []).findIndex(x => String(x.key) === oldK);
  if(i >= 0) st.create.splice(i, 1);
  else st.delete = [...new Set([...(st.delete || []), oldK])];
  // 新名字如果正好是「以前刪掉過的體系」，必須從刪除名單裏放出來，否則存了也不顯示
  st.delete = (st.delete || []).filter(k => String(k) !== newK);
  st.create = (st.create || []).filter(x => String(x.key) !== newK).concat([item]);
  // 連線歸屬：system_key / system_name 一起搬，別讓舊名字的線留在新體系外
  edgeState = curEdges().map(e => String(e.system_key) === oldK
    ? Object.assign({}, e, {system_key: newK, system_name: newK}) : e);
  saveEdges();
  return item;
}
function notifySystemSaved(){
  const el=$("sysSaved");
  el.hidden=false;
  clearTimeout(el._timer);
  el._timer=setTimeout(()=>{el.hidden=true},1800);
}
function saveSystem(){
  $("sysSaved").hidden=true;
  const data = sysValues();
  if(!String(data.name || "").trim()){ sysErr("體系名稱不能為空"); return; }
  if(!data.core.length){ sysErr("畫布還沒有精靈：從左側拖一隻進來"); return; }
  if(!edgeNotesValid()){ sysErr("連線備註最多 "+EDGE_NOTE_MAX+" 字（右鍵線可改）"); return; }

  if(sysEditing){
    const item = sysData(); if(!item) return;
    const oldKey = String(item.key);
    const newName = String(data.name || "").trim();
    if(!newName){ sysErr("體系名稱不能為空"); return; }
    const renaming = newName !== String(item.name || oldKey);
    if(renaming && (DATA.systems || []).some(s => s !== item &&
        (String(s.key) === newName || String(s.name) === newName))){
      sysErr("已有同名體系：" + newName); return;
    }
    const key = renaming ? newName : oldKey;
    try{
      if(renaming) renameSystemInState(oldKey, newName);
      syncEdgesFor(key, newName, data);
    }
    catch(e){ sysErr(e.message); return; }
    const patch = Object.assign({}, data, {key: key});
    delete patch.name; delete patch.kind;      // 名稱走上面的改名分支；類型 UI 已移除
    const local = (systemState.create||[]).find(x => String(x.key) === key);
    if(local){
      Object.assign(local, patch);
    }else{
      systemState.overwrite = (systemState.overwrite||[]).filter(x => String(x.key) !== key).concat([patch]);
      delete (systemState.edits||{})[key];
    }
    sysEditing = key;                     // 改名後繼續編輯的是新 key
    if(!saveSystems())return; applySystemState(); renderAll(); renderSysList(); sysErr(""); notifySystemSaved();
    const saved = (DATA.systems || []).find(x => String(x.key) === key);
    if(saved) desktopSaveSystem(saved);
    // 舊文件必須清掉：否則本機體系庫裏「舊名.json + 新名.json」兩個文件並存，
    // 下次啟動會被當成兩個體系補回頁面。兩個名字歸一化後同名時不能刪（那會刪掉剛寫的）。
    if(renaming && safeFileName(oldKey) !== safeFileName(key)) desktopDeleteSystem(oldKey);
    return;
  }

  if(!data.name){ sysErr("先填一個名稱即可（不必以「體系」結尾，字數不限）"); return; }
  if((DATA.systems||[]).some(s=>String(s.key)===data.name || String(s.name)===data.name)){
    sysErr("已有同名體系：" + data.name); return;
  }
  try{ syncEdgesFor(data.name, data.name, data); }
  catch(e){ sysErr(e.message); return; }
  const item = Object.assign({}, data, {
    key: data.name,
    section: data.name + "：" + (data.carrier || "前端圖形化新建，正文待補"),
    alternatives:{}, warning_edges:[], external:[],
    origin:"view_edit", created_at: new Date().toISOString().slice(0,10),
  });
  // 名字若正好是「以前刪掉的體系」，要從刪除名單裏放出來：
  // desktopPersistMissing 會跳過 deleted 裏的 key，不放出來就落不了盤。
  systemState.delete = (systemState.delete||[]).filter(k => String(k) !== String(item.key));
  systemState.create = (systemState.create||[]).filter(x=>String(x.key)!==String(item.key)).concat([item]);
  if(!saveSystems())return;
  applySystemState(); renderAll(); setSysMode("edit",item.key); actionHint("已儲存體系");
  const saved = (DATA.systems || []).find(x => String(x.key) === String(item.key));
  if(saved) desktopSaveSystem(saved);
}
function deleteSystem(){
  const item = sysData(); if(!item) return;
  if(!confirm("刪除體系「" + item.name + "」？導出補丁並落庫後會同時移除體系登記與 SKILL 速查行；--clear 可恢復。")) return;
  const key = String(item.key);
  const idx = (systemState.create||[]).findIndex(x => String(x.key) === key);
  if(idx >= 0) systemState.create.splice(idx, 1);
  else systemState.delete = [...new Set([...(systemState.delete||[]), key])];
  systemState.overwrite = (systemState.overwrite||[]).filter(x => String(x.key) !== key);
  delete (systemState.edits||{})[key];
  edgeState = curEdges().filter(e => String(e.system_key) !== key);
  saveEdges(); if(!saveSystems())return; applySystemState(); renderAll(); setSysMode("new");
  desktopDeleteSystem(key);
}

/* ---------- export / import ---------- */
/* ---------- 一鍵拉取：SeerAPI 分頁接口（CORS 全開），全量只入庫不入列表 ---------- */
/* 拉取參數集中在這一個對象裏：分頁大小、併發、收錄下限、重試與圖片尺寸。
   以後要接新的圖鑑區間或調速率，只改這裏，不要把數字散回各個函數。 */
const PULL_CFG = {
  pageSize: 200,        // pet / soulmark 分頁接口的單頁條數
  metaPageSize: 200,    // 屬性組合表單頁條數
  catPageSize: 50,      // 技能分類單頁條數
  maxPages: 400,        // 分頁守衛：防禦 next 死循環
  idMin: 2987,          // 項目收錄下限（1–2986 為遠古精靈）
  retries: 2,           // apiJSON 失敗重試次數（不含首次）
  retryDelayMs: 320,    // 第 n 次重試等待 n × 該值
  pageDelayMs: 90,      // 分頁之間的禮貌間隔
  catDelayMs: 60,       // 技能分類逐條回退時的間隔
  skillWorkers: 4,      // hydrateSkills 每批併發請求數
  skillDelayMs: 60,     // hydrateSkills 每批之間的間隔
  apiTimeoutMs: 20000,   // 單次 API 請求上限，避免接口掛起把整個拉取卡死
  imgTimeoutMs: 8000,    // 單張圖單個鏡像的上限，CDN 掛起時快速換源
  imgWorkers: 4,        // 圖像下載併發
  headMax: 200, bodyMax: 340,      // 頭像／立繪縮放後最長邊
  headQuality: 0.8, bodyQuality: 0.78,  // WebP 質量
};
const PULL_KEY = EDIT_KEY + "_pulled";
let pullPartial = null;   // 分頁中途失敗時記錄 {path,page,got,error}，用於提示“資料不完整”
const SEER_API = "https://api.seerapi.com/v1";
const SEER_H5 = "https://seerh5.61.com/resource/assets/";
/* 2026-11-18 用戶口徑：頂部「精選拉取」按鈕改為「備註」開關，精選拉取入口下線，
   舊資料文件已刪除。 */
const TYPE_MAP = new Map(), TYPE_CAT = new Map(), SOUL_MAP = new Map();
let pullBusy = false;
let pullCache = (() => {
  const v = loadJSON(PULL_KEY);
  return v && typeof v === "object" && !Array.isArray(v) ? v : {};
})();
/* 2026-11-20：「每次拉取都要拉到最新」。內聯 DATA.media 是構建期快照，SeerAPI 後來給
   同一隻精靈追加的魂印（id 更大的那條）不在裏面。這裏存一層覆蓋：鍵＝精靈 id，
   值＝{sid, soul}；applyLibraryAdds() 重建節點時寫進 soul_mark，編輯器補丁仍然優先。*/
const RAW_SOUL_KEY = EDIT_KEY + "_raw";
let rawSoul = (() => {
  const v = loadJSON(RAW_SOUL_KEY);
  return v && typeof v === "object" && !Array.isArray(v) ? v : {};
})();
function saveRawSoul(){ saveJSON(RAW_SOUL_KEY, Object.keys(rawSoul).length ? rawSoul : null); }
function refreshRawSoul(rows){
  const inData = new Set(BASE_NODES.map(n => String(n.id)));
  let changed = 0;
  rows.forEach(r => {
    const key = String(r.id);
    // 只覆蓋資料層已有的精靈；庫行（1977 隻）本身已被 mergePulled 就地更新。
    if(!inData.has(key) || !r.soul) return;
    // 版本列表一起存：只有文本的 soul_mark 撐不起「強化切換」，節點重建後仍要靠這裏
    // 把拉到的全部版本帶進 soulVersionsOf。
    let versions = (Array.isArray(r.soulmarks) ? r.soulmarks : [])
      .map(x => ({id: Number(x && x.id), text: String((x && x.text) || "")}))
      .filter(x => Number.isFinite(x.id) && x.text);
    const prev = rawSoul[key];
    if(prev && Array.isArray(prev.versions) && prev.versions.length){
      // 與上一輪合併：SeerAPI 某次只回一條時，別把已拿到的老版沖掉。
      const map = new Map(prev.versions.map(x => [Number(x.id), x]));
      versions.forEach(x => { if(!map.has(x.id)) map.set(x.id, x); });
      versions = [...map.values()].sort((a, b) => a.id - b.id);
    }
    // 單版本不必存表：soul_mark 已經夠用，存了只會把 localStorage 撐大。
    if(versions.length < 2) versions = [];
    const sameVersions = (versions.length === 0 && !(prev && prev.versions && prev.versions.length))
      || (prev && Array.isArray(prev.versions)
          && prev.versions.length === versions.length
          && versions.every((x, i) => Number(prev.versions[i] && prev.versions[i].id) === x.id
                                   && String(prev.versions[i].text) === x.text));
    const sameText = prev && String(prev.sid) === String(r.soul_id) && prev.soul === r.soul && sameVersions;
    if(sameText) return;
    rawSoul[key] = {sid: r.soul_id == null ? null : Number(r.soul_id), soul: String(r.soul), versions};
    changed++;
  });
  if(changed){ saveRawSoul(); soulCacheInvalidate(); }
  return changed;
}
const sleep = ms => new Promise(r => setTimeout(r, ms));
function pullBtn(btn, text, busy){
  if(!btn) return;
  if(!btn.dataset.label) btn.dataset.label = btn.textContent;
  btn.disabled = !!busy;
  btn.textContent = busy ? text : btn.dataset.label;
}
/* ---------- 圖像：拉取時一併下載，緩存在 IndexedDB（file:// 也可用） ---------- */
const IMG_DB = "seer_peak_img_defaults_1217", IMG_STORE = "img";
let imgDB = null;
function imgDBOpen(){
  return new Promise(res => {
    if(!window.indexedDB) return res(null);
    let req = null;
    try{ req = indexedDB.open(IMG_DB, 1); }catch(e){ return res(null); }
    req.onupgradeneeded = () => {
      const db = req.result;
      if(!db.objectStoreNames.contains(IMG_STORE)) db.createObjectStore(IMG_STORE);
    };
    req.onsuccess = () => res(req.result);
    req.onerror = () => res(null);
  });
}
async function imgCachePut(key, blob){
  if(!imgDB) imgDB = await imgDBOpen();
  if(!imgDB) return false;
  return new Promise(res => {
    try{
      const t = imgDB.transaction(IMG_STORE, "readwrite");
      t.objectStore(IMG_STORE).put(blob, key);
      t.oncomplete = () => {
        const old = IMG_URLS.get(key);
        if(old){ try{ URL.revokeObjectURL(old); }catch(e){} }
        IMG_URLS.set(key, URL.createObjectURL(blob));
        res(true);
      };
      t.onerror = () => res(false);
    }catch(e){ res(false); }
  });
}
async function imgCacheLoad(){
  imgDB = await imgDBOpen();
  if(!imgDB) return;
  // 單事務遊標遍歷：原來每個 key 開一次事務，幾千張圖要排幾千次隊。
  const pairs = await new Promise(res => {
    const out = [];
    try{
      const t = imgDB.transaction(IMG_STORE, "readonly");
      const q = t.objectStore(IMG_STORE).openCursor();
      q.onsuccess = () => {
        const c = q.result;
        if(!c) return res(out);
        out.push([String(c.key), c.value]);
        c.continue();
      };
      q.onerror = () => res(out);
    }catch(e){ res(out); }
  });
  if(!pairs.length) return;
  for(const pair of pairs){
    if(!pair[1]) continue;
    const old = IMG_URLS.get(pair[0]);
    if(old){ try{ URL.revokeObjectURL(old); }catch(e){} }
    IMG_URLS.set(pair[0], URL.createObjectURL(pair[1]));
  }
  renderAll();
}
function shrinkImage(blob, max, q){
  return new Promise(res => {
    if(!window.createImageBitmap) return res(null);
    createImageBitmap(blob).then(bmp => {
      const scale = Math.min(1, max / Math.max(bmp.width, bmp.height));
      const w = Math.max(1, Math.round(bmp.width * scale)), h = Math.max(1, Math.round(bmp.height * scale));
      const c = document.createElement("canvas"); c.width = w; c.height = h;
      c.getContext("2d").drawImage(bmp, 0, 0, w, h);
      c.toBlob(b => res(b), "image/webp", q);
    }).catch(() => res(null));
  });
}
function pullPetImage(kind, id){
  return (async () => {
    const key = kind + ":" + Number(id);
    if(IMG_URLS.has(key)) return true;
    // H5 不帶 CORS 頭，瀏覽器 fetch 會被攔；只走帶 CORS 的鏡像。
    const urls = petImgChain(kind, id).filter(u => !u.includes("seerh5.61.com"));
    for(const u of urls){
      try{
        const r = await fetchWithTimeout(u, {mode: "cors"}, PULL_CFG.imgTimeoutMs);
        if(!r.ok) continue;
        const blob = await r.blob();
        if(!blob || !blob.size) continue;
        const small = await shrinkImage(blob,
          kind === "head" ? PULL_CFG.headMax : PULL_CFG.bodyMax,
          kind === "head" ? PULL_CFG.headQuality : PULL_CFG.bodyQuality);
        await imgCachePut(key, small || blob);
        if(String(state.sel) === String(id)) renderHero();
        return true;
      }catch(e){}
    }
    return false;
  })();
}
function hasLocalImage(id){
  // 立繪是本地圖的主體；有本地立繪就認為這隻已經離線齊了。
  const l = LIB_MAP.get(Number(id)) || {};
  return String(l.portrait || "").includes("/assets/seerapi/");
}
async function pullImages(ids, btn, label){
  const need = [...new Set(ids.map(Number).filter(Number.isFinite))].filter(id => !hasLocalImage(id));
  if(!need.length) return 0;
  let done = 0, ok = 0;
  const queue = need.slice();
  const worker = async () => {
    while(queue.length){
      const id = queue.shift();
      done++;
      pullBtn(btn, `${label} ${done}/${need.length}`, true);
      const a = await pullPetImage("head", id);
      const b = await pullPetImage("body", id);
      if(a || b) ok++;
    }
  };
  await Promise.all(Array.from({length: Math.min(PULL_CFG.imgWorkers, need.length)}, worker));
  if($("libModal").classList.contains("on")) renderLibraryResults();
  return ok;
}
/* fetch 沒有超時：CDN/接口一旦掛起，拉取會永遠停在「圖像 x/y」。統一包一層
   AbortController，超時按失敗處理，調用方可以換下一個源或重試。 */
async function fetchWithTimeout(url, opts, ms){
  const ctl = typeof AbortController === "function" ? new AbortController() : null;
  let timer = null;
  if(ctl) timer = setTimeout(() => { try{ ctl.abort(); }catch(e){} }, Math.max(1000, ms || 8000));
  const init = Object.assign({}, opts || {});
  if(ctl) init.signal = ctl.signal;
  try{
    return await peakContext.peakRequest(url, init);
  }finally{
    if(timer) clearTimeout(timer);
  }
}
async function apiJSON(url, tries = PULL_CFG.retries){ return peakContext.peakLocal(url);
  let last;
  for(let i = 0; i <= tries; i++){
    try{
      // 拉取必須繞過 HTTP 緩存：接口/CDN 一旦回舊快照，用戶看到的就是「拉取沒更新」。
      // 只用 cache:"no-store"；手寫 Cache-Control/Pragma 會觸發 CORS 預檢，接口不放行會整輪失敗。
      const r = await fetchWithTimeout(url, {headers: {"Accept": "application/json"},
                                            cache: "no-store"},
                                      PULL_CFG.apiTimeoutMs);
      if(!r.ok){
        const err = new Error("HTTP " + r.status);
        // 4xx 是請求本身的問題（404／403），重試無意義，直接交給調用方。
        if(r.status >= 400 && r.status < 500) err.noRetry = true;
        throw err;
      }
      return await r.json();
    }catch(e){
      last = e;
      if(e && e.noRetry) throw e;
      await sleep(PULL_CFG.retryDelayMs * (i + 1));
    }
  }
  throw last;
}
/* 兼容三種格式：整包數組 / 分頁 {results,next,count} / 單對象 */
async function seerPages(path, onProgress){
  let url = path.startsWith("http") ? path : SEER_API + "/" + path;
  const out = [];
  let guard = 0;
  while(url && guard++ < PULL_CFG.maxPages){
    let d;
    try{
      d = await apiJSON(url);
    }catch(e){
      // 單頁失敗不再把整輪拉取炸掉：已取到的部分照常合併，但要明確告訴用戶不完整，
      // 否則看起來就是「點了拉取什麼都沒更新」。
      pullPartial = {path, page: guard, got: out.length, error: String((e && e.message) || e)};
      break;
    }
    if(Array.isArray(d)){ out.push(...d); break; }
    const rows = d.results || d.data || d.items;
    if(!Array.isArray(rows)){
      if(d && d.id != null) out.push(d);
      break;
    }
    out.push(...rows);
    onProgress && onProgress(out.length, Number(d.count) || out.length, guard);
    // next 一般是絕對 URL；兼容相對路徑，避免拼到 file:// 上。
    let next = null;
    if(d.next){ try{ next = new URL(d.next, url).href; }catch(e){ next = d.next; } }
    url = next;
    if(url) await sleep(PULL_CFG.pageDelayMs);
  }
  return out;
}
function cleanRemote(text){
  return String(text || "")
    .replace(/\[sprite[^\]]*\]/g, "")
    .replace(/\[color=[^\]]*\]|\[\/color\]/g, "")
    .replace(/\[[a-z][a-z0-9_=# /-]*\]/gi, "")   // 其餘 Unity 單標籤（[indent]/[i] 等）
    .replace(/<br\s*\/?>/gi, "\n")
    .replace(/[{}]/g, "")
    .replace(/\|/g, "\n")
    .replace(/\u3000/g, " ")
    .trim();
}
function effectList(raw){
  if(Array.isArray(raw)) return raw;
  return raw && typeof raw === "object" ? [raw] : [];
}
function normalizeSkill(sk, ref){
  const eff = [];
  effectList(sk.skill_effect).forEach(x => x && x.info && eff.push(cleanRemote(x.info)));
  effectList(sk.hide_effect).forEach(x => x && x.info && eff.push(cleanRemote(x.info)));
  return {
    n: String(sk.name || ""), p: sk.power, pp: sk.max_pp, pr: sk.priority,
    cat: TYPE_CAT.get(Number(sk.category && sk.category.id)) || "",
    t: TYPE_MAP.get(Number(sk.type && sk.type.id)) || "",
    e: eff.join("；").slice(0, 300), d: cleanRemote(sk.info).slice(0, 120),
    f: Number(!!(ref && ref.is_fifth)), a: Number(!!(ref && ref.is_advanced)),
    sp: Number(!!(ref && ref.is_special)), lv: ref && ref.learning_level,
  };
}
async function loadPullMeta(btn){
  if(!TYPE_MAP.size){
    // 列表預設只有 {id,url}，必須 expand=true 才帶屬性名。
    const rows = await seerPages("element_type_combination?limit=" + PULL_CFG.metaPageSize + "&expand=true");
    rows.forEach(x => TYPE_MAP.set(Number(x.id), String(x.name || "").replace(/\s+/g, "")));
  }
  if(!TYPE_CAT.size){
    const rows = await seerPages("skill_category?limit=" + PULL_CFG.catPageSize);
    for(const x of rows){
      if(x.name){ TYPE_CAT.set(Number(x.id), String(x.name)); continue; }
      try{
        const d = await apiJSON(`${SEER_API}/skill_category/${x.id}`);
        TYPE_CAT.set(Number(x.id), String(d.name || ""));
      }catch(e){}
      await sleep(PULL_CFG.catDelayMs);
    }
  }
}
/* 每次拉取都重建魂印索引：以前 `if(SOUL_MAP.size) return` 讓同一次會話裏的第二次
   拉取沿用舊文本，遊戲改了魂印也看不到（2026-11-20 修）。force=true 時清表重拉。 */
async function loadPullSouls(btn, force){
  if(SOUL_MAP.size && !force) return;
  if(force) SOUL_MAP.clear();
  const rows = await seerPages("soulmark?limit=" + PULL_CFG.pageSize + "&expand=true",
    (n, total, page) => pullBtn(btn, `魂印 ${page}/${Math.ceil(total / PULL_CFG.pageSize)}`, true));
  // desc 是純文本；desc_formatting_adjustment／analyze_desc 帶 [sprite]/[color] 標記，
  // 只在沒有 desc 時兜底，避免清洗後分條結構丟失。
  rows.forEach(x => SOUL_MAP.set(Number(x.id),
    cleanRemote(x.desc || x.desc_formatting_adjustment || x.analyze_desc || "")));
}
/* 同一隻精靈會掛多條魂印：老版在前、新版在後（SeerAPI 的 soulmark id 遞增）。
   petRow 保留全部有文本的版本，預設由 soulOf 取最新，右欄可切老版。 */
function petRow(pet){
  const tid = pet.type && (typeof pet.type === "object" ? pet.type.id : pet.type);
  const refs = Array.isArray(pet.soulmark) ? pet.soulmark : (pet.soulmark ? [pet.soulmark] : []);
  const versions = [];
  refs.forEach(ref => {
    const sid = Number(ref && ref.id);
    const text = SOUL_MAP.get(sid);
    if(Number.isFinite(sid) && text) versions.push({id: sid, text});
  });
  versions.sort((a, b) => a.id - b.id);
  const best = versions.length ? versions[versions.length - 1] : null;
  return {
    id: Number(pet.id), name: String(pet.name || ""),
    attr: TYPE_MAP.get(Number(tid)) || "—", soul: best ? best.text : "",
    soul_id: best ? best.id : null,
    soulmarks: versions,   // 保留全部版本，老/新切換和後續合併都不丟舊版
    avatar: SEER_H5 + "pet/head/" + pet.id + ".png",
    portrait: SEER_H5 + "fightResource/pet/" + pet.id + ".png",
    skills: [],
  };
}
function mergePulled(rows){
  let added = 0;
  rows.forEach(r => {
    if(!r || !Number.isFinite(Number(r.id)) || !r.name) return;
    const id = Number(r.id), old = LIB_MAP.get(id);
    if(old){
      const skills = (old.skills && old.skills.length) ? old.skills : (r.skills || []);
      const localAv = !!(old.avatar && old.avatar.includes("/assets/seerapi/"));
      const localPo = !!(old.portrait && old.portrait.includes("/assets/seerapi/"));
      const patch = {};
      Object.entries(r).forEach(([k, v]) => {
        if(v !== "" && v !== "—" && v != null) patch[k] = v;
      });
      // 本地圖（隨包發佈的 1977 隻）比 H5 遠程圖穩定，拉取時不要被換回遠程地址。
      if(localAv) delete patch.avatar;
      if(localPo) delete patch.portrait;
      patch.skills = skills;
      // 魂印版本只許變多、不許變少：某次接口只回當前版（或 SOUL_MAP 缺文本）時，
      // 直接 Object.assign 會把庫裏的老版沖掉，強化切換也就跟着消失。
      if(Array.isArray(patch.soulmarks) && Array.isArray(old.soulmarks) && old.soulmarks.length){
        const map = new Map(old.soulmarks.map(x => [Number(x.id), x]));
        patch.soulmarks.forEach(x => {
          const prev = map.get(Number(x.id));
          map.set(Number(x.id), prev ? Object.assign({}, prev, x) : x);
        });
        patch.soulmarks = [...map.values()].sort((a, b) => Number(a.id) - Number(b.id));
      }
      if(Array.isArray(patch.soulmarks) && !patch.soulmarks.length) delete patch.soulmarks;
      Object.assign(old, patch);
      soulCacheInvalidate();          // 庫行就地改了，節點上的魂印緩存必須失效
    }else{
      LIBRARY.push(r); LIB_MAP.set(id, r); added++;
    }
  });
  return added;
}
function persistPulled(rows){
  rows.forEach(r => { if(r && Number.isFinite(Number(r.id))) pullCache[r.id] = r; });
  try{
    localStorage.setItem(PULL_KEY, JSON.stringify(pullCache));
    return;
  }catch(e){ /* 配額不足：全量只緩存 HTML 庫裏沒有的新行 */ }
  const slim = {};
  Object.entries(pullCache).forEach(([k, v]) => { if(!PULL_BASE_IDS.has(Number(k))) slim[k] = v; });
  pullCache = slim;
  try{ localStorage.setItem(PULL_KEY, JSON.stringify(slim)); }catch(e){}
}
function loadPulledCache(){
  Object.values(pullCache).forEach(r => mergePulled([r]));
}
/* 全量只拉名單+魂印；真正添加某隻時再按需補它的技能，避免一次拉 2.7 萬條技能。 */
const skillRequests=new Map();
function hydrateSkills(id){
  const k=String(id);
  if(!skillRequests.has(k))skillRequests.set(k,loadAtlasSkills(id));
  return skillRequests.get(k);
}
function refreshCanvasSkills(systems,refresh){
  const ids=[...new Set(systems.flatMap(s=>(s.canvas?.skills||[]).map(sk=>String(sk.pet))))].filter(k=>!skillRequests.get(k)?.ready);
  if(ids.length)Promise.all(ids.map(hydrateSkills)).then(()=>{for(const id of ids)skillRequests.get(id).ready=true;refresh()});
}
async function loadAtlasSkills(id){
  const got=await peakContext.readPeakPet(id);
  if(!got){
    if(String(state.sel)===String(id))renderHero();
    return;
  }
  const row=LIB_MAP.get(Number(id));
  const media=DATA.media.spirits[id];
  const node=nodeOf(String(id));
  // Match saved key skills by ID when the display name changed.
  const currentNames=new Map(got.skills.map(sk=>[Number(sk.id),sk.n]));
  const aliases=new Map();
  for(const sk of [...(media?.skills||[]),...(row?.skills||[])]){
    const name=currentNames.get(Number(sk.id));
    if(name && sk.n!==name)aliases.set(sk.n,name);
  }
  skillAliases.set(String(id),aliases);
  if(row){Object.assign(row,got);row.soul=got.soulmarks.at(-1)?.text||''}
  if(media){media.skills=got.skills;media.soul=got.soulmarks}
  if(node){node.soul_r=got.soulmarks;node.soul_mark=row?.soul||''}
  const base=BASE_NODES.find(x=>String(x.id)===String(id));
  if(base){base.soul_r=got.soulmarks;base.soul_mark=row?.soul||''}
  soulCacheInvalidate();
  if(String(state.sel)===String(id))renderHero();
}


/* ---------- bind ---------- */
const qInput = $("q"), qClear = $("qClear");
function syncQClear(){ qClear.hidden = !qInput.value; }
let composing = false;
qInput.addEventListener("input", e => {
  if(e.isComposing || composing) return;   // 中文輸入法組字期間不重排當前名單
  state.q = e.target.value; state.cursor = 0; renderList(); syncQClear();
});
qInput.addEventListener("compositionstart", () => { composing = true; });
qInput.addEventListener("compositionend", e => {
  composing = false; state.q = e.target.value; state.cursor = 0; renderList(); syncQClear();
});
qClear.addEventListener("click", () => {
  qInput.value = ""; state.q = ""; state.cursor = 0; renderList(); syncQClear(); qInput.focus();
});
qInput.addEventListener("keydown", e => {
  if(e.isComposing) return;
  if(e.key === "ArrowDown"){ state.cursor = Math.min(state.cursor+1, state.visible.length-1); renderCursor(); e.preventDefault(); }
  if(e.key === "ArrowUp"){ state.cursor = Math.max(0, state.cursor-1); renderCursor(); e.preventDefault(); }
  if(e.key === "Enter" && state.visible[state.cursor]) select(state.visible[state.cursor].k);
});
/* 篩選面板 + 魂印標籤浮層 */
$("btnFilter").addEventListener("click", e => {
  e.stopPropagation();
  const p = $("filterPanel");
  if(p.hidden) openFilterPanel(); else closeFilterPanel();
});
$("fClose").addEventListener("click", closeFilterPanel);
$("fReset").addEventListener("click", resetFilter);
$("fBody").addEventListener("click", e => {
  const b = e.target.closest(".fopt"); if(!b) return;
  const g = b.dataset.g, v = b.dataset.v;
  if(FILTER[g] instanceof Set){
    const set = FILTER[g];
    if(g === "attr") toggleAttrRolling(set, v, 2);
    else if(set.has(v)) set.delete(v); else set.add(v);
    if(g === "attr") syncAttrButtons("fBody", set);
    else b.classList.toggle("on", set.has(v));
    applyFilter();
  }
});
$("fChips").addEventListener("click", e => {
  const c = e.target.closest(".fchip"); if(!c) return;
  const g = c.dataset.g, v = c.dataset.v;
  if(g === "rating"){ FILTER.rating = ""; const i = $("fRating"); if(i) i.value = ""; }
  else if(g === "tagOnly") tagOnly = "";
  else if(FILTER[g]) FILTER[g].delete(v);
  const tp = $("tagPeek");
  if(tp && !tp.hidden) renderTagPeek();
  applyFilter();
  if(!$("filterPanel").hidden) renderFilterPanel();
});
$("fClear").addEventListener("click", resetFilter);
$("hero").addEventListener("click", e => {
  const form=e.target.closest("[data-peak-form]");
  if(form){
    const next=form.dataset.peakForm;
    if(next!==state.sel){
      const team=ldTeam(ldSelected);
      const slots=team?[team.slots,team.bench].flatMap(arr=>arr.map((key,i)=>({arr,key,i}))).filter(x=>peakBaseKey(x.key)==="3311"):[];
      if(slots.length===1 && slots[0].key!==next){
        slots[0].arr[slots[0].i]=next;
        ldSave();ldRender();
      }
      select(next,false);
    }
    return;
  }
  if(e.target.closest("#soulToggle")){ toggleSoulFull(); return; }
  const s = e.target.closest(".stag"); if(!s || !s.dataset.tag) return;
  openTagPeek(s.dataset.tag, s);
});
$("hero").addEventListener("keydown", e => {
  if(e.key !== "Enter" && e.key !== " ") return;
  const s = e.target.closest(".stag"); if(!s || !s.dataset.tag) return;
  e.preventDefault(); openTagPeek(s.dataset.tag, s);
});
$("tpClose").addEventListener("click", closeTagPeek);
$("tpList").addEventListener("click", e => {
  const li = e.target.closest(".tpitem"); if(!li || !li.dataset.k) return;
  const k = li.dataset.k;
  if(!inListOf(k)){ toast("這隻不在左側列表，先從精靈庫添加"); return; }
  select(k);
  closeTagPeek();
});
$("tpAdd").addEventListener("change", e => {
  tagOnly = e.target.checked ? tpTag : "";
  renderTagPeek();
  applyFilter();
});
peakRoot.addEventListener("click", e => {
  if(!(e.target instanceof Element)) return;
  const fp = $("filterPanel");
  if(fp && !fp.hidden && !e.target.closest("#filterPanel") && !e.target.closest("#btnFilter")) closeFilterPanel();
  const tp = $("tagPeek");
  if(tp && !tp.hidden && !e.target.closest("#tagPeek") && !e.target.closest(".stag")) closeTagPeek();
  const lfp = $("libFilterPanel");
  if(lfp && !lfp.hidden && !e.target.closest("#libFilterPanel") && !e.target.closest("#libFilterBtn")) closeLibFilterPanel();
  const sfp = $("sysFilterPanel");
  if(sfp && !sfp.hidden && !e.target.closest("#sysFilterPanel") && !e.target.closest("#sysFilterBtn")) closeSysFilterPanel();
});
peakRoot.addEventListener("keydown", e => {
  if(e.key === "Escape"){ closeTagPeek(); closeFilterPanel(); closeLibFilterPanel(); closeSysFilterPanel(); }
});
/* ---------- 陣容抽屜：隊伍、拖入、跳轉圖鑑 ---------- */
const LD_LEGACY_KEY = "seer.lineups.v1"; // 只用於一次性遷移，成功寫文件後立即刪除
let ldTeams = [], ldSelected = "", ldOpen = false;
let ldPress = null, ldPressTimer = 0, ldDrag = null, ldSuppressClick = 0, ldIdSeq = 0, ldPickTarget = null, ldNativeKey = null;
let ldSlotPress = null, ldMenuCtx = null;
let ldSaveChain = Promise.resolve(), ldNeedsFlush = false, ldWarnAt = 0, ldSaveTimer = 0;
let ldKnownFiles = new Set();   // 已落盤的陣容文件名，改名/刪除後清舊文件
let ldLoadedFromDisk = false;  // 本次會話是否真的從磁盤讀到過陣容；沒讀到就不許落盤（見 ldSaveNow）
let ldTeamPress = null, ldTeamTimer = 0, ldTeamDrag = null;   // 長按陣容標籤改順序
const LD_SLOTS = 12;
const LD_BENCH = 8;
function ldDefaultTeams(){
  return Array.from({length:5}, (_, i) => ({id:"t" + (i+1), name:"陣容" + (i+1),
    slots:Array.from({length:LD_SLOTS}, () => null),
    bench:Array.from({length:LD_BENCH}, () => null)}));
}
function ldNormalize(raw){
  const teams = Array.isArray(raw && raw.teams) ? raw.teams : [];
  const out = [], seen = new Set();
  teams.forEach((t, i) => {
    if(!t || typeof t !== "object") return;
    let id = String(t.id || "").replace(/[^\w-]/g, "") || ("t" + (i + 1));
    if(seen.has(id)){ ldIdSeq++; id = "t" + Date.now().toString(36) + ldIdSeq; }
    seen.add(id);
    out.push({
      id,
      name: String(t.name || "").trim().slice(0, 16) || ("陣容" + (i + 1)),
      slots: Array.from({length:LD_SLOTS}, (_, j) => {
        const v = Array.isArray(t.slots) ? t.slots[j] : null;
        return v == null || v === "" ? null : String(v);
      }),
      bench: Array.from({length:LD_BENCH}, (_, j) => {
        const v = Array.isArray(t.bench) ? t.bench[j] : null;
        return v == null || v === "" ? null : String(v);
      }),
      // 導出件的來源 id 只做追溯展示，不當作目標機的身份
      origin_id: t.origin_id != null ? String(t.origin_id).slice(0, 40) : undefined,
      origin_name: t.origin_name != null ? String(t.origin_name).slice(0, 32) : undefined,
      file: t.file != null ? String(t.file).slice(0, 160) : undefined
    });
  });
  return out.length ? out : ldDefaultTeams();
}
/* 桌面版（打包 exe）的陣容接口：pywebview 注入的 window.pywebview.api。
   不依賴 DESKTOP.api —— 啟動時它還沒就緒，而陣容正是在啟動時讀的。 */
function ldDesktopApi(){
  try{
    if(typeof DESKTOP !== "undefined" && DESKTOP.api && typeof DESKTOP.api.list_lineups === "function") return DESKTOP.api;
  }catch(e){}   // DESKTOP 是後面的 const：早於它調用會拋 ReferenceError，這裏吞掉
  const w = window.pywebview;
  return (w && w.api && typeof w.api.list_lineups === "function") ? w.api : null;
}
async function ldDesktopCall(method){
  const api = ldDesktopApi();
  if(!api || typeof api[method] !== "function") throw new Error("桌面接口不可用：" + method);
  return await Promise.resolve(api[method].apply(api, Array.prototype.slice.call(arguments, 1)));
}
function ldBridgeBase(){
  // 桌面版：陣容讀寫一律走 DESKTOP.api / window.pywebview.api。
  // 殼自帶的本地靜態服務沒有 /api/*（拿它當服務會 404：讀回來是空陣容、寫也寫不進去）；
  // 項目里正在跑的 state_bridge 也不該越過 exe 旁邊的 lineups/。
  if(ldDesktopApi()) return "";
  if(STATE_BRIDGE) return STATE_BRIDGE;
  // 頁面可能還沒走完探測（STATE_BRIDGE 為空），同源打開時直接用 location.origin。
  if(location.protocol === "http:" &&
     /^(127\.0\.0\.1|localhost)$/.test(location.hostname)) return location.origin;
  return "";
}
async function ldFetchAll(){
  // 一個陣容一個文件：服務返回 {teams:[...], index:{order,selected}}
  const api = ldDesktopApi();
  if(api){
    // 桌面版只認程序旁的 lineups/：讀失敗就明說，絕不回退去讀項目裏的那份
    try{
      const res = await Promise.resolve(api.list_lineups());
      if(res && res.ok && Array.isArray(res.teams)) return res;
    }catch(e){}
    return null;
  }
  const base = ldBridgeBase();
  if(base){
    try{
      const res = await peakContext.peakRequest(base + "/api/lineups?t=" + Date.now(), {cache:"no-store"});
      if(res.ok){
        const obj = await res.json();
        if(obj && Array.isArray(obj.teams)) return obj;
      }
      // 404 / 非 JSON：這不是陣容服務（例如桌面殼自帶的靜態服務），繼續往下找桌面接口，
      // 不能當成「空陣容」直接返回 —— 那會讓 exe 永遠只顯示 5 套預設空陣容。
    }catch(e){}
  }
  return null;
}
async function ldLoad(){
  /* 唯一真源：references/lineups/ 下的單陣容文件 + _index.json（順序與選中項）。
     不再讀 state/lineups.json 那種合集、也不回退瀏覽器緩存——兩者都會讓舊陣容復活。 */
  const live = await ldFetchAll();
  ldLoadedFromDisk = !!live;
  try{ localStorage.removeItem(LD_LEGACY_KEY); }catch(e){}
  if(live){
    if(live.duplicates && live.duplicates.length){
      setTimeout(() => { try{ toast("lineups/ 有文件內容 id 相同：" +
        live.duplicates.slice(0,3).join("、") + "（已按文件名各存一套）"); }catch(e){} }, 900);
    }
    const normalized = ldNormalize({teams: live.teams || []});
    const byId = new Map(normalized.map(t => [t.id, t]));
    const order = (live.index && live.index.order) || [];
    const ordered = [];
    order.forEach(id => {
      const t = byId.get(String(id));
      if(t){ ordered.push(t); byId.delete(String(id)); }
    });
    byId.forEach(t => ordered.push(t));      // 順序表裏漏寫的文件也不能丟
    ldTeams = ordered.length ? ordered : ldDefaultTeams();
    const sel = live.index && live.index.selected;
    ldSelected = ldTeams.some(t => t.id === String(sel || "")) ? String(sel) : ldTeams[0].id;
    ldKnownFiles = new Set(ldTeams.map(t => t.file || (t.id + ".json")));
  }else{
    ldTeams = ldDefaultTeams();
    ldSelected = ldTeams[0].id;
    ldKnownFiles = new Set();
    setTimeout(() => { try{ toast("讀不到 references/lineups/（固定目錄服務未連上），當前改動暫不落盤"); }catch(e){} }, 400);
  }
}
function ldTeamDoc(t){
  const doc = {schema:"seer-lineup/1", id:String(t.id), name:String(t.name || t.id),
    slots:t.slots.slice(0, LD_SLOTS), bench:t.bench.slice(0, LD_BENCH),
    updated_at:new Date().toISOString()};
  if(t.origin_id) doc.origin_id = String(t.origin_id);
  if(t.origin_name) doc.origin_name = String(t.origin_name);
  return doc;
}
function ldIndexDoc(){
  return {schema:"seer-lineups-index/1", order:ldTeams.map(t => String(t.id)),
    selected:String(ldSelected || ""), updated_at:new Date().toISOString()};
}
function ldFileStem(t){
  // 文件名 = 陣容名：Windows 不允許的字符換掉，去掉結尾的點和空格，空名退回 id。
  let s = safeFileName(t && (t.name || t.id) || "陣容").replace(/\.json$/i, "").replace(/[. ]+$/, "").trim();
  s = s.slice(0, 60);
  if(!s || s.toLowerCase() === "_index") s = "陣容" + (ldTeams.indexOf(t) + 1);
  return s;
}
async function ldWriteTeam(rec, stem){
  const base = ldBridgeBase();
  const file = stem + ".json";
  if(base)
    return await bridgeJson(base + "/api/lineup/" + encodeURIComponent(file), "POST", rec);
  if(ldDesktopApi()){
    const res = await ldDesktopCall("save_lineup", stem, JSON.stringify(rec, null, 2) + "\n");
    if(res && res.ok) return res;
    throw new Error((res && res.error) || "桌面版沒寫進陣容文件");
  }
  throw new Error("沒有連接固定目錄服務");
}
async function ldWriteIndex(doc){
  const base = ldBridgeBase();
  if(base)
    return await bridgeJson(base + "/api/lineups-index", "POST", doc);
  if(ldDesktopApi()){
    const res = await ldDesktopCall("save_lineups_index", JSON.stringify(doc, null, 2) + "\n");
    if(res && res.ok) return res;
    throw new Error((res && res.error) || "桌面版沒寫進陣容順序表");
  }
  throw new Error("沒有連接固定目錄服務");
}
async function ldDeleteTeam(file){
  const base = ldBridgeBase();
  if(base)
    return await bridgeJson(base + "/api/lineup/" + encodeURIComponent(file), "DELETE", {});
  if(ldDesktopApi()){
    const res = await ldDesktopCall("delete_lineup", file);
    if(res && res.ok) return res;
    throw new Error((res && res.error) || "桌面版沒刪掉舊陣容文件");
  }
  throw new Error("沒有連接固定目錄服務");
}
/* ---------- 單個陣容文件：導出 / 導入（跨電腦直接傳 <導出id>.json） ---------- */
function ldExportId(){
  // 導出件用一次性 id：不拿本機陣容 id 當身份，拷到任何電腦都不會和對方現有 id 撞車。
  let rnd = "";
  try{ rnd = crypto.getRandomValues(new Uint32Array(1))[0].toString(36).slice(0, 4); }
  catch(e){ rnd = Math.random().toString(36).slice(2, 6); }
  return "x" + Date.now().toString(36) + rnd;
}
async function ldExportTeamFile(id){
  const t = ldTeam(id); if(!t) return;
  const payload = ldTeamDoc(t);
  payload.origin_id = String(t.origin_id || t.id);
  payload.origin_name = String(t.origin_name || t.name);
  payload.id = ldExportId();
  payload.exported_at = new Date().toISOString().slice(0, 19);
  const text = JSON.stringify(payload, null, 2);
  // 文件名 = 陣容名：直接拷進任何電腦的 lineups/ 都是那套陣容自己的文件。
  const name = ldFileStem(t) + ".json";
  if(isDesktop()){
    try{
      const res = await desktopCall("export_lineup", name, text);
      if(res && res.ok) toast("已導出：" + res.path);
      else if(res && res.canceled) toast("已取消導出");
      else toast("導出失敗：" + ((res && res.error) || "未知錯誤"));
    }catch(e){ toast("導出失敗：" + ((e && e.message) || e)); }
    return;
  }
  const blob = new Blob([text], {type:"application/json;charset=utf-8"});
  const a = document.createElement("a");
  a.href = URL.createObjectURL(blob);
  a.download = name;
  peakBody.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(a.href), 4000);
}
function ldApplyTeamImport(text){
  let doc;
  text = String(text == null ? "" : text).replace(/^\uFEFF/, "");   // Windows 記事本另存的 JSON 可能帶 BOM
  try{ doc = JSON.parse(text); }catch(e){ toast("導入失敗：不是合法 JSON"); return; }
  if(!doc || typeof doc !== "object" || !Array.isArray(doc.slots)){
    toast("導入失敗：不是陣容文件（缺 slots）"); return;
  }
  const norm = ldNormalize({teams:[doc]})[0];
  let idChanged = false;
  if(ldTeams.some(t => t.id === norm.id)){
    ldIdSeq++; norm.id = "t" + Date.now().toString(36) + ldIdSeq;
    idChanged = true;
  }
  if(ldTeams.some(t => t.name === norm.name)){
    const base = norm.name.replace(/（導入\d*）$/, "").slice(0, 10);
    let n = 1, cand = (base + "（導入）").slice(0, 16);
    while(ldTeams.some(t => t.name === cand)){
      n++;
      cand = (base + "（導入" + n + "）").slice(0, 16);
    }
    norm.name = cand;
  }
  ldTeams.push(norm); ldSelected = norm.id;
  ldSave(); ldRender();
  if(idChanged) toast("已有相同 ID，已匯入為副本：" + norm.name);
}
async function ldImportTeamFile(){
  if(isDesktop()){
    try{
      const res = await desktopCall("import_lineup");
      if(res && res.canceled) return;
      if(res && res.ok === false){ toast("導入失敗：" + (res.error || "未知錯誤")); return; }
      if(res && res.file && typeof res.file.text === "string"){
        ldApplyTeamImport(res.file.text); return;
      }
    }catch(e){}
  }
  const inp = document.createElement("input");
  inp.type = "file"; inp.accept = ".json,application/json";
  inp.onchange = () => {
    const f = inp.files && inp.files[0]; if(!f) return;
    const reader = new FileReader();
    reader.onload = () => ldApplyTeamImport(String(reader.result || ""));
    reader.readAsText(f, "utf-8");
  };
  inp.click();
}
function ldWarnNoStore(){
  const now = Date.now();
  if(now - ldWarnAt < 8000) return;
  ldWarnAt = now;
  try{ toast("沒連上 references/lineups/ 目錄，陣容改動只在本次打開期間有效"); }catch(e){}
}
function ldSave(contentChanged=true){
  if(contentChanged) peakContext.peakGuard?.changed("陣容 · "+(ldTeam(ldSelected)?.name||"清單"));
  ldNeedsFlush = true;
  clearTimeout(ldSaveTimer);
  if(peakContext.storePeakTeams && ldLoadedFromDisk){
    ldSaveChain=ldSaveNow();
    return;
  }
  ldSaveTimer = setTimeout(() => {
    ldSaveTimer = 0;
    if(!projectDirAvailable()) return;   // 沒服務/目錄時只記髒，等連上再落盤，不彈目錄框
    ldSaveChain = ldSaveChain.then(ldSaveNow).catch(() => {});
  }, 150);
}
async function ldSaveNow(){
  try{
    if(!ldLoadedFromDisk){
      // 從沒讀到過磁盤上的陣容（服務沒連上 / 桌面接口還沒就緒）就絕不落盤：
      // 否則會把內存裏的 5 套預設空陣容寫進 lineups/，並把 _index.json 改成只剩 t1..t5。
      ldNeedsFlush = true; ldWarnNoStore(); return false;
    }
    if(!isDesktop() && !ldBridgeBase()){
      if(bridgeStale){ ldNeedsFlush = true; bridgeStaleNotice(); return false; }
      const ok = await requestProjectDir();
      if(!ok){ ldNeedsFlush = true; ldWarnNoStore(); return false; }
    }
    const batch = peakContext.storePeakTeams ? {} : null;
    const wanted = new Set(), wantedLower = new Set(), used = new Set();
    for(const t of ldTeams){
      let stem = ldFileStem(t), base = stem, n = 1;
      while(used.has(stem.toLowerCase())){ n++; stem = (base + "（" + n + "）").slice(0, 60); }
      used.add(stem.toLowerCase());
      const file = stem + ".json";
      if(batch) batch[file]=ldTeamDoc(t);
      else await ldWriteTeam(ldTeamDoc(t), stem);
      t.file = file;
      wanted.add(file);
      wantedLower.add(file.toLowerCase());
    }
    if(batch)peakContext.storePeakTeams(batch,ldIndexDoc());
    else for(const file of Array.from(ldKnownFiles)){
      if(file && !wantedLower.has(file.toLowerCase())) await ldDeleteTeam(file);
    }
    if(!batch)await ldWriteIndex(ldIndexDoc());
    ldKnownFiles = wanted;
    ldNeedsFlush = false;
    try{ localStorage.removeItem(LD_LEGACY_KEY); }catch(e){}
    return true;
  }catch(e){
    ldNeedsFlush = true;
    const now = Date.now();
    if(now - ldWarnAt > 8000){
      ldWarnAt = now;
      try{ toast("陣容沒寫進文件：" + ((e && e.message) || e)); }catch(_){}
    }
    return false;
  }
}
function ldFlushPending(){
  if(!ldNeedsFlush) return;
  if(!projectDirAvailable()) return;   // 既沒服務也沒授權目錄，等連上再落盤
  ldSaveChain = ldSaveChain.then(ldSaveNow).catch(() => {});
}
function ldTeam(id){ return ldTeams.find(t => t.id === id); }
function ldSlotHtml(t, si, area){
  const bench = area === "bench";
  const key = (bench ? t.bench : t.slots)[si], n = key ? nodeOf(key) : null;
  if(!n){
    return `<button type="button" class="ld-slot${bench ? " bench" : ""}" data-team="${esc(t.id)}" data-slot="${si}" data-area="${bench ? "bench" : "main"}"
      title="${bench ? "點選添加替補精靈，或拖入精靈" : "點選添加精靈，或長按左側精靈拖入"}">
      <span class="ld-plus" aria-hidden="true">＋</span></button>`;
  }
  return `<button type="button" class="ld-slot filled${bench ? " bench" : ""}" data-team="${esc(t.id)}" data-slot="${si}" data-area="${bench ? "bench" : "main"}" data-k="${esc(n.k)}"
    title="${esc(n.name)} · 點選查看圖鑑，右鍵移出，拖拽換位或替換">
    ${deferImages(peakCardHtml(n),teamImages)}
  </button>`;
}
function ldGridHtml(t){
  return `<div class="ld-grid">${Array.from({length:LD_SLOTS}, (_, i) => ldSlotHtml(t, i, "main")).join("")}</div>`;
}
function ldBenchHtml(t){
  return Array.from({length:LD_BENCH}, (_, i) => ldSlotHtml(t, i, "bench")).join("");
}
function ldStatsHtml(t){
  if(!activeRules)return `<span class="pending-rules">${pendingMode()}</span>`;
  const rows = t.slots.map(k => k ? peakRowOf(k) : null).filter(Boolean);
  const n = {ban:0, ban2:0, ban3:0, expert:0};
  let cost = 0;
  rows.forEach(r => {
    (r.states || []).forEach(s => { if(Object.prototype.hasOwnProperty.call(n, s)) n[s]++; });
    cost += Number(r.cost) || 0;
  });
  if(peakMode==="master")return `<span class="ld-stat" title="主陣容點數，不含替換陣容"><em>大師點數</em><b>${cost}</b></span>`;
  if(peakMode==="expert")return `<span class="ld-stat${n.ban ? " bad" : ""}"><em>專家禁用</em><b>${n.ban}</b></span>`;
  return `<span class="ld-stat${n.ban ? " bad" : ""}" title="禁止池：不可攜帶"><em>禁止</em><b>${n.ban}</b></span>` +
    `<span class="ld-stat${n.ban2 > 2 ? " bad" : ""}" title="限制池：最多帶 2 隻"><em>限2</em><b>${n.ban2}</b><i>/2</i></span>` +
    `<span class="ld-stat${n.ban3 > 3 ? " bad" : ""}" title="準限制池：最多帶 3 隻"><em>限3</em><b>${n.ban3}</b><i>/3</i></span>` +
    (activeRules.costs && activeRules.expert ?     `<span class="ld-stat${activeRules.limit!=null && cost > activeRules.limit ? " bad" : ""}" title="專家點數"><em>專家點數</em><b>${cost}</b><i>${activeRules.limit==null?"":"/"+activeRules.limit}</i></span>` +
    `<span class="ld-stat ${n.expert ? "warn" : "good"}" title="陣容裏是否含專家模式禁止池精靈"><em>專家禁</em><b>${n.expert ? "有" : "無"}</b></span>` : "");
}
function ldRenderStats(){
  const box = $("ldStats"); if(!box) return;
  const cur = ldTeam(ldSelected) || ldTeams[0];
  box.innerHTML = ldStatsHtml(cur);
}
/* 面板絕不整體縮放：以前是整塊 transform:scale，加一隻精靈/統計條換行都會讓整塊忽然放大縮小，
   而且頁面縮放不為 100% 時量出來的高度和可用高度不是一個口徑，同樣窗口每次結果都不一樣。
   現在只算格子尺寸——主位 12 格（3 行）+ 替補 2 行一起按可用高度塞進去，
   格子裏的一切（頭像、名字、角標）本來就跟着 --ld-slot 走，所以看起來是格子變大變小，不是頁面在抖。 */
const LD_SLOT_MAX = 96, LD_SLOT_MIN = 44;
const dockLineup = matchMedia("(min-width:1180px)");
function ldFitPanel(){
  const drawer = $("lineupDrawer"), panel = $("ldPanel");
  if(!drawer || !panel) return;
  const clear = () => {
    panel.style.maxHeight = "";
    panel.classList.remove("ld-tight");
    drawer.style.removeProperty("--ld-slot");
  };
  /* 收起時面板是 display:none，量不出高度；窄屏走自己的 1fr 佈局，都不用算 */
  if(dockLineup.matches || !ldOpen || window.innerWidth <= 920){ clear(); return; }
  /* 統一按「頁面未縮放」的口徑算：--page-zoom 會把固定定位的抽屜一起放大，
     offsetHeight 是未縮放口徑，getBoundingClientRect / innerHeight 混着用就會算錯。 */
  const z = 1;
  const topCss = parseFloat(getComputedStyle(drawer).getPropertyValue("--ld-top")) || 94;
  const availH = (window.innerHeight - topCss * z - 16) / z;      // 面板可用高度
  const availW = window.innerWidth / z - 32;                       // 面板可用寬度（左右各留 16）
  const box = $("ldRows");
  const headH = panel.querySelector(".ld-head") ? panel.querySelector(".ld-head").offsetHeight : 0;
  const statsH = $("ldStats") ? $("ldStats").offsetHeight : 0;
  const footEl = box && box.querySelector(".ld-foot");
  let footH = footEl ? footEl.offsetHeight : 0;
  const benchRows = Math.ceil(LD_BENCH / 4);
  const totalRows = Math.ceil(LD_SLOTS / 4) + benchRows;
  const rowGaps = (totalRows - 2) * 12;
  const calcSlot = h => Math.floor((availH - headH - statsH - h - 24 - rowGaps - 22 - 2) / totalRows) - 12;
  let slotByH = calcSlot(footH);
  /* 格子已經到底了還是放不下：先讓掉底部那行提示文案，把高度都給 12 個主位 */
  if(slotByH < LD_SLOT_MIN && footH > 0){
    panel.classList.add("ld-tight");
    footH = 0;
    slotByH = calcSlot(0);
  } else {
    panel.classList.remove("ld-tight");
  }
  const slotByW = Math.floor((Math.min(640, availW) - 24 - 36) / 4);
  const slot = Math.max(LD_SLOT_MIN, Math.min(LD_SLOT_MAX, slotByH, slotByW));
  drawer.style.setProperty("--ld-slot", slot + "px");
  panel.style.maxHeight = Math.max(0, Math.round(availH)) + "px";
}
function ldRender(){
  $("ldDelete").disabled=ldTeams.length<=1;
  ldHideMenu();
  const box = $("ldRows"); if(!box) return;
  const cur = ldTeam(ldSelected) || ldTeams[0];
  const prevList = box.querySelector(".ld-tlist");
  const keepScroll = prevList ? prevList.scrollTop : 0;   // 整塊重繪後把名單滾動位置放回去，別把用戶甩回第一條
  const teams = ldTeams.map(t => `<div class="ld-titem${t.id === ldSelected ? " on" : ""}" data-team="${esc(t.id)}">
      <span class="team-grip" title="拖曳調整陣容順序">⠿</span><input class="ld-name" data-team="${esc(t.id)}" value="${esc(peakContext.teamLabel(t.name))}" readonly
        maxlength="16" aria-label="陣容名稱（按上方改名可修改）" spellcheck="false">
    </div>`).join("");
  box.innerHTML = `<div class="ld-teams"><div class="ld-tlist">${teams}
      <button type="button" class="ld-add" id="ldAdd"><span class="p" aria-hidden="true">＋</span><span>加陣容</span></button>
    </div></div>
    <div class="ld-board" id="ldBoard">${ldGridHtml(cur)}</div>
    <div class="ld-foot" title="拖拽左側精靈到已有頭像上鬆開即可替換；長按左側陣容名可上下拖動調整順序"><span>替換精靈 · 拖曳 ⠿ 排序</span></div>
    <div class="ld-bench" id="ldBench">${ldBenchHtml(cur)}</div>`;
  watchTeamImages();
  const nextList = box.querySelector(".ld-tlist");
  if(nextList && keepScroll) nextList.scrollTop = keepScroll;
  ldRenderStats();
  ldApplySelected();
  ldFitPanel();   // 統計條行數變了會改變自然高度，重繪後重新量一次
}
function ldRenderGrid(){
  const board = $("ldBoard"); if(!board) return;
  const cur = ldTeam(ldSelected) || ldTeams[0];
  board.innerHTML = ldGridHtml(cur);
  const bench = $("ldBench"); if(bench) bench.innerHTML = ldBenchHtml(cur);
  watchTeamImages();
  ldRenderStats();
  ldFitPanel();   // 統計條多一行/少一行都會改佔用高度，格子尺寸跟着重算
}
function ldApplySelected(){
  peakRoot.querySelectorAll("#ldRows .ld-titem").forEach(el => {
    el.classList.toggle("on", el.getAttribute("data-team") === ldSelected);
  });
}
function ldSelectTeam(id, redraw){
  if(!ldTeam(id)) return;
  ldSelected = id; ldSave(false); ldApplySelected();
  if(redraw !== false) ldRenderGrid();
}
function ldNativeDrag(){
  try { return !matchMedia || matchMedia("(hover:hover) and (pointer:fine)").matches; } catch(e){ return true; }
}
function ldHideMenu(){
  const m = $("ldMenu");
  if(m){ m.hidden = true; m.innerHTML = ""; }
  ldMenuCtx = null;
}
function ldShowMenu(x, y, ctx){
  const m = $("ldMenu"); if(!m) return;
  ldMenuCtx = ctx;
  m.innerHTML = ctx.kind==="team"
    ? '<button type="button" data-act="ldRename">改名</button><button type="button" data-act="ldExport">匯出陣容</button><button type="button" data-act="ldImport">匯入陣容</button><button type="button" class="danger" data-act="ldDelete">刪除陣容</button>'
    : '<button type="button" class="danger" data-act="slot">移出陣容</button>';
  m.hidden = false;
  const w = m.offsetWidth, h = m.offsetHeight;
  m.style.left = Math.max(8, Math.min(x, window.innerWidth - w - 8)) + "px";
  m.style.top = Math.max(8, Math.min(y, window.innerHeight - h - 8)) + "px";
}
function refreshTeamNames(){
  for(const input of peakRoot.querySelectorAll(".ld-name[readonly]")){
    const team=ldTeam(input.dataset.team);
    if(team)input.value=peakContext.teamLabel(team.name);
  }
}
new MutationObserver(refreshTeamNames).observe(peakPage,{attributes:true,attributeFilter:["lang"]});
function ldStartRename(id){
  const inp = peakRoot.querySelector(`.ld-name[data-team="${CSS.escape(id)}"]`);
  if(!inp) return;
  if(id!==ldSelected) ldSelectTeam(id);
  inp.value=ldTeam(id).name;
  inp.readOnly = false;
  inp.focus();
  inp.select();
}
function ldToggle(open){
  if(dockLineup.matches && ldOpen && open!==true)return;
  ldOpen = typeof open === "boolean" ? open : !ldOpen;
  const box = $("lineupDrawer"), btn = $("ldHandle");
  if(!box || !btn) return;
  box.classList.toggle("open", ldOpen);
  btn.setAttribute("aria-expanded", ldOpen ? "true" : "false");
  btn.title = ldOpen ? "收起陣容" : "展開陣容";
  if(ldOpen){ ldRender(); }
  else { ldCancelDrag(); ldHideMenu(); }
  ldFitPanel();   // 收起時把縮放和 max-height 還原，下次展開重新量
}
function ldClose(){ ldToggle(false); }
function ldAddTeam(){
  let n = ldTeams.length + 1;
  const names = new Set(ldTeams.map(t => t.name));
  while(names.has("陣容" + n)) n++;
  ldIdSeq++;
  const t = {id:"t" + Date.now().toString(36) + ldIdSeq, name:"陣容" + n,
    slots:Array.from({length:LD_SLOTS}, () => null),
    bench:Array.from({length:LD_BENCH}, () => null)};
  ldTeams.push(t); ldSelected = t.id; ldSave(); ldRender();
  const list = peakRoot.querySelector(".ld-tlist");
  if(list) list.scrollTop = list.scrollHeight;
}
function ldRemoveTeam(id){
  const i = ldTeams.findIndex(t => t.id === id);
  if(i < 0) return;
  if(ldTeams.length <= 1){ toast("至少保留一套陣容"); return; }
  const wasSelected = ldSelected === id;
  ldTeams.splice(i, 1);
  if(wasSelected) ldSelected = ldTeams[Math.min(i, ldTeams.length - 1)].id;
  ldSave(); ldRender();
}
function ldAreaArr(t, area){ return area === "bench" ? t.bench : t.slots; }
function ldAreaLimit(area){ return area === "bench" ? LD_BENCH : LD_SLOTS; }
function ldSetSlot(teamId, idx, key, area){
  const t = ldTeam(teamId); if(!t || idx < 0 || idx >= ldAreaLimit(area)) return;
  ldAreaArr(t, area)[idx] = String(key); ldSave(); ldRender();
}
function ldRemoveSlot(teamId, idx, area){
  const t = ldTeam(teamId); if(!t || idx < 0 || idx >= ldAreaLimit(area)) return;
  ldAreaArr(t, area)[idx] = null; ldSave(); ldRender();
}
function ldSwapSlots(a, b){
  if(!a || !b) return;
  const aa = a.area || "main", ba = b.area || "main";
  if(a.team === b.team && aa === ba && a.slot === b.slot) return;
  const ta = ldTeam(a.team), tb = ldTeam(b.team);
  if(!ta || !tb) return;
  const arrA = ldAreaArr(ta, aa), arrB = ldAreaArr(tb, ba);
  const ka = arrA[a.slot], kb = arrB[b.slot];
  arrA[a.slot] = kb;
  arrB[b.slot] = ka;
  ldSave(); ldRender();
}
function ldJump(key){
  const n = nodeOf(key); if(!n) return;
  ldClose(); select(n.k);
}
/* 長按陣容標籤 420ms 後可上下拖動改順序；鬆手才寫 _index.json，拖動中不重繪列表。 */
function ldTeamPressStart(e){
  if(!ldOpen || e.button > 0) return;
  const row = e.target.closest && e.target.closest("#ldRows .ld-titem");
  if(!row) return;
  const inp = row.querySelector(".ld-name");
  if(inp && inp.readOnly === false) return;   // 正在改名，別搶輸入
  ldCancelTeamPress();
  ldCancelPress();
  ldTeamPress = {id:row.getAttribute("data-team"), x:e.clientX, y:e.clientY,
    sx:e.clientX, sy:e.clientY, el:row};
  if(e.target.closest(".team-grip")){e.preventDefault();ldBeginTeamDrag();return;}
  ldTeamTimer = setTimeout(() => {
    if(!ldTeamPress)return;
    if(e.pointerType!=="touch")return ldBeginTeamDrag();
    ldCancelTeamPress();ldSuppressClick=performance.now()+600;
    ldShowMenu(e.clientX,e.clientY,{kind:"team",team:row.dataset.team});
  },420);
}
function ldCancelTeamPress(){
  clearTimeout(ldTeamTimer); ldTeamTimer = 0; ldTeamPress = null;
}
function ldBeginTeamDrag(){
  if(!ldTeamPress) return;
  const p = ldTeamPress;
  const row = p.el && p.el.isConnected ? p.el : peakRoot.querySelector(`#ldRows .ld-titem[data-team="${CSS.escape(p.id)}"]`);
  if(!row){ ldCancelTeamPress(); return; }
  const rect = row.getBoundingClientRect();
  const ghost = row.cloneNode(true);
  ghost.className = "ld-teamghost";
  ghost.style.width = rect.width + "px";
  ghost.style.left = rect.left + "px";
  ghost.style.top = p.y + "px";
  ghost.querySelectorAll("input").forEach(el => { el.tabIndex = -1; });
  peakBody.appendChild(ghost);
  row.classList.add("dragging");
  peakBody.classList.add("ld-reordering");
  ldTeamDrag = {id:p.id, from:ldTeams.findIndex(t => t.id === p.id),
    el:row, ghost, offset:p.x-rect.left, target:null};
  ldTeamPress = null; clearTimeout(ldTeamTimer); ldTeamTimer = 0;
  try { if(navigator.vibrate) navigator.vibrate(10); } catch(e){}
  ldTeamMove(p.x, p.y);
}
function ldTeamMove(x, y){
  const d = ldTeamDrag; if(!d) return;
  d.ghost.style.top = y + "px";
  const list = peakRoot.querySelector("#ldRows .ld-tlist");
  if(list){
    const lr = list.getBoundingClientRect();
    if(y < lr.top + 30) list.scrollTop -= 14;
    else if(y > lr.bottom - 30) list.scrollTop += 14;
  }
  d.ghost.style.left=(x-d.offset)+"px";
  const rows=Array.from(list.querySelectorAll(".ld-titem"));
  let distance=Infinity;
  d.target=null;
  const bounds=list.getBoundingClientRect();
  rows.forEach((el,i)=>{
    el.classList.remove("drop-before","drop-after");
    if(x<bounds.left||x>bounds.right||y<bounds.top||y>bounds.bottom)return;
    const r=el.getBoundingClientRect();
    const score=Math.hypot((x-r.left)/r.width-.5,(y-r.top)/r.height-.5);
    if(score<distance){distance=score;d.target=i}
  });
  if(d.target!=null&&d.target!==d.from)rows[d.target].classList.add(d.target<d.from?"drop-before":"drop-after");
}
function ldEndTeamDrag(drop){
  const d = ldTeamDrag;
  if(!d){ ldCancelTeamPress(); return; }
  ldTeamDrag = null;
  peakBody.classList.remove("ld-reordering");
  if(d.ghost && d.ghost.parentNode) d.ghost.parentNode.removeChild(d.ghost);
  if(d.el) d.el.classList.remove("dragging");
  peakRoot.querySelectorAll("#ldRows .ld-titem").forEach(el => el.classList.remove("drop-before", "drop-after"));
  let changed = false;
  if(drop && d.from >= 0 && d.target != null){
    const rest = ldTeams.slice();
    const moved = rest.splice(d.from, 1)[0];
    const insert = Math.max(0, Math.min(d.target, rest.length));
    if(insert !== d.from){
      rest.splice(insert, 0, moved);
      ldTeams = rest;
      changed = true;
    }
  }
  ldSuppressClick = performance.now() + 450;
  if(changed){
    ldSave(); ldRender();
  }else if(drop && d.id){
    ldSelectTeam(d.id);          // 長按沒拖動：仍當作點選
  }
}
/* 長按左側列表 420ms 後進入拖拽；拖到任意空位/已有頭像上即替換 */
function ldPressStart(e){
  if(!ldOpen || e.button > 0) return;
  const li = e.target.closest('#list li[data-k]');
  if(!li) return;
  ldCancelPress();
  ldPress = {key:li.getAttribute("data-k"), x:e.clientX, y:e.clientY, sx:e.clientX, sy:e.clientY};
  ldPressTimer = setTimeout(() => { if(ldPress) ldBeginDrag(); }, 420);
}
function ldGhostFor(key){
  const n = nodeOf(key); if(!n) return null;
  const av = avatarOf(n);
  const g = document.createElement("div");
  g.className = "ld-ghost";
  g.innerHTML = (av.src ? `<img src="${esc(av.src)}" data-fb="${esc(av.fb)}" data-name="${esc(n.name)}" data-peak-fallback alt="">`
                        : `<span>${esc(String(n.name || "?").slice(0,1))}</span>`) +
                `<span>${esc(short(n.name, 6))}</span>`;
  peakBody.appendChild(g);
  return g;
}
function ldBeginDrag(){
  if(!ldPress) return;
  const g = ldGhostFor(ldPress.key);
  if(!g){ ldPress = null; return; }
  ldDrag = {type:"list", key:ldPress.key, x:ldPress.x, y:ldPress.y, ghost:g, slot:null, outside:false};
  peakBody.classList.add("ld-dragging");
  try { if(navigator.vibrate) navigator.vibrate(10); } catch(e){}
  ldMoveGhost(ldPress.x, ldPress.y);
}
function ldSlotPressStart(e){
  if(e.button > 0) return;
  const slot = e.target.closest(".ld-slot.filled");
  if(!slot) return;
  ldCancelPress();
  ldSlotPress = {key:slot.getAttribute("data-k"), team:slot.getAttribute("data-team"),
    area:slot.getAttribute("data-area") || "main",
    slot:Number(slot.getAttribute("data-slot")), x:e.clientX, y:e.clientY, sx:e.clientX, sy:e.clientY, el:slot};
}
function ldBeginSlotDrag(){
  if(!ldSlotPress) return;
  const p = ldSlotPress, g = ldGhostFor(p.key);
  if(!g){ ldSlotPress = null; return; }
  ldDrag = {type:"slot", key:p.key, from:{team:p.team, area:p.area, slot:p.slot}, x:p.x, y:p.y,
    ghost:g, slot:null, outside:false, source:p.el};
  p.el.classList.add("dragging");
  peakBody.classList.add("ld-dragging");
  try { if(navigator.vibrate) navigator.vibrate(10); } catch(e){}
  ldMoveGhost(p.x, p.y);
}
function ldMoveGhost(x, y){
  if(!ldDrag) return;
  ldDrag.x = x; ldDrag.y = y;
  ldDrag.ghost.style.left = x + "px";
  ldDrag.ghost.style.top = y + "px";
  const hit = peakRoot.elementFromPoint(x, y);
  let slot = hit && hit.closest && hit.closest(".ld-slot");
  if(ldDrag.type === "slot"){
    const teamRow = hit && hit.closest && hit.closest("#ldRows .ld-titem");
    if(teamRow){
      const tid = teamRow.getAttribute("data-team");
      if(tid && tid !== ldSelected){
        if(ldDrag.slot){ ldDrag.slot.classList.remove("dragover"); ldDrag.slot = null; }
        ldSelectTeam(tid);
      }
      slot = null;
    }
    const box = $("lineupDrawer");
    const r = box ? box.getBoundingClientRect() : {left:0,right:0,top:0,bottom:0};
    const out = x < r.left - 24 || x > r.right + 24 || y < r.top - 24 || y > r.bottom + 24;
    if(out !== ldDrag.outside){
      ldDrag.outside = out;
      const trash = $("ldTrash");
      if(trash) trash.hidden = !out;
      peakBody.classList.toggle("ld-out", out);
    }
    if(out) slot = null;
  }
  if(ldDrag.slot !== slot){
    if(ldDrag.slot) ldDrag.slot.classList.remove("dragover");
    ldDrag.slot = slot;
    if(slot) slot.classList.add("dragover");
  }
}
function ldEndDrag(drop){
  if(!ldDrag){ ldCancelPress(); return; }
  const d = ldDrag, slot = d.slot, outside = d.outside;
  ldDrag = null;
  peakBody.classList.remove("ld-dragging");
  peakBody.classList.remove("ld-out");
  if(d.ghost && d.ghost.parentNode) d.ghost.parentNode.removeChild(d.ghost);
  if(d.source) d.source.classList.remove("dragging");
  const trash = $("ldTrash"); if(trash) trash.hidden = true;
  peakRoot.querySelectorAll(".ld-slot.dragover").forEach(el => el.classList.remove("dragover"));
  ldSuppressClick = performance.now() + 450;
  ldPress = null; clearTimeout(ldPressTimer); ldPressTimer = 0; ldSlotPress = null;
  if(!drop) return;
  if(d.type === "slot"){
    if(outside){
      ldRemoveSlot(d.from.team, d.from.slot, d.from.area);
      return;
    }
    if(slot){
      const target = {team:slot.getAttribute("data-team"), area:slot.getAttribute("data-area") || "main",
        slot:Number(slot.getAttribute("data-slot"))};
      if(target.team && Number.isInteger(target.slot)) ldSwapSlots(d.from, target);
    }
    return;
  }
  if(slot){
    const teamId = slot.getAttribute("data-team"), area = slot.getAttribute("data-area") || "main",
      idx = Number(slot.getAttribute("data-slot"));
    if(teamId && Number.isInteger(idx)) ldSetSlot(teamId, idx, d.key, area);
  }
}
function ldCancelDrag(){
  ldCancelTeamPress();
  if(ldTeamDrag){ ldEndTeamDrag(false); }
  ldSlotPress = null;
  if(ldDrag) ldEndDrag(false); else ldCancelPress();
}
function ldClearDragHover(){
  peakRoot.querySelectorAll(".ld-slot.dragover").forEach(el => el.classList.remove("dragover"));
}
function ldNativeOver(e){
  if(!ldOpen || !ldNativeKey) return;
  const slot = e.target.closest && e.target.closest(".ld-slot");
  if(!slot) return;
  e.preventDefault();
  try { e.dataTransfer.dropEffect = "copy"; } catch(err){}
  if(!slot.classList.contains("dragover")){
    ldClearDragHover();
    slot.classList.add("dragover");
  }
}
function ldNativeDrop(e){
  if(!ldOpen) return;
  const slot = e.target.closest && e.target.closest(".ld-slot");
  if(!slot) return;
  e.preventDefault();
  const teamId = slot.getAttribute("data-team"), area = slot.getAttribute("data-area") || "main",
    idx = Number(slot.getAttribute("data-slot"));
  let key = ldNativeKey;
  try { key = key || e.dataTransfer.getData("text/plain"); } catch(err){}
  ldNativeKey = null;
  ldClearDragHover();
  if(key && teamId && Number.isInteger(idx)){
    ldSelected = teamId;
    ldSetSlot(teamId, idx, key, area);
  }
}
function ldCancelPress(){
  clearTimeout(ldPressTimer); ldPressTimer = 0; ldPress = null;
}
function ldPressMove(e){
  if(ldTeamDrag){ ldTeamMove(e.clientX, e.clientY); e.preventDefault(); return; }
  if(ldTeamPress){
    if(Math.hypot(e.clientX - ldTeamPress.sx, e.clientY - ldTeamPress.sy) > 12) ldCancelTeamPress();
    return;
  }
  if(ldDrag){ ldMoveGhost(e.clientX, e.clientY); e.preventDefault(); return; }
  if(ldSlotPress){
    if(Math.hypot(e.clientX - ldSlotPress.sx, e.clientY - ldSlotPress.sy) > 10){
      ldBeginSlotDrag();
      if(ldDrag) ldMoveGhost(e.clientX, e.clientY);
      e.preventDefault();
    }
    return;
  }
  if(!ldPress) return;
  if(Math.hypot(e.clientX - ldPress.sx, e.clientY - ldPress.sy) > 12){ ldCancelPress(); }
}
function ldPressEnd(e){
  if(ldTeamDrag){ ldEndTeamDrag(true); e.preventDefault(); return; }
  if(ldTeamPress){ ldCancelTeamPress(); return; }   // 沒到長按時間：交給 click 選中
  if(ldDrag){ ldEndDrag(true); e.preventDefault(); return; }
  if(ldSlotPress){ ldSlotPress = null; return; }
  ldCancelPress();
}
async function lineupBoot(){
  if(!$("lineupDrawer")) return;
  await ldLoad(); ldRender();
  ldToggle(dockLineup.matches);
  dockLineup.addEventListener("change", event=>ldToggle(event.matches));
  setTimeout(ldFlushPending, 0);   // 文件完全缺失時，把預設陣容寫成 references/lineups/ 下的單文件
  $("ldHandle").addEventListener("click", () => ldToggle());
  $("ldClose").addEventListener("click", ldClose);
  $("ldRename").onclick=()=>ldStartRename(ldSelected);
  $("ldExport").onclick=()=>ldExportTeamFile(ldSelected);
  $("ldImport").onclick=ldImportTeamFile;
  function ldConfirmDelete(id){
    const team=ldTeam(id);
    if(team && confirm("確定刪除「"+peakContext.teamLabel(team.name)+"」？"))ldRemoveTeam(id);
  }
  $("ldDelete").onclick=()=>ldConfirmDelete(ldSelected);
  $("ldPanel").addEventListener("click", e => {
    if(performance.now() < ldSuppressClick){ e.preventDefault(); e.stopPropagation(); return; }
    if(e.target.closest("#ldAdd")){ ldAddTeam(); return; }
    const slot = e.target.closest(".ld-slot");
    if(slot){
      const k = slot.getAttribute("data-k");
      if(k) ldJump(k);
      else {
        const teamId = slot.getAttribute("data-team"), area = slot.getAttribute("data-area") || "main",
          idx = Number(slot.getAttribute("data-slot"));
        if(teamId && Number.isInteger(idx)){
          ldPickTarget = {team:teamId, area, slot:idx};
          libContext = "lineup";
          openLibrary();
        }
      }
      return;
    }
    const name=e.target.closest(".ld-name");
    if(name){
      if(name.readOnly && name.dataset.team!==ldSelected) ldSelectTeam(name.dataset.team);
      return;
    }
    const row = e.target.closest(".ld-titem");
    if(row) ldSelectTeam(row.getAttribute("data-team"));
  });
  $("ldPanel").addEventListener("pointerdown", ldSlotPressStart);
  $("ldPanel").addEventListener("pointerdown", ldTeamPressStart);
  $("ldPanel").addEventListener("contextmenu", e => {
    const row=e.target.closest(".ld-titem");
    if(row && row.querySelector(".ld-name").readOnly){
      e.preventDefault();ldCancelTeamPress();
      ldShowMenu(e.clientX,e.clientY,{kind:"team",team:row.dataset.team});
      return;
    }
    const slot = e.target.closest(".ld-slot.filled");
    if(!slot)return;
    e.preventDefault();
    if(slot){
      const team = slot.getAttribute("data-team"), area = slot.getAttribute("data-area") || "main",
        idx = Number(slot.getAttribute("data-slot"));
      if(team && Number.isInteger(idx)) ldShowMenu(e.clientX, e.clientY, {kind:"slot", team, area, slot:idx});
    }
  });
  $("ldPanel").addEventListener("change", e => {
    const inp = e.target.closest(".ld-name"); if(!inp) return;
    const t = ldTeam(inp.getAttribute("data-team")); if(!t) return;
    const v = String(inp.value || "").trim().slice(0, 16);
    if(!v){ inp.value = t.name; inp.readOnly = true; return; }
    if(ldTeams.some(x => x !== t && x.name === v)){
      inp.value = t.name; inp.readOnly = true;
      toast("已有同名陣容「" + v + "」，改名沒儲存"); return;
    }
    t.name = v; inp.value = v; inp.readOnly = true; ldSave();
  });
  $("ldPanel").addEventListener("keydown", e => {
    const inp = e.target.closest(".ld-name"); if(!inp) return;
    if(e.isComposing || e.keyCode===229)return;
    if(inp.readOnly)return;
    if(e.key === "Enter"){ e.preventDefault(); inp.blur(); }
    if(e.key === "Escape"){
      const t = ldTeam(inp.getAttribute("data-team"));
      if(t) inp.value = t.name;
      inp.readOnly = true;
      inp.blur();
    }
  });
  $("ldPanel").addEventListener("focusout", e => {
    const inp = e.target.closest(".ld-name"); if(!inp) return;
    const t = ldTeam(inp.getAttribute("data-team"));
    if(t) inp.value=peakContext.teamLabel(t.name);
    inp.readOnly = true;
  });
  $("ldPanel").addEventListener("focusin", e => {
    const inp = e.target.closest(".ld-name");
    if(!inp) return;
    const id = inp.getAttribute("data-team");
    if(id === ldSelected) return;
    ldSelectTeam(id, false);
    ldRenderGrid();
  });
  $("list").addEventListener("pointerdown", ldPressStart);
  $("list").addEventListener("dragstart", e => {
    const li = e.target.closest('li[data-k]');
    if(!li){ e.preventDefault(); return; }
    ldCancelPress();
    ldNativeKey = li.getAttribute("data-k");
    try { e.dataTransfer.effectAllowed = "copy"; e.dataTransfer.setData("text/plain", ldNativeKey); } catch(err){}
  });
  $("list").addEventListener("dragend", () => { ldNativeKey = null; ldClearDragHover(); });
  $("lineupDrawer").addEventListener("dragover", e => {
    if(!ldNativeKey || ldOpen) return;
    e.preventDefault();
    ldToggle(true);                 // 拖到右側「陣容」小抽屜才展開，列表裏輕拖不彈
  });
  $("ldPanel").addEventListener("dragover", e => {
    if(!ldNativeKey) return;
    const row = e.target.closest && e.target.closest(".ld-titem");
    if(!row) return;
    e.preventDefault();
    const id = row.getAttribute("data-team");
    if(id && id !== ldSelected) ldSelectTeam(id);
  });
  $("ldPanel").addEventListener("dragover", ldNativeOver);
  $("ldPanel").addEventListener("dragenter", ldNativeOver);
  $("ldPanel").addEventListener("dragleave", e => {
    const to = e.relatedTarget;
    if(!to || !to.closest || !to.closest(".ld-slot")) ldClearDragHover();
  });
  $("ldPanel").addEventListener("drop", ldNativeDrop);
  window.addEventListener("pointermove", ldPressMove, {passive:false});
  window.addEventListener("pointerup", ldPressEnd);
  window.addEventListener("blur", () => { ldCancelTeamPress(); if(ldTeamDrag) ldEndTeamDrag(false); });
  window.addEventListener("pointercancel", () => {
    if(ldTeamDrag) ldEndTeamDrag(false); else ldCancelTeamPress();
    if(ldDrag) ldEndDrag(false); else ldCancelPress();
  });
  peakRoot.addEventListener("touchmove", e => { if(ldDrag || ldTeamDrag) e.preventDefault(); }, {passive:false});
  $("list").addEventListener("contextmenu", e => { if(ldPress || ldDrag) e.preventDefault(); });
  $("ldMenu").addEventListener("click", e => {
    const btn = e.target.closest("button[data-act]");
    if(!btn) return;
    const ctx=ldMenuCtx;
    ldHideMenu();
    if(ctx?.kind==="team"){
      if(!ldTeam(ctx.team))return;
      if(btn.dataset.act==="ldRename")ldStartRename(ctx.team);
      if(btn.dataset.act==="ldExport")ldExportTeamFile(ctx.team);
      if(btn.dataset.act==="ldImport")$("ldImport").click();
      if(btn.dataset.act==="ldDelete")ldConfirmDelete(ctx.team);
    }else if(ctx)ldRemoveSlot(ctx.team,ctx.slot,ctx.area);
  });
  peakRoot.addEventListener("pointerdown", e => {
    if(!e.target.closest("#ldMenu")) ldHideMenu();
  }, true);
  peakRoot.addEventListener("scroll", ldHideMenu, true);
  window.addEventListener("resize", ldFitPanel);   // 窗口變高/變矮後重新決定面板縮放
  peakRoot.addEventListener("keydown", e => {
    if(e.key !== "Escape") return;
    if(e.target.closest && e.target.closest(".ld-name")) return;  // 正在改名時 Esc 只取消改寫，不收起抽屜
    ldHideMenu();
    if(ldOpen) ldClose();
  });
}
$("list").addEventListener("click", e => {
  if(performance.now() < ldSuppressClick){ e.preventDefault(); e.stopPropagation(); return; }
  if(e.target.closest("#addSpirit")){ libContext = "list"; openLibrary(); return; }
  const li = e.target.closest("li[data-k]"); if(li) select(li.dataset.k, true, {reveal:false});
});

$("systemsView").addEventListener("click", e => {
  if(e.target.closest(".addempty[data-plus]")){ openSystemWithSpirit(); return; }
  const edit = e.target.closest(".edit-system");
  if(edit){ openSystemManager("edit", edit.closest(".gseg").dataset.sysKey); return; }
  const c = e.target.closest(".gnode[data-k]"); if(c) select(c.dataset.k);
});
/* 相似定位 / 被剋制：左鍵空白（＋框）或「編輯」→ 庫面板挑精靈；點卡片跳轉；右鍵移出。
   兩塊共用同一套綁定，只有 kind 不同。 */
function bindPickBlock(boxId, kind){
  const box = $(boxId);
  if(!box) return;
  box.addEventListener("click", e => {
    if(e.target.closest(".addempty[data-plus], .addtile[data-plus]")){
      if(isMatchup(kind)) openCounterLibrary(kind); else openRoleLibrary();
      return;
    }
    const c = e.target.closest(".rolecard[data-id]");
    if(!c) return;
    if(e.target.closest(".rc-note")) openPickNote(kind,c.dataset.id);
    else select(c.dataset.id);
  });
  // 右鍵只彈菜單，點「移出本組」才真的刪（2026-12-06 用戶要求別一右鍵就刪）
  box.addEventListener("contextmenu", e => {
    const c = e.target.closest(".rolecard[data-id]");
    if(!c) return;                                // 空白處保留瀏覽器菜單（點＋即可添加）
    e.preventDefault();
    openPickMenu(kind, c.getAttribute("data-id"), e.clientX, e.clientY);
  });
}
bindPickBlock("roles", "role");
bindPickBlock("counters", "counter");
bindPickBlock("advantages", "advantage");
peakRoot.addEventListener("keydown", e => {
  if(!(e.target instanceof Element)) return;
  const p = e.target.closest(".addempty[data-plus], .addtile[data-plus]");
  if(p && (e.key === "Enter" || e.key === " ")){ e.preventDefault(); p.click(); }
});
$("btnEdit").addEventListener("click", openEditor);
$("editX").addEventListener("click", () => closeEditor());
let editBackdropDown = false;   // 這次點選的按下點是否在遮罩上（見下面的 mousedown/click 配對）
$("editModal").addEventListener("mousedown", e => { editBackdropDown = (e.target === e.currentTarget); });
// 只有「按下也在遮罩上」纔算點遮罩關閉：在備註框裏按住拖動、鬆手落到遮罩，
// 瀏覽器仍會派發一次 target=遮罩的 click，以前會順手把彈窗關掉、選中的文字白改了。
$("editModal").addEventListener("click", e => {
  const backdrop = e.target === e.currentTarget && editBackdropDown;
  editBackdropDown = false;
  if(backdrop) closeEditor();
});
$("sysAddTerm").addEventListener("click", () => {clearBrush();stopPaste();cancelLinkMode();openTermPicker()});
$("btnSysSync").hidden=true;
$("dirCount").addEventListener("click", () => {
  if(isDesktop()){ desktopCall("open_systems_dir").catch(() => {}); return; }
  refreshDirCount(true);
});
$("dirCount").addEventListener("keydown", e => {
  if(e.key !== "Enter" && e.key !== " ") return;
  e.preventDefault();
  if(isDesktop()){ desktopCall("open_systems_dir").catch(() => {}); return; }
  refreshDirCount(true);
});
// Private backup travels between origins without publishing personal notes.
const peakWorkspaceKey="seer7.peak.workspace.v1";
const peakBackupKeys=()=>[peakWorkspaceKey,EDIT_KEY,SYS_KEY,DEL_KEY,EDGE_KEY,LIB_KEY,
  ROLE_KEY,COUNTER_KEY,SOUL_TAGS_KEY,GLOSSARY_EXTRA_KEY,RACE_ADV_KEY,NOTE_SHOW_KEY];
async function savePeakBackup(){
  if($("editModal").classList.contains("on") && !commitEditor())return false;
  clearTimeout(ldSaveTimer);
  clearTimeout(projectSaveTimer);
  await Promise.all([ldSaveChain,projectSaveChain]);
  if(ldNeedsFlush && !await ldSaveNow())return false;
  if(projectDirty && !await projectSaveNow())return false;
  const values=Object.fromEntries(peakBackupKeys().map(k=>[k,localStorage.getItem(k)]));
  values[peakWorkspaceKey]=JSON.stringify(peakContext.peakSnapshot());
  downloadSystems(JSON.stringify({format:"seer7-private-v1",values}),
    "seer7-private-"+new Date().toISOString().replace(/[:.]/g,"-")+".json");
  peakContext.peakGuard?.exported();
  return true;
}
peakContext.exportPeakBackup=savePeakBackup;
$("peakBackup").onclick=async()=>{
  if(!await savePeakBackup())alert("尚未完成備份，請檢查編輯內容及瀏覽器儲存空間。");
};
$("peakRestore").onclick=()=>{
  const input=document.createElement("input");
  input.type="file";
  input.accept=".json";
  input.onchange=async()=>{
    if(!input.files.length)return;
    try{
      const {format,values}=JSON.parse(await input.files[0].text());
      const keys=peakBackupKeys();
      if(format!=="seer7-private-v1")throw Error();
      for(const k of keys)if(values[k]!==null){
        if(typeof values[k]!=="string")throw Error();
        JSON.parse(values[k]);
      }
      const ws=JSON.parse(values[peakWorkspaceKey]);
      if(!ws.teams||!ws.systems||!ws.state||!ws.edits)throw Error();
      if(!confirm("只匯入自己建立的備份。將取代此網站的巔峰備註、精靈編輯、陣容及體系，並先下載目前的備份。確定還原？"))return;
      if(!await savePeakBackup())throw Error();
      const before=keys.map(k=>localStorage.getItem(k));
      const write=(k,v)=>v===null?localStorage.removeItem(k):localStorage.setItem(k,v);
      try{for(const k of keys)write(k,values[k]);}
      catch(e){
        keys.forEach(k=>localStorage.removeItem(k));
        keys.forEach((k,i)=>write(k,before[i]));
        throw e;
      }
      setTimeout(()=>location.reload(),250);
    }catch(e){alert("無法還原，請確認巔峰備份格式及瀏覽器儲存空間。");}
  };
  input.click();
};
$("btnNote").addEventListener("click", toggleShowNote);
$("btnDelSpirit").addEventListener("click", () => {
  const n = nodeOf(state.sel); if(!n) return;
  markDeleted(n.k, !isDeleted(n.k)); closeEditor(false); renderAll();
});
$("fields").addEventListener("click", e => {
  e.__inEditor = true;     // 告訴 document 的“點外面收菜單”別管這一下
  const addOwn = e.target.closest(".addown");
  if(addOwn){
    // 「＋特色」按下就是在原位變輸入框（2026-12-11 用戶要求：不再先彈常用項菜單）
    peakRoot.querySelectorAll("#fields .chipmenu").forEach(m => m.hidden = true);
    addOwnChip(addOwn); return;
  }
  const ownChip = e.target.closest(".echip.own");
  if(ownChip && !e.target.closest("b")){ editOwnChip(ownChip); return; }
  const add = e.target.closest(".addchip");
  if(add){
    const box = add.closest(".chipeditor"), menu = box.querySelector(".chipmenu");
    const open = menu.hidden;
    peakRoot.querySelectorAll("#fields .chipmenu").forEach(m => m.hidden = true);
    if(open){ menu.hidden = false; const q = menu.querySelector(".chipq"); if(q){ q.value=""; filterOpts(menu,""); q.focus(); } }
    return;
  }
  const px = e.target.closest(".ownp .px");
  if(px){ delRolePreset(px.closest(".ownp").getAttribute("data-v")); return; }
  const editRow = e.target.closest(".chipeditrow");
  if(editRow){ startPresetEdit(editRow); return; }
  const opt = e.target.closest(".chipopt");
  if(opt && !opt.disabled && !opt.classList.contains("used")){
    // 快捷詞面板裏的選項：填進已經打開的輸入框並提交；沒有輸入框就先開一個
    if(opt.closest(".ownmenu")){
      const box = opt.closest(".chipeditor");
      let inp = box.querySelector(".owninput");
      if(!inp){ addOwnChip(box.querySelector(".addown")); inp = box.querySelector(".owninput"); }
      if(inp){ inp.value = opt.getAttribute("data-v"); commitOwnChip(inp); }
      return;
    }
    addChip(opt); return;
  }
  const x = e.target.closest(".echip b");
  if(x) removeChip(x.closest(".echip"));
});
$("fields").addEventListener("input", e => {
  const q = e.target.closest(".chipq"); if(q) filterOpts(q.closest(".chipmenu"), q.value);
});
// 快捷詞面板點下去別讓輸入框失焦：空值 blur 會把輸入框和麪板一起收走，click 就落空了
$("fields").addEventListener("mousedown", e => {
  if(e.target.closest(".ownmenu .chipopt") || e.target.closest(".owncancel")) e.preventDefault();
});
peakRoot.addEventListener("click", e => {
  if(!(e.target instanceof Element)) return;
  if(e.__inEditor) return;      // 面板裏的點選（「編輯」那一行會把自己換掉，closest 會失效）
  if(e.target.closest(".chipeditor")) return;
  peakRoot.querySelectorAll("#fields .chipmenu").forEach(m => m.hidden = true);
});
function filterOpts(menu, q){
  const n = String(q||"").trim().toLowerCase();
  menu.querySelectorAll(".chipopt").forEach(b => { b.style.display = !n || b.textContent.toLowerCase().includes(n) ? "" : "none"; });
}
function addChip(opt){
  const box = opt.closest(".chipeditor"), key = box.getAttribute("data-key");
  const spec = FIELDS.find(f=>f.key===key) || {};
  const max = spec.max != null ? spec.max : (spec.max_items || 99);
  if(key !== "roles" && box.querySelectorAll(".echip").length >= max){ $("editErr").textContent = (spec.label||"該字段") + " 最多 " + max + " 個"; return; }
  const v = opt.getAttribute("data-v");
  const chip = document.createElement("span");
  chip.className = "echip"; chip.setAttribute("data-v", v);
  chip.innerHTML = esc(v) + "<b>×</b>";
  box.querySelector(".chipbox").insertBefore(chip, box.querySelector(".addchip"));
  opt.disabled = true;
  box.querySelector(".chipmenu").hidden = true;   // 選完即收起，避免遮住下方按鈕
  $("editErr").textContent = "";
}
/* 「＋特色」：新增一條可編輯的自定義定位；上限與長度都讀 schema，不寫死 */
function roleSpec(){ return ROLE_FIELD; }
function roleLimit(name, dflt){
  const hit = ROLE_LIMIT_KEYS[name];
  if(!hit) return dflt;
  const spec = roleSpec(), lim = SCHEMA.limits || {};
  if(typeof spec[hit[0]] === "number") return spec[hit[0]];
  if(typeof lim[hit[1]] === "number") return lim[hit[1]];
  return dflt != null ? dflt : hit[2];
}
function addOwnChip(btn){
  const box = btn.closest(".chipeditor");
  const pending = box.querySelector(".owninput");
  if(pending){ pending.focus(); return; }   // 已經有一個沒填完的輸入框，只聚焦，不再疊一個
  const inp = document.createElement("input");
  inp.className = "owninput";
  inp.maxLength = roleLimit("custom_len", 20);
  inp.placeholder = "輸入定位，如 主力";
  inp.addEventListener("keydown", ev => {
    if(ev.key === "Enter"){ ev.preventDefault(); commitOwnChip(inp); }
    else if(ev.key === "Escape"){ dropQuick(inp); inp.remove(); }
  });
  inp.addEventListener("blur", () => commitOwnChip(inp));
  // 輸入框頂掉「＋特色」原來的位置，按鈕仍在它後面，等於「變輸入框 + 再給一個特色」
  const bar = box.querySelector(".chipbox");
  const anchor = btn && btn.classList.contains("addown") ? btn : box.querySelector(".addown");
  if(anchor) bar.insertBefore(inp, anchor); else bar.appendChild(inp);
  // 快捷詞跟「＋分類」同一個下拉麪板，開輸入框時一起彈出來
  const menu = box.querySelector(".ownmenu");
  if(menu){
    peakRoot.querySelectorAll("#fields .chipmenu").forEach(m => m.hidden = true);
    refreshOwnMenu(box);            // 已用過的詞按當前 chips 置灰
    const q = menu.querySelector(".chipq");
    if(q){ q.value = ""; filterOpts(menu, ""); }
    menu.hidden = false;
  }
  $("editErr").textContent = "";
  inp.focus();
}
/* 輸入框收掉時把快捷詞面板一起收起 */
function dropQuick(inp){
  const box = inp && inp.closest ? inp.closest(".chipeditor") : null;
  const menu = box && box.querySelector(".ownmenu");
  if(menu) menu.hidden = true;
}
/* ——— 快捷特色詞的增刪（2026-12-11 用戶要求：× 刪、末行「編輯」加） ———
   列表落在 state/role_presets.json，構建時回灌 DATA.editor.role_presets。 */
let presetDirty = false;
function ownMenuOf(box){ return box && box.querySelector(".ownmenu"); }
function refreshOwnMenu(box){
  const menu = ownMenuOf(box);
  if(!menu) return;
  const cur = Array.from(box.querySelectorAll(".echip")).map(c => c.getAttribute("data-v"));
  const q = menu.querySelector(".chipq");
  menu.querySelector(".chipopts").innerHTML = ownOptsHtml(cur);
  if(q) filterOpts(menu, q.value);
}
function markPresetDirty(){
  peakContext.peakGuard?.changed("定位分類");
  presetDirty = true;
  try{ scheduleProjectSave(); }catch(e){}
}
function delRolePreset(v){
  const list = rolePresets().filter(x => x !== String(v));
  ROLE_PRESETS = list;
  const box = peakRoot.querySelector('#fields .chipeditor[data-key="roles"]');
  refreshOwnMenu(box);
  markPresetDirty();
}
function addRolePreset(v){
  v = String(v || "").trim();
  if(!v) return false;
  const maxLen = roleLimit("custom_len", 20);
  if(v.length > maxLen){ $("editErr").textContent = "快捷詞最多 " + maxLen + " 字"; return false; }
  const list = rolePresets();
  if(list.includes(v)){ $("editErr").textContent = "「" + v + "」已經在快捷詞裏了"; return false; }
  ROLE_PRESETS = list.concat(v);
  const box = peakRoot.querySelector('#fields .chipeditor[data-key="roles"]');
  refreshOwnMenu(box);
  $("editErr").textContent = "";
  markPresetDirty();
  return true;
}
/* 末行「編輯」就地變輸入框（旁邊帶個 × 取消）：回車加詞，Esc / × / 失焦退出 */
function startPresetEdit(row){
  const wrap = document.createElement("div");
  wrap.className = "ownaddrow";
  wrap.innerHTML = `<input type="text" class="chipq ownadd" placeholder="新的快捷詞…" maxlength="${roleLimit("custom_len", 20)}">` +
    `<b class="px owncancel" title="取消">×</b>`;
  row.replaceWith(wrap);
  const inp = wrap.querySelector(".ownadd");
  inp.focus();
  let done = false;
  const back = () => {
    if(done) return;
    done = true;
    if(wrap.isConnected) wrap.replaceWith(editRowBtn());
  };
  wrap.querySelector(".owncancel").addEventListener("click", ev => { ev.preventDefault(); back(); });
  inp.addEventListener("keydown", ev => {
    if(ev.key === "Enter"){
      ev.preventDefault();
      const v = String(inp.value || "").trim();
      if(addRolePreset(v)){ done = true; }     // addRolePreset 會整塊重畫列表
    }else if(ev.key === "Escape"){ back(); }
  });
  inp.addEventListener("blur", () => {
    if(done) return;
    const v = String(inp.value || "").trim();
    if(v){
      // 加詞失敗（重名／超長）時把輸入框留下並重新聚焦，別讓剛打的字白白消失；
      // 成功時 refreshOwnMenu 會重畫列表、輸入框隨父節點一起消失，先置 done 防止重入
      done = true;
      if(!addRolePreset(v)){ done = false; inp.focus(); inp.select(); }
      return;
    }
    back();
  });
}
function editRowBtn(){
  const b = document.createElement("button");
  b.type = "button";
  b.className = "chipopt chipeditrow";
  b.setAttribute("data-edit", "1");
  b.textContent = "編輯";
  return b;
}
function makeOwnChip(text){
  const chip = document.createElement("span");
  chip.className = "echip own"; chip.dataset.v = text; chip.title = "點文字可修改";
  chip.innerHTML = esc(text) + "<b>×</b>";
  return chip;
}
function commitOwnChip(inp, restore){
  if(!inp.isConnected || inp.dataset.committing) return;
  inp.dataset.committing = "1"; // replaceWith 也會觸發 blur
  let v = String(inp.value || "").trim();
  if(!v){
    // 編輯既有標籤時清空＝取消編輯，還原原值；新增時才真正丟棄。
    // 空值丟棄時不要連帶收起快捷詞面板：點面板裏的「編輯」會讓輸入框先失焦，
    // 面板一收 click 就落在空處，表現成「點編輯沒反應」（2026-12-11 用戶反饋）。
    if(restore) inp.replaceWith(makeOwnChip(restore)); else inp.remove();
    return;
  }
  const maxLen = roleLimit("custom_len", 20);
  if(v.length > maxLen){
    v = v.slice(0, maxLen);
    $("editErr").textContent = "特色超過 " + maxLen + " 字，已截斷";
  }else{
    $("editErr").textContent = "";
  }
  dropQuick(inp);
  inp.replaceWith(makeOwnChip(v));
}
function editOwnChip(chip){
  const old = chip.getAttribute("data-v") || "";
  const inp = document.createElement("input");
  inp.className = "owninput";
  inp.maxLength = roleLimit("custom_len", 20);
  inp.value = old;
  inp.addEventListener("keydown", ev => {
    if(ev.key === "Enter"){ ev.preventDefault(); commitOwnChip(inp, old); }
    else if(ev.key === "Escape"){ inp.replaceWith(makeOwnChip(old)); }
  });
  inp.addEventListener("blur", () => commitOwnChip(inp, old));
  chip.replaceWith(inp);
  inp.focus(); inp.select();
}
function removeChip(chip){
  const box = chip.closest(".chipeditor");
  const v = chip.getAttribute("data-v");
  const opt = Array.from(box.querySelectorAll(".chipopt")).find(b=>b.getAttribute("data-v")===v);
  chip.remove(); if(opt) opt.disabled = false;
  if(box && box.classList.contains("roles")){
    // 刪掉分類標籤後，把菜單裏對應項解禁（定位組共用一份分類詞表）
    const all = Array.from(box.querySelectorAll(".echip")).map(x => x.getAttribute("data-v"));
    box.querySelectorAll(".chipopt").forEach(b => { b.disabled = all.includes(b.getAttribute("data-v")); });
  }
}

$("btnSys").addEventListener("click", () => openSystemManager("create"));
$("libX").addEventListener("click", closeLibrary);
// 只在按下和放開都位於遮罩時關閉，避免拖曳誤關。
for(const [id,close] of [["libModal",closeLibrary],["skillModal",closeSkillPicker],["sysModal",closeSystemManager]]){
  const modal=$(id);
  let outside=false;
  modal.addEventListener("pointerdown",e=>{outside=e.button===0 && e.target===modal});
  modal.addEventListener("click",e=>{
    if(outside && e.target===modal)close();
    outside=false;
  });
}
$("libQ").addEventListener("input", () => renderLibraryResults(true));
$("libFilterBtn").addEventListener("click", e => {
  e.stopPropagation();
  const p = $("libFilterPanel");
  if(p.hidden) openLibFilterPanel(); else closeLibFilterPanel();
});
$("libFClose").addEventListener("click", closeLibFilterPanel);
$("libFReset").addEventListener("click", () => { resetLibFilter(); applyLibFilter(); });
$("libFBody").addEventListener("click", e => {
  const b = e.target.closest(".fopt"); if(!b) return;
  const g = b.dataset.g, v = b.dataset.v;
  if(g === "attr" || g === "tags"){
    const set = LIB_FILTER[g];
    if(g === "attr") toggleAttrRolling(set, v, 2);
    else if(set.has(v)) set.delete(v); else set.add(v);
    if(g === "attr") syncAttrButtons("libFBody", set);
    else b.classList.toggle("on", set.has(v));
    applyLibFilter();
  }
});
$("libChips").addEventListener("click", e => {
  const c = e.target.closest(".fchip"); if(!c) return;
  const g = c.dataset.g, v = c.dataset.v;
  if(g === "rating"){ LIB_FILTER.rating = ""; const i = $("libFRating"); if(i) i.value = ""; }
  else if(LIB_FILTER[g]) LIB_FILTER[g].delete(v);
  applyLibFilter();
  if(!$("libFilterPanel").hidden) renderLibFilterPanel();
});
$("libOnly").addEventListener("change", e => {
  libOnly = !!e.target.checked;
  renderLibraryResults(true);
});
/* 排序按鈕：一次點選在正序／倒序之間切換，文字跟着變，預設倒序 */
function paintLibSort(){
  const btn = $("libSort");
  if(!btn) return;
  btn.textContent = libSort === "desc" ? "序號 ↓" : "序號 ↑";
  btn.title = libSort === "desc"
    ? "當前倒序（序號大的在前），點一下切正序"
    : "當前正序（序號小的在前），點一下切倒序";
}
$("libSort").addEventListener("click", () => {
  libSort = libSort === "desc" ? "asc" : "desc";
  paintLibSort();
  renderLibraryResults(true);
});
$("libResults").addEventListener("scroll", e => {
  const box = e.currentTarget;
  if(!libHasMore || !$("libModal").classList.contains("on")) return;
  if(box.scrollHeight - box.clientHeight - box.scrollTop > 400) return;
  const prev = box.childElementCount;
  libLimit += LIB_PAGE;
  renderLibraryResults(false, prev);
}, {passive:true});
$("libResults").addEventListener("click", e => {
  const rm = e.target.closest("button[data-remove]");
  if(rm){ removeFromPick(rm.getAttribute("data-pick") || "role", rm.getAttribute("data-remove")); return; }
  const b = e.target.closest("button[data-add]");
  if(b && !b.disabled) addFromLibrary(b.getAttribute("data-add"),b);
});
$("nodeMenu").addEventListener("click", e => {
  const b = e.target.closest("button[data-act]"); if(!b || nodeMenuId == null) return;
  const id = nodeMenuId, act = b.getAttribute("data-act");
  if(act === "del") removeNode(id);
  else if(act === "skill") openSkillPicker(id);
  else if(act === "term") openTermPicker(id);
  else startLinkMode(id);
  closeNodeMenu();
});
$("termMenu").addEventListener("click", e => {
  const b = e.target.closest("button[data-act]"); if(!b || termMenuId == null) return;
  const name = termMenuId, act = b.getAttribute("data-act");
  if(act === "del") removeTermCard(name);
  else startLinkMode(termKeyOf(name));
  $("termMenu").hidden = true; termMenuId = null;
});
$("skMenu").addEventListener("click", e => {
  const b = e.target.closest("button[data-act]"); if(!b || nodeMenuId == null) return;
  const key = nodeMenuId, act = b.getAttribute("data-act");
  if(act === "del") removeSkill(key);
  else startLinkMode(key);
  closeSkMenu();
});
/* 技能效果小卡：停留即可看，點選可釘住；拖動畫布或移動時自動收起。 */
let skTipPinned = null;
function skillFromKey(key){
  const m = /^s:(\d+):(\d+|n[^:]*)$/.exec(String(key || ""));
  if(!m) return null;
  const pet = Number(m[1]);
  const sid = /^\d+$/.test(m[2]) ? Number(m[2]) : 0;
  const sk = {key: String(key), pet, sid, name: ""};
  const known = isSkillKey(key) ? skillByKey(key) : null;
  if(known) sk.name = known.name || "";
  return resolveSkill(sk);
}
function skillTipHead(row){
  const name = row ? row.n : "技能";
  return [name, row && row.cat, row && row.cat === "屬性技能" ? "" : (row && row.t)]
    .filter(Boolean).join(" · ");
}
function fillSkillTip(row){
  $("skTipH").textContent = skillTipHead(row);
  $("skTipE").textContent =
    (row && String(row.e || "").trim()) || "（暫無效果描述）";
}
function showSkillTip(card){
  const tip = $("skTip");
  if(!tip || !card) return;
  const row = skillFromKey(card.getAttribute("data-skey"));
  fillSkillTip(row);
  tip.hidden = false;
  const r = card.getBoundingClientRect();
  const w = tip.offsetWidth || 286, h = tip.offsetHeight || 120;
  let x = r.right + 10;
  if(x + w > window.innerWidth - 8) x = Math.max(8, r.left - w - 10);
  let y = Math.min(Math.max(8, r.top), Math.max(8, window.innerHeight - h - 8));
  tip.style.left = x + "px";
  tip.style.top = y + "px";
}
function hideSkillTip(){ const t = $("skTip"); if(t) t.hidden = true; }
/* 剛添加的技能卡：指針已經壓在它上面了，先別自動彈效果，等指針離開再恢復 */
let tipMuteKey = null;
function muteTipFor(key){ tipMuteKey = String(key || ""); }
function isTipMuted(card){
  return !!tipMuteKey && card && String(card.getAttribute("data-skey")) === tipMuteKey;
}
peakRoot.addEventListener("mouseover", e => {
  if(pickGhost) return;                       // 拖拽中不彈任何提示
  const card = e.target.closest(".skcard");
  if(!card) return;
  if(isTipMuted(card)) return;
  if(skTipPinned && skTipPinned !== card) return;
  showSkillTip(card);
});
peakRoot.addEventListener("mouseout", e => {
  if(pickGhost) return;
  const card = e.target.closest(".skcard");
  if(!card) return;
  if(isTipMuted(card)){ tipMuteKey = null; return; }   // 指針離開過就解除靜默
  if(skTipPinned) return;
  hideSkillTip();
});
peakRoot.addEventListener("click", e => {
  if(!(e.target instanceof Element)) return;
  if(pickGhost) return;
  const card = e.target.closest(".skcard");
  if(!card){ if(skTipPinned){ skTipPinned = null; hideSkillTip(); } return; }
  if(skTipPinned === card){ skTipPinned = null; hideSkillTip(); }
  else { skTipPinned = card; showSkillTip(card); }
});

/* 長按 / 滑動技能行 → 一張「手上的」技能卡實時跟隨指針，鬆手落在畫布上；
   輕點＝按預設位置直接添加。外層只改 left/top（不做任何過渡，寫多少跟多少），
   入場縮放放在內層卡片上，兩者互不干擾。 */
let pickPress = null, pickGhost = null, pickCarried = false;
const GHOST_W0 = () => GEO.skW, GHOST_H0 = () => GEO.skH;
let ghostRect = null, ghostW = GHOST_W0, ghostH = GHOST_H0;
const PICK_HOLD_MS = 220, PICK_MOVE_TOL = 8;
function cancelPickPress(){
  if(pickPress && pickPress.timer) clearTimeout(pickPress.timer);
  pickPress = null;
}
function canvasEl(){ return $("sysCanvas"); }
function setDropHint(on){
  const c = canvasEl();
  peakPage.classList.toggle("picking", !!pickGhost);
  if(!c) return;
  c.classList.toggle("drop-hot", !!on);
  if(pickGhost) pickGhost.el.classList.toggle("over", !!on);
}
function startPickCarry(press, cx, cy){
  if(pickGhost) return;
  cancelPickPress();
  pickCarried = true;                    // 本次按下已用於拖拽，隨後的 click 不再添加
  const kind = (press && press.kind) || "skill";
  const wrap = document.createElement("div");
  if(kind === "term"){
    const info = TERM_DATA[press.name] || [];
    wrap.innerHTML = `<div class="cterm ro" style="position:static;left:auto;top:auto;
      width:${TERM_CARD_W}px;box-sizing:border-box">
      <b>${esc(press.name)}</b><span>${esc(String(info[0] || "（詞典裏沒有這條釋義）"))}</span></div>`;
  }else{
    wrap.innerHTML = skillCardHtml({key:skillKeyOf(skillPickerPet, press.row), pet:skillPickerPet,
      sid:Number(press.row.id)||0, name:String(press.row.n||""), x:0, y:0}, "skcard");
  }
  const card = wrap.firstElementChild;
  if(!card) return;
  const ghost = document.createElement("div");
  ghost.className = "pick-ghost";
  ghost.appendChild(card);
  // 先按估算尺寸就位再掛載，避免"掛載後同一幀再定位"被合成層吞掉
  ghost.style.left = Math.round(cx - GHOST_W0()/2) + "px";
  ghost.style.top = Math.round(cy - GHOST_H0()/2) + "px";
  peakBody.appendChild(ghost);
  ghostW = ghost.offsetWidth || GEO.skW;
  ghostH = ghost.offsetHeight || 70;
  if(kind === "term"){ ghostW = ghost.offsetWidth || TERM_CARD_W; ghostH = ghost.offsetHeight || 96; }
  pickGhost = {el: ghost, kind, name: press.name || "", row: press.row || null,
    w: ghostW, h: ghostH, tipW: 0, tipH: 0};
  const c = canvasEl();
  ghostRect = c ? c.getBoundingClientRect() : null;
  if(kind === "term") closeTermPicker();  // 拿起的同時收起列表
  else closeSkillPicker();
  setDropHint(false);
  movePickGhost(cx, cy);
}
/* 指針移動只記錄座標，真正的定位在下一幀統一寫一次：
   pointerrawupdate + pointermove 一幀可能來十幾個事件，逐個寫樣式反而卡。 */
let ghostRaf = 0, ghostTimer = 0, ghostX = 0, ghostY = 0;
function movePickGhost(cx, cy){
  if(!pickGhost) return;
  ghostX = cx; ghostY = cy;
  if(ghostRaf || ghostTimer) return;
  ghostRaf = requestAnimationFrame(applyGhostPos);
  // 兜底：合成器暫停/後臺標籤時 rAF 可能不來，40ms 後同步補一次
  ghostTimer = setTimeout(applyGhostPos, 40);
}
function applyGhostPos(){
  if(ghostRaf){ cancelAnimationFrame(ghostRaf); ghostRaf = 0; }
  if(ghostTimer){ clearTimeout(ghostTimer); ghostTimer = 0; }
  if(!pickGhost) return;
  // 卡片中心對準指針，與鬆手後的落點一致（所見即所得）。
  // 定位用 left/top：transform 的更新在這套頁面裏不會帶回重排/重繪，容易出現"卡住不動"。
  pickGhost.el.style.left = Math.round(ghostX - pickGhost.w/2) + "px";
  pickGhost.el.style.top = Math.round(ghostY - pickGhost.h/2) + "px";
  const r = ghostRect;
  if(!r) return;
  const hot = ghostX >= r.left && ghostX <= r.right && ghostY >= r.top && ghostY <= r.bottom;
  if(hot !== pickGhost.hot){ pickGhost.hot = hot; setDropHint(hot); }
}
function dropPickGhost(cx, cy){
  const g = pickGhost;
  pickGhost = null;
  if(ghostRaf){ cancelAnimationFrame(ghostRaf); ghostRaf = 0; }
  if(ghostTimer){ clearTimeout(ghostTimer); ghostTimer = 0; }
  hideSkillTip();
  if(g) g.el.remove();
  const c = canvasEl();
  peakPage.classList.remove("picking");
  if(c) c.classList.remove("drop-hot");
  if(!g) return;
  const r = ghostRect || (c ? c.getBoundingClientRect() : null);
  if(!c || !r) return;
  const inside = cx >= r.left && cx <= r.right && cy >= r.top && cy <= r.bottom;
  if(!inside){ toast("沒落在畫布上，已取消"); return; }
  const k = sysZoom || 1;
  // 畫布可滾動：鬆手座標要加回 scrollLeft/Top，否則滾動後放下的卡片會整體左移
  const at = {x:(cx - r.left + c.scrollLeft)/k - g.w/2,
              y:(cy - r.top + c.scrollTop)/k - g.h/2};
  if(g.kind === "term") addTermCard(g.name, {x: Math.max(4, at.x), y: Math.max(4, at.y)});
  else addSkillToCanvas(skillPickerPet, g.row, at);
}
function cancelPickGhost(){
  if(ghostRaf){ cancelAnimationFrame(ghostRaf); ghostRaf = 0; }
  if(ghostTimer){ clearTimeout(ghostTimer); ghostTimer = 0; }
  if(pickGhost){ pickGhost.el.remove(); pickGhost = null; }
  hideSkillTip();
  const c = canvasEl();
  peakPage.classList.remove("picking");
  if(c) c.classList.remove("drop-hot");
  cancelPickPress();
}
$("skillList").addEventListener("pointerdown", e => {
  const btn = e.target.closest(".spick");
  if(!btn || btn.disabled) return;
  const row = skillPickerRows[Number(btn.getAttribute("data-i"))];
  if(!row) return;
  pickCarried = false;                   // 每次按下都重置「剛纔在拖」的標記
  pickPress = {row, x:e.clientX, y:e.clientY, timer:null};
  pickPress.timer = setTimeout(() => {
    if(!pickPress) return;
    startPickCarry(pickPress, pickPress.x, pickPress.y);
  }, PICK_HOLD_MS);
});
/* pointerrawupdate 在支持的瀏覽器裏給出更高頻的座標，拖拽更貼手；不支持時退回 pointermove */
window.addEventListener("pointerrawupdate", e => {
  if(pickGhost) movePickGhost(e.clientX, e.clientY);
});
window.addEventListener("pointermove", e => {
  if(pickGhost){ movePickGhost(e.clientX, e.clientY); return; }   // 已在手上：每次移動直接跟
  if(!pickPress) return;
  if(Math.hypot(e.clientX - pickPress.x, e.clientY - pickPress.y) > PICK_MOVE_TOL)
    startPickCarry(pickPress, e.clientX, e.clientY);
}, {passive:true});
window.addEventListener("pointerup", e => {
  if(pickGhost){ dropPickGhost(e.clientX, e.clientY); return; }
  cancelPickPress();
});
window.addEventListener("pointercancel", cancelPickGhost);
window.addEventListener("keydown", e => { if(e.key === "Escape" && pickGhost) cancelPickGhost(); });
window.addEventListener("blur", () => { if(pickGhost) cancelPickGhost(); });
$("skillX").addEventListener("click", closeSkillPicker);
$("skillCloseBtn").addEventListener("click", closeSkillPicker);
$("skillOnlyKey").addEventListener("change", e => {
  skillOnlyKey = !!e.target.checked;
  try{ localStorage.setItem("seer.skillOnlyKey", skillOnlyKey ? "1" : "0"); }catch(err){}
  renderSkillList();
});
$("skillList").addEventListener("click", e => {
  const btn = e.target.closest(".spick"); if(!btn || btn.disabled) return;
  if(pickCarried){ pickCarried = false; return; }   // 剛纔是在拖，不是點
  const row = skillPickerRows[Number(btn.getAttribute("data-i"))];
  if(!row) return;
  addSkillToCanvas(skillPickerPet, row);
  closeSkillPicker();                        // 加一張就收起，接着要加再開
});
$("sysX").addEventListener("click", closeSystemManager);
$("sysDelete").addEventListener("click", deleteSystem);
$("edgeMenu").addEventListener("click", e => {
  const b = e.target.closest("button[data-act]"); if(!b) return;
  const act = b.getAttribute("data-act");
  if(act==="copy"||act==="cut")copyWire(act==="cut");
  else if(act === "edit") openEdgeEditor();
  else if(act === "color"){
    const i = edgeMenuIndex, pos = edgeMenuPos;   // closeEdgeMenu 不改 index，但先取值更穩
    closeEdgeMenu(); openEdgeColor(i, pos.x, pos.y);
  }else deleteEdge();
});
$("edgeColor").addEventListener("click", e => {
  const b = e.target.closest("button[data-color]"); if(!b) return;
  setEdgeColor(b.getAttribute("data-color"));
});
$("edgeColorInput").addEventListener("change", e => setEdgeColor(e.target.value));
$("edgeOk").addEventListener("click", saveEdgeNote);
$("edgeCancel").addEventListener("click", closeEdgeEditor);
$("systemsView").addEventListener("contextmenu", e => {
  const seg = e.target.closest(".gseg[data-sys-key]");
  if(!seg){ closeSysCtxMenu(); return; }  // 標題等非體系區塊保留瀏覽器菜單
  e.preventDefault();
  openSysCtxMenu(seg.getAttribute("data-sys-key"), e.clientX, e.clientY);
});
$("pickMenu").addEventListener("click", e => {
  const b = e.target.closest("button[data-act]");
  if(!b || !pickMenuCtx) return;
  const ctx = pickMenuCtx;
  closePickMenu();
  const act = b.getAttribute("data-act");
  if(act === "remove") removeFromPick(ctx.kind, ctx.id);
  else if(act === "note") openPickNote(ctx.kind, ctx.id);
});
$("sysCtxMenu").addEventListener("click", e => {
  const b = e.target.closest("button[data-act]");
  if(!b || sysCtxKey == null) return;
  const key = sysCtxKey;
  closeSysCtxMenu();
  const act = b.getAttribute("data-act");
  if(act === "edit") openSystemManager("edit", key);
  // 「添加體系」：新建一個空體系，畫布上已經放着當前這隻圖鑑精靈（2026-12-06 用戶要求）
  else if(act === "add") openSystemWithSpirit();
});
peakRoot.addEventListener("click", e => {
  if(!(e.target instanceof Element)) return;
  if(!e.target.closest(".edgemenu")) closeAllMenus();
  // 取色面板由菜單點開，同一次點選不能立刻關掉它
  if(!e.target.closest("#edgeColor") && !e.target.closest("#edgeMenu")) closeEdgeColor();
  if(!e.target.closest("#nodeMenu") && !e.target.closest(".cnode")) closeNodeMenu();
  if(!e.target.closest("#pickMenu")) closePickMenu();
  if(!e.target.closest("#noteMenu") && !e.target.closest(".cnote")) closeNoteMenu();
  if(!e.target.closest("#sysCtxMenu")) closeSysCtxMenu();
});
// 頁面或體系圖滾動/滾輪時收起，避免菜單懸在舊位置。
peakRoot.addEventListener("scroll", () => closeSysCtxMenu(), { capture: true, passive: true });
window.addEventListener("wheel", () => closeSysCtxMenu(), { capture: true, passive: true });
// 魂印老/新版本：整塊開關點一下切換，和深色模式開關同一交互
peakRoot.addEventListener("click", e => {
  if(!(e.target instanceof Element)) return;
  const b = e.target.closest("[data-soul-toggle]");
  if(!b) return;
  e.preventDefault();
  e.stopPropagation();
  if(b.getAttribute("aria-pressed")==="true")return;
  setSoulVariant(b.dataset.soulPet,b.dataset.soulToggle);
  peakRoot.querySelector('.soulboost [aria-pressed="true"]')?.focus({preventScroll:true});
});
document.addEventListener("keydown", e => {
  if(panel.hidden || peakRoot.querySelector("dialog[open]") || document.querySelector("dialog[open]"))return;
  if(e.key === "Escape"){
    // 最上層優先：右鍵菜單 → 名詞選擇器 → 技能選擇 → 圖鑑 → 體系管理 → 編輯精靈
    const menus = ["edgeMenu","nodeMenu","skMenu","noteMenu","termMenu","sysCtxMenu","edgeColor"];
    if(menus.some(id => !$(id).hidden)){ closeAllMenus(); return; }

    if($("termPick") && $("termPick").classList.contains("on")){ closeTermPicker(); return; }
    if($("skillModal").classList.contains("on")){ closeSkillPicker(); return; }
    if($("libModal") && $("libModal").classList.contains("on")){ closeLibrary(); return; }
    if($("sysModal").classList.contains("on")){ closeSystemManager(); return; }
    if($("editModal").classList.contains("on")){ closeEditor(); return; }
  }
  if(e.key === "Escape"){ closeEdgeEditor(); closeLibrary(); cancelLinkMode(); closeCanvasNote(); }
});
/* 文本輸入浮層：抓標題欄拖動，不干擾輸入區；位置在會話內保留。 */
(function bindNoteBoxDrag(){
  const box = $("canvasNoteEdit");
  const head = $("canvasNoteHead");
  head.addEventListener("pointerdown", e => {
    if(e.button !== 0) return;
    const r = box.getBoundingClientRect();
    noteBoxDrag = {sx:e.clientX, sy:e.clientY, ox:r.left, oy:r.top, pointerId:e.pointerId};
    head.classList.add("drag");
    try{ head.setPointerCapture(e.pointerId); }catch(ex){}
    e.preventDefault();
  });
  head.addEventListener("pointermove", e => {
    if(!noteBoxDrag) return;
    if(!Number.isFinite(e.clientX) || !Number.isFinite(e.clientY) ||
       (e.clientX === 0 && e.clientY === 0)) return;
    const dx = e.clientX - noteBoxDrag.sx, dy = e.clientY - noteBoxDrag.sy;
    if(Math.abs(dx) > 2400 || Math.abs(dy) > 2400) return;
    const x = Math.max(8, Math.min(noteBoxDrag.ox + dx, window.innerWidth - box.offsetWidth - 8));
    const y = Math.max(8, Math.min(noteBoxDrag.oy + dy, window.innerHeight - box.offsetHeight - 8));
    box.style.left = x+"px"; box.style.top = y+"px";
    noteBoxPos = {x, y};
  });
  const end = () => {
    if(!noteBoxDrag) return;
    head.classList.remove("drag");
    try{ head.releasePointerCapture(noteBoxDrag.pointerId); }catch(ex){}
    noteBoxDrag = null;
  };
  head.addEventListener("pointerup", end);
  head.addEventListener("pointercancel", end);
  peakRoot.addEventListener("pointerup", end);
})();
$("canvasNoteOk").addEventListener("click", saveCanvasNote);
$("canvasNoteCancel").addEventListener("click", closeCanvasNote);
$("noteMenu").addEventListener("click", e => {
  const b = e.target.closest("button[data-act]");
  if(!b || noteMenuId == null) return;
  const row = (graph.notes||[]).find(n => String(n.id) === noteMenuId);
  if(b.getAttribute("data-act") === "del"){
    graph.notes = (graph.notes||[]).filter(n => String(n.id) !== noteMenuId);
    graph.edges = (graph.edges||[]).filter(e => String(e.a) !== noteMenuId && String(e.b) !== noteMenuId);
    drawGraph();
  }else if(b.getAttribute("data-act") === "link"){
    const lid = noteMenuId;          // closeNoteMenu() 會清空 noteMenuId，必須先取值
    closeNoteMenu();
    startLinkMode(lid);
    return;
  }else if(row){
    openCanvasNote(Number(row.x)||0, Number(row.y)||0, row.id);
  }
  closeNoteMenu();
});
$("sysClose").addEventListener("click", closeSystemManager);
/* ---------- 單個體系文件：導出 / 導入（一個體系一個 .json，可跨設備轉發） ---------- */
const SYS_FILE_SCHEMA = "seer-system/1";
const safeFileName = s => String(s || "體系").replace(/[\\/:*?"<>|\r\n]+/g, "_").trim() || "體系";

/* ---------- 桌面版（pywebview）本機文件橋 ---------- */
/* 打包成 exe 後是 WebView2，瀏覽器自帶的兩條寫盤路都不通：<a download> 沒有下載處理器，
   點「導出體系文件」什麼都不會發生；File System Access API（showDirectoryPicker）不存在，
   寫不進 references/systems。桌面殼（desktop/exe/launcher.py）因此註冊了 js_api：
     · 導出 → 系統「另存為」，位置由用戶自己挑；
     · 導入 → 系統文件多選 / 選文件夾；
     · 另有一個固定的本機體系庫 %LOCALAPPDATA%\SeerPeak\systems，儲存體系時自動落一個 .json，
       下次啟動把庫裏頁面還沒有的體系補回來。
   檢測不到 window.pywebview 時下面所有分支都不生效，行為與瀏覽器版完全一致。 */
const DESKTOP = {api: null, dir: "", files: 0, migrated: false};

function desktopApi(){
  const w = window.pywebview;
  return (w && w.api && typeof w.api.list_systems === "function") ? w.api : null;
}
const isDesktop = () => !!DESKTOP.api;
function desktopCall(method){
  const api = DESKTOP.api;
  if(!api || typeof api[method] !== "function")
    return Promise.reject(new Error("桌面接口不可用：" + method));
  return Promise.resolve(api[method].apply(api, Array.prototype.slice.call(arguments, 1)));
}
/* 落盤用同一套導出格式：帶 $schema / exported_at / members，換臺設備也能直接導入。 */
function desktopPayload(item){
  const members = [].concat(item.core || [], item.support || [], item.counter || [])
    .map(id => ({id: Number(id), name: (nodeOf(String(id)) || {}).name || ""}));
  return Object.assign({$schema: SYS_FILE_SCHEMA,
    exported_at: new Date().toISOString().slice(0, 19), members}, item);
}
async function desktopSaveSystem(item, quiet){
  if(!isDesktop() || !item || !item.key) return false;
  try{
    const res = await desktopCall("save_system", safeFileName(item.key) + ".json",
      JSON.stringify(desktopPayload(item), null, 2));
    if(res && res.ok){
      const n = Number(res.count);
      DESKTOP.files = Number.isFinite(n) ? n : DESKTOP.files;   // 0 也是有效值，別用 || 吞掉
      if(!quiet) refreshDirCount(false);
      return true;
    }
    toast("本機體系文件沒寫進去：" + ((res && res.error) || "未知錯誤"));
  }catch(e){
    toast("本機體系文件沒寫進去：" + ((e && e.message) || e));
  }
  return false;
}
async function desktopDeleteSystem(key){
  if(!isDesktop()) return;
  try{
    const res = await desktopCall("delete_system", safeFileName(key) + ".json");
    // 以前這裏把失敗整個吞掉：頁面裏體系沒了、磁盤上的 .json 還在，
    // 下次啟動 desktopApplyLibrary 又把它補回來，看起來像「刪不掉」。
    if(res && res.ok === false) toast("體系已從頁面刪除，但本機文件沒刪掉：" + (res.error || "未知錯誤"));
    refreshDirCount(false);
  }catch(e){
    toast("體系已從頁面刪除，但本機文件沒刪掉：" + ((e && e.message) || e));
  }
}
/* 本機庫 → 頁面：只補頁面裏沒有的 key／name，絕不覆蓋。
   頁面 localStorage 纔是這臺設備最後的狀態，磁盤文件只是它的副本。
   2026-12-06：必須跳過 systemState.delete —— 用戶在頁面刪掉的體系，磁盤文件如果
   當時沒刪成（被佔用/只讀），以前會被這裏原樣復活，等於「刪了又自己回來」。 */
function desktopApplyLibrary(files){
  let added = 0;
  const gone = new Set((systemState.delete || []).map(String));
  (files || []).forEach(f => {
    let item = null;
    try{ item = normalizeSystemFile(JSON.parse(f.text)); }catch(e){ return; }
    if(!item) return;
    const key = String(item.key), nm = String(item.name || key);
    if(gone.has(key)) return;
    if((DATA.systems || []).some(s => String(s.key) === key || String(s.name || s.key) === nm)) return;
    upsertSystem(item);
    added++;
  });
  if(added){ saveSystems(); applySystemState(); renderAll(); }
  return added;
}
/* 頁面 → 體系文件夾：頁面裏每個體系都落成一個 .json，磁盤上已有的跳過，
   用戶刪掉的（systemState.delete）也跳過。第一次開桌面版就能在 systems/ 裏
   看到跟 HTML 版 references/systems 一樣的完整文件結構。 */
async function desktopPersistMissing(){
  if(!isDesktop()) return 0;
  let res;
  try{ res = await desktopCall("list_systems"); }catch(e){ return 0; }
  const onDisk = new Set();
  ((res && res.files) || []).forEach(f => {
    try{
      const s = normalizeSystemFile(JSON.parse(f.text));
      if(s) onDisk.add(String(s.key));
    }catch(e){}
  });
  const deleted = new Set((systemState.delete || []).map(String));
  let n = 0;
  for(const s of (DATA.systems || [])){
    if(!s || !s.key) continue;
    if(deleted.has(String(s.key))) continue;
    if(onDisk.has(String(s.key))) continue;
    if(await desktopSaveSystem(s, true)) n++;
  }
  return n;
}
async function desktopMigrateLibrary(){
  if(!isDesktop() || DESKTOP.migrated) return 0;
  DESKTOP.migrated = true;
  return desktopPersistMissing();
}
async function desktopImportSystems(fromFolder){
  if(!isDesktop()) return;
  try{
    const res = await desktopCall(fromFolder ? "import_folder" : "import_systems");
    if(!res) return;
    if(res.busy){ toast(res.error || "已經有一個文件對話框開着，先處理它再點"); return; }
    if(res.canceled) return;
    const files = (res.files || []).filter(f => f && typeof f.text === "string")
      .map(f => ({name: f.name || "system.json", text: () => Promise.resolve(f.text)}));
    if(!files.length){ toast("選中的文件裏沒有讀到內容"); return; }
    await importSystemFiles(files);
    // 導入只寫頁面（systemState.create）；桌面版要順手落一份到本機體系庫，
    // 否則用戶關掉窗口前看不到文件、還以為沒導進去。
    await desktopPersistMissing();
    if((res.failed || []).length) toast("有 " + res.failed.length + " 個文件沒讀進來：" +
      res.failed.slice(0, 2).map(f => f.name).join("、"));
  }catch(e){
    toast("導入失敗：" + ((e && e.message) || e));
  }
}
async function desktopLoadPeak(){
  if(!isDesktop()) return false;
  try{
    const res = await desktopCall("read_peak");
    if(!res || !res.ok || !res.text) return false;
    const doc = JSON.parse(res.text);
    if(!doc || !doc.pets || !Object.keys(doc.pets).length) return false;
    DATA.peak = doc;
    renderList();
    renderHero();
    return true;
  }catch(e){ return false; }
}
/* 編輯覆蓋層按字段目錄存放；頁面啟動/輪詢讀服務端聚合的 edits 文檔。 */
function applyEditRows(rows){
  const editor = DATA.editor = DATA.editor || {};
  const persisted = editor.persisted = editor.persisted || {};
  const byKey = {};
  (DATA.nodes || []).forEach(n => { if(n && n.k != null) byKey[String(n.k)] = n; });
  let n = 0;
  for(const item of (rows || [])){
    if(!item || typeof item !== "object") continue;
    const key = String(item.key != null ? item.key : (item.id != null ? item.id : ""));
    if(!key) continue;
    const vals = Object.assign({}, item);
    delete vals.key; delete vals.id;
    if(vals.classes) vals.classes = normClassList(vals.classes);
    if(!Object.keys(vals).length) continue;
    persisted[key] = Object.assign({}, persisted[key], vals);
    // 有未儲存改動時不回寫本地 edits，避免 5 秒輪詢把正在編輯的內容蓋回磁盤舊值。
    if(!projectDirty){
      edits[key] = Object.assign({}, edits[key] || {}, vals);
      const node = byKey[key];
      if(node) Object.assign(node, vals);
    }
    n++;
  }
  return n;
}

/* 桌面版啟動時讀程序旁 state/edits 目錄（聚合快照），並進 DATA.editor.persisted。
   頁面內聯的 persisted 是構建那一刻的存檔；用戶後來改的備註要是不讀回來，
   換臺機器、清過 WebView 緩存或者重新構建頁面之後就看不到自己的改動了。 */
async function desktopLoadEdits(){
  if(!isDesktop()) return 0;
  let rows = [];
  try{
    const res = await desktopCall("read_state", "edits");
    if(res && res.ok !== false && res.exists && res.text){
      const doc = JSON.parse(res.text);
      rows = Array.isArray(doc.edits) ? doc.edits : [];
    }
  }catch(e){}
  let presets = null;
  try{
    const rp = await desktopCall("read_state", "role_presets.json");
    if(rp && rp.ok !== false && rp.exists && rp.text) presets = (JSON.parse(rp.text) || {}).role_presets;
  }catch(e){}
  if(Array.isArray(presets)) ROLE_PRESETS = presets.map(x => String(x == null ? "" : x).trim()).filter(Boolean);
  return applyEditRows(rows);
}
/* 網頁版啟動時讀磁盤存檔（唯一真源），在第一次繪製之前合併。
   以前只有桌面版會讀：關掉頁面再打開，只能看到構建那一刻的內聯 DATA，
   用戶以為“退出不儲存”（2026-12-11 反饋）。 */
async function bridgeLoadEdits(){
  if(!STATE_BRIDGE) return 0;
  let rows = [], presets = null;
  try{
    const res = await peakContext.peakRequest(STATE_BRIDGE + "/api/state/edits", {cache: "no-store"});
    if(res.ok){
      const doc = await res.json();
      rows = Array.isArray((doc || {}).edits) ? doc.edits : [];
    }
  }catch(e){}
  try{
    const rp = await peakContext.peakRequest(STATE_BRIDGE + "/api/state/role_presets.json", {cache: "no-store"});
    if(rp.ok) presets = ((await rp.json()) || {}).role_presets;
  }catch(e){}
  if(Array.isArray(presets)) ROLE_PRESETS = presets.map(x => String(x == null ? "" : x).trim()).filter(Boolean);
  const n = applyEditRows(rows);
  // 刪掉的精靈也要讀回來，否則重新打開又冒出來
  try{
    const del = await peakContext.peakRequest(STATE_BRIDGE + "/api/state/view_deletions.json", {cache: "no-store"});
    if(del.ok){
      const ddoc = await del.json();
      const ids = (ddoc && (ddoc.deleted || ddoc.ids)) || [];
      deletions = {};
      ids.map(Number).filter(x => Number.isFinite(x)).forEach(id => { deletions[String(id)] = true; });
      (DATA.nodes || []).forEach(nd => { nd.marked_deleted = !!deletions[String(nd.k)]; });
    }
  }catch(e){}
  return n;
}
async function desktopBoot(){
  if(DESKTOP.api) return;
  const api = desktopApi();
  if(!api) return;
  DESKTOP.api = api;
  const loadedEdits = await desktopLoadEdits();
  if(loadedEdits){ try{ renderAll(); }catch(e){} }
  /* 陣容在啟動時已經讀過一次，那時 pywebview 的 api 可能還沒注入，殼自帶的服務又沒有 /api/*，
     讀回來的只有 5 套預設空陣容。接口就緒後以程序旁 lineups/ 為準重讀一次，再決定要不要落盤。 */
  try{
    await ldLoad(); ldRender();
  ldToggle(dockLineup.matches);
  dockLineup.addEventListener("change", event=>ldToggle(event.matches));
    if(ldLoadedFromDisk) ldNeedsFlush = false;   // 剛按磁盤重讀完，沒有要補寫的東西
  }catch(e){}
  ldFlushPending();          // 桌面版優先直接寫程序旁 lineups/ 下的單陣容文件
  try{
    const info = await desktopCall("info");
    if(info && info.systems_dir) DESKTOP.dir = info.systems_dir;
  }catch(e){}
  const openBtn = $("sysOpenDir");
  if(openBtn){
    openBtn.hidden = false;
    openBtn.addEventListener("click", () => desktopCall("open_systems_dir"));
  }
  const written = await desktopMigrateLibrary();
  try{
    const res = await desktopCall("list_systems");
    if(res && res.files){
      DESKTOP.files = res.files.length;
      const added = desktopApplyLibrary(res.files);
      if(added) toast("體系文件夾補回 " + added + " 個體系");
      else if(written) toast("已把 " + written + " 個體系寫成文件：" + (DESKTOP.dir || ""));
    }
  }catch(e){}
  await desktopLoadPeak();
  refreshDirCount(false);
}
function desktopWait(attempt){
  if(DESKTOP.api) return;
  if(desktopApi()){ desktopBoot(); return; }
  if(attempt < 100) setTimeout(() => desktopWait(attempt + 1), 120);
}
/* pywebview 在頁面腳本跑完之後才注入 api：ready 事件 + 輪詢，兩條路都等。
   ready 事件由 pywebview 派發在 window 上（document 收不到，掛在 document 上那條是死代碼）。 */
const desktopOnReady = () => { if(!DESKTOP.api) desktopBoot(); };
window.addEventListener("pywebviewready", desktopOnReady);
setTimeout(() => desktopWait(0), 300);

function sysExportPayload(){
  const base = sysData() || {};
  const draft = sysValues();
  const key = String(sysEditing || base.key || draft.name || "").trim();
  if(!key) return null;
  const item = Object.assign({}, base, draft, {key, name: base.name || draft.name || key});
  if(base.kind) item.kind = base.kind;
  const members = [].concat(item.core || [], item.support || [], item.counter || [])
    .map(id => ({id: Number(id), name: (nodeOf(String(id)) || {}).name || ""}));
  return Object.assign({$schema: SYS_FILE_SCHEMA,
    exported_at: new Date().toISOString().slice(0, 19), members}, item);
}

async function exportSystemFile(){
  const payload = sysExportPayload();
  if(!payload){ toast("先給體系起個名字（或打開已有體系）再導出"); return; }
  const text = JSON.stringify(payload, null, 2);
  if(isDesktop()){
    if(exportSystemFile._busy){ toast("上一個導出對話框還開着，先把那個處理掉"); return; }
    exportSystemFile._busy = true;
    try{
      const res = await desktopCall("export_system", safeFileName(payload.key) + ".json", text);
      if(res && res.ok) toast("已導出：" + res.path);
      else if(res && res.canceled) toast("已取消導出");
      else if(res && res.busy) toast("已經有一個文件對話框開着，先處理它再點");
      else toast("導出失敗：" + ((res && res.error) || "未知錯誤"));
    }catch(e){ toast("導出失敗：" + ((e && e.message) || e)); }
    finally{ exportSystemFile._busy = false; }
    return;
  }
  downloadSystems(text, safeFileName(payload.key) + ".json");
}
function exportAllSystems(){
  const systems = DATA.systems.map(desktopPayload);
  if(!systems.length){ toast("尚無已儲存的體系可匯出"); return; }
  const bundle = {$schema:"seer-systems/1", exported_at:new Date().toISOString(), systems};
  downloadSystems(JSON.stringify(bundle,null,2), `seer7-全部體系-${systems.length}個-${bundle.exported_at.slice(0,10)}.json`);
}
function downloadSystems(text, filename){
  const blob = new Blob([text], {type:"application/json;charset=utf-8"});
  const a = document.createElement("a");
  a.href = URL.createObjectURL(blob);
  a.download = filename;
  peakBody.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(a.href), 4000);
}

/* canvas 兼容層（2026-12-06）：體系文件裏這幾處寫法一旦不同，讀進來就是
   「畫布備註卡不見了、線也少了幾條」——實測症狀對照：
     · notes 只有文字字符串／文字寫在 t、note 裏  → 卡片在、但內容空白
     · note_links 寫成數組對 ["a","b"]             → 該條連線整根消失
     · canvas 被二次編碼成 JSON 字符串             → 節點、技能、備註全丟
   這裏統一歸一化。合法文件原樣通過（只補預設值，不改已有值）。
   歸一化過就記一次 _lastRepair，調用方據此提示「按兼容模式讀取」。 */
let _lastRepair = "";
function takeRepair(){ const r = _lastRepair; _lastRepair = ""; return r; }
function fixCanvas(canvas, memberIds){
  let raw = canvas;
  if(typeof raw === "string"){
    try{ raw = JSON.parse(raw); _lastRepair = "canvas"; }
    catch(e){ raw = null; }
  }
  if(!raw || typeof raw !== "object" || Array.isArray(raw)) return {};
  const arr = v => Array.isArray(v) ? v : [];
  const num = (v, d) => Number.isFinite(Number(v)) ? Number(v) : d;
  const repair = tag => { if(!_lastRepair) _lastRepair = tag; };
  /* 連線三種寫法歸一：數組對 / {a,b} / {from,to}（也認 src、source、target） */
  const pairOf = l => {
    if(Array.isArray(l)) return l.length >= 2 ? {a:l[0], b:l[1]} : null;
    if(!l || typeof l !== "object") return null;
    const a = l.a != null ? l.a : (l.from != null ? l.from : (l.src != null ? l.src : l.source));
    const b = l.b != null ? l.b : (l.to != null ? l.to : (l.dst != null ? l.dst : l.target));
    if(a == null || b == null) return null;
    const note = l.note != null ? l.note : l.label;
    return {a, b, type:l.type, note};
  };
  const linkPairs = list => arr(list).map(pairOf).filter(Boolean).map(p => [String(p.a), String(p.b)]);

  const out = Object.assign({}, raw);
  out.nodes = arr(raw.nodes).map(n => (n && typeof n === "object")
    ? {id: n.id != null ? n.id : n.k, x: num(n.x != null ? n.x : n.left, 0),
       y: num(n.y != null ? n.y : n.top, 0)}
    : null).filter(n => n && n.id != null);
  out.skills = arr(raw.skills).filter(s => s && typeof s === "object").map(s => ({
    key: String(s.key || skillKeyOf(s.pet, {id: Number(s.sid) || 0, n: s.name})),
    pet: Number(s.pet) || 0, sid: Number(s.sid) || 0, name: String(s.name || ""),
    x: num(s.x, 0), y: num(s.y, 0)
  }));
  out.terms = arr(raw.terms).filter(r => r && r.t)
    .map(r => ({t: String(r.t), x: num(r.x, 0), y: num(r.y, 0)}));

  // 連線（三類）格式歸一
  const origSkill = arr(raw.skill_links), origNote = arr(raw.note_links), origTerm = arr(raw.term_links);
  out.skill_links = linkPairs(origSkill);
  out.term_links = linkPairs(origTerm);
  const noteLinks = arr(origNote).map(pairOf).filter(Boolean).map(p => ({
    a: String(p.a), b: String(p.b), type: String(p.type || ""), note: String(p.note == null ? "" : p.note)
  }));
  out.note_links = noteLinks;
  if(origSkill.some(p => p && !Array.isArray(p)) || origTerm.some(p => p && !Array.isArray(p))
     || origNote.some(p => Array.isArray(p) || (p && p.a == null))) repair("links");

  // 備註正文可能寫在 note_links[].note 裏（老導出）：先收集，稍後回填
  const linkText = new Map();
  noteLinks.forEach(l => {
    const tx = String(l.note || "").trim();
    if(tx) [l.a, l.b].forEach(k => { if(!linkText.has(k)) linkText.set(k, tx); });
  });

  // 已知端點：畫布節點 + 技能卡 + 名詞卡 + 體系成員（成員沒畫在畫布上時也算「不是備註」）
  const known = new Set(out.nodes.map(n => String(n.id)));
  out.skills.forEach(s => known.add(String(s.key)));
  out.terms.forEach(r => known.add(TERM_KEY_PREFIX + String(r.t)));
  arr(memberIds).forEach(id => known.add(String(id)));
  // 連線裏既不是節點/技能/名詞、也不是純數字序號的端點，才當作備註卡 id
  const refIds = [];
  noteLinks.forEach(l => [l.a, l.b].forEach(k => {
    const key = String(k);
    if(known.has(key) || /^\d+$/.test(key) || refIds.indexOf(key) >= 0) return;
    refIds.push(key);
  }));

  const rows = [];
  arr(raw.notes).forEach(n => {
    if(n == null) return;
    if(typeof n === "string"){ rows.push({text: n}); repair("notes"); return; }
    if(typeof n !== "object" || Array.isArray(n)) return;
    const text = n.text != null ? n.text : (n.t != null ? n.t : (n.note != null ? n.note
      : (n.content != null ? n.content : n.desc)));
    if(n.text == null && text != null) repair("notes");
    rows.push({
      id: n.id != null ? String(n.id) : (n.key != null ? String(n.key) : null),
      text: String(text == null ? "" : text),
      x: num(n.x != null ? n.x : n.left, NaN),
      y: num(n.y != null ? n.y : n.top, NaN)
    });
  });

  // 沒寫 id 的備註，按出現順序認領「被連線引用、卻沒有定義」的 id（老文件常見）
  const defined = new Set(rows.filter(r => r.id).map(r => r.id));
  const orphan = refIds.filter(id => !defined.has(id));
  rows.forEach(r => { if(!r.id && orphan.length){ r.id = orphan.shift(); repair("notes"); } });

  // 仍被連線引用卻沒有卡片的：補一張佔位卡，否則那幾條線會整根消失
  orphan.forEach(id => { rows.push({id, text: linkText.get(id) || ""}); repair("notes"); });

  out.notes = rows.map((r, i) => {
    const text = String(r.text || "").trim() || linkText.get(String(r.id)) || "";
    if(!String(r.text || "").trim() && text) repair("notes");
    let x = r.x, y = r.y;
    if(!Number.isFinite(x) || !Number.isFinite(y)){   // 缺座標：排一列，用戶拖一下再存即可
      x = 40; y = 30 + i * 90; repair("notes");
    }
    return {id: String(r.id || ("n" + i)), x, y, text};
  });
  return out;
}

/* 兼容四種文件：帶 $schema 的導出文件 / 裸 system 對象 / {system:{...}} / canvas 是字符串 */
function normalizeSystemFile(obj){
  if(!obj || typeof obj !== "object") return null;
  _lastRepair = "";                    // 每次歸一化從頭記，避免上一次的標記串到這一次
  const s = (obj.system && typeof obj.system === "object") ? obj.system : obj;
  if(!s || typeof s !== "object") return null;
  if(!s.key && s.name) s.key = s.name;
  if(!s.key || typeof s.key !== "string") return null;
  s.name = String(s.name || s.key);
  if(!Array.isArray(s.core)) s.core = [];
  if(!Array.isArray(s.support)) s.support = [];
  if(!Array.isArray(s.counter)) s.counter = [];
  // canvas 缺失/編碼異常時不能直接丟：節點位置、備註卡、技能卡、備註連線全在它裏面
  s.canvas = fixCanvas(s.canvas, [].concat(s.core || [], s.support || [], s.counter || []));
  delete s.$schema;
  delete s.exported_at;
  delete s.members;
  return s;
}

function upsertSystem(item){
  const key = String(item.key);
  systemState.create = (systemState.create || []).filter(x => String(x.key) !== key).concat([item]);
  systemState.delete = (systemState.delete || []).filter(x => String(x) !== key);
  systemState.overwrite = (systemState.overwrite || []).filter(x => String(x.key) !== key);
  if(systemState.edits) delete systemState.edits[key];
}

async function importSystemFiles(files){
  const list = Array.from(files || []).filter(f => /\.json$/i.test(f.name || ""));
  if(!list.length){ toast("沒有可導入的 .json 文件"); return; }
  const ok = [], bad = [];
  let repaired = 0;
  for(const f of list){
    try{
      const data = JSON.parse(await f.text());
      const entries = data?.$schema === "seer-systems/1" ? data.systems : [data];
      if(!Array.isArray(entries) || !entries.length) throw new Error("空白備份");
      const batch = entries.map(entry => {
        const item = normalizeSystemFile(entry);
        if(!item) throw new Error("無效的體系");
        if(takeRepair()) repaired++;
        return item;
      });
      ok.push(...batch);
    }catch(e){ bad.push(f.name); }
  }
  if(!ok.length){ toast("導入失敗：" + bad.slice(0, 3).join("、") + " 裏沒有體系資料"); return; }
  const exists = ok.filter(s => (DATA.systems || []).some(x => String(x.key) === String(s.key)));
  if(exists.length && !confirm("以下體系本機已存在，導入會覆蓋：\n" +
      exists.map(s => s.key).join("、") + "\n\n繼續導入？")) return;
  ok.forEach(upsertSystem);
  saveSystems();
  applySystemState();
  renderAll();
  const missing = ok.reduce((n, s) => n + [].concat(s.core, s.support, s.counter)
    .filter(id => !nodeOf(String(id))).length, 0);
  if(bad.length || repaired || missing) toast("已導入 " + ok.length + " 個體系" +
    (bad.length ? "（跳過 " + bad.length + " 個無效文件）" : "") +
    (repaired ? "；" + repaired + " 個文件格式偏舊，已按兼容模式讀取（建議打開確認後儲存）" : "") +
    (missing ? "；其中 " + missing + " 個成員不在本地精靈庫，畫布上會留空位" : ""));
}

/* ---------- 更新體系：從 GitHub 倉庫 references/systems/ 拉取（同名不覆蓋） ---------- */
/* 只讀遠端、只增不改：
   - 清單走 GitHub contents API（一次請求），文件先 raw 再 jsDelivr CDN；
   - 同名（key 或 name 命中本機現有體系／本機已刪體系）一律跳過，本機文件優先；
   - 新增項只寫 systemState.create，從不碰 overwrite／edits，所以可反覆點、冪等。 */
const SYS_REPO = {owner: "xinm43473-stack", repo: "seer-pvp", ref: "main", dir: "references/systems"};
const SYS_SYNC_CFG = {workers: 3, delayMs: 120, timeoutMs: 15000};
let sysSyncBusy = false;

function repoApiUrl(){
  return `https://api.github.com/repos/${SYS_REPO.owner}/${SYS_REPO.repo}/contents/${SYS_REPO.dir}?ref=${SYS_REPO.ref}`;
}
function repoCdnUrl(name){
  return `https://cdn.jsdelivr.net/gh/${SYS_REPO.owner}/${SYS_REPO.repo}@${SYS_REPO.ref}/${SYS_REPO.dir}/` +
    encodeURIComponent(name);
}
function repoRawUrl(name){
  return `https://raw.githubusercontent.com/${SYS_REPO.owner}/${SYS_REPO.repo}/${SYS_REPO.ref}/` +
    SYS_REPO.dir + "/" + encodeURIComponent(name);
}
async function repoFetchText(url){
  const ctl = typeof AbortController === "function" ? new AbortController() : null;
  const timer = ctl ? setTimeout(() => ctl.abort(), SYS_SYNC_CFG.timeoutMs) : null;
  try{
    const r = await peakContext.peakRequest(url, ctl ? {signal: ctl.signal, cache: "no-store"} : {cache: "no-store"});
    if(!r.ok) throw new Error("HTTP " + r.status);
    return await r.text();
  }finally{ if(timer) clearTimeout(timer); }
}
/* 下載通道：raw 永遠最新（國內常被牆），jsDelivr CDN 穩（分支緩存最長 12 小時）。
   第一個成功的通道固定下來給後續文件用；單個文件失敗時再換另一條重試。 */
let repoChannel = null;
async function repoFetchSystem(name){
  const order = repoChannel ? [repoChannel, repoChannel === "raw" ? "cdn" : "raw"] : ["raw", "cdn"];
  let last;
  // 兩個鏡像都試一遍算一輪；403/429 多為突發限流，退避後再來一輪
  // （2026-11-30 實測：4 路併發時 21 個裏會掛 1 個 HTTP 403）。
  for(let round = 0; round < 2; round++){
    for(const ch of order){
      try{
        const text = await repoFetchText(ch === "raw" ? repoRawUrl(name) : repoCdnUrl(name));
        repoChannel = ch;
        return text;
      }catch(e){ last = e; }
    }
    if(round === 0) await sleep(700);
  }
  throw last;
}
/* 清單：只認倉庫裏的**實際文件**（GitHub contents API 返回的就是目錄項）。
   以前這裏用 index.json#order 做兜底，等於「按索引判斷有哪些體系」——索引一旦過期
   就會去拉已刪除的文件，2026-11-26 用戶口徑改掉：讀不到目錄就報錯，不猜。 */
async function repoSystemFiles(){
  const doc = JSON.parse(await repoFetchText(repoApiUrl()));
  if(!Array.isArray(doc)) throw new Error((doc && doc.message) || "倉庫目錄讀取失敗");
  return doc.filter(x => x && x.type === "file" && /\.json$/i.test(x.name || "") &&
    String(x.name).toLowerCase() !== "index.json")
    .map(x => ({name: String(x.name), download_url: x.download_url || ""}));
}
/* 本機已有：現有體系（含本機新建／改過的）＋ 本機刪掉的 key（刪除是用戶口徑，同步不復活）。 */
function localSystemNames(){
  const keys = new Set(), names = new Set();
  (DATA.systems || []).forEach(s => {
    keys.add(String(s.key));
    names.add(String(s.name || s.key));
  });
  (systemState.delete || []).forEach(k => keys.add(String(k)));
  return {keys, names};
}
/* ---------- 固定目錄：只有本地服務一條路，不再使用 File System Access 目錄句柄 ---------- */
let STATE_BRIDGE = location.origin;                // 本地固定目錄服務，如 http://127.0.0.1:8765
let bridgeStale = false;              // 當前頁是舊構建：拒絕寫盤，先刷新
let bridgeStaleAt = 0;                // 舊構建提示的節流時間戳
let bridgeProbe = null;
let projectSaveTimer = null;
let projectDirty = false;             // 只有頁面真的改過才允許自動補寫，防止舊頁面覆蓋新存檔
let projectSaveChain = Promise.resolve();
let projectWarned = false;
let projectNextTry = 0;

/* ---------- 真實文件落庫：references/state/view_*.json + references/systems/*.json ----------
   頁面不把改動藏在 localStorage：由「打開頁面.bat」啟動本地服務後，每次儲存都寫
   固定 JSON 文件，rebuild_view.py 直接讀這些文件。 */
async function bridgeJson(url, method, body){
  const res = await peakContext.peakRequest(url, {method, cache:"no-store",
    headers: body ? {"Content-Type":"text/plain;charset=UTF-8"} : undefined,
    body: body ? JSON.stringify(body) : undefined});
  let data = {};
  try{ data = await res.json(); }catch(e){}
  if(!res.ok || !data || data.ok !== true)
    throw new Error((data && data.error) || ("HTTP " + res.status));
  return data;
}
// 同一模式共用兩服的選擇。未提供規則時暫停套用，避免篩掉所有精靈。
const peakFilterMemory = new Map();
function bindPeakFilters(){
  if(!peakFilterMemory.has(peakMode)){
    peakFilterMemory.set(peakMode,{bans:new Set(),costs:new Set(),expert:new Set()});
  }
  const saved=peakFilterMemory.get(peakMode);
  FILTER.bans=activeRules && peakMode!=="master" ? saved.bans : new Set();
  const available=new Set([0,...Object.values(activeRules?.costs || {})].map(String));
  FILTER.costs=new Set([...saved.costs].filter(v=>available.has(v)));
  FILTER.expert=activeRules?.expert ? saved.expert : new Set();
}
function initPeakRegion(){
  $("ld-region").replaceChildren(...Array.from($("peak-region").children,btn=>btn.cloneNode(true)));
  $("ld-mode").replaceChildren(...Array.from($("peak-mode").children,btn=>btn.cloneNode(true)));
  useRegion(region);
  bindPeakFilters();
  renderQuickFilters();
  for(const controls of [$("peak-switches"),$("ld-switches")])controls.addEventListener("click",e=>{
    const btn=e.target.closest("button[data-server],button[data-mode]");
    if(!btn||btn.getAttribute("aria-pressed")==="true")return;
    // 記住本服可選的點數，保留另一服獨有的點數。
    if(activeRules?.costs){
      const saved=peakFilterMemory.get(peakMode).costs;
      for(const cost of [0,...Object.values(activeRules.costs)])saved.delete(String(cost));
      FILTER.costs.forEach(v=>saved.add(v));
    }
    if(btn.dataset.mode)peakMode=btn.dataset.mode;
    useRegion(btn.dataset.server||region);
    if(btn.dataset.server)try{localStorage.setItem(regionKey,region)}catch{}
    bindPeakFilters();
    const top=$("list").scrollTop;
    applyFilter();
    $("list").scrollTop=top;
    if(!$("filterPanel").hidden)renderFilterPanel();
    ldRenderGrid();
  });
}
function bridgeWriteState(name, obj){
  // 帶上當前頁面的構建號：服務端據此拒絕舊標籤頁寫盤，避免舊 DATA 覆蓋新存檔。
  const body = Object.assign({}, obj, {__build_id: DATA.build_id});
  return bridgeJson(STATE_BRIDGE + "/api/state/" + encodeURIComponent(name), "POST", body);
}
function bridgeWriteSystem(name, obj){
  return bridgeJson(STATE_BRIDGE + "/api/system/" + encodeURIComponent(name), "POST", obj);
}
function bridgeDeleteSystem(name){
  return bridgeJson(STATE_BRIDGE + "/api/system-delete/" + encodeURIComponent(name), "POST", {});
}
async function bridgeScanSystems(){
  const data = await bridgeJson(STATE_BRIDGE + "/api/systems", "GET");
  const files = new Map(), keys = new Set(), names = new Set();
  for(const it of (data.items || [])){
    const name = String(it.name || "");
    if(!name) continue;
    files.set(name, String(it.key || ""));
    if(it.key) keys.add(String(it.key));
    if(it.title) names.add(String(it.title));
  }
  return {files, keys, names, dir: data.dir || "references/systems"};
}
/* 直接把體系 .json 拷進 references/systems/ 後刷新頁面即可生效：
   以磁盤為準，把頁面上沒有、也沒被本機刪掉的體系補進 BASE_SYSTEMS（只在本次會話生效，
   不寫 state，避免和磁盤文件形成第二份真源）。 */
async function bridgeAdoptDiskSystems(){
  if(!STATE_BRIDGE) return 0;
  let disk;
  try{ disk = await bridgeScanSystems(); }catch(e){ return 0; }
  const gone = new Set((systemState.delete || []).map(String));
  const keys = new Set((DATA.systems || []).map(x => String(x.key)));
  const names = new Set((DATA.systems || []).map(x => String(x.name || x.key)));
  let added = 0;
  for(const [file, key] of disk.files){
    if(key && (keys.has(String(key)) || gone.has(String(key)))) continue;
    try{
      const doc = await bridgeJson(STATE_BRIDGE + "/api/system-file/" + encodeURIComponent(file), "GET");
      const item = normalizeSystemFile(JSON.parse(String(doc.text || "")));
      if(!item) continue;
      const k = String(item.key), nm = String(item.name || k);
      if(keys.has(k) || names.has(nm) || gone.has(k)) continue;
      BASE_SYSTEMS.push(item); keys.add(k); names.add(nm); added++;
    }catch(e){}
  }
  if(added){
    applySystemState();
    renderAll();
    try{ toast("已直接從體系文件夾載入 " + added + " 個體系"); }catch(e){}
  }
  return added;
}
async function bridgeBoot(allowRedirect = true){
  // 冒煙測試（scripts/smoke_test.py）用的是 references/_smoke_probe.html 副本：
  // 這裏不能去連本地服務，否則 file:// 頁面會被跳到 http 頁面，注入的探針腳本就丟了。
  if(window.__SEER_SMOKE__) return false;
  const candidates = [location.origin];
  for(const base of candidates){
    try{
      const data = await bridgeJson(base + "/api/ping", "GET");
      if(data && data.ok){
        // 頁面是舊構建時不能寫：否則舊 DATA 會把新存檔覆蓋。文件頁的 lastModified
        // 就是構建時寫入的 mtime，服務端返回當前 HTML 的 mtime，兩者差太多就拒絕。
        const lm = Date.parse(document.lastModified) / 1000;
        if(data.page_mtime && Number.isFinite(lm) && Math.abs(lm - Number(data.page_mtime)) > 3){
          bridgeStale = true;
          bridgeStaleNotice();
          return false;
        }
        bridgeStale = false;
        STATE_BRIDGE = base;
        // file:// 直接打開時，服務一命中就切到同源地址：後續寫盤最穩，也不會走目錄授權。
        if(location.protocol === "file:" && allowRedirect){
          // 帶上原來的 #id，否則 file:// 深連結（例如打開某隻精靈）跳轉後會被丟回預設精靈
          location.replace(base + "/references/spirit_synergy_view.html" + (location.hash || ""));
          return true;
        }
        ldFlushPending();
        setTimeout(() => { bridgeAdoptDiskSystems().catch(() => {}); }, 0);
        return true;
      }
    }catch(e){ /* 沒啟動服務就只提示，不再讓用戶選目錄 */ }
  }
  return false;
}
/* 頁面比服務上的產物舊時的提示：別把「服務沒啟動」甩給用戶，真實原因是這個標籤頁該刷新了。
   以前 bridgeStale 只賦值不讀，用戶看到的提示和實際原因完全對不上。 */
function bridgeStaleNotice(){
  const now = (typeof performance !== "undefined" ? performance.now() : Date.now());
  if(now - bridgeStaleAt < 8000) return;
  bridgeStaleAt = now;
  try{ toast("這個頁面是舊構建（磁盤上的頁面已更新），改動不會落盤：先刷新頁面再改"); }catch(e){}
}

/* 詞表守衛：分類只認 core_roles.json#role_classes 裏還在的詞。
   老標籤頁內存裏可能留着已經刪掉的分類（如 2026-12-11 刪掉的「特殊」「其他」），
   儲存時按當前詞表過濾，避免舊詞被寫回 state 後又冒出來。 */
function normClassList(list){
  if(!Array.isArray(list)) return list;
  const out = [];
  list.forEach(v => {
    const s = String(v == null ? "" : v).trim();
    if(!s || !ROLE_CLASS_SET.has(s)) return;
    if(!out.includes(s)) out.push(s);
  });
  return out;
}

function projectPatch(){
  const baseEdits = (DATA.editor && DATA.editor.persisted) || {};
  const editKeys = new Set([...Object.keys(baseEdits), ...Object.keys(edits)]);
  return {
    generated_at: new Date().toISOString(),
    edits: [...editKeys].map(k => {
      const local = edits[k];
      const src = local !== undefined ? local : (baseEdits[k] || {});
      const item = Object.assign({key: k}, src);
      if(item.classes) item.classes = normClassList(item.classes);
      // 校驗器按 id 認精靈：數字 key 補一個 id，別讓補丁只有字符串 key。
      if(item.id == null && /^\d+$/.test(String(k))) item.id = Number(k);
      return item;
    }).filter(item => Object.keys(item).some(key => key !== "key" && key !== "id")),
    deletions: Object.keys(deletions).filter(k => deletions[k])
      .map(Number).filter(n => Number.isFinite(n)),
    library_adds: [...new Set(libraryAdds.map(Number))],
    role_adds: {groups: roleAdds},
    counter_adds: {groups: counterAdds},
    edge_state: edgeState,
    // 快捷特色詞：用戶增刪過的列表（schema 裏的只是預設值）
    role_presets: rolePresets(),
  };
}

async function projectSaveNow(){
  const patch = projectPatch();
  const touched = new Set([].concat(
    (systemState.create || []).map(x => String((x && x.key) || "")),
    Object.keys(systemState.edits || {}),
    systemState.overwrite || [], systemState.delete || []).map(String));
  // 桌面版：殼沒有 /api/state，但暴露了 save_state；"edits" 是目錄，不是單文件。
  if(isDesktop()){
    try{
      const res = await desktopCall("save_state", "edits",
        JSON.stringify({generated_at: patch.generated_at, edits: patch.edits, replace: true}, null, 2) + "\n");
      if(res && res.ok === false){ toast("編輯沒寫進文件：" + (res.error || "未知錯誤")); return false; }
      const res2 = await desktopCall("save_state", "role_presets.json",
        JSON.stringify({generated_at: patch.generated_at, role_presets: patch.role_presets}, null, 2) + "\n");
      if(res2 && res2.ok === false){ toast("快捷詞沒寫進文件：" + (res2.error || "未知錯誤")); return false; }
      projectDirty = false;
      return true;
    }catch(e){
      toast("寫狀態文件失敗：" + ((e && e.message) || e));
      return false;
    }
  }
  if(STATE_BRIDGE){
    try{
      await bridgeWriteState("edits", {generated_at: patch.generated_at, edits: patch.edits, replace: true});
      await bridgeWriteState("role_presets.json", {generated_at: patch.generated_at, role_presets: patch.role_presets});
      await bridgeWriteState("view_deletions.json", {generated_at: patch.generated_at, deleted: patch.deletions});
      // 連線只落在各自體系文件裏（一個體系一個文件）。這裏不再寫全量快照 view_edges.json：
      // 它會在下次構建時整段覆蓋 DATA.edges，把文件裏新增/修改的邊蓋掉。
      await bridgeWriteState("view_library_adds.json", {generated_at: patch.generated_at, ids: patch.library_adds});
      // 相似定位 / 被剋制只有用戶改過才寫：否則打開頁面時一次普通陣容儲存
      // 就會把內聯 DATA 裏的舊分組回寫到 state，覆蓋目錄真源。
      if(roleDirty){
        await bridgeWriteState("view_role_adds.json", {generated_at: patch.generated_at, groups: patch.role_adds.groups});
      }
      if(counterDirty){
        await bridgeWriteState("view_counter_adds.json", {generated_at: patch.generated_at, groups: patch.counter_adds.groups});
      }
      for(const key of (systemState.delete || [])){
        try{ await bridgeDeleteSystem(safeFileName(String(key)) + ".json"); }catch(e){}
      }
      for(const item of (DATA.systems || [])){
        if(!item || !item.key || !touched.has(String(item.key))) continue;
        await bridgeWriteSystem(safeFileName(String(item.key)) + ".json", desktopPayload(item));
      }
      roleDirty = false;
      counterDirty = false;
      projectDirty = false;
      return true;
    }catch(e){
      toast("寫固定文件失敗：" + ((e && e.message) || e));
      return false;
    }
  }
  return false;   // 瀏覽器只走本地固定服務，不再用目錄句柄
}

function projectDirAvailable(){ return !!ldBridgeBase() || isDesktop(); }

/* 瀏覽器版不再彈目錄選擇：固定目錄由本地服務提供（打開頁面.bat）。
   沒有服務時只提示，不讓用戶選文件夾。 */
function requestProjectDir(){
  if(projectDirAvailable()) return Promise.resolve(true);
  // 服務可能是頁面打開之後才啟動的：每次儲存都重新探測一次，不能緩存第一次的 false。
  bridgeProbe = bridgeBoot(false);
  return bridgeProbe.then(() => projectDirAvailable());
}

function scheduleProjectSave(){
  // 冒煙探針只測 DOM，不寫真實 state/：測試裏點「添加/移出」不能落盤。
  if(window.__SEER_SMOKE__) return;
  projectDirty = true;
  // 桌面版沒有 /api/state，走殼的 save_state（projectSaveNow 裏分流）；別再直接 return，
  // 否則備註這類編輯只留在 WebView 緩存裏，程序旁 state/ 永遠不更新。
  if(!isDesktop() && bridgeStale){ bridgeStaleNotice(); return; }   // 舊構建：先刷新，別再探測服務
  if(!projectDirAvailable()){
    if(Date.now() < projectNextTry) return;
    projectNextTry = Date.now() + 6000;     // 取消/失敗後別每敲一個字都彈，6 秒後再試
    requestProjectDir().then(ok => {
      if(ok){ projectNextTry = 0; scheduleProjectSave(); }
      else if(!projectWarned){
        projectWarned = true;
        toast("未連接固定目錄服務：請雙擊「打開頁面.bat」，否則改動只在當前頁面");
      }
    });
    return;
  }
  projectWarned = false;
  clearTimeout(projectSaveTimer);
  projectSaveTimer = setTimeout(() => {
    projectSaveChain = projectSaveChain.then(() => projectSaveNow()).catch(() => {});
  }, 350);
}

/* 體系目錄不再用瀏覽器目錄句柄：由本地固定服務 /api/systems 返回文件清單。 */
/* 把「目錄 N 個 · 列表 M 個」畫到體系管理標題後；同步結束時直接複用已掃結果，不再重掃。 */
function paintDirCount(diskCount, pageCount, dirName){
  const el = $("dirCount");
  if(!el) return;
  el.textContent = "目錄 " + diskCount + " 個 · 列表 " + pageCount + " 個";
  el.classList.add("on");
  el.title = "目錄：" + (dirName || "systems") + "（實際文件 " + diskCount +
    " 個）／頁面列表 " + pageCount + " 個";
}
/* 體系管理標題後的「目錄 N 個」= references/systems 裏的實際文件數。
   interactive=true 時允許彈一次寫權限（用戶點這個標籤就是手勢）；否則只查詢不打擾。 */
async function refreshDirCount(interactive){
  const el = $("dirCount");
  if(!el) return;
  if(isDesktop()){
    try{
      // 只數個數：count_systems 不讀文件內容（以前走 list_systems 會把每個 .json
      // 的全文讀一遍再經 IPC 傳回來，只為了顯示一個數字）。
      const res = await desktopCall("count_systems");
      const n = Number(res && res.count) || 0;
      DESKTOP.files = n;
      el.textContent = "體系 " + n + " 個 · 列表 " + (DATA.systems || []).length + " 個";
      el.classList.toggle("on", n > 0);
      el.title = "體系文件夾（一個體系一個 .json，可直接複製）：" +
        ((res && res.dir) || DESKTOP.dir || "") + "　點一下打開文件夾";
    }catch(e){
      el.textContent = "體系文件夾讀取失敗";
      el.classList.remove("on");
      el.title = String((e && e.message) || e);
    }
    return;
  }
  if(STATE_BRIDGE){
    try{
      const disk = await bridgeScanSystems();
      paintDirCount(disk.files.size, (DATA.systems || []).length, disk.dir);
    }catch(e){
      el.textContent = "體系文件夾讀取失敗";
      el.classList.remove("on");
      el.title = String((e && e.message) || e);
    }
    return;
  }
  el.textContent = "未連接固定目錄服務";
  el.classList.remove("on");
  el.title = "雙擊根目錄「打開頁面.bat」後，體系會固定寫入 references/systems";
}
async function syncSystemsFromRepo(){
  if(sysSyncBusy) return;
  const btn = $("btnSysSync");
  sysSyncBusy = true; pullBtn(btn, "讀取清單…", true);
  const ctx = {dir: null, note: "", disk: null, written: 0, loaded: 0, skipped: 0, failed: []};
  try{
    // 體系不再選目錄：本地服務在就寫固定 references/systems，不在就只載入頁面。
    if(STATE_BRIDGE){
      ctx.disk = await bridgeScanSystems();
    }else if(!isDesktop()){
      ctx.note = "未連接固定目錄服務";
    }

    const files = await repoSystemFiles();
    if(!files.length){ toast("倉庫裏沒有體系文件"); return; }

    const page = localSystemNames();
    systemState.create = systemState.create || [];
    const dupOnDisk = (key, nm) => ctx.disk && (ctx.disk.keys.has(key) || ctx.disk.names.has(nm));
    const dupOnPage = (key, nm) => page.keys.has(key) || page.names.has(nm);

    let done = 0;
    const queue = files.slice();
    const worker = async () => {
      while(queue.length){
        const name = String(queue.shift().name);
        try{
          // 文件已在目錄裏：不重複下載（同名不覆蓋是本功能的既定口徑）。
          if(ctx.disk && ctx.disk.files.has(name)){
            ctx.skipped++;
          }else{
            const text = await repoFetchSystem(name);
            const item = normalizeSystemFile(JSON.parse(text));
            if(!item) throw new Error("不是體系文件");
            if(takeRepair()) ctx.repaired = (ctx.repaired || 0) + 1;
            const key = String(item.key), nm = String(item.name || key);
            // 有目錄時只按磁盤判重：頁面裏可能還留着以前"只寫頁面"的體系，
            // 拿它判重會讓一次真正的落盤變成"全部跳過"（2026-11-26 用戶反饋）。
            if(ctx.disk ? dupOnDisk(key, nm) : dupOnPage(key, nm)){
              ctx.skipped++;
            }else{
              if(ctx.disk){
                await bridgeWriteSystem(name, item);
                ctx.disk.files.set(name, key); ctx.disk.keys.add(key); ctx.disk.names.add(nm);
                ctx.written++;
              }
              if(!dupOnPage(key, nm)){
                systemState.create.push(item);
                page.keys.add(key); page.names.add(nm);
                ctx.loaded++;
              }
            }
          }
        }catch(e){
          ctx.failed.push(name + "：" + ((e && e.message) || e));
        }
        done++;
        pullBtn(btn, `更新體系 ${done}/${files.length}`, true);
        await sleep(SYS_SYNC_CFG.delayMs);
      }
    };
    await Promise.all(Array.from({length: Math.min(SYS_SYNC_CFG.workers, files.length)}, worker));

    if(ctx.loaded && isDesktop()) ctx.written = await desktopPersistMissing();
    if(ctx.loaded){ saveSystems(); applySystemState(); renderAll(); }
    if(ctx.disk) paintDirCount(ctx.disk.files.size, (DATA.systems || []).length,
      ctx.dir ? ctx.dir.name : "references/systems");
    else if(isDesktop()) refreshDirCount(false);      // 桌面版沒有目錄句柄，標題旁計數要自己刷
    toast(syncSummary(files.length, ctx));
  }catch(e){
    toast("更新體系失敗：" + e.message + "（檢查網絡或倉庫地址）");
  }finally{
    sysSyncBusy = false; pullBtn(btn, "", false);
    if(!ctx.disk) refreshDirCount(false);   // 沒走磁盤分支時才重新查一次目錄數量
  }
}

/* 「更新體系」結束語：倉庫數 / 落盤數 / 載入頁面數 / 跳過數 / 失敗原因。 */
function syncSummary(total, ctx){
  const parts = ["倉庫 " + total + " 個"];
  if(isDesktop()){
    if(ctx.written) parts.push("寫入本機體系庫 " + ctx.written + " 個");
    parts.push("頁面載入 " + ctx.loaded + " 個");
  }else if(ctx.disk){
    parts.push("寫入 " + (ctx.dir ? (ctx.dir.name || "所選目錄") : "references/systems") + " " +
      ctx.written + " 個文件（目錄內共 " + ctx.disk.files.size + " 個）");
    if(ctx.loaded) parts.push("頁面載入 " + ctx.loaded + " 個");
  }else{
    parts.push("未連接固定目錄服務，只載入頁面 " + ctx.loaded + " 個");
  }
  if(ctx.skipped) parts.push("已存在跳過 " + ctx.skipped + " 個（本機優先，不覆蓋）");
  if(ctx.repaired) parts.push(ctx.repaired + " 個文件格式偏舊，已兼容讀取");
  if(ctx.failed.length){
    const shown = ctx.failed.slice(0, 3).join("；");
    parts.push("失敗 " + ctx.failed.length + " 個（" + shown + (ctx.failed.length > 3 ? "…" : "") + "）");
  }
  let msg = "更新體系：" + parts.join("｜");
  if(ctx.skipped) msg += "；要取倉庫裏的新版，用「導入體系文件」重導（會先問一次）";
  if(isDesktop()) return msg + (ctx.written ? "；文件在「體系管理」標題旁的本機庫" : "");
  if(ctx.disk && ctx.written) msg += "；跑 merge_systems.py ＋ rebuild_view.py 纔會進構建";
  if(!ctx.disk) msg += "；要落盤請雙擊「打開頁面.bat」，固定寫入 references/systems" +
    (ctx.note ? "（" + ctx.note + "）" : "");
  return msg;
}

$("sysExportAll").addEventListener("click", exportAllSystems);
$("sysExport").addEventListener("click", exportSystemFile);
$("sysImport").addEventListener("click", () => {
  if(isDesktop()){ desktopImportSystems(false); return; }
  $("sysFile").click();
});
$("sysImportDir").addEventListener("click", () => {
  if(isDesktop()){ desktopImportSystems(true); return; }
  $("sysDir").click();
});
$("sysFile").addEventListener("change", e => {
  importSystemFiles(Array.from(e.target.files));
  e.target.value = "";
});
$("sysDir").addEventListener("change", e => {
  importSystemFiles(Array.from(e.target.files));
  e.target.value = "";
});
$("sysSave").addEventListener("click", saveSystem);
$("sysQ").addEventListener("input", () => { sysResults(true); syncSysFStat(); });
$("sysFilterBtn").addEventListener("click", e => {
  e.stopPropagation();
  const p = $("sysFilterPanel");
  if(p.hidden) openSysFilterPanel(); else closeSysFilterPanel();
});
$("sysFClose").addEventListener("click", closeSysFilterPanel);
$("sysFReset").addEventListener("click", resetSysFilter);
$("sysFBody").addEventListener("click", e => {
  const b = e.target.closest(".fopt"); if(!b) return;
  if(b.dataset.g !== "attr") return;
  const v = b.dataset.v;
  toggleAttrRolling(SYS_FILTER.attr, v, 2);
  syncAttrButtons("sysFBody", SYS_FILTER.attr);
  applySysFilter();
});
$("sysFilter").addEventListener("input", renderSysList);
$("sysResults").addEventListener("click", e => { const b = e.target.closest(".sres"); if(b && !b.disabled) addNode(b.getAttribute("data-id")); });
$("sysZoomBar").addEventListener("click", e => {
  const b = e.target.closest("[data-z]");
  if(!b) return;
  const act = b.getAttribute("data-z");
  if(act === "fit") setSysZoom(sysFitK());
  else if(act === "in") setSysZoom(sysZoom * ZOOM_STEP);
  else if(act === "out") setSysZoom(sysZoom / ZOOM_STEP);
  else setSysZoom(1);
});
(function bindCanvas(){
  const canvas = $("sysCanvas");
  canvas.addEventListener("contextmenu", e => {
    e.preventDefault();
    const note = e.target.closest(".cnote");
    const card = e.target.closest(".cnode");
    const skEl = e.target.closest(".skcard");
    const label = e.target.closest(".clabel");
    if(note){ openNoteMenu(note.getAttribute("data-id"), e.clientX, e.clientY); return; }
    if(skEl){ openSkMenu(skEl.getAttribute("data-skey"), e.clientX, e.clientY); return; }
    if(card){ openNodeMenu(card.getAttribute("data-id"), e.clientX, e.clientY); return; }
    // 名詞卡有自己的菜單（連線/刪除），右鍵不該順手在它底下建備註文本
    const termEl = e.target.closest(".cterm");
    if(termEl){ openTermMenu(termEl.getAttribute("data-t"), e.clientX, e.clientY); return; }
    if(label) return;                     // 連線標籤有自己的右鍵菜單
    closeNodeMenu(); closeEdgeMenu(); closeNoteMenu(); cancelLinkMode();
    const p = pos(e);
    openCanvasNote(Math.max(4, p.x), Math.max(4, p.y), null);
  });
  /* 備註文本拖動：寫回 graph.notes 的 x/y，隨 canvas.notes 落庫。 */
  function noteMove(e){
    if(!noteDrag) return;
    autoScrollCanvas(e);
    // 與精靈卡一致：異常座標會讓備註文本突然跳到左上角，直接忽略。
    if(!Number.isFinite(e.clientX) || !Number.isFinite(e.clientY) ||
       (e.clientX === 0 && e.clientY === 0)) return;
    const p = pos(e);
    const dx = p.x - noteDrag.sx, dy = p.y - noteDrag.sy;
    if(Math.abs(dx) > 2400 || Math.abs(dy) > 2400) return;
    const row = (graph.notes||[]).find(n => String(n.id) === noteDrag.id);
    if(!row) return;
    // 以前這裏卡的是 canvas.clientWidth（視口寬），畫布一寬就拖不到右邊；改按座標上限
    row.x = Math.max(4, Math.min(noteDrag.ox + dx, COORD_MAX));
    row.y = Math.max(4, Math.min(noteDrag.oy + dy, COORD_MAX));
    const el = canvas.querySelector(`.cnote[data-id="${CSS.escape(noteDrag.id)}"]`);
    if(el){ el.style.left = row.x+"px"; el.style.top = row.y+"px"; }
    scheduleEdges();              // 備註文本下移時畫布高度與 viewBox 同步撐開
  }
  function noteEnd(){
    if(!noteDrag) return;
    const el = canvas.querySelector(`.cnote[data-id="${CSS.escape(noteDrag.id)}"]`);
    if(el){
      el.classList.remove("drag");
      try{ el.releasePointerCapture(noteDrag.pointerId); }catch(ex){}
    }
    noteDrag = null;
    flushEdges();                 // 結束時不重算座標，保持最後一次有效位置
  }
  function moveTo(e){
    if(!drag) return;
    autoScrollCanvas(e);
    // 異常座標（合成事件 / 指針捕獲丟失 / clientX=0）會讓卡片突然跳到左上角，直接忽略。
    if(!Number.isFinite(e.clientX) || !Number.isFinite(e.clientY) ||
       (e.clientX === 0 && e.clientY === 0)) return;
    const p = pos(e);
    const dx = p.x - drag.sx, dy = p.y - drag.sy;
    if(Math.abs(dx) > 2400 || Math.abs(dy) > 2400) return;
    const nd = objByKey(drag.key); if(!nd) return;
    const isSkill = isSkillKey(drag.key);
    const w = isSkill ? (nd.w || GEO.skW) : GEO.editW, h = isSkill ? (nd.h || GEO.skH) : GEO.editH;
    nd.x = Math.max(4, Math.min(drag.ox + dx, COORD_MAX));
    nd.y = Math.max(4, Math.min(drag.oy + dy, COORD_MAX));
    if(drag.el){ drag.el.style.left = nd.x+"px"; drag.el.style.top = nd.y+"px"; }
    scheduleEdges();
  }
  function endDrag(){
    if(!drag) return;
    const card = drag.el;
    if(card){
      card.classList.remove("drag");
      try{ card.releasePointerCapture(drag.pointerId); }catch(e){}
    }
    drag = null;
    flushEdges();         // 結束時不重算座標，保持最後一次有效位置（順帶清掉待觸發的節流重繪）
  }
  canvas.addEventListener("pointerdown", e => {
    if(e.button !== 0) return;
    const noteEl = e.target.closest(".cnote");
    if(noteEl){
      // 連線模式：點備註文本即完成連線（備註文本可從任一端發起），不啟動拖動。
      if(linkFrom != null){
        const nid = String(noteEl.getAttribute("data-id"));
        if(nid !== String(linkFrom)) addEdge(linkFrom, nid);
        cancelLinkMode();
        return;
      }
      if(noteEl.scrollHeight>noteEl.clientHeight && e.clientX>noteEl.getBoundingClientRect().right-15*sysZoom)return;
      const row = (graph.notes||[]).find(n => String(n.id) === String(noteEl.getAttribute("data-id")));
      const np = pos(e);
      if(row && Number.isFinite(np.x) && Number.isFinite(np.y)){
        noteDrag = {id:String(row.id), ox:Number(row.x)||0, oy:Number(row.y)||0,
          sx:np.x, sy:np.y, pointerId:e.pointerId};
        noteEl.classList.add("drag");
        try{ noteEl.setPointerCapture(e.pointerId); }catch(ex){}
        noteEl.addEventListener("pointermove", noteMove);
        noteEl.addEventListener("pointerup", noteEnd);
        noteEl.addEventListener("pointercancel", noteEnd);
        e.preventDefault();
      }
      return;
    }
    const termEl = e.target.closest(".cterm");
    if(termEl){
      if(linkFrom != null){
        const key = termKeyOf(termEl.getAttribute("data-t"));
        if(key !== String(linkFrom)) addEdge(linkFrom, key);
        cancelLinkMode();
        return;
      }
      return;                      // 非連線模式的點選由卡片自己的拖動處理
    }
    const card = e.target.closest(".cnode, .skcard");
    const keyOf = el => el.classList.contains("skcard") ? el.getAttribute("data-skey") : el.getAttribute("data-id");
    // 連線模式：再點另一張卡即完成連線，不啟動拖動、不改動任何位置。
    if(linkFrom != null){
      if(card && keyOf(card) !== String(linkFrom)) addEdge(linkFrom, keyOf(card));
      cancelLinkMode();
      return;
    }
    if(!card) return;
    const key = keyOf(card);
    const nd = objByKey(key); if(!nd) return;
    const p = pos(e);
    if(!Number.isFinite(p.x) || !Number.isFinite(p.y)) return;
    drag = {key, el:card, ox:nd.x, oy:nd.y, sx:p.x, sy:p.y, pointerId:e.pointerId};
    card.classList.add("drag");
    // 指針捕獲：即使拖出畫布也持續收到 move/up，避免座標突變或事件丟失。
    try{ card.setPointerCapture(e.pointerId); }catch(e){}
    card.addEventListener("pointermove", moveTo);
    card.addEventListener("pointerup", endDrag);
    card.addEventListener("pointercancel", endDrag);
    e.preventDefault();
  });
  // 連線模式：臨時線跟着指針走。
  // 以前 pointer 從沒被賦值 → 根本沒有橡皮筋；這裏不用 rAF 節流，直接重繪，
  // 免得標籤頁不可見時 rAF 被瀏覽器掛起、線“卡住不動”。
  canvas.addEventListener("pointermove", e => {
    if(linkFrom == null) return;
    const p = pos(e);
    if(!Number.isFinite(p.x) || !Number.isFinite(p.y)) return;
    pointer = p;
    drawEdges();
  });
  peakRoot.addEventListener("pointerup", endDrag);
  peakRoot.addEventListener("pointerup", noteEnd);
  peakRoot.addEventListener("pointercancel", endDrag);
  peakRoot.addEventListener("pointercancel", noteEnd);

  // 從左側結果拖進畫布
  $("sysResults").addEventListener("dragstart", e => {
    const b = e.target.closest(".sres"); if(!b) return;
    e.dataTransfer.setData("text/plain", b.getAttribute("data-id"));
    e.dataTransfer.effectAllowed = "copy";
  });
  canvas.addEventListener("dragover", e => { e.preventDefault(); e.dataTransfer.dropEffect = "copy"; });
  canvas.addEventListener("drop", e => {
    e.preventDefault();
    const id = e.dataTransfer.getData("text/plain");
    if(/^\d+$/.test(id)&&Number(id)>0&&nodeOf(id)) addNodeAt(id, pos(e).x, pos(e).y);
  });
  function pos(ev){ return canvasPos(ev); }
})();
window.addEventListener("hashchange", () => {
  if(peakRoot.host.closest('[hidden]'))return;
  const k = decodeURIComponent(location.hash.slice(1));
  if(k && inListOf(k)) select(k, false);
});

/* ---------- 手機豎屏：列表頁 ⇄ 圖鑑頁 兩頁導航 ---------- */
const PHONE_MQ = matchMedia("(max-width:960px)");
let phoneBooting = true;          // 首屏渲染期間不自動跳圖鑑，手機端先進列表
let phoneScrollY = 0;             // 進圖鑑前的列表滾動位置，返回時復原
function isPhone(){ return PHONE_MQ.matches && peakPage.clientWidth<=960; }
function phoneView(){ return peakBody.getAttribute("data-mview") === "detail" ? "detail" : "list"; }
function phoneIsList(){ return isPhone() && phoneView() === "list"; }
function setPhoneView(v){
  const detail = v === "detail";
  peakBody.setAttribute("data-mview", detail ? "detail" : "list");
  if(detail){
    phoneScrollY = peakPage.scrollTop || 0;
    peakPage.scrollTo(0, 0);
  }else{
    peakPage.scrollTo(0, phoneScrollY || 0);
  }
  syncMHead();
}

$("showPicker").onclick=()=>{ldClose();if(!phoneIsList())setPhoneView("list")};
const phoneMotion=matchMedia("(prefers-reduced-motion: reduce)");
function syncPhoneArrow(){
  $("showDetail").classList.toggle("can-return",isPhone()&&!phoneIsList()&&peakPage.scrollTop>32);
}
peakPage.addEventListener("scroll",syncPhoneArrow,{passive:true});
$("showDetail").onclick=()=>{
  ldClose();
  if(phoneIsList())setPhoneView("detail");
  peakPage.scrollTo({top:0,behavior:phoneMotion.matches?"instant":"smooth"});
};
$("showSystems").onclick=()=>{
  ldClose();
  if(phoneIsList())setPhoneView("detail");
  const offset=$("systemsView").getBoundingClientRect().top-$("peakPhoneNav").getBoundingClientRect().bottom;
  peakPage.scrollTo({top:peakPage.scrollTop+offset-5,behavior:phoneMotion.matches?"instant":"smooth"});
};
peakContext.showSystems=({id,name})=>{
  const key=String(id);
  catalogPreview=null;
  if(!nodeOf(key))catalogPreview=libraryNode(id)||{k:key,id:Number(id),name,attr:"",skills:[],systems:[],aliases:[],custom_fields:[],audit:{},rating:"暫無評級"};
  ldClose();
  select(key);
  const reveal=()=>{
    if(panel.hidden||state.sel!==key)return;
    const offset=$("systemsView").getBoundingClientRect().top-peakPage.getBoundingClientRect().top-$("peakPhoneNav").offsetHeight;
    peakPage.scrollBy({top:offset-8,behavior:"instant"});
  };
  requestAnimationFrame(()=>requestAnimationFrame(reveal));
};
PHONE_MQ.addEventListener("change", applyGraphZoomAll);
$("showTeam").onclick=()=>ldToggle();
PHONE_MQ.addEventListener("change",()=>{if(isPhone())setPhoneView("detail")});
function phonePushHash(k, fromList){
  try{
    if(isPhone()){
      const st = {mk: k, mv: "detail"};
      if(fromList) history.pushState(st, "", "#" + encodeURIComponent(k));
      else history.replaceState(st, "", "#" + encodeURIComponent(k));
    }else{
      // The desktop selection is persisted via peakVisitKey.
    }
  }catch(e){}
}
/* 搜尋行要貼在工具欄下面，工具欄高度隨字體/橫滑變化，量一次寫進 CSS 變量 */
$("mBackFloat").addEventListener("click", () => {
  if(history.state && history.state.mv === "detail"){ history.back(); return; }
  setPhoneView("list");
  try{ history.replaceState(null, "", location.pathname + location.search); }catch(e){}
});
function syncMHead(){
  const h = peakRoot.querySelector("header");
  if(h && isPhone()) peakPage.style.setProperty("--mhead", h.offsetHeight + "px");
}
window.addEventListener("popstate", () => {
  if(peakRoot.host.closest('[hidden]'))return;
  if(!isPhone()) return;
  const k = decodeURIComponent(location.hash.slice(1) || "");
  if(k && nodeOf(k)){ state.sel = String(k); renderAll(); setPhoneView("detail"); }
  else { renderAll(); setPhoneView("list"); }
});
if(PHONE_MQ.addEventListener) PHONE_MQ.addEventListener("change", syncMHead);
else if(PHONE_MQ.addListener) PHONE_MQ.addListener(syncMHead);
window.addEventListener("resize", syncMHead);
/* ---------- 深色模式：跟隨系統，可手動切換並記住選擇 ---------- */
function syncPickerTop(){syncPickerListHeight()}
function syncPickerListHeight(){
  const picker = peakRoot.querySelector(".picker"), list = $("list");
  if(!picker || !list) return;
  if(isPhone()){ list.style.removeProperty("max-height"); return; }
  const pr = picker.getBoundingClientRect(), lr = list.getBoundingClientRect();
  const chromeH = Math.max(0, pr.height - lr.height);
  const avail = window.innerHeight - pr.top - chromeH - 16;
  list.style.maxHeight = Math.max(160, Math.round(avail)) + "px";
}
syncPickerTop();
window.addEventListener("resize", syncPickerTop);

initPeakRegion();

/* 啟動順序（2026-12-11）：先把“服務在哪、磁盤有沒有存檔”定下來再畫第一次。
   ① 用 file:// 打開時，命中本地服務會跳同源頁面；以前是先畫一遍再跳，等於整頁閃一下。
      現在探到了直接跳，本頁不再畫。
   ② 網頁版以前不讀 state/edits，關掉頁面再打開看到的是構建時的舊資料，
      會被當成“退出不儲存”。現在啟動時先讀回來再渲染。 */
async function bootPage(){
  let redirected = false;
  if(location.protocol === "file:"){
    redirected = await bridgeBoot(true);   // 命中服務就 location.replace，本頁停在空白
    if(redirected) return;
  }else{
    await bridgeBoot(false);
  }
  if(STATE_BRIDGE){ try{ await bridgeLoadEdits(); }catch(e){} }

  applyNoteSwitch();           // 頂部備註開關：恢復上次狀態
  paintLibSort();              // 精靈庫排序按鈕：預設倒序
  applySysZoom();              // 體系管理畫布：恢復上次的縮放比例
  loadPulledCache();          // 合併本機拉取緩存（全量新增 / 精選補全）
  refreshDirCount(false);     // 啟動時靜默讀一次目錄數量（有授權纔讀，不彈權限）
  // Saved additions must have their descriptions before the list filter runs.
  const pending=libraryAdds.filter(id=>LIB_MAP.has(Number(id))&&!soulOf(libraryNode(id)).trim());
  for(let i=0;i<pending.length;i+=6){
    const results=await Promise.allSettled(pending.slice(i,i+6).map(readLibrarySouls));
    if(results.some(x=>x.status==="rejected"))toast("部分魂印載入失敗，已保留列表紀錄，請重新載入");
  }
  applyLibraryAdds();          // 內部合併體系狀態；所屬體系由 systemsOfSpirit 現算，不再落節點
  imgCacheLoad();              // 異步讀回拉取時緩存的圖像（IndexedDB），到位後重繪
  const first = decodeURIComponent(location.hash.slice(1));
  phoneBooting = true;                  // 手機端首屏停在卡片牆，不自動跳圖鑑
  const last = loadJSON(peakVisitKey);
  const resume = !first && last?.sel && inListOf(last.sel);
  if(first && nodeOf(first)) select(first, false);
  else if(resume) select(last.sel, false);
  else if(inListOf("4942")) select("4942", false);
  else if(DATA.default && nodeOf(DATA.default)) select(DATA.default, false);
  else renderAll();                     // 空資料也要渲染一次空態提示
  phoneBooting = false;
  if(isPhone()) setPhoneView(state.sel ? "detail" : "list");
  syncMHead();
  syncPickerTop();              // 名單渲染完再量一次列表可用高度
  // 用構建裏的畫布修正過舊的頁面副本時提示一次，別讓用戶以為「更新沒生效」
  if(staleCanvasFixed && !staleCanvasNoticed){
    staleCanvasNoticed = true;
    const n = staleCanvasFixed;
    setTimeout(() => toast("已用構建裏的資料修正 " + n +
      " 個過期體系副本（本機舊版缺備註卡／連線；打開體系儲存一次即可固化）"), 700);
  }
  let bridgeWatchBusy = false;
  const bridgeWatch = setInterval(async () => {
    if(isDesktop() || bridgeWatchBusy) return;
    if(STATE_BRIDGE){ clearInterval(bridgeWatch); return; }   // 已經接上服務，輪詢不用再空轉
    bridgeWatchBusy = true;
    try{
      const ok = await bridgeBoot(false);   // 頁面先開、服務後啟動也能接上
      if(ok){
        await bridgeLoadEdits();
        renderAll();
        ldFlushPending();
        if(projectDirty) await projectSaveNow();
        clearInterval(bridgeWatch);
      }
    }finally{ bridgeWatchBusy = false; }
  }, 5000);
  desktopBoot();             // 桌面版才生效：接管體系庫落盤與導出／導入
  const visitList = $("list");
  if(resume && last.grid && Number.isFinite(last.top)) visitList.scrollTop = last.top;
  let visitTimer;
  visitList.addEventListener("scroll",()=>{
    clearTimeout(visitTimer);
    visitTimer=setTimeout(rememberPeakVisit,120);
  },{passive:true});
  window.addEventListener("pagehide",rememberPeakVisit);
  await lineupBoot();              // 右側陣容抽屜：本機儲存、長按拖入、頭像跳圖鑑
}
/* 啟動鏈路裏任何一步拋錯都不該讓頁面停在白屏：兜底渲染一次並留一條錯誤日誌 */
peakContext.peakReady=bootPage().catch(err => {
  try{ console.error("bootPage failed", err); }catch(e){}
  try{ renderAll(); }catch(e){}
  try{ toast("頁面資料載入出錯，已按當前資料渲染，刷新可重試"); }catch(e){}
});
return peakContext.peakReady;
}
