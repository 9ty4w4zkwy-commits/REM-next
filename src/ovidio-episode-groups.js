// Ovidio's public narrative episodes can span original chapter boundaries.
// The reader still uses original chapter-local offsets, audio maps and bookmarks.
export function isGroupedOvidio(book){return book?.id==='metamorfosi-ovidio'&&book.episodeGroupingVersion===2}
export function groupedEpisodeUnits(book){
 return book.seasons.flatMap(season=>season.episodes.flatMap((group,i)=>group.segments.map((segment,j)=>({
  ...group,...segment,groupId:group.id,number:i+1,season:season.number,segmentIndex:j,segmentCount:group.segments.length
 }))));
}
export function groupedCompletion(book,completed){
 const next={...completed};
 for(const group of book.seasons.flatMap(s=>s.episodes)){
  if(group.segments.every(s=>next[s.id]===true))next[group.id]=true;
  else delete next[group.id];
 }
 return next;
}
export function setGroupedCompletion(book,completed,id,done){
 const next={...completed};
 const group=book.seasons.flatMap(s=>s.episodes).find(g=>g.id===id);
 for(const key of group?group.segments.map(s=>s.id):[id]){
  if(done)next[key]=true;else delete next[key];
 }
 return groupedCompletion(book,next);
}
export function migrateGroupedProgress(book,completed,savedId,bookmark){
 const units=groupedEpisodeUnits(book);
 const next={...completed};
 for(const unit of units){
  if(unit.sourceEpisodeIds.every(id=>completed[id]===true))next[unit.id]=true;
 }
 let episode=units.find(u=>u.id===savedId)||units.find(u=>u.sourceEpisodeIds.includes(savedId));
 const atBookmark=u=>bookmark?.chapter===u.chapterId&&Number.isSafeInteger(bookmark.offset)&&bookmark.offset>=u.start&&bookmark.offset<u.end;
 if(episode)episode=units.find(u=>u.groupId===episode.groupId&&atBookmark(u))||episode;
 else episode=units.find(atBookmark)||null;
 return {completed:groupedCompletion(book,next),episode};
}
export function groupedPreviousRecap(book,episode){
 const units=book.seasons.flatMap(s=>s.episodes);
 const index=units.findIndex(e=>e.id===(episode.groupId||episode.id));
 if(index<=0)return null;
 const previous=units[index-1];
 return previous.recap?[{title:previous.title,text:previous.recap}]:null;
}
