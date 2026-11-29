import fs from 'node:fs';
import assert from 'node:assert/strict';
import {segmentRange} from '../src/episode-segments.js';
const path='content/books/catalog.json';
const data=JSON.parse(fs.readFileSync(path,'utf8'));
const book=data.books.find(b=>b.id==='metamorfosi-ovidio');
assert.equal(book.seasons.flatMap(s=>s.episodes).length,134);
const root='content/books/metamorfosi-ovidio/';
const previous=[];
const short=[];
for(const season of book.seasons){
 const old=season.episodes, next=[];
 for(const chapter of book.chapters){
  const eps=old.filter(e=>e.chapterId===chapter.id);
  if(!eps.length)continue;
  const content=fs.readFileSync(root+chapter.file,'utf8').replace(/^\uFEFF/,'');
  const map=JSON.parse(fs.readFileSync(root+chapter.file.replace(/\.txt$/,'.words.json'),'utf8'));
  const ranges=eps.map(e=>({...e,...segmentRange(content,e.part||0,e.parts||1)}));
  let cursor=0;
  for(const e of ranges){assert.equal(e.start,cursor);assert.ok(e.end>e.start);cursor=e.end;previous.push({id:e.id,chapterId:e.chapterId,start:e.start,end:e.end})}
  assert.equal(cursor,content.length);
  const duration=(start,end)=>{
   const w=map.words.filter(w=>w.offset>=start&&w.offset<end);
   assert.ok(w.length);
   return Math.round((w.at(-1).end-w[0].start)*100)/100;
  };
  const full=duration(0,content.length);
  // Only existing narrative boundaries; no arbitrary cut inside a scene.
  const partitions=[];
  function choose(i,groups){
   if(i===ranges.length){partitions.push(groups);return}
   for(let j=i+1;j<=ranges.length;j++){
    const start=ranges[i].start,end=ranges[j-1].end,seconds=duration(start,end);
    if(seconds>=180||i===0&&j===ranges.length)choose(j,[...groups,{i,j,start,end,seconds}]);
   }
  }
  choose(0,[]);
  const score=g=>g.reduce((n,x)=>n+Math.abs(x.seconds-300)+Math.max(0,x.seconds-480)*3,0);
  const groups=partitions.sort((a,b)=>score(a)-score(b)||a.length-b.length)[0];
  assert.ok(groups?.length);
  for(const [k,g] of groups.entries()){
   const source=ranges.slice(g.i,g.j);
   let title=groups.length===1?chapter.title.split(' — ').at(-1):source[0].title;
   if(chapter.id==='libro-01-capitolo-06'&&source.length>1)title='L’enigma della grande madre e la nuova umanità';
   if(chapter.id==='libro-01-capitolo-08'&&source.length>1)title=g.i===0?'Le frecce di Cupido e la fuga di Dafne':'La fuga e la preghiera di Dafne';
   if(chapter.id==='libro-01-capitolo-09'&&title==='La prigioniera dai cento occhi')title='Argo, il guardiano dai cento occhi';
   const e={id:'ovidio-v3-'+chapter.id+'-p'+(k+1),chapterId:chapter.id,start:g.start,end:g.end,part:k,parts:groups.length,title,preview:source[0].preview,recap:source.map(e=>e.recap).join(' '),seconds:g.seconds,durationSeconds:g.seconds,minutes:Math.max(1,Math.round(g.seconds/60))};
   assert.ok(e.title&&e.preview&&e.recap);
   if(g.seconds<180){assert.equal(groups.length,1);assert.equal(g.start,0);assert.equal(g.end,content.length);short.push({title,seconds:g.seconds})}
   next.push(e);
  }
  assert.equal(groups[0].start,0);assert.equal(groups.at(-1).end,content.length);
  console.log(chapter.id,full,groups.map(g=>g.seconds));
 }
 season.episodes=next;
}
book.previousEpisodes=previous;
const all=book.seasons.flatMap(s=>s.episodes);
assert.equal(previous.length,134);
assert.equal(new Set(all.map(e=>e.id)).size,all.length);
assert.equal(new Set(all.map(e=>e.chapterId)).size,45);
fs.writeFileSync(path,JSON.stringify(data,null,2)+'\n');
const main='src/main.js';let js=fs.readFileSync(main,'utf8');
function replace(a,b){assert.equal(js.split(a).length,2,a);js=js.replace(a,b)}
replace("const versionKey='micro-episodes-migrated:'+id;","const versionKey=(id==='metamorfosi-ovidio'?'ovidio-chapter-episodes-v3:':'micro-episodes-migrated:')+id;");
replace("const parts=units.slice(Math.max(0,index-2),index).filter(ep=>ep.preview&&ep.recap)","const parts=units.slice(index-1,index).filter(ep=>ep.preview&&ep.recap)");
replace("const low=Math.max(0,Math.round(duration)-1);return low+'–'+(low+2)+' min';","if(duration<3&&ep.id?.startsWith('ovidio-v3-'))return duration<2?'1–3 min':'2–4 min';const low=Math.max(ep.id?.startsWith('ovidio-v3-')?3:0,Math.round(duration)-1);return low+'–'+(low+2)+' min';");
replace("import {createOvidioAudio} from './ovidio-audio.js?v=podcast-reader-20261126';","import {createOvidioAudio} from './ovidio-audio.js?v=chapter-episodes-v3';");
replace("await createOvidioAudio({chapter,content,segmentStart:segment?.start||0,segmentEnd:segment?.end||null,onPosition:offset=>{saveProgress(id,chapter.id);if(offset>=0&&offset<content.length)savePhrase(id,chapter.id,content.slice(Math.max(0,offset-(segment?.start||0)),Math.max(0,offset-(segment?.start||0))+90).trim(),offset)},onNext:finishAudio})","await createOvidioAudio({chapter,content,segmentStart:segment?.start||0,segmentEnd:segment?.end||null,seekOffset,onPosition:offset=>{saveProgress(id,chapter.id);const local=offset-(segment?.start||0);if(local>=0&&local<content.length)savePhrase(id,chapter.id,content.slice(local,local+90).trim(),offset)},onNext:finishAudio})");
replace("reader(id,nextChapter,targetMode,id==='metamorfosi-ovidio'?0:offset,inEpisode,inEpisode?target.id:null);","reader(id,nextChapter,targetMode,offset,inEpisode,inEpisode?target.id:null);");
fs.writeFileSync(main,js);
const player='src/ovidio-audio.js';let audio=fs.readFileSync(player,'utf8');
assert.ok(audio.includes('segmentEnd=null,onPosition,onNext'));audio=audio.replace('segmentEnd=null,onPosition,onNext','segmentEnd=null,seekOffset=null,onPosition,onNext');
const old="const selectedWord=fromEbook?words.find(w=>w.offset>=sync.offset)||words[words.length-1]:null;";
assert.ok(audio.includes(old));
audio=audio.replace(old,"const inside=offset=>Number.isSafeInteger(offset)&&offset>=segmentStart&&(!isSegment||offset<segmentEnd);\n  const targetOffset=inside(seekOffset)?seekOffset:fromEbook&&inside(sync.offset)?sync.offset:isSegment&&sync?.source==='audio'&&sync.chapter===chapter.id&&inside(sync.offset)?sync.offset:null;\n  const selectedWord=targetOffset!==null?words.find(w=>w.offset>=targetOffset)||words[words.length-1]:null;");
fs.writeFileSync(player,audio);
const index='index.html';let html=fs.readFileSync(index,'utf8');html=html.replace(/\.\/src\/main\.js\?v=[^"]+/,'./src/main.js?v=ovidio-chapter-episodes-v3');fs.writeFileSync(index,html);
console.log(JSON.stringify({total:all.length,counts:book.seasons.map(s=>s.episodes.length),short,max:Math.max(...all.map(e=>e.seconds)),crossChapter:0},null,2));
