import {getSetting,saveSetting} from './progress.js';
import {el,button} from './ui.js';

// Self-contained reader presentation. Focus overlay is mounted inside the reader.

// Shared light palette chooser, only mounted for Ebook readers.
function chooseLightPalette(trigger,onSelect){
 const dialog=el('dialog',{className:'rem-light-palette',attrs:{'aria-label':'Scegli la tonalità di lettura'}});
 const current=getSetting('ebook-light-palette','paper');
 const choices=el('div',{className:'rem-light-palette-choices'});
 for(const [key,label] of [['paper','Carta'],['ivory','Avorio']]){
  const item=button('',()=>{saveSetting('ebook-light-palette',key);dialog.close();onSelect(key)});
  item.className='rem-light-palette-option rem-palette-'+key;
  item.setAttribute('aria-pressed',String(current===key));
  item.append(el('span',{text:'Aa'}),el('strong',{text:label}));
  choices.append(item);
 }
 const cancel=button('Annulla',()=>dialog.close());
 cancel.className='rem-light-palette-cancel';
 dialog.append(el('h2',{text:'Scegli la tonalità'}),choices,cancel);
 dialog.addEventListener('close',()=>{dialog.remove();if(trigger?.isConnected)trigger.focus({preventScroll:true})},{once:true});
 dialog.addEventListener('click',e=>{if(e.target===dialog){const q=dialog.getBoundingClientRect();if(e.clientX<q.left||e.clientX>q.right||e.clientY<q.top||e.clientY>q.bottom)dialog.close()}});
 document.body.append(dialog);dialog.showModal();
 return dialog;
}

const SIZES=['small','normal','large','xlarge','xxlarge','xxxlarge','max'];
const EBOOK_SIZES=[16,18,20,22,24,28,32,36,42];
function initialEbookSize(){
 const saved=Number(getSetting('ebook-font-px',''));
 if(EBOOK_SIZES.includes(saved))return saved;
 const legacy=getSetting('reader-size','');
 const oldImmersive=Number(getSetting('immersiveFontSize','0'));
 const oldSizes={small:16,normal:18,large:22,xlarge:26,xxlarge:32,xxxlarge:36,max:42};
 const old=oldImmersive!==0&&Number.isFinite(oldImmersive)?(1.18+oldImmersive*.12)*16:oldSizes[legacy];
 return Number.isFinite(old)?EBOOK_SIZES.reduce((a,b)=>Math.abs(b-old)<Math.abs(a-old)?b:a):22;
}
export function createReaderTools({focusOnly=false,collapsible=false}={}){
 const state={theme:getSetting('reader-theme','moon'),size:getSetting('reader-size','normal'),focus:false,seconds:0,running:false,choice:5};
 if(!['sun','moon'].includes(state.theme))state.theme='moon';
 if(!SIZES.includes(state.size))state.size='normal';
 let ticker=null, shell=null, ebookSize=initialEbookSize();
 const root=el('section',{className:'reader-tools'});
 const row=el('div',{className:'reader-tools-row'});
 const sun=button('',()=>{if(shell?.classList.contains('ebook-reading-shell'))openLightPalette(sun);else setTheme('sun')});sun.classList.add('reader-theme-button');{const icon=document.createElementNS('http://www.w3.org/2000/svg','svg');icon.setAttribute('viewBox','0 0 24 24');icon.setAttribute('width','25');icon.setAttribute('height','25');icon.setAttribute('fill','none');icon.setAttribute('stroke','currentColor');icon.setAttribute('stroke-width','1.8');icon.setAttribute('stroke-linecap','round');icon.setAttribute('stroke-linejoin','round');icon.setAttribute('aria-hidden','true');const circle=document.createElementNS('http://www.w3.org/2000/svg','circle');circle.setAttribute('cx','12');circle.setAttribute('cy','12');circle.setAttribute('r','4');icon.append(circle);const rays=document.createElementNS('http://www.w3.org/2000/svg','path');rays.setAttribute('d','M12 2v2 M12 20v2 M4.93 4.93l1.42 1.42 M17.65 17.65l1.42 1.42 M2 12h2 M20 12h2 M4.93 19.07l1.42-1.42 M17.65 6.35l1.42-1.42');icon.append(rays);const wrapper=el('span',{className:'reader-theme-icon reader-sun-vector'});wrapper.append(icon);sun.append(wrapper,el('span',{text:'Giorno'}));}
 const moon=button('',()=>setTheme('moon'));moon.classList.add('reader-theme-button');moon.append(el('span',{text:'☾',className:'reader-theme-icon'}),el('span',{text:'Notte'}));
 const divider=el('span',{className:'reader-tools-divider',attrs:{'aria-hidden':'true'}});
 const smaller=button('A−',()=>setSize(-1));smaller.classList.add('reader-font-button');smaller.setAttribute('aria-label','Riduci dimensione caratteri');
 const bigger=button('A+',()=>setSize(1));bigger.classList.add('reader-font-button');bigger.setAttribute('aria-label','Aumenta dimensione caratteri');
 const focus=button('',()=>openDialog());focus.classList.add('reader-focus-button');{const icon=document.createElementNS('http://www.w3.org/2000/svg','svg');icon.setAttribute('viewBox','0 0 24 24');icon.setAttribute('width','30');icon.setAttribute('height','30');icon.setAttribute('fill','none');icon.setAttribute('stroke','currentColor');icon.setAttribute('stroke-width','1.8');icon.setAttribute('stroke-linecap','round');icon.setAttribute('stroke-linejoin','round');icon.setAttribute('aria-hidden','true');const circle=document.createElementNS('http://www.w3.org/2000/svg','circle');circle.setAttribute('cx','12');circle.setAttribute('cy','14');circle.setAttribute('r','8');const path=document.createElementNS('http://www.w3.org/2000/svg','path');path.setAttribute('d','M10 2h4 M12 2v4 M18 6l2-2 M12 10v4l3 2');icon.append(circle,path);const slot=el('span',{className:'reader-theme-icon reader-focus-vector'});slot.append(icon);focus.append(slot,el('span',{text:'Focus'}));}
 const overlay=el('div',{className:'reader-focus-overlay',attrs:{role:'presentation'}});
 const dialog=el('section',{className:'reader-focus-dialog',attrs:{role:'dialog','aria-modal':'true','aria-label':'Imposta Focus'}});
 const heading=el('h2',{text:'Focus'});
 const question=el('p',{text:'Quanto tempo vuoi dedicare alla lettura?'});
 const presets=el('div',{className:'reader-focus-presets'});
 const five=button('5 minuti',()=>choose(5));
 const ten=button('10 minuti',()=>choose(10));
 const custom=button('Personalizza',()=>{customBox.hidden=!customBox.hidden;customInput.focus()});
 const customBox=el('div',{className:'reader-focus-custom'});
 const customLabel=el('label',{text:'Durata personalizzata (minuti)',attrs:{for:'rem-focus-minutes'}});
 const customInput=el('input',{attrs:{id:'rem-focus-minutes',type:'number',min:'1',max:'180',value:'15',inputmode:'numeric'}});
 customInput.addEventListener('input',()=>{const n=Number(customInput.value);if(n>=1&&n<=180)choose(n,false)});
 customBox.append(customLabel,customInput);customBox.hidden=true;
 const notice=el('p',{className:'reader-focus-notice',text:'Per silenziare le notifiche, attiva Non disturbare dal Centro di Controllo del telefono. Alla fine, disattivalo manualmente.'});
 const actions=el('div',{className:'reader-focus-actions'});
 const start=button('Inizia Focus',()=>{const n=Number(state.choice);if(!Number.isFinite(n)||n<1||n>180)return;state.seconds=n*60;state.focus=true;state.running=true;closeDialog();startTimer();update() },true);
 const cancel=button('Non ora',()=>closeDialog());
 const activeBar=el('div',{className:'reader-focus-active'});
 const clock=el('span',{className:'reader-focus-clock',attrs:{role:'timer','aria-live':'off'}});
 const pause=button('Pausa',()=>{if(state.running){stopTimer();pause.textContent='Riprendi'}else{state.running=true;startTimer();pause.textContent='Pausa'}update()});
 const end=button('Termina',()=>{state.focus=false;stopTimer();state.seconds=0;update()});
 function choose(n,hide=true){state.choice=n;if(hide)customBox.hidden=true;update()}
 let focusReturn=focus;
 function openDialog(trigger=focus){focusReturn=trigger;overlay.hidden=false;update();five.focus()}
 function closeDialog(){overlay.hidden=true;focusReturn.focus()}
 let paletteDialog=null;
 function openLightPalette(trigger=sun,afterSelect){if(paletteDialog?.open)return;paletteDialog=chooseLightPalette(trigger,key=>{setTheme('sun');afterSelect?.(key)})}
 function setTheme(value){state.theme=value;saveSetting('reader-theme',value);update()}
 function setSize(delta){if(shell?.classList.contains('ebook-reading-shell')){ebookSize=EBOOK_SIZES[Math.max(0,Math.min(EBOOK_SIZES.length-1,EBOOK_SIZES.indexOf(ebookSize)+delta))];saveSetting('ebook-font-px',ebookSize);update();return ebookSize}state.size=SIZES[Math.max(0,Math.min(SIZES.length-1,SIZES.indexOf(state.size)+delta))];saveSetting('reader-size',state.size);update()}
 function stopTimer(){clearInterval(ticker);ticker=null;state.running=false}
 function startTimer(){clearInterval(ticker);ticker=setInterval(()=>{state.seconds=Math.max(0,state.seconds-1);if(state.seconds===0){state.focus=false;stopTimer()}update()},1000)}
 function update(){
  sun.setAttribute('aria-pressed',String(state.theme==='sun'));moon.setAttribute('aria-pressed',String(state.theme==='moon'));
  five.setAttribute('aria-pressed',String(state.choice===5));ten.setAttribute('aria-pressed',String(state.choice===10));
  smaller.setAttribute('aria-disabled',String(state.size==='small'));bigger.setAttribute('aria-disabled',String(state.size==='max'));
  activeBar.hidden=!state.focus;
  clock.textContent=String(Math.floor(state.seconds/60)).padStart(2,'0')+':'+String(state.seconds%60).padStart(2,'0');
  if(shell){shell.dataset.theme=state.theme;if(shell.classList.contains('ebook-reading-shell'))shell.dataset.lightPalette=getSetting('ebook-light-palette','paper')==='ivory'?'ivory':'paper';shell.dataset.fontSize=state.size;if(shell.classList.contains('ebook-reading-shell')){shell.style.setProperty('--rem-ebook-font-size',(ebookSize/16)+'rem');shell.style.setProperty('--rem-immersive-heading-font-size',Math.max(1,ebookSize/22)+'rem');smaller.setAttribute('aria-disabled',String(ebookSize===16));bigger.setAttribute('aria-disabled',String(ebookSize===42));const toolbar=shell.querySelector('.rem-immersive-toolbar');const down=toolbar?.querySelector('[aria-label="Riduci testo"]'),up=toolbar?.querySelector('[aria-label="Ingrandisci testo"]');if(down)down.disabled=ebookSize===16;if(up)up.disabled=ebookSize===42;}shell.classList.toggle('focus-active',state.focus)}
 }
 if(focusOnly){root.classList.add('reader-tools-focus-only');root.append(focus)}else{
  row.append(sun,moon,divider,smaller,bigger,focus);
  if(collapsible){
   root.classList.add('reader-tools-collapsible');
   const toggle=button('',()=>{const open=row.hidden;row.hidden=!open;root.classList.toggle('is-open',open);toggle.setAttribute('aria-expanded',String(open))});
   toggle.classList.add('reader-tools-toggle');
   toggle.setAttribute('aria-expanded','false');
   toggle.setAttribute('aria-controls','rem-reader-settings-panel');
   row.id='rem-reader-settings-panel';row.hidden=true;
   toggle.append(el('span',{text:'Aa',className:'reader-tools-toggle-symbol','attrs':{'aria-hidden':'true'}}),el('span',{text:'Impostazioni di lettura'}),el('span',{text:'⌄',className:'reader-tools-toggle-chevron',attrs:{'aria-hidden':'true'}}));
   root.append(toggle,row);
  }else root.append(row);
 }
 presets.append(five,ten);actions.append(start,cancel);
 dialog.append(heading,question,presets,custom,customBox,notice,actions);
 overlay.append(dialog);
 overlay.addEventListener('click',e=>{if(e.target===overlay)closeDialog()});
 overlay.addEventListener('keydown',e=>{if(e.key==='Escape')closeDialog()});
 activeBar.append(el('span',{text:'Focus attivo'}),clock,pause,end);
 function mount(target){shell=target;shell.classList.add('reader-shell');shell.prepend(activeBar);if(focusOnly){const heading=shell.querySelector(':scope > h2');if(heading)heading.after(root);else shell.prepend(root)}else shell.prepend(root);document.body.append(overlay);overlay.hidden=true;activeBar.hidden=true;update()}
 function destroy(){if(paletteDialog?.open)paletteDialog.close();paletteDialog?.remove();stopTimer();overlay.remove()}
 update();return {mount,destroy,setTheme,adjustSize:setSize,openLightPalette,openFocus:openDialog};
}
