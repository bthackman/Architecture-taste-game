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
ap.add_argument('--no-screenshots', action='store_true', help='Run all assertions without writing screenshots')
ap.add_argument('--only', default=None, choices=['main', 'rest', 'v42'], help='run one independent part (tools/test_all.sh runs all three at once)')
args = ap.parse_args()
os.makedirs(args.shots, exist_ok=True)

RESULTS = []


def part(name):
    return args.only in (None, name)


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
    if args.no_screenshots:
        return
    page.screenshot(path=os.path.join(args.shots, name + '.png'), full_page=False)


def phase(page):
    return page.evaluate("() => DC.S ? (DC.S.mode + ':' + (DC.S.mode==='daily' ? DC.S.steps[DC.S.i] : 'sort') + ':' + (DC.S.phase||'')) : ''")


def open_words(page):
    page.wait_for_selector('[data-in=text]')
    if not page.locator('[data-act=lens]').count():
        page.locator('[data-act=wordhelp]').click()
    page.wait_for_selector('[data-act=lens]')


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
    open_words(page)
    fe = page.evaluate("(DC.ix.byId[DC.S.salt + '-feel'] || null)")
    check(f'{tag}: Feel logs a feel event', bool(fe) and fe['k'] == 'feel' and fe['feels'] == ['calm', 'curiosity'] and fe.get('pid') and fe.get('view'), json.dumps(fe)[:200])
    q = page.inner_text('#app .sheet .q')
    check(f'{tag}: Why quotes the feeling', 'calm and curiosity' in q and 'What in the building' in q, q)
    if reload_at_why:
        before = phase(page)
        page.reload(); open_words(page)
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
        elif ':drill:' in st:
            shot(page, f'{tag}-105-drill')
            fold(page, f'{tag} drill')
            click_act(page, 'drillskip')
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


# ------------------------------------------------------------------ v4.2: pins, finds, drills, timing
def to_why(page):
    """From first sight to the Why step of the day's read (any kind)."""
    page.wait_for_selector('.pulse button'); page.locator('.pulse button').nth(5).click()
    page.wait_for_selector('[data-act="still"]', timeout=6000); click_act(page, 'still')
    page.wait_for_selector('[data-act="feel"]'); click_act(page, 'feel', 'calm'); click_act(page, 'feelnext')
    open_words(page)


def do_twist(page):
    page.wait_for_timeout(150)
    if page.locator('[data-act="ring"]').count():
        page.locator('[data-act="ring"]').click(position={'x': 120, 'y': 80})
    elif page.locator('[data-act="submove"]').count():
        page.locator('[data-act="submove"]').first.click()
    elif page.locator('[data-in="ess"]').count():
        page.fill('[data-in="ess"]', 'stone light water silence')
    elif page.locator('[data-act="fresp"]').count():
        click_act(page, 'fresp', 'holds')
    elif page.locator('[data-act="im"]').count():
        page.locator('[data-act="im"]').first.click()
    click_act(page, 'twist')


def pin_at(page, fx, fy):
    """Tap the visible photo of the Why gallery at a fraction of the photo itself."""
    page.locator("#app .gal").first.scroll_into_view_if_needed()
    page.wait_for_timeout(350)
    b = page.evaluate('''() => { const t = document.querySelector('#app .gal-track'), i = Math.round(t.scrollLeft / t.clientWidth);
      const im = t.children[i].querySelector('img'), r = im.getBoundingClientRect(); return {x: r.left, y: r.top, w: r.width, h: r.height} }''')
    page.mouse.click(b['x'] + fx * b['w'], b['y'] + fy * b['h'])
    page.wait_for_timeout(120)


FORCE_JS = '''(o) => { const p = DC.lib.byId[o.pid]; const S = DC.newSession(DC.gameDay());
  S.plan.kind = 'read'; S.plan.read = {pid: p.id, view: p.hero.vid}; S.plan.twist = o.twist || 'essence'; S.plan.drill = o.drill || null;
  const used = {}; used[p.id] = 1; S.plan.flash = null; S.plan.thennow = null; S.plan.look = null;
  S.plan.pair = DC.pickPair(S.day, DC.lib.live, DC.M, DC.lib, used, p.id);
  S.steps = DC.sessionSteps(S.plan); S.i = 1; S.t0 = Date.now(); DC.S = S; DC.commit(); DC.render(); }'''


def finish_read(page):
    """From the Why step to the end of the reveal (lens light, any twist, place, re-Pulse)."""
    if not page.locator('[data-act="lens"].on').count():
        click_act(page, 'lens', 'light')
    click_act(page, 'why'); do_twist(page)
    if page.locator('[data-act="dec"]').count() or page.wait_for_selector('[data-act="dec"], h1.display', timeout=4000):
        if page.locator('[data-act="dec"]').count():
            page.locator('[data-act="dec"][data-v="1960"]').click(); click_act(page, 'reg', 'canada'); click_act(page, 'place')
    page.wait_for_selector('h1.display')
    page.locator('.pulse button').nth(4).click(); page.wait_for_timeout(80)


def v42(browser, new_page, errors):
    # ---- 1. evidence pins on Why, logged, shown at the reveal and in Study; Taste "Where your eye goes"
    for scheme in ('light', 'dark'):
        ctx, page = new_page(scheme)
        click_act(page, 'skipsort'); to_why(page)
        check(f'pins {scheme}: no pin row before a lens is chosen', not page.locator('[data-act="pinlens"]').count())
        click_act(page, 'lens', 'light'); click_act(page, 'lens', 'form')
        page.evaluate("document.querySelector('#app .gal img').__keep = 1")
        q = page.inner_text('#app .sheet')
        check(f'pins {scheme}: Why asks "What do you see that makes you say that?" once a lens is chosen', 'What do you see that makes you say that?' in q)
        pin_at(page, 0.3, 0.4)
        pin_at(page, 0.7, 0.6)
        pins = page.evaluate('DC.S.cur.pins')
        check(f'pins {scheme}: a tap drops a pin for the active lens, the next tap the next lens', len(pins) == 2 and {x['lens'] for x in pins} == {'light', 'form'}
              and all(0 <= x['x'] <= 1 and 0 <= x['y'] <= 1 for x in pins) and abs(pins[0]['x'] - 0.3) < 0.03, json.dumps(pins))
        click_act(page, 'pinlens', 'light'); pin_at(page, 0.5, 0.5)
        pins = page.evaluate('DC.S.cur.pins')
        lp = [x for x in pins if x['lens'] == 'light']
        check(f'pins {scheme}: tapping again with a lens chosen moves its pin (one per lens)', len(pins) == 2 and len(lp) == 1 and abs(lp[0]['x'] - 0.5) < 0.03, json.dumps(pins))
        check(f'pins {scheme}: placing pins keeps the photo element (gallery not re-created)', page.evaluate("!!document.querySelector('#app .gal img').__keep"))
        check(f'pins {scheme}: pins are drawn on the photo', page.locator('#app .gal .pin').count() == 2)
        shot(page, f'v42-{scheme}-01-why-pins'); fold(page, f'v42 {scheme} why pins')
        TAPS.extend(f'pins {x}' for x in page.evaluate(TAP_JS))
        click_act(page, 'why')
        w = page.evaluate("DC.ix.byId[DC.S.salt + '-why']")
        check(f'pins {scheme}: why event logs pins [{{lens, vid, x, y}}]', w and len(w.get('pins') or []) == 2 and all(set(x) == {'lens', 'vid', 'x', 'y'} for x in w['pins']), json.dumps(w)[:300])
        do_twist(page)
        if page.locator('[data-act="dec"]').count() or True:
            page.wait_for_selector('[data-act="dec"]'); page.locator('[data-act="dec"][data-v="1960"]').click(); click_act(page, 'reg', 'canada'); click_act(page, 'place')
        page.wait_for_selector('h1.display'); page.wait_for_timeout(300)
        vids = page.evaluate("DC.S.cur.pins.map(p => p.vid)")
        page.evaluate("(v) => DC.ui.galGo('read', v)", vids[0]); page.wait_for_timeout(500)
        check(f'pins {scheme}: the reveal gallery shows his pins', page.locator('#app .gal .pin').count() == 2)
        shot(page, f'v42-{scheme}-02-reveal-pins')
        page.locator('.pulse button').nth(4).click(); click_act(page, 'reveal')
        play_rest(page, f'v42-{scheme}', [])
        day = page.evaluate("DC.ev('day').filter(e => e.complete).slice(-1)[0]")
        ph = day.get('phases') or {}
        need = ['first', 'quiet', 'still', 'feel', 'why', 'twist', 'place', 'reveal']
        check(f'timing {scheme}: the day event records visible seconds per phase', all(k in ph and ph[k] > 0 for k in need)
              and all(v <= 600 for v in ph.values()), json.dumps(ph))
        pid = page.evaluate('DC.S.plan.read.pid')
        page.locator('[data-tab="study"]:visible').first.click(); page.wait_for_timeout(150)
        page.locator(f'[data-act="study"][data-v="{pid}"]').first.click(); page.wait_for_timeout(600)
        page.evaluate("(v) => DC.ui.galGo('study', v)", vids[0]); page.wait_for_timeout(500)
        check(f'pins {scheme}: Study shows his pins on the building', page.locator('#app .gal .pin').count() >= 1 and 'Your pins from' in page.inner_text('#app'))
        shot(page, f'v42-{scheme}-03-study-pins')
        page.locator('[data-tab="taste"]:visible').first.click(); page.wait_for_timeout(200)
        eye = page.evaluate("(() => { const s = [...document.querySelectorAll('#app .sig')].find(x => x.querySelector('.label').textContent === 'Where your eye goes'); return s ? s.innerText : '' })()")
        check(f'pins {scheme}: Taste tab "Where your eye goes" counts pins by kind of photo and lens', '2 pins' in eye and 'Light' in eye, eye[:160])
        tm = page.evaluate("(() => { const s = document.querySelector('#app .sig.timing'); s.scrollIntoView({block:'center'}); return s.innerText })()")
        check(f'timing {scheme}: Taste tab shows median and 90th percentile session length and the slowest step', 'median' in tm and '90th percentile' in tm and 'Slowest step' in tm, tm[:200])
        shot(page, f'v42-{scheme}-04-taste-timing')
        page.evaluate("[...document.querySelectorAll('#app .sig')].find(x => x.querySelector('.label').textContent === 'Where your eye goes').scrollIntoView()")
        shot(page, f'v42-{scheme}-05-taste-eye')
        ctx.close()

    # import validation: pins are filtered, finds / moves / edits / phases checked
    ctx, page = new_page('light')
    r = page.evaluate('''() => DC.importText(JSON.stringify({v: 4, events: [
      {id: 'pinmix0001', k: 'why', t: '2027-01-02T18:00:00Z', day: '2027-01-02', lenses: ['light'], pins: [{lens: 'light', vid: 'salk_1', x: 0.2, y: 0.3}, {lens: 'nope', vid: 'x', x: 0.1, y: 0.1}, {lens: 'form', vid: 'y', x: 2, y: 0}]},
      {id: 'findgood01', k: 'find', t: '2027-01-02T18:00:00Z', day: '2027-01-02', fid: 'abcdefgh23', name: 'A', arch: '', year: '1990', place: '', caught: 'x'},
      {id: 'findbad001', k: 'find', t: '2027-01-02T18:00:00Z', day: '2027-01-02', fid: '<b>', name: 'A'},
      {id: 'movegood01', k: 'move', t: '2027-01-02T18:00:00Z', day: '2027-01-02', pid: 'farnsworth', v: 1.2, actual: 1.6, choice: 'mine'},
      {id: 'movebad001', k: 'move', t: '2027-01-02T18:00:00Z', day: '2027-01-02', pid: 'farnsworth', v: 'high'},
      {id: 'editgood01', k: 'edit', t: '2027-01-02T18:00:00Z', day: '2027-01-02', pid: 'farnsworth', built: 'b', pick: -1, changed: 'no'},
      {id: 'daybadph01', k: 'day', t: '2027-01-02T18:00:00Z', day: '2027-01-02', complete: true, phases: {why: 'long'}}]}))''')
    pm = page.evaluate("DC.ix.byId['pinmix0001'].pins")
    check('import: bad pins are dropped, bad find/move events rejected, malformed phases cleared',
          r['added'] == 5 and r['bad'] == 2 and len(pm) == 1 and page.evaluate("DC.ix.byId['daybadph01'].phases") is None, json.dumps(r) + json.dumps(pm))
    ctx.close()

    # ---- 2. "Your move" after the reveal (daily), and in Study
    for scheme in ('light', 'dark'):
        ctx, page = new_page(scheme)
        click_act(page, 'skipsort'); page.wait_for_selector('.pulse button')
        page.evaluate(FORCE_JS, {'pid': 'farnsworth', 'drill': 'move'})
        steps = page.evaluate('DC.S.steps')
        check(f'move {scheme}: the drill step comes right after the read (after the reveal)', steps[steps.index('read') + 1] == 'drill', json.dumps(steps))
        to_why(page)
        check(f'move {scheme}: no elevation or slider before the reveal', not page.locator('#app svg.elev, #app [data-range]').count())
        finish_read(page)
        check(f'move {scheme}: no elevation on the reveal screen', not page.locator('#app svg.elev').count())
        click_act(page, 'reveal'); page.wait_for_selector('[data-range="move"]')
        it = page.evaluate("DC.elevFor('farnsworth').move")
        shot(page, f'v42-{scheme}-06-move-before'); fold(page, f'v42 {scheme} move')
        TAPS.extend(f'move {x}' for x in page.evaluate(TAP_JS))
        sl = page.locator('[data-range="move"]')
        aria = sl.get_attribute('aria-label')
        sl.focus(); page.keyboard.press('ArrowRight'); page.keyboard.press('ArrowRight'); page.keyboard.press('ArrowRight')
        page.wait_for_timeout(100)
        v = page.evaluate('DC.S.cur.v'); shown = page.inner_text('#elevval')
        check(f'move {scheme}: the slider is a labelled range input; arrow keys move it and the drawing redraws live',
              aria and abs(v - (it['v0'] + 3 * it['step'])) < 1e-6 and shown.startswith('0.8') and page.locator('#elevbox svg.elev rect').count() > 3, f'v={v} shown={shown} aria={aria}')
        check(f'move {scheme}: no ghost before Set', not page.locator('#app .e-ghost').count())
        click_act(page, 'moveset'); page.wait_for_selector('[data-act="movechoice"]')
        txt = page.inner_text('#app')
        check(f'move {scheme}: Set shows the built value as a dashed ghost, the why, and the plain direction', page.locator('#app .e-ghost').count() > 0
              and 'lower than built' in txt and '0.8 m lower' in txt and 'Mies set the floor' in txt and 'approx' in txt, txt[:300])
        check(f'move {scheme}: no score or match tally', not re.search(r'score|correct|match|points|right answer', txt, re.I), txt[:200])
        shot(page, f'v42-{scheme}-07-move-after'); fold(page, f'v42 {scheme} move set')
        TAPS.extend(f'moveset {x}' for x in page.evaluate(TAP_JS))
        click_act(page, 'movechoice', 'mine'); click_act(page, 'movedone')
        e = page.evaluate("DC.ev('move').slice(-1)[0]")
        check(f'move {scheme}: logs a move event (value, built value, choice)', e and e['pid'] == 'farnsworth' and abs(e['v'] - 0.8) < 1e-6 and e['actual'] == 1.6 and e['choice'] == 'mine' and e['ctx'] == 'daily', json.dumps(e)[:200])
        play_rest(page, f'v42-move-{scheme}', [])
        day = page.evaluate("DC.ev('day').filter(e => e.complete).slice(-1)[0]")
        check(f'timing {scheme}: the drill step is timed too', (day.get('phases') or {}).get('move', 0) > 0, json.dumps(day.get('phases')))
        if scheme == 'light':
            # Study drill on a revealed building
            page.locator('[data-tab="study"]:visible').first.click(); page.wait_for_timeout(150)
            check('Study: a Drills row lists revealed buildings with an elevation', page.locator('[data-act="study"][data-drill="1"][data-v="farnsworth"]').count() == 1)
            page.locator('[data-act="study"][data-v="farnsworth"]').first.click(); page.wait_for_timeout(200)
            click_act(page, 'sdrill', 'move'); page.wait_for_selector('[data-range="move"]')
            page.locator('[data-range="move"]').fill('2.5'); page.wait_for_timeout(80)
            click_act(page, 'moveset'); page.wait_for_selector('[data-act="movechoice"]')
            check('Study Your move: higher than built is said plainly', '0.9 m higher than built' in page.inner_text('#app'), page.inner_text('#app')[:200])
            click_act(page, 'movechoice', 'theirs'); click_act(page, 'movedone'); page.wait_for_timeout(150)
            e = page.evaluate("DC.ev('move').slice(-1)[0]")
            check('Study Your move logs a move event with ctx study', e['ctx'] == 'study' and e['choice'] == 'theirs' and abs(e['v'] - 2.5) < 1e-6, json.dumps(e)[:200])
            click_act(page, 'sdrill', 'edit'); page.wait_for_selector('[data-act="editpick"]')
            click_act(page, 'editpick', '2'); click_act(page, 'editshow'); page.wait_for_selector('[data-act="editchange"]')
            click_act(page, 'editchange', 'little'); click_act(page, 'editdone'); page.wait_for_timeout(150)
            e = page.evaluate("DC.ev('edit').slice(-1)[0]")
            check('Study Spot the edit logs an edit event', e and e['ctx'] == 'study' and e['pick'] == 2 and e['built'] in ('a', 'b') and e['changed'] == 'little', json.dumps(e)[:200])
            page.locator('[data-tab="taste"]:visible').first.click(); page.wait_for_timeout(150)
            mvt = page.evaluate("(() => { const s = [...document.querySelectorAll('#app .sig')].find(x => x.querySelector('.label').textContent === 'Your moves'); return s ? s.innerText : '' })()")
            check('Taste: "Your moves" describes direction and yours/theirs, without a match tally', 'mine 1' in mvt and 'theirs 1' in mvt and not re.search(r'match|correct|score', mvt, re.I), mvt[:200])
        ctx.close()

    # ---- 3. Spot the edit after the reveal (daily); every elevation draws
    for scheme in ('light', 'dark'):
        ctx, page = new_page(scheme)
        click_act(page, 'skipsort'); page.wait_for_selector('.pulse button')
        page.evaluate(FORCE_JS, {'pid': 'bio' if scheme == 'light' else 'seagram', 'drill': 'edit'})
        to_why(page); finish_read(page); click_act(page, 'reveal')
        page.wait_for_selector('[data-act="editpick"]')
        check(f'edit {scheme}: A and B elevations and a 5-point preference', page.locator('#app svg.elev').count() == 2 and page.locator('[data-act="editpick"]').count() == 5)
        shot(page, f'v42-{scheme}-08-edit'); fold(page, f'v42 {scheme} edit')
        TAPS.extend(f'edit {x}' for x in page.evaluate(TAP_JS))
        click_act(page, 'editpick', '-1'); click_act(page, 'editshow'); page.wait_for_selector('[data-act="editchange"]')
        txt = page.inner_text('#app .sheet')
        check(f'edit {scheme}: then says which is as built, and asks "Did knowing change it?"', 'is as built' in txt and 'Did knowing change it?' in txt, txt[:200])
        shot(page, f'v42-{scheme}-09-edit-shown'); fold(page, f'v42 {scheme} edit shown')
        click_act(page, 'editchange', 'no'); click_act(page, 'editdone')
        e = page.evaluate("DC.ev('edit').slice(-1)[0]")
        check(f'edit {scheme}: logs an edit event (pick, as-built side, changed)', e and e['pick'] == -1 and e['built'] in ('a', 'b') and e['changed'] == 'no' and e['ctx'] == 'daily', json.dumps(e)[:200])
        if scheme == 'light':
            el = page.evaluate('''() => Object.keys(DC.ELEV).map(pid => { const it = DC.ELEV[pid], d = document.createElement('div');
              d.innerHTML = DC.elevSvg(it, it.move.min, {ghost: it.move.actual}) + DC.elevSvg(it, it.move.max); document.body.appendChild(d);
              const bad = [...d.querySelectorAll('*')].some(x => ['x','y','width','height','cx','cy','r','points','d','x1','y1','x2','y2'].some(a => /NaN|undefined/.test(x.getAttribute(a) || '')));
              const n = d.querySelectorAll('rect,line,polygon,circle,path').length, g = d.querySelectorAll('.e-ghost').length; d.remove();
              return {pid, bad, n, g}; })''')
            check('every elevation draws at min and max, with a ghost, and no NaN', len(el) == 12 and all(not x['bad'] and x['n'] > 4 and x['g'] > 0 for x in el), json.dumps(el)[:400])
            ev = page.evaluate("DC.elevNum('v*2+1', 3) === 7 && DC.elevNum('alert(1)', 3) === 0 && DC.elevNum('constructor', 1) === 0")
            check('elevation expressions only allow digits, v and arithmetic', ev)
        ctx.close()

    # ---- 4. Finds: add from Study, back blind after 21 days, reveal with his note, export with photos, delete
    ctx, page = new_page('light')
    click_act(page, 'skipsort'); page.wait_for_selector('.pulse button')
    page.locator('[data-tab="study"]:visible').first.click(); page.wait_for_timeout(200)
    click_act(page, 'findadd'); page.wait_for_selector('#findfile', state='attached')
    jpg = sorted(f for f in os.listdir(os.path.join(ROOT, 'img')) if f.endswith('.jpg'))[0]
    page.set_input_files('#findfile', os.path.join(ROOT, 'img', jpg)); page.wait_for_selector('.findprev img')
    NAME, ARCH, NOTE = 'Zebra Pavilion', 'Quentin Testarch', 'the red stair against the snow'
    page.fill('[data-in="ff-caught"]', NOTE); page.fill('[data-in="ff-name"]', NAME); page.fill('[data-in="ff-arch"]', ARCH)
    page.fill('[data-in="ff-year"]', '1999'); page.fill('[data-in="ff-place"]', 'Lethbridge')
    click_act(page, 'ffpulse', '2')
    shot(page, 'v42-light-10-finds-form'); TAPS.extend(f'finds form {x}' for x in page.evaluate(TAP_JS))
    click_act(page, 'findsave'); page.wait_for_function("DC.ev('find').length === 1", timeout=5000); page.wait_for_timeout(200)
    fe = page.evaluate("DC.ev('find')[0]")
    stored = page.evaluate("(fid) => DC.idbGet(fid).then(u => typeof u === 'string' && u.startsWith('data:image/jpeg'))", fe['fid'])
    check('finds: Add a find saves a find event (with his note) and the photo in IndexedDB', fe['name'] == NAME and fe['caught'] == NOTE and fe['year'] == '1999' and stored, json.dumps(fe)[:200])
    st = page.inner_text('#app')
    check('finds: a waiting find shows neither its photo nor its name in Study', NAME not in st and 'waiting to come back' in st and not page.locator('#app .finds img').count(), st[-200:])
    shot(page, 'v42-light-11-finds-waiting')
    check('finds: kept out of the library, pairs and model', page.evaluate("(pid) => !DC.lib.all.some(p => p.id === pid) && !DC.lib.live.some(p => p.id === pid) && !!DC.lib.byId[pid]", 'f_' + fe['fid']))
    # a second find via the test hook (canvas image), saved later; due later
    page.evaluate("localStorage.setItem('__dc_now','2027-01-06T10:00:00')"); page.reload(); page.wait_for_selector('#app button')
    fid2 = page.evaluate('''() => { const c = document.createElement('canvas'); c.width = 640; c.height = 480; const g = c.getContext('2d');
      g.fillStyle = '#c33'; g.fillRect(0, 0, 640, 480); g.fillStyle = '#eee'; g.fillRect(120, 90, 400, 300);
      return DC.addFind({name: 'Second Thing', caught: 'blue door'}, {url: c.toDataURL('image/jpeg', 0.8), w: 640, h: 480}).then(e => e.fid) }''')
    # 21 days later (Monday 25 Jan): the first find is today's read
    page.evaluate("localStorage.setItem('__dc_now','2027-01-25T10:00:00')"); page.reload(); page.wait_for_selector('#app button')
    plan = page.evaluate('({kind: DC.S.plan.kind, pid: DC.S.plan.read.pid, twist: DC.S.plan.twist, drill: DC.S.plan.drill || null})')
    check('finds: 21 days after saving, a find is the day\'s read (oldest first), with an essence/imagine/filter twist', plan['kind'] == 'find' and plan['pid'] == 'f_' + fe['fid']
          and plan['twist'] in ('essence', 'imagine', 'filter') and not plan['drill'], json.dumps(plan))
    forb = [NAME, ARCH, NOTE, 'Lethbridge', 'Second Thing', 'blue door']
    LEAKF = '''(forb) => { const blobs = [document.body.innerText];
      document.querySelectorAll('*').forEach(el => ['alt', 'title', 'aria-label', 'href'].forEach(a => { const v = el.getAttribute(a); if (v) blobs.push(v); }));
      const hay = blobs.join('\\n').toLowerCase(); return forb.filter(s => hay.includes(s.toLowerCase())); }'''
    fl = []
    if page.locator('[data-act="begin"]').count():
        fl += page.evaluate(LEAKF, forb); click_act(page, 'begin')
    page.wait_for_selector('.pulse button')
    fl += page.evaluate(LEAKF, forb)
    check('finds: first sight shows his photo, blind, without "I know this"', 'one of your finds' in page.inner_text('#app').lower() and not page.locator('[data-act="known"]').count()
          and page.evaluate("document.querySelector('#app .stage img').getAttribute('src').startsWith('data:image/jpeg')"),
          page.inner_text('#app')[:200] + ' | known=' + str(page.locator('[data-act="known"]').count()) + ' | src=' + str(page.evaluate("(document.querySelector('#app .stage img')||{}).getAttribute && document.querySelector('#app .stage img').getAttribute('src').slice(0,40)")))
    shot(page, 'v42-light-12-find-first-sight')
    to_why(page); fl += page.evaluate(LEAKF, forb)
    click_act(page, 'lens', 'site'); pin_at(page, 0.5, 0.3)
    shot(page, 'v42-light-13-find-why')
    page.locator('[data-tab="study"]:visible').first.click(); page.wait_for_timeout(150)
    fl += page.evaluate(LEAKF, forb)
    page.locator('[data-tab="today"]:visible').first.click(); open_words(page)
    click_act(page, 'why'); do_twist(page)
    page.wait_for_selector('h1.display')
    if page.locator('[data-act="dec"]').count(): fl.append('Place it shown')
    check('finds: no name, architect, place or note of his before the reveal (and no Place it)', not fl, json.dumps(sorted(set(fl))))
    rv = page.inner_text('#app .sheet')
    check('finds: the reveal shows his name, details and the note he saved, with no Claude take and no undefined',
          NAME in rv and ARCH.lower() in rv.lower() and NOTE in rv and 'when you saved it' in rv.lower() and not page.evaluate(TAKE_JS) and not re.search(r'undefined|null|NaN', rv), str([NAME in rv, ARCH in rv, NOTE in rv, page.evaluate(TAKE_JS), re.findall(r'undefined|null|NaN', rv)]))
    check('finds: pins show on the find\'s reveal', page.locator('#app .gal .pin').count() == 1)
    check('finds: the reveal compares the Pulse he gave when saving with today\'s blind one', 'when you saved it: +2' in rv.lower() and 'blind today' in rv.lower(), rv[:200])
    check('finds: the reveal asks "Still a keeper?"', page.locator('[data-act="fkeep"]').count() == 3)
    click_act(page, 'fkeep', 'keep')
    shot(page, 'v42-light-14-find-reveal'); fold(page, 'v42 find reveal')
    page.locator('.pulse button').nth(6).click(); click_act(page, 'reveal')
    fk = page.evaluate("DC.ev('findkeep')[0] || null")
    check('finds: "Still a keeper?" is logged with the find id', fk and fk['verdict'] == 'keep' and fk['fid'] == fe['fid'] and page.evaluate("DC.ev('find')[0].p") == 2, json.dumps(fk))
    play_rest(page, 'v42-find', [])
    mm = page.evaluate('''(pid) => ({ctxs: DC.ev('pulse').filter(e => e.pid === pid).map(e => e.ctx), inModel: DC.M.pulses.some(e => e.pid === pid),
      canon: DC.M.canon.some(c => c.pid === pid), whys: DC.M.whys.some(e => e.pid === pid), feels: DC.M.feelReads.some(r => r.pid === pid),
      finds: !!(DC.M.finds[pid] && DC.M.finds[pid].revealed), seen: !!DC.M.seen[pid]})''', 'f_' + fe['fid'])
    check('finds: Pulses use find / find-still / find-reveal and stay out of the model', mm['ctxs'] == ['find', 'find-still', 'find-reveal'] and not mm['inModel'] and not mm['canon']
          and not mm['whys'] and not mm['feels'] and not mm['seen'] and mm['finds'], json.dumps(mm))
    ins = page.evaluate("DC.ev('day').slice(-1)[0].insightText")
    check('finds: the day\'s insight never names the find', NAME not in ins, ins)
    # the next day is not a find (at most one every 3 days), even though the second one is due soon
    page.evaluate("localStorage.setItem('__dc_now','2027-01-27T10:00:00')"); page.reload(); page.wait_for_selector('#app button')
    k1 = page.evaluate('DC.S.plan.kind')
    page.evaluate("localStorage.setItem('__dc_now','2027-01-28T10:00:00')"); page.reload(); page.wait_for_selector('#app button')
    k2 = page.evaluate('({kind: DC.S.plan.kind, pid: DC.S.plan.read.pid})')
    check('finds: at most one find every 3 days; the next due find comes back after the gap', k1 != 'find' and k2['kind'] == 'find' and k2['pid'] == 'f_' + fid2, f'{k1} {k2}')
    # Study: the returned find shows with his notes; export with photos round-trips
    page.locator('[data-tab="study"]:visible').first.click(); page.wait_for_timeout(200)
    check('finds: a returned find appears in Study with its name', page.locator(f'[data-act="findopen"][data-v="{fe["fid"]}"]').count() == 1)
    page.locator(f'[data-act="findopen"][data-v="{fe["fid"]}"]').click(); page.wait_for_timeout(400)
    ft = page.inner_text('#app')
    check('finds: the find page shows the saved Pulse and the keeper verdict', 'when you saved it +2' in ft.lower() and 'still a keeper' in ft.lower(), ft[:300])
    check('finds: the find page shows what he saved and what he said when it came back', NOTE in ft and 'when it came back' in ft.lower() and page.locator('#app .gal .pin').count() == 1, str([NOTE in ft, page.locator('#app .gal .pin').count()]))
    shot(page, 'v42-light-15-find-study')
    full = page.evaluate('DC.exportFullText()')
    plain = page.evaluate('DC.exportText()')
    fo = json.loads(full)
    check('export: "Back up progress" stays events-only; "with photos" adds finds:{fid: dataURL}', 'finds' not in json.loads(plain) and set(fo.get('finds', {})) == {fe['fid'], fid2}
          and all(v.startswith('data:image/jpeg') for v in fo['finds'].values()), str(list(fo.get('finds', {}).keys())))
    page.locator('[data-tab="settings"]:visible').first.click(); page.wait_for_timeout(150)
    check('Settings offers "Back up with photos" when there are finds', page.locator('[data-act="exportphotos"]').count() == 1)
    click_act(page, 'exportphotos'); page.wait_for_selector('[data-act="exportfullsend"]', timeout=8000)
    check('"Back up with photos" prepares first, then offers a share button that carries the photos', page.evaluate("DC.T.settings.full && JSON.parse(DC.T.settings.full).finds && Object.keys(JSON.parse(DC.T.settings.full).finds).length > 0"))
    ctx2, p2 = new_page('dark')
    n = p2.evaluate('(t) => { const r = DC.importText(t); return r.photos.then(n => ({n, added: r.added})) }', full)
    got = p2.evaluate("(fid) => DC.idbGet(fid).then(u => typeof u === 'string')", fe['fid'])
    check('import with photos restores the find photos into IndexedDB', n['n'] == 2 and got and p2.evaluate("(pid) => !!DC.lib.byId[pid]", 'f_' + fe['fid']), json.dumps(n))
    p2.reload(); p2.wait_for_selector('#app button'); p2.locator('[data-tab="study"]:visible').first.click(); p2.wait_for_timeout(500)
    shot(p2, 'v42-dark-16-finds-study')
    ctx2.close()
    # delete
    page.locator('[data-tab="study"]:visible').first.click(); page.wait_for_timeout(150)
    page.locator(f'[data-act="findopen"][data-v="{fe["fid"]}"]').click(); page.wait_for_timeout(200)
    click_act(page, 'finddel'); click_act(page, 'finddelyes', fe['fid']); page.wait_for_timeout(400)
    gone = page.evaluate("(fid) => DC.idbGet(fid).then(u => u === undefined)", fe['fid'])
    check('finds: delete logs find-del, drops the photo and the registration', gone and page.evaluate("(fid) => DC.ev('find-del').some(e => e.fid === fid) && !DC.lib.byId['f_' + fid]", fe['fid']))
    ctx.close()

    # without IndexedDB (e.g. the single file opened from Files) Finds says photos can't be kept
    nctx = browser.new_context(viewport={'width': 375, 'height': 667}, timezone_id='America/Edmonton', service_workers='block')
    nctx.add_init_script("Object.defineProperty(window, 'indexedDB', {value: undefined, configurable: true});" + INIT % NOW)
    npg = nctx.new_page(); npg.on('pageerror', lambda e: errors.append(f'no-idb: {e}'))
    npg.goto(URL); npg.wait_for_selector('#app button'); npg.wait_for_timeout(200)
    npg.locator('[data-tab="study"]:visible').first.click(); npg.wait_for_timeout(200)
    check('finds: without IndexedDB, Study says photos can\'t be kept here and suggests the Home Screen app', 'can’t be kept' in npg.inner_text('#app') and 'Home Screen' in npg.inner_text('#app')
          and not npg.locator('[data-act="findadd"]').count())
    nctx.close()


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

    if part('main'):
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
            if ':drill:' in st:
                click_act(page, 'drillskip')
            elif ':pair:' in st:
                click_act(page, 'pick', '1'); click_act(page, 'pair'); page.wait_for_selector('[data-act="pairnext"]'); click_act(page, 'pairnext')
            elif ':flash:' in st:
                page.locator('.pulse button').nth(3).click(); page.wait_for_selector('[data-act="flashnext"]'); click_act(page, 'flashnext')
            elif ':thennow:' in st:
                do_thennow(page)
            else:
                raise AssertionError('Unexpected Sunday step ' + st)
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
            open_words(page)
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

    if part('rest'):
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
        click_act(p5, 'still'); p5.wait_for_selector('[data-act="feelnone"]'); click_act(p5, 'feelnone'); open_words(p5)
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

    # ---- v4.2: evidence pins, finds, Your move, Spot the edit, phase timing
    if part('v42'):
        v42(browser, new_page, errors)

    if part('rest'):
        # ---- desktop layout snapshot
        dctx = browser.new_context(viewport={'width': 1280, 'height': 800}, timezone_id='America/Edmonton', service_workers='block')
        dctx.add_init_script(INIT % NOW)
        dp = dctx.new_page(); dp.on('pageerror', lambda e: errors.append(f'desktop: {e}'))
        dp.goto(URL); dp.wait_for_selector('#app button'); click_act(dp, 'skipsort'); dp.wait_for_selector('.pulse button')
        dp.keyboard.press('5'); dp.wait_for_selector('.quiet'); dp.wait_for_selector('[data-act="still"]', timeout=5000)
        dp.keyboard.press('Enter'); dp.wait_for_selector('[data-act="feel"]')
        click_act(dp, 'feel', 'awe'); dp.keyboard.press('Enter'); dp.wait_for_selector('[data-in=text]')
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

if part('rest'):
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
