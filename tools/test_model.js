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

// ---- where he leans. The full measurement is tools/sim_taste.js; this is a small fixed sample of it.
{
  const sim=require('./sim_taste.js');
  const rate=(f,o={})=>L.all.slice(0,40).map((p,i)=>({k:'pulse',id:'r'+i,sid:o.sid||'s',day:'2026-12-21',ctx:'sort',pid:p.id,view:p.hero.vid,p:f(p,i)}));
  const lean=es=>DC.leanFit(DC.leanRows(m(es),L),L);
  const near=(a,b)=>a.forEach((x,i)=>assert(Math.abs(x.y-b[i].y)<1e-9));
  const rows=es=>DC.leanRows(m(es),L);
  const massive=p=>Math.max(-3,Math.min(3,p.ax[0]>0?1:-1)), names=x=>x.claimed.map(a=>a.pole).join();
  // A good mood or a generous scale shifts a whole sitting and changes nothing.
  near(rows(rate(massive)),rows(rate(p=>massive(p)+2)));
  assert.equal(names(lean(rate(()=>3))),'');
  // Low ratings are evidence: someone who only ever leans back still shows which end they mind less.
  assert.equal(names(lean(rate(p=>massive(p)-2))),'Massive');
  // The same pair answered again and again is still two buildings, not many.
  const two=L.all.filter(p=>p.ax[0]===2).slice(0,1).concat(L.all.filter(p=>p.ax[0]===-2).slice(0,1));
  const same=Array.from({length:60},(_,i)=>({k:'pair',id:'q'+i,day:'2026-12-21',a:two[0].hero.vid,b:two[1].hero.vid,pick:-2,win:two[0].hero.vid,margin:2}));
  assert.equal(names(lean(rate((p,i)=>i*7%5-2).concat(same))),'');
  assert.equal(lean(rate(massive).slice(0,19)).enough,false);
  assert.equal(JSON.stringify(lean(rate(massive))),(DC.leanFit.key=null,JSON.stringify(lean(rate(massive)))));
  // Simulated players: no taste on the axes stays at or under 5%; a clear taste is found by day 90.
  const own=sim.load(), nulls=[2,3,4].map(i=>sim.runCase(own.DC,own.L,sim.NULLS[i][1],'t'+i,20,30));
  [0,1].forEach(q=>assert(nulls.reduce((s,o)=>s+o.told[q],0)/60<=0.05,'false leans: '+JSON.stringify(nulls)));
  const found=[1,2,9].map(i=>sim.runCase(own.DC,own.L,sim.TASTES[i][1],'t'+i,4,90));
  assert(found.reduce((s,o)=>s+o.right[2],0)>=10,'missed leans: '+JSON.stringify(found));
  assert.equal(found.reduce((s,o)=>s+o.wrong[2],0),0);
  console.log('Lean checks passed');
}
