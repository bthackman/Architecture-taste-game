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
DC.T.notebook={};
DC.toast=msg=>{throw Error(msg)};
for(const file of ['store','ui','studio','dialogue'])vm.runInContext(fs.readFileSync(path.join(root,'src/app',file+'.js'),'utf8'),ctx);
DC.load();
const projects=L.live.slice(0,4);
function visit(i){
  let p=projects[i],sid='test'+i;
  for(const [tag,k,text] of [['why','why','Opening '+i],['reveal','reveal','']]){
    DC.log(k,{id:sid+'-'+tag,sid,pid:p.id,view:p.hero.vid,text});
  }
  DC.M=DC.model(DC.store.events,L);
  assert.ok(DC.dialogueButton(null,sid).includes('Continue the critique'));
  DC.act.openCrit(sid+'-reveal');
  const s=DC.principlesHtml(DC.T.notebook);
  assert.ok(s.includes('Opening '+i));
  assert.ok(s.includes('Copy brief'));
}
function write(k,v){DC.dialogueInput({dataset:{in:k},value:v})}
function show(){return DC.principlesHtml(DC.T.notebook)}
DC.openingIdeas=[{id:'example',day:'2026-12-21',application:'Frame a view'}];
DC.act.adoptIdea('0');DC.act.adoptIdea('0');
assert.equal(DC.ev('principle').length,1);
DC.act.principle('example');assert.ok(show().includes('Working principle'));DC.act.cancelprinciple();
visit(0);write('critAnswer','<angled door>');DC.act.critStep('1');DC.load();
assert.ok(show().includes('Keep the wall'));assert.ok(show().includes('&lt;angled door&gt;'));
DC.act.critStep('4');write('critIdea','Test the threshold');write('critTest','Sketch two options');
DC.act.saveCrit();assert.ok(show().includes('Critique saved'));DC.act.leaveCrit();
let baseIdea=DC.ev('principle').slice(-1)[0];
assert.ok(DC.evidenceHtml(baseIdea).includes('0 projects tested'));
visit(1);DC.act.critStep('4');DC.act.critRef(baseIdea.id);DC.act.critVerdict('supports');
write('critTest','Framed arrival works');DC.act.saveCrit();DC.act.leaveCrit();
DC.act.principle(baseIdea.id);DC.T.notebook.draft.application='Keep routes legible';DC.act.saveprinciple();
let next=DC.ev('principle').slice(-1)[0];
assert.ok(DC.evidenceHtml(next).includes('Supports 1'));
assert.equal(DC.activePrinciples().length,2);
visit(2);DC.act.critStep('4');DC.act.critRef(next.id);DC.act.critVerdict('challenges');
write('critTest','Breaks wayfinding');DC.act.saveCrit();DC.act.leaveCrit();
let data=DC.exportText();DC.store=DC.emptyStore();DC.reindex();DC.importText(data);DC.importText(data);
assert.equal(DC.ev('critique').length,3);
for(const phrase of ['2 projects tested','Supports 1','Challenges 1','Breaks wayfinding','Framed arrival works'])assert.ok(show().includes(phrase),phrase);
assert.equal(DC.cleanEvent({...DC.ev('critique')[0],turns:[{}]}),null);
assert.equal(DC.ev('day').length,0);
assert.equal(DC.ev('pulse').length,0);
console.log('PASS dialogue, resume, version history, evidence counts, seed deduplication, export and restore');
const reveal=DC.ix.byId['test2-reveal'];
const entry=DC.obsidianEntry(reveal);
assert.ok(entry.startsWith('### '+reveal.day+' · '+projects[2].name));
assert.ok(entry.includes('Breaks wayfinding')&&entry.includes('Challenges')&&entry.includes('Opening 2'));
assert.ok(!entry.includes('Opening 1')&&!entry.includes('Framed arrival works'));
assert.ok(DC.obsidianPrompt(reveal).includes('Copy for Obsidian'));
assert.equal(DC.obsidianEntry(undefined),'');
DC.act.openCrit(reveal.id);
assert.ok(show().includes('Copy for Obsidian'));
console.log('PASS Obsidian entry date, project, reflection, verdict and encounter isolation');
