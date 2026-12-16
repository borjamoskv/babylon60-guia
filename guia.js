const items = [...document.querySelectorAll('aside nav a')];
const regions = items.map(a => document.querySelector(a.hash));
function updateIndex() {
  let index = 0;
  regions.forEach((s,i) => {if (s.getBoundingClientRect().top < 154) index=i;});
  items.forEach((a,i) => {
    if(i===index) a.setAttribute('aria-current','location');
    else a.removeAttribute('aria-current');
  });
}
updateIndex();
addEventListener('scroll',updateIndex,{passive:true});
addEventListener('resize',updateIndex);
document.querySelector('.mobile nav').addEventListener('click',e=>{
  if(e.target.closest('a')) document.querySelector('.mobile').open=false;
});
const icon = '<svg width="17" height="17" viewBox="0 0 20 20" fill="none" stroke="currentColor" stroke-width="1.5" aria-hidden="true"><rect x="7" y="7" width="10" height="10" rx="1.5"/><path d="M4.5 13H4a1 1 0 0 1-1-1V4a1 1 0 0 1 1-1h8a1 1 0 0 1 1 1v.5"/></svg>';
let timer;
const statusBox=document.querySelector('#aviso');
if(navigator.clipboard) document.querySelectorAll('.cmd').forEach(row=>{
  const code=row.querySelector('code');
  const btn=document.createElement('button');
  btn.type='button';
  btn.title='Copiar comando';
  btn.setAttribute('aria-label','Copiar '+code.textContent);
  btn.innerHTML=icon;
  btn.addEventListener('click',async()=>{
    try {
      await navigator.clipboard.writeText(code.textContent);
      btn.textContent='✓';
      btn.classList.add('ok');
      statusBox.textContent='Comando copiado';
      setTimeout(()=>{btn.innerHTML=icon;btn.classList.remove('ok');},1600);
    } catch {
      const selection=getSelection();
      selection.selectAllChildren(code);
      statusBox.textContent='Texto seleccionado. Usa el comando de copiar.';
    }
    clearTimeout(timer);
    timer=setTimeout(()=>{statusBox.textContent='';},2500);
  });
  row.append(btn);
});
