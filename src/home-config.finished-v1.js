// Home layout: reorder, enable or disable sections without editing the renderer.
// A section with no books shows an honest empty state until content is assigned.
export const HOME_SECTIONS=[
 {id:'recommended',title:'Scelti per te ✦',empty:'I suggerimenti personalizzati arriveranno presto.'},
 {id:'continue',title:'Continua a leggere',empty:'Qui trovi i libri che hai iniziato e non hai ancora terminato.'},
 {id:'free',title:'Storie gratis',subtitle:'Da scoprire',empty:'Stiamo preparando i primi contenuti gratuiti.'},
 {id:'premium',title:'Storie Premium',subtitle:'Da non perdere',empty:'I contenuti Premium non sono ancora disponibili.'},
 {id:'new',title:'Novità su REM',empty:'Qui troverai le nuove uscite.'}
];
export function booksForHomeSection(id,books,getProgress,getReadingPath=()=>'',getEpisode=()=>null,isFinished=()=>false){
 switch(id){
  case 'recommended': return books.filter(b=>b.homeSections?.includes('recommended'));
  case 'continue': return books.filter(b=>b.availability!=='preview'&&!isFinished(b.id)&&Boolean(getProgress(b.id)));
  case 'free': return books.filter(b=>b.access==='free');
  case 'premium': return books.filter(b=>b.access==='premium');
  case 'new': return books.filter(b=>b.homeSections?.includes('new'));
  default:return [];
 }
}
