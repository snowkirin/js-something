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

if __name__ == '__main__':
    unittest.main()
