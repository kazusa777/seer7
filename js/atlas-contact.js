const button=document.getElementById('atlas-contact');
const dialog=document.getElementById('contact-dialog');
button.onclick=()=>{
    dialog.showModal();
};
dialog.onclick=e=>{
    if(e.target!==dialog)return;
    const r=dialog.getBoundingClientRect();
    if(e.clientX<r.left||e.clientX>r.right||e.clientY<r.top||e.clientY>r.bottom)dialog.close();
};
if(location.origin==='https://kazusa777.github.io' && location.pathname.startsWith('/seer7/') && window.top===window){
 const endpoint='https://seer7-visitors.lolikazusa.workers.dev/';
 const key='seer7.visit.day';
 const day=()=>new Intl.DateTimeFormat('sv-SE',{timeZone:'Asia/Taipei'}).format(new Date());
 const panel=document.createElement('section');
 panel.className='visit-summary';
 panel.innerHTML='<h3>訪客統計</h3><div aria-live="polite">載入中…</div><small>依瀏覽器估算，台灣時間每日歸零。清除網站資料後會重新計人。</small>';
 dialog.append(panel);
 const row=panel.querySelector('div');
 async function load(record){
  try{
   let last;
   try{last=localStorage.getItem(key)}catch{record=false}
   const res=await fetch(endpoint,{method:record?'POST':'GET',credentials:'omit',referrerPolicy:'no-referrer',cache:'no-store',headers:record?{'X-Seer-Visit':!last?'first':last===day()?'repeat':'daily'}:{}});
   if(!res.ok)throw Error();
   const data=await res.json();
   if(record)try{localStorage.setItem(key,data.day)}catch{}
   row.replaceChildren(...[['今日訪客',data.today],['累計訪客',data.visitors],['累計瀏覽',data.views]].map(([title,value])=>{
    const cell=document.createElement('span'),count=document.createElement('b');
    count.textContent=Number(value).toLocaleString('zh-TW');
    cell.append(title,count);return cell;
   }));
  }catch{row.textContent='統計暫時無法載入'}
 }
 const ready=navigator.locks?navigator.locks.request(key,()=>load(true)):load(true);
 button.addEventListener('click',()=>ready.then(()=>load(false)));
}
