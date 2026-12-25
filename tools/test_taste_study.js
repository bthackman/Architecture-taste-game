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
ctx.IMG=IMG;
ctx.localStorage={setItem(k,v){this[k]=v},getItem(k){return this[k]}};
ctx.window={scrollTo(){}};
DC.act={};DC.T={study:{}};DC.render=()=>{};
for(const file of ['store','ui','tasteStudy'])vm.runInContext(fs.readFileSync(path.join(root,'src/app',file+'.js'),'utf8'),ctx);
DC.load();
const app={};
function screen(){
  DC.renderTasteStudy(app,DC.T.study.ts);
  return app.innerHTML;
}
DC.S={phase:'reveal',cur:{text:'Important note'}};
DC.saveSession(DC.S);
const before=JSON.stringify(DC.model([],L));
DC.act.tsStart();
assert.ok(screen().includes('Does it move you'));
const views=DC.store.meta.tasteDraft.views.slice();
assert.equal(views.length,30);
assert.equal(new Set(views.map(v=>L.pidOf[v])).size,30);
assert.ok(views.every(v=>!L.view[v].hero));
for(let i=0;i<30;i++){
  DC.act.tsRate(i%7-3);
  if(i===4){DC.load();DC.act.tsStart();assert.equal(DC.store.meta.tasteDraft.views[0],views[5])}
}
assert.equal(DC.store.meta.tasteDraft.pairs.length,3);
for(let i=0;i<9;i++){
  assert.ok(screen().includes('Discernment'));
  DC.act.tsPick(['A','B','–'][i%3]);
}
assert.ok(screen().includes('Reflection'));
DC.tasteInput({dataset:{v:0},value:'<test>'});
DC.act.tsFinish();
assert.ok(screen().includes('&lt;test&gt;'));
assert.ok(screen().includes('Your choice changed'));
assert.ok(DC.tasteCard().includes('Suggested return'));
DC.load();
assert.equal(DC.ev('tasteStudy').length,1);
assert.equal(JSON.stringify(DC.model(DC.store.events,L)),before);
assert.equal(DC.loadSession().cur.text,'Important note');
DC.act.tsStart();
const next=DC.store.meta.tasteDraft.views;
assert.ok(next.filter(v=>views.includes(v)).length>=6);
while(next.length)DC.act.tsRate(-1);
assert.ok(screen().includes('Reflection'));
DC.act.tsFinish();
assert.ok(screen().includes('Same photos'));
const data=DC.exportText();
DC.store=DC.emptyStore();DC.reindex();DC.importText(data);DC.importText(data);
assert.equal(DC.ev('tasteStudy').length,2);
assert.equal(DC.cleanEvent({...DC.ev('tasteStudy')[0],pairs:[null]}),null);
DC.act.tsStart();
for(let i=0;i<6;i++)DC.act.tsRate(2);
DC.act.tsCompare();
assert.equal(DC.store.meta.tasteDraft.pairs.length,3);
console.log('PASS periodic study, pause, matched photos, comparisons, reflection, backup and daily isolation');
