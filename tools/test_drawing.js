// Weekly drawing: decisions, brief matching, the nudge, the return, the six-week check and import.
'use strict';
const fs = require('fs'), path = require('path'), vm = require('vm'), assert = require('node:assert/strict');
const root = path.join(__dirname, '..'), read = f => fs.readFileSync(path.join(root, f), 'utf8');
const lib = fs.readdirSync(path.join(root, 'src/library')).filter(f => f.endsWith('.json') && !f.startsWith('_')).map(f => JSON.parse(read('src/library/' + f)));
const IMG = {}; lib.forEach(p => p.views.forEach(v => { IMG[v.vid] = 'img/' + v.vid + '.jpg'; }));
const ls = {};
const ctx = { console, setTimeout, clearTimeout, crypto: globalThis.crypto, require, IMG, BUILD: {}, BRIEFS: JSON.parse(read('src/briefs.json')),
  localStorage: { setItem(k, v) { ls[k] = v; }, getItem(k) { return k in ls ? ls[k] : null; }, removeItem(k) { delete ls[k]; } }, window: { scrollTo() {} }, document: { querySelector() { return null; } } };
vm.createContext(ctx);
const run = f => vm.runInContext(read('src/app/' + f + '.js'), ctx, { filename: f });
['util', 'store', 'model', 'schedule', 'ui'].forEach(run);
const DC = ctx.DC, L = DC.indexLibrary(lib, IMG, null);
DC.act = {}; DC.T = { study: {}, notebook: {} }; DC.render = () => {}; let toast = null; DC.toast = m => { toast = m; };
['studio', 'dialogue', 'drawing'].forEach(run);
DC.idbDel = () => Promise.resolve();
const at = day => { ctx.window.__DC_NOW = day + 'T10:00:00'; };
const model = () => { DC.M = DC.model(DC.store.events, L); };
at('2027-01-04'); DC.load(); model();                       // a Monday
const plain = x => JSON.parse(JSON.stringify(x));

// the week and the nudge
assert.equal(DC.weekStart('2027-01-04'), '2027-01-04');
assert.equal(DC.weekStart('2027-01-10'), '2027-01-04');
assert.equal(DC.weekStart('2027-01-11'), '2027-01-11');
const play = day => { at(day); DC.log('day', { complete: true }); };
play('2027-01-04'); play('2027-01-05'); assert.equal(DC.drawNudge('2027-01-05'), null);
play('2027-01-05'); assert.equal(DC.drawNudge('2027-01-05'), null, 'the same day twice is one session');
play('2027-01-07'); assert.equal(DC.drawNudge('2027-01-07').type, 'draw');
assert.ok(DC.drawNudgeHtml('2027-01-07').includes('Not this week'));
DC.act.drawskip('2027-01-04'); assert.equal(DC.drawNudge('2027-01-08'), null); assert.equal(DC.drawNudgeHtml('2027-01-08'), '');
play('2027-01-11'); play('2027-01-12'); assert.equal(DC.drawNudge('2027-01-12'), null, 'counting starts again on Monday');
play('2027-01-13'); assert.equal(DC.drawNudge('2027-01-13').type, 'draw');
console.log('PASS weeks, third session, one skip per week');

// decisions: nothing met, then his own words first
assert.equal(DC.drawDecisions('2027-01-13').length, 0);
const [a, b] = L.live.filter(p => DC.subMoves(p));
const meet = (p, why, day) => { at(day); const w = DC.log('why', { pid: p.id, view: p.hero.vid, lenses: why.lenses || [], text: why.text || '', pins: why.pins || [] }); DC.log('reveal', { pid: p.id, view: p.hero.vid }); model(); return w; };
const w1 = meet(a, { text: 'The stair catches the light', lenses: ['light'] }, '2027-01-12');
meet(b, { pins: [{ lens: 'form', vid: b.hero.vid, x: .5, y: .5 }] }, '2027-01-13');
const pr = DC.log('principle', { pid: a.id, whyId: w1.id, application: 'Light the turn of the stair' });
let c = DC.drawDecisions('2027-01-13');
assert.deepEqual(plain(c.slice(0, 3).map(x => x.from)), ['pin', 'why', 'principle']);
assert.ok(c.some(x => x.from === 'move'));
assert.ok(c.every(x => !x.pid || DC.M.revealed[x.pid]), 'only buildings met by name');
assert.ok(DC.drawDecisions('2027-03-01').length, 'older buildings stand in when nothing was met this week');
// briefs
assert.equal(DC.matchBriefs(['light'], 's')[0].lenses[0], 'light');
assert.ok(DC.matchBriefs([], 's', { level: 2, not: 'bus-shelter' }).every(x => x.level === 2 && x.id !== 'bus-shelter'));
const lenses = new Set(DC.BRIEFS.flatMap(x => x.lenses)); assert.equal(lenses.size, 8, 'every lens has a brief');
console.log('PASS decisions and brief matching');

// save, put away, return
DC.act.drawopen('new'); let d = DC.store.meta.drawDraft;
DC.act.dwsave(); assert.ok(/strongest/.test(toast)); DC.act.dwbest('2'); DC.act.dwsave(); assert.ok(/costs/.test(toast));
DC.load(); model(); d = DC.store.meta.drawDraft; assert.equal(d.strongest, 2, 'the draft survives a reload');
d.photos = ['draw:' + d.did + ':abc']; d.cost = 'A smaller hall'; DC.act.dwsave();
const e = DC.drawings()[0]; assert.equal(e.did, d.did); assert.equal(DC.store.meta.drawDraft, undefined);
assert.equal(DC.drawNudge('2027-01-13'), null, 'no nudge once the week has a drawing');
assert.notEqual(DC.matchBriefs([], 'x')[0].id, e.brief.id, 'a used brief goes to the back');
assert.notEqual(DC.drawDecisions('2027-01-13')[0].text, e.decision.text, 'a used decision goes to the back');
assert.equal(DC.drawsDue('2027-02-09').length, 0); assert.equal(DC.drawsDue('2027-02-10').length, 1);
at('2027-02-10'); assert.equal(DC.drawNudge('2027-02-10').type, 'back');
DC.store.meta.backDraft = { did: e.did, works: '', cost: '', redraw: '' }; toast = null; DC.act.dwcompare(e.did); assert.ok(toast);
DC.store.meta.backDraft.works = 'The turn'; DC.act.dwcompare(e.did); assert.equal(DC.drawBack(e.did).works, 'The turn'); assert.equal(DC.drawsDue('2027-03-10').length, 0);
DC.T.study.pr = { application: 'Light every turn', limit: 'Deep plans', test: '' }; DC.act.dwprinsave(e.did);
const np = DC.ev('principle').slice(-1)[0]; assert.equal(np.drawing, e.did);
DC.act.dwredraw(e.did); assert.equal(DC.store.meta.drawDraft.prev, e.did); assert.equal(DC.store.meta.drawDraft.brief.id, e.brief.id); DC.act.dwdiscardyes();
console.log('PASS save, 28 days, blind answers, principle and redraw');

// six-week check
const piece = (side, kind, day, text) => { at(day); DC.act.ckopen(side + ':' + kind); const x = DC.store.meta.checkDraft; assert.equal(x.piece, kind); x.text = text; DC.act.cksave(); return DC.ev('check').slice(-1)[0]; };
assert.equal(DC.checkState('2027-02-10').phase, 'none');
const seen0 = JSON.stringify([DC.M.seen, DC.M.revealed]);
const c1 = piece('before', 'critique', '2027-02-10', 'First critique'); assert.equal(DC.checkState('2027-02-10').phase, 'before');
assert.ok(!DC.M.revealed[c1.pid] && !L.view[c1.view].hero, 'an unmet building, never its opening photo');
const s1 = piece('before', 'sketch', '2027-02-12', '');
model(); assert.equal(JSON.stringify([DC.M.seen, DC.M.revealed]), seen0, 'the check marks nothing as seen');
let s = DC.checkState('2027-03-25'); assert.equal(s.phase, 'during'); assert.equal(s.due, '2027-03-26');
const decide = (text, src) => { DC.T.study = { draw: 'decide', dec: text, src }; DC.act.dwdecide(); };
at('2027-02-20'); decide('Moved the door', 'p:' + pr.id); decide('Lower sill', 'b:' + a.id); decide('No idea why', '');
s = DC.checkState('2027-03-26'); assert.equal(s.phase, 'after'); assert.equal(s.decisions.length, 3); assert.equal(s.traced, 2);
const c2 = piece('after', 'critique', '2027-03-26', 'Second critique'), s2 = piece('after', 'sketch', '2027-03-27', '');
assert.notEqual(c1.pid, c2.pid); assert.notEqual(s1.brief.id, s2.brief.id);
const level = id => DC.BRIEFS.find(x => x.id === id).level; assert.equal(level(s1.brief.id), level(s2.brief.id));
s = DC.checkState('2027-03-27'); assert.equal(s.phase, 'compare');
const X = DC.pairOrder(s.cid, 'critique')[0];
DC.store.meta.checkMark = { cid: s.cid, critique: 'X', critiqueWhy: 'Clearer', sketch: 'same' }; DC.act.ckmark();
s = DC.checkState('2027-03-28'); assert.equal(s.phase, 'done'); assert.equal(s.mark.critique, X);
let orders = new Set(); for (let i = 0; i < 40; i++) orders.add(DC.pairOrder('id' + i, 'sketch')[0]); assert.equal(orders.size, 2, 'the order is shuffled');
const R = (n, x, y) => DC.checkReading(n, { critique: x, sketch: y });
assert.equal(R(3, 'after', 'same'), 'keep'); assert.equal(R(5, 'after', 'before'), 'adjust'); assert.equal(R(2, 'after', 'after'), 'adjust');
assert.equal(R(1, 'after', 'after'), 'draw'); assert.equal(R(0, 'same', 'same'), 'draw');
console.log('PASS six-week check and its reading');

// import: whole, once, and nothing malformed
const out = DC.exportText(), n = DC.store.events.length; DC.store = DC.emptyStore(); DC.reindex();
let m = DC.importText(out); assert.equal(m.added, n); assert.equal(m.bad, 0); m = DC.importText(out); assert.equal(m.added, 0);
const bad = [{ ...e, strongest: 4 }, { ...e, photos: ['x'] }, { ...e, brief: { id: 'x' } }, { ...e, decision: null }, { ...e, did: '<b>' }, { ...c1, side: 'x' }, { ...c1, pid: 3 }, { ...s1, photos: null },
  { ...DC.ev('checkmark')[0], sketch: 'X' }, { ...DC.ev('decision')[0], text: ' ' }, { ...DC.ev('drawing-back')[0], works: 1 }];
bad.forEach((x, i) => assert.equal(DC.cleanEvent(x), null, 'bad event ' + i));
const cid = DC.checkState('2027-03-28').cid; DC.log('checkstop', { cid }); assert.equal(DC.checkState('2027-03-28').phase, 'none');
DC.log('drawing-del', { did: e.did }); assert.equal(DC.drawings().length, 0); assert.equal(DC.drawPhotoKeys().length, 0);
const ab = DC.lib.byId.applebyblue, mvs = DC.subMoveData(ab);
mvs.forEach(x => assert.equal(DC.decisionView({ from: 'move', pid: ab.id, text: x.text }), x.vid || ab.hero.vid, 'a move comes with the photo that shows it'));
assert.equal(DC.decisionView({ from: 'consequence', pid: ab.id, text: 'x' }), ab.hero.vid);
console.log('PASS validation, double import, stop and delete');
