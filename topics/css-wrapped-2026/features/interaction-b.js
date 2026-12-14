CSSW.add([
  {
    id: 'scroll-axis-lock',
    cat: 'interaction',
    name: 'CSS scroll-axis-lock',
    ko: 'CSS scroll-axis-lock 속성',
    tagline: '2차원 스크롤 컨테이너에서 브라우저가 스크롤 제스처를 한 축으로 고정할지 정합니다.',
    chrome: 153,
    detect: () => CSS.supports('scroll-axis-lock', 'none'),
    body: [
      '터치스크린이나 트랙패드로 가로세로 모두 스크롤되는 영역을 움직이면, 브라우저는 보통 <strong>레일링(railing)</strong>이라는 축 잠금 규칙을 적용합니다. 제스처가 거의 한 방향으로 시작되면 그 축으로만 스크롤하고 수직 방향의 움직임은 무시합니다. 긴 글을 읽을 때 화면이 옆으로 흔들리지 않게 막아 주는 장치입니다.',
      '그런데 지도, 확대한 이미지, 무한 캔버스, 2차원 스크롤 스냅 그리드처럼 자유롭게 끌어 다녀야 하는 화면에서는 이 규칙이 오히려 방해가 됩니다. 사용자는 대각선으로 움직이거나 제스처 도중에 부드럽게 방향을 틀고 싶어 합니다. Chrome 153부터 지원하는 <code>scroll-axis-lock</code> 속성을 사용하면 스크롤 컨테이너 하나만 축 잠금에서 뺄 수 있습니다.',
      '기본값 <code>auto</code>는 브라우저가 플랫폼마다 다른 축 잠금 규칙을 적용하도록 허용합니다. <code>none</code>을 지정하면 컨테이너가 입력된 2차원 이동량을 그대로 따라갑니다. 이때도 컴포지터 스크롤, 관성 스크롤, 스크롤바 같은 기본 동작은 유지됩니다. 가장자리에 닿았을 때 페이지까지 스크롤되거나 스와이프 내비게이션이 일어나지 않도록 <code>overscroll-behavior: contain</code>을 함께 지정하면 좋습니다.',
      '데모에서 <code>auto</code>와 <code>none</code>을 바꿔 가며 트랙패드나 터치스크린으로 그리드를 대각선이나 원을 그리듯 스크롤해 보세요. 오른쪽 그래프는 입력된 이동량(빨간 점선)과 실제 스크롤 위치(파란 실선)를 겹쳐 그리고, 배지는 축 잠금이 일어났는지 알려 줍니다. 마우스 휠처럼 레일링이 적용되지 않는 입력 장치에서는 두 값의 차이가 보이지 않을 수 있습니다.',
    ],
    syntax: [
      {
        lang: 'css',
        code: `.canvas-viewport {
 overflow: auto;
 overscroll-behavior: contain;
 scroll-axis-lock: none;
}`,
      },
    ],
    fallback: '대부분의 경우 <code>scroll-axis-lock: none</code>은 점진적 향상으로 깔끔하게 동작합니다. 지원하지 않는 브라우저는 이 선언을 무시하고, 기본 레일링이 적용된 일반 2차원 스크롤을 그대로 제공합니다.',
    links: [
      { label: '원본 데모 (CodePen)', href: 'https://codepen.io/editor/web-dot-dev/pen/01a1f89a-3f01-7fb4-8c36-bbac49634bba/07e47d11136b9862e174bf3aaffa2c44' },
      { label: '명세', href: 'https://drafts.csswg.org/css-overflow-5/#scroll-axis-locking' },
      { label: 'Chrome 개발자 문서', href: 'https://developer.chrome.com/docs/modern-web-guidance/guides/ui-behaviors/2d-panning' },
      { label: 'bram.us 글', href: 'https://www.bram.us/2026/08/09/unlock-diagonal-scrolling-with-css-scroll-axis-lock-none/' },
      { label: 'nerdy.dev 글', href: 'https://nerdy.dev/css-scroll-axis-lock' },
    ],
    demo: {
      html: `<main class="wrap">
  <header class="top">
    <h1>2D 패닝 캔버스</h1>
    <fieldset class="toggle">
      <legend>scroll-axis-lock</legend>
      <label><input type="radio" name="lock" value="auto" checked> auto</label>
      <label><input type="radio" name="lock" value="none"> none</label>
    </fieldset>
  </header>
  <p class="notice" id="notice" hidden>이 브라우저는 scroll-axis-lock을 지원하지 않습니다. 두 설정 모두 브라우저 기본 축 잠금이 적용됩니다.</p>

  <div class="stage">
    <div class="viewport" id="viewport" data-lock="auto" tabindex="0" role="region" aria-label="스크롤할 수 있는 2D 그리드">
      <div class="grid" id="grid"></div>
    </div>

    <aside class="panel">
      <p class="badge" id="badge" data-state="idle">대기 중</p>
      <svg class="trace" viewBox="-100 -100 200 200" role="img" aria-label="입력과 실제 스크롤 궤적">
        <line class="axis" x1="-100" y1="0" x2="100" y2="0" />
        <line class="axis" x1="0" y1="-100" x2="0" y2="100" />
        <polyline class="raw" id="raw" points="" />
        <polyline class="actual" id="actual" points="" />
      </svg>
      <ul class="legend">
        <li><span class="swatch raw"></span>입력 (Raw Input)</li>
        <li><span class="swatch actual"></span>실제 스크롤 (Actual Scroll)</li>
      </ul>
      <p class="hint">트랙패드나 터치스크린으로 그리드를 대각선이나 원을 그리듯 스크롤해 보세요.</p>
      <button type="button" id="clear">궤적 지우기</button>
    </aside>
  </div>
</main>`,
      css: `:root {
  --ink: #1f2430;
  --muted: #687083;
  --line: #e3e6ee;
  --raw: #e0475b;
  --actual: #2f6fed;
  color: var(--ink);
  background: #f6f7fb;
}

.wrap {
  max-width: 960px;
  margin: 0 auto;
  padding: 20px 16px;
}

.top {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  margin-bottom: 14px;
}

h1 {
  margin: 0;
  font-size: 1.25rem;
}

.toggle {
  display: flex;
  gap: 4px;
  margin: 0;
  padding: 4px;
  border: 1px solid var(--line);
  border-radius: 999px;
  background: #fff;
}

.toggle legend {
  float: left;
  padding: 6px 10px;
  color: var(--muted);
  font: 600 0.8rem ui-monospace, monospace;
}

.toggle label {
  padding: 6px 14px;
  border-radius: 999px;
  font: 600 0.85rem ui-monospace, monospace;
  cursor: pointer;
}

.toggle input {
  position: absolute;
  opacity: 0;
}

.toggle label:has(:checked) {
  background: var(--ink);
  color: #fff;
}

.toggle label:has(:focus-visible) {
  outline: 2px solid var(--actual);
  outline-offset: 2px;
}

.notice {
  margin: 0 0 12px;
  padding: 10px 14px;
  border-radius: 10px;
  background: #fff4d6;
  color: #7a5300;
}

.stage {
  display: grid;
  grid-template-columns: minmax(0, 1fr) 240px;
  gap: 16px;
}

@media (width < 640px) {
  .stage {
    grid-template-columns: minmax(0, 1fr);
  }
}

/* 핵심: 2D 스크롤 컨테이너 */
.viewport {
  height: clamp(260px, 62vh, 460px);
  overflow: auto;
  overscroll-behavior: contain;
  scroll-axis-lock: auto;
  border: 1px solid var(--line);
  border-radius: 16px;
  background: #fff;
}

.viewport[data-lock="none"] {
  scroll-axis-lock: none;
}

.viewport:focus-visible {
  outline: 3px solid var(--actual);
  outline-offset: 2px;
}

.grid {
  display: grid;
  grid-template-columns: repeat(16, 96px);
  grid-auto-rows: 96px;
  gap: 6px;
  width: max-content;
  padding: 6px;
}

.grid div {
  display: grid;
  place-items: center;
  border-radius: 10px;
  background: hsl(var(--h) 70% 94%);
  color: hsl(var(--h) 45% 35%);
  font: 600 0.9rem ui-monospace, monospace;
}

.panel {
  display: flex;
  flex-direction: column;
  gap: 10px;
  padding: 14px;
  border: 1px solid var(--line);
  border-radius: 16px;
  background: #fff;
}

.badge {
  margin: 0;
  padding: 8px 12px;
  border-radius: 10px;
  background: #eef0f5;
  color: var(--muted);
  font-weight: 600;
  text-align: center;
}

.badge[data-state="locked"] {
  background: #fde8eb;
  color: #a3192e;
}

.badge[data-state="free"] {
  background: #e3f6ea;
  color: #136c37;
}

.trace {
  width: 100%;
  aspect-ratio: 1;
  border-radius: 10px;
  background: #fafbfd;
}

.axis {
  stroke: var(--line);
  stroke-width: 1;
}

.raw,
.actual {
  fill: none;
  stroke-width: 3;
  stroke-linecap: round;
  stroke-linejoin: round;
}

.raw {
  stroke: var(--raw);
  stroke-dasharray: 6 5;
}

.actual {
  stroke: var(--actual);
}

.legend {
  display: grid;
  gap: 4px;
  margin: 0;
  padding: 0;
  list-style: none;
  font-size: 0.85rem;
}

.swatch {
  display: inline-block;
  width: 22px;
  margin-right: 8px;
  vertical-align: middle;
  border-top: 3px solid var(--actual);
}

.swatch.raw {
  border-top: 3px dashed var(--raw);
}

.hint {
  margin: 0;
  color: var(--muted);
  font-size: 0.85rem;
}

button {
  padding: 8px 12px;
  border: 1px solid var(--line);
  border-radius: 10px;
  background: #fff;
  font: inherit;
  cursor: pointer;
}

button:hover {
  background: #f1f3f8;
}`,
      js: `const viewport = document.getElementById('viewport');
const grid = document.getElementById('grid');
const badge = document.getElementById('badge');
const rawLine = document.getElementById('raw');
const actualLine = document.getElementById('actual');

if (!CSS.supports('scroll-axis-lock', 'none')) {
  document.getElementById('notice').hidden = false;
}

// 16 x 16 칸짜리 그리드를 만들고 가운데로 스크롤합니다.
for (let row = 0; row < 16; row++) {
  for (let col = 0; col < 16; col++) {
    const cell = document.createElement('div');
    cell.textContent = String.fromCharCode(65 + col) + (row + 1);
    cell.style.setProperty('--h', (col * 14 + row * 8) % 360);
    grid.append(cell);
  }
}
viewport.scrollTo((viewport.scrollWidth - viewport.clientWidth) / 2, (viewport.scrollHeight - viewport.clientHeight) / 2);

for (const radio of document.querySelectorAll('input[name="lock"]')) {
  radio.addEventListener('change', () => {
    viewport.dataset.lock = radio.value;
    console.log('scroll-axis-lock:', getComputedStyle(viewport).getPropertyValue('scroll-axis-lock') || radio.value);
    reset();
  });
}

// 제스처 하나 동안 입력 이동량(raw)과 실제 스크롤 위치(actual)를 기록합니다.
let gesture = null;
let endTimer;

function start() {
  gesture = { raw: [[0, 0]], actual: [[0, 0]], rx: 0, ry: 0, sx: viewport.scrollLeft, sy: viewport.scrollTop };
}

function addInput(dx, dy) {
  if (!gesture) start();
  gesture.rx += dx;
  gesture.ry += dy;
  gesture.raw.push([gesture.rx, gesture.ry]);
  clearTimeout(endTimer);
  endTimer = setTimeout(finish, 450);
  draw();
}

viewport.addEventListener('wheel', (e) => {
  const unit = e.deltaMode === 1 ? 16 : 1;
  addInput(e.deltaX * unit, e.deltaY * unit);
}, { passive: true });

let lastTouch = null;
viewport.addEventListener('touchstart', (e) => {
  lastTouch = e.touches[0];
}, { passive: true });
viewport.addEventListener('touchmove', (e) => {
  const t = e.touches[0];
  if (lastTouch) addInput(lastTouch.clientX - t.clientX, lastTouch.clientY - t.clientY);
  lastTouch = t;
}, { passive: true });

viewport.addEventListener('scroll', () => {
  if (!gesture) return;
  gesture.actual.push([viewport.scrollLeft - gesture.sx, viewport.scrollTop - gesture.sy]);
  draw();
});

// 경로가 한 축에 얼마나 치우쳤는지 계산합니다. 0이면 완전한 직선, 1이면 대각선입니다.
function spread(points) {
  let x = 0;
  let y = 0;
  for (let i = 1; i < points.length; i++) {
    x += Math.abs(points[i][0] - points[i - 1][0]);
    y += Math.abs(points[i][1] - points[i - 1][1]);
  }
  return { total: x + y, ratio: Math.min(x, y) / Math.max(x, y, 1) };
}

function judge() {
  const raw = spread(gesture.raw);
  const actual = spread(gesture.actual);
  if (raw.total < 30) return ['idle', '대기 중'];
  if (raw.ratio < 0.25) return ['straight', '거의 한 방향으로 입력했습니다'];
  if (actual.ratio < 0.08) return ['locked', '축 잠금 발생: 한 축으로만 스크롤됨'];
  return ['free', '축 잠금 없음: 자유로운 2D 스크롤'];
}

function toPoints(points, scale) {
  return points.map(([x, y]) => (x * scale).toFixed(1) + ',' + (y * scale).toFixed(1)).join(' ');
}

function draw() {
  const all = gesture.raw.concat(gesture.actual).flat();
  const scale = 88 / Math.max(60, ...all.map(Math.abs));
  rawLine.setAttribute('points', toPoints(gesture.raw, scale));
  actualLine.setAttribute('points', toPoints(gesture.actual, scale));
  const [state, label] = judge();
  badge.dataset.state = state;
  badge.textContent = label;
}

function finish() {
  if (gesture) console.log('제스처 종료:', badge.textContent);
  gesture = null;
}

function reset() {
  gesture = null;
  rawLine.setAttribute('points', '');
  actualLine.setAttribute('points', '');
  badge.dataset.state = 'idle';
  badge.textContent = '대기 중';
}

document.getElementById('clear').addEventListener('click', reset);`,
    },
  },

  {
    id: 'scroll-marker-group-modes',
    cat: 'interaction',
    name: 'scroll-marker-group modes',
    ko: 'scroll-marker-group 모드',
    tagline: 'CSS 캐러셀의 스크롤 마커가 링크처럼 동작할지 탭처럼 동작할지 고릅니다.',
    chrome: 154,
    detect: () => CSS.supports('scroll-marker-group', 'before tabs'),
    body: [
      'CSS 캐러셀에서는 <code>scroll-marker-group</code>을 지정하면 스크롤 컨테이너에서 <code>::scroll-marker</code> 내비게이션 점이나 탭을 바로 생성할 수 있습니다. 지금까지는 이 마커가 한 가지 상호작용 방식만 지원했기 때문에, 탭 형태의 캐러셀과 앵커 링크 목록이 같은 접근성 규칙과 키보드 동작을 따라야 했습니다.',
      'Chrome 154부터 <code>scroll-marker-group</code>은 <code>before</code>나 <code>after</code> 같은 위치 값 옆에 모드 키워드를 함께 받습니다. 기본값 <code>links</code>는 앵커 링크가 담긴 <code>&lt;nav&gt;</code>처럼 동작합니다(<code>navigation</code>, <code>link</code> 역할). 마커마다 <kbd>Tab</kbd> 정지점이 하나씩 생기고, 마커를 활성화하면 순차 포커스의 시작점이 대상 슬라이드로 옮겨집니다.',
      '<code>tabs</code>는 WAI-ARIA 탭 패턴을 그대로 구현합니다(<code>tablist</code>, <code>tab</code>, <code>tabpanel</code> 역할). 활성 마커만 <kbd>Tab</kbd> 정지점이 되고 화살표 키로 마커 사이를 이동합니다. <kbd>Tab</kbd>을 누르면 활성 슬라이드 안으로 바로 들어가고, 비활성 슬라이드는 접근성 트리에서 숨겨지며 포커스를 받지 않습니다.',
      '데모에서 위치와 모드를 바꾼 뒤 위쪽 시작 버튼부터 <kbd>Tab</kbd>과 화살표 키로 캐러셀을 탐색해 보세요. 아래쪽 키 입력 표시기에 누른 키와 포커스가 이동한 곳이 기록됩니다. <code>tabs</code> 모드에서는 마커 전체가 하나의 정지점이 되고 비활성 슬라이드의 버튼을 건너뛰는 것을 확인할 수 있습니다. DevTools 접근성 패널에서 마커의 역할이 <code>link</code>와 <code>tab</code> 사이에서 바뀌는 것도 볼 수 있습니다.',
    ],
    syntax: [
      {
        lang: 'css',
        code: `.carousel {
 scroll-marker-group: before; /* 모드를 지원하지 않는 브라우저용 폴백 */
 scroll-marker-group: before tabs;
}`,
      },
    ],
    fallback: '<code>scroll-marker-group</code>을 먼저 지원한 브라우저(Chromium 135~153)는 <code>links</code>나 <code>tabs</code> 키워드를 알지 못합니다. 그래서 <code>scroll-marker-group: before tabs;</code>만 작성하면 선언 전체를 버리고 마커를 하나도 그리지 않습니다. 위 예시처럼 위치 값만 적은 폴백 선언을 바로 위에 항상 남겨 두거나, 모드 전용 스타일을 <code>@supports (scroll-marker-group: before tabs)</code>로 감싸세요.',
    links: [
      { label: '원본 데모 (CodePen)', href: 'https://codepen.io/editor/web-dot-dev/pen/01a1f89a-55ce-7636-86fd-5131f4e9e583/e48cbe07d8673f7ee3465d748f9d3392' },
      { label: 'MDN 문서', href: 'https://developer.mozilla.org/docs/Web/CSS/Reference/Properties/scroll-marker-group' },
      { label: '명세', href: 'https://drafts.csswg.org/css-overflow-5/#scroll-marker-group-property' },
    ],
    demo: {
      html: `<main class="wrap">
  <h1>세 장짜리 CSS 캐러셀</h1>
  <div class="controls">
    <fieldset>
      <legend>마커 위치 (placement)</legend>
      <label><input type="radio" name="placement" value="before" checked> before</label>
      <label><input type="radio" name="placement" value="after"> after</label>
    </fieldset>
    <fieldset>
      <legend>마커 모드 (mode)</legend>
      <label><input type="radio" name="mode" value="links" checked> links</label>
      <label><input type="radio" name="mode" value="tabs"> tabs</label>
    </fieldset>
  </div>
  <p class="notice" id="notice" hidden>이 브라우저는 scroll-marker-group 모드 키워드를 지원하지 않습니다. 폴백 선언 덕분에 마커는 보이지만 모드는 바뀌지 않습니다.</p>
  <p class="decl"><code id="decl">scroll-marker-group: before links;</code></p>

  <button type="button" class="edge" id="start">시작점: 여기를 클릭하고 Tab을 눌러 보세요</button>

  <div class="carousel" id="carousel" data-placement="before" data-mode="links">
    <section class="slide" data-title="봄" aria-label="1 / 3">
      <h2>봄 산책 코스</h2>
      <p>벚꽃이 피는 강변을 따라 걷는 6km 코스입니다.</p>
      <button type="button">봄 코스 저장</button>
    </section>
    <section class="slide" data-title="여름" aria-label="2 / 3">
      <h2>여름 계곡 코스</h2>
      <p>그늘이 많은 숲길과 시원한 계곡을 지나는 코스입니다.</p>
      <button type="button">여름 코스 저장</button>
    </section>
    <section class="slide" data-title="가을" aria-label="3 / 3">
      <h2>가을 단풍 코스</h2>
      <p>능선을 따라 단풍을 내려다보는 전망 코스입니다.</p>
      <button type="button">가을 코스 저장</button>
    </section>
  </div>

  <button type="button" class="edge" id="end">끝점</button>

  <section class="keys" aria-label="키 입력 표시기">
    <ol class="keylog" id="keylog"></ol>
    <p>현재 포커스: <strong id="focus">없음</strong></p>
  </section>
</main>`,
      css: `:root {
  --ink: #1d2433;
  --muted: #667085;
  --line: #e2e5ec;
  --accent: #6b4ce6;
  color: var(--ink);
  background: #f7f7fb;
}

.wrap {
  max-width: 720px;
  margin: 0 auto;
  padding: 20px 16px;
}

h1 {
  margin: 0 0 12px;
  font-size: 1.25rem;
}

.controls {
  display: flex;
  flex-wrap: wrap;
  gap: 10px;
}

fieldset {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 4px;
  margin: 0;
  padding: 6px 8px;
  border: 1px solid var(--line);
  border-radius: 12px;
  background: #fff;
}

legend {
  float: left;
  margin-right: 6px;
  color: var(--muted);
  font-size: 0.8rem;
}

fieldset label {
  padding: 4px 12px;
  border-radius: 8px;
  font: 600 0.85rem ui-monospace, monospace;
  cursor: pointer;
}

fieldset label:has(:checked) {
  background: var(--accent);
  color: #fff;
}

.notice {
  padding: 10px 14px;
  border-radius: 10px;
  background: #fff4d6;
  color: #7a5300;
}

.decl {
  margin: 12px 0;
}

.decl code {
  padding: 4px 8px;
  border-radius: 6px;
  background: #ece9fb;
  color: #3d2a9c;
  font-size: 0.85rem;
}

.edge {
  padding: 6px 12px;
  border: 1px dashed #b9bfcc;
  border-radius: 8px;
  background: transparent;
  color: var(--muted);
  font: inherit;
  font-size: 0.85rem;
}

/* 캐러셀: 스크롤 스냅 + 스크롤 마커 */
.carousel {
  display: grid;
  grid-auto-flow: column;
  grid-auto-columns: 100%;
  margin: 12px 0;
  overflow-x: auto;
  overscroll-behavior-x: contain;
  scroll-snap-type: x mandatory;
  scrollbar-width: none;
  border-radius: 16px;

  scroll-marker-group: before; /* 모드를 지원하지 않는 브라우저용 폴백 */
  scroll-marker-group: before links;
}

.carousel[data-mode="tabs"] {
  scroll-marker-group: before;
  scroll-marker-group: before tabs;
}

.carousel[data-placement="after"] {
  scroll-marker-group: after;
  scroll-marker-group: after links;
}

.carousel[data-placement="after"][data-mode="tabs"] {
  scroll-marker-group: after;
  scroll-marker-group: after tabs;
}

@media (prefers-reduced-motion: no-preference) {
  .carousel {
    scroll-behavior: smooth;
  }
}

.carousel::scroll-marker-group {
  display: flex;
  align-items: center;
  justify-content: center;
  gap: 8px;
  min-height: 52px;
  padding: 8px;
}

.slide {
  display: grid;
  align-content: center;
  gap: 8px;
  min-height: 190px;
  padding: 24px 28px;
  scroll-snap-align: center;
  color: #fff;
}

.slide:nth-child(1) { background: linear-gradient(135deg, #f78ca0, #f9748f 40%, #fd868c); }
.slide:nth-child(2) { background: linear-gradient(135deg, #2aa889, #1c7ed6); }
.slide:nth-child(3) { background: linear-gradient(135deg, #f59f00, #d9480f); }

.slide h2 {
  margin: 0;
  font-size: 1.3rem;
}

.slide p {
  margin: 0;
  opacity: 0.92;
}

.slide button {
  justify-self: start;
  padding: 8px 14px;
  border: 0;
  border-radius: 999px;
  background: #fff;
  color: var(--ink);
  font: inherit;
  font-weight: 600;
}

.slide button:focus-visible,
.edge:focus-visible {
  outline: 3px solid var(--accent);
  outline-offset: 3px;
}

.slide::scroll-marker {
  content: attr(data-title);
  display: inline-block;
  padding: 6px 16px;
  line-height: 1.4;
  text-decoration: none;
  border: 2px solid var(--line);
  border-radius: 999px;
  background: #fff;
  color: var(--muted);
  font-weight: 600;
}

.slide::scroll-marker:target-current {
  border-color: var(--accent);
  color: var(--accent);
  text-decoration: underline 2px;
  text-underline-offset: 4px;
}

.slide::scroll-marker:focus-visible {
  outline: 3px solid var(--accent);
  outline-offset: 2px;
}

.keys {
  padding: 12px 14px;
  border: 1px solid var(--line);
  border-radius: 12px;
  background: #fff;
}

.keys p {
  margin: 8px 0 0;
  font-size: 0.9rem;
}

.keylog {
  display: flex;
  flex-wrap: wrap;
  gap: 6px;
  min-height: 30px;
  margin: 0;
  padding: 0;
  list-style: none;
}

.keylog li {
  padding: 3px 10px;
  border: 1px solid #c9cedb;
  border-bottom-width: 3px;
  border-radius: 6px;
  background: #fafbfc;
  font: 600 0.8rem ui-monospace, monospace;
}

.keylog li:last-child {
  border-color: var(--accent);
  color: var(--accent);
}`,
      js: `const carousel = document.getElementById('carousel');
const decl = document.getElementById('decl');
const keylog = document.getElementById('keylog');
const focusOut = document.getElementById('focus');

if (!CSS.supports('scroll-marker-group', 'before tabs')) {
  document.getElementById('notice').hidden = false;
}

function showDeclaration() {
  decl.textContent = 'scroll-marker-group: ' + getComputedStyle(carousel).getPropertyValue('scroll-marker-group') + ';';
}

for (const radio of document.querySelectorAll('input[type="radio"]')) {
  radio.addEventListener('change', () => {
    carousel.dataset[radio.name] = radio.value;
    showDeclaration();
    keylog.replaceChildren();
  });
}
showDeclaration();

document.getElementById('start').addEventListener('click', (e) => e.currentTarget.focus());

// 키 입력 표시기: 누른 키를 최근 8개까지 보여 줍니다.
const keyNames = { ArrowLeft: '←', ArrowRight: '→', ArrowUp: '↑', ArrowDown: '↓', Enter: 'Enter', ' ': 'Space', Tab: 'Tab', Home: 'Home', End: 'End' };
document.addEventListener('keydown', (e) => {
  if (!(e.key in keyNames)) return;
  const item = document.createElement('li');
  item.textContent = (e.shiftKey && e.key === 'Tab' ? 'Shift+' : '') + keyNames[e.key];
  keylog.append(item);
  while (keylog.children.length > 8) keylog.firstElementChild.remove();
});

// 포커스가 어디로 갔는지 설명합니다. ::scroll-marker에 포커스가 가면
// document.activeElement는 마커를 만든 캐러셀(또는 슬라이드) 요소가 됩니다.
function describe(el) {
  if (el === carousel) return '스크롤 마커 (::scroll-marker)';
  if (el.matches('.slide')) return el.dataset.title + ' 슬라이드의 스크롤 마커';
  if (el.closest('.slide')) return el.closest('.slide').dataset.title + ' 슬라이드 안의 버튼';
  if (el.id === 'start') return '시작점 버튼';
  if (el.id === 'end') return '끝점 버튼';
  if (el.matches('input')) return el.value + ' 설정';
  return el.tagName.toLowerCase();
}

document.addEventListener('focusin', () => {
  setTimeout(() => {
    const text = describe(document.activeElement);
    focusOut.textContent = text;
    console.log('포커스 →', text);
  });
});`,
    },
  },

  {
    id: 'navigation-source',
    cat: 'interaction',
    sameOrigin: true,
    name: 'CSS :navigation-source',
    ko: 'CSS :navigation-source 의사 클래스',
    tagline: '현재 내비게이션을 시작한 링크나 버튼, 폼을 선택합니다.',
    chrome: 156,
    detect: () => CSS.supports('selector(:navigation-source)'),
    simulated:
      '원본 데모는 문서 간 내비게이션을 사용하지만, 미리보기는 iframe 하나 안에서 동작하므로 Navigation API로 가로챈 같은 문서 내 내비게이션으로 대신합니다.',
    body: [
      '문서 간 뷰 전환(cross-document View Transitions)에서는 목록 그리드에서 클릭한 항목 하나가 상세 페이지로 자연스럽게 변하는 효과를 자주 만듭니다. 지금까지는 페이지의 모든 항목에 서로 다른 <code>view-transition-name</code>을 붙이거나(항목이 많으면 관리하기 어렵습니다), 이동 직전에 클릭한 요소를 표시하는 JavaScript <code>click</code>, <code>pageswap</code> 핸들러를 작성해야 했습니다.',
      'Chrome 156부터 CSS Navigation Matching의 일부로 지원하는 <code>:navigation-source</code> 의사 클래스는 이 문제를 선언적으로 해결합니다. 이 선택자는 현재 내비게이션을 시작한 요소, 즉 클릭한 <code>&lt;a&gt;</code>, <code>&lt;area&gt;</code>, <code>&lt;button&gt;</code>이나 제출된 <code>&lt;form&gt;</code>과 일치합니다. JavaScript의 <code>NavigateEvent.sourceElement</code>에 대응하는 CSS 기능이며, 내비게이션이 진행되는 동안 계속 일치합니다. 그래서 사용자가 실제로 누른 요소에만 전환 이름을 붙이거나, 이동 중인 링크와 제출 버튼을 따로 꾸밀 수 있습니다.',
      '원본 데모는 실제 페이지 이동을 사용하지만, 이 플레이그라운드의 미리보기는 하나의 iframe 안에서 실행됩니다. 그래서 이 데모는 해시 링크 이동을 Navigation API로 가로채서 약 1초 동안 진행되는 같은 문서 내 내비게이션으로 만들었습니다. Chrome 158에서는 이런 내비게이션에서도 <code>:navigation-source</code>가 클릭한 카드와 일치합니다.',
      '카드를 클릭하면 1초 동안 그 카드에만 <code>:navigation-source</code> 스타일(이동 중 배지)이 적용되고, 이어서 그림과 이름이 상세 화면으로 이어지는 뷰 전환이 실행됩니다. 카드마다 전환 이름을 붙이지 않았는데도 클릭한 카드만 움직이는 것을 확인해 보세요. 갤러리로 돌아오는 전환은 원본과 마찬가지로 작은 보조 스크립트가 처리합니다. <code>:navigation-source</code>는 내비게이션을 시작한 쪽에서만 일치하기 때문입니다.',
    ],
    syntax: [
      {
        lang: 'css',
        code: `@view-transition {
 navigation: auto;
}

:navigation-source img {
 view-transition-name: handy-avatar;
}

:navigation-source .handy-name {
 view-transition-name: handy-name;
}`,
      },
    ],
    fallback: '<code>:navigation-source</code>는 점진적 향상으로 깔끔하게 동작합니다. 지원하지 않는 브라우저는 이 규칙을 무시하고, 문서 간 뷰 전환은 기본 크로스페이드로 대체됩니다. 이전 브라우저에서도 공유 요소 전환을 유지하려면 <code>@supports selector(:navigation-source)</code>(JavaScript에서는 <code>CSS.supports("selector(:navigation-source)")</code>)로 지원 여부를 확인하고, 지원하지 않을 때만 <code>pageswap</code> 폴백을 연결하세요.',
    links: [
      { label: '원본 데모 (CodePen)', href: 'https://codepen.io/editor/web-dot-dev/pen/01a207c1-c8b9-7d8c-9e52-4198ced244f8/cf32d24dea0b4d8c59650d1a056dff1f' },
      { label: '명세', href: 'https://drafts.csswg.org/css-navigation-1/#navigation-source-pseudo-class' },
      { label: 'CSS-Tricks 글', href: 'https://css-tricks.com/css-navigation-matching-early-days/' },
    ],
    demo: {
      html: `<main class="app">
  <header>
    <h1>Handy 갤러리</h1>
    <p class="status" id="status" role="status">카드를 클릭하면 상세 화면으로 이동합니다.</p>
  </header>
  <p class="notice" id="notice" hidden></p>

  <section class="grid" id="gallery" aria-label="손 모양 목록">
    <a class="card" href="#wave" data-id="wave"><span class="art" style="--c1:#ffd6a5;--c2:#ffadad">👋</span><span class="handy-name">흔드는 손</span></a>
    <a class="card" href="#peace" data-id="peace"><span class="art" style="--c1:#caffbf;--c2:#9bf6ff">✌️</span><span class="handy-name">브이</span></a>
    <a class="card" href="#thumb" data-id="thumb"><span class="art" style="--c1:#a0c4ff;--c2:#bdb2ff">👍</span><span class="handy-name">엄지 척</span></a>
    <a class="card" href="#cross" data-id="cross"><span class="art" style="--c1:#ffc6ff;--c2:#ffadad">🤞</span><span class="handy-name">행운 빌기</span></a>
    <a class="card" href="#call" data-id="call"><span class="art" style="--c1:#fdffb6;--c2:#ffd6a5">🤙</span><span class="handy-name">전화해</span></a>
    <a class="card" href="#hand" data-id="hand"><span class="art" style="--c1:#9bf6ff;--c2:#a0c4ff">✋</span><span class="handy-name">하이 파이브</span></a>
  </section>

  <section class="detail" id="detail" hidden>
    <a class="back" href="#gallery">← 갤러리로 돌아가기</a>
    <div class="detail-body">
      <span class="art"></span>
      <div>
        <h2 class="handy-name"></h2>
        <p>이 화면은 같은 문서 안에서 그려졌습니다. 그림과 이름은 클릭한 카드에서 이어지는 뷰 전환으로 나타났습니다.</p>
      </div>
    </div>
  </section>
</main>`,
      css: `:root {
  --ink: #1d2433;
  --muted: #667085;
  --line: #e3e6ee;
  --accent: #ff6b6b;
  color: var(--ink);
  background: #fbfaf7;
}

/* display: grid 같은 선언이 hidden 속성을 덮어쓰지 않게 합니다. */
[hidden] {
  display: none !important;
}

.app {
  max-width: 820px;
  margin: 0 auto;
  padding: 20px 16px;
}

h1 {
  margin: 0;
  font-size: 1.3rem;
}

.status {
  min-height: 1.5em;
  margin: 4px 0 16px;
  color: var(--muted);
}

.notice {
  padding: 10px 14px;
  border-radius: 10px;
  background: #fff4d6;
  color: #7a5300;
}

.grid {
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(150px, 1fr));
  gap: 14px;
}

.card {
  position: relative;
  display: grid;
  gap: 10px;
  padding: 12px;
  border: 1px solid var(--line);
  border-radius: 18px;
  background: #fff;
  color: inherit;
  text-decoration: none;
}

.card:hover {
  border-color: #c9cedb;
}

.card:focus-visible {
  outline: 3px solid #4c6ef5;
  outline-offset: 3px;
}

.art {
  display: grid;
  place-items: center;
  aspect-ratio: 1;
  border-radius: 14px;
  background: linear-gradient(135deg, var(--c1), var(--c2));
  font-size: 3.2rem;
}

.handy-name {
  font-weight: 700;
}

/* 핵심: 내비게이션을 시작한 카드에만 전환 이름을 붙입니다. */
:navigation-source .art {
  view-transition-name: handy-avatar;
}

:navigation-source .handy-name {
  view-transition-name: handy-name;
}

/* 이동 중인 카드 표시: 내비게이션이 끝나면 저절로 사라집니다. */
.card:navigation-source {
  border-color: var(--accent);
  box-shadow: 0 0 0 3px rgb(255 107 107 / 0.25);
}

.card:navigation-source::after {
  content: "이동 중…";
  position: absolute;
  top: 18px;
  right: 18px;
  padding: 2px 10px;
  border-radius: 999px;
  background: var(--accent);
  color: #fff;
  font-size: 0.8rem;
  font-weight: 700;
}

/* 돌아올 때는 보조 스크립트가 .returning을 붙입니다. */
.card.returning .art {
  view-transition-name: handy-avatar;
}

.card.returning .handy-name {
  view-transition-name: handy-name;
}

.detail .art {
  view-transition-name: handy-avatar;
  width: min(260px, 100%);
  font-size: 6rem;
}

.detail .handy-name {
  view-transition-name: handy-name;
  display: inline-block;
  margin: 0 0 8px;
  font-size: 1.8rem;
}

.detail-body {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 24px;
  margin-top: 16px;
}

.detail-body > div {
  flex: 1 1 240px;
}

.detail p {
  margin: 0;
  color: var(--muted);
}

.back {
  color: #364fc7;
  font-weight: 600;
}

@media (prefers-reduced-motion: no-preference) {
  ::view-transition-group(*) {
    animation-duration: 0.45s;
  }
}`,
      js: `const gallery = document.getElementById('gallery');
const detail = document.getElementById('detail');
const statusText = document.getElementById('status');
const notice = document.getElementById('notice');
const reduceMotion = matchMedia('(prefers-reduced-motion: reduce)');

function warn(text) {
  notice.textContent = text;
  notice.hidden = false;
}

if (!CSS.supports('selector(:navigation-source)')) {
  warn('이 브라우저는 :navigation-source를 지원하지 않습니다. 화면은 바뀌지만 클릭한 카드가 이어지는 전환은 보이지 않습니다.');
}

let lastId = null;

// 해시에 맞는 화면을 그립니다.
function render(hash) {
  const id = hash.replace('#', '');
  const card = gallery.querySelector('[data-id="' + id + '"]');
  for (const c of gallery.querySelectorAll('.returning')) c.classList.remove('returning');
  if (card) {
    detail.querySelector('.art').replaceWith(card.querySelector('.art').cloneNode(true));
    detail.querySelector('.handy-name').textContent = card.querySelector('.handy-name').textContent;
    lastId = id;
  } else if (lastId) {
    // 돌아오는 전환용 보조 코드: :navigation-source는 출발한 쪽에서만 일치합니다.
    gallery.querySelector('[data-id="' + lastId + '"]').classList.add('returning');
  }
  gallery.hidden = Boolean(card);
  detail.hidden = !card;
}

async function show(hash) {
  if (!document.startViewTransition || reduceMotion.matches) {
    render(hash);
    return;
  }
  const transition = document.startViewTransition(() => render(hash));
  await transition.finished;
  for (const c of gallery.querySelectorAll('.returning')) c.classList.remove('returning');
}

const wait = (ms) => new Promise((resolve) => setTimeout(resolve, ms));
let handledByNavigation = false;

if ('navigation' in window) {
  navigation.addEventListener('navigate', (event) => {
    if (!event.canIntercept || event.downloadRequest || event.formData) return;
    handledByNavigation = true;
    const hash = new URL(event.destination.url).hash;
    event.intercept({
      async handler() {
        const source = document.querySelector(':navigation-source');
        console.log(':navigation-source →', source ? source.textContent.trim() : '없음 (뒤로 가기 등)');
        statusText.textContent = '내비게이션 진행 중: 이 동안 클릭한 요소가 :navigation-source와 일치합니다.';
        await wait(1000);
        await show(hash);
        statusText.textContent = hash && hash !== '#gallery' ? '상세 화면입니다. 갤러리로 돌아가 다른 카드도 눌러 보세요.' : '카드를 클릭하면 상세 화면으로 이동합니다.';
      },
    });
  });
} else {
  warn('이 브라우저는 Navigation API를 지원하지 않아 전환 없이 화면만 바뀝니다.');
}

// Navigation API 이벤트가 오지 않는 환경(예: 출처가 없는 sandbox iframe)에서도 화면은 바뀌게 합니다.
addEventListener('hashchange', () => {
  if (!handledByNavigation) {
    warn('이 미리보기 환경에서는 Navigation API 이벤트가 동작하지 않아 전환 없이 화면만 바뀝니다.');
    render(location.hash);
  }
  handledByNavigation = false;
});

render(location.hash);`,
    },
  },

  {
    id: 'media-state-pseudo-classes',
    cat: 'interaction',
    name: 'Media element state pseudo-classes',
    ko: '미디어 요소 상태 의사 클래스',
    tagline: '<code>&lt;audio&gt;</code>와 <code>&lt;video&gt;</code> 요소를 재생, 일시정지, 음소거 같은 재생 상태에 따라 선택합니다.',
    chrome: 158,
    detect: () => CSS.supports('selector(:playing)'),
    body: [
      '<code>&lt;audio&gt;</code>나 <code>&lt;video&gt;</code> 플레이어를 지금 재생 중인지, 일시정지했는지, 음소거했는지, 버퍼링 중인지에 따라 꾸미려면 오랫동안 JavaScript가 필요했습니다. <code>play</code>, <code>pause</code>, <code>waiting</code>, <code>seeking</code>, <code>volumechange</code> 이벤트를 모두 듣고 CSS 클래스를 직접 바꿔 주어야 했습니다.',
      'Selectors Level 4의 미디어 요소 상태 의사 클래스는 Interop 2026의 일부로 Chrome 158에 들어왔고, 이제 Safari, Firefox와 함께 지원됩니다. 재생 상태는 <code>:playing</code>, <code>:paused</code>, <code>:seeking</code>으로, 로딩 상태는 <code>:buffering</code>, <code>:stalled</code>로 확인합니다(두 로딩 상태에서도 요소는 여전히 <code>:playing</code>과 일치합니다). 소리 상태는 <code>:muted</code>와 <code>:volume-locked</code>로 확인하며, 후자는 사용자나 운영체제가 음량을 잠갔을 때 일치합니다.',
      '<code>:has()</code>와 함께 사용하면 플레이어를 감싼 오버레이, 배지, 사용자 정의 컨트롤까지 JavaScript 없이 꾸밀 수 있습니다. 예를 들어 <code>.video-frame:has(video:muted)::after</code>로 음소거 배지를 보여 줄 수 있습니다.',
      '데모는 외부 파일 대신 JavaScript로 만든 WAV 소리를 <code>blob:</code> URL로 불러오는 <code>&lt;audio&gt;</code> 요소를 사용합니다. 기본 컨트롤이나 아래 버튼(재생/일시정지, 음소거 전환, 2초 앞으로)을 눌러 보세요. 테두리 색, 모서리의 <code>MUTED</code> 배지, 막대 애니메이션, 아래쪽 상태 표시는 모두 CSS만으로 바뀝니다. blob 소리는 네트워크를 거치지 않으므로 <code>:buffering</code>과 <code>:stalled</code>는 거의 켜지지 않습니다.',
    ],
    syntax: [
      {
        lang: 'css',
        code: `video:playing {
 border-color: var(--green);
}

video:paused {
 border-color: var(--yellow);
}

.video-frame:has(video:muted)::after {
 content: "MUTED";
}`,
      },
    ],
    fallback: '장식용 표시라면 이 의사 클래스만으로도 깔끔하게 점진적 향상이 됩니다. 사용자 정의 플레이어의 핵심 UI가 재생 상태나 음소거 상태를 반드시 보여 주어야 한다면 <code>@supports selector(:playing)</code>로 지원 여부를 확인하고, 이전 브라우저에서는 미디어 이벤트 리스너로 대체하세요.',
    links: [
      { label: '원본 데모 (CodePen)', href: 'https://codepen.io/editor/web-dot-dev/pen/01a207e9-8ed4-7645-a186-d47f7be2d280/a000ab6910871d39a4a83b5a144fcf6a' },
      { label: 'MDN 문서', href: 'https://developer.mozilla.org/docs/Web/CSS/Guides/Selectors#selectors' },
      { label: '명세', href: 'https://drafts.csswg.org/selectors/#resource-pseudos' },
    ],
    demo: {
      html: `<main class="wrap">
  <h1>미디어 상태 의사 클래스</h1>
  <p class="notice" id="notice" hidden>이 브라우저는 미디어 상태 의사 클래스를 지원하지 않습니다. 소리는 재생되지만 테두리와 상태 표시는 바뀌지 않습니다.</p>

  <div class="frame">
    <div class="visual" aria-hidden="true">
      <span></span><span></span><span></span><span></span><span></span><span></span>
      <span></span><span></span><span></span><span></span><span></span><span></span>
    </div>
    <audio id="player" controls loop preload="auto"></audio>
  </div>

  <div class="actions">
    <button type="button" id="toggle">재생 / 일시정지</button>
    <button type="button" id="mute">음소거 전환</button>
    <button type="button" id="seek">2초 앞으로</button>
  </div>

  <ul class="pills" aria-label="현재 일치하는 의사 클래스">
    <li data-state="playing">:playing</li>
    <li data-state="paused">:paused</li>
    <li data-state="seeking">:seeking</li>
    <li data-state="buffering">:buffering</li>
    <li data-state="stalled">:stalled</li>
    <li data-state="muted">:muted</li>
    <li data-state="volume-locked">:volume-locked</li>
  </ul>
</main>`,
      css: `:root {
  --ink: #1d2433;
  --muted: #667085;
  --line: #e3e6ee;
  --green: #2fb16a;
  --yellow: #f2b01e;
  --blue: #3b82f6;
  color: var(--ink);
  background: #f6f7fb;
}

.wrap {
  max-width: 640px;
  margin: 0 auto;
  padding: 20px 16px;
}

h1 {
  margin: 0 0 14px;
  font-size: 1.25rem;
}

.notice {
  padding: 10px 14px;
  border-radius: 10px;
  background: #fff4d6;
  color: #7a5300;
}

.frame {
  position: relative;
  display: grid;
  gap: 14px;
  padding: 18px;
  border: 4px solid var(--line);
  border-radius: 20px;
  background: #fff;
  transition: border-color 0.2s;
}

audio {
  width: 100%;
}

.visual {
  display: flex;
  align-items: flex-end;
  justify-content: center;
  gap: 6px;
  height: 110px;
  border-radius: 12px;
  background: linear-gradient(180deg, #f1f4fb, #e7ecf7);
  padding: 12px;
}

.visual span {
  width: 14px;
  height: 20%;
  border-radius: 6px 6px 2px 2px;
  background: #b8c2d8;
}

/* 핵심: 상태에 따라 플레이어 테두리를 바꿉니다. */
.frame:has(audio:playing) {
  border-color: var(--green);
}

.frame:has(audio:paused) {
  border-color: var(--yellow);
}

.frame:has(audio:seeking) {
  border-color: var(--blue);
}

.frame:has(audio:muted)::after {
  content: "MUTED";
  position: absolute;
  top: 26px;
  right: 26px;
  padding: 3px 10px;
  border-radius: 6px;
  background: #1d2433;
  color: #fff;
  font: 700 0.75rem ui-monospace, monospace;
  letter-spacing: 0.08em;
}

.frame:has(audio:playing) .visual span {
  background: var(--green);
}

@media (prefers-reduced-motion: no-preference) {
  .visual span {
    animation: bounce 0.9s ease-in-out infinite alternate paused;
    animation-delay: calc(var(--i, 0) * -0.13s);
  }

  .frame:has(audio:playing) .visual span {
    animation-play-state: running;
  }
}

.visual span:nth-child(2n) { --i: 3; }
.visual span:nth-child(3n) { --i: 5; }
.visual span:nth-child(4n + 1) { --i: 2; }

@keyframes bounce {
  from { height: 15%; }
  to { height: 95%; }
}

.actions {
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
  margin: 16px 0;
}

button {
  padding: 8px 14px;
  border: 1px solid var(--line);
  border-radius: 10px;
  background: #fff;
  font: inherit;
  font-weight: 600;
  cursor: pointer;
}

button:hover {
  background: #eef1f7;
}

button:focus-visible {
  outline: 3px solid var(--blue);
  outline-offset: 2px;
}

.pills {
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
  margin: 0;
  padding: 0;
  list-style: none;
}

.pills li {
  padding: 5px 12px;
  border: 1px solid var(--line);
  border-radius: 999px;
  background: #fff;
  color: #9aa1b1;
  font: 600 0.85rem ui-monospace, monospace;
}

/* :has()로 플레이어 밖의 상태 표시까지 켭니다. */
.wrap:has(audio:playing) [data-state="playing"],
.wrap:has(audio:paused) [data-state="paused"],
.wrap:has(audio:seeking) [data-state="seeking"],
.wrap:has(audio:buffering) [data-state="buffering"],
.wrap:has(audio:stalled) [data-state="stalled"],
.wrap:has(audio:muted) [data-state="muted"],
.wrap:has(audio:volume-locked) [data-state="volume-locked"] {
  border-color: var(--ink);
  background: var(--ink);
  color: #fff;
}`,
      js: `const player = document.getElementById('player');

if (!CSS.supports('selector(:playing)')) {
  document.getElementById('notice').hidden = false;
}

// 외부 파일 없이 8초짜리 WAV 소리를 만들어 blob: URL로 연결합니다.
function makeWav(seconds) {
  const rate = 22050;
  const count = rate * seconds;
  const buffer = new ArrayBuffer(44 + count * 2);
  const view = new DataView(buffer);
  const text = (offset, s) => { for (let i = 0; i < s.length; i++) view.setUint8(offset + i, s.charCodeAt(i)); };
  text(0, 'RIFF');
  view.setUint32(4, 36 + count * 2, true);
  text(8, 'WAVE');
  text(12, 'fmt ');
  view.setUint32(16, 16, true);
  view.setUint16(20, 1, true);
  view.setUint16(22, 1, true);
  view.setUint32(24, rate, true);
  view.setUint32(28, rate * 2, true);
  view.setUint16(32, 2, true);
  view.setUint16(34, 16, true);
  text(36, 'data');
  view.setUint32(40, count * 2, true);
  // 도-미-솔-도 아르페지오를 한 음에 0.25초씩 반복합니다.
  const notes = [261.63, 329.63, 392, 523.25, 392, 329.63];
  const noteLength = rate / 4;
  for (let i = 0; i < count; i++) {
    const freq = notes[Math.floor(i / noteLength) % notes.length];
    const t = (i % noteLength) / noteLength;
    const envelope = Math.min(1, t * 20) * (1 - t);
    const sample = Math.sin(2 * Math.PI * freq * i / rate) * envelope * 0.25;
    view.setInt16(44 + i * 2, sample * 32767, true);
  }
  return new Blob([buffer], { type: 'audio/wav' });
}

player.src = URL.createObjectURL(makeWav(8));

document.getElementById('toggle').addEventListener('click', () => {
  if (player.paused) player.play();
  else player.pause();
});

document.getElementById('mute').addEventListener('click', () => {
  player.muted = !player.muted;
});

document.getElementById('seek').addEventListener('click', () => {
  player.currentTime = (player.currentTime + 2) % (player.duration || 8);
});

// 콘솔 기록용입니다. 화면의 스타일은 이 코드 없이 CSS 만으로 바뀝니다.
const states = ['playing', 'paused', 'seeking', 'buffering', 'stalled', 'muted', 'volume-locked'];
for (const type of ['play', 'pause', 'seeking', 'seeked', 'volumechange']) {
  player.addEventListener(type, () => {
    const matched = states.filter((s) => {
      try { return player.matches(':' + s); } catch { return false; }
    });
    console.log(type + ' → ' + matched.map((s) => ':' + s).join(' '));
  });
}`,
    },
  },

  {
    id: 'single-axis-scroll',
    cat: 'interaction',
    name: 'Single-axis scroll containers',
    ko: '단일 축 스크롤 컨테이너',
    tagline: '스크롤 컨테이너가 한 축으로만 스크롤되게 하고, 축마다 따로 동작하는 position: sticky를 가능하게 합니다.',
    chrome: 156,
    detect: () => CSS.supports('named-feature(single-axis-scroll-container)'),
    body: [
      '지금까지 CSS의 스크롤 컨테이너는 항상 2차원이었습니다. <code>overflow-x: auto</code>를 지정하면 기본값인 <code>overflow-y: visible</code>이 <code>auto</code>로 바뀌어 계산되었습니다. <code>overflow: scroll clip</code>이라고 써도 <code>scroll hidden</code>으로 계산되어 결국 2차원 스크롤 컨테이너가 되었습니다.',
      '이렇게 조용히 값이 바뀌는 동작은 오래된 레이아웃 패턴을 망가뜨렸습니다. 대표적인 예가 첫 행과 첫 열이 모두 고정되는 표입니다. 가장 가까운 조상 스크롤 컨테이너가 두 축 모두에서 sticky 기준이 되어 버리기 때문에, 첫 열을 표 래퍼에 고정하면 머리글 행은 페이지 스크롤을 따라 고정되지 않았습니다.',
      'Chrome 156부터는 이 자동 변환이 더 이상 일어나지 않기 때문에, 한 축으로만 스크롤되는 컨테이너를 만들 수 있습니다. 이제 <code>position: sticky</code>는 가로축과 세로축에서 각각 어떤 스크롤 컨테이너를 기준으로 삼을지 따로 결정합니다. 이 변경은 다른 동작에도 영향을 주므로 자세한 내용은 Chrome 개발자 블로그를 참고하세요.',
      '데모의 학회 시간표를 가로와 세로로 스크롤해 보세요. 첫 열(시간)은 <code>.table-wrapper</code>에 고정되고, 머리글 행(발표장)은 페이지 뷰포트에 고정됩니다. 위쪽 체크박스로 래퍼를 <code>overflow: auto</code>로 바꾸면, 래퍼가 2차원 스크롤 컨테이너가 되어 페이지를 내릴 때 머리글 행이 함께 사라지는 것을 비교할 수 있습니다.',
    ],
    syntax: [
      {
        lang: 'css',
        code: `.table-wrapper {
 overflow: scroll clip; /* 가로로는 스크롤되고 세로로는 잘림 */
}

thead {
 position: sticky;
 top: 0; /* 페이지 뷰포트에 고정됨 */
}

:is(td, th):first-child {
 position: sticky;
 left: 0; /* .table-wrapper에 고정됨 */
}`,
      },
    ],
    fallback: '지원 여부를 확인할 때 주의해야 합니다. <code>@supports (overflow: scroll clip)</code>은 문법을 해석할 수 있는지만 확인하므로 여기서는 쓸모가 없습니다. 대신 새로운 <code>named-feature()</code> 문법인 <code>@supports named-feature(single-axis-scroll-container)</code>를 사용하세요. 그러면 지원하지 않는 브라우저에서는 래퍼의 <code>max-block-size</code>를 제한해서 두 축이 모두 래퍼 안에서 고정되도록 깔끔하게 대체할 수 있습니다.',
    links: [
      { label: '원본 데모 (CodePen)', href: 'https://codepen.io/editor/web-dot-dev/pen/01a1f89a-9e04-7658-aca8-f35e8be6db09/1c97139f40ee0f66b080a6e7a61cc258' },
      { label: '명세', href: 'https://drafts.csswg.org/css-overflow-3/#single-axis-scroll-container' },
      { label: 'Chrome 개발자 블로그', href: 'https://developer.chrome.com/blog/single-axis-scroll-containers-ready-for-testing' },
      { label: 'bram.us 글', href: 'https://www.bram.us/2026/03/30/css-sticky-per-axis/' },
    ],
    demo: {
      html: `<main class="wrap">
  <header class="intro">
    <h1>웹 플랫폼 콘퍼런스 2026 시간표</h1>
    <p>표를 가로로 밀고, 페이지를 아래로 내려 보세요. 시간 열과 발표장 행이 서로 다른 스크롤 컨테이너에 고정됩니다.</p>
    <label class="switch"><input type="checkbox" id="legacy"><span>비교: <code>.table-wrapper</code>를 <code>overflow: auto</code>로 되돌리기</span></label>
    <p class="computed">계산된 값: <code id="computed"></code></p>
    <p class="notice" id="notice" hidden>이 브라우저는 단일 축 스크롤 컨테이너를 지원하지 않습니다. 대신 표 높이를 제한해서 두 축 모두 표 안에서 고정되도록 했습니다.</p>
  </header>

  <div class="table-wrapper" id="wrapper" tabindex="0" role="region" aria-labelledby="caption">
    <table>
      <caption id="caption">발표장별 세션 시간표</caption>
      <thead>
        <tr>
          <th scope="col">시간</th>
          <th scope="col">메인 홀</th>
          <th scope="col">CSS 룸</th>
          <th scope="col">HTML 룸</th>
          <th scope="col">JS 룸</th>
          <th scope="col">접근성 룸</th>
          <th scope="col">성능 룸</th>
          <th scope="col">디자인 룸</th>
        </tr>
      </thead>
      <tbody id="rows"></tbody>
    </table>
  </div>
  <p class="end">시간표 끝</p>
</main>`,
      css: `:root {
  --ink: #1d2433;
  --muted: #667085;
  --line: #e3e6ee;
  --head: #23305c;
  color: var(--ink);
  background: #f7f8fb;
}

.wrap {
  max-width: 980px;
  margin: 0 auto;
  padding: 20px 16px 120px;
}

.intro h1 {
  margin: 0 0 6px;
  font-size: 1.25rem;
}

.intro p {
  margin: 0 0 10px;
  color: var(--muted);
}

.switch {
  display: inline-flex;
  align-items: center;
  gap: 8px;
  padding: 8px 12px;
  border: 1px solid var(--line);
  border-radius: 10px;
  background: #fff;
  cursor: pointer;
}

.computed code,
.switch code {
  font-size: 0.85em;
}

.computed {
  margin-top: 10px;
}

.notice {
  padding: 10px 14px;
  border-radius: 10px;
  background: #fff4d6;
  color: #7a5300 !important;
}

/* 핵심: 가로로만 스크롤되는 컨테이너 */
.table-wrapper {
  overflow: scroll clip;
  border: 1px solid var(--line);
  border-radius: 14px;
  background: #fff;
}

.table-wrapper.legacy {
  overflow: auto;
}

/* 지원하지 않는 브라우저: 높이를 제한해서 두 축 모두 래퍼 안에서 고정합니다. */
@supports not named-feature(single-axis-scroll-container) {
  .table-wrapper {
    overflow: auto;
    max-block-size: 70vh;
  }
}

.table-wrapper:focus-visible {
  outline: 3px solid #4c6ef5;
  outline-offset: 2px;
}

table {
  border-collapse: separate;
  border-spacing: 0;
  min-width: 1180px;
}

caption {
  padding: 10px 14px;
  color: var(--muted);
  font-size: 0.85rem;
  text-align: start;
}

th,
td {
  padding: 10px 12px;
  border-bottom: 1px solid var(--line);
  text-align: start;
  vertical-align: top;
}

thead {
  position: sticky;
  top: 0; /* 페이지 뷰포트에 고정됨 */
  z-index: 2;
}

thead th {
  width: 150px;
  background: var(--head);
  color: #fff;
  font-size: 0.9rem;
}

:is(td, th):first-child {
  position: sticky;
  left: 0; /* .table-wrapper에 고정됨 */
  z-index: 1;
  width: 80px;
  border-right: 1px solid var(--line);
  background: #f1f3f9;
  font: 600 0.85rem ui-monospace, monospace;
}

thead th:first-child {
  z-index: 3;
  background: #1a2447;
  color: #fff;
}

td {
  height: 64px;
  font-size: 0.88rem;
}

.session {
  display: block;
  padding: 6px 8px;
  border-left: 4px solid hsl(var(--h) 60% 55%);
  border-radius: 6px;
  background: hsl(var(--h) 80% 96%);
}

.end {
  color: var(--muted);
  text-align: center;
}`,
      js: `const wrapper = document.getElementById('wrapper');
const computed = document.getElementById('computed');

if (!CSS.supports('named-feature(single-axis-scroll-container)')) {
  document.getElementById('notice').hidden = false;
}

// 시간표 데이터로 표 본문을 만듭니다.
const topics = ['scroll-axis-lock 실습', 'CSS 캐러셀 접근성', 'View Transitions 심화', '미디어 의사 클래스', 'sticky 표 만들기', 'Anchor Positioning', 'Popover 패턴', '컨테이너 쿼리', 'Navigation API', 'focusgroup 입문', '스크롤 기반 애니메이션', 'Interop 2026 회고'];
const rows = document.getElementById('rows');
for (let i = 0; i < 18; i++) {
  const tr = document.createElement('tr');
  const time = document.createElement('th');
  time.scope = 'row';
  time.textContent = String(9 + Math.floor(i / 2)).padStart(2, '0') + (i % 2 ? ':30' : ':00');
  tr.append(time);
  for (let room = 0; room < 7; room++) {
    const td = document.createElement('td');
    if ((i + room) % 3 !== 2) {
      const n = (i * 7 + room * 5) % topics.length;
      const span = document.createElement('span');
      span.className = 'session';
      span.style.setProperty('--h', n * 30);
      span.textContent = topics[n];
      td.append(span);
    }
    tr.append(td);
  }
  rows.append(tr);
}

function showComputed() {
  const style = getComputedStyle(wrapper);
  computed.textContent = 'overflow-x: ' + style.overflowX + '; overflow-y: ' + style.overflowY + ';';
}

document.getElementById('legacy').addEventListener('change', (e) => {
  wrapper.classList.toggle('legacy', e.target.checked);
  showComputed();
  console.log('래퍼 overflow →', getComputedStyle(wrapper).overflow);
});
showComputed();`,
    },
  },
]);
