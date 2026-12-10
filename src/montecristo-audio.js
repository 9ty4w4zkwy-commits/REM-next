import {audioSourceUrl} from './audio-source.js?v=1';
import {getSetting,saveSetting} from './progress.js';
import {secondsForOffset,offsetForSeconds} from './audio-word-timeline.js';

const cache=new Map();
function setting(key){try{return JSON.parse(getSetting(key,'null'))}catch{return null}}
async function timelineFor(root,chapter){
 if(!(root==='./audio/delitto-e-castigo/'&&chapter.id==='introduzione')&&!(root==='./audio/anna-karenina/'&&/^capitolo-(0[1-9]|[1-9]\d|1\d\d|2[0-3]\d)$/.test(chapter.id))&&!/^capitolo-(0[1-9]|[1-9]\d|1[01]\d|120)$/.test(chapter.id))throw Error('Capitolo audio non riconosciuto');
 const url=root+chapter.id+'.words.json';
 if(!cache.has(url))cache.set(url,fetch(url,{cache:'no-store'}).then(r=>{
  if(!r.ok)throw Error('Mappatura non disponibile');return r.json();
 }).then(t=>{
  if(t.chapter!==chapter.id||t.coverage<.55||!Number.isFinite(t.duration)||!Array.isArray(t.words)||!t.words.length)throw Error('Mappatura non valida');
  let offset=-1,start=-1;
  for(const w of t.words){if(!Number.isInteger(w.offset)||w.offset<=offset||!Number.isFinite(w.start)||w.start<start||!Number.isFinite(w.end)||w.end<w.start||w.end>t.duration+.01)throw Error('Mappatura non ordinata');offset=w.offset;start=w.start}
  return t;
 }).catch(e=>{cache.delete(url);throw e}));
 return cache.get(url);
}
export function preloadMontecristoTimeline(chapter){return timelineFor('./audio/montecristo/',chapter)}
export async function createMontecristoAudio({reuseAudio=null,bookId='montecristo',chapter,content,segmentStart=0,segmentEnd=null,onPosition,onNext,seekOffset=null,continuousBoundary=false}){
 const ROOT='./audio/'+bookId+'/';
 const KEY=bookId+'-audio-position';
 const SYNC='audio-text-sync:'+bookId;
 const AUTO=bookId+'-auto-continue';
 const t=await timelineFor(ROOT,chapter);
 const words=t.words.filter(w=>w.offset>=segmentStart&&(segmentEnd===null||w.offset<segmentEnd));
 if(!words.length)throw Error('Nessuna parola abbinata in questo episodio');
 // Montecristo: adjacent episode windows share a single boundary in the mapped pause.
 const boundary=offset=>{
  if(offset<=0)return 0;
  const i=t.words.findIndex(w=>w.offset>=offset);
  if(i<0)return t.duration;
  const next=t.words[i],prev=t.words[i-1];
  if(!prev)return next.start;
  const gap=next.start-prev.end;
  return gap>0?prev.end+gap*.5:next.start;
 };
 const pilot=bookId==='montecristo';
 // Keep the native media element playing silently during an intra-track transition.
 // Rewind to the shared boundary before resuming so no narration is lost.
 let transition=null;

 const start=pilot?boundary(segmentStart):segmentStart===0?0:words[0].start;
 const nextAnchor=segmentEnd===null?null:t.words.find(w=>w.offset>=segmentEnd);
 const end=pilot?(segmentEnd===null?t.duration:boundary(segmentEnd)):nextAnchor?nextAnchor.start:t.duration;
 const section=document.createElement('section');section.className='format-mode-panel rem-audio-player';
 const status=document.createElement('p');status.className='rem-audio-status';status.setAttribute('role','status');
 const audio=reuseAudio||document.createElement('audio');audio.hidden=false;const mediaScope=new AbortController();const listen=(name,fn,opts={})=>audio.addEventListener(name,fn,{...opts,signal:mediaScope.signal});audio.controls=true;audio.preload='metadata';audio.style.width='100%';
 section.append(status,audio);
 const saved=setting(KEY),sync=setting(SYNC);
 const auto=getSetting(AUTO,'false')==='true';saveSetting(AUTO,'false');
 let target=start;
 if(Number.isFinite(seekOffset)&&seekOffset>=segmentStart&&(segmentEnd===null||seekOffset<segmentEnd))target=seekOffset===segmentStart?start:(secondsForOffset(t,seekOffset)??start);
 else if(sync?.chapter===chapter.id&&sync.source==='ebook'&&Number.isFinite(sync.offset)&&sync.offset>=segmentStart&&(segmentEnd===null||sync.offset<segmentEnd))target=secondsForOffset(t,sync.offset)??start;
 else if(!auto&&saved?.chapter===chapter.id&&saved.seconds>=start&&saved.seconds<end)target=saved.seconds;
 target=Math.max(start,Math.min(target,Math.max(start,end-.1)));
 let disposed=false,started=false,completed=false,ready=false,lastSaved=-Infinity;
 section.readAlongOffset=()=>{const offset=offsetForSeconds(t,audio.currentTime);return Number.isInteger(offset)?offset-segmentStart:null};
 section.playbackWindow=()=>[start,end];
 function persist(force=false){
  if(!ready||disposed||completed||!started)return;
  const time=Math.max(start,Math.min(audio.currentTime,end));
  if(!Number.isFinite(time)||(!force&&Math.abs(time-lastSaved)<1.5))return;
  lastSaved=time;
  saveSetting(KEY,JSON.stringify({chapter:chapter.id,seconds:time}));
  const offset=offsetForSeconds(t,time);
  if(Number.isInteger(offset)){
   const absolute=Math.max(segmentStart,Math.min(offset,segmentEnd===null?segmentStart+Math.max(0,content.length-1):segmentEnd-1));
   saveSetting(SYNC,JSON.stringify({chapter:chapter.id,source:'audio',offset:absolute,seconds:time}));
   onPosition?.(absolute);
  }
 }
 function finish(){
  if(disposed||completed||!started)return;
  persist(true);completed=true;
  if(pilot&&continuousBoundary&&!audio.ended){
   // The existing source remains active, avoiding a paused background tab.
   // The main reader plays the motif while narration is muted.
   const originalMuted=audio.muted;
   if(!document.hidden)audio.muted=true;
   if(!document.hidden){
   transition={originalMuted};
   section.remTransitionMuted=originalMuted;
   section.remRestoreTransition=()=>{if(!transition)return;audio.muted=transition.originalMuted;transition=null};
   }
  }else audio.pause();
  saveSetting(AUTO,'true');onNext?.();
 }
 listen('loadedmetadata',()=>{
  if(disposed)return;
  if(!auto||audio.paused||audio.currentTime<start||audio.currentTime>end)audio.currentTime=Math.min(target,Math.max(0,audio.duration-.1));ready=true;started=!audio.paused;
  if(auto&&audio.paused)audio.play().catch(()=>{status.textContent='Premi Play per continuare'});
 },{once:true});
 listen('play',()=>{started=true;if(!completed)status.textContent=''});
 listen('seeking',()=>{if(!ready||disposed||completed)return;if(audio.currentTime<start)audio.currentTime=start;else if(audio.currentTime>=end)audio.currentTime=Math.max(start,end-.1)});
 listen('timeupdate',()=>{if(!ready||disposed||completed)return;if(audio.currentTime>=(pilot?end:end-.05)&&started&&!audio.paused){finish();return}persist()});
 listen('pause',()=>persist(true));
 listen('ended',finish);
 listen('error',()=>{if(!disposed)status.textContent='Audio non disponibile: riprova tra poco.'});
 section.stopAudio=()=>{mediaScope.abort();persist(true);disposed=true;if(!section.remRetainMedia){section.remRestoreTransition?.();audio.pause();}if(!section.remRetainMedia){audio.removeAttribute('src');audio.load()}};
 const file=chapter.audioFile??chapter.id+'.m4a';
 const source=audioSourceUrl(chapter,ROOT+file,bookId+'/'+file);
 if(pilot&&reuseAudio&&audio.getAttribute('src')===source&&audio.readyState>=1){
  audio.currentTime=Math.min(target,Math.max(0,audio.duration-.1));ready=true;
  if(auto)audio.play().catch(()=>{status.textContent='Premi Play per continuare'});
 }else{
  audio.src=source;
  if(pilot&&auto&&reuseAudio){audio.preload='auto';audio.play().catch(()=>{status.textContent='Premi Play per continuare'})}
 }
 return section;
}
