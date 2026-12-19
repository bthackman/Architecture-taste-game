#!/usr/bin/env python3
"""One-off: convert the v3 sources (src/precedents.js, photo3.js, deep.js, tech.js,
credits*.json) into one JSON file per precedent in src/library/<id>.json (spec §7.4).

Also copies the v3 processed photos img/<vid>.jpg to raw/<vid>.jpg so build.py can
treat them as originals. Safe to re-run: it overwrites only the files it owns
(the v3 ids) and never touches other library files.

Precedents with no usable photo (v3: savoye, ronchamp) are written to
src/library/_pending/<id>.json, which build.py ignores, so their reading text is kept.

Usage: python3 tools/migrate_v3.py [--force]
  Already-migrated files are left alone (they may have been edited since) unless --force is given.
"""
import json, os, re, shutil, subprocess, sys, urllib.parse

G = os.path.dirname(os.path.dirname(os.path.abspath(__file__))) + '/'
S = G + 'legacy/v3-src/'  # v3 sources were moved here after migration
LIB = G + 'src/library/'
OLD = {'principles': 'order', 'hierarchy': 'order', 'emotion': 'atmos', 'technical': 'tectonics',
       'material': 'tectonics', 'context': 'site'}

# Honest metadata the v3 code didn't have. region: one of the 8 guess regions;
# subregion (Canada only): west|prairies|central|atlantic|north.
# fame: 1 obscure, 2 known, 3 canonical. scale: small|medium|large|urban.
META = {
    'habitat':   ('canada', 'central', 3, 'housing', 'large', 'Canada'),
    'ngc':       ('canada', 'central', 2, 'art gallery', 'large', 'Canada'),
    'moa':       ('canada', 'west', 2, 'museum', 'large', 'Canada'),
    'sfu':       ('canada', 'west', 2, 'academic', 'urban', 'Canada'),
    'tch':       ('canada', 'central', 2, 'civic', 'large', 'Canada'),
    'cmh':       ('canada', 'central', 2, 'museum', 'large', 'Canada'),
    'bnq':       ('canada', 'central', 1, 'library', 'large', 'Canada'),
    'ccl':       ('canada', 'prairies', 2, 'library', 'large', 'Canada'),
    'fogo':      ('canada', 'atlantic', 2, 'hotel', 'medium', 'Canada'),
    'robson':    ('canada', 'west', 2, 'civic', 'urban', 'Canada'),
    'bio':       ('canada', 'central', 2, 'pavilion', 'large', 'Canada'),
    'rom':       ('canada', 'central', 2, 'museum', 'large', 'Canada'),
    'vals':      ('europe', None, 3, 'bath', 'medium', 'Switzerland'),
    'kolumba':   ('europe', None, 2, 'museum', 'medium', 'Germany'),
    'bruder':    ('europe', None, 3, 'sacred', 'small', 'Germany'),
    'burke':     ('usa', None, 1, 'museum', 'large', 'USA'),
    'pantheon':  ('europe', None, 3, 'sacred', 'large', 'Italy'),
    'savoye':    ('europe', None, 3, 'house', 'small', 'France'),
    'barcelona': ('europe', None, 3, 'pavilion', 'small', 'Spain'),
    'falling':   ('usa', None, 3, 'house', 'small', 'USA'),
    'ronchamp':  ('europe', None, 3, 'sacred', 'small', 'France'),
    'salk':      ('usa', None, 3, 'laboratory', 'urban', 'USA'),
    'kimbell':   ('usa', None, 3, 'art gallery', 'medium', 'USA'),
    'sydney':    ('oceania', None, 3, 'performing arts', 'large', 'Australia'),
    'seagram':   ('usa', None, 3, 'office tower', 'large', 'USA'),
    'kanazawa':  ('asia', None, 2, 'art gallery', 'large', 'Japan'),
    'rolex':     ('europe', None, 2, 'library', 'large', 'Switzerland'),
    'jewel':     ('asia', None, 2, 'airport / mixed-use', 'large', 'Singapore'),
    'yadvashem': ('mideast', None, 2, 'museum', 'large', 'Israel'),
    'integral':  ('canada', 'central', 1, 'house', 'small', 'Canada'),
    'perimeter': ('canada', 'central', 1, 'research', 'medium', 'Canada'),
    'stmary':    ('canada', 'prairies', 1, 'sacred', 'medium', 'Canada'),
    'polygon':   ('canada', 'west', 1, 'art gallery', 'medium', 'Canada'),
    'sesc':      ('latam', None, 2, 'cultural / recreation', 'large', 'Brazil'),
    'gando':     ('africa', None, 2, 'school', 'small', 'Burkina Faso'),
    'barragan':  ('latam', None, 3, 'house', 'small', 'Mexico'),
    'jacksonmeadow': ('usa', None, 1, 'housing', 'urban', 'USA'),
    'emerson':   ('usa', None, 1, 'sauna', 'small', 'USA'),
}

# Per view: (type, photoQ 1-3, alt_blind, optional blur boxes [x0,y0,x1,y1] normalised).
# alt_blind describes only what the photo shows, with no names. Blur boxes hide legible
# signage that would name the building (applied by build.py).
VIEWS = {
    'barcelona': ('exterior', 3, 'A low pavilion with a thin flat roof over glass and veined stone walls, beside a shallow reflecting pool on a pale stone plinth, at dusk.'),
    'barragan': ('exterior', 2, 'A plain grey rendered wall along a quiet city street, with a few small, deep windows and trees at the kerb.'),
    'bio': ('exterior', 2, 'A black-and-white view across a river to a large lattice sphere rising above a line of trees.'),
    'bnq': ('exterior', 2, 'A large building clad in horizontal bands of green-tinted glass, with an entrance canopy on a single round column, on a snowy street corner.', [[0.44, 0.33, 0.70, 0.48]]),
    'bruder': ('exterior', 3, 'A single tall, narrow concrete block standing alone in a field of yellow flowers under a deep blue sky.'),
    'burke': ('exterior', 2, 'A long, low building with dark timber cladding and large glazed bays, set behind planted terraces and steps where people sit.'),
    'ccl': ('exterior', 2, 'A curved, lens-shaped building whose facade is a field of white and glazed hexagons, above a wide public stair with people and a skateboarder.'),
    'ccl_2': ('interior', 3, 'Looking down across a tall atrium edged by curving timber balustrades, with reading areas and a stair below.'),
    'ccl_3': ('interior', 3, 'Book stacks along a curving floor edge wrapped in warm timber, under a skylit opening.'),
    'ccl_4': ('interior', 2, 'A ground-floor hall with a pale wood floor and a timber stair rising into a curving wooden ceiling, with a large dark animal sculpture.'),
    'cmh': ('exterior', 3, 'At dusk, curving, layered stone masses with dark domed roofs and a tall glass wall lit from inside, approached by a curving drive.'),
    'emerson': ('exterior', 2, 'A small brick building with a chimney in a forest clearing, beside a raised pale timber volume under a steep, oversized pitched roof.'),
    'falling': ('exterior', 3, 'A house of cream concrete terraces stacked over a waterfall in dense woods, with a tall stone mass behind.'),
    'fogo': ('exterior', 2, 'A long white timber-clad block cantilevered over bare rock on thin dark stilts, with the sea beyond.'),
    'fogo_2': ('context', 2, 'A long white building on stilts seen from the water, on a low rocky shoreline under a wide sky.'),
    'gando': ('exterior', 2, 'A row of brick classrooms under a raised, wide-overhanging corrugated metal roof, on dry red earth with trees.'),
    'habitat': ('exterior', 3, 'Dozens of identical concrete boxes stacked and offset into a hill-like mass, with planted terraces on their roofs.'),
    'habitat_2': ('interior', 1, 'A dim living room with a large window looking out at stacked concrete boxes, and a board-marked concrete wall at right.'),
    'habitat_3': ('context', 2, 'Across open water, a long low cluster of stacked concrete boxes along a waterfront, with boats in the foreground.'),
    'habitat_4': ('model', 2, 'A cut-away model of two box-shaped units, outlined in red and blue, showing the stairs and rooms inside.'),
    'integral': ('exterior', 3, 'A paved forecourt enclosed by a house with curved frosted-glass upper volumes over a low base of timber fins and dark glass.'),
    'jacksonmeadow': ('context', 2, 'A road through orange prairie grass toward a cluster of small white gabled houses, with a tall dark gabled tower in the foreground at dusk.'),
    'jewel': ('interior', 3, 'Inside a vast glass-and-steel dome, a waterfall pours through a central opening into a terraced indoor forest crowded with people.'),
    'kanazawa': ('exterior', 3, 'From above: a low circular glass building with white boxes of different heights rising through its flat roof, in a lawn crossed by curving paths.'),
    'kimbell': ('interior', 3, 'A long gallery under a vaulted concrete ceiling with a strip of light along its crown, travertine walls and a wood floor.'),
    'kimbell_2': ('detail', 3, 'Looking straight up at a vaulted concrete ceiling, with a long perforated reflector hanging under a skylight slot.'),
    'kolumba': ('exterior', 3, 'A gravel courtyard with slender trees and scattered chairs, enclosed by a pale grey wall of long thin bricks with a deep glazed opening.'),
    'moa': ('exterior', 1, 'A concrete-and-glass building at the edge of a dry meadow, with tall carved poles standing in the grass beyond.'),
    'moa_2': ('interior', 2, 'Inside a tall hall, carved poles stand in front of a glass wall held between massive concrete posts and beams.'),
    'moa_3': ('detail', 3, 'Deep concrete beams projecting past one another against a blue sky, lit warm on one side.'),
    'moa_4': ('exterior', 3, 'A long concrete building with a series of stepped post-and-beam frames, mirrored in a still pond.'),
    'ngc': ('exterior', 2, 'Across a bed of red tulips, a faceted glass pavilion and a long glazed colonnade on a broad stone base.'),
    'pantheon': ('interior', 3, 'Looking straight up into a coffered concrete dome with a round opening to the sky at its centre.'),
    'pantheon_2': ('exterior', 2, 'A temple front of granite columns under a triangular pediment, with a shallow dome behind.', [[0.0, 0.53, 0.70, 0.64]]),
    'pantheon_3': ('exterior', 2, 'A weathered brick drum meeting a columned portico at an angle, in bright sun.', [[0.74, 0.35, 1.0, 0.48]]),
    'perimeter': ('exterior', 2, 'A long building with a shifting facade of large glazed panels in dark frames, above a planted bank and a lawn.'),
    'polygon': ('context', 2, 'A low building with a sawtooth roof clad in shiny perforated metal on a harbour edge, with towers and mountains behind.'),
    'robson': ('exterior', 2, 'Broad concrete steps and sloping ramps woven together, with planting and a flowering tree, rising toward glass towers.'),
    'rolex': ('exterior', 2, 'A gently curving glass building lifted off the ground in a long arch, so people can walk underneath across a paved plaza.'),
    'rom': ('exterior', 1, 'Tilted prisms of metal cladding and angled glass lean out over a crowded street.', [[0.55, 0.71, 0.66, 0.86]]),
    'salk': ('exterior', 3, 'A symmetrical view between two rows of concrete towers with warm timber panels, across a bare stone plaza.'),
    'salk_2': ('exterior', 3, 'A narrow water channel running across a stone plaza toward the sea horizon, between rows of concrete towers.'),
    'salk_3': ('exterior', 2, 'Angled concrete towers stepping away in a row under a deep blue sky, with trees in front.'),
    'salk_4': ('exterior', 2, 'Concrete towers in warm evening light stepping down toward steps and a small fountain.'),
    'seagram': ('exterior', 2, 'A dark tower of bronze-coloured mullions and tinted glass behind an open plaza, lit from inside at dusk.'),
    'sesc': ('exterior', 3, 'Looking up at a raw concrete tower with irregular small windows in red frames, crossed by heavy concrete walkways.'),
    'sfu': ('exterior', 3, 'A long concrete colonnade under a deep overhang, with massive piers framing an opening onto a lawn.'),
    'sfu_2': ('exterior', 2, 'From under a concrete soffit, a long building with a rhythm of vertical fins above an open ground-floor colonnade.'),
    'sfu_3': ('detail', 3, 'A wide concrete frame opening onto a tall clipped hedge.'),
    'sfu_4': ('context', 2, 'A black-and-white aerial view of a large linked group of flat-roofed concrete buildings around a big courtyard on a cleared hilltop.'),
    'stmary': ('exterior', 2, 'A brick building with curving walls and a swept, rising roof, under a dramatic cloudy sky.'),
    'sydney': ('context', 3, 'At night, a cluster of white shell-like roofs on a waterfront podium, lit against a city skyline across the harbour.'),
    'tch': ('exterior', 2, 'Two curved towers of unequal height facing each other around a low round building, beyond a wide paved square and a ramp.'),
    'tch_2': ('interior', 2, 'A round chamber with curved desks in rings, under a domed ceiling studded with lights.', [[0.47, 0.45, 0.57, 0.52]]),
    'tch_3': ('context', 1, 'A busy downtown street with a curved tower partly hidden behind a stone office building and trees.'),
    'vals': ('exterior', 2, 'A long wall of thin layered grey stone with deep-set windows, half buried in a grassy slope, with snowy peaks beyond.'),
    'yadvashem': ('interior', 2, 'Looking along a long, narrow triangular prism of concrete and glass toward a bright opening at the far end.'),
}

ERA = [(500, 'antiquity (to 500)'), (1750, '500-1750'), (1900, '1750-1900'), (1945, '1900-1945'),
       (1975, '1945-1975'), (2000, '1975-1999'), (2020, '2000-2019'), (9999, '2020-2026')]


def era(y):
    for lim, name in ERA:
        if y < lim:
            return name


def load_v3():
    js = ''.join(open(S + f).read() for f in ('precedents.js', 'photo3.js', 'deep.js', 'tech.js'))
    js += '\nprocess.stdout.write(JSON.stringify({P:PRECEDENTS,V:V3,D:DEEP_ALL,T:TECH}));'
    out = subprocess.run(['node', '-e', js], capture_output=True, text=True, check=True).stdout
    return json.loads(out)


def credits():
    C = {}
    for f in ('credits.json', 'credits2.json'):
        C.update(json.load(open(S + f)))
    C.pop('savoye', None)  # v3 dropped this one: the file is not the building
    out = {k: {'author': a or 'see file page', 'lic': l,
               'page': 'https://commons.wikimedia.org/wiki/File:' + urllib.parse.quote(f.replace(' ', '_'))}
           for k, (f, a, l) in C.items()}
    out.update(json.load(open(S + 'creditsx.json')))
    return out


def dumps(rec):
    """Readable, diff-friendly JSON: one top-level key per line, one view per line."""
    j = lambda x: json.dumps(x, ensure_ascii=False)
    rows = []
    for k, v in rec.items():
        if k in ('views', 'tech', 'bf', 'notes', 'sources') and isinstance(v, list) and v:
            rows.append(f'  {j(k)}: [\n' + ',\n'.join('    ' + j(x) for x in v) + '\n  ]')
        else:
            rows.append(f'  {j(k)}: {j(v)}')
    return '{\n' + ',\n'.join(rows) + '\n}\n'


def lens(k):
    return OLD.get(k, k)


def main():
    d = load_v3()
    cred = credits()
    os.makedirs(LIB, exist_ok=True)
    os.makedirs(LIB + '_pending', exist_ok=True)
    os.makedirs(G + 'raw', exist_ok=True)
    have = lambda vid: os.path.exists(G + f'raw/{vid}.jpg') or os.path.exists(G + f'img/{vid}.jpg')
    tech = {}
    for t in d['T']:
        tech.setdefault(t['id'], []).append({'vid': t.get('img') or t['id'], 'q': t['q'], 'a': t['a']})
    written, pending = [], []
    for p in d['P']:
        pid = p['id']
        region, sub, fame, typ, scale, country = META[pid]
        v3 = d['V'].get(pid, {})
        rec = {
            'id': pid, 'name': p['name'], 'arch': p['arch'], 'year': p['year'], 'yearNote': None,
            'place': p['place'], 'country': country, 'region': region, 'subregion': sub,
            'ca': bool(p['ca']), 'type': typ, 'scale': scale, 'era': era(p['year']),
            'mv': v3.get('mv'), 'fame': fame,
            'divisive': pid in ('rom', 'cmh', 'jewel', 'rolex', 'sfu'),
            'ax': p['ax'], 'intent': p['intent'], 'ask': p['ask'],
            'bf': [[lens(k), t] for k, t in v3.get('bf', [])],
            'cv': v3.get('cv'),
            'notes': [[lens(k), t] for k, t in p.get('notes', {}).items()] or None,
            'sources': [], 'drafted': 'claude',
            'views': [],
        }
        views = [(pid, None, True)] + [(vid, cap, False) for vid, cap in d['D'].get(pid, [])]
        for vid, cap, hero in views:
            if vid not in cred or not have(vid) or vid not in VIEWS:
                continue
            spec = VIEWS[vid]
            v = {'vid': vid, 'type': spec[0], 'hero': hero, 'photoQ': spec[1],
                 'alt': (p['name'] + (': ' + cap if cap else '')), 'alt_blind': spec[2],
                 'credit': cred[vid]}
            if cap:
                v['caption'] = cap
            if len(spec) > 3:
                v['blur'] = spec[3]
            if hero:
                v['ph'] = [[lens(k), t] for k, t in v3.get('ph', [])]
            rec['views'].append(v)
        tq = [t for t in tech.get(pid, []) if any(v['vid'] == t['vid'] for v in rec['views'])]
        if tq:
            rec['tech'] = tq
        rec = {k: v for k, v in rec.items() if v is not None or k in ('yearNote', 'subregion')}
        ok = rec['views'] and rec['views'][0]['hero']
        path = (LIB if ok else LIB + '_pending/') + pid + '.json'
        if os.path.exists(path) and '--force' not in sys.argv:
            (written if ok else pending).append(pid)
            continue
        with open(path, 'w') as f:
            f.write(dumps(rec))
        (written if ok else pending).append(pid)
        for v in rec['views']:
            src, dst = G + f'img/{v["vid"]}.jpg', G + f'raw/{v["vid"]}.jpg'
            if os.path.exists(src) and not os.path.exists(dst):
                shutil.copy2(src, dst)
    print(f'migrated {len(written)} precedents to src/library/; pending (no photo): {", ".join(pending) or "none"}')
    print(f'views: {sum(len(json.load(open(LIB + i + ".json"))["views"]) for i in written)}')


if __name__ == '__main__':
    main()
