CSSW.add([
  {
    id: 'at-rule-named-feature',
    cat: 'productivity',
    name: 'Better feature detection with at-rule() and named-feature()',
    ko: 'at-rule()과 named-feature()로 기능 감지하기',
    tagline: '@supports로 특정 at-rule이나 문법만으로는 감지할 수 없던 기능의 지원 여부를 확인합니다.',
    chrome: null,
    detect: () => CSS.supports('at-rule(@media)') && CSS.supports('named-feature(single-axis-scroll-container)'),
    body: [
      'CSS의 <code>@supports</code>로는 선언(<code>property: value</code>), 선택자(<code>selector(...)</code>), 폰트 기술(<code>font-tech(...)</code>, <code>font-format(...)</code>)을 지원하는지 확인할 수 있습니다. 하지만 이것만으로는 감지할 수 없는 CSS 기능도 있었습니다. CSS Conditional Rules Level 5에 추가된 두 함수가 이 빈틈을 메웁니다.',
      '<code>at-rule()</code>은 브라우저가 특정 at-rule을 이름으로 인식하는지 확인합니다. 예를 들어 <code>@supports at-rule(@function)</code>은 <code>@function</code>을 지원하는 브라우저에서만 적용됩니다. 예전에는 이런 확인을 하려면 JavaScript가 필요했습니다. 단, 이름만 확인하므로 <code>@container style(...)</code>처럼 프렐류드나 디스크립터까지 확인할 수는 없습니다.',
      '<code>named-feature()</code>는 미리 정해 둔 기능 이름 목록을 조회합니다. 새 문법 없이 동작만 바뀌는 기능이나 기능 조합처럼, 문법 해석만으로는 감지할 수 없는 기능에 사용합니다. 예를 들어 단일 축 스크롤 컨테이너는 <code>single-axis-scroll-container</code>로, 변환(transform)을 따라가는 앵커 위치 지정은 <code>anchor-position-follows-transforms</code>로 확인합니다.',
      '데모의 표는 지금 보고 있는 브라우저에서 각 조건을 검사합니다. <strong>CSS 결과</strong> 열은 실제 <code>@supports</code> 블록이 적용되었는지에 따라 바뀌고, <strong>JS 결과</strong> 열은 같은 조건을 <code>CSS.supports()</code>로 확인한 값입니다. 아래 입력란에 조건을 직접 입력해서 확인해 볼 수도 있습니다.',
    ],
    syntax: [
      {
        lang: 'css',
        code: `@supports at-rule(@function) {
 /* @function을 지원함 */
}`,
      },
      {
        lang: 'css',
        code: `@supports named-feature(single-axis-scroll-container) {
 /* 단일 축 스크롤 컨테이너를 지원함 */
}`,
      },
    ],
    fallback: '두 함수를 모르는 브라우저는 이 조건을 거짓으로 판단하기 때문에 블록 안의 스타일을 적용하지 않습니다. 따라서 기본 스타일은 블록 밖에 두고, 지원할 때만 블록 안의 스타일을 더하세요. <code>at-rule()</code> 자체를 지원하는지 확인하려면 모든 브라우저가 이미 지원하는 at-rule을 넣은 <code>@supports at-rule(@media)</code>를 사용할 수 있습니다.',
    links: [
      { label: '원본 데모 (CodePen)', href: 'https://codepen.io/editor/web-dot-dev/pen/01a20815-630a-7eab-9d2a-f87dbc2093c3/75eef03bb2f1c05a93566d0f60bd29ac' },
      { label: 'MDN 문서', href: 'https://developer.mozilla.org/docs/Web/CSS/Reference/At-rules/@supports' },
      { label: '명세', href: 'https://drafts.csswg.org/css-conditional-5/#funcdef-supports-named-feature' },
      { label: 'bram.us 글: at-rule()', href: 'https://www.bram.us/2026/03/15/at-rule/' },
      { label: 'bram.us 글: named-feature()', href: 'https://www.bram.us/2026/08/27/feature-detecting-undetectable-css-features-with-supports-named-feature/' },
    ],
    demo: {
      html: `<main class="wrap">
  <h1>이 브라우저의 @supports 검사표</h1>
  <p class="notice">이 브라우저는 <code>at-rule()</code>을 지원하지 않습니다. CSS 결과 열은 모두 미지원으로 표시됩니다.</p>

  <div class="table-wrap" tabindex="0" role="region" aria-label="@supports 검사 결과">
    <table>
      <thead>
        <tr><th scope="col">조건</th><th scope="col">CSS 결과</th><th scope="col">JS 결과</th></tr>
      </thead>
      <tbody>
        <tr data-check="media"><td><code>at-rule(@media)</code></td><td class="css-cell"></td><td class="js-cell"></td></tr>
        <tr data-check="function"><td><code>at-rule(@function)</code></td><td class="css-cell"></td><td class="js-cell"></td></tr>
        <tr data-check="container"><td><code>at-rule(@container)</code></td><td class="css-cell"></td><td class="js-cell"></td></tr>
        <tr data-check="scope"><td><code>at-rule(@scope)</code></td><td class="css-cell"></td><td class="js-cell"></td></tr>
        <tr data-check="starting-style"><td><code>at-rule(@starting-style)</code></td><td class="css-cell"></td><td class="js-cell"></td></tr>
        <tr data-check="position-try"><td><code>at-rule(@position-try)</code></td><td class="css-cell"></td><td class="js-cell"></td></tr>
        <tr data-check="view-transition"><td><code>at-rule(@view-transition)</code></td><td class="css-cell"></td><td class="js-cell"></td></tr>
        <tr data-check="mixin"><td><code>at-rule(@mixin)</code></td><td class="css-cell"></td><td class="js-cell"></td></tr>
        <tr data-check="single-axis"><td><code>named-feature(single-axis-scroll-container)</code></td><td class="css-cell"></td><td class="js-cell"></td></tr>
        <tr data-check="anchor-transforms"><td><code>named-feature(anchor-position-follows-transforms)</code></td><td class="css-cell"></td><td class="js-cell"></td></tr>
      </tbody>
    </table>
  </div>

  <form class="try" id="try">
    <label for="condition">직접 확인해 보기</label>
    <div class="try-row">
      <input id="condition" value="at-rule(@layer)" spellcheck="false" autocomplete="off">
      <output id="result" for="condition"></output>
    </div>
  </form>
</main>`,
      css: `:root {
  --ink: #1d2433;
  --muted: #667085;
  --line: #e3e6ee;
  --yes: #1a7f37;
  --no: #b42318;
  color: var(--ink);
  background: #f7f8fb;
}

.wrap {
  max-width: 760px;
  margin: 0 auto;
  padding: 20px 16px;
}

h1 {
  margin: 0 0 14px;
  font-size: 1.25rem;
}

code {
  font: 0.85rem ui-monospace, monospace;
}

/* at-rule()을 모르는 브라우저에서만 안내문을 보여 줍니다. */
.notice {
  display: none;
  padding: 10px 14px;
  border-radius: 10px;
  background: #fff4d6;
  color: #7a5300;
}

@supports not at-rule(@media) {
  .notice {
    display: block;
  }
}

.table-wrap {
  overflow-x: auto;
  border: 1px solid var(--line);
  border-radius: 14px;
  background: #fff;
}

table {
  width: 100%;
  border-collapse: collapse;
}

th,
td {
  padding: 10px 14px;
  border-bottom: 1px solid var(--line);
  text-align: start;
  white-space: nowrap;
}

th {
  background: #f1f3f8;
  color: var(--muted);
  font-size: 0.8rem;
}

/* 좁은 화면에서도 결과 열이 보이도록 조건 열은 줄바꿈합니다. */
td:first-child {
  white-space: normal;
  overflow-wrap: anywhere;
}

tbody tr:last-child td {
  border-bottom: 0;
}

/* 기본값은 미지원입니다. 지원하면 아래 @supports 블록이 값을 바꿉니다. */
tbody tr {
  --css: "✕ 미지원";
  --tone: var(--no);
}

@supports at-rule(@media) { [data-check="media"] { --css: "✓ 지원"; --tone: var(--yes); } }
@supports at-rule(@function) { [data-check="function"] { --css: "✓ 지원"; --tone: var(--yes); } }
@supports at-rule(@container) { [data-check="container"] { --css: "✓ 지원"; --tone: var(--yes); } }
@supports at-rule(@scope) { [data-check="scope"] { --css: "✓ 지원"; --tone: var(--yes); } }
@supports at-rule(@starting-style) { [data-check="starting-style"] { --css: "✓ 지원"; --tone: var(--yes); } }
@supports at-rule(@position-try) { [data-check="position-try"] { --css: "✓ 지원"; --tone: var(--yes); } }
@supports at-rule(@view-transition) { [data-check="view-transition"] { --css: "✓ 지원"; --tone: var(--yes); } }
@supports at-rule(@mixin) { [data-check="mixin"] { --css: "✓ 지원"; --tone: var(--yes); } }
@supports named-feature(single-axis-scroll-container) { [data-check="single-axis"] { --css: "✓ 지원"; --tone: var(--yes); } }
@supports named-feature(anchor-position-follows-transforms) { [data-check="anchor-transforms"] { --css: "✓ 지원"; --tone: var(--yes); } }

.css-cell::after {
  content: var(--css);
  color: var(--tone);
  font-weight: 700;
}

.js-cell {
  font-weight: 700;
}

.js-cell.yes { color: var(--yes); }
.js-cell.no { color: var(--no); }

.try {
  margin-top: 18px;
  padding: 14px;
  border: 1px solid var(--line);
  border-radius: 14px;
  background: #fff;
}

.try label {
  display: block;
  margin-bottom: 8px;
  font-weight: 600;
}

.try-row {
  display: flex;
  flex-wrap: wrap;
  gap: 10px;
  align-items: center;
}

.try input {
  flex: 1 1 240px;
  padding: 8px 10px;
  border: 1px solid #c9cedb;
  border-radius: 8px;
  font: 0.95rem ui-monospace, monospace;
}

.try input:focus-visible {
  outline: 3px solid #4c6ef5;
  outline-offset: 1px;
}

.try output {
  font-weight: 700;
}`,
      js: `// JS 결과 열: 표에 적힌 조건을 CSS.supports()로 다시 확인합니다.
for (const row of document.querySelectorAll('tbody tr')) {
  const condition = row.querySelector('code').textContent;
  const ok = CSS.supports(condition);
  const cell = row.querySelector('.js-cell');
  cell.textContent = ok ? '✓ true' : '✕ false';
  cell.classList.add(ok ? 'yes' : 'no');
  console.log('@supports ' + condition + ' → ' + ok);
}

const input = document.getElementById('condition');
const result = document.getElementById('result');

function check() {
  const ok = CSS.supports(input.value.trim());
  result.textContent = 'CSS.supports() → ' + ok;
  result.style.color = ok ? 'var(--yes)' : 'var(--no)';
}

input.addEventListener('input', check);
document.getElementById('try').addEventListener('submit', (e) => e.preventDefault());
check();`,
    },
  },

  {
    id: 'light-dark-images',
    cat: 'productivity',
    name: 'CSS light-dark() with image values',
    ko: '이미지 값을 받는 CSS light-dark()',
    tagline: 'light-dark()에 두 이미지(url()이나 그레이디언트)를 넘겨서 color-scheme에 따라 이미지를 바꿉니다.',
    chrome: null,
    detect: () => CSS.supports('background-image', 'light-dark(linear-gradient(red), linear-gradient(red))'),
    body: [
      '<code>light-dark()</code>는 원래 <code>&lt;color&gt;</code> 값만 받을 수 있었습니다. 이제는 <code>url()</code> 이미지와 CSS 그레이디언트를 포함한 두 <code>&lt;image&gt;</code> 값도 받습니다.',
      '그래서 라이트용 이미지와 다크용 이미지를 <code>@media (prefers-color-scheme: dark)</code> 블록으로 나누어 적지 않고 한 선언 안에 함께 적을 수 있습니다. 어느 쪽을 사용할지는 그 요소에 적용된 <code>color-scheme</code>에 따라 자동으로 정해집니다. 페이지 전체가 아니라 요소 하나의 <code>color-scheme</code>만 바꿔도 그 안의 이미지가 함께 바뀝니다.',
      '두 인수는 같은 종류여야 합니다. 두 <code>&lt;color&gt;</code>이거나 두 <code>&lt;image&gt;</code>여야 하며, 색과 이미지를 섞어 쓸 수는 없습니다.',
      '데모에서 무대(<code>.preview-stage</code>)의 <code>color-scheme</code>을 <code>light dark</code>, <code>light</code>, <code>dark</code> 중에서 골라 보세요. 위쪽 그림은 인라인 SVG <code>data:</code> URL 두 개 사이에서, 아래쪽 띠는 그레이디언트 두 개 사이에서 선언 하나로 바뀝니다. <code>light dark</code>를 고르면 시스템이나 플레이그라운드의 테마 설정을 따릅니다.',
    ],
    syntax: [
      {
        lang: 'css',
        code: `.preview-stage {
 color-scheme: light dark;
}

.hero-artwork {
 background-image: light-dark(
 url("./images/social-light.jpg"),
 url("./images/social-dark.jpg")
 );
}

.gradient-banner {
 background-image: light-dark(
 linear-gradient(120deg, #9dd5ff, #90e1a5, #fde293),
 linear-gradient(120deg, #102a54, #143d23, #4d3800)
 );
}`,
      },
    ],
    fallback: '이미지 값을 지원하지 않는 브라우저는 <code>light-dark()</code>에 이미지를 넣은 선언을 버립니다. 그 바로 위에 라이트용 이미지 하나만 적은 선언을 두면 그 이미지가 대신 표시됩니다. 이미지 지원 여부는 <code>@supports (background-image: light-dark(linear-gradient(red), linear-gradient(red)))</code>로 확인할 수 있습니다.',
    links: [
      { label: '원본 데모 (CodePen)', href: 'https://codepen.io/editor/web-dot-dev/pen/01a2081c-63f7-7e40-beba-1bbcf2edf2b9/ac8d3d3eb42e8f7b546d9dff5f38e8fe' },
      { label: 'MDN 문서', href: 'https://developer.mozilla.org/docs/Web/CSS/Reference/Values/color_value/light-dark' },
      { label: '명세', href: 'https://drafts.csswg.org/css-color-5/#light-dark' },
      { label: 'bram.us 글', href: 'https://www.bram.us/2026/03/19/more-easy-light-dark-mode-switching-light-dark-is-about-to-support-images/' },
    ],
    demo: {
      html: `<main class="wrap">
  <fieldset class="switch">
    <legend>.preview-stage의 color-scheme</legend>
    <label><input type="radio" name="scheme" value="light dark" checked> light dark</label>
    <label><input type="radio" name="scheme" value="light"> light</label>
    <label><input type="radio" name="scheme" value="dark"> dark</label>
  </fieldset>
  <p class="notice" id="notice" hidden>이 브라우저는 light-dark()의 이미지 값을 지원하지 않습니다. 라이트용 이미지만 표시됩니다.</p>

  <section class="preview-stage" id="stage">
    <div class="hero-artwork" role="img" aria-label="낮에는 해, 밤에는 달이 뜨는 언덕 풍경"></div>
    <div class="caption">
      <h1>CSS Wrapped 2026</h1>
      <p>지금 무대는 <strong id="mode">라이트</strong> 쪽 이미지를 사용하고 있습니다.</p>
    </div>
    <div class="gradient-banner">light-dark(linear-gradient(…), linear-gradient(…))</div>
  </section>
</main>`,
      css: `.wrap {
  max-width: 720px;
  margin: 0 auto;
  padding: 20px 16px;
  color: #1d2433;
}

.switch {
  display: flex;
  flex-wrap: wrap;
  gap: 4px;
  margin: 0 0 14px;
  padding: 6px 8px;
  border: 1px solid #e3e6ee;
  border-radius: 12px;
}

.switch legend {
  padding: 0 6px;
  color: #667085;
  font: 600 0.8rem ui-monospace, monospace;
}

.switch label {
  padding: 5px 12px;
  border-radius: 8px;
  font: 600 0.85rem ui-monospace, monospace;
  cursor: pointer;
}

.switch label:has(:checked) {
  background: #1d2433;
  color: #fff;
}

.notice {
  padding: 10px 14px;
  border-radius: 10px;
  background: #fff4d6;
  color: #7a5300;
}

/* 핵심: 무대에만 color-scheme을 지정합니다. */
.preview-stage {
  color-scheme: light dark;
  overflow: hidden;
  border-radius: 20px;
  background: light-dark(#ffffff, #0d1426);
  color: light-dark(#1d2433, #e8ecf6);
  box-shadow: 0 1px 2px rgb(0 0 0 / 0.08), 0 8px 24px rgb(0 0 0 / 0.06);
}

.preview-stage[data-scheme="light"] { color-scheme: light; }
.preview-stage[data-scheme="dark"] { color-scheme: dark; }

.hero-artwork {
  aspect-ratio: 2 / 1;
  background-size: cover;
  background-position: center;
  /* 폴백: 이미지 값을 모르는 브라우저는 다음 선언을 버리고 이 값을 씁니다. */
  background-image: url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 400 200'%3E%3Crect width='400' height='200' fill='%23cfe8ff'/%3E%3Ccircle cx='310' cy='60' r='30' fill='%23ffc845'/%3E%3Cpath d='M0 150 Q100 90 200 140 T400 120 V200 H0Z' fill='%2390d39a'/%3E%3Cpath d='M0 170 Q120 130 240 165 T400 160 V200 H0Z' fill='%235cb87a'/%3E%3C/svg%3E");
  background-image: light-dark(
    url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 400 200'%3E%3Crect width='400' height='200' fill='%23cfe8ff'/%3E%3Ccircle cx='310' cy='60' r='30' fill='%23ffc845'/%3E%3Cpath d='M0 150 Q100 90 200 140 T400 120 V200 H0Z' fill='%2390d39a'/%3E%3Cpath d='M0 170 Q120 130 240 165 T400 160 V200 H0Z' fill='%235cb87a'/%3E%3C/svg%3E"),
    url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 400 200'%3E%3Crect width='400' height='200' fill='%23101b3a'/%3E%3Ccircle cx='310' cy='60' r='26' fill='%23f4f1c9'/%3E%3Ccircle cx='322' cy='52' r='22' fill='%23101b3a'/%3E%3Ccircle cx='60' cy='40' r='2' fill='%23fff'/%3E%3Ccircle cx='140' cy='70' r='1.5' fill='%23fff'/%3E%3Ccircle cx='220' cy='30' r='2' fill='%23fff'/%3E%3Ccircle cx='370' cy='110' r='1.5' fill='%23fff'/%3E%3Cpath d='M0 150 Q100 90 200 140 T400 120 V200 H0Z' fill='%231d3b2a'/%3E%3Cpath d='M0 170 Q120 130 240 165 T400 160 V200 H0Z' fill='%23132a1e'/%3E%3C/svg%3E")
  );
}

.caption {
  padding: 18px 22px 8px;
}

.caption h1 {
  margin: 0 0 4px;
  font-size: 1.4rem;
}

.caption p {
  margin: 0;
  opacity: 0.85;
}

.gradient-banner {
  margin: 14px 22px 22px;
  padding: 18px;
  border-radius: 12px;
  font: 600 0.8rem ui-monospace, monospace;
  text-align: center;
  color: light-dark(#173b2a, #f3f0de);
  background-image: linear-gradient(120deg, #9dd5ff, #90e1a5, #fde293);
  background-image: light-dark(
    linear-gradient(120deg, #9dd5ff, #90e1a5, #fde293),
    linear-gradient(120deg, #102a54, #143d23, #4d3800)
  );
}`,
      js: `const stage = document.getElementById('stage');
const mode = document.getElementById('mode');

if (!CSS.supports('background-image', 'light-dark(linear-gradient(red), linear-gradient(red))')) {
  document.getElementById('notice').hidden = false;
}

// 무대의 배경색도 light-dark() 이므로, 계산된 배경색으로 어느 쪽이 쓰이는지 알아냅니다.
function showMode() {
  const dark = getComputedStyle(stage).backgroundColor !== 'rgb(255, 255, 255)';
  mode.textContent = dark ? '다크' : '라이트';
  console.log('color-scheme: ' + getComputedStyle(stage).colorScheme + ' → ' + mode.textContent + ' 이미지');
}

for (const radio of document.querySelectorAll('input[name="scheme"]')) {
  radio.addEventListener('change', () => {
    stage.dataset.scheme = radio.value;
    showMode();
  });
}
matchMedia('(prefers-color-scheme: dark)').addEventListener('change', showMode);
showMode();`,
    },
  },

  {
    id: 'animation-event-animation',
    cat: 'productivity',
    name: 'AnimationEvent.animation',
    ko: 'AnimationEvent.animation 속성',
    tagline: '애니메이션·트랜지션 이벤트에서 그 이벤트를 일으킨 Animation 객체를 바로 가져옵니다.',
    chrome: null,
    detect: () => 'animation' in AnimationEvent.prototype && 'animation' in TransitionEvent.prototype,
    body: [
      '<code>AnimationEvent</code>(<code>animationstart</code>, <code>animationiteration</code>, <code>animationend</code>, <code>animationcancel</code>)나 <code>TransitionEvent</code>(<code>transitionrun</code>, <code>transitionstart</code>, <code>transitionend</code>, <code>transitioncancel</code>)를 들을 때, <code>event.target</code>은 애니메이션이 시작된 DOM 요소만 알려 줍니다. 그래서 정확한 애니메이션을 찾으려면 <code>event.target.getAnimations()</code>를 이름으로 걸러야 했습니다. 이 방법은 같은 이름의 애니메이션이 여러 개 있거나, Web Animations API로 만든 애니메이션이거나, 의사 요소에서 실행되는 애니메이션일 때 제대로 동작하지 않습니다.',
      '이제 Baseline Newly Available이 된 읽기 전용 속성 <code>event.animation</code>은 두 이벤트 모두에서 이벤트를 일으킨 <code>CSSAnimation</code>, <code>CSSTransition</code>, <code>Animation</code> 인스턴스를 그대로 돌려줍니다. 이 객체로 <code>pause()</code>나 <code>play()</code>를 호출해 애니메이션을 직접 제어할 수 있습니다. 의사 요소에서 실행된 애니메이션이라면 <code>effect.pseudoElement</code>로 어느 의사 요소인지도 알 수 있습니다.',
      '데모에서 <strong>회전 시작</strong>을 누르거나, 상자에 마우스를 올려 CSS 트랜지션을 일으키거나, 상자를 클릭해 <code>::after</code>의 <code>ripple</code> 애니메이션을 실행해 보세요. 아래 기록은 <code>event.animation</code>을 직접 살펴보고, <code>::after</code> ripple에서는 <code>effect.pseudoElement</code>도 보여 줍니다. <strong>일시정지/재개</strong> 버튼은 <code>animationstart</code>에서 받아 둔 <code>spin</code> 애니메이션 객체를 제어합니다. 같은 기록이 콘솔 패널에도 출력됩니다.',
    ],
    syntax: [
      {
        lang: 'js',
        code: `box.addEventListener("animationstart", (event) => {
 const { animation } = event;
 console.log(animation.animationName, animation.playState, animation.effect?.pseudoElement);

 // Animation 인스턴스를 직접 제어합니다(예: 회전을 일시정지하거나 재개)
 if (animation.animationName === "spin") {
 spinAnimation = animation;
 }
});`,
      },
    ],
    fallback: '지원 여부는 <code>AnimationEvent.prototype</code>이나 <code>TransitionEvent.prototype</code>에 <code>\'animation\'</code>이 있는지로 확인합니다(<code>if (\'animation\' in AnimationEvent.prototype) { /* … */ }</code>). 지원하지 않는 브라우저에서는 <code>event.target.getAnimations()</code>를 <code>event.animationName</code>(트랜지션이면 <code>event.propertyName</code>)으로 걸러서 대신 찾을 수 있습니다. 다만 앞에서 설명한 경우에는 이 방법이 정확하지 않습니다.',
    links: [
      { label: '원본 데모 (CodePen)', href: 'https://codepen.io/editor/web-dot-dev/pen/01a2084e-af06-7ba2-aa5c-fbed08f11c3b/921988f27525564e34293116ae7094e1' },
      { label: 'MDN 문서', href: 'https://developer.mozilla.org/docs/Web/API/AnimationEvent/animation' },
      { label: '명세', href: 'https://drafts.csswg.org/css-animations-2/#interface-animationevent' },
      { label: 'Chrome 개발자 문서', href: 'https://developer.chrome.com/docs/modern-web-guidance/guides/ui-behaviors/motion#working_with_animation_and_transition_events_in_javascript' },
    ],
    demo: {
      html: `<main class="wrap">
  <p class="notice" id="notice" hidden>이 브라우저는 event.animation을 지원하지 않습니다. 기록에는 이벤트 이름만 표시됩니다.</p>
  <div class="layout">
    <section class="stage">
      <button type="button" class="box" id="box" aria-label="클릭하면 ripple 애니메이션이 실행되는 상자">CSS</button>
      <div class="controls">
        <button type="button" id="start">회전 시작</button>
        <button type="button" id="pause" disabled>일시정지</button>
        <button type="button" id="stop" disabled>정지</button>
      </div>
      <p class="hint">상자에 마우스를 올리면 트랜지션, 클릭하면 ::after ripple이 실행됩니다.</p>
    </section>
    <section class="log-panel">
      <div class="log-head">
        <h2>event.animation 기록</h2>
        <button type="button" id="clear">지우기</button>
      </div>
      <ol class="log" id="log"></ol>
    </section>
  </div>
</main>`,
      css: `:root {
  --ink: #1d2433;
  --muted: #667085;
  --line: #e3e6ee;
  --accent: #7048e8;
  color: var(--ink);
  background: #f7f7fb;
}

.wrap {
  max-width: 960px;
  margin: 0 auto;
  padding: 20px 16px;
}

.notice {
  padding: 10px 14px;
  border-radius: 10px;
  background: #fff4d6;
  color: #7a5300;
}

.layout {
  display: grid;
  grid-template-columns: minmax(0, 1fr) minmax(0, 1.2fr);
  gap: 16px;
}

@media (width < 680px) {
  .layout {
    grid-template-columns: minmax(0, 1fr);
  }
}

.stage,
.log-panel {
  padding: 18px;
  border: 1px solid var(--line);
  border-radius: 16px;
  background: #fff;
}

.stage {
  display: grid;
  align-self: start;
  justify-items: center;
  gap: 16px;
}

.box {
  position: relative;
  display: grid;
  place-items: center;
  width: 130px;
  aspect-ratio: 1;
  margin: 16px 0;
  overflow: hidden;
  border: 0;
  border-radius: 24px;
  background: var(--accent);
  color: #fff;
  font: 800 1.4rem system-ui, sans-serif;
  cursor: pointer;
  transition: background-color 0.3s, scale 0.3s;
}

.box:hover {
  background: #e8590c;
  scale: 1.06;
}

.box:focus-visible {
  outline: 3px solid #4c6ef5;
  outline-offset: 4px;
}

/* 클릭할 때마다 .rippling을 붙여 ::after에서 애니메이션을 실행합니다. */
.box::after {
  content: "";
  position: absolute;
  inset: 0;
  margin: auto;
  width: 40px;
  aspect-ratio: 1;
  border-radius: 50%;
  background: rgb(255 255 255 / 0.55);
  opacity: 0;
}

.box.rippling::after {
  animation: ripple 0.7s ease-out;
}

.box.spinning {
  animation: spin 1.6s linear infinite;
}

@media (prefers-reduced-motion: reduce) {
  .box.spinning {
    animation-name: pulse;
  }

  .box.rippling::after {
    animation-name: fade;
  }
}

@keyframes spin {
  to { rotate: 1turn; }
}

@keyframes pulse {
  50% { opacity: 0.6; }
}

@keyframes ripple {
  from { scale: 0.2; opacity: 1; }
  to { scale: 5; opacity: 0; }
}

@keyframes fade {
  from { opacity: 1; }
  to { opacity: 0; }
}

.controls {
  display: flex;
  flex-wrap: wrap;
  justify-content: center;
  gap: 8px;
}

button:not(.box) {
  padding: 8px 14px;
  border: 1px solid var(--line);
  border-radius: 10px;
  background: #fff;
  font: inherit;
  font-weight: 600;
  cursor: pointer;
}

button:not(.box):hover:not(:disabled) {
  background: #f1f3f8;
}

button:disabled {
  opacity: 0.5;
  cursor: default;
}

.hint {
  margin: 0;
  color: var(--muted);
  font-size: 0.85rem;
  text-align: center;
}

.log-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
}

.log-head h2 {
  margin: 0;
  font-size: 1rem;
}

.log {
  display: grid;
  gap: 6px;
  min-height: 120px;
  margin: 12px 0 0;
  padding: 0;
  list-style: none;
}

.log li {
  padding: 6px 10px;
  border-left: 4px solid var(--accent);
  border-radius: 6px;
  background: #f6f4fe;
  font: 0.8rem/1.5 ui-monospace, monospace;
  overflow-wrap: anywhere;
}

.log li.transition {
  border-color: #e8590c;
  background: #fff4ec;
}

.log li.pseudo {
  border-color: #0c8599;
  background: #e9f9fb;
}

.log:empty::before {
  content: "아직 이벤트가 없습니다.";
  color: var(--muted);
  font-size: 0.85rem;
}`,
      js: `const box = document.getElementById('box');
const log = document.getElementById('log');
const startBtn = document.getElementById('start');
const pauseBtn = document.getElementById('pause');
const stopBtn = document.getElementById('stop');
const supported = 'animation' in AnimationEvent.prototype;

if (!supported) document.getElementById('notice').hidden = false;

let spinAnimation = null;

// event.animation을 읽어서 한 줄로 요약합니다.
function describe(event) {
  const animation = event.animation;
  if (!animation) return event.type;
  const name = animation.animationName ?? animation.transitionProperty ?? '(이름 없음)';
  const pseudo = animation.effect?.pseudoElement;
  return event.type + ' · ' + animation.constructor.name + ' "' + name + '" · playState=' + animation.playState + (pseudo ? ' · pseudoElement=' + pseudo : '');
}

function record(event) {
  const text = describe(event);
  console.log(text);
  const item = document.createElement('li');
  item.textContent = text;
  if (event.type.startsWith('transition')) item.classList.add('transition');
  if (event.animation?.effect?.pseudoElement) item.classList.add('pseudo');
  log.prepend(item);
  while (log.children.length > 12) log.lastElementChild.remove();
}

for (const type of ['animationstart', 'animationiteration', 'animationend', 'animationcancel', 'transitionrun', 'transitionstart', 'transitionend', 'transitioncancel']) {
  box.addEventListener(type, record);
}

// animationstart에서 받은 Animation 객체를 보관했다가 직접 제어합니다.
box.addEventListener('animationstart', (event) => {
  const animation = event.animation;
  if (animation && (animation.animationName === 'spin' || animation.animationName === 'pulse')) {
    spinAnimation = animation;
    pauseBtn.disabled = false;
  }
});

box.addEventListener('animationend', (event) => {
  if (event.animationName === 'ripple' || event.animationName === 'fade') box.classList.remove('rippling');
});

startBtn.addEventListener('click', () => {
  box.classList.add('spinning');
  startBtn.disabled = true;
  stopBtn.disabled = false;
});

pauseBtn.addEventListener('click', () => {
  if (!spinAnimation) return;
  if (spinAnimation.playState === 'paused') {
    spinAnimation.play();
    pauseBtn.textContent = '일시정지';
  } else {
    spinAnimation.pause();
    pauseBtn.textContent = '재개';
  }
  console.log('spinAnimation.playState → ' + spinAnimation.playState);
});

stopBtn.addEventListener('click', () => {
  box.classList.remove('spinning');
  spinAnimation = null;
  startBtn.disabled = false;
  pauseBtn.disabled = true;
  pauseBtn.textContent = '일시정지';
  stopBtn.disabled = true;
  startBtn.focus();
});

box.addEventListener('click', () => {
  box.classList.remove('rippling');
  void box.offsetWidth; // 같은 애니메이션을 다시 시작하기 위해 레이아웃을 한 번 계산합니다.
  box.classList.add('rippling');
});

document.getElementById('clear').addEventListener('click', () => log.replaceChildren());`,
    },
  },

  {
    id: 'opaque-range',
    cat: 'productivity',
    name: 'The OpaqueRange interface',
    ko: 'OpaqueRange 인터페이스',
    tagline: '<code>&lt;input&gt;</code>과 <code>&lt;textarea&gt;</code>의 값 안에 범위를 만들어 사용자 정의 하이라이트를 입히고 위치를 계산합니다.',
    chrome: 152,
    detect: () => 'createValueRange' in HTMLInputElement.prototype,
    body: [
      '일반 DOM <code>Range</code>와 <code>StaticRange</code> 객체는 <code>&lt;input&gt;</code>이나 <code>&lt;textarea&gt;</code>의 값 안에 있는 텍스트를 가리킬 수 없습니다. 그래서 기본 텍스트 컨트롤 안의 일부 문자열을 강조하거나 캐럿 위치에 자동 완성 메뉴를 붙이려면, 숨겨 둔 "미러 <code>&lt;div&gt;</code>"를 쓰거나 <code>contenteditable</code>로 바꾸는 불안정한 방법이 필요했습니다.',
      'Chromium 152부터 지원하는 <code>OpaqueRange</code>를 사용하면 텍스트 <code>&lt;input&gt;</code>과 <code>&lt;textarea&gt;</code>에서 <code>createValueRange(start, end)</code>로 범위를 만들 수 있습니다. 이때 컨트롤의 내부 DOM은 드러나지 않습니다. 만든 범위를 CSS Custom Highlight API에 넘기면 토큰을 CSS로 꾸밀 수 있고, <code>range.getBoundingClientRect()</code>를 호출하면 그 토큰의 화면 좌표를 얻어 팝오버를 바로 아래에 붙일 수 있습니다. Chrome 158에서 확인해 보니 범위는 값을 편집하면 위치가 함께 움직이고, 더 쓰지 않는 범위는 <code>disconnect()</code>로 끊을 수 있습니다.',
      '데모의 검색창은 <code>author:</code>, <code>category:</code>, <code>year:</code>, <code>topic:</code> 필터를 강조하고, 잘못된 값(예: 네 자리가 아닌 연도)에는 물결 밑줄을 긋습니다. 캐럿을 필터 토큰 안에 두면 그 토큰 바로 아래에 추천 목록이 나타납니다. 겉모습만 바뀔 뿐 평범한 텍스트 <code>&lt;input&gt;</code>이므로 기본 선택, 실행 취소, 폼 동작은 그대로 유지됩니다.',
    ],
    syntax: [
      {
        lang: 'js',
        code: `const range = input.createValueRange(start, end);
CSS.highlights.set("category", new Highlight(range));

// 자동 완성 팝오버를 토큰의 정확한 좌표에 붙입니다
const rect = range.getBoundingClientRect();`,
      },
      {
        lang: 'css',
        code: `::highlight(category) {
 background-color: light-dark(#e3c8ff, #4b2170);
 color: light-dark(#3d1466, #edd8ff);
}`,
      },
    ],
    fallback: '<code>\'createValueRange\' in HTMLInputElement.prototype</code>로 <code>OpaqueRange</code> 지원 여부를 확인할 수 있습니다. 지원하지 않는 브라우저에서는 원본 데모의 <code>&lt;rich-input&gt;</code>처럼 <code>contenteditable</code> 기반 어댑터로 대체하세요. 강조가 없어도 검색창 자체는 평범한 입력란으로 계속 동작합니다.',
    links: [
      { label: '원본 데모 (CodePen)', href: 'https://codepen.io/editor/web-dot-dev/pen/01a1f899-b96f-75fa-9add-e4f61ce36ebb/4ee71741ee4f05c60c7eb20d5b75fada' },
      { label: '명세 (Explainer)', href: 'https://github.com/MicrosoftEdge/MSEdgeExplainers/blob/main/OpaqueRange/explainer.md' },
      { label: 'olliewilliams.xyz 글', href: 'https://olliewilliams.xyz/blog/opaquerange/' },
      { label: 'bram.us 글', href: 'https://www.bram.us/2026/09/14/introducing-rich-input-a-github-like-search-filter-text-input-to-embed-on-your-site/' },
    ],
    demo: {
      html: `<main class="wrap">
  <h1>필터 검색창</h1>
  <p class="notice" id="notice" hidden>이 브라우저는 OpaqueRange를 지원하지 않습니다. 입력란은 평범하게 동작하지만 강조와 추천 목록은 표시되지 않습니다.</p>
  <form class="search" id="search">
    <label for="query">글 검색</label>
    <input id="query" value="author:kim category:css year:26 topic:random 컨테이너" spellcheck="false" autocomplete="off">
  </form>
  <p class="help">사용할 수 있는 필터: <code>author:</code> <code>category:</code> <code>year:</code> <code>topic:</code></p>
  <p class="status" id="status" aria-live="polite">캐럿을 필터 토큰 안에 두면 추천 목록이 나타납니다.</p>

  <div class="suggest" id="suggest" popover="manual" role="listbox" aria-label="추천 값"></div>
</main>`,
      css: `:root {
  --ink: #1d2433;
  --muted: #667085;
  --line: #e3e6ee;
  color: var(--ink);
  background: #f7f8fb;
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

.notice {
  padding: 10px 14px;
  border-radius: 10px;
  background: #fff4d6;
  color: #7a5300;
}

.search label {
  display: block;
  margin-bottom: 6px;
  color: var(--muted);
  font-size: 0.85rem;
}

.search input {
  width: 100%;
  padding: 12px 14px;
  border: 1px solid #c9cedb;
  border-radius: 12px;
  background: #fff;
  font: 1rem/1.4 ui-monospace, monospace;
}

.search input:focus-visible {
  outline: 3px solid #4c6ef5;
  outline-offset: 1px;
}

/* OpaqueRange로 만든 범위를 CSS로 꾸밉니다. */
::highlight(filter-key) {
  color: #5f3dc4;
  background-color: #f0ebff;
}

::highlight(filter-value) {
  color: #3d1466;
  background-color: #e3c8ff;
}

::highlight(filter-invalid) {
  color: #a3192e;
  background-color: #ffe3e6;
  text-decoration: wavy underline #d6336c;
}

.help {
  margin: 10px 0 4px;
  color: var(--muted);
  font-size: 0.85rem;
}

.help code {
  padding: 1px 6px;
  border-radius: 6px;
  background: #f0ebff;
  color: #5f3dc4;
}

.status {
  min-height: 1.5em;
  margin: 0;
  font-size: 0.9rem;
}

/* 토큰 좌표에 맞춰 스크립트가 top/left를 지정합니다. */
.suggest {
  position: fixed;
  inset: auto;
  margin: 0;
  min-width: 160px;
  padding: 6px;
  border: 1px solid var(--line);
  border-radius: 12px;
  background: #fff;
  box-shadow: 0 8px 24px rgb(0 0 0 / 0.12);
}

.suggest button {
  display: block;
  width: 100%;
  padding: 7px 10px;
  border: 0;
  border-radius: 8px;
  background: transparent;
  font: 0.9rem ui-monospace, monospace;
  text-align: start;
  cursor: pointer;
}

.suggest button:hover,
.suggest button[aria-selected="true"] {
  background: #f0ebff;
  color: #5f3dc4;
}`,
      js: `const input = document.getElementById('query');
const suggest = document.getElementById('suggest');
const statusText = document.getElementById('status');
const supported = 'createValueRange' in HTMLInputElement.prototype && 'highlights' in CSS;

if (!supported) document.getElementById('notice').hidden = false;

// 필터마다 추천 값과 검증 규칙을 정합니다.
const filters = {
  author: { values: ['kim', 'lee', 'park', 'choi'], valid: (v) => v.length > 0 },
  category: { values: ['css', 'html', 'js', 'a11y'], valid: (v) => ['css', 'html', 'js', 'a11y'].includes(v) },
  year: { values: ['2024', '2025', '2026'], valid: (v) => v.length === 4 && !Number.isNaN(Number(v)) },
  topic: { values: ['random', 'anchor', 'scroll', 'view-transition'], valid: (v) => v.length > 0 },
};

let ranges = [];

// 값을 훑어서 필터 토큰의 위치를 찾습니다.
function tokens() {
  const list = [];
  for (const m of input.value.matchAll(/(author|category|year|topic):([^ ]*)/g)) {
    const keyEnd = m.index + m[1].length + 1;
    list.push({ key: m[1], value: m[2], start: m.index, keyEnd, end: keyEnd + m[2].length });
  }
  return list;
}

function render() {
  if (!supported) return;
  for (const r of ranges) r.disconnect();
  ranges = [];
  const keys = new Highlight();
  const values = new Highlight();
  const invalid = new Highlight();
  for (const t of tokens()) {
    const keyRange = input.createValueRange(t.start, t.keyEnd);
    keys.add(keyRange);
    ranges.push(keyRange);
    if (t.end > t.keyEnd) {
      const valueRange = input.createValueRange(t.keyEnd, t.end);
      (filters[t.key].valid(t.value) ? values : invalid).add(valueRange);
      ranges.push(valueRange);
    }
  }
  CSS.highlights.set('filter-key', keys);
  CSS.highlights.set('filter-value', values);
  CSS.highlights.set('filter-invalid', invalid);
  updateSuggestions();
}

let active = null;

// 캐럿이 들어 있는 토큰을 찾아 그 아래에 추천 목록을 붙입니다.
function updateSuggestions() {
  const caret = input.selectionStart;
  active = document.activeElement === input && input.selectionStart === input.selectionEnd
    ? tokens().find((t) => caret >= t.keyEnd && caret <= t.end) ?? null
    : null;
  if (!supported || !active) {
    if (suggest.matches(':popover-open')) suggest.hidePopover();
    return;
  }
  // 앞부분이 맞는 값을 먼저 보여 주고, 맞는 값이 없으면 전체 목록을 보여 줍니다.
  const all = filters[active.key].values;
  const matching = all.filter((v) => v.startsWith(active.value));
  const options = matching.length ? matching : all;
  suggest.replaceChildren(...options.map((v) => {
    const b = document.createElement('button');
    b.type = 'button';
    b.role = 'option';
    b.textContent = active.key + ':' + v;
    b.setAttribute('aria-selected', String(v === active.value));
    b.addEventListener('mousedown', (e) => e.preventDefault());
    b.addEventListener('click', () => choose(v));
    return b;
  }));
  if (!options.length) {
    if (suggest.matches(':popover-open')) suggest.hidePopover();
    return;
  }
  const range = input.createValueRange(active.start, active.end);
  const rect = range.getBoundingClientRect();
  range.disconnect();
  suggest.style.left = Math.max(8, Math.min(rect.left, innerWidth - 180)) + 'px';
  suggest.style.top = rect.bottom + 6 + 'px';
  if (!suggest.matches(':popover-open')) suggest.showPopover();
  statusText.textContent = '활성 토큰: ' + active.key + ':' + active.value + ' (getBoundingClientRect x=' + Math.round(rect.left) + ', y=' + Math.round(rect.bottom) + ')';
}

function choose(value) {
  input.setRangeText(value, active.keyEnd, active.end, 'end');
  console.log('추천 값 선택 → ' + active.key + ':' + value);
  input.focus();
  render();
}

input.addEventListener('input', render);
input.addEventListener('focus', updateSuggestions);
input.addEventListener('blur', () => {
  if (suggest.matches(':popover-open')) suggest.hidePopover();
});
document.addEventListener('selectionchange', updateSuggestions);
input.addEventListener('keydown', (e) => {
  if (e.key === 'Escape' && suggest.matches(':popover-open')) suggest.hidePopover();
});
document.getElementById('search').addEventListener('submit', (e) => {
  e.preventDefault();
  console.log('검색 필터:', tokens().map((t) => t.key + '=' + t.value).join(', '));
});

render();`,
    },
  },

  {
    id: 'css-random',
    cat: 'productivity',
    name: 'CSS random()',
    ko: 'CSS random() 함수',
    tagline: '최솟값과 최댓값 사이의 무작위 값을 CSS에서 만들고, 키로 요소와 속성 사이의 공유 방식을 정합니다.',
    chrome: null,
    detect: () => CSS.supports('order: random(1, 2)'),
    body: [
      'CSS <code>random()</code>은 최솟값과 최댓값 사이의 무작위 값을 만들고, 선택적으로 간격(step)도 지정할 수 있습니다. <code>&lt;length&gt;</code>, <code>&lt;angle&gt;</code>, <code>&lt;time&gt;</code>, <code>&lt;percentage&gt;</code>, <code>&lt;number&gt;</code> 같은 모든 숫자 타입을 지원하므로, JavaScript 없이 CSS만으로 장난스러운 변화나 생성형 레이아웃을 만들 수 있습니다.',
      '첫 번째 인수로 <code>&lt;random-key&gt;</code>를 넘기면 무작위 기준값을 요소와 속성 사이에서 어떻게 공유할지 정할 수 있습니다. 생략하거나 <code>auto</code>를 쓰면 속성마다, 요소마다 값이 달라집니다. <code>--box</code> 같은 <code>&lt;dashed-ident&gt;</code>를 쓰면 같은 이름을 쓰는 모든 요소와 속성이 기준값 하나를 공유합니다. <code>element-scoped</code>는 한 요소 안의 속성끼리만 값을 공유하고, <code>property-scoped</code>는 같은 속성끼리 모든 요소에서 값을 공유합니다.',
      '이 밖에도 한 선언 안의 여러 호출을 구분하는 <code>property-index-scoped</code>, <code>&lt;dashed-ident&gt;</code>와 범위 키워드의 조합, <code>0</code>~<code>1</code> 사이의 고정 시드를 쓰는 <code>fixed &lt;number&gt;</code>를 사용할 수 있습니다.',
      '데모의 네 줄은 같은 규칙(너비, 높이, 회전)에 서로 다른 키를 적용한 결과입니다. 각 상자 아래에 계산된 크기가 표시됩니다. <strong>요소 다시 만들기</strong>를 누르면 요소마다 값이 정해지는 <code>auto</code>와 <code>element-scoped</code> 줄만 바뀌고, 문서 전체가 공유하는 <code>--box</code>와 <code>property-scoped</code> 줄은 그대로입니다. <strong>문서 다시 불러오기</strong>를 누르면 네 줄이 모두 새로 뽑힙니다.',
    ],
    syntax: [
      {
        lang: 'css',
        code: `.box {
 inline-size: random(<random-key>, 5rem, 9.5rem);
 block-size: random(<random-key>, 5rem, 9.5rem);
 rotate: random(<random-key>, -7deg, 7deg);
}`,
      },
    ],
    fallback: '<code>random()</code>을 모르는 브라우저는 그 선언을 버립니다. 바로 위에 고정 값을 적은 선언을 두면 그 값이 대신 적용됩니다. 지원 여부는 <code>@supports (order: random(1, 2))</code>로 확인할 수 있습니다. 무작위 값은 결과를 미리 알 수 없으므로, 글자 색처럼 대비가 중요한 곳에 쓸 때는 어떤 값이 나와도 읽을 수 있는지 확인하세요.',
    links: [
      { label: '원본 데모 (CodePen)', href: 'https://codepen.io/editor/web-dot-dev/pen/01a1f899-dadb-7f93-8b91-6f810e5b1dc7/c039fe7cda4e42820f1edfa45063b9fc' },
      { label: '추가 데모 1', href: 'https://codepen.io/editor/smashingmag/pen/01a15e91-4bac-765e-b04e-a53636759163' },
      { label: 'MDN 문서', href: 'https://developer.mozilla.org/docs/Web/CSS/Reference/Values/random' },
      { label: '명세', href: 'https://drafts.csswg.org/css-values-5/#random' },
      { label: 'Smashing Magazine 글', href: 'https://www.smashingmagazine.com/2026/10/embracing-playful-imperfection-css-random-function/' },
      { label: 'Polypane 글', href: 'https://polypane.app/blog/experimenting-with-the-new-pure-css-random-function/' },
    ],
    demo: {
      html: `<main class="wrap">
  <div class="top">
    <h1>random()의 &lt;random-key&gt;</h1>
    <div class="actions">
      <button type="button" id="rebuild">요소 다시 만들기</button>
      <button type="button" id="reload">문서 다시 불러오기</button>
    </div>
  </div>
  <p class="notice" id="notice" hidden>이 브라우저는 random()을 지원하지 않습니다. 모든 상자가 같은 고정 크기로 표시됩니다.</p>

  <section class="row" data-key="auto">
    <header><code>auto</code> / 생략</header>
    <p>속성마다, 요소마다 값이 달라서 서로 다른 직사각형이 됩니다.</p>
    <div class="boxes"><div class="box"></div><div class="box"></div><div class="box"></div><div class="box"></div></div>
  </section>
  <section class="row" data-key="shared">
    <header><code>--box</code> (이름으로 공유)</header>
    <p>모든 요소와 속성이 기준값 하나를 공유해서 똑같은 정사각형이 됩니다.</p>
    <div class="boxes"><div class="box"></div><div class="box"></div><div class="box"></div><div class="box"></div></div>
  </section>
  <section class="row" data-key="element">
    <header><code>element-scoped</code> (요소 단위)</header>
    <p>한 요소 안의 속성끼리 값을 공유하고 요소마다 달라서, 크기가 다른 정사각형이 됩니다.</p>
    <div class="boxes"><div class="box"></div><div class="box"></div><div class="box"></div><div class="box"></div></div>
  </section>
  <section class="row" data-key="property">
    <header><code>property-scoped</code> (속성 단위)</header>
    <p>속성마다 값이 다르고 모든 요소가 그 값을 공유해서, 똑같은 직사각형이 됩니다.</p>
    <div class="boxes"><div class="box"></div><div class="box"></div><div class="box"></div><div class="box"></div></div>
  </section>
</main>`,
      css: `:root {
  --ink: #1d2433;
  --muted: #667085;
  --line: #e3e6ee;
  color: var(--ink);
  background: #f7f8fb;
}

.wrap {
  max-width: 820px;
  margin: 0 auto;
  padding: 20px 16px;
}

.top {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  justify-content: space-between;
  gap: 10px;
  margin-bottom: 12px;
}

h1 {
  margin: 0;
  font-size: 1.2rem;
}

.actions {
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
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
  background: #f1f3f8;
}

button:focus-visible {
  outline: 3px solid #4c6ef5;
  outline-offset: 2px;
}

.notice {
  padding: 10px 14px;
  border-radius: 10px;
  background: #fff4d6;
  color: #7a5300;
}

.row {
  margin-bottom: 12px;
  padding: 12px 14px;
  border: 1px solid var(--line);
  border-radius: 14px;
  background: #fff;
}

.row header {
  font-weight: 700;
}

.row p {
  margin: 2px 0 8px;
  color: var(--muted);
  font-size: 0.85rem;
}

.boxes {
  display: grid;
  grid-template-columns: repeat(4, minmax(0, 1fr));
  align-items: center;
  justify-items: center;
  min-height: 5.5rem;
}

.box {
  position: relative;
  border-radius: 10px;
  background: var(--tone);
  /* 폴백: random()을 모르는 브라우저는 아래 선언을 버리고 이 값을 씁니다. */
  inline-size: 3.5rem;
  block-size: 3.5rem;
}

.box::after {
  content: attr(data-size);
  position: absolute;
  inset: auto 0 -1.4rem;
  color: var(--muted);
  font: 0.7rem ui-monospace, monospace;
  text-align: center;
  rotate: none;
}

.row { padding-bottom: 26px; }

/* 핵심: 같은 규칙에 서로 다른 <random-key>를 씁니다. */
[data-key="auto"] .box {
  --tone: #748ffc;
  inline-size: random(2.5rem, 4.5rem);
  block-size: random(2.5rem, 4.5rem);
  rotate: random(-7deg, 7deg);
}

[data-key="shared"] .box {
  --tone: #20c997;
  inline-size: random(--box, 2.5rem, 4.5rem);
  block-size: random(--box, 2.5rem, 4.5rem);
  rotate: random(--box, -7deg, 7deg);
}

[data-key="element"] .box {
  --tone: #fab005;
  inline-size: random(element-scoped, 2.5rem, 4.5rem);
  block-size: random(element-scoped, 2.5rem, 4.5rem);
  rotate: random(element-scoped, -7deg, 7deg);
}

[data-key="property"] .box {
  --tone: #f06595;
  inline-size: random(property-scoped, 2.5rem, 4.5rem);
  block-size: random(property-scoped, 2.5rem, 4.5rem);
  rotate: random(property-scoped, -7deg, 7deg);
}`,
      js: `if (!CSS.supports('order: random(1, 2)')) {
  document.getElementById('notice').hidden = false;
}

// 각 상자의 계산된 크기를 아래에 표시합니다.
function label() {
  for (const box of document.querySelectorAll('.box')) {
    const s = getComputedStyle(box);
    box.dataset.size = Math.round(parseFloat(s.width)) + '×' + Math.round(parseFloat(s.height));
  }
  for (const row of document.querySelectorAll('.row')) {
    console.log(row.dataset.key + ': ' + [...row.querySelectorAll('.box')].map((b) => b.dataset.size).join(' '));
  }
}

// 상자를 새 요소로 바꿉니다. 요소마다 정해지는 값만 다시 뽑힙니다.
document.getElementById('rebuild').addEventListener('click', () => {
  for (const box of document.querySelectorAll('.box')) box.replaceWith(document.createElement('div'));
  for (const slot of document.querySelectorAll('.boxes > div')) slot.className = 'box';
  label();
});

// 문서를 새로 불러오면 문서 전체가 공유하던 값까지 모두 새로 뽑힙니다.
document.getElementById('reload').addEventListener('click', () => location.reload());

label();`,
    },
  },

  {
    id: 'revert-rule',
    cat: 'productivity',
    name: 'The revert-rule keyword',
    ko: 'revert-rule 키워드',
    tagline: '현재 스타일 규칙이 일치하지 않았던 것처럼 속성 값을 이전 규칙으로 되돌립니다.',
    chrome: null,
    detect: () => CSS.supports('color', 'revert-rule'),
    body: [
      '이제 Baseline Newly Available이 된 <code>revert-rule</code>은 모든 속성에 쓸 수 있는 CSS 전역 키워드입니다. 이 키워드를 지정하면 그 속성은 현재 스타일 규칙이 아예 일치하지 않았던 것처럼 되돌아갑니다. 그러면 캐스케이드는 그다음으로 우선하는 선언에서 값을 가져옵니다. 같은 캐스케이드 레이어 안의 다른 규칙도 그 대상이 됩니다.',
      '이로써 캐스케이드를 되돌리는 키워드가 모두 갖춰졌습니다. <code>revert</code>는 스타일 출처(origin) 전체를 되돌리고, <code>revert-layer</code>는 현재 <code>@layer</code> 전체를 되돌려 이전 레이어의 값을 사용합니다. <code>revert-rule</code>은 현재 스타일 규칙(또는 인라인 <code>style</code> 속성)만 되돌리고, 같은 레이어 안의 다른 규칙은 그대로 둡니다.',
      '<code>revert-rule</code>은 여러 규칙에 이어서 사용할 수 있으며, 구체적인 값을 찾을 때까지 캐스케이드를 계속 거슬러 올라갑니다. CSS 애니메이션 안에서는 <code>revert-layer</code>처럼 동작합니다.',
      '데모의 네 문단은 모두 같은 <code>p</code> 규칙(파란색, 굵게)과 <code>base</code> 레이어의 규칙(초록색)을 받습니다. 그리고 각자의 <code>p.special</code> 규칙에서 <code>color</code>에 서로 다른 값을 지정합니다. <code>revert</code>는 작성자 스타일을 모두 버려서 부모에게서 상속된 회색이 되고, <code>revert-layer</code>는 <code>base</code> 레이어의 초록색이 되며, <code>revert-rule</code>은 바로 앞 <code>p</code> 규칙의 파란색이 됩니다. 테두리는 <code>currentColor</code>를 쓰므로 결과 색을 그대로 보여 줍니다.',
    ],
    syntax: [
      {
        lang: 'css',
        code: `p {
 color: blue;
 font-weight: bold;
}

p.special {
 color: revert-rule; /* p 규칙의 blue로 되돌아감 */
 border: 1px solid currentColor;
}`,
      },
    ],
    fallback: '<code>revert-rule</code>을 모르는 브라우저는 그 선언을 버리고, 같은 규칙의 앞쪽 선언이나 다른 규칙의 값을 사용합니다. 중요한 스타일이라면 <code>@supports (color: revert-rule)</code>로 지원 여부를 확인한 뒤 적용하거나, 되돌아갈 값을 직접 적은 선언을 앞에 두세요.',
    links: [
      { label: 'MDN 문서', href: 'https://developer.mozilla.org/docs/Web/CSS/Reference/Values/revert-rule' },
      { label: '명세', href: 'https://drafts.csswg.org/css-cascade-5/#revert-rule-keyword' },
    ],
    demo: {
      html: `<main class="wrap">
  <h1>캐스케이드 되돌리기 비교</h1>
  <p class="notice" id="notice" hidden>이 브라우저는 revert-rule을 지원하지 않습니다. 네 번째 카드는 선언이 버려져서 파란색으로 보입니다.</p>
  <ul class="legend">
    <li><span style="--c: #57606a"></span>부모에게서 상속된 색</li>
    <li><span style="--c: #1a7f37"></span>@layer base의 p 규칙</li>
    <li><span style="--c: #1f6feb"></span>@layer components의 p 규칙</li>
    <li><span style="--c: #cf222e"></span>p.special이 직접 지정한 색</li>
  </ul>

  <div class="grid">
    <section class="card" data-mode="none">
      <h2>직접 지정</h2>
      <pre><code>p.special { color: #cf222e; }</code></pre>
      <p class="special">이 문단의 색</p>
      <output></output>
    </section>
    <section class="card" data-mode="revert">
      <h2>revert</h2>
      <pre><code>p.special { color: revert; }</code></pre>
      <p class="special">이 문단의 색</p>
      <output></output>
    </section>
    <section class="card" data-mode="revert-layer">
      <h2>revert-layer</h2>
      <pre><code>p.special { color: revert-layer; }</code></pre>
      <p class="special">이 문단의 색</p>
      <output></output>
    </section>
    <section class="card" data-mode="revert-rule">
      <h2>revert-rule</h2>
      <pre><code>p.special { color: revert-rule; }</code></pre>
      <p class="special">이 문단의 색</p>
      <output></output>
    </section>
  </div>
</main>`,
      css: `@layer base, components;

/* 바깥 레이어: 초록색 */
@layer base {
  .card p {
    color: #1a7f37;
  }
}

@layer components {
  /* 같은 레이어의 앞선 규칙: 파란색, 굵게 */
  .card p {
    color: #1f6feb;
    font-weight: bold;
  }

  /* 같은 레이어의 뒤 규칙: 카드마다 color를 다르게 지정합니다. */
  .card p.special {
    border: 2px solid currentColor;
  }

  [data-mode="none"] p.special { color: #cf222e; }
  [data-mode="revert"] p.special { color: revert; }
  [data-mode="revert-layer"] p.special { color: revert-layer; }
  [data-mode="revert-rule"] p.special { color: revert-rule; }
}

/* 아래는 데모 화면 꾸미기입니다(레이어 밖이라 우선순위가 가장 높지만 color는 건드리지 않습니다). */
body {
  background: #f7f8fb;
}

.wrap {
  max-width: 900px;
  margin: 0 auto;
  padding: 20px 16px;
  color: #1d2433;
}

h1 {
  margin: 0 0 10px;
  font-size: 1.25rem;
}

.notice {
  padding: 10px 14px;
  border-radius: 10px;
  background: #fff4d6;
  color: #7a5300;
}

.legend {
  display: flex;
  flex-wrap: wrap;
  gap: 6px 16px;
  margin: 0 0 14px;
  padding: 0;
  list-style: none;
  font-size: 0.85rem;
  color: #57606a;
}

.legend span {
  display: inline-block;
  width: 12px;
  height: 12px;
  margin-right: 6px;
  vertical-align: -1px;
  border-radius: 3px;
  background: var(--c);
}

.grid {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(190px, 1fr));
  gap: 12px;
}

.card {
  padding: 14px;
  border: 1px solid #e3e6ee;
  border-radius: 14px;
  background: #fff;
  color: #57606a; /* 부모 색: revert가 상속받는 값 */
}

.card h2 {
  margin: 0 0 8px;
  color: #1d2433;
  font: 700 1rem ui-monospace, monospace;
}

.card pre {
  margin: 0 0 12px;
  padding: 8px 10px;
  border-radius: 8px;
  background: #f1f3f8;
  font-size: 0.75rem;
  white-space: pre-wrap;
  overflow-wrap: anywhere;
}

.card p.special {
  margin: 0 0 10px;
  padding: 12px;
  border-radius: 10px;
  text-align: center;
}

.card output {
  display: block;
  font: 0.8rem ui-monospace, monospace;
}`,
      js: `if (!CSS.supports('color', 'revert-rule')) {
  document.getElementById('notice').hidden = false;
}

const names = {
  'rgb(87, 96, 106)': '부모에게서 상속된 회색',
  'rgb(26, 127, 55)': '@layer base의 초록색',
  'rgb(31, 111, 235)': 'p 규칙의 파란색',
  'rgb(207, 34, 46)': '직접 지정한 빨간색',
};

// 각 문단의 계산된 color를 읽어서 어디서 온 값인지 표시합니다.
for (const card of document.querySelectorAll('.card')) {
  const color = getComputedStyle(card.querySelector('p')).color;
  card.querySelector('output').textContent = '→ ' + (names[color] ?? color);
  console.log(card.dataset.mode + ': ' + color + ' (' + (names[color] ?? '알 수 없음') + ')');
}`,
    },
  },
]);
