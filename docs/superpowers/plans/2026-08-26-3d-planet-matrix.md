# 3D Planet Matrix Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** 단일 HTML 파일로, 지구를 네온 매트릭스 포인트 클라우드로 렌더링하고 세계 각국의 국경선을 3D 구면 위에 표시한다.

**Architecture:** Three.js(CDN)로 세 가지 계층을 렌더링한다 — ① 위경도 격자 포인트로 만든 매트릭스 지구 표면(입자 구), ② world-atlas 50m TopoJSON을 topojson-client로 GeoJSON 변환한 뒤 lat/lon → 3D 구면 좌표로 매핑한 국경선(LineSegments), ③ 어두운 배경과 주변 부유 입자. 모든 지구 표면 좌표는 공통의 `latLonToVec3` 함수로 생성되어 동일 구면에 정렬된다.

**Tech Stack:** Three.js 0.160 UMD (CDN), OrbitControls examples UMD, topojson-client@3 (CDN), world-atlas@2 countries-50m.json (CDN)

## Global Constraints

- 단일 파일 `PlanetMatrix.html` (루트, 저장소 컨벤션대로 대문자 파일명의 독립 HTML 시각화)
- 모든 외부 리소스는 CDN에서 로드 (오프라인 임베드 아님)
- 뷰포트 크기 변경에 따라 반응형 리사이즈
- 데이터 로드 실패/파싱 오류 시 콘솔에 명확한 에러 로그
- 지구 표면/국경선 모두 `latLonToVec3` 공통 좌표 변환 사용 (반지름 값만 다름)
- 코드에 주석 금지 (사용자 지침)

---

### Task 1: HTML 스캐폴드 + Three.js 장면/카메라/렌더러/OrbitControls

**Files:**
- Create: `PlanetMatrix.html`

**Interfaces:**
- Produces: `<canvas id="scene">`, 전역 `THREE`, `OrbitControls`, `scene`, `camera`, `renderer`, `controls`. 이후 Task가 이 객체들에 추가한다.
- Produces: `function latLonToVec3(lat, lon, radius)` — lat/lon(도) + radius → THREE.Vector3. forward 선언.

- [ ] **Step 1: 기본 파일 + Three.js 설정**
  CDN 스크립트 태그(three.min.js UMD, OrbitControls UMD), full-viewport `<canvas>`/스타일, `scene`(어두운 배경색 `#050810`), `PerspectiveCamera`, `WebGLRenderer`(antialias, setSize, devicePixelRatio), `OrbitControls`(autoRotate true, slow speed), `requestAnimationFrame` 루프, `resize` 이벤트 핸들러, `latLonToVec3` 헬퍼를 포함한 `PlanetMatrix.html` 작성.

- [ ] **Step 2: 파일로 열어 장면 확인**
  Run: 브라우저에서 `planetmatrix.html` 열기 (또는 `open PlanetMatrix.html`)
  Expected: 어두운 화면, 콘솔 오류 없음, 카메라가 중앙을 바라봄.

- [ ] **Step 3: Commit**
```bash
git add PlanetMatrix.html
git commit -m "feat: add 3D Planet Matrix canvas + three.js scene"
```

---

### Task 2: 매트릭스 지구 표면 (포인트 클라우드)

**Files:**
- Modify: `PlanetMatrix.html`

**Interfaces:**
- Consumes: `latLonToVec3(lat, lon, radius)`, `scene`
- Produces: `particles` (THREE.Points) 를 scene에 추가.

- [ ] **Step 1: 위경도 격자 포인트 생성 함수 추가**
  지구 표면을 컨트롤하는 상수와 함께 구현:
  - 상수: `R = 1`, `PARTICLE_COUNT` 혹은 격자 스텝(latStride=2, lonStride=3)
  - lat 은 -80°~80°(극점 부근 밀집 방지를 위해 극 제외), lon 은 -180°~180°
  - 각 격자점을 `latLonToVec3(lat, lon, R)` 로 변환해 `BufferGeometry` position 에 누적
  - `PointsMaterial`: color `#0ff8c0` (네온 청록), size ~0.008, transparent, depthWrite false, opacity 조절, additive blending(매트릭스감)
  - center 지구본 그룹 `earthGroup` 를 만들고 particles 를 children 으로 추가 (Task 4의 국경선도 이 그룹에 넣어 함께 회전)

- [ ] **Step 2: 시각 확인**
  Run: 브라우저 새로고침
  Expected: 네온 청록색 입자로 이루어진 구가 보임.

- [ ] **Step 3: Commit**
```bash
git add PlanetMatrix.html
git commit -m "feat: add matrix particle globe surface"
```

---

### Task 3: 세계 GeoJSON 로드 + 좌표 변환 (국경 폴리곤 → 3D 선분)

**Files:**
- Modify: `PlanetMatrix.html`

**Interfaces:**
- Consumes: 전역 `topojson` (CDN), `latLonToVec3(lat, lon, radius)`
- Produces: `async function loadCountries()` — 상세/실패 콘솔 로그와 함께 `Promise<THREE.LineSegments>` 반환. 이후 Task 4가 사용.
- Produces: `function geoRingToVec3s(ring, radius)` — GeoJSON 좌표 고리 `[[lon,lat],...]` → `THREE.Vector3[]` (닫힘 보장).

- [ ] **Step 1: topojson-client + world-atlas CDN 스크립트/리소스 추가**
  `<script src="https://cdn.jsdelivr.net/npm/topojson-client@3">` 추가. 국가 데이터는 `fetch` 로 `https://cdn.jsdelivr.net/npm/world-atlas@2/countries-50m.json` 요청.

- [ ] **Step 2: 좌표 변환 + 로더 구현**
  `geoRingToVec3s(ring, radius)`: ring 좌표를 lat/lon 으로 읽어(GeoJSON은 `[lon, lat]` 순서) `latLonToVec3` 로 변환 배열 생성. 닫힘을 위해 마지막 점이 첫 점과 다르면 첫 점을 끝에 추가.
  `loadCountries()`:
  - `const topo = await (await fetch(URL)).json()`
  - `const geo = topojson.feature(topo, topo.objects.countries)` → FeatureCollection
  - `geo.features` 각각의 `geometry.type` 처리 (`Polygon`: geometry.coordinates 가 rings 배열, `MultiPolygon`: coordinates[0] 이 rings 배열)
  - 모든 ring 을 `geoRingToVec3s(ring, 1.006)` 로 변환해 하나의 position 배열로 누적
  - 누적 결과로 `BufferGeometry` + `LineSegments` 생성, 반환
  - 실패 시 `console.error` 로 명확히 로그

- [ ] **Step 3: 로더 호출 + 추가**
  `loadCountries().then(ls => ls && earthGroup.add(ls))` 로 scene에 연결. 로드 중/실패에 대비해 try/catch.

- [ ] **Step 4: 시각 확인**
  Run: 브라우저 새로고침 (네트워크 허용)
  Expected: 콘솔 오류 없음, 입자 구 위에 국경선(선)이 오버레이됨(아직 색상은 기본).

- [ ] **Step 5: Commit**
```bash
git add PlanetMatrix.html
git commit -m "feat: load world 50m borders via topojson and map to 3D sphere"
```

---

### Task 4: 국경선 스타일 + 매트릭스 배경 입자

**Files:**
- Modify: `PlanetMatrix.html`

**Interfaces:**
- Consumes: `loadCountries()`, `earthGroup`, `scene`

- [ ] **Step 1: 국경선 네온 스타일 적용**
  Task 3 가 반환한 `LineSegments` 에 `LineBasicMaterial` 을 적용: color `#00ffd0` (밝은 시안), transparent, additive blending, opacity ~0.9, 그리고 라인 폭 증가 효과(라인은 WebGL에서 1px 고정이므로 동일 좌표를 두 번 그리거나 `LineBasicMaterial`에 `linewidth` 시도 — 지원 안 되면 밝은 색/두 번 렌더로 보완). `computeLineDistances` 대신 단순 position 으로 렌더.

- [ ] **Step 2: 배경 매트릭스 입자(star field) 추가**
  반지름 ~6~12 구면 위에 무작위 분포하는 백색/청록 소입자 `Points`를 scene에 직접 추가 (지구 회전과 무관하게 고정). PointsMaterial: size 0.02~0.05, opacity 낮음.

- [ ] **Step 3: 최종 시각·인터랙션 확인**
  Run: 브라우저 새로고침
  Expected: 어두운 배경, 네온 입자 구, 선명한 사안 국경선, 주변 부유 입자, 자동 회전 + 드래그/줌 동작.

- [ ] **Step 4: Commit**
```bash
git add PlanetMatrix.html
git commit -m "feat: style neon borders and add matrix background particles"
```

---

### Task 5: 검증 (Global Constraints)

**Files:**
- Verify: `PlanetMatrix.html`

- [ ] **Step 1: 전역 제약 점검**
  - 반응형 리사이즈 동작 확인
  - 콘솔에 오류/경고 없는지 확인
  - 국경선이 입자 위에 명확히 보이는지 확인
  - `latLonToVec3` 가 입자/국경 모두 동일 변환 사용 확인

- [ ] **Step 2: 브라우저에서 대표 국가 경계 육안 확인**
  Run: 횡스크롤/줌으로 유럽·아시아·아프리카 국경이 닫혀 보이는지 확인
  Expected: 국가 간 경계가 닫힌 고리로 뚜렷이 구분됨.

- [ ] **Step 3: 최종 커밋 (필요시)**
```bash
git add PlanetMatrix.html
git commit -m "chore: finalize 3D Planet Matrix"
```
