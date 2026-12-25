const el=id=>document.getElementById(id);
const shots=[...document.querySelectorAll('.capture')], modal=document.querySelector('dialog');
let active=shots, pos;
function show(i){
 pos=(i+active.length)%active.length;
 const card=active[pos],img=card.querySelector('img');
 modal.querySelector('img').src=img.src;modal.querySelector('img').alt=img.alt;
 modal.querySelector('span').textContent=img.alt+' / '+card.querySelector('small').textContent;
 if(!modal.open)modal.showModal();
}
shots.forEach(c=>c.onclick=()=>show(active.indexOf(c)));
el('lighting').onchange=e=>{active=shots.filter(c=>!(c.hidden=!!e.target.value&&c.dataset.state!==e.target.value))};
modal.querySelector('.close').onclick=()=>modal.close();
modal.querySelector('div button').onclick=()=>show(pos-1);
modal.querySelector('div button:last-child').onclick=()=>show(pos+1);
modal.onkeydown=e=>{if(e.key==='ArrowRight')show(pos+1);if(e.key==='ArrowLeft')show(pos-1)};
let current,stage,version=0;
async function display(){
 const ticket=++version;
 el('status').textContent='Opening '+current.name+'…';
 try{
  stage??=await import('./characters3d/stage.js');
  if(ticket!==version)return;
  await stage.select(current);
  if(ticket!==version)return;
  el('status').textContent='';el('start').hidden=true;
  for(const id of ['pause','reset','motion'])el(id).hidden=false;
 }catch(e){
  if(ticket!==version)return;
  console.error(e);
  el('status').textContent='3D unavailable. Check WebGL and your connection.';
  el('start').hidden=false;el('start').textContent='Try again';
 }
}
function pick(person){
 current=person;el('person').textContent=person.name;
 el('role').textContent=person.role+' · '+person.cm+' cm · '+person.moves+' movements';
 for(const b of el('roster').children)b.setAttribute('aria-pressed',b.dataset.id===person.id);
 display();
}
el('start').onclick=()=>current&&display();
fetch('characters3d/roster.json',{cache:'no-store'}).then(r=>r.json()).then(list=>{
 el('count').textContent=list.length+' finished models';
 for(const m of list){
  const b=document.createElement('button');b.innerHTML='<img loading="lazy" alt=""><b></b>';b.firstChild.src='gallery/face/'+m.id+'.jpg';b.firstChild.alt=m.name+', approved picture';b.firstChild.onerror=e=>e.target.remove();b.lastChild.textContent=m.name;b.dataset.id=m.id;b.onclick=()=>pick(m);el('roster').append(b);
 }
 const waiting=['KENJI','RAHIMI'].filter(id=>!list.some(x=>x.id===id)).map(id=>id==='KENJI'?'Kenji':'Dr. Rahimi');
 el('pending').textContent=waiting.length?'In progress · '+waiting.join(', '):'';
 pick(list[0]);
}).catch(()=>{el('status').textContent='Could not load the roster. Refresh to retry.'});
