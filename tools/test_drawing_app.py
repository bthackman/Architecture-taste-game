"""The weekly drawing and the six-week check in a real browser, with disposable data.
Usage: python3 tools/test_drawing_app.py [--chrome PATH] [--shots DIR]"""
import argparse, http.server, io, json, os, re, tempfile, threading
from pathlib import Path
from PIL import Image, ImageDraw
from playwright.sync_api import sync_playwright

parser = argparse.ArgumentParser()
parser.add_argument('--chrome')
parser.add_argument('--shots')
args = parser.parse_args()
ROOT = Path(__file__).resolve().parents[1]
TMP = Path(tempfile.mkdtemp())
if args.shots:
    os.makedirs(args.shots, exist_ok=True)


class Handler(http.server.SimpleHTTPRequestHandler):
    def __init__(self, *a, **kw):
        super().__init__(*a, directory=str(ROOT), **kw)

    def log_message(self, *a):
        pass


def sheet(n):
    im = Image.new('RGB', (2400, 1700), '#f4f1e8')
    d = ImageDraw.Draw(im)
    for i in range(3):
        x = 120 + i * 760
        d.rectangle([x, 500, x + 600, 1200], outline='#222', width=8)
        d.line([x, 500, x + 300, 300 + 60 * i * n, x + 600, 500], fill='#222', width=8)
        d.ellipse([x + 270, 1300, x + 330, 1360], outline='#222', width=6)
    b = io.BytesIO()
    im.save(b, 'JPEG')
    return {'name': 'sheet.jpg', 'mimeType': 'image/jpeg', 'buffer': b.getvalue()}


server = http.server.ThreadingHTTPServer(('127.0.0.1', 0), Handler)
threading.Thread(target=server.serve_forever, daemon=True).start()
URL = 'http://127.0.0.1:%s/' % server.server_port
INIT = "window.__DC_FAST=1;window.__DC_NOW=localStorage.getItem('__now')||'2027-01-06T10:00:00'"
errors = []
SEED = """()=>{const met=DC.lib.live.filter(p=>p.fame===3&&DC.subMoves(p)).slice(0,3);
  met.forEach((p,i)=>{const sid='seed'+i,day='2027-01-0'+(4+i),t=day+'T10:00:00.000Z';
    DC.log('pulse',{id:sid+'-blind',sid,pid:p.id,view:p.hero.vid,p:1,ctx:'blind',t},day);
    DC.log('why',{id:sid+'-why',sid,pid:p.id,view:p.hero.vid,lenses:['space'],text:i===2?'The low door makes the hall feel taller':'',pins:[{lens:'space',vid:p.hero.vid,x:.4,y:.6}],t},day);
    DC.log('reveal',{id:sid+'-reveal',sid,pid:p.id,view:p.hero.vid,t},day);
    DC.log('day',{complete:true,secs:300,insightText:'Three sessions this week.',t},day)});
  DC.log('principle',{pid:met[0].id,whyId:'seed0-why',application:'Compress the entry before the big room'});
  DC.store.meta.sortOffered=true;DC.store.meta.installHintSeen=true;DC.save();DC.saveSession=()=>true;DC.clearSession()}"""

with sync_playwright() as pw:
    browser = pw.chromium.launch(executable_path=args.chrome, args=['--no-sandbox'])

    def context(scheme='light', w=375, h=667, script=INIT):
        ctx = browser.new_context(viewport={'width': w, 'height': h}, color_scheme=scheme, accept_downloads=True)
        ctx.add_init_script(script)
        p = ctx.new_page()
        p.set_default_timeout(9000)
        p.on('pageerror', lambda e: errors.append(str(e)))
        p.on('dialog', lambda d: d.dismiss())
        return ctx, p

    ctx, p = context()

    def click(act, v=None):
        p.locator('[data-act="%s"]%s' % (act, '' if v is None else '[data-v="%s"]' % v)).first.click()

    def put(name, text):
        p.locator('[data-in="dw-%s"]' % name).fill(text)

    def text():
        return p.inner_text('#app')

    def tab(name):
        p.locator('[data-tab="%s"]:visible' % name).first.click()

    def travel(day):
        p.evaluate("d=>localStorage.setItem('__now',d+'T10:00:00')", day)
        p.reload()
        p.wait_for_selector('#app button')

    def layout(where):
        """No sideways scroll, and every tap target at least 44 px, in light and dark."""
        bad = p.evaluate("""()=>{const out=[];if(document.documentElement.scrollWidth>innerWidth)out.push('scrolls sideways '+document.documentElement.scrollWidth);
          document.querySelectorAll('#app button,#app select,#app textarea,#app summary').forEach(b=>{const r=b.getBoundingClientRect();
            if(r.width&&(r.height<43.5))out.push(b.innerText.slice(0,30)+' '+r.width+'x'+r.height);
            if(r.right>innerWidth+1)out.push('off screen: '+b.innerText.slice(0,30))});return out}""")
        assert not bad, (where, bad)
        if args.shots:
            for scheme in ('light', 'dark'):
                p.emulate_media(color_scheme=scheme)
                p.wait_for_timeout(120)
                p.screenshot(path='%s/%s-%s.png' % (args.shots, where, scheme), full_page=True)
            p.emulate_media(color_scheme='light')

    def loaded(sel):
        p.wait_for_function("s=>{const a=[...document.querySelectorAll(s)];return a.length&&a.every(i=>i.naturalWidth>0)}", arg=sel)

    p.goto(URL)
    p.wait_for_selector('#app button')
    p.evaluate(SEED)
    p.reload()
    # --- the nudge on the close card, once per week
    p.wait_for_selector('.done-hero')
    assert p.locator('.dw-nudge').count() == 1
    layout('01-close')
    click('drawskip')
    assert p.locator('.dw-nudge').count() == 0
    p.reload()
    p.wait_for_selector('.done-hero')
    assert p.locator('.dw-nudge').count() == 0
    print('PASS one quiet line on the close card, gone until Monday after "Not this week"')

    # --- a drawing with a photo, reloaded half way
    tab('study')
    layout('02-study')
    assert p.locator('a[href="./study.html"]').count() == 1
    click('drawopen', 'new')
    assert 'low door' in text() and 'THE BRIEF' in text().upper()
    loaded('.dw-pic img')
    layout('03-set')
    first = p.evaluate('DC.store.meta.drawDraft.decision.text')
    click('dwdecision')
    assert p.evaluate('DC.store.meta.drawDraft.decision.text') != first
    b0 = p.inner_text('.dw-brief h2')
    click('dwbrief')
    assert p.inner_text('.dw-brief h2') != b0
    click('dwstep', 'draw')
    layout('04-draw')
    assert p.locator('[data-act=dwbest]').count() == 0, 'no judging while drawing'
    click('dwstep', 'mark')
    p.set_input_files('#dwfile', sheet(1))
    loaded('.dw-photo img')
    click('dwbest', '2')
    put('cost', 'A darker <b>lobby</b>')
    brief = p.evaluate('DC.store.meta.drawDraft.brief.title')
    p.reload()
    p.wait_for_selector('#app button')
    tab('study')
    click('drawopen', 'new')
    loaded('.dw-photo img')
    assert p.input_value('[data-in="dw-cost"]') == 'A darker <b>lobby</b>' and p.locator('.dw-num .on').inner_text() == '2'
    layout('05-mark')
    click('dwsave')
    assert brief in text() and 'lobby' not in text()
    layout('06-home')
    print('PASS a full drawing: decision, brief, three answers, photo, reload, saved')

    # --- it returns after 28 days, blind
    travel('2027-02-02')
    tab('study')
    assert p.locator('[data-act=drawopen][data-v^="back:"]').count() == 0
    travel('2027-02-03')
    tab('study')
    p.locator('[data-act=drawopen][data-v^="back:"]').first.click()
    loaded('.dw-photo img')
    blind = p.inner_html('#app')
    decision = p.evaluate('DC.drawings()[0].decision.text')
    assert brief in blind and 'lobby' not in blind and decision not in blind and 'trongest' not in blind
    layout('07-back')
    put('b-works', 'The turn at the door')
    p.reload()
    tab('study')
    p.locator('[data-act=drawopen][data-v^="back:"]').first.click()
    assert p.input_value('[data-in="dw-b-works"]') == 'The turn at the door'
    put('b-redraw', 'The roof edge')
    p.locator('[data-act=dwcompare]').click()
    now = text()
    for t in ('Number 2', 'A darker <b>lobby</b>', 'The turn at the door', 'The roof edge', decision):
        assert t in now, t
    loaded('.dw-photo img')
    layout('08-compare')
    p.locator('[data-act=dwprin]').first.click()
    put('p-application', 'Hold the door low, then let go')
    layout('09-principle')
    click('dwprinsave')
    assert p.evaluate("()=>{const e=DC.ev('principle').pop();return e.drawing===DC.drawings()[0].did&&e.application.startsWith('Hold')}")
    p.locator('[data-act=dwredraw]').click()
    assert brief in text() and p.locator('[data-act=dwbrief]').count() == 0
    click('dwstep', 'draw')
    click('dwstep', 'mark')
    click('dwbest', '1')
    put('cost', 'Nothing yet')
    click('dwsave')
    assert p.evaluate("()=>{const d=DC.drawings();return d.length===2&&d[1].prev===d[0].did&&!d[1].photos.length}")
    print('PASS back after 28 days without notes, then side by side, a principle, and a redraw with no photo')

    # --- a decision at work, from the Notebook
    tab('notebook')
    click('nbseg', 'principles')
    p.locator('[data-act=drawopen][data-v^="decide:"]').first.click()
    assert p.input_value('[data-in="dw-src"]').startswith('p:')

    def decide(t):
        put('dec', t)
        p.locator('[data-in="dw-src"]').select_option(index=1)
        click('dwdecide')

    # --- the six-week check
    click('drawopen', 'home')
    click('drawopen', 'check')
    layout('10-check')

    def critique(side, words):
        click('ckopen', side + ':critique')
        name = p.evaluate("()=>{const q=DC.lib.byId[DC.store.meta.checkDraft.pid];return [q.name,q.arch]}")
        assert not any(n in p.inner_html('#app') for n in name), 'the building stays unnamed'
        loaded('.dw-photo img')
        if side == 'before':
            v = p.evaluate('DC.store.meta.checkDraft.pid')
            click('ckknow')
            assert p.evaluate('DC.store.meta.checkDraft.pid') != v
            loaded('.dw-photo img')
            layout('11-critique')
        put('ck', words)
        p.reload()
        tab('study')
        click('drawopen', 'home')
        click('drawopen', 'check')
        assert p.input_value('[data-in="dw-ck"]') == words
        click('cksave')
        assert words not in p.inner_html('#app')

    def sketch(side, n):
        click('ckopen', side + ':sketch')
        p.set_input_files('#dwfile', sheet(n))
        loaded('.dw-photo img')
        if side == 'before':
            layout('12-sketch')
        click('cksave')

    critique('before', 'First words about the wall')
    sketch('before', 0)
    assert 'Put away until 17 Mar' in text()
    click('drawopen', 'decide')
    for t in ('Moved the door', 'Lowered the sill', 'Kept the tree'):
        decide(t)
    layout('13-decide')
    travel('2027-03-17')
    tab('study')
    click('drawopen', 'home')
    click('drawopen', 'check')
    assert 'Six weeks are up' in text()
    critique('after', 'Later words about the roof')
    sketch('after', 2)
    loaded('.dw-photo img')
    p.wait_for_selector('[data-act=ckfile]:enabled')
    assert not re.search(r'\d (Jan|Feb|Mar)\b', text()), 'no dates on the pairs'
    layout('14-pairs')
    with p.expect_download() as dl:
        click('ckfile')
    dl.value.save_as(TMP / 'pairs.html')
    page = (TMP / 'pairs.html').read_text(encoding='utf-8')
    assert page.count('src="data:image/jpeg;base64,') == 4 and 'First words' in page and 'Later words' in page
    bare = re.sub(r'data:image/[^"]*', '', page)
    assert 'http' not in bare and '<script' not in bare and not re.search(r'2027|earlier one|later one|newer|data-', bare)
    q = ctx.new_page()
    q.goto('file://%s' % (TMP / 'pairs.html'))
    if args.shots:
        q.screenshot(path=args.shots + '/15-pairs-file.png', full_page=True)
    q.close()
    later = p.evaluate("DC.pairOrder(DC.checkState(DC.gameDay()).cid,'critique')[0]==='after'?'X':'Y'")
    click('ckpick', 'critique:' + later)
    put('ckw-critique', 'It names the cost')
    click('ckpick', 'sketch:same')
    if args.shots:
        p.emulate_media(media='print')
        p.screenshot(path=args.shots + '/16-print.png', full_page=True)
        p.emulate_media(media='screen')
    click('ckmark')
    assert 'Keep going' in text() and 'not proof' in text() and '3 traced' in text()
    layout('17-result')
    print('PASS six-week check: two blind pieces, put away, repeated, shuffled pairs in one file, plain reading')

    # --- nothing reached the taste model
    assert p.evaluate("DC.M.pulses.length===3&&DC.M.pairs.length===0&&DC.M.exposure.n===3&&Object.keys(DC.M.revealed).length===3")

    # --- backup round trip, with photos, twice, into an empty browser
    tab('settings')
    click('exportphotos')
    p.wait_for_selector('[data-act=exportfullsend]')
    backup = p.evaluate('DC.T.settings.full')
    n = p.evaluate('DC.store.events.length')
    assert len(json.loads(backup)['finds']) == 3
    ctx2, p2 = context(script="window.__DC_FAST=1;window.__DC_NOW='2027-03-17T10:00:00'")
    p2.goto(URL)
    p2.wait_for_selector('#app button')
    load = "async t=>{const r=DC.importText(t);const k=await r.photos;DC.M=DC.model(DC.store.events,DC.lib);return [r.added,r.bad,k]}"
    assert p2.evaluate(load, backup) == [n, 0, 3]
    assert p2.evaluate(load, backup) == [0, 0, 0]
    p2.reload()
    p2.locator('[data-tab=study]:visible').first.click()
    p2.locator('[data-act=drawopen][data-v=home]').first.click()
    p2.locator('[data-act=drawopen][data-v^="see:"]').first.click()
    p2.wait_for_function("document.querySelector('.dw-photo img')?.naturalWidth>0")
    assert p2.evaluate('Object.keys(DC.findPhotos).length') == 0, 'drawing photos are not finds'
    print('PASS backup with photos restores everything once')

    # --- no IndexedDB: said plainly, and it still works. Phone file: the same, and the study link is the full address
    ctx3, p3 = context(script="Object.defineProperty(window,'indexedDB',{value:undefined});" + INIT)
    p3.goto('file://%s' % (ROOT / 'dist/daily-crit-phone.html'))
    p3.wait_for_selector('#app button')
    p3.locator('[data-tab=study]:visible').first.click()
    assert p3.locator('a[href^="https://bthackman.github.io/"][href$="study.html"]').count() == 1
    p3.locator('[data-act=drawopen][data-v=new]').first.click()
    p3.locator('[data-in="dw-own"]').fill('One door, two speeds')
    p3.locator('[data-act=dwstep][data-v=draw]').click()
    p3.locator('[data-act=dwstep][data-v=mark]').click()
    assert 'can’t be kept' in p3.inner_text('#app') and p3.locator('#dwfile').count() == 0
    p3.locator('[data-act=dwbest]').first.click()
    p3.locator('[data-in="dw-cost"]').fill('Width')
    p3.locator('[data-act=dwsave]').click()
    assert p3.evaluate("DC.drawings()[0].decision.from") == 'own'
    print('PASS phone file with no photo storage')

    # --- offline: the page and the study both open from the service worker
    p2.wait_for_function("navigator.serviceWorker.ready.then(()=>!!navigator.serviceWorker.controller)")
    ctx2.set_offline(True)
    p2.reload()
    p2.locator('[data-tab=study]:visible').first.click()
    assert p2.locator('[data-act=drawopen]').count()
    p2.locator('a[href="./study.html"]').click()
    p2.wait_for_selector('h1')
    assert 'better architect' in p2.inner_text('h1')

    # --- a photo whose drawing was deleted here stays deleted after an import; "delete everything" takes the photos too
    p2.goto(URL)
    p2.wait_for_selector('#app button')
    assert 'Example:' not in p2.evaluate("(DC.M.revealed={},[0,1,2,3,4].map(DC.ui.axisHelp).join(''))"), 'names an unmet building'
    keys = "()=>DC.idb('readonly',s=>s.getAllKeys())"
    did = p2.evaluate("DC.drawings().filter(e=>e.photos.length)[0].did")
    p2.evaluate("did=>DC.act.dwdelyes(did)", did)
    p2.wait_for_function("did=>DC.idb('readonly',s=>s.getAllKeys()).then(k=>!k.some(x=>x.includes(did)))", arg=did)
    assert p2.evaluate(load, backup) == [0, 0, 0]
    assert p2.evaluate(keys), 'other photos are still here'
    p2.evaluate("()=>{DC.tab='settings';DC.act.reset()}")
    p2.locator('[data-in=reset]').fill('reset')
    p2.locator('[data-act=resetgo]').click()
    p2.wait_for_function("DC.idb('readonly',s=>s.getAllKeys()).then(k=>!k.length)")
    assert p2.evaluate("!DC.store.events.length&&!localStorage.getItem(DC.FKEY)")
    print('PASS deleted photos stay deleted, and delete everything takes them all')
    assert not errors, errors
    print('PASS offline, and no page errors')
    browser.close()
server.shutdown()
