#!/usr/bin/env python3
"""End-to-end tests for the built app (index.html) in headless Chromium, plus the node schedule sim.

  pip install playwright && python -m playwright install chromium
  python3 build.py && python3 tools/test_app.py [--shots /tmp/shots] [--chrome /path/to/chrome]

The browser is found automatically: --chrome / $CHROME, else Playwright's bundled Chromium, else
/usr/bin/google-chrome, else chromium / chromium-browser on the PATH.

Checks:
  a) first-run taste sort and a full daily session at 375x667, light and dark, with screenshots
  b) no precedent name or architect in DOM text, alt, title, aria-label or href before the reveal
  c) a reload mid-session resumes at the same step
  d) export -> import into an empty store gives the same event set; importing twice adds 0; a v2 dump imports
  e) the 365-day schedule simulation (tools/sim_schedule.js) passes
  f) regression checks from the build review: import validation, yearNote, 04:00 rollover resume,
     primary action above the fold at 375x667, chip taps keep the image, tap targets, Sunday look-back
"""
import argparse, functools, http.server, json, os, re, shutil, subprocess, sys, threading, time

from playwright.sync_api import sync_playwright

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
ap = argparse.ArgumentParser()
ap.add_argument('--shots', default='/tmp/shots')
ap.add_argument('--chrome', default=os.environ.get('CHROME'))
ap.add_argument('--file', default='index.html')
args = ap.parse_args()
os.makedirs(args.shots, exist_ok=True)

RESULTS = []


def check(name, ok, detail=''):
    RESULTS.append((name, bool(ok), detail))
    print(('PASS ' if ok else 'FAIL ') + name + (f'  ({detail})' if detail else ''))
    return ok


class Handler(http.server.SimpleHTTPRequestHandler):
    def __init__(self, *a, **k):
        super().__init__(*a, directory=ROOT, **k)

    def log_message(self, *a):
        pass


srv = http.server.ThreadingHTTPServer(('127.0.0.1', 0), Handler)
threading.Thread(target=srv.serve_forever, daemon=True).start()
URL = f'http://127.0.0.1:{srv.server_address[1]}/{args.file}'

# A fixed Monday, 10:00 local, so the plan is reproducible.
NOW = '2027-01-04T10:00:00'
INIT = "window.__DC_FAST=1; window.__DC_NOW=(function(){try{return localStorage.getItem('__dc_now')}catch(e){return null}})()||'%s';"

LEAK_JS = r"""(revealed) => {
  const bad = [];
  const forb = [];
  LIB.forEach(p => { if (revealed.includes(p.id)) return; [p.name, p.arch].forEach(s => { if (s && s.length > 3) forb.push([p.id, s]); }); });
  const blobs = [document.body.innerText, document.title];
  document.querySelectorAll('*').forEach(el => ['alt', 'title', 'aria-label', 'href', 'src'].forEach(a => { const v = el.getAttribute(a); if (v && !v.startsWith('data:')) blobs.push(v); }));
  const hay = blobs.join('\n').toLowerCase();
  forb.forEach(([id, s]) => { if (hay.includes(s.toLowerCase())) bad.push(id + ': ' + s); });
  // a credit link names the photo file, which usually names the building
  if (document.querySelector('#app .credit')) bad.push('credit line visible');
  return bad;
}"""


def find_chrome(pw):
    """Explicit flag/env, then Playwright's bundled Chromium, then system Chrome, then chromium."""
    if args.chrome:
        return args.chrome
    try:
        exe = pw.chromium.executable_path
        if exe and os.path.exists(exe):
            return None  # let Playwright use its own
    except Exception:
        pass
    for c in ('/usr/bin/google-chrome', '/usr/bin/google-chrome-stable'):
        if os.path.exists(c):
            return c
    for n in ('chromium', 'chromium-browser', 'google-chrome'):
        w = shutil.which(n)
        if w:
            return w
    sys.exit('No Chromium found: pip install playwright && python -m playwright install chromium, or pass --chrome.')


# The primary action (#next, or the last button in a sticky action row) must be fully on screen,
# above the bottom tab bar, without scrolling.
FOLD_JS = r"""() => {
  const b = document.getElementById('next'); if (!b) return {ok: true, none: true};
  const r = b.getBoundingClientRect(), tabs = document.getElementById('tabs').getBoundingClientRect();
  const limit = getComputedStyle(document.getElementById('tabs')).display === 'none' ? innerHeight : tabs.top;
  return {ok: r.top >= 0 && r.bottom <= limit + 0.5, bottom: Math.round(r.bottom), limit: Math.round(limit)};
}"""
# Tappable things in #app smaller than 44 px tall (inline text links inside prose are exempt).
TAP_JS = r"""() => {
  const bad = [];
  document.querySelectorAll('#app button, #app .chip, #app summary, #tabs button').forEach(el => {
    const r = el.getBoundingClientRect(); if (!r.width || !r.height) return;
    if (r.height < 43.5) bad.push((el.getAttribute('data-act') || el.tagName) + ':' + Math.round(r.height));
  });
  return bad;
}"""
FOLD = []
TAPS = []


def fold(page, tag):
    r = page.evaluate(FOLD_JS)
    if not r['ok']:
        FOLD.append(f"{tag} ({r['bottom']}>{r['limit']})")
    TAPS.extend(f'{tag} {x}' for x in page.evaluate(TAP_JS))


def leaks(page, revealed=()):
    return page.evaluate(LEAK_JS, list(revealed))


def shot(page, name):
    page.wait_for_timeout(320)  # let the 180-220 ms fades finish
    page.screenshot(path=os.path.join(args.shots, name + '.png'), full_page=False)


def phase(page):
    return page.evaluate("() => DC.S ? (DC.S.mode + ':' + (DC.S.mode==='daily' ? DC.S.steps[DC.S.i] : 'sort') + ':' + (DC.S.phase||'')) : ''")


def click_act(page, act, v=None):
    sel = f'[data-act="{act}"]' + (f'[data-v="{v}"]' if v is not None else '')
    page.locator(sel).first.click()


def play_read(page, tag, leak_list, reload_at_why=False):
    """Play the read step from first sight to the end of the reveal."""
    page.wait_for_selector('.pulse button')
    leak_list += leaks(page)
    shot(page, f'{tag}-01-first-sight')
    k = page.locator('[data-act="known"]').first.bounding_box()
    if k and k['y'] + k['height'] > 667 - 56:
        FOLD.append(f'{tag} first-sight "I know this" below the fold')
    if tag.endswith('dark'):
        page.locator('[data-act="known"]').first.click()
    page.locator('.pulse button').nth(5).click()
    page.wait_for_selector('.quiet', timeout=3000)
    shot(page, f'{tag}-02-quiet')
    page.wait_for_selector('[data-act="still"]', timeout=5000)
    leak_list += leaks(page)
    shot(page, f'{tag}-03-still')
    fold(page, f'{tag} still')
    page.locator('.pulse button').nth(6).click()
    click_act(page, 'still')
    page.wait_for_selector('[data-act="lens"]')
    if reload_at_why:
        before = phase(page)
        page.reload(); page.wait_for_selector('[data-act="lens"]', timeout=5000)
        check('reload mid-session resumes at the same step', phase(page) == before, before + ' -> ' + phase(page))
    click_act(page, 'lens', 'light'); click_act(page, 'lens', 'tectonics')
    page.locator('[data-act="opp"]').first.click()
    page.fill('[data-in="text"]', 'The way the light catches the wall')
    leak_list += leaks(page)
    shot(page, f'{tag}-04-why')
    fold(page, f'{tag} why')
    # a chip tap updates the sheet in place: the photo element is not re-created
    page.evaluate("document.querySelector('.stage img').__keep = 1")
    click_act(page, 'lens', 'site'); click_act(page, 'lens', 'site')
    if not page.evaluate("!!(document.querySelector('.stage img')||{}).__keep"):
        FOLD.append(f'{tag} why: chip tap re-created the image')
    click_act(page, 'why')
    page.wait_for_timeout(150)
    twist = page.evaluate('DC.S.plan.twist')
    if page.locator('[data-act="ring"]').count():
        page.locator('[data-act="ring"]').click(position={'x': 120, 'y': 80})
    elif page.locator('[data-act="submove"]').count():
        page.locator('[data-act="submove"]').first.click()
    elif page.locator('[data-in="ess"]').count():
        page.fill('[data-in="ess"]', 'stone light water silence time weight')
    elif page.locator('[data-act="fresp"]').count():
        click_act(page, 'fresp', 'holds')
    elif page.locator('[data-act="im"]').count():
        page.locator('[data-act="im"]').first.click()
    elif page.locator('[data-act="look"]').count():
        page.locator('[data-act="look"]').first.click()
    page.wait_for_timeout(100)
    leak_list += leaks(page)
    shot(page, f'{tag}-05-twist-{twist}')
    fold(page, f'{tag} twist {twist}')
    click_act(page, 'twist')
    page.wait_for_selector('[data-act="dec"]')
    page.evaluate("document.querySelector('.stage img').__keep = 1")
    page.locator('[data-act="dec"][data-v="1960"]').click()
    click_act(page, 'reg', 'canada')
    if not page.evaluate("!!(document.querySelector('.stage img')||{}).__keep"):
        FOLD.append(f'{tag} place: chip tap re-created the image')
    leak_list += leaks(page)
    shot(page, f'{tag}-06-place')
    fold(page, f'{tag} place')
    click_act(page, 'place')
    page.wait_for_selector('h1.display')
    shot(page, f'{tag}-07-reveal')
    yn = page.evaluate("(() => { const p = DC.readP(); const who = document.querySelector('.who').innerText; return {note: p.yearNote||'', who, year: String(p.year)} })()")
    if (yn['note'] and yn['note'].upper() in yn['who'].upper()) or yn['year'] not in yn['who']:
        FOLD.append(f"{tag} reveal label shows yearNote / lacks year: {yn['who'][:80]}")
    words = page.evaluate("() => { const u = document.querySelector('.sheet > ul.notes'); if (!u) return 0; const c = u.cloneNode(true); c.querySelectorAll('.label').forEach(x => x.remove()); return c.innerText.split(/\\s+/).filter(Boolean).length }")
    check(f'{tag}: reveal shows at most ~90 visible words of reading', words <= 90, f'{words} words')
    check(f'{tag}: re-Pulse starts unset', page.locator('.pulse button.on').count() == 0)
    page.locator('.pulse button').nth(4).click()
    click_act(page, 'reveal')


def play_rest(page, tag, leak_list):
    """Then & now / flash / pair / close, whatever today's plan has."""
    for _ in range(8):
        page.wait_for_timeout(150)
        st = phase(page)
        if ':thennow:' in st:
            shot(page, f'{tag}-08-thennow')
            page.locator('.pulse button').nth(4).click(); page.wait_for_selector('[data-act="change"]')
            click_act(page, 'change', 'same'); click_act(page, 'thennow')
        elif ':flash:' in st:
            leak_list += leaks(page, page.evaluate('Object.keys(DC.M.revealed)'))
            shot(page, f'{tag}-09-flash')
            page.locator('.pulse button').nth(3).click(); page.wait_for_selector('[data-act="flashnext"]')
            click_act(page, 'flashnext')
        elif ':pair:' in st:
            revealed = page.evaluate('Object.keys(DC.M.revealed)')
            leak_list += leaks(page, revealed)
            shot(page, f'{tag}-10-pair')
            un = page.evaluate("(() => { const pr = DC.S.plan.pair; return [pr.a, pr.b].filter(v => !DC.M.revealed[DC.lib.pidOf[v]] && DC.lib.pidOf[v] !== DC.S.plan.read.pid && DC.lib.view[v].hero) })()")
            if un:
                FOLD.append(f'{tag} pair shows the hero of an unmet building: {un}')
            click_act(page, 'pick', '-1')
            if page.locator('[data-act="tip"]').count():
                click_act(page, 'tip', 'light')
            click_act(page, 'pair')
            page.wait_for_selector('[data-act="pairnext"]')
            shot(page, f'{tag}-11-pair-reveal')
            click_act(page, 'pairnext')
        elif ':look:' in st:
            shot(page, f'{tag}-115-look')
            fold(page, f'{tag} look')
            if page.locator('[data-act="look"]').count():
                page.locator('[data-act="look"]').first.click()
            click_act(page, 'lookdone')
        elif ':close:' in st:
            page.wait_for_selector('.insight')
            shot(page, f'{tag}-12-close')
            return page.inner_text('#app')
    return ''


def tabs(page, tag):
    for t in ('taste', 'notebook', 'study', 'settings'):
        page.locator(f'[data-tab="{t}"]:visible').first.click(); page.wait_for_timeout(200)
        shot(page, f'{tag}-tab-{t}')
    page.locator('[data-tab="notebook"]:visible').first.click(); click_act(page, 'nbseg', 'words'); page.wait_for_timeout(150)
    shot(page, f'{tag}-tab-notebook-words')
    page.locator('[data-tab="study"]:visible').first.click(); page.wait_for_timeout(100)
    if page.locator('[data-act="study"]').count():
        page.locator('[data-act="study"]').first.click(); page.wait_for_timeout(200)
        shot(page, f'{tag}-tab-study-detail')
    page.locator('[data-tab="today"]:visible').first.click()


with sync_playwright() as pw:
    exe = find_chrome(pw)
    print('browser:', exe or 'playwright bundled chromium')
    browser = pw.chromium.launch(executable_path=exe, args=['--no-sandbox'])
    errors = []

    def new_page(scheme='light', now=NOW):
        ctx = browser.new_context(viewport={'width': 375, 'height': 667}, color_scheme=scheme, timezone_id='America/Edmonton',
                                  device_scale_factor=2, service_workers='block')
        ctx.add_init_script(INIT % now)
        pg = ctx.new_page()
        pg.on('pageerror', lambda e: errors.append(f'{scheme}: {e}'))
        pg.on('console', lambda m: errors.append(f'{scheme} console: {m.text}') if m.type == 'error' and 'favicon' not in m.text and '404' not in m.text else None)
        pg.goto(URL); pg.wait_for_selector('#app button')
        return ctx, pg

    # ---- light: first-run sort, then the day's session
    ctx, page = new_page('light')
    leak_list = []
    shot(page, 'light-00-welcome')
    t0 = time.time()
    click_act(page, 'startsort')
    n_items = page.evaluate('DC.S.items.length'); n_pairs = page.evaluate('DC.S.pairs.length')
    for i in range(n_items):
        page.wait_for_selector('.pulse button')
        if i == 0:
            shot(page, 'light-sort-01-pulse')
        leak_list += leaks(page)
        page.locator('.pulse button').nth((i * 3) % 7).click()
    for i in range(n_pairs):
        page.wait_for_selector('.five button')
        if i == 0:
            shot(page, 'light-sort-02-pair')
        leak_list += leaks(page)
        page.locator('.five button').nth((i * 2) % 5).click()
    page.wait_for_selector('[data-act="sortdone"]')
    shot(page, 'light-sort-03-done')
    leak_list += leaks(page)
    m = page.evaluate('({sort:DC.M.n.sort, pairs:DC.M.pairs.length, revealed:Object.keys(DC.M.revealed).length})')
    check('first-run sort logs pulses and pairs, reveals nothing', m['sort'] == n_items and m['pairs'] == n_pairs and m['revealed'] == 0, json.dumps(m))
    click_act(page, 'sortdone')
    play_read(page, 'light', leak_list, reload_at_why=True)
    close = play_rest(page, 'light', leak_list)
    check('light: session reaches the close card with a Tomorrow line', 'Tomorrow:' in close)
    check('no name or architect before reveal (light, sort + session)', not leak_list, '; '.join(sorted(set(leak_list)))[:300])
    day_ev = page.evaluate("DC.ev('day').filter(e=>e.complete).length")
    check('day event logged once', day_ev == 1, str(day_ev))
    page.reload(); page.wait_for_selector('.insight')
    check('after reload the finished day shows the done card (hard stop)', ':close:' in phase(page))
    tabs(page, 'light')

    # ---- export -> import into an empty store
    exp = page.evaluate('DC.exportText()')
    ids = sorted(e['id'] for e in json.loads(exp)['store']['events'])
    ctx2, p2 = new_page('light')
    r1 = p2.evaluate('(t) => DC.importText(t)', exp)
    ids2 = sorted(p2.evaluate('DC.store.events.map(e=>e.id)'))
    check('export -> import into empty store gives the same event set', ids == ids2 and r1['added'] == len(ids), f"{len(ids)} events, added {r1['added']}")
    r2 = p2.evaluate('(t) => DC.importText(t)', exp)
    check('importing the same backup twice adds 0', r2['added'] == 0 and r2['dup'] == len(ids), json.dumps(r2))
    p2.reload(); p2.wait_for_selector('#app button')
    check('imported events persist after reload', p2.evaluate('DC.store.events.length') == len(ids))
    v2 = {'days': {'2026-11-01': True}, 'ratings': {'salk': {'r': 5, 'lenses': ['light', 'principles'], 'text': 'the channel', 'date': '2026-11-01', 'r2': 4,
                                                             'revisits': [{'date': '2026-11-20', 'r': 4, 'text': 'still'}]}},
          'pairs': [{'win': 'salk', 'lose': 'kimbell', 'lens': 'material', 'text': 'x', 'date': '2026-11-01'}], 'notes': {'salk': 'fix'}, 'place': {'salk': {'0': 1}},
          'deep': {}, 'tech': {}, 'defend': []}
    ctx3, p3 = new_page('light')
    a = p3.evaluate('(t) => DC.importText(t)', json.dumps(v2))
    b = p3.evaluate('(t) => DC.importText(t)', json.dumps(v2))
    blind = p3.evaluate("DC.store.events.filter(e=>e.k==='pulse'&&e.ctx==='blind')[0].p")
    check('raw v2 dump imports (rating 5 -> Pulse +3), and twice adds 0', a['added'] >= 8 and b['added'] == 0 and blind == 3, f"added {a['added']} then {b['added']}")
    ctx2.close(); ctx3.close()

    # ---- a later day with history: flash / Then & now get exercised (day 8 after the first session)
    page.evaluate("localStorage.setItem('__dc_now','2027-01-11T10:00:00')"); page.reload(); page.wait_for_selector('#app button')
    plan = page.evaluate('({f:!!DC.S.plan.flash, t:!!DC.S.plan.thennow, steps:DC.S.steps})')
    if page.locator('[data-act="begin"]').count():
        click_act(page, 'begin')
    revealed = page.evaluate('Object.keys(DC.M.revealed)')
    l2 = []
    play_read(page, 'light-day8', l2)
    close = play_rest(page, 'light-day8', l2)
    check('day 8: session with a flash completes', 'Tomorrow:' in close and plan['f'], json.dumps(plan))

    # ---- day 22: Then & now is due for the first day's building
    page.evaluate("localStorage.setItem('__dc_now','2027-01-26T10:00:00')"); page.reload(); page.wait_for_selector('#app button')
    plan = page.evaluate('({t:!!DC.S.plan.thennow, steps:DC.S.steps})')
    if page.locator('[data-act="begin"]').count():
        click_act(page, 'begin')
    play_read(page, 'light-day22', l2)
    close = play_rest(page, 'light-day22', l2)
    check('day 22: Then & now appears and the session completes', plan['t'] and 'Tomorrow:' in close and page.evaluate("DC.ev('revisit').length") >= 1, json.dumps(plan))

    # ---- every twist (and the Saturday drawing flow), forced one at a time
    for i, tw in enumerate(['essence', 'filter', 'imagine', 'drawing', 'subtract', 'subtract-ring']):
        page.evaluate("localStorage.setItem('__dc_now','2027-02-%02dT10:00:00')" % (i + 1)); page.reload(); page.wait_for_selector('#app button')
        page.evaluate('''(tw) => { const S = DC.newSession(DC.gameDay()); S.plan.twist = tw === 'subtract-ring' ? 'subtract' : tw;
            if (tw === 'drawing') { const p = DC.lib.all.find(p => DC.M.revealed[p.id] && p.views.some(v => DC.DRAWING_TYPES[v.type]))
              || DC.lib.all.find(p => p.views.some(v => DC.DRAWING_TYPES[v.type]));
              S.plan.kind = 'drawing'; S.plan.read = {pid: p.id, view: p.views.find(v => DC.DRAWING_TYPES[v.type]).vid, reread: true};
              const used = {}; used[p.id] = 1; S.plan.pair = DC.pickPair(S.day, DC.lib.live, DC.M, DC.lib, used, p.id);
              if (!S.plan.pair) S.steps = S.steps.filter(x => x !== 'pair'); }
            if (tw === 'subtract-ring') { DC.__sub = DC.subMoves; DC.subMoves = () => null; }
            S.i = 1; S.t0 = Date.now(); DC.S = S; DC.commit(); DC.render(); }''', tw)
        lt = []
        if tw == 'subtract':
            check('subtract uses the design-move chips, without "nothing" or the ring', page.evaluate("!!DC.subMoves(DC.readP())"))
        play_read(page, f'twist-{tw}', lt)
        if tw == 'subtract':
            ev = page.evaluate("DC.ev('subtract').slice(-1)[0]")
            check('subtract logs the chosen move', bool(ev and ev.get('move')), json.dumps(ev)[:200])
        if tw == 'subtract-ring':
            page.evaluate("DC.subMoves = DC.__sub")
        if tw == 'drawing':
            ctxs = page.evaluate("DC.ev('pulse').filter(e => e.id.startsWith(DC.S.salt)).map(e => e.ctx)")
            check('Saturday drawing Pulses are kept out of first-sight and canon contexts', 'blind' not in ctxs and 'drawing' in ctxs, json.dumps(ctxs))
        close = play_rest(page, f'twist-{tw}', lt)
        twn = 'subtract' if tw == 'subtract-ring' else tw
        check(f'twist {tw}: plays through and logs its event', 'Tomorrow:' in close and page.evaluate("(tw) => DC.ev('twist').some(e => e.twist === tw)", twn))

    # ---- Sunday: the look-back is its own step after the pair, with thumbnails
    page.evaluate("localStorage.setItem('__dc_now','2027-02-07T10:00:00')"); page.reload(); page.wait_for_selector('#app button')
    steps = page.evaluate('DC.S.steps')
    check('Sunday: look-back comes after the pair, not inside the read', 'look' in steps and steps.index('look') > steps.index('read') and page.evaluate("DC.S.plan.twist") != 'look', json.dumps(steps))
    if page.locator('[data-act="begin"]').count():
        click_act(page, 'begin')
    lt = []
    play_read(page, 'sunday', lt)
    page.wait_for_timeout(150)
    while ':look:' not in phase(page) and ':close:' not in phase(page):
        st = phase(page)
        if ':pair:' in st:
            click_act(page, 'pick', '1'); click_act(page, 'pair'); page.wait_for_selector('[data-act="pairnext"]'); click_act(page, 'pairnext')
        elif ':flash:' in st:
            page.locator('.pulse button').nth(3).click(); page.wait_for_selector('[data-act="flashnext"]'); click_act(page, 'flashnext')
        elif ':thennow:' in st:
            page.locator('.pulse button').nth(4).click(); page.wait_for_selector('[data-act="change"]'); click_act(page, 'change', 'same'); click_act(page, 'thennow')
        page.wait_for_timeout(150)
    thumbs = page.locator('.lookback .th img').count()
    check('Sunday look-back shows thumbnails', thumbs >= 1, f'{thumbs} thumbnails')
    close = play_rest(page, 'sunday', lt)
    check('Sunday session completes and logs the look-back', 'Tomorrow:' in close and page.evaluate("DC.ev('look').length") >= 1)

    # ---- Place it chance baseline comes from the library (about half Canadian), not 1 in 8
    b = page.evaluate("DC.placeBaseline(DC.lib.live, [])")
    check('Place it baseline: best constant region from the library', b['region'] == 'canada' and 0.4 < b['regionShare'] < 0.6 and b['decadeErr'] > 0, json.dumps(b))

    # ---- canon: sorted by the number it shows
    page.locator('[data-tab="taste"]:visible').first.click(); page.wait_for_timeout(150)
    vals = page.evaluate("[...document.querySelectorAll('.canon b')].map(b => parseFloat(b.textContent.replace('\u2212', '-')))")
    check('canon list is sorted by the score it displays', len(vals) >= 2 and all(vals[i] >= vals[i + 1] for i in range(len(vals) - 1)), json.dumps(vals))
    page.locator('[data-tab="today"]:visible').first.click()
    check('no name before reveal (later days and forced twists)', not l2, '; '.join(sorted(set(l2)))[:300])
    ctx.close()

    # ---- import validation: malformed events are repaired or rejected, and Notebook never crashes
    ctx4, p4 = new_page('light')
    bad = {'v': 4, 'events': [
        {'id': 'nodaynoday', 'k': 'why', 't': '2027-01-01T18:00:00Z', 'text': 'hi'},
        {'id': 'badday0001', 'k': 'why', 't': '2027-01-02T18:00:00Z', 'day': 'yesterday', 'text': 'bad day'},
        {'id': 'notime0001', 'k': 'why', 'day': '2027-01-02', 'text': 'no time'},
        {'id': 'pulsenop01', 'k': 'pulse', 't': '2027-01-02T18:00:00Z', 'day': '2027-01-02', 'ctx': 'blind'},
        {'id': 'textobj001', 'k': 'why', 't': '2027-01-02T18:00:00Z', 'day': '2027-01-02', 'text': {'x': 1}},
        None, 7, 'x']}
    r = p4.evaluate('(t) => DC.importText(t)', json.dumps(bad))
    day = p4.evaluate("(DC.ix.byId['nodaynoday']||{}).day")
    check('import: an event without a day gets one from its time; malformed ones are counted bad', r['added'] == 2 and r['bad'] == 6 and day == '2027-01-01', json.dumps(r) + ' day=' + str(day))
    p4.reload(); p4.wait_for_selector('#app button')
    p4.locator('[data-tab="notebook"]:visible').first.click(); p4.wait_for_timeout(200)
    txt = p4.inner_text('#app')
    check('Notebook renders after a messy import (and after reload)', 'In your words' in txt and 'hi' in txt and 'went wrong' not in txt, txt[:120])
    # a stored event that slipped past validation (written directly) still can't blank the Notebook
    p4.evaluate("DC.store.events.push({id:'rawbad0001', k:'revisit', t:'x', day:undefined, change:'more'}); DC.render()")
    check('Notebook survives a corrupt stored event', 'In your words' in p4.inner_text('#app'))
    ctx4.close()

    # ---- 04:00 rollover: a session begun at 03:50 and reopened at 04:10 resumes; no orphan blind Pulse
    ctx5, p5 = new_page('light', '2027-01-05T03:50:00')
    click_act(p5, 'skipsort'); p5.wait_for_selector('.pulse button')
    d0 = p5.evaluate('DC.S.day'); pid = p5.evaluate('DC.S.plan.read.pid')
    p5.locator('.pulse button').nth(5).click(); p5.wait_for_selector('[data-act="still"]', timeout=5000)
    p5.evaluate("localStorage.setItem('__dc_now','2027-01-05T04:10:00')"); p5.reload(); p5.wait_for_selector('#app button')
    st = p5.evaluate('({day:DC.S.day, today:DC.gameDay(), pid:DC.S.plan.read.pid, step:DC.S.steps[DC.S.i]})')
    check('rollover: a session begun before 04:00 resumes after it', st['day'] == d0 and st['pid'] == pid and st['step'] == 'read' and st['today'] != d0, json.dumps(st))
    click_act(p5, 'still'); p5.wait_for_selector('[data-act="lens"]')
    click_act(p5, 'lens', 'light'); click_act(p5, 'why'); p5.wait_for_timeout(150)
    if p5.locator('[data-act="twistskip"]').count():
        click_act(p5, 'twistskip')
    else:
        p5.evaluate("DC.S.cur.skipped=true; DC.act.twist()")
    p5.wait_for_selector('[data-act="dec"]'); p5.locator('[data-act="dec"][data-v="1960"]').click(); click_act(p5, 'reg', 'canada'); click_act(p5, 'place')
    p5.wait_for_selector('h1.display'); p5.locator('.pulse button').nth(4).click(); click_act(p5, 'reveal')
    play_rest(p5, 'rollover', [])
    orphans = p5.evaluate("Object.keys(DC.M.byPid).filter(pid => DC.M.byPid[pid].blind && !DC.M.revealed[pid]).length")
    check('rollover: the resumed building is revealed (no orphan blind Pulse)', orphans == 0 and p5.evaluate(f"!!DC.M.revealed['{pid}']"), f'{orphans} orphans')
    if p5.locator('[data-act="newday"]').count():
        click_act(p5, 'newday')
    check('rollover: after finishing, today gets its own new session', p5.evaluate('DC.S.day === DC.gameDay() && !DC.S.closed'))
    ctx5.close()

    # ---- the single phone file opens from file:// with inlined images and no service worker
    pctx = browser.new_context(viewport={'width': 375, 'height': 667}, timezone_id='America/Edmonton')
    pctx.add_init_script(INIT % NOW)
    pp = pctx.new_page(); perr = []
    pp.on('pageerror', lambda e: perr.append(str(e)))
    pp.goto('file://' + os.path.join(ROOT, 'dist/daily-crit-phone.html')); pp.wait_for_selector('#app button')
    click_act(pp, 'skipsort'); pp.wait_for_selector('.pulse button')
    info = pp.evaluate("({phone:BUILD.phone, data:document.querySelector('.stage img').src.startsWith('data:image/jpeg'), sw:!!(navigator.serviceWorker&&navigator.serviceWorker.controller), leak:document.querySelector('.stage img').alt})")
    shot(pp, 'phone-file-first-sight')
    check('phone file: loads offline from file://, images inlined, no service worker, no errors', info['phone'] and info['data'] and not info['sw'] and not perr, json.dumps(info) + ' ' + '; '.join(perr)[:200])
    pctx.close()

    # ---- dark: skip the sort, play a full session, screenshot tabs
    ctx, page = new_page('dark')
    shot(page, 'dark-00-welcome')
    click_act(page, 'skipsort')
    ld = []
    play_read(page, 'dark', ld)
    close = play_rest(page, 'dark', ld)
    check('dark: full session completes', 'Tomorrow:' in close)
    check('no name or architect before reveal (dark)', not ld, '; '.join(sorted(set(ld)))[:300])
    secs = page.evaluate("DC.ev('day')[0].secs")
    tabs(page, 'dark')
    ctx.close()

    # ---- desktop layout snapshot
    dctx = browser.new_context(viewport={'width': 1280, 'height': 800}, timezone_id='America/Edmonton', service_workers='block')
    dctx.add_init_script(INIT % NOW)
    dp = dctx.new_page(); dp.on('pageerror', lambda e: errors.append(f'desktop: {e}'))
    dp.goto(URL); dp.wait_for_selector('#app button'); click_act(dp, 'skipsort'); dp.wait_for_selector('.pulse button')
    dp.keyboard.press('5'); dp.wait_for_selector('.quiet'); dp.wait_for_selector('[data-act="still"]', timeout=5000)
    dp.keyboard.press('Enter'); dp.wait_for_selector('[data-act="lens"]')
    shot(dp, 'desktop-why')
    check('desktop keyboard: 1-7 sets the Pulse and Enter advances', ':why' in phase(dp))
    dctx.close()

    check('primary action above the fold at 375x667 on every session step', not FOLD, '; '.join(FOLD)[:600])
    check('tap targets at least 44 px tall', not TAPS, '; '.join(sorted(set(TAPS)))[:600])
    check('no page errors', not errors, '; '.join(errors)[:400])
    browser.close()
srv.shutdown()

# ---- 365-day schedule simulation
sim = subprocess.run(['node', os.path.join(ROOT, 'tools/sim_schedule.js'), '365', '7', '0.3'], capture_output=True, text=True)
try:
    sj = json.loads(sim.stdout[:sim.stdout.rindex('}') + 1])
except Exception:
    sj = {}
check('365-day schedule simulation with skipped days', sim.returncode == 0,
      f"played {sj.get('played')}, flashes {sj.get('flashes')}, Then & now {sj.get('thenNow')}, failures {sj.get('failures')}" + (sim.stdout[-300:] if sim.returncode else ''))

passed = sum(1 for r in RESULTS if r[1])
print(f'\n{passed}/{len(RESULTS)} checks passed. Screenshots in {args.shots}')
sys.exit(0 if passed == len(RESULTS) else 1)
