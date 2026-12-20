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
# "My take" (Claude's opinion) anywhere in #app.
TAKE_JS = r"""() => /My take/.test(document.getElementById('app').innerText) || !!document.querySelector('#app .take')"""
# Visible reading words on the reveal: the notes list plus the take's lead (labels and closed "more" excluded).
REVEAL_WORDS_JS = r"""() => { let n = 0; document.querySelectorAll('.sheet > ul.notes, .sheet > .take > p.prose').forEach(u => {
  const c = u.cloneNode(true); c.querySelectorAll('.label').forEach(x => x.remove()); n += c.innerText.split(/\s+/).filter(Boolean).length }); return n }"""
FOLD = []
TAPS = []
GAL = []   # gallery problems: present where it shouldn't be, missing where it should, or leaking

# The view gallery on a step: how many slides, whether it is blind, and anything that could name the
# building in a blind gallery (src not a hashed/inlined image, alt not the view's alt_blind, any
# caption or credit).
GAL_JS = r"""() => {
  const g = document.querySelector('#app .gal'); if (!g) return null;
  const blind = g.getAttribute('data-blind') === '1', bad = [];
  const slides = [...g.querySelectorAll('.gal-slide')];
  slides.forEach(s => {
    const vid = s.getAttribute('data-vid'), v = DC.lib.view[vid], im = s.querySelector('img');
    if (!im) { bad.push(vid + ': no image'); return; }
    if (blind) {
      const src = im.getAttribute('src') || '';
      if (!(src.startsWith('data:') || /^img\/[0-9a-f]{12}\.jpg$/.test(src))) bad.push(vid + ': src ' + src);
      if (im.getAttribute('alt') !== v.alt_blind) bad.push(vid + ': alt is not alt_blind');
      if (s.querySelector('figcaption, .credit, a')) bad.push(vid + ': caption or credit shown blind');
    }
  });
  const r = g.querySelector('.gal-img').getBoundingClientRect();
  return {n: slides.length, blind, bad, h: Math.round(r.height), vids: slides.map(s => s.getAttribute('data-vid')),
          pid: DC.lib.pidOf[slides[0].getAttribute('data-vid')]};
}"""


def gal(page, tag, want):
    """want: None = no gallery on this step; True = a gallery of all the read building's views."""
    g = page.evaluate(GAL_JS)
    if want is None:
        if g is not None:
            GAL.append(f'{tag}: gallery shown during the gut check')
        return g
    if g is None:
        GAL.append(f'{tag}: no gallery'); return g
    n = page.evaluate("(pid) => DC.lib.byId[pid].views.length", g['pid'])
    if g['n'] != n:
        GAL.append(f"{tag}: gallery has {g['n']} of {n} views")
    if g['bad']:
        GAL.append(f"{tag}: " + '; '.join(g['bad'])[:200])
    if g['h'] < 120:
        GAL.append(f"{tag}: gallery only {g['h']} px tall")
    return g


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
    gal(page, f'{tag} first-sight', None)
    k = page.locator('[data-act="known"]').first.bounding_box()
    if k and k['y'] + k['height'] > 667 - 56:
        FOLD.append(f'{tag} first-sight "I know this" below the fold')
    if tag.endswith('dark'):
        page.locator('[data-act="known"]').first.click()
    page.locator('.pulse button').nth(5).click()
    page.wait_for_selector('.quiet', timeout=3000)
    shot(page, f'{tag}-02-quiet')
    gal(page, f'{tag} quiet', None)
    page.wait_for_selector('[data-act="still"]', timeout=5000)
    leak_list += leaks(page)
    shot(page, f'{tag}-03-still')
    gal(page, f'{tag} still', None)
    fold(page, f'{tag} still')
    page.locator('.pulse button').nth(6).click()
    click_act(page, 'still')
    # Feel: right after "Still there?", before Why, still on the one photo (no strip yet)
    page.wait_for_selector('[data-act="feel"]')
    check(f'{tag}: Feel comes after Still there? and before Why', phase(page).endswith(':read:feel')
          and 'How does this make you feel?' in page.inner_text('#app') and not page.locator('[data-act="lens"]').count(), phase(page))
    leak_list += leaks(page)
    gal(page, f'{tag} feel', None)
    check(f'{tag}: Feel shows a single photo', page.locator('#app img').count() == 1, str(page.locator('#app img').count()))
    page.evaluate("document.querySelector('#app .stage img').__keep = 1")
    click_act(page, 'feel', 'calm'); click_act(page, 'feel', 'curiosity')
    if not page.evaluate("!!(document.querySelector('#app .stage img')||{}).__keep"):
        FOLD.append(f'{tag} feel: chip tap re-created the image')
    shot(page, f'{tag}-035-feel')
    fold(page, f'{tag} feel')
    click_act(page, 'feelnext')
    page.wait_for_selector('[data-act="lens"]')
    fe = page.evaluate("(DC.ix.byId[DC.S.salt + '-feel'] || null)")
    check(f'{tag}: Feel logs a feel event', bool(fe) and fe['k'] == 'feel' and fe['feels'] == ['calm', 'curiosity'] and fe.get('pid') and fe.get('view'), json.dumps(fe)[:200])
    q = page.inner_text('#app .sheet .q')
    check(f'{tag}: Why quotes the feeling', 'calm and curiosity' in q and 'What in the building' in q, q)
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
    drawing = page.evaluate("DC.S.plan.kind === 'drawing'")
    gal(page, f'{tag} why', None if drawing else True)
    # a chip tap updates the sheet in place: the photo element is not re-created
    page.evaluate("document.querySelector('#app .gal img, #app .stage img').__keep = 1")
    click_act(page, 'lens', 'site'); click_act(page, 'lens', 'site')
    if not page.evaluate("!!(document.querySelector('#app .gal img, #app .stage img')||{}).__keep"):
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
    ring = page.locator('[data-act="ring"]').count() > 0
    gal(page, f'{tag} twist {twist}', None if (drawing or ring) else True)
    click_act(page, 'twist')
    page.wait_for_selector('[data-act="dec"]')
    page.evaluate("document.querySelector('#app .gal img, #app .stage img').__keep = 1")
    page.locator('[data-act="dec"][data-v="1960"]').click()
    click_act(page, 'reg', 'canada')
    if not page.evaluate("!!(document.querySelector('#app .gal img, #app .stage img')||{}).__keep"):
        FOLD.append(f'{tag} place: chip tap re-created the image')
    leak_list += leaks(page)
    shot(page, f'{tag}-06-place')
    fold(page, f'{tag} place')
    gal(page, f'{tag} place', None if drawing else True)
    take_before = page.evaluate(TAKE_JS)
    click_act(page, 'place')
    page.wait_for_selector('h1.display')
    has_take = page.evaluate("!!DC.readP().take")
    take_at_reveal = page.evaluate(TAKE_JS)
    shot(page, f'{tag}-07-reveal')
    fold(page, f'{tag} reveal')
    g = page.evaluate(GAL_JS)
    if not g or g['blind']:
        GAL.append(f'{tag} reveal: no named gallery')
    yn = page.evaluate("(() => { const p = DC.readP(); const who = document.querySelector('.who').innerText; return {note: p.yearNote||'', who, year: String(p.year)} })()")
    if (yn['note'] and yn['note'].upper() in yn['who'].upper()) or yn['year'] not in yn['who']:
        FOLD.append(f"{tag} reveal label shows yearNote / lacks year: {yn['who'][:80]}")
    words = page.evaluate("() => { const u = document.querySelector('.sheet > ul.notes'); if (!u) return 0; const c = u.cloneNode(true); c.querySelectorAll('.label').forEach(x => x.remove()); return c.innerText.split(/\\s+/).filter(Boolean).length }")
    check(f'{tag}: reveal shows at most ~90 visible words of reading', words <= 90, f'{words} words')
    check(f'{tag}: re-Pulse starts unset', page.locator('.pulse button.on').count() == 0)
    yt = page.evaluate("[...document.querySelectorAll('#app .sheet .you')].map(x => x.textContent).join('|')")
    check(f'{tag}: reveal shows the feeling in the "you" colour', 'calm and curiosity' in yt, yt)
    page.locator('.pulse button').nth(4).click()
    page.wait_for_timeout(100)
    take_after = page.evaluate(TAKE_JS)
    check(f'{tag}: "My take" is not in the DOM before the reveal, nor before the re-Pulse, and is after',
          not take_before and not take_at_reveal and (take_after or not has_take),
          f'before {take_before}, at reveal {take_at_reveal}, after re-Pulse {take_after}, has take {has_take}')
    if take_after:
        shot(page, f'{tag}-07b-reveal-take')
        fold(page, f'{tag} reveal with take')
        w2 = page.evaluate(REVEAL_WORDS_JS)
        check(f'{tag}: reveal with "My take" still shows at most ~90 visible words', w2 <= 90, f'{w2} words')
        page.evaluate("document.querySelector('#app .take').scrollIntoView({block: 'center'})")
        shot(page, f'{tag}-07c-reveal-take-scrolled')
    click_act(page, 'reveal')


def do_thennow(page, tag=None):
    page.locator('.pulse button').nth(4).click(); page.wait_for_selector('[data-act="tnfeel"]')
    if tag:
        shot(page, f'{tag}-085-thennow-feel'); fold(page, f'{tag} thennow feel')
    click_act(page, 'feel', 'stillness'); click_act(page, 'tnfeel')
    page.wait_for_selector('[data-act="change"]')
    if tag:
        shot(page, f'{tag}-086-thennow-ask'); fold(page, f'{tag} thennow ask')
    click_act(page, 'change', 'same'); click_act(page, 'thennow')


def play_rest(page, tag, leak_list):
    """Then & now / flash / pair / close, whatever today's plan has."""
    for _ in range(8):
        page.wait_for_timeout(150)
        st = phase(page)
        if ':thennow:' in st:
            shot(page, f'{tag}-08-thennow')
            do_thennow(page, tag)
        elif ':flash:' in st:
            leak_list += leaks(page, page.evaluate('Object.keys(DC.M.revealed)'))
            shot(page, f'{tag}-09-flash')
            page.locator('.pulse button').nth(3).click(); page.wait_for_selector('[data-act="flashnext"]')
            click_act(page, 'flashnext')
        elif ':pair:' in st:
            revealed = page.evaluate('Object.keys(DC.M.revealed)')
            leak_list += leaks(page, revealed)
            shot(page, f'{tag}-10-pair')
            gal(page, f'{tag} pair', None)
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
        n0 = page.evaluate("DC.ev('feel').filter(e => e.ctx === 'study').length")
        page.locator('[data-act="sfeel"][data-v="warmth"]').click(); page.wait_for_timeout(100)
        page.locator('[data-act="sfeelsave"]').click(); page.wait_for_timeout(150)
        n1 = page.evaluate("DC.ev('feel').filter(e => e.ctx === 'study').length")
        check(f'{tag}: Study offers Feel and logs it', n1 == n0 + 1 and 'warmth' in page.inner_text('#app'), f'{n0} -> {n1}')
        page.evaluate("document.querySelector('[data-act=\"sfeelsave\"], #app .sig .you').scrollIntoView({block:'center'})")
        shot(page, f'{tag}-tab-study-feel')
        if not page.locator('#app .gal').count():
            GAL.append(f'{tag} study: no gallery')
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
            gal(page, 'sort pulse', None)
        leak_list += leaks(page)
        page.locator('.pulse button').nth((i * 3) % 7).click()
    for i in range(n_pairs):
        page.wait_for_selector('.five button')
        if i == 0:
            shot(page, 'light-sort-02-pair')
            gal(page, 'sort pair', None)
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
    tnf = page.evaluate("DC.ev('feel').filter(e => e.ctx === 'revisit').length")
    check('day 22: Then & now asks how it feels now and logs it', tnf >= 1 if plan['t'] else True, str(tnf))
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
            do_thennow(page)
        page.wait_for_timeout(150)
    thumbs = page.locator('.lookback .th img').count()
    check('Sunday look-back shows thumbnails', thumbs >= 1, f'{thumbs} thumbnails')
    close = play_rest(page, 'sunday', lt)
    check('Sunday session completes and logs the look-back', 'Tomorrow:' in close and page.evaluate("DC.ev('look').length") >= 1)

    # ---- view gallery: subtract.moveViews narrows the chips and turns the gallery; the full-screen
    # viewer stays blind; the reveal's notes follow the view shown
    page.evaluate("localStorage.setItem('__dc_now','2027-02-09T10:00:00')"); page.reload(); page.wait_for_selector('#app button')
    gi = page.evaluate('''() => {
      const p = DC.lib.all.find(p => p.views.length >= 3 && p.subtract && !Array.isArray(p.subtract) && (DC.subMoves(p)||[]).length >= 3
        && p.views.some(v => !v.hero && v.ph && v.ph.length));
      if (!p) return null;
      const others = p.views.filter(v => !v.hero), target = others.find(v => v.ph && v.ph.length), other = others.find(v => v.vid !== target.vid);
      const moves = DC.subMoves(p);
      p.subtract.moveViews = [other.vid, null, target.vid];
      const S = DC.newSession(DC.gameDay()); S.plan.twist = 'subtract'; S.plan.kind = 'read'; S.plan.read = {pid: p.id, view: p.hero.vid};
      const used = {}; used[p.id] = 1; S.plan.pair = DC.pickPair(S.day, DC.lib.live, DC.M, DC.lib, used, p.id);
      if (!S.plan.pair) S.steps = S.steps.filter(x => x !== 'pair');
      S.i = 1; S.t0 = Date.now(); DC.S = S; DC.commit(); DC.render();
      return {pid: p.id, target: target.vid, other: other.vid, moves, tph: target.ph[0][1], hph: p.hero.ph[0][1]};
    }''')
    lg = []
    if check('gallery test: a precedent with 3+ views, 3+ moves and notes on a second view exists', gi is not None):
        page.wait_for_selector('.pulse button'); page.locator('.pulse button').nth(4).click()
        page.wait_for_selector('[data-act="still"]', timeout=5000); click_act(page, 'still')
        page.wait_for_selector('[data-act="feelnone"]'); click_act(page, 'feelnone')
        page.wait_for_selector('[data-act="lens"]')
        fe = page.evaluate("DC.ix.byId[DC.S.salt + '-feel']")
        check('Feel: "Nothing much" answers in one tap and logs none', fe and fe.get('none') and fe['feels'] == [], json.dumps(fe)[:160])
        check('Why without a feeling falls back to the Pulse', 'What did it?' in page.inner_text('#app .sheet .q'))
        click_act(page, 'lens', 'form'); click_act(page, 'why')
        page.wait_for_selector('[data-act="submove"]')
        chips = page.locator('[data-act="submove"]').all_inner_texts()
        check('subtract: with moveViews on 2+ moves, only those moves are offered', chips == [gi['moves'][0], gi['moves'][2]], json.dumps(chips))
        page.locator('[data-act="submove"]').nth(1).click(); page.wait_for_timeout(900)
        r = page.evaluate('''() => { const t = document.querySelector('#app .gal-track'), i = Math.round(t.scrollLeft / t.clientWidth);
          return {gv: DC.S.cur.gv, shown: t.children[i].getAttribute('data-vid'), n: document.querySelector('#app .gal-n').textContent} }''')
        check('subtract: choosing a move turns the gallery to the view that shows it', r['gv'] == gi['target'] and r['shown'] == gi['target'], json.dumps(r))
        lg += leaks(page)
        shot(page, 'gallery-01-subtract-jump')
        fold(page, 'gallery subtract')
        page.locator(f'#app .gal-slide[data-vid="{gi["target"]}"] .gal-img').click()
        page.wait_for_selector('.viewer')
        page.wait_for_timeout(250)
        lg += leaks(page)
        vw = page.evaluate('''() => ({alts: [...document.querySelectorAll('.viewer img')].map(i => i.alt), cap: !!document.querySelector('.viewer .vw-cap'),
          n: document.querySelector('.vw-n').textContent})''')
        shot(page, 'gallery-02-viewer-blind')
        page.keyboard.press('Escape'); page.wait_for_timeout(150)
        alts = page.evaluate("(pid) => DC.lib.byId[pid].views.map(v => v.alt_blind)", gi['pid'])
        check('full-screen viewer opens on the tapped view, blind (alt_blind only, no captions), Escape closes',
              sorted(vw['alts']) == sorted(alts) and not vw['cap'] and vw['n'].startswith(str(page.evaluate("(pid) => DC.lib.byId[pid].views.map(v=>v.vid)", gi['pid']).index(gi['target']) + 1))
              and not page.locator('.viewer').count(), json.dumps(vw)[:200])
        click_act(page, 'twist'); page.wait_for_selector('[data-act="dec"]')
        page.locator('[data-act="dec"][data-v="1960"]').click(); click_act(page, 'reg', 'canada')
        lg += leaks(page)
        click_act(page, 'place'); page.wait_for_selector('h1.display'); page.wait_for_timeout(300)
        notes = lambda: page.evaluate("document.querySelector('#app .sheet').textContent")
        a = gi['tph'] in notes()
        shot(page, 'gallery-03-reveal-second-view')
        page.evaluate("(() => { const t = document.querySelector('#app .gal-track'); t.scrollLeft = 0; })()"); page.wait_for_timeout(600)
        b = gi['hph'] in notes() and page.evaluate('DC.S.cur.gv') == page.evaluate("(pid) => DC.lib.byId[pid].hero.vid", gi['pid'])
        shot(page, 'gallery-04-reveal-hero')
        check('reveal: the notes follow the view the gallery shows', a and b, f'second view notes {a}, hero notes after swipe {b}')
        credit = page.evaluate("!!document.querySelector('#app .gal figcaption .credit, #app .gal figcaption')")
        check('reveal: gallery shows captions and credits once named', credit)
        page.locator('.pulse button').nth(4).click(); click_act(page, 'reveal')
        ev = page.evaluate("DC.ev('subtract').slice(-1)[0]")
        check('subtract with moveViews logs the move by its text', ev and ev.get('move') == gi['moves'][2], json.dumps(ev)[:160])
        play_rest(page, 'gallery', lg)
        check('no name or architect before reveal (gallery, Subtract jump, full-screen viewer)', not lg, '; '.join(sorted(set(lg)))[:300])
        page.evaluate("(pid) => { delete DC.lib.byId[pid].subtract.moveViews }", gi['pid'])

    # ---- Place it chance baseline comes from the library (about half Canadian), not 1 in 8
    b = page.evaluate("DC.placeBaseline(DC.lib.live, [])")
    check('Place it baseline: best constant region from the library', b['region'] == 'canada' and 0.4 < b['regionShare'] < 0.6 and b['decadeErr'] > 0, json.dumps(b))

    # ---- canon: sorted by the number it shows
    page.locator('[data-tab="taste"]:visible').first.click(); page.wait_for_timeout(150)
    vals = page.evaluate("[...document.querySelectorAll('.canon b')].map(b => parseFloat(b.textContent.replace('\u2212', '-')))")
    check('canon list is sorted by the score it displays', len(vals) >= 2 and all(vals[i] >= vals[i + 1] for i in range(len(vals) - 1)), json.dumps(vals))
    ft = page.evaluate("(() => { const s = [...document.querySelectorAll('#app .sig')].find(x => x.querySelector('.label').textContent === 'Feelings'); return s ? s.innerText : '' })()")
    check('Taste tab: Feelings readout shows the most frequent feelings once there are enough', 'calm' in ft and 'mean Pulse' in ft, ft[:200])
    page.evaluate("document.querySelectorAll('#app .sig')[[...document.querySelectorAll('#app .sig .label')].findIndex(l => l.textContent === 'Feelings')].scrollIntoView()")
    shot(page, 'light-tab-taste-feelings')
    page.locator('[data-tab="notebook"]:visible').first.click(); page.wait_for_timeout(150)
    nbt = page.inner_text('#app')
    check('Notebook: journal entries show feelings', 'Felt calm and curiosity' in nbt, nbt[:160])
    shot(page, 'light-tab-notebook-feel')
    page.locator('[data-tab="today"]:visible').first.click()
    # feeling insights on a synthetic log: they fire with enough data, read cleanly, and stay silent on little data
    fi = page.evaluate('''() => {
      const ps = DC.lib.live.slice(0, 14), ev = [], day = i => '2027-03-' + String(i + 1).padStart(2, '0');
      const FE = [['calm','stillness'],['calm'],['awe','calm'],['unease','curiosity'],['boredom'],['coldness'],['calm','warmth'],['tension','unease'],['calm','light'],['heaviness'],['calm','awe'],['unease'],['joy'],['calm','stillness']];
      const P = [3, 2, 3, 2, -2, -1, 2, 1, 2, -2, 3, -1, 1, 2];
      ps.forEach((p, i) => { const d = day(i), b = 'x' + i;
        ev.push({id: b + '-blind', t: d + 'T10:00:00Z', day: d, k: 'pulse', ctx: 'blind', p: P[i], pid: p.id, view: p.hero.vid});
        ev.push({id: b + '-still', t: d + 'T10:00:10Z', day: d, k: 'pulse', ctx: 'still', p: P[i], pid: p.id, view: p.hero.vid});
        ev.push({id: b + '-feel', t: d + 'T10:00:20Z', day: d, k: 'feel', ctx: 'read', feels: FE[i].filter(f => DC.FEEL_V[f] != null), text: '', pid: p.id, view: p.hero.vid});
        ev.push({id: b + '-why', t: d + 'T10:00:30Z', day: d, k: 'why', lenses: FE[i][0] === 'calm' ? ['light'] : ['form'], pid: p.id, view: p.hero.vid});
        ev.push({id: b + '-rv', t: d + 'T10:01:00Z', day: d, k: 'reveal', pid: p.id, view: p.hero.vid}); });
      const run = (evs, today) => { const m = DC.model(evs, DC.lib), c = DC.insightCtx('2027-03-20', m, today || {}), out = {};
        DC.BASE_INSIGHTS.filter(t => t.id.startsWith('f-')).forEach(t => { if (t.guard(c)) out[t.id] = t.text(c) + ' |' + (t.refs(c) || []).length }); return out };
      return {full: run(ev, {feel: ev[ev.length - 3]}), tiny: run(ev.slice(0, 10), {feel: ev[2]}), none: run([])};
    }''')
    txts = ' '.join(fi['full'].values())
    check('feeling insights fire on enough data (high Pulses, lens, mixed, again) and read cleanly',
          all(k in fi['full'] for k in ('f-high', 'f-lens', 'f-mixed', 'f-again')) and not re.search(r'NaN|undefined|null|\[object| \|0$', txts), json.dumps(fi['full'])[:600])
    check('feeling insights stay silent with little data', not fi['tiny'] and not fi['none'], json.dumps(fi['tiny']) + json.dumps(fi['none']))
    for k, v in fi['full'].items():
        print('   ', k, '·', v)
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
        {'id': 'feelgood01', 'k': 'feel', 't': '2027-01-02T18:00:00Z', 'day': '2027-01-02', 'pid': 'salk', 'view': 'salk', 'feels': ['calm', 'awe'], 'text': 'quiet', 'ctx': 'read'},
        {'id': 'feelbad001', 'k': 'feel', 't': '2027-01-02T18:00:00Z', 'day': '2027-01-02', 'feels': 'calm'},
        None, 7, 'x']}
    r = p4.evaluate('(t) => DC.importText(t)', json.dumps(bad))
    day = p4.evaluate("(DC.ix.byId['nodaynoday']||{}).day")
    check('import: an event without a day gets one from its time; malformed ones are counted bad; feel events are accepted', r['added'] == 3 and r['bad'] == 7 and p4.evaluate("!!DC.ix.byId['feelgood01']") and day == '2027-01-01', json.dumps(r) + ' day=' + str(day))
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
    click_act(p5, 'still'); p5.wait_for_selector('[data-act="feelnone"]'); click_act(p5, 'feelnone'); p5.wait_for_selector('[data-act="lens"]')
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

    # ---- point at the evidence: on Why, a tap on the photo pins the newest lens there
    ctx6, p6 = new_page('light')
    click_act(p6, 'skipsort'); p6.wait_for_selector('.pulse button')
    p6.locator('.pulse button').nth(5).click(); p6.wait_for_selector('[data-act="still"]', timeout=5000); click_act(p6, 'still')
    p6.wait_for_selector('[data-act="feelnone"]'); click_act(p6, 'feelnone'); p6.wait_for_selector('[data-act="lens"]')
    drawing6 = p6.evaluate("DC.S.plan.kind === 'drawing'")
    if not drawing6:
        tap = lambda: p6.locator('#app .gal-slide').first.locator('.gal-img').click(position={'x': 150, 'y': 60})
        tap(); p6.wait_for_timeout(150)
        check('point: a tap with no lens chosen opens the viewer, not a mark', p6.locator('.viewer').count() == 1 and not p6.evaluate("DC.S.cur.marks"))
        p6.keyboard.press('Escape'); p6.wait_for_timeout(150)
        click_act(p6, 'lens', 'light')
        hint = p6.inner_text('#app .pointhint')
        check('point: Why asks to show the lens on the photo', 'tap the photo where you see' in hint and 'light' in hint, hint)
        p6.evaluate("document.querySelector('#app .gal img').__keep = 1")
        tap(); p6.wait_for_timeout(150)
        click_act(p6, 'lens', 'tectonics'); tap(); p6.wait_for_timeout(150)
        mk = p6.evaluate("({marks: DC.S.cur.marks, shown: [...document.querySelectorAll('#app .mk')].filter(x => x.style.visibility === 'visible').map(x => x.innerText), keep: !!document.querySelector('#app .gal img').__keep})")
        check('point: one mark per lens, drawn on the photo, image not re-created', set((mk['marks'] or {}).keys()) == {'light', 'tectonics'} and len(mk['shown']) == 2 and mk['keep'], json.dumps(mk)[:300])
        shot(p6, 'point-01-why-marks')
        fold(p6, 'point why')
        click_act(p6, 'lens', 'tectonics'); p6.wait_for_timeout(100)
        check('point: removing a lens removes its mark', list(p6.evaluate("Object.keys(DC.S.cur.marks)")) == ['light'])
        click_act(p6, 'why'); p6.wait_for_timeout(150)
        we = p6.evaluate("DC.ix.byId[DC.S.salt + '-why']")
        m0 = (we or {}).get('marks') or [{}]
        check('point: the why event logs the marks', len(m0) == 1 and m0[0].get('lens') == 'light' and 0 <= m0[0].get('x', -1) <= 1 and m0[0].get('vid'), json.dumps(we)[:300])
        if p6.locator('[data-act="twistskip"]').count():
            click_act(p6, 'twistskip')
        else:
            if p6.locator('[data-act="fresp"]').count(): click_act(p6, 'fresp', 'holds')
            if p6.locator('[data-act="ring"]').count(): p6.locator('[data-act="ring"]').click(position={'x': 100, 'y': 80})
            if p6.locator('[data-act="subnone"]').count() and not p6.evaluate("DC.S.cur.sub"): click_act(p6, 'subnone')
            click_act(p6, 'twist')
        p6.wait_for_selector('[data-act="dec"]'); p6.locator('[data-act="dec"][data-v="1960"]').click(); click_act(p6, 'reg', 'canada'); click_act(p6, 'place')
        p6.wait_for_selector('h1.display'); p6.wait_for_timeout(300)
        rv = p6.evaluate("({n: document.querySelectorAll('#app .gal .mk').length, txt: document.querySelector('#app .sheet').innerText})")
        check('point: the reveal shows the marks and names them', rv['n'] == 1 and 'You pointed at' in rv['txt'], str(rv['n']))
        shot(p6, 'point-02-reveal')
    ctx6.close()

    # ---- bring your own: capture in Study, then the find comes back blind 21 days later
    ctx7, p7 = new_page('light')
    click_act(p7, 'skipsort'); p7.wait_for_selector('.pulse button')
    p7.locator('[data-tab="study"]:visible').first.click(); p7.wait_for_selector('[data-act="findadd"]')
    check('finds: Study offers "Bring a building"', 'YOUR FINDS' in p7.inner_text('#app').upper())
    click_act(p7, 'findadd'); p7.wait_for_selector('#findfile', state='attached')
    shot(p7, 'finds-01-form-empty')
    jpg = os.path.join(ROOT, 'img', sorted(f for f in os.listdir(os.path.join(ROOT, 'img')) if f.endswith('.jpg'))[0])
    p7.set_input_files('#findfile', jpg); p7.wait_for_selector('img.findimg', timeout=5000)
    p7.fill('[data-in="fname"]', 'Test Chapel, Somewhere'); p7.fill('[data-in="fnote"]', 'The roof edge')
    click_act(p7, 'fpulse', '2')
    shot(p7, 'finds-02-form-filled')
    fold(p7, 'finds form')
    click_act(p7, 'findsave'); p7.wait_for_selector('text=See you in three weeks.')
    fe = p7.evaluate("(() => { const e = DC.ev('find')[0]; return e && {name: e.name, note: e.note, p: e.p, n: e.img.length, jpeg: e.img.startsWith('data:image/jpeg')} })()")
    check('finds: saving logs a small JPEG with the name, note and Pulse', fe and fe['name'] == 'Test Chapel, Somewhere' and fe['note'] == 'The roof edge' and fe['p'] == 2 and fe['jpeg'] and fe['n'] < 250000, json.dumps(fe))
    click_act(p7, 'findcancel'); p7.wait_for_selector('[data-act="findadd"]')
    st7 = p7.inner_text('#app')
    check('finds: the waiting find is counted but not shown', '1 waiting' in st7 and 'Test Chapel' not in st7, st7[:200])
    check('finds: not due before three weeks', not p7.evaluate("DC.dueFind(DC.addDays(DC.gameDay(), 20), DC.store.events)") and p7.evaluate("!!DC.dueFind(DC.addDays(DC.gameDay(), 21), DC.store.events)"))
    # 22 days later: today's session has a find step after the read
    p7.evaluate("localStorage.setItem('__dc_now','2027-01-26T10:00:00')"); p7.evaluate("DC.clearSession()"); p7.reload(); p7.wait_for_selector('#app button')
    steps7 = p7.evaluate("DC.S.steps")
    check('finds: a due find becomes its own step after the read', 'find' in steps7 and steps7.index('find') == steps7.index('read') + 1, json.dumps(steps7))
    p7.evaluate("DC.S.i = DC.S.steps.indexOf('find'); DC.S.phase = null; DC.S.cur = {}; DC.commit(); DC.render()")
    p7.wait_for_selector('.pulse button')
    t7 = p7.inner_text('#app')
    check('finds: the find comes back blind (no name, no note)', 'Test Chapel' not in t7 and 'roof edge' not in t7 and 'ONE OF YOURS' in t7.upper(), t7[:160])
    shot(p7, 'finds-03-back-pulse'); fold(p7, 'finds back pulse')
    p7.locator('.pulse button').nth(5).click(); p7.wait_for_selector('[data-act="flens"]')
    click_act(p7, 'flens', 'form'); p7.fill('[data-in="ftext"]', 'the edge still')
    shot(p7, 'finds-04-back-why'); fold(p7, 'finds back why')
    click_act(p7, 'findwhy'); p7.wait_for_selector('[data-act="fverdict"]')
    t7 = p7.inner_text('#app')
    check('finds: the reveal shows the name, the old note and then vs now', 'Test Chapel' in t7 and 'The roof edge' in t7 and '+2' in t7, t7[:240])
    shot(p7, 'finds-05-back-reveal'); fold(p7, 'finds back reveal')
    click_act(p7, 'fverdict', 'keep'); click_act(p7, 'findnext'); p7.wait_for_timeout(150)
    fb = p7.evaluate("DC.ev('findback')[0]")
    check('finds: the return logs Pulse, lenses, words and verdict', fb and fb['p'] == 2 and fb['lenses'] == ['form'] and fb['text'] == 'the edge still' and fb['verdict'] == 'keep', json.dumps(fb)[:200])
    check('finds: once back, it is not due again', not p7.evaluate("DC.dueFind(DC.addDays(DC.gameDay(), 1), DC.store.events)"))
    exp = p7.evaluate("JSON.parse(DC.exportText()).store.events.filter(e => e.k === 'find' || e.k === 'findback').length")
    check('finds: export carries the find and its return', exp == 2, str(exp))
    p7.locator('[data-tab="study"]:visible').first.click(); p7.wait_for_timeout(150)
    check('finds: Study lists the find once it has come back', 'Test Chapel' in p7.inner_text('#app'))
    shot(p7, 'finds-06-study-list')
    ctx7.close()

    # ---- the single phone file opens from file:// with inlined images and no service worker
    pctx = browser.new_context(viewport={'width': 375, 'height': 667}, timezone_id='America/Edmonton')
    pctx.add_init_script(INIT % NOW)
    pp = pctx.new_page(); perr = []
    pp.on('pageerror', lambda e: perr.append(str(e)))
    pp.goto('file://' + os.path.join(ROOT, 'dist/daily-crit-phone.html')); pp.wait_for_selector('#app button')
    click_act(pp, 'skipsort'); pp.wait_for_selector('.pulse button')
    info = pp.evaluate("({phone:BUILD.phone, data:document.querySelector('#app .gal img, #app .stage img').src.startsWith('data:image/jpeg'), sw:!!(navigator.serviceWorker&&navigator.serviceWorker.controller), leak:document.querySelector('#app .gal img, #app .stage img').alt})")
    shot(pp, 'phone-file-first-sight')
    pv = pp.evaluate("({imgs: Object.keys(IMG).length, n: LIB.length, multi: LIB.filter(p => p.views.filter(v => IMG[v.vid]).length > 1).length, max: Math.max(...LIB.map(p => p.views.filter(v => IMG[v.vid]).length))})")
    check('phone file: several views per building for the gallery (at most 4)', pv['multi'] >= pv['n'] // 3 and pv['max'] <= 4, json.dumps(pv))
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
    dp.keyboard.press('Enter'); dp.wait_for_selector('[data-act="feel"]')
    click_act(dp, 'feel', 'awe'); dp.keyboard.press('Enter'); dp.wait_for_selector('[data-act="lens"]')
    shot(dp, 'desktop-why')
    check('desktop keyboard: 1-7 sets the Pulse and Enter advances', ':why' in phase(dp))
    dctx.close()

    check('primary action above the fold at 375x667 on every session step', not FOLD, '; '.join(FOLD)[:600])
    check('view gallery: on Why, the twist, Place it and the reveal; not on first sight, the quiet look, Still there?, pairs or the sort; blind before the reveal; in Study',
          not GAL, '; '.join(GAL)[:600])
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
