# Planet Matrix — 매트릭스 코드리인 지구 Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** 저장소 루트에 standalone `PlanetMatrix.html`을 만들어, 매트릭스 코드리인이 구면 위에서 흘러내리는 3D 지구를 hover/click 국가 선택과 제어 패널과 함께 렌더링한다.

**Architecture:** 매 프레임 오프스크린 2D 캔버스(2048×1024 등사각 투영)에 코드리인을 그려 `CanvasTexture`로 구문에 매핑한다. world-atlas TopoJSON을 등사각 래스터라이즈한 육지 마스크로 셀 밝기를 구분(육지=밝은 초록, 대양=희미)하고, hover/click은 raycast→위경도→point-in-polygon으로 국가를 판정해 별도 하이라이트 캔버스 구(R×1.001)에 표시한다.

**Tech Stack:** 단일 HTML 파일, three.js 0.160 (jsdelivr importmap), topojson-client@3, world-atlas@2 countries-50m.json (런타임 fetch). 빌드·npm·테스트 프레임워크 없음.

## Global Constraints

- 산출물은 저장소 루트의 **단일 파일** `PlanetMatrix.html`. 빌드 없음, npm 설치 없음.
- CDN 의존성: `three@0.160.0` (jsdelivr importmap `three` + `three/addons/`), `topojson-client@3` (importmap), `https://cdn.jsdelivr.net/npm/world-atlas@2/countries-50m.json` (fetch).
- **블렌딩은 NormalBlending만** 사용한다. AdditiveBlending 사용 금지(과거 glow 아티팩트 원인).
- `CanvasTexture`의 `flipY`는 기본값 `true`를 유지한다(변경 금지). canvas 0행=북극 ↔ 구 상단.
- 색상: 씬 배경 `#050810`, 오션 `#071322`, 육지 글리프 `#00ff41`, 육지 헤드 `#eaffea`, 대양 글리프 `rgba(28,120,92,0.4)`, 선택 채우기 `rgba(255,224,102,0.30)`/둘레 `#ffe066`, 호버 채우기 `rgba(255,255,255,0.12)`/둘레 `rgba(255,255,255,0.9)`, 별 `0x2f8f74`.
- 캔버스 크기: 레인 2048×1024, 마스크 1024×512, 하이라이트 1024×512. 반지름 R=1.
- 글리프: 가타카나+숫자+라틴 대문자 혼합, 폰트 `"<size-2>px 'Hiragino Sans', 'Noto Sans JP', monospace"`.
- `dt` 상한 0.05s, `setPixelRatio(Math.min(devicePixelRatio, 2))`.
- UI 라벨은 한국어, 커밋 메시지는 영어 conventional commit.
- git: `main` 브랜치에 직접 커밋(이 저장소의 기존 관례).
- 검증 도구: ① 추출한 module 스크립트에 `node --check` ② orca 내장 브라우저(`orca goto/eval/console/screenshot`). orca 가 실행 중인지 `orca status --json`으로 확인(실행 전 확인).
- orca 브라우저 페이지 열기: `orca goto --url "file:///Users/jinsoo/workspace/js-something/PlanetMatrix.html" --json` 후 `orca wait --load networkidle --json`. file://에서 모듈 로드 실패가 확인되면 폴백: 저장소 루트에서 `python3 -m http.server 8321` 백그라운드로 띄우고 `http://localhost:8321/PlanetMatrix.html` 사용(끝나면 서버 종료).
- 문법 체크 명령(모든 태스크 공통):
  ```bash
  python3 -c "import re; html=open('PlanetMatrix.html').read(); m=re.search(r'<script type=\"module\">(.*?)</script>', html, re.S); open('/tmp/pm_check.mjs','w').write(m.group(1))" && node --check /tmp/pm_check.mjs && echo SYNTAX_OK
  ```

---

### Task 1: HTML 뼈대 + three.js 씬 (오션 구, 별, OrbitControls, 렌더 루프)

**Files:**
- Create: `PlanetMatrix.html` (루트)

**Interfaces:**
- Produces: 전역 상태(`R, RAIN_W, RAIN_H, MASK_W, MASK_H, RAIN_PX_PER_SEC, FADE_ALPHA, OCEAN_SPARSE, GLYPHS`, `glyphSize, rotSpeed, rotDir, rainSpeed, paused, frozen, maskData, countries, hoverCountry, selectedCountry, terrainReady, terrainFailed, landRatio`), `canvas, renderer, scene, camera, controls, ocean, stars`, resize 처리, `window.__pm = {}`, 스텁 `let stepRain = () => {}`, 부트 시 `animate()` 시작. 이후 태스크는 `// --SECTION:terrain--` / `// --SECTION:rain--` / `// --SECTION:highlight--` / `// --SECTION:panel--` / `// --SECTION:boot-end--` 마커를 실제 코드로 교체한다.

- [ ] **Step 1: `PlanetMatrix.html` 전체 생성**

```html
<!DOCTYPE html>
<html lang="ko">
<head>
<meta charset="UTF-8" />
<meta name="viewport" content="width=device-width, initial-scale=1.0" />
<title>Planet Matrix — Earth</title>
<style>
  html, body { margin: 0; height: 100%; overflow: hidden; background: #050810; font-family: "SF Mono", "Consolas", monospace; }
  #scene { position: fixed; inset: 0; display: block; }
  #hud {
    position: fixed; bottom: 18px; left: 18px; color: rgba(0, 255, 208, 0.55);
    font-size: 12px; letter-spacing: 2px; text-transform: uppercase;
    pointer-events: none; text-shadow: 0 0 8px rgba(0, 255, 208, 0.35); z-index: 10;
  }
  #hud-status { margin-top: 4px; opacity: 0.75; }
  #panel {
    position: fixed; top: 18px; right: 18px; width: 230px;
    background: rgba(3, 12, 10, 0.78); border: 1px solid rgba(0, 255, 208, 0.25);
    border-radius: 6px; padding: 12px 14px; color: #8ff5d8; font-size: 12px;
    z-index: 10; backdrop-filter: blur(4px);
  }
  #panel h2 { margin: 0 0 10px; font-size: 11px; letter-spacing: 2px; text-transform: uppercase; color: rgba(0, 255, 208, 0.8); }
  #panel .row { display: flex; align-items: center; justify-content: space-between; margin: 8px 0; gap: 8px; }
  #panel label { flex: 0 0 auto; }
  #panel input[type=range] { flex: 1; accent-color: #00ffc8; min-width: 0; }
  #panel select, #panel button {
    background: #06231c; color: #8ff5d8; border: 1px solid rgba(0, 255, 208, 0.35);
    border-radius: 4px; font: inherit; padding: 2px 8px;
  }
  #panel .val { min-width: 34px; text-align: right; color: #eaffea; }
</style>
<script type="importmap">
{
  "imports": {
    "three": "https://cdn.jsdelivr.net/npm/three@0.160.0/build/three.module.js",
    "three/addons/": "https://cdn.jsdelivr.net/npm/three@0.160.0/examples/jsm/",
    "topojson-client": "https://cdn.jsdelivr.net/npm/topojson-client@3/+esm"
  }
}
</script>
</head>
<body>
<canvas id="scene"></canvas>
<div id="hud">
  <div id="hud-title">PLANETARY MATRIX // EARTH</div>
  <div id="hud-status">SCENE READY</div>
</div>
<div id="panel">
  <h2>컨트롤</h2>
  <div class="row"><label>회전 속도</label><input id="ctl-rotate" type="range" min="0" max="3" step="0.1" value="0.8"><span class="val" id="val-rotate">0.8</span></div>
  <div class="row"><label>회전 방향</label><select id="ctl-dir"><option value="1">정방향</option><option value="-1">역방향</option></select></div>
  <div class="row"><label>레인 속도</label><input id="ctl-rain" type="range" min="0.2" max="3" step="0.1" value="1"><span class="val" id="val-rain">1.0</span></div>
  <div class="row"><label>글리프 크기</label><input id="ctl-glyph" type="range" min="10" max="24" step="2" value="16"><span class="val" id="val-glyph">16</span></div>
  <div class="row"><label>별 파티클</label><select id="ctl-stars"><option value="on">켜기</option><option value="off">끄기</option></select></div>
  <div class="row"><button id="ctl-pause">일시정지</button></div>
</div>
<script type="module">
import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { feature } from 'topojson-client';

// ================= 상수 =================
const R = 1;
const RAIN_W = 2048;
const RAIN_H = 1024;
const MASK_W = 1024;
const MASK_H = 512;
const RAIN_PX_PER_SEC = 220;
const FADE_ALPHA = 0.15;
const OCEAN_SPARSE = 0.18;
const GLYPHS = 'アイウエオカキクケコサシスセソタチツテトナニヌネノハヒフヘホマミムメモヤユヨラリルレロワヲン0123456789ABCDEFGHIJKLMNOPQRSTUVWXYZ';

// ================= 상태 =================
let glyphSize = 16;
let rotSpeed = 0.8;
let rotDir = 1;
let rainSpeed = 1;
let paused = false;
let frozen = false;       // 테스트용 회전 고정 플래그 (Task 4 __pm.freeze)
let maskData = null;      // Uint8ClampedArray(RGBA), 준비 전 null
let countries = [];
let hoverCountry = null;
let selectedCountry = null;
let terrainReady = false;
let terrainFailed = false;
let landRatio = 0;

// ================= 렌더러 / 씬 =================
const canvas = document.getElementById('scene');
const renderer = new THREE.WebGLRenderer({ canvas, antialias: true });
renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
renderer.setSize(innerWidth, innerHeight);
const scene = new THREE.Scene();
scene.background = new THREE.Color(0x050810);
const camera = new THREE.PerspectiveCamera(50, innerWidth / innerHeight, 0.1, 100);
camera.position.set(0, 0.6, 3.2);
const controls = new OrbitControls(camera, canvas);
controls.enableDamping = true;
controls.dampingFactor = 0.08;
controls.enablePan = false;
controls.minDistance = 1.4;
controls.maxDistance = 8;
controls.autoRotate = true;
controls.autoRotateSpeed = rotSpeed * rotDir;

// 오션 베이스 구
const ocean = new THREE.Mesh(
  new THREE.SphereGeometry(R * 0.999, 48, 48),
  new THREE.MeshBasicMaterial({ color: 0x071322 })
);
scene.add(ocean);

// 배경 별 파티클
function buildStars() {
  const n = 1500;
  const pos = new Float32Array(n * 3);
  for (let i = 0; i < n; i++) {
    const theta = Math.random() * Math.PI * 2;
    const phi = Math.acos(2 * Math.random() - 1);
    const r = 6 + Math.random() * 6;
    pos[i * 3] = r * Math.sin(phi) * Math.cos(theta);
    pos[i * 3 + 1] = r * Math.cos(phi);
    pos[i * 3 + 2] = r * Math.sin(phi) * Math.sin(theta);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  const m = new THREE.PointsMaterial({ color: 0x2f8f74, size: 0.03, transparent: true, opacity: 0.6, depthWrite: false });
  return new THREE.Points(g, m);
}
const stars = buildStars();
scene.add(stars);

addEventListener('resize', () => {
  camera.aspect = innerWidth / innerHeight;
  camera.updateProjectionMatrix();
  renderer.setSize(innerWidth, innerHeight);
});

// ================= 부트 =================
window.__pm = {};
let stepRain = () => {};
const clock = new THREE.Clock();
function animate() {
  requestAnimationFrame(animate);
  const dt = Math.min(clock.getDelta(), 0.05);
  controls.autoRotate = !paused && !frozen;
  controls.update();
  if (!paused) stepRain(dt);
  renderer.render(scene, camera);
}

// --SECTION:terrain--
// --SECTION:rain--
// --SECTION:highlight--
// --SECTION:panel--
// --SECTION:boot-end--

animate();
</script>
</body>
</html>
```

- [ ] **Step 2: 문법 체크**

Run: (Global Constraints의 문법 체크 명령)
Expected: `SYNTAX_OK`

- [ ] **Step 3: orca 브라우저 스모크 테스트**

```bash
orca goto --url "file:///Users/jinsoo/workspace/js-something/PlanetMatrix.html" --json
orca wait --load networkidle --json
orca console --limit 50 --json
orca screenshot --json
```

Expected: 콘솔에 에러 0건. 스크린샷에 어두운 남색 구와 은은한 별, 우상단 컨트롤 패널, 좌하단 HUD("SCENE READY")가 보인다. 구가 드래그로 회전·줌되는지는 이 단계에서 확인하지 않는다(인터랙션은 Task 4 이후에 종합 확인).
file://에서 importmap/모듈 로드 실패(콘솔에 CSP/CORS 에러)가 확인되면 Global Constraints의 http 서버 폴백으로 전환한다.

- [ ] **Step 4: 커밋**

```bash
git add PlanetMatrix.html
git commit -m "feat: scaffold Planet Matrix scene (ocean sphere, stars, controls)"
```

---

### Task 2: 등사각 투영 + 날짜 변경선 링 분할 + point-in-polygon + TopoJSON 로드 + 육지 마스크

**Files:**
- Modify: `PlanetMatrix.html` — `// --SECTION:terrain--` 마커를 교체

**Interfaces:**
- Consumes: Task 1의 `MASK_W, MASK_H, maskData, countries, terrainReady, terrainFailed, landRatio`, `window.__pm`.
- Produces: `ringToPath(ctx, ring, W, H)`, `splitRingAtDateline(ring) → ring[]`, `pointInRing(lat, lon, ring) → bool`, `pointInCountry(lat, lon, country) → bool`, `findCountry(lat, lon) → country|null`, `loadTerrain() → Promise` (메모이즈, 실패 시 메모 해제), `window.__pm.loadTerrain`, `window.__pm.findCountry`. 국가 객체 형식: `{ id, name, polys: [{ outers: [ring], holes: [ring] }] }`, ring = `[[lon, lat], ...]` (날짜 변경선 미교차. 원본 링은 first==last, 분할 조각은 open — 닫힘 변은 canvas closePath와 PIP의 암시적 닫힘 변으로 처리, 분할 조각의 닫힘 변은 날짜 변경선 세그먼트).

- [ ] **Step 1: `// --SECTION:terrain--` 마커를 아래 코드로 교체**

```js
// ================= 등사각 투영 =================
// canvas 좌표: x = (lon+180)/360*W, y = (90-lat)/180*H (y=0이 북극)
function ringToPath(ctx, ring, W, H) {
  for (let i = 0; i < ring.length; i++) {
    const [lon, lat] = ring[i];
    const x = ((lon + 180) / 360) * W;
    const y = ((90 - lat) / 180) * H;
    if (i === 0) ctx.moveTo(x, y);
    else ctx.lineTo(x, y);
  }
  ctx.closePath();
}

// ================= 날짜 변경선(±180°) 링 분할 =================
// 닫힌 링(ring[0] === ring[last]) 중 경도 도약 |Δlon|>180 구간에서 분할.
// 반환 링들은 모두 ±180 범위 안에만 존재한다(그림·점포함 판정에 그대로 사용 가능).
function splitRingAtDateline(ring) {
  const n = ring.length - 1;
  if (n < 3) return [ring];
  const parts = [];
  let cur = [ring[0]];
  for (let i = 0; i < n; i++) {
    const a = ring[i];
    const b = ring[i + 1];
    if (Math.abs(b[0] - a[0]) <= 180) {
      cur.push(b);
      continue;
    }
    const bEff = (b[0] - a[0] > 180) ? b[0] - 360 : b[0] + 360;
    const edge = a[0] >= 0 ? 180 : -180;
    const t = (edge - a[0]) / (bEff - a[0]);
    const latD = a[1] + (b[1] - a[1]) * t;
    cur.push([edge, latD]);
    parts.push(cur);
    cur = [[-edge, latD], b];
  }
  parts.push(cur);
  // 링이 날짜 변경선 교차점이 아닌 점에서 시작하면, 미교차 부분이
  // 첫/마지막 두 조각으로 나뉘므로 병합 (닫힘 변이 날짜 변경선 세그먼트가 되도록)
  if (parts.length > 2) {
    const first = parts.shift();
    parts[parts.length - 1] = parts[parts.length - 1].concat(first.slice(1));
  }
  return parts.filter((p) => p.length >= 3);
}

// ================= point-in-polygon =================
function pointInRing(lat, lon, ring) {
  let inside = false;
  for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
    const xi = ring[i][0], yi = ring[i][1];
    const xj = ring[j][0], yj = ring[j][1];
    if (((yi > lat) !== (yj > lat)) && (lon < ((xj - xi) * (lat - yi)) / (yj - yi) + xi)) {
      inside = !inside;
    }
  }
  return inside;
}

function pointInCountry(lat, lon, c) {
  for (const p of c.polys) {
    // evenodd XOR(canvas fill과 동일 의미) — 50m 데이터에서 남극은 outer가 남극점 -89.999°
    // 퇴화 링이고 해안선이 hole이라, inOuter-first 로직으로는 대륙 전체를 안쪽으로 판정 불가
    let inside = false;
    for (const r of p.outers) if (pointInRing(lat, lon, r)) inside = !inside;
    for (const h of p.holes) if (pointInRing(lat, lon, h)) inside = !inside;
    if (inside) return true;
  }
  return false;
}

function findCountry(lat, lon) {
  for (const c of countries) {
    if (pointInCountry(lat, lon, c)) return c;
  }
  return null;
}

// ================= TopoJSON 로드 + 육지 마스크 =================
let terrainPromise = null;
async function doLoadTerrain() {
  const url = 'https://cdn.jsdelivr.net/npm/world-atlas@2/countries-50m.json';
  const res = await fetch(url);
  if (!res.ok) throw new Error(`HTTP ${res.status}`);
  const topo = await res.json();
  const geo = feature(topo, topo.objects.countries);
  countries = geo.features
    .filter((f) => f.geometry)
    .map((f) => ({
      id: f.id,
      name: (f.properties && f.properties.name) || 'UNKNOWN',
      polys: (f.geometry.type === 'MultiPolygon' ? f.geometry.coordinates : [f.geometry.coordinates])
        .map((poly) => {
          const outers = [];
          const holes = [];
          poly.forEach((ring, i) => {
            for (const s of splitRingAtDateline(ring)) (i === 0 ? outers : holes).push(s);
          });
          return { outers, holes };
        })
        .filter((p) => p.outers.length > 0),
    }));
  // 육지 마스크 래스터라이즈 (1024x512, 흰색=육지)
  const mc = document.createElement('canvas');
  mc.width = MASK_W;
  mc.height = MASK_H;
  const mctx = mc.getContext('2d', { willReadFrequently: true });
  mctx.fillStyle = '#ffffff';
  for (const c of countries) {
    for (const p of c.polys) {
      mctx.beginPath();
      for (const ring of p.outers) ringToPath(mctx, ring, MASK_W, MASK_H);
      for (const ring of p.holes) ringToPath(mctx, ring, MASK_W, MASK_H);
      mctx.fill('evenodd');
    }
  }
  const img = mctx.getImageData(0, 0, MASK_W, MASK_H).data;
  // alpha 채널로 커버리지 판정 (흰색 fill의 red 채널은 안티앨리어싱 픽셀도 255라 과대계산)
  let land = 0;
  for (let i = 0; i < img.length; i += 4) if (img[i + 3] > 127) land++;
  landRatio = land / (MASK_W * MASK_H);
  maskData = img;
  terrainReady = true;
  console.log(`[planet-matrix] countries=${countries.length} land=${(landRatio * 100).toFixed(1)}%`);
}

function loadTerrain() {
  if (!terrainPromise) {
    terrainPromise = doLoadTerrain().catch((err) => {
      terrainPromise = null;
      throw err;
    });
  }
  return terrainPromise;
}

window.__pm.loadTerrain = loadTerrain;
window.__pm.findCountry = findCountry;
```

- [ ] **Step 2: 문법 체크**

Run: (Global Constraints의 문법 체크 명령)
Expected: `SYNTAX_OK`

- [ ] **Step 3: orca 브라우저에서 로드·판정 검증**

```bash
orca goto --url "file:///Users/jinsoo/workspace/js-something/PlanetMatrix.html" --json
orca wait --load networkidle --json
orca eval --expression "window.__pm.loadTerrain().then(() => 'loaded').catch(e => 'ERR:' + e.message)" --json
orca console --limit 50 --json
```

Expected:
- eval 결과 `'loaded'`
- 콘솔에 `[planet-matrix] countries=2xx land=2x.x%` — land 비율이 **27~31%** 구간에 있어야 정상(지구 육지 비율 29.2%). 벗어나면 마스크 투영·분할 버그.
- 국명 판정:
  ```bash
  orca eval --expression "JSON.stringify({jp: window.__pm.findCountry(35.6, 139.7)?.name ?? null, au: window.__pm.findCountry(-33.8, 151.2)?.name ?? null, ru: window.__pm.findCountry(63, 178)?.name ?? null, ruE: window.__pm.findCountry(65, -174)?.name ?? null, br: window.__pm.findCountry(-15, -50)?.name ?? null, oc: window.__pm.findCountry(0, -150)?.name ?? null})" --json
  ```
  Expected: `jp="Japan", au="Australia", ru="Russia" (날짜 변경선 서측 육지), ruE="Russia" (날짜 변경선 동측 돌출부), br="Brazil", oc=null` (대양)
  (참고: `(60,178)`은 베링 해라서 Russia 기대 불가 — 58~62°N에서 러시아 최동쪽 육지는 174.8°E. world-atlas 명칭은 `United States of America` 등 NE 원문 그대로)

- [ ] **Step 4: 커밋**

```bash
git add PlanetMatrix.html
git commit -m "feat: add equirect land mask, dateline-safe country picking from world-atlas"
```

---

### Task 3: 매트릭스 코드리인 엔진 + 레인 구 (CanvasTexture)

**Files:**
- Modify: `PlanetMatrix.html` — `let stepRain = () => {};` 스텁 줄을 교체, `// --SECTION:rain--` 마커를 교체

**Interfaces:**
- Consumes: Task 1의 `RAIN_W, RAIN_H, MASK_W, MASK_H, RAIN_PX_PER_SEC, FADE_ALPHA, OCEAN_SPARSE, GLYPHS, glyphSize, rainSpeed, maskData, scene, R`, Task 2의 `maskData`(null 가능).
- Produces: `rainCanvas, rainCtx, rainTexture, rainMesh, cols, rows, colState`, `rebuildRain()`, `maskAt(col, row) → bool`, `drawGlyph(col, row)`, `stepRain(dt)` (Task 1 스텁을 대체하는 함수 선언), `window.__pm.rain` (상태 스냅샷: `{ cols, rows, glyphSize }`).

- [ ] **Step 1: `let stepRain = () => {};` 줄을 삭제하고, `// --SECTION:rain--` 마커를 아래 코드로 교체**

```js
// ================= 매트릭스 코드리인 엔진 (2D 캔버스 → CanvasTexture) =================
const rainCanvas = document.createElement('canvas');
rainCanvas.width = RAIN_W;
rainCanvas.height = RAIN_H;
const rainCtx = rainCanvas.getContext('2d');
const rainTexture = new THREE.CanvasTexture(rainCanvas);
rainTexture.colorSpace = THREE.SRGBColorSpace;
const rainMesh = new THREE.Mesh(
  new THREE.SphereGeometry(R, 64, 64),
  new THREE.MeshBasicMaterial({ map: rainTexture, transparent: true })
);
scene.add(rainMesh);

let cols = 0;
let rows = 0;
let colState = [];

function rebuildRain() {
  cols = Math.floor(RAIN_W / glyphSize);
  rows = Math.ceil(RAIN_H / glyphSize);
  colState = new Array(cols);
  for (let c = 0; c < cols; c++) {
    const y = -Math.random() * rows * 2;
    colState[c] = { y, last: Math.floor(y), speed: 0.6 + Math.random() * 0.9 };
  }
  rainCtx.clearRect(0, 0, RAIN_W, RAIN_H);
  window.__pm.rain = { cols, rows, glyphSize };
}

function maskAt(col, row) {
  if (!maskData) return false;
  const mx = Math.min(MASK_W - 1, (col * glyphSize * 0.5) | 0);
  const my = Math.min(MASK_H - 1, (row * glyphSize * 0.5) | 0);
  // alpha 채널 (landRatio와 동일한 커버리지 기준)
  return maskData[(my * MASK_W + mx) * 4 + 3] > 127;
}

function drawGlyph(col, row) {
  const x = col * glyphSize + 1;
  const y = row * glyphSize;
  const ch = GLYPHS[(Math.random() * GLYPHS.length) | 0];
  if (maskAt(col, row)) {
    rainCtx.fillStyle = '#00ff41';
    rainCtx.fillText(ch, x, y);
  } else if (Math.random() < OCEAN_SPARSE) {
    rainCtx.fillStyle = 'rgba(28,120,92,0.4)';
    rainCtx.fillText(ch, x, y);
  }
}

function stepRain(dt) {
  // 잔상 페이드 (투명도를 낮추므로 오션 베이스 구가 아래에서 비친다)
  rainCtx.globalCompositeOperation = 'destination-out';
  rainCtx.fillStyle = `rgba(0,0,0,${FADE_ALPHA})`;
  rainCtx.fillRect(0, 0, RAIN_W, RAIN_H);
  rainCtx.globalCompositeOperation = 'source-over';
  rainCtx.font = `${glyphSize - 2}px "Hiragino Sans", "Noto Sans JP", monospace`;
  rainCtx.textBaseline = 'top';
  const base = (RAIN_PX_PER_SEC * rainSpeed * dt) / glyphSize;
  for (let c = 0; c < cols; c++) {
    const st = colState[c];
    st.y += base * st.speed;
    if (st.y > rows) {
      // 남극(캔버스 하단) 도달: 속도·시작 위치 랜덤화 후 재시작 (스펙 규칙)
      st.y = -Math.random() * rows * 0.5;
      st.speed = 0.6 + Math.random() * 0.9;
      st.last = Math.floor(st.y);
      continue;
    }
    const target = Math.floor(st.y);
    while (st.last < target) {
      st.last++;
      drawGlyph(c, ((st.last % rows) + rows) % rows);
    }
    // 헤드 재점등 (육지만, 흰색)
    if (st.last >= 0) {
      const hr = ((st.last % rows) + rows) % rows;
      if (maskAt(c, hr)) {
        rainCtx.fillStyle = '#eaffea';
        rainCtx.fillText(GLYPHS[(Math.random() * GLYPHS.length) | 0], c * glyphSize + 1, hr * glyphSize);
      }
    }
  }
  rainTexture.needsUpdate = true;
}

window.__pm.rebuildRain = rebuildRain;
```

- [ ] **Step 2: 문법 체크**

Run: (Global Constraints의 문법 체크 명령)
Expected: `SYNTAX_OK`

- [ ] **Step 3: orca 브라우저에서 레인 렌더링 검증**

```bash
orca goto --url "file:///Users/jinsoo/workspace/js-something/PlanetMatrix.html" --json
orca wait --load networkidle --json
orca eval --expression "window.__pm.rebuildRain(); window.__pm.loadTerrain().then(() => 'ready').catch(e => 'ERR:' + e.message)" --json
orca eval --expression "new Promise(r => setTimeout(() => r('waited'), 15000))" --json
orca screenshot --json
orca console --limit 50 --json
```
(참고: 부트 시퀀스의 `rebuildRain()` 호출은 Task 5이므로 이 단계에서는 eval로 직접 호출. 첫 글리프가 화면에 도달하는 데 10~23초가 걸리므로 3초 대기로는 정상 상태를 찍을 수 없다 — 15초 대기.)

Expected:
- eval `'ready'` (마스크 로드 완료)
- 스크린샷: ① 대륙(미국 대륙, 남아메리카 — 초기 카메라가 경도 -90 부근을 향함)이 밝은 초록 코드리인으로 선명하고 ② 대양은 희미한 점 ③ 북극이 위에(그린란드·시베리아 상단) ④ 콘솔 에러 0건
- `window.__pm.rain.cols`가 128 (2048/16)인지 eval로 확인

- [ ] **Step 4: 커밋**

```bash
git add PlanetMatrix.html
git commit -m "feat: add matrix code-rain engine with land/ocean brightness mask"
```

---

### Task 4: hover/click picking + 하이라이트 오버레이 + HUD 상태

**Files:**
- Modify: `PlanetMatrix.html` — `// --SECTION:highlight--` 마커를 교체

**Interfaces:**
- Consumes: Task 1의 `canvas, camera, scene, R, MASK_W, MASK_H, hoverCountry, selectedCountry, terrainReady, terrainFailed, landRatio`, Task 2의 `countries, findCountry`.
- Produces: `hlCanvas, hlCtx, hlTexture, highlight`, `drawPoly(ctx, polys, fillStyle, strokeStyle, lineWidth)`, `redrawHighlight()`, `pickLatLon(clientX, clientY) → {lat, lon}|null`, `centroid(country) → {lat, lon}`, `faceLatLon(lat, lon)`, `updateHud()`, pointer 이벤트 바인딩, `window.__pm.freeze(v)`, `window.__pm.face(lat, lon)`, `window.__pm.screenOfLatLon(lat, lon) → [x, y]`, `window.__pm.selected`, `window.__pm.hovered`, `window.__pm.hudText`.

- [ ] **Step 1: `// --SECTION:highlight--` 마커를 아래 코드로 교체**

```js
// ================= 하이라이트 오버레이 =================
const hlCanvas = document.createElement('canvas');
hlCanvas.width = MASK_W;
hlCanvas.height = MASK_H;
const hlCtx = hlCanvas.getContext('2d');
const hlTexture = new THREE.CanvasTexture(hlCanvas);
hlTexture.colorSpace = THREE.SRGBColorSpace;
const highlight = new THREE.Mesh(
  new THREE.SphereGeometry(R * 1.001, 64, 64),
  new THREE.MeshBasicMaterial({ map: hlTexture, transparent: true, depthWrite: false })
);
scene.add(highlight);

function drawPoly(ctx, polys, fillStyle, strokeStyle, lineWidth) {
  if (fillStyle) {
    for (const p of polys) {
      ctx.beginPath();
      for (const ring of p.outers) ringToPath(ctx, ring, MASK_W, MASK_H);
      for (const ring of p.holes) ringToPath(ctx, ring, MASK_W, MASK_H);
      ctx.fillStyle = fillStyle;
      ctx.fill('evenodd');
    }
  }
  if (strokeStyle) {
    ctx.beginPath();
    for (const p of polys) {
      for (const ring of p.outers) ringToPath(ctx, ring, MASK_W, MASK_H);
    }
    ctx.strokeStyle = strokeStyle;
    ctx.lineWidth = lineWidth;
    ctx.stroke();
  }
}

function redrawHighlight() {
  hlCtx.clearRect(0, 0, MASK_W, MASK_H);
  if (selectedCountry) {
    drawPoly(hlCtx, selectedCountry.polys, 'rgba(255,224,102,0.30)', '#ffe066', 2);
  }
  if (hoverCountry && hoverCountry !== selectedCountry) {
    drawPoly(hlCtx, hoverCountry.polys, 'rgba(255,255,255,0.12)', 'rgba(255,255,255,0.9)', 1.5);
  }
  hlTexture.needsUpdate = true;
}

// ================= picking (raycast → 위경도 → 국가) =================
const raycaster = new THREE.Raycaster();
const ndc = new THREE.Vector2();
const pickSphere = new THREE.Sphere(new THREE.Vector3(0, 0, 0), R);

function pickLatLon(clientX, clientY) {
  const rect = canvas.getBoundingClientRect();
  ndc.x = ((clientX - rect.left) / rect.width) * 2 - 1;
  ndc.y = -((clientY - rect.top) / rect.height) * 2 + 1;
  raycaster.setFromCamera(ndc, camera);
  const hit = new THREE.Vector3();
  if (!raycaster.ray.intersectSphere(pickSphere, hit)) return null;
  const lat = 90 - Math.acos(THREE.MathUtils.clamp(hit.y / R, -1, 1)) * (180 / Math.PI);
  let lon = Math.atan2(hit.z, -hit.x) * (180 / Math.PI) - 180;
  if (lon >= 180) lon -= 360;
  if (lon < -180) lon += 360;
  return { lat, lon };
}

// 위경도 → 화면 픽셀 (테스트·디버그용)
function screenOfLatLon(lat, lon) {
  const phi = (lat * Math.PI) / 180;
  const th = (lon * Math.PI) / 180;
  const v = new THREE.Vector3(
    Math.cos(phi) * Math.cos(th),
    Math.sin(phi),
    -Math.cos(phi) * Math.sin(th)
  );
  const p = v.project(camera);
  return [((p.x + 1) / 2) * innerWidth, ((1 - p.y) / 2) * innerHeight];
}

// ================= HUD =================
const hudStatus = document.getElementById('hud-status');

function centroid(country) {
  let x = 0, y = 0, z = 0;
  for (const p of country.polys) {
    for (const r of p.outers) {
      for (const [lon, lat] of r) {
        const phi = (lat * Math.PI) / 180;
        const th = (lon * Math.PI) / 180;
        x += Math.cos(phi) * Math.cos(th);
        y += Math.sin(phi);
        z += Math.cos(phi) * Math.sin(th);
      }
    }
  }
  const lat = Math.asin(THREE.MathUtils.clamp(y / Math.hypot(x, y, z), -1, 1)) * (180 / Math.PI);
  const lon = Math.atan2(z, x) * (180 / Math.PI);
  return { lat, lon };
}

const fmtLat = (lat) => `${Math.abs(lat).toFixed(1)}°${lat >= 0 ? 'N' : 'S'}`;
const fmtLon = (lon) => `${Math.abs(lon).toFixed(1)}°${lon >= 0 ? 'E' : 'W'}`;

function updateHud() {
  if (selectedCountry) {
    const c = centroid(selectedCountry);
    hudStatus.textContent = `SELECTED: ${selectedCountry.name} (${fmtLat(c.lat)}, ${fmtLon(c.lon)})`;
  } else if (hoverCountry) {
    hudStatus.textContent = hoverCountry.name;
  } else if (terrainFailed) {
    hudStatus.textContent = 'ERROR: TERRAIN DATA LOAD FAILED';
  } else if (terrainReady) {
    hudStatus.textContent = `TERRAIN READY // LAND ${(landRatio * 100).toFixed(1)}%`;
  } else {
    hudStatus.textContent = 'LOADING TERRAIN DATA…';
  }
}

// ================= pointer 이벤트 =================
let downPos = null;

canvas.addEventListener('pointerdown', (e) => {
  downPos = [e.clientX, e.clientY];
});

canvas.addEventListener('pointerup', (e) => {
  if (!downPos) return;
  const dx = e.clientX - downPos[0];
  const dy = e.clientY - downPos[1];
  downPos = null;
  if (dx * dx + dy * dy > 25) return; // 드래그는 클릭이 아님
  const ll = pickLatLon(e.clientX, e.clientY);
  selectedCountry = ll ? findCountry(ll.lat, ll.lon) : null;
  redrawHighlight();
  updateHud();
});

canvas.addEventListener('pointermove', (e) => {
  const ll = pickLatLon(e.clientX, e.clientY);
  const c = ll ? findCountry(ll.lat, ll.lon) : null;
  if (c !== hoverCountry) {
    hoverCountry = c;
    canvas.style.cursor = c ? 'pointer' : 'grab';
    redrawHighlight();
    updateHud();
  }
});

canvas.addEventListener('pointerleave', () => {
  if (hoverCountry) {
    hoverCountry = null;
    canvas.style.cursor = 'grab';
    redrawHighlight();
    updateHud();
  }
});

window.__pm.freeze = (v) => { frozen = !!v; };
window.__pm.screenOfLatLon = screenOfLatLon;
// camera/controls는 module 스코프라 page eval에서 직접 접근 불가 — face 헬퍼로 노출
function faceLatLon(lat, lon) {
  const phi = (lat * Math.PI) / 180;
  const th = (lon * Math.PI) / 180;
  const d = camera.position.length();
  camera.position.set(d * Math.cos(phi) * Math.cos(th), d * Math.sin(phi), -d * Math.cos(phi) * Math.sin(th));
  camera.lookAt(0, 0, 0);
  controls.update();
}
window.__pm.face = faceLatLon;
// 원안의 `window.__pm.get selected() { ... }`는 JS 문법 오류(개체에 게터 직접 대입 불가)라
// 동일 동작의 Object.defineProperty 게터로 대체(라이브 게터)
Object.defineProperty(window.__pm, 'selected', { enumerable: true, get: () => selectedCountry });
Object.defineProperty(window.__pm, 'hovered', { enumerable: true, get: () => hoverCountry });
Object.defineProperty(window.__pm, 'hudText', { enumerable: true, get: () => hudStatus.textContent });
```

- [ ] **Step 2: 문법 체크**

Run: (Global Constraints의 문법 체크 명령)
Expected: `SYNTAX_OK`

- [ ] **Step 3: orca 브라우저에서 picking·호버·클릭 검증**

```bash
orca goto --url "file:///Users/jinsoo/workspace/js-something/PlanetMatrix.html" --json
orca wait --load networkidle --json
orca eval --expression "window.__pm.loadTerrain().then(() => 'ready')" --json
```

그다음 아래 eval 스크립트를 순서대로 실행: ① 카메라를 도쿄 정면으로 이동(도쿄가 화면 중앙에 오도록, 구면 좌표 규칙 pos=(cosφcosλ, sinφ, −cosφsinλ)을 그대로 사용) ② 회전 고정 ③ 도쿄 화면 좌표 계산 → 합성 pointer 이벤트 → HUD/선택 상태 확인.

```bash
orca eval --expression "
(() => {
  window.__pm.face(35.6, 139.7);
  window.__pm.freeze(true);
  return 'camera facing tokyo';
})()" --json
```

```bash
orca eval --expression "
(async () => {
  await new Promise(r => setTimeout(r, 300));
  const [sx, sy] = window.__pm.screenOfLatLon(35.6, 139.7);
  const c = document.getElementById('scene');
  c.dispatchEvent(new PointerEvent('pointermove', { clientX: sx, clientY: sy, bubbles: true }));
  const hoverName = window.__pm.hovered?.name ?? null;
  c.dispatchEvent(new PointerEvent('pointerdown', { clientX: sx, clientY: sy, bubbles: true }));
  c.dispatchEvent(new PointerEvent('pointerup', { clientX: sx, clientY: sy, bubbles: true }));
  const selName = window.__pm.selected?.name ?? null;
  const hud = window.__pm.hudText;
  // 대양 클릭으로 선택 해제
  const [ox, oy] = window.__pm.screenOfLatLon(-30, -120);
  c.dispatchEvent(new PointerEvent('pointerdown', { clientX: ox, clientY: oy, bubbles: true }));
  c.dispatchEvent(new PointerEvent('pointerup', { clientX: ox, clientY: oy, bubbles: true }));
  return JSON.stringify({ sx: Math.round(sx), sy: Math.round(sy), hoverName, selName, hud, afterDeselect: window.__pm.selected ?? null });
})()" --json
```

Expected: `sx, sy`가 화면 중앙 부근(도쿄가 정면이므로), `hoverName="Japan"`, `selName="Japan"`, `hud`에 `SELECTED: JAPAN (3x.x°N, 13x.x°E)` (좌표는 도쿄가 아니라 일본 전체 심점이라 35.6°N, 135.0°E 부근 — 외곽선 정점 평균 알고리즘 실제 산출값), `afterDeselect=null`.

- [ ] **Step 4: 스크린샷으로 하이라이트 시각 확인**

```bash
orca screenshot --json
```
Expected: 일본(또는 마지막 선택 국가)이 노란 채우기+둘레로 표시, 콘솔 에러 0건.

- [ ] **Step 5: 커밋**

```bash
git add PlanetMatrix.html
git commit -m "feat: add hover/click country picking with highlight overlay and HUD"
```

---

### Task 5: 제어 패널 바인딩 + 부트 완성

**Files:**
- Modify: `PlanetMatrix.html` — `// --SECTION:panel--`와 `// --SECTION:boot-end--` 마커를 교체

**Interfaces:**
- Consumes: Task 1의 `rotSpeed, rotDir, rainSpeed, glyphSize, paused, controls, stars`, Task 3의 `rebuildRain()`, Task 2의 `loadTerrain()`, Task 4의 `updateHud()`.
- Produces: 패널 이벤트 바인딩(회전 속도/방향, 레인 속도, 글리프 크기, 별 토글, 일시정지), 최종 부트 시퀀스(`rebuildRain() → updateHud() → loadTerrain()`), `window.__pm.state() → { rotSpeed, rotDir, rainSpeed, glyphSize, paused, starsVisible, cols }`.

- [ ] **Step 1: `// --SECTION:panel--` 마커를 아래 코드로 교체**

```js
// ================= 제어 패널 바인딩 =================
const $ = (id) => document.getElementById(id);

$('ctl-rotate').addEventListener('input', (e) => {
  rotSpeed = +e.target.value;
  $('val-rotate').textContent = rotSpeed.toFixed(1);
  controls.autoRotateSpeed = rotDir * rotSpeed;
});

$('ctl-dir').addEventListener('change', (e) => {
  rotDir = +e.target.value;
  controls.autoRotateSpeed = rotDir * rotSpeed;
});

$('ctl-rain').addEventListener('input', (e) => {
  rainSpeed = +e.target.value;
  $('val-rain').textContent = rainSpeed.toFixed(1);
});

$('ctl-glyph').addEventListener('input', (e) => {
  glyphSize = +e.target.value;
  $('val-glyph').textContent = glyphSize;
  rebuildRain();
});

$('ctl-stars').addEventListener('change', (e) => {
  stars.visible = e.target.value === 'on';
});

$('ctl-pause').addEventListener('click', (e) => {
  paused = !paused;
  e.target.textContent = paused ? '재개' : '일시정지';
});

window.__pm.state = () => ({
  rotSpeed, rotDir, rainSpeed, glyphSize, paused,
  starsVisible: stars.visible,
  cols: window.__pm.rain?.cols,
});
```

- [ ] **Step 2: `// --SECTION:boot-end--` 마커를 아래 코드로 교체**

```js
// ================= 부트 =================
rebuildRain();
updateHud();
loadTerrain()
  .then(() => updateHud())
  .catch((err) => {
    console.error('[planet-matrix] terrain load failed:', err);
    terrainFailed = true;
    updateHud();
  });
```

- [ ] **Step 3: 문법 체크**

Run: (Global Constraints의 문법 체크 명령)
Expected: `SYNTAX_OK`

- [ ] **Step 4: orca 브라우저에서 패널 동작 검증**

```bash
orca goto --url "file:///Users/jinsoo/workspace/js-something/PlanetMatrix.html" --json
orca wait --load networkidle --json
```

각 컨트롤을 eval로 조작 후 `window.__pm.state()` 확인:

```bash
# 회전 속도 2.0 + 역방향
orca eval --expression "
(() => {
  const r = document.getElementById('ctl-rotate');
  r.value = '2'; r.dispatchEvent(new Event('input'));
  const d = document.getElementById('ctl-dir');
  d.value = '-1'; d.dispatchEvent(new Event('change'));
  return JSON.stringify(window.__pm.state());
})()" --json
# Expected: rotSpeed=2, rotDir=-1
```

```bash
# 레인 속도 2.5, 글리프 24 (컬럼 재구축: cols = floor(2048/24) = 85)
orca eval --expression "
(() => {
  const r = document.getElementById('ctl-rain');
  r.value = '2.5'; r.dispatchEvent(new Event('input'));
  const g = document.getElementById('ctl-glyph');
  g.value = '24'; g.dispatchEvent(new Event('input'));
  return JSON.stringify(window.__pm.state());
})()" --json
# Expected: rainSpeed=2.5, glyphSize=24, cols=85
```

```bash
# 별 끄기, 일시정지/재개
orca eval --expression "
(() => {
  const s = document.getElementById('ctl-stars');
  s.value = 'off'; s.dispatchEvent(new Event('change'));
  const b = document.getElementById('ctl-pause');
  b.click(); b.click();
  return JSON.stringify({ starsVisible: window.__pm.state().starsVisible, paused: window.__pm.state().paused, btn: b.textContent });
})()" --json
# Expected: starsVisible=false, paused=false, btn='일시정지'
```

```bash
orca screenshot --json
orca console --limit 50 --json
```
Expected: 별이 사라진 화면(별 토글 off), 콘솔 에러 0건, HUD에 `TERRAIN READY // LAND 2x.x%`.

- [ ] **Step 5: 커밋**

```bash
git add PlanetMatrix.html
git commit -m "feat: wire control panel (rotation, rain, glyph, stars, pause)"
```

---

### Task 6: 최종 검증 패스 (스펙 체크리스트 전체) + push

**Files:**
- Modify: `PlanetMatrix.html` (검증 중 발견한 문제 수정 시)

**Interfaces:**
- Consumes: 모든 이전 태스크.
- Produces: 최종 검증된 `PlanetMatrix.html`, push 완료된 `origin/main`.

- [ ] **Step 1: 스펙 검증 체크리스트 실행 (orca 브라우저)**

```bash
orca goto --url "file:///Users/jinsoo/workspace/js-something/PlanetMatrix.html" --json
orca wait --load networkidle --json
orca eval --expression "new Promise(r => setTimeout(() => r('steady'), 15000))" --json
orca console --limit 100 --json
orca screenshot --json
```
(스크린샷 전에 15초 대기 — 레인 정상 상태 도달 필요, Task 3 참고와 동일 이유)

체크리스트(스펙 "검증" 섹션과 동일):
1. 북극 상단, 그린란드·남극 위치 정상, 날짜 변경선 seam 아티팩트 없음(카메라를 경도 180° 부근으로 돌려 러시아 극동·알래스카 경계 확인)
2. 대륙=선명한 초록 레인, 대양=희미 — 대륙 윤곽 식별 가능
3. hover 정확성: 러시아(63, 178), 인도네시아(-6.2, 106.8 자카르타 — 원 좌표 -2,118은 자바해 해역, Task 6에서 재검증), 나미비아(-20, 18), 일본(35.6, 139.7), **남극(-78.5, 100 Vostok → "Antarctica", 회귀 포인트 — 50m 데이터 퇴화 outer 링 결함 방지)** — `window.__pm.freeze(true)` + `screenOfLatLon` + 합성 pointermove로 각각 `hovered.name` 확인
4. click 선택/해제 동작 (Task 4 Step 3와 동일 절차)
5. 패널 6개 컨트롤 모두 동작 (Task 5 Step 4와 동일 절차)
6. 콘솔 에러 0건
7. FPS 측정: `orca eval --expression "new Promise(r => { let n = 0; const t0 = performance.now(); const f = () => { n++; if (performance.now() - t0 < 3000) requestAnimationFrame(f); else r((n / 3).toFixed(0)); }; requestAnimationFrame(f); })" --json` → 55fps 이상 목표 (미달 시 FADE_ALPHA·글리프 크기 조정)
8. 로드 실패 경로: `orca eval --expression "location.reload()"` 후 네트워크 차단 모의로 확인이 어려우면, `doLoadTerrain`의 URL을 임시로 404 URL로 바꿔 재접속 → HUD `ERROR: TERRAIN DATA LOAD FAILED` + 희미한 대양 레인만 동작 확인 → **반드시 원복 후 최종 스크린샷 다시 찍기**

- [ ] **Step 2: 발견한 문제 수정 (있을 경우)**

각 문제를 수정하고 Step 1의 관련 항목 재실행.

- [ ] **Step 3: 최종 문법 체크 + 커밋 (변경 있으면)**

Run: (Global Constraints의 문법 체크 명령) → `SYNTAX_OK`

```bash
git status --short
# 변경이 있으면:
git add PlanetMatrix.html
git commit -m "fix: polish planet matrix visuals per verification pass"
```

- [ ] **Step 4: push**

```bash
git push
```

Expected: `origin/main`까지 push 완료.
