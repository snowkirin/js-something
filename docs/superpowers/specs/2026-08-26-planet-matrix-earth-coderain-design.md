# Planet Matrix — 매트릭스 코드리인 지구, 설계 문서

## 개요

"Earth를 3D Planet Matrix로 구현"의 결과물: **매트릭스 영화의 초록색 코드리인이 구면 위에서 흘러내리는 지구**를 만든다. 대륙은 밝은 코드로 선명하게, 대양은 희미한 코드로 구분한다. hover/click으로 국가를 선택·표시하고, 회전/레인 속도와 방향을 조절하는 제어 패널을 제공한다.

- 산출물: 저장소 루트의 standalone 단일 HTML 파일 `PlanetMatrix.html` (빌드 없음). 과거에 존재했던 이름이 동일한 wireframe `PlanetMatrix.html`은 삭제된 상태로, 이번 구현은 그 코드·컨셉을 계승하지 않고 완전히 새로 구현한다(등사각 투영 좌표 수식과 point-in-polygon 기하학 유틸의 알고리즘만 참조).
- 렌더링 방식: **CanvasTexture 2D 레인 → 구면 매핑**. 매 프레임 오프스크린 2D 캔버스에 코드리인을 그려 `CanvasTexture`로 구문에 붙인다(대안인 3D 스프라이트·프래그먼트 셰이더 방식은 복잡도 대비 이득이 적어 배제).

## 의존성 (전부 CDN, importmap)

| 의존성 | 용도 |
|---|---|
| three@0.160.0 (jsdelivr, `three` + `three/addons/`) | WebGL 씬, 구, OrbitControls |
| topojson-client@3 (jsdelivr, `feature`) | TopoJSON → GeoJSON 변환 |
| world-atlas@2 `countries-50m.json` (jsdelivr, 런타임 fetch) | 국가 다각형 + 국명 |

## 씬 구성 (three.js)

반지름 `R = 1`. 씬 배경 `#050810`. 카메라 PerspectiveCamera(50, 0.1–100), 초기 위치 `(0, 0.6, 3.2)`.

| 레이어 | 반지름 | 재질 | 비고 |
|---|---|---|---|
| 오션 베이스 구 | R×0.999 | MeshBasicMaterial, 어두운 남색(`#08182a` 계열), transparent | 레인 아래 어두운 바다 색감 |
| 레인 구 | R | MeshBasicMaterial({ map: rainTexture }) | 코드리인 본체. **NormalBlending, additive 금지**(과거 glow 문제 회피) |
| 하이라이트 오버레이 구 | R×1.001 | MeshBasicMaterial({ map: highlightTexture, transparent, depthWrite: false }) | hover/click 국가 표시 |
| 배경 별 파티클 | — | Points, NormalBlending(additive 아님), 약 1500개 | 패널로 on/off |

`renderer.setPixelRatio(Math.min(devicePixelRatio, 2))`.

## 코드리인 렌더링 (2D 캔버스 → 텍스처)

- 오프스크린 캔버스 `2048×1024`, 등사각 투영(equirectangular):
  - x = (lon + 180) / 360 × W, y = (90 − lat) / 180 × H (y=0이 북극)
  - three SphereGeometry UV와 정렬: `flipY`는 기본값 `true`를 그대로 사용(변경 금지). canvas 0행(북극) ↔ v=1(구 상단), u=0 ↔ 경도 -180. 구현 시 화면에서 북극이 위에 오는지 반드시 확인.
- **컬럼 구조**: 셀 크기(너비×높이) = 글리프 크기(기본 16px, 정사각). 컬럼 수 = 2048 ÷ 글리프 크기 (기본 128개). 컬럼마다 `{ headY, speed, cells[] }` 상태.
- **레인 방향**: 캔버스 y 증가 방향(북극 → 남극, 즉 경선 따라 위에서 아래로)으로 떨어진다. 헤드는 y+ 방향으로 진행하며, 컬럼 끝(남극)에 도달하면 속도·시작 위치를 랜덤화해 재시작한다.
- **매 프레임 루프**:
  1. 잔상: `fillStyle = rgba(2,6,10, 0.25)` 전체 fillRect (클래식 매트릭스 트레일)
  2. 컬럼마다 헤드 진행(speed × dt). 헤드 아래 새 셀이 추가되면 랜덤 글리프 하나 `fillText`
  3. `rainTexture.needsUpdate = true`
- **글리프 문자셋**: 가타카나(アイウエオ카キクケ코サシスセソ타チツテトナニヌネノハヒフヘホマミムメモヤユヨラリルレロワヲン) + 숫자 + 라틴 대문자 혼합. 폰트: `"<size>px 'Hiragino Sans', monospace"` 계열.
- **육지/대양 밝기 구분**: 셀 좌표의 육지 마스크를 조회(아래 참조).
  - 육지: 본문 `#00ff41`, 헤드(가장 앞 글자) 흰색 `#eaffea`. 밝기 1.0
  - 대양: `#0a4a3a` 계열 어두운 시안, alpha 0.25 내외, 셀 spawn 확률을 낮추어 희미한 점멸로 표현
- **글리프 크기 패널 변경** 시 컬럼 수가 변하므로 레인 상태 전체를 재구축한다.

## 육지 마스크

- world-atlas `countries-50m.json`을 `topojson-client feature()`로 GeoJSON 변환 후, 1024×512 오프스크린 마스크 캔버스에 2D `Path2D`로 다각형을 채워 그림. MultiPolygon은 폴리곤당 서브패스.
- 날짜 변경선(180°)을 교차하는 링(러시아·피지 등)은 링의 경도 범위가 180°를 초과하면 -360/+360 시프트한 복사본을 함께 그려 seam 아티팩트를 방지.
- 캔버스 `getImageData`로 `Uint8Array`(1=육지, 0=대양)를 추출. 레인 루프는 셀 좌표를 1024×512 스케일로 변환해 1byte 조회.
- 폴리곤 채우기는 Canvas 2D가 winding/holes를 자동으로 처리한다(내부 호랑은 자동 뚫림).

## 국가 hover / click

- **레이캐스트**: canvas pointer 이벤트 → NDC → `Raycaster`로 레인 구(R 중심 원구)와 교점 → local 좌표에서 lat/lon 역변환.
- **국가 판정**: lat/lon의 point-in-polygon(환형 기본 + MultiPolygon·홀 처리). 국가 목록이 250개 내외라 선형 탐색으로 충분(호버는 pointermove마다, 비용 수 µs).
- **호버**: 하이라이트 캔버스(1024×512, 등사각)에 해당 국가 다각형을 흰색 둘레 + 연한 채우기로 다시 그림 → 오버레이 텍스처 `needsUpdate`. 호버 대상이 바뀔 때만 재그림.
- **클릭**: 국가 선택. 노란 채우기(`#ffe066` 계열, 지속) + HUD에 국명·심점 위경도 표시. 바다(국가가 없는 곳) 클릭 시 선택 해제.
- 하이라이트 캔버스에 그려진 폴리곤도 같은 날짜 변경선 seam 규칙을 적용.

## 제어 패널 (DOM, 우상단 고정)

모노스페이스·다크·반투명·초록 텍스트 스타일.

| 컨트롤 | 타입 | 범위/값 | 동작 |
|---|---|---|---|
| 회전 속도 | 슬라이더 | 0–3 (step 0.1) | `controls.autoRotateSpeed` |
| 회전 방향 | 토글(정방향/역방향) | ±1 | autoRotateSpeed 부호 |
| 레인 속도 | 슬라이더 | 0.2–3 (step 0.1) | 컬럼 헤드 속도 배율 |
| 글리프 크기 | 슬라이더 | 10–24 (step 2, px) | 컬럼 재구축 + 폰트 크기 |
| 별 파티클 | 토글 | on/off | Points visible |
| 일시정지 | 버튼 | — | 레인 진행 + 자동 회전 모두 정지(구동 시 복원) |

- 패널 조작은 OrbitControls 드래그와 충돌 없이 패널 영역에만 이벤트가 잡힌다.

## HUD (DOM, 좌하단)

- 1행: `PLANETARY MATRIX // EARTH`
- 2행(상태별): `LOADING TERRAIN DATA…` → 정상 후 hover 시 국명, 선택 시 `국명 (위도, 경도)`, 로드 실패 시 `ERROR: 국경 데이터 로드 실패 (HTTP <code>)`
- `pointer-events: none` (레이캐스트 방해 금지).

## 오류 처리

- TopoJSON fetch 실패: HUD 오류 표시. 육지 마스크를 0(전체 대양)으로 초기화해 희미한 대양 레인만 계속 렌더 — 페이지는 동작 유지.
- 하이라이트/마스크 래스터라이즈 예외: try/catch로 잡고 콘솔 경고 + HUD에 표시.
- resize: 카메라 aspect + 렌더러 + 텍스처 무관(캔버스 해상도는 고정).

## 성능 목표

- 60fps (데스크톱 기준). 매 프레임 비용: fillRect 1회 + fillText 150~300회 + 텍스처 업로드(2048×1024, three.js가 GPU 업로드).
- heavy 작업을 모두 초기화 1회로 묶음: TopoJSON 파싱, 마스크 래스터라이즈, ImageData 추출.

## 파일 구조

```
PlanetMatrix.html                          — 산출물 (standalone, 루트)
docs/superpowers/specs/2026-08-26-planet-matrix-earth-coderain-design.md — 본 문서
```

외부 파일·임베딩 데이터 없음. 국가 데이터는 전부 런타임 CDN fetch.

## 검증 (브라우저 수동 체크리스트)

1. 북극이 위, 그린란드·남극대륙 위치 정상, 날짜 변경선 seam 아티팩트 없음(러시아 극동, 알래스카 인접부)
2. 대륙은 선명한 초록 레인, 대양은 희미 — 대륙 윤곽이 한눈에 식별 가능
3. hover: 국가 흰 둘레가 정확하게 해당 국가에만 표시(러시아·인도네시아·나미비아 등 다각형 복잡한 지역, 섬 지역 포함)
4. click: 국가 선택 → 노란 하이라이트 + HUD 국명·좌표. 바다 클릭 시 해제
5. 패널: 회전 속도/방향, 레인 속도, 글리프 크기(재구축 후에도 정상), 별 토글, 일시정지/재개
6. 콘솔 에러 0건, 60fps 유지(DevTools Performance 또는 FPS 확인)
7. TopoJSON fetch 차단 시(네트워크 off 모의로) HUD 오류 + 대양 레인만 동작

## 범위 제외 (YAGNI)

- 3D 패럴랙스 글리프(인스턴스 스프라이트), 셰이더 절차적 레인
- 국가 데이터 임베딩(오프라인 동작) — CDN 의존 허용
- 모바일/터치 최적화(기본 터치 드래그는 OrbitControls가 지원하나 별도 최적화 없음)
- bloom/post-processing, 사운드
- 국기·자주 쓰는 국가 목록 등 메타 정보
- 단위 테스트(standalone HTML 특성상 브라우저 수동 검증으로 대체)
