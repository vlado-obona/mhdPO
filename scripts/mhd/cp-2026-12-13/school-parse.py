#!/usr/bin/env python3
"""Parser strany „ŠKOLSKÉ SPOJE PLATNÉ OD 13. 12. 2026“ (posledná strana LCP DPMP) → JSON.

Každý blok: písmeno spoja, hlavička „čas [čas …] zastávka nástupisko“, riadky
„H:MM názov[*] nástupište“. Pri viacerých stĺpcoch „čas“ (T, J, V) je každý stĺpec samostatný
spoj; „-“ = spoj zastávku neobsluhuje, „>L44“ = ďalej ako linka 44. Riadky bez času sú poznámky.
Použitie: python3 -I school-parse.py LCP > school.json
"""
import json
import re
import sys

import pdfplumber


def main(path):
    pdf = pdfplumber.open(path)
    page = [p for p in pdf.pages if 'ŠKOLSKÉ' in (p.extract_text() or '')][-1]
    words = page.extract_words(x_tolerance=1.5, y_tolerance=2)
    heads = [w for w in words if w['text'] == 'zastávka']
    blocks = []
    for z in heads:
        times = sorted([w for w in words if w['text'] == 'čas' and abs(w['top'] - z['top']) < 3 and z['x0'] - 75 < w['x0'] < z['x0']], key=lambda w: w['x0'])
        if not times:
            continue
        letter = [w for w in words if re.fullmatch(r'[A-Z]', w['text']) and 4 < times[0]['top'] - w['top'] < 16 and times[0]['x0'] - 10 < w['x0'] < z['x0'] + 120]
        if not letter:  # blok V: písmeno je vyššie, nad riadkom „- 19 19 nadväzuje na linku“
            letter = [w for w in words if re.fullmatch(r'[A-Z]', w['text']) and 4 < times[0]['top'] - w['top'] < 32 and times[0]['x0'] - 10 < w['x0'] < z['x0'] + 120]
        blocks.append({'z': z, 'times': times, 'letter': letter[0]['text'] if letter else None})
    out = []
    for b in blocks:
        x0 = b['times'][0]['x0'] - 3
        # pravá hranica: najbližší blok vpravo (v ľubovoľnom riadku hlavičiek)
        right = [o['times'][0]['x0'] - 6 for o in blocks if o['times'][0]['x0'] > b['times'][-1]['x0'] + 5]
        x1 = min(right) if right else page.width
        # spodná hranica: ďalšia hlavička pod blokom v rovnakom stĺpci alebo text „Zachádzky“ / „Vysvetlivky:“
        below = [o['z']['top'] - 16 for o in blocks if o['z']['top'] > b['z']['top'] + 5 and abs(o['times'][0]['x0'] - b['times'][0]['x0']) < 30]
        below += [w['top'] - 2 for w in words if w['text'] in ('Zachádzky', 'Vysvetlivky:') and w['top'] > b['z']['top'] and x0 - 20 <= w['x0'] < x1]
        y1 = min(below) if below else page.height
        ws = sorted([w for w in words if x0 <= w['x0'] < x1 and b['z']['top'] + 4 < w['top'] < y1], key=lambda w: w['top'])
        rows = {}
        keys = []
        for w in ws:
            for k in keys:
                if abs(k - w['top']) <= 2.6:
                    rows[k].append(w)
                    break
            else:
                keys.append(w['top'])
                rows[w['top']] = [w]
        trips = [{'stops': [], 'notes': []} for _ in b['times']]
        tcols = [t['x0'] for t in b['times']]
        for k in sorted(rows):
            r = sorted(rows[k], key=lambda w: w['x0'])
            cells = [None] * len(tcols)
            rest = []
            for w in r:
                if re.fullmatch(r'\d{1,2}:\d{2},?|-|>L\d+|\d{1,2}', w['text']) and w['x0'] < b['z']['x0'] - 2:
                    i = min(range(len(tcols)), key=lambda j: abs(tcols[j] - w['x0']))
                    cells[i] = w['text'].rstrip(',')
                else:
                    rest.append(w)
            text = ' '.join(w['text'] for w in rest)
            if not any(cells):
                if text:
                    for t in trips:
                        t['notes'].append(text)
                continue
            m = re.match(r'^(.*?)\s*\*?\s*(\d)$', text)
            if not text:
                name = None
            name, plat = (m.group(1), int(m.group(2))) if m else (text, None)
            req = '*' in name
            name = name.replace('*', '').strip()
            if not m:  # riadok bez nástupišťa (tabuľka „Zachádzky…“) nie je zastávka spoja
                for t in trips:
                    t['notes'].append(' '.join(x for x in cells if x) + ' ' + text)
                continue
            for i, c in enumerate(cells):
                if c and re.fullmatch(r'\d{1,2}:\d{2}', c):
                    trips[i]['stops'].append({'time': c, 'name': name, 'platform': plat, 'request': req, 'top': round(r[0]['top'], 1)})
                elif c:
                    trips[i]['notes'].append(f'{name} {plat}: {c}')
        for i, t in enumerate(trips):
            out.append({'letter': b['letter'], 'col': i, 'stops': t['stops'], 'notes': t['notes']})
    json.dump(out, sys.stdout, ensure_ascii=False, indent=1)


if __name__ == '__main__':
    main(sys.argv[1])
