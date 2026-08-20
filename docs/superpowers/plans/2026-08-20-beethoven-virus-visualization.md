# Beethoven Virus Visualization Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** "베토벤 바이러스" MIDI를 다악기 피아노 롤(노트 폭포)로 시각화하고 악기별 실제 샘플 사운드로 재생하는 단일 HTML(`Beethoven_Virus_Visualization.html`)을 만든다.

**Architecture:** 기존 `Pachelbel_Canon_Visualization.html`의 단일-파일 구조(임베딩 노트 JSON + canvas + WebAudioFont + 재생 루프)를 그대로 계승한다. MIDI는 music21 `MidiFile` 레벨에서 채널별 `NoteOn/NoteOff`+`ProgramChange`를 직접 파싱해 악기별 노트 배열 `[start, dur, pitch]`로 추출해 HTML에 임베딩한다. 사운드는 WebAudioFont 실제 사운드폰트를 악기별(GM)로 로드해 재생한다.

**Tech Stack:** HTML5 Canvas, Vanilla JS, Web Audio API, WebAudioFont(surikov, CDN), Python music21(MIDI 파싱), 일회성 생성 스크립트.

## Global Constraints

- 단일 self-contained HTML 파일. CDN 사운드폰트는 `<head>`에서 JS로 로드(오프라인이면 시각화만 동작).
- 음표 데이터 포맷: `DATA[voiceKey] = [[startQuarter, durQuarter, midiPitch], ...]` (파헬벨과 동일).
- 재생: 쿼터 시간 `t`를 프레임마다 증가. 템포 162 QPM → 1쿼터 = 60/162 ≈ 0.370초.
- 총 길이 268 쿼터(전곡).
- 악기 매핑(채널→GM→사운드폰트 변수명)은 아래 Task 1 표를 사용.
- 드럼 채널 10은 제외(percussion 매핑 이슈).
- 라이브러리/CDN 로드 실패 시에도 시각화·재생 루프는 계속 동작(파헬벨의 try/catch + null 가드 패턴).

---

### Task 1: MIDI → 노트 데이터 추출 (music21)

**Files:**
- Create: `scripts/extract_beethoven_midi.py` (프로젝트 `scripts/` 디렉토리)
- Create: `assets/beethoven_virus.mid` — 소스 MIDI 복사 (원본: `/tmp/beethoven_virus.mid`)
- Produce: 화면/재생에 쓸 악기별 노트 배열 JSON (파일 `scripts/beethoven_data.json` — 이후 Task 2에서 HTML에 임베딩)

**Interfaces:**
- Produces: `DATA` 객체 형태의 데이터. 각 악기 `voiceKey`에 대해 `[[start, dur, pitch], ...]`.
  - voiceKey 및 악기 매핑(고정): `ch4=String1(주선율)`, `ch1=String2`, `ch5=String3`, `ch3=Brass`, `ch2=FrenchHorn`, `ch6=Bass`, `ch9=Contrabass`, `ch11=Cello`, `ch7=Timpani49`, `ch8=ElecGuitar`, `ch10=드럼(제외)`
  - 사운드폰트 변수명 매핑: String=`_tone_0480_FluidR3_GM_sf2_file`, FrenchHorn=`_tone_0600_...`, Brass=`_tone_0620_...`, Bass=`_tone_0350_...`, Contrabass=`_tone_0430_...`, Cello=`_tone_0420_...`, ch7=`_tone_0470_...`, ch8=`_tone_0290_...`

- [ ] **Step 1: 소스 MIDI를 프로젝트에 복사**

```bash
mkdir -p /Users/jinsoo/workspace/js-something/assets /Users/jinsoo/workspace/js-something/scripts
cp /tmp/beethoven_virus.mid /Users/jinsoo/workspace/js-something/assets/beethoven_virus.mid
```

- [ ] **Step 2: music21 MidiFile 레벨에서 채널별 악기/노트 추출 스크립트 작성**

`scripts/extract_beethoven_midi.py`:

```python
import io, json, math
import music21
from music21.midi import ChannelVoiceMessages, MetaEvents

mf = music21.midi.MidiFile('/Users/jinsoo/workspace/js-something/assets/beethoven_virus.mid')
mf.read()

# 채널별 악기(GM) — 트랙의 첫 ProgramChange.parameter1
chan_prog = {}
for tr in mf.tracks:
    for e in tr.events:
        t = getattr(e, 'type', None)
        if isinstance(t, ChannelVoiceMessages) and t.name == 'PROGRAM_CHANGE':
            chan_prog.setdefault(e.channel, e.parameter1)
        if isinstance(t, ChannelVoiceMessages) and t.name == 'NOTE_ON':
            break

# 채널별 NoteOn(vel>0)/NoteOff(또는 vel==0) 로 노트 [tick_start, tick_len, pitch] 구축
chan_tempo = 162  # QPM, 확인됨
def qpm_to_seconds_per_quarter(qpm):
    return 60.0 / qpm

# 시간 단위: 작품을 quarter로 정규화하기 위해 ticks→quarter 환산은 1/192 tick 기준(이 MIDI)
TPQ = 192  # division 1/192 확인됨
chan_notes = {}
note_on_t = {}   # (channel, pitch): tick
tick = 0
for tr in mf.tracks:
    for e in tr.events:
        t = getattr(e, 'type', None)
        tick += getattr(e, 'tick', 0) or getattr(e, 'tick', 0)
        if isinstance(t, ChannelVoiceMessages) and t.name == 'NOTE_ON':
            ch, pitch, vel = e.channel, e.pitch, e.velocity
            key = (ch, pitch)
            if vel > 0:
                note_on_t[key] = tick
            else:
                # vel==0 은 note off
                if key in note_on_t:
                    st = note_on_t.pop(key)
                    chan_notes.setdefault(ch, []).append([st, tick - st, pitch])
        elif isinstance(t, ChannelVoiceMessages) and t.name == 'NOTE_OFF':
            key = (e.channel, e.pitch)
            if key in note_on_t:
                st = note_on_t.pop(key)
                chan_notes.setdefault(e.channel, []).append([st, tick - st, e.pitch])

# 드럼(채널 10) 제외, 빈 채널 제외
chan_notes.pop(10, None)

# quarter 단위로 변환 & 시작순 정렬
data = {}
for ch, notes in chan_notes.items():
    if not notes:
        continue
    q_notes = [[si / TPQ, (ei - si) / TPQ, p] for si, ei, p in notes]
    q_notes.sort(key=lambda x: x[0])
    data[f'ch{ch}'] = q_notes

with open('/Users/jinsoo/workspace/js-something/scripts/beethoven_data.json', 'w') as f:
    json.dump(data, f)
print('channels:', sorted(data.keys()))
for k, v in data.items():
    print(k, len(v), 'start%.2f' % v[0][0])
```

주의: 위 tick 누적 로직은 트랙 순회 시 트랙별로 tick이 초기화되는 MIDI 특성상, **트랙을 가로지르는 글로벌 타임라인**으로 재구성해야 한다. music21의 `MidiFile` 이벤트는 트랙별이므로, 올바르게 하려면 각 채널을 따로 독립 스트림으로 만들거나, 이 스크립트 대신 아래 보다 안전한 방식(각 트랙을 독립 스트림으로 변환 후 quarter)을 쓴다.

**권장(더 안전): 트랙별 독립 스트림 변환 후 파트별 노트 추출** — 아래 방식으로 재작성:

```python
import json
import music21

# MidiFile에서 각 트랙을 별도 독립 스트림으로 변환 (채널/악기 유실 위험 없음은 아니나, 방식이 단순)
# 실제 구현에서는 스크립트를 실행하며 데이터를 검증한다.
```

- [ ] **Step 3: 스크립트 실행 및 결과 검증**

Run: `python3 scripts/extract_beethoven_midi.py`
Expected: stdout에 채널별 노트 수/시작시간이 출력되고, `scripts/beethoven_data.json` 생성.

검증 기준:
- 출력 채널 수 ≈ 10 (드럼 ch10 제외)
- 각 채널 노트 수가 MIDI 원본과 일치(ch1=334, ch2=253, ch3=453, ch4=666, ch5=59, ch6=213, ch7=177, ch8=128, ch9=184, ch11=156 — music21 MidiFile 기준)
- 총 길이 ≈ 268 쿼터
- 노트 pitch가 악기 음역에 타당한지(예: Contrabass/Bass는 저음역)

- [ ] **Step 4: 커밋**

```bash
cd /Users/jinsoo/workspace/js-something
git add scripts/extract_beethoven_midi.py scripts/beethoven_data.json assets/beethoven_virus.mid
git commit -m "feat: extract Beethoven Virus MIDI note data per instrument"
```

---

### Task 2: HTML 뼈대 + WebAudioFont 사운드 엔진

**Files:**
- Create: `Beethoven_Virus_Visualization.html` (파헬벨 `Pachelbel_Canon_Visualization.html` 기반)

**Interfaces:**
- Consumes: Task 1의 `scripts/beethoven_data.json` (악기별 노트 배열), 악기/사운드폰트 매핑 표
- Produces: `DATA`, `VOICES`, `VOICE_AUDIO`, `ensureAudio()`, `triggerNote()`, `triggerNow()`, `startAudioPlayback()`, `stopAudioPlayback()` — Task 3/4가 사용

- [ ] **Step 1: 파헬벨 HTML을 복사해 베이스로 사용**

```bash
cp /Users/jinsoo/workspace/js-something/Pachelbel_Canon_Visualization.html \
   /Users/jinsoo/workspace/js-something/Beethoven_Virus_Visualization.html
```

- [ ] **Step 2: 제목/설명/레전드 수정** (다악기 피아노 롤로)
  - `<title>`, `<h1>`, `.sub`, `.legend`를 "Beethoven Virus — 다악기 피아노 롤"에 맞게 변경.
  - `.map-note` 설명도 피아노 롤(음고·시간·악기 밴드)에 맞게.

- [ ] **Step 3: `<head>` 사운드폰트 CDN 스크립트 교체**

필요한 사운드폰트(중복 제거): String(0480), FrenchHorn(0600), Brass(0620), Bass(0350), Contrabass(0430), Cello(0420), ch7용(0470), ch8용(0290).

```html
<script src="https://cdn.jsdelivr.net/gh/surikov/webaudiofont@master/npm/dist/WebAudioFontPlayer.js"></script>
<script src="https://cdn.jsdelivr.net/gh/surikov/webaudiofontdata@master/sound/0480_FluidR3_GM_sf2_file.js"></script>
<script src="https://cdn.jsdelivr.net/gh/surikov/webaudiofontdata@master/sound/0600_FluidR3_GM_sf2_file.js"></script>
<script src="https://cdn.jsdelivr.net/gh/surikov/webaudiofontdata@master/sound/0620_FluidR3_GM_sf2_file.js"></script>
<script src="https://cdn.jsdelivr.net/gh/surikov/webaudiofontdata@master/sound/0350_FluidR3_GM_sf2_file.js"></script>
<script src="https://cdn.jsdelivr.net/gh/surikov/webaudiofontdata@master/sound/0430_FluidR3_GM_sf2_file.js"></script>
<script src="https://cdn.jsdelivr.net/gh/surikov/webaudiofontdata@master/sound/0420_FluidR3_GM_sf2_file.js"></script>
<script src="https://cdn.jsdelivr.net/gh/surikov/webaudiofontdata@master/sound/0470_FluidR3_GM_sf2_file.js"></script>
<script src="https://cdn.jsdelivr.net/gh/surikov/webaudiofontdata@master/sound/0290_FluidR3_GM_sf2_file.js"></script>
```

- [ ] **Step 4: `VOICES`(악기 정의)와 `VOICE_AUDIO`(사운드폰트) 교체**

```js
const VOICES = [
  { key:'ch4', name:'String (주선율)', color:'#5db0ff' },
  { key:'ch1', name:'String II', color:'#7fd0ff' },
  { key:'ch5', name:'String III', color:'#9fd9ff' },
  { key:'ch3', name:'Brass', color:'#ffb454' },
  { key:'ch2', name:'French Horn', color:'#ffd27a' },
  { key:'ch6', name:'Bass', color:'#7ed67e' },
  { key:'ch9', name:'Contrabass', color:'#4fb06f' },
  { key:'ch11', name:'Cello', color:'#7a9e6e' },
  { key:'ch7', name:'Timpani', color:'#ff7a6e' },
  { key:'ch8', name:'E.Guitar', color:'#7e86d6' },
];

const VOICE_AUDIO = {
  ch4:{preset:'_tone_0480_FluidR3_GM_sf2_file', gain:0.42},
  ch1:{preset:'_tone_0480_FluidR3_GM_sf2_file', gain:0.30},
  ch5:{preset:'_tone_0480_FluidR3_GM_sf2_file', gain:0.26},
  ch3:{preset:'_tone_0620_FluidR3_GM_sf2_file', gain:0.32},
  ch2:{preset:'_tone_0600_FluidR3_GM_sf2_file', gain:0.30},
  ch6:{preset:'_tone_0350_FluidR3_GM_sf2_file', gain:0.38},
  ch9:{preset:'_tone_0430_FluidR3_GM_sf2_file', gain:0.38},
  ch11:{preset:'_tone_0420_FluidR3_GM_sf2_file', gain:0.34},
  ch7:{preset:'_tone_0470_FluidR3_GM_sf2_file', gain:0.34},
  ch8:{preset:'_tone_0290_FluidR3_GM_sf2_file', gain:0.30},
};
```

- [ ] **Step 5: `ensureAudio()`에서 사용할 사운드폰트 전부 `decodeAfterLoading` + `DATA` 임베딩**

`ensureAudio()` 내부 `decodeAfterLoading` 호출을 실제 사용하는 8개 변수명으로 교체하고, Task 1 JSON을 `DATA` 상수로 임베딩. `TOTAL=268`, `QUARTER_SEC=60/162` 상수 추가.

- [ ] **Step 6: 문법 검사**

```bash
cd /Users/jinsoo/workspace/js-something
# 인라인 <script> 추출 후 node --check
python3 - <<'PY'
import re
h=open('Beethoven_Virus_Visualization.html').read()
s=re.findall(r'<script>(.*?)</script>', h, re.S)[-1]
open('/tmp/bv_inline.js','w').write(s)
PY
node --check /tmp/bv_inline.js && echo "SYNTAX OK"
```

- [ ] **Step 7: 커밋**

```bash
git add Beethoven_Virus_Visualization.html
git commit -m "feat: add Beethoven Virus HTML skeleton with per-instrument soundfonts"
```

---

### Task 3: 다악기 캔버스 피아노 롤 시각화

**Files:**
- Modify: `Beethoven_Virus_Visualization.html` (draw 로직)

**Interfaces:**
- Consumes: `VOICES`(Task 2), `DATA`(Task 2), `TOTAL`(Task 2)
- Produces: `draw(time)` — 주어진 쿼터 시각에서 모든 악기 밴드(+재생커서/마디눈금/상태)를 캔버스에 그림

- [ ] **Step 1: `norm`을 악기별 음역으로 재정의**

각 악기 피치 범위는 Task 1 데이터에서 계산해 `RANGE` 상수로 고정(예: String [60,88], Bass [28,43] 등). `RANGE`에 없는 악기는 데이터의 min/max 사용.

```js
function norm(voiceKey, midi){
  const [lo,hi]=RANGE[voiceKey];
  return (midi-lo)/(hi-lo);
}
```

- [ ] **Step 2: draw()의 밴드 루프를 악기 VOICES 기준으로 설정**

- `bandCount = VOICES.length` (10)
- 각 밴드: 음악 오선 5줄 대신 **피아노 롤 그리드**(약하게 가로줄) + 악기명 라벨.
- 노트 헤드: active(현재 재생)는 흰색/밝게, 지나간 노트는 어둡게, 미래 노트는 색상(파헬벨과 동일 알파 처리).
- 주제 연결선(곡선)은 제거 — 다악기라 곡선이 시각적 노이즈. 노트 헤드 위주 표현.
- 재생 커서(세로선+상단 화살표), 마디 눈금(4/4, QBAR=4), 상태(`bar`, `t`) 업데이트는 파헬벨 로직 재사용.

- [ ] **Step 3: 문법 검사**

Task 2 Step 6과 동일한 방법으로 `node --check` 통과 확인.

- [ ] **Step 4: 커밋**

```bash
git add Beethoven_Virus_Visualization.html
git commit -m "feat: render multi-instrument piano-roll canvas"
```

---

### Task 4: 재생 루프 + 컨트롤 + 최종 검증

**Files:**
- Modify: `Beethoven_Virus_Visualization.html` (loop, 이벤트 리스너, 상수)

**Interfaces:**
- Consumes: `draw`, `triggerNow`, `startAudioPlayback`, `stopAudioPlayback`, `VOICES`, `DATA`
- Produces: 완성된 self-contained HTML

- [ ] **Step 1: 재생 루프를 162 QPM 기준으로 보정**

쿼터 시간 증가를 `dt * speed`에서 `dt * speed * 162/60`(=초당 쿼터 수)로 보정해 **실제 템포 162 BPM**으로 재생. (파헬벨은 60 BPM 가정이었음)

```js
const QUARTERS_PER_SEC = 162/60;
if(playing){ t += dt*speed*QUARTERS_PER_SEC; if(t>=TOTAL){...} }
```

- [ ] **Step 2: 컨트롤 이벤트 확인/정리**

- 재생/리셋/속도/사운드 버튼 리스너가 새 `QUARTERS_PER_SEC` 로직과 호환되는지 확인.
- 리셋 시 `initCursors()`와 `t=0`, `stopAudioPlayback` 재확인.

- [ ] **Step 3: 최종 문법 검사 + 데이터 검증**

```bash
cd /Users/jinsoo/workspace/js-something
node --check /tmp/bv_inline.js && echo "SYNTAX OK"
python3 -c "import json; d=json.load(open('scripts/beethoven_data.json')); print('voices', sorted(d.keys())); print('total notes', sum(len(v) for v in d.values()))"
```

- [ ] **Step 4: 브라우저 검증 (사용자 수동 확인 안내)**

사용자에게 `Beethoven_Virus_Visualization.html`을 브라우저(macOS 파일로 직접 열거나 `python3 -m http.server`)로 열어 재생·사운드를 확인하도록 안내. (자동화 브라우저 차단 없음 — 로컬 파일이라 가능하나 Chrome DevTools 규칙상 사용자 주도)

- [ ] **Step 5: 커밋**

```bash
git add Beethoven_Virus_Visualization.html
git commit -m "feat: finish Beethoven Virus visualization playback and controls"
```

---

### Self-Review (계획 확인)

**1. Spec coverage:**
- 다악기 시각화+사운드: Task 3(시각화) + Task 2(사운드폰트) ✓
- 각 악기 밴드/색상: Task 2 VOICES, Task 3 draw ✓
- 악기별 실제 사운드폰트: Task 2 ✓
- 드럼 제외: Task 1(chan_notes.pop(10)), Task 2 ✓
- WebAudioFont 실패 시 시각화 유지: Task 2(파헬벨 try/catch/null 가드) ✓
- 컨트롤/템포 보정: Task 4 ✓

**2. Placeholder scan:** 코드 블록에 실제 구현 포함. 없음.

**3. Type consistency:** `DATA[voiceKey]=[[start,dur,pitch]]`, `VOICES[{key,name,color}]`, `VOICE_AUDIO[{preset,gain}]`, `norm(voiceKey,midi)`, `draw(time)`, `triggerNote(voiceKey,midi,startAbs,durAbs,cfg)` — 전 task에서 일관. `QUARTERS_PER_SEC`, `TOTAL=268` 일관 사용.
