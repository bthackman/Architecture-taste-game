// Tests src/insights.js against synthetic event logs.
// Usage: node tools/test_insights.js   (exit code 1 on failure)
// Stage 1: first-run taste sort only (30 Pulses, 10 pairs) -> the early-read templates.
// Stage 2: ~90 simulated days on top -> pattern, place, memory and vocab templates.
// Stage 3: an empty log and a tiny log -> no template fires or throws.
// The synthetic player has planted tastes (likes Massive, Handmade, 1945-74; recognises canonical work)
// so the statistical templates have something real to find.
'use strict';
const path = require('path');
const M = require(path.join(__dirname, '..', 'src', 'insights.js'));
const glossary = require(path.join(__dirname, '..', 'src', 'glossary.json'));

let seed = 12345; const R = () => ((seed = (seed * 1103515245 + 12345) % 2147483648) / 2147483648);
const pick = a => a[Math.floor(R() * a.length)];
const clamp = (x, a, b) => Math.max(a, Math.min(b, x));

// ---- synthetic library: 70 precedents, hero + alternate view each ----
const TYPES = ['house', 'library', 'sacred', 'art gallery', 'civic', 'housing'];
const REG = ['canada', 'usa', 'europe', 'asia', 'latam', 'oceania'];
const YEARS = [1650, 1820, 1925, 1955, 1965, 1985, 2005, 2015, 2022];
const lib = {}, precs = [];
for (let i = 0; i < 70; i++) {
  const id = 'p' + i, ax = [0, 1, 2, 3, 4].map(() => Math.floor(R() * 5) - 2), year = pick(YEARS), region = pick(REG);
  const base = { id, name: 'Building ' + i, type: pick(TYPES), year, region, ca: region === 'canada', subregion: region === 'canada' ? pick(['west', 'prairies', 'central']) : null, fame: 1 + Math.floor(R() * 3), ax };
  lib[id] = { ...base, vtype: R() < 0.35 ? 'interior' : 'exterior' };
  lib[id + '_2'] = { ...base, vtype: 'exterior' };
  precs.push(id);
}
// planted taste
const taste = v => clamp(Math.round(0.9 * v.ax[0] + 0.5 * v.ax[4] + (v.year >= 1945 && v.year < 1975 ? 1 : 0) + (v.fame === 3 ? 0.4 : 0) + (R() - 0.5) * 1.6), -3, 3);

// ---- event factory ----
let seq = 0; const events = [];
const id8 = () => 'd7k2-' + (seq++).toString(36) + Math.random().toString(36).slice(2, 10);
function ev(day, k, payload, hh = 12) { const e = { id: id8(), t: `${day}T${String(hh).padStart(2, '0')}:${String(seq % 60).padStart(2, '0')}:00Z`, day, k, ...payload }; events.push(e); return e; }
const dayOf = n => new Date(Date.UTC(2027, 0, 1) + n * 864e5).toISOString().slice(0, 10);

// ---- stage 1: taste sort ----
const sortViews = precs.slice(0, 30);
for (const v of sortViews) { const p = taste(lib[v]); ev(dayOf(0), 'pulse', { view: v, p, ctx: 'sort', ms: Math.abs(p) >= 2 ? 900 + R() * 800 : 1800 + R() * 1500, knew: lib[v].fame === 3 && R() < 0.3 }); }
for (let i = 0; i < 10; i++) {
  const a = sortViews[i * 2], b = sortViews[i * 2 + 1], ta = taste(lib[a]), tb = taste(lib[b]);
  ev(dayOf(0), 'pair', { a, b, win: ta === tb ? null : ta > tb ? 'a' : 'b', margin: ta === tb ? 0 : Math.abs(ta - tb) >= 2 ? 2 : 1, cls: 'sort', q: 'moves' });
}

const fails = [];
function run(label, evs, today, expectSome) {
  const ctx = M.buildInsightCtx({ events: evs, lib, glossary, today });
  const evIds = new Set(evs.map(e => e.id));
  console.log(`\n=== ${label}: ${evs.length} events, ${ctx.reads.length} reads ===`);
  let fired = 0;
  for (const t of M.INSIGHTS) {
    let g;
    try { g = t.guard(ctx); } catch (e) { fails.push(`${label} ${t.id} guard threw ${e.message}`); continue; }
    if (!g) { console.log(`  -  ${t.id} (${t.kind}): guard false`); continue; }
    fired++;
    let text, why;
    try { text = t.text(ctx); why = t.why(ctx); } catch (e) { fails.push(`${label} ${t.id} text/why threw ${e.message}`); continue; }
    if (typeof text !== 'string' || /NaN|undefined|null|Infinity|\[object/.test(text)) fails.push(`${label} ${t.id} bad text: ${text}`);
    if (/good job|well done|great|excellent|you should|wrong/i.test(text)) fails.push(`${label} ${t.id} verdict-like wording: ${text}`);
    if (/than not of the time|housings|infrastructures/i.test(text)) fails.push(`${label} ${t.id} wording bug: ${text}`);
    if (!Array.isArray(why) || !why.length || why.some(i => !evIds.has(i))) fails.push(`${label} ${t.id} why ids missing or unknown`);
    console.log(`  +  ${t.id} (${t.kind}) [${why.length} ev]\n     ${text}`);
  }
  const list = M.runInsights(ctx, { exclude: ['early-range'] });
  if (list.some(x => x.id === 'early-range')) fails.push(`${label} exclude ignored`);
  console.log(`  fired ${fired} of ${M.INSIGHTS.length}; runInsights returned ${list.length}`);
  for (const [kind, min] of Object.entries(expectSome)) {
    const n = list.filter(x => x.kind === kind).length + (kind === 'early' && fired && !list.some(x => x.id === 'early-range') ? 0 : 0);
    if (n < min) fails.push(`${label}: expected >= ${min} "${kind}" insights, got ${n}`);
  }
  return ctx;
}

run('stage 1 (taste sort only)', events, dayOf(0), { early: 6 });

// ---- stage 2: ~90 days of play ----
const T = glossary.pairs;
const termsByLens = {}; T.forEach(g => (termsByLens[g.lens] = termsByLens[g.lens] || []).push(g));
const LENSES = ['form', 'order', 'space', 'light', 'tectonics', 'site', 'use', 'atmos'];
const firstPulse = {};
let next = 30; const pairLog = [];
for (let d = 1; d <= 90; d++) {
  const day = dayOf(d);
  const v = precs[next++ % precs.length];
  if (firstPulse[v] != null && next < precs.length) continue;
  const tv = taste(lib[v]), p0 = clamp(tv + (R() < 0.3 ? -1 : 0), -3, 3), knew = lib[v].fame === 3 && R() < 0.4;
  ev(day, 'pulse', { view: v, p: p0, ctx: 'first', ms: 800 + R() * 2500, knew });
  const blind = ev(day, 'pulse', { view: v, p: tv, ctx: 'blind' });
  firstPulse[v] = { p: tv, day: d };
  // why: lenses biased toward tectonics when leaning in, terms chosen from the lens's pairs
  if (R() < 0.08) ev(day, 'why', { view: v, lenses: [], terms: [], text: '', cantSay: true });
  else {
    const ls = [tv > 0 && R() < 0.7 ? 'tectonics' : pick(LENSES), pick(LENSES)].filter((x, i, a) => a.indexOf(x) === i);
    const g = (termsByLens[ls[0]] || [])[Math.floor(R() * 3)];
    const terms = g ? [lib[v].ax[0] >= 1 ? g.a.id : pick([g.a.id, g.b.id])] : [];
    const text = pick(['', '', 'clean lines and a heavy base', 'the raking light on board-formed concrete', 'clean and simple, a nice courtyard', 'compression then release at the stair', 'nice patina, the joints are expressed']);
    ev(day, 'why', { view: v, lenses: ls, terms, text });
  }
  const yr = lib[v].year, guess = Math.floor((yr + (R() - 0.3) * 40) / 10) * 10;
  ev(day, 'place', { view: v, decade: guess, region: R() < 0.5 ? lib[v].region : 'europe', errYears: Math.abs(guess + 5 - yr), regionHit: R() < 0.5 });
  ev(day, 'pulse', { view: v, p: clamp(tv + (lib[v].fame === 3 ? 1 : 0) + (R() < 0.2 ? -1 : 0), -3, 3), ctx: 'reveal' });
  // flash at ~day 7 on the same view, at ~day 60 on the alternate view
  for (const [w, f] of Object.entries(firstPulse)) {
    if (d - f.day === 7) ev(day, 'pulse', { view: w, p: clamp(f.p + (R() < 0.6 ? 0 : pick([-1, 1, -2])), -3, 3), ctx: 'flash' });
    if (d - f.day === 60) ev(day, 'pulse', { view: w + '_2', p: clamp(f.p - 1, -3, 3), ctx: 'flash' });
    if (d - f.day === 21) ev(day, 'pulse', { view: w, p: clamp(f.p + pick([0, 0, -1]), -3, 3), ctx: 'revisit' });
  }
  // a pair a day, with a repeat of an old pair every 5th day
  let a, b;
  if (d % 5 === 0 && pairLog.length > 3) { [b, a] = pick(pairLog); }
  else { a = pick(precs); b = pick(precs); if (a === b) continue; pairLog.push([a, b]); }
  const ta = taste(lib[a]), tb = taste(lib[b]);
  ev(day, 'pair', { a, b, win: ta === tb ? null : ta > tb ? 'a' : 'b', margin: ta === tb ? 0 : 1, cls: 'near', q: 'moves' });
}
run('stage 2 (sort + 90 days)', events, dayOf(90), { early: 4, pattern: 4, place: 3, memory: 3, vocab: 3 });

// ---- stage 3: empty and tiny logs ----
run('stage 3a (empty)', [], dayOf(0), {});
run('stage 3b (3 events)', events.slice(0, 3), dayOf(0), {});
const tiny = M.buildInsightCtx({ events: events.slice(0, 3), lib, glossary, today: dayOf(0) });
if (M.runInsights(tiny).length) fails.push('tiny log fired insights');


// ---- stage 4: targeted logs for templates the planted player doesn't trigger ----
{
  const evs = [], mk = (day, k, payload) => { const e = { id: 'x-' + evs.length + 'abcdefgh', t: day + 'T12:00:' + String(evs.length % 60).padStart(2, '0') + 'Z', day, k, ...payload }; evs.push(e); return e; };
  const flatTaste = [0, 1, -1, 0, 1, -1, 0, 0, 1, -1];
  precs.slice(0, 30).forEach((v, i) => {
    const day = dayOf(i);
    mk(day, 'pulse', { view: v, p: flatTaste[i % 10], ctx: 'blind' });                                   // no axis signal -> early-axis-none
    mk(day, 'why', { view: v, lenses: ['light'], terms: [], text: '' });                                 // Light, no Light terms -> vocab-quiet-lens
    const y = lib[v].year; mk(day, 'place', { view: v, decade: 1960, region: 'europe', errYears: Math.abs(1965 - y), regionHit: false }); // old work missed most
    if (i < 10) mk(dayOf(i + 7), 'pulse', { view: v, p: flatTaste[i % 10] - 1, ctx: 'flash' });          // repeats run cooler
  });
  const want = ['early-axis-none', 'vocab-quiet-lens', 'place-era-miss', 'memory-flash-direction'];
  const ctx = M.buildInsightCtx({ events: evs, lib, glossary, today: dayOf(40) });
  console.log('\n=== stage 4 (targeted) ===');
  for (const id of want) {
    const t = M.INSIGHTS.find(x => x.id === id);
    if (!t.guard(ctx)) { fails.push('stage 4: ' + id + ' did not fire'); continue; }
    const text = t.text(ctx); console.log(`  +  ${id}\n     ${text}`);
    if (/NaN|undefined|null/.test(text)) fails.push('stage 4 bad text ' + id);
  }
}

// ---- stage 5: regressions from the build review (wording, small n, chance baselines) ----
{
  // a library that is half Canadian, like the real one
  const lib2 = {}, ids = [];
  for (let i = 0; i < 40; i++) {
    const id = 'q' + i, region = i % 2 ? 'canada' : ['usa', 'europe', 'asia', 'latam'][i % 4 === 0 ? 0 : (i / 2) % 4 | 0];
    lib2[id] = { id, name: 'B' + i, type: i % 3 ? 'housing' : 'library', year: 1950 + i, region, ca: region === 'canada', fame: 2, ax: [0, 0, 0, 0, 0], vtype: i < 20 ? 'interior' : 'exterior' };
    ids.push(id);
  }
  const evs = [], mk = (day, k, payload) => { const e = { id: 'r-' + evs.length + 'abcdefgh', t: day + 'T12:00:' + String(evs.length % 60).padStart(2, '0') + 'Z', day, k, ...payload }; evs.push(e); return e; };
  // 12 reads: 6 interiors averaging -0.33, 6 exteriors averaging +0.83 (a gap of over a step, but n is tiny)
  const ps = [-2, 1, -1, 0, 1, -1, 2, -1, 1, 2, -1, 2];
  const views = ids.slice(0, 6).concat(ids.slice(20, 26));
  views.forEach((v, i) => {
    mk(dayOf(i), 'pulse', { view: v, p: ps[i], ctx: 'blind' });
    // always answering Canada: right on exactly the Canadian half
    mk(dayOf(i), 'place', { view: v, decade: 1960, region: 'canada', errYears: 5, regionHit: lib2[v].region === 'canada' });
  });
  // pairs at exactly chance: 4 of 8 pick the higher-Pulsed building
  for (let i = 0; i < 8; i++) {
    const a = views[i], b = views[(i + 6) % 12];
    if (ps[i] === ps[(i + 6) % 12]) continue;
    const hi = ps[i] > ps[(i + 6) % 12] ? a : b, lo = hi === a ? b : a;
    mk(dayOf(20), 'pair', { a, b, win: i % 2 ? (hi === a ? 'a' : 'b') : (lo === a ? 'a' : 'b'), margin: 1, q: 'moves' });
  }
  const ctx = M.buildInsightCtx({ events: evs, lib: lib2, glossary, today: dayOf(30) });
  console.log('\n=== stage 5 (review regressions) ===');
  const say = id => { const t = M.INSIGHTS.find(x => x.id === id); const g = t.guard(ctx) ? t.text(ctx) : null; console.log(`  ${g ? '+' : '-'}  ${id}${g ? '\n     ' + g : ''}`); return g; };
  const io = say('pattern-inside-out');
  if (!io || !/Too early/.test(io)) fails.push('stage 5: inside-out claims "little difference" at n=6 each: ' + io);
  const rr = say('place-region-rate');
  if (!rr) fails.push('stage 5: place-region-rate did not fire');
  else {
    if (!/Always answering Canada/.test(rr)) fails.push('stage 5: region rate lacks the library baseline: ' + rr);
    if (/by luck/.test(rr)) fails.push('stage 5: region rate claims above chance at the baseline: ' + rr);
  }
  const pv = say('early-pair-vs-pulse');
  if (pv && /mostly agree/.test(pv)) fails.push('stage 5: pair-vs-pulse says "mostly agree" at chance: ' + pv);
  for (const t of M.INSIGHTS) { try { if (t.guard(ctx)) { const x = t.text(ctx); if (/than not of the time|housings/.test(x)) fails.push('stage 5 wording: ' + x); } } catch (e) { fails.push('stage 5 threw ' + t.id); } }
}

// glossary sanity
const P = glossary.pairs, tids = P.flatMap(g => [g.a.id, g.b.id]);
if (new Set(tids).size !== tids.length) fails.push('duplicate term ids');
if (P.length < 50) fails.push('too few glossary pairs');

console.log(fails.length ? `\nFAIL (${fails.length}):\n - ` + fails.join('\n - ') : `\nPASS: ${M.INSIGHTS.length} templates, ${P.length} glossary pairs`);
process.exit(fails.length ? 1 : 0);
