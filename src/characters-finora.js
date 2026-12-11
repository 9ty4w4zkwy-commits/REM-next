import {el,button} from './ui.js';
// Only the uninterrupted completed prefix is eligible. Opening/skipping a unit is not completion.
export function completedStoryPrefix(chapters,episodes,chapterDone,episodeDone){
 const allowedEpisodes=new Set(),allowedChapters=new Set();let last=null;
 for(const ch of chapters){
  const units=episodes.filter(ep=>ep.chapterId===ch.id);
  if(chapterDone[ch.id]===true){allowedChapters.add(ch.id);for(const ep of units)allowedEpisodes.add(ep.id);last={kind:'chapter',unit:ch};continue}
  if(!units.length)return {allowedEpisodes,allowedChapters,last};
  for(const ep of units){if(episodeDone[ep.id]!==true)return {allowedEpisodes,allowedChapters,last};allowedEpisodes.add(ep.id);last={kind:'episode',unit:ep}}
  allowedChapters.add(ch.id);
 }
 return {allowedEpisodes,allowedChapters,last};
}
export function eligibleCharacterCards(cards,prefix,chapters,episodes){
 const order=new Map();let n=0;for(const ch of chapters){for(const ep of episodes.filter(e=>e.chapterId===ch.id))order.set(ep.id,n++);order.set(ch.id,n++)}
 return cards.map(card=>({name:card.name,updates:card.updates.filter(u=>(u.kind==='chapter'?prefix.allowedChapters:prefix.allowedEpisodes).has(u.unit)).sort((a,b)=>(order.get(a.unit)??0)-(order.get(b.unit)??0))})).filter(c=>c.updates.length).sort((a,b)=>(order.get(a.updates[0].unit)??0)-(order.get(b.updates[0].unit)??0));
}
let cache;
function loadCards(){return cache??=(fetch('./content/books/characters-finora.json?v=1',{cache:'no-store'}).then(r=>{if(!r.ok)throw Error('Schede non disponibili');return r.json()}).catch(e=>{cache=null;throw e}))}
export function characterTrigger(book,episodes,getDone){
 const trigger=button('',open);trigger.classList.add('rem-characters-trigger');trigger.setAttribute('aria-label','Chi è chi finora');trigger.setAttribute('aria-haspopup','dialog');
 const svg=document.createElementNS('http://www.w3.org/2000/svg','svg');svg.setAttribute('viewBox','0 0 24 24');svg.setAttribute('aria-hidden','true');svg.setAttribute('fill','none');svg.setAttribute('stroke','currentColor');svg.setAttribute('stroke-width','1.5');svg.setAttribute('stroke-linecap','round');svg.setAttribute('stroke-linejoin','round');const path=document.createElementNS('http://www.w3.org/2000/svg','path');path.setAttribute('d','M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2 M22 21v-2a4 4 0 0 0-3-3.87 M16 3.13a4 4 0 0 1 0 7.75 M13 7a4 4 0 1 1-8 0 4 4 0 0 1 8 0');svg.append(path);trigger.append(svg,el('span',{text:'Chi è chi'}));
 async function open(){
  if(document.querySelector('.rem-characters-dialog'))return;
  const prefix=completedStoryPrefix(book.chapters,episodes,getDone(false),getDone(true));
  const dialog=el('dialog',{className:'rem-characters-dialog',attrs:{'aria-labelledby':'rem-characters-title'}});
  const close=()=>{dialog.close();dialog.remove();if(trigger.isConnected)trigger.focus({preventScroll:true})};
  const back=button('←',close);back.classList.add('rem-characters-back');back.setAttribute('aria-label','Torna alla storia');
  const label=prefix.last?(prefix.last.kind==='episode'?'DOPO '+('S'+prefix.last.unit.season+'E'+prefix.last.unit.number):'DOPO '+prefix.last.unit.title.split(' · ')[0]):'IL TUO PERCORSO';
  const list=el('div',{className:'rem-characters-list',attrs:{'aria-live':'polite'}},[el('p',{text:'Caricamento delle schede…'})]);
  const go=button('Torna alla storia',close);go.classList.add('rem-characters-return');
  dialog.append(el('div',{className:'rem-characters-inner'},[el('div',{className:'rem-characters-top'},[back,el('span',{text:label})]),el('h1',{attrs:{id:'rem-characters-title'}},['Chi è chi ',el('em',{text:'finora'})]),el('p',{className:'rem-characters-subtitle',text:'Solo quello che hai già letto o ascoltato, niente anticipazioni.'}),list,go]));
  dialog.addEventListener('cancel',e=>{e.preventDefault();close()});document.body.append(dialog);dialog.showModal();
  try{
   const data=await loadCards();if(!dialog.isConnected)return;
   const cards=eligibleCharacterCards(data[book.id]||[],prefix,book.chapters,episodes);list.replaceChildren();
   if(!cards.length){list.append(el('p',{className:'rem-characters-empty',text:prefix.last?'Non ci sono ancora schede disponibili per questa parte completata.':'Completa il primo episodio o capitolo per scoprire i personaggi. Le schede si aggiornano con il tuo percorso.'}));return}
   for(const [i,card] of cards.entries()){
    // A compact identity card, not a repeated episode recap.
    const first=card.updates[0].text;
    const copy=el('div',{className:'rem-character-copy'},[el('h2',{text:card.name}),el('p',{text:first})]);
    const encounters=[...new Set(card.updates.slice(1).map(u=>u.text))].filter(text=>text!==first);
    if(encounters.length)copy.append(el('details',{className:'rem-character-history'},[el('summary',{text:'Gli incontri finora'}),...encounters.map(text=>el('p',{text}))]));

    list.append(el('article',{className:'rem-character-card'+(i===0?' rem-character-first':'')},[el('span',{className:'rem-character-initial',text:card.name[0],attrs:{'aria-hidden':'true'}},[]),copy]))
   }
   if(book.id==='montecristo'&&prefix.allowedEpisodes.has('capitolo-01-parte-02')&&!prefix.allowedEpisodes.has('capitolo-07-parte-03'))list.append(el('aside',{className:'rem-character-mystery',text:'Un mistero aperto: la sosta all’isola d’Elba. E quella lettera…'}));
  }catch{if(dialog.isConnected)list.replaceChildren(el('p',{text:'Schede non disponibili. Riprova tra poco.'}))}
 }
 return trigger;
}
