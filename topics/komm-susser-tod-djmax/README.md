# Komm, süsser Tod — DJMAX Style

에반게리온 극장판 OST "오라, 달콤한 죽음이여"를 원곡 스템 사운드 + DJMAX(비트매니아 IIDX 기반) 세로 노트 비주얼로 재생하는 단일 HTML 플레이어.

## 실행

`Komm_Susser_Tod_DJMAX.html`을 브라우저로 열면 끝. 첫 재생 클릭 후 스템/사운드폰트 로딩 → 원곡 스템 모드로 시작.
**스템 4개(vocals/drums/bass/other)는 base64 data URI로 HTML에 임베딩** — 단일 파일로 어디서든 실행됩니다.
(HTML이 ~30MB라 초기 로딩이 몇 초 걸릴 수 있습니다)

## 구성

- `Komm_Susser_Tod_DJMAX.html` — 본체 (노트 데이터 임베딩, Web Audio 스케줄러, 캔버스 비주얼)
- `scripts/extract_kst_pdf.py` — v1: 악보 PDF 좌표 기반 추출기
- `scripts/extract_kst_v2.py` — v2: AuraDj MusicXML(MXL) 기반 전면 재구축기 → `kst_data.json`
- `scripts/prepare_stems.py` — 원곡 WAV → Demucs 4스텝 AAC + 동기화 상수(sync.json)
- `test/` — JSON 무결성(node) + 추출기 유닛(python) 테스트
- `assets/` — 원전 MXL/MIDI, 스템, 캐릭터 원본
- `kst_visual_*.png` — 비주얼 진행 스크린샷

## 검증

```bash
node --test test/kst_data.test.mjs
.venv/bin/python -m unittest test.extract_kst_test -v   # repo 루트의 .venv 필요
```

설계/계획 문서: `docs/superpowers/specs/2026-08-27-komm-susser-tod-djmax-design.md`
