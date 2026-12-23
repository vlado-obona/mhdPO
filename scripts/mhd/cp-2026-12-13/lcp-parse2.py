#!/usr/bin/env python3
"""Parser LCP DPMP (PDF) → JSON — SCRATCH verzia 2 (návrh opráv k scripts/mhd/lcp-parse.py).

Zmeny oproti scripts/mhd/lcp-parse.py:
  1. zastávka: oddelí názov, číslo nástupišťa (od CP 13.12.2026 je za názvom) a tarifné
     pásmo podľa x-pozície stĺpca pásma (x_h-13 .. x_h-2), namiesto pevného x<115
     (pri line 14 je stĺpec h. inde, pásmo sa lepilo k názvu: „Trojica 1 1“);
     pole 'name' ostáva ako predtým (názov + nástupište), pribudli 'base', 'platform',
     'zone', 'request' (zastávka na znamenie).
  2. vysvetlivky: namiesto regexu nad jedným reťazcom sa vezme všetok text bloku, ktorý nie
     je zoznamom zastávok ani mriežkou odchodov, rozdelí sa na stĺpce (vľavo / vpravo),
     a položky začínajú písmenom, ktoré sa naozaj vyskytuje pri odchodoch (alebo písmenom
     na začiatku riadku / za „;“). Uloží sa aj surový text ('legend_raw') a poznámky
     ('notes': „Kratší čas jazdy…“, „Na linke premáva midibus“ …).
  3. smer: ak je „smer …“ na inom riadku ako „Linka“ (linky 12, 14, 43, 45), hľadá sa v celom
     záhlaví bloku; 'start' (prvá zastávka) sa berie z „Odchody zo zastávky …“ nad blokom.
  4. valid_from: „Platnosť od d.m.yyyy“ kdekoľvek v bloku (aj keď je slovo rozdelené).
  5. zastávky za cieľovou zastávkou smeru (napr. linka 23: „D ďalej pokračuje 25' Tulčícka…“)
     sa označia 'after_terminal': True.
"""
import json
import re
import sys

import pdfplumber

DEBUG = False
MIN_RE = re.compile(r'^(\d{2})([A-Z&]{0,5})$')


def lines_of(chars, ytol=2.2):
    rows = []
    for c in sorted(chars, key=lambda c: (c['top'], c['x0'])):
        if c['text'].strip() == '':
            continue
        for r in rows:
            if abs(r['top'] - c['top']) <= ytol:
                r['chars'].append(c)
                break
        else:
            rows.append({'top': c['top'], 'chars': [c]})
    for r in rows:
        r['chars'].sort(key=lambda c: c['x0'])
    rows.sort(key=lambda r: r['top'])
    return rows


def tokens(chars, gap=1.6):
    out = []
    for c in sorted(chars, key=lambda c: c['x0']):
        if out and c['x0'] - out[-1][2] <= gap:
            t, x0, _, cs = out[-1]
            out[-1] = (t + c['text'], x0, c['x1'], cs + [c])
        else:
            out.append((c['text'], c['x0'], c['x1'], [c]))
    return out


def join_text(chars, gap=1.6):
    return ' '.join(t for t, _, _, _ in tokens(chars, gap))


def cell_edges(rects, x_h):
    xs = sorted({round(v, 1) for r in rects if r['height'] < 15 and x_h - 2 < r['x0'] < 400
                 for v in (r['x0'], r['x1']) if v > x_h + 3})
    merged = []
    for x in xs:
        if merged and x - merged[-1][-1] < 12:
            merged[-1].append(x)
        else:
            merged.append([x])
    return [sum(g) / len(g) for g in merged]


NOTE_RES = [
    r'\*\s*(?:zast\.|zastávka)?\s*na\s+znamenie;?',
    r'Kratší\s*čas\s*jazdy.*?(?:víkend|6:00|6:20)\s*\.',
    r'Tolerancia\s+odchodov\s*\+-\s*2\s*min\.?',
    r'Na\s+linke\s+premáva\s+midibus\.?',
    r'P?latnosť\s+od\s+[\d.\s]+\d{4}\.?',
    r'VYSVETLIVKY:?',
]


def parse_block(chars, page_no, words, rects=(), with_platform=True, start_hint=''):
    hdr = [w for w in words if w['text'] == 'Linka']
    if not hdr:
        return None
    lk = hdr[0]
    line_no = ''.join(w['text'] for w in words
                      if abs(w['top'] - lk['top']) < 8 and lk['x1'] < w['x0'] < lk['x1'] + 80
                      and re.match(r'^[0-9A-Z]+$', w['text']))
    smer_w = [w for w in words if w['text'] == 'smer']
    smer = ''
    if smer_w:
        s = smer_w[0]
        smer = ' '.join(w['text'] for w in sorted(words, key=lambda w: w['x0'])
                        if abs(w['top'] - s['top']) < 3 and w['x0'] > s['x1'])
        # na tom istom riadku môže byť aj hlavička stĺpcov („smer Šidlovská 0' Sibírska 1 1 h. pracovný…“)
        smer = re.split(r'\s+(?:h\.|pracovný|\d+\')', smer)[0].strip()
    start_stop = start_hint

    def first_x(pred):
        xs = [w['x0'] for w in words if pred(w['text'])]
        return min(xs) if xs else None

    x_h = first_x(lambda t: t == 'h.' or t.endswith('h.'))
    hw = [w for w in words if w['text'] == 'h.' or w['text'].endswith('h.')]
    if hw and hw[0]['text'] != 'h.':  # „pásmoh.“
        x_h = hw[0]['x1'] - 7.7
    x_school = first_x(lambda t: 'školský' in t or t == 'deň-školský')
    x_holi = first_x(lambda t: 'prázdniny' in t)
    x_week = first_x(lambda t: t.startswith('sobota') or t.startswith('nedeľa'))
    for w in words:
        if 'deň-prázdniny' in w['text']:
            prev = [v for v in words if abs(v['top'] - w['top']) < 2 and v['x1'] <= w['x0'] + 1 and w['x0'] - v['x1'] < 6]
            if prev:
                x_holi = min(x_holi, min(v['x0'] for v in prev))
    leg_chars_hdr = [w for w in words if 'VYSVETLIVKY' in w['text'] or w['text'].startswith('YSVETLIVKY')]
    x_leg = min(w['x0'] for w in leg_chars_hdr) if leg_chars_hdr else None
    legend_right = x_leg is not None and x_week is not None and x_leg > x_week
    single_workday = x_school is None and x_holi is None
    if single_workday:
        x_school = first_x(lambda t: t == 'pracovný')
        x_holi = x_week
    if None in (x_h, x_school, x_holi, x_week):
        raise ValueError(f'strana {page_no}: neúplná hlavička {line_no} {smer} {(x_h, x_school, x_holi, x_week)}')
    b_holi = (x_week - 8) if single_workday else x_holi - 16
    b_week = x_week - 8
    b_end = (x_leg - 3) if legend_right else 10_000
    edges = cell_edges(rects, x_h)
    need = 3 if single_workday else 4
    edge_src = 'header'
    if len(edges) >= need:
        if single_workday:
            b_holi = b_week = edges[1]
            b_end = edges[2]
        else:
            b_holi, b_week, b_end = edges[1], edges[2], edges[3]
        edge_src = 'cells'

    hdr_bottom = max([w['top'] for w in words if (w['text'] in ('min.', 'zastávka', 'h.', 'nedeľa,sv.', 'školský')
                      or w['text'].startswith('sviatok')) and w['top'] < lk['top'] + 40] + [lk['top']])
    rows = lines_of(chars)
    # druhý stĺpec zoznamu zastávok (N1, N2: „min. zastávka nástup. pásmo“ znova vpravo od h.)
    sub = [w for w in words if w['text'] == 'min.' and w['x0'] > 100]
    x2, y2 = (sub[0]['x0'], sub[0]['top']) if sub else (None, None)
    deps = {'school': [], 'holiday': [], 'weekend': []}
    stops = []
    hours_seen = []
    used = set()
    second_col = []
    # x stĺpca pásma: najčastejšia pozícia poslednej číslice pred stĺpcom h. v riadkoch zastávok
    from collections import Counter
    zx = Counter()
    for r in rows:
        cs = [c for c in r['chars'] if c['x0'] < x_h - 5]
        if cs and cs[0]['x0'] < 32 and "'" in ''.join(c['text'] for c in cs[:5]):
            dg = [c for c in cs if c['text'].isdigit() and c['x0'] > x_h - 30]
            if dg:
                zx[round(dg[-1]['x0'])] += 1
    zone_x = zx.most_common(1)[0][0] if zx else x_h - 10
    if zx and zx.get(zone_x - 1, 0) > 0: zone_x -= 1
    name_end = zone_x - 2.5
    if DEBUG: print("ZONE", page_no, line_no, x_h, zx.most_common(4), name_end, file=sys.stderr)
    for r in rows:
        if x2 is not None and r['top'] > y2 + 3:
            c2 = [c for c in r['chars'] if x2 - 1 <= c['x0'] < x2 + 88]
            z2 = [c for c in r['chars'] if x2 + 88 <= c['x0'] < x2 + 101 and c['text'].isdigit()]
            mo = re.match(r"^(\d{1,3})\s*'\s*(.+)$", join_text(c2)) if c2 else None
            if mo:
                full = mo.group(2).strip()
                pm = re.match(r'^(.*?)\s*(\d)$', full) if with_platform else None
                base, plat = (pm.group(1).strip(), int(pm.group(2))) if pm else (full, None)
                second_col.append({'off': int(mo.group(1)), 'arr': int(mo.group(1)), 'name': full, 'base': base.lstrip('*').strip(),
                                   'request': base.startswith('*'), 'platform': plat,
                                   'zone': int(z2[-1]['text']) if z2 else None, 'top': round(r['top'], 1), 'column': 2})
                used.update(id(c) for c in c2 + z2)
            r = {'top': r['top'], 'chars': [c for c in r['chars'] if c['x0'] < x2 - 1]}
        toks = tokens(r['chars'])
        hour = None
        for t, x0, _, cs in toks:
            if abs(x0 - x_h) < 6 and re.match(r'^\d{1,2}$', t):
                hour = int(t)
                used.update(id(c) for c in cs)
        if hour is not None:
            hours_seen.append(hour)
            for t, x0, _, cs in toks:
                if x0 < x_h + 8 or x0 >= b_end:
                    continue
                if not re.match(r'^(\d{2}[A-Z&]{0,5})+$', t):
                    continue
                used.update(id(c) for c in cs)
                col = 'school' if x0 < b_holi else 'holiday' if x0 < b_week else 'weekend'
                for part in re.findall(r'\d{2}[A-Z&]{0,5}', t):
                    m = MIN_RE.match(part)
                    d = {'h': hour, 'm': int(m.group(1)), 'flags': m.group(2), 'x': round(x0, 1)}
                    deps[col].append(d)
                    if single_workday and col == 'school':
                        deps['holiday'].append(dict(d))
    # zoznam zastávok: riadky len zo znakov vľavo od stĺpca h. (inak sa posun „11'“ zlúči s riadkom hodiny
    # a názov zastávky ostane v samostatnom riadku — N1 „11' Železničná stanica“)
    for r in lines_of([c for c in chars if c['x0'] < x_h - 5]):
        left = list(r['chars'])
        zone_c = []
        # pásmo (a pri zlepení aj nástupište) = posledné číslice riadku v stĺpci pásma
        while left and left[-1]['text'].isdigit() and left[-1]['x0'] >= name_end - (4.5 if zone_c else 0) and len(zone_c) < 2:
            zone_c.insert(0, left.pop())
        if len(zone_c) == 2 and zone_c[1]['x0'] - zone_c[0]['x1'] > 6:
            left.append(zone_c.pop(0))  # prvá číslica je ďaleko → patrí k názvu (nástupište)
        if left and r['top'] > hdr_bottom - 15:
            txt = join_text(left)
            mo = re.match(r"^(\d{1,3})(?:\s*-\s*(\d{1,3}))?\s*'\s*(.+)$", txt) if left[0]['x0'] < 32 else None
            if mo:
                arr = int(mo.group(1))
                dep = int(mo.group(2)) if mo.group(2) else arr
                full = mo.group(3).strip()
                if len(zone_c) == 2 and with_platform:  # „Záb.11“: nástupište sa zlepilo s pásmom
                    full = full + zone_c[0]['text']
                only = None
                om = re.match(r'^\(\s*([A-Z])\s*-\s*(.+?)\s*\)$', full)
                if om:  # „( S - Hruny 2 )“ = zastávka len pre spoje S
                    only, full = om.group(1), om.group(2)
                odd = None
                if full.endswith(' !'):
                    odd, full = 'v PDF za nástupišťom znak „!“', full[:-2]
                pm = re.match(r'^(.*?)\s*(\d)$', full) if with_platform else None
                base, plat = (pm.group(1).strip(), int(pm.group(2))) if pm else (full, None)
                stops.append({'off': dep, 'arr': arr, 'name': full, 'base': base.lstrip('*').strip(),
                              'request': base.startswith('*'), 'platform': plat,
                              'zone': int(zone_c[-1]['text']) if zone_c else None,
                              'top': round(r['top'], 1), **({'only_for': only} if only else {}), **({'odd': odd} if odd else {})})
                last_stop_top = r['top']
            elif stops and not mo and left[0]['x0'] >= 38 and re.match(r'^[a-zľščťžýáíéúäôňŕĺ]', txt) and r['top'] - stops[-1]['top'] < 14 and not stops[-1].get('cont'):
                # pokračovanie názvu na ďalšom riadku („22' Fakultná“ / „nemocnica 1“)
                s0 = stops[-1]
                full = (s0['name'] + ' ' + txt).strip()
                pm = re.match(r'^(.*?)\s*(\d)$', full) if with_platform else None
                base, plat = (pm.group(1).strip(), int(pm.group(2))) if pm else (full, None)
                s0.update({'name': full, 'base': base.lstrip('*').strip(), 'platform': plat, 'cont': True})
                used.update(id(c) for c in left)
                mo = True
            if mo:
                used.update(id(c) for c in left)
                used.update(id(c) for c in zone_c)
    stops += sorted(second_col, key=lambda s: s['top'])
    for c in chars:
        if x2 is not None and abs(c['top'] - y2) < 3 and x2 - 1 <= c['x0'] < x2 + 101:
            used.add(id(c))
    # samostatné pásmo na ďalšom riadku (riadok bez názvu) — tiež nie je vysvetlivka
    for r in rows:
        cs = [c for c in r['chars'] if id(c) not in used]
        if cs and all(c['text'].isdigit() and name_end <= c['x0'] < x_h - 2 for c in cs):
            used.update(id(c) for c in cs)

    # text vysvetliviek: všetko pod hlavičkou, čo nie je zastávka ani mriežka
    rest = [c for c in chars if id(c) not in used and c['top'] > hdr_bottom + 4 and c['text'].strip()]
    split_x = x_week + 30 if legend_right else 10_000
    cols = {'L': [c for c in rest if c['x0'] < split_x], 'R': [c for c in rest if c['x0'] >= split_x]}
    raw_lines = []
    for side in ('L', 'R'):
        for r in lines_of(cols[side]):
            raw_lines.append((side, round(r['top'], 1), round(r['chars'][0]['x0'], 1), join_text(r['chars'])))
    text = '\n'.join(t for _, _, _, t in raw_lines)
    valid = None
    vm = re.search(r'(?:P?latnos[ťt]|Platí)\s*od\s*([\d.\s]+\d{4})', text)
    if vm:
        valid = re.sub(r'\s+', '', vm.group(1))
    notes = []
    for nre in NOTE_RES[1:4]:
        for m in re.finditer(nre, text):
            notes.append(re.sub(r'\s+', ' ', m.group(0)))
    clean = text
    for nre in NOTE_RES:
        clean = re.sub(nre, ' ', clean)
    used_letters = {f for col in deps.values() for d in col for f in d['flags']}
    # rozdelenie na položky: písmeno (použité pri odchodoch) na začiatku riadku / za „;“ / za 2+ medzerami
    legend = {}
    cur = None
    # „A-cez Ul.Obr.mieru; C-po zast. …“ (starší zápis písmeno-pomlčka) → „A cez …“
    clean = re.sub(r'(^|[\s;])([A-Z])-(?=[a-zčšžťďľňáéíóúýô])', r'\1\2 ', clean, flags=re.M)
    for line in clean.split('\n'):
        parts = re.split(r'(?:^|;\s*|\s{2,}|(?<=\S)\s(?=[A-Z]\s+(?:po|zo|z|ďalej|cez|zach|vynech|neobs|iba|len|prem|nepre|obsluh|až|v\s|na\s|linka|Kanaš|odchod)\b))\s*(?=[A-Z](?:\s|$))', line)
        for i, part in enumerate(parts):
            part = part.strip(' ;')
            if not part:
                continue
            m = re.match(r'^([A-Z])(?:\s+(.*))?$', part)
            if m and (m.group(1) in used_letters or (m.group(2) and re.match(r'^(po|zo|z|ďalej|cez|zach|vynech|neobs|iba|len|prem|nepre|obsluh|až)', m.group(2)))):
                cur = m.group(1)
                if cur in legend:
                    legend[cur] += ' | ' + (m.group(2) or '')
                else:
                    legend[cur] = (m.group(2) or '').strip()
            elif cur:
                legend[cur] = (legend[cur] + ' ' + part).strip()
    legend = {k: re.sub(r'\s+', ' ', v).strip() for k, v in legend.items()}
    # zastávky za cieľom smeru (len pre niektoré spoje): (a) „( S - X )“ alebo „X - D“,
    # (b) vypísané pod ľavou hlavičkou VYSVETLIVKY (linka 23: „D ďalej pokračuje 25' Tulčícka…“),
    # (c) posun klesne oproti predchádzajúcej zastávke (vetva iného variantu: 5 „Dúbrava - D“, 11 Zlatobanská…)
    left_leg = [top for side, top, x, t in raw_lines if side == 'L' and x < 130 and 'VYSVETLIVKY' in t.replace(' ', '')]
    tail = False
    for i, s in enumerate(stops):
        dm = re.match(r'^(.*?)\s*-\s*([A-Z])$', s['name'])
        if dm and not s.get('only_for'):
            s['only_for'] = dm.group(2)
            nm = dm.group(1)
            pm = re.match(r'^(.*?)\s*(\d)$', nm) if with_platform else None
            s['base'], s['platform'] = ((pm.group(1).strip(), int(pm.group(2))) if pm else (nm, s['platform']))
            s['base'] = s['base'].lstrip('*').strip()
        prev_leg = [t for side, top, x, t in raw_lines if side == 'L' and top < s['top'] and (not left_leg or top >= min(left_leg) - 1)]
        below_leg = bool(left_leg and s['top'] > min(left_leg) and prev_leg and re.search(r'ďalej pokračuje\s*$', prev_leg[-1]))
        if s.get('column') != 2 and (below_leg or (i and s['off'] < stops[i - 1]['off']) or s.get('only_for')):
            tail = True
        s['after_terminal'] = tail
    return {
        'page': page_no, 'line': line_no, 'smer': smer, 'start': start_stop,
        'valid_from': valid, 'stops': stops, 'deps': deps, 'legend': legend,
        'legend_raw': raw_lines, 'notes': notes,
        'single_workday': single_workday, 'edge_src': edge_src,
        'cols': {'h': x_h, 'school': x_school, 'holiday': x_holi, 'weekend': x_week, 'legend_right': legend_right,
                 'b_holi': b_holi, 'b_week': b_week, 'b_end': b_end},
        'hours': hours_seen,
    }


def main(path, with_platform):
    pdf = pdfplumber.open(path)
    out = []
    for i, p in enumerate(pdf.pages):
        words = p.extract_words(x_tolerance=1.5, y_tolerance=2)
        heads = sorted([w for w in words if w['text'] == 'Linka'], key=lambda w: w['top'])
        if not heads:
            continue
        tops = []
        starts = []
        for h in heads:
            od = [w for w in words if w['text'] == 'Odchody' and h['top'] - 12 < w['top'] <= h['top']]
            tops.append((od[0]['top'] if od else h['top']) - 3)
            st = ''
            if od:
                o = od[0]
                ws = [w['text'] for w in sorted(words, key=lambda w: w['x0']) if abs(w['top'] - o['top']) < 3 and w['x0'] > o['x1']]
                st = ' '.join(ws[2:]) if len(ws) > 2 else ''
            starts.append(st)
        bounds = tops + [p.height]
        for k in range(len(heads)):
            y0, y1 = bounds[k], bounds[k + 1]
            ch = [c for c in p.chars if y0 <= c['top'] < y1 - 0.5]
            ws = [w for w in words if y0 <= w['top'] < y1 - 0.5]
            rc = [r for r in p.rects if y0 <= r['top'] < y1 - 0.5]
            blk = parse_block(ch, i, ws, rc, with_platform, starts[k])
            if blk and not blk['start'] and blk['stops']:
                blk['start'] = blk['stops'][0]['base']  # „Odchody zo zastávky …“ nenájdené (linka 14 smer Záborské)
            if blk:
                out.append(blk)
    json.dump(out, sys.stdout, ensure_ascii=False, indent=1)


if __name__ == '__main__':
    main(sys.argv[1], '--no-platform' not in sys.argv)
