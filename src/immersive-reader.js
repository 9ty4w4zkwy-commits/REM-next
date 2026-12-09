import {el,button} from './ui.js';
import {getSetting,saveSetting} from './progress.js';

export function mountImmersiveReader({readingShell,text,readingUnitTitle,prev,next,switchFormat,getReaderTools,onFullscreen,startFullscreen=false}){
 const title=el('span',{className:'rem-immersive-chapter',text:readingUnitTitle});
 const immersiveHeader=el('div',{className:'rem-immersive-header'},[title]);
 const fullscreenGlyph=(close=false)=>{const svg=document.createElementNS('http://www.w3.org/2000/svg','svg');svg.setAttribute('viewBox','0 0 24 24');svg.setAttribute('width','22');svg.setAttribute('height','22');svg.setAttribute('fill','none');svg.setAttribute('stroke','currentColor');svg.setAttribute('stroke-width','1.9');svg.setAttribute('stroke-linecap','round');svg.setAttribute('stroke-linejoin','round');svg.setAttribute('aria-hidden','true');const path=document.createElementNS('http://www.w3.org/2000/svg','path');path.setAttribute('d',close?'M3 3l7 7 M10 5v5H5 M21 21l-7-7 M14 19v-5h5':'M10 10L3 3 M3 9V3h6 M14 14l7 7 M21 15v6h-6');svg.append(path);return svg};
 const enterFullscreen=()=>{setImmersiveTheme(readingShell.dataset.theme==='sun'?'light':'dark');document.body.classList.add('ebook-fullscreen-active');onFullscreen?.(true);fullscreenButton.setAttribute('aria-pressed','true');fullscreenTop.setAttribute('aria-pressed','true');readingShell.scrollTop=0;entryControlsUntil=performance.now()+2000;setImmersiveControls(true,2000);};
 const fullscreenButton=button('',enterFullscreen);
 const fullscreenTop=button('',enterFullscreen);
 fullscreenTop.className='rem-ebook-fullscreen-toggle rem-immersive-entry rem-immersive-entry-top';fullscreenTop.append(fullscreenGlyph());fullscreenTop.setAttribute('aria-pressed','false');fullscreenTop.setAttribute('aria-label','Attiva schermo intero');fullscreenTop.title='Schermo intero';
 fullscreenButton.className='rem-ebook-fullscreen-toggle rem-immersive-entry rem-immersive-entry-bottom';fullscreenButton.append(fullscreenGlyph());fullscreenButton.setAttribute('aria-pressed','false');fullscreenButton.setAttribute('aria-label','Attiva schermo intero');fullscreenButton.title='Schermo intero';
 const fullscreenClose=button('',()=>{setImmersiveControls(false);document.body.classList.remove('ebook-fullscreen-active');onFullscreen?.(false);fullscreenButton.setAttribute('aria-pressed','false');fullscreenTop.setAttribute('aria-pressed','false');fullscreenTop.focus({preventScroll:true})});
 fullscreenClose.className='rem-ebook-fullscreen-toggle rem-immersive-close';fullscreenClose.append(fullscreenGlyph(true));fullscreenClose.setAttribute('aria-label','Esci da schermo intero');fullscreenClose.title='Esci da schermo intero';immersiveHeader.append(fullscreenClose);
 const immersiveToolbar=el('div',{className:'rem-immersive-toolbar',attrs:{'aria-label':'Comandi lettura'}});
 const immersiveIcon=(name)=>{const paths={sun:['circle|12|12|4','path|M12 2v2 M12 20v2 M4.93 4.93l1.42 1.42 M17.65 17.65l1.42 1.42 M2 12h2 M20 12h2 M4.93 19.07l1.42-1.42 M17.65 6.35l1.42-1.42'],moon:['path|M20.5 14.2A8.5 8.5 0 0 1 9.8 3.5 8.5 8.5 0 1 0 20.5 14.2Z'],clock:['circle|12|14|8','path|M10 2h4 M12 2v4 M18 6l2-2 M12 10v4l3 2'],audio:['path|M3 14v-3a9 9 0 0 1 18 0v3','rect|3|13|4|8|2','rect|17|13|4|8|2'],back:['path|M19 12H5 M12 19l-7-7 7-7'],forward:['path|M5 12h14 M12 5l7 7-7 7']};const svg=document.createElementNS('http://www.w3.org/2000/svg','svg');svg.setAttribute('viewBox','0 0 24 24');svg.setAttribute('width','23');svg.setAttribute('height','23');svg.setAttribute('fill','none');svg.setAttribute('stroke','currentColor');svg.setAttribute('stroke-width','1.8');svg.setAttribute('stroke-linecap','round');svg.setAttribute('stroke-linejoin','round');svg.setAttribute('aria-hidden','true');for(const spec of paths[name]||[]){const [tag,...parts]=spec.split('|');const node=document.createElementNS('http://www.w3.org/2000/svg',tag);if(tag==='path')node.setAttribute('d',parts[0]);if(tag==='circle'){node.setAttribute('cx',parts[0]);node.setAttribute('cy',parts[1]);node.setAttribute('r',parts[2])}if(tag==='rect'){['x','y','width','height','rx'].forEach((key,i)=>node.setAttribute(key,parts[i]))}svg.append(node)}return svg};
 const tool=(label,caption,kind,fn)=>{const b=button('',fn);b.className='rem-immersive-tool rem-immersive-'+kind;b.setAttribute('aria-label',label);b.title=label;if(caption.startsWith('icon:'))b.append(immersiveIcon(caption.slice(5)));else b.textContent=caption;immersiveToolbar.append(b);return b};
 const immersivePrev=tool('Capitolo precedente','icon:back','arrow',()=>{if(!prev.disabled)prev.click()});
 const lightTool=tool('Tema chiaro','icon:sun','theme-light',()=>{clearTimeout(controlsTimer);getReaderTools()?.openLightPalette(lightTool,()=>{setImmersiveTheme('light');setImmersiveControls(true)})});
 const darkTool=tool('Tema scuro','icon:moon','theme-dark',()=>setImmersiveTheme('dark'));
 const shrinkTool=tool('Riduci testo','A−','font',()=>adjustImmersiveFont(-1));
 const growTool=tool('Ingrandisci testo','A+','font',()=>adjustImmersiveFont(1));
 const focusTool=tool('Timer Focus','icon:clock','format',()=>getReaderTools()?.openFocus(focusTool));
 if(switchFormat)tool('Passa all’audiolibro','icon:audio','format',()=>switchFormat('audio'));
 const immersiveNext=tool('Capitolo successivo','icon:forward','arrow',()=>{if(!next.disabled)next.click()});
 immersivePrev.disabled=prev.disabled;immersiveNext.disabled=next.disabled;
 let immersiveFont=Number(getSetting('immersiveFontSize','0'))||0;
 function captureFontAnchor(){
  const frame=text.closest('.ebook-page-frame');
  const scroller=text.scrollHeight>text.clientHeight+2&&/auto|scroll/.test(getComputedStyle(text).overflowY)?text:frame;
  if(!scroller)return null;
  const viewport=scroller.getBoundingClientRect(), bounds=text.getBoundingClientRect();
  const top=Math.max(viewport.top,bounds.top);
  const walker=document.createTreeWalker(text,NodeFilter.SHOW_TEXT);
  const range=document.createRange();
  for(let node=walker.nextNode();node;node=walker.nextNode()){
   if(!node.length||!node.parentElement?.getClientRects().length)continue;
   range.selectNodeContents(node);
   if(range.getBoundingClientRect().bottom<=top)continue;
   let lo=0,hi=node.length-1;
   while(lo<hi){const mid=(lo+hi)>>1;range.setStart(node,mid);range.setEnd(node,mid+1);if(range.getBoundingClientRect().bottom<=top)lo=mid+1;else hi=mid;}
   range.setStart(node,lo);range.setEnd(node,lo+1);
   const rect=range.getBoundingClientRect();
   if(rect.height>0&&rect.bottom>top&&rect.top<viewport.bottom)return {range,scroller,y:rect.top-viewport.top};
  }
  return null;
 }
 function adjustImmersiveFont(delta){const anchor=delta&&document.body.classList.contains('ebook-fullscreen-active')&&text.isConnected?captureFontAnchor():null;immersiveFont=Math.max(-2,Math.min(5,immersiveFont+delta));saveSetting('immersiveFontSize',String(immersiveFont));text.style.setProperty('--rem-immersive-font-size',(1.18+immersiveFont*.12)+'rem');readingShell.style.setProperty('--rem-immersive-heading-font-size',(.92+immersiveFont*.095)+'rem');shrinkTool.disabled=immersiveFont<=-2;growTool.disabled=immersiveFont>=5;if(anchor){entryControlsUntil=performance.now()+350;const rect=anchor.range.getBoundingClientRect();const viewport=anchor.scroller.getBoundingClientRect();anchor.scroller.scrollTop+=rect.top-viewport.top-anchor.y;}}
 function setImmersiveTheme(theme,persist=true){readingShell.classList.toggle('rem-immersive-light',theme==='light');lightTool.setAttribute('aria-pressed',String(theme==='light'));darkTool.setAttribute('aria-pressed',String(theme==='dark'));if(persist)saveSetting('immersiveTheme',theme);if(persist&&document.body.classList.contains('ebook-fullscreen-active'))getReaderTools()?.setTheme(theme==='light'?'sun':'moon')}
 adjustImmersiveFont(0);setImmersiveTheme(getSetting('reader-theme','moon')==='sun'?'light':'dark',false);
 readingShell.prepend(immersiveHeader);readingShell.querySelector('.ebook-page-frame')?.append(fullscreenTop);const completion=readingShell.querySelector(':scope > .rem-completion-toggle');const entryRow=el('div',{className:'rem-ebook-entry-row'});if(completion){completion.before(entryRow);entryRow.append(completion,fullscreenButton)}else{readingShell.querySelector('.ebook-page-frame')?.after(entryRow);entryRow.append(fullscreenButton)}readingShell.append(immersiveToolbar);
 const controlsHandle=button('',()=>{setImmersiveControls(true);});
 controlsHandle.className='rem-immersive-reveal';controlsHandle.setAttribute('aria-label','Mostra titolo e comandi di lettura');controlsHandle.setAttribute('aria-expanded','false');
 const chevron=document.createElementNS('http://www.w3.org/2000/svg','svg');chevron.setAttribute('viewBox','0 0 24 24');chevron.setAttribute('width','20');chevron.setAttribute('height','20');chevron.setAttribute('fill','none');chevron.setAttribute('stroke','currentColor');chevron.setAttribute('stroke-width','1.6');chevron.setAttribute('stroke-linecap','round');chevron.setAttribute('stroke-linejoin','round');chevron.setAttribute('aria-hidden','true');const chevronPath=document.createElementNS('http://www.w3.org/2000/svg','path');chevronPath.setAttribute('d','M6 15l6-6 6 6');chevron.append(chevronPath);controlsHandle.append(chevron);readingShell.append(controlsHandle);
 controlsHandle.addEventListener('touchend',e=>{if(e.changedTouches.length!==1||e.touches.length)return;if(e.cancelable)e.preventDefault();e.stopPropagation();entryControlsUntil=performance.now()+700;setImmersiveControls(true)},{passive:false});
 let controlsTimer=null,tapStart=null,lastTouchTap=0,entryControlsUntil=0;
 const isFullscreen=()=>document.body.classList.contains('ebook-fullscreen-active')&&readingShell.isConnected;
 function scheduleControlsHide(delay=3000){clearTimeout(controlsTimer);if(readingShell.classList.contains('rem-highlighter-on')||document.querySelector('.rem-light-palette[open]'))return;controlsTimer=setTimeout(()=>{if(isFullscreen()&&!readingShell.classList.contains('rem-highlighter-on')&&!document.querySelector('.rem-light-palette[open]')){if(immersiveHeader.matches(':focus-within')&&immersiveHeader.querySelector(':focus-visible')||immersiveToolbar.matches(':focus-within')&&immersiveToolbar.querySelector(':focus-visible'))return;setImmersiveControls(false)}},delay)}
 function setImmersiveControls(open,delay=3000){clearTimeout(controlsTimer);if(!open&&readingShell.classList.contains('rem-highlighter-on'))return;readingShell.classList.toggle('rem-immersive-controls-open',open);controlsHandle.setAttribute('aria-expanded',String(open));if(open)scheduleControlsHide(delay)}
 const canReveal=()=>isFullscreen()&&!readingShell.classList.contains('rem-highlighter-on')&&!window.getSelection()?.toString().trim();
 function toggleControls(){if(canReveal())setImmersiveControls(!readingShell.classList.contains('rem-immersive-controls-open'))}
 text.addEventListener('touchstart',e=>{tapStart=e.touches.length===1&&isFullscreen()?{x:e.touches[0].clientX,y:e.touches[0].clientY,time:Date.now(),scroll:text.scrollTop}:null},{capture:true,passive:true});
 text.addEventListener('touchmove',e=>{if(tapStart&&(e.touches.length!==1||Math.hypot(e.touches[0].clientX-tapStart.x,e.touches[0].clientY-tapStart.y)>10))tapStart=null},{capture:true,passive:true});
 text.addEventListener('touchcancel',()=>{tapStart=null},{passive:true});
 text.addEventListener('touchend',e=>{const start=tapStart;tapStart=null;lastTouchTap=Date.now();const t=e.changedTouches[0];if(start&&t&&Date.now()-start.time<350&&Math.hypot(t.clientX-start.x,t.clientY-start.y)<10&&Math.abs(text.scrollTop-start.scroll)<2)toggleControls()},{capture:true,passive:true});
 text.addEventListener('click',()=>{if(Date.now()-lastTouchTap>750)toggleControls()});
 text.addEventListener('scroll',()=>{if(isFullscreen()&&performance.now()>=entryControlsUntil&&readingShell.classList.contains('rem-immersive-controls-open'))setImmersiveControls(false)},{passive:true});
 for(const bar of [immersiveHeader,immersiveToolbar]){bar.addEventListener('click',()=>{if(isFullscreen()&&readingShell.classList.contains('rem-immersive-controls-open'))scheduleControlsHide()});bar.addEventListener('focusout',()=>{if(isFullscreen()&&readingShell.classList.contains('rem-immersive-controls-open'))scheduleControlsHide()})}
 readingShell.addEventListener('keydown',e=>{if(e.key==='Escape'&&isFullscreen()&&!document.querySelector('.rem-light-palette[open]')){if(readingShell.classList.contains('rem-immersive-controls-open')){setImmersiveControls(false);controlsHandle.focus({preventScroll:true})}else fullscreenClose.click();e.preventDefault()}});
 if(startFullscreen){setImmersiveTheme(getSetting('reader-theme','moon')==='sun'?'light':'dark',false);document.body.classList.add('ebook-fullscreen-active');fullscreenButton.setAttribute('aria-pressed','true');fullscreenTop.setAttribute('aria-pressed','true');setImmersiveControls(false);}
 return {immersiveToolbar,controlsHandle,updateNavigation:()=>{immersivePrev.disabled=prev.disabled;immersiveNext.disabled=next.disabled}};
}
