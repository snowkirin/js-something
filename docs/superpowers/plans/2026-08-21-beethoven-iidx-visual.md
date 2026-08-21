# Beethoven Virus IIDX 비주얼 리스타일 구현 계획

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** `Beethoven_Virus_Visualization.html`의 노트 렌더링을 IIDX 스타일(바 노트 + 레인 커버 + 키빔 플래시)로 교체한다. 동기화·오디오 로직은 무변경.

**Architecture:** 단일 HTML 파일의 `draw()` 캔버스 렌더링만 수정. 키빔은 `triggerNow()`에서 발음 예약 시각(`when`)을 `beams[]`에 기록하고, `draw()`에서 AC 클럭이 `at`에 도달한 빔을 감쇠 렌더. 렌더 순서: 레인 배경/그리드 → 노트 → 레인 커버 → 키빔 → 판정선/라벨.

**Tech Stack:** 순수 Canvas 2D + Vanilla JS. 테스트 프레임워크 없음 — 검증은 `node --check`(문법) + `node` 원라이너 시뮬레이션(로직) + 사용자 브라우저 육안 확인.

**스펙:** `docs/superpowers/specs/2026-08-21-beethoven-iidx-visual-design.md`

## Global Constraints

- 수정 파일은 `Beethoven_Virus_Visualization.html` 하나뿐이다 (단일 파일 유지).
- 클럭 동기화·오디오 스케줄링 로직 무변경: `triggerNow()`는 `when` 계산·커서·재시도 로직 그대로, `beams.push` 한 줄만 추가 허용.
- 10개 악기 레인, 악기별 색상(`VOICES[].color`), 조작부(재생/리셋/속도/사운드), 카운트인 리드인 유지.
- 하단 키 버튼 UI, 판정 텍스트는 만들지 않는다 (비목표).
- 각 태스크 종료 시 `node --check` 통과를 확인하고 커밋한다.
- 커밋 메시지는 저장소 관례(`feat:`/`fix:`/`docs:` 접두사, 영어)를 따른다.

---

### Task 1: 바 노트 교체 + `norm()`/`RANGE` 제거

**Files:**
- Modify: `Beethoven_Virus_Visualization.html` (노트 렌더 루프, `NOTE_H` 상수, `RANGE`/`norm` 블록)

**Interfaces:**
- Consumes: 기존 `draw(time)` 내 노트 루프(`ahead`/`active`/`played` 계산 로직 — 그대로 유지)
- Produces: `NOTE_BAR_H = 7` 상수 (Task 2/3이 참조하는 `draw()` 구조는 변하지 않음)

- [ ] **Step 1: 상수 교체**

`NOTE_H` 선언(주석 포함)을 찾아 교체:

```js
// 변경 전
const NOTE_H = 5;        // 노트 반지름(px)
// 변경 후
const NOTE_BAR_H = 7;    // 노트 바 높이(px)
```

- [ ] **Step 2: `RANGE` 상수와 `norm()` 함수 삭제**

아래 블록 전체(주석 2줄 포함)를 삭제한다:

```js
// 임베디드 데이터에서 계산한 각 악기의 실제 음역 (낮은 미디 ~ 높은 미디, ±2 패딩)
const RANGE = {
  ch4:[50,94], ch1:[43,84], ch5:[38,57],
  ch3:[38,64], ch2:[43,72],
  ch6:[26,45], ch9:[58,90], ch11:[49,90],
  ch7:[26,54], ch8:[26,54]
};
// 미디 -> 밴드 내 수직 위치 (마디 내부 정규화, 0=아래/低, 1=위/高)
function norm(voice, midi){ const [lo,hi]=RANGE[voice]||[40,90]; const v=(midi-lo)/(hi-lo); return Math.max(0, Math.min(1, v)); }
```

- [ ] **Step 3: 노트 렌더 루프를 바 노트로 교체**

`draw()` 안의 노트 루프에서 `nx`(x 오프셋) 계산과 `arc` 렌더를 제거하고 rect로 바꾼다. `ahead`/`active`/`played` 계산과 알파 로직은 그대로 유지:

```js
    // 노트 : 세로로 떨어지는 IIDX식 가로 바. y = 판정선 + (시작쿼터 - 현재쿼터)*PX_PER_Q
    //  미래(n0>time) = 판정선 위, 과거(n0<time) = 판정선 아래로 내려감
    for(let i=0;i<notes.length;i++){
      const n=notes[i];
      const ahead = n[0] - time;
      if(ahead > LOOKAHEAD) break;                 // 너무 미래는 그리지 않음
      const ny = judgeY - ahead*PX_PER_Q;          // 미래(ahead>0)=위, 과거(ahead<0)=아래(떨어져 지나감)
      if(ny < LABEL_H) continue;                   // 라벨 위는 그리지 않음
      // 판정: 노트 시작(n0)이 판정선(time)을 지나는 순간 = 재생 순간. 즉 ahead(=n0-time)가 0에서 -n1로 진행.
      //  이 구간에서만 하이라이트해 시각과 청각(실제 재생 시점)을 동기화.
      const active = (ahead <= 0 && ahead > -n[1]);
      const played = ahead <= -n[1];
      ctx.globalAlpha = active ? 1 : (played?0.14:0.75);
      ctx.fillStyle = active? '#ffffff' : voice.color;
      ctx.fillRect(lx+2, ny-NOTE_BAR_H/2, laneW-4, NOTE_BAR_H);
      if(active){
        ctx.strokeStyle='rgba(255,255,255,0.9)'; ctx.lineWidth=1.5;
        ctx.strokeRect(lx+2, ny-NOTE_BAR_H/2, laneW-4, NOTE_BAR_H);
      }
    }
    ctx.globalAlpha=1;
```

- [ ] **Step 4: 문법 검사 + 잔존 참조 확인**

```bash
node -e "
const fs=require('fs');
const html=fs.readFileSync('Beethoven_Virus_Visualization.html','utf8');
const blocks=[...html.matchAll(/<script>([\s\S]*?)<\/script>/g)];
fs.writeFileSync('/var/folders/fr/4_tpg_qj2771bbrf5jmf1ht40000gn/T/opencode/inline.js', blocks[blocks.length-1][1]);
"
node --check /var/folders/fr/4_tpg_qj2771bbrf5jmf1ht40000gn/T/opencode/inline.js
grep -nE 'norm\(|RANGE|NOTE_H([^_]|$)' Beethoven_Virus_Visualization.html || echo "CLEAN"
```

Expected: `SYNTAX OK`(node --check 에러 없음), grep 결과 `CLEAN` (`NOTE_H([^_]|$)`는 `NOTE_BAR_H`를 매칭하지 않음).

- [ ] **Step 5: Commit**

```bash
git add Beethoven_Virus_Visualization.html
git commit -m "feat: replace dot notes with IIDX-style bar notes"
```

---

### Task 2: 레인 커버 그라데이션

**Files:**
- Modify: `Beethoven_Virus_Visualization.html` (`draw()` — 레인 루프 종료와 판정선 렌더 사이)

**Interfaces:**
- Consumes: `draw()`의 `x0`, `span`, `judgeY`, `LABEL_H`, `PX_PER_Q` (기존 지역 변수/상수)
- Produces: 렌더 순서 "노트 → 커버 → 판정선" (Task 3의 키빔은 커버와 판정선 사이에 삽입됨)

- [ ] **Step 1: 커버 렌더 코드 삽입**

`draw()`에서 레인 `for` 루프가 끝나고 `ctx.globalAlpha=1;` 뒤, `// 판정선 (현재 시점)` 주석 블록 직전에 삽입:

```js
  // 레인 커버 : 상단을 어둡게 덮는 IIDX식 깊이감 오버레이. 노트 위, 판정선 아래에 깔린다.
  const coverBot = judgeY - 2*PX_PER_Q;   // 판정선 위 2쿼터 지점까지 서서히 투명해진다
  const coverGrad = ctx.createLinearGradient(0, LABEL_H, 0, coverBot);
  coverGrad.addColorStop(0, 'rgba(0,0,0,0.88)');
  coverGrad.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.fillStyle = coverGrad;
  ctx.fillRect(x0, LABEL_H, span, coverBot - LABEL_H);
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
```

Expected: `SYNTAX OK`

- [ ] **Step 3: Commit**

```bash
git add Beethoven_Virus_Visualization.html
git commit -m "feat: add IIDX-style lane cover gradient overlay"
```

---

### Task 3: 키빔 플래시

**Files:**
- Modify: `Beethoven_Virus_Visualization.html` (`stopPlayback()`, `triggerNow()`, `draw()`, 드로잉 상수 블록)

**Interfaces:**
- Consumes: `triggerNow()`의 `when`(발음 예약 시각, AC 클럭 초), `b`(레인 인덱스), `voice.color`; `draw()`의 `x0`, `laneW`, `judgeY`, `LOOKAHEAD`, `PX_PER_Q`; Task 2가 만든 렌더 순서(커버와 판정선 사이)
- Produces: `beams` 배열(`{ lane:number, at:number, color:string }`), `BEAM_DUR = 0.25` 상수

- [ ] **Step 1: 빔 수명주기 시뮬레이션 작성 및 실행 (선검증)**

빔 렌더/정리 로직과 동일한 조건식을 node로 먼저 검증한다:

```bash
node -e "
const BEAM_DUR = 0.25;
let beams = [];
let clock = 10.0;                       // 모의 AC.currentTime
function push(at, color){ beams.push({ lane:1, at, color }); }
function render(){                      // draw()의 루프와 동일한 조건/제거 순서
  let shown = 0;
  for(let i=beams.length-1;i>=0;i--){
    const bm = beams[i];
    const e = clock - bm.at;
    if(e > BEAM_DUR){ beams.splice(i,1); continue; }
    if(e < 0) continue;
    shown++;
  }
  return shown;
}
push(10.1, '#5db0ff');                  // 미래 예약
clock = 10.05; console.log('at 도달 전 표시:', render(), '(기대 0)');
clock = 10.15; console.log('at 도달 후 표시:', render(), '(기대 1)');
clock = 10.30; const a1 = render(); console.log('감쇠 중 표시:', a1, '(기대 1)');
clock = 10.40; console.log('DUR 경과 후 표시:', render(), '(기대 0, beams 길이', beams.length, ')');
beams.push({lane:0, at:10.0, color:'#fff'}); beams.length = 0;   // stopPlayback 상당
console.log('클리어 후 길이:', beams.length, '(기대 0)');
"
```

Expected: `0 / 1 / 1 / 0, beams 길이 0 / 0` — 모두 기대값과 일치.

- [ ] **Step 2: 상수 및 배열 선언 추가**

드로잉 상수 블록(`const LOOKAHEAD = 14; ...` 다음)에 추가:

```js
const BEAM_DUR = 0.25;   // 키빔 지속 시간(초)
let beams = [];          // 키빔 큐 : { lane, at(발음 예약 시각, AC 클럭 초), color }
```

- [ ] **Step 3: `stopPlayback()`에 빔 클리어 추가**

```js
function stopPlayback(){
  playing = false;
  stopAudioPlayback();
  // 일시정지/정지 시 미래 예약된 노트(AHEAD_Q 치)를 취소하지 않으면
  // 재개 후 옛 타이밍에 발음되어 싱크가 어긋난다.
  if(WafPlayer && AC) WafPlayer.cancelQueue(AC);
  beams.length = 0;    // 잔여 키빔 제거
}
```

- [ ] **Step 4: `triggerNow()`에서 빔 예약**

`when` 계산 직후의 기존 코드에 `beams.push` 한 줄만 추가한다 (`when` 계산·커서·재시도 로직은 그대로):

```js
        const when = AC.currentTime + (yetQ*secPerQ - latency);
        const ok=triggerNote(voice.key, n[2], when, n[1]*secPerQ, cfg);
        if(!ok){ break; }   // 실패(아직 못 재생) 시 커서를 전진시키지 않고 다음 프레임에 재시도
        beams.push({ lane:b, at:when, color:voice.color });   // 발음 순간 키빔 예약
```

- [ ] **Step 5: `draw()`에 빔 렌더 추가**

Task 2의 커버 렌더(`ctx.fillRect(x0, LABEL_H, span, coverBot - LABEL_H);`) 직후, `// 판정선 (현재 시점)` 블록 직전에 삽입:

```js
  // 키빔 플래시 : 발음 시각(at)에 도달한 빔을 판정선에서 위로 뻗어 감쇠 렌더.
  if(AC){
    for(let i=beams.length-1;i>=0;i--){
      const bm=beams[i];
      const e = AC.currentTime - bm.at;
      if(e > BEAM_DUR){ beams.splice(i,1); continue; }
      if(e < 0) continue;                        // 아직 발음 예약 시각 전
      const bx = x0 + bm.lane*laneW;
      const bg = ctx.createLinearGradient(0, judgeY, 0, judgeY - LOOKAHEAD*PX_PER_Q);
      bg.addColorStop(0, bm.color);
      bg.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.globalAlpha = (1 - e/BEAM_DUR)*0.55;
      ctx.fillStyle = bg;
      ctx.fillRect(bx, judgeY - LOOKAHEAD*PX_PER_Q, laneW, LOOKAHEAD*PX_PER_Q);
    }
    ctx.globalAlpha = 1;
  }
```

- [ ] **Step 6: 문법 검사 + 빔 관련 코드 확인**

```bash
node -e "
const fs=require('fs');
const html=fs.readFileSync('Beethoven_Virus_Visualization.html','utf8');
const blocks=[...html.matchAll(/<script>([\s\S]*?)<\/script>/g)];
fs.writeFileSync('/var/folders/fr/4_tpg_qj2771bbrf5jmf1ht40000gn/T/opencode/inline.js', blocks[blocks.length-1][1]);
"
node --check /var/folders/fr/4_tpg_qj2771bbrf5jmf1ht40000gn/T/opencode/inline.js && echo "SYNTAX OK"
grep -c "beams" Beethoven_Virus_Visualization.html
```

Expected: `SYNTAX OK`, `beams` 등장 6회 이상(선언 1 + push 1 + 클리어 1 + 렌더 블록 내 다수).

- [ ] **Step 7: Commit**

```bash
git add Beethoven_Virus_Visualization.html
git commit -m "feat: add IIDX-style key beam flash on note playback"
```

---

### Task 4: 사용자 브라우저 확인 (수동)

**Files:** 없음 (검증만)

- [ ] **Step 1: 사용자에게 새로고침 요청**

Orca 브라우저에서 페이지를 새로고침해 다음을 확인해 달라고 안내한다:
1. 노트가 원이 아닌 레인 폭의 가로 바로 표시되는지
2. 화면 상단이 어둡게 덮이는 레인 커버가 적용됐는지 (판정선·라벨은 선명 유지)
3. 재생 중 발음 순간마다 해당 레인에 키빔이 번쩍이고 0.25초에 사라지는지
4. 소리와 빔/노트 판정 타이밍이 여전히 일치하는지 (동기화 회귀 없음)

문제가 보이면 피드백을 받아 수정한다. 확인이 끝나면 이 계획은 완료된다.
