'use strict';
// Wall sections: geometry (no layers overlapping by accident, everything inside the view), text,
// sources, links to library buildings, tracing helpers, the event check and isolation from the model.
const fs = require('fs'), path = require('path'), vm = require('vm'), assert = require('node:assert/strict');
const root = path.join(__dirname, '..');
const ctx = { console, Math, Date, JSON, Object, Array, String, Number, Uint8Array, isFinite, crypto: globalThis.crypto, require,
  localStorage: { getItem() { return null }, setItem() {}, removeItem() {} } };
vm.createContext(ctx);
for (const f of ['util.js', 'store.js', 'model.js', 'schedule.js']) vm.runInContext(fs.readFileSync(path.join(root, 'src/app', f), 'utf8'), ctx, { filename: f });
vm.runInContext('var esc = DC.esc; DC.act = {};', ctx);
vm.runInContext(fs.readFileSync(path.join(root, 'src/app/walls.js'), 'utf8'), ctx, { filename: 'walls.js' });
const DC = ctx.DC, data = JSON.parse(fs.readFileSync(path.join(root, 'src/walls.json'), 'utf8'));
const lib = fs.readdirSync(path.join(root, 'src/library')).filter(f => f.endsWith('.json') && !f.startsWith('_')).map(f => JSON.parse(fs.readFileSync(path.join(root, 'src/library', f), 'utf8')));
const byId = Object.fromEntries(lib.map(p => [p.id, p]));
let n = 0; const ok = (c, m) => { n++; assert(c, m) };

const inside = (P, x, y) => { let c = false; for (let i = 0, j = P.length - 1; i < P.length; j = i++) { const [a, b] = P[i], [d, e] = P[j]; if ((b > y) !== (e > y) && x < (d - a) * (y - b) / (e - b) + a) c = !c } return c };
const poly = e => e.t === 'p' ? e.pts : [[e.x, e.y], [e.x + e.w, e.y], [e.x + e.w, e.y + e.h], [e.x, e.y + e.h]];
const css = fs.readFileSync(path.join(root, 'src/template.html'), 'utf8');
const words = s => s.trim().split(/\s+/).length;

ok(data.items.length >= 6, 'at least 6 sections');
ok(new Set(data.items.map(s => s.id)).size === data.items.length, 'ids are unique');
ok(new Set(data.items.map(s => s.kind)).size === 4, 'load, water, air and heat are all asked');
for (const s of data.items) {
  const [vx, vy, vw, vh] = s.view, inV = p => p[0] >= vx && p[0] <= vx + vw && p[1] >= vy && p[1] <= vy + vh;
  // shapes: no two layers share an area, unless one is marked "over" (a bracket through insulation, say) or is "beyond"
  const solid = s.els.filter(e => (e.t === 'r' || e.t === 'p') && !e.over && e.m !== 'beyond').map(e => ({ e, P: poly(e) }));
  for (const q of solid) { const X = q.P.map(a => a[0]), Y = q.P.map(a => a[1]); q.b = [Math.min(...X), Math.min(...Y), Math.max(...X), Math.max(...Y)] }
  let bad = null;
  for (let i = 0; i < solid.length && !bad; i++) for (let j = i + 1; j < solid.length && !bad; j++) {
    const a = solid[i], b = solid[j], x0 = Math.max(a.b[0], b.b[0]), x1 = Math.min(a.b[2], b.b[2]), y0 = Math.max(a.b[1], b.b[1]), y1 = Math.min(a.b[3], b.b[3]);
    if (x1 - x0 < .6 || y1 - y0 < .6) continue;
    for (let u = 0; u < 24 && !bad; u++) for (let v = 0; v < 24; v++) { const x = x0 + (u + .5) / 24 * (x1 - x0), y = y0 + (v + .5) / 24 * (y1 - y0); if (inside(a.P, x, y) && inside(b.P, x, y)) { bad = `${a.e.m} over ${b.e.m} at ${x.toFixed()},${y.toFixed()}`; break } }
  }
  ok(!bad, `${s.id}: layers overlap: ${bad}`);
  for (const e of s.els) if (e.m) ok(new RegExp((e.t === 'l' ? '\\.wl-' : '\\.w-') + e.m + '[ ,{]').test(css) || ['fast', 'fire'].includes(e.m), `${s.id}: no style for ${e.m}`);
  for (const k of s.key) ok(inV([k[1], k[2]]) && inV([k[3], k[4]]), `${s.id}: label "${k[0]}" is outside the drawing`);
  for (let i = 0; i < s.key.length; i++) for (let j = i + 1; j < s.key.length; j++) ok(Math.hypot(s.key[i][1] - s.key[j][1], s.key[i][2] - s.key[j][2]) > vw * .046, `${s.id}: labels ${i + 1} and ${j + 1} collide`);
  for (const a of s.answer) for (const p of a.pts) ok(inV(p), `${s.id}: answer path leaves the drawing at ${p}`);
  ok(words(s.why) >= 40 && words(s.why) <= 80, `${s.id}: explanation is ${words(s.why)} words, wants 40 to 80`);
  for (const k of ['q', 'why', 'wrong', 'design', 'assembly', 'title']) { ok(s[k], `${s.id}: ${k}`); ok(!/\u2014/.test(s[k]), `${s.id}: em-dash in ${k}`) }
  ok(s.links.length >= 1 && s.links.length <= 3, `${s.id}: 1 to 3 buildings`);
  for (const q of s.links) ok(byId[q[0]] && byId[q[0]].views.some(v => v.vid === q[1]), `${s.id}: ${q[0]}/${q[1]} is not in the library`);
  ok(s.sources.length && s.sources.every(q => /^https:\/\//.test(q[1])), `${s.id}: sources`);
}
// drawing
DC.wallIndex(data);
for (const s of data.items) { const svg = DC.wallSvg(s, { answer: true, key: true, trace: [[[.1, .1], [.5, .5]]] }); ok(!/NaN|undefined/.test(svg), `${s.id}: bad number in the drawing`); ok(/w-you/.test(svg) && /w-ans/.test(svg), `${s.id}: trace and answer drawn`); const plain = DC.wallSvg(s, {}); ok(!/w-num|w-ans|w-fault|w-zone/.test(plain), `${s.id}: labels and answer hidden until asked`) }
// tracing
const long = Array.from({ length: 900 }, (_, i) => [i / 900, Math.abs(Math.sin(i / 40))]), thin = DC.wallThin(long);
ok(thin.length <= DC.WALL_MAX_PTS && thin.length > 10, 'traces are thinned'); ok(thin[0][0] === 0 && thin[thin.length - 1][0] > .97, 'a thinned trace keeps its ends');
// events
const ev = o => Object.assign({ id: 'w1', t: '2026-01-02T12:00:00.000Z', day: '2026-01-02', k: 'wall', section: 'sill', text: '', trace: [[[.1, .2], [.3, .4]]] }, o);
ok(DC.cleanEvent(ev({})), 'a good event is kept');
ok(DC.cleanEvent(ev({ trace: undefined, text: 'down the cavity' })), 'text alone is enough');
ok(!DC.cleanEvent(ev({ section: 7 })) && !DC.cleanEvent(ev({ section: '<b>' })), 'bad section id');
ok(!DC.cleanEvent(ev({ text: 5 })) && !DC.cleanEvent(ev({ trace: [], text: ' ' })), 'bad text, empty event');
const mix = DC.cleanEvent(ev({ trace: [[[.1, .2], [.3, .4]], [[2, 0], [0, 0]], 'x'] })); ok(mix && mix.trace.length === 1, 'bad strokes are dropped');
// the taste model does not see them
const IMG = {}; lib.forEach(p => p.views.forEach(v => { IMG[v.vid] = 'x' })); const L = DC.indexLibrary(lib, IMG, null);
const strip = m => JSON.stringify(m); ok(strip(DC.model([], L)) === strip(DC.model([ev({})], L)), 'the model ignores wall events');
console.log(`${n} checks passed: ${data.items.length} wall sections, tracing and events`);
