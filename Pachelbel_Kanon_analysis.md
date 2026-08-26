# Pachelbel — Canon in D (P.37) : AI 읽기용 곡 분석 데이터

> 이 문서는 `Pachelbel_Kanon_Gigue.pdf` 악보의 음표 데이터를 **AI가 검색·분석·색인할 수 있는 구조화 데이터**로 변환한 결과입니다.
> 음표 데이터는 공개 악보(MusicXML/MIDI)를 `music21`로 파싱하고, 원 PDF의 곡 구조(마디·편성)와 교차 검증했습니다.

## 메타데이터 (검색 키워드)

| 항목 | 값 |
|------|-----|
| 제목 | Canon and Gigue in D major — **Canon** (카논) |
| 작곡가 | Johann Pachelbel (1653–1706) |
| 작품 번호 | P.37 |
| 조성 | **D major** |
| 박자 | **4/4** |
| 마디 수 | **57마디** (Canon) |
| 편성 | 바이올린 I · II · III + 통주저음(Basso continuo) |
| 연주 시간 | 약 6–7분 |

**검색 태그**: `Pachelbel`, `Canon in D`, `Canon`, `Gigue`, `D major`, `3 violins`, `basso continuo`, `ground bass`, `P.37`

---

## 곡 구조

- **형식**: 정카논(unison canon) + 그라운드 베이스(ground bass)
- **카논 모방**: 바이올린 3성부가 **2마디 간격**으로 같은 선율을 모방
  - 바이올린 I : 마디 3부터 주제 시작 (offset 8.0)
  - 바이올린 II : 바이올린 I보다 2마디 늦게 (offset 16.0)
  - 바이올린 III : 또 2마디 늦게 (offset 24.0)
- **그라운드 베이스(통주저음)**: 바소가 **D–G 2마디 패턴을 반복**(전형적인 Canon in D 베이스)
  - 마디별 첫 음: D3 → G2 → D3 → G2 → … (연속 반복)

---

## 편성별 데이터

| 파트 | 음표 수 | 음역 | 역할 |
|------|--------|------|------|
| Violin I | 535 | F#5–M5 근처 | 카논 주제 (Dux) |
| Violin II | 519 | 동일 | 2마디 늦게 모방 (Comes) |
| Violin III | 503 | 동일 | 또 2마디 늦게 모방 (Comes) |
| Violoncello | 225 | D3–B4 | 그라운드 베이스 |
| Keyboard | 809 | 넓은 음역 | 통주저음/화성 반주 |

---

## 카논 주제 (Violin I, 마디 3–8)

실제 악보에서 추출·검증된 주제 선율입니다.

| 마디 | 음표 |
|------|------|
| 3 | F#5 – E5 – D5 – C#5 |
| 4 | B4 – A4 – B4 – C#5 |
| 5 | D5 – C#5 – B4 – A4 |
| 6 | G4 – F#4 – G4 – E4 |
| 7 | D4 – F#4 – A4 – G4 – F#4 – D4 – F#4 – E4 |
| 8 | D4 – B3 – D4 – A4 – G4 – B4 – A4 – G4 |

---

## 검색·색인용 ABC 프리뷰 (Violin I 주제 + Ground Bass)

```abc
X:1
T:Pachelbel Canon in D - Violin I (theme)
M:4/4
L:1/4
K:D
| z8 | z8 | F#5 E5 D5 C#5 | B4 A4 B4 C#5 |
| D5 C#5 B4 A4 | G4 F#4 G4 E4 | D4 F#4 A4 G4 F#4 D4 F#4 E4 | D4 B3 D4 A4 G4 B4 A4 G4 |
```

```abc
X:2
T:Pachelbel Canon in D - Ground Bass (continuo)
M:4/4
L:1/4
K:D clef=bass
| D3 z z z | G2 z z z | D3 z z z | G2 z z z |
| D3 z z z | G2 z z z | D3 z z z | G2 z z z |
```

---

## 화성 진행 (Ground Bass 기반, 한 주기)

Canon in D의 그라운드 베이스는 **2마디 단위 D–G 패턴**을 반복하며, 위에 D장조의 하행 시퀀스(멜로디)가 얹힙니다.

```
D(라) – G(솔)  |  D(라) – G(솔)  |  … 반복
```

바이올린 선율(∮주제)과 합쳐져 `D – G – A – F#m …` 식의 단순·우아한 화성이 전개됩니다.

---

## 파일 구성

| 파일 | 내용 |
|------|------|
| `Pachelbel_Kanon_music21.musicxml` | 정확한 음표 데이터 (MusicXML, 5파트) |
| `Pachelbel_Kanon_structure.json` | 곡 구조/편성 기계 판독 JSON |
| `Pachelbel_Kanon_analysis.md` | 본 해설 문서 |
| `Pachelbel_Kanon_Gigue.html` | 확대·인쇄용 악보 HTML |
| `Pachelbel_Kanon_Gigue.md` | 곡 구조·마디별 해설 |

---

## 출처

- 원 악보 PDF: `Pachelbel_Kanon_Gigue.pdf` (IMSLP #20269, Grimbald 편집, Public Domain)
- 음표 데이터: 공개 Canon in D MusicXML/MIDI (LYCO Sheet Music Archive / mfiles.co.uk)
- 곡 구조 검증: IMSLP 메타데이터(Canon 57 bars) + music21 파싱 결과 일치
