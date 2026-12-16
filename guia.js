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
    if((event.metaKey || event.ctrlKey) && event.key.toLowerCase()==='k'){
      event.preventDefault();
      if(search.open)query.select();
      else openSearch();
    }
  });
}
