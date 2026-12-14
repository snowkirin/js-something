CSSW.add([
  {
    id: 'text-fit',
    cat: 'layout',
    name: 'CSS text-fit property',
    ko: 'CSS text-fit 속성',
    tagline: '글자 크기를 동적으로 조절해서 텍스트 줄이 컨테이너 너비에 정확히 맞도록 합니다.',
    chrome: 150,
    detect: () => CSS.supports('text-fit', 'grow'),
    body: [
      '텍스트 줄을 컨테이너 너비에 딱 맞추려면 그동안 <code>font-size</code>를 여러 번 바꿔 보며 맞추거나 JavaScript로 너비를 측정하는 반복문을 작성해야 했습니다. Chrome 150부터 사용할 수 있는 <code>text-fit</code> 속성은 실제로 사용되는 글자 크기를 동적으로 조절해서, 단어 간격을 늘리는 대신 글자 크기를 바꾸는 방식으로 줄의 시작과 끝을 컨테이너 양쪽 가장자리에 맞춥니다.',
      '첫 번째 값으로 <code>grow</code>(컨테이너보다 좁은 줄을 키움) 또는 <code>shrink</code>(넘치는 텍스트를 줄임)를 지정합니다. 그 뒤에 줄 단위 조절 방식을 붙일 수 있습니다. <code>consistent</code>(기본값)는 가장 넓은 줄을 기준으로 한 하나의 배율을 모든 줄에 똑같이 적용하고, <code>per-line</code>은 줄마다 따로 배율을 정하되 마지막 줄과 강제 줄바꿈으로 끝나는 줄은 조절하지 않으며, <code>per-line-all</code>은 마지막 줄까지 모든 줄을 각각 조절합니다.',
      '마지막에 <code>&lt;percentage&gt;</code>를 붙이면 글자를 읽기 좋게 유지하도록 한계를 정할 수 있습니다. <code>grow</code>에서는 최대 배율(예: <code>150%</code>)이 되고, <code>shrink</code>에서는 최소 배율(예: <code>60%</code>)이 됩니다. 계산된 <code>font-size</code> 값 자체는 바뀌지 않는다는 점도 알아 두면 좋습니다.',
      '데모에서 동작, 줄 단위, 비율 제한, 상자 너비를 바꾸며 결과를 비교해 보세요. 점선이 컨테이너의 가장자리입니다. <code>shrink</code>는 텍스트가 넘칠 때만 효과가 있으므로, 고르면 줄바꿈 금지(<code>white-space: nowrap</code>)가 함께 켜집니다. 문장은 직접 클릭해서 고칠 수 있습니다.',
    ],
    syntax: [
      {
        lang: 'css',
        code: `/* 줄을 키워서 컨테이너 너비를 채웁니다 */
h1 {
 text-fit: grow;
}

/* 모든 줄을 각각 키우되, 기본 font-size의 200%까지만 키웁니다 */
.poster-headline {
 text-fit: grow per-line-all 200%;
}

/* 넘치는 단어를 줄이되, 기본 font-size의 60% 아래로는 줄이지 않습니다 */
.card-title {
 text-fit: shrink 60%;
}`,
      },
    ],
    fallback:
      '지원하지 않는 브라우저는 <code>text-fit</code> 선언을 무시하고 원래 <code>font-size</code>로 텍스트를 표시합니다. <code>text-fit: grow</code>를 지원하지 않는 브라우저에서는 컨테이너 쿼리를 기반으로 한 우회 방법을 사용할 수 있습니다. 예를 들어 <code>@supports not (text-fit: grow)</code> 안에서 <code>cqi</code> 단위로 글자 크기를 정하면 비슷한 효과를 낼 수 있습니다.',
    links: [
      { label: '원본 데모 (CodePen)', href: 'https://codepen.io/editor/web-dot-dev/pen/01a1f89b-2fee-7b8c-9fc5-4d0258aa3589/6c82eac1d909410022b811d1fbb554e7' },
      { label: 'MDN 문서', href: 'https://developer.mozilla.org/docs/Web/CSS/Reference/Properties/text-fit' },
      { label: '명세', href: 'https://drafts.csswg.org/css-text-5/#text-fit-property' },
      { label: 'nerdy.dev 글', href: 'https://nerdy.dev/css-text-grow' },
      { label: 'krijnhoetmer.nl 글', href: 'https://krijnhoetmer.nl/log/2026/07/playing-with-text-fit' },
    ],
    demo: {
      html: `<main class="playground">
  <h1>text-fit 플레이그라운드</h1>
  <p class="notice" id="notice" hidden>
    이 브라우저는 text-fit 속성을 지원하지 않으므로 글자 크기가 바뀌지 않습니다.
  </p>

  <form id="controls" class="controls">
    <fieldset>
      <legend>동작</legend>
      <label><input type="radio" name="mode" value="none"> none</label>
      <label><input type="radio" name="mode" value="grow" checked> grow</label>
      <label><input type="radio" name="mode" value="shrink"> shrink</label>
    </fieldset>
    <fieldset>
      <legend>줄 단위</legend>
      <label><input type="radio" name="line" value="consistent"> consistent</label>
      <label><input type="radio" name="line" value="per-line"> per-line</label>
      <label><input type="radio" name="line" value="per-line-all" checked> per-line-all</label>
    </fieldset>
    <fieldset>
      <legend>비율 제한</legend>
      <label><input type="checkbox" name="limit" checked> 사용</label>
      <input type="range" name="percent" min="100" max="300" step="10" value="200" aria-label="비율">
      <output id="percent-out">200%</output>
    </fieldset>
    <fieldset>
      <legend>상자</legend>
      <label>너비 <input type="range" name="width" min="30" max="100" value="60"></label>
      <label>기본 크기 <input type="range" name="size" min="14" max="48" value="22"></label>
      <label><input type="checkbox" name="nowrap"> 줄바꿈 금지</label>
    </fieldset>
  </form>

  <pre class="code"><code id="code"></code></pre>

  <div class="stage">
    <div class="box" id="box">
      <p id="text" contenteditable="true" spellcheck="false">CSS만으로 글자를 상자 너비에 꼭 맞게 키우거나 줄여 봅니다. 마지막 줄도 함께 보세요</p>
    </div>
  </div>
</main>`,
      css: `:root {
  --ink: #1d2433;
  --muted: #667085;
  --line: #dfe3ea;
  --accent: #c2255c;
  color: var(--ink);
  background: #f6f6f9;
}

.playground {
  max-width: 900px;
  margin: 0 auto;
  padding: 20px 16px 28px;
}

h1 {
  margin: 0 0 12px;
  font-size: 1.3rem;
}

.notice {
  padding: 10px 14px;
  border-radius: 10px;
  background: #fff4e5;
  color: #8a4b00;
}

.controls {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(190px, 1fr));
  gap: 10px;
}

fieldset {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 4px 12px;
  margin: 0;
  padding: 8px 12px 10px;
  border: 1px solid var(--line);
  border-radius: 12px;
  background: #fff;
  font-size: 0.88rem;
}

legend {
  padding: 0 4px;
  color: var(--muted);
  font-size: 0.78rem;
  font-weight: 700;
}

input[type="range"] {
  max-inline-size: 120px;
  accent-color: var(--accent);
}

output {
  min-inline-size: 4ch;
  font-weight: 700;
}

.code {
  margin: 12px 0;
  padding: 10px 14px;
  overflow-x: auto;
  border-radius: 10px;
  background: #1d2433;
  color: #fde2ec;
  font: 0.85rem ui-monospace, monospace;
}

.stage {
  padding: 16px 0;
  /* shrink가 최소 배율에 닿으면 텍스트가 넘칠 수 있으므로 상자 안에서 스크롤합니다. */
  overflow-x: auto;
  border-radius: 14px;
  background: #fff;
  border: 1px solid var(--line);
}

/* 점선이 컨테이너의 가장자리입니다. */
.box {
  inline-size: var(--w, 60%);
  margin: 0 auto;
  outline: 2px dashed #e599b5;
  outline-offset: 0;
}

#text {
  margin: 0;
  font-size: var(--size, 22px);
  font-weight: 800;
  line-height: 1.1;
  color: var(--accent);
}

#text:focus-visible {
  outline: 2px solid #1c7ed6;
}

.nowrap #text {
  white-space: nowrap;
}`,
      js: `const form = document.getElementById('controls');
const text = document.getElementById('text');
const box = document.getElementById('box');
const code = document.getElementById('code');
const percentOut = document.getElementById('percent-out');

document.getElementById('notice').hidden = CSS.supports('text-fit', 'grow');

let lastMode = 'grow';

function apply() {
  const els = form.elements;
  const mode = els.mode.value;

  // grow의 비율은 최대치(100% 이상), shrink의 비율은 최소치(100% 이하)입니다.
  if (mode !== lastMode && mode !== 'none') {
    const grow = mode === 'grow';
    els.percent.min = grow ? 100 : 30;
    els.percent.max = grow ? 300 : 100;
    els.percent.value = grow ? 200 : 40;
    if (!grow) {
      els.nowrap.checked = true;
      els.size.value = 28;
    }
  }
  lastMode = mode;

  const parts = mode === 'none' ? ['none'] : [mode, els.line.value];
  if (mode !== 'none' && els.limit.checked) parts.push(els.percent.value + '%');
  const value = parts.join(' ');

  text.style.setProperty('text-fit', value);
  box.style.setProperty('--w', els.width.value + '%');
  text.style.setProperty('--size', els.size.value + 'px');
  box.classList.toggle('nowrap', els.nowrap.checked);
  percentOut.textContent = els.percent.value + '%';
  els.percent.disabled = mode === 'none' || !els.limit.checked;

  code.textContent = '#text {\\n  font-size: ' + els.size.value + 'px;' +
    (els.nowrap.checked ? '\\n  white-space: nowrap;' : '') +
    '\\n  text-fit: ' + value + ';\\n}';
}

form.addEventListener('input', apply);
apply();`,
    },
  },
  {
    id: 'flex-wrap-balance',
    cat: 'layout',
    name: 'CSS flex-wrap: balance',
    ko: 'CSS flex-wrap: balance',
    tagline: '줄바꿈된 flex 항목을 여러 줄에 고르게 나누어, 마지막 줄에 항목 하나만 남는 어색한 모양을 막습니다.',
    chrome: 150,
    detect: () => CSS.supports('flex-wrap', 'balance'),
    body: [
      '태그 목록이나 버튼 묶음처럼 줄바꿈되는 flex 레이아웃에서는 마지막 줄에 항목 하나만 덩그러니 남는 경우가 많습니다. Chrome 150부터 사용할 수 있는 <code>flex-wrap: balance</code>를 지정하면 브라우저가 항목을 여러 flex 줄에 나누어 담을 때 전체가 더 균형 있게 보이도록 배치합니다. 텍스트에 쓰는 <code>text-wrap: balance</code>와 비슷한 기능입니다.',
      '브라우저는 먼저 항목을 모두 담는 데 필요한 최소 줄 수를 구하고, 그 줄 수를 유지한 채 각 줄의 길이가 최대한 비슷해지도록 항목을 다시 나눕니다. <code>balance</code>는 단독으로 쓸 수도 있고, 교차 축 방향의 쌓는 순서를 정하기 위해 <code>wrap</code>이나 <code>wrap-reverse</code>와 함께 쓸 수도 있습니다(<code>flex-wrap: wrap-reverse balance</code>). 블록 크기가 미리 정해지지 않은 <code>column</code> 방향 flexbox처럼 최소 줄 수를 강제하고 싶다면 함께 제공되는 <code>flex-line-count</code> 속성을 사용합니다.',
      '데모에서 슬라이더로 컨테이너 너비를 바꾸면서 위쪽의 <code>wrap</code>과 아래쪽의 <code>balance</code>를 비교해 보세요. 각 상자 아래에 줄 수와 줄별 항목 수가 표시됩니다. 두 상자의 줄 수는 같지만, <code>balance</code> 쪽은 항목이 여러 줄에 고르게 나뉩니다.',
    ],
    syntax: [
      {
        lang: 'css',
        code: `.tags {
 display: flex;
 flex-wrap: wrap; /* balance를 지원하지 않는 브라우저를 위한 대체 값 */
 flex-wrap: balance;
 gap: 0.5rem;
}`,
      },
    ],
    fallback:
      '지원하지 않는 브라우저는 <code>flex-wrap: balance</code> 선언을 무시합니다. 예시처럼 바로 앞에 <code>flex-wrap: wrap</code>을 선언해 두면 일반적인 줄바꿈으로 대체되므로 레이아웃이 깨지지 않습니다.',
    links: [
      { label: '원본 데모 (CodePen)', href: 'https://codepen.io/editor/web-dot-dev/pen/01a1f89b-064b-7ff0-a3d3-bd0c6b532cd2/9ae3d97ba31896475f4e6a029b3c72b7' },
      { label: 'MDN 문서', href: 'https://developer.mozilla.org/docs/Web/CSS/Reference/Properties/flex-wrap' },
      { label: '명세', href: 'https://drafts.csswg.org/css-flexbox-2/#flex-wrap-property' },
      { label: 'ishadeed.com 글', href: 'https://ishadeed.com/article/flex-wrap-balance/' },
    ],
    demo: {
      html: `<main>
  <h1>flex-wrap: wrap과 balance 비교</h1>
  <p class="notice" id="notice" hidden>
    이 브라우저는 flex-wrap: balance를 지원하지 않으므로 아래 상자도 wrap처럼 보입니다.
  </p>
  <label class="width">
    컨테이너 너비
    <input type="range" id="width" min="200" max="760" value="460">
    <output id="width-out">460px</output>
  </label>

  <section class="panel">
    <h2><code>flex-wrap: wrap</code></h2>
    <ul class="tags wrap">
      <li>HTML</li><li>CSS</li><li>접근성</li><li>컨테이너 쿼리</li><li>앵커 포지셔닝</li>
      <li>뷰 트랜지션</li><li>스크롤 기반 애니메이션</li><li>웹 컴포넌트</li><li>성능</li><li>:has()</li>
    </ul>
    <p class="stats"></p>
  </section>

  <section class="panel">
    <h2><code>flex-wrap: balance</code></h2>
    <ul class="tags balance">
      <li>HTML</li><li>CSS</li><li>접근성</li><li>컨테이너 쿼리</li><li>앵커 포지셔닝</li>
      <li>뷰 트랜지션</li><li>스크롤 기반 애니메이션</li><li>웹 컴포넌트</li><li>성능</li><li>:has()</li>
    </ul>
    <p class="stats"></p>
  </section>
</main>`,
      css: `:root {
  --ink: #1d2433;
  --muted: #667085;
  --line: #dfe3ea;
  color: var(--ink);
  background: #f5f7fa;
}

main {
  max-width: 900px;
  margin: 0 auto;
  padding: 20px 16px 28px;
}

h1 {
  margin: 0 0 12px;
  font-size: 1.3rem;
}

h2 {
  margin: 0 0 8px;
  font-size: 0.95rem;
}

.notice {
  padding: 10px 14px;
  border-radius: 10px;
  background: #fff4e5;
  color: #8a4b00;
}

.width {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 10px;
  margin-bottom: 14px;
  font-weight: 600;
}

.width input {
  inline-size: min(320px, 60vw);
  accent-color: #0c8599;
}

.panel {
  margin-bottom: 14px;
  padding: 14px 16px;
  border: 1px solid var(--line);
  border-radius: 14px;
  background: #fff;
}

.tags {
  display: flex;
  gap: 0.5rem;
  inline-size: min(var(--w, 460px), 100%);
  margin: 0;
  padding: 10px;
  list-style: none;
  outline: 2px dashed #99e9f2;
  border-radius: 8px;
}

.wrap {
  flex-wrap: wrap;
}

.balance {
  flex-wrap: wrap; /* 지원하지 않는 브라우저를 위한 대체 값 */
  flex-wrap: balance;
}

.tags li {
  padding: 6px 12px;
  border-radius: 999px;
  background: #e3fafc;
  color: #0b7285;
  font-size: 0.9rem;
  white-space: nowrap;
}

.balance li {
  background: #fff0f6;
  color: #a61e4d;
}

.stats {
  margin: 8px 0 0;
  color: var(--muted);
  font-size: 0.85rem;
}`,
      js: `const range = document.getElementById('width');
const out = document.getElementById('width-out');

document.getElementById('notice').hidden = CSS.supports('flex-wrap', 'balance');

// 항목의 세로 위치로 줄을 나누어 줄 수와 줄별 항목 수를 셉니다.
function stats(list) {
  const rows = new Map();
  for (const item of list.children) {
    rows.set(item.offsetTop, (rows.get(item.offsetTop) || 0) + 1);
  }
  const counts = [...rows.values()];
  return counts.length + '줄 · 줄별 항목 수 ' + counts.join(' / ');
}

const lists = document.querySelectorAll('.tags');

range.addEventListener('input', () => {
  out.textContent = range.value + 'px';
  for (const list of lists) list.style.setProperty('--w', range.value + 'px');
});

// 목록의 크기가 바뀌면(슬라이더, 미리보기 창 크기) 통계를 다시 셉니다.
// 통계 문단은 목록 밖에 있으므로, 여기서 글자를 바꿔도 관찰 중인 목록의 크기는 바뀌지 않습니다.
const observer = new ResizeObserver((entries) => {
  for (const { target } of entries) target.nextElementSibling.textContent = stats(target);
});
for (const list of lists) observer.observe(list);`,
    },
  },
  {
    id: 'alpha-function',
    cat: 'layout',
    name: 'Color alpha() function',
    ko: 'alpha() 색상 함수',
    tagline: '색상 채널을 다시 쓰지 않고 기준 색의 투명도만 바꿉니다.',
    chrome: 152,
    detect: () => CSS.supports('color', 'alpha(from red / 50%)'),
    body: [
      '반투명한 색을 만들려면 그동안 색 채널 값을 변수에 따로 저장하거나, <code>color-mix()</code>를 쓰거나, <code>oklch(from var(--color) l c h / 0.5)</code> 같은 상대 색상 문법을 써야 했습니다. 상대 색상 문법도 동작하지만, 원하는 것은 "같은 색에 투명도만 다르게"일 뿐인데도 모든 채널 키워드(<code>l c h</code>, <code>r g b</code>)를 반복해서 적어야 하고, 색이 그 함수의 색 공간으로 변환됩니다.',
      'Chrome 152부터 사용할 수 있는 CSS Color 5의 <code>alpha()</code> 함수는 상대 알파 색상을 위한 전용 축약 문법입니다. 기준 색(<code>from &lt;color&gt;</code>)을 받아서 원래 색 공간과 색상 성분은 그대로 두고 알파 채널만 바꾼 색을 돌려줍니다.',
      '함수 안에는 고정된 <code>&lt;number&gt;</code>(<code>0</code>~<code>1</code>)나 <code>&lt;percentage&gt;</code>(<code>0%</code>~<code>100%</code>)를 넣을 수 있고, <code>calc()</code> 안에서 <code>alpha</code> 키워드를 사용해 기준 색에 이미 있는 투명도를 비율로 조절할 수도 있습니다.',
      '데모에서 기준 색을 고르고 틴트 불투명도를 바꿔 보세요. 카드 배경과 테두리, 10단계 불투명도 램프가 모두 <code>alpha()</code>로 만들어집니다. 아래에 표시되는 계산된 값을 보면 <code>oklch</code>나 <code>display-p3</code>로 지정한 기준 색이 같은 색 공간을 유지한다는 것을 확인할 수 있습니다.',
    ],
    syntax: [
      {
        lang: 'css',
        code: `:root {
 --brand: hotpink;
}

.card {
 /* 알파를 고정 값(숫자 또는 퍼센트)으로 지정합니다 */
 background-color: alpha(from var(--brand) / 50%);

 /* 또는 기준 색의 기존 알파에 비례해서 조절합니다 */
 border-color: alpha(from var(--brand) / calc(alpha * 0.25));
}`,
      },
    ],
    fallback:
      '지원하지 않는 브라우저에서는 <code>alpha()</code>를 사용한 선언 전체가 무효가 되어 무시됩니다. 바로 앞에 <code>color-mix()</code>나 상대 색상 문법(<code>oklch(from var(--brand) l c h / 50%)</code>)으로 같은 속성을 한 번 더 선언해 두면 대체 값으로 사용됩니다.',
    links: [
      { label: '원본 데모 (CodePen)', href: 'https://codepen.io/editor/web-dot-dev/pen/01a207f2-f1c3-70b8-a43e-a7c45e919c75/95000ab5182dd7632b0ed95fd56cba3c' },
      { label: 'MDN 문서', href: 'https://developer.mozilla.org/docs/Web/CSS/Reference/Values/color_value/alpha' },
      { label: '명세', href: 'https://drafts.csswg.org/css-color-5/#funcdef-alpha' },
      { label: 'CSS-Tricks 글', href: 'https://css-tricks.com/whats-important-13/#the-alpha-function' },
    ],
    demo: {
      html: `<main>
  <h1>alpha() 색상 함수</h1>
  <p class="notice" id="notice" hidden>
    이 브라우저는 alpha() 함수를 지원하지 않으므로 카드와 램프에 색이 표시되지 않습니다.
  </p>

  <div class="controls">
    <label>기준 색
      <select id="preset">
        <option value="hotpink">hotpink</option>
        <option value="oklch(0.62 0.19 150)">oklch(0.62 0.19 150)</option>
        <option value="color(display-p3 0.1 0.45 1)">color(display-p3 0.1 0.45 1)</option>
        <option value="rgb(255 120 0 / 60%)">rgb(255 120 0 / 60%)</option>
        <option value="custom">직접 고르기</option>
      </select>
    </label>
    <label>직접 고르기 <input type="color" id="picker" value="#7048e8"></label>
    <label>틴트 불투명도
      <input type="range" id="tint" min="0" max="100" value="18">
      <output id="tint-out">18%</output>
    </label>
  </div>

  <article class="card">
    <h2>새 기능 알림</h2>
    <p>배경은 <code>alpha(from var(--brand) / var(--tint))</code>,
       테두리는 <code>alpha(from var(--brand) / calc(alpha * 0.5))</code>입니다.</p>
    <span class="chip">기준 색 그대로</span>
  </article>

  <h2 class="ramp-title">불투명도 램프 (10% ~ 100%)</h2>
  <ol class="ramp" id="ramp"></ol>

  <dl class="computed">
    <dt>카드 배경의 계산된 값</dt>
    <dd><code id="bg-value"></code></dd>
    <dt>카드 테두리의 계산된 값</dt>
    <dd><code id="border-value"></code></dd>
  </dl>
</main>`,
      css: `:root {
  --ink: #1d2433;
  --muted: #667085;
  --line: #dfe3ea;
  --brand: hotpink;
  --tint: 18%;
  color: var(--ink);
  background: #f7f7fa;
}

main {
  max-width: 820px;
  margin: 0 auto;
  padding: 20px 16px 28px;
}

h1 {
  margin: 0 0 12px;
  font-size: 1.3rem;
}

.notice {
  padding: 10px 14px;
  border-radius: 10px;
  background: #fff4e5;
  color: #8a4b00;
}

.controls {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 10px 18px;
  margin-bottom: 16px;
  font-size: 0.9rem;
  font-weight: 600;
}

select,
input[type="color"] {
  font: inherit;
  font-weight: 400;
}

input[type="range"] {
  vertical-align: middle;
  accent-color: var(--brand);
}

/* 모든 색이 같은 기준 색에서 알파만 바꿔 만들어집니다. */
.card {
  padding: 16px 18px;
  border: 3px solid alpha(from var(--brand) / calc(alpha * 0.5));
  border-radius: 16px;
  background-color: alpha(from var(--brand) / var(--tint));
}

.card h2 {
  margin: 0 0 6px;
  font-size: 1.1rem;
}

.card p {
  margin: 0 0 10px;
  font-size: 0.9rem;
}

.card code {
  font-size: 0.8rem;
  word-break: break-all;
}

.chip {
  display: inline-block;
  padding: 4px 12px;
  border-radius: 999px;
  background: var(--brand);
  color: white;
  font-size: 0.8rem;
  font-weight: 700;
}

.ramp-title {
  margin: 20px 0 8px;
  font-size: 0.95rem;
}

/* 체크무늬 위에 올려서 투명도를 눈으로 확인합니다. */
.ramp {
  display: grid;
  grid-template-columns: repeat(10, 1fr);
  margin: 0;
  padding: 0;
  overflow: hidden;
  border: 1px solid var(--line);
  border-radius: 12px;
  list-style: none;
  background: repeating-conic-gradient(#e9ecef 0 25%, #fff 0 50%) 0 0 / 16px 16px;
}

.ramp li {
  display: grid;
  place-items: end center;
  min-block-size: 72px;
  padding-bottom: 6px;
  background: alpha(from var(--brand) / calc(var(--i) * 10%));
  font: 700 0.72rem ui-monospace, monospace;
}

.ramp span {
  padding: 1px 4px;
  border-radius: 4px;
  background: rgb(255 255 255 / 0.85);
}

.computed {
  display: grid;
  grid-template-columns: max-content 1fr;
  gap: 6px 12px;
  margin: 16px 0 0;
  font-size: 0.85rem;
}

.computed dt {
  color: var(--muted);
}

.computed dd {
  margin: 0;
  word-break: break-all;
}`,
      js: `const root = document.documentElement;
const preset = document.getElementById('preset');
const picker = document.getElementById('picker');
const tint = document.getElementById('tint');
const card = document.querySelector('.card');
const ramp = document.getElementById('ramp');

document.getElementById('notice').hidden = CSS.supports('color', 'alpha(from red / 50%)');

// 10단계 램프를 만듭니다. 색은 CSS의 alpha()가 --i 값으로 계산합니다.
for (let i = 1; i <= 10; i++) {
  const item = document.createElement('li');
  item.style.setProperty('--i', i);
  item.innerHTML = '<span>' + i * 10 + '%</span>';
  ramp.append(item);
}

function update() {
  const brand = preset.value === 'custom' ? picker.value : preset.value;
  root.style.setProperty('--brand', brand);
  root.style.setProperty('--tint', tint.value + '%');
  document.getElementById('tint-out').textContent = tint.value + '%';
  const style = getComputedStyle(card);
  document.getElementById('bg-value').textContent = style.backgroundColor;
  document.getElementById('border-value').textContent = style.borderTopColor;
}

preset.addEventListener('change', update);
picker.addEventListener('input', () => {
  preset.value = 'custom';
  update();
});
tint.addEventListener('input', update);
update();`,
    },
  },
  {
    id: 'responsive-iframes',
    cat: 'layout',
    sameOrigin: true,
    name: 'Responsively-sized iframes',
    ko: '내용에 맞춰 크기가 정해지는 iframe',
    tagline: '댓글 위젯이나 높이가 제각각인 소셜 미디어 임베드처럼 iframe으로 넣는 콘텐츠를 내용 크기에 맞게 자연스럽게 표시합니다.',
    chrome: null,
    detect: () => CSS.supports('frame-sizing', 'content-height'),
    body: [
      '기본적으로 <code>&lt;iframe&gt;</code>은 고정된 크기의 자체 뷰포트를 가지며, 포함된 문서의 실제 크기에 맞춰 자신의 크기를 바꾸지 않습니다. 그래서 스크롤바가 겹쳐 생기는 경우가 많았습니다. 지금까지는 포함된 문서의 크기를 JavaScript로 측정해서 <code>postMessage()</code>로 부모 페이지에 보내고, 부모가 <code>&lt;iframe&gt;</code>의 크기를 직접 바꿔야 했습니다. 이제는 포함하는 문서와 포함된 문서가 양쪽에서 동의하면 브라우저가 이 작업을 직접 처리합니다.',
      '포함하는 문서에서는 <code>&lt;iframe&gt;</code>에 <code>frame-sizing</code> CSS 속성을 지정해서 어느 방향의 크기를 내용에 맞출지 정합니다. 값은 <code>content-height</code>, <code>content-width</code>, 또는 논리 속성인 <code>content-block-size</code>, <code>content-inline-size</code>입니다.',
      '보안과 개인정보 보호를 위해, 포함된 문서도 로드 시점에 <code>&lt;head&gt;</code> 안에 <code>&lt;meta name="responsive-embedded-sizing"&gt;</code> 태그를 넣어서 자신의 레이아웃 크기를 공유하겠다고 명시해야 합니다. 출처가 다른 임베드라면 <code>allow-origins</code>로 크기를 정할 수 있는 부모 출처를 제한합니다. 무한 레이아웃 반복을 막기 위해 브라우저는 포함된 문서가 로드될 때 한 번만 크기를 정합니다. 나중에 댓글을 더 불러오는 등 내용의 크기가 바뀌면 포함된 문서에서 <code>window.requestResize()</code>를 호출해서 크기를 다시 계산하게 합니다.',
      '데모의 왼쪽 iframe은 <code>frame-sizing: content-height</code>를 사용하고, 오른쪽 iframe은 일반 iframe입니다. 두 iframe에 같은 댓글 위젯을 넣었습니다. 위젯 안의 <strong>댓글 더 보기</strong> 버튼을 누르면 댓글이 추가되고, 체크 상자가 켜져 있으면 <code>requestResize()</code>도 호출합니다. 체크를 끄고 누르면 왼쪽 iframe의 크기가 다시 계산되지 않는다는 것도 확인해 보세요. 이 데모의 위젯은 미리보기 안에 중첩된 srcdoc 문서라서 meta 태그에 <code>allow-origins=*</code>를 지정했습니다. Chrome 158에서 측정해 보니 이 값이 없으면 iframe 크기가 내용에 맞춰지지 않았습니다.',
    ],
    syntax: [
      {
        lang: 'css',
        code: `iframe.embed {
 width: 100%;
 frame-sizing: content-height;
}`,
      },
      {
        lang: 'html',
        code: `<!-- 포함된 문서의 head 안: 출처가 다른 부모가 크기를 정하도록 허용합니다 -->
<meta name="responsive-embedded-sizing" content="allow-origins=https://publisher.example">`,
      },
      { lang: 'js', code: `// 포함된 문서의 내용 크기가 바뀐 뒤 호출합니다.\nwindow.requestResize();` },
    ],
    fallback:
      '지원하지 않는 브라우저에서는 <code>frame-sizing</code>이 무시되어 iframe이 기본 크기(보통 300×150px)나 지정한 크기로 표시되고, 넘치는 내용은 iframe 안에서 스크롤됩니다. 이런 브라우저를 위해 기존처럼 포함된 문서가 <code>postMessage()</code>로 크기를 알리고 부모가 iframe 크기를 바꾸는 방식을 함께 준비할 수 있습니다. 포함된 문서에서는 <code>window.requestResize</code>가 있을 때만 호출하세요.',
    links: [
      { label: '원본 데모 (CodePen)', href: 'https://codepen.io/editor/web-dot-dev/pen/01a1f89b-1b27-7ffd-83a8-04fe86d4dc25/fefe12eabc7cf5971e06f442fdff0c27' },
      { label: '추가 데모 1', href: 'https://codepen.io/editor/bramus/pen/01a0621c-73e0-7dd0-aef8-1a820116c459' },
      { label: 'MDN 문서', href: 'https://developer.mozilla.org/docs/Web/CSS/Reference/Properties/frame-sizing' },
      { label: '명세', href: 'https://drafts.csswg.org/css-sizing-4/#responsive-iframes' },
      { label: 'Chrome 개발자 블로그', href: 'https://developer.chrome.com/blog/responsive-iframes' },
      { label: 'alfy.blog 글', href: 'https://alfy.blog/2026/10/09/iframe-that-finally-fit-their-content.html' },
    ],
    demo: {
      html: `<main>
  <h1>내용에 맞춰 크기가 정해지는 iframe</h1>
  <p class="notice" id="notice" hidden>
    이 브라우저는 frame-sizing을 지원하지 않으므로 두 iframe 모두 고정 크기로 표시됩니다.
  </p>

  <div class="compare">
    <section>
      <h2><code>frame-sizing: content-height</code></h2>
      <iframe class="embed responsive" title="댓글 위젯 (내용에 맞춤)"></iframe>
      <p class="size">높이: <output></output></p>
    </section>
    <section>
      <h2>일반 iframe</h2>
      <iframe class="embed" title="댓글 위젯 (고정 크기)"></iframe>
      <p class="size">높이: <output></output></p>
    </section>
  </div>
</main>

<!-- iframe 안에 들어갈 문서입니다. meta 태그가 맨 앞에 있어야 head 안에 들어갑니다. -->
<template id="embed-doc">
  <!-- 미리보기는 srcdoc 안의 srcdoc이라 부모의 출처를 미리 알 수 없으므로 * 를 사용합니다. -->
  <meta name="responsive-embedded-sizing" content="allow-origins=*">
  <style>
    body { margin: 0; padding: 12px; font: 14px/1.45 system-ui, sans-serif; color: #1d2433; }
    ul { margin: 0 0 10px; padding: 0; list-style: none; display: grid; gap: 8px; }
    li { padding: 8px 10px; border-radius: 10px; background: #f1f3f5; }
    b { display: block; font-size: 12px; color: #5c7cfa; }
    .bar { display: flex; flex-wrap: wrap; align-items: center; gap: 8px; font-size: 13px; }
    button { padding: 6px 12px; border: 0; border-radius: 999px; background: #4c6ef5; color: #fff; font: inherit; cursor: pointer; }
  </style>
  <ul id="comments">
    <li><b>민지</b>글 잘 읽었습니다!</li>
    <li><b>도윤</b>iframe 높이가 내용에 맞춰지니 스크롤바가 사라졌네요.</li>
  </ul>
  <div class="bar">
    <button type="button" id="more">댓글 더 보기</button>
    <label><input type="checkbox" id="resize" checked> requestResize() 호출</label>
  </div>
  <script>
    const names = ['서연', '하준', '지우', '예준', '수아'];
    let n = 0;
    document.getElementById('more').addEventListener('click', () => {
      for (let i = 0; i < 2; i++) {
        const item = document.createElement('li');
        item.innerHTML = '<b>' + names[n % names.length] + '</b>새 댓글 ' + (n + 1) + '번입니다.';
        document.getElementById('comments').append(item);
        n++;
      }
      // 로드 후에 내용이 바뀌었으므로 크기를 다시 계산해 달라고 요청합니다.
      if (document.getElementById('resize').checked && 'requestResize' in window) {
        window.requestResize();
      }
    });
  </script>
</template>`,
      css: `:root {
  --ink: #1d2433;
  --muted: #667085;
  --line: #dfe3ea;
  color: var(--ink);
  background: #f5f6fa;
}

main {
  max-width: 900px;
  margin: 0 auto;
  padding: 20px 16px 28px;
}

h1 {
  margin: 0 0 12px;
  font-size: 1.3rem;
}

h2 {
  margin: 0 0 8px;
  font-size: 0.9rem;
}

.notice {
  padding: 10px 14px;
  border-radius: 10px;
  background: #fff4e5;
  color: #8a4b00;
}

.compare {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(280px, 1fr));
  gap: 16px;
  align-items: start;
}

section {
  padding: 14px;
  border: 1px solid var(--line);
  border-radius: 14px;
  background: #fff;
}

iframe.embed {
  display: block;
  width: 100%;
  border: 2px solid #bac8ff;
  border-radius: 10px;
}

/* 포함된 문서의 내용 높이에 맞춥니다. */
iframe.responsive {
  frame-sizing: content-height;
}

.size {
  margin: 8px 0 0;
  color: var(--muted);
  font-size: 0.85rem;
}

.size output {
  color: var(--ink);
  font-weight: 700;
}`,
      js: `const source = document.getElementById('embed-doc').innerHTML;

document.getElementById('notice').hidden = CSS.supports('frame-sizing', 'content-height');

for (const frame of document.querySelectorAll('iframe.embed')) {
  frame.srcdoc = '<!DOCTYPE html><html lang="ko">' + source;
  // iframe의 실제 높이를 표시합니다.
  const output = frame.nextElementSibling.querySelector('output');
  new ResizeObserver(() => {
    output.textContent = Math.round(frame.getBoundingClientRect().height) + 'px';
  }).observe(frame);
}`,
    },
  },
  {
    id: 'margin-trim',
    cat: 'layout',
    name: 'CSS margin-trim',
    ko: 'CSS margin-trim 속성',
    tagline: '컨테이너 가장자리에 닿는 자식 요소의 바깥 여백을 잘라 냅니다.',
    chrome: 155,
    detect: () => CSS.supports('margin-trim', 'block'),
    body: [
      '카드나 글 본문 같은 컨테이너 안에서는 보통 자식 요소 사이에 여백을 두고 싶지만, 첫 번째 자식 앞이나 마지막 자식 뒤에는 여백이 필요하지 않습니다. 그 자리의 여백은 컨테이너의 안쪽 여백(<code>padding</code>)에 더해져서 불필요한 빈 공간을 만듭니다. 이제는 깨지기 쉬운 <code>:first-child</code>, <code>:last-child</code> 재정의 대신, 컨테이너에 <code>margin-trim</code>을 지정해서 바깥쪽 여백을 잘라 내라고 알려 줄 수 있습니다.',
      'Chrome 155부터 블록 컨테이너와 다단(multi-column) 컨테이너에서 사용할 수 있는 <code>margin-trim</code>은 <code>block-start</code>, <code>block-end</code>, <code>block</code>(양쪽 모두) 값을 받습니다. 지정하면 컨테이너 가장자리에 닿는 자식의 여백, 또는 상쇄(collapse)되어 가장자리에 닿은 자손의 여백을 없앱니다.',
      '데모에서 <code>none</code>, <code>block-start</code>, <code>block-end</code>, <code>block</code>을 바꿔 보세요. 빗금 영역이 카드의 <code>padding</code>이고, 그 안쪽의 흰 띠가 자식 요소의 여백입니다. 위쪽과 아래쪽 여백만 사라지고, 형제 요소 사이의 여백은 그대로 유지됩니다. 오른쪽 표시에는 실제로 측정한 여백 크기가 나옵니다.',
    ],
    syntax: [
      {
        lang: 'css',
        code: `.container {
 padding: 1.5rem;
 margin-trim: block;
}`,
      },
    ],
    fallback:
      '지원하지 않는 브라우저는 <code>margin-trim</code>을 무시하므로 바깥쪽 여백이 그대로 남습니다. 레이아웃이 깨지지는 않으므로 점진적 향상으로 사용할 수 있습니다. 여백을 꼭 없애야 한다면 <code>@supports not (margin-trim: block)</code> 안에서 <code>:first-child</code>와 <code>:last-child</code>의 여백을 0으로 지정하는 방법을 대체 수단으로 사용합니다.',
    links: [
      { label: '원본 데모 (CodePen)', href: 'https://codepen.io/editor/web-dot-dev/pen/01a20810-1480-7bcf-96db-62329bdbeff6/fff34cf19cf06ca1dced9b5d121823c9' },
      { label: 'MDN 문서', href: 'https://developer.mozilla.org/docs/Web/CSS/Reference/Properties/margin-trim' },
      { label: '명세', href: 'https://drafts.csswg.org/css-box-4/#margin-trim' },
      { label: 'WebKit 블로그', href: 'https://webkit.org/blog/16854/margin-trim/' },
      { label: 'matuzo.at 글', href: 'https://www.matuzo.at/blog/2023/100daysof-day96' },
      { label: 'wesbos.com 글', href: 'https://wesbos.com/tip/css-margin-trim' },
    ],
    demo: {
      html: `<main>
  <h1>margin-trim 비교</h1>
  <p class="notice" id="notice" hidden>
    이 브라우저는 margin-trim을 지원하지 않으므로 값을 바꿔도 여백이 그대로 남습니다.
  </p>

  <fieldset class="options" id="options">
    <legend><code>margin-trim</code> 값</legend>
    <label><input type="radio" name="trim" value="none"> none</label>
    <label><input type="radio" name="trim" value="block-start"> block-start</label>
    <label><input type="radio" name="trim" value="block-end"> block-end</label>
    <label><input type="radio" name="trim" value="block" checked> block</label>
  </fieldset>

  <div class="layout">
    <article class="card" id="card">
      <h2>오늘의 웹 소식</h2>
      <p>카드 안의 제목과 문단은 모두 위아래에 여백(margin)을 가지고 있습니다.</p>
      <p>margin-trim은 카드 가장자리에 닿는 여백만 잘라 내고, 형제 사이의 여백은 남겨 둡니다.</p>
    </article>

    <dl class="readout">
      <dt>적용된 값</dt>
      <dd><code id="value"></code></dd>
      <dt>첫 자식의 위쪽 여백</dt>
      <dd id="top"></dd>
      <dt>마지막 자식의 아래쪽 여백</dt>
      <dd id="bottom"></dd>
      <dt>문단 사이 여백</dt>
      <dd id="between"></dd>
    </dl>
  </div>
</main>`,
      css: `:root {
  --ink: #1d2433;
  --muted: #667085;
  --line: #dfe3ea;
  color: var(--ink);
  background: #f6f7f9;
}

main {
  max-width: 860px;
  margin: 0 auto;
  padding: 20px 16px 28px;
}

h1 {
  margin: 0 0 12px;
  font-size: 1.3rem;
}

.notice {
  padding: 10px 14px;
  border-radius: 10px;
  background: #fff4e5;
  color: #8a4b00;
}

.options {
  display: flex;
  flex-wrap: wrap;
  gap: 6px 16px;
  margin: 0 0 16px;
  padding: 8px 14px 10px;
  border: 1px solid var(--line);
  border-radius: 12px;
  background: #fff;
  font: 0.9rem ui-monospace, monospace;
}

legend {
  padding: 0 4px;
  color: var(--muted);
  font: 700 0.8rem system-ui, sans-serif;
}

.layout {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(260px, 1fr));
  gap: 16px;
  align-items: start;
}

/* 빗금은 padding 영역, 흰 부분은 content 영역(자식 여백 포함)입니다. */
.card {
  padding: 1.5rem;
  border: 2px solid #748ffc;
  border-radius: 16px;
  background:
    linear-gradient(#fff, #fff) content-box,
    repeating-linear-gradient(45deg, #dbe4ff 0 6px, #edf2ff 6px 12px) padding-box;
  margin-trim: block;
}

.card > * {
  margin-block: 1.25rem;
  padding: 8px 12px;
  border-radius: 8px;
  background: #fff3bf;
}

.card h2 {
  font-size: 1.1rem;
}

.card p {
  font-size: 0.92rem;
}

.readout {
  display: grid;
  grid-template-columns: 1fr auto;
  gap: 8px 12px;
  margin: 0;
  padding: 14px 16px;
  border: 1px solid var(--line);
  border-radius: 14px;
  background: #fff;
  font-size: 0.9rem;
}

.readout dt {
  color: var(--muted);
}

.readout dd {
  margin: 0;
  font-weight: 700;
  text-align: end;
}`,
      js: `const card = document.getElementById('card');
const options = document.getElementById('options');

document.getElementById('notice').hidden = CSS.supports('margin-trim', 'block');

// 카드 content 영역과 자식 사이의 실제 간격을 측정합니다.
function measure() {
  const style = getComputedStyle(card);
  const box = card.getBoundingClientRect();
  const contentTop = box.top + parseFloat(style.borderTopWidth) + parseFloat(style.paddingTop);
  const contentBottom = box.bottom - parseFloat(style.borderBottomWidth) - parseFloat(style.paddingBottom);
  const first = card.firstElementChild.getBoundingClientRect();
  const last = card.lastElementChild.getBoundingClientRect();
  const second = card.children[1].getBoundingClientRect();
  const px = (n) => Math.round(n) + 'px';
  document.getElementById('top').textContent = px(first.top - contentTop);
  document.getElementById('bottom').textContent = px(contentBottom - last.bottom);
  document.getElementById('between').textContent = px(second.top - first.bottom);
}

function apply() {
  const value = options.querySelector('input:checked').value;
  card.style.setProperty('margin-trim', value);
  document.getElementById('value').textContent = 'margin-trim: ' + value;
  measure();
}

options.addEventListener('change', apply);
apply();`,
    },
  },
]);
