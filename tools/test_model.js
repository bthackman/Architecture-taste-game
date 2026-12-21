'use strict';
const fs = require('fs'), path = require('path'), vm = require('vm');
const root=path.join(__dirname,'..');

const lib = fs.readdirSync(path.join(root, 'src/library')).filter(f => f.endsWith('.json') && !f.startsWith('_'))
  .map(f => { try { return JSON.parse(fs.readFileSync(path.join(root, 'src/library', f), 'utf8')); } catch (e) { return null; } })
  .filter(p => p && p.views && p.views.length && p.views.some(v => v.hero) && p.ax);
const IMG = {}; lib.forEach(p => p.views.forEach(v => { IMG[v.vid] = 'img/' + v.vid + '.jpg'; }));
const ctx = { console, Math, Date, JSON, Object, Array, String, Number, Uint8Array, crypto: globalThis.crypto, require };
vm.createContext(ctx);
for (const f of ['util.js', 'model.js', 'schedule.js']) vm.runInContext(fs.readFileSync(path.join(root, 'src/app', f), 'utf8'), ctx, { filename: f });
const DC = ctx.DC;
const L = DC.indexLibrary(lib, IMG, null);
try { DC.elevIndex(JSON.parse(fs.readFileSync(path.join(root, 'src/elevations.json'), 'utf8'))); } catch (e) { DC.elevIndex(null); }
DC.findPhotos = {};
const assert = require('node:assert/strict');
const pid = lib[0].id, view = L.byId[pid].hero.vid;
function read(sid, id, ratings) {
  return ratings.map((p,i)=>({sid,id:sid+'-'+i,pid:id,day:'2026-12-21',k:'pulse',ctx:['blind','still','reveal'][i],p,view:L.byId[id].hero.vid}));
}
for(const value of [-2,0]){
  const history=lib.slice(0,15).flatMap((p,i)=>read('test'+i,p.id,[value,value+(i===0?1:0),value]));
  const draft=DC.statementDraft(DC.model(history,L),L);
  assert(!/Buildings that hold|usually helps|I lean/.test(draft),draft);
  assert.match(draft,/14 held/);
}
const history=[...read('one',pid,[-2,1,1]), ...read('two',pid,[0,2,3]),...read('unfinished',pid,[0])];
const m=es=>DC.model(es,L);
assert.equal(m(history).independence.all,0.5);
assert.equal(m(history).slow.length,2);
assert.equal(m(history.map(e=>({...e,sid:undefined}))).independence.nAll,0);
assert.equal(m([{k:'pair',a:view,b:L.byId[lib[1].id].hero.vid}]).exposure.n,2);
const repeats=[false,true,undefined].map(alt=>({k:'pulse',view,pid,p:0,ctx:'flash',orig:0,alt}));
assert.equal(m(repeats).consistency.n,1);
assert.equal(m(repeats).consistency.changedView,1);
assert.equal(DC.placeErr(L.byId.stboniface.phases[0].year,1900),0);
assert.equal(DC.placeErr(L.byId.stboniface.phases[1].year,1970),0);
console.log('Model regression checks passed');
const pair=[{id:'a',pid:'x',lenses:['space'],text:'Airy'}, {id:'b',pid:'y',lenses:['space'],text:'Too big'}];
const sample={score:{x:1,y:-1},revealed:{x:true,y:true},whys:pair};
assert.equal(DC.exceptionPair(sample).length,2);
sample.revealed.y=false;
assert.equal(DC.exceptionPair(sample),null);
const project=[{k:'find',fid:'abcd',project:true,day:'2026-01-01'}];
DC.findPhotos.abcd=1;
assert.equal(DC.findDue('2026-03-31',project,m(project)),null);
assert.equal(DC.findDue('2026-04-01',project,m(project)).fid,'abcd');
assert.equal(m([{k:'exposure',a:view,b:L.byId[lib[1].id].hero.vid}]).pairs.length,0);
console.log('Studio evidence, exposure and 90-day review checks passed');
