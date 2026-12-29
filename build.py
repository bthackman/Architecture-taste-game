#!/usr/bin/env python3
"""Build Daily crit v4.

  validate src/library/*.json  ->  process raw/<vid>.jpg into img/<hash>.jpg (1400 px, q80)
  ->  index.html + sw.js + manifest.webmanifest + icons (GitHub Pages)
  ->  dist/daily-crit-phone.html (single file, heroes only, 900 px q62, no service worker)
  ->  report

Usage:
  python3 build.py                 # stop with a list if any library file is invalid
  python3 build.py --skip-invalid  # leave invalid files out of the build, still list them
Requires Python 3 and Pillow. Re-runnable: images are only re-processed when the
original (or its blur boxes) change; img/manifest.json records what each hashed file is.
"""
import base64, collections, datetime, glob, hashlib, io, json, os, re, shutil, sys

from PIL import Image, ImageFilter, ImageOps

G = os.path.dirname(os.path.abspath(__file__)) + '/'
S, LIB, RAW, IMG = G + 'src/', G + 'src/library/', G + 'raw/', G + 'img/'
MAN = IMG + 'manifest.json'
WEB_PX, WEB_Q, PHONE_PX, PHONE_Q = 1400, 80, 900, 62
PHONE_ALT_PX, PHONE_ALT_Q = 600, 50   # alternate views (the gallery, the sort and pairs)
PHONE_MAX_VIEWS = 4                   # per building, hero included
PHONE_BUDGET = 14_000_000             # bytes; alternates are dropped (lowest priority first) to stay under
# Which alternates a building's phone gallery keeps (lower first), and the order they are dropped
# in when the file is over budget (lower dropped first): context, model, extra exteriors, drawings,
# details, interiors.
PHONE_KEEP_RANK = {'interior': 0, 'exterior': 1, 'detail': 1, 'plan': 2, 'section': 2, 'drawing': 2, 'model': 3, 'context': 4}
PHONE_DROP_TIER = {'context': 0, 'model': 1, 'exterior': 2, 'detail': 3, 'interior': 5, 'plan': 6, 'section': 6, 'drawing': 6}
PAIR_TYPES = {'exterior', 'interior', 'context'}

LENSES = {'form', 'order', 'space', 'light', 'tectonics', 'site', 'use', 'atmos'}
REGIONS = {'canada', 'usa', 'latam', 'europe', 'africa', 'mideast', 'asia', 'oceania'}
SUBREGIONS = {'west', 'prairies', 'central', 'atlantic', 'north'}
VIEW_TYPES = {'exterior', 'interior', 'plan', 'section', 'detail', 'context', 'model', 'drawing'}
REQUIRED = ('id', 'name', 'arch', 'year', 'place', 'region', 'ax', 'views')
APP_ORDER = ['util.js', 'store.js', 'model.js', 'schedule.js', 'insights_base.js', 'ui.js', 'session.js',
             'drills.js', 'walls.js', 'finds.js', 'tabs.js', 'offline.js', 'studio.js', 'tasteStudy.js', 'dialogue.js', 'drawing.js', 'main.js']
RAW_EXT = ('.jpg', '.jpeg', '.png', '.webp', '.JPG', '.JPEG', '.PNG')


# ---------------------------------------------------------------- validation
def validate(p, fname, seen_vids):
    e = []
    for k in REQUIRED:
        if p.get(k) in (None, '', []):
            e.append(f'missing "{k}"')
    if e:
        return e
    if p['id'] != fname:
        e.append(f'id "{p["id"]}" does not match file name')
    if not isinstance(p['year'], int):
        e.append('year must be an integer (use yearNote for ranges)')
    if 'phases' in p and (not isinstance(p['phases'],list) or not p['phases'] or
            any(not isinstance(x,dict) or not isinstance(x.get('year'),int) or
                not isinstance(x.get('label'),str) or not x['label'].strip() for x in p['phases'])):
        e.append('phases must contain labels and integer years')
    if p['region'] not in REGIONS:
        e.append(f'region "{p["region"]}" not one of {sorted(REGIONS)}')
    if p.get('subregion') not in (None, *SUBREGIONS):
        e.append(f'subregion "{p.get("subregion")}" not one of {sorted(SUBREGIONS)}')
    if p['region'] == 'canada' and not p.get('subregion'):
        e.append('Canadian precedent needs a subregion')
    ax = p['ax']
    if not (isinstance(ax, list) and len(ax) == 5 and all(isinstance(a, (int, float)) and -2 <= a <= 2 for a in ax)):
        e.append('ax must be 5 numbers in -2..2')
    if p.get('fame') not in (None, 1, 2, 3):
        e.append('fame must be 1, 2 or 3')
    if p.get('drop') and not re.fullmatch(r'\d{4}-\d{2}', str(p['drop'])):
        e.append('drop must be "YYYY-MM"')
    for k, t in (p.get('bf') or []):
        if k not in LENSES and k not in ('moment', 'idea', 'context'):
            e.append(f'bf lens "{k}" unknown')
    views = p['views']
    heroes = [v for v in views if v.get('hero')]
    if len(heroes) != 1:
        e.append(f'needs exactly one hero view (has {len(heroes)})')
    for i, v in enumerate(views):
        tag = f'view {v.get("vid", i)}'
        if not v.get('vid'):
            e.append(f'{tag}: missing vid')
            continue
        if v['vid'] in seen_vids:
            e.append(f'{tag}: vid also used by {seen_vids[v["vid"]]}')
        if v.get('type') not in VIEW_TYPES:
            e.append(f'{tag}: type "{v.get("type")}" not one of {sorted(VIEW_TYPES)}')
        c = v.get('credit')
        if not (isinstance(c, dict) and c.get('lic') and c.get('page')):
            e.append(f'{tag}: credit needs lic and page')
        if not (v.get('alt_blind') or '').strip():
            e.append(f'{tag}: missing alt_blind')
        else:
            for bad in name_tokens(p):
                if re.search(r'\b' + re.escape(bad) + r'\b', v['alt_blind'], re.I):
                    e.append(f'{tag}: alt_blind names "{bad}"')
        if v.get('photoQ') not in (1, 2, 3):
            e.append(f'{tag}: photoQ must be 1, 2 or 3')
        for k, t in (v.get('ph') or []):
            if k not in LENSES:
                e.append(f'{tag}: ph lens "{k}" unknown')
        for b in (v.get('blur') or []):
            if not (len(b) == 4 and all(0 <= x <= 1 for x in b) and b[0] < b[2] and b[1] < b[3]):
                e.append(f'{tag}: blur box {b} must be [x0,y0,x1,y1] in 0..1')
    if heroes and len(heroes[0].get('ph') or []) < 2:
        e.append('hero view needs at least 2 "ph" notes')
    con = p.get('consequence')
    if con is not None:
        if not isinstance(con, dict) or not con or set(con) - {'cost', 'trouble', 'winter'}:
            e.append('consequence may only hold cost, trouble and winter')
        else:
            for k, c in con.items():
                if not (isinstance(c, dict) and (c.get('text') or '').strip() and str(c.get('src') or '').startswith('http')):
                    e.append(f'consequence.{k} needs text and a source URL')
    for t in p.get('tech') or []:
        if not (t.get('q') and t.get('a')):
            e.append('tech entries need q and a')
    return e


def name_tokens(p):
    """Distinctive words of the name/architect that must not appear in alt_blind."""
    stop = {'the', 'and', 'of', 'de', 'du', 'la', 'le', 'for', 'house', 'museum', 'church', 'library', 'art',
            'centre', 'center', 'gallery', 'hall', 'school', 'building', 'institute', 'architects', 'architecture',
            'studio', 'with', 'city', 'national', 'university', 'chapel', 'field', 'primary', 'pavilion',
            'roman', 'under', 'partners', 'associates', 'canada', 'canadian', 'royal', 'new', 'st', 'saint',
            'public', 'central', 'park', 'tower', 'inn', 'island', 'museum,', 'contemporary', 'history', 'sauna',
            'learning', 'square', 'bath', 'baths', 'airport', 'theatre', 'opera', 'memorial', 'residence',
            'arts', 'modern', 'station', 'court', 'courthouse', 'arena', 'office', 'house,', 'glass'}
    words = re.findall(r"[A-Za-zÀ-ÿ’'-]{4,}", (p.get('name') or '') + ' ' + (p.get('arch') or ''))
    return sorted({w for w in words if w.lower() not in stop})


def load_library(skip_invalid):
    files = sorted(glob.glob(LIB + '*.json'))
    lib, problems, seen = [], {}, {}
    for f in files:
        fname = os.path.basename(f)[:-5]
        if fname.startswith('_'):
            continue
        try:
            p = json.load(open(f, encoding='utf-8'))
        except Exception as ex:
            problems[fname] = [f'not valid JSON: {ex}']
            continue
        errs = validate(p, fname, seen)
        if errs:
            problems[fname] = errs
            continue
        for v in p['views']:
            seen[v['vid']] = p['id']
        lib.append(p)
    no_take = [p['id'] for p in lib if not (isinstance(p.get('take'), str) and p['take'].strip())]
    if no_take:
        print(f'warning: {len(no_take)} precedent(s) have no "take" (the reveal skips "My take"): ' + ', '.join(no_take))
    names = collections.defaultdict(list)
    for p in lib:
        names[re.sub(r'[^a-z0-9]', '', p['name'].lower())].append(p['id'])
    dups = [ids for ids in names.values() if len(ids) > 1]
    if dups:
        print('WARNING: possible duplicate precedents (same name): ' + '; '.join(' = '.join(d) for d in dups))
    if problems:
        print('\n' + '!' * 70)
        print(f'VALIDATION: {len(problems)} library file(s) have problems:')
        for k, errs in problems.items():
            print(f'  src/library/{k}.json')
            for x in errs:
                print(f'      - {x}')
        print('!' * 70 + '\n')
        if not skip_invalid:
            print('Build stopped. Fix the files above, or run with --skip-invalid to leave them out.')
            sys.exit(1)
    return lib, problems


# ---------------------------------------------------------------- images
def raw_path(vid):
    for ext in RAW_EXT:
        if os.path.exists(RAW + vid + ext):
            return RAW + vid + ext
    return None


def process(src, blur, px, q):
    im = Image.open(src)
    im = ImageOps.exif_transpose(im).convert('RGB')
    for x0, y0, x1, y1 in blur or []:
        w, h = im.size
        box = (int(x0 * w), int(y0 * h), int(x1 * w + .999), int(y1 * h + .999))
        region = im.crop(box)
        rad = max(8, int(max(region.size) / 6))
        region = region.filter(ImageFilter.GaussianBlur(rad)).filter(ImageFilter.GaussianBlur(rad))
        im.paste(region, box)
    im.thumbnail((px, px), Image.LANCZOS)
    b = io.BytesIO()
    im.save(b, 'JPEG', quality=q, optimize=True, progressive=True)
    return b.getvalue(), im.size


def images(lib):
    os.makedirs(IMG, exist_ok=True)
    man = json.load(open(MAN)) if os.path.exists(MAN) else {}
    vids = {v['vid']: v for p in lib for v in p['views']}
    # v3 left photos as img/<vid>.jpg: move them to raw/ so their names don't leak.
    for f in os.listdir(IMG):
        stem, ext = os.path.splitext(f)
        if ext.lower() in ('.jpg', '.jpeg', '.png') and not re.fullmatch(r'[0-9a-f]{12}', stem):
            os.makedirs(RAW, exist_ok=True)
            if not raw_path(stem):
                shutil.move(IMG + f, RAW + stem + ext.lower().replace('jpeg', 'jpg'))
            else:
                os.remove(IMG + f)
    out, missing, made = {}, [], 0
    for vid, v in vids.items():
        src, m = raw_path(vid), man.get(vid)
        blur = v.get('blur') or []
        if src:
            sig = hashlib.sha1(open(src, 'rb').read() + json.dumps(blur).encode()).hexdigest()[:16]
            if m and m.get('sig') == sig and os.path.exists(IMG + m['f']):
                out[vid] = m
                continue
            data, size = process(src, blur, WEB_PX, WEB_Q)
            name = hashlib.sha1(data).hexdigest()[:12] + '.jpg'
            open(IMG + name, 'wb').write(data)
            out[vid] = {'f': name, 'sig': sig, 'w': size[0], 'h': size[1]}
            made += 1
        elif m and os.path.exists(IMG + m['f']):
            if json.dumps(blur) != json.dumps(m.get('blur', [])) and blur:
                print(f'  warning: {vid}: blur changed but raw/{vid}.jpg is missing, so it was not re-applied')
            out[vid] = m
        else:
            missing.append(vid)
        if vid in out:
            out[vid]['blur'] = blur
    keep = {m['f'] for m in out.values()}
    # keep files of views that are temporarily invalid/missing from this build (other agents' work)
    keep |= {m['f'] for k, m in man.items() if k not in out}
    for f in os.listdir(IMG):
        if re.fullmatch(r'[0-9a-f]{12}\.jpg', f) and f not in keep:
            os.remove(IMG + f)
    allman = {**{k: m for k, m in man.items() if k not in out}, **out}
    json.dump(dict(sorted(allman.items())), open(MAN, 'w'), indent=0)
    return out, missing, made


def phone_uri(vid, man, px=PHONE_PX, q=PHONE_Q):
    src = raw_path(vid)
    blur = man[vid].get('blur')
    data, _ = process(src, blur, px, q) if src else process(IMG + man[vid]['f'], None, px, q)
    return 'data:image/jpeg;base64,' + base64.b64encode(data).decode()


# ---------------------------------------------------------------- outputs
def insights_js():
    """Wrap src/insights.js (if present) so its globals can't clash with the app. Exposes
    INSIGHTS_EXT (array of templates) and INSIGHTS_EXT_CTX (its own ctx builder, if it has one)."""
    f = S + 'insights.js'
    if not os.path.exists(f):
        return 'var INSIGHTS_EXT=[],INSIGHTS_EXT_CTX=null;'
    t = open(f, encoding='utf-8').read()
    t = re.sub(r'^\s*export\s+default\s+', 'var INSIGHTS=', t, flags=re.M)
    t = re.sub(r'^\s*export\s+(const|let|var|function)\s+', r'\1 ', t, flags=re.M)
    return ('var INSIGHTS_EXT_ALL=(function(){try{var module={exports:null},exports={};\n' + t +
            '\n;var r=(typeof INSIGHTS!=="undefined"&&INSIGHTS)||module.exports||[];'
            'return {list:Array.isArray(r)?r:[],build:(typeof buildInsightCtx==="function")?buildInsightCtx:null}}'
            'catch(e){console.warn("insights.js failed",e);return {list:[],build:null}}})();\n'
            'var INSIGHTS_EXT=INSIGHTS_EXT_ALL.list,INSIGHTS_EXT_CTX=INSIGHTS_EXT_ALL.build;')


def glossary():
    f = S + 'glossary.json'
    if not os.path.exists(f):
        return None
    try:
        return json.load(open(f, encoding='utf-8'))
    except Exception as ex:
        print(f'  warning: src/glossary.json is not valid JSON ({ex}); building without it')
        return None


ELEV_TYPES = {'ground', 'rect', 'line', 'poly', 'arc', 'rep'}
ELEV_CLASSES = {'solid', 'mass', 'glass', 'column', 'roof', 'thin', 'thick', 'void', 'water', 'earth'}
ELEV_EXPR = re.compile(r'^(?!.*//)[0-9.+\-*/() v]+$')


def elev_num(x, where, errs):
    """A coordinate: a number, or an expression in v using only digits . + - * / ( ) and spaces."""
    if isinstance(x, bool):
        errs.append(f'{where}: not a number')
    elif isinstance(x, (int, float)):
        return
    elif isinstance(x, str) and ELEV_EXPR.match(x):
        try:
            for v in (0.5, 1.0, 7.0):
                float(eval(x, {'__builtins__': {}}, {'v': v}))
        except Exception as ex:
            errs.append(f'{where}: expression "{x}" does not evaluate ({ex})')
    else:
        errs.append(f'{where}: "{x}" is neither a number nor a plain expression in v')


def elev_el(e, where, errs):
    t = e.get('t') if isinstance(e, dict) else None
    if t not in ELEV_TYPES:
        errs.append(f'{where}: element type "{t}" not one of {sorted(ELEV_TYPES)}')
        return
    if e.get('c') is not None and e['c'] not in ELEV_CLASSES:
        errs.append(f'{where}: class "{e["c"]}" not one of {sorted(ELEV_CLASSES)}')
    keys = {'ground': (), 'rect': ('x', 'y', 'w', 'h'), 'line': ('x1', 'y1', 'x2', 'y2'), 'arc': ('cx', 'cy', 'r', 'a0', 'a1'),
            'rep': ('n', 'x', 'dx'), 'poly': ()}[t]
    for k in keys:
        if k not in e:
            errs.append(f'{where}: {t} needs "{k}"')
        else:
            elev_num(e[k], f'{where}.{k}', errs)
    if t == 'ground' and 'y' in e:
        elev_num(e['y'], f'{where}.y', errs)
    if t == 'poly':
        pts = e.get('pts')
        if not (isinstance(pts, list) and len(pts) >= 2 and all(isinstance(q, list) and len(q) == 2 for q in pts)):
            errs.append(f'{where}: poly needs pts [[x, y], ...]')
        else:
            for i, q in enumerate(pts):
                elev_num(q[0], f'{where}.pts[{i}].x', errs)
                elev_num(q[1], f'{where}.pts[{i}].y', errs)
    if t == 'rep':
        if 'dy' in e:
            elev_num(e['dy'], f'{where}.dy', errs)
        elev_el(e.get('el'), f'{where}.el', errs)


def elevations(lib):
    """src/elevations.json: simple vector elevations for the "Your move" and "Spot the edit" drills.
    Validated here; items for precedents not in this build are left out. Returns (data or None, problems)."""
    f = S + 'elevations.json'
    if not os.path.exists(f):
        return None, []
    try:
        d = json.load(open(f, encoding='utf-8'))
    except Exception as ex:
        return None, [f'elevations.json is not valid JSON ({ex})']
    ids = {p['id'] for p in lib}
    out, probs, seen = [], [], set()
    for i, it in enumerate(d.get('items') or []):
        errs, tag = [], f'elevations[{i}] {it.get("pid")}'
        if it.get('pid') in seen:
            errs.append('pid appears twice')
        for k in ('w', 'h'):
            if not (isinstance(it.get(k), (int, float)) and it[k] > 0):
                errs.append(f'"{k}" must be a positive number')
        els = it.get('els')
        if not (isinstance(els, list) and els):
            errs.append('"els" must be a non-empty list')
        else:
            for j, e in enumerate(els):
                elev_el(e, f'els[{j}]', errs)
        mv = it.get('move') or {}
        for k in ('v0', 'min', 'max', 'step', 'actual'):
            if not isinstance(mv.get(k), (int, float)) or isinstance(mv.get(k), bool):
                errs.append(f'move.{k} must be a number')
        for k in ('q', 'label', 'why', 'unit'):
            if not (isinstance(mv.get(k), str) and mv[k].strip()):
                errs.append(f'move.{k} must be text')
        if not errs:
            if not (mv['min'] < mv['max'] and mv['step'] > 0):
                errs.append('move needs min < max and step > 0')
            elif not (mv['min'] <= mv['actual'] <= mv['max'] and mv['min'] <= mv['v0'] <= mv['max']):
                errs.append('move.actual and move.v0 must lie within min..max')
        dl = (it.get('edit') or {}).get('delta')
        if not (isinstance(dl, (int, float)) and dl > 0):
            errs.append('edit.delta must be a positive number')
        elif not errs and not (mv['actual'] + dl <= mv['max'] or mv['actual'] - dl >= mv['min']):
            errs.append('edit.delta moves the built value outside min..max both ways')
        if errs:
            probs.append(tag + ': ' + '; '.join(errs))
            continue
        seen.add(it['pid'])
        if it['pid'] in ids:
            out.append(it)
    return {'v': d.get('v', 1), 'items': out}, probs


WALL_KINDS = {'load', 'water', 'air', 'heat'}


def walls(lib):
    """src/walls.json: the wall sections in Study. Checks ids, text, sources and links here (geometry is
    checked by tools/test_walls.js). Returns (data or None, problems); sections with problems are left out."""
    f = S + 'walls.json'
    if not os.path.exists(f):
        return None, []
    try:
        d = json.load(open(f, encoding='utf-8'))
    except Exception as ex:
        return None, [f'walls.json is not valid JSON ({ex})']
    ids, out, probs, seen = {p['id']: p for p in lib}, [], [], set()
    num = lambda x: isinstance(x, (int, float)) and not isinstance(x, bool)
    pts = lambda q: isinstance(q, list) and len(q) >= 2 and all(isinstance(a, list) and len(a) == 2 and all(map(num, a)) for a in q)
    for i, s in enumerate(d.get('items') or []):
        errs = []
        if not re.fullmatch(r'[a-z0-9-]{2,30}', str(s.get('id'))) or s.get('id') in seen:
            errs.append('id must be short, lower case and unique')
        if s.get('kind') not in WALL_KINDS:
            errs.append(f'kind must be one of {sorted(WALL_KINDS)}')
        for k in ('title', 'assembly', 'q', 'why', 'wrong', 'design'):
            if not (isinstance(s.get(k), str) and s[k].strip()):
                errs.append(f'needs text for "{k}"')
        if not (isinstance(s.get('view'), list) and len(s['view']) == 4 and all(map(num, s['view'])) and s['view'][2] > 0 and s['view'][3] > 0):
            errs.append('view must be [x, y, width, height] in mm')
        for j, e in enumerate(s.get('els') or [{}]):
            t = e.get('t')
            if not ((t == 'r' and all(num(e.get(k)) for k in 'xywh') and e['w'] > 0 and e['h'] > 0 and e.get('m')) or
                    (t in ('p', 'l') and pts(e.get('pts')) and e.get('m')) or (t == 'x' and e.get('s') and num(e.get('x')) and num(e.get('y')))):
                errs.append(f'els[{j}] is not a valid r, p, l or x element')
        if not s.get('answer') or not all(pts(a.get('pts')) for a in s['answer']) or not all(map(pts, s.get('fault') or [])):
            errs.append('answer needs at least one path of points (and fault only paths)')
        if not s.get('key') or not all(len(k) == 5 and isinstance(k[0], str) and all(map(num, k[1:])) for k in s['key']):
            errs.append('key entries are [text, x, y, target x, target y]')
        if not s.get('sources') or not all(len(q) == 2 and str(q[1]).startswith('https://') for q in s['sources']):
            errs.append('needs at least one source [label, https URL]')
        for q in s.get('links') or []:
            if len(q) != 3 or not os.path.exists(LIB + str(q[0]) + '.json'):
                errs.append(f'link {q[:1]} is not a library building with [id, view, note]')
            elif q[0] in ids and q[1] not in {v['vid'] for v in ids[q[0]]['views']}:
                errs.append(f'link view {q[1]} is not a view of {q[0]}')
        if errs:
            probs.append(f'walls[{i}] {s.get("id")}: ' + '; '.join(errs))
            continue
        seen.add(s['id'])
        out.append(s)
    return {'v': d.get('v', 1), 'items': out}, probs


BRIEF_TEXT = ('id', 'title', 'site', 'need', 'constraint', 'size', 'draw')


def briefs():
    """src/briefs.json: small design briefs for the weekly drawing and the six-week check.
    Invalid briefs are left out. Returns (data, problems)."""
    f = S + 'briefs.json'
    if not os.path.exists(f):
        return None, []
    try:
        d = json.load(open(f, encoding='utf-8'))
    except Exception as ex:
        return None, [f'briefs.json is not valid JSON ({ex})']
    out, probs, seen = [], [], set()
    for i, b in enumerate(d.get('items') or []):
        errs = [f'"{k}" must be text' for k in BRIEF_TEXT if not (isinstance(b.get(k), str) and b[k].strip())]
        if not errs and not re.fullmatch(r'[a-z0-9-]{3,40}', b['id']):
            errs.append('"id" must be lower-case letters, digits and hyphens')
        if b.get('id') in seen:
            errs.append('id appears twice')
        ls = b.get('lenses')
        if not (isinstance(ls, list) and ls and all(x in LENSES for x in ls)):
            errs.append('"lenses" must list one or more of ' + ', '.join(sorted(LENSES)))
        if b.get('level') not in (1, 2, 3):
            errs.append('"level" must be 1, 2 or 3')
        if errs:
            probs.append(f'briefs[{i}] {b.get("id")}: ' + '; '.join(errs))
            continue
        seen.add(b['id'])
        out.append(b)
    return {'v': d.get('v', 1), 'items': out}, probs


def data_js(lib, imgmap, gloss, build, elev=None, wall=None, brief=None):
    j = lambda x: json.dumps(x, ensure_ascii=False, separators=(',', ':'))
    slim = []
    for p in lib:
        q = dict(p)
        q['views'] = [dict(v, **({'w': imgmap[v['vid']][1], 'h': imgmap[v['vid']][2]} if v['vid'] in imgmap else {}))
                      for v in p['views'] if v['vid'] in imgmap]
        for v in q['views']:
            v.pop('blur', None)
        slim.append(q)
    return ('const LIB=' + j(slim) + ';\nconst IMG=' + j({k: v[0] for k, v in imgmap.items()}) +
            ';\nconst GLOSS=' + j(gloss) + ';\nconst ELEV=' + j(elev) + ';\nconst WALLS=' + j(wall) + ';\nconst BRIEFS=' + j(brief) + ';\nconst BUILD=' + j(build) + ';\n' + insights_js())


def app_js():
    d = S + 'app/'
    names = [n for n in APP_ORDER if os.path.exists(d + n)]
    names += sorted(n for n in os.listdir(d) if n.endswith('.js') and n not in names)
    return '\n'.join(f'// ---- {n}\n' + open(d + n, encoding='utf-8').read() for n in names)


def light_dark_fallback(t):
    """Rewrite any light-dark(a,b) tokens for older Safari (as v3 did). v4 CSS avoids them, so usually a no-op."""
    pairs = re.findall(r'(--[\w-]+):\s*light-dark\(([^,]+),([^)]+)\)', t)
    if not pairs:
        return t
    t = re.sub(r'(--[\w-]+):\s*light-dark\(([^,]+),([^)]+)\)', r'\1:\2', t)
    dark = ';'.join(f'{k}:{b.strip()}' for k, a, b in pairs)
    return t.replace('</style>', '@media(prefers-color-scheme:dark){:root:not([data-theme=light]){' + dark + '}}'
                     ':root[data-theme=dark]{' + dark + '}</style>', 1)


def icons():
    for px in (180, 192, 512):
        im = Image.new('RGB', (px, px), '#F6F4EF')
        from PIL import ImageDraw
        d = ImageDraw.Draw(im)
        m = px * .22
        d.rectangle([m, m, px - m, px - m], outline='#161614', width=max(2, px // 40))
        d.rectangle([m, px * .58, px - m, px * .58 + max(2, px // 40)], fill='#2343D6')
        d.ellipse([px * .5 - px * .05, px * .36 - px * .05, px * .5 + px * .05, px * .36 + px * .05], fill='#2343D6')
        im.save(G + f'icon-{px}.png', optimize=True)


def main():
    skip = '--skip-invalid' in sys.argv
    lib, problems = load_library(skip)
    lib.sort(key=lambda p: p['id'])
    man, missing, made = images(lib)
    # drop views whose image is missing; drop precedents whose hero is missing
    dropped = []
    for p in list(lib):
        hero = next(v for v in p['views'] if v.get('hero'))
        if hero['vid'] not in man:
            lib.remove(p)
            dropped.append(p['id'])
    gloss = glossary()
    elev, elev_problems = elevations(lib)
    ELEV_STATS.update(n=len(elev['items']) if elev else 0, problems=elev_problems)
    if elev_problems:
        print('VALIDATION: src/elevations.json has problems (those drills are left out):')
        for x in elev_problems:
            print('  ' + x)
        problems['elevations.json'] = elev_problems
    wall, wall_problems = walls(lib)
    if wall_problems:
        print('VALIDATION: src/walls.json has problems (those sections are left out):')
        for x in wall_problems:
            print('  ' + x)
        problems['walls.json'] = wall_problems
    print(f"  wall sections   {len(wall['items']) if wall else 0} (src/walls.json)")
    brief, brief_problems = briefs()
    if brief_problems:
        print('VALIDATION: src/briefs.json has problems (those briefs are left out):')
        for x in brief_problems:
            print('  ' + x)
        problems['briefs.json'] = brief_problems
    now = datetime.datetime.now().strftime('%Y-%m-%d %H:%M')
    tpl = open(S + 'template.html', encoding='utf-8').read()
    app = app_js()

    # --- web
    web_imgs = {vid: ('img/' + m['f'], m['w'], m['h']) for vid, m in man.items()}
    # The version hashes the page without the build time, so an unchanged build keeps its
    # version (and the service worker keeps its page cache).
    build = {'v': '5.0', 'built': '__BUILD_TIME__', 'phone': False, 'n': len(lib)}
    build["imageBytes"] = sum(os.path.getsize(IMG + m["f"]) for m in man.values())
    html = tpl.replace('/*DATA*/', data_js(lib, web_imgs, gloss, build, elev, wall, brief)).replace('/*APP*/', app)
    ver = hashlib.sha1(html.encode()).hexdigest()[:10]
    html = html.replace('__BUILD_VERSION__', ver).replace('__BUILD_TIME__', now)
    open(G + 'index.html', 'w', encoding='utf-8').write(html)
    sw = (open(S + 'sw.js', encoding='utf-8').read().replace('__BUILD_VERSION__', ver)
          .replace("'__IMG_LIST__'", json.dumps(sorted(m['f'] for m in man.values()))))
    open(G + 'sw.js', 'w', encoding='utf-8').write(sw)
    json.dump({'name': 'Daily crit', 'short_name': 'Daily crit', 'start_url': './', 'scope': './',
               'display': 'standalone', 'background_color': '#F6F4EF', 'theme_color': '#F6F4EF',
               'description': 'A few minutes a day to find out what your architectural taste is.',
               'icons': [{'src': f'icon-{px}.png', 'sizes': f'{px}x{px}', 'type': 'image/png'} for px in (192, 512)]},
              open(G + 'manifest.webmanifest', 'w'), indent=1)
    icons()

    # --- phone: every hero, plus up to 3 smaller alternates per building for the gallery (and so
    # the first-run sort and pairs never spend a building's first-sight hero), within PHONE_BUDGET
    pbuild = dict(build, phone=True)

    def phone_html(imgs):
        h = tpl.replace('/*DATA*/', data_js(lib, imgs, gloss, pbuild, elev, wall, brief)).replace('/*APP*/', app)
        h = h.replace('__BUILD_VERSION__', ver).replace('__BUILD_TIME__', now)
        h = re.sub(r'<link rel="icon"[^>]*>\s*', '', h)
        h = re.sub(r'<link rel="manifest"[^>]*>\s*', '', h)
        h = re.sub(r'<link rel="apple-touch-icon"[^>]*>\s*', '', h)
        return light_dark_fallback(h)

    phone_imgs, alts, dropped_phone = phone_selection(lib, man)
    ph = phone_html(phone_imgs)
    while len(ph.encode()) > PHONE_BUDGET and alts:
        over = len(ph.encode()) - PHONE_BUDGET
        while over > 0 and alts:
            a = alts.pop(0)
            over -= len(phone_imgs.pop(a['vid'])[0]) + 40
            dropped_phone.append(a)
        ph = phone_html(phone_imgs)
    PHONE_STATS.update(views=len(phone_imgs), dropped=dropped_phone)
    os.makedirs(G + 'dist', exist_ok=True)
    open(G + 'dist/daily-crit-phone.html', 'w', encoding='utf-8').write(ph)

    write_credits(lib)
    report(lib, man, problems, missing, dropped, made, html, ph, gloss, brief)
    if problems:
        sys.exit(2 if skip else 1)


PHONE_STATS = {}
ELEV_STATS = {}


def phone_selection(lib, man):
    """Phone images: {vid: (data uri, w, h)}, the alternates in the order they'd be dropped, and the
    alternates left out by the per-building cap."""
    imgs, alts, capped = {}, [], []
    for p in lib:
        hero = next(v for v in p['views'] if v.get('hero'))
        imgs[hero['vid']] = (phone_uri(hero['vid'], man), man[hero['vid']]['w'], man[hero['vid']]['h'])
        sub = p.get('subtract') if isinstance(p.get('subtract'), dict) else {}
        mv = {x for x in (sub.get('moveViews') or []) if x}
        cand = [(i, v) for i, v in enumerate(p['views']) if not v.get('hero') and v['vid'] in man]
        cand.sort(key=lambda iv: (iv[1]['vid'] not in mv, PHONE_KEEP_RANK.get(iv[1]['type'], 5), iv[0]))
        keep = [v for i, v in cand[:PHONE_MAX_VIEWS - 1]]
        # one photo the sort and pairs can use instead of the hero (as the schedule's altsOf wants)
        pairable = lambda v: v['type'] in PAIR_TYPES and (v.get('photoQ') or 2) >= 2
        if keep and not any(pairable(v) for v in keep):
            spare = [v for i, v in cand[PHONE_MAX_VIEWS - 1:] if pairable(v)]
            if spare:
                capped.append(keep.pop())
                keep.append(spare[0])
        # one plan or section per building when it has one (the reading often names what only a drawing shows)
        isdraw = lambda v: v['type'] in ('plan', 'section', 'drawing')
        if not any(isdraw(v) for v in keep):
            dr = next((v for i, v in cand if isdraw(v) and v not in keep), None)
            if dr:
                if len(keep) < PHONE_MAX_VIEWS - 1:
                    keep.append(dr)
                else:
                    ok = lambda v: not (pairable(v) and sum(pairable(x) for x in keep) == 1)
                    out = next((v for v in reversed(keep) if v['vid'] not in mv and ok(v)), None) or next((v for v in reversed(keep) if ok(v)), None)
                    if out:
                        keep[keep.index(out)] = dr
        capped += [v for i, v in cand if v not in keep]
        guard = next((v for v in keep if pairable(v)), None)
        for v in keep:
            imgs[v['vid']] = (phone_uri(v['vid'], man, PHONE_ALT_PX, PHONE_ALT_Q), man[v['vid']]['w'], man[v['vid']]['h'])
            n_keep = len(keep)
            alts.append(dict(vid=v['vid'], pid=p['id'], type=v['type'],
                             key=(v is guard, v['vid'] in mv or v['type'] in ('plan', 'section', 'drawing'), PHONE_DROP_TIER.get(v['type'], 0), -n_keep, v.get('photoQ') or 2, v['vid'])))
    alts.sort(key=lambda a: a['key'])
    return imgs, alts, [dict(vid=v['vid'], type=v['type'], cap=True) for v in capped]


def write_credits(lib):
    rows = ['# Image credits', '',
            'Generated by `build.py` from the `credit` of each view in `src/library/*.json`. Photos are credited to their authors and used for personal study.',
            '', '| Building | View | Author | Licence | Source |', '|---|---|---|---|---|']
    cell = lambda x: str(x or '').replace('|', '/').replace('\n', ' ')
    for p in sorted(lib, key=lambda p: p['name']):
        for v in p['views']:
            c = v.get('credit') or {}
            rows.append(f"| {cell(p['name'])} | {cell(v.get('caption') or v['type'])} | {cell(c.get('author'))} | {cell(c.get('lic'))} | [link]({c.get('page', '')}) |")
    open(G + 'CREDITS.md', 'w', encoding='utf-8').write('\n'.join(rows) + '\n')


def report(lib, man, problems, missing, dropped, made, html, ph, gloss, brief):
    n = len(lib)
    ca = [p for p in lib if p['region'] == 'canada']
    prairie = [p for p in ca if p.get('subregion') == 'prairies']
    views = [v for p in lib for v in p['views'] if v['vid'] in man]
    vt = collections.Counter(v['type'] for v in views)
    drawings = [p for p in lib if any(v['type'] in ('plan', 'section', 'drawing') and v['vid'] in man for v in p['views'])]
    multi = [p for p in lib if sum(v['vid'] in man for v in p['views']) >= 2]
    era = collections.Counter(p.get('era') or '?' for p in lib)
    reg = collections.Counter(p['region'] for p in lib)
    drops = collections.Counter(p.get('drop') or 'launch' for p in lib)
    fame = collections.Counter(p.get('fame') or '?' for p in lib)
    divisive = sum(1 for p in lib if p.get('divisive'))
    imgbytes = sum(os.path.getsize(IMG + man[v['vid']]['f']) for v in views)
    print('=' * 60)
    print(f'Daily crit v4 build report')
    print(f'  precedents      {n}  (Canadian {len(ca)} = {100 * len(ca) // max(n, 1)}%, Prairie {len(prairie)}, divisive {divisive})')
    print(f'  views           {len(views)}  ' + ', '.join(f'{k} {v}' for k, v in vt.most_common()))
    print(f'  2+ views        {len(multi)}    plan/section/drawing: {len(drawings)}')
    print(f'  eras            ' + ', '.join(f'{k}: {v}' for k, v in sorted(era.items())))
    print(f'  regions         ' + ', '.join(f'{k}: {v}' for k, v in reg.most_common()))
    print(f'  fame            ' + ', '.join(f'{k}: {v}' for k, v in sorted(fame.items(), key=str)))
    print(f'  drops           ' + ', '.join(f'{k}: {v}' for k, v in sorted(drops.items())))
    gl = gloss.get("pairs") if isinstance(gloss, dict) else gloss
    print(f"  glossary        {(str(len(gl)) + ' entries') if isinstance(gl, list) else 'absent (built-in fallback pairs)'}")
    print(f"  elevations      {ELEV_STATS.get('n', 0)} drills (src/elevations.json)" + (f", {len(ELEV_STATS['problems'])} invalid" if ELEV_STATS.get('problems') else ''))
    print(f"  briefs          {len(brief['items']) if brief else 0} (src/briefs.json)")
    print('  opening views  ', dict(collections.Counter(v['type'] for p in lib for v in p['views'] if v.get('hero'))))
    print('  critique check ', sum('worth stealing' in (p.get('take') or '').lower() for p in lib), 'use the same closing phrase')
    print(f'  insights.js     {"present" if os.path.exists(S + "insights.js") else "absent (base templates only)"}')
    print(f'  images          {made} processed this run, {imgbytes / 1e6:.1f} MB in img/ for this build')
    print(f'  index.html      {len(html.encode()) / 1024:.0f} KB')
    pd = PHONE_STATS.get('dropped') or []
    budget = [d for d in pd if not d.get('cap')]
    print(f'  phone file      {len(ph.encode()) / 1e6:.1f} MB  (dist/daily-crit-phone.html, {n} heroes + {PHONE_STATS.get("views", n) - n} alternates, '
          f'up to {PHONE_MAX_VIEWS} views each, budget {PHONE_BUDGET / 1e6:.0f} MB)')
    if pd:
        capn = collections.Counter(d['type'] for d in pd if d.get('cap'))
        print(f'  phone left out  {len(pd) - len(budget)} over the {PHONE_MAX_VIEWS}-view cap (' + ', '.join(f'{k} {v}' for k, v in capn.most_common()) + ')'
              + (f'; {len(budget)} for the size budget: ' + ', '.join(f"{d['vid']} ({d['type']})" for d in budget) if budget else '; none for the size budget'))
    if missing:
        print(f'  missing images  {len(missing)}: {", ".join(sorted(missing))}  (views dropped)')
    if dropped:
        print(f'  no hero image   {", ".join(dropped)}  (precedents dropped)')
    if problems:
        print(f'  INVALID FILES   {len(problems)} left out: {", ".join(sorted(problems))}')
    print('=' * 60)


if __name__ == '__main__':
    main()
