/* Daily crit v4: insight templates
 * ==================================
 * One insight is shown on the Close card each day (plus a list on the Taste tab).
 * Insights are OBSERVATIONS of Benjamin's own data, never verdicts or grades.
 * Any statistical claim carries a chance baseline, and every guard has an n threshold.
 *
 * FORMAT
 *   INSIGHTS = [{ id, kind, guard(ctx)->bool, text(ctx)->string, why(ctx)->[event ids] }]
 *   kind: "early" (works from the first-run sort: ~30 Pulses + 10 pairs) | "pattern" | "memory" | "vocab" | "place"
 *   Call guard first; text and why are only defined when guard is true.
 *   why() returns the ids of the events behind the claim (for "Why does the app think this?").
 *
 * WHAT THE ENGINE PROVIDES (the whole contract)
 *   const ctx = buildInsightCtx({ events, lib, glossary, today })
 *   - events:   the dailycrit.v4 event log (spec §7.1), any order. Fields read here:
 *       every event: id, t (ISO), day ("YYYY-MM-DD"), k
 *       pulse:   view, p (-3..3), ctx: "sort"|"first"|"blind"|"reveal"|"flash"|"revisit"
 *                 optional: ms (first-sight latency), knew (true if "I know this" tapped),
 *                 p0 (first-sight value, if the engine logs first-sight and settled in ONE "blind" event)
 *                 "sort" = first-run taste sort; "first" = first-sight Pulse; "blind" = settled Pulse after
 *                 the quiet look ("Still there?"). If only one of first/blind exists, it is used for both.
 *       why:     view, lenses[] (lens keys), terms[] (TERM ids from glossary a.id / b.id), text, cantSay
 *       place:   view, decade (number; -1 = pre-1750, 1750 = 1750-1899), region, errYears (abs), regionHit (bool)
 *       pair:    a, b (view ids), win ("a"|"b"|a view id|null for toss-up), margin (0 toss-up, 1, 2 "clearly"), cls
 *   - lib:      object keyed by VIEW id. Each value (precedent fields copied onto each view):
 *       { id (precedent id), name, vtype ("exterior"|"interior"|"plan"|...), type (programme, e.g. "house"),
 *         year (number), era (string, fallback for year), region, ca (bool), fame (1|2|3), ax ([5] -2..2) }
 *       Missing fields are fine: templates that need them simply don't fire.
 *   - glossary: parsed src/glossary.json ({pairs:[...]}) or the bare pairs array.
 *   - today:    "YYYY-MM-DD" (local game day).
 *   Then: runInsights(ctx, {exclude:[ids shown in the last 7 days], kinds:[...]}) -> [{id, kind, text, why}]
 *   returns every template whose guard passes; the engine picks one (e.g. prefer "early" in week 1).
 *
 * DERIVED (built here; engine needn't supply): ctx.reads (one per view with a pre-reveal Pulse),
 *   ctx.whys, ctx.places, ctx.pairs, ctx.later (flash/revisit Pulses), ctx.uses (term uses from
 *   chips and free text), ctx.terms (term id -> term), ctx.revealed (views whose names may be shown).
 *
 * Works as a browser script (defines globals INSIGHTS, buildInsightCtx, runInsights) and under node
 * (module.exports). All helpers are private to the IIFE to avoid clashing with concatenated engine code.
 */
const INSIGHTS_MODULE = (function () {
  'use strict';

  // ---------- constants ----------
  const LENS = { form: 'Form', order: 'Order', space: 'Space', light: 'Light', tectonics: 'Tectonics', site: 'Site', use: 'Use', atmos: 'Atmosphere' };
  const AXES = [['Light', 'Massive'], ['Restrained', 'Expressive'], ['Geometric', 'Organic'], ['Intimate', 'Monumental'], ['Machined', 'Handmade']];
  const REGION = { canada: 'Canada', usa: 'the USA', latam: 'Latin America', europe: 'Europe', africa: 'Africa', mideast: 'the Middle East', asia: 'Asia', oceania: 'Oceania' };
  const GENERIC = ['nice', 'clean', 'cool', 'interesting', 'beautiful', 'striking', 'amazing', 'modern', 'simple'];
  const PRE = { sort: 1, first: 1, blind: 1 };
  const LATER = { flash: 1, revisit: 1 };

  // ---------- small maths ----------
  const sum = a => a.reduce((s, x) => s + x, 0);
  const mean = a => a.length ? sum(a) / a.length : NaN;
  const median = a => { if (!a.length) return NaN; const s = [...a].sort((x, y) => x - y), m = s.length >> 1; return s.length % 2 ? s[m] : (s[m - 1] + s[m]) / 2; };
  function lnC(n, k) { let s = 0; for (let i = 1; i <= k; i++) s += Math.log(n - k + i) - Math.log(i); return s; }
  // P(X >= k), X ~ Binomial(n, p)
  function binomTail(k, n, p) { let s = 0; for (let i = Math.max(0, k); i <= n; i++) s += Math.exp(lnC(n, i) + i * Math.log(p || 1e-12) + (n - i) * Math.log(1 - p || 1e-12)); return Math.min(1, s); }
  // two-sided-ish: probability of a split at least this lopsided either way
  function binom2(k, n, p) { const lo = n * p; return k >= lo ? binomTail(k, n, p) : binomTail(n - k, n, 1 - p); }
  // P(X >= k), X ~ Hypergeometric(N population, K successes, n draws)
  function hyperTail(k, N, K, n) { let s = 0; const d = lnC(N, n); for (let i = k; i <= Math.min(n, K); i++) s += Math.exp(lnC(K, i) + lnC(N - K, n - i) - d); return Math.min(1, s); }
  function rng(seed) { let a = seed >>> 0; return () => { a = (a + 0x6D2B79F5) >>> 0; let t = a; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }
  function shuffle(a, r) { for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(r() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; }
  // permutation p-value for |mean(xs) - mean(ys)|
  function permDiff(xs, ys, iters = 2000) {
    const obs = Math.abs(mean(xs) - mean(ys)), pool = xs.concat(ys), r = rng(pool.length * 7919 + xs.length);
    let c = 0; for (let i = 0; i < iters; i++) { shuffle(pool, r); if (Math.abs(mean(pool.slice(0, xs.length)) - mean(pool.slice(xs.length))) >= obs - 1e-9) c++; }
    return (c + 1) / (iters + 1);
  }
  // permutation p-value for (max group mean - min group mean); groups = [[values]...]
  function permRange(groups, iters = 2000) {
    const rangeOf = gs => { const m = gs.map(mean); return Math.max(...m) - Math.min(...m); };
    const obs = rangeOf(groups), pool = groups.flat(), sizes = groups.map(g => g.length), r = rng(pool.length * 104729 + sizes.length);
    let c = 0; for (let i = 0; i < iters; i++) { shuffle(pool, r); let o = 0; const gs = sizes.map(n => pool.slice(o, o += n)); if (rangeOf(gs) >= obs - 1e-9) c++; }
    return (c + 1) / (iters + 1);
  }

  // ---------- formatting ----------
  const sg = x => (x > 0.05 ? '+' : x < -0.05 ? '\u2212' : '') + Math.abs(x).toFixed(1).replace(/\.0$/, '');
  // Always read as "... {chance} of the time" or "chance: {chance}", so it must be a share, not a clause.
  const chance = p => p < 0.01 ? 'under 1%' : p > 0.5 ? 'more than half' : 'about ' + Math.round(p * 100) + '%';
  const pct = x => Math.round(x * 100) + '%';
  const plural = (n, w, ws) => n + ' ' + (n === 1 ? w : (ws || w + 's'));
  const list = a => a.length <= 1 ? (a[0] || '') : a.slice(0, -1).join(', ') + ' and ' + a[a.length - 1];
  const cap = s => s ? s[0].toUpperCase() + s.slice(1) : s;
  const ids = (a, n = 40) => [...new Set(a.filter(Boolean))].slice(0, n);
  const early = ctx => ctx.reads.length < 60 ? 'Early read: ' : '';

  // ---------- library helpers ----------
  const L = (ctx, vid) => ctx.lib[vid] || null;
  function yearOf(v) {
    if (!v) return null; if (typeof v.year === 'number') return v.year;
    const m = String(v.era || '').match(/\d{3,4}/); return m ? +m[0] : null;
  }
  function eraBand(v) {
    const y = yearOf(v); if (y == null) return null;
    return y < 1750 ? 'before 1750' : y < 1900 ? '1750\u20131899' : y < 1945 ? '1900\u20131944' : y < 1975 ? '1945\u20131974' : y < 2000 ? '1975\u20131999' : 'since 2000';
  }
  const axEnd = (i, v) => v >= 1 ? AXES[i][1] : v <= -1 ? AXES[i][0] : null;
  const ADJ_TYPES = /^(sacred|civic|academic|religious|cultural|residential|commercial|industrial|institutional|educational|performing arts|public|mixed use|mixed-use)$/i;
  const MASS_TYPES = { housing: 'housing projects', infrastructure: 'infrastructure projects', worship: 'places of worship', landscape: 'landscapes', education: 'schools', transport: 'transport buildings', healthcare: 'healthcare buildings', 'social housing': 'social housing projects' };
  const ptype = t => MASS_TYPES[String(t).toLowerCase()] ? MASS_TYPES[String(t).toLowerCase()] : ADJ_TYPES.test(t) ? t + ' buildings' : /[^aeiou]y$/.test(t) ? t.slice(0, -1) + 'ies' : /(s|sh|ch|x)$/.test(t) ? t + 'es' : t + 's';
  const eraWork = b => b === 'since 2000' ? 'work since 2000' : b === 'before 1750' ? 'work from before 1750' : 'work from ' + b;
  const regionName = r => REGION[r] || cap(String(r || 'unknown'));
  function name(ctx, vid) { const v = L(ctx, vid); return v && v.name && ctx.revealed.has(vid) ? v.name : null; }

  // ---------- context ----------
  function buildInsightCtx(raw) {
    const events = [...(raw.events || [])].sort((a, b) => String(a.t).localeCompare(String(b.t)));
    const lib = raw.lib || {};
    const gpairs = Array.isArray(raw.glossary) ? raw.glossary : ((raw.glossary && raw.glossary.pairs) || []);
    const terms = {};
    for (const gp of gpairs) for (const s of ['a', 'b']) {
      const o = gp[s]; if (!o) continue;
      terms[o.id] = { id: o.id, term: o.term, def: o.def, lens: gp.lens, pair: gp.id, side: s, other: gp[s === 'a' ? 'b' : 'a'].id, aliases: (gp.aliases && gp.aliases[s]) || [] };
    }
    // phrase matcher for free text: longest phrases first, hyphens treated as spaces
    const norm = s => ' ' + String(s || '').toLowerCase().replace(/[-\u2010-\u2015_/]/g, ' ').replace(/[^a-z0-9\u00c0-\u024f ]+/g, ' ').replace(/\s+/g, ' ') + ' ';
    const phrases = [];
    for (const t of Object.values(terms)) for (const ph of [t.term].concat(t.aliases)) { const n = norm(ph).trim(); if (n.length >= 3) phrases.push([n, t.id]); }
    phrases.sort((a, b) => b[0].length - a[0].length);
    function matchText(text) {
      let s = norm(text); const out = [];
      for (const [ph, id] of phrases) { const k = ' ' + ph + ' '; if (s.includes(k)) { out.push(id); s = s.split(k).join(' \u0000 '); } }
      return [...new Set(out)];
    }

    const byView = {}; const later = []; const reveals = {}; const whys = [], places = [], pairs = [], revealed = new Set();
    for (const e of events) {
      if (e.k === 'pulse' && e.view != null && typeof e.p === 'number') {
        const r = byView[e.view] || (byView[e.view] = { vid: e.view, first: null, blind: null, knew: false, ms: null });
        if (e.knew) r.knew = true;
        if (PRE[e.ctx]) {
          if ((e.ctx === 'first' || e.ctx === 'sort') && !r.first) { r.first = e; if (typeof e.ms === 'number') r.ms = e.ms; }
          if (e.ctx === 'blind' && !r.blind) { r.blind = e; if (typeof e.ms === 'number' && r.ms == null) r.ms = e.ms; }
        } else if (LATER[e.ctx]) later.push(e);
        else if (e.ctx === 'reveal') { if (!reveals[e.view]) reveals[e.view] = e; revealed.add(e.view); }
      } else if (e.k === 'why') whys.push(e);
      else if (e.k === 'place') { places.push(e); revealed.add(e.view); }
      else if (e.k === 'pair' && e.a != null && e.b != null) {
        const w = e.win === 'a' || e.win === e.a ? 'a' : e.win === 'b' || e.win === e.b ? 'b' : null;
        const m = w ? (typeof e.margin === 'number' ? e.margin : 1) : 0;
        pairs.push({ ev: e, a: e.a, b: e.b, w, m, win: w ? e[w] : null, lose: w ? e[w === 'a' ? 'b' : 'a'] : null, cls: e.cls, day: e.day });
      }
    }
    const reads = [];
    for (const r of Object.values(byView)) {
      const settledEv = r.blind || r.first; if (!settledEv) continue;
      const firstEv = r.first || null;
      const p0 = firstEv ? firstEv.p : (typeof settledEv.p0 === 'number' ? settledEv.p0 : null);
      const v = lib[r.vid];
      reads.push({ vid: r.vid, pid: v && v.id != null ? v.id : r.vid, p: settledEv.p, p0, ms: r.ms, knew: r.knew, ev: settledEv.id, ev0: firstEv ? firstEv.id : settledEv.id, t: (firstEv || settledEv).t, day: (firstEv || settledEv).day, reveal: reveals[r.vid] || null, lib: v || null, both: !!(r.first && r.blind) || (!!r.blind && typeof r.blind.p0 === 'number') });
      if (settledEv.ctx !== 'sort') revealed.add(r.vid); // a daily read is always revealed the same session
    }
    reads.sort((a, b) => String(a.t).localeCompare(String(b.t)));
    const readByVid = {}; for (const r of reads) readByVid[r.vid] = r;
    const readByPid = {}; for (const r of reads) if (!readByPid[r.pid]) readByPid[r.pid] = r;
    const settled = {}; for (const r of reads) settled[r.vid] = r.p;

    // term uses: chips (why.terms) and free text (why.text), one per (why, term)
    const uses = [];
    for (const w of whys) {
      const chip = new Set((w.terms || []).filter(id => terms[id]));
      for (const id of chip) uses.push({ term: id, lens: terms[id].lens, vid: w.view, ev: w.id, via: 'chip', day: w.day });
      if (w.text) for (const id of matchText(w.text)) if (!chip.has(id)) uses.push({ term: id, lens: terms[id].lens, vid: w.view, ev: w.id, via: 'text', day: w.day });
    }
    return { today: raw.today || (events.length ? events[events.length - 1].day : ''), events, lib, glossary: gpairs, terms, reads, readByVid, readByPid, settled, whys, places, pairs, later, uses, revealed, matchText, _memo: {} };
  }

  // ---------- shared analyses ----------
  function memo(ctx, key, fn) { if (!(key in ctx._memo)) ctx._memo[key] = fn(); return ctx._memo[key]; }
  const libReads = ctx => ctx.reads.filter(r => r.lib);
  function daysBetween(a, b) { return Math.round((Date.parse(b + 'T12:00:00Z') - Date.parse(a + 'T12:00:00Z')) / 864e5); }

  // groups of settled Pulses by a key; returns {groups:[{key,vals,reads}], hi, lo, p}
  function groupSplit(ctx, keyFn, minN, minGroups) {
    const g = {};
    for (const r of libReads(ctx)) { const k = keyFn(r); if (k == null) continue; (g[k] = g[k] || []).push(r); }
    const groups = Object.entries(g).filter(([, rs]) => rs.length >= minN).map(([key, rs]) => ({ key, reads: rs, vals: rs.map(r => r.p), m: mean(rs.map(r => r.p)) }));
    if (groups.length < minGroups) return null;
    groups.sort((a, b) => b.m - a.m);
    const hi = groups[0], lo = groups[groups.length - 1];
    return { groups, hi, lo, range: hi.m - lo.m, p: permRange(groups.map(x => x.vals)) };
  }
  function twoGroup(xsR, ysR) { const xs = xsR.map(r => r.p), ys = ysR.map(r => r.p); return { mx: mean(xs), my: mean(ys), p: permDiff(xs, ys), nx: xs.length, ny: ys.length }; }

  // traits a read can have (for top/bottom-5 analyses)
  function traitsOf(r) {
    const v = r.lib, t = []; if (!v) return t;
    if (Array.isArray(v.ax)) v.ax.forEach((x, i) => { const e = axEnd(i, x); if (e) t.push('lean ' + e); });
    if (v.ca === true) t.push('are Canadian');
    const eb = eraBand(v); if (eb) t.push(eb === 'since 2000' ? 'date from after 2000' : 'date from ' + eb);
    if (v.vtype === 'interior') t.push('are interiors');
    if (v.type) t.push('are ' + ptype(v.type));
    return t;
  }
  function extremeTrait(ctx, top) {
    const rs = libReads(ctx); if (rs.length < 15) return null;
    const sorted = [...rs].sort((a, b) => top ? b.p - a.p : a.p - b.p), pick = sorted.slice(0, 5);
    if (top ? pick[4].p < 1 : pick[4].p > -1) return null; // only if the five are genuinely leaning
    const all = {}; rs.forEach(r => traitsOf(r).forEach(t => all[t] = (all[t] || 0) + 1));
    let best = null;
    for (const [t, K] of Object.entries(all)) {
      const k = pick.filter(r => traitsOf(r).includes(t)).length;
      if (k < 4 || K >= rs.length * 0.6) continue;
      const p = hyperTail(k, rs.length, K, 5);
      if (!best || p < best.p) best = { t, k, K, N: rs.length, p, pick };
    }
    return best && best.p <= 0.1 ? best : null;
  }

  // The bar to beat for region guesses: the share of the most common region, in the whole library or
  // among the buildings actually placed, whichever is higher (the library is about half Canadian, so a
  // uniform 1 in 8 would flatter the player).
  function regionBaseline(ctx, placed) {
    const top = rows => { const c = {}; let n = 0; for (const r of rows) if (r && r.region) { c[r.region] = (c[r.region] || 0) + 1; n++; }
      const k = Object.keys(c).sort((a, b) => c[b] - c[a])[0]; return k ? { region: k, share: c[k] / n } : null; };
    const seen = {}, all = [];
    for (const v of Object.values(ctx.lib || {})) { const id = v.id || v.name; if (id && !seen[id]) { seen[id] = 1; all.push(v); } }
    const a = top(all), b = top(placed.map(p => L(ctx, p.view)));
    const best = [a, b].filter(Boolean).sort((x, y) => y.share - x.share)[0] || { region: 'canada', share: 1 / 8 };
    return { region: best.region, share: Math.max(best.share, 1 / 8) };
  }

  // ---------- template factory ----------
  // calc(ctx) -> data object (with .ev = [event ids]) or null; render(data, ctx) -> string
  function T(id, kind, calc, render) {
    const get = ctx => memo(ctx, id, () => { try { return calc(ctx); } catch (e) { return null; } });
    return { id, kind, guard: ctx => !!get(ctx), text: ctx => cap(render(get(ctx), ctx)), why: ctx => ids((get(ctx) || {}).ev || []) };
  }

  const INSIGHTS = [

    // ===================== EARLY (work from the first-run sort) =====================
    T('early-axis-split', 'early', ctx => {
      let best = null;
      for (let i = 0; i < 5; i++) {
        const rs = libReads(ctx).filter(r => Array.isArray(r.lib.ax));
        const hi = rs.filter(r => r.lib.ax[i] >= 1), lo = rs.filter(r => r.lib.ax[i] <= -1);
        if (hi.length < 5 || lo.length < 5) continue;
        const s = twoGroup(hi, lo); if (Math.abs(s.mx - s.my) < 0.8) continue;
        if (!best || s.p < best.p) best = { i, hi, lo, ...s };
      }
      if (!best || best.p > 0.1) return null;
      best.ev = best.hi.concat(best.lo).map(r => r.ev); return best;
    }, (d, ctx) => {
      const [l, r] = AXES[d.i];
      return `${early(ctx)}the ${d.nx} views that lean ${r} averaged ${sg(d.mx)}; the ${d.ny} that lean ${l} averaged ${sg(d.my)}. Shuffling your Pulses across those same views gives a gap that wide ${chance(d.p)} of the time. ${l}\u2013${r} is your clearest split so far.`;
    }),

    T('early-axis-none', 'early', ctx => {
      const rs = libReads(ctx).filter(r => Array.isArray(r.lib.ax)); if (rs.length < 20) return null;
      let best = null;
      for (let i = 0; i < 5; i++) {
        const hi = rs.filter(r => r.lib.ax[i] >= 1), lo = rs.filter(r => r.lib.ax[i] <= -1);
        if (hi.length < 4 || lo.length < 4) continue;
        const s = twoGroup(hi, lo); if (!best || s.p < best.p) best = { i, ...s };
      }
      if (!best || best.p <= 0.2) return null;
      return { ...best, n: rs.length, ev: rs.map(r => r.ev) };
    }, (d, ctx) => `${early(ctx)}none of the five axes separates your ${d.n} Pulses yet. The biggest gap, ${AXES[d.i][0]} vs ${AXES[d.i][1]} at ${Math.abs(d.mx - d.my).toFixed(1)} steps, turns up by chance ${chance(d.p)} of the time. Your taste may be running on something the axes don't measure; the whys will show what.`),

    T('early-pair-axis', 'early', ctx => {
      const ps = ctx.pairs.filter(x => x.w && L(ctx, x.a) && L(ctx, x.b) && Array.isArray(L(ctx, x.a).ax) && Array.isArray(L(ctx, x.b).ax));
      let best = null;
      for (let i = 0; i < 5; i++) {
        const rel = ps.filter(x => Math.abs(L(ctx, x.a).ax[i] - L(ctx, x.b).ax[i]) >= 2);
        if (rel.length < 5) continue;
        const up = rel.filter(x => L(ctx, x.win).ax[i] > L(ctx, x.lose).ax[i]).length, k = Math.max(up, rel.length - up);
        const p = Math.min(1, 2 * binomTail(k, rel.length, 0.5));
        if (k / rel.length < 0.75) continue;
        if (!best || p < best.p) best = { i, n: rel.length, k, toHi: up >= rel.length - up, p, ev: rel.map(x => x.ev.id) };
      }
      return best && best.p <= 0.25 ? best : null;
    }, (d, ctx) => {
      const [l, r] = AXES[d.i];
      return `${early(ctx)}in ${d.k} of ${d.n} pairs where the two buildings differed clearly on ${l}\u2013${r}, you picked the more ${(d.toHi ? r : l).toLowerCase()} one. A coin flip splits that unevenly ${chance(d.p)} of the time.`;
    }),

    T('early-era', 'early', ctx => {
      const g = groupSplit(ctx, r => eraBand(r.lib), 4, 3);
      if (!g || g.range < 1 || g.p > 0.25) return null;
      g.ev = g.hi.reads.concat(g.lo.reads).map(r => r.ev); return g;
    }, (d, ctx) => `${early(ctx)}${eraWork(d.hi.key)} averaged ${sg(d.hi.m)} (n=${d.hi.vals.length}); ${eraWork(d.lo.key)} averaged ${sg(d.lo.m)} (n=${d.lo.vals.length}). Across ${d.groups.length} eras with groups this size, a top-to-bottom gap this wide turns up by chance ${chance(d.p)} of the time.`),

    T('early-home', 'early', ctx => {
      const rs = libReads(ctx), ca = rs.filter(r => r.lib.ca === true), not = rs.filter(r => r.lib.ca === false);
      if (ca.length < 5 || not.length < 5) return null;
      return { ...twoGroup(ca, not), ev: rs.filter(r => typeof r.lib.ca === 'boolean').map(r => r.ev) };
    }, (d, ctx) => {
      const gap = d.mx - d.my;
      const head = `${early(ctx)}Canadian buildings averaged ${sg(d.mx)} (n=${d.nx}); the rest averaged ${sg(d.my)} (n=${d.ny}).`;
      return d.p <= 0.15 && Math.abs(gap) >= 0.6
        ? `${head} You lean ${gap > 0 ? 'toward' : 'away from'} home work so far; a gap this size turns up by chance ${chance(d.p)} of the time.`
        : `${head} No home lean either way yet.`;
    }),

    T('early-fame', 'early', ctx => {
      const rs = libReads(ctx).filter(r => !r.knew), hi = rs.filter(r => r.lib.fame === 3), lo = rs.filter(r => r.lib.fame === 1);
      if (hi.length < 4 || lo.length < 4) return null;
      return { ...twoGroup(hi, lo), ev: hi.concat(lo).map(r => r.ev) };
    }, (d, ctx) => {
      const head = `${early(ctx)}among buildings you didn't recognise, canonical ones averaged ${sg(d.mx)} (n=${d.nx}) and little-known ones ${sg(d.my)} (n=${d.ny}).`;
      return d.p <= 0.15 && Math.abs(d.mx - d.my) >= 0.6
        ? `${head} Which design qualities might explain the difference? A gap this size turns up by chance ${chance(d.p)} of the time.`
        : `${head} Blind, the canon isn't standing out for you so far.`;
    }),

    T('early-range', 'early', ctx => {
      const rs = ctx.reads; if (rs.length < 15) return null;
      const steps = new Set(rs.map(r => Math.round(r.p))), ext = rs.filter(r => Math.abs(r.p) >= 2.5).length, flat = rs.filter(r => Math.abs(r.p) < 0.5).length, near = rs.filter(r => Math.abs(r.p) <= 1).length;
      const ins = rs.filter(r => r.p > 0).length, outs = rs.filter(r => r.p < 0).length;
      return { n: rs.length, steps: steps.size, ext, flat, near, ins, outs, ev: rs.map(r => r.ev) };
    }, (d, ctx) => {
      const shape = d.near / d.n >= 0.7 ? `${d.near} sat within one step of flat` : d.ext / d.n >= 0.3 ? `${d.ext} went all the way to an end` : `${d.ext} went to an end and ${d.flat} sat at flat`;
      return `${early(ctx)}you used ${d.steps} of the 7 steps across ${d.n} Pulses; ${shape}. You leaned in on ${d.ins} and back on ${d.outs}.`;
    }),

    T('early-type', 'early', ctx => {
      const g = groupSplit(ctx, r => r.lib.type || null, 3, 3);
      if (!g || g.range < 1.2 || g.p > 0.25) return null;
      g.ev = g.hi.reads.concat(g.lo.reads).map(r => r.ev); return g;
    }, (d, ctx) => `${early(ctx)}by programme, ${ptype(d.hi.key)} averaged ${sg(d.hi.m)} (n=${d.hi.vals.length}) and ${ptype(d.lo.key)} ${sg(d.lo.m)} (n=${d.lo.vals.length}). With ${d.groups.length} programme types this small, a spread this wide turns up by chance ${chance(d.p)} of the time.`),

    T('early-speed', 'early', ctx => {
      const rs = ctx.reads.filter(r => typeof r.ms === 'number' && r.ms > 0 && r.p0 != null); if (rs.length < 12) return null;
      const strong = rs.filter(r => Math.abs(r.p0) >= 2), mild = rs.filter(r => Math.abs(r.p0) <= 1);
      if (strong.length < 4 || mild.length < 4) return null;
      const ms = median(strong.map(r => r.ms)), mm = median(mild.map(r => r.ms));
      if (Math.abs(ms - mm) < 300) return null;
      return { ms, mm, ns: strong.length, nm: mild.length, ev: rs.map(r => r.ev0) };
    }, (d, ctx) => `${early(ctx)}your strong first-sight Pulses (\u00b12 or \u00b13) came in a median ${(d.ms / 1000).toFixed(1)} s (n=${d.ns}); the mild ones took ${(d.mm / 1000).toFixed(1)} s (n=${d.nm}). ${d.ms < d.mm ? 'Your strongest reactions are also your fastest.' : 'You take longer over the ones that move you most.'}`),

    T('early-top-trait', 'early', ctx => { const b = extremeTrait(ctx, true); if (b) b.ev = b.pick.map(r => r.ev); return b; },
      (d, ctx) => `${early(ctx)}${d.k} of your 5 highest Pulses ${d.t}. Across all ${d.N} views you've Pulsed, ${d.K} do; five picked at random would include ${d.k} or more ${chance(d.p)} of the time.`),

    T('early-bottom-trait', 'early', ctx => { const b = extremeTrait(ctx, false); if (b) b.ev = b.pick.map(r => r.ev); return b; },
      (d, ctx) => `${early(ctx)}${d.k} of the 5 you leaned furthest back from ${d.t}. Across all ${d.N} views, ${d.K} do; five picked at random would include ${d.k} or more ${chance(d.p)} of the time.`),

    T('early-pair-vs-pulse', 'early', ctx => {
      const rel = ctx.pairs.filter(x => x.w && ctx.settled[x.a] != null && ctx.settled[x.b] != null && Math.abs(ctx.settled[x.a] - ctx.settled[x.b]) >= 1);
      if (rel.length < 4) return null;
      const k = rel.filter(x => ctx.settled[x.win] > ctx.settled[x.lose]).length;
      return { n: rel.length, k, p: binomTail(k, rel.length, 0.5), ev: rel.flatMap(x => [x.ev.id, ctx.readByVid[x.a].ev, ctx.readByVid[x.b].ev]) };
    }, (d, ctx) => {
      const coin = (d.n / 2).toFixed(1).replace(/\.0$/, ''), head = `${early(ctx)}in ${d.k} of ${d.n} pairs where you'd already Pulsed both buildings, you picked the one you'd Pulsed higher (a coin flip would average ${coin}`;
      if (d.p <= 0.2) return `${head}; ${d.k} or more turns up ${chance(d.p)} of the time). Side by side and alone, your reads mostly agree.`;
      const pLow = binomTail(d.n - d.k, d.n, 0.5);
      if (pLow <= 0.2) return `${early(ctx)}in ${d.n - d.k} of ${d.n} pairs where you'd already Pulsed both buildings, you picked the one you'd Pulsed lower (${d.n - d.k} or more turns up by chance ${chance(pLow)} of the time). Seen side by side, something else takes over; the pair's "What tipped it?" may say what.`;
      return `${head}). That is about what chance gives, so it's too early to say whether your pairs and your Pulses agree.`;
    }),

    // ===================== PATTERN =====================
    T('pattern-term-lean', 'pattern', ctx => {
      const by = {}; for (const u of ctx.uses) if (ctx.settled[u.vid] != null) ((by[u.term] = by[u.term] || {})[u.vid] = u.ev);
      const all = ctx.reads.filter(r => Math.abs(r.p) >= 0.5), base = all.filter(r => r.p > 0).length / (all.length || 1);
      if (all.length < 10) return null;
      let best = null;
      for (const [term, vs] of Object.entries(by)) {
        const vids = Object.keys(vs); if (vids.length < 4) continue;
        const k = vids.filter(v => ctx.settled[v] > 0).length, n = vids.length;
        const p = binom2(k, n, base);
        if (!(k / n >= 0.8 || k / n <= 0.2)) continue;
        if (!best || p < best.p) best = { term, k, n, base, p, ev: Object.values(vs).concat(vids.map(v => ctx.readByVid[v].ev)) };
      }
      return best && best.p <= 0.2 ? best : null;
    }, (d, ctx) => {
      const t = ctx.terms[d.term].term, inn = d.k / d.n >= 0.5;
      return `You've leaned ${inn ? 'in' : 'back'} on ${inn ? d.k : d.n - d.k} of the ${d.n} views where you named "${t}". Your overall lean-in rate is ${pct(d.base)}, so a split this lopsided turns up by chance ${chance(d.p)} of the time.`;
    }),

    T('pattern-slow-burn', 'pattern', ctx => {
      const set = ctx.reads.filter(r => r.both); if (set.length < 8) return null;
      const grew = set.filter(r => r.p - r.p0 >= 1), shrank = set.filter(r => r.p - r.p0 <= -1);
      const top = [...grew].sort((a, b) => (b.p - b.p0) - (a.p - a.p0))[0];
      const moved = grew.length + shrank.length, p = moved ? Math.min(1, 2 * binomTail(Math.max(grew.length, shrank.length), moved, 0.5)) : 1;
      return { n: set.length, grew, shrank, top, p, ev: grew.concat(shrank).flatMap(r => [r.ev0, r.ev]) };
    }, (d, ctx) => {
      const nm = d.top && name(ctx, d.top.vid);
      const tail = d.top ? (nm ? ` Biggest grower: ${nm} (${sg(d.top.p0)} to ${sg(d.top.p)}).` : ` The biggest grower went ${sg(d.top.p0)} to ${sg(d.top.p)}.`) : '';
      return `During the quiet look, ${d.grew.length} of ${d.n} reads grew by a step or more and ${d.shrank.length} shrank.${tail} ${d.p > 0.2 ? '' : d.grew.length > d.shrank.length ? 'Looking longer tends to warm you up.' : 'Looking longer tends to cool you down.'}`.trim();
    }),

    T('pattern-lens-share', 'pattern', ctx => {
      const ws = ctx.whys.filter(w => (w.lenses || []).length); if (ws.length < 10) return null;
      const c = {}; Object.keys(LENS).forEach(k => c[k] = 0); ws.forEach(w => w.lenses.forEach(l => { if (l in c) c[l]++; }));
      const s = Object.entries(c).sort((a, b) => b[1] - a[1]);
      return { n: ws.length, top: s[0], low: s.slice(-2).reverse(), ev: ws.map(w => w.id) };
    }, d => {
      const [t, tn] = d.top, lowTxt = d.low.map(([k, n]) => `${LENS[k]} in ${n === 0 ? 'none' : n}`);
      return `${LENS[t]} appears in ${tn} of your ${d.n} whys; ${list(lowTxt)}. That's where your attention goes first, not necessarily what matters most to you.`;
    }),

    T('pattern-lens-valence', 'pattern', ctx => {
      const ws = ctx.whys.filter(w => (w.lenses || []).length && ctx.settled[w.view] != null && Math.abs(ctx.settled[w.view]) >= 0.5);
      if (ws.length < 12) return null;
      const base = ws.filter(w => ctx.settled[w.view] > 0).length / ws.length;
      let best = null;
      for (const l of Object.keys(LENS)) {
        const lw = ws.filter(w => w.lenses.includes(l)); if (lw.length < 6) continue;
        const k = lw.filter(w => ctx.settled[w.view] > 0).length, p = binom2(k, lw.length, base);
        if (Math.abs(k / lw.length - base) < 0.2) continue;
        if (!best || p < best.p) best = { l, k, n: lw.length, base, p, ev: lw.map(w => w.id) };
      }
      return best && best.p <= 0.2 ? best : null;
    }, d => {
      const inn = d.k / d.n > d.base;
      return `You reach for ${LENS[d.l]} more when you lean ${inn ? 'in' : 'back'}: ${inn ? d.k : d.n - d.k} of ${d.n} whys that named it were lean-${inn ? 'ins' : 'backs'}, against ${pct(inn ? d.base : 1 - d.base)} across all your whys (chance of a split this uneven: ${chance(d.p)}).`;
    }),

    T('pattern-prestige', 'pattern', ctx => {
      const rs = libReads(ctx).filter(r => r.reveal && !r.knew), d = r => r.reveal.p - r.p;
      const hi = rs.filter(r => r.lib.fame === 3), lo = rs.filter(r => r.lib.fame === 1);
      if (hi.length < 6 || lo.length < 6) return null;
      const xs = hi.map(d), ys = lo.map(d);
      return { mx: mean(xs), my: mean(ys), nx: xs.length, ny: ys.length, p: permDiff(xs, ys), ev: hi.concat(lo).flatMap(r => [r.ev, r.reveal.id]) };
    }, d => {
      const gap = d.mx - d.my;
      const head = `From quiet look to reveal, canonical buildings moved ${sg(d.mx)} on average (n=${d.nx}) and little-known ones ${sg(d.my)} (n=${d.ny}).`;
      return d.p <= 0.15 && Math.abs(gap) >= 0.4
        ? `${head} That ${sg(gap)}-step gap is a difference in response to context; shuffled, a gap this size turns up ${chance(d.p)} of the time.`
        : `${head} No clear difference between groups so far (a gap this size turns up by chance ${chance(d.p)} of the time).`;
    }),

    T('pattern-knew', 'pattern', ctx => {
      const rs = ctx.reads, k = rs.filter(r => r.knew), u = rs.filter(r => !r.knew);
      if (k.length < 5 || u.length < 10) return null;
      return { ...twoGroup(k, u), ev: k.map(r => r.ev) };
    }, d => {
      const head = `Buildings you recognised averaged ${sg(d.mx)} (n=${d.nx}); ones you didn't, ${sg(d.my)} (n=${d.ny}).`;
      return d.p <= 0.15 && Math.abs(d.mx - d.my) >= 0.6
        ? `${head} Knowing a building ${d.mx > d.my ? 'lifts' : 'lowers'} your Pulse by about ${Math.abs(d.mx - d.my).toFixed(1)} steps; by chance, ${chance(d.p)}.`
        : `${head} Recognition isn't moving your Pulse much.`;
    }),

    T('pattern-exposure', 'pattern', ctx => {
      const rs = libReads(ctx); if (rs.length < 20) return null;
      const reg = {}, era = {}; rs.forEach(r => { if (r.lib.region) reg[r.lib.region] = (reg[r.lib.region] || 0) + 1; const e = eraBand(r.lib); if (e) era[e] = (era[e] || 0) + 1; });
      const ca = rs.filter(r => r.lib.ca).length, prairie = rs.filter(r => r.lib.ca && r.lib.subregion === 'prairies').length;
      const missingReg = Object.keys(REGION).filter(k => !reg[k]);
      const eras = ['before 1750', '1750\u20131899', '1900\u20131944', '1945\u20131974', '1975\u20131999', 'since 2000'];
      const thinEra = eras.map(e => [e, era[e] || 0]).sort((a, b) => a[1] - b[1])[0];
      return { n: rs.length, ca, prairie, missingReg, thinEra, ev: rs.map(r => r.ev) };
    }, d => {
      const bits = [`${d.ca} Canadian${d.prairie ? ` (${d.prairie} Prairie)` : ''}`, `${d.thinEra[1]} from ${d.thinEra[0]}`];
      const miss = d.missingReg.length ? ` Nothing yet from ${list(d.missingReg.map(regionName))}.` : '';
      return `So far the game has shown you ${d.n} buildings: ${list(bits)}.${miss} Bear that in mind when reading any lean; you can only prefer what you've been shown.`;
    }),

    T('pattern-inside-out', 'pattern', ctx => {
      const rs = libReads(ctx), i = rs.filter(r => r.lib.vtype === 'interior'), e = rs.filter(r => r.lib.vtype === 'exterior');
      if (i.length < 6 || e.length < 6) return null;
      return { ...twoGroup(i, e), ev: i.concat(e).map(r => r.ev) };
    }, d => {
      const head = `Interior views averaged ${sg(d.mx)} (n=${d.nx}); exterior views ${sg(d.my)} (n=${d.ny}).`;
      // "Little difference" is a claim of no effect: only with a small gap and enough views on both sides.
      if (d.p <= 0.15 && Math.abs(d.mx - d.my) >= 0.5) return `${head} You respond more to buildings from the ${d.mx > d.my ? 'inside' : 'outside'}; a gap this size turns up by chance ${chance(d.p)} of the time.`;
      if (Math.abs(d.mx - d.my) < 0.3 && d.nx >= 15 && d.ny >= 15) return `${head} Inside or out makes little difference to you so far.`;
      return `${head} Too early to say whether inside or out matters to you: a gap this size turns up by chance ${chance(d.p)} of the time.`;
    }),

    // ===================== PLACE (the one scored skill) =====================
    T('place-decade-trend', 'place', ctx => {
      const ps = ctx.places.filter(p => typeof p.errYears === 'number'); if (ps.length < 10) return null;
      const lastN = ps.slice(-10), firstN = ps.slice(0, 10);
      return { n: ps.length, last: median(lastN.map(p => p.errYears)), first: ps.length >= 16 ? median(firstN.map(p => p.errYears)) : null, ev: ps.slice(-20).map(p => p.id) };
    }, d => d.first == null
      ? `Across ${d.n} guesses your median decade miss is ${Math.round(d.last)} years.`
      : `Your last 10 decade guesses missed by a median ${Math.round(d.last)} years; your first 10 missed by ${Math.round(d.first)}.`),

    T('place-region-rate', 'place', ctx => {
      const ps = ctx.places.filter(p => typeof p.regionHit === 'boolean'); if (ps.length < 8) return null;
      const k = ps.filter(p => p.regionHit).length, b = regionBaseline(ctx, ps);
      return { n: ps.length, k, base: b.share, region: b.region, p: binomTail(k, ps.length, b.share), ev: ps.map(p => p.id) };
    }, d => {
      const exp = (d.n * d.base).toFixed(1).replace(/\.0$/, '');
      const head = `You've named the right region in ${d.k} of ${d.n} guesses. Always answering ${regionName(d.region)} would get about ${exp} (${pct(d.base)} of these buildings are there)`;
      if (d.k > d.n * d.base && d.p <= 0.2) return `${head}; ${d.k} or more turns up by luck ${chance(d.p)} of the time.`;
      return `${head}, so this is ${d.k >= d.n * d.base ? 'about' : 'below'} what that simple guess gives so far.`;
    }),

    T('place-era-miss', 'place', ctx => {
      const g = {};
      for (const p of ctx.places) { if (typeof p.errYears !== 'number') continue; const e = eraBand(L(ctx, p.view)); if (e) (g[e] = g[e] || []).push(p); }
      const gs = Object.entries(g).filter(([, v]) => v.length >= 3).map(([k, v]) => ({ k, v, m: median(v.map(p => p.errYears)) })).sort((a, b) => b.m - a.m);
      if (gs.length < 2 || gs[0].m - gs[gs.length - 1].m < 15) return null;
      return { hi: gs[0], lo: gs[gs.length - 1], ev: gs[0].v.concat(gs[gs.length - 1].v).map(p => p.id) };
    }, d => `Your decade guesses miss most on ${eraWork(d.hi.k)} (median ${Math.round(d.hi.m)} years off, n=${d.hi.v.length}) and least on ${eraWork(d.lo.k)} (median ${Math.round(d.lo.m)}, n=${d.lo.v.length}).`),

    T('place-bias', 'place', ctx => {
      const rows = ctx.places.map(p => { const y = yearOf(L(ctx, p.view)); if (y == null || typeof p.decade !== 'number' || p.decade < 1900 || y < 1900) return null; return { p, d: p.decade + 5 - y }; }).filter(Boolean).filter(r => Math.abs(r.d) >= 5);
      if (rows.length < 8) return null;
      const late = rows.filter(r => r.d > 0).length, k = Math.max(late, rows.length - late);
      if (k / rows.length < 0.7) return null;
      const p = Math.min(1, 2 * binomTail(k, rows.length, 0.5)); if (p > 0.2) return null;
      return { n: rows.length, k, late: late >= rows.length - late, m: mean(rows.map(r => r.d)), p, ev: rows.map(r => r.p.id) };
    }, d => `On post-1900 work you tend to guess ${d.late ? 'late' : 'early'}: ${d.k} of ${d.n} misses put it ${d.late ? 'after' : 'before'} its real date (mean ${sg(d.m)} years). A coin would lean that hard ${chance(d.p)} of the time.`),

    // ===================== MEMORY (repeats and revisits) =====================
    T('memory-flash-consistency', 'memory', ctx => {
      const rows = ctx.later.filter(e => e.ctx === 'flash' && e.alt !== true && ctx.readByVid[e.view]).map(e => ({ e, r: ctx.readByVid[e.view] }));
      if (rows.length < 5) return null;
      const k = rows.filter(x => Math.abs(x.e.p - (x.e.orig ?? x.r.p)) <= 1.01).length;
      const ps = ctx.reads.map(r => Math.round(r.p)); let c = 0; for (const a of ps) for (const b of ps) if (Math.abs(a - b) <= 1) c++;
      return { n: rows.length, k, base: c / (ps.length * ps.length), ev: rows.flatMap(x => [x.e.id, x.r.ev]) };
    }, d => `On ${d.k} of ${d.n} hidden repeats your Pulse landed within one step of the first time. If both Pulses were drawn at random from your own usual spread, about ${pct(d.base)} would.`),

    T('memory-flash-direction', 'memory', ctx => {
      const rows = ctx.later.filter(e => e.ctx === 'flash' && e.alt !== true && ctx.readByVid[e.view]).map(e => ({ e, d: e.p - (e.orig ?? ctx.readByVid[e.view].p), r: ctx.readByVid[e.view] })).filter(x => Math.abs(x.d) >= 0.5);
      if (rows.length < 6) return null;
      const up = rows.filter(x => x.d > 0).length, k = Math.max(up, rows.length - up);
      if (k / rows.length < 0.7) return null;
      const p = Math.min(1, 2 * binomTail(k, rows.length, 0.5)); if (p > 0.2) return null;
      return { n: rows.length, k, up: up >= rows.length - up, m: mean(rows.map(x => x.d)), p, ev: rows.flatMap(x => [x.e.id, x.r.ev]) };
    }, d => `Second looks run ${d.up ? 'warmer' : 'cooler'}: on ${d.k} of the ${d.n} repeats that moved, the Pulse went ${d.up ? 'up' : 'down'} (mean ${sg(d.m)}). A coin would split that unevenly ${chance(d.p)} of the time.`),

    T('memory-pair-repeat', 'memory', ctx => {
      const seen = {}, rows = [];
      for (const x of ctx.pairs) {
        if (!x.w) continue; const key = [x.a, x.b].sort().join('|');
        if (seen[key]) rows.push({ a: seen[key], b: x, same: seen[key].win === x.win }); else seen[key] = x;
      }
      if (rows.length < 4) return null;
      const k = rows.filter(r => r.same).length;
      return { n: rows.length, k, p: binomTail(k, rows.length, 0.5), ev: rows.flatMap(r => [r.a.ev.id, r.b.ev.id]) };
    }, d => `You made the same call on ${d.k} of ${d.n} repeated pairs. A coin flip would match half the time${d.k > d.n / 2 ? `; ${d.k} or more turns up by luck ${chance(d.p)} of the time` : ''}.`),

    T('memory-durable', 'memory', ctx => {
      const lat = {}; for (const e of ctx.later) if (ctx.readByVid[e.view]) (lat[e.view] = lat[e.view] || []).push(e);
      const withLater = Object.keys(lat); if (withLater.length < 5) return null;
      const durable = [], crush = [];
      for (const v of withLater) {
        const r = ctx.readByVid[v], ls = lat[v]; if (r.p < 2) continue;
        if (ls.every(e => e.p >= r.p - 0.5)) durable.push(v);
        else if (ls[ls.length - 1].p <= r.p - 2) crush.push(v);
      }
      const dn = durable.map(v => name(ctx, v)).filter(Boolean), cn = crush.map(v => name(ctx, v)).filter(Boolean);
      if (!dn.length && !cn.length) return null;
      return { dn, cn, n: withLater.length, ev: durable.concat(crush).flatMap(v => [ctx.readByVid[v].ev].concat(lat[v].map(e => e.id))) };
    }, d => {
      const a = d.dn.length ? `What lasts for you so far: ${list(d.dn.slice(0, 3))} (+2 or more first time, and held on every look since).` : '';
      const b = d.cn.length ? ` Early crush${d.cn.length > 1 ? 'es' : ''}: ${list(d.cn.slice(0, 2))} (dropped two steps or more).` : '';
      return (a + b).trim() + ` From ${d.n} buildings seen more than once.`;
    }),

    T('memory-photogenic', 'memory', ctx => {
      const rows = [];
      for (const e of ctx.later) {
        if (ctx.readByVid[e.view]) continue; const v = L(ctx, e.view); if (!v || v.id == null) continue;
        const r = ctx.readByPid[v.id]; if (!r || r.vid === e.view) continue;
        rows.push({ e, r, d: e.p - r.p });
      }
      if (rows.length < 4) return null;
      const ds = rows.map(x => x.d), down = ds.filter(x => x < 0).length;
      return { n: rows.length, m: mean(ds), down, ev: rows.flatMap(x => [x.e.id, x.r.ev]) };
    }, d => `On ${d.n} buildings shown again in a different view, your Pulse moved ${sg(d.m)} on average (${d.down} went down). ${d.n < 8 ? 'Too few yet to say how much the photograph is doing.' : d.m <= -0.5 ? 'Part of what you liked was the photograph: a photogenic premium of about ' + Math.abs(d.m).toFixed(1) + ' steps.' : d.m >= 0.5 ? 'The second view did them more favours than the hero shot.' : 'The hero shot isn\'t doing much of the work.'}`),

    // ===================== VOCAB =====================
    T('vocab-window', 'vocab', ctx => {
      if (ctx.whys.length < 10 || !ctx.today) return null;
      const inW = (u, a, b) => { const d = daysBetween(u.day, ctx.today); return d >= a && d < b; };
      const now = ctx.uses.filter(u => inW(u, 0, 28)), prev = ctx.uses.filter(u => inW(u, 28, 56));
      if (!now.length || !prev.length) return null;
      const n1 = new Set(now.map(u => u.term)), n0 = new Set(prev.map(u => u.term));
      const fresh = [...n1].filter(t => !ctx.uses.some(u => u.term === t && daysBetween(u.day, ctx.today) >= 28));
      return { a: n1.size, b: n0.size, fresh, ev: now.map(u => u.ev) };
    }, (d, ctx) => `You've used ${plural(d.a, 'distinct glossary term')} in the last four weeks, against ${d.b} in the four before.${d.fresh.length ? ` New to you: ${list(d.fresh.slice(0, 3).map(t => ctx.terms[t].term))}.` : ''}`),

    T('vocab-one-end', 'vocab', ctx => {
      const c = {}; ctx.uses.forEach(u => c[u.term] = (c[u.term] || 0) + 1);
      let best = null;
      for (const [t, n] of Object.entries(c)) { const o = ctx.terms[t].other; if (n >= 4 && !c[o] && (!best || n > best.n)) best = { t, o, n }; }
      if (!best) return null;
      best.ev = ctx.uses.filter(u => u.term === best.t).map(u => u.ev); return best;
    }, (d, ctx) => `You've reached for "${ctx.terms[d.t].term}" ${d.n} times and its opposite, "${ctx.terms[d.o].term}", not yet. ${cap(ctx.terms[d.o].term)}: ${ctx.terms[d.o].def}`),

    T('vocab-both-ends', 'vocab', ctx => {
      const by = {}; ctx.uses.forEach(u => { if (ctx.settled[u.vid] != null) (by[u.term] = by[u.term] || new Map()).set(u.vid, u.ev); });
      let best = null;
      for (const gp of ctx.glossary) {
        const A = by[gp.a.id], B = by[gp.b.id]; if (!A || !B || A.size < 2 || B.size < 2 || A.size + B.size < 5) continue;
        const ma = mean([...A.keys()].map(v => ctx.settled[v])), mb = mean([...B.keys()].map(v => ctx.settled[v]));
        const gap = Math.abs(ma - mb); if (!best || gap > best.gap) best = { gp, A, B, ma, mb, gap };
      }
      if (!best) return null;
      best.ev = [...best.A.values(), ...best.B.values()]; return best;
    }, d => `You use both ends of ${d.gp.a.term} \u2194 ${d.gp.b.term}: ${d.gp.a.term} on ${d.A.size} views (averaging ${sg(d.ma)}), ${d.gp.b.term} on ${d.B.size} (averaging ${sg(d.mb)}).${d.gap >= 1 ? ` Both words are yours; ${d.ma > d.mb ? d.gp.a.term : d.gp.b.term} comes with the warmer Pulse.` : ' Your Pulses on the two are close.'}`),

    T('vocab-own-words', 'vocab', ctx => {
      const us = ctx.uses.filter(u => u.via === 'text' && ctx.today && daysBetween(u.day, ctx.today) < 28);
      const ts = [...new Set(us.map(u => u.term))]; if (ts.length < 3) return null;
      return { ts, ev: us.map(u => u.ev) };
    }, (d, ctx) => `In your own words this month, without the chips, you used ${d.ts.length > 4 ? d.ts.slice(0, 4).map(t => ctx.terms[t].term).join(', ') + ` and ${d.ts.length - 4} more` : list(d.ts.map(t => ctx.terms[t].term))}.`),

    T('vocab-quiet-lens', 'vocab', ctx => {
      const c = {}; ctx.whys.forEach(w => (w.lenses || []).forEach(l => (c[l] = c[l] || []).push(w.id)));
      const used = new Set(ctx.uses.map(u => u.lens));
      const cand = Object.entries(c).filter(([l, a]) => LENS[l] && a.length >= 5 && !used.has(l)).sort((a, b) => b[1].length - a[1].length)[0];
      if (!cand) return null;
      const gp = ctx.glossary.find(g => g.lens === cand[0]); if (!gp) return null;
      return { l: cand[0], n: cand[1].length, gp, ev: cand[1] };
    }, d => `You've picked ${LENS[d.l]} ${d.n} times without using any of its paired terms yet. One of its rows: ${d.gp.a.term} \u2194 ${d.gp.b.term}.`),

    T('vocab-generic', 'vocab', ctx => {
      const ws = ctx.whys.filter(w => w.text && w.text.trim()); if (ws.length < 8) return null;
      let best = null;
      for (const g of GENERIC) {
        const hit = ws.filter(w => new RegExp('\\b' + g + '\\b', 'i').test(w.text)); if (hit.length < 3) continue;
        if (!best || hit.length > best.hit.length) best = { g, hit };
      }
      if (!best) return null;
      const tc = {}; best.hit.forEach(w => (w.terms || []).forEach(t => { if (ctx.terms[t]) tc[t] = (tc[t] || 0) + 1; }));
      best.co = Object.entries(tc).sort((a, b) => b[1] - a[1]).slice(0, 2).map(([t]) => ctx.terms[t].term);
      best.n = ws.length; best.ev = best.hit.map(w => w.id); return best;
    }, d => `"${d.g}" appears in ${d.hit.length} of your ${d.n} written whys.${d.co.length ? ` On those views the terms you tapped were ${list(d.co)}, which may be what "${d.g}" means for you.` : ''}`),
  ];

  function runInsights(ctx, opts) {
    const o = opts || {}, ex = new Set(o.exclude || []), kinds = o.kinds ? new Set(o.kinds) : null, out = [];
    for (const t of INSIGHTS) {
      if (ex.has(t.id) || (kinds && !kinds.has(t.kind))) continue;
      try { if (t.guard(ctx)) out.push({ id: t.id, kind: t.kind, text: t.text(ctx), why: t.why(ctx) }); } catch (e) { /* a broken template never breaks the close card */ }
    }
    return out;
  }

  return { INSIGHTS, buildInsightCtx, runInsights, _h: { binomTail, hyperTail, permDiff, permRange, eraBand } };
})();
const INSIGHTS = INSIGHTS_MODULE.INSIGHTS;
const buildInsightCtx = INSIGHTS_MODULE.buildInsightCtx;
const runInsights = INSIGHTS_MODULE.runInsights;
if (typeof module !== 'undefined' && module.exports) module.exports = INSIGHTS_MODULE;
