# Planet Matrix 국가 호버 하이라이트 Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** 3D Planet Matrix(`PlanetMatrix.html`)에서 마우스를 국가 위에 올리면 해당 국가 내부가 반투명 네온으로 채워지고 국경선이 강조되도록 한다.

**Architecture:** Raycaster로 마우스 광선을 지구 중심 방향으로 쏘아 표면 교점의 lat/lon을 구한 뒤, 로드 시 메모리에 보관한 각 국가 폴리곤에 대해 point-in-polygon으로 매칭한다. 호버된 국가는 구면 위 반투명 팬 메쉬 + 개별 국경선으로 렌더링하고, 벗어나면 제거한다.

**Tech Stack:** Three.js r160 (CDN, 기존), topojson-client (기존), world-atlas 50m (기존). 새 의존성 없음.

## Global Constraints

- 단일 파일 `PlanetMatrix.html` (기존, 수정)
- 코드에 주석 금지 (사용자 지침)
- 기존 네온 매트릭스 스타일 유지 (어두운 배경, additive blending)
- 지구 자동 회전 유지; 회전과 무관하게 호버 판별 동작해야 함
- 지구 표면 반지름 `R = 1`, 국경 반지름 `R * 1.006` (기존 상수 재사용)
- 콘솔 오류 없이 동작
- 실루엣 메쉬/강조 라인은 scene에서 언제든 추가·제거 가능해야 함

---

### Task 1: 국가 폴리곤 메모리 저장 구조

**Files:**
- Modify: `PlanetMatrix.html` (`loadCountries()` 내부)

**Interfaces:**
- Produces: 전역 배열 `countryPolygons` — 각 원소 `{ name, rings: number[][][][] , }` 형태. 정확히는 `{ id, name, polygon: GeoJSON.coordinates 원본 }` 를 담는다. Task 2(point-in-polygon)와 Task 3(실루엣 메쉬)가 소비한다.
- Produces: `geo.features` 순회 중 각 feature 의 `f.geometry` 와 `f.properties.name` 을 `countryPolygons` 에 push.

**배경:** 현재 `loadCountries()`는 모든 국경선을 하나의 `LineSegments`로 합쳐 반환한다. 이 기능은 유지하되, 국가별 원본 폴리곤 좌표를 별도 배열에 보관한다.

- [ ] **Step 1: `countryPolygons` 배열 선언 + 채우기**

`loadCountries()` 앞에 전역 배열을 선언한다:
```js
const countryPolygons = [];
```

`loadCountries()` 내부의 feature 순회 루프에, 폴리곤 좌표를 저장하도록 추가한다. 기존 통합 국경선 position 누적 로직은 그대로 두고, 아래 배열 push를 루프 안에 추가한다:
```js
for (const f of geo.features) {
  const g = f.geometry;
  if (!g) continue;
  countryPolygons.push({ id: f.id, name: f.properties && f.properties.name, polygon: g.coordinates, type: g.type });

  if (g.type === 'Polygon') {
    for (const ring of g.coordinates) {
      ringToSegmentPositions(geoRingToVec3s(ring, BORDER_RADIUS), positions);
    }
  } else if (g.type === 'MultiPolygon') {
    for (const poly of g.coordinates) {
      for (const ring of poly) {
        ringToSegmentPositions(geoRingToVec3s(ring, BORDER_RADIUS), positions);
      }
    }
  }
}
```

- [ ] **Step 2: 문법 검증**

Run: `node --input-type=module --check` 로 module 스크립트 구문 확인 (또는 브라우저에서 콘솔 오류 없음 확인)
Expected: 구문 오류 없음.

- [ ] **Step 3: Commit**

```bash
git add PlanetMatrix.html
git commit -m "feat: store per-country polygons in memory"
```

---

### Task 2: Point-in-Polygon + Raycaster 매칭

**Files:**
- Modify: `PlanetMatrix.html`

**Interfaces:**
- Consumes: `countryPolygons` (Task 1), 전역 `raycaster`(새로 구성), `camera`, `R`.
- Produces: `function pointInRing(lat, lon, ring)` → boolean (ray casting, antimeridian 고려).
- Produces: `function pointInPolygon(lat, lon, polygon)` → boolean (Polygon/MultiPolygon 처리, 내부 홀 제외).
- Produces: `function findCountryByLatLon(lat, lon)` → countryPolygons 원소 또는 `null`.
- Produces: `function hoverScreenToLatLon(clientX, clientY)` → `{ lat, lon } | null` (Raycaster로 지구 표면 교점 계산).

**배경:** 마우스 화면 좌표 → NDC → Raycaster → 지구 구(R=1) 교점 → lat/lon → point-in-polygon 매칭.

- [ ] **Step 1: 포인트인폴리곤 함수 추가**

`pointInRing`(ray casting, 점이 경계상이면 true) — ring 은 `[[lon, lat], ...]`:
```js
function pointInRing(lat, lon, ring) {
  let inside = false;
  for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
    const xi = ring[i][0], yi = ring[i][1];
    const xj = ring[j][0], yj = ring[j][1];
    const intersects = ((yi > lat) !== (yj > lat)) &&
      (lon < ((xj - xi) * (lat - yi)) / (yj - yi) + xi);
    if (intersects) inside = !inside;
  }
  return inside;
}
```

`pointInPolygon` — Polygon: `coordinates[0]`이 외곽링, 이후는 홀. MultiPolygon: 각 poly의 `coordinates[0]`이 외곽링. 점이 홀 안이면 false:
```js
function pointInPolygon(lat, lon, type, coords) {
  const polys = type === 'MultiPolygon' ? coords : [coords];
  for (const poly of polys) {
    const outer = poly[0];
    if (pointInRing(lat, lon, outer)) {
      for (let h = 1; h < poly.length; h++) {
        if (pointInRing(lat, lon, poly[h])) return false;
      }
      return true;
    }
  }
  return false;
}
```

`findCountryByLatLon`:
```js
function findCountryByLatLon(lat, lon) {
  for (const c of countryPolygons) {
    if (pointInPolygon(lat, lon, c.type, c.polygon)) return c;
  }
  return null;
}
```

- [ ] **Step 2: Raycaster → lat/lon 함수 추가**

광선을 지구 중심 방향으로 쏴야 회전과 무관하다. 카메라가 지구 중심(부모 earthGroup)을 향할 때, 마우스 NDC에서 Raycaster를 만들고 구(R=1)와의 교점을 구한 뒤, 해당 점의 구면좌표로 lat/lon을 환산한다:
```js
const raycaster = new THREE.Raycaster();
const pointerNdc = new THREE.Vector2();
const globeCenterWorld = new THREE.Vector3();

function hoverScreenToLatLon(clientX, clientY, canvasRect) {
  pointerNdc.x = ((clientX - canvasRect.left) / canvasRect.width) * 2 - 1;
  pointerNdc.y = -((clientY - canvasRect.top) / canvasRect.height) * 2 + 1;
  raycaster.setFromCamera(pointerNdc, camera);
  globeCenterWorld.setFromMatrixPosition(earthGroup.matrixWorld);
  const dir = raycaster.ray.direction.clone();
  const sphere = new THREE.Sphere(globeCenterWorld, R);
  const hit = new THREE.Vector3();
  if (!raycaster.ray.intersectSphere(sphere, hit)) return null;
  const local = earthGroup.worldToLocal(hit.clone());
  const lat = 90 - Math.acos(local.y / R) * 180 / Math.PI;
  const theta = Math.atan2(local.z, -local.x);
  const lon = theta * 180 / Math.PI - 180;
  return { lat, lon };
}
```

**주의:** `latLonToVec3(lat, lon, r)` 의 좌표계는 `phi = (90-lat)*π/180`, `theta = (lon+180)*π/180`, `x = -r sinφ cosθ`, `z = r sinφ sinθ`, `y = r cosφ` 이다. 따라서 역변환은 `lat = 90 - acos(y/r)*180/π`, `θ = atan2(z, -x)`, `lon = θ*180/π - 180` 이다. `-180` 보정이 반드시 필요하다 (θ 는 -π~π 범위).

- [ ] **Step 3: 문법 검증**

Run: `node --input-type=module --check` (또는 브라우저 콘솔 오류 없음)
Expected: 구문 오류 없음.

- [ ] **Step 4: Commit**

```bash
git add PlanetMatrix.html
git commit -m "feat: add point-in-polygon country hit-testing"
```

---

### Task 3: 하이라이트 렌더링 (실루엣 메쉬 + 국경선 강조)

**Files:**
- Modify: `PlanetMatrix.html`

**Interfaces:**
- Consumes: `countryPolygons`, `latLonToVec3`, `geoRingToVec3s`(기존), `R`, `earthGroup`, `scene`.
- Produces: `currentHover` (countryPolygons 원소 또는 null).
- Produces: `function latLonRingToVec3s(ring, radius)` → `THREE.Vector3[]` (alias of `geoRingToVec3s`; 재사용).
- Produces: `function createHighlight(country)` → `THREE.Group` (실루엣 메쉬 + 국경선 라인 포함).
- Produces: `function clearHighlight()`, `function setHighlight(country)`.
- Produces: `highlightGroup` (생성된 하이라이트를 담는 그룹, scene에 부착).

**배경:** 호버된 국가의 폴리곤을 그대로 구면 위 팬 메쉬로 재구성. MultiPolygon이면 각 다각형을 별도 팬으로. 홀은 근사 생략(시각용 실루엣). 국경선은 해당 국가 꼭짓점으로 개별 LineSegments 생성(흰색). 모든 것을 하나의 `highlightGroup`에 담아 추가/제거를 쉽게 한다.

- [ ] **Step 1: 하이라이트 그룹 + 생성 로직 추가**

```js
const highlightGroup = new THREE.Group();
scene.add(highlightGroup);
highlightGroup.visible = false;
let currentHover = null;
```

실루엣 메쉬 생성 (팬 삼각화):
```js
function addFanMeshForRing(ringVecs, target, color, fillRadius) {
  if (ringVecs.length < 3) return;
  const pos = [];
  for (let i = 1; i < ringVecs.length - 1; i++) {
    pos.push(ringVecs[0].x, ringVecs[0].y, ringVecs[0].z);
    pos.push(ringVecs[i].x, ringVecs[i].y, ringVecs[i].z);
    pos.push(ringVecs[i + 1].x, ringVecs[i + 1].y, ringVecs[i + 1].z);
  }
  const geom = new THREE.BufferGeometry();
  geom.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  geom.computeVertexNormals();
  const mat = new THREE.MeshBasicMaterial({
    color,
    transparent: true,
    opacity: 0.35,
    side: THREE.DoubleSide,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
  });
  target.add(new THREE.Mesh(geom, mat));
}
```

`createHighlight(country)`:
```js
function createHighlight(country) {
  highlightGroup.clear();
  const fillRadius = R * 1.012;
  const lineRadius = R * 1.02;
  const polys = country.type === 'MultiPolygon' ? country.polygon : [country.polygon];

  const highlightFill = new THREE.Group();
  for (const poly of polys) {
    for (const ring of poly) {
      addFanMeshForRing(geoRingToVec3s(ring, fillRadius), highlightFill, 0xffe066, fillRadius);
    }
  }
  highlightGroup.add(highlightFill);

  const linePos = [];
  for (const poly of polys) {
    for (const ring of poly) {
      ringToSegmentPositions(geoRingToVec3s(ring, lineRadius), linePos);
    }
  }
  const lineGeom = new THREE.BufferGeometry();
  lineGeom.setAttribute('position', new THREE.Float32BufferAttribute(linePos, 3));
  const lineMat = new THREE.LineBasicMaterial({
    color: 0xffffff,
    transparent: true,
    opacity: 1,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
  });
  highlightGroup.add(new THREE.LineSegments(lineGeom, lineMat));
}
```

- [ ] **Step 2: setHighlight/clearHighlight**

```js
function setHighlight(country) {
  if (country === currentHover) return;
  currentHover = country;
  if (!country) {
    highlightGroup.visible = false;
    return;
  }
  createHighlight(country);
  highlightGroup.visible = true;
}

function clearHighlight() {
  if (currentHover === null) return;
  currentHover = null;
  highlightGroup.visible = false;
}
```

 `THREE.Group.clear()` 는 r160 에서 마지막 자식까지 제거한다 (사용 가능).

- [ ] **Step 3: 문법 검증**

Run: `node --input-type=module --check` (또는 브라우저 콘솔 오류 없음)
Expected: 구문 오류 없음.

- [ ] **Step 4: Commit**

```bash
git add PlanetMatrix.html
git commit -m "feat: add hover highlight silhouette mesh and border emphasis"
```

---

### Task 4: 이벤트 연결 + 커서 처리 + 호버 갱신

**Files:**
- Modify: `PlanetMatrix.html`

**Interfaces:**
- Consumes: `hoverScreenToLatLon`, `findCountryByLatLon`, `setHighlight`, `clearHighlight`, `currentHover`.
- Produces: `pointermove`/`pointerleave` 핸들러, 캔버스 커서 스타일 변경.

**배경:** 마우스 이동 시 매 프레임 갱신. 이미 호버된 국가 위에 있으면 재렌더링을 생략하려면, 현재는 `setHighlight` 내부에서 동일 국가면 early-return 하므로 충분하다. 단, 같은 위도/경도가 아닌 같은 국가 식별은 `findCountryByLatLon` 결과 객체와 `currentHover` 객체 동일성으로 판단한다 (동일한 원소 참조 유지).

- [ ] **Step 1: pointermove/pointerleave 핸들러 + animate 갱신 + 커서 처리**

`pointermove`에서 마지막 포인터 좌표를 저장하고, `updateHoverFromPointer()`가 매 프레임(`animate`)마다 재계산하도록 한다. 이렇게 하면 지구가 자동 회전해도 마우스를 움직이지 않은 채 호버 대상이 바뀌는 것이 반영된다. `setHighlight`가 동일 국가면 early-return 하므로 회전 중 재호출은 무해하다.

```js
let hoverPtr = null;

function updateHoverFromPointer() {
  if (!hoverPtr) { clearHighlight(); return; }
  const ll = hoverScreenToLatLon(hoverPtr.x, hoverPtr.y, canvasRect());
  if (!ll) { clearHighlight(); canvas.style.cursor = 'grab'; return; }
  const country = findCountryByLatLon(ll.lat, ll.lon);
  if (country) { setHighlight(country); canvas.style.cursor = 'pointer'; }
  else { clearHighlight(); canvas.style.cursor = 'grab'; }
}

function canvasRect() { return canvas.getBoundingClientRect(); }

canvas.addEventListener('pointermove', (e) => {
  hoverPtr = { x: e.clientX, y: e.clientY };
  updateHoverFromPointer();
});

canvas.addEventListener('pointerleave', () => {
  hoverPtr = null;
  clearHighlight();
  canvas.style.cursor = 'grab';
});
```

`animate()` 루프에 `updateHoverFromPointer()` 를 추가:
```js
function animate() {
  requestAnimationFrame(animate);
  controls.update();
  updateHoverFromPointer();
  renderer.render(scene, camera);
}
```

- [ ] **Step 2: 브라우저 검증 (Orca)**
  - 서버 `http://localhost:8888` 실행 확인.
  - `orca goto` → 페이지 로드, 콘솔 오류 없음 확인.
  - `orca eval` 로 `findCountryByLatLon(37.5, 127.0)` 호출 시 `null` 아님(대한민국) 확인. 단, 이 함수들은 module 스코프라 전역 접근 불가 → 검증은 페이지의 `pointermove` 실제 동작(픽셀 변화)으로 대신 확인한다.

- [ ] **Step 3: 렌더링 검증 (하이라이트 픽셀 존재)**
  `orca eval` 로 캔버스에 황색(0xffe066 ≈ R>200, G>180, B<140) 실루엣 픽셀이 생기는지 이벤트 디스패치로 확인:
  - `canvas.dispatchEvent(new PointerEvent('pointermove', { clientX, clientY, bubbles: true }))` 를 지구 표면 위치로 트리거.
  - 이후 readPixels 로 황색 픽셀 존재 확인.
  - 트리거 쉽지 않으면, 한국 중심 화면 좌표를 임의로 잡아 여러 점 시도.

- [ ] **Step 4: Commit**

```bash
git add PlanetMatrix.html
git commit -m "feat: wire pointer hover to country highlight with rotating support"
```
