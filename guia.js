'use strict';
const one = (selector, root = document) => root.querySelector(selector);
const all = (selector, root = document) => [...root.querySelectorAll(selector)];
const html = document.documentElement;
const mobile = one('.mobile');
const downloads = one('#descargas');
const sections = all('main section');
const labels = sections.map(section => one('h2',section).lastChild.textContent.trim());
const menus = all('nav').map(nav => all('a',nav));
const search = one('#buscador');
const query = one('#consulta');
const results = one('#resultados');
const searchButton = one('#buscar');
const theme = one('#tema');
const notice = one('#aviso');
const bar = one('#progreso');
const icon = name => '<svg class="icon" aria-hidden="true"><use href="#i-'+name+'"/></svg>';

function closeMenus() {
  mobile.open = false;
  downloads.open = false;
}
document.addEventListener('click', event => {
  for (const menu of [mobile, downloads]) {
    if (!menu.contains(event.target) || event.target.closest('a')) menu.open=false;
  }
});
document.addEventListener('focusin',event => {
  for (const menu of [mobile,downloads]) {
    if (!menu.contains(event.target)) menu.open=false;
  }
});
function updateTheme() {
  const dark = html.dataset.tema === 'oscuro';
  theme.title = dark ? 'Activar modo claro' : 'Activar modo oscuro';
  theme.setAttribute('aria-label',theme.title);
}
theme.hidden=false;
updateTheme();
theme.addEventListener('click',()=>{
  if (html.dataset.tema) delete html.dataset.tema;
  else html.dataset.tema='oscuro';
  try {localStorage.setItem('b60-tema',html.dataset.tema || 'claro')} catch {}
  updateTheme();
});

let current=-1, frame;
function showReadingPosition(){
  frame=undefined;
  const offset = one('header').offsetHeight+mobile.offsetHeight+55;
  const atEnd=window.scrollY+innerHeight>=html.scrollHeight-4;
  let index=0;
  sections.forEach((section,i)=>{
    if (section.getBoundingClientRect().top<=offset || atEnd) index=i;
  });
  const start = one('.hero').offsetHeight;
  const progress=(scrollY-start)/Math.max(1,html.scrollHeight-innerHeight-start);
  bar.style.transform='scaleX('+Math.min(1,Math.max(0,progress))+')';
  if(index===current) return;
  current=index;
  one('#current').textContent=labels[index];
  for (const menu of menus) menu.forEach((link,i)=>{
    if(i===index) link.setAttribute('aria-current','location');
    else link.removeAttribute('aria-current');
  });
}
function scheduleUpdate(){
  if(!frame) frame=requestAnimationFrame(showReadingPosition);
}
addEventListener('scroll',scheduleUpdate,{passive:true});
addEventListener('resize',scheduleUpdate);
showReadingPosition();

sections.forEach((section,index)=>{
  const link=document.createElement('a');
  link.className='pinlink';
  link.href='#'+section.id;
  link.title='Enlace a «'+labels[index]+'»';
  link.setAttribute('aria-label',link.title);
  link.innerHTML=icon('pin');
  one('h2',section).append(link);
});

let timer;
if(navigator.clipboard) all('.cmd').forEach(row=>{
  const code=one('code',row);
  const btn=document.createElement('button');
  btn.type='button';
  btn.title='Copiar comando';
  btn.setAttribute('aria-label','Copiar '+code.textContent);
  btn.innerHTML=icon('copy');
  btn.addEventListener('click',async()=>{
    try {
      await navigator.clipboard.writeText(code.textContent);
      btn.innerHTML=icon('check');
      btn.classList.add('ok');
      notice.textContent='Comando copiado';
      setTimeout(()=>{btn.innerHTML=icon('copy');btn.classList.remove('ok')},1600);
    } catch {
      getSelection().selectAllChildren(code);
      notice.textContent='Texto seleccionado. Usa el comando de copiar.';
    }
    clearTimeout(timer);
    timer=setTimeout(()=>{notice.textContent=''},2600);
  });
  row.append(btn);
});

const normalize = s => s.normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase();
const catalog=sections.map((s,i)=>({
  id:s.id, title:labels[i],
  text:all('p,li,th,.cmd,td:not(:has(.cmd)),.alternative',s).map(el=>el.textContent).join(' ')
})).concat(all('dl>div').map(ref=>({
  id:ref.id,title:one('dt',ref).textContent,
  text:[...one('dd',ref).childNodes].map(n=>n.textContent).join(' ')
})));
function labelResult(el,text,term) {
  const pos=normalize(text).indexOf(term);
  if(!term || pos===-1) {el.textContent=text; return;}
  const mark=document.createElement('mark');
  mark.textContent=text.slice(pos,pos+term.length);
  el.append(text.slice(0,pos),mark,text.slice(pos+term.length));
}
let selected=-1, highlightTimer;
function selectResult(i){
  const entries=all('a',results);
  if(!entries.length)return;
  selected=(i+entries.length)%entries.length;
  entries.forEach((link,j)=>link.classList.toggle('selected',j===selected));
  entries[selected].scrollIntoView({block:'nearest'});
}
function listResults(){
  const term=normalize(query.value.trim());
  const hits=term ? catalog.filter(item=>normalize(item.title+' '+item.text).includes(term))
    .sort((a,b)=>Number(normalize(b.title).includes(term))-Number(normalize(a.title).includes(term)))
    :catalog.slice(0,sections.length);
  results.replaceChildren();
  selected=-1;
  one('#cuenta').textContent=!term?'Secciones':hits.length===0?'Sin resultados':hits.length===1?'1 resultado':hits.length+' resultados';
  for(const entry of hits){
    const link=document.createElement('a');
    link.href='#'+entry.id;
    const title=document.createElement('strong');
    labelResult(title,entry.title,term);
    link.append(title);
    if(term){
      const snippet=document.createElement('span');
      const start=Math.max(0,normalize(entry.text).indexOf(term)-46);
      const text=(start?'…':'')+entry.text.slice(start,start+138)+(entry.text.length>start+138?'…':'');
      labelResult(snippet,text,term);
      link.append(snippet);
    }
    link.addEventListener('click',event=>{
      if(event.metaKey || event.ctrlKey || event.shiftKey || event.altKey)return;
      event.preventDefault();
      search.close();
      clearTimeout(highlightTimer);
      one('.found')?.classList.remove('found');
      const target=document.getElementById(entry.id);
      if (target.closest('dl')) expandReference(target);
      if (entry.id==='cierre' && term) showAllChecks();
      const hit = term && !normalize(entry.title).includes(term)
        ? all('p,li,th,.cmd,td:not(:has(.cmd)),.alternative,dd',target)
            .find(el=>normalize(el.textContent).includes(term))
        : null;
      const focus = hit || target;
      location.hash=entry.id;
      requestAnimationFrame(()=>{
        focus.tabIndex=-1;
        focus.focus({preventScroll:true});
        focus.scrollIntoView({block:hit?'center':'start'});
        if(hit){
          hit.classList.add('found');
          highlightTimer=setTimeout(()=>hit.classList.remove('found'),2300);
        }
      });
    });
    results.append(link);
  }
  results.scrollTop=0;
}
function openSearch(){
  closeMenus();
  query.value='';
  listResults();
  search.showModal();
  query.focus();
}
if (typeof search.showModal==='function'){
  searchButton.hidden=false;
  if (!/Mac|iPhone|iPad/.test(navigator.platform)) one('kbd').textContent='Ctrl K';
  searchButton.addEventListener('click',openSearch);
  query.addEventListener('input',listResults);
  query.addEventListener('keydown',e=>{
    if(e.isComposing)return;
    if(e.key==='ArrowDown' || e.key==='ArrowUp'){
      e.preventDefault();
      selectResult(e.key==='ArrowDown'?selected+1:selected<0?-1:selected-1);
    }
    if(e.key==='Enter'){
      e.preventDefault();
      all('a',results)[Math.max(0,selected)]?.click();
    }
  });
  one('#cerrar').addEventListener('click',()=>search.close());
  search.addEventListener('click',event=>{
    if(event.target!==search)return;
    const rect=search.getBoundingClientRect();
    if(event.clientX<rect.left || event.clientX>rect.right || event.clientY<rect.top || event.clientY>rect.bottom)search.close();
  });
  document.addEventListener('keydown',event=>{
    if(event.key==='Escape'){
      if(search.open){
        event.preventDefault();
        search.close();
        return;
      }
      for(const menu of [mobile,downloads]){
        if(menu.open){ menu.open=false; one('summary',menu).focus(); }
      }
    }
    if((event.metaKey || event.ctrlKey) && event.key.toLowerCase()==='k' && !one('.sheet[open]')){
      event.preventDefault();
      if(search.open)query.select();
      else openSearch();
    }
  });
}

// The unfiltered table remains available in the original document and in print.
const rows=all('#cierre tbody tr');
const kinds=['rust','python','docs','docs','docs','commit','firma'];
const table=one('#cierre table');
table.before(one('#selector').content.cloneNode(true));
const selectors=all('.chips button');
const allChecks=one('#ver-todo');
function refreshChecks(){
  const requested=selectors.filter(b=>b.getAttribute('aria-pressed')==='true').map(b=>b.dataset.kind);
  rows.forEach((row,i)=>{row.hidden=requested.length>0 && !requested.includes(kinds[i])});
  const visible=rows.filter(row=>!row.hidden);
  const number=visible.reduce((n,row)=>n+all('.cmd',row).length,0);
  allChecks.disabled=!requested.length;
  const count=number===1?'1 comando':number+' comandos';
  one('#recuento').textContent=count+' · '+(requested.length
    ?'Los filtros se pueden combinar.':'Selecciona uno o varios tipos de cambio.');
  scheduleUpdate();
}
function showAllChecks(){
  selectors.forEach(b=>b.setAttribute('aria-pressed','false'));
  refreshChecks();
}
selectors.forEach(b=>b.addEventListener('click',()=>{
  b.setAttribute('aria-pressed',String(b.getAttribute('aria-pressed')!=='true'));
  refreshChecks();
}));
allChecks.addEventListener('click',showAllChecks);
refreshChecks();
all('.cmd code').forEach(code=>{
  const parts=code.textContent.split(/(<[^>]+>|--[a-z-]+|\/)/g);
  code.replaceChildren();
  parts.forEach(part=>{
    if(part.startsWith('--')||part.startsWith('<')){
      const token=document.createElement('span');
      token.className=part.startsWith('--')?'flag':'placeholder';
      token.textContent=part;
      code.append(token);
    }else{
      code.append(part);
      if(part==='/')code.append(document.createElement('wbr'));
    }
  });
});

// Reading a reference from the article leaves the current position untouched.
const refs=all('#referencias dl>div');
const task=one('#tarea');
const sheet=one('#ficha');
function expandReference(row,expand=true){
  row.classList.toggle('expanded',expand);
  one('button.refbutton',row).setAttribute('aria-expanded',String(expand));
  scheduleUpdate();
}
function followReference(){
  const target=refs.find(ref=>'#'+ref.id===location.hash);
  if(!target)return;
  expandReference(target);
  requestAnimationFrame(()=>target.scrollIntoView({block:'start'}));
}
refs.forEach(ref=>{
  const heading=one('dt',ref);
  const details=one('dd',ref);
  const button=document.createElement('button');
  details.id='detalle-'+ref.id;
  button.className='refbutton';
  button.setAttribute('aria-controls',details.id);
  button.setAttribute('aria-expanded','false');
  button.append(heading.textContent);
  button.insertAdjacentHTML('beforeend',icon('add'));
  button.addEventListener('click',()=>expandReference(ref,!ref.classList.contains('expanded')));
  heading.replaceChildren(button);
  ref.classList.add('fold');
});
addEventListener('hashchange',followReference);
if(location.hash)followReference();

function updateFeedback(dialog,text) {
  const box=one('.copy-status',dialog);
  clearTimeout(dialog.resetNotice);
  box.textContent=text;
  if(text)dialog.resetNotice=setTimeout(()=>{box.textContent=''},2600);
}
function displaySheet(dialog){
  closeMenus();
  updateFeedback(dialog,'');
  dialog.showModal();
  dialog.scrollTop=0;
}
function readRef(ref){
  one('#nombre-ficha').textContent=one('dt',ref).textContent;
  one('#explicacion').textContent=one('dd',ref).firstChild.textContent;
  const code=one('code',ref);
  one('#ruta').textContent=code.textContent;
  one('#detalle').href='#'+ref.id;
  displaySheet(sheet);
}
const allowNative = e=>e.metaKey||e.ctrlKey||e.altKey||e.shiftKey;
if(typeof sheet.showModal==='function'){
  const taskLink=document.createElement('a');
  taskLink.href='#plantilla';
  taskLink.textContent='Preparar tarea';
  one('#plantilla dd').append(taskLink);
  all('article a:not(.pinlink),[data-task],#plantilla dd a').forEach(link=>{
    const ref=refs.find(r=>'#'+r.id===link.hash);
    if(!ref)return;
    link.setAttribute('aria-haspopup','dialog');
    link.addEventListener('click',event=>{
      if(allowNative(event))return;
      event.preventDefault();
      if(ref.id==='plantilla')displaySheet(task);
      else readRef(ref);
    });
  });
}
all('dialog.sheet').forEach(dialog=>{
  all('.dismiss',dialog).forEach(btn=>btn.addEventListener('click',()=>dialog.close()));
  dialog.addEventListener('click',event=>{
    if(event.target!==dialog)return;
    const rect=dialog.getBoundingClientRect();
    if(event.clientX<rect.left||event.clientX>rect.right||event.clientY<rect.top||event.clientY>rect.bottom)dialog.close();
  });
});
one('#detalle').addEventListener('click',event=>{
  if(allowNative(event))return;
  sheet.close();
  const target=document.getElementById(event.currentTarget.hash.slice(1));
  expandReference(target);
  requestAnimationFrame(()=>one('button',target).focus({preventScroll:true}));
});
one('#copiar-ruta').addEventListener('click',async()=>{
  const text=one('#ruta');
  try{
    await navigator.clipboard.writeText(text.textContent);
    updateFeedback(sheet,'Referencia copiada');
  }catch{
    getSelection().selectAllChildren(text);
    updateFeedback(sheet,'Texto seleccionado. Usa el comando de copiar.');
  }
});

// Keep drafts entirely in the current document. No form submission or storage.
const fields=all('.fields textarea');
const manual=one('.manual',task);
const copyTask=one('#copiar-tarea');
task.addEventListener('input',()=>{
  manual.hidden=true;
  updateFeedback(task,'');
  one('span',copyTask).textContent=fields.some(f=>f.value.trim())?'Copiar tarea':'Copiar plantilla';
});
copyTask.addEventListener('click',async()=>{
  const text=fields.map(f=>'## '+f.labels[0].textContent+'\n'+f.value.trim()).join('\n\n');
  try{
    await navigator.clipboard.writeText(text);
    manual.hidden=true;
    updateFeedback(task,'Copiado al portapapeles');
    if(task.scrollHeight>task.clientHeight)task.scrollTop=task.scrollHeight;
  }catch{
    const area=one('textarea',manual);
    manual.hidden=false;
    area.value=text;
    area.focus();
    area.setSelectionRange(0,text.length,'backward');
    area.scrollTop=0;
    manual.scrollTop=0;
  }
});
