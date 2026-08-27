#!/usr/bin/env python3
"""komm-susser-tod.pdf → kst_data.json
PDF 벡터 조판본에서 글리프 좌표 기반으로 음표/코드/가사를 추출한다.
"""
import argparse, json, re, sys
from collections import defaultdict
from dataclasses import dataclass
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

NOTEHEADS = {'œ', '˙', 'w'}            # 4분/8분, 2분, 온음표
FLAG8, FLAG16, DOT = set('jJ'), set('rR'), '.'
ACCIDENTALS = {'b': -1, 'n': 0, '#': 1}

def quantize_beat(x, bar_x0, bar_x1, beats=4, grid=0.25):
    """마디 내 x좌표 → 박 위치. grid 단위로 반올림하고 [0, beats]로 클램프."""
    frac = (x - bar_x0) / (bar_x1 - bar_x0)
    b = round(frac * beats / grid) * grid
    return min(max(b, 0.0), beats)

def find_bars(vlines, staves):
    """소절선 x좌표 → 정렬된 마디 경계 리스트. 스태프 y범위와 교차하는 세로선만."""
    top, bottom = max(s[0] for s in staves), min(s[1] for s in staves)
    xs = sorted(float(x) for x, y0, y1 in vlines if y0 < top and y1 > bottom - 5)
    merged = []
    for x in xs:
        if not merged or x - merged[-1] > 5: merged.append(x)
    return merged

def detect_clefs(staves, glyphs):
    """각 스태프 왼쪽 끝의 클레프 글리프로 treble/bass 판정.
    '?' (F클레프) 가 주변에 있으면 bass. 없으면 treble."""
    clefs = {}
    for st in staves:
        zone = [g for g in glyphs if st[1] - 12 <= g.y <= st[0] + 12 and g.char in '?!&G']
        clefs[st] = 'bass' if any(g.char == '?' for g in zone) else 'treble'
    return clefs

def extract_notes(glyphs, staves, clefs, bars, key_alters=KEY_ALTERS):
    """음표 글리프 → 노트 리스트 [[시작박, 길이박, midi], ...].
    시작박 = (마디 번호 * 4) + 마디 내 박 (bars 기준 시스템 상대값).
    bars는 [(x0, x1), ...] 구간 또는 find_bars 출력(평평한 x 리스트)을 모두 받는다."""
    if bars and not isinstance(bars[0], (tuple, list)):
        bars = list(zip(bars, bars[1:]))
    if not bars: return []

    # 스태프별 배정 (스태프 span ±10pt 리저 허용)
    def staff_of(g):
        best, bd = None, 1e9
        for st in staves:
            d = 0 if st[1] <= g.y <= st[0] else min(abs(g.y - st[0]), abs(g.y - st[1]))
            if d < bd: best, bd = st, d
        return best if bd <= 10 else None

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
    dot_glyphs = [g for g in glyphs if g.char == DOT]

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
            if n['head'] == 'w':   dur = min(dur, 4.0)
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
    """페이지 → (glyphs, staff_line_ys, vlines, hlines)"""
    glyphs, hys, vlines, hlines = [], [], [], []
    for el in page_layout:
        items = [el] if isinstance(el, (LTLine, LTRect, LTCurve)) else []
        for it in items:
            x0, y0, x1, y1 = it.x0, it.y0, it.x1, it.y1
            w, h = x1 - x0, y1 - y0
            if h < 0.6 and w > 60:  hlines.append((y0, x0, x1))       # 오선/긴 수평선
            elif w < 1.5 and h > 15: vlines.append((x0, y0, y1))      # 소절선
        for g in walk(el) if not items else []:
            glyphs.append(Glyph(g.get_text(), g.x0, g.y0, g.width, g.height,
                                g.fontname, g.size))
    return glyphs, [h[0] for h in hlines], vlines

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

# PDF 텍스트 분석으로 확정된 반복 구조 (Task 4에서 소절선/볼타 검출로 교차 검증)
# 1-8 인트로 | 9-12 벌스(1엔딩=12) | 9-11+13 벌스(2엔딩=13) | 14-30 브리지 |
# 28-30+31-32 (반복1) | 28-30+33 (반복2) | 34-54 코러스~oh | D.S.(세뇨=9) → 9-50(2엔딩) | 55-72 코다
LINEAR_SECTIONS = [
    {'name': 'intro',    'bars': [[1, 12]]},
    {'name': 'verse2',   'bars': [[9, 11], [13, 30]]},
    {'name': 'end1',     'bars': [[31, 32]]},
    {'name': 'verse3',   'bars': [[28, 30], [33, 33]]},
    {'name': 'chorus',   'bars': [[34, 54]]},
    {'name': 'ds_pass',  'bars': [[9, 11], [13, 30], [33, 50]]},
    {'name': 'coda',     'bars': [[55, 72]]},
]

def build_sections():
    return LINEAR_SECTIONS
