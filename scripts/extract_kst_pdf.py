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
