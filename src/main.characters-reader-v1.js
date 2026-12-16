import {characterTrigger} from './characters-finora-reader-v1.js';
import {mountPodcastControls} from './audio-controls.js?v=audio-reuse-player-20261205';
import {mountImmersiveReader} from './immersive-reader.js?v=ebook-day-night-20261209';
import {recordModeChoice,recordSwitch,startUsage,stopUsage,usageMetricsEnabled,setUsageMetricsConsent} from './usage-metrics.js?v=reporting-20261127';
import {createJekyllAudio} from './jekyll-audio.js?v=episode-boundaries-v1';
import {createBellaEstateAudio} from './bella-estate-audio.js?v=episode-boundaries-v1';
import {createMontecristoAudio,preloadMontecristoTimeline} from './montecristo-audio.js?v=episode-boundaries-v1';
import {createOvidioAudio} from './ovidio-audio.js?v=episode-boundaries-v1';
import {loadCatalog,loadChapter,chapterHasAudio} from './catalog.js?v=delitto-testo-20261129';
import {loadEpisodeSegment,migrateEpisodeProgress} from './episode-segments.js?v=micro-episodes-20261127';
import {loadOvidioEpisode} from './ovidio-episodes.js?v=2';
import {createCollectionsView} from './collections-view.js?v=rem-ui-209';
import {readCollections,isBookSaved,saveBookToCollections,removeSavedBook,attachItem,detachItem,addThought} from './collections-store.js?v=rem-mint-207';
import {showOnboarding,onboardingCompleted} from './onboarding.js?v=audio-navigation-20261127';
import {getProgress,saveProgress,getSetting,saveSetting} from './progress.js';
import {analyticsEnabled,getTesterCode,registerTesterCode,setAnalyticsConsent,startAnalytics,trackEvent} from './analytics.js?v=reporting-20261127';
import {el,button,panel,heading} from './ui.js';
import {chapterPicker} from './chapter-picker.js?v=round-completion-check-20261127';
import {getMode,formatSwitch,paperView,audioView} from './formats.js?v=episode-boundaries-v1';
import {createReaderTools} from './reader-tools.js?v=ebook-day-night-20261209';
import {createHighlights} from './highlights.characters-reader-v1.js';
import {createEbookJourney} from './ebook-journey.js?v=rem-ebook-91';
import {phraseSearch,getPhrase,savePhrase} from './synchronization.js?v=giro-readflow-20261127';
import {HOME_SECTIONS,booksForHomeSection} from './home-config.js?v=bella-estate-preview-20261126';
import {summaryView} from './summary-view.js?v=round-completion-check-20261127';

// Original REM completion motif. Unlock audio during the user's playback gesture.
let remChimeContext=null,remChimeBuffer=null;
function prepareRemChime(){
 try{
  const Context=window.AudioContext||window.webkitAudioContext;if(!Context)return;
  remChimeContext??=new Context();
  if(remChimeContext.state!=='running')remChimeContext.resume().catch(()=>{});
  if(!remChimeBuffer){
   const sr=44100,b=remChimeContext.createBuffer(1,Math.floor(1.65*sr),sr),data=b.getChannelData(0);
   for(let j=0;j<data.length;j++){const t=j/sr;let y=0;[523.251,659.255,783.991,1046.502].forEach((freq,i)=>{const u=t-i*.19;if(u<0)return;const env=(1-Math.exp(-u/.012))*Math.exp(-u/.27)*Math.min(1,Math.max(0,(1.6-t)/.18));const p=2*Math.PI*freq*u;y+=.13*env*(Math.sin(p)+.22*Math.sin(2*p)+.08*Math.sin(3*p))});data[j]=y}
   remChimeBuffer=b;
  }
 }catch{}
}
function remCompletionChime(done,volume=1){
 let active=true,source=null,timer=null;
 const finish=()=>{if(!active)return;active=false;clearTimeout(timer);done()};
 try{
  if(remChimeContext?.state==='running'&&remChimeBuffer){source=remChimeContext.createBufferSource();source.buffer=remChimeBuffer;const gain=remChimeContext.createGain();gain.gain.value=Math.max(0,Math.min(1,volume));source.connect(gain);gain.connect(remChimeContext.destination);source.onended=finish;source.start();timer=setTimeout(finish,2000)}
  else timer=setTimeout(finish,0);
 }catch{timer=setTimeout(finish,0)}
 return ()=>{active=false;clearTimeout(timer);try{source?.stop()}catch{}};
}

const app=document.getElementById('app');let books=[];let currentView='home';let resumeFromHomeId=null;let activeReaderTools=null;let activeHighlights=null;let activeAudioPlayer=null;let pendingCharacterNews=null;
const render=(...nodes)=>{stopUsage();document.body.classList.toggle('rem-onboarding-gate',!onboardingCompleted()&&nodes.some(node=>node?.classList?.contains('onboard-screen')));document.body.classList.remove('ebook-fullscreen-active');if(activeAudioPlayer){activeAudioPlayer.stopAudio?.();activeAudioPlayer=null}if(activeHighlights){activeHighlights.destroy();activeHighlights=null}if(activeReaderTools){activeReaderTools.destroy();activeReaderTools=null}document.querySelectorAll('body > .format-switch-bottom').forEach(dock=>dock.remove());app.replaceChildren(...nodes);const readerDock=app.querySelector(':scope > .format-switch-bottom');if(readerDock)document.body.append(readerDock);for(const [id,active] of [['navHome',currentView==='home'],['navLibrary',currentView==='library'],['navProfile',currentView==='profile']]){const nav=document.getElementById(id);nav?.classList.toggle('is-active',active);if(active)nav?.setAttribute('aria-current','page');else nav?.removeAttribute('aria-current')}window.scrollTo({top:0,left:0,behavior:'instant'});document.documentElement.scrollTop=0;document.body.scrollTop=0};
const para=(text,cls='')=>el('p',{text,className:cls});
const backArrow=(onClick,label='Torna indietro')=>{const b=button('←',onClick);b.classList.add('reader-back','quiet-back');b.setAttribute('aria-label',label);return b};
const pathLink=(label,onClick)=>{const b=button(label,onClick);b.classList.add('story-path-link');return b};
const findBook=id=>books.find(b=>b.id===id);

const finishedKey=id=>'finished:'+id;
const ratingKey=id=>'rating:'+id;
const isFinished=id=>getSetting(finishedKey(id),'')==='yes';
function finishBook(id){const book=findBook(id);if(!book||book.availability==='preview')return;saveSetting(finishedKey(id),'yes');trackEvent('book_finished',{book_id:id});feedbackBook(id)}
function feedbackBook(id){
 const book=findBook(id);if(!book)return library();currentView='feedback';
 let rating=Number(getSetting(ratingKey(id),'0'))||0;
 const stars=el('div',{className:'feedback-stars',attrs:{role:'group','aria-label':'Valuta il libro da 1 a 5 stelle'}}),starButtons=[];
 const caption=para('Seleziona da 1 a 5 stelle','feedback-stars-caption');
 const submit=button('Invia',()=>{if(!rating)return;saveSetting(ratingKey(id),rating);detail(id)},true);
 const refresh=()=>{starButtons.forEach((b,i)=>{b.classList.toggle('selected',i<rating);b.setAttribute('aria-pressed',String(i+1===rating))});caption.textContent=rating?rating+' stelle su 5':'Seleziona da 1 a 5 stelle';submit.disabled=!rating};
 for(let n=1;n<=5;n++){
  const star=button('',()=>{rating=rating===n?n-1:n;refresh()});
  star.classList.add('feedback-star');star.setAttribute('aria-label',n+' stelle');
  const svg=document.createElementNS('http://www.w3.org/2000/svg','svg');
  svg.setAttribute('viewBox','0 0 24 24');svg.setAttribute('aria-hidden','true');
  const shape=document.createElementNS('http://www.w3.org/2000/svg','path');
  shape.setAttribute('d','M12 2.4 15 8.6l6.9 1-5 4.9 1.2 6.9L12 18.1l-6.1 3.3 1.2-6.9-5-4.9 6.9-1z');
  svg.append(shape);star.append(svg);starButtons.push(star);stars.append(star)
 }
 refresh();
 const skip=button('Non ora',()=>detail(id));skip.classList.add('feedback-skip');
 render(backArrow(()=>detail(id)),el('section',{className:'feedback-card'},[
 el('div',{className:'feedback-sparkle',attrs:{'aria-hidden':'true'}},[
  el('span',{className:'feedback-sparkle-main',text:'✦'}),
  el('span',{className:'feedback-sparkle-small feedback-sparkle-one',text:'✧'}),
  el('span',{className:'feedback-sparkle-small feedback-sparkle-two',text:'✦'})
 ]),
 el('h1',{text:'Hai terminato il libro!'}),para(book.title,'feedback-book-title'),
 para('Quanto ti è piaciuta questa lettura?','feedback-question'),stars,caption,
 para('La tua opinione ci aiuterà a conoscerti meglio e a suggerirti nuove storie in linea con i tuoi gusti.','feedback-explanation'),
 submit,skip
 ]));
}
const finishControl=id=>findBook(id)?.availability==='preview'?document.createDocumentFragment():el('section',{className:'finish-book-box'},[
 button('Termina il libro',()=>finishBook(id),true)
]);

const completionKey=(id,episodic)=> (episodic?'episode-done:':'chapter-done:')+id;
function completedUnits(id,episodic){
 try{return JSON.parse(getSetting(completionKey(id,episodic),'{}'))||{}}catch{return {}}
}
function setUnitCompleted(id,episodic,unitId,done){
 const data=completedUnits(id,episodic);
 if(done)data[unitId]=true;else delete data[unitId];
 saveSetting(completionKey(id,episodic),JSON.stringify(data));
}
function completionToggle(book,unit,episodic){
 const control=button('',()=>{
  const done=Boolean(completedUnits(book.id,episodic)[unit.id]);
  setUnitCompleted(book.id,episodic,unit.id,!done);
  update();
 });
 const check=el('span',{className:'rem-completion-check',text:'✓',attrs:{'aria-hidden':'true'}});
 const label=el('span',{className:'rem-completion-toggle-label',attrs:{'aria-hidden':'true'}});
 control.classList.add('rem-completion-toggle');
 control.append(check,label);
 control.setAttribute('aria-label','Segna come completato');
 function update(){
  const done=Boolean(completedUnits(book.id,episodic)[unit.id]);
  label.textContent=done?'Completato':'Segna come completato';
  control.setAttribute('aria-pressed',String(done));
 }
 update();
 return control;
}
const storySeasons=book=>book.seasons?.length?book.seasons:usesChapterNavigation(book)?Array.from(new Set(book.chapters.map(ch=>ch.part))).map((part,i)=>({number:i+1,title:book.chapters.find(ch=>ch.part===part).title.split(' · ')[0],episodes:book.chapters.filter(ch=>ch.part===part).map(ch=>({id:ch.id,title:ch.title,chapterId:ch.id,recap:ch.recap,minutes:ch.minutes}))})):[{number:1,episodes:book.chapters.map((chapter,i)=>({id:chapter.id,title:chapter.title.replace(/^Capitolo\s*\d+\s*[·—–-]\s*/i,''),chapterId:chapter.id,recap:chapter.recap,minutes:chapter.minutes}))}];
const allEpisodes=book=>storySeasons(book).flatMap(season=>season.episodes.map((ep,i)=>({...ep,season:season.number,number:i+1})));
const episodeLabel=ep=>'S'+ep.season+'E'+ep.number;
const chapterDisplayTitle=(book,chapter)=>{if(!chapter)return '';if(book.id!=='pinocchio')return chapter.title;const ep=book.seasons?.flatMap(season=>season.episodes||[]).find(item=>item.chapterId===chapter.id);return chapter.title+(ep?.title?' · '+ep.title:'')};
const episodeForChapter=(book,id)=>allEpisodes(book).find(ep=>ep.chapterId===id)||allEpisodes(book)[0];
const currentEpisode=book=>{const saved=getSetting('episode-current:'+book.id,'');return allEpisodes(book).find(ep=>ep.id===saved)||episodeForChapter(book,getProgress(book.id)?.chapter)};
const rememberEpisode=(id,ep)=>{
 saveSetting('episode-current:'+id,ep.id);
 if(Number.isSafeInteger(ep.seconds))saveSetting('episode-season:'+id,ep.season);
};
function restoreEpisodeProgress(book){
 const id=book.id;
 const versionKey=(id==='metamorfosi-ovidio'?'ovidio-chapter-episodes-v3:':'micro-episodes-migrated:')+id;
 if(!book.previousEpisodes||getSetting(versionKey,'')==='1')return;
 const result=migrateEpisodeProgress(book,completedUnits(id,true),getSetting('episode-current:'+id,''),getPhrase(id));
 saveSetting(completionKey(id,true),JSON.stringify(result.completed));
 if(result.episode)rememberEpisode(id,result.episode);
 saveSetting(versionKey,'1');
}

/* Recap always uses completed story material before the selected episode; never the next episode's preview. */
function episodeDurationRange(ep){const duration=Number.isFinite(ep.durationSeconds)&&ep.durationSeconds>0?ep.durationSeconds/60:Number.isFinite(ep.seconds)&&ep.seconds>0?ep.seconds/60:Number.isFinite(ep.minutes)&&ep.minutes>0?ep.minutes:null;if(duration===null)return 'Durata da definire';if(duration<3&&ep.id?.startsWith('ovidio-v3-'))return duration<2?'1–3 min':'2–4 min';const low=Math.max(ep.id?.startsWith('ovidio-v3-')?3:0,Math.round(duration)-1);return low+'–'+(low+2)+' min';}
// Only material strictly before the selected episode can enter either recap.
function episodeRecap(book,episode){
 const units=allEpisodes(book);
 const index=units.findIndex(ep=>ep.id===episode.id);
 if(index<=0)return null;
 const prior=units.slice(0,index);
 const valid=ep=>Boolean(ep?.recap?.trim())&&!['Una nuova svolta nelle avventure di Pinocchio.','La vicenda continua dal punto esatto in cui si era interrotta.'].includes(ep.recap.trim());
 const previous=prior[prior.length-1];
 const recent=valid(previous)?{title:previous.title,text:previous.recap}:null;
 const cumulative=[];
 const seen=new Set();
 for(const ep of prior){
  if(valid(ep)){cumulative.push({title:ep.title,text:ep.recap,season:ep.season});continue}
  const chapterId=ep.chapterId||ep.id;
  // A chapter summary is safe only when every episode in that chapter precedes the current unit.
  if(seen.has(chapterId)||units.slice(index).some(unit=>(unit.chapterId||unit.id)===chapterId))continue;
  const chapter=book.chapters.find(ch=>ch.id===chapterId);
  if(!chapter)continue;
  const text=chapter.summary||chapter.recap;
  if(text){seen.add(chapterId);cumulative.push({title:chapter.title,text,season:ep.season})}
 }
 return recent||cumulative.length?{recent,cumulative}:null;
}
function recapPrompt(book,episode){
 const recap=episodeRecap(book,episode);if(!recap)return null;
 const last=getProgress(book.id)?.updatedAt;
 const elapsed=last?Date.now()-Date.parse(last):0;
 const inviteKey='recap-invite:'+book.id+':'+episode.id;
 const lastInvite=Number(getSetting(inviteKey,'0'));
 const showInvite=elapsed>=86400000&&(!lastInvite||Date.now()-lastInvite>=86400000);
 const content=el('div',{className:'episode-recap-content',attrs:{hidden:''}});
 const invite=el('div',{className:'episode-recap-invite',attrs:showInvite?{}:{hidden:''}},[
  para('Vuoi ritrovare il filo della storia prima di continuare?'),
  button('Salta',()=>{invite.hidden=true;saveSetting(inviteKey,String(Date.now()))})
 ]);
 const controls=el('div',{className:'rem-recap-options'});
 let active='';
 const hideInvite=()=>{invite.hidden=true;saveSetting(inviteKey,String(Date.now()))};
 const partNode=part=>el('div',{className:'episode-recap-part'},[el('strong',{text:part.title}),para(part.text)]);
 const select=(kind)=>{
  if(active===kind){active='';content.hidden=true}
  else{
   active=kind;content.replaceChildren();content.hidden=false;hideInvite();
   if(kind==='recent'&&recap.recent)content.append(partNode(recap.recent));
   if(kind==='all'){
    const groups=new Map();
    for(const part of recap.cumulative){if(!groups.has(part.season))groups.set(part.season,[]);groups.get(part.season).push(part)}
    const entries=[...groups.entries()];
    for(const [season,parts] of entries){
     // Keep the latest material readily visible; earlier material remains accessible.
     const group=el('details',{className:'rem-recap-season',attrs:season===entries[entries.length-1][0]?{open:''}:{}},[el('summary',{text:'Stagione '+season}),...parts.map(partNode)]);
     content.append(group);
    }
   }
  }
  for(const control of controls.querySelectorAll('button'))control.setAttribute('aria-expanded',String(control.dataset.recap===active));
 };
 for(const [kind,label,available] of [['recent','Nell’episodio precedente',Boolean(recap.recent)],['all','La storia finora',recap.cumulative.length>0]]){
  if(!available)continue;
  const control=button(label,()=>select(kind));control.dataset.recap=kind;control.setAttribute('aria-expanded','false');controls.append(control);
 }
 return el('section',{className:'episode-recap-panel rem-smart-recap'},[controls,invite,content]);
}

const resumeLabel=book=>{const path=getSetting('reading-path:'+book.id,'');if(path==='episodes'){const ep=currentEpisode(book);return ep?'Riprendi da '+episodeLabel(ep):'Scopri gli episodi'}return getProgress(book.id)?'Continua a leggere':'Scopri il libro'};

function resetDemo(id){if(!confirm('Ricominciare la demo da zero? Verranno cancellati il segnalibro e la scelta di lettura della sola demo.'))return;try{localStorage.removeItem('rem-next-v1:'+id);for(const key of ['reading-path:','format:','sync-point:','episode-current:','episode-season:',completionKey('',true),completionKey('',false)])localStorage.removeItem('rem-next-v1:setting:'+key+id)}catch{}chooseReadingPath(id)}

const comingSoon=book=>book.id!=='jekyll-hyde'&&book.availability==='preview'&&!book.chapters?.length;
const comingSoonLabel=()=>el('span',{className:'rem-coming-soon',text:'IN ARRIVO'});
const cover=book=>{const visual=el('div',{className:'cover '+(book.coverStyle==='classic'?'classic':'forest')},[el('div',{className:'cover-art',attrs:{'aria-hidden':'true'}},[el('span',{className:'art-orbit'}),el('span',{className:'art-moon'}),el('span',{className:'art-horizon'})]),el('span',{className:'cover-imprint',text:'R E M  /  STORIES'}),el('div',{className:'cover-copy'},[el('strong',{text:book.title}),el('small',{text:book.author||''})])]);if(book.coverImage){const img=el('img',{className:'cover-photo',attrs:{src:book.coverImage,alt:'Copertina di '+book.title,loading:'lazy'}});img.addEventListener('load',()=>visual.classList.add('has-cover-image'));img.addEventListener('error',()=>img.remove());visual.append(img)}if(comingSoon(book))visual.append(comingSoonLabel());return visual};

const trailerButton=book=>{
 const b=button('',()=>trailerView(book.id));
 b.append(el('span',{className:'rem-trailer-play',text:'▶',attrs:{'aria-hidden':'true'}}),el('span',{className:'rem-trailer-label',text:'Trailer'}));
 b.setAttribute('aria-label','Guarda il trailer di '+book.title);
 b.classList.add('rem-trailer-trigger');
 return b;
};
function trailerView(id){
 const book=findBook(id);if(!book)return home();
 currentView='trailer';
 const demo=id==='libro-demo';
 const scenes=demo?[
  ['OGNI STORIA','comincia da una pagina.'],
  ['UN SOLO VIAGGIO','tanti modi di viverlo.'],
  ['LEGGI. ASCOLTA. RITROVA.','La storia continua con te.'],
  ['REM NEXT','Il libro che ti segue.']
 ]:[
  [book.author||'REM PRESENTA',book.title],
  ['UNA STORIA DA SCOPRIRE',book.description||'Lasciati sorprendere da una nuova lettura.'],
  ['PROSSIMAMENTE SU REM',book.title]
 ];
 let index=0,playing=false,timer=null;
 const stage=el('div',{className:'rem-trailer-stage'},[
  el('div',{className:'rem-trailer-glow',attrs:{'aria-hidden':'true'}}),
  el('div',{className:'rem-trailer-scene'},[
   el('p',{className:'rem-trailer-kicker',text:scenes[0][0]}),
   el('h2',{className:'rem-trailer-line',text:scenes[0][1]})
  ]),
  el('div',{className:'rem-trailer-progress'},[el('span')])
 ]);
 const kicker=stage.querySelector('.rem-trailer-kicker'),line=stage.querySelector('.rem-trailer-line'),progress=stage.querySelector('.rem-trailer-progress span');
 const play=button('',()=>{if(playing){stop();return}playing=true;updatePlay();advance()});
 const updatePlay=()=>{play.replaceChildren(el('span',{className:playing?'rem-trailer-overlay-pause':'rem-trailer-overlay-play',attrs:{'aria-hidden':'true'}}));play.setAttribute('aria-label',playing?'Metti in pausa il trailer':'Riproduci il trailer');play.classList.toggle('is-playing',playing)};
 play.classList.add('rem-trailer-below-toggle');updatePlay();
 const show=()=>{kicker.textContent=scenes[index][0];line.textContent=scenes[index][1];progress.style.width=((index+1)/scenes.length*100)+'%';stage.classList.remove('rem-trailer-enter');void stage.offsetWidth;stage.classList.add('rem-trailer-enter')};
 const stop=()=>{playing=false;clearTimeout(timer);updatePlay()};
 const advance=()=>{if(!stage.isConnected){stop();return}show();if(!playing)return;timer=setTimeout(()=>{if(!stage.isConnected){stop();return}if(index===scenes.length-1){stop();return}index++;advance()},3000)};
 const close=()=>{stop();detail(id)};
 const replay=button('↺ Ricomincia',()=>{stop();index=0;show()});
 const note=demo?'Anteprima animata dimostrativa: non è ancora un trailer video definitivo.':'Anteprima grafica provvisoria: il trailer video di questo libro non è ancora disponibile.';
 render(backArrow(close,'Torna al libro'),el('section',{className:'rem-trailer-page'},[
  el('p',{className:'eyebrow',text:'TRAILER · REM NEXT'}),
  el('h1',{text:book.title}),
  stage,el('div',{className:'rem-trailer-actions'},[play,replay]),
  para(note,'rem-trailer-note')
 ]));
 show();
 if(demo){playing=true;updatePlay();advance()}
}

function refreshHomeSaveButtons(){document.querySelectorAll('.rem-cover-save').forEach(control=>{const id=control.dataset.bookId;const selected=isBookSaved(id);control.textContent=selected?'✓':'+';control.setAttribute('aria-pressed',String(selected));control.classList.toggle('is-saved',selected);control.setAttribute('aria-label',(selected?'Gestisci libro salvato: ':'Salva nella Biblioteca: ')+(control.dataset.bookTitle||''))})}
function openHomeSaveSheet(book){const alreadySaved=isBookSaved(book.id);
 const overlay=el('div',{className:'rem-save-overlay'}),sheet=el('section',{className:'rem-save-sheet',attrs:{role:'dialog','aria-modal':'true','aria-label':'Salva nella Biblioteca'}});
 const close=()=>{document.removeEventListener('keydown',onKey);overlay.remove()};const onKey=e=>{if(e.key==='Escape')close()};document.addEventListener('keydown',onKey);
 overlay.addEventListener('click',e=>{if(e.target===overlay)close()});
 const top=el('div',{className:'rem-save-sheet-top'},[el('h2',{text:alreadySaved?'Organizza il libro':'Salva nella Biblioteca'}),button('✕',close)]);sheet.append(top);
 sheet.append(el('div',{className:'rem-save-book-info'},[el('div',{className:'rem-save-book-cover'},[cover(book)]),el('div',{},[el('strong',{text:book.title}),el('p',{text:book.author||''})])]));
 sheet.append(el('p',{className:'rem-save-hint',text:alreadySaved?'Questo libro è nella tua Biblioteca. Puoi rimuoverlo oppure organizzarlo nelle collezioni.':'Salva il libro nella tua Biblioteca e scegli, se vuoi, una o più collezioni.'}));
 if(!alreadySaved){const save=button('Salva nella Biblioteca',()=>{const db=readCollections();saveBookToCollections(book.id,db.items.filter(i=>i.type==='book'&&i.refId===book.id).map(i=>i.shelfId));refreshHomeSaveButtons();close()});save.className='rem-save-confirm';sheet.append(save)}
 const db=readCollections();
 if(db.shelves.length){
  sheet.append(el('p',{className:'rem-save-shelves-label',text:'Le tue collezioni · tocca per aggiungere o togliere'}));
  const list=el('div',{className:'rem-save-shelves'});
  db.shelves.forEach(shelf=>{
   const selected=()=>readCollections().items.some(i=>i.type==='book'&&i.refId===book.id&&i.shelfId===shelf.id);
   const toggle=button('',()=>{
    if(selected())detachItem(shelf.id,'book',book.id);
    else{if(!isBookSaved(book.id))saveBookToCollections(book.id,[]);attachItem(shelf.id,'book',book.id)}
    refreshHomeSaveButtons();draw();
   });
   const draw=()=>{const yes=selected();toggle.textContent=(yes?'✓  ':'+  ')+shelf.title;toggle.classList.toggle('is-selected',yes);toggle.setAttribute('aria-pressed',String(yes));toggle.setAttribute('aria-label',(yes?'Rimuovi da ':'Aggiungi a ')+shelf.title)};
   toggle.className='rem-save-shelf-toggle';draw();list.append(toggle);
  });
  sheet.append(list);
 }
 const organize=button('+ Crea o gestisci collezioni',()=>{close();library('shelves',book.id)});organize.className='rem-save-collections';sheet.append(organize);
 if(alreadySaved){const remove=button('Rimuovi dalla Biblioteca',()=>{removeSavedBook(book.id);refreshHomeSaveButtons();close()});remove.className='rem-save-remove';sheet.append(remove)}
 overlay.append(sheet);document.body.append(overlay);top.querySelector('button')?.focus()}
function home(){
 resumeFromHomeId=null;
 currentView='home';
 const intro=el('h1',{className:'rem-cinema-intro'},[el('span',{className:'rem-intro-first-line',text:'La tua prossima storia'}),el('span',{className:'mint-word rem-intro-second-line',text:'ti aspetta'})]);
 const shelf=section=>{
  const list=booksForHomeSection(section.id,books,getProgress,id=>getSetting('reading-path:'+id,''),id=>getSetting('episode-current:'+id,''));
  const cards=list.map(book=>{
   const image=el('div',{className:'rem-home-cover-wrap'},[cover(book)]);
   // Fill the entire cover frame even if nested cover sizing leaves a small gap on mobile.
   if(book.coverImage){image.style.backgroundImage=`url("${String(book.coverImage).replace(/"/g,'%22')}")`;image.style.backgroundSize='cover';image.style.backgroundPosition='center';}
   // Preserve the distinct lettering, color and composition printed on each original cover.
   // No duplicated title or opaque title band is layered over the artwork.
   const save=button(isBookSaved(book.id)?'✓':'+',()=>openHomeSaveSheet(book));
   save.className='rem-cover-save'+(isBookSaved(book.id)?' is-saved':'');
   save.dataset.bookId=String(book.id);save.dataset.bookTitle=book.title;
   save.setAttribute('aria-label','Salva o organizza nella Biblioteca: '+book.title);
   image.append(save);
   const open=button('Apri '+book.title,()=>section.id==='continue'&&getProgress(book.id)&&book.id!=='delitto-e-castigo'?readingEntry(book.id,true):detail(book.id));
   open.className='rem-cinema-cover-open';open.setAttribute('aria-label',section.id==='continue'?'Riprendi '+book.title+' dal segnalibro':'Scopri '+book.title);
   image.append(open);
   return el('article',{className:'rem-book-card rem-cinema-card',attrs:{'aria-label':book.title+' — '+(book.author||'')}},[image]);
  });
  return el('section',{className:'rem-home-section rem-cinema-section',attrs:{'data-section':section.id}},[
   el('div',{className:'rem-section-heading'},[el('h2',{className:'rem-section-title'},section.id==='recommended'?[document.createTextNode('Scelti per te '),el('span',{className:'rem-recommend-sparkles',attrs:{'aria-hidden':'true'}},[el('span',{className:'rem-recommend-sparkle',text:'✦'}),el('span',{className:'rem-recommend-sparkle-pink',text:'✦'})])]:[document.createTextNode(section.title)])]),
   ...(cards.length?[el('div',{className:'rem-book-grid'},cards)]:[para(section.empty,'rem-empty-section')])
  ]);
 };
 const backToTop=button('↑  Torna su',()=>window.scrollTo({top:0,left:0,behavior:window.matchMedia('(prefers-reduced-motion: reduce)').matches?'auto':'smooth'}));
 backToTop.className='rem-home-back-to-top';
 backToTop.setAttribute('aria-label','Torna all’inizio della Home');
 render(intro,...HOME_SECTIONS.map(shelf),el('div',{className:'rem-home-back-to-top-wrap'},[backToTop]));
}
function searchBooks(){
 currentView='search';
 const input=el('input',{className:'rem-book-search-input',attrs:{type:'search',placeholder:'Titolo, autore, emozione, luogo','aria-label':'Cerca per titolo, autore, emozione o luogo',autocomplete:'off'}});
 const results=el('div',{className:'rem-search-results'});
 const resetSearch=button('←',()=>{selectedMood=null;selectedPlace=null;input.value='';update();window.scrollTo({top:0,behavior:'smooth'})});resetSearch.classList.add('rem-search-reset');resetSearch.setAttribute('aria-label','Nuova ricerca');resetSearch.setAttribute('title','Nuova ricerca');resetSearch.hidden=true;
 const searchButton=button('Cerca',()=>{selectedMood=null;selectedPlace=null;update();input.blur()});searchButton.classList.add('rem-search-submit');searchButton.setAttribute('aria-label','Cerca libri');
 const normalize=value=>String(value||'').normalize('NFD').replace(/[\\u0300-\\u036f]/g,'').toLocaleLowerCase('it').replace(/[^a-z0-9 ]/g,' ').replace(/\\s+/g,' ').trim();
 const synonyms={
  sorridere:['ridere','ridi','divertire','divertirmi','divertente','umorismo','allegria','sorriso','sorridere','felice','felicita','leggerezza'],
  emozionare:['emozione','emozioni','emozionare','emozionarmi','commuovere','commuovermi','commovente','toccare il cuore','sentimenti'],
  sognare:['sognare','sogno','sogni','fantasia','fantastico','immaginazione','magia','magico','evasione'],
  riflettere:['riflettere','pensare','pensiero','profondo','filosofico','introspezione','domande'],
  sorprendere:['sorprendere','sorpresa','sorprese','inaspettato','imprevedibile','colpi di scena','stupire'],
  appassionare:['appassionare','coinvolgente','coinvolgere','avvincente','intenso','passione'],
  avventura:['avventura','avventure','viaggio','viaggiare','esplorare','esplorazione','scoprire'],
  meravigliare:['meraviglia','meravigliare','stupore','affascinare','incantare'],
  suspense:['suspense','tensione','mistero','misterioso','brivido','thriller'],
  paura:['paura','spaventare','spaventarmi','horror','terrore','inquietante'],
  innamorare:['innamorare','amore','romantico','romantica','romanticismo','innamorarmi']
 };
 const phrases=[{text:'Emozionarmi',emoji:'💗',mood:'emozionare'},{text:'Ridere',emoji:'🤣',mood:'sorridere'},{text:'Sognare',emoji:'🌙',mood:'sognare'},{text:'Riflettere',emoji:'🧠',mood:'riflettere'},{text:'Avventura',emoji:'🚀',mood:'avventura'}];
 const suggestions=el('div',{className:'rem-mood-suggestions'});
 suggestions.append(el('p',{className:'rem-mood-label',text:'Oppure cerca per emozione…'}));
 const chipRow=el('div',{className:'rem-mood-chips'});
 let selectedMood=null;let selectedPlace=null;const moodChips=[];const placeButtons=[];
 phrases.forEach((phrase,i)=>{const chip=button(phrase.emoji+' '+phrase.text,()=>{selectedMood=selectedMood===phrase.mood?null:phrase.mood;selectedPlace=null;input.value='';update()});chip.classList.add('rem-mood-chip','rem-mood-chip-'+(i+1));chip.setAttribute('aria-pressed','false');moodChips.push({chip,mood:phrase.mood});chipRow.append(chip)});
 suggestions.append(chipRow);
 const placeSuggestions=el('div',{className:'rem-place-suggestions'});
 placeSuggestions.append(el('p',{className:'rem-mood-label',text:'Oppure cerca per luogo…'}));
 const placeChips=el('div',{className:'rem-place-chips'});
 ['🏛️ Roma','🥐 Parigi','💂 Londra','🍃 Toscana'].forEach((label,i)=>{const place=label.slice(label.indexOf(' ')+1);const chip=button(label,()=>{selectedPlace=selectedPlace===place?null:place;selectedMood=null;input.value='';update()});chip.classList.add('rem-place-chip','rem-place-chip-'+(i+1));chip.setAttribute('aria-pressed','false');placeButtons.push({chip,place});placeChips.append(chip)});
 placeSuggestions.append(placeChips);
 function findMoods(query){
  if(!query)return [];
  const tokens=query.split(' ').filter(w=>w.length>2);
  return Object.entries(synonyms).filter(([mood,words])=>words.some(word=>{const term=normalize(word);return query.includes(term)||term.split(' ').some(w=>w.length>4&&tokens.includes(w))})).map(([mood])=>mood);
 }
 const update=()=>{
  const query=normalize(input.value);results.replaceChildren();
  const searching=Boolean(query||selectedMood||selectedPlace);
  suggestions.hidden=searching&&!selectedMood;placeSuggestions.hidden=searching&&!selectedPlace;resetSearch.hidden=!searching;
  suggestions.querySelector('.rem-mood-label').hidden=searching;
  placeSuggestions.querySelector('.rem-mood-label').hidden=searching;
  moodChips.forEach(({chip,mood})=>{const active=mood===selectedMood;chip.classList.toggle('is-selected',active);chip.hidden=searching&&!active;chip.setAttribute('aria-pressed',String(active))});
  placeButtons.forEach(({chip,place})=>{const active=place===selectedPlace;chip.classList.toggle('is-selected',active);chip.hidden=searching&&!active;chip.setAttribute('aria-pressed',String(active))});
  const matchedMoods=selectedMood?[selectedMood]:findMoods(query);
  const placeQuery=(selectedPlace?normalize(selectedPlace):query).replace(/^(libri |storie |romanzi |ambientati |ambientato |ambientate |su |a |in |di |che parlano di )+/,'').trim();
  const matches=books.filter(book=>selectedMood?(book.moods||[]).includes(selectedMood):selectedPlace?(book.locations||[]).some(loc=>normalize(loc)===placeQuery||normalize(loc).includes(placeQuery)):!query||normalize(book.title+' '+(book.author||'')).includes(query)||matchedMoods.some(mood=>(book.moods||[]).includes(mood))||(placeQuery.length>2&&(book.locations||[]).some(loc=>normalize(loc)===placeQuery||normalize(loc).includes(placeQuery))));
  if(!matches.length){results.append(para('Nessun libro del catalogo è associato a questo luogo. Prova un altro luogo, titolo, autore o emozione.','rem-search-empty'));return}
  for(const book of matches){
   const card=button('',()=>detail(book.id));
   card.className='rem-search-result';
   card.setAttribute('aria-label','Apri '+book.title+' di '+(book.author||''));
   const art=el('div',{className:'rem-search-result-cover'},[book.coverImage?el('img',{className:'rem-search-cover-full',attrs:{src:book.coverImage,alt:'Copertina di '+book.title,loading:'lazy'}}):cover(book)]);
   if(book.coverImage&&comingSoon(book))art.append(comingSoonLabel());
   card.append(art);
   results.append(card);
  }
 };
 input.addEventListener('input',()=>{selectedMood=null;selectedPlace=null;update()});
 input.addEventListener('keydown',event=>{if(event.key==='Enter'){event.preventDefault();selectedMood=null;update();input.blur()}});
 const back=button('← Torna alla Home',home);back.className='rem-search-back';
 render(el('section',{className:'rem-search-view'},[back,el('h1',{text:'Cerca su REM'}),el('div',{className:'rem-search-field'},[input,searchButton ]),suggestions,placeSuggestions,resetSearch,results]));
 update();requestAnimationFrame(()=>input.focus({preventScroll:true}));
}
function profile(){
 currentView='profile';
 const completed=onboardingCompleted();
 const card=(icon,title,body,action)=>el('section',{className:'rem-profile-card'},[
  el('div',{className:'rem-profile-card-title'},[el('span',{className:'rem-profile-card-icon',text:icon,attrs:{'aria-hidden':'true'}}),el('h2',{text:title})]),
  para(body,'rem-profile-description'),...(action?[action]:[])
 ]);
 const questionnaire=button(completed?'Rivedi le mie risposte →':'Completa il questionario →',()=>showOnboarding(render,profile,{editing:true}),true);
 questionnaire.classList.add('rem-profile-action');
 const status=el('span',{className:'rem-profile-status',text:completed?'Completato':'Da completare'});
 const intro=el('section',{className:'rem-profile-intro'},[
  el('div',{className:'rem-profile-avatar',attrs:{'aria-hidden':'true'}},[el('span',{className:'rem-profile-avatar-head'}),el('span',{className:'rem-profile-avatar-body'})]),
  el('div',{},[el('h1',{text:'Il mio profilo'}),para('Il tuo spazio personale su REM','rem-profile-subtitle')])
 ]);
 const interests=card('✦','I miei interessi','Le tue risposte ci aiutano a conoscere i tuoi gusti e a suggerirti nuove storie.',el('div',{className:'rem-profile-questionnaire'},[
  el('div',{className:'rem-profile-questionnaire-head'},[el('strong',{text:'Questionario iniziale'}),status]),questionnaire
 ]));
 const reading=card('◫','La mia esperienza di lettura','Le preferenze di lettura vengono conservate sul tuo dispositivo.',el('div',{className:'rem-profile-preferences'},[
  el('div',{},[el('span',{text:'Dimensione del testo'}),el('strong',{text:({'small':'Piccola','normal':'Normale','large':'Grande','xlarge':'Molto grande'})[getSetting('fontSize','normal')]||'Normale'})]),
  el('div',{},[el('span',{text:'La tua Biblioteca'}),button('Apri →',()=>library())])
 ]));
 const analyticsToggle=button(analyticsEnabled()?'Disattiva invio dati di test':'Attiva invio dati di test',()=>{if(analyticsEnabled())setUsageMetricsConsent(false);setAnalyticsConsent(!analyticsEnabled());profile()});
 analyticsToggle.classList.add('rem-profile-action');
 const testerCode=getTesterCode();
 const testerActions=el('div',{className:'rem-tester-actions'});
 const testerSection=analyticsEnabled()?card('№','Il mio codice tester',
  testerCode?'Verifica del codice tester in corso…':'Assegnazione automatica del codice tester in corso…',testerActions):null;
 if(testerSection){
  const message=testerSection.querySelector('.rem-profile-description');
  const showCode=code=>{
   message.textContent='Il tuo codice tester è '+code+'. Le tue attività saranno associate a questo numero nella Dashboard.';
   const copy=button('Copia '+code,()=>{
    if(navigator.clipboard?.writeText)void navigator.clipboard.writeText(code).catch(()=>{window.prompt('Copia il codice tester',code)});
    else window.prompt('Copia il codice tester',code);
   });
   copy.classList.add('rem-profile-action');
   testerActions.replaceChildren(copy);
  };
  const retry=async()=>{
   message.textContent='Contatto il servizio per completare la registrazione…';
   testerActions.replaceChildren();
   const result=await registerTesterCode({create:!getTesterCode()});
   if(!testerSection.isConnected||!analyticsEnabled())return;
   if(result.status==='registered')showCode(result.code);
   else showError(result.message);
  };
  const showError=(detail='')=>{
   message.textContent=(detail&&detail!=='undefined'?detail+' ':'')+
     'Il codice tester non risulta ancora confermato. Puoi riprovare senza rifare il questionario.';
   const retryButton=button('Riprova registrazione',()=>{void retry()},true);
   retryButton.classList.add('rem-profile-action');
   testerActions.replaceChildren(retryButton);
  };
  void registerTesterCode().then(result=>{
   if(!testerSection.isConnected||!analyticsEnabled())return;
   if(result.status==='registered')showCode(result.code);
   else showError(result.status==='needs_retry'?'':result.message);
  });
 }
 const usageToggle=button(usageMetricsEnabled()?'Disattiva conteggio di lettura e ascolto':'Attiva conteggio di lettura e ascolto',()=>{
  setUsageMetricsConsent(!usageMetricsEnabled());
  profile();
 });
 usageToggle.classList.add('rem-profile-action');
 const usageSection=analyticsEnabled()?card('◷','Tempi di lettura e ascolto',
  'Se attivi il conteggio, REM invia a Cloudflare, insieme al tuo codice tester, la durata delle sessioni Ebook e Audio, i cambi di formato e la scelta tra capitoli ed episodi.',usageToggle):null;
 const privacy=el('details',{className:'rem-profile-privacy-details'},[
  el('summary',{text:'◇  Privacy e dati'}),
  card('◇','Privacy e preferenze','Questionario, libri salvati e progressi restano su questo dispositivo. Solo se scegli di partecipare, REM invia a Cloudflare un ID numerico, le risposte al questionario e le attività di utilizzo (libro, formato e data). Nessun nome o email. Puoi interrompere i futuri invii; disattivare non cancella i dati già raccolti.',analyticsToggle)
 ]);
 render(el('div',{className:'rem-profile-page'},[backArrow(home,'Torna alla Home'),intro,interests,reading,...(testerSection?[testerSection]:[]),...(usageSection?[usageSection]:[]),privacy]));
}
function library(section='overview',bookId=null){currentView='library';render(createCollectionsView({books,openBook:detail,continueBook:readingEntry,isSavedBook:isBookSaved,coverBook:cover,back:home,initialSection:section,initialBookId:bookId}))}
const usesChapterNavigation=book=>book.id==='anna-karenina'||book.id==='delitto-e-castigo';
function detail(id){
 resumeFromHomeId=null;
 const book=findBook(id);if(!book)return library();
 currentView='detail';trackEvent('book_open',{book_id:id});
 if(id==='mattia-pascal'){render(backArrow(home,'Torna alla Home'),el('div',{className:'rem-cinema-detail'},[el('div',{className:'rem-cinema-detail-cover'},[cover(book)])]));return}
 const save=button(isBookSaved(id)?'✓':'+',()=>openHomeSaveSheet(book));
 save.className='rem-detail-save'+(isBookSaved(id)?' is-saved':'');
 save.setAttribute('aria-label',isBookSaved(id)?'Gestisci libro salvato':'Salva nella Biblioteca');
 const coverArt=el('div',{className:'rem-cinema-detail-cover'},[
  cover(book),
  (()=>{const b=button('▶',()=>trailerView(id));b.className='rem-detail-trailer-play';b.setAttribute('aria-label','Guarda il trailer di '+book.title);return b})(),
  (()=>{const b=button('Guarda il trailer',()=>trailerView(id));b.className='rem-detail-trailer-cta';return b})()
 ]);
 const summary=book.description||'';
 const concise=summary;
 const info=el('section',{className:'rem-cinema-detail-info'},[
  coverArt,
  el('div',{className:'rem-cinema-detail-copy'},[
   el('div',{className:'rem-cinema-detail-title'},[el('h1',{text:book.title}),save]),
   para(book.author||'','rem-cinema-detail-author'),
   para(concise,'rem-cinema-detail-description')
  ])
 ]);
 const nodes=[backArrow(home,'Torna alla Home'),el('div',{className:'rem-cinema-detail'},[
  info
 ])];
 if(book.availability==='preview'){
  nodes.push(para('Questo libro è attualmente disponibile come anteprima. La lettura arriverà prossimamente.','preview-notice'));
 }else{
  const started=Boolean(getProgress(id)||getPhrase(id)||getSetting('episode-current:'+id,''));
  const resumeChapter=book.chapters.find(ch=>ch.id===getProgress(id)?.chapter)||book.chapters[0];
  const start=button(started?'Continua la lettura':'Inizia la lettura',()=>readingEntry(id,false,started?undefined:'ebook'),true);
  start.classList.add('rem-detail-start');
  const formats=formatSwitch(id,'',next=>readingEntry(id,false,next),chapterHasAudio(book,resumeChapter));
  formats.classList.add('rem-detail-formats');
  nodes.push(el('div',{className:'rem-detail-entry'},[start,formats]));
  nodes.push(para('↻  Passa liberamente da un formato all’altro, senza perdere il segnalibro.','rem-cinema-path-note'));
  if(id==='libro-demo'){const reset=button('Ricomincia la demo',()=>resetDemo(id));reset.classList.add('demo-reset-link');nodes.push(reset)}
 }
 render(...nodes);
}
async function episodeAtPoint(book,chapterId,offset){
 const units=allEpisodes(book).filter(ep=>ep.chapterId===chapterId);
 if(!units.length)return episodeForChapter(book,chapterId);
 if(Number.isFinite(offset)){
  for(const ep of units){
   let start=ep.start,end=ep.end;
   if(!Number.isSafeInteger(start)&&units.length>1&&book.id==='pinocchio'){
    try{const segment=await loadEpisodeSegment(book,ep);start=segment.start;end=segment.end}catch{}
   }
   if(Number.isSafeInteger(start)&&Number.isSafeInteger(end)&&offset>=start&&offset<end)return ep;
  }
 }
 return units.find(ep=>ep.id===getSetting('episode-current:'+book.id,''))||units[0];
}
async function readingEntry(id,fromHome=false,formatOverride){
 resumeFromHomeId=fromHome?id:null;
 const book=findBook(id);if(!book)return library();
 if(book.availability==='preview')return detail(id);
 let preference=getSetting('reading-path:'+id,'');
 if(preference!=='normal'&&preference!=='episodes'){preference='episodes';saveSetting('reading-path:'+id,preference);recordModeChoice(id,preference)}
 const mode=formatOverride||getMode(id);
 const point=getPhrase(id);
 const chapterId=getProgress(id)?.chapter||point?.chapter||book.chapters[0]?.id;
 const ep=preference==='episodes'?await episodeAtPoint(book,chapterId,point?.chapter===chapterId?point.offset:null):null;
 return reader(id,chapterId,mode,null,preference==='episodes',ep?.id||null);
}
function chooseReadingPath(id){return readingEntry(id,false,'ebook')}
function episodes(id,selectedSeason){
 
 const book=findBook(id);if(!book)return library();if(id==='mattia-pascal')return detail(id);currentView='episodes';
 saveSetting('reading-path:'+id,'episodes');
 const seasons=storySeasons(book),selected=seasons.find(season=>season.number===selectedSeason)||seasons.find(season=>season.number===Number(getSetting('episode-season:'+id,'1')))||seasons[0];
 saveSetting('episode-season:'+id,selected.number);
 const saved=getProgress(id),current=currentEpisode(book);
 const seasonPicker=document.createElement('select');seasonPicker.className='season-picker';seasonPicker.setAttribute('aria-label','Seleziona stagione');
 seasons.forEach(season=>{const opt=document.createElement('option');opt.value=String(season.number);opt.textContent='Stagione '+season.number+' ('+season.episodes.length+' episodi)';seasonPicker.append(opt)});
 seasonPicker.value=String(selected.number);
 seasonPicker.addEventListener('change',()=>episodes(id,Number(seasonPicker.value)));
 const seasonTabs=el('div',{className:'episode-navigation-selects'},[el('label',{text:'Scegli la stagione'}),chapterPicker(seasonPicker)]);
 const cards=selected.episodes.map((ep,i)=>{
  const chapter=book.chapters.find(c=>c.id===(ep.chapterId||ep.id));
  const item={...ep,season:selected.number,number:i+1};
  const isCurrent=current?.id===ep.id&&(saved||getSetting('episode-current:'+id,''));
  const open=mode=>{if(mode==='paper'){saveSetting('reading-path:'+id,'episodes');rememberEpisode(id,item);saveProgress(id,chapter?.id||item.chapterId);saveSetting('format:'+id,'paper');return reader(id,chapter?.id,'paper',null,false,null)}saveSetting('reading-path:'+id,'episodes');rememberEpisode(id,item);saveProgress(id,chapter?.id||item.chapterId);saveSetting('format:'+id,mode);reader(id,chapter?.id,mode,Number.isSafeInteger(item.start)?item.start:null,true,item.id)};
  return el('article',{className:'episode-card'},[
   el('span',{className:'episode-number',text:String(i+1)}),
   el('div',{className:'episode-info'},[
    el('div',{className:'rem-episode-card-heading'},[
     el('p',{className:'episode-code',text:episodeLabel(item)}),
     completionToggle(book,item,true)
    ]),
    el('h3',{},[el('button',{className:'episode-title-open',text:ep.title||('Episodio '+(i+1)),onClick:()=>open('ebook'),attrs:{type:'button','aria-label':'Leggi '+(ep.title||('episodio '+(i+1)))}})]),
    ...(ep.preview?[para(ep.preview,'episode-recap')]:book.id==='metamorfosi-ovidio'?[]:ep.recap?[para(ep.recap,'episode-recap')]:book.previousEpisodes?[]:[para('Il recap di questo episodio sarà disponibile presto.','episode-recap')]),
    el('div',{className:'episode-meta'},[el('span',{text:episodeDurationRange(ep)}),...(isCurrent?[el('span',{className:'episode-current',text:'Sei qui'})]:[])]),
    el('div',{className:'episode-actions'},[
     button('Ebook',()=>open('ebook')),
     ...(chapterHasAudio(book,chapter)?[button('Audio',()=>open('audio'))]:[]),
     button('Cartaceo',()=>open('paper'))
    ]),
   ])
  ]);
 });
 render(backArrow(()=>detail(id)),el('div',{className:'rem-episodes-heading'},[heading(book.title,'LA TUA STORIA · EPISODI')]),
 seasonTabs,
 el('div',{className:'episodes-list rem-episode-list-open',attrs:{'aria-label':'Episodi della stagione'}},cards),
 pathLink('Passa alla lettura continua',()=>{saveSetting('reading-path:'+id,'normal');reader(id)}));
}
function openSummary(id,chapterId,mode,inEpisode,episodeId){
 const book=findBook(id);if(!book)return;
 currentView='summary';
 if(chapterId)saveSetting('summary-chapter:'+id,chapterId);
 const goBack=()=>reader(id,chapterId,mode,null,inEpisode,episodeId);
 const continueAt=nextId=>{saveProgress(id,nextId);reader(id,nextId,mode,null,inEpisode,episodeId)};
 render(button('← Torna alla storia',goBack),heading(book.title,'RIASSUNTI · LIBRO COMPLETO'),summaryView(book,goBack,continueAt,()=>completedUnits(id,false)));
}
function remMoment(key,proceed,achievement=''){
 const first=key==='origin';
 const motivational=!first;
 const dialog=document.createElement('dialog');dialog.className='rem-moment-dialog rem-moment-sequence'+(first?' rem-moment-opening':' rem-moment-transition');
 dialog.setAttribute('aria-label','REM Moments');
 dialog.classList.toggle('rem-moment-has-motivation',motivational);
 const image=el('img',{attrs:{src:'./assets/moments/ovidio-'+key+'.webp?v=20261209-final',alt:'',decoding:'async'}});
 const art=el('div',{className:'rem-moment-art rem-moment-'+key},[image]);image.addEventListener('error',()=>image.remove());
 let closed=false;
 const finish=()=>{if(closed)return;closed=true;saveSetting('rem-moment-seen-v17:'+key,'1');dialog.close();dialog.remove();proceed()};
 const inkCheck=document.createElementNS('http://www.w3.org/2000/svg','svg');
 inkCheck.setAttribute('viewBox','0 0 64 44');inkCheck.setAttribute('class','rem-moment-ink-check');inkCheck.setAttribute('aria-hidden','true');inkCheck.setAttribute('focusable','false');
 const ns='http://www.w3.org/2000/svg';
 const defs=document.createElementNS(ns,'defs'),mask=document.createElementNS(ns,'mask');mask.setAttribute('id','rem-ink-reveal');mask.setAttribute('maskUnits','userSpaceOnUse');mask.setAttribute('x','0');mask.setAttribute('y','0');mask.setAttribute('width','64');mask.setAttribute('height','44');
 const stroke=document.createElementNS(ns,'path');stroke.setAttribute('class','rem-ink-trajectory');stroke.setAttribute('d','M10 24 Q17 27 24 34 Q36 17 54 8');stroke.setAttribute('pathLength','100');mask.append(stroke);defs.append(mask);
 const ink=document.createElementNS(ns,'path');ink.setAttribute('class','rem-ink-shape');ink.setAttribute('mask','url(#rem-ink-reveal)');ink.setAttribute('d','M9 22 Q12 20 16 24 L24 31 Q37 15 53 7 Q57 5 56 8 Q39 21 27 36 Q24 40 21 36 L10 27 Q7 24 9 22 Z');inkCheck.append(defs,ink);
 const go=button(first?'Inizia la storia →':'Continua la storia →',finish);go.classList.add('rem-moment-go');
 dialog.append(el('div',{className:'rem-moment-inner'},[art,el('h2',{text:first?'Prima che esistesse il mondo, che cosa esisteva?':'Si può sfuggire al desiderio di un dio?'}),...(motivational?[el('p',{className:'rem-moment-motivation',attrs:{role:'status'}},[el('span',{className:'rem-moment-motivation-copy'},[el('strong',{text:'Complimenti!'}),el('span',{text:'Hai fatto un altro passo ✨'})]),inkCheck])]:[]),go]));
 dialog.addEventListener('cancel',e=>{e.preventDefault();finish()});
 document.body.append(dialog);dialog.showModal();
 // Start the reveal once the actual artwork is available, with an error/timeout fallback.
 const reduced=window.matchMedia('(prefers-reduced-motion: reduce)').matches;
 let revealed=false,guard=null;
 const reveal=()=>{if(revealed||closed)return;revealed=true;clearTimeout(guard);dialog.classList.add('rem-moment-reveal')};
 if(reduced||image.complete)reveal();
 else{image.addEventListener('load',reveal,{once:true});image.addEventListener('error',reveal,{once:true});guard=setTimeout(reveal,1200)}
 // Visibility, not a blocking timer, governs the call to action; keyboard/reduced-motion users remain supported.

}
async function reader(id,chapterId,modeOverride,seekOffset=null,episodic=false,episodeId=null,keepFullscreen=false,reuseAudio=null){const book=findBook(id);if(!book)return library();if(id==='mattia-pascal')return detail(id);currentView='reader';const requestedMode=modeOverride||getMode(id);const saved=getProgress(id);const requestedEpisode=episodeId?allEpisodes(book).find(ep=>ep.id===episodeId):null;const chapter=book.chapters.find(c=>c.id===(requestedEpisode?.chapterId||chapterId))||book.chapters.find(c=>c.id===saved?.chapter)||book.chapters[0];if(id==='metamorfosi-ovidio'&&!reuseAudio){
 const first=chapter?.id==='libro-01-capitolo-01'&&!getSetting('rem-moment-seen-v17:origin','')&&(!saved||saved.chapter===chapter.id)&&!(getPhrase(id)?.offset>0);
 const afterSeven=chapter?.id==='libro-01-capitolo-08'&&(!requestedEpisode||requestedEpisode.id==='ovidio-v3-libro-01-capitolo-08-p1')&&!getSetting('rem-moment-seen-v17:freedom','')&&(saved?.chapter==='libro-01-capitolo-07'||completedUnits(id,false)['libro-01-capitolo-07']||completedUnits(id,true)['ovidio-v3-libro-01-capitolo-07-p1']);
 if(first||afterSeven){activeAudioPlayer?.stopAudio?.();remMoment(first?'origin':'freedom',()=>reader(id,chapterId,modeOverride,seekOffset,episodic,episodeId,keepFullscreen,reuseAudio),afterSeven?(episodic||getSetting('reading-path:'+id,'normal')==='episodes')&&completedUnits(id,true)['ovidio-v3-libro-01-capitolo-07-p1']?'Episodio completato':completedUnits(id,false)['libro-01-capitolo-07']?'Capitolo completato':completedUnits(id,true)['ovidio-v3-libro-01-capitolo-07-p1']?'Episodio completato':'':'');return}
 }const audioAvailable=chapterHasAudio(book,chapter);const mode=requestedMode==='audio'&&!audioAvailable?'ebook':requestedMode;if(chapter)trackEvent(mode==='audio'?'audio_open':mode==='paper'?'paper_open':'ebook_open',{book_id:id,chapter_id:chapter.id});const inEpisode=mode!=='paper'&&(episodic||getSetting('reading-path:'+id,'normal')==='episodes');saveSetting('format:'+id,mode);const returnHome=id!=='delitto-e-castigo'&&resumeFromHomeId===id&&!inEpisode;const nav=button('←',()=>inEpisode?episodes(id,episode?.season):mode==='audio'?detail(id):returnHome?home():detail(id));nav.classList.add('reader-back');nav.setAttribute('aria-label',inEpisode?'Torna agli episodi e alle stagioni':mode==='audio'?'Torna alla scheda libro':returnHome?'Torna alla Home':'Torna alla scheda libro');const selectedPath=getSetting('reading-path:'+id,inEpisode?'episodes':'normal');const pathChange=document.createDocumentFragment();const pathSwitch=el('div',{className:'rem-reading-path-switch',attrs:{role:'group','aria-label':'Modalità di lettura'}},[['episodes','Episodi'],['normal','Capitoli']].map(([path,label])=>{const control=button(label,async()=>{if(path===selectedPath)return;prepareAudioSwitch?.();const point=getPhrase(id);const offset=point?.chapter===chapter?.id?point.offset:null;const target=path==='episodes'?await episodeAtPoint(book,chapter?.id,offset):null;recordModeChoice(id,path);saveSetting('reading-path:'+id,path);reader(id,chapter?.id,mode,offset,path==='episodes',target?.id||null)});control.setAttribute('aria-pressed',String(path===selectedPath));return control}));
 const pathInfo=button('',()=>{const open=infoPanel.hidden;infoPanel.hidden=!open;pathInfo.setAttribute('aria-expanded',String(open));if(open)infoTitle.focus({preventScroll:true})});
 pathInfo.classList.add('rem-path-info-button');pathInfo.setAttribute('aria-label','Differenza tra episodi e capitoli');pathInfo.setAttribute('aria-expanded','false');pathInfo.setAttribute('aria-controls','rem-path-explanation');
 pathInfo.append(el('span',{className:'rem-path-info-glyph',text:'i',attrs:{'aria-hidden':'true'}}));
 const infoTitle=el('h3',{text:'Due modi di vivere la stessa storia',attrs:{tabindex:'-1',id:'rem-path-explanation-title'}});
 const closeInfo=()=>{infoPanel.hidden=true;pathInfo.setAttribute('aria-expanded','false');pathInfo.focus({preventScroll:true})};
 const infoClose=button('×',closeInfo);infoClose.classList.add('rem-path-info-close');infoClose.setAttribute('aria-label','Chiudi spiegazione');
 const infoOk=button('Ho capito',closeInfo);infoOk.classList.add('rem-path-info-ok');
 const infoPanel=el('section',{className:'rem-path-info-panel',attrs:{id:'rem-path-explanation',hidden:'','aria-labelledby':'rem-path-explanation-title'}},[
 el('div',{className:'rem-path-info-heading'},[infoTitle,infoClose]),
 el('div',{className:'rem-path-info-item rem-path-info-episodes'},[el('strong',{text:'Episodi'}),el('p',{text:'La storia suddivisa in brevi unità narrative, pensate per adattarsi ai momenti della tua giornata.'})]),
 el('div',{className:'rem-path-info-item rem-path-info-chapters'},[el('strong',{text:'Capitoli'}),el('p',{text:'La struttura originale dell’opera, per un’esperienza di lettura tradizionale.'})]),
 el('p',{className:'rem-path-info-payoff',text:'La stessa storia, senza tagli. Al tuo ritmo.'}),infoOk]);
 infoPanel.addEventListener('keydown',e=>{if(e.key==='Escape'){e.preventDefault();closeInfo()}});
 const who=characterTrigger(book,allEpisodes(book),episodic=>completedUnits(id,episodic));
 const pathPicker=el('div',{className:'rem-path-picker'},[el('div',{className:'rem-path-picker-row'},[who,pathSwitch,pathInfo]),infoPanel]);
 const rememberedEpisode=inEpisode?currentEpisode(book):null;const episode=inEpisode?(requestedEpisode||(rememberedEpisode?.chapterId===chapter?.id?rememberedEpisode:episodeForChapter(book,chapter?.id))):null;if(episode)rememberEpisode(id,episode);const episodeHeading=episode?(mode==='ebook'?recapPrompt(book,episode):el('div',{className:'episode-reader-context'},[el('span',{text:episodeLabel(episode)}),el('strong',{text:episode.title||'Episodio'})])):null;let prepareAudioSwitch=null;const switchFormat=async next=>{recordSwitch(id,chapter?.id,mode,next,selectedPath);if(mode==='ebook')prepareAudioSwitch?.();saveSetting('format:'+id,next);const point=getPhrase(id);const target=selectedPath==='episodes'?(episode||await episodeAtPoint(book,chapter?.id,point?.chapter===chapter?.id?point.offset:null)):null;reader(id,chapter?.id,next,null,selectedPath==='episodes',target?.id||null)};const switcher=formatSwitch(id,mode,switchFormat,audioAvailable);const quickSwitch=formatSwitch(id,mode,switchFormat,audioAvailable);quickSwitch.classList.add('format-switch-bottom');if(!chapter)return render(nav,el('div',{className:'rem-reader-heading'},[heading(book.title,'UN LIBRO, TANTI MODI DI VIVERLO')]),switcher,para('Questo libro non contiene capitoli.'),pathChange);
if(mode==='audio'){
 const audioSelect=el('select',{attrs:{'aria-label':inEpisode?'Scegli episodio':'Scegli capitolo'}});
 const audioUnits=inEpisode?allEpisodes(book):book.chapters;
 const availableAudioUnits=id==='anna-karenina'?audioUnits.filter(unit=>chapterHasAudio(book,inEpisode?book.chapters.find(ch=>ch.id===unit.chapterId):unit)):audioUnits;
 for(const unit of availableAudioUnits)audioSelect.append(el('option',{text:inEpisode?episodeLabel(unit)+' · '+unit.title:chapterDisplayTitle(book,unit),attrs:{value:unit.id}}));
 audioSelect.value=inEpisode?episode?.id:chapter.id;
 audioSelect.addEventListener('change',()=>{const target=audioUnits.find(u=>u.id===audioSelect.value);if(!target)return;const nextChapter=inEpisode?target.chapterId:target.id;const offset=inEpisode?target.start??0:0;saveProgress(id,nextChapter);saveSetting('audio-text-sync:'+id,JSON.stringify({chapter:nextChapter,source:'ebook',offset,selected:true}));reader(id,nextChapter,'audio',offset,inEpisode,inEpisode?target.id:null)});
 const audioPicker=el('div',{className:'reader-controls rem-unit-controls'},[pathPicker,chapterPicker(audioSelect,()=>completedUnits(id,inEpisode))]);

 const shell=el('section',{className:'reading-shell audio-sync-shell'});
 const audioDock=el('section',{className:'rem-audio-dock',attrs:{hidden:'','aria-label':'Comandi audiolibro'}});
 const audioCredits=id==='anna-karenina'?el('p',{className:'rem-audio-credits'},[
  'Audiolibro tratto da ',
  el('a',{text:'Liber Liber',attrs:{href:'https://liberliber.it/autori/autori-t/lev-nikolaevic-tolstoj/anna-karenina-audiolibro/'}}),
  '.',el('br'),
  'Voce: Silvia Cecchini · Traduzione: Maria Bianca Luporini · Musica: Ivan Genesio.',el('br'),
  'Licenza: ',
  el('a',{text:'CC BY-NC-SA 4.0',attrs:{href:'https://creativecommons.org/licenses/by-nc-sa/4.0/deed.it'}})
 ]):null;
 const audioSticky=el('div',{className:'rem-audio-sticky'},[audioDock]);
 render(audioSticky,el('div',{className:'rem-reader-heading'},[heading(book.title,'UN LIBRO, TANTI MODI DI VIVERLO')]),audioPicker,shell,finishControl(id),pathChange,...(audioCredits?[audioCredits]:[]),quickSwitch);
 activeReaderTools=createReaderTools({focusOnly:true});activeReaderTools.mount(shell);
 const audioTools=shell.querySelector('.reader-tools-focus-only');
 nav.classList.add('rem-audio-back');
 const audioBackRow=el('div',{className:'rem-audio-back-row'},[nav]);
 audioSticky.prepend(audioBackRow);
 audioDock.hidden=false;
 try{
  const segment=inEpisode&&episode?((Number.isSafeInteger(episode.start)||book.id==='pinocchio')?await loadEpisodeSegment(book,episode):book.id==='metamorfosi-ovidio'?await loadOvidioEpisode(book,episode):null):null;const content=segment?.content??await loadChapter(book,chapter);if(!shell.isConnected)return;
  const units=inEpisode?allEpisodes(book):book.chapters;
  const unitIndex=units.findIndex(item=>item.id===(inEpisode?episode?.id:chapter.id));
  const autoContinueKey=(id==='metamorfosi-ovidio'?'ovidio':id)+'-auto-continue';
  const moveAudio=(direction,continuePlaying=false)=>{
   const target=units[unitIndex+direction];
   if(!shell.isConnected||unitIndex<0||!target)return;
   const nextChapter=inEpisode?target.chapterId:target.id;
   const offset=inEpisode?target.start??0:0;
   const targetMode=chapterHasAudio(book,book.chapters.find(chapter=>chapter.id===nextChapter))?'audio':'ebook';
   if(id==='montecristo'&&continuePlaying&&targetMode==='audio'){
    player.remRetainMedia=true;
    if(player.remCompletionPending){cancelChime?.();backgroundAdvance=null;player.remRestoreTransition?.()}
    player.remCompletionPending=false;
    player.stopAudio?.();
    if(activeAudioPlayer===player)activeAudioPlayer=null;
   }
   saveProgress(id,nextChapter);
   saveSetting(autoContinueKey,String(continuePlaying&&targetMode==='audio'));
   saveSetting('audio-position:'+id,JSON.stringify({chapter:nextChapter,offset:0}));
   saveSetting('audio-text-sync:'+id,JSON.stringify({chapter:nextChapter,source:'audio',offset,selected:false}));
   reader(id,nextChapter,targetMode,offset,inEpisode,inEpisode?target.id:null,false,continuePlaying&&targetMode==='audio'?player.querySelector('audio'):null);
  };
  let completing=false,cancelChime=null,backgroundAdvance=null;
  const finishAudio=()=>{
   if(!shell.isConnected||completing)return;
   completing=true;
   saveSetting(autoContinueKey,'false');
   const unit=units[unitIndex];
   if(unit)setUnitCompleted(id,inEpisode,unit.id,true);

   player.remCompletionPending=true;
   player.dispatchEvent(new Event('rem-completion-state'));
   const media=player.querySelector('audio');
   const isMonte=id==='montecristo';
   const originalMuted=player.remTransitionMuted??media?.muted;
   const advance=()=>{
    if(!shell.isConnected||!player.remCompletionPending)return;
    backgroundAdvance=null;
    player.remCompletionPending=false;player.dispatchEvent(new Event('rem-completion-state'));
    if(isMonte&&player.remRestoreTransition){
     const [,boundary]=player.playbackWindow();
     media.currentTime=boundary;
     player.remRestoreTransition();
    }
    const target=units[unitIndex+1];
    if(target&&unit&&chapterHasAudio(book,book.chapters.find(ch=>ch.id===(inEpisode?target.chapterId:target.id))))moveAudio(1,true);
    else if(!target)detail(id);
   };
   if(isMonte){
    backgroundAdvance=()=>{cancelChime?.();advance()};
    if(document.hidden){advance();return}
   }
   const delay=setTimeout(()=>{
    if(!shell.isConnected||!player.remCompletionPending)return;
    if(isMonte){
     cancelChime=remCompletionChime(()=>{
      const after=setTimeout(advance,600);
      cancelChime=()=>clearTimeout(after);
     },originalMuted?0:media?.volume??1);
     return;
    }
    cancelChime=remCompletionChime(()=>{
    player.remCompletionPending=false;player.dispatchEvent(new Event('rem-completion-state'));
    if(!shell.isConnected)return;
    const target=units[unitIndex+1];
    if(target&&unit&&chapterHasAudio(book,book.chapters.find(ch=>ch.id===(inEpisode?target.chapterId:target.id))))moveAudio(1,true);
    else if(!target)detail(id);
   },media?.muted?0:media?.volume??1);
   },isMonte?900:1500);
   cancelChime=()=>clearTimeout(delay);
  };
 const point=getPhrase(id);if(id!=='pinocchio'&&point?.chapter===chapter.id&&Number.isFinite(Number(point.offset)))saveSetting('audio-position:'+id,JSON.stringify({chapter:chapter.id,offset:Math.max(0,(Number(point.offset)||0)-(segment?.start||0))}));const player=((id==='giro-del-mondo'||id==='anna-karenina'||id==='delitto-e-castigo')||id==='montecristo'||id==='la-bella-estate'||id==='jekyll-hyde')?await (id==='jekyll-hyde'?createJekyllAudio:id==='la-bella-estate'?createBellaEstateAudio:createMontecristoAudio)({reuseAudio,bookId:id,chapter,content,continuousBoundary:id==='montecristo'&&inEpisode&&units[unitIndex+1]?.chapterId===chapter.id,segmentStart:segment?.start||0,segmentEnd:segment?.end??null,seekOffset,onPosition:offset=>{saveProgress(id,chapter.id);const local=offset-(segment?.start||0);if(local>=0&&local<content.length)savePhrase(id,chapter.id,content.slice(local,local+90).trim(),offset)},onNext:finishAudio}):id==='metamorfosi-ovidio'?await createOvidioAudio({reuseAudio,chapter,content,previousChapter:book.chapters[book.chapters.indexOf(chapter)-1],nextChapter:book.chapters[book.chapters.indexOf(chapter)+1],segmentStart:segment?.start||0,segmentEnd:segment?.end||null,seekOffset,onPosition:offset=>{saveProgress(id,chapter.id);const local=offset-(segment?.start||0);if(local>=0&&local<content.length)savePhrase(id,chapter.id,content.slice(local,local+90).trim(),offset)},onNext:finishAudio}):audioView({reuseAudio,bookId:id,chapter,content,segmentStart:segment?.start||0,segmentEnd:segment?.end??null,onNext:finishAudio,onPosition:offset=>{if(offset>=0&&offset<content.length){const excerpt=content.slice(offset,Math.min(content.length,offset+90)).trim();savePhrase(id,chapter.id,excerpt,offset+(segment?.start||0))}saveProgress(id,chapter.id)}});
  if(!shell.isConnected){player.stopAudio?.();return}
  const audio=player.querySelector('audio');
  const previous=unitIndex>0?()=>moveAudio(-1,Boolean(audio&&!audio.paused)):null;
  const next=unitIndex>=0&&unitIndex<units.length-1?()=>moveAudio(1,Boolean(audio&&!audio.paused)):null;
  const previousAudio=button('‹',previous||(()=>{}));
  const nextAudio=button('›',next||(()=>{}));
  previousAudio.disabled=!previous;
  nextAudio.disabled=!next;
  previousAudio.setAttribute('aria-label',inEpisode?'Episodio precedente':'Capitolo precedente');
  nextAudio.setAttribute('aria-label',inEpisode?'Episodio successivo':'Capitolo successivo');
  const audioNavigation=el('nav',{className:'rem-audio-dock-navigation',attrs:{'aria-label':inEpisode?'Navigazione episodi':'Navigazione capitoli'}},[previousAudio,nextAudio]);
  mountPodcastControls(player,content,audioTools.querySelector('.reader-focus-button'),audioDock,id!=='anna-karenina');
  audioDock.append(audioNavigation);
  if(id==='montecristo'&&audio&&navigator.mediaSession){
   const session=navigator.mediaSession;
   const safe=fn=>{try{fn()}catch{}};
   const updateSession=()=>safe(()=>{
    const [start,end]=player.playbackWindow();
    if(Number.isFinite(end-start)&&end>start)session.setPositionState({duration:end-start,position:Math.max(0,Math.min(end-start,audio.currentTime-start)),playbackRate:audio.playbackRate||1});
    session.playbackState=audio.paused?'paused':'playing';
   });
   safe(()=>{session.metadata=new MediaMetadata({title:inEpisode?episode.title:chapter.title,artist:book.title,album:'REM · '+book.author,artwork:book.coverImage?[{src:new URL(book.coverImage,document.baseURI).href}]:[]})});
   const actions={play:()=>audio.play().catch(()=>{}),pause:()=>{if(player.remCompletionPending)player.remCancelCompletion?.();else audio.pause()},previoustrack:previous,nexttrack:next,seekto:d=>{const [a,b]=player.playbackWindow();if(Number.isFinite(d.seekTime))audio.currentTime=Math.max(a,Math.min(b-.1,a+d.seekTime))},seekbackward:d=>{const [a]=player.playbackWindow();audio.currentTime=Math.max(a,audio.currentTime-(d.seekOffset||15))},seekforward:d=>{const [,b]=player.playbackWindow();audio.currentTime=Math.min(b-.1,audio.currentTime+(d.seekOffset||30))}};
   for(const [name,handler] of Object.entries(actions))safe(()=>session.setActionHandler(name,handler||null));
   const events=['timeupdate','loadedmetadata','play','pause','ratechange','seeked'];
   for(const name of events)audio.addEventListener(name,updateSession);
   updateSession();
   const stopSession=player.stopAudio?.bind(player);
   player.stopAudio=()=>{for(const name of events)audio.removeEventListener(name,updateSession);for(const name of Object.keys(actions))safe(()=>session.setActionHandler(name,null));safe(()=>{session.metadata=null;session.setPositionState();session.playbackState='none'});stopSession?.()};
  }
  if(id==='montecristo'){
   const following=units[unitIndex+1];
   const followingChapter=following&&book.chapters.find(ch=>ch.id===(inEpisode?following.chapterId:following.id));
   if(followingChapter&&chapterHasAudio(book,followingChapter)){
    preloadMontecristoTimeline(followingChapter).catch(()=>{});
    (inEpisode?loadEpisodeSegment(book,following):loadChapter(book,followingChapter)).catch(()=>{});
   }
   const onVisibility=()=>{if(document.hidden&&player.remCompletionPending)backgroundAdvance?.()};
   document.addEventListener('visibilitychange',onVisibility);
   const stopVisibility=player.stopAudio?.bind(player);
   player.stopAudio=()=>{document.removeEventListener('visibilitychange',onVisibility);stopVisibility?.()};
  }
  const prime=()=>prepareRemChime();
  audioDock.addEventListener('click',prime,{capture:true});
  shell.addEventListener('click',prime,{capture:true});
  player.remCancelCompletion=()=>{backgroundAdvance=null;cancelChime?.();if(player.remRestoreTransition){const [,boundary]=player.playbackWindow();audio.pause();audio.currentTime=boundary;player.remRestoreTransition()}player.remCompletionPending=false;saveSetting(autoContinueKey,'false');player.dispatchEvent(new Event('rem-completion-state'))};
  const stopPlayer=player.stopAudio?.bind(player);
  player.stopAudio=()=>{if(player.remCompletionPending)player.remCancelCompletion();stopPlayer?.()};
  audioDock.hidden=false;
  shell.append(player,el('div',{className:'audio-inline-switches'},[button('Passa a Ebook',()=>switchFormat('ebook')),button('Passa a Cartaceo',()=>switchFormat('paper'))]));activeAudioPlayer=player;startUsage(player,{book_id:id,chapter_id:chapter.id,format:'audio',reading_path:inEpisode?'episodes':'normal'});
 }catch(error){if(shell.isConnected)shell.append(el('p',{text:'Impossibile caricare l’audio: '+error.message}))}
 return;
}
if(mode==='paper'){const search=phraseSearch(book,(item,target='ebook')=>{recordSwitch(id,item?.chapter||chapter?.id,'paper',target,'normal');if(item?.chapter&&Number.isFinite(item.offset)&&target==='audio'&&(id==='metamorfosi-ovidio'||(id==='montecristo'||id==='la-bella-estate'||id==='jekyll-hyde')||id==='pinocchio'||(id==='giro-del-mondo'||id==='anna-karenina'||id==='delitto-e-castigo')))saveSetting('audio-text-sync:'+id,JSON.stringify({chapter:item.chapter,source:'ebook',offset:item.offset,selected:true}));saveSetting('format:'+id,target);if(item?.chapter)saveProgress(id,item.chapter);const nextChapter=item?.chapter||chapter?.id;const episodicPath=getSetting('reading-path:'+id,'episodes')==='episodes';Promise.resolve(episodicPath?episodeAtPoint(book,nextChapter,item?.offset):null).then(ep=>reader(id,nextChapter,target,item?.offset??null,episodicPath,ep?.id||null))});const point=getPhrase(id);
 const resumeChapter=book.chapters.find(c=>c.id===point?.chapter)||chapter;
 const paperResume=resumeChapter?el('aside',{className:'paper-resume-card'},[
  el('h2',{text:'Riprendi sul cartaceo'}),
  el('strong',{className:'paper-resume-location',text:resumeChapter.title}),
  el('div',{className:'paper-resume-recap',attrs:{'aria-label':'Breve contesto della storia'}},[
   el('strong',{className:'paper-resume-recap-heading',text:'Dove sei nella storia'}),
   el('p',{className:'paper-resume-recap-text',text:'Caricamento del contesto narrativo…'})
  ]),
  el('div',{className:'paper-resume-note'},[
   el('strong',{text:'Nota sulla sincronizzazione'}),
   el('p',{text:'Con edizioni cartacee diverse, REM individua il punto di lettura in modo approssimativo, basandosi sugli eventi della storia.'}),
   el('p',{text:'Con le edizioni collegate a REM, invece, la sincronizzazione sarà precisa e verranno indicate la pagina e la frase esatta da cui riprendere.'})
  ])
 ]):null;
 if(paperResume){
  const recapText=paperResume.querySelector('.paper-resume-recap-text');
  loadChapter(book,resumeChapter).then(content=>{
   if(!paperResume.isConnected)return;
   const raw=String(content||'').replace(/\r/g,'');
   const savedOffset=point?.chapter===resumeChapter.id&&Number.isFinite(Number(point.offset))?Math.max(0,Math.min(raw.length-1,Number(point.offset))):0;
   const paragraphs=[...raw.matchAll(/[^\n]+(?:\n(?!\n)[^\n]+)*/g)].map(m=>({start:m.index,text:m[0].trim()})).filter(p=>p.text.length>35);
   const near=paragraphs.findLast?.(p=>p.start<=savedOffset)||paragraphs[0];
   const preview=(near?.text||raw).replace(/\s+/g,' ').trim();
   const sentences=preview.match(/[^.!?…]+(?:[.!?…]+|$)/g)?.map(t=>t.trim()).filter(Boolean)||[];
   const excerpt=sentences.slice(0,3).join(' ').slice(0,330).trim();
   recapText.textContent=excerpt||'Consulta il capitolo indicato per ritrovare la scena da cui riprendere.';
  }).catch(()=>{if(paperResume.isConnected)recapText.textContent='Consulta il capitolo indicato per ritrovare la scena da cui riprendere.'});
 };const shell=el('section',{className:'reading-shell paper-sync-shell'},[...(paperResume?[paperResume]:[]),el('h2',{text:'Da dove ripartiamo?'}),el('p',{text:'Scegli il formato e continua la tua lettura. Per ritrovare il punto nel cartaceo, fotografa la pagina oppure scrivi le ultime parole che hai letto.'}),search,el('p',{className:'switch-context',text:'Scegli uno dei metodi qui sopra per ritrovare il punto della tua storia.'}),completionToggle(book,resumeChapter,false)]);render(nav,el('div',{className:'rem-reader-heading'},[heading(book.title,'UN LIBRO, TANTI MODI DI VIVERLO')]),...(episodeHeading?[episodeHeading]:[]),pathPicker,shell,finishControl(id),pathChange,quickSwitch);return}
const readingUnitTitle=inEpisode&&episode?episodeLabel(episode)+' · '+(episode.title||'') : chapterDisplayTitle(book,chapter);
const chapterSelect=el('select',{attrs:{'aria-label':'Scegli episodio o capitolo'}});if(inEpisode){for(const ep of allEpisodes(book))chapterSelect.append(el('option',{text:episodeLabel(ep)+' · '+ep.title,attrs:{value:ep.id}}));chapterSelect.value=episode?.id||'';chapterSelect.addEventListener('change',()=>{const ep=allEpisodes(book).find(e=>e.id===chapterSelect.value);if(ep)reader(id,ep.chapterId,'ebook',null,true,ep.id)})}else{for(const c of book.chapters)chapterSelect.append(el('option',{text:chapterDisplayTitle(book,c),attrs:{value:c.id}}));chapterSelect.value=chapter.id;chapterSelect.addEventListener('change',()=>reader(id,chapterSelect.value,'ebook'))}
const sizeSelect=el('select',{attrs:{'aria-label':'Dimensione testo'}});for(const [value,label] of [['normal','Normale'],['large','Grande'],['xlarge','Molto grande']])sizeSelect.append(el('option',{text:label,attrs:{value}}));sizeSelect.value=getSetting('fontSize','normal');const text=el('article',{className:'reading-text '+sizeSelect.value});sizeSelect.addEventListener('change',()=>{saveSetting('fontSize',sizeSelect.value);text.className='reading-text '+sizeSelect.value});const controls=el('div',{className:'reader-controls rem-unit-controls'},[pathPicker,chapterPicker(chapterSelect,()=>completedUnits(id,inEpisode))]);const idx=book.chapters.findIndex(c=>c.id===chapter.id);const epIndex=inEpisode&&episode?allEpisodes(book).findIndex(e=>e.id===episode.id):-1;const episodeList=inEpisode?allEpisodes(book):[];const prev=button('←',()=>{const ep=episodeList[epIndex-1];reader(id,ep?.chapterId||book.chapters[idx-1]?.id,'ebook',null,inEpisode,ep?.id||null,document.body.classList.contains('ebook-fullscreen-active'))});prev.setAttribute('aria-label','Capitolo precedente');const advance=()=>{if(endTextReady&&hasReachedReadingEnd()){const unit=inEpisode&&episode?episode:chapter;const epMode=Boolean(inEpisode&&episode);if(!completedUnits(id,epMode)[unit.id])pendingCharacterNews={bookId:id,unit,episodic:epMode};setUnitCompleted(id,epMode,unit.id,true)}const ep=episodeList[epIndex+1];reader(id,ep?.chapterId||book.chapters[idx+1]?.id,'ebook',ep?.start??(inEpisode?null:0),inEpisode,ep?.id||null,document.body.classList.contains('ebook-fullscreen-active'))};
const next=button('→',advance);next.setAttribute('aria-label','Capitolo successivo');prev.disabled=inEpisode?epIndex<=0:idx===0;next.disabled=inEpisode?epIndex>=episodeList.length-1:idx===book.chapters.length-1;const journey=createEbookJourney(id,target=>switchFormat(target));const readingShell=el('section',{className:'reading-shell ebook-reading-shell'},[journey.root,controls,el('h2',{className:'ebook-chapter-heading',text:readingUnitTitle}),el('div',{className:'ebook-page-frame'},[el('div',{className:'ebook-page-heading'},[el('strong',{text:readingUnitTitle})]),text]),el('div',{className:'chapter-actions ebook-chapter-nav'},[prev,next])]);journey.enableImmersive(readingShell);
 const characterUnit=inEpisode&&episode?episode:chapter,characterEpisode=Boolean(inEpisode&&episode);
 const completion=completionToggle(book,characterUnit,characterEpisode);
 readingShell.querySelector('.ebook-chapter-nav').before(completion);
 const standardCharacterIcon=who.iconButton();
 readingShell.querySelector('.ebook-page-heading').append(standardCharacterIcon);
 const characterNews=el('aside',{className:'rem-character-notice rem-character-end-news',attrs:{hidden:''}});
 const characterReturn=el('aside',{className:'rem-character-notice rem-character-return-notice',attrs:{hidden:''}});
 const previousNews=el('aside',{className:'rem-character-notice rem-character-previous-news',attrs:{hidden:''}});
 let knownCharacters=[];
 const refreshKnown=()=>who.prepare().then(cards=>{knownCharacters=cards;return cards}).catch(()=>{knownCharacters=[];return []});
 let newsVersion=0;
 function renderNews(node,delta,previous=false){
  node.replaceChildren();node.hidden=!delta;if(!delta)return;
  const {fresh,updated}=delta;
  const counts=[fresh.length?(fresh.length===1?'1 nuovo personaggio':fresh.length+' nuovi personaggi'):'',updated.length?(updated.length===1?'1 scheda aggiornata':updated.length+' schede aggiornate'):''].filter(Boolean).join(' · ');
  const action=button('Vedi',()=>who.openSheet(action,null,[...fresh,...updated],delta.details));
  const close=button('×',()=>{node.hidden=true});close.className='rem-character-notice-close';close.setAttribute('aria-label','Chiudi aggiornamento');
  node.append(el('div',{className:'rem-character-notice-copy'},[el('strong',{text:previous?'Personaggi · unità precedente':'Chi è chi'}),el('span',{text:counts})]),action,close);
 }
 async function refreshNews(){const version=++newsVersion;try{const delta=await who.delta(characterUnit,characterEpisode);if(version===newsVersion&&characterNews.isConnected)renderNews(characterNews,delta)}catch{characterNews.hidden=true}}
 completion.addEventListener('click',()=>{refreshKnown();refreshNews()});
 const incomingNews=pendingCharacterNews?.bookId===id?pendingCharacterNews:null;pendingCharacterNews=null;
 const {immersiveToolbar,controlsHandle}=mountImmersiveReader({readingShell,text,readingUnitTitle,prev,next,switchFormat:audioAvailable?switchFormat:null,getReaderTools:()=>activeReaderTools,startFullscreen:keepFullscreen});
 const immersiveHeader=readingShell.querySelector('.rem-immersive-header');
 immersiveHeader?.insertBefore(who.iconButton(),immersiveHeader.querySelector('.rem-immersive-close'));
 readingShell.querySelector('.rem-ebook-entry-row')?.after(characterNews);
 readingShell.prepend(previousNews);
 const endNext=button('→',()=>{if(!next.disabled)advance()});
 endNext.setAttribute('aria-label',inEpisode?'Episodio successivo':'Capitolo successivo');
 endNext.className='rem-ebook-end-next';endNext.hidden=true;
 const frame=text.parentElement;
 if(!next.disabled){frame.classList.add('rem-has-end-next');frame.append(endNext);}
 let endTextReady=false;
 const hasReachedReadingEnd=()=>{
  if(!endTextReady||!frame.isConnected)return false;
  const isScrollable=node=>/auto|scroll/.test(getComputedStyle(node).overflowY)&&node.scrollHeight>node.clientHeight+2;
  const scroller=isScrollable(text)?text:isScrollable(frame)?frame:null;
  if(scroller)return scroller.scrollHeight-scroller.clientHeight-scroller.scrollTop<=24;
  const rect=text.getBoundingClientRect();
  const viewportBottom=Math.min(window.visualViewport?.height||window.innerHeight,window.innerHeight);
  const dockRect=quickSwitch.getBoundingClientRect();
  const visibleBottom=dockRect.height>0&&dockRect.top>0?Math.min(viewportBottom,dockRect.top):viewportBottom;
  return rect.bottom<=visibleBottom+24;
 };
 const refreshEndNext=()=>{endNext.hidden=next.disabled||!hasReachedReadingEnd()};
 text.addEventListener('scroll',refreshEndNext,{passive:true});
 frame.addEventListener('scroll',refreshEndNext,{passive:true});
 window.addEventListener('scroll',refreshEndNext,{passive:true});
 const endResize=typeof ResizeObserver==='function'?new ResizeObserver(refreshEndNext):null;endResize?.observe(text);

 const summaryButton=button('✦ Riassumi',()=>openSummary(id,chapter?.id,'ebook',inEpisode,episode?.id));summaryButton.classList.add('summary-launch','summary-warm');const readingExtras=inEpisode?document.createDocumentFragment():el('div',{className:'summary-footer'},[el('span',{className:'summary-footer-hint',text:'Vuoi un riepilogo?'}),summaryButton]);
 render(nav,el('div',{className:'rem-reader-heading'},[heading(book.title,'UN LIBRO, TANTI MODI DI VIVERLO')]),...[characterReturn],...(episodeHeading?[episodeHeading]:[]),readingShell,readingExtras,finishControl(id),pathChange,quickSwitch);if(keepFullscreen)document.body.classList.add('ebook-fullscreen-active');activeHighlights=createHighlights(id,chapter.id,text,()=>{},(quote,offset)=>{clearTimeout(scrollSaveTimer);savePhrase(id,chapter.id,quote,offset+segmentStart);saveSetting('audio-position:'+id,JSON.stringify({chapter:chapter.id,offset}));if(id==='pinocchio'||id==='metamorfosi-ovidio'||(id==='montecristo'||id==='la-bella-estate'||id==='jekyll-hyde'||(id==='giro-del-mondo'||id==='anna-karenina'||id==='delitto-e-castigo')))saveSetting('audio-text-sync:'+id,JSON.stringify({chapter:chapter.id,source:'ebook',offset:offset+segmentStart,selected:true}));journey.refresh()},(quote)=>{const saved=addThought('“'+quote+'”',{bookId:id,bookTitle:book.title,chapter:readingUnitTitle});if(saved)window.dispatchEvent(new Event('rem-collections-changed'))},()=>{clearTimeout(scrollSaveTimer);saveSetting('audio-text-sync:'+id,'null');saveSetting('audio-position:'+id,'null');saveVisibleReadingPoint();journey.refresh()},(raw,offset)=>{
  const name=who.match(raw,offset,knownCharacters);if(!name)return false;
  window.getSelection()?.removeAllRanges();who.openSheet(null,name);return true;
 });readingShell.querySelector('.ebook-chapter-nav')?.after(activeHighlights.wrap);
 refreshNews();
 if(incomingNews)who.delta(incomingNews.unit,incomingNews.episodic).then(delta=>{if(previousNews.isConnected)renderNews(previousNews,delta,true)}).catch(()=>{});
 const elapsed=saved?.updatedAt?Date.now()-Date.parse(saved.updatedAt):0;
 const pauseKey='characters-return:'+id;
 refreshKnown().then(cards=>{
  if(!characterReturn.isConnected||!cards.length||elapsed<3*86400000||!Number.isFinite(elapsed)||getSetting(pauseKey,'')===saved?.updatedAt)return;
  saveSetting(pauseKey,saved.updatedAt);
  const review=button('Ripassa',()=>{characterReturn.hidden=true;who.openSheet(standardCharacterIcon)});
  const skip=button('Salta',()=>{characterReturn.hidden=true});
  characterReturn.append(el('div',{className:'rem-character-notice-copy'},[el('strong',{text:'Ti ricordi chi è chi?'}),el('span',{text:'Prima di riprendere la storia.'})]),review,skip);characterReturn.hidden=false;
 });
 let highlighterActive=false;
 const highlightButtons=[];
 function makeHighlightButton(){
  const highlightToggle=button('',()=>{
   highlighterActive=!highlighterActive;
   readingShell.classList.toggle('rem-highlighter-on',highlighterActive);
   activeHighlights?.setEnabled(highlighterActive);
   if(document.body.classList.contains('ebook-fullscreen-active')){if(highlighterActive){readingShell.classList.add('rem-immersive-controls-open');controlsHandle.setAttribute('aria-expanded','true')}else{readingShell.classList.remove('rem-immersive-controls-open');controlsHandle.setAttribute('aria-expanded','false')}}
   for(const b of highlightButtons){b.setAttribute('aria-pressed',String(highlighterActive));b.setAttribute('aria-label',highlighterActive?'Disattiva la sottolineatura':'Attiva la sottolineatura');b.title=highlighterActive?'Disattiva sottolineatura':'Attiva sottolineatura'}
  });
  highlightToggle.className='rem-toolbar-highlighter';highlightToggle.setAttribute('aria-pressed',String(highlighterActive));highlightToggle.setAttribute('aria-label','Attiva la sottolineatura');highlightToggle.title='Attiva sottolineatura';
  const highlighterSvg=document.createElementNS('http://www.w3.org/2000/svg','svg');highlighterSvg.setAttribute('viewBox','0 0 48 48');highlighterSvg.setAttribute('width','19');highlighterSvg.setAttribute('height','19');highlighterSvg.setAttribute('fill','none');highlighterSvg.setAttribute('stroke','currentColor');highlighterSvg.setAttribute('stroke-width','2.3');highlighterSvg.setAttribute('stroke-linecap','round');highlighterSvg.setAttribute('stroke-linejoin','round');highlighterSvg.setAttribute('aria-hidden','true');const highlighterPath=document.createElementNS('http://www.w3.org/2000/svg','path');highlighterPath.setAttribute('d','M12 26 L28 10 Q30 8 32 10 L38 16 Q40 18 38 20 L22 36 Z M12 26 L9 33 L15 39 L22 36 M24 14 L34 24 M8 43 H40');highlighterSvg.append(highlighterPath);highlightToggle.append(highlighterSvg);
  highlightButtons.push(highlightToggle);return highlightToggle;
 }
 const immersiveHighlight=makeHighlightButton();
 immersiveHighlight.classList.add('rem-immersive-tool');
 immersiveToolbar.insertBefore(immersiveHighlight,immersiveToolbar.querySelector('.rem-immersive-font'));
 const positionThoughtSave=()=>{
  if(!readingShell.isConnected)return;
  const full=document.body.classList.contains('ebook-fullscreen-active');
  const bar=full?(readingShell.classList.contains('rem-immersive-controls-open')?immersiveToolbar:controlsHandle):quickSwitch;
  const rect=bar?.getBoundingClientRect();
  if(rect?.height>0)readingShell.style.setProperty('--rem-thought-save-top',Math.max(60,rect.top-12)+'px');
 };
 const schedulePenPosition=()=>requestAnimationFrame(positionThoughtSave);
 window.addEventListener('resize',schedulePenPosition,{passive:true});
 const penBarObserver=new ResizeObserver(schedulePenPosition);
 penBarObserver.observe(quickSwitch);penBarObserver.observe(immersiveToolbar);penBarObserver.observe(controlsHandle);
 const penModeObserver=new MutationObserver(schedulePenPosition);
 penModeObserver.observe(document.body,{attributes:true,attributeFilter:['class']});penModeObserver.observe(readingShell,{attributes:true,attributeFilter:['class']});
 requestAnimationFrame(()=>requestAnimationFrame(positionThoughtSave));
 const penPositionCleanup=setInterval(()=>{
  if(!readingShell.isConnected){
   penBarObserver.disconnect();penModeObserver.disconnect();
   window.removeEventListener('resize',schedulePenPosition);
   clearInterval(penPositionCleanup);endResize?.disconnect();window.removeEventListener('scroll',refreshEndNext);
  }
 },1500);
 let readerRestoring=true;let scrollSaveTimer=null;let loadedTextContent='';let segmentStart=0;
 const saveVisibleReadingPoint=()=>{
  if(readerRestoring||!loadedTextContent||!text.isConnected)return;
  const rect=text.getBoundingClientRect();
  const x=Math.min(rect.right-16,Math.max(rect.left+16,rect.left+32));
  const y=Math.min(rect.bottom-12,Math.max(rect.top+12,rect.top+20));
  const caret=document.caretRangeFromPoint?.(x,y);
  let offset=null;
  if(caret&&text.contains(caret.startContainer)){
   const range=document.createRange();range.selectNodeContents(text);range.setEnd(caret.startContainer,caret.startOffset);
   offset=range.toString().length;
  }
  if(offset===null){const total=text.scrollHeight-text.clientHeight;offset=Math.round((total>0?text.scrollTop/total:0)*loadedTextContent.length)}
  offset=Math.max(0,Math.min(loadedTextContent.length-1,offset));
  savePhrase(id,chapter.id,loadedTextContent.slice(offset,offset+90).trim(),offset+segmentStart);if(id==='pinocchio'||id==='metamorfosi-ovidio'||id==='montecristo'||id==='la-bella-estate'||id==='jekyll-hyde'||(id==='giro-del-mondo'||id==='anna-karenina'||id==='delitto-e-castigo'))saveSetting('audio-text-sync:'+id,JSON.stringify({chapter:chapter.id,source:'ebook',offset:offset+segmentStart,selected:false}));
 };
 prepareAudioSwitch=()=>{let selected=false;try{const sync=JSON.parse(getSetting('audio-text-sync:'+id,'null'));selected=(id==='pinocchio'||id==='metamorfosi-ovidio'||(id==='montecristo'||id==='la-bella-estate'||id==='jekyll-hyde'||(id==='giro-del-mondo'||id==='anna-karenina'||id==='delitto-e-castigo')))&&sync?.chapter===chapter.id&&sync.source==='ebook'&&sync.selected===true}catch{}if(!selected)saveVisibleReadingPoint()};
 text.addEventListener('scroll',()=>{if(readerRestoring)return;clearTimeout(scrollSaveTimer);scrollSaveTimer=setTimeout(saveVisibleReadingPoint,180)},{passive:true});
 const updateRail=()=>{};activeHighlights.wrap.after(el('div',{className:'ebook-inline-switches'},[button('Passa a Cartaceo',()=>switchFormat('paper')),...(audioAvailable?[button('Passa ad Audio',()=>switchFormat('audio'))]:[])]));activeReaderTools=createReaderTools({collapsible:true});activeReaderTools.mount(readingShell);readingShell.querySelector('.reader-tools-row')?.append(makeHighlightButton());text.textContent='Caricamento capitolo…';try{const segment=inEpisode&&episode?((Number.isSafeInteger(episode.start)||book.id==='pinocchio')?await loadEpisodeSegment(book,episode):book.id==='metamorfosi-ovidio'?await loadOvidioEpisode(book,episode):null):null;const content=segment?.content??await loadChapter(book,chapter);if(!text.isConnected)return;segmentStart=segment?.start||0;activeHighlights?.setText(content);loadedTextContent=content;endTextReady=true;requestAnimationFrame(refreshEndNext);startUsage(text,{book_id:id,chapter_id:chapter.id,format:'ebook',reading_path:inEpisode?'episodes':'normal'});requestAnimationFrame(updateRail);saveProgress(id,chapter.id);const point=getPhrase(id);let audioOffset=null;try{const audio=JSON.parse(getSetting('audio-position:'+id,'null'));if(audio?.chapter===chapter.id)audioOffset=Number(audio.offset)}catch{}let syncOffset=null;try{const sync=JSON.parse(getSetting('audio-text-sync:'+id,'null'));if((id==='pinocchio'||id==='metamorfosi-ovidio'||(id==='montecristo'||id==='la-bella-estate'||id==='jekyll-hyde'||id==='delitto-e-castigo'))&&sync?.chapter===chapter.id&&sync.source==='audio')syncOffset=Number(sync.offset)}catch{}const absoluteOffset=seekOffset??(syncOffset??(point?.chapter===chapter.id?point.offset:audioOffset));const offset=Number.isInteger(absoluteOffset)?absoluteOffset-segmentStart:null;if(Number.isInteger(offset)&&offset>=0&&offset<content.length){
 const match=point?.chapter===chapter.id&&point.offset===absoluteOffset?point:null;
 const highlighted=match?activeHighlights?.highlightPhrase(offset,match.phrase):null;
 if(highlighted){
  requestAnimationFrame(()=>{highlighted.scrollIntoView({block:'center',behavior:'instant'});updateRail()});
 }else{
  const range=document.createRange();const walker=document.createTreeWalker(text,NodeFilter.SHOW_TEXT);
  let node,remaining=offset;
  while((node=walker.nextNode())){
   if(remaining<=node.textContent.length){
    range.setStart(node,remaining);range.collapse(true);
    const marker=document.createElement('span');marker.className='sync-anchor';marker.textContent='▌';
    range.insertNode(marker);marker.scrollIntoView({block:'center',behavior:'instant'});break;
   }
   remaining-=node.textContent.length;
  }
 }
}
}catch(error){if(text.isConnected)text.textContent='Impossibile caricare il capitolo: '+error.message}finally{requestAnimationFrame(()=>{requestAnimationFrame(()=>{readerRestoring=false})})}}
document.getElementById('brand').onclick=home;document.getElementById('navHome').onclick=home;document.getElementById('navLibrary').onclick=()=>library();document.getElementById('navProfile').onclick=profile;document.getElementById('navSearch').onclick=searchBooks;
try{books=await loadCatalog();books.forEach(restoreEpisodeProgress);startAnalytics();if(onboardingCompleted()||getSetting('onboarding-v1','')==='later')home();else showOnboarding(render,home)}catch(error){render(heading('REM Next','ERRORE'),para('Impossibile caricare il catalogo: '+error.message),para('Avvia l’app tramite un server web, non aprendo index.html come file locale.'))}
