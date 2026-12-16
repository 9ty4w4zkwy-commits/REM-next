import {el,button} from './ui.js';
// Tap-to-bookmark: exactly eight consecutive words when available, including across paragraphs.
const KEY='rem-next-v1:highlight:';
const WORD=/[\p{L}\p{N}]+(?:['’][\p{L}\p{N}]+)*/gu;
export function createHighlights(bookId,chapterId,textNode,onSwitch,onBookmark=()=>{},onSaveThought=()=>{},onBookmarkClear=()=>{},onCharacterHold=()=>false){
 const key=KEY+bookId+':'+chapterId;
 let marks=[];try{marks=JSON.parse(localStorage.getItem(key)||'[]');if(!Array.isArray(marks))marks=[]}catch{marks=[]}
 const source={value:''};
 function cleanRange(start,end){
  const raw=source.value;
  const words=[...raw.matchAll(WORD)].map(m=>({start:m.index,end:m.index+m[0].length}));
  const first=words.findIndex(w=>w.end>start&&w.start<end);
  if(first<0)return null;
  const last=Math.min(words.length-1,first+7);
  return {start:words[first].start,end:words[last].end,quote:raw.slice(words[first].start,words[last].end)};
 }
 const hint=el('p',{className:'selection-hint',text:'Pennino spento: tocca per sincronizzare 8 parole. Pennino acceso: tocca la prima e l’ultima parola per evidenziare. Un tocco sulla frase evidenziata per annullare.'});
 const clear=button('Rimuovi evidenziazioni',()=>{marks=[];selectedQuote='';saveThought.hidden=true;persist();draw()});
 clear.classList.add('selection-clear');
 const wrap=el('div',{className:'highlight-tools'});
 let enabled=false;let selectedQuote='';let selectionMode=false;let longPressTimer=null;let selectionTimer=null;let customMode=false;let customAnchor=0;let customEnd=0;
 const selectionPaint=el('div',{className:'rem-free-selection-paint',attrs:{'aria-hidden':'true'}});
 const paintShell=textNode.closest('.ebook-reading-shell')||document.body;
 paintShell.append(selectionPaint);
 const switchHint=el('div',{className:'rem-ebook-switch-hint',attrs:{role:'status','aria-live':'polite'}});
 switchHint.hidden=true;
 const hintIcon=el('span',{className:'rem-ebook-switch-hint-icon',attrs:{'aria-hidden':'true'},text:'⇄'});
 switchHint.append(hintIcon,el('div',{},[el('strong',{text:'Punto di lettura selezionato'}),el('span',{text:'Puoi continuare in un altro formato'})]));
 paintShell.append(switchHint);
 let switchHintTimer=null;
 function hideSwitchHint(){clearTimeout(switchHintTimer);switchHint.hidden=true}
 function showSwitchHint(){
  if(!paintShell.classList.contains('ebook-reading-shell'))return;
  clearTimeout(switchHintTimer);
  const full=document.body.classList.contains('ebook-fullscreen-active');
  const bar=full?(paintShell.classList.contains('rem-immersive-controls-open')?paintShell.querySelector('.rem-immersive-toolbar'):paintShell.querySelector('.rem-immersive-reveal')):document.querySelector('body > .format-switch-bottom');
  const rect=bar?.getBoundingClientRect();
  const viewport=window.visualViewport;
  const bottom=viewport?viewport.offsetTop+viewport.height:window.innerHeight;
  const top=rect?.height>0&&rect.top>0?Math.min(rect.top,bottom):bottom-24;
  switchHint.style.bottom=Math.max(16,window.innerHeight-top+12)+'px';
  switchHint.hidden=false;
  switchHintTimer=setTimeout(hideSwitchHint,2800);
 }

 const highlightName='rem-thought-selection';
 const nativePaint=typeof globalThis.Highlight==='function'&&Boolean(globalThis.CSS?.highlights);
 function clearSelectionPaint(){
  selectionPaint.replaceChildren();if(nativePaint)CSS.highlights.delete(highlightName);
  for(const span of textNode.querySelectorAll('span.rem-thought-inline')){span.replaceWith(...span.childNodes)}
  textNode.normalize();
 }
 function paintRange(range){
  if(nativePaint){CSS.highlights.set(highlightName,new Highlight(range));return}
  const bounds=textNode.getBoundingClientRect(),origin=selectionPaint.getBoundingClientRect();
  const frame=textNode.closest('.ebook-page-frame');
  const clip=frame?.getBoundingClientRect()||bounds;
  const left=Math.max(bounds.left,clip.left,origin.left),right=Math.min(bounds.right,clip.right,origin.right);
  const top=Math.max(bounds.top,clip.top,origin.top),bottom=Math.min(bounds.bottom,clip.bottom,origin.bottom);
  for(const rect of range.getClientRects()){
   const x=Math.max(rect.left,left),y=Math.max(rect.top,top),w=Math.min(rect.right,right)-x,h=Math.min(rect.bottom,bottom)-y;
   if(w<2||h<2)continue;
   const swatch=el('span',{className:'rem-free-selection-swatch'});
   swatch.style.left=(x-origin.left)+'px';swatch.style.top=(y-origin.top)+'px';swatch.style.width=w+'px';swatch.style.height=h+'px';selectionPaint.append(swatch);
  }
 }
 function customRangePaint(){
  clearSelectionPaint();
  const start=Math.min(customAnchor,customEnd),end=Math.max(customAnchor,customEnd);
  if(end<=start)return;
  const walker=document.createTreeWalker(textNode,NodeFilter.SHOW_TEXT);
  const slices=[];let pos=0;
  while(walker.nextNode()){
   const node=walker.currentNode;if(node.parentElement?.closest('.sync-anchor'))continue;const next=pos+node.length;
   const a=Math.max(0,start-pos),b=Math.min(node.length,end-pos);
   if(b>a)slices.push({node,a,b});
   pos=next;
  }
  for(const {node,a,b} of slices){
   const selected=node.splitText(a);selected.splitText(b-a);
   const span=el('span',{className:'rem-thought-inline'});
   selected.replaceWith(span);span.append(selected);
  }
 }
 function customSelect(x,y,initial=false){
  const offset=offsetFromPoint(x,y);if(offset===null)return;
  const words=[...source.value.matchAll(WORD)].map(m=>({start:m.index,end:m.index+m[0].length}));
  // Safari caret positions often land exactly at the start of the NEXT word
  // even while the finger is visually still over the previous one.
  // At that boundary, keep the previous word when selecting forwards.
  let idx=words.findIndex(w=>offset>=w.start&&offset<w.end);
  if(idx<0)idx=words.findIndex(w=>w.start>offset);
  if(idx<0)idx=words.length-1;
  if(initial)customAnchor=words[idx].start;
  if(!initial&&offset===words[idx].start&&idx>0&&offset>customAnchor)idx--;
  customEnd=offset<customAnchor?words[idx].start:words[idx].end;
  const start=Math.min(customAnchor,customEnd),end=Math.max(customAnchor,customEnd);
  setSaveQuote(source.value.slice(start,end));customRangePaint();
 }
 function paintNativeSelection(){
  clearSelectionPaint();
  const selection=window.getSelection();
  if(!selection||selection.isCollapsed||!selection.rangeCount)return;
  const range=selection.getRangeAt(0);
  if(!textNode.contains(range.startContainer)||!textNode.contains(range.endContainer))return;
  paintRange(range);
 }

 let savedNoticeTimer=null;
 const saveThought=button('Salva nei miei pensieri',()=>{if(!selectedQuote)return;onSaveThought(selectedQuote);window.getSelection()?.removeAllRanges();selectionMode=false;customMode=false;textNode.classList.remove('rem-custom-selecting');clearSelectionPaint();firstWord=null;completedRange=null;saveThought.textContent='✓ Salvato nei miei pensieri';saveThought.disabled=true;clearTimeout(savedNoticeTimer);savedNoticeTimer=setTimeout(()=>{saveThought.hidden=true;selectedQuote='';saveThought.disabled=false;saveThought.textContent='Salva nei miei pensieri';},2000);});
 saveThought.className='rem-save-highlight-thought';saveThought.hidden=true;wrap.append(saveThought);

 function persist(){try{localStorage.setItem(key,JSON.stringify(marks))}catch{}}
 function draw(){
  const raw=source.value;textNode.replaceChildren();
  const ordered=marks.filter(m=>Number.isInteger(m.start)&&Number.isInteger(m.end)&&m.start>=0&&m.end<=raw.length&&m.end>m.start&&raw.slice(m.start,m.end)===m.quote).map(m=>cleanRange(m.start,m.end)).filter(Boolean).sort((a,b)=>a.start-b.start);
  let at=0;for(const m of ordered){if(m.start<at)continue;textNode.append(document.createTextNode(raw.slice(at,m.start)));textNode.append(el('mark',{className:'rem-highlight',text:raw.slice(m.start,m.end)}));at=m.end}
  textNode.append(document.createTextNode(raw.slice(at)));
 }
 function setText(value){source.value=value;resetTapSelection();draw()}
 function highlightPhrase(offset,phrase){
  const raw=source.value;
  if(!Number.isInteger(offset)||offset<0||offset>=raw.length||!phrase)return null;
  const end=offset+phrase.length;
  if(raw.slice(offset,end)!==phrase)return null;
  const clean=cleanRange(offset,end);if(!clean)return null;marks=[clean];persist();draw();
  return textNode.querySelector('mark.rem-highlight');
 }
 function offsetFromPoint(x,y){
  let range=null;
  if(document.caretRangeFromPoint)range=document.caretRangeFromPoint(x,y);
  else if(document.caretPositionFromPoint){const p=document.caretPositionFromPoint(x,y);if(p){range=document.createRange();range.setStart(p.offsetNode,p.offset);range.collapse(true)}}
  if(!range||!textNode.contains(range.startContainer)){
   if(!enabled&&!textNode.closest('.ebook-reading-shell')?.classList.contains('rem-highlighter-on'))return null;
   const walker=document.createTreeWalker(textNode,NodeFilter.SHOW_TEXT);
   const probe=document.createRange();let base=0,best=null,score=Infinity;
   while(walker.nextNode()){
    const node=walker.currentNode;probe.selectNodeContents(node);
    const box=probe.getBoundingClientRect();
    if(y>=box.top-12&&y<=box.bottom+12){
     for(const word of node.data.matchAll(WORD)){
      probe.setStart(node,word.index);probe.setEnd(node,word.index+word[0].length);
      for(const rect of probe.getClientRects()){
       const dx=Math.max(rect.left-x,0,x-rect.right),dy=Math.max(rect.top-y,0,y-rect.bottom);
       const distance=dx*dx+dy*dy*4;
       if(distance<score){score=distance;best=base+word.index}
      }
     }
    }
    base+=node.length;
   }
   return score<=144?best:null;
  }
  const before=range.cloneRange();before.selectNodeContents(textNode);before.setEnd(range.startContainer,range.startOffset);
  return before.toString().length;
 }
 function selectAt(x,y){
  const offset=offsetFromPoint(x,y);if(offset===null||!source.value)return false;
  const words=[...source.value.matchAll(WORD)].map(m=>({start:m.index,end:m.index+m[0].length}));
  let index=words.findIndex(w=>offset>=w.start&&offset<=w.end);
  if(index<0)index=words.findIndex(w=>w.start>offset);
  if(index<0)return false;
  const start=words[index].start,end=words[Math.min(words.length-1,index+7)].end,clean=cleanRange(start,end);if(!clean)return false;
  const hit=marks.find(m=>offset>=m.start&&offset<=m.end);
  if(hit){marks=[];persist();draw();hideSwitchHint();onBookmarkClear();window.getSelection()?.removeAllRanges();return true;}
  marks=[clean];persist();draw();clearTimeout(savedNoticeTimer);selectedQuote='';saveThought.hidden=true;saveThought.disabled=false;saveThought.textContent='Salva nei miei pensieri';clearSelectionPaint();onBookmark(clean.quote,clean.start);showSwitchHint();
  window.getSelection()?.removeAllRanges();return true;
 }
 function removeMarkedPhrase(mark){
  if(!mark||!textNode.contains(mark))return false;
  const before=document.createRange();before.selectNodeContents(textNode);before.setEndBefore(mark);
  const start=before.toString().length;
  const end=start+mark.textContent.length;
  const index=marks.findIndex(m=>m.start===start&&m.end===end);
  if(index<0)return false;
  marks.splice(index,1);persist();draw();
  customMode=false;selectionMode=false;selectedQuote='';
  textNode.classList.remove('rem-custom-selecting');clearSelectionPaint();
  saveThought.hidden=true;window.getSelection()?.removeAllRanges();
  return true;
 }
 function markedAt(target){return target?.closest?.('mark.rem-highlight')||null}
 let firstWord=null,completedRange=null,lastTap={time:0,offset:-1};
 function resetTapSelection(){
  firstWord=null;completedRange=null;lastTap={time:0,offset:-1};
  customMode=false;selectionMode=false;selectedQuote='';
  textNode.classList.remove('rem-custom-selecting');clearSelectionPaint();
  saveThought.hidden=true;saveThought.disabled=false;
  saveThought.textContent='Salva nei miei pensieri';
 }
 function wordAt(x,y){
  const offset=offsetFromPoint(x,y);
  if(offset===null)return null;
  const words=[...source.value.matchAll(WORD)].map(m=>({start:m.index,end:m.index+m[0].length}));
  if(!words.length)return null;
  let index=words.findIndex(w=>offset>=w.start&&offset<w.end);
  if(index<0)index=words.findIndex(w=>w.end===offset);
  if(index<0)index=words.findIndex(w=>w.start>offset);
  return index<0?null:words[index];
 }
 function tapToUnderline(x,y){
  const word=wordAt(x,y);if(!word)return;
  if(completedRange&&word.start>=completedRange.start&&word.start<completedRange.end){
   resetTapSelection();window.getSelection()?.removeAllRanges();return;
  }
  if(!firstWord){
   resetTapSelection();firstWord=word;
   customAnchor=word.start;customEnd=word.end;customMode=true;
   customRangePaint();return;
  }
  const start=Math.min(firstWord.start,word.start),end=Math.max(firstWord.end,word.end);
  firstWord=null;completedRange={start,end};
  customAnchor=start;customEnd=end;customMode=true;
  setSaveQuote(source.value.slice(start,end));customRangePaint();
 }
 let touch=null,lastTouch=0,suppressClickUntil=0;
 function setSaveQuote(quote){clearTimeout(savedNoticeTimer);selectedQuote=quote;saveThought.hidden=false;saveThought.disabled=false;saveThought.textContent='Salva nei miei pensieri'}
 function readNativeSelection(){
  const selection=window.getSelection();
  if(!selection||selection.isCollapsed||!selection.rangeCount)return false;
  const range=selection.getRangeAt(0);
  if(!textNode.contains(range.startContainer)||!textNode.contains(range.endContainer))return false;
  const quote=selection.toString().trim();
  if(!quote)return false;
  selectionMode=true;setSaveQuote(quote);paintNativeSelection();return true;
 }
 function selectionChanged(){
  if(!enabled||!selectionMode)return;
  clearTimeout(selectionTimer);
  selectionTimer=setTimeout(()=>{if(!readNativeSelection())clearSelectionPaint()},45);
 }
 function touchStart(e){
  if(e.touches.length!==1)return;
  const t=e.touches[0];
  touch={x:t.clientX,y:t.clientY,started:Date.now(),moved:false};
  window.getSelection()?.removeAllRanges();
 }
 function touchMove(e){
  if(!touch||e.touches.length!==1)return;
  const t=e.touches[0];
  if(Math.hypot(t.clientX-touch.x,t.clientY-touch.y)>12)touch.moved=true;
 }
 function touchEnd(e){
  if(!touch)return;
  const start=touch;touch=null;
  const t=e.changedTouches[0];
  if(enabled||textNode.closest('.ebook-reading-shell')?.classList.contains('rem-highlighter-on')){
   if(!start.moved&&Math.hypot(t.clientX-start.x,t.clientY-start.y)<12&&Date.now()-start.started<650){
    e.preventDefault();tapToUnderline(start.x,start.y);
   }
   suppressClickUntil=Date.now()+700;return;
  }
  if(start.moved||Math.hypot(t.clientX-start.x,t.clientY-start.y)>11)return;
  if(Date.now()-start.started>380){if(Date.now()-start.started>=480&&onCharacterHold(textNode.textContent,offsetFromPoint(start.x,start.y))){lastTouch=Date.now();suppressClickUntil=Date.now()+1000;e.preventDefault();e.stopImmediatePropagation()}return;}
  resetTapSelection();
  if(selectAt(t.clientX,t.clientY)){lastTouch=Date.now();e.preventDefault()}
 }
 let mouseHold=null;
 function mouseDown(e){if(e.button===0)mouseHold={x:e.clientX,y:e.clientY,time:Date.now()};}
 function mouseUp(e){const start=mouseHold;mouseHold=null;if(!start||enabled||Date.now()-lastTouch<650||Date.now()-start.time<480||Math.hypot(e.clientX-start.x,e.clientY-start.y)>10)return;if(onCharacterHold(textNode.textContent,offsetFromPoint(start.x,start.y))){e.preventDefault();suppressClickUntil=Date.now()+1000;}}
 function click(e){
  if(Date.now()<suppressClickUntil||Date.now()-lastTouch<650){if(Date.now()<suppressClickUntil){e.stopImmediatePropagation();e.preventDefault()}return;}
  if(enabled||textNode.closest('.ebook-reading-shell')?.classList.contains('rem-highlighter-on')){tapToUnderline(e.clientX,e.clientY);return}
  if(window.getSelection()?.toString().trim()){selectionMode=true;readNativeSelection();return}
  selectionMode=false;selectAt(e.clientX,e.clientY);
 }
 function contextMenu(e){if(!enabled){e.preventDefault();suppressClickUntil=Date.now()+800}}
 function setEnabled(value){
  hideSwitchHint();
  enabled=Boolean(value);touch=null;suppressClickUntil=0;lastTouch=0;resetTapSelection();
  textNode.classList.remove('rem-custom-selecting');
  textNode.classList.toggle('rem-thought-pen-active',enabled);
  window.getSelection()?.removeAllRanges();
  clearSelectionPaint();selectedQuote='';saveThought.hidden=true;
  saveThought.disabled=false;saveThought.textContent='Salva nei miei pensieri';
 }
 let paintFrame=0;
 function refreshSelectionPaint(){if(customMode||nativePaint||!selectionMode||paintFrame)return;paintFrame=requestAnimationFrame(()=>{paintFrame=0;if(customMode)customRangePaint();else if(selectionMode)paintNativeSelection()})}
 const paintResize=typeof ResizeObserver==='function'?new ResizeObserver(refreshSelectionPaint):null;
 paintResize?.observe(textNode);
 window.visualViewport?.addEventListener('resize',refreshSelectionPaint);
 window.visualViewport?.addEventListener('scroll',refreshSelectionPaint);
 textNode.addEventListener('touchstart',touchStart,{passive:false});
 textNode.addEventListener('touchmove',touchMove,{passive:false});
 textNode.addEventListener('touchend',touchEnd,{passive:false});
 textNode.addEventListener('mousedown',mouseDown);
 textNode.addEventListener('mouseup',mouseUp);
 textNode.addEventListener('click',click);
 textNode.addEventListener('contextmenu',contextMenu);
 document.addEventListener('selectionchange',selectionChanged);
 document.addEventListener('scroll',refreshSelectionPaint,true);
 window.addEventListener('resize',refreshSelectionPaint);
 function destroy(){
  hideSwitchHint();switchHint.remove();
  clearTimeout(longPressTimer);clearTimeout(selectionTimer);clearTimeout(savedNoticeTimer);
  textNode.removeEventListener('touchstart',touchStart);
  textNode.removeEventListener('touchmove',touchMove);
  textNode.removeEventListener('touchend',touchEnd);
  textNode.removeEventListener('mousedown',mouseDown);
  textNode.removeEventListener('mouseup',mouseUp);
  textNode.removeEventListener('click',click);
  textNode.removeEventListener('contextmenu',contextMenu);
  document.removeEventListener('selectionchange',selectionChanged);
  document.removeEventListener('scroll',refreshSelectionPaint,true);
  window.removeEventListener('resize',refreshSelectionPaint);
  cancelAnimationFrame(paintFrame);paintResize?.disconnect();window.visualViewport?.removeEventListener('resize',refreshSelectionPaint);window.visualViewport?.removeEventListener('scroll',refreshSelectionPaint);clearSelectionPaint();textNode.classList.remove('rem-custom-selecting','rem-thought-pen-active');selectionPaint.remove();
 }
 return {wrap,setText,highlightPhrase,setEnabled,destroy};
}
