'use strict';
const search=document.querySelector('#search'),genre=document.querySelector('#genre'),list=document.querySelector('#movies'),count=document.querySelector('#count'),more=document.querySelector('#more');
let films=[],limit=12;
function render(){
  const q=search.value.trim().toLowerCase(),g=genre.value;
  const filtered=films.filter(m=>(!q||`${m.title} ${m.year}`.toLowerCase().includes(q))&&(!g||m.genres.includes(g)));
  count.textContent=`Showing ${Math.min(filtered.length,limit)} of ${filtered.length} films`;
  list.replaceChildren(...filtered.slice(0,limit).map(m=>{
    const card=document.createElement('article');card.className='film';
    const name=document.createElement('strong');name.textContent=m.title;
    const details=document.createElement('small');details.textContent=[m.year,...m.genres].filter(Boolean).join(' · ');
    card.append(name,details);return card;
  }));more.hidden=limit>=filtered.length;
}
function reset(){limit=12;render();}
search.addEventListener('input',reset);genre.addEventListener('change',reset);more.addEventListener('click',()=>{limit+=12;render();});
fetch('./catalog.json').then(r=>{if(!r.ok)throw Error('catalog');return r.json();}).then(data=>{
films=data.map(m=>({...m,genres:Array.isArray(m.genres)?m.genres:[]}));
for(const value of [...new Set(films.flatMap(m=>m.genres))].sort()){const opt=document.createElement('option');opt.value=opt.textContent=value;genre.append(opt);}render();
}).catch(()=>{count.textContent='The catalogue could not be loaded. Please reload the page.';});
