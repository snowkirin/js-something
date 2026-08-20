# Beethoven Virus 피아노 롤 시각화 — 설계 문서

## 개요

"베토벤 바이러스" (BanYa, 펌프 잇 업) 악보를 **다악기 피아노 롤(노트 폭포)로 시각화하고, 악기별 실제 샘플 사운드로 재생**하는 단일 HTML 파일 `Beethoven_Virus_Visualization.html`을 만든다.

- 아키텍처는 기존 `Pachelbel_Canon_Visualization.html`(파헬벨 카논 시각화)을 그대로 따른다: 단일 파일, canvas 렌더링, Web Audio 기반 사운드, 재생/속도/사운드 컨트롤.
- 음표 데이터 소스는 이미지 스캔본 PDF(`베토벤바이러스.pdf`)가 아니라, **확보한 MIDI 파일(`beethoven_virus.mid`, vgmusic 소스)** 을 music21로 파싱해 임베딩한다.
- 사운드 라이브러리는 WebAudioFont(실제 샘플 사운드폰트)를 사용한다.

## 데이터 소스

- MIDI: `beethoven_virus.mid` (Standard MIDI format 1, 12 트랙, 1/192 tick)
  - 임시 위치 `/tmp/beethoven_virus.mid` → 프로젝트에 `assets/beethoven_virus.mid`로 보관(선택)
  - music21로 파싱 → 각 트랙(채널)의 노트를 `[시작쿼터, 길이쿼터, MIDI pitch]` 배열로 변환 → HTML에 `DATA` 객체로 임베딩 (파헬벨과 동일 포맷)

## MIDI 트랙 분석 결과 (악기 매핑)

MIDI의 12개 트랙 중 트랙0은 컨트롤(템포/메타), 트랙1~11이 채널 1~11이고 각각 악기(프로그램)가 다르다. GM 프로그램 번호 → WebAudioFont 파일명 규칙(GM×10, 아래 모두 검증 완료):

| 채널 | GM | 악기명 | 노트 수 | 사운드폰트(VAR) |
|------|-----|--------|--------|----------------|
| 1 | 48 | String Ensemble | 334 | `_tone_0480_FluidR3_GM_sf2_file` |
| 2 | 60 | French Horn | 253 | `_tone_0600_FluidR3_GM_sf2_file` |
| 3 | 62 | Brass | 453 | `_tone_0620_FluidR3_GM_sf2_file` |
| 4 | 48 | String Ensemble (주선율) | 666 | `_tone_0480_...` |
| 5 | 48 | String Ensemble | 59 | `_tone_0480_...` |
| 6 | 35 | Bass | 213 | `_tone_0350_FluidR3_GM_sf2_file` |
| 7 | 47 | Timpani 계열 | 177 | `_tone_0470_FluidR3_GM_sf2_file` |
| 8 | 29 | Electric Guitar 계열 | 128 | `_tone_0290_FluidR3_GM_sf2_file` |
| 9 | 43 | Contrabass | 184 | `_tone_0430_FluidR3_GM_sf2_file` |
| 10 | 24 | 드럼/타악기 (채널10) | 1298 | 제외 또는 별도 처리 |
| 11 | 42 | Cello | 156 | `_tone_0420_FluidR3_GM_sf2_file` |

- 모든 사운드폰트의 GM 번호를 FluidR3 소스에서 직접 검증 완료(0480=48, 0620=62, 0600=60, 0350=35, 0430=43, 0420=42, 0470=47, 0290=29, 0240=24).
- 채널 10(드럼, 1298노트)은 GM percussion이라 일반 노트 pitch 매핑과 다르다. **기본 설계에서는 제외**하고, 멜로디 악기 10개 트랙만 시각화·재생한다. (추후 포함 원하면 별도 스펙 추가)
- 채널 4(String Ensemble, 666노트)가 가장 많은 음표로 **주선율**, 화면 상단에 배치한다.

## 시각화 (canvas)

- **밴드 배열**: 각 악기 채널을 별도 수평 밴드로 표시(파헬벨의 성부 밴드와 동일 구조). 드럼(ch10) 제외한 멜로디 10트랙**을 전부** 밴드로 표시한다. 세 String밴드(ch1,4,5)는 주선율적 성격으로 상위, 저음 악기(Bass/Contrabass/Cello)는 하위에 배치.
  - 밴드 순서(위→아래): String(주선율, ch4) → String(ch1) → String(ch5) → Brass(ch3) → FrenchHorn(ch2) → Bass(ch6) → Contrabass(ch9) → Cello(ch11) → ch7 → ch8
- 수직 축 = 음고, 수평 축 = 시간(쿼터). 재생 커서, 마디 눈금, 라벨.
- 노트 헤드, 연결선(주제 곡선 제거 — 다악기라 곡선 의미 없음, 노트 헤드 위주), 활성/재생 스크롤 효과.
- 각 밴드의 악기명 라벨 + 고유 색상 (파헬벨의 VOICES color 배열과 유사).

## 사운드 (WebAudioFont)

- 파헬벨과 동일한 WebAudioFont 플레이어 사용.
- 성부별 `VOICE_AUDIO` 설정을 악기별로: `{ preset: '<VAR>', gain: <값> }`
- `triggerNow()` / `triggerNote()` 로직 재사용 (디코딩 완료 전 커서 전진 방지 가드 포함).
- WebAudioFont Player.js + 필요한 사운드폰트 JS를 `<head>`에 CDN 로드.
- 사운드폰트: String(0480), FrenchHorn(0600), Brass(0620), Bass(0350), Contrabass(0430), Cello(0420), ch7(0470), ch8(0290). (중복 String은 0480 공유)

## 컨트롤

- 재생/일시정지, 리셋, 사운드 토글, 속도 슬라이더 — 파헬벨과 동일 UI/동작.

## 오류 처리

- WebAudioFont 로드 실패 시 시각화는 계속 동작(파헬벨의 try/catch + null 가드 재사용).
- 빈/무음 오프셋은 재생 시작 시점 보정.

## 파일 구조

- `Beethoven_Virus_Visualization.html` — 단일 self-contained 파일 (CDN 사운드폰트 로드)
- 파생 데이터(노트 JSON)는 HTML 내에 임베딩
- `/tmp/beethoven_virus.mid` — 중간 산출물 (선택적으로 `assets/`에 보관)

## 검증

- music21 MIDI 파싱 확인 (트랙별 노트 수, 지속시간, 템포)
- 임베딩 JSON 문법, HTML 인라인 스크립트 문법(`node --check`)
- 사운드폰트 CDN 존재/GM 매칭 확인
- 브라우저에서 재생·사운드 확인 (사용자 수동 확인)

## 범위 제외 (YAGNI)

- 채널 10 드럼 (percussion 매핑 이슈)
- PDF 직접 파싱 (이미지 스캔본)
- 반응형/모바일 최적화는 파헬벨 수준만 유지
- 멀티 페이지/여러 곡 지원
