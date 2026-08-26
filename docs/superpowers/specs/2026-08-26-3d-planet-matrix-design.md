# 3D Planet Matrix 설계 문서

**날짜:** 2026-08-26

## 목적

지구를 3D "Planet Matrix" 형태로 시각화한다. 각 나라의 국경선을 명확히 표시한다.

## 핵심 요구사항

- **단일 HTML 파일** 로 구현 (CDN 의존)
- 지구 표면을 **네온 매트릭스 포인트 클라우드**(위경도 격자 입자)로 표현
- **국경선**을 세계 GeoJSON 데이터 기반으로 3D 구면 위에 오버레이
- 매트릭스 특유의 어두운 배경 + 네온(청록/초록) 시각 스타일
- 자동 회전 + 마우스 드래그 인터랙션

## 기술 스택 / 데이터 소스

- **Three.js**: CDN (`https://cdn.jsdelivr.net/npm/three@0.160.0/build/three.min.js` UMD)
- **OrbitControls**: Three.js examples (CDN UMD build)
- **topojson-client**: `https://cdn.jsdelivr.net/npm/topojson-client@3`
- **국경 데이터 (고해상도 50m)**: `https://cdn.jsdelivr.net/npm/world-atlas@2/countries-50m.json` (TopoJSON) → topojson-client 로 GeoJSON 변환

## 렌더링 방식

1. **매트릭스 지구 표면**
   - 위경도를 규칙적 격자로 샘플링(예: lat -80~80, lon 전체, 스텝 2~3도)
   - 각 격자점을 lat/lon → 3D 구면 좌표(반지름 r=1)로 변환
   - `THREE.Points` + `PointsMaterial`(네온 청록) 로 렌더
   - 지구를 바다/대륙 구분 없이 균일한 입자 구로 표현하고, 국경선으로 대륙·국가 경계를 드러냄

2. **국경선**
   - GeoJSON 폴리곤의 각 고리(coordinate ring)의 좌표를 lat/lon → 3D 구면 좌표(반지름 r=1.005, 약간 돌출)로 변환
   - `THREE.LineSegments` 또는 인접 점을 잇는 `Line`으로 렌더
   - 네온 강조색(밝은 시안/그린) 으로 포인트 위에 선명하게 표시
   - 각 closed 폴리곤은 마지막 점 → 첫 점을 연결해 닫힘 유지

3. **매트릭스 배경/효과**
   - 어두운 배경(scene background)
   - 지구 주변 부유 입자(star field) 로 스타일 보강
   - 자동 회전(`requestAnimationFrame`) + OrbitControls 드래그

## 좌표 변환 (공통 함수)

```js
function latLonToVec3(lat, lon, radius) {
  const phi = (90 - lat) * Math.PI / 180;   // 극
  const theta = (lon + 180) * Math.PI / 180; // 경도
  const x = -radius * Math.sin(phi) * Math.cos(theta);
  const z = radius * Math.sin(phi) * Math.sin(theta);
  const y = radius * Math.cos(phi);
  return new THREE.Vector3(x, y, z);
}
```

- lat/lon 은 도 단위 입력, 반환은 3D 구면 좌표
- 모든 지구본 점(매트릭스 격자, 국경선)이 동일한 함수로 매핑되어 동일 구면에 정렬됨

## 상호작용

- 자동 회전 (느린 회전 속도)
- 마우스 드래그: OrbitControls 로 회전/팬
- 휠: 줌
- 회전/렌더 루프: `requestAnimationFrame`

## 파일 구조

- **Create:** `PlanetMatrix.html` (루트, 저장소의 기존 시각화 HTML 컨벤션과 일치)

## 성공 기준

- 브라우저에서 단일 HTML 파일 열면 3D 지구(입자 구)가 보임
- 국경선이 지구 표면 위 네온으로 표시되어 국가 경계가 식별 가능
- 자동 회전 및 드래그 인터랙션 동작
- 콘솔 오류 없이 로드
