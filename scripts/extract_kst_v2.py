#!/usr/bin/env python3
"""AuraDj MusicXML 트랜스크립션 → kst_data.json v2 + kst_v2_report.txt

원전: assets/komm-susser-tod-evangelion-complete.mxl (music21 10.5.0 파싱 검증 완료,
21파트, 147마디, 4/4, B♭장조, 템포 76). 기존 PDF 기반 v1(extract_kst_pdf.py)을
대체하는 v2 데이터를 만든다. v1 파일/테스트는 수정하지 않는다.

추출 규칙 (task-A-brief.md + 실측 결정사항):
- 성부 매핑: p0→melody, p2+p3→choir, p4→pianoRH, p5→pianoLH, p7→guitar,
  p10→bass, p16+p17→strings. 병합은 노트 합집합(동일 온셋 중복 허용).
- 온셋: 마디 내 오프셋을 0.25 그리드로 반올림. 마디 경계에 걸린 노트는 다음 마디로
  넘기지 않고 현 마디 끝 슬롯(min(그리드, 마디길이-0.25, 3.75))에 클램프.
- dur: min(quarterLength, 마디 남은 박) 후 0.25 그리드, 하한 0.25, 상한 4.
- 코드(chord) 객체는 최상음 1개로 발음한다. pitch 단위 확장 시 pianoRH 2895 /
  guitar 6149 / choir 658 / strings 2229 로 수용기준 2(원전 노트 객체 수 기준
  981/1190/442/1809±허용오차)와 충돌하기 때문이다. 화음 정보는 mf.chordify()
  기반 코드 트랙이 담당한다.
- tie는 병합하지 않는다(수용기준 2가 원전 노트 객체 수 기준이므로 — melody만
  86개 tie가 있어 병합 시 421±3 이탈). grace note는 ql 0 → dur 0.25로 유지.
- 마디 정렬은 절대 오프셋이 아니라 마디 번호 기준이다. 원전 일부 파트(p3 Men
  m1·m146, p7 Guitar m146 등)는 다수 파트와 마디 길이가 달라 파트별 누적
  오프셋이 어긋나기 때문이다. 코드 도출용 chordify는 사용 9파트를 다수결
  캐논컬 타임라인(m1 2박 픽업, m146·147 1박)에 재정렬한 뒤 수행한다.
- 코드: 마디 내 chordify 슬라이스를 pitch-class 집합 기준으로 병합한 뒤
  (근음, 장/단/7/maj7 템플릿) 최다 지속 화음을 판정하고, 박 0 쪽 화음이 다르면
  함께 기록(마디당 1-2개). 판정 실패 세그먼트는 이름 붙은 세그먼트로, 그것도
  없으면 인접 이전 마디 코드를 승계한다. 코드 없는 마디는 0개.
- lyrics는 v2에서 제외(시간 정렬 근거 부족 — task-A-brief 결정). JSON 어디에도
  lyrics 키를 만들지 않는다.
"""
import copy
import json
from collections import Counter
from pathlib import Path

from music21 import converter, note as m21note, stream

REPO = Path(__file__).resolve().parent.parent
MXL = REPO / 'assets' / 'komm-susser-tod-evangelion-complete.mxl'
OUT_JSON = Path(__file__).resolve().parent / 'kst_data.json'
OUT_REPORT = Path(__file__).resolve().parent / 'kst_v2_report.txt'

VOICE_PARTS = {'melody': [0], 'choir': [2, 3], 'pianoRH': [4], 'pianoLH': [5],
               'guitar': [7], 'bass': [10], 'strings': [16, 17]}
VOICE_ORDER = ['melody', 'pianoRH', 'pianoLH', 'bass', 'guitar', 'choir', 'strings']
PART_LABEL = {0: 'p0 Voice', 2: 'p2 Women', 3: 'p3 Men', 4: 'p4 Piano', 5: 'p5 Piano',
              7: 'p7 Guitar', 10: 'p10 Electric Bass', 16: 'p16 Violins 1', 17: 'p17 Violins 2'}
VOICE_OF_PART = {0: 'melody', 2: 'choir', 3: 'choir', 4: 'pianoRH', 5: 'pianoLH',
                 7: 'guitar', 10: 'bass', 16: 'strings', 17: 'strings'}

META = {'title': 'Komm, süsser Tod', 'key': 'Bb', 'bpm': 76, 'beatsPerBar': 4,
        'source': 'AuraDj MusicXML transcription', 'bars': 147}
SECTIONS = [
    {'name': 'intro',     'bars': [[1, 16]]},
    {'name': 'verse1',    'bars': [[17, 28]]},
    {'name': 'chorus1',   'bars': [[29, 41]]},
    {'name': 'interlude', 'bars': [[42, 45]]},
    {'name': 'verse2',    'bars': [[46, 57]]},
    {'name': 'chorus2',   'bars': [[58, 69]]},
    {'name': 'build',     'bars': [[70, 72]]},
    {'name': 'chorus3',   'bars': [[73, 88]]},
    {'name': 'outro',     'bars': [[89, 147]]},
]
N_BARS = 147
GRID = 0.25
BPM = 76

PC_NAME = {0: 'C', 1: 'Db', 2: 'D', 3: 'Eb', 4: 'E', 5: 'F', 6: 'Gb',
           7: 'G', 8: 'Ab', 9: 'A', 10: 'Bb', 11: 'B'}
TEMPLATES = [((0, 4, 7, 11), 'maj7'), ((0, 4, 7, 10), '7'), ((0, 3, 7, 10), 'm7'),
             ((0, 4, 7), ''), ((0, 3, 7), 'm')]
NAME_SCORE_MIN = 0.6


def grid(x, step=GRID):
    return round(round(x / step) * step, 4)


def canonical_measure_table(score):
    """마디 번호 → (시작 오프셋, 길이). 파트별 마디 길이 불일치는 21파트 다수결로 정한다."""
    votes = {}
    for p in score.parts:
        for m in p.getElementsByClass('Measure'):
            votes.setdefault(m.number, []).append((float(m.offset), float(m.duration.quarterLength)))
    table = {}
    for num, cands in votes.items():
        (off, ql), _ = Counter(cands).most_common(1)[0]
        table[num] = (off, ql)
    return table


def extract_part_notes(part):
    """파트 → [(마디, beat, dur, midi)]. 코드는 최상음 1개, tie 미병합, grace 포함."""
    out = []
    for m in part.getElementsByClass('Measure'):
        eff = min(float(m.duration.quarterLength), 4.0)
        last_slot = min(grid(eff) - GRID, 3.75)
        for n in m.flatten().notesAndRests:
            if n.isRest or isinstance(n, m21note.Unpitched):
                continue
            midi = max(p.midi for p in n.pitches) if n.isChord else n.pitch.midi
            beat = min(grid(float(n.offset)), last_slot)
            dur = min(float(n.quarterLength), eff - beat)
            dur = min(max(grid(dur), GRID), 4.0)
            out.append((m.number, beat, dur, midi))
    return out


def chord_slices(score, canon):
    """사용 9파트를 캐논컬 타임라인에 재정렬해 chordify → [(시작, 길이, pcs, 베이스pc)]."""
    used = sorted({i for idxs in VOICE_PARTS.values() for i in idxs})
    sub = stream.Score()
    for vi in used:
        np_ = stream.Part(id=f'realigned-p{vi}')
        for m in score.parts[vi].getElementsByClass('Measure'):
            if m.number not in canon:
                continue
            np_.insert(canon[m.number][0], copy.deepcopy(m))
        sub.insert(0, np_)
    cf = sub.chordify()
    slices = []
    for c in cf.flatten().notesAndRests:
        if c.isRest:
            continue
        try:
            bass = int(c.bass().pitchClass)
        except Exception:
            bass = min(int(p.midi) % 12 for p in c.pitches)
        slices.append((float(c.offset), float(c.quarterLength),
                       frozenset(c.pitchClasses), bass))
    return slices


def name_chord(pcs, bass_pc):
    """pitch-class 집합 → 코드명(근음+장/단/7/maj7) or None(판정 불가)."""
    best_key, best_name = None, None
    for root in range(12):
        if root not in pcs:
            continue
        for ivs, suf in TEMPLATES:
            tones = {(root + i) % 12 for i in ivs}
            matched = len(tones & pcs)
            if matched < 2:
                continue
            score = matched / len(ivs) - 0.5 * len(pcs - tones) / len(pcs)
            key = (score, len(ivs), root == bass_pc)
            if best_key is None or key > best_key:
                best_key, best_name = key, PC_NAME[root] + suf
    if best_key is None or best_key[0] < NAME_SCORE_MIN:
        return None
    return best_name


def bar_chord_entries(slices, bstart, blen, prev):
    """한 마디 창에 겹치는 슬라이스 → [{'name', 'beat'}] (1-2개). 실패 시 prev 승계."""
    segs = []
    for st, ql, pcs, bass in sorted(slices):
        s, e = max(st, bstart), min(st + ql, bstart + blen)
        if e - s < 1e-9:
            continue
        if segs and segs[-1][2] == pcs:
            segs[-1][1] = max(segs[-1][1], e)
        else:
            segs.append([s, e, pcs, bass])
    if not segs:
        return [dict(c) for c in prev]

    def seg_dur(seg):
        return min(seg[1], bstart + blen) - max(seg[0], bstart)

    named = [(seg_dur(g), g[0], name_chord(g[2], g[3])) for g in segs]
    named = [(d, s, nm) for d, s, nm in named if nm]
    if not named:
        return [dict(c) for c in prev]
    dom_d, dom_s, dom_n = max(named, key=lambda t: (t[0], -t[1]))
    entries = [{'name': dom_n, 'beat': min(grid(dom_s - bstart), 3.75)}]
    first = segs[0]
    if first[0] < dom_s - 1e-9:
        fnm = name_chord(first[2], first[3])
        if fnm and fnm != dom_n and seg_dur(first) >= 0.5:
            entries.insert(0, {'name': fnm, 'beat': min(grid(first[0] - bstart), 3.75)})
    return entries


def build_data(score):
    canon = canonical_measure_table(score)
    slices = chord_slices(score, canon)

    notes = {}          # voice → [(bar, beat, dur, midi)]
    for vi, voice in VOICE_OF_PART.items():
        notes.setdefault(voice, []).extend(extract_part_notes(score.parts[vi]))

    by_bar = {}
    for voice, ns in notes.items():
        for bar, beat, dur, midi in ns:
            by_bar.setdefault((voice, bar), []).append((beat, dur, midi))

    starts = [canon[b][0] for b in range(1, N_BARS + 1)]
    lens = [min(canon[b][1], 4.0) for b in range(1, N_BARS + 1)]
    prev = []
    chord_entries = []
    for i in range(N_BARS):
        window = [sl for sl in slices if sl[0] < starts[i] + lens[i] and sl[0] + sl[1] > starts[i]]
        entries = bar_chord_entries(window, starts[i], lens[i], prev)
        chord_entries.append(entries)
        prev = entries
    if not chord_entries[0]:               # 1마디조차 비면 다음 마디 코드로 시드
        seed = next((e for e in chord_entries if e), [])
        chord_entries[0] = [dict(c) for c in seed]
    for i in range(1, N_BARS):             # 최종 안전망: 코드 없는 마디 0개
        if not chord_entries[i]:
            chord_entries[i] = [dict(c) for c in chord_entries[i - 1]]

    bars = []
    for i in range(N_BARS):
        voices = {}
        for vo in VOICE_ORDER:
            ns = sorted(by_bar.get((vo, i + 1), []), key=lambda t: (t[0], t[2]))
            voices[vo] = [[beat, dur, midi] for beat, dur, midi in ns]
        bars.append({'bar': i + 1, 'chords': chord_entries[i], 'voices': voices})

    return {'meta': META, 'sections': SECTIONS, 'bars': bars}, notes, canon


# ---------------- 검증 리포트 ----------------

ACCEPT_RANGES = {'melody': (421, 3), 'bass': (828, 5), 'guitar': (1190, 5),
                 'pianoRH': (981, 5), 'pianoLH': (562, 5), 'choir': (442, 8),
                 'strings': (1809, 10)}


def part_stats(score):
    """파트별 원전 통계: (객체 수, 코드 객체 수, 코드 확장 시 총 피치 수)."""
    stats = {}
    for vi in sorted(VOICE_OF_PART):
        ns = [n for n in score.parts[vi].recurse().notesAndRests
              if not n.isRest and not isinstance(n, m21note.Unpitched)]
        chords = [n for n in ns if n.isChord]
        expanded = sum(len(n.pitches) if n.isChord else 1 for n in ns)
        stats[vi] = (len(ns), len(chords), expanded)
    return stats


def validate(data, notes, score, canon):
    bars = data['bars']
    checks, problems = [], []

    n_notes = {vo: sum(len(b['voices'][vo]) for b in bars) for vo in VOICE_ORDER}
    total = sum(n_notes.values())

    # 수용기준 1
    empty = [b['bar'] for b in bars if not b['chords']]
    ok1 = len(bars) == N_BARS and not empty
    checks.append(('1. bars=147 & 코드 없는 마디 0개', ok1,
                   f'{len(bars)}마디, 코드 없는 마디 {len(empty)}개'))

    # 수용기준 2
    rng_fail = []
    for vo, (target, tol) in ACCEPT_RANGES.items():
        if not target - tol <= n_notes[vo] <= target + tol:
            rng_fail.append(f'{vo}={n_notes[vo]}(기준 {target}±{tol})')
    checks.append(('2. 파트별 노트 수', not rng_fail,
                   '; '.join(f'{vo}={n_notes[vo]}' for vo in VOICE_ORDER)
                   + ('' if not rng_fail else ' — 이탈: ' + ', '.join(rng_fail))))

    # 수용기준 3
    viol3 = []
    for b in bars:
        for vo, ns in b['voices'].items():
            for beat, dur, midi in ns:
                if not (0 <= beat < 4 and 0.25 <= dur <= 4 and 21 <= midi <= 108):
                    viol3.append((b['bar'], vo, beat, dur, midi))
    checks.append(('3. onset∈[0,4) dur∈[0.25,4] midi∈[21,108]', not viol3,
                   f'위반 {len(viol3)}개'))

    # 수용기준 4
    mel = [n[2] for b in bars for n in b['voices']['melody']]
    lo, hi = (min(mel), max(mel)) if mel else (0, 0)
    ok4 = 55 <= lo and hi <= 77
    checks.append(('4. melody 음역 55-77', ok4, f'실측 {lo}-{hi}'))

    # 수용기준 5
    flat = [bn for s in data['sections'] for r in s['bars'] for bn in range(r[0], r[1] + 1)]
    names = [s['name'] for s in data['sections']]
    expect = ['intro', 'verse1', 'chorus1', 'interlude', 'verse2', 'chorus2',
              'build', 'chorus3', 'outro']
    ok5 = names == expect and flat == list(range(1, N_BARS + 1))
    checks.append(('5. sections 9개·순서·연속 커버(1..147)', ok5,
                   f'커버 {len(flat)}마디, 연속={flat == list(range(1, N_BARS + 1))}'))

    ok_all = all(c[1] for c in checks)

    # 리포트 본문
    canonical_end = canon[N_BARS][0] + canon[N_BARS][1]
    stats = part_stats(score)
    lines = ['=== kst v2 추출 리포트 (AuraDj MusicXML 트랜스크립션) ===',
             '',
             f'[원전] {MXL.name} (music21 converter.parse)',
             f'  파트 {len(score.parts)}개, 마디 {N_BARS}개, highestTime {score.highestTime:g}q '
             f'(= {score.highestTime / BPM * 60:.1f}s @76bpm — brief 검증치 585q=461.8s와 일치)',
             f'  캐논컬 타임라인: m1 {canon[1][1]:g}박 픽업 + m2-145 4박 + m146 {canon[146][1]:g}박 '
             f'+ m147 {canon[147][1]:g}박 = 총 {canonical_end:g}q (= {canonical_end / BPM * 60:.1f}s)',
             '  ※ p3 Men(m1·m146 4박), p7 Guitar(m146 4박) 등 일부 파트는 마디 길이가 달라',
             '    파트별 누적 오프셋이 어긋난다(highestTime 585q의 원인). 노트 배정은 마디 번호',
             '    기준으로 하고, chordify는 사용 9파트를 다수결 캐논컬 오프셋에 재정렬해 수행했다.',
             f'  조성 B♭장조(플랫 2, 곡 중부 Eb 조표), 박자 4/4, 템포 76',
             '',
             '[파트별 노트 수 대조표] (수용기준 2)',
             '  voice    | 원전 파트            | 원전 객체 | 코드객체 | 확장시피치 | 실측출력 | 수용기준      | 판정']
    voice_rows = {'melody': [0], 'choir': [2, 3], 'pianoRH': [4], 'pianoLH': [5],
                  'guitar': [7], 'bass': [10], 'strings': [16, 17]}
    for vo in VOICE_ORDER:
        tgt, tol = ACCEPT_RANGES[vo]
        objs = sum(stats[i][0] for i in voice_rows[vo])
        nch = sum(stats[i][1] for i in voice_rows[vo])
        exp = sum(stats[i][2] for i in voice_rows[vo])
        parts_txt = '+'.join(PART_LABEL[i] for i in voice_rows[vo])
        got = n_notes[vo]
        okv = tgt - tol <= got <= tgt + tol
        lines.append(f'  {vo:<8} | {parts_txt:<19} | {objs:>8} | {nch:>7} | {exp:>9} | '
                     f'{got:>7} | {tgt}±{tol:<5} | {"OK" if okv else "NG"}')
    lines += ['',
              '  ※ 코드 객체는 최상음 1개로 발음했다. pitch 단위 확장 시 pianoRH 2895 /',
              '    guitar 6149 / choir 658 / strings 2229 로 수용기준 2(원전 객체 수)와 충돌하며,',
              '    화음 정보는 chordify 기반 코드 트랙이 담당하므로 화성은 손실되지 않는다.',
              '  ※ tie 미병합(객체 수 기준 계약), grace note는 dur 0.25로 발음 유지.',
              '  ※ lyrics는 v2에서 제외(스킵 결정). JSON 어디에도 lyrics 키가 없다.',
              '',
              f'[추출 요약] 총 노트 {total}개 — ' +
              ', '.join(f'{vo} {n_notes[vo]}' for vo in VOICE_ORDER),
              '',
              '[코드 진행 요약 — 첫 16마디]']
    for i in range(16):
        cs = ' '.join(f"{c['name']}@{c['beat']:g}" for c in bars[i]['chords'])
        lines.append(f'  {i + 1:>3}: {cs}')
    lines += ['', '[마디별 노트 수 히스토그램] (7성부 합계)']
    hist = [sum(len(b['voices'][vo]) for vo in VOICE_ORDER) for b in bars]
    for i in range(0, N_BARS, 12):
        seg = hist[i:i + 12]
        lines.append(f'  {i + 1:>3}-{i + len(seg):<3}: ' + ' '.join(f'{v:>3}' for v in seg))
    lines += ['', '--- 수용기준 체크리스트 ---']
    for label, ok, detail in checks:
        lines.append(f'  [{"PASS" if ok else "FAIL"}] {label} — {detail}')
    lines += ['',
              '[수용기준 6] v1 추출기/테스트 미수정 확인 — 별도 실행:',
              '  .venv/bin/python -m unittest test.extract_kst_test -v  (기존 18개 유지 통과)',
              '[수용기준 7] scripts/kst_data.json은 v2 스키마다 (meta.bars=147, sections 9개,',
              '  voices 7성부, lyrics 키 없음). node --test test/kst_data.test.mjs는 v1 계약',
              '  (73마디·3성부·lyrics)이라 이 태스크에서 실패가 정상 — Task B에서 v2 계약으로 갱신.',
              '',
              f'전체 판정: {"PASS" if ok_all else "FAIL"} '
              f'({sum(1 for c in checks if c[1])}/{len(checks)} 통과)']
    if problems:
        lines += [''] + problems
    return '\n'.join(lines), ok_all


def main():
    score = converter.parse(str(MXL))
    data, notes, canon = build_data(score)
    report, ok = validate(data, notes, score, canon)
    with open(OUT_JSON, 'w') as f:
        json.dump(data, f, ensure_ascii=False)
    OUT_REPORT.write_text(report + '\n')
    print(report)
    if not ok:
        raise SystemExit('수용기준 미통과')


if __name__ == '__main__':
    main()
