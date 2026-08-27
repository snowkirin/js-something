# Komm, süsser Tod DJMAX 플레이어 구현 계획

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** `komm-susser-tod.pdf`(6페이지 벡터 악보)에서 음표·코드·가사·구조를 직접 추출하여, DJMAX 스타일(오케스트라+브레이크비트)로 편곡해 Web Audio로 연주하는 standalone HTML `Komm_Susser_Tod_DJMAX.html`을 만든다.

**Architecture:** 2단계 파이프라인. (1) Python/pdfminer 기반 추출기가 PDF 글리프 좌표에서 음높이(y→다이어토닉 스텝), 온셋(x→박자 양자화), 코드/가사(텍스트 레이어)를 뽑아 `scripts/kst_data.json` 생성. (2) 단일 HTML이 JSON을 임베딩하고, smplr 사운드폰트(스트링/코러스/브라스/피아노) + 오실레이터 신스(베이스/브레이크비트 드럼)로 원곡 전체 구성을 연주하며, canvas 2D로 제3의 충격 레드 비주얼을 그린다.

**Tech Stack:** Python 3 (pdfminer.six, music21 — repo 로컬 `.venv`), pdfminer LTChar 좌표 분석, Vanilla JS + Web Audio API + smplr 1.0.0 (jsdelivr ESM), node --test.

**Spec:** `docs/superpowers/specs/2026-08-27-komm-susser-tod-djmax-design.md`

## Global Constraints

- 산출물은 단일 self-contained HTML (JSON 임베딩, CDN은 smplr 사운드폰트만)
- 템포 76 BPM 고정, 4/4, 조표 B♭장조 (key alters: B→B♭, E→E♭)
- JSON 스키마: `bars[i].voices.melody|pianoRH|pianoLH` 각 원소는 `[시작박, 길이박, MIDI pitch]` 숫자 3개 배열
- MIDI pitch 범위 21~108, 박자 단위 소수는 0.25 그리드(16분음표)로 양자화
- 재생 순서는 `sections`(선형화된 세그먼트 배열)로 전달 — HTML은 bars를 직접 반복하지 않고 sections를 따른다
- 파이썬 실행은 반드시 repo 로컬 `.venv` 사용 (시스템 pip은 PEP 668로 설치 불가)
- 커밋은 태스크마다 1회, `feat:`/`test:`/`docs:` 접두사
- HTML 인라인 스크립트는 매 태스크 끝에 `node --check` 통과 필수

---

### Task 1: 추출기 코어 — 글리프 수집, 오선줄 검출, 피치 매핑

**Files:**
- Create: `.venv/` (gitignore 됨)
- Create: `scripts/extract_kst_pdf.py`
- Test: `test/extract_kst_test.py`

**Interfaces:**
- Consumes: `komm-susser-tod.pdf` (repo 루트, 이미 있음)
- Produces: 순수 함수 `cluster_ys(values, tol)`, `group_staves(line_ys)`, `staff_step(staff)`, `y_to_steps(y, staff)`, `steps_to_midi(steps, clef, key_alters, alter)` — Task 2/3/4가 import해서 사용. `Glyph` dataclass `(char, x, y, w, h, font, size)`, `walk_glyphs(page_layout)`.

- [ ] **Step 1: venv 생성 + 의존성 설치 + 스텁 테스트 작성**

```bash
cd /Users/jinsoo/workspace/js-something
python3 -m venv .venv
.venv/bin/pip install --quiet pdfminer.six music21
```

`test/extract_kst_test.py` — 먼저 실패하는 테스트를 작성한다:

```python
import sys, unittest
from pathlib import Path
sys.path.insert(0, str(Path(__file__).resolve().parent.parent / 'scripts'))

from extract_kst_pdf import (cluster_ys, group_staves, staff_step, y_to_steps,
                             steps_to_midi, KEY_ALTERS)

class TestStaffAndPitch(unittest.TestCase):
    def test_cluster_ys_groups_within_tolerance(self):
        ys = [620.4, 620.2, 616.0, 615.9, 611.6]
        self.assertEqual(cluster_ys(ys, tol=1.0), [620.3, 616.0, 611.6])

    def test_group_staves_finds_five_line_staff(self):
        # staff space 4.4pt, 5줄: top=620.4 ~ bottom=602.8
        lines = [620.4, 615.9, 611.5, 607.1, 602.8] + [300.0] * 5
        staves = group_staves(lines)
        self.assertEqual(len(staves), 2)
        self.assertAlmostEqual(staves[0][0], 620.4, places=1)   # top
        self.assertAlmostEqual(staves[0][1], 602.8, places=1)   # bottom

    def test_staff_step_is_quarter_of_line_gap(self):
        staff = (620.4, 602.8)  # 5줄 = 4칸 간격
        self.assertAlmostEqual(staff_step(staff), 4.4, places=1)

    def test_y_to_steps_zero_at_top_line(self):
        self.assertEqual(y_to_steps(620.4, (620.4, 602.8)), 0)
        self.assertEqual(y_to_steps(613.8, (620.4, 602.8)), 3)   # 1.5칸 위 = 3스텝
        self.assertEqual(y_to_steps(602.8, (620.4, 602.8)), 8)   # 최하선

    def test_steps_to_midi_treble_top_is_F5(self):
        self.assertEqual(steps_to_midi(0, 'treble', KEY_ALTERS, None), 77)   # F5
        self.assertEqual(steps_to_midi(8, 'treble', KEY_ALTERS, None), 69)   # 최하선 A4

    def test_steps_to_midi_bass_top_is_A3(self):
        self.assertEqual(steps_to_midi(0, 'bass', KEY_ALTERS, None), 57)     # A3

    def test_key_signature_flats_B_and_E(self):
        # treble 최하선 A4에서 1스텝 위 = B4 → B♭장조에서 70
        self.assertEqual(steps_to_midi(7, 'treble', KEY_ALTERS, None), 70)
        # E5(2스텝 위 4스텝 아래 등)도 플랫: top+(-3)스텝 = A5 위 G5? → 5스텝 아래는 E5
        self.assertEqual(steps_to_midi(-2, 'treble', KEY_ALTERS, None), 75)  # E♭5

    def test_accidental_overrides_key(self):
        self.assertEqual(steps_to_midi(7, 'treble', KEY_ALTERS, 0), 71)      # B 나츄럴
        self.assertEqual(steps_to_midi(-2, 'treble', KEY_ALTERS, -1), 74)    # E 더블플랫 아님, E♭(이중 반영 X)
```

- [ ] **Step 2: 테스트 실패 확인**

Run: `.venv/bin/python -m unittest test.extract_kst_test -v`
Expected: FAIL — `ModuleNotFoundError: No module named 'extract_kst_pdf'`

- [ ] **Step 3: 추출기 코어 구현**

`scripts/extract_kst_pdf.py`:

```python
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
    """스태프 위치→MIDI. alter: None(조표만), -1(b), 0(n), 1(#)"""
    letter_i, octave, ref_midi = CLEF_REF[clef]
    dn = octave * 7 + letter_i + steps                # 절대 다이어토닉 번호
    letter = DIATONIC[dn % 7]
    o = dn // 7
    semis = LETTER_SEMITONE[letter]
    semis += key_alters.get(letter, 0) if alter is None else alter
    midi = (o + 1) * 12 + semis
    if abs(midi - ref_midi) > 40:                     # 옥타브 보정 (ref 대비 큰 괴리 방지)
        while midi - ref_midi > 40: midi -= 12
        while ref_midi - midi > 40: midi += 12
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
```

- [ ] **Step 4: 테스트 통과 확인**

Run: `.venv/bin/python -m unittest test.extract_kst_test -v`
Expected: PASS (9 tests)

- [ ] **Step 5: 커밋**

```bash
git add scripts/extract_kst_pdf.py test/extract_kst_test.py
git commit -m "feat: kst pdf extractor core with staff detection and pitch mapping"
```

---

### Task 2: 마디 경계 + 음표 온셋/길이 추출 + 임시표 결합

**Files:**
- Modify: `scripts/extract_kst_pdf.py` (함수 추가)
- Test: `test/extract_kst_test.py` (케이스 추가)

**Interfaces:**
- Consumes: Task 1의 `Glyph`, `group_staves`, `y_to_steps`, `steps_to_midi`
- Produces: `detect_clefs(staves, glyphs)`, `find_bars(vlines, staves)`, `extract_notes(glyphs, staves, clefs, bars)` → `list[dict(bar, voice, notes=[[start,dur,midi], ...])]`. `quantize_beat(x, bar_x0, bar_x1, beats=4, grid=0.25)`.

- [ ] **Step 1: 실패하는 테스트 추가**

`test/extract_kst_test.py`에 추가:

```python
from extract_kst_pdf import quantize_beat, find_bars, extract_notes, Glyph

class TestBarsAndNotes(unittest.TestCase):
    def test_quantize_beat_16th_grid(self):
        # bar 폭 100pt, 4박자 → 1pt = 0.04박
        self.assertEqual(quantize_beat(50.0, 0, 100), 2.0)
        self.assertEqual(quantize_beat(12.5, 0, 100), 0.5)
        self.assertEqual(quantize_beat(97.0, 0, 100), 4.0)   # 클램프

    def test_find_bars_uses_vertical_lines_sorted(self):
        staves = [(620.4, 602.8), (544.6, 527.0)]
        vlines = [(10, 600, 625), (110, 530, 545), (210, 600, 625), (10, 530, 545)]
        bars = find_bars(vlines, staves)
        # 두 스태프를 모두 관통하거나 스태프별 소절선 → x 정렬 후 중복 제거
        self.assertIn(10.0, bars); self.assertIn(210.0, bars)

    def test_extract_notes_pitch_and_onset(self):
        # treble staff (top=620.4, step 4.4): 최상선 위 0스텝=F5(77), 7스텝 아래=B♭4(70)
        g = lambda ch, x, y: Glyph(ch, x, y, 5, 5, 'MSTT', 10)
        glyphs = [
            g('œ', 12.0, 620.4),          # F5, 온셋 0
            g('œ', 37.0, 613.8),          # 3스텝 아래 = D5, 온셋 1.0
            g('b', 32.0, 613.8),          # D앞 플랫? → 위치 E라인 아니면 그대로 D
        ]
        notes = extract_notes(glyphs, [(620.4, 602.8)], {(620.4, 602.8): 'treble'},
                              [(0.0, 100.0)], key_alters=KEY_ALTERS)
        self.assertEqual(len(notes), 2)
        self.assertEqual([n[2] for n in notes], [77, 74])     # F5, D♭5(플랫 결합)
        self.assertEqual([n[0] for n in notes], [0.0, 1.0])

    def test_chord_noteheads_same_x_grouped(self):
        g = lambda ch, x, y: Glyph(ch, x, y, 5, 5, 'MSTT', 10)
        glyphs = [g('œ', 12.0, 620.4), g('œ', 12.5, 615.9), g('œ', 60.0, 602.8)]
        notes = extract_notes(glyphs, [(620.4, 602.8)], {(620.4, 602.8): 'treble'},
                              [(0.0, 100.0)], key_alters=KEY_ALTERS)
        self.assertEqual(len(notes), 3)          # 동시 발음도 개별 노트로 유지
        self.assertEqual(notes[0][0], notes[1][0])  # 같은 온셋
```

- [ ] **Step 2: 테스트 실패 확인**

Run: `.venv/bin/python -m unittest test.extract_kst_test -v`
Expected: FAIL — `ImportError: cannot import name 'quantize_beat'`

- [ ] **Step 3: 구현**

`scripts/extract_kst_pdf.py`에 추가:

```python
NOTEHEADS = {'œ', '˙', 'w'}            # 4분/8분, 2분, 온음표
FLAG8, FLAG16, DOT = set('jJ'), set('rR'), '.'
ACCIDENTALS = {'b': -1, 'n': 0, '#': 1}

def quantize_beat(x, bar_x0, bar_x1, beats=4, grid=0.25):
    frac = (x - bar_x0) / (bar_x1 - bar_x0)
    b = round(frac * beats / grid) * grid
    return min(max(b, 0.0), beats)

def find_bars(vlines, staves):
    """소절선 x좌표 → 정렬된 마디 경계 리스트. 스태프 y범위와 교차하는 세로선만."""
    top, bottom = max(s[0] for s in staves), min(s[1] for s in staves)
    xs = sorted(x for x, y0, y1 in vlines if y0 < top and y1 > bottom - 5)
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
    """음표 글리프 → 노트 리스트.
    returns: [{'bar': n, 'voice': 'melody|pianoRH|pianoLH', 'notes': [[s,d,m], ...]}]
    """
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
    voice_names = ['melody', 'pianoRH', 'pianoLH']    # 스태프 y 내림차순 = 위→아래
    order = sorted(staves, key=lambda s: -s[0])
    for si, st in enumerate(order):
        clef = clefs[st]
        heads = sorted(by_staff[st], key=lambda g: g.x)
        if not heads: continue
        # 마디 배정
        seq = []
        for g in heads:
            bar_i = max(0, sum(1 for b in bars if b <= g.x + 0.5) - 1)
            bar_i = min(bar_i, len(bars) - 2)
            x0, x1 = bars[bar_i], bars[bar_i + 1]
            beat = quantize_beat(g.x, x0, x1)
            steps = y_to_steps(g.y, st)
            alter = find_alter(g, acc_glyphs)
            midi = steps_to_midi(steps, clef, key_alters, alter)
            seq.append({'bar': bar_i, 'beat': beat, 'midi': midi, 'x': g.x,
                        'head': g.char, 'eight': _has(g, flag_glyphs, FLAG8, 6),
                        'sixt': _has(g, flag_glyphs, FLAG16, 6),
                        'dot': _has(g, dot_glyphs, {DOT}, 5)})
        # 온셋/길이: 같은 마디에서 다음 온셋까지 (동일 x는 한 코드)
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
            out.append({'bar': n['bar'], 'beat': n['beat'], 'dur': dur, 'midi': n['midi']})
        # voice 이름: 스태프 순서 (위→아래), 실제 매핑은 parse_all에서 결정
        for o in out[-len([x for x in out]) - 0:]:
            pass
    return out, order

def _has(g, pool, chars, tol):
    return any(p.char in chars and 0 <= p.x - g.x <= tol and abs(p.y - g.y) <= 3 for p in pool)
```

> 구현 노트: `extract_notes`는 `(notes, staff_order)` 튜플을 반환한다. 위 스케치의 마지막 더미 루프는 제거하고, voice 이름 매핑은 Task 4의 `parse_all()`에서 `order`를 받아 `melody/pianoRH/pianoLH`로 지정한다 (3단 시스템 단위).

- [ ] **Step 4: 테스트 통과 확인**

Run: `.venv/bin/python -m unittest test.extract_kst_test -v`
Expected: PASS (13 tests)

- [ ] **Step 5: 커밋**

```bash
git add scripts/extract_kst_pdf.py test/extract_kst_test.py
git commit -m "feat: kst bar detection, onset quantization and note extraction"
```

---

### Task 3: 코드/가사 추출 + 반복 구조 선형화

**Files:**
- Modify: `scripts/extract_kst_pdf.py`
- Test: `test/extract_kst_test.py`

**Interfaces:**
- Consumes: Task 1/2 전체
- Produces: `parse_chord_token(text)`, `collect_text_by_font(glyphs)`, `LINEAR_SECTIONS` (상수), `build_sections()` → `[{name, bars:[[start,end], ...]}]`. HTML이 소비할 최종 JSON 조립은 Task 4의 `parse_all()`.

- [ ] **Step 1: 실패하는 테스트 추가**

```python
from extract_kst_pdf import parse_chord_token, build_sections

class TestChordsAndSections(unittest.TestCase):
    def test_parse_chord_token(self):
        self.assertEqual(parse_chord_token('Bb'), 'Bb')
        self.assertEqual(parse_chord_token('F7'), 'F7')
        self.assertEqual(parse_chord_token('Gm7'), 'Gm7')
        self.assertEqual(parse_chord_token('Dm/F'), 'Dm/F')
        self.assertEqual(parse_chord_token('Eb/F'), 'Eb/F')
        self.assertIsNone(parse_chord_token('hello'))

    def test_build_sections_linearized_play_order(self):
        segs = build_sections()
        names = [s['name'] for s in segs]
        self.assertEqual(names[0], 'intro')
        self.assertIn('coda', names)
        # D.S. 구간이 verse 반복을 포함하는지
        ds = [s for s in segs if s['name'] == 'ds_pass']
        self.assertEqual(len(ds), 1)
        flat = [b for s in segs for rng in s['bars'] for b in range(rng[0], rng[1] + 1)]
        self.assertTrue(all(1 <= b <= 72 for b in flat))
```

- [ ] **Step 2: 테스트 실패 확인**

Run: `.venv/bin/python -m unittest test.extract_kst_test -v`
Expected: FAIL — `ImportError: cannot import name 'parse_chord_token'`

- [ ] **Step 3: 구현**

`scripts/extract_kst_pdf.py`에 추가:

```python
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
    """폰트별 문자 그룹. (music_font_glyphs, chord_chars, lyric_chars)"""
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
        cur, cur_x = '', None
        for c in row:
            if cur_x is not None and c.x - cur_x > xgap and cur:
                words.append((cur_x, cur)); cur = ''
            cur += c.char; cur_x = c.x if not cur else cur_x
            cur_x = cur_x if cur else c.x
        if cur: words.append((cur_x, cur))
    return words

# PDF 텍스트 분석으로 확정된 반복 구조 (Task 4에서 소절선/볼타 검출로 교차 검증)
# 1-8 인트로 | 9-12 벌스(1엔딩=12) | 9-11+13 벌스(2엔딩=13) | 14-30 브리지 |
# 28-30+31-32 (반복1) | 28-30+33 (반복2) | 34-54 코러스~oh | D.S.(세뇨=9) → 9-50(2엔딩) | 55-72 코다
def build_sections():
    return [
        {'name': 'intro',    'bars': [[1, 12]]},
        {'name': 'verse2',   'bars': [[9, 11], [13, 30]]},
        {'name': 'end1',     'bars': [[31, 32]]},
        {'name': 'verse3',   'bars': [[28, 30], [33, 33]]},
        {'name': 'chorus',   'bars': [[34, 54]]},
        {'name': 'ds_pass',  'bars': [[9, 11], [13, 30], [33, 50]]},
        {'name': 'coda',     'bars': [[55, 72]]},
    ]
```

- [ ] **Step 4: 테스트 통과 확인**

Run: `.venv/bin/python -m unittest test.extract_kst_test -v`
Expected: PASS (15 tests)

- [ ] **Step 5: 커밋**

```bash
git add scripts/extract_kst_pdf.py test/extract_kst_test.py
git commit -m "feat: kst chord parsing, lyric tokenization and linearized sections"
```

---

### Task 4: 실제 PDF 전체 추출 + 검증 리포트 + kst_data.json

**Files:**
- Modify: `scripts/extract_kst_pdf.py` (`parse_all`, `main`, `--midi` 플래그 추가)
- Create: `scripts/kst_data.json` (생성물, 커밋)
- Create: `scripts/kst_report.txt` (검증 리포트, 커밋)

**Interfaces:**
- Consumes: Task 1-3 전부
- Produces: `scripts/kst_data.json` (Task 5의 테스트와 Task 6의 HTML이 소비 — 스펙의 스키마 그대로: `meta`, `sections`, `bars[{bar, chords:[{name,beat}], voices:{melody,pianoRH,pianoLH}, lyrics:[{beat,text,verse}]}]`)

- [ ] **Step 1: parse_all + main 구현**

```python
def parse_all(pdf_path):
    bars_all = []            # 1..72 마디 데이터 누적
    for page_i, page in enumerate(extract_pages(pdf_path)):
        glyphs, hys, vlines = parse_page(page)
        staves = group_staves(hys)
        if not staves: continue
        clefs = detect_clefs(staves, glyphs)
        bars_x = find_bars(vlines, staves) + [max(l[2] for l in hlines_x(page))]  # 마지막 경계
        # 시스템(3스태프) 그룹핑: y내림차순 3개씩
        for sys_i in range(0, len(staves) - len(staves) % 3, 3):
            sys_staves = staves[sys_i:sys_i + 3]
            sys_v = [v for v in vlines if any(s[1] - 5 <= v[1] and v[2] <= s[0] + 5 for s in sys_staves)]
            sys_bars = find_bars(sys_v, sys_staves)
            if len(sys_bars) < 2: continue
            names = ['melody', 'pianoRH', 'pianoLH']
            for vi, st in enumerate(sys_staves):
                g_in = [g for g in glyphs if st[1] - 12 <= g.y <= st[0] + 30]
                notes, _ = extract_notes(g_in, [st], {st: clefs[st]}, sys_bars)
                for n in notes:
                    assign_voice(bars_all, n, names[vi])
        # 코드/가사: 텍스트 레이어 (Task 3 함수 사용, 스태프 위 y = 코드, 아래 y = 가사)
        ...
    return bars_all
```

> 위 스케치의 `...` 부분과 `assign_voice`, `hlines_x` 등은 Task 1-3의 실제 함수 시그니처에 맞춰 완성한다.
> 페이지별 시스템 수(3스태프 묶음), 마디 번호는 페이지 순서대로 연속 부여(1페이지=1-12마디부터)하며,
> `print`로 페이지별 `[시스템 수, 마디 수, 노트 수]`를 리포트한다.

- [ ] **Step 2: 1차 실행 — 구조 진단**

Run: `.venv/bin/python scripts/extract_kst_pdf.py komm-susser-tod.pdf --diagnose`
Expected: 페이지별 스태프/마디/노트 수 리포트. **확인 기준: 총 마디 ≈ 72 (±2), 3스태프 시스템이 페이지당 4-5개, melody 노트는 마디 9 이후에만 존재(1-8은 ∑ 쉼표).** 수치가 크게 벗어나면 `group_staves`/`find_bars` 파라미터(tol, 폭 임계)를 PDF 실측값에 맞게 조정한다 — 이 스텝은 소거법 반복이 정상이다.

- [ ] **Step 3: 검증 리포트 + JSON 생성**

`main()`에 포함: (a) 멜로디 노트의 코드톤/스케일톤 정합율 계산 (B♭장조 스케일 + 각 마디 코드 구성음), (b) 마디별 노트 수 히스토그램, (c) 최종 JSON 저장.

```python
def main():
    ap = argparse.ArgumentParser()
    ap.add_argument('pdf'); ap.add_argument('--diagnose', action='store_true')
    ap.add_argument('--midi', help='music21로 MIDI 출력')
    a = ap.parse_args()
    data = parse_all(a.pdf)
    report = validate(data)          # 정합율/히스토그램 문자열
    print(report)
    open('scripts/kst_report.txt', 'w').write(report)
    json.dump(data, open('scripts/kst_data.json', 'w'), ensure_ascii=False)
    if a.midi: export_midi(data, a.midi)
```

**수용 기준 (리포트):** 코드톤 정합율 ≥ 85% (멜로디 통과음 허용), 빈 마디(노트 0개) ≤ 3개, melody 총 노트 300-700개 범위.
정합율이 낮으면: (1) 임시표 결합 로그 확인, (2) `y_to_steps` 반올림 오차(스텝 간격 실측) 확인, (3) 위반 노트 상위 20개를 마디/코드와 함께 출력해 원곡 멜로디와 대조 후 보정.

- [ ] **Step 4: MIDI 청취 검증 (사용자 확인)**

Run: `.venv/bin/python scripts/extract_kst_pdf.py komm-susser-tod.pdf --midi /tmp/kst_check.mid`

사용자가 `/tmp/kst_check.mid`를 재생(QuickTime/브라우저)해 원곡 멜로디와 대조하도록 안내한다. 특히 확인 포인트:
- 마디 13 "I know I know I've let you down" 프레이즈가 원곡과 동일한 윤곽인지
- 마디 34-43 코러스 "It all returns to nothing..." 상승-하강 윤곽이 맞는지
틀린 구간을 사용자가 보고하면 해당 마디의 스태프 배정/온셋을 디버그 출력으로 추적해 수정한다.

- [ ] **Step 5: 커밋**

```bash
git add scripts/extract_kst_pdf.py scripts/kst_data.json scripts/kst_report.txt
git commit -m "feat: extract komm susser tod notes/chords/lyrics from pdf into kst_data.json"
```

---

### Task 5: kst_data.json 무결성 테스트 (node --test)

**Files:**
- Create: `test/kst_data.test.mjs`

**Interfaces:**
- Consumes: `scripts/kst_data.json`
- Produces: repo 표준 `npm test`(`node --test test/*.test.mjs`)에 합류하는 테스트

- [ ] **Step 1: 테스트 작성**

```js
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const DATA = JSON.parse(readFileSync(new URL('../scripts/kst_data.json', import.meta.url)));

test('meta: tempo and key', () => {
  assert.equal(DATA.meta.bpm, 76);
  assert.equal(DATA.meta.key, 'Bb');
  assert.equal(DATA.meta.beatsPerBar, 4);
});

test('bars: 70~74 bars, all have chords and voices', () => {
  assert.ok(DATA.bars.length >= 70 && DATA.bars.length <= 74, `bars=${DATA.bars.length}`);
  for (const b of DATA.bars) {
    assert.ok(b.chords.length >= 1, `bar ${b.bar} chords empty`);
    for (const v of ['melody', 'pianoRH', 'pianoLH']) {
      assert.ok(Array.isArray(b.voices[v]), `bar ${b.bar} missing ${v}`);
      for (const n of b.voices[v]) {
        assert.equal(n.length, 3);
        assert.ok(n[0] >= 0 && n[0] <= 4, `onset ${n[0]}`);
        assert.ok(n[1] >= 0.25 && n[1] <= 4, `dur ${n[1]}`);
        assert.ok(n[2] >= 21 && n[2] <= 108, `midi ${n[2]}`);
      }
    }
  }
});

test('melody enters at bar 9 (intro is instrumental)', () => {
  const b9 = DATA.bars.find(b => b.bar === 9);
  assert.ok(b9 && b9.voices.melody.length > 0, 'melody should start at bar 9');
  const b1 = DATA.bars.find(b => b.bar === 1);
  assert.equal(b1.voices.melody.length, 0);
});

test('sections: linearized play order within 1..72, includes coda', () => {
  const names = DATA.sections.map(s => s.name);
  assert.ok(names.includes('coda'));
  const flat = DATA.sections.flatMap(s => s.bars).flat();
  for (const b of flat) assert.ok(b >= 1 && b <= DATA.bars.length);
});

test('lyrics present in verse and chorus', () => {
  const withLyrics = DATA.bars.filter(b => b.lyrics && b.lyrics.length > 0);
  assert.ok(withLyrics.length >= 20, `lyric bars=${withLyrics.length}`);
  const some = withLyrics[0].lyrics[0].text;
  assert.equal(typeof some, 'string');
});
```

- [ ] **Step 2: 테스트 실행**

Run: `node --test test/kst_data.test.mjs`
Expected: PASS (5 tests). 실패 시 Task 4의 JSON 생성 로직을 해당 어설션에 맞게 수정한다 (스키마가 계약).

- [ ] **Step 3: 전체 테스트 + 커밋**

```bash
node --test test/*.test.mjs
git add test/kst_data.test.mjs
git commit -m "test: kst_data.json integrity tests"
```

---

### Task 6: HTML 뼈대 + 오디오 엔진 (스케줄러 + smplr 보이스 + 신스 드럼/베이스)

**Files:**
- Create: `Komm_Susser_Tod_DJMAX.html`

**Interfaces:**
- Consumes: `scripts/kst_data.json` (임베딩)
- Produces: `ensureAudio()`, `buildTimeline()`, `scheduleEvent(ev)`, `playKst()`, `stopKst()`, `DATA`, `TIMELINE`, `TOTAL` — Task 7/8/9가 소비. smplr 로딩/리버브/컴프레서 체인은 `Beethoven_Virus_Visualization.html:195-260` 패턴을 따른다.

- [ ] **Step 1: HTML 뼈대 + 데이터 임베딩 + 타임라인 빌드**

데이터 자리 표시자를 마커로 두고 JSON을 주입한다:

```html
<!DOCTYPE html><html lang="ko"><head><meta charset="utf-8">
<title>Komm, süsser Tod — DJMAX Style</title>
<style>/* Task 8에서 채움 */ body{margin:0;background:#000;color:#f55;
  font-family:'SF Mono',Menlo,monospace;overflow:hidden}
  #ui{position:fixed;top:8px;left:12px;z-index:9}
  button,select,input{background:#200;border:1px solid #611;color:#faa;margin-right:6px}
</style></head><body>
<canvas id="cv"></canvas>
<div id="ui">
  <button id="btnPlay">재생</button><button id="btnStop">정지</button>
  <select id="secJump"></select>
  <input id="vol" type="range" min="0" max="100" value="80">
  <label><input id="lanes" type="checkbox" checked>노트레인</label>
  <span id="load"></span>
</div>
<script>
/*__KST_DATA__*/ null /*__KST_DATA_END__*/
const DATA = window.__KST_DATA_PLACEHOLDER__;
</script>
<script> /* 오디오 엔진 — Step 2 */ </script>
<script> /* 비주얼 — Task 8 */ </script>
</body></html>
```

JSON 주입 명령 (매 태스크 재사용):

```bash
python3 - <<'EOF'
import re
data = open('scripts/kst_data.json').read()
html = open('Komm_Susser_Tod_DJMAX.html').read()
html = re.sub(r'/\*__KST_DATA__\*/.*?/\*__KST_DATA_END__\*/',
              '/*__KST_DATA__*/' + data + '/*__KST_DATA_END__*/', html, flags=re.S)
html = html.replace('window.__KST_DATA_PLACEHOLDER__', '__KST_EMBED__')
open('Komm_Susser_Tod_DJMAX.html','w').write(html)
EOF
```

> 주의: 첫 주입 후에는 `__KST_EMBED__` 상수를 직접 사용하므로 재주입 시 `/*__KST_DATA__*/.../*__KST_DATA_END__*/` 마커만 교체하면 된다. 스텝 실행 후 `node --check`로 확인.

타임라인 빌드:

```js
const BPM = DATA.meta.bpm, BAR = 4 * 60 / BPM;      // 3.1579s
let TIMELINE = [], TOTAL = 0, SECTIONS = [];
function buildTimeline(){
  TIMELINE = []; SECTIONS = []; let t = 0;
  for (const seg of DATA.sections){
    SECTIONS.push({name: seg.name, t0: t});
    for (const [b0, b1] of seg.bars)
      for (let b = b0; b <= b1; b++, t += BAR)
        emitBar(DATA.bars[b - 1], t, seg.name);
  }
  TOTAL = t;
  TIMELINE.sort((a, b) => a.t - b.t);
}
function emitBar(bar, t, segName){
  for (const [st, dur, midi] of bar.voices.melody)
    TIMELINE.push({t: t + st * (60/BPM), kind: 'note', voice: 'melody', midi, dur: dur * (60/BPM)});
  for (const [st, dur, midi] of bar.voices.pianoRH)
    TIMELINE.push({t: t + st * (60/BPM), kind: 'note', voice: 'pad', midi, dur: dur * (60/BPM)});
  for (const [st, dur, midi] of bar.voices.pianoLH)
    TIMELINE.push({t: t + st * (60/BPM), kind: 'note', voice: 'bass', midi, dur: dur * (60/BPM), chordOf: bar.chords});
  for (const c of bar.chords) TIMELINE.push({t: t + c.beat * (60/BPM), kind: 'chord', name: c.name, seg: segName});
  for (const l of bar.lyrics) TIMELINE.push({t: t + l.beat * (60/BPM), kind: 'lyric', text: l.text});
}
```

> 실제 베이스/드럼 이벤트는 Task 7에서 `SECTION_CFG`/`DRUM_PATTERNS`로 이 타임라인을 확장한다 (`kind:'bass'/'drum'` 추가). 이 태스크에서는 샘플 노트 재생까지 동작하면 된다.

- [ ] **Step 2: 오디오 엔진 — smplr 보이스 + 신스 드럼/베이스**

```js
let AC=null, master=null, comp=null, reverbSend=null, smplr=null;
let instruments=null, audioReady=false, audioUnavailable=false;
const VOICE_AUDIO = {
  melody: { presets:['string_ensemble_1','string_ensemble_2'], gain:0.40, pan:0 },
  pad:    { presets:['string_ensemble_1'], gain:0.22, pan:-0.35 },
  choir:  { presets:['choir_aahs'], gain:0.20, pan:0.25 },
  brass:  { presets:['synth_brass_1'], gain:0.26, pan:0.35 },
  piano:  { presets:['acoustic_grand_piano'], gain:0.30, pan:0 },
};
function ensureAudio(){
  if(!AC){
    AC = new (window.AudioContext||window.webkitAudioContext)();
    master = AC.createGain(); master.gain.value = 0.0;
    comp = AC.createDynamicsCompressor();
    comp.threshold.value=-16; comp.knee.value=18; comp.ratio.value=4;
    comp.attack.value=0.004; comp.release.value=0.22;
    master.connect(comp); comp.connect(AC.destination);
    reverbSend = AC.createGain(); reverbSend.gain.value=1;
    const conv=AC.createConvolver(); conv.buffer=makeHallIR(AC,2.0);
    const wet=AC.createGain(); wet.gain.value=0.32;
    reverbSend.connect(conv); conv.connect(wet); wet.connect(master);
  }
  if(AC.state==='suspended') AC.resume();
  if(!audioReady && !audioUnavailable && !ensureAudio._p){
    ensureAudio._p=(async()=>{
      try{
        smplr = await import('https://cdn.jsdelivr.net/npm/smplr@1.0.0/+esm');
        instruments = {};
        for (const [key,cfg] of Object.entries(VOICE_AUDIO)){
          const vg=AC.createGain(); vg.gain.value=cfg.gain; vg.connect(master); vg.connect(reverbSend);
          instruments[key]=cfg.presets.map(p=>smplr.Soundfont(AC,{
            instrument:p, pan:cfg.pan, destination:vg}));
          await Promise.all(instruments[key].map(i=>i.ready));
        }
        audioReady=true;
      }catch(e){ console.warn('smplr 로드 실패 — 신스만 재생', e); audioUnavailable=true; }
      document.getElementById('load').textContent =
        audioUnavailable ? '(신스 모드)' : (audioReady ? '' : '로딩중…');
    })();
  }
  return AC;
}
function playNote(voice, midi, t, dur, vel=100){
  const inst = instruments && instruments[voice];
  if (inst) for (const i of inst) i.start({note:midi, velocity:vel, time:t, duration:Math.max(0.15,dur)});
}
/* ---- 신스: 베이스 / 브레이크비트 드럼 (오실레이터) ---- */
function synthBass(midi, t, dur, vel=0.5){
  const f=440*Math.pow(2,(midi-69)/12);
  const o=AC.createOscillator(), o2=AC.createOscillator(), g=AC.createGain(), lp=AC.createBiquadFilter();
  o.type='sawtooth'; o.frequency.value=f; o2.type='sine'; o2.frequency.value=f/2;
  lp.type='lowpass'; lp.frequency.setValueAtTime(700,t); lp.frequency.exponentialRampToValueAtTime(180,t+dur);
  g.gain.setValueAtTime(0,t); g.gain.linearRampToValueAtTime(vel,t+0.01);
  g.gain.setTargetAtTime(0.0001,t+dur*0.8,0.06);
  o.connect(lp); o2.connect(lp); lp.connect(g); g.connect(master);
  o.start(t); o2.start(t); o.stop(t+dur+0.2); o2.stop(t+dur+0.2);
}
let noiseBuf=null;
function noise(){ if(!noiseBuf){ noiseBuf=AC.createBuffer(1,AC.sampleRate*0.5,AC.sampleRate);
  const d=noiseBuf.getChannelData(0); for(let i=0;i<d.length;i++) d[i]=Math.random()*2-1; } return noiseBuf; }
function kick(t,vel=1){ const o=AC.createOscillator(),g=AC.createGain();
  o.frequency.setValueAtTime(150,t); o.frequency.exponentialRampToValueAtTime(45,t+0.09);
  g.gain.setValueAtTime(vel,t); g.gain.exponentialRampToValueAtTime(0.001,t+0.24);
  o.connect(g); g.connect(master); o.start(t); o.stop(t+0.26); }
function snare(t,vel=0.8){ const s=AC.createBufferSource(),g=AC.createGain(),f=AC.createBiquadFilter();
  s.buffer=noise(); f.type='highpass'; f.frequency.value=1800;
  g.gain.setValueAtTime(vel*0.6,t); g.gain.exponentialRampToValueAtTime(0.001,t+0.14);
  s.connect(f); f.connect(g); g.connect(master); s.start(t); s.stop(t+0.15);
  const o=AC.createOscillator(),og=AC.createGain(); o.frequency.value=190;
  og.gain.setValueAtTime(vel*0.4,t); og.gain.exponentialRampToValueAtTime(0.001,t+0.08);
  o.connect(og); og.connect(master); o.start(t); o.stop(t+0.1); }
function hat(t,open=false,vel=0.35){ const s=AC.createBufferSource(),g=AC.createGain(),f=AC.createBiquadFilter();
  s.buffer=noise(); f.type='highpass'; f.frequency.value=7000;
  const d=open?0.18:0.045;
  g.gain.setValueAtTime(vel,t); g.gain.exponentialRampToValueAtTime(0.001,t+d);
  s.connect(f); f.connect(g); g.connect(master); s.start(t); s.stop(t+d+0.02); }
```

- [ ] **Step 3: 스케줄러 + 재생/정지**

```js
let playing=false, playT0=0, posT=0, schedIdx=0, rafId=0, timerId=0;
function playKst(fromT=0){
  ensureAudio(); buildTimeline();
  posT=fromT; schedIdx=TIMELINE.findIndex(e=>e.t>=fromT); if(schedIdx<0) schedIdx=TIMELINE.length;
  playT0=AC.currentTime+0.08-fromT;
  master.gain.cancelScheduledValues(AC.currentTime);
  master.gain.setTargetAtTime(document.getElementById('vol').value/100, AC.currentTime, 0.05);
  playing=true;
  timerId=setInterval(()=>{ if(!playing) return;
    const horizon=AC.currentTime+0.18;
    while(schedIdx<TIMELINE.length && playT0+TIMELINE[schedIdx].t<horizon){
      const ev=TIMELINE[schedIdx++], t=playT0+ev.t;
      if (ev.kind==='note' && ev.voice!=='bass') playNote(ev.voice, ev.midi, t, ev.dur);
      else if (ev.kind==='chord') playChordAccent(ev, t);   // Task 7
      // bass/drum은 Task 7에서 확장
    }
  },30);
}
function stopKst(){ playing=false; clearInterval(timerId);
  master.gain.setTargetAtTime(0,AC.currentTime,0.05); }
```

> `playChordAccent`은 Task 7에서 브라스 스탭+십자 폭발 트리거로 구현한다. 이 태스크에서는 빈 함수로 두고 TODO 없이 `Task 7 참조` 주석만.

- [ ] **Step 4: 문법 검사 + 커밋**

```bash
# 인라인 스크립트 추출 후 문법 확인
python3 - <<'EOF'
import re
html=open('Komm_Susser_Tod_DJMAX.html').read()
for i,s in enumerate(re.findall(r'<script>(.*?)</script>', html, re.S)):
    open(f'/tmp/kst_inline_{i}.js','w').write(s)
EOF
node --check /tmp/kst_inline_1.js && node --check /tmp/kst_inline_2.js && echo "SYNTAX OK"
git add Komm_Susser_Tod_DJMAX.html
git commit -m "feat: kst djmax player skeleton with audio engine and scheduler"
```

---

### Task 7: 섹션별 편곡 매핑 + 마스터 체인 (브레이크비트/베이스/사이드체인)

**Files:**
- Modify: `Komm_Susser_Tod_DJMAX.html`

**Interfaces:**
- Consumes: Task 6의 `buildTimeline`, `emitBar`, `synthBass`, `kick/snare/hat`, `master`, `TIMELINE`
- Produces: `SECTION_CFG`, `DRUM_PATTERNS`, `bassPatternFor(chordName)`, `playChordAccent(ev, t)` (구현 완료), `duckPad(t)` — Task 8이 `playChordAccent`의 비주얼 플래그(`ev.vis='cross'`)를 소비

- [ ] **Step 1: 섹션 설정 + 드럼 패턴 상수**

```js
// spec 에너지 테이블: intro→chorus로 강해지고 coda에서 페이드
const SECTION_CFG = {
  intro:   { drums:null,     bass:'none',  arp:true,  energy:0.25 },
  verse2:  { drums:'verse',  bass:'long',  arp:false, energy:0.45 },
  end1:    { drums:'verse',  bass:'long',  arp:false, energy:0.45 },
  verse3:  { drums:'verse',  bass:'groove',arp:false, energy:0.5  },
  chorus:  { drums:'break',  bass:'gallop',arp:true,  energy:1.0, brass:true, choir:true },
  ds_pass: { drums:'break',  bass:'groove',arp:false, energy:0.85, choir:true },
  coda:    { drums:'fade',   bass:'long',  arp:true,  energy:0.5,  choir:true },
};
const S16 = 60/BPM/4;   // 16분음표 길이
const DRUM_PATTERNS = {
  verse: { kick:[0,2.5], snare:[1,3], hat:'8',  vel:0.7 },
  break: { kick:[0,0.75,2,2.5,3.5], snare:[1,3], hat:'16', ghost:[1.75,3.25], vel:1.0 },
  fade:  { kick:[0], snare:[3], hat:'8', vel:0.4 },
};
```

- [ ] **Step 2: emitBar 확장 — 베이스/드럼 이벤트 생성**

Task 6의 `emitBar(bar, t, segName)` 끝에 추가:

```js
  const cfg = SECTION_CFG[segName] || SECTION_CFG.verse2;
  const barIdx = bar.bar;
  // 베이스: 코드 루트 기반 패턴
  const rootMidi = chordRoot(bar.chords[0].name);           // 아래 Step 3
  if (cfg.bass !== 'none'){
    const patt = { long:[[0,2],[2,2]], groove:[[0,.5],[.5,.5],[1,.5],[1.5,.5],[2,1],[3,1]],
                   gallop:[[0,.25],[.25,.25],[.5,.5],[1.5,.5],[2,.25],[2.25,.25],[2.5,.5],[3.5,.5]] }[cfg.bass];
    for (const [b,d] of patt)
      TIMELINE.push({t:t+b*(60/BPM), kind:'note', voice:'synthbass', midi:rootMidi, dur:d*(60/BPM)});
  }
  // 드럼: 16스텝 패턴, 세그먼트 마지막 마디에 필인
  if (cfg.drums){
    const p = DRUM_PATTERNS[cfg.drums];
    const hits=[];
    for (const b of p.kick) hits.push(['kick',b]);
    for (const b of p.snare) hits.push(['snare',b]);
    if (p.ghost) for (const b of p.ghost) hits.push(['snare',b,0.25]);
    const hb = p.hat==='16' ? [0,.25,.5,.75,1,1.25,1.5,1.75,2,2.25,2.5,2.75,3,3.25,3.5,3.75]
                            : [0,.5,1,1.5,2,2.5,3,3.5];
    for (const b of hb) hits.push(['hat',b]);
    if (cfg.drums==='break' && barIdx%4===3)      // 아멘식 필인: 4마디마다 마지막 박 스네어 롤
      hits.push(['snare',3,0.6],['snare',3.25,0.5],['snare',3.5,0.7],['snare',3.75,0.9]);
    for (const [k,b,v] of hits)
      TIMELINE.push({t:t+b*(60/BPM), kind:'drum', drum:k, vel:(v||p.vel)});
    if (cfg.brass) for (const k of p.kick)        // 킥에 사이드체인 덕
      TIMELINE.push({t:t+k*(60/BPM), kind:'duck'});
  }
```

스케줄러(Task 6 Step 3)의 while 루프에 분기 추가:

```js
      else if (ev.kind==='drum'){
        if(ev.drum==='kick') kick(t, ev.vel); else if(ev.drum==='snare') snare(t, ev.vel); else hat(t, false, ev.vel);
      }
      else if (ev.kind==='note' && ev.voice==='synthbass') synthBass(ev.midi, t, ev.dur, 0.45);
      else if (ev.kind==='duck') duckPad(t);
```

- [ ] **Step 3: 코드 루트 파싱 + 브라스 스탭 + 덕**

```js
const NOTE_PC = {C:0,D:2,E:4,F:5,G:7,A:9,B:11};
function chordRoot(name){
  const m = /^([A-G])([b#]?)/.exec(name); if(!m) return 36;   // C2 fallback
  let pc = NOTE_PC[m[1]] + (m[2]==='b'?-1:m[2]==='#'?1:0);
  return 36 + pc;                                              // C2 옥타브 기준
}
function chordTones(name){   // 브라스 스탭용 3화음
  const root=chordRoot(name), q=name;
  const third = /m[^a]/.test(q)&&!/maj/.test(q) ? 3 : 4;
  const has7 = /7|9/.test(q);
  return [root+12, root+12+third, root+12+7, ...(has7?[root+12+10]:[])];
}
function playChordAccent(ev, t){
  const cfg = SECTION_CFG[ev.seg] || {};
  if (!cfg.brass) return;
  const tones = chordTones(ev.name);
  for (const m of tones) playNote('brass', m, t, 0.35, 90);
  if (cfg.choir) for (const m of tones.slice(0,3)) playNote('choir', m-12, t, BAR, 70);
  ev.vis = 'cross';                          // Task 8 비주얼 트리거
}
function duckPad(t){
  for (const k of ['pad','choir','arp']){ /* pad/choir 게인 노드가 있다면 */
    const g = voiceGains[k]; if(!g) continue;
    g.gain.cancelScheduledValues(t); g.gain.setValueAtTime(g.gain.value,t);
    g.gain.linearRampToValueAtTime(0.4, t+0.02);
    g.gain.linearRampToValueAtTime(1.0, t+0.22);
  }
}
```

> `voiceGains`를 만들려면 Task 6의 `ensureAudio()`에서 각 보이스 `vg`를 `voiceGains[key]=vg`로 저장하도록 한 줄 추가한다. `arp` 보이스(피아노 아르페지오)는 `intro`/`coda` 세그먼트에서 pianoLH 노트를 `piano` 프리셋으로 재생하는 것으로 충분 — `emitBar`에서 `cfg.arp && segName==='intro'`일 때 LH 노트의 voice를 `'piano'`로 바꾼다 (coda는 유지).

- [ ] **Step 4: 문법 검사 + 커밋**

```bash
python3 - <<'EOF'
import re
html=open('Komm_Susser_Tod_DJMAX.html').read()
for i,s in enumerate(re.findall(r'<script>(.*?)</script>', html, re.S)):
    open(f'/tmp/kst_inline_{i}.js','w').write(s)
EOF
node --check /tmp/kst_inline_1.js && node --check /tmp/kst_inline_2.js && echo "SYNTAX OK"
git add Komm_Susser_Tod_DJMAX.html
git commit -m "feat: kst section arrangement, breakbeat drums, synth bass and sidechain"
```

---

### Task 8: 제3의 충격 비주얼 (LCL 바다, 십자 폭발, 노트 하이라인, 글리치, HUD)

**Files:**
- Modify: `Komm_Susser_Tod_DJMAX.html` (canvas + render 루프)

**Interfaces:**
- Consumes: `TIMELINE`, `playing`, `posT`, `TOTAL`, `SECTIONS`, `playT0`, `ev.vis==='cross'` 플래그
- Produces: `draw(now)` — requestAnimationFrame 루프. `fx={cross:0, glitch:0}` 상태.

- [ ] **Step 1: 렌더 루프 + 배경 + LCL 바다**

```js
const cv=document.getElementById('cv'), ctx=cv.getContext('2d');
let W,H; function resize(){W=cv.width=innerWidth;H=cv.height=innerHeight} addEventListener('resize',resize); resize();
const fx={cross:0, glitch:0, lastSection:null};
function draw(){
  requestAnimationFrame(draw);
  const t = playing ? AC.currentTime - playT0 : posT;      // 곡 내 시간
  const sec = currentSection(t), cfg = SECTION_CFG[sec]||SECTION_CFG.verse2;
  if (sec!==fx.lastSection){ fx.glitch=1; fx.lastSection=sec; }
  // 글리치 셰이크
  ctx.save();
  if (fx.glitch>0){ fx.glitch*=0.88;
    ctx.translate((Math.random()-0.5)*10*fx.glitch, (Math.random()-0.5)*6*fx.glitch); }
  // 배경 그라데이션
  const bg=ctx.createLinearGradient(0,0,0,H);
  bg.addColorStop(0,'#0a0000'); bg.addColorStop(0.6,`rgb(${20+50*cfg.energy},0,0)`); bg.addColorStop(1,'#000');
  ctx.fillStyle=bg; ctx.fillRect(-20,-20,W+40,H+40);
  drawSea(t,cfg.energy);
  if(document.getElementById('lanes').checked) drawLanes(t);
  drawHUD(t,sec,cfg);
  if (fx.cross>0){ fx.cross*=0.90; drawCross(fx.cross); }
  ctx.restore();
}
function drawSea(t,e){
  for (let L=0; L<3; L++){
    ctx.beginPath();
    const base=H*(0.78+L*0.07), amp=6+e*34, sp=0.7+L*0.4;
    for (let x=0;x<=W;x+=8){
      const y=base+Math.sin(x*0.008+t*sp)+Math.sin(x*0.021-t*1.3)*0.5;
      x===0?ctx.moveTo(x,y):ctx.lineTo(x,y);
    }
    ctx.strokeStyle=`rgba(${180+L*25},20,30,${0.5-L*0.12})`;
    ctx.lineWidth=2+L*2; ctx.stroke();
    ctx.lineTo(W,H); ctx.lineTo(0,H); ctx.closePath();
    ctx.fillStyle=`rgba(90,0,10,${0.28-L*0.07})`; ctx.fill();
  }
}
```

- [ ] **Step 2: 노트 하이라인 + 십자 폭발 + HUD**

```js
const LANE_VOICES=[['melody','#ff4444'],['synthbass','#ff8800'],['drum','#ffd0d0']];
function drawLanes(t){
  const lh=H*0.5, laneH=lh/3, hit=W*0.72;
  ctx.strokeStyle='rgba(255,60,60,0.25)'; ctx.strokeRect(0,0,W,lh);
  for(const [name,col] of LANE_VOICES){
    for (const ev of TIMELINE){
      if (ev.kind!=='note'||ev.voice!==name) continue;
      const dt=ev.t-t; if(dt<-0.3||dt>2.2) continue;
      const x=hit-dt/2.2*hit;
      const y=laneH*LANE_VOICES.findIndex(v=>v[0]===name)+laneH/2;
      ctx.fillStyle=col; ctx.globalAlpha=Math.abs(dt)<0.05?1:0.75;
      ctx.fillRect(x-3, y-6, 6, 12); ctx.globalAlpha=1;
 neighbourhood      if(Math.abs(dt)<0.06){ ctx.beginPath(); ctx.arc(x,y,14,0,7);
        ctx.strokeStyle=col; ctx.stroke(); }
    }
  }
  ctx.fillStyle='rgba(255,80,80,0.8)'; ctx.fillRect(hit,0,2,lh);
}
function drawCross(a){
  ctx.save(); ctx.globalAlpha=a; ctx.fillStyle='#ff1a1a';
  ctx.shadowColor='#ff1a1a'; ctx.shadowBlur=60;
  ctx.fillRect(W/2-30, H*0.12, 60, H*0.76);
  ctx.fillRect(W*0.2, H*0.42, W*0.6, H*0.16);
  ctx.restore();
}
function drawHUD(t,sec,cfg){
  ctx.fillStyle='#ff6655'; ctx.font='13px Menlo';
  ctx.fillText(`SECTION ${sec.toUpperCase()}  |  energy ${cfg.energy}`, 14, 34);
  const p=Math.min(t/TOTAL,1);
  ctx.fillStyle='#300'; ctx.fillRect(14,44,W-28,4);
  ctx.fillStyle='#f44'; ctx.fillRect(14,44,(W-28)*p,4);
  const ly=[...TIMELINE].reverse().find(e=>e.kind==='lyric'&&e.t<=t&&e.t>t-3);
  if(ly){ ctx.font='16px Menlo'; ctx.fillStyle='rgba(255,200,200,0.9)';
    ctx.textAlign='center'; ctx.fillText(ly.text, W/2, H-24); ctx.textAlign='left'; }
}
function currentSection(t){ let s=SECTIONS[0].name;
  for (const x of SECTIONS) if (t>=x.t0) s=x.name; return s; }
// cross 트리거: 스케줄러에서 ev.vis==='cross' 지나간 뒤 감지
setInterval(()=>{ if(!playing) return;
  const horizon=AC.currentTime-playT0+0.05;
  for (const ev of TIMELINE) if (ev.vis==='cross' && !ev._fx && ev.t<horizon){ ev._fx=1; fx.cross=1; }
},50);
draw();   // 루프 시작
```

> 주의: 위 스케치의 `neighbourhood` 토큰은 오타 제거 대상 — 구현 시 없는 코드로 작성한다.
> `TIMELINE` 전체 순회는 노트 수 천 단위 수준이라 프레임당 비용이 크다. 구현 시 `TIMELINE`을
> `t` 기준 정렬 상태로 유지하고 이진 탐색(`lowerBound(t-0.3)`)부터 순회해 창 내 이벤트만 그린다.

- [ ] **Step 3: 문법 검사 + 커밋**

```bash
python3 - <<'EOF'
import re
html=open('Komm_Susser_Tod_DJMAX.html').read()
for i,s in enumerate(re.findall(r'<script>(.*?)</script>', html, re.S)):
    open(f'/tmp/kst_inline_{i}.js','w').write(s)
EOF
node --check /tmp/kst_inline_2.js && echo "SYNTAX OK"
git add Komm_Susser_Tod_DJMAX.html
git commit -m "feat: kst third-impact visuals — red sea, cross flash, note lanes, glitch, HUD"
```

---

### Task 9: 컨트롤 + 오류 처리 + 최종 검증

**Files:**
- Modify: `Komm_Susser_Tod_DJMAX.html`

**Interfaces:**
- Consumes: `playKst(fromT)`, `stopKst()`, `SECTIONS`, `master`
- Produces: 완성된 최종 HTML

- [ ] **Step 1: 컨트롤 배선**

```js
const btnPlay=document.getElementById('btnPlay'), btnStop=document.getElementById('btnStop');
btnPlay.onclick=()=>{ if(playing){ stopKst(); btnPlay.textContent='재생'; }
  else { playKst(posT); btnPlay.textContent='일시정지'; } };
btnStop.onclick=()=>{ stopKst(); posT=0; btnPlay.textContent='재생'; };
const sel=document.getElementById('secJump');
for (const s of SECTIONS){ const o=document.createElement('option');
  o.value=s.t0; o.textContent=s.name; sel.appendChild(o); }
sel.onchange=()=>{ stopKst(); posT=+sel.value; playKst(posT); btnPlay.textContent='일시정지'; };
document.getElementById('vol').oninput=e=>{
  if(master) master.gain.setTargetAtTime(e.target.value/100*(playing?1:0), AC.currentTime, 0.03); };
// 자동재생 정책: 첫 제스처에서 resume
addEventListener('pointerdown',()=>{ if(AC&&AC.state==='suspended')AC.resume(); },{passive:true});
```

- [ ] **Step 2: 부팅 무결성 체크 + 로딩 표시**

```js
(function boot(){
  if (!DATA || !DATA.bars || !DATA.bars.length){ console.warn('KST 데이터 없음 — 재생 불가'); return; }
  buildTimeline();
  const totalNotes=DATA.bars.reduce((s,b)=>s+b.voices.melody.length+b.voices.pianoRH.length+b.voices.pianoLH.length,0);
  console.info(`KST loaded: ${DATA.bars.length} bars, ${totalNotes} notes, ${(TOTAL/60).toFixed(1)} min`);
})();
```

- [ ] **Step 3: 최종 검증**

```bash
# 1) 문법
python3 - <<'EOF'
import re
html=open('Komm_Susser_Tod_DJMAX.html').read()
scripts=re.findall(r'<script>(.*?)</script>', html, re.S)
for i,s in enumerate(scripts): open(f'/tmp/kst_final_{i}.js','w').write(s)
print('scripts:', len(scripts))
EOF
node --check /tmp/kst_final_1.js && node --check /tmp/kst_final_2.js && echo "SYNTAX OK"
# 2) 데이터 임베딩 확인
grep -c "__KST_DATA__" Komm_Susser_Tod_DJMAX.html
grep -o '"bpm": *76' Komm_Susser_Tod_DJMAX.html | head -1
# 3) 전체 테스트 스위트
node --test test/*.test.mjs
```

Expected: SYNTAX OK, `__KST_DATA__` 마커 존재, bpm 76 임베딩 확인, 전체 테스트 PASS.

- [ ] **Step 4: 브라우저 검증 안내 (사용자 수동)**

사용자에게 안내: `Komm_Susser_Tod_DJMAX.html`을 브라우저로 열고 (1) 재생 버튼 → 스트링 인트로 → 벌스 드럼 진입 → 코러스 풀 브레이크비트 + 십자 폭발 확인, (2) 섹션 점프 동작, (3) 볼륨/노트레인 토글 확인. Chrome DevTools 규칙에 따라 브라우저 조작은 사용자 주도로 진행.

- [ ] **Step 5: 커밋**

```bash
git add Komm_Susser_Tod_DJMAX.html
git commit -m "feat: kst djmax player controls, boot checks and final verification"
```

---

## Self-Review

**1. Spec coverage:**
- PDF 직접 분석(글리프 좌표→피치): Task 1-2 ✓
- 코드/가사/구조 추출, D.S. 선형화: Task 3-4 ✓
- 검증 안전망(코드톤 체크, MIDI 청취): Task 4 Step 3-4 ✓
- kst_data.json 스키마: Task 4 + Task 5 테스트로 계약 고정 ✓
- smplr 보이스(스트링 레이어/코러스/브라스/피아노) + 오실레이터 베이스/드럼: Task 6 ✓
- 섹션별 에너지 테이블(intro 0.25 → chorus 1.0 → coda 0.5), 사이드체인, 컴프레서: Task 6-7 ✓
- 제3의 충격 비주얼(LCL/십자/글리치/노트레인/HUD): Task 8 ✓
- 컨트롤(재생/정지/섹션점프/볼륨/레인 토글), 자동재생 정책, CDN 실패 폴백: Task 6 Step 2(catch) + Task 9 ✓
- node --test 무결성: Task 5 ✓ / 범위 제외(보컬 신스, MP3 렌더, 게임 판정, Audiveris) — 계획에 없음 ✓

**2. Placeholder scan:** Task 4 Step 1의 `...`는 "Task 1-3 함수로 완성" 지시가 명시된 조립 브리지이고 수용 기준이 숫자로 고정되어 있다. Task 8의 오타 토큰은 제거 지시 명시. 그 외 TODO/TBD 없음.

**3. Type consistency:** `[start,dur,midi]` 3원소 배열, `ev.kind ∈ {note,chord,lyric,drum,duck}`, `voice ∈ {melody,pad,choir,brass,piano,synthbass}`, `SECTION_CFG` 키 = `build_sections()` 이름(intro/verse2/end1/verse3/chorus/ds_pass/coda) 일치. `SECTION_CFG.verse1` 부재에 유의 — Task 3의 섹션명 기준으로 통일함 (spec 표의 verse1≈intro 이후 9-18 구간은 `intro` 세그먼트가 1-12로 흡수, `verse2`가 13-30 흡수).
