#!/usr/bin/env python3
"""KST 원곡 스템 준비 + 동기화 상수 산출 (오프라인 파이프라인, Task C)

Demucs 4-스텝 분리는 실행 시간이 수 분 걸리므로 파이프라인에서 제외한다.
스텝 wav 가 없다면 먼저 아래 명령을 실행한다:

    cd assets && ../.venv/bin/python -m demucs -n htdemucs -o /tmp/demucs4 kst_original.wav
    # → /tmp/demucs4/htdemucs/kst_original/{vocals,drums,bass,other}.wav

이 스크립트가 하는 일:
1. scripts/kst_data.json(v2)의 pianoRH+pianoLH+bass 노트로 사인 피아노롤을 합성해
   chroma로 변환 (hop=512, sr=22050 — librosa 기본값과 동일)
2. 녹음 other+bass 스템 합의 chroma와 상관해 OFFSET 산출 (탐색 범위 -10s ~ +30s)
   * vocals.wav 는 제외 — 합성 참조에 보컬이 없음
3. 곡 초반(녹음 60-120s)/후반(녹음 350-430s) 두 구간에서 미세 오프셋을 재측정해
   드리프트(초/분) 산출. 전체 드리프트 |Δ| < 0.5s 면 무시 가능
4. 각 스템을 0 ~ (TOTAL + OFFSET + 3s) 구간으로 트리밍해 AAC(m4a, 모노 96kbps,
   44.1kHz)로 인코딩하고 평균 레벨(무음 여부)을 확인
5. assets/stems/sync.json 생성 — 재실행 시 결정론적으로 재현됨

타임라인 규약: t_rec = t_player + OFFSET (+ 드리프트)
- t_player: 플레이어 타임라인. bar N 시작 = (N-1) * 4 * (60/76), TOTAL = 147마디 = 464.211s
- t_rec: 녹음본(assets/kst_original.wav, 472.5s) 시각
"""
from __future__ import annotations

import json
import re
import subprocess
import sys
from pathlib import Path

import librosa
import numpy as np

ROOT = Path(__file__).resolve().parent.parent
DATA_PATH = ROOT / 'scripts' / 'kst_data.json'
DEMUCS_DIR = Path('/tmp/demucs4/htdemucs/kst_original')
STEMS_DIR = ROOT / 'assets' / 'stems'
SYNC_PATH = STEMS_DIR / 'sync.json'
STEM_NAMES = ('vocals', 'drums', 'bass', 'other')
REF_VOICES = ('pianoRH', 'pianoLH', 'bass')

BPM = 76
BEATS_PER_BAR = 4
TOTAL_BARS = 147
SECONDS_PER_BEAT = 60.0 / BPM
TOTAL_SEC = TOTAL_BARS * BEATS_PER_BAR * SECONDS_PER_BEAT  # 464.211s

SR = 22050
HOP = 512
FPS = SR / HOP  # chroma 프레임레이트 ≈ 43.066 fps

OFFSET_MIN, OFFSET_MAX = -10.0, 30.0     # 전역 OFFSET 탐색 범위 (초)
DRIFT_WINDOWS = ((60.0, 120.0), (350.0, 430.0))  # 녹음 시각 구간 (초반/후반)
DRIFT_SEARCH = 2.0                        # 전역 OFFSET 주변 ±2s 에서 재측정
MIN_OVERLAP_SEC = 30.0                    # 상관 계산에 필요한 최소 겹침
TRIM_MARGIN = 3.0                         # 트리밍 여유 (TOTAL + OFFSET + 3s)
AAC_BITRATE = '96k'
MAX_FILE_MB = 7.0

# 앵커 검증: 각 성질의 첫 노트 온셋을 스템에서 직접 측정해 (플레이어 시각 + OFFSET) 과 비교한다.
# 초기 사전 분석 앵커(녹음 1.6/13.4/51.7s)는 원본 wav 0~3.4s 가 완전 무음이라는 실측으로 폐기됐다.
ANCHOR_DEFS = {  # 이름 → (온셋을 측정할 스텝, 탐색 창(녹음 시각 초))
    'piano': ('other', 0.0, 6.0),
    'bass': ('bass', 13.0, 17.5),
    'vocal': ('vocals', 40.0, 70.0),
}
ANCHOR_TOL = 0.3


def bar_start(bar: int) -> float:
    return (bar - 1) * BEATS_PER_BAR * SECONDS_PER_BEAT


def load_reference_notes():
    """kst_data.json 의 참조 노트를 플레이어 시각(초)으로 변환: (start, dur, midi)."""
    data = json.loads(DATA_PATH.read_text())
    notes = []
    for b in data['bars']:
        base = bar_start(b['bar'])
        for vn in REF_VOICES:
            for start_beats, dur_beats, midi in b['voices'][vn]:
                if dur_beats > 0:
                    notes.append((base + start_beats * SECONDS_PER_BEAT,
                                  dur_beats * SECONDS_PER_BEAT, int(midi)))
    notes.sort()
    return notes


def first_note_times():
    """앵커 성질(piano/bass/vocal)별 첫 노트의 플레이어 시각(초)과 위치."""
    data = json.loads(DATA_PATH.read_text())
    groups = (('piano', ('pianoRH', 'pianoLH')), ('bass', ('bass',)), ('vocal', ('melody',)))
    out = {}
    for name, vns in groups:
        best = None
        for b in data['bars']:
            base = bar_start(b['bar'])
            for vn in vns:
                for start_beats, _, midi in b['voices'][vn]:
                    t = base + start_beats * SECONDS_PER_BEAT
                    if best is None or t < best[0]:
                        best = (t, b['bar'], start_beats, midi)
        out[name] = best
    return out


def synth_pianoroll(notes, length_sec, sr=SR):
    """노트 목록을 사인 톤으로 합성 (피아노롤 chroma 용)."""
    n = int(length_sec * sr)
    y = np.zeros(n, dtype=np.float32)
    for start, dur, midi in notes:
        freq = 440.0 * 2.0 ** ((midi - 69) / 12.0)
        i0 = int(start * sr)
        if i0 >= n:
            continue
        m = min(int(max(dur, 0.05) * sr), n - i0)
        t = np.arange(m) / sr
        env = np.ones(m, dtype=np.float32)
        a = min(int(0.01 * sr), m // 4)
        r = min(int(0.03 * sr), m // 4)
        if a:
            env[:a] = np.linspace(0.0, 1.0, a)
        if r:
            env[m - r:] = np.linspace(1.0, 0.0, r)
        y[i0:i0 + m] += (0.5 * env * np.sin(2 * np.pi * freq * t)).astype(np.float32)
    return y


def chroma_of(y):
    """librosa chroma (hop=512) 후 프레임별 L2 정규화."""
    C = librosa.feature.chroma_stft(y=y, sr=SR, hop_length=HOP)
    norm = np.linalg.norm(C, axis=0, keepdims=True)
    norm[norm == 0] = 1.0
    return (C / norm).astype(np.float32)


def best_shift(P, R, s_values, rec_lo=0, rec_hi=None):
    """rec_idx = player_idx + s 시프트 각각에 대해 정규화 chroma 내적 평균.

    반환: (최적 s, 최적 상관값, [(s, 상관값), ...])
    """
    rec_hi = R.shape[1] if rec_hi is None else rec_hi
    min_frames = int(MIN_OVERLAP_SEC * FPS)
    best_s, best_v, curve = None, -np.inf, []
    for s in s_values:
        a = max(rec_lo - s, 0)
        b = min(rec_hi - s, P.shape[1])
        if b - a < min_frames:
            continue
        v = float((P[:, a:b] * R[:, a + s:b + s]).sum()) / (b - a)
        curve.append((s, v))
        if v > best_v:
            best_v, best_s = v, s
    if best_s is None:
        raise RuntimeError('상관 계산 실패: 겹침 구간 부족')
    return best_s, best_v, curve


def refine_peak(curve, s_best):
    """정수 프레임 피크를 포물선 보간으로 소수 프레임까지 정밀화."""
    idx = next(i for i, (s, _) in enumerate(curve) if s == s_best)
    if idx == 0 or idx == len(curve) - 1:
        return float(s_best)
    _, vl = curve[idx - 1]
    _, vm = curve[idx]
    _, vr = curve[idx + 1]
    denom = vl - 2 * vm + vr
    if abs(denom) < 1e-12:
        return float(s_best)
    frac = 0.5 * (vl - vr) / denom
    return float(s_best + max(-1.0, min(1.0, frac)))


def window_offset(P, R, offset, w_lo, w_hi):
    """녹음 구간 [w_lo, w_hi] 에서 전역 OFFSET 주변 ±DRIFT_SEARCH 의 미세 오프셋 재측정."""
    rec_f_lo, rec_f_hi = int(w_lo * FPS), int(w_hi * FPS)
    s0 = int(round(offset * FPS))
    half = int(DRIFT_SEARCH * FPS)
    s_best, v, curve = best_shift(P, R, range(s0 - half, s0 + half + 1),
                                  rec_lo=rec_f_lo, rec_hi=rec_f_hi)
    return refine_peak(curve, s_best) / FPS, v


def first_onset(path: Path, win_lo: float, win_hi: float, frac: float = 0.1):
    """스텝 wav 에서 창 [win_lo, win_hi] 내 첫 온셋(녹음 시각)을 rms 문턱값으로 측정."""
    y, _ = librosa.load(path, sr=SR, mono=True)
    r = librosa.feature.rms(y=y, hop_length=HOP)[0]
    t = librosa.frames_to_time(np.arange(len(r)), sr=SR, hop_length=HOP)
    w = (t >= win_lo) & (t <= win_hi)
    rw = r[w]
    if rw.size == 0 or rw.max() <= 0:
        raise RuntimeError(f'온셋 측정 실패: {path} 창 [{win_lo}, {win_hi}]')
    i = int(np.argmax(rw > rw.max() * frac))
    return float(t[w][i])


def encode_stem(src_wav: Path, out_m4a: Path, trim_sec: float):
    """트리밍 + AAC(모노 96kbps, 44.1kHz) 인코딩 후 (길이, 평균레벨dB, 크기MB) 반환."""
    subprocess.run(['ffmpeg', '-y', '-loglevel', 'error', '-i', str(src_wav),
                    '-t', f'{trim_sec:.3f}', '-ac', '1', '-ar', '44100',
                    '-c:a', 'aac', '-b:a', AAC_BITRATE, str(out_m4a)], check=True)
    dur = float(subprocess.check_output(
        ['ffprobe', '-v', 'error', '-show_entries', 'format=duration',
         '-of', 'default=nw=1:nk=1', str(out_m4a)]).decode().strip())
    det = subprocess.run(['ffmpeg', '-i', str(out_m4a), '-af', 'volumedetect',
                          '-f', 'null', '-'], capture_output=True, text=True)
    m = re.search(r'mean_volume:\s*(-?[\d.]+)\s*dB', det.stderr)
    mean_db = float(m.group(1)) if m else float('nan')
    size_mb = out_m4a.stat().st_size / (1024 * 1024)
    return dur, mean_db, size_mb


def main():
    stem_wavs = {n: DEMUCS_DIR / f'{n}.wav' for n in STEM_NAMES}
    missing = [str(p) for p in stem_wavs.values() if not p.exists()]
    if missing:
        sys.exit(f'Demucs 결과가 없습니다: {missing}\n'
                 '먼저 실행: cd assets && ../.venv/bin/python -m demucs -n htdemucs -o /tmp/demucs4 kst_original.wav')

    print(f'TOTAL(플레이어) = {TOTAL_SEC:.3f}s')
    notes = load_reference_notes()
    print(f'참조 노트 {len(notes)}개 ({", ".join(REF_VOICES)})')

    # 1) 참조 chroma (플레이어 타임라인, OFFSET 최솟값만큼 여유를 두고 합성)
    rec_len = librosa.get_duration(path=str(stem_wavs['other']))
    P = chroma_of(synth_pianoroll(notes, rec_len - OFFSET_MIN + 1.0))
    print(f'참조 chroma: {P.shape[1]}프레임 ({P.shape[1] / FPS:.1f}s)')

    # 2) 녹음 chroma (other + bass 합, vocals 제외)
    y_other, _ = librosa.load(stem_wavs['other'], sr=SR, mono=True)
    y_bass, _ = librosa.load(stem_wavs['bass'], sr=SR, mono=True)
    m = min(len(y_other), len(y_bass))
    R = chroma_of(0.5 * (y_other[:m] + y_bass[:m]))
    del y_other, y_bass
    print(f'녹음 chroma: {R.shape[1]}프레임 ({R.shape[1] / FPS:.1f}s)')

    # 3) 전역 OFFSET
    s_values = range(int(np.floor(OFFSET_MIN * FPS)), int(np.ceil(OFFSET_MAX * FPS)) + 1)
    s_best, v_best, curve = best_shift(P, R, s_values)
    offset = refine_peak(curve, s_best) / FPS
    print(f'전역 OFFSET = {offset:+.3f}s (상관 {v_best:.4f})  [t_rec = t_player + OFFSET]')
    for s, v in sorted(curve, key=lambda x: -x[1])[:5]:
        print(f'  상위 피크: offset {s / FPS:+.2f}s, 상관 {v:.4f}')

    # 4) 앵커 검증(실측 온셋) + 드리프트
    firsts = first_note_times()
    anchors = {}
    anchors_ok = True
    for name in ('piano', 'bass', 'vocal'):
        stem, lo, hi = ANCHOR_DEFS[name]
        rec_onset = first_onset(stem_wavs[stem], lo, hi)
        p_t, bar, beat, midi = firsts[name]
        delta = (p_t + offset) - rec_onset
        ok = abs(delta) <= ANCHOR_TOL
        anchors_ok &= ok
        anchors[name] = [round(p_t, 2), round(rec_onset, 2)]
        print(f'앵커 {name}: player {p_t:.2f}s (bar {bar} 박 {beat}, midi {midi}) '
              f'→ 예측 rec {p_t + offset:.2f}s vs 실측 온셋 {rec_onset:.2f}s ({stem}.wav) '
              f'Δ{delta:+.2f}s {"OK" if ok else "FAIL"}')

    locals_ = []
    for w_lo, w_hi in DRIFT_WINDOWS:
        off_w, v_w = window_offset(P, R, offset, w_lo, w_hi)
        locals_.append(off_w)
        print(f'드리프트 구간 rec {w_lo:.0f}-{w_hi:.0f}s: 미세 오프셋 {off_w:+.3f}s (상관 {v_w:.4f})')
    span_min = ((DRIFT_WINDOWS[1][0] + DRIFT_WINDOWS[1][1]) / 2
                - (DRIFT_WINDOWS[0][0] + DRIFT_WINDOWS[0][1]) / 2) / 60
    drift_total = locals_[1] - locals_[0]
    drift_per_min = drift_total / span_min
    negligible = abs(drift_total) < 0.5
    print(f'드리프트: {drift_total:+.3f}s / {span_min:.0f}분 = {drift_per_min:+.4f}s/분 '
          f'→ {"무시 가능 (<0.5s)" if negligible else "보정 검토 필요 (≥0.5s)"}')

    # 5) 트리밍 + AAC 인코딩
    trim_sec = TOTAL_SEC + offset + TRIM_MARGIN
    STEMS_DIR.mkdir(parents=True, exist_ok=True)
    total_mb = 0.0
    enc_ok = True
    for name in STEM_NAMES:
        out = STEMS_DIR / f'{name}.m4a'
        dur, mean_db, size_mb = encode_stem(stem_wavs[name], out, trim_sec)
        total_mb += size_mb
        ok = dur >= TOTAL_SEC + offset - 0.5 and dur <= trim_sec + 1.0 and size_mb <= MAX_FILE_MB and mean_db > -50
        enc_ok &= ok
        print(f'{name}.m4a: {dur:.2f}s, mean {mean_db:.1f}dB, {size_mb:.2f}MB {"OK" if ok else "FAIL"}')
    print(f'합계 {total_mb:.2f}MB (목표 ≤ 24MB)')

    # 6) sync.json
    sync = {
        'offset': round(offset, 2),
        'driftSecPerMin': round(drift_per_min, 3),
        'durationSec': round(trim_sec, 3),
        'anchors': anchors,
        'convention': 't_rec = t_player + offset (+ drift)',
    }
    SYNC_PATH.write_text(json.dumps(sync, ensure_ascii=False, indent=2) + '\n')
    print(f'sync.json 기록: {SYNC_PATH}')
    print(json.dumps(sync, ensure_ascii=False))

    if not anchors_ok:
        sys.exit('앵커 검증 실패: 측정 OFFSET 이 사전 분석 앵커와 ±0.3s 를 벗어남')
    if not enc_ok:
        sys.exit('인코딩 품질 검증 실패')


if __name__ == '__main__':
    main()
