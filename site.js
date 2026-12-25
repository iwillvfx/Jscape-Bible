const $=s=>document.querySelector(s), cards=[...document.querySelectorAll('.card')], viewer=$('dialog');
let active=[], current;
$('.grid').append(...cards.sort((a,b)=>a.querySelector('strong').textContent.localeCompare(b.querySelector('strong').textContent)));
function filter(){
 active=[...document.querySelectorAll('.card')].filter(c=>!(c.hidden=!!(($('select').value&&$('select').value!==c.dataset.group)||!c.textContent.toLowerCase().includes($('input').value.trim().toLowerCase()))));
 $('output').textContent=active.length+' / '+cards.length;
}
$('select').onchange=$('input').oninput=filter;filter();
function show(i){
 current=(i+active.length)%active.length;
 const c=active[current],img=c.querySelector('img');
 $('dialog img').src=img.src;$('dialog img').alt=img.alt;
 $('dialog span').textContent=img.alt+' · '+c.dataset.id;
 if(!viewer.open)viewer.showModal();
}
cards.forEach(c=>c.onclick=()=>show(active.indexOf(c)));
$('.close').onclick=()=>viewer.close();
$('dialog div button').onclick=()=>show(current-1);
$('dialog div button:last-child').onclick=()=>show(current+1);
viewer.onkeydown=e=>{if(e.key==='ArrowRight')show(current+1);if(e.key==='ArrowLeft')show(current-1)};
