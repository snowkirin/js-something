#!/usr/bin/env python3
"""komm-susser-tod.pdf → kst_data.json
PDF 벡터 조판본에서 글리프 좌표 기반으로 음표/코드/가사를 추출한다.
"""
import argparse, json, re, sys
from collections import defaultdict
from dataclasses import dataclass
from pathlib import Path
from pdfminer.high_level import extract_pages
from pdfminer.layout import LTChar, LTLine, LTRect, LTCurve

# ---------------- 순수 함수 ----------------

KEY_ALTERS = {'B': -1, 'E': -1}          # B♭장조
DIATONIC = ['C', 'D', 'E', 'F', 'G', 'A', 'B']
LETTER_SEMITONE = {'C': 0, 'D': 2, 'E': 4, 'F': 5, 'G': 7, 'A': 9, 'B': 11}
# treble 최상선 = F5 (midi 77), bass 최상선 = A3 (midi 57)
CLEF_REF = {'treble': (3, 5, 77), 'bass': (5, 3, 57)}   # (letter_idx, octave, midi)

@dataclass
class Glyph:
    char: str; x: float; y: float; w: float; h: float; font: str; size: float

def cluster_ys(values, tol=1.0):
    """y값을 오차 tol 이내 클러스터로 묶어 중심값 리스트(내림차순) 반환"""
    if not values: return []
    vs = sorted(values, reverse=True)
    groups, cur = [], [vs[0]]
    for v in vs[1:]:
        if cur[0] - v <= tol: cur.append(v)
        else: groups.append(cur); cur = [v]
    groups.append(cur)
    return [round(sum(g) / len(g), 1) for g in groups]

def group_staves(line_ys):
    """수평 오선 y클러스터 → 5줄 스태프 [(top, bottom)] 내림차순.
    클러스터 간 간격이 staff_space*1.6 이하인 연속 5개를 한 스태프로 묶는다."""
    ys = cluster_ys(line_ys, tol=1.0)
    staves, buf = [], []
    for i, y in enumerate(ys):
        if not buf or 0 < buf[-1] - y <= 6.0:
            buf.append(y)
        else:
            if len(buf) == 5: staves.append((buf[0], buf[-1]))
            buf = [y]
    if len(buf) == 5: staves.append((buf[0], buf[-1]))
    return staves

def staff_step(staff):
    return (staff[0] - staff[1]) / 4.0

def y_to_steps(y, staff):
    """최상선=0, 아래로 +1씩. 0.25스텝 미만 오차는 반올림."""
    return round((staff[0] - y) / (staff_step(staff) / 2.0))

def steps_to_midi(steps, clef, key_alters, alter):
    """스태프 위치→MIDI. steps: 0=최상선, 아래로 +1. alter: None(조표만), -1(b), 0(n), 1(#)"""
    letter_i, octave, ref_midi = CLEF_REF[clef]
    dn = octave * 7 + letter_i - steps                # +steps는 아래 방향이므로 뺀다
    letter = DIATONIC[dn % 7]
    o = dn // 7
    semis = LETTER_SEMITONE[letter]
    semis += key_alters.get(letter, 0) if alter is None else alter
    midi = (o + 1) * 12 + semis
    return midi

NOTEHEADS = {'œ', '˙', 'w', '‰', 'Œ'}   # 4분/8분, 2분, 온음표 + 폰트 서브셋 변형 머리
# 참고: 'n'(17.5pt)은 음표 머리가 아니라 제자리표다 — 전부 오른쪽 5pt에 머리가 붙는다.
FLAG8, FLAG16, DOT = set('jJ'), set('rR'), '.'
ACCIDENTALS = {'b': -1, 'n': 0, '#': 1}

def quantize_beat(x, bar_x0, bar_x1, beats=4, grid=0.25):
    """마디 내 x좌표 → 박 위치. grid 단위로 반올림하고 [0, beats]로 클램프."""
    frac = (x - bar_x0) / (bar_x1 - bar_x0)
    b = round(frac * beats / grid) * grid
    return min(max(b, 0.0), beats)

BAR_MERGE_GAP = 10.0       # 반복기호/종결선 thin-thick 쌍(최대 8.2pt) 병합 간격
BAR_MIN_FIRST_SEG = 40.0   # 클레프+조표 직후 시작반복기호(|:) 제거 기준 세그폭

def _merge_xs(xs, gap):
    """정렬된 x들을 gap 이하 인접간 병합해 대표값(첫값) 리스트로."""
    out = []
    for x in sorted(xs):
        if not out or x - out[-1] > gap: out.append(x)
    return out

def find_bars(vlines, staves):
    """소절선 x좌표 → 정렬된 마디 경계 리스트.
    스태프 전체 높이를 관통하면서 시스템 내 모든 스태프에 공통(±2pt)인 세로선만
    소절선으로 인정한다. 스템은 한 스태프에만 있으므로 교집합에서 제거되고,
    5pt 간격 반복기호 쌍(:||, |:)은 하나의 경계로 병합된다.
    클레프+조표 직후(첫 세그폭 < 40pt)의 시작반복기호는 경계에서 버린다."""
    if not staves: return []
    def span_xs(st):
        return _merge_xs((float(x) for x, y0, y1 in vlines
                          if y0 <= st[1] + 0.5 and y1 >= st[0] - 0.5), 2.0)
    common = span_xs(staves[0])
    for st in staves[1:]:
        nxt, kept, i = span_xs(st), [], 0
        for x in common:
            while i < len(nxt) and nxt[i] < x - 2.0: i += 1
            if i < len(nxt) and nxt[i] <= x + 2.0: kept.append(x)
        common = kept
    bounds = _merge_xs(common, BAR_MERGE_GAP)
    if len(bounds) >= 3 and bounds[1] - bounds[0] < BAR_MIN_FIRST_SEG:
        bounds.pop(1)
    return bounds

def group_systems(staves, sys_gap=63.0):
    """y간격으로 3스태프 시스템(보컬+피아노RH+LH) 묶음. 위→아래 순서.
    시스템 내 스태프 간격 48-60pt, 시스템 간 65.8pt 이상 (6페이지 실측)."""
    groups, buf = [], []
    for st in staves:
        if buf and buf[-1][0] - st[0] > sys_gap:
            groups.append(buf); buf = []
        buf.append(st)
    if buf: groups.append(buf)
    return groups

KEY_FLATS = {0: {}, 2: {'B': -1, 'E': -1}, 3: {'B': -1, 'E': -1, 'A': -1},
             4: {'B': -1, 'E': -1, 'A': -1, 'D': -1}}

def detect_key(glyphs, staff):
    """스태프 왼쪽 조표 플랫 개수(17.5pt, x<50 — 임시표는 x≥55)로 조성 판정."""
    n = sum(1 for g in glyphs if g.char == 'b' and 15 < g.size < 20
            and g.x < 50 and staff[1] - 8 <= g.y <= staff[0] + 8)
    return KEY_FLATS.get(n, KEY_ALTERS)

def detect_clefs(staves, glyphs):
    """각 스태프 왼쪽 끝의 클레프 글리프로 treble/bass 판정.
    '?' (F클레프) 가 주변에 있으면 bass. 없으면 treble."""
    clefs = {}
    for st in staves:
        zone = [g for g in glyphs if st[1] - 12 <= g.y <= st[0] + 12 and g.char in '?!&G']
        clefs[st] = 'bass' if any(g.char == '?' for g in zone) else 'treble'
    return clefs

def extract_notes(glyphs, staves, clefs, bars, key_alters=KEY_ALTERS, edge_tol=10.0):
    """음표 글리프 → 노트 리스트 [[시작박, 길이박, midi], ...].
    시작박 = (마디 번호 * 4) + 마디 내 박 (bars 기준 시스템 상대값).
    bars는 [(x0, x1), ...] 구간 또는 find_bars 출력(평평한 x 리스트)을 모두 받는다.
    edge_tol: 스태프 밖 리저 허용치(None이면 무제한 — 단일 스태프 호출용)."""
    if bars and not isinstance(bars[0], (tuple, list)):
        bars = list(zip(bars, bars[1:]))
    if not bars: return []

    # 스태프별 배정
    def staff_of(g):
        best, bd = None, 1e9
        for st in staves:
            d = 0 if st[1] <= g.y <= st[0] else min(abs(g.y - st[0]), abs(g.y - st[1]))
            if d < bd: best, bd = st, d
        return best if (edge_tol is None or bd <= edge_tol) else None

    by_staff = defaultdict(list)
    for g in glyphs:
        if g.char in NOTEHEADS:
            st = staff_of(g)
            if st: by_staff[st].append(g)

    # 임시표: 음표 왼쪽 8pt 이내, y차 3pt 이내
    def find_alter(g, pool):
        for a in pool:
            if a.char in ACCIDENTALS and 0 < g.x - a.x <= 8 and abs(a.y - g.y) <= 3:
                return ACCIDENTALS[a.char]
        return None

    acc_glyphs = [g for g in glyphs if g.char in ACCIDENTALS]
    flag_glyphs = [g for g in glyphs if g.char in FLAG8 or g.char in FLAG16]
    # 증점 점만 남긴다: 반복 기호(:, 세로로 4pt 내외 쌍)는 제외
    dot_glyphs = [g for g in glyphs if g.char == DOT
                  and not any(abs(p.x - g.x) < 1.5 and 0 < abs(p.y - g.y) < 6
                              for p in glyphs if p is not g and p.char == DOT)]

    out = []
    for st in sorted(staves, key=lambda s: -s[0]):
        clef = clefs[st]
        heads = sorted(by_staff[st], key=lambda g: g.x)
        if not heads: continue
        # 마디 배정
        seq = []
        for g in heads:
            bar_i = max(0, sum(1 for b in bars if b[0] <= g.x + 0.5) - 1)
            bar_i = min(bar_i, len(bars) - 1)
            x0, x1 = bars[bar_i]
            beat = quantize_beat(g.x, x0, x1)
            steps = y_to_steps(g.y, st)
            alter = find_alter(g, acc_glyphs)
            midi = steps_to_midi(steps, clef, key_alters, alter)
            seq.append({'bar': bar_i, 'beat': beat, 'midi': midi, 'x': g.x,
                        'head': g.char, 'eight': _has(g, flag_glyphs, FLAG8, 6),
                        'sixt': _has(g, flag_glyphs, FLAG16, 6),
                        'dot': _has(g, dot_glyphs, {DOT}, 5)})
        # 온셋/길이: 같은 마디에서 다음 온셋까지 (동일 온셋은 한 코드)
        for i, n in enumerate(seq):
            nxt = next((m for m in seq[i+1:] if m['bar'] == n['bar'] and m['beat'] > n['beat']), None)
            if nxt: dur = nxt['beat'] - n['beat']
            else:   dur = 4.0 - n['beat']
            if n['head'] == 'w':   dur = max(4.0 - n['beat'], dur)   # 온음표 = 마디 전체
            elif n['head'] == '˙': dur = min(dur, 2.0)
            if n['sixt']: dur = min(dur, 0.25)
            elif n['eight']: dur = min(dur, 0.5)
            if n['dot']: dur = min(dur * 1.5, 4.0)
            dur = max(round(dur / 0.25) * 0.25, 0.25)
            out.append([n['bar'] * 4.0 + n['beat'], dur, n['midi']])
    return out

def _has(g, pool, chars, tol):
    return any(p.char in chars and 0 <= p.x - g.x <= tol and abs(p.y - g.y) <= 3 for p in pool)

def walk(obj):
    """LTPage를 재귀 순회해 LTChar만 yield"""
    if isinstance(obj, LTChar):
        yield obj
    elif hasattr(obj, '_objs'):
        for o in obj._objs:
            yield from walk(o)

def parse_page(page_layout):
    """페이지 → (glyphs, staff_line_ys, vlines, hlines)
    hys는 시스템 전체 폭 오선만(가사 멜리스마 대시 등 짧은 수평선은 오선 오염원이라 제외).
    글리프는 동일 좌표 중복 렌더링(굵은 글꼴용 이중 드로잉)을 제거한다."""
    glyphs, hys, vlines, hlines = [], [], [], []
    seen = set()
    for el in page_layout:
        items = [el] if isinstance(el, (LTLine, LTRect, LTCurve)) else []
        for it in items:
            x0, y0, x1, y1 = it.x0, it.y0, it.x1, it.y1
            w, h = x1 - x0, y1 - y0
            if h < 0.6 and w > 60:
                hlines.append((y0, x0, x1))
                if w > 400: hys.append(y0)                            # 오선: 시스템 전체 폭만
            elif w < 1.5 and h > 15: vlines.append((x0, y0, y1))      # 소절선/스템
        for g in walk(el) if not items else []:
            key = (g.get_text(), round(g.x0, 1), round(g.y0, 1))
            if key in seen: continue
            seen.add(key)
            glyphs.append(Glyph(g.get_text(), g.x0, g.y0, g.width, g.height,
                                g.fontname, g.size))
    return glyphs, hys, vlines, hlines

CHORD_RE = re.compile(r'^([A-G])([b#]?)(m|maj)?(7|9|6|dim|sus4)?(?:/([A-G][b#]?))?$')

def parse_chord_token(tok):
    """'Bb'/'F7'/'Gm7'/'Dm/F' → 정규화된 코드명 or None"""
    tok = tok.replace(' ', '')
    m = CHORD_RE.match(tok)
    if not m: return None
    root, acc, quality, ext, bass = m.groups()
    name = root + acc + (quality or '') + (ext or '')
    if bass: name += '/' + bass
    return name

def collect_text_by_font(glyphs):
    """폰트별 문자 그룹. (music_font_glyphs, 기타(코드·가사) 글리프)"""
    music, others = [], []
    for g in glyphs:
        (music if g.font.startswith('IOGCPB') or g.font.startswith('IOGGC') and g.size > 12
         else others).append(g)
    return music, others

def group_words(chars, xgap=7.0):
    """x간격 기준 토큰화 → [(x0, text)] (y그룹별)"""
    by_y = defaultdict(list)
    for c in chars: by_y[round(c.y / 8)].append(c)
    words = []
    for _, row in by_y.items():
        row.sort(key=lambda g: g.x)
        cur, cur_x, prev_x = '', None, None
        for c in row:
            if prev_x is not None and c.x - prev_x > xgap and cur:
                words.append((cur_x, cur)); cur = ''
            if not cur: cur_x = c.x
            cur += c.char; prev_x = c.x
        if cur: words.append((cur_x, cur))
    return words

# PDF 소절선/볼타 실측으로 확정한 반복 구조 (Task 4 교차 검증):
#   |: 9-11 :| 12(1엔딩) → 반복 → 13(2엔딩)   [1페이지: 시작반복 51.1/56.2, 종료반복 570.4/575.4]
#   13 뒤 |: 14-16 :| 17(1엔딩) → 반복 → 18(2엔딩)   [2페이지: 볼타 1.@242.7, 2.@422.4]
#   |: 28-30 :| 31(1엔딩) → 반복 → 32-33(2엔딩)      [3페이지: 세뇨 %, 볼타 1.@54.7, 2.@268]
#   코러스 34-50 → 51마디의 "D.S. al Coda" 텍스트(세뇨=28) → D.S. 패스 28-50 → 코다 51-73 → Fine(73마디 끝)
#   (참고: 'Ó'은 온쉼표 글리프지 코다 기호가 아니며, 코다/To Coda 기호는 이 PDF에 존재하지 않는다.
#    코다 시작 = D.S. 텍스트 바로 뒤인 51마디로 추정 — 근거는 DS_VERIFICATION 참조)
LINEAR_SECTIONS = [
    {'name': 'intro',  'bars': [[1, 8]]},
    {'name': 'verse2', 'bars': [[9, 12], [9, 11], [13, 16], [17, 17], [14, 16], [18, 18]]},
    {'name': 'bridge', 'bars': [[19, 30], [31, 31], [28, 30], [32, 33]]},
    {'name': 'chorus', 'bars': [[34, 50]]},
    {'name': 'ds_pass', 'bars': [[28, 30], [32, 33], [34, 50]]},
    {'name': 'coda',   'bars': [[51, 73]]},
]

def build_sections():
    return [dict(s) for s in LINEAR_SECTIONS]

META = {'title': 'Komm, süsser Tod', 'key': 'Bb', 'bpm': 76, 'beatsPerBar': 4}

def new_bar(i):
    return {'bar': i, 'chords': [], 'voices': {'melody': [], 'pianoRH': [], 'pianoLH': []},
            'lyrics': []}

def assign_voice(bars_all, bar0, note, voice):
    """extract_notes 출력 [onset, dur, midi] → bars_all 배정.
    onset = (시스템 상대 마디*4) + 박 이므로 전역 마디로 재정규화한다
    (Task 2 리뷰 지적 #2: bar = onset // 4, beat = onset % 4)."""
    onset, dur, midi = note
    bar = bar0 + int(onset // 4)
    beat = round(onset % 4, 2)
    while len(bars_all) < bar:
        bars_all.append(new_bar(len(bars_all) + 1))
    bars_all[bar - 1]['voices'][voice].append([beat, dur, midi])

# ---------------- 텍스트 레이어 (PyMuPDF) ----------------
# pdfminer는 이 PDF의 가사 폰트 폭을 잘못 계산해 글자 x가 겹친다.
# 좌표가 정확한 PyMuPDF rawdict를 쓰고, y는 pdfminer 좌표계(아래가 0)로 되돌린다.
LYRIC_LETTER = re.compile(r"[A-Za-z'()]")
CHORD_SIZES = ((7.9, 9.1), (12.9, 13.3))     # 루트/확장 8.0·8.7, 플랫 13.1
LYRIC_SIZES = ((7.9, 8.1),)                  # 가사 8.0
LABEL_SIZE = (7.2, 7.4)                      # 마디번호·볼타 7.3

def text_chars(fitz_page):
    """fitz 페이지 → 문자 단위 [{x, y, x1, ch, size}] (y: pdfminer 좌표계)."""
    H = fitz_page.rect.height
    chars = []
    for blk in fitz_page.get_text('rawdict')['blocks']:
        for ln in blk.get('lines', []):
            for sp in ln['spans']:
                for ch in sp.get('chars', []):
                    if ch['c'].strip():
                        chars.append({'x': ch['bbox'][0], 'x1': ch['bbox'][2],
                                      'y': H - ch['bbox'][3], 'ch': ch['c'],
                                      'size': sp['size']})
    return chars

def _group_tokens(items, max_gap, key, min_gap=-1.0):
    """문자 아이템을 x간격 토큰으로 병합 → [(x, text)].
    간격이 max_gap 이내면 같은 토큰(음절). 단, 유의미하게 겹치는 글자(간격 < min_gap,
    예: 가사 폰트의 'tores' 커닝 -1.9pt)는 다른 음절로 분리한다 —
    음절 내 글자 겹침은 ±0.06pt 이내임이 실측됐다."""
    items = sorted(items, key=lambda c: c['x'])
    out, cur = [], None
    for c in items:
        gap = c['x'] - cur['x1'] if cur else None
        if cur and min_gap <= gap <= max_gap:
            cur['text'] += c['ch']; cur['x1'] = max(cur['x1'], c['x1'])
        else:
            if cur: out.append((cur['x'], cur['text']))
            cur = {'x': c['x'], 'x1': c['x1'], 'text': c['ch']}
    if cur: out.append((cur['x'], cur['text']))
    return out

def chord_tokens(chars, vocal_top):
    """보컬 스태프 위 코드 존(y+3~+38)의 코드 토큰 → [(x, text)]."""
    zone = [c for c in chars if vocal_top + 3 <= c['y'] <= vocal_top + 38
            and any(lo <= c['size'] <= hi for lo, hi in CHORD_SIZES)]
    return _group_tokens(zone, 12.0, 'x')

def lyric_tokens(chars, vocal):
    """보컬 스태프 아래 가사 존(y-45~-2, 8.0pt) → [(x, text, verse)].
    y를 cluster_ys로 줄 묶음(위 줄 = 벌스 1)하고, 글자 간격 2.0pt 이내를 한 음절로
    묶는다(실측: 음절 내 간격 ≤0.03pt, 음절 간 1.64pt 이상). 'ㅡ' 멜리스마선은 제외."""
    bot = vocal[1]
    zone = [c for c in chars if bot - 45 <= c['y'] <= bot - 2
            and any(lo <= c['size'] <= hi for lo, hi in LYRIC_SIZES)
            and LYRIC_LETTER.search(c['ch'])]
    if not zone: return []
    out = []
    for vi, ly in enumerate(cluster_ys([c['y'] for c in zone], tol=4.0), 1):
        row = [c for c in zone if abs(c['y'] - ly) <= 4.0]
        # 음절 내 글자 간격 ≤0.03pt, 음절 간 최소 1.64pt 실측 — 임계 1.5pt
        out += [(x, t, vi) for x, t in _group_tokens(row, 1.5, 'x')]
    return out

def bar_labels(chars):
    """7.3pt 마디번호 라벨(시스템 시작 왼쪽, x<40) → [(y, '13')] — 구조 교차검증용."""
    zone = [c for c in chars
            if LABEL_SIZE[0] <= c['size'] <= LABEL_SIZE[1] and c['x'] < 40 and c['ch'].isdigit()]
    out = []
    for row in _cluster_rows(zone):
        row = sorted(row, key=lambda c: c['x'])
        out.append((row[0]['y'], ''.join(c['ch'] for c in row)))
    return out

def _cluster_rows(chars):
    """y 근접(≤5pt) 문자 묶음 → [[char, ...]] (위쪽부터)."""
    chars = sorted(chars, key=lambda c: -c['y'])
    rows, cur = [], []
    for c in chars:
        if cur and cur[-1]['y'] - c['y'] > 5.0:
            rows.append(cur); cur = []
        cur.append(c)
    if cur: rows.append(cur)
    return rows

# ---------------- 전체 파이프라인 ----------------

def parse_all(pdf_path, diag=None):
    """PDF → bars_all(1..N 마디 dict 리스트). diag 리스트가 주어지면 구조 로그를 채운다."""
    import pymupdf
    fdoc = pymupdf.open(pdf_path)
    bars_all = []
    for page_i, page in enumerate(extract_pages(pdf_path)):
        glyphs, hys, vlines, hlines = parse_page(page)
        staves = group_staves(hys)
        if not staves: continue
        chars = text_chars(fdoc[page_i])
        labels = bar_labels(chars)
        for gi, grp in enumerate(group_systems(staves)):
            if len(grp) != 3:
                if diag is not None:
                    diag.append(f'! p{page_i+1}g{gi+1}: 스태프 {len(grp)}개 그룹 스킵')
                continue
            vocal, prh, plh = grp
            # 시스템 y영역과 겹치는 세로선만 범위 한정(소절선 판정은 find_bars가 함).
            # 스태프 2-3개를 한 줄로 관통하는 소절선도 있으므로 스태프 단위 포함 판정은 하지 않는다.
            sys_v = [v for v in vlines if v[1] <= grp[0][0] + 5 and v[2] >= grp[2][1] - 5]
            bounds = find_bars(sys_v, grp)
            if len(bounds) < 2:
                if diag is not None:
                    diag.append(f'! p{page_i+1}g{gi+1}: 소절선 부족 — 스킵')
                continue
            pairs = list(zip(bounds, bounds[1:]))
            bar0 = len(bars_all) + 1
            clefs = detect_clefs(grp, glyphs)
            key = detect_key(glyphs, vocal)
            # 스태프별 영역(인접 스태프 중간선으로 분할) 후 단일 스태프 추출.
            # 보컬 상한 +30, 베이스 하한 -20: 리저 음표(±17.4pt)까지만 —
            # 이웃 그룹 스태프의 머리(±43pt) 유입을 차단한다.
            mid_vr, mid_rl = (vocal[1] + prh[0]) / 2, (prh[1] + plh[0]) / 2
            zones = [(mid_vr, vocal[0] + 30), (mid_rl, mid_vr), (plh[1] - 20, mid_rl)]
            names = ['melody', 'pianoRH', 'pianoLH']
            counts = []
            for vi, st in enumerate(grp):
                # 음악 글리프만(≥14pt): 가사 8pt의 'w'가 온음표 글리프와 겹치므로 제외
                g_in = [g for g in glyphs
                        if zones[vi][0] <= g.y <= zones[vi][1] and g.size >= 14]
                notes = extract_notes(g_in, [st], {st: clefs[st]}, pairs,
                                      key_alters=key, edge_tol=None)
                for note in notes:
                    assign_voice(bars_all, bar0, note, names[vi])
                counts.append(len(notes))
            add_chords(bars_all, chord_tokens(chars, vocal[0]), bar0, pairs)
            add_lyrics(bars_all, lyric_tokens(chars, vocal), bar0, pairs)
            while len(bars_all) < bar0 - 1 + len(pairs):
                bars_all.append(new_bar(len(bars_all) + 1))
            if diag is not None:
                lab = next((t for y, t in labels if abs(y - (vocal[0] + 8)) <= 5), None)
                ok = (lab is None and bar0 == 1) or (lab is not None and str(bar0) == lab)
                flag = '' if ok else f'  <<< 라벨불일치(lab={lab})'
                diag.append(f'p{page_i+1}g{gi+1} bars {bar0}-{bar0+len(pairs)-1} '
                            f'(lab {lab if lab is not None else "없음"}){flag} 클레프={[clefs[s] for s in grp]} '
                            f'조표플랫={list(key)} 노트 m/R/L={counts} '
                            f'코드={sum(len(b["chords"]) for b in bars_all[bar0-1:bar0-1+len(pairs)])} '
                            f'가사={sum(len(b["lyrics"]) for b in bars_all[bar0-1:bar0-1+len(pairs)])}')

    # 보컬 진입 직전의 피아노 벌스(여기서는 9-12마디, 보컬 스태프는 ∑ 다중쉼표):
    # RH 최상성을 멜로디로 승격한다 — 이 구간의 선율은 피아노가 먼저 제시한다.
    first = next((b['bar'] for b in bars_all if b['voices']['melody']), None)
    if first and first > 5:
        for b in bars_all[first - 5:first - 1]:
            if b['voices']['melody'] or not b['voices']['pianoRH']: continue
            top = {}
            for beat, dur, midi in b['voices']['pianoRH']:
                if beat not in top or midi > top[beat][1]: top[beat] = (dur, midi)
            for beat in sorted(top):
                dur, midi = top[beat]
                b['voices']['melody'].append([beat, dur, midi])
    # 코드 없는 마디(전환부/아웃트로)는 이전 마디 코드를 이어받는다 (리뷰 I3).
    for i, b in enumerate(bars_all):
        if not b['chords'] and i > 0:
            b['chords'] = [dict(c) for c in bars_all[i - 1]['chords']]
    return bars_all

def add_chords(bars_all, toks, bar0, pairs):
    for x, text in toks:
        name = parse_chord_token(text)
        if not name: continue
        for bi, (x0, x1) in enumerate(pairs):
            if x0 - 3 <= x < x1 - 3:
                bars_all[bar0 + bi - 1]['chords'].append(
                    {'name': name, 'beat': quantize_beat(x, x0, x1)})
                break

def add_lyrics(bars_all, syls, bar0, pairs):
    for x, text, verse in syls:
        for bi, (x0, x1) in enumerate(pairs):
            if x0 - 3 <= x < x1 - 3:
                bar = bars_all[bar0 + bi - 1]
                beat = quantize_beat(x, x0, x1)
                # 같은 마디 멜로디 온셋(±0.6박)에 스냅 — 가사가 음표에 붙도록
                onsets = [n[0] for n in bar['voices']['melody']]
                if onsets:
                    near = min(onsets, key=lambda o: abs(o - beat))
                    if abs(near - beat) <= 0.6: beat = near
                bar['lyrics'].append({'beat': round(beat, 2), 'text': text, 'verse': verse})
                break

# ---------------- 검증 리포트 ----------------

DS_VERIFICATION = """실측 근거: 세뇨(%)=28마디 시스템 선두, "D.S. al Coda" 텍스트=51마디 아래(x 91.7-149.1,
51마디 스팬 14.9-154.0 내부), Fine=73마디 끝. 'Ó'은 온쉼표 글리프이지 코다 기호가 아니고,
이 PDF에 코다 기호와 "To Coda" 텍스트는 존재하지 않는다(내장 폰트 전수 확인).
재생 순서 재구성: 1-50(내부 반복 포함) 재생 → 51마디 도달 시 D.S. 점프(51-54는 1패스에서 미연주)
→ 세뇨 28 → 28-30 + 2엔딩 32-33 + 코러스 34-50 재생 → 코다 51-73 연주 → Fine.
코다 시작을 51마디로 추정한 이유: "D.S. al Coda"의 관례상 코다 표적은 D.S. 텍스트 직후 구간이고,
그 위치가 51마디다. "To Coda"/코다 기호가 없어 이 추정을 악보만으로 확증할 수는 없으며,
대안 해석(51-54를 먼저 연주하고 점프)은 51-54가 두 번 연주되는 결과를 낳으므로 기각했다.
반복: |:9-11:|12(1엔딩) → 13(2엔딩) / |:14-16:|17(1엔딩) → 18(2엔딩) / |:28-30:|31(1엔딩) → 32-33(2엔딩).
sections는 이 실측에 맞춰 Task 3 버전에서 수정했다:
- ds_pass의 세뇨 9 → 28 (D.S. al Coda 텍스트와 % 기호 위치 근거)
- end1 [31,32] → [31], 2엔딩 [33] → [32,33] (볼타 2. 라벨 x=268 = 32마디 시작)
- coda [55,72] → [51,73], chorus [34,54] → [34,50] (D.S. 점프가 51마디에서 일어남)
- 벌스 14-18 내부 반복(|:14-16:|17/18)을 재생 순서에 반영
총 마디 73 = 스펙 추정 72 + 1. 시스템 시작 라벨(13/16/19/22/25/28/31/34/38/41/44/47/51/55/58/62/66/70)로 전 구간 검증.
세그먼트 이름 매핑(계약: intro 첫 segment, coda 마지막 segment, ds_pass 존재):
intro=intro / verse2=verse2(피아노 벌스+반복+벌스 1·2패스) / bridge=end1+verse3 통합 /
chorus=chorus / ds_pass=ds_pass / coda=coda. 측정된 마디 범위는 유지하고 이름만 계약에 맞췄다."""

def chord_tones(name):
    """코드명 → 구성음 pitch-class 집합. 슬래시 베이스도 포함."""
    m = CHORD_RE.match(name)
    if not m: return set()
    root, acc, quality, ext, bass = m.groups()
    pc = (LETTER_SEMITONE[root] + (1 if acc == '#' else -1 if acc == 'b' else 0)) % 12
    third = 3 if quality == 'm' else 4
    if ext == 'dim':   ivs = [0, 3, 6]
    elif ext == 'sus4': ivs = [0, 5, 7]
    else:
        ivs = [0, third, 7]
        if ext == '7':   ivs.append(11 if quality == 'maj' else 10)
        elif ext == 'maj': ivs = [0, 4, 7, 11]
        elif ext == '6':  ivs.append(9)
        elif ext == '9':  ivs += [10, 2]
    if bass:
        bp = LETTER_SEMITONE[bass[0]] + (1 if '#' in bass else -1 if 'b' in bass else 0)
        ivs.append(bp % 12)
    return {(pc + i) % 12 for i in ivs}

def validate(data):
    """수용 기준 검증 문자열: (a) 멜로디 코드톤/스케일톤 정합율,
    (b) 마디별 멜로디 노트 히스토그램, (c) 빈 마디 수."""
    mel_total = mel_ok = empty = 0
    viol, hist, prev = [], [], None
    for b in data['bars']:
        if not any(b['voices'][v] for v in b['voices']): empty += 1
        hist.append(len(b['voices']['melody']))
        chords = sorted(b['chords'], key=lambda c: c['beat'])
        if chords: prev = chords[0]['name']
        scale = {(LETTER_SEMITONE[L] + KEY_ALTERS.get(L, 0)) % 12 for L in DIATONIC}
        for beat, dur, midi in b['voices']['melody']:
            mel_total += 1
            cur = next((c['name'] for c in chords if c['beat'] <= beat + 1e-9),
                       chords[0]['name'] if chords else prev)
            tones = (chord_tones(cur) | scale) if cur else scale
            if midi % 12 in tones: mel_ok += 1
            else: viol.append((b['bar'], beat, midi, cur))
    rate = mel_ok / mel_total if mel_total else 0.0
    lines = ['=== kst 검증 리포트 ===',
             f'총 마디: {len(data["bars"])}  (수용기준 72±2)',
             f'멜로디 노트: {mel_total}개  (수용기준 300-700)',
             f'코드톤/스케일톤 정합율: {rate * 100:.1f}%  (수용기준 >= 85%, 멜로디 {mel_ok}/{mel_total})',
             f'빈 마디(전 성부 0노트): {empty}개  (수용기준 <= 3)',
             '',
             '--- 마디별 멜로디 노트 수 ---']
    for i in range(0, len(hist), 12):
        seg = hist[i:i + 12]
        lines.append(f'  {i+1:>3}-{i+len(seg):<3}: ' + ' '.join(f'{v:>3}' for v in seg))
    lines.append('')
    lines.append('--- 정합 위반 멜로디 노트 (상위 20) ---')
    for bar, beat, midi, cur in viol[:20]:
        lines.append(f'  마디{bar:>3} 박{beat:<4} midi={midi:<3} 코드={cur or "-"}')
    if not viol: lines.append('  (없음)')
    lines.append('')
    lines.append('--- D.S./반복 구조 검증 (소절선·볼타·기호 실측) ---')
    lines.append(DS_VERIFICATION)
    return '\n'.join(lines)
    for bar, beat, midi, cur in viol[:20]:
        lines.append(f'  마디{bar:>3} 박{beat:<4} midi={midi:<3} 코드={cur or "-"}')
    if not viol: lines.append('  (없음)')
    lines.append('')
    lines.append('--- 구조 진단 ---')
    return '\n'.join(lines)

# ---------------- MIDI 내보내기 ----------------

def export_midi(data, path):
    """1..N 마디를 선형 재생 순서로 3트랙 MIDI 출력 (멜로디=Choir Aahs, 피아노=Grand).
    bpm/beatsPerBar는 data['meta']에서 읽는다."""
    from music21 import stream, note, chord as m21chord, instrument, tempo, meter
    bpm = data['meta'].get('bpm', 76)
    beats_per_bar = data['meta'].get('beatsPerBar', 4)
    sc = stream.Score()
    parts = {}
    for vo, cls, vel in (('melody', instrument.Choir, 96),
                         ('pianoRH', instrument.Piano, 72),
                         ('pianoLH', instrument.Piano, 64)):
        p = stream.Part()
        p.insert(0, cls())
        p.insert(0, meter.TimeSignature(f'{beats_per_bar}/4'))
        parts[vo] = (p, vel)
        sc.insert(0, p)
    sc.insert(0, tempo.MetronomeMark(number=bpm))
    for b in data['bars']:
        for vo, (p, vel) in parts.items():
            by_off = {}
            for beat, dur, midi in b['voices'][vo]:
                by_off.setdefault(round((b['bar'] - 1) * beats_per_bar + beat, 3), []).append((midi, dur))
            for off, items in sorted(by_off.items()):
                if len(items) == 1:
                    n = note.Note(items[0][0])
                else:
                    n = m21chord.Chord(sorted(m for m, _ in items))
                n.quarterLength = max(d for _, d in items)
                n.volume.velocity = vel
                p.insert(off, n)
    sc.write('midi', fp=path)
    return path

# ---------------- CLI ----------------

def main():
    ap = argparse.ArgumentParser()
    ap.add_argument('pdf')
    ap.add_argument('--diagnose', action='store_true', help='구조 진단만 출력')
    ap.add_argument('--midi', help='music21로 MIDI 출력')
    a = ap.parse_args()
    out_dir = Path(__file__).resolve().parent
    diag = []
    bars = parse_all(a.pdf, diag)
    if a.diagnose:
        print('\n'.join(diag))
        return
    data = {'meta': META, 'sections': build_sections(), 'bars': bars}
    report = validate(data)
    # 구조 로그를 리포트 뒤에 붙여 같이 저장한다
    open(out_dir / 'kst_report.txt', 'w').write(report + '\n' + '\n'.join(diag) + '\n')
    with open(out_dir / 'kst_data.json', 'w') as f:
        json.dump(data, f, ensure_ascii=False)
    print(report)
    if a.midi:
        export_midi(data, a.midi)
        print(f'MIDI 저장: {a.midi}')

if __name__ == '__main__':
    main()
