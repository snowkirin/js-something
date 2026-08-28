import sys, unittest
from pathlib import Path
sys.path.insert(0, str(Path(__file__).resolve().parent.parent / 'scripts'))

from extract_kst_pdf import (cluster_ys, group_staves, staff_step, y_to_steps,
                             steps_to_midi, KEY_ALTERS, quantize_beat, find_bars,
                             extract_notes, Glyph)
from extract_kst_pdf import parse_chord_token, build_sections

class TestStaffAndPitch(unittest.TestCase):
    def test_cluster_ys_groups_within_tolerance(self):
        ys = [620.4, 620.2, 616.0, 615.9, 611.6]
        self.assertEqual(cluster_ys(ys, tol=1.0), [620.3, 616.0, 611.6])

    def test_group_staves_finds_five_line_staff(self):
        # staff space 4.4pt, 5줄: top=620.4 ~ bottom=602.8, 두 번째 스태프 300.0~282.4
        lines = [620.4, 615.9, 611.5, 607.1, 602.8] + [300.0, 295.6, 291.2, 286.8, 282.4]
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
        self.assertEqual(steps_to_midi(0, 'treble', KEY_ALTERS, None), 77)   # F5 (최상선)
        self.assertEqual(steps_to_midi(8, 'treble', KEY_ALTERS, 0), 64)      # 최하선 E4 (조표 무관 매핑 검증)

    def test_steps_to_midi_bass_top_is_A3(self):
        self.assertEqual(steps_to_midi(0, 'bass', KEY_ALTERS, None), 57)     # A3
        self.assertEqual(steps_to_midi(8, 'bass', KEY_ALTERS, None), 43)     # 최하선 G2

    def test_key_signature_flats_B_and_E(self):
        # treble: 4스텝 아래 = B4 → B♭장조에서 70
        self.assertEqual(steps_to_midi(4, 'treble', KEY_ALTERS, None), 70)
        # treble: 1스텝 아래 = E5 → B♭장조에서 E♭5 = 75
        self.assertEqual(steps_to_midi(1, 'treble', KEY_ALTERS, None), 75)

    def test_accidental_overrides_key(self):
        self.assertEqual(steps_to_midi(4, 'treble', KEY_ALTERS, 0), 71)      # B 나츄럴
        self.assertEqual(steps_to_midi(4, 'treble', KEY_ALTERS, 1), 72)      # B 샤프
        self.assertEqual(steps_to_midi(1, 'treble', KEY_ALTERS, 0), 76)      # E 나츄럴

class TestBarsAndNotes(unittest.TestCase):
    def test_quantize_beat_16th_grid(self):
        # bar 폭 100pt, 4박자 → 1pt = 0.04박
        self.assertEqual(quantize_beat(50.0, 0, 100), 2.0)
        self.assertEqual(quantize_beat(12.5, 0, 100), 0.5)
        self.assertEqual(quantize_beat(97.0, 0, 100), 4.0)   # 클램프

    def test_find_bars_only_full_span_lines_common_to_all_staves(self):
        # 스태프 전체를 관통하며 두 스태프에 공통인 세로선만 소절선.
        # x=110은 첫 스태프만 관통하는 스템이라 제거되어야 한다.
        staves = [(620.4, 602.8), (544.6, 527.0)]
        vlines = [(10, 600, 625), (10, 524, 548),      # x=10: 양쪽 스태프 관통 = 소절선
                  (110, 600, 625),                     # x=110: 한 스태프만 = 스템(제외)
                  (210, 600, 625), (210, 524, 548)]    # x=210: 소절선
        bars = find_bars(vlines, staves)
        self.assertEqual(bars, [10.0, 210.0])

    def test_find_bars_merges_repeat_pairs_and_drops_start_repeat(self):
        # 시작 반복기호 |: 는 클레프 직후 thin/thick 쌍(5.1pt)으로 나타난다.
        # 8pt 병합으로 하나로 합치고, 첫 세그먼트가 40pt 미만이면 경계에서 버린다.
        staves = [(620.4, 602.8)]
        vlines = [(16.4, 600, 622), (51.1, 600, 622), (56.2, 600, 622),
                  (194.8, 600, 622), (328.4, 600, 622), (457.6, 600, 622),
                  (570.4, 600, 622), (575.4, 600, 622)]
        bars = find_bars(vlines, staves)
        self.assertEqual(bars, [16.4, 194.8, 328.4, 457.6, 570.4])

    def test_extract_notes_half_note_capped_at_two_beats(self):
        # 2분음표('˙')는 다음 온셋이 멀어도 길이 2박으로 제한된다.
        g = lambda ch, x, y: Glyph(ch, x, y, 5, 5, 'MSTT', 10)
        glyphs = [g('˙', 0.0, 620.4), g('œ', 75.0, 620.4)]   # 박 0, 박 3
        notes = extract_notes(glyphs, [(620.4, 602.8)], {(620.4, 602.8): 'treble'},
                              [(0.0, 100.0)], key_alters=KEY_ALTERS)
        self.assertEqual(notes[0], [0.0, 2.0, 77])

    def test_extract_notes_whole_note_and_16th_flag_caps(self):
        # 온음표('w')는 4박, 16th 깃('r')은 0.25박으로 제한된다.
        g = lambda ch, x, y: Glyph(ch, x, y, 5, 5, 'MSTT', 10)
        glyphs = [g('w', 0.0, 620.4),
                  g('œ', 30.0, 616.0), g('r', 32.0, 616.0),   # 박 1.2의 16th
                  g('œ', 55.0, 611.6)]                         # 박 2.2
        notes = extract_notes(glyphs, [(620.4, 602.8)], {(620.4, 602.8): 'treble'},
                              [(0.0, 100.0)], key_alters=KEY_ALTERS)
        self.assertEqual(notes[0][1], 4.0)                     # 온음표 캡
        self.assertEqual(notes[1][1], 0.25)                    # 16th 캡 (온셋 간격 1.2박이라도)

    def test_extract_notes_dot_multiplies_and_floor_quarter(self):
        # 점은 ×1.5 (점8분 = 0.75), 결과는 0.25박 미만으로 내려가지 않는다.
        g = lambda ch, x, y: Glyph(ch, x, y, 5, 5, 'MSTT', 10)
        glyphs = [g('œ', 0.0, 620.4), g('.', 2.0, 620.4),      # 점8분 (다음 온셋 박 0.5)
                  g('œ', 12.5, 616.0),
                  g('œ', 25.0, 611.6), g('r', 27.0, 611.6)]    # 16th만 있는 최소 길이
        notes = extract_notes(glyphs, [(620.4, 602.8)], {(620.4, 602.8): 'treble'},
                              [(0.0, 100.0)], key_alters=KEY_ALTERS)
        self.assertEqual(notes[0][1], 0.75)                    # 0.5 × 1.5
        self.assertEqual(notes[2][1], 0.25)                    # 0.25 바닥값

    def test_extract_notes_pitch_and_onset(self):
        # treble staff (top=620.4, step 4.4): 최상선 0스텝=F5(77), 2스텝 아래=D5(74)
        g = lambda ch, x, y: Glyph(ch, x, y, 5, 5, 'MSTT', 10)
        glyphs = [
            g('œ', 0.0, 620.4),           # F5, 온셋 0.0
            g('œ', 25.0, 616.0),          # 2스텝 아래 = D5, 온셋 1.0
            g('b', 20.0, 616.0),          # D 앞 플랫 → D♭5(73) 결합
        ]
        notes = extract_notes(glyphs, [(620.4, 602.8)], {(620.4, 602.8): 'treble'},
                              [(0.0, 100.0)], key_alters=KEY_ALTERS)
        self.assertEqual(len(notes), 2)
        self.assertEqual([n[2] for n in notes], [77, 73])     # F5, D♭5(플랫 결합)
        self.assertEqual([n[0] for n in notes], [0.0, 1.0])

    def test_chord_noteheads_same_x_grouped(self):
        g = lambda ch, x, y: Glyph(ch, x, y, 5, 5, 'MSTT', 10)
        glyphs = [g('œ', 12.0, 620.4), g('œ', 12.5, 615.9), g('œ', 60.0, 602.8)]
        notes = extract_notes(glyphs, [(620.4, 602.8)], {(620.4, 602.8): 'treble'},
                              [(0.0, 100.0)], key_alters=KEY_ALTERS)
        self.assertEqual(len(notes), 3)          # 동시 발음도 개별 노트로 유지
        self.assertEqual(notes[0][0], notes[1][0])  # 같은 온셋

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
        # D.S. 구간이 세뇨(28)부터 코러스 끝까지를 포함하는지
        ds = [s for s in segs if s['name'] == 'ds_pass']
        self.assertEqual(len(ds), 1)
        flat = [b for s in segs for rng in s['bars'] for b in range(rng[0], rng[1] + 1)]
        self.assertTrue(all(1 <= b <= 73 for b in flat))   # 실측 73마디
        self.assertEqual(set(flat), set(range(1, 74)))     # 1-73 전 마디를 한 번 이상 커버

if __name__ == '__main__':
    unittest.main()
