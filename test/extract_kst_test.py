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

    def test_find_bars_uses_vertical_lines_sorted(self):
        staves = [(620.4, 602.8), (544.6, 527.0)]
        vlines = [(10, 600, 625), (110, 530, 545), (210, 600, 625), (10, 530, 545)]
        bars = find_bars(vlines, staves)
        # 두 스태프를 모두 관통하거나 스태프별 소절선 → x 정렬 후 중복 제거
        self.assertIn(10.0, bars); self.assertIn(210.0, bars)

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
        # D.S. 구간이 verse 반복을 포함하는지
        ds = [s for s in segs if s['name'] == 'ds_pass']
        self.assertEqual(len(ds), 1)
        flat = [b for s in segs for rng in s['bars'] for b in range(rng[0], rng[1] + 1)]
        self.assertTrue(all(1 <= b <= 72 for b in flat))

if __name__ == '__main__':
    unittest.main()
