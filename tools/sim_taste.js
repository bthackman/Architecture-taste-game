#!/usr/bin/env node
// How often is a simulated player told they lean somewhere, and is it true?
// Each player does the taste sort, then plays about 3 days in 4 for 180 days with the real library and
// the real scheduler (studio picks on). Players carry a mood that shifts a whole sitting (sd 1 step)
// and tap noise on every answer (sd 1.2 steps), because the same photo rated twice does move.
//   No taste on the axes: must be told a lean at most 5% of the time at every checkpoint.
//   One clear taste (each end of each axis): how often it is found, and how often it is told wrong.
// Cases run in parallel processes, about a minute and a half on four cores. Players with a taste run a
// fifth as many. Usage: node tools/sim_taste.js [players=60]
'use strict';
const fs = require('fs'), path = require('path'), vm = require('vm'), os = require('os');
const root = path.join(__dirname, '..');
const CHECKS = [0, 30, 90, 180], START = '2027-01-04', PLAY = 0.75, MOOD = 1, TAP = 1.2, EVERY = 10;

function load() {
  const lib = fs.readdirSync(path.join(root, 'src/library')).filter(f => f.endsWith('.json') && !f.startsWith('_'))
    .map(f => JSON.parse(fs.readFileSync(path.join(root, 'src/library', f), 'utf8')))
    .filter(p => p.views && p.views.some(v => v.hero) && p.ax);
  const IMG = {}; lib.forEach(p => p.views.forEach(v => { IMG[v.vid] = 'img/' + v.vid + '.jpg'; }));
  const ctx = { console, Math, Date, JSON, Object, Array, String, Number, Uint8Array, crypto: globalThis.crypto, require };
  vm.createContext(ctx);
  for (const f of ['util.js', 'model.js', 'schedule.js']) vm.runInContext(fs.readFileSync(path.join(root, 'src/app', f), 'utf8'), ctx, { filename: f });
  const DC = ctx.DC, L = DC.indexLibrary(lib, IMG, null);
  DC.elevIndex(null); DC.findPhotos = {};
  return { DC, L };
}

// taste(p, g) -> steps above or below the player's usual rating; own: sd of liking particular buildings.
const flat = () => 0;
const NULLS = [
  ['no taste at all', { own: 0 }], ['no taste at all, generous', { own: 0, base: 1.2 }],
  ['likes particular buildings', { own: 1 }], ['likes particular buildings, generous', { own: 1, base: 1.2 }],
  ['likes houses', { own: 0.7, taste: p => /hous/.test(p.type) ? 1.5 : 0 }],
  ['likes Canadian work', { own: 0.7, taste: p => p.region === 'canada' ? 1.5 : 0 }],
  ['likes new work', { own: 0.7, taste: p => p.year >= 2000 ? 1.5 : 0 }],
  ['likes places of worship', { own: 0.7, taste: p => p.type === 'sacred' ? 1.5 : 0 }],
  ['likes interiors', { own: 0.7, view: v => v.type === 'interior' ? 1.5 : 0 }],
];
const NAMES = [['light', 'massive'], ['restrained', 'expressive'], ['geometric', 'organic'], ['intimate', 'monumental'], ['machined', 'handmade']];
const TASTES = []; for (let i = 0; i < 5; i++) for (const s of [-1, 1]) TASTES.push(['likes ' + NAMES[i][s > 0 ? 1 : 0], { own: 0.7, base: s > 0 ? 0 : 0.8, axis: i, dir: s, taste: p => 0.8 * s * p.ax[i] }]);

function player(DC, L, c, seed, days, onCheck) {
  const r = DC.rng('taste|' + seed), g = () => Math.sqrt(-2 * Math.log(1 - r())) * Math.cos(2 * Math.PI * r());
  const like = {}; L.all.forEach(p => { like[p.id] = (c.taste || flat)(p) + (c.own || 0) * g(); });
  const ofView = vid => like[L.pidOf[vid]] + (c.view ? c.view(L.view[vid]) : 0);
  const events = []; let n = 0, mood = 0, day = START;
  const ev = (k, o) => events.push(Object.assign({ id: 's' + n, sid: day, t: day + 'T12:00:00.' + String(n++ % 1000).padStart(3, '0') + 'Z', day, k }, o));
  const rate = v => Math.max(-3, Math.min(3, Math.round((c.base || 0) + mood + ofView(v) + TAP * g())));
  const pair = (a, b) => { const d = ofView(a) - ofView(b) + TAP * 1.4 * g(), m = Math.abs(d) < 0.5 ? 0 : Math.abs(d) < 2 ? 1 : 2; ev('pair', { a, b, pick: d > 0 ? -m : m, win: m ? (d > 0 ? a : b) : null, margin: m }); };
  mood = MOOD * g();
  const sp = DC.sortPlan('dev' + seed, L);
  sp.items.forEach(x => ev('pulse', { view: x.view, pid: x.pid, p: rate(x.view), ctx: 'sort' }));
  sp.pairs.forEach(x => pair(x.a, x.b));
  onCheck(0, DC.model(events, L));
  for (let d = 1; d <= days; d++) {
    day = DC.addDays(START, d);
    if (r() < PLAY) {
      const plan = DC.plan(day, events, L, null, true), v = plan.read.view, pid = plan.read.pid, dr = plan.kind === 'drawing';
      mood = MOOD * g();
      if (!dr) { ev('pulse', { view: v, pid, p: rate(v), ctx: 'blind' }); ev('pulse', { view: v, pid, p: rate(v), ctx: 'still' }); }
      ev('twist', { twist: plan.twist });
      ev('reveal', { pid, view: v }); ev('pulse', { view: v, pid, p: rate(v), ctx: dr ? 'drawing-reveal' : 'reveal' });
      if (plan.thennow) { const t = plan.thennow; ev('pulse', { view: t.view, pid: t.pid, p: rate(t.view), ctx: 'revisit' }); ev('revisit', { view: t.view, pid: t.pid, interval: t.interval }); }
      if (plan.flash) { const f = plan.flash; ev('pulse', { view: f.view, pid: f.pid, p: rate(f.view), ctx: 'flash', orig: f.orig, alt: f.alt, interval: f.interval }); }
      if (plan.pair) pair(plan.pair.a, plan.pair.b);
      ev('day', { complete: true });
    }
    if (d % EVERY === 0 || CHECKS.includes(d)) onCheck(d, DC.model(events, L));
  }
  return events;
}

// One case: how many of `players` are told a lean at each checkpoint (told), told the right one
// (right), told the opposite (wrong way), told another axis (other), and told anything at any of the
// ten-day checks up to then (ever).
function runCase(DC, L, c, name, players, days) {
  const at = CHECKS.filter(d => d <= days), z = () => at.map(() => 0);
  const out = { name, players, told: z(), right: z(), wrong: z(), other: z(), ever: z() };
  for (let s = 0; s < players; s++) {
    let ever = false;
    player(DC, L, c, name + '|' + s, days, (d, m) => {
      const cl = m.lean.claimed, q = at.indexOf(d);
      if (cl.length) ever = true;
      if (q < 0) return;
      if (cl.length) out.told[q]++;
      if (ever) out.ever[q]++;
      if (cl.some(a => a.i === c.axis && a.dir === c.dir)) out.right[q]++;
      if (cl.some(a => a.i === c.axis && a.dir === -c.dir)) out.wrong[q]++;
      if (cl.some(a => a.i !== c.axis)) out.other[q]++;
    });
  }
  return out;
}
module.exports = { load, runCase, player, NULLS, TASTES, CHECKS };

if (require.main === module) {
  const all = NULLS.concat(TASTES);
  if (process.argv[2] === '--job') {
    const [q, from, count] = process.argv[3].split(',').map(Number), { DC, L } = load();
    if (process.env.LEAN) Object.assign(DC.LEAN, JSON.parse(process.env.LEAN));
    const o = runCase(DC, L, all[q][1], all[q][0] + (from ? '#' + from : ''), count, 180);
    process.stdout.write(JSON.stringify(Object.assign(o, { q })));
  } else {
    const { execFile } = require('child_process');
    const N = +(process.argv[2] || 60), jobs = [], sum = {}, t0 = Date.now();
    // Players with a taste are only there to show power, so fewer of them will do.
    all.forEach((c, q) => { let left = q < NULLS.length ? N : Math.ceil(N * 0.2), from = 0; while (left > 0) { const k = Math.min(20, left); jobs.push([q, from, k]); from += k; left -= k; } });
    let live = 0; const bad = [];
    const report = () => {
      const pc = (a, n) => a.map(x => String(Math.round(1000 * x / n) / 10).padStart(5)).join(' ');
      console.log(`% of players, at: ${CHECKS.map(d => d ? 'day ' + d : 'after the sort').join(', ')}\n`);
      console.log('NO TASTE ON THE AXES'.padEnd(40) + 'told a lean'.padEnd(27) + 'ever told, checked every ' + EVERY + ' days');
      const tot = { told: [0, 0, 0, 0], ever: [0, 0, 0, 0], n: 0 };
      NULLS.forEach((c, q) => { const o = sum[q]; console.log(c[0].padEnd(40) + pc(o.told, o.players).padEnd(27) + pc(o.ever, o.players)); tot.n += o.players; for (const k of ['told', 'ever']) o[k].forEach((x, i) => { tot[k][i] += x; }); });
      console.log('all of them'.padEnd(40) + pc(tot.told, tot.n).padEnd(27) + pc(tot.ever, tot.n) + '\n');
      console.log('ONE CLEAR TASTE'.padEnd(40) + 'found'.padEnd(27) + 'told the opposite'.padEnd(27) + 'also told another axis');
      TASTES.forEach((c, j) => { const o = sum[NULLS.length + j]; console.log(c[0].padEnd(40) + pc(o.right, o.players).padEnd(27) + pc(o.wrong, o.players).padEnd(27) + pc(o.other, o.players)); });
      // Fail only when a rate is clearly over the bar, not on the luck of a small run.
      NULLS.forEach((c, q) => { const o = sum[q]; o.told.forEach((x, i) => { const n = o.players; if (x / n > 0.05 + 2 * Math.sqrt(0.05 * 0.95 / n)) bad.push(`${c[0]}: ${x} of ${n} told a lean at day ${CHECKS[i]}`); }); });
      tot.told.forEach((x, i) => { if (x / tot.n > 0.05) bad.push(`all no-taste players: ${x} of ${tot.n} told a lean at day ${CHECKS[i]}`); });
      console.log(`\n${Math.round((Date.now() - t0) / 1000)} s. ` + (bad.length ? 'FAIL\n' + bad.join('\n') : 'PASS: at or under the 5% bar.'));
      process.exit(bad.length ? 1 : 0);
    };
    const next = () => {
      if (!jobs.length) { if (!live) report(); return; }
      const j = jobs.shift(); live++;
      execFile(process.execPath, [__filename, '--job', j.join(',')], (e, so) => {
        if (e) { console.error(e.message); process.exit(1); }
        const o = JSON.parse(so), s = sum[o.q] || (sum[o.q] = { players: 0, told: [0, 0, 0, 0], right: [0, 0, 0, 0], wrong: [0, 0, 0, 0], other: [0, 0, 0, 0], ever: [0, 0, 0, 0] });
        s.players += o.players; for (const k of ['told', 'right', 'wrong', 'other', 'ever']) o[k].forEach((x, i) => { s[k][i] += x; });
        live--; next();
      });
    };
    for (let i = 0; i < Math.max(2, os.cpus().length); i++) next();
  }
}
