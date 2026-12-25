"""Exercise real service workers and the quiet / revision paths with disposable browser data."""
import argparse, http.server, threading
from pathlib import Path
from playwright.sync_api import sync_playwright

parser = argparse.ArgumentParser()
parser.add_argument('--chrome')
args = parser.parse_args()
class Handler(http.server.SimpleHTTPRequestHandler):
    fail = True
    def __init__(self, *a, **kw):
        super().__init__(*a, directory=str(Path(__file__).resolve().parents[1]), **kw)
    def log_message(self, *a):
        pass
    def do_GET(self):
        if Handler.fail and '/img/' in self.path:
            self.send_error(503)
            return
        super().do_GET()

server = http.server.ThreadingHTTPServer(('127.0.0.1',0), Handler)
threading.Thread(target=server.serve_forever, daemon=True).start()
url = 'http://127.0.0.1:%s/' % server.server_port
with sync_playwright() as pw:
    browser = pw.chromium.launch(executable_path=args.chrome, args=['--no-sandbox'])
    ctx = browser.new_context(viewport={'width':375,'height':667})
    ctx.add_init_script("window.__DC_FAST=1;window.__DC_NOW='2027-01-04T10:00:00'")
    p=ctx.new_page()
    p.set_default_timeout(9000)
    errors=[]
    p.on('pageerror',lambda e:errors.append(str(e)))
    def click(act):
        p.locator('[data-act="'+act+'"]').first.click()
    def ready():
        p.wait_for_function("document.querySelector('#offline')?.textContent.includes('ready offline')")
    p.goto(url)
    p.wait_for_selector('[data-act=retrycache]')
    Handler.fail=False
    click('retrycache')
    ready()
    ctx.set_offline(True)
    p.reload()
    ready()
    print('PASS offline retry and reload')
    click('skipsort')
    p.wait_for_function('document.querySelector("#app img")?.naturalWidth>0')
    click('pulse')
    click('still')
    click('feelnone')
    field=p.locator('[data-in=text]')
    assert field.bounding_box()['y']<550
    assert p.locator('[data-act=lens]').count()==0
    p.locator('.gal img').first.click()
    assert p.evaluate("DC.S.cur.pins[0].lens")== 'Detail'
    field.fill('Low entrance')
    field.press('Enter')
    field.press_sequentially('under the roof')
    p.wait_for_function("JSON.parse(localStorage.getItem(DC.SKEY)).cur.text?.includes('roof')")
    p.reload()
    assert field.input_value()=='Low entrance\nunder the roof'
    click('reflect')
    p.locator('[data-in=revision]').fill('The canopy shelters a pause.')
    click('revision')
    click('twistskip')
    click('dec')
    click('reg')
    click('place')
    assert p.locator('#next').is_disabled()
    click('flag')
    note=p.locator('[data-in=flag]')
    note.fill('Final note')
    assert p.locator('#next').is_disabled()
    for width,height in [(375,667),(1280,800)]:
        p.set_viewport_size(dict(width=width,height=height))
        nav=p.locator('.gal .photo-nav')
        assert nav.locator('button').first.is_disabled()
        nav.locator('button').last.click()
        assert p.inner_text('.gal-n').startswith('2/')
        p.locator('.gal-slide .gal-img').nth(1).click()
        p.locator('.viewer .photo-nav button').first.click()
        assert p.inner_text('.vw-n').startswith('1/')
        p.locator('.vw-x').click()
        assert p.inner_text('.gal-n').startswith('1/')
    click('keepRating')
    assert p.locator('#next').is_enabled() and note.input_value()=='Final note'
    assert p.evaluate('DC.S.cur.re===DC.S.cur.still')
    print('PASS gallery, viewer, note retention and rating confirmation')
    click('earlyfinish')
    p.wait_for_selector('.done-hero')
    p.locator('[data-tab=notebook]:visible').first.click()
    assert 'shelters a pause' in p.inner_text('#app')
    assert p.evaluate("""()=>{const answer=DC.ev('why')[0],rev=DC.ev('revision')[0];
        return DC.cleanEvent(answer).pins.length===1 && rev.whyId===answer.id && DC.ev('day').length===1}""")
    assert not errors,errors
    print('PASS offline session, free pin, multiline draft, revision, journal and early finish')
    click('nbseg')  # Journal
    p.locator('[data-v=principles]').click()
    p.locator('summary').first.click()
    click('principle')
    p.locator('[data-in=principle-application]').fill('Try a lower canopy.')
    click('saveprinciple')
    p.get_by_role('button',name='Revise',exact=True).first.click()
    p.locator('[data-in=principle-limit]').fill('Retain sightlines.')
    click('saveprinciple')
    p.reload()
    assert p.evaluate('''()=>{const v=DC.ev('principle');
        return v.length===2 && v[1].previous===v[0].id && v[1].limit==='Retain sightlines.' &&
          DC.importText(DC.exportText()).added===0}''')
    p.locator('[data-tab=settings]:visible').first.click()
    p.locator('[data-act=curriculum][data-v=studio]').click()
    assert p.evaluate('DC.store.settings.studio')
    assert not errors, errors
    print('PASS principle versions, backup merge and curriculum toggle')
    browser.close()
server.shutdown()
