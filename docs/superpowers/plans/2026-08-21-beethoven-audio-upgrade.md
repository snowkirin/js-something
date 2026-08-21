# Beethoven Virus 사운드 업그레이드 구현 계획

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** 키빔 조기 플래시 버그를 수정하고, 오디오 엔진을 smplr 1.0.0 + MusyngKite로 교체하며, 리버브·팬·컴프레서 튜닝으로 음질을 끌어올린다.

**Architecture:** 단일 HTML 파일의 오디오 섹션만 재작성. WebAudioFont 8개 CDN 스크립트를 제거하고 동적 `import()`로 smplr을 로드. 신호 체인: `Soundfont(pan) → voiceGain → [dry→master] + [send→convolver→wet→master] → compressor → destination`. `master.gain`은 기존 뮤트 포인트 유지. 동기화 클럭 로직 무변경.

**Tech Stack:** 순수 Vanilla JS + smplr 1.0.0 (ESM 동적 import). 테스트 프레임워크 없음 — 검증은 `node --check` + 구조 grep + 사용자 브라우저 확인.

**스펙:** `docs/superpowers/specs/2026-08-21-beethoven-audio-upgrade-design.md`

## Global Constraints

- 수정 파일은 `Beethoven_Virus_Visualization.html` 하나뿐이다.
- 동기화 클럭 로직(`t` 유도, `reAnchor`, 커서/재시도)은 무변경. `triggerNow()`에서 바뀌는 것은 visAt 분리(태스크 1)와 guard/call-site 인자(태스크 2)뿐.
- `master.gain` 뮤트 semantics 유지 (재생 시작 0.9 / 정지·뮤트 0).
- 프리셋·팬 값은 스펙 표의 값을 그대로 사용.
- 각 태스크 종료 시 `node --check` 통과 확인 후 커밋 (`feat:`/`fix:` 접두사, 영어).

---

### Task 1: 키빔 조기 플래시 수정

**Files:**
- Modify: `Beethoven_Virus_Visualization.html` (`triggerNow()` 내 발음 예약 블록)

**Interfaces:**
- Consumes: 기존 `yetQ`, `secPerQ`, `latency`, `beams` 배열
- Produces: `visAt`(판정선 도달 순수 시각) — 이후 태스크가 `when` 공식을 다루지 않으므로 이후 의존 없음

- [ ] **Step 1: 발음 예약 블록 교체**

`triggerNow()` 안의 아래 블록을:

```js
      if(yetQ > -1.5){                        // 노트가 판정선 근처(미래/지나가는 동안)면
        // 노트가 판정선(n[0])에 도달하는 시각에 소리가 '귀에' 들리도록,
        // 오디오 출력 버퍼 지연(latency)만큼 앞당긴 시각(when)으로 예약한다.
        const when = AC.currentTime + (yetQ*secPerQ - latency);
        const ok=triggerNote(voice.key, n[2], when, n[1]*secPerQ, cfg);
        if(!ok){ break; }   // 실패(아직 못 재생) 시 커서를 전진시키지 않고 다음 프레임에 재시도
        beams.push({ lane:b, at:when, color:voice.color });   // 발음 순간 키빔 예약
      }
```

아래로 교체:

```js
      if(yetQ > -1.5){                        // 노트가 판정선 근처(미래/지나가는 동안)면
        // 소리는 출력 지연(latency)만큼 앞당겨 예약해 '귀 도달'을 판정선에 맞춘다.
        // 키빔은 시각 요소이므로 지연 보상 없는 순수 도달 시각(visAt)에 켠다.
        const visAt = AC.currentTime + yetQ*secPerQ;
        const when = visAt - latency;
        const ok=triggerNote(voice.key, n[2], when, n[1]*secPerQ, cfg);
        if(!ok){ break; }   // 실패(아직 못 재생) 시 커서를 전진시키지 않고 다음 프레임에 재시도
        beams.push({ lane:b, at:visAt, color:voice.color });   // 노트 도달 순간 키빔
      }
```

- [ ] **Step 2: 문법 검사**

```bash
node -e "
const fs=require('fs');
const html=fs.readFileSync('Beethoven_Virus_Visualization.html','utf8');
const blocks=[...html.matchAll(/<script>([\s\S]*?)<\/script>/g)];
fs.writeFileSync('/var/folders/fr/4_tpg_qj2771bbrf5jmf1ht40000gn/T/opencode/inline.js', blocks[blocks.length-1][1]);
"
node --check /var/folders/fr/4_tpg_qj2771bbrf5jmf1ht40000gn/T/opencode/inline.js && echo "SYNTAX OK"
grep -n "at:visAt" Beethoven_Virus_Visualization.html
```

Expected: `SYNTAX OK`, `beams.push({ lane:b, at:visAt, ... })` 1건 매칭.

- [ ] **Step 3: Commit**

```bash
git add Beethoven_Virus_Visualization.html
git commit -m "fix: fire key beam at visual judge-line arrival, not latency-compensated audio time"
```

---

### Task 2: smplr 엔진 교체

**Files:**
- Modify: `Beethoven_Virus_Visualization.html` (`<head>` script 태그, 오디오 상태 변수, `VOICE_AUDIO`, `ensureAudio()`, `triggerNote()`, `allSoundsReady()`, `stopPlayback()`, `triggerNow()` guard/call-site, `loop()` 로딩 표시)

**Interfaces:**
- Consumes: Task 1의 `visAt`/`when` 구조 (변경 없음)
- Produces: `instruments`(voiceKey → Soundfont 인스턴스 배열), `audioReadyFlag`, `audioUnavailable`, `loadProgress` — Task 3이 `ensureAudio()`의 체인에 리버브를 추가할 때 이 구조 위에 작업

- [ ] **Step 1: WebAudioFont script 태그 삭제**

`<head>`에서 아래 8개 `<script src="https://cdn.jsdelivr.net/gh/surikov/...">` 행을 모두 삭제한다 (WebAudioFontPlayer.js 포함).

- [ ] **Step 2: 오디오 상태 변수와 VOICE_AUDIO 교체**

```js
/* ---- smplr : 고품질 사운드폰트 샘플러 ---- */
let AC=null, master=null;
let smplr=null;              // 동적 import한 smplr 모듈
let instruments=null;        // { voiceKey: [Soundfont 인스턴스...] } (레이어 지원)
let audioLoadPromise=null;   // 전체 샘플 로딩 Promise
let audioReadyFlag=false;    // 모든 악기 준비 완료
let audioUnavailable=false;  // 로드 실패 → 무음 시각화 폴백
let loadProgress={loaded:0,total:0};   // 로딩 진행률 합산 카운터
// 성부별 악기(MusyngKite 프리셋) / 음량 / 스테레오 팬(오케스트라 세팅)
const VOICE_AUDIO = {
  ch4:{ presets:['string_ensemble_1','string_ensemble_2'], gain:0.42, pan:0 },
  ch1:{ presets:['string_ensemble_1'], gain:0.30, pan:-0.45 },
  ch5:{ presets:['string_ensemble_1'], gain:0.26, pan:0.45 },
  ch3:{ presets:['synth_brass_1'], gain:0.32, pan:0.35 },
  ch2:{ presets:['french_horn'], gain:0.30, pan:-0.25 },
  ch6:{ presets:['electric_bass_finger'], gain:0.38, pan:0 },
  ch9:{ presets:['contrabass'], gain:0.38, pan:-0.30 },
  ch11:{ presets:['cello'], gain:0.34, pan:0.30 },
  ch7:{ presets:['timpani'], gain:0.34, pan:-0.10 },
  ch8:{ presets:['overdriven_guitar'], gain:0.30, pan:0.20 },
};
```

기존 `let WafPlayer=null;`과 구 WebAudioFont 주석/VOICE_AUDIO는 완전히 제거한다.

- [ ] **Step 3: ensureAudio() 교체**

```js
function ensureAudio(){
  if(!AC){
    AC=new (window.AudioContext||window.webkitAudioContext)();
    master=AC.createGain();
    master.gain.value=0.0;           // start silent, ramp on play
    // gentle master compressor to avoid clipping
    const comp=AC.createDynamicsCompressor();
    master.connect(comp); comp.connect(AC.destination);
  }
  if(AC.state==='suspended') AC.resume();
  if(!audioLoadPromise && !audioUnavailable){
    audioLoadPromise=(async()=>{
      try{
        smplr=await import('https://cdn.jsdelivr.net/npm/smplr@1.0.0/+esm');
        instruments={};
        const progMap={};
        const proms=[];
        for(const v of VOICES){
          const cfg=VOICE_AUDIO[v.key];
          const vg=AC.createGain();
          vg.gain.value=cfg.gain;
          vg.connect(master);
          instruments[v.key]=cfg.presets.map((p,i)=>{
            const key=v.key+'_'+i;
            const inst=smplr.Soundfont(AC,{
              instrument:p, pan:cfg.pan, destination:vg,
              onLoadProgress:({loaded,total})=>{
                progMap[key]={loaded,total};
                let L=0,T=0;
                for(const k in progMap){ L+=progMap[k].loaded; T+=progMap[k].total; }
                loadProgress={loaded:L,total:T};
              }
            });
            proms.push(inst.ready);
            return inst;
          });
        }
        await Promise.all(proms);
      }catch(e){
        console.warn('smplr 로드 실패, 무음 시각화로 폴백합니다.', e);
        audioUnavailable=true;
      }
    })();
    audioLoadPromise.then(()=>{ audioReadyFlag=true; });
  }
  return AC;
}
```

- [ ] **Step 4: triggerNote() 교체 및 call-site 정리**

```js
function triggerNote(voiceKey, midi, startAbs, durAbs){
  // 아직 샘플러가 준비되지 않았으면 false (호출부가 커서를 전진시키지 않고 재시도)
  if(!instruments || !instruments[voiceKey]) return false;
  for(const inst of instruments[voiceKey]){
    inst.start({ note:midi, velocity:100, time:startAbs, duration:Math.max(0.15,durAbs) });
  }
  return true;
}
```

`triggerNow()` 내 관련 세 곳 — per-voice 루프 상단의 `const cfg=VOICE_AUDIO[voice.key];` 선언을 **삭제**(남는 사용처가 없어짐)하고, guard와 call-site를 교체:

```js
    if(!WafPlayer || !WafPlayer.loader.loaded(cfg.preset)) continue;
```
→
```js
    if(!instruments) continue;
```

```js
        const ok=triggerNote(voice.key, n[2], when, n[1]*secPerQ, cfg);
```
→
```js
        const ok=triggerNote(voice.key, n[2], when, n[1]*secPerQ);
```

- [ ] **Step 5: allSoundsReady() / stopPlayback() 교체**

```js
function allSoundsReady(){
  if(!AC) return false;
  // 로드 자체가 실패한 환경(CDN 차단 등)이면 무음 재생으로 폴백.
  // 재생 자체를 막으면 AC 클럭 기반 시각화도 시작할 수 없다.
  return audioReadyFlag || audioUnavailable;
}
```

`stopPlayback()` 내:
```js
  if(WafPlayer && AC) WafPlayer.cancelQueue(AC);
```
→
```js
  if(instruments){ for(const k in instruments){ for(const inst of instruments[k]) inst.stop(); } }
```

- [ ] **Step 6: loop() 로딩 진행률 표시**

`loop()`의 loadWaiting 분기를:

```js
  if(loadWaiting && !playing){
    if(allSoundsReady()){
      loadWaiting = false;
      startPlayback();
      playBtn.textContent = '⏸ 일시정지';
    }else if(loadProgress.total>0){
      const pct=Math.round(loadProgress.loaded/loadProgress.total*100);
      playBtn.textContent='⏳ 사운드 로딩 중... '+pct+'%';
    }
  }
```

- [ ] **Step 7: 문법 검사 + 잔존 참조 확인**

```bash
node -e "
const fs=require('fs');
const html=fs.readFileSync('Beethoven_Virus_Visualization.html','utf8');
const blocks=[...html.matchAll(/<script>([\s\S]*?)<\/script>/g)];
fs.writeFileSync('/var/folders/fr/4_tpg_qj2771bbrf5jmf1ht40000gn/T/opencode/inline.js', blocks[blocks.length-1][1]);
"
node --check /var/folders/fr/4_tpg_qj2771bbrf5jmf1ht40000gn/T/opencode/inline.js && echo "SYNTAX OK"
grep -c "WafPlayer\|WebAudioFont" Beethoven_Virus_Visualization.html || echo "CLEAN"
grep -c "<script src=" Beethoven_Virus_Visualization.html || echo "no external scripts"
grep -c "smplr@1.0.0" Beethoven_Virus_Visualization.html
```

Expected: `SYNTAX OK`, WafPlayer/WebAudioFont 잔존 `CLEAN`(0건), 외부 script 태그 0건, smplr import 1건.

- [ ] **Step 8: Commit**

```bash
git add Beethoven_Virus_Visualization.html
git commit -m "feat: replace WebAudioFont engine with smplr MusyngKite soundfonts and stereo panning"
```

---

### Task 3: 리버브 + 컴프레서 튜닝

**Files:**
- Modify: `Beethoven_Virus_Visualization.html` (오디오 상태 변수, `ensureAudio()`, voice 게인 연결부)

**Interfaces:**
- Consumes: Task 2의 `ensureAudio()` 체인(`vg.connect(master)`), `master` 뮤트 노드
- Produces: `reverbSend`/`convolver`/`wetGain` 노드와 `makeHallIR()` 함수 — 이후 의존 없음

- [ ] **Step 1: 상태 변수 추가**

Task 2에서 만든 오디오 상태 변수 블록에 한 줄 추가:

```js
let reverbSend=null, convolver=null, wetGain=null;   // 홀 리버브 체인
```

- [ ] **Step 2: makeHallIR() 함수 추가**

`ensureAudio()` 위에 추가:

```js
// 합성 홀 리버브 IR : 스테레오 노이즈를 거듭제곱 감쇠시켜 잔향 꼬리를 만든다.
function makeHallIR(ac, seconds){
  const rate=ac.sampleRate, len=Math.max(1, Math.floor(rate*seconds));
  const buf=ac.createBuffer(2, len, rate);
  for(let ch=0; ch<2; ch++){
    const d=buf.getChannelData(ch);
    for(let i=0;i<len;i++){ d[i]=(Math.random()*2-1)*Math.pow(1-i/len, 2.5); }
  }
  return buf;
}
```

- [ ] **Step 3: ensureAudio() 체인 확장**

컴프레서 생성부를:

```js
    // gentle master compressor to avoid clipping
    const comp=AC.createDynamicsCompressor();
    master.connect(comp); comp.connect(AC.destination);
```

아래로 교체:

```js
    // master compressor : threshold/ratio 튜닝으로 묶되 과도한 스쿼시 방지
    const comp=AC.createDynamicsCompressor();
    comp.threshold.value=-18; comp.knee.value=20; comp.ratio.value=3;
    comp.attack.value=0.004; comp.release.value=0.24;
    master.connect(comp); comp.connect(AC.destination);
    // 합성 홀 리버브 : dry(master)와 별도로 send → convolver → wet → master 귀환
    reverbSend=AC.createGain(); reverbSend.gain.value=1;
    convolver=AC.createConvolver(); convolver.buffer=makeHallIR(AC, 1.8);
    wetGain=AC.createGain(); wetGain.gain.value=0.35;
    reverbSend.connect(convolver); convolver.connect(wetGain); wetGain.connect(master);
```

voice 게인 연결부(Task 2에서 만든 `vg.connect(master);`)를:

```js
          vg.connect(master);
          vg.connect(reverbSend);
```

으로 교체한다 (dry+send 병렬).

- [ ] **Step 4: 문법 검사**

```bash
node -e "
const fs=require('fs');
const html=fs.readFileSync('Beethoven_Virus_Visualization.html','utf8');
const blocks=[...html.matchAll(/<script>([\s\S]*?)<\/script>/g)];
fs.writeFileSync('/var/folders/fr/4_tpg_qj2771bbrf5jmf1ht40000gn/T/opencode/inline.js', blocks[blocks.length-1][1]);
"
node --check /var/folders/fr/4_tpg_qj2771bbrf5jmf1ht40000gn/T/opencode/inline.js && echo "SYNTAX OK"
grep -n "reverbSend\|makeHallIR" Beethoven_Virus_Visualization.html | wc -l
```

Expected: `SYNTAX OK`, reverbSend/makeHallIR 등장 8회 내외(선언 1, 함수 1, connect 3, vg.send 1, IR 호출 1 등).

- [ ] **Step 5: Commit**

```bash
git add Beethoven_Virus_Visualization.html
git commit -m "feat: add synthesized hall reverb and tuned master compression"
```

---

### Task 4: 사용자 브라우저 확인 (수동)

**Files:** 없음 (검증만)

- [ ] **Step 1: 사용자에게 새로고침 요청**

Orca 브라우저에서 페이지를 새로고침해 다음을 확인해 달라고 안내한다:
1. 재생 버튼 클릭 시 로딩 진행률(`⏳ ... NN%`)이 올라가고 완료 후 자동 재생되는지
2. 음색이 이전보다 풍성하고(MusyngKite + 스트링 레이어), 잔향(홀 느낌)과 좌우 스테레오 감이 있는지
3. 키빔 플래시가 노트가 now선에 닿는 순간에 켜지는지 (조기 플래시 해소)
4. 일시정지/재개·속도 변경·리셋에서 소리와 시각 싱크가 깨지지 않는지

문제가 보이면 피드백을 받아 수정한다. 확인이 끝나면 이 계획은 완료된다.
