import test from 'node:test';
import assert from 'node:assert/strict';
import {groupedEpisodeUnits,groupedCompletion,setGroupedCompletion,migrateGroupedProgress,groupedPreviousRecap} from '../src/ovidio-episode-groups.js';
const book={id:'metamorfosi-ovidio',episodeGroupingVersion:2,seasons:[{number:1,episodes:[
 {id:'g1',title:'First',recap:'first recap',segments:[{id:'g1-p1',chapterId:'a',start:0,end:10,sourceEpisodeIds:['old1','old2']},{id:'g1-p2',chapterId:'b',start:0,end:5,sourceEpisodeIds:['old3']}]},
 {id:'g2',title:'Second',recap:'second recap',segments:[{id:'g2-p1',chapterId:'b',start:5,end:20,sourceEpisodeIds:['old4']}]}
]}]};
test('grouped parts retain original chapter offsets and episode number',()=>{
 const u=groupedEpisodeUnits(book);assert.deepEqual(u.map(x=>[x.chapterId,x.start,x.end,x.number]),[['a',0,10,1],['b',0,5,1],['b',5,20,2]]);
});
test('completion requires all parts, manual group toggle covers all parts',()=>{
 let state=setGroupedCompletion(book,{},'g1-p1',true);assert.equal(state.g1,undefined);
 state=setGroupedCompletion(book,state,'g1-p2',true);assert.equal(state.g1,true);
 state=setGroupedCompletion(book,state,'g1',false);assert.equal(state['g1-p1'],undefined);assert.equal(state.g1,undefined);
 state=setGroupedCompletion(book,state,'g1',true);assert.equal(state['g1-p2'],true);assert.equal(state.g1,true);
});
test('legacy migration preserves old partial completion and original bookmark',()=>{
 const out=migrateGroupedProgress(book,{old1:true,old2:true},'old3',{chapter:'b',offset:3});
 assert.equal(out.completed['g1-p1'],true);assert.equal(out.completed.g1,undefined);assert.equal(out.episode.id,'g1-p2');
 assert.equal(groupedCompletion(book,{...out.completed,'g1-p2':true}).g1,true);
});
test('recap refers only to the previous public episode, never the active group',()=>{
 const u=groupedEpisodeUnits(book);assert.equal(groupedPreviousRecap(book,u[1]),null);assert.deepEqual(groupedPreviousRecap(book,u[2]),[{title:'First',text:'first recap'}]);
});
