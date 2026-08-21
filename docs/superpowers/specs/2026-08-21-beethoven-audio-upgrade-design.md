# Beethoven Virus 시각화 — 사운드 품질 업그레이드 설계

- 날짜: 2026-08-21
- 상태: 승인됨 (사용자 설계 승인 완료 — 방향 D(A+B)+C+키빔 버그 픽스)
- 대상 파일: `Beethoven_Virus_Visualization.html` (단일 파일 인플레이스 수정)

## 배경

현재 오디오는 WebAudioFont FluidR3 GM 사운드폰트(CDN 스크립트 8개)와 기본값 컴프레서만 있는
체인이라 "마른 MIDI"처럼 들린다. 여기에 (A) 리버브·팬·마스터 체인 튜닝, (B) 프리셋 교체·레이어링,
(C) 사운드폰트 엔진 교체(smplr + MusyngKite)를 적용하고, 키빔 플래시가 노트의 판정선 도달보다
빠르게 켜지는 버그를 수정한다.

## 목표

1. 키빔 플래시가 노트의 실제 판정선(now선) 도달 순간에 켜지도록 수정
2. smplr 1.0.0 + MusyngKite 사운드폰트로 엔진 교체, 악기별 프리셋·스테레오 팬 매핑
3. 합성 IR 컨볼루션 리버브 추가, 마스터 컴프레서 튜닝
4. 주선율 스트링 레이어링(string_ensemble_1 + 2)

## 비목표

- 노트별 벨로시티 다이내믹스(DATA에 velocity 없음 — 고정 100 사용)
- 판정 UI, 하단 키 버튼 등 게임 기능
- 동기화 클럭 로직 변경 (AC.currentTime 기반 유지)

## 0. 키빔 조기 플래시 수정 (버그)

- 원인: `triggerNow()`의 발음 예약 시각 `when = AC.currentTime + yetQ*secPerQ - latency`에는
  **귀 도달 보상**(−latency)이 포함돼 있다. 키빔이 이 `when`을 그대로 쓰므로 latency만큼 이르게 켜진다.
- 수정: 지연 보상 없는 순수 판정선 도달 시각 `visAt = AC.currentTime + yetQ*secPerQ`를 분리.
  - 소리 예약: `when = visAt - latency` (기존과 동일한 청각 보상 유지)
  - 키빔 예약: `beams.push({ lane:b, at:visAt, color:voice.color })`

## 1. 엔진 교체 — WebAudioFont → smplr 1.0.0 + MusyngKite

- `<head>`의 WebAudioFont CDN `<script>` 8개 삭제
- 동적 import: `await import('https://cdn.jsdelivr.net/npm/smplr@1.0.0/+esm')` (단일 파일 유지)
- API (공식 README 확인): 팩토리 `Soundfont(ctx, {instrument, kit, pan, destination, volume, onLoadProgress})`,
  `inst.ready` Promise, `inst.start({note, velocity, time, duration})`, `inst.stop()`
- 프리셋/팬 매핑 (MusyngKite 기본 킷):

| 채널 | 악기 | 프리셋 | pan |
|---|---|---|---|
| ch4 | String 주선율 | string_ensemble_1 + string_ensemble_2 (레이어) | 0 |
| ch1 | String II | string_ensemble_1 | −0.45 |
| ch5 | String III | string_ensemble_1 | +0.45 |
| ch3 | Brass | synth_brass_1 (원곡 신스브라스 캐릭터 유지) | +0.35 |
| ch2 | French Horn | french_horn | −0.25 |
| ch6 | Bass | electric_bass_finger | 0 |
| ch9 | Contrabass | contrabass | −0.30 |
| ch11 | Cello | cello | +0.30 |
| ch7 | Timpani | timpani | −0.10 |
| ch8 | E.Guitar | overdriven_guitar | +0.20 |

- 벨로시티 고정 100. 음량 밸런스는 기존 `VOICE_AUDIO.gain` 값을 그대로 per-voice GainNode로 유지.

## 2. 리버브 + 마스터 체인

- 신호 구조:
  `Soundfont(내장 pan) → voiceGain → [dry: master] + [send → ConvolverNode → wet(0.35) → master]`
  `master(뮤트 포인트, 기존 gain 토글 유지) → 컴프레서 → destination`
- 합성 IR: 스테레오 화이트노이즈를 `pow(1 − i/len, 2.5)` 감쇠 곡선으로 1.8초 생성 (`makeHallIR`)
- 컴프레서 튜닝: threshold −18dB, knee 20dB, ratio 3, attack 4ms, release 240ms
- wet도 master로 귀환되므로 기존 뮤트(`master.gain=0`) semantics 유지

## 3. 로딩 / 폴백

- 기존 `⏳ 사운드 로딩 중` 게이트 재사용: `allSoundsReady()`는 `audioReadyFlag || audioUnavailable`
- 로딩 중 버튼에 합산 진행률 표시 (`onLoadProgress`를 악기별 누적으로 합산, `⏳ ... NN%`)
- smplr import 또는 로딩 실패 시 `audioUnavailable=true` → 무음 시각화 폴백 (기존 WafPlayer null 경로와 동일)
- `stopPlayback()`의 `cancelQueue` → 모든 인스턴스 `inst.stop()`

## 주의사항

- MusyngKite 샘플은 첫 로딩 시 수십 MB (이후 브라우저 캐시). 가벼운 대안은 `kit:"FluidR3_GM"`이나 기본은 MusyngKite.
- Orca 내장 Chromium에서 ESM 동적 import 필요 (모던 브라우저 전제, 기존 코드와 동일 조건).

## 검증 계획

1. 태스크별 `node --check` 문법 검사 + 구조 grep (WafPlayer 잔존 0건, script 태그 8→0건, smplr import 1건)
2. 키빔 타이밍은 수학적 검증: `visAt`이 latency 보상 전 값임을 식으로 확인
3. 브라우저 육안/청음 확인은 사용자 (로딩 진행률 → 재생 → 음질·잔향·스테레오·키빔 타이밍)
