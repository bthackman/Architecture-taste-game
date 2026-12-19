#!/usr/bin/env node
// 365-day scheduler simulation (no browser). Loads src/library/*.json and the pure app modules
// (util, model, schedule), plays a year with randomly skipped days, and checks the rules:
//   no errors; at most 1 flash and 1 Then & now a day; never the same twist two played days running;
//   flash/revisit never the day's read; pairs are same view type with photo quality within 1.
// Usage: node tools/sim_schedule.js [days=365] [seed=1] [skipRate=0.25]
'use strict';
const fs = require('fs'), path = require('path'), vm = require('vm');
const root = path.join(__dirname, '..');
const days = +(process.argv[2] || 365), seed = String(process.argv[3] || 1), skipRate = +(process.argv[4] || 0.25);

const lib = fs.readdirSync(path.join(root, 'src/library')).filter(f => f.endsWith('.json') && !f.startsWith('_'))
  .map(f => { try { return JSON.parse(fs.readFileSync(path.join(root, 'src/library', f), 'utf8')); } catch (e) { return null; } })
  .filter(p => p && p.views && p.views.length && p.views.some(v => v.hero) && p.ax);
const IMG = {}; lib.forEach(p => p.views.forEach(v => { IMG[v.vid] = 'img/' + v.vid + '.jpg'; }));
const ctx = { console, Math, Date, JSON, Object, Array, String, Number, Uint8Array, crypto: globalThis.crypto, require };
vm.createContext(ctx);
for (const f of ['util.js', 'model.js', 'schedule.js']) vm.runInContext(fs.readFileSync(path.join(root, 'src/app', f), 'utf8'), ctx, { filename: f });
const DC = ctx.DC;
const L = DC.indexLibrary(lib, IMG, null);

const r = DC.rng('sim|' + seed);
const events = []; let n = 0;
const ev = (day, k, o) => { const e = Object.assign({ id: 'e' + (n++), t: day + 'T12:' + String(n % 60).padStart(2, '0') + ':00.000Z', day, k }, o); events.push(e); return e; };
const fails = []; const stats = { played: 0, flashes: 0, flash7: 0, flash60: 0, flashAlt: 0, thennow: 0, pairs: 0, reads: 0, rereads: 0, ca: 0, twists: {}, drawings: 0, readPids: new Set() };
let lastTwist = null, lastPlayed = null;
let day = '2027-01-04';
for (let i = 0; i < days; i++, day = DC.addDays(day, 1)) {
  if (r() < skipRate) continue;
  let plan;
  try { plan = DC.plan(day, events, L); } catch (e) { fails.push(day + ': plan threw ' + e.stack); continue; }
  stats.played++;
  if (!plan.read) { fails.push(day + ': no read'); continue; }
  const rp = L.byId[plan.read.pid];
  if (plan.twist === lastTwist) fails.push(`${day}: same twist as last played day (${plan.twist}, last ${lastPlayed})`);
  if (plan.flash && plan.flash.pid === plan.read.pid) fails.push(day + ': flash is the day\'s read');
  if (plan.thennow && (plan.thennow.pid === plan.read.pid || (plan.flash && plan.thennow.pid === plan.flash.pid))) fails.push(day + ': Then & now clashes');
  if (plan.pair) {
    const va = L.view[plan.pair.a], vb = L.view[plan.pair.b];
    if (!va || !vb) fails.push(day + ': pair view missing');
    else {
      if (va.type !== vb.type) fails.push(`${day}: pair types differ (${va.type}/${vb.type})`);
      if (Math.abs((va.photoQ || 2) - (vb.photoQ || 2)) > 1) fails.push(day + ': pair photoQ differs by more than 1');
      if (L.pidOf[va.vid] === L.pidOf[vb.vid]) fails.push(day + ': pair is one building');
    }
  }
  lastTwist = plan.twist; lastPlayed = day;
  stats.twists[plan.twist] = (stats.twists[plan.twist] || 0) + 1;
  if (plan.kind === 'drawing') stats.drawings++;
  if (stats.readPids.has(rp.id)) stats.rereads++; else stats.reads++;
  stats.readPids.add(rp.id); if (rp.region === 'canada') stats.ca++;
  // simulate answers
  const p = Math.round(r() * 6) - 3, known = r() < 0.15;
  ev(day, 'pulse', { view: plan.read.view, pid: rp.id, p, ctx: 'blind', lat: 1 + r() * 4, known });
  ev(day, 'pulse', { view: plan.read.view, pid: rp.id, p: Math.max(-3, Math.min(3, p + Math.round(r() * 2 - 1))), ctx: 'still' });
  const lenses = Object.keys(DC.LENSES).filter(() => r() < 0.25).slice(0, 3);
  ev(day, 'why', { view: plan.read.view, pid: rp.id, lenses, terms: [], text: r() < 0.5 ? 'the light along the wall' : '', cantSay: r() < 0.1 });
  ev(day, 'twist', { twist: plan.twist });
  const dec = DC.DECADES[Math.floor(r() * DC.DECADES.length)][0];
  ev(day, 'place', { view: plan.read.view, pid: rp.id, decade: dec, region: 'canada', errYears: DC.placeErr(rp.year, dec), regionHit: rp.region === 'canada', known });
  ev(day, 'reveal', { pid: rp.id, view: plan.read.view });
  ev(day, 'pulse', { view: plan.read.view, pid: rp.id, p: Math.max(-3, Math.min(3, p + 1)), ctx: 'reveal' });
  if (plan.thennow) { stats.thennow++; ev(day, 'pulse', { view: plan.thennow.view, pid: plan.thennow.pid, p: 1, ctx: 'revisit' }); ev(day, 'revisit', { view: plan.thennow.view, pid: plan.thennow.pid, interval: plan.thennow.interval, change: 'same' }); }
  if (plan.flash) {
    stats.flashes++; stats['flash' + plan.flash.interval]++; if (plan.flash.alt) stats.flashAlt++;
    ev(day, 'pulse', { view: plan.flash.view, pid: plan.flash.pid, p: 0, ctx: 'flash', orig: plan.flash.orig, interval: plan.flash.interval });
  }
  if (plan.pair) { stats.pairs++; const pick = Math.round(r() * 4) - 2; ev(day, 'pair', { a: plan.pair.a, b: plan.pair.b, pick, win: pick < 0 ? plan.pair.a : pick > 0 ? plan.pair.b : null, margin: Math.abs(pick), cls: plan.pair.cls }); }
  ev(day, 'day', { complete: true });
  // per-day caps (structural, but count what was actually logged)
  const today = events.filter(e => e.day === day);
  if (today.filter(e => e.ctx === 'flash').length > 1) fails.push(day + ': more than one flash');
  if (today.filter(e => e.k === 'revisit').length > 1) fails.push(day + ': more than one Then & now');
}
let m; try { m = DC.model(events, L); DC.statementDraft(m, L); DC.tomorrowLine(day, events, L); } catch (e) { fails.push('model threw ' + e.stack); }
const out = {
  library: lib.length, days, skipRate, played: stats.played, newReads: stats.reads, reReads: stats.rereads,
  canadianShareOfReads: +(stats.ca / Math.max(1, stats.played)).toFixed(2), flashes: stats.flashes, flash7: stats.flash7, flash60: stats.flash60,
  flash60AltView: stats.flashAlt, thenNow: stats.thennow, pairs: stats.pairs, drawings: stats.drawings, twists: stats.twists, events: events.length, failures: fails.length,
};
console.log(JSON.stringify(out, null, 1));
if (fails.length) { console.log(fails.slice(0, 20).join('\n')); process.exit(1); }
