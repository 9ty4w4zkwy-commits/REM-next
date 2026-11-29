import fs from 'node:fs';
import assert from 'node:assert/strict';
import {segmentRange} from '../src/episode-segments.js';
import {groupedEpisodeUnits} from '../src/ovidio-episode-groups.js';
const path='content/books/catalog.json';
const raw=fs.readFileSync(path,'utf8');
const data=JSON.parse(raw);
const book=data.books.find(b=>b.id==='metamorfosi-ovidio');
const plan=JSON.parse(fs.readFileSync('docs/ovidio-episode-resegmentation.json','utf8'));
if(book.episodeGroupingVersion===2)throw Error('Already activated; no changes made');
const old=book.seasons.flatMap(s=>s.episodes);
assert.equal(old.length,134);
const oldById=new Map(old.map(e=>[e.id,e]));
const chapterById=new Map(book.chapters.map(c=>[c.id,c]));
const root='content/books/metamorfosi-ovidio/';
const inputs=new Map();
for(const c of book.chapters){
 const content=fs.readFileSync(root+c.file,'utf8').replace(/^\uFEFF/,'');
 const map=JSON.parse(fs.readFileSync(root+c.file.replace(/\.txt$/,'.words.json'),'utf8'));
 assert.ok(map.words.length>0&&map.parts.length>0&&map.partDurations.length===map.parts.length,c.id);
 inputs.set(c.id,{content,map});
}
const oldRanges=new Map();
for(const e of old){
 const {content,map}=inputs.get(e.chapterId);
 const {start,end}=Number.isSafeInteger(e.start)&&Number.isSafeInteger(e.end)?e:segmentRange(content,e.part||0,e.parts||1);
 assert.ok(start>=0&&end>start&&end<=content.length,e.id);
 const words=map.words.filter(w=>w.offset>=start&&w.offset<end);
 assert.ok(words.length,e.id);
 const seconds=words.at(-1).end-words[0].start;
 assert.ok(Math.abs(seconds-e.durationSeconds)<.02,e.id+' old duration mismatch');
 oldRanges.set(e.id,{id:e.id,chapterId:e.chapterId,start,end});
}
const used=[];
const updatedSeasons=plan.seasons.map(s=>{
 const original=book.seasons.find(x=>x.number===s.number);
 assert.deepEqual(s.episodes.flatMap(e=>e.sourceEpisodes),original.episodes.map(e=>e.id),'Season order changed');
 return {number:s.number,title:original.title,episodes:s.episodes.map(g=>{
  const segments=[];
  for(const id of g.sourceEpisodes){
   const o=oldRanges.get(id);assert.ok(o,id);used.push(id);
   const last=segments.at(-1);
   if(last?.chapterId===o.chapterId){
    assert.equal(last.end,o.start,'Non-contiguous chapter offsets '+id);
    last.end=o.end;last.sourceEpisodeIds.push(id);
   }else segments.push({id:g.id+'-p'+(segments.length+1),chapterId:o.chapterId,start:o.start,end:o.end,sourceEpisodeIds:[id]});
  }
  for(const segment of segments){
   const {map}=inputs.get(segment.chapterId);
   const w=map.words.filter(w=>w.offset>=segment.start&&w.offset<segment.end);
   assert.ok(w.length,segment.id);
   segment.audioStart=w[0].start;segment.audioEnd=w.at(-1).end;
   segment.durationSeconds=Math.round((segment.audioEnd-segment.audioStart)*100)/100;
   assert.ok(segment.durationSeconds>0,segment.id);
  }
  for(let i=1;i<segments.length;i++){
   const a=segments[i-1],b=segments[i];
   const ca=inputs.get(a.chapterId),cb=inputs.get(b.chapterId);
   assert.equal(a.end,ca.content.length,'Cross-chapter end not complete');
   assert.equal(b.start,0,'Cross-chapter start not complete');
   assert.deepEqual(ca.map.parts,cb.map.parts,'Cross-chapter recording mismatch');
   assert.deepEqual(ca.map.partDurations,cb.map.partDurations,'Cross-chapter part timing mismatch');
   assert.ok(b.audioStart>=a.audioEnd-.5,'Audio boundary overlap');
  }
  const durationSeconds=Math.round(segments.reduce((n,x)=>n+x.durationSeconds,0)*100)/100;
  assert.ok(durationSeconds>=180,g.title+' below 180 seconds');
  const first=oldById.get(g.sourceEpisodes[0]);
  const title=g.title==='La prigioniera dai cento occhi'?'Argo, il guardiano dai cento occhi':g.title;
  let recap=g.recap;
  if(title==='Il lutto delle Eliadi e di Cigno')recap='Climene e le Eliadi piangono Fetonte sulla sua tomba. Le sorelle si trasformano in alberi e le loro lacrime diventano ambra. Anche Cigno, legato a Fetonte da un profondo affetto, abbandona il proprio regno e si trasforma in un uccello dalle piume bianche, trovando rifugio nelle acque. Febo è sconvolto dalla perdita del figlio.';
  if(title==='Cadmo e il drago di Marte')recap='Cadmo cerca invano Europa e segue la giovenca indicata dall’oracolo di Apollo fino al luogo destinato alla nuova città. Il drago di Marte uccide i suoi compagni; Cadmo lo affronta e lo sconfigge. Dai denti del drago nascono guerrieri che si combattono fra loro. I superstiti aiutano Cadmo a fondare la città.';
  if(title==='Mercurio, Batto ed Erse')recap='Mercurio sottrae una mandria e compra il silenzio di Batto, ma poi lo mette alla prova sotto mentite spoglie. Quando Batto rivela il nascondiglio, il dio lo trasforma in pietra. Ad Atene Mercurio si innamora di Erse e chiede aiuto ad Aglauro, che pretende oro. Minerva, ricordando la disobbedienza di Aglauro, si dirige verso l’Invidia.';
  assert.ok(first.preview&&recap&&title,g.id);
  return {id:g.id,chapterId:segments[0].chapterId,title,preview:first.preview,recap,durationSeconds,minutes:Math.round(durationSeconds/60),segments};
 })};
});
assert.deepEqual(used,old.map(e=>e.id));
assert.equal(new Set(used).size,134);
book.seasons=updatedSeasons;book.episodeGroupingVersion=2;
const groups=book.seasons.flatMap(s=>s.episodes);
assert.equal(groups.length,47);
const units=groupedEpisodeUnits(book);
for(const c of book.chapters){
 const spans=units.filter(u=>u.chapterId===c.id);
 let offset=0;
 for(const u of spans){assert.equal(u.start,offset,c.id+' gap');offset=u.end;}
 assert.equal(offset,inputs.get(c.id).content.length,c.id+' truncated');
}
fs.writeFileSync(path,JSON.stringify(data,null,2)+'\n');
const main='src/main.js';
let js=fs.readFileSync(main,'utf8');
function replace(a,b){
 assert.equal(js.split(a).length,2,'Unexpected main.js source: '+a.slice(0,100));
 js=js.replace(a,b);
}
replace("import {loadOvidioEpisode} from './ovidio-episodes.js?v=2';","import {loadOvidioEpisode} from './ovidio-episodes.js?v=2';\nimport {isGroupedOvidio,groupedEpisodeUnits,groupedCompletion,setGroupedCompletion,migrateGroupedProgress,groupedPreviousRecap} from './ovidio-episode-groups.js?v=2';");
replace("import {createOvidioAudio} from './ovidio-audio.js?v=podcast-reader-20261126';","import {createOvidioAudio} from './ovidio-audio.js?v=grouped-episodes-v2';");
replace("try{return JSON.parse(getSetting(completionKey(id,episodic),'{}'))||{}}catch{return {}}","try{const data=JSON.parse(getSetting(completionKey(id,episodic),'{}'))||{};const book=findBook(id);return episodic&&isGroupedOvidio(book)?groupedCompletion(book,data):data}catch{return {}}");
replace(" const data=completedUnits(id,episodic);\n if(done)data[unitId]=true;else delete data[unitId];"," let data=completedUnits(id,episodic);\n const book=findBook(id);\n if(episodic&&isGroupedOvidio(book))data=setGroupedCompletion(book,data,unitId,done);\n else if(done)data[unitId]=true;else delete data[unitId];");
replace("label.textContent=done?'Completato':'Segna come completato';","label.textContent=unit.segmentCount>1?(done?'Parte completata':'Segna parte completata'):(done?'Completato':'Segna come completato');");
replace("const allEpisodes=book=>storySeasons(book).flatMap(season=>season.episodes.map((ep,i)=>({...ep,season:season.number,number:i+1})));","const allEpisodes=book=>isGroupedOvidio(book)?groupedEpisodeUnits(book):storySeasons(book).flatMap(season=>season.episodes.map((ep,i)=>({...ep,season:season.number,number:i+1})));");
replace("const episodeLabel=ep=>'S'+ep.season+'E'+ep.number;","const episodeLabel=ep=>'S'+ep.season+'E'+ep.number+(ep.segmentCount>1?' · Parte '+(ep.segmentIndex+1)+'/'+ep.segmentCount:'');");
replace("const episodeForChapter=(book,id)=>allEpisodes(book).find(ep=>ep.chapterId===id)||allEpisodes(book)[0];","const episodeForChapter=(book,id)=>{const units=allEpisodes(book);const point=isGroupedOvidio(book)?getPhrase(book.id):null;return (point?.chapter===id?units.find(ep=>ep.chapterId===id&&point.offset>=ep.start&&point.offset<ep.end):null)||units.find(ep=>ep.chapterId===id)||units[0]};");
replace(" if(Number.isSafeInteger(ep.seconds))saveSetting('episode-season:'+id,ep.season);"," if(Number.isSafeInteger(ep.seconds)||ep.groupId)saveSetting('episode-season:'+id,ep.season);");
replace(" const versionKey='micro-episodes-migrated:'+id;"," if(isGroupedOvidio(book)){\n  const key='ovidio-grouped-episodes-migrated:v2';if(getSetting(key,'')==='1')return;\n  const result=migrateGroupedProgress(book,completedUnits(id,true),getSetting('episode-current:'+id,''),getPhrase(id));\n  saveSetting(completionKey(id,true),JSON.stringify(result.completed));if(result.episode)rememberEpisode(id,result.episode);\n  saveSetting(key,'1');return;\n }\n const versionKey='micro-episodes-migrated:'+id;");
replace("const low=Math.max(0,Math.round(duration)-1);return low+'–'+(low+2)+' min';","const low=Math.max(ep.segments?3:0,Math.round(duration)-1);return low+'–'+(low+2)+' min';");
replace("function episodeRecap(book,episode){\n","function episodeRecap(book,episode){\n if(isGroupedOvidio(book))return groupedPreviousRecap(book,episode);\n");
replace("const key='recap-skipped:'+book.id+':'+episode.id;","const key='recap-skipped:'+book.id+':'+(episode.groupId||episode.id);");
replace("const isCurrent=current?.id===ep.id&&(saved||getSetting('episode-current:'+id,''));","const isCurrent=(current?.groupId||current?.id)===ep.id&&(saved||getSetting('episode-current:'+id,''));");
replace("saveSetting('reading-path:'+id,'episodes');rememberEpisode(id,item);saveProgress(id,chapter?.id||item.chapterId);saveSetting('format:'+id,mode);reader(id,chapter?.id,mode,Number.isSafeInteger(item.start)?item.start:null,true,item.id)","saveSetting('reading-path:'+id,'episodes');const target=isGroupedOvidio(book)?allEpisodes(book).find(u=>u.groupId===item.id):item;rememberEpisode(id,target);saveProgress(id,target.chapterId||chapter?.id);saveSetting('format:'+id,mode);reader(id,target.chapterId||chapter?.id,mode,Number.isSafeInteger(target.start)?target.start:null,true,target.id)");
replace("reader(id,nextChapter,targetMode,id==='metamorfosi-ovidio'?0:offset,inEpisode,inEpisode?target.id:null);","reader(id,nextChapter,targetMode,id==='metamorfosi-ovidio'&&!isGroupedOvidio(book)?0:offset,inEpisode,inEpisode?target.id:null);");
replace("const nextChapter=inEpisode?target.chapterId:target.id;\n   const offset=inEpisode?target.start??0:0;","const nextChapter=inEpisode?target.chapterId:target.id;\n   if(isGroupedOvidio(book)&&activeAudioPlayer){activeAudioPlayer.stopAudio?.();activeAudioPlayer=null}\n   const offset=inEpisode?target.start??0:0;");
replace("await createOvidioAudio({chapter,content,segmentStart:segment?.start||0,segmentEnd:segment?.end||null,onPosition:offset=>{saveProgress(id,chapter.id);if(offset>=0&&offset<content.length)savePhrase(id,chapter.id,content.slice(Math.max(0,offset-(segment?.start||0)),Math.max(0,offset-(segment?.start||0))+90).trim(),offset)},onNext:finishAudio})","await createOvidioAudio({chapter,content,segmentStart:segment?.start||0,segmentEnd:segment?.end||null,seekOffset,onPosition:offset=>{saveProgress(id,chapter.id);const local=offset-(segment?.start||0);if(local>=0&&local<content.length)savePhrase(id,chapter.id,content.slice(local,local+90).trim(),offset)},onNext:finishAudio})");
fs.writeFileSync(main,js);
const player='src/ovidio-audio.js';
let audio=fs.readFileSync(player,'utf8');
function audioReplace(a,b){assert.equal(audio.split(a).length,2,'Unexpected Ovidio audio source');audio=audio.replace(a,b)}
audioReplace('segmentEnd=null,onPosition,onNext','segmentEnd=null,seekOffset=null,onPosition,onNext');
audioReplace("const selectedWord=fromEbook?words.find(w=>w.offset>=sync.offset)||words[words.length-1]:null;","const inside=offset=>Number.isSafeInteger(offset)&&offset>=segmentStart&&(!isSegment||offset<segmentEnd);\n  const targetOffset=inside(seekOffset)?seekOffset:fromEbook&&inside(sync.offset)?sync.offset:isSegment&&sync?.source==='audio'&&sync.chapter===chapter.id&&inside(sync.offset)?sync.offset:null;\n  const selectedWord=targetOffset!==null?words.find(w=>w.offset>=targetOffset)||words[words.length-1]:null;");
audioReplace("if(!disposed&&currentPart>=0){const time=absolute();","if(!disposed&&currentPart>=0&&player.readyState>=1){const time=absolute();");
fs.writeFileSync(player,audio);
const index='index.html';let html=fs.readFileSync(index,'utf8');assert.equal((html.match(/\.\/src\/main\.js\?v=[^"]+/g)||[]).length,1);html=html.replace(/\.\/src\/main\.js\?v=[^"]+/,'./src/main.js?v=ovidio-grouped-episodes-v2');fs.writeFileSync(index,html);
console.log(JSON.stringify({groups:groups.length,readerParts:units.length,minSeconds:Math.min(...groups.map(e=>e.durationSeconds)),maxSeconds:Math.max(...groups.map(e=>e.durationSeconds)),counts:book.seasons.map(s=>s.episodes.length),sourceEpisodes:used.length},null,2));
