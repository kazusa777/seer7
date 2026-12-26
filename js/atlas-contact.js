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
