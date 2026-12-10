import test from 'node:test';
import assert from 'node:assert/strict';
import {episodeAudioBoundary} from '../src/audio-word-timeline.js';
const t={duration:15,words:[{offset:0,start:1,end:2},{offset:6,start:3,end:4},{offset:12,start:6,end:7}]};
test('adjacent episode windows share a mapped pause',()=>{assert.equal(episodeAudioBoundary(t,6),2.5);assert.equal(episodeAudioBoundary(t,10),5)});
test('recording edges and explicit chapter bounds',()=>{assert.equal(episodeAudioBoundary(t,0),0);assert.equal(episodeAudioBoundary(t,20),15);assert.equal(episodeAudioBoundary(t,0,{start:.5,end:8}),.5);assert.equal(episodeAudioBoundary(t,20,{start:.5,end:8}),8)});
test('overlapping anchors do not fabricate silence',()=>{assert.equal(episodeAudioBoundary({duration:5,words:[{offset:0,start:1,end:3},{offset:5,start:2,end:4}]},5),2)});
