import {el,button} from './ui.js';
import {openMysteries} from './mysteries-finora-v1.js';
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
// Brief editorial identity labels; names remain gated by completed source units.
const identities={"montecristo":{"Edmond Dantès":"Giovane secondo del Pharaon.","Monsieur Morrel":"Armatore e proprietario del Pharaon.","Capitano Leclère":"Capitano del Pharaon, morto durante il viaggio.","Danglars":"Contabile del Pharaon, invidioso di Edmond.","Mercedes":"La giovane amata da Edmond.","Padre di Edmond":"Il padre di Edmond Dantès.","Caderousse":"Vicino di casa di Edmond e di suo padre.","Fernand":"Giovane innamorato di Mercedes, rivale sentimentale di Edmond.","Villefort":"Sostituto del procuratore del re a Marsiglia.","Renée":"La promessa sposa di Villefort.","Noirtier":"Il padre di Villefort.","Boville":"Funzionario che esamina la situazione dei detenuti.","Abate Faria":"Abate detenuto nel castello d’If.","Jacopo":"Marinaio che soccorre Dantès.","Carconta":"Moglie di Caderousse.","Alberto":"Figlio di Fernand e Mercedes.","Alì":"Uomo menzionato nei racconti sul passato di Fernand.","Emmanuele":"Collaboratore fedele della casa Morrel.","Coclite":"Collaboratore fedele dell’armatore Morrel.","Giulia":"Giovane della famiglia Morrel.","Penelon":"Marinaio del Pharaon.","Sindbad":"Nome utilizzato da un misterioso benefattore.","Massimiliano":"Giovane della famiglia Morrel.","Franz":"Giovane viaggiatore.","Gaetano":"Marinaio che accompagna Franz.","Pastrini":"Albergatore a Roma.","Luigi Vampa":"Pastore del quale Pastrini racconta la storia.","Peppino":"Uomo la cui sorte suscita l’interesse di Franz.","Conte di Montecristo":"Il misterioso conte che offre la propria carrozza ai giovani viaggiatori.","Bertuccio":"Uomo al servizio del conte.","Debray":"Luciano Debray, impegnato nel lavoro diplomatico.","Luciano":"Luciano Debray, impegnato nel lavoro diplomatico.","Beauchamp":"Giornalista della cerchia di Alberto.","Eugenia":"Giovane alla quale Alberto potrebbe legarsi in matrimonio.","Château-Renaud":"Conoscente di Alberto e Massimiliano Morrel.","Conte de Morcerf":"Padre di Alberto.","Assunta":"Cognata di Bertuccio.","Benedetto":"Bambino accolto da Assunta.","Abate Busoni":"Abate legato alla vicenda del diamante di Caderousse.","Haydée":"Giovane ospitata nella residenza del conte.","Edoardo":"Figlio della signora de Villefort.","Lord Wilmore":"Personaggio inglese di cui si parla presso la famiglia Morrel.","Valentina":"Giovane che incontra Massimiliano Morrel.","Maggiore Cavalcanti":"Uomo presentato al conte attraverso una lettera dell’abate Busoni.","Barrois":"Persona vicina a Noirtier.","Andrea Cavalcanti":"Giovane presentato in società insieme al maggiore Cavalcanti.","Avrigny":"Medico consultato da Valentina.","Louise":"Giovane della cerchia di Eugenia."},"pinocchio":{"Maestro Ciliegia":"Mastro Antonio, un falegname soprannominato maestro Ciliegia.","Geppetto":"Vecchio povero che desidera costruire un burattino.","Pinocchio":"Burattino di legno intagliato da Geppetto.","Grillo parlante":"Insetto parlante che abita nella casa di Geppetto.","Mangiafoco":"Burattinaio dall’aspetto temibile.","Arlecchino":"Burattino della compagnia di Mangiafoco.","Volpe":"Animale astuto che si presenta come amico di Pinocchio.","Gatto":"Compagno della Volpe.","Bambina":"Misteriosa bambina dai capelli turchini.","Fata":"La Bambina dai capelli turchini, rivelatasi una fata.","Falco":"Uccello al servizio della Fata.","Colombo":"Uccello che porta notizie di Geppetto.","Pescecane":"Enorme creatura marina.","Alidoro":"Cane incontrato da Pinocchio.","Lumaca":"Lenta abitante della casa della Fata.","Lucignolo":"Compagno di Pinocchio, poco incline alla scuola.","Tonno":"Pesce incontrato da Pinocchio durante la traversata."},"giro-del-mondo":{"Phileas Fogg":"Gentiluomo londinese del Reform Club, preciso e riservato.","Gambalesta":"Nuovo domestico di Fogg.","James Forster":"Precedente domestico di Fogg.","Fix":"Ispettore incaricato delle indagini sul furto alla banca.","Sir Francis Cromarty":"Compagno di viaggio di Fogg in India.","Kiuni":"Elefante acquistato da Fogg.","Auda":"Giovane donna indiana minacciata dal rito funebre del marito.","John Bunsby":"Pilota che propone a Fogg un viaggio verso Shanghai.","Batulcar":"Organizzatore di uno spettacolo di acrobati.","Proctor":"Colonnello americano.","Mudge":"Conducente di una slitta a vela."},"metamorfosi-ovidio":{"Astrea":"Divinità della giustizia.","Giove":"Dio del cielo e sovrano degli dèi.","Giganti":"Creature che sfidano gli dèi.","Licaone":"Uomo che mette alla prova Giove.","Deucalione":"Uno dei superstiti del diluvio.","Pirra":"Compagna di Deucalione e superstite del diluvio.","Temi":"Divinità che pronuncia l’oracolo.","Pitone":"Serpente gigantesco nato dopo il diluvio.","Apollo":"Dio che affronta Pitone.","Dafne":"Giovane ninfa che desidera vivere libera.","Cupido":"Dio dell’amore.","Diana":"Dea della caccia e modello di libertà per Dafne.","Peneo":"Divinità fluviale invocata da Dafne.","Io":"Giovane amata da Giove.","Giunone":"Dea e sposa di Giove.","Argo":"Custode dai molti occhi.","Inaco":"Divinità fluviale.","Mercurio":"Messaggero degli dèi.","Siringa":"Ninfa.","Pan":"Divinità dei boschi e dei pastori.","Epafo":"Figlio di Io.","Fetonte":"Giovane che cerca conferma della propria origine.","Climene":"Madre di Fetonte.","Sole":"Divinità del Sole.","Febo":"Divinità associata alla luce.","Eliadi":"Sorelle di Fetonte.","Cigno":"Personaggio legato a Fetonte.","Callisto":"Giovane seguace di Diana.","Coronide":"Giovane amata da Apollo.","Chirone":"Centauro.","Aglauro":"Giovane della famiglia di Cecrope.","Minerva":"Dea della sapienza.","Ociroe":"Figlia di Chirone.","Batto":"Pastore.","Cecrope":"Re di Atene.","Erse":"Giovane della famiglia di Cecrope.","Europa":"Giovane desiderata da Giove.","Cadmo":"Giovane alla ricerca di Europa.","Marte":"Dio della guerra.","Atteone":"Giovane cacciatore.","Semele":"Giovane amata da Giove.","Bacco":"Dio legato al vino e ai suoi culti.","Tiresia":"Indovino.","Narciso":"Giovane di straordinaria bellezza.","Eco":"Ninfa.","Penteo":"Re di Tebe.","Acete":"Marinaio che racconta la propria vicenda.","Piramo":"Giovane innamorato di Tisbe.","Tisbe":"Giovane innamorata di Piramo.","Venere":"Dea dell’amore.","Leucotoe":"Giovane amata dal Sole.","Clizia":"Giovane innamorata del Sole.","Vulcano":"Dio del fuoco e della forgia.","Salmacide":"Ninfa della sorgente.","Ermafrodito":"Giovane che incontra Salmacide.","Ino":"Donna perseguitata da Giunone.","Atamante":"Uomo colpito dalla follia.","Melicerte":"Bambino di Ino.","Tisifone":"Una delle Furie.","Nettuno":"Dio del mare.","Armonia":"Compagna di Cadmo.","Perseo":"Eroe, figlio di Giove.","Atlante":"Custode dei frutti d’oro.","Medusa":"Figura mitologica il cui capo possiede un potere pietrificante.","Andromeda":"Giovane esposta a un mostro marino.","Forza divina":"Potere che dà ordine al caos originario."},"la-bella-estate":{"Ginia":"Giovane ragazza che trascorre l’estate con le amiche.","Rosa":"Amica di Ginia.","Pino":"Ragazzo legato a Rosa.","Amelia":"Giovane modella che frequenta gli studi dei pittori.","Rodrigues":"Artista soprannominato Barbetta.","Guido":"Giovane della cerchia di Amelia e Rodrigues."},"jekyll-hyde":{"Utterson":"Avvocato, amico di Enfield.","Enfield":"Compagno di passeggiate di Utterson.","Hyde":"Uomo del racconto di Enfield, coinvolto nell’episodio della bambina e dell’assegno.","Jekyll":"Medico il cui testamento indica Hyde come beneficiario.","Lanyon":"Medico consultato da Utterson.","Poole":"Domestico di Jekyll.","Carew":"Vittima dell’assassinio raccontato da una cameriera.","Guest":"Collaboratore di Utterson."},"anna-karenina":{"Stepan Arkad’ic":"Oblonskij, marito di Dolly.","Dolly":"Moglie di Stepan Arkad’ic e madre dei suoi figli.","Matvej":"Domestico di Oblonskij.","Anna":"Sorella di Oblonskij.","Konstantin Levin":"Amico di Oblonskij.","Kitty":"Giovane amata da Levin.","Sergej":"Sergej Ivanovic, interlocutore di Levin.","Nikolaj":"Fratello di Levin.","Vronskij":"Giovane di cui Oblonskij parla a Levin.","Nordston":"Contessa della cerchia mondana.","Korsunskij":"Partner di ballo di Kitty.","Maša":"Donna vicina a Nikolaj.","Karenin":"Marito di Anna.","Petrickij":"Conoscente di Vronskij.","Betsy":"Principessa della cerchia mondana di Anna.","Rjabinin":"Acquirente del bosco di Oblonskij.","Jašvin":"Compagno di reggimento di Vronskij.","Serëza":"Figlio di Anna.","Machotin":"Rivale di Vronskij nella corsa.","Varen’ka":"Giovane conosciuta da Kitty durante il soggiorno di cura.","Stahl":"Signora che Kitty osserva durante il soggiorno di cura.","Petrov":"Membro della famiglia frequentata da Kitty.","Agaf’ja":"Donna della casa di Levin.","Griša":"Figlio di Dolly.","Tanja":"Figlia di Dolly.","Svijazskij":"Conoscente di Levin.","Golenišcev":"Vecchio conoscente di Vronskij.","Michajlov":"Pittore.","Lidija":"Donna che offre conforto religioso a Karenin.","Veslovskij":"Ospite che arriva insieme a Stiva.","Flerov":"Persona coinvolta nella controversia sull’ammissione.","Katavasov":"Conoscente di Levin.","L’vov":"Persona che Levin va a trovare.","Landau":"Chiaroveggente che esercita influenza su Karenin e Lidija.","Mitja":"Figlio di Kitty."},"delitto-e-castigo":{"Rascolnicov":"Giovane isolato e indebitato a Pietroburgo.","Vecchia prestatrice di denaro":"Usuraia alla quale Rascolnicov si rivolge.","Marmelàdov":"Ex impiegato conosciuto da Rascolnicov in una bettola.","Caterina Ivànovna":"Moglie di Marmelàdov.","Sonia":"Giovane della famiglia di Marmelàdov.","Nastasia":"Donna che si occupa di Rascolnicov presso il suo alloggio.","Dunia":"Sorella di Rascolnicov.","Marta Petrovna":"Donna coinvolta nella vicenda di Dunia.","Lugin":"Promesso sposo di Dunia.","Lisabetta":"Donna legata alla vecchia usuraia.","Rasumihin":"Amico di Rascolnicov.","Zosimov":"Medico.","Dusckin":"Uomo coinvolto nella vicenda degli orecchini.","Zamiotov":"Conoscente di Rascolnicov.","Paolina":"Bambina della famiglia di Marmelàdov.","Pulcheria":"Madre di Rascolnicov.","Porfirio":"Magistrato al quale Rascolnicov pensa di rivolgersi.","Svidrigailov":"Uomo legato al passato di Dunia.","Lebesiatnicov":"Conoscente di Lugin, interessato alle teorie sociali.","Amalia":"Donna in conflitto con Caterina Ivànovna."}};
const normName=s=>s.normalize('NFD').replace(/\p{M}/gu,'').replace(/[’‘]/g,"'").toLowerCase();
const aliasesFor=(name)=>({'Edmond Dantès':['Edmond','Dantès'],'Monsieur Morrel':['Morrel'],'Capitano Leclère':['Leclère'],'Abate Faria':['Faria'],'Phileas Fogg':['Fogg'],'Stepan Arkad’ic':['Oblonskij','Stiva','Stepan Arkad’ic'],'Konstantin Levin':['Levin','Konstantin'],'Rascolnicov':['Rascolnicov','Rodia'],'Rodrigues':['Rodrigues','Barbetta'],'Maestro Ciliegia':['maestro Ciliegia','mastro Antonio'],'Grillo parlante':['Grillo'],'Caterina Ivànovna':['Caterina'],'Vecchia prestatrice di denaro':['vecchia prestatrice','usuraia'],'Padre di Edmond':['padre di Edmond','padre di Dantès','vecchio Dantès']}[name]||[name]);
function mentions(text,name){const t=normName(text);return aliasesFor(name).some(alias=>{const a=normName(alias);let i=t.indexOf(a);while(i>=0){if(!/\p{L}/u.test(t[i-1]||'')&&!/\p{L}/u.test(t[i+a.length]||''))return true;i=t.indexOf(a,i+1)}return false})}
let cache;
function loadCards(){return cache??=(fetch('./content/books/characters-finora.json?v=1',{cache:'no-store'}).then(r=>{if(!r.ok)throw Error('Schede non disponibili');return r.json()}).catch(e=>{cache=null;throw e}))}
// The first recorded appearance must belong to this unit, and must already be unlocked.
// Chapter-only editorial cards cannot be assigned to an individual episode without evidence.
export function charactersIntroducedInUnit(cards,unit,episodic,episodes){
 if(!unit)return [];
 return cards.filter(card=>{
  const first=card.updates[0];if(!first)return false;
  if(episodic)return first.kind==='episode'&&first.unit===unit.id;
  return first.kind==='chapter'?first.unit===unit.id:episodes.some(e=>e.id===first.unit&&e.chapterId===unit.id);
 });
}
function characterSilhouette(){
 const wrap=el('span',{className:'rem-character-silhouette',attrs:{'aria-hidden':'true'}});
 const svg=document.createElementNS('http://www.w3.org/2000/svg','svg');
 for(const [key,value] of Object.entries({viewBox:'0 0 24 24',fill:'none',stroke:'currentColor','stroke-width':'1.5','stroke-linecap':'round','stroke-linejoin':'round','aria-hidden':'true',focusable:'false'}))svg.setAttribute(key,value);
 const head=document.createElementNS('http://www.w3.org/2000/svg','circle');head.setAttribute('cx','12');head.setAttribute('cy','8');head.setAttribute('r','3.5');
 const body=document.createElementNS('http://www.w3.org/2000/svg','path');body.setAttribute('d','M5 21v-1a7 7 0 0 1 14 0v1');
 svg.append(head,body);wrap.append(svg);return wrap;
}
export function characterTrigger(book,episodes,getDone){
 const trigger=button('',open);trigger.classList.add('rem-characters-trigger');trigger.setAttribute('aria-label','Chi è chi finora');trigger.setAttribute('aria-haspopup','dialog');
 const svg=document.createElementNS('http://www.w3.org/2000/svg','svg');svg.setAttribute('viewBox','0 0 24 24');svg.setAttribute('aria-hidden','true');svg.setAttribute('fill','none');svg.setAttribute('stroke','currentColor');svg.setAttribute('stroke-width','1.5');svg.setAttribute('stroke-linecap','round');svg.setAttribute('stroke-linejoin','round');const path=document.createElementNS('http://www.w3.org/2000/svg','path');path.setAttribute('d','M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2 M22 21v-2a4 4 0 0 0-3-3.87 M16 3.13a4 4 0 0 1 0 7.75 M13 7a4 4 0 1 1-8 0 4 4 0 0 1 8 0');svg.append(path);trigger.append(svg,el('span',{text:'Chi è chi finora'}));
 async function open(){return openDialog({anchor:trigger})}
 async function openDialog({anchor=trigger,sheet=false,name=null,names=null,details=null,localUnit=null,localEpisode=false}={}){
  if(document.querySelector('.rem-characters-dialog'))return;
  const prefix=completedStoryPrefix(book.chapters,episodes,getDone(false),getDone(true));
  const dialog=el('dialog',{className:'rem-characters-dialog'+(sheet?' rem-characters-sheet':'')+(name?' rem-characters-mini':'')+(localUnit?' rem-characters-local':''),attrs:{'aria-labelledby':'rem-characters-title'}});
  const close=()=>{dialog.close();dialog.remove();if(anchor?.isConnected)anchor.focus({preventScroll:true})};
  const back=button('←',close);back.classList.add('rem-characters-back');back.setAttribute('aria-label','Torna alla storia');
  const localLabel=localUnit?(localEpisode?'EPISODIO '+(localUnit.season?'S'+localUnit.season+'E'+localUnit.number:localUnit.title):String(localUnit.title||'Capitolo').split(' · ')[0]):null;
  const label=localLabel|| (prefix.last?(prefix.last.kind==='episode'?'DOPO '+('S'+prefix.last.unit.season+'E'+prefix.last.unit.number):'DOPO '+prefix.last.unit.title.split(' · ')[0]):'IL TUO PERCORSO');
  const list=el('div',{className:'rem-characters-list',attrs:{'aria-live':'polite'}},[el('p',{text:'Caricamento delle schede…'})]);
  const go=button('Torna alla storia',close);go.classList.add('rem-characters-return');
  if(sheet){const shell=document.querySelector('.ebook-reading-shell');if(shell?.dataset.theme==='sun'){dialog.dataset.theme='sun';dialog.dataset.lightPalette=shell.dataset.lightPalette||'paper'}}
  dialog.append(el('div',{className:'rem-characters-inner'},[el('div',{className:'rem-characters-top'},[back,el('span',{text:label})]),el('h1',{attrs:{id:'rem-characters-title'}},name?[name]:localUnit?['Chi è chi ',el('em',{text:'nuovi personaggi'})]:names?['Nuovi personaggi']:['Chi è chi ',el('em',{text:'finora'})]),el('p',{className:'rem-characters-subtitle',text:localUnit?'Solo chi compare per la prima volta in questo '+(localEpisode?'episodio':'capitolo')+', senza anticipazioni.':names?'Solo i personaggi che hai incontrato per la prima volta in questa parte.':'Solo quello che hai già letto o ascoltato, niente anticipazioni.'}),list,go]));
  dialog.addEventListener('cancel',e=>{e.preventDefault();close()});if(sheet)dialog.addEventListener('click',e=>{if(e.target===dialog){const r=dialog.getBoundingClientRect();if(e.clientY<r.top||e.clientY>r.bottom||e.clientX<r.left||e.clientX>r.right)close()}});document.body.append(dialog);dialog.showModal();
  try{
   const data=await loadCards();if(!dialog.isConnected)return;
   const cards=eligibleCharacterCards(data[book.id]||[],prefix,book.chapters,episodes).filter(c=>identities[book.id]?.[c.name]);list.replaceChildren();
   const visibleCards=localUnit?charactersIntroducedInUnit(cards,localUnit,localEpisode,episodes):cards.filter(c=>name?c.name===name:names?names.includes(c.name):true);
   if(!visibleCards.length){
    const completed=localUnit&&(localEpisode?prefix.allowedEpisodes:prefix.allowedChapters).has(localUnit.id);
    const emptyText=localUnit?(completed?'Nessun nuovo personaggio disponibile in questa parte.':'I nuovi personaggi saranno disponibili man mano che completi questa parte, senza anticipazioni.'):prefix.last?'Non ci sono ancora schede disponibili per questa parte completata.':'Completa il primo episodio o capitolo per scoprire i personaggi. Le schede si aggiornano con il tuo percorso.';
    list.append(el('p',{className:'rem-characters-empty',text:emptyText}));
   }
   for(const [i,card] of visibleCards.entries()){
    const first=identities[book.id][card.name];
    const copy=el('div',{className:'rem-character-copy'},[...(name?[]:[el('h2',{text:card.name})]),el('p',{text:first})]);
    // Only explicit encounter/relationship clauses, never a shared whole-episode recap.
    const encounters=new Set();
    for(const u of card.updates){
     for(const clause of u.text.split(/(?<=[.!?;])\s+/)){
      const s=clause.trim();
      if(!mentions(s,card.name)||!/(incontr|convers|parl|present|ricev|visit|accompagn|raggiung|consulta|salut|soccor|spos|figli|padre|madre|moglie|marito|fratell|sorell|amico|amica|innamorat)/i.test(s))continue;
      if(s.length>220)continue;
      if(cards.some(other=>other!==card&&mentions(s,other.name)))encounters.add(s);
     }
    }
    const safeDetails=(details?.[card.name]||[]).filter(text=>card.updates.some(u=>u.text===text));
    if(!localUnit&&!names&&safeDetails.length)copy.append(el('div',{className:'rem-character-news-details'},[el('strong',{text:'In questa parte'}),...safeDetails.map(text=>el('p',{text}))]));
    if(!localUnit&&!names&&encounters.size)copy.append(el('details',{className:'rem-character-history'},[el('summary',{text:'Gli incontri finora'}),...[...encounters].map(text=>el('p',{text}))]));
    list.append(el('article',{className:'rem-character-card'+(i===0?' rem-character-first':'')},[characterSilhouette(),copy]))
   }

   if(!localUnit&&!name&&!names){
    const mysteries=openMysteries(book.id,prefix);
    if(mysteries.length)list.append(el('aside',{className:'rem-character-mystery',attrs:{'aria-label':'Misteri ancora aperti'}},[
     el('h2',{text:mysteries.length===1?'Mistero ancora aperto':'Misteri ancora aperti'}),
     ...mysteries.map(m=>el('p',{className:'rem-character-mystery-question',text:m.question}))
    ]));
   }
   if(name){const all=button('Tutti i personaggi',()=>{close();openDialog({anchor,sheet:true})});all.className='rem-characters-all';go.before(all)}
  }catch{if(dialog.isConnected)list.replaceChildren(el('p',{text:'Schede non disponibili. Riprova tra poco.'}))}
 }
 const known=async()=>{const data=await loadCards();return eligibleCharacterCards(data[book.id]||[],completedStoryPrefix(book.chapters,episodes,getDone(false),getDone(true)),book.chapters,episodes).filter(c=>identities[book.id]?.[c.name])};
 trigger.openSheet=(anchor=trigger,name=null,names=null,details=null)=>openDialog({anchor,sheet:true,name,names,details});
 trigger.iconButton=(unit,episodic=false)=>{const b=button('',()=>openDialog({anchor:b,sheet:true,localUnit:unit,localEpisode:episodic}));b.className='rem-characters-reader-icon';b.setAttribute('aria-label','Chi è chi: nuovi personaggi');b.setAttribute('aria-haspopup','dialog');b.title='Nuovi personaggi';b.append(svg.cloneNode(true));return b};
 trigger.prepare=known;
 trigger.match=(raw,offset,cards)=>characterAt(raw,offset,cards);
 trigger.delta=async(unit,episodic)=>{
  const data=await loadCards(),raw=data[book.id]||[];
  const cd={...getDone(false)},ed={...getDone(true)};
  if(!(episodic?ed:cd)[unit.id])return null;
  const before=completedStoryPrefix(book.chapters,episodes,episodic?cd:{...cd,[unit.id]:false},episodic?{...ed,[unit.id]:false}:ed);
  const after=completedStoryPrefix(book.chapters,episodes,cd,ed);
  const old=eligibleCharacterCards(raw,before,book.chapters,episodes),now=eligibleCharacterCards(raw,after,book.chapters,episodes);
  const unitChapter=episodic?unit.chapterId:unit.id;
  const relevant=u=>episodic?(u.kind==='episode'&&u.unit===unit.id)||(u.kind==='chapter'&&u.unit===unitChapter&&after.allowedChapters.has(unitChapter)&&!before.allowedChapters.has(unitChapter)):(u.kind==='chapter'&&u.unit===unit.id)||(u.kind==='episode'&&episodes.some(e=>e.id===u.unit&&e.chapterId===unit.id));
  const fresh=[],updated=[],details={};
  for(const c of now){if(!identities[book.id]?.[c.name])continue;const prev=old.find(x=>x.name===c.name);if(!c.updates.some(u=>relevant(u)&&!prev?.updates.some(p=>p.kind===u.kind&&p.unit===u.unit&&p.text===u.text)))continue;
   details[c.name]=[...new Set(c.updates.filter(u=>relevant(u)&&!prev?.updates.some(p=>p.kind===u.kind&&p.unit===u.unit&&p.text===u.text)).map(u=>u.text))];
   if(!prev)fresh.push(c.name);else updated.push(c.name);
  }
  return fresh.length?{fresh,updated,details}:null;
 };
 return trigger;
}
// Exact displayed aliases only; no speculative links or changes to the ebook text.
export function characterAt(raw,offset,cards){
 if(!Number.isInteger(offset)||offset<0)return null;
 const matches=[];
 for(const card of cards){for(const alias of new Set([card.name,...aliasesFor(card.name)])){
  const pattern=alias.replace(/[.*+?^${}()|[\]\\]/g,'\\$&').replace(/[’']/g,"[’']");
  const re=new RegExp('(?<![\\p{L}\\p{M}])'+pattern+'(?![\\p{L}\\p{M}])','gu');
  for(const m of raw.matchAll(re)){if(offset>=m.index&&offset<m.index+m[0].length)matches.push({name:card.name,length:m[0].length})}
 }}
 matches.sort((a,b)=>b.length-a.length);
 return matches.length&& !matches.some(m=>m.length===matches[0].length&&m.name!==matches[0].name)?matches[0].name:null;
}

