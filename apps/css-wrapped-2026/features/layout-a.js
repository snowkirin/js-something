CSSW.add([
  {
    id: 'anchor-transforms',
    cat: 'layout',
    name: 'CSS Anchor Positioning with transforms',
    ko: 'transform을 인식하는 앵커 포지셔닝',
    tagline: '회전하거나 커지거나 움직이는 앵커에도 툴팁이 화면에 보이는 위치 그대로 붙어 다닙니다.',
    chrome: 144,
    detect: () => {
      try {
        return CSS.supports('named-feature(anchor-position-follows-transforms)');
      } catch {
        return false;
      }
    },
    body: [
      '앵커 포지셔닝(anchor positioning)은 툴팁이나 팝오버 같은 요소를 다른 요소(앵커) 옆에 붙여 두는 CSS 기능입니다. 그런데 처음 나온 앵커 포지셔닝은 앵커의 <strong>변환 전 레이아웃 상자</strong>를 기준으로 위치를 계산했습니다. 그래서 앵커나 그 조상 요소에 <code>transform</code>, <code>translate</code>, <code>scale</code>, <code>rotate</code>를 적용하면, 앵커는 화면에서 움직였는데도 툴팁은 원래 자리에 그대로 남아 있었습니다.',
      'Chrome 144부터 앵커 포지셔닝은 transform을 인식합니다. 이제 <code>position-area</code>, <code>anchor()</code>, <code>anchor-size()</code>는 화면에 실제로 그려진 앵커, 곧 변환이 적용된 앵커의 경계 상자를 기준으로 계산됩니다. 따라서 마우스를 올렸을 때 커지거나, 회전하거나, 페이지 안에서 이동하는 앵커에도 툴팁이 자연스럽게 붙어 다닙니다.',
      '이 동작 변화는 CSS에서 <code>@supports named-feature(anchor-position-follows-transforms)</code>로 감지할 수 있습니다. 데모 위쪽의 지원 여부 문구도 이 조건으로 바뀝니다.',
      '데모에서 슬라이더로 카드의 회전, 크기, 이동 값을 바꿔 보세요. 점선 상자는 변환 전 레이아웃 상자를 나타냅니다. 왼쪽은 예전 동작을 재현하려고 앵커 이름을 변환되지 않는 점선 상자에 지정했기 때문에 툴팁이 점선 상자 위에 머뭅니다. 오른쪽은 변환된 카드 자체가 앵커이므로 툴팁이 카드의 경계 상자를 따라 움직입니다.',
    ],
    syntax: [
      {
        lang: 'css',
        code: `.card {
  anchor-name: --card;
  /* 앵커에 transform을 적용해도 */
  transform: rotate(18deg) scale(1.25);
}

.tip {
  position: absolute;
  position-anchor: --card;
  /* 변환된 카드의 경계 상자 위쪽에 붙습니다 */
  position-area: top;
}`,
      },
      {
        lang: 'css',
        code: `@supports named-feature(anchor-position-follows-transforms) {
  /* transform을 인식하는 앵커 포지셔닝을 지원할 때만 적용됩니다 */
}`,
      },
    ],
    fallback:
      '앵커 포지셔닝은 지원하지만 이 변경 사항이 적용되지 않은 브라우저에서는, 툴팁이 예전처럼 앵커의 변환 전 위치에 붙습니다. 이 차이가 중요하다면 @supports named-feature(anchor-position-follows-transforms)로 감지하여, 지원하지 않는 브라우저에서는 앵커에 transform을 적용하지 않거나 툴팁 위치를 따로 조정하세요. 앵커 포지셔닝 자체를 지원하지 않는 브라우저는 @supports (anchor-name: --a)로 감지하여 일반적인 절대 위치로 대체합니다.',
    links: [
      { label: '원본 데모 (CodePen)', href: 'https://codepen.io/editor/web-dot-dev/pen/01a1f89a-b2b7-7660-9f47-0495c2ee4f8d/eab9a77394de154acda169a849e29edb' },
      { label: 'MDN 문서', href: 'https://developer.mozilla.org/docs/Web/CSS/Guides/Anchor_positioning/Using' },
      { label: '명세', href: 'https://drafts.csswg.org/css-anchor-1/#determining' },
      { label: 'bram.us 글', href: 'https://www.bram.us/2025/11/20/anchor-positioning-is-transform-aware-in-chrome-144/' },
    ],
    demo: {
      html: `<main class="wrap">
  <header>
    <h1>변환된 앵커를 따라가는 툴팁</h1>
    <p class="support">
      <span class="yes">이 브라우저는 transform을 인식하는 앵커 포지셔닝을 지원합니다.</span>
      <span class="no">이 브라우저는 transform을 인식하는 앵커 포지셔닝을 지원하지 않아서, 오른쪽 툴팁도 왼쪽처럼 변환 전 위치에 머뭅니다.</span>
    </p>
  </header>

  <section class="controls" aria-label="transform 조절">
    <label><code>rotate</code>
      <input id="rotate" type="range" min="-45" max="45" value="18">
      <output>18deg</output>
    </label>
    <label><code>scale</code>
      <input id="scale" type="range" min="0.6" max="1.6" step="0.05" value="1.25">
      <output>1.25</output>
    </label>
    <label><code>translate</code>
      <input id="move" type="range" min="-80" max="80" value="40">
      <output>40px</output>
    </label>
    <button id="reset" type="button">초기화</button>
  </section>

  <div class="stages">
    <figure class="stage old">
      <figcaption><strong>예전 동작</strong>변환 전 레이아웃 상자에 고정</figcaption>
      <div class="area">
        <div class="slot"><div class="card">앵커</div></div>
        <div class="tip">변환 전 위치를 가리킵니다</div>
      </div>
    </figure>

    <figure class="stage new">
      <figcaption><strong>Chrome 144 이후</strong>화면에 보이는 상자에 고정</figcaption>
      <div class="area">
        <div class="slot"><div class="card">앵커</div></div>
        <div class="tip">변환된 카드를 따라갑니다</div>
      </div>
    </figure>
  </div>
  <p class="legend">점선 상자는 transform이 적용되기 전의 레이아웃 상자입니다.</p>
</main>`,
      css: `:root {
  --ink: #1e293b;
  --muted: #64748b;
  --line: #e2e8f0;
}

body {
  background: #f8fafc;
  color: var(--ink);
  padding: 20px 16px 32px;
}

.wrap {
  max-width: 960px;
  margin: 0 auto;
  display: grid;
  gap: 16px;
}

h1 {
  font-size: 1.25rem;
  margin: 0;
}

.support {
  margin: 4px 0 0;
  font-size: 0.875rem;
}
.support .yes { display: none; color: #15803d; }
.support .no { color: #b45309; }

/* 원본 글에서 소개한 기능 감지 방법입니다 */
@supports named-feature(anchor-position-follows-transforms) {
  .support .yes { display: inline; }
  .support .no { display: none; }
}

.controls {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 10px 20px;
  background: #fff;
  border: 1px solid var(--line);
  border-radius: 12px;
  padding: 12px 16px;
}
.controls label {
  display: flex;
  align-items: center;
  gap: 8px;
  font-size: 0.875rem;
}
.controls input { width: 120px; accent-color: #6d28d9; }
.controls output {
  min-width: 3.5em;
  font-variant-numeric: tabular-nums;
  color: var(--muted);
}
.controls button {
  margin-left: auto;
  font: inherit;
  font-size: 0.875rem;
  padding: 6px 14px;
  border-radius: 999px;
  border: 1px solid var(--line);
  background: #f1f5f9;
  cursor: pointer;
}

.stages {
  --r: 18deg;
  --s: 1.25;
  --x: 40px;
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(min(100%, 300px), 1fr));
  gap: 16px;
}

.stage {
  margin: 0;
  background: #fff;
  border: 1px solid var(--line);
  border-radius: 16px;
  overflow: hidden;
}

figcaption {
  padding: 10px 14px;
  border-bottom: 1px solid var(--line);
  font-size: 0.875rem;
  color: var(--muted);
}
figcaption strong {
  color: var(--ink);
  margin-right: 8px;
}

.area {
  position: relative;
  height: 280px;
  display: grid;
  place-items: center;
  background-image: radial-gradient(#e2e8f0 1px, transparent 1px);
  background-size: 16px 16px;
}

.slot {
  width: 120px;
  height: 76px;
  border-radius: 14px;
  outline: 2px dashed #94a3b8;
}

.card {
  height: 100%;
  display: grid;
  place-items: center;
  border-radius: 14px;
  background: linear-gradient(135deg, #8b5cf6, #6366f1);
  color: #fff;
  font-weight: 600;
  box-shadow: 0 10px 24px rgb(79 70 229 / 0.3);
  transform: translateX(var(--x)) rotate(var(--r)) scale(var(--s));
}

/* 왼쪽: 변환되지 않는 점선 상자가 앵커이므로 예전 동작과 같습니다 */
.old .slot { anchor-name: --old; }
/* 오른쪽: 변환된 카드 자체가 앵커입니다 */
.new .card { anchor-name: --new; }

.tip {
  position: absolute;
  position-area: top;
  margin-bottom: 12px;
  padding: 6px 10px;
  border-radius: 8px;
  background: #0f172a;
  color: #fff;
  font-size: 0.8125rem;
  white-space: nowrap;
}
.tip::after {
  content: "";
  position: absolute;
  left: 50%;
  bottom: -5px;
  width: 10px;
  height: 10px;
  background: inherit;
  translate: -50% 0;
  rotate: 45deg;
}
.old .tip { position-anchor: --old; }
.new .tip { position-anchor: --new; background: #6d28d9; }

/* 앵커 포지셔닝 자체를 지원하지 않을 때 */
@supports not (anchor-name: --a) {
  .tip { top: 12px; left: 50%; translate: -50% 0; }
}

.legend {
  margin: 0;
  font-size: 0.8125rem;
  color: var(--muted);
}`,
      js: `const stages = document.querySelector('.stages');
const sliders = {
  rotate: { prop: '--r', unit: 'deg', initial: 18 },
  scale: { prop: '--s', unit: '', initial: 1.25 },
  move: { prop: '--x', unit: 'px', initial: 40 },
};

function update() {
  for (const [id, s] of Object.entries(sliders)) {
    const input = document.getElementById(id);
    const value = input.value + s.unit;
    stages.style.setProperty(s.prop, value);
    input.nextElementSibling.textContent = value;
  }
}

document.querySelector('.controls').addEventListener('input', update);
document.getElementById('reset').addEventListener('click', () => {
  for (const [id, s] of Object.entries(sliders)) document.getElementById(id).value = s.initial;
  update();
});
update();

console.log('anchor-position-follows-transforms 지원:', CSS.supports('named-feature(anchor-position-follows-transforms)'));`,
    },
  },

  {
    id: 'column-wrap',
    cat: 'layout',
    name: 'Column Wrapping for Multicol',
    ko: '다단 레이아웃의 단 줄바꿈',
    tagline: '다단 레이아웃에서 넘치는 단을 가로가 아니라 아래쪽의 새 줄로 넘겨, 페이지처럼 세로로 넘기며 읽게 합니다.',
    chrome: 145,
    detect: () => CSS.supports('column-wrap: wrap'),
    body: [
      'CSS 다단 레이아웃(multicol) Level 1에서는 다단 컨테이너의 높이를 제한하면, 넘치는 내용이 인라인 방향으로 이어지는 넘침 단(overflow column)으로 흘러가서 어쩔 수 없이 가로 스크롤이 생겼습니다. 반대로 높이를 제한하지 않으면 가로 스크롤은 없지만 단이 아주 길어져서, 독자는 다음 단을 읽으려고 아래로 내려갔다가 다시 위로 올라와야 했습니다.',
      'Chrome 145는 Multi-column Layout Level 2의 <code>column-height</code>와 <code>column-wrap</code>을 지원합니다. <code>column-height</code>는 컨테이너 자체의 높이와 상관없이, 한 줄을 이루는 단들의 높이(<code>auto</code> 또는 길이)를 정합니다. <code>column-wrap: wrap</code>은 넘치는 단을 블록 방향, 곧 아래쪽의 새 줄로 넘기고 줄 사이를 <code>row-gap</code>만큼 띄웁니다. <code>nowrap</code>은 예전처럼 가로로 넘치게 하며, 기본값 <code>auto</code>는 <code>column-height</code>에 길이가 지정되면 <code>wrap</code>으로, 그렇지 않으면 <code>nowrap</code>으로 계산됩니다.',
      '원본 예제는 <code>column-height: 95dvh</code>와 <code>row-gap: 5dvh</code>, 위아래 <code>padding-block: 2.5dvh</code>를 조합하여 한 줄과 그 주변 여백의 간격을 정확히 <code>100dvh</code>로 맞춥니다. 그리고 <code>::column</code> 의사 요소에 스크롤 스냅을 걸어서, JavaScript 없이도 하나로 이어진 기사를 화면 크기의 페이지로 나누어 세로로 넘기게 합니다. 이 데모는 미리보기 창 안에서 동작해야 하므로, <code>100dvh</code> 대신 기사 프레임의 높이(<code>--page</code>)에 같은 비율을 적용했습니다.',
      '기사 프레임 안에서 아래로 스크롤하면 한 페이지씩 딱 맞게 넘어갑니다. 줄 사이의 점선은 CSS Gap Decorations의 <code>row-rule</code>로 그린 페이지 경계입니다. 위쪽의 <code>column-wrap: wrap</code> 체크를 해제하면 넘치는 단이 가로로 흘러가는 예전 방식과 비교할 수 있습니다.',
    ],
    syntax: [
      {
        lang: 'css',
        code: `html {
  scroll-snap-type: y mandatory;
}

.pages {
  column-width: 14rem;
  column-height: 95dvh;
  column-wrap: wrap;
  column-fill: auto;
  column-gap: 1.75rem;
  row-gap: 5dvh;
  padding-block: 2.5dvh;
}

.pages::column {
  scroll-snap-align: center;
  scroll-snap-stop: always;
}`,
      },
    ],
    fallback:
      '지원하지 않는 브라우저는 column-height와 column-wrap을 안전하게 무시합니다. 그래서 column-height에 기대던 레이아웃은 가로 넘침이 없는, 세로로 스크롤되는 일반적인 한 줄짜리 다단 레이아웃으로 자연스럽게 대체됩니다. 단 줄바꿈을 지원할 때만 레이아웃이나 간격을 조정하고 싶다면 해당 규칙을 @supports (column-wrap: wrap)로 감싸세요. 데모도 페이지 크기 계산을 이 조건 안에 두었습니다.',
    links: [
      { label: '원본 데모 (CodePen)', href: 'https://codepen.io/editor/web-dot-dev/pen/01a1f89a-dda7-7b80-acc3-001903c3bd29/7c3bb83303a0b40e0d66f117bd68e022' },
      { label: '추가 데모 1', href: 'https://codepen.io/web-dot-dev/pen/YPWNKja' },
      { label: 'MDN 문서', href: 'https://developer.mozilla.org/docs/Web/CSS/Reference/Properties/column-wrap' },
      { label: '명세', href: 'https://drafts.csswg.org/css-multicol-2/' },
      { label: 'Chrome 개발자 블로그', href: 'https://developer.chrome.com/blog/multicol-wrapping' },
      { label: 'CSS-Tricks 글', href: 'https://css-tricks.com/css-multi-column-layout-wrapping-features/' },
    ],
    demo: {
      html: `<div class="app">
  <header class="bar">
    <div>
      <h1>세로로 넘기는 다단 기사</h1>
      <p class="hint">기사 안에서 아래로 스크롤하면 한 페이지씩 넘어갑니다.</p>
    </div>
    <div class="tools">
      <label class="switch">
        <input type="checkbox" id="wrap" checked>
        <code>column-wrap: wrap</code>
      </label>
      <span class="page" id="page" aria-live="polite">1 / 1 페이지</span>
    </div>
  </header>

  <p class="notice" id="notice" hidden>이 브라우저는 <code>column-wrap</code>을 지원하지 않아서, 기사가 일반적인 다단 레이아웃으로 세로 스크롤됩니다.</p>

  <div class="frame" id="frame" tabindex="0" aria-label="기사 스크롤 영역">
    <article class="pages" id="pages">
      <h2>천천히 읽는 법</h2>
      <p class="lead">화면으로 글을 읽는 시간이 늘면서 우리는 점점 더 빨리 훑어보게 되었습니다. 이 글은 긴 글을 끝까지 읽는 습관에 관한 짧은 메모입니다.</p>
      <p>종이 신문을 펼치면 눈은 자연스럽게 한 단의 위에서 아래로 내려갔다가, 옆 단의 맨 위로 다시 올라갑니다. 단의 폭이 좁으면 줄이 짧아지고, 줄이 짧으면 눈이 다음 줄의 시작을 쉽게 찾습니다. 그래서 오래전부터 신문과 잡지는 여러 단으로 글을 나누어 배치해 왔습니다.</p>
      <p>웹에서도 다단 레이아웃은 오래전부터 쓸 수 있었습니다. 하지만 화면의 높이는 종이처럼 정해져 있지 않습니다. 단이 화면보다 길어지면 독자는 한 단을 읽으려고 아래로 스크롤하고, 다음 단을 읽으려고 다시 위로 스크롤해야 했습니다. 이 불편 때문에 많은 사이트가 다단 레이아웃을 포기하고 한 줄로 길게 흐르는 본문을 선택했습니다.</p>
      <h3>한 화면이 한 페이지가 되면</h3>
      <p>단의 높이를 화면에 맞추고, 넘치는 단을 아래쪽의 새 줄로 보내면 이야기가 달라집니다. 독자는 한 화면 안에서 여러 단을 차례로 읽고, 아래로 한 번 스크롤하여 다음 페이지로 넘어갑니다. 위로 되돌아갈 필요가 없습니다.</p>
      <p>스크롤 스냅을 더하면 페이지가 화면에 딱 맞게 멈춥니다. 책장을 넘기는 감각과 비슷해서, 지금 어디까지 읽었는지 알기 쉽습니다. 이런 동작을 만드는 데 JavaScript는 한 줄도 필요하지 않습니다.</p>
      <p>천천히 읽는다는 것은 느리게 읽는다는 뜻이 아닙니다. 글의 흐름을 놓치지 않을 만큼의 속도로 읽는다는 뜻입니다. 문단이 끝날 때마다 잠시 멈추고, 방금 읽은 내용을 한 문장으로 정리해 보세요. 그러면 다음 문단을 읽을 때 앞의 내용이 자연스럽게 이어집니다.</p>
      <h3>읽기 좋은 단의 조건</h3>
      <p>한 줄에 들어가는 글자 수가 너무 많으면 눈이 다음 줄을 찾느라 지치고, 너무 적으면 줄바꿈이 잦아져 리듬이 끊깁니다. 한글 본문이라면 한 줄에 서른 자에서 마흔 자 정도가 편안하게 느껴집니다. 단의 폭을 글자 크기에 맞춰 <code>rem</code> 단위로 정하면 이 비율을 유지하기 쉽습니다.</p>
      <p>단 사이의 간격도 중요합니다. 간격이 좁으면 옆 단의 글자가 시야에 끼어들고, 너무 넓으면 두 단이 하나의 글처럼 보이지 않습니다. 단 사이에 가는 선을 그으면 간격을 크게 벌리지 않고도 단을 분명하게 구분할 수 있습니다.</p>
      <p>페이지 사이의 경계도 눈에 보여야 합니다. 줄과 줄 사이에 여백을 두고 점선을 그어 두면, 독자는 한 페이지가 어디서 끝나고 다음 페이지가 어디서 시작하는지 바로 알 수 있습니다.</p>
      <h3>여백이 하는 일</h3>
      <p>여백은 비어 있는 공간이 아니라 읽기를 돕는 장치입니다. 문단 사이의 여백은 생각을 정리할 틈을 주고, 페이지 위아래의 여백은 지금 읽는 페이지가 화면 한가운데에 놓여 있다는 안정감을 줍니다.</p>
      <p>이 기사에서는 단의 높이를 프레임 높이의 95%로, 줄 사이 간격을 5%로, 위아래 안쪽 여백을 각각 2.5%로 정했습니다. 세 값을 더하면 정확히 프레임 하나의 높이가 되므로, 스크롤 스냅이 페이지를 늘 같은 자리에 멈춰 세울 수 있습니다.</p>
      <p>프레임의 높이를 바꾸면 페이지의 높이도 함께 바뀝니다. CSS 패널에서 <code>--page</code> 값을 고쳐 보면, 단의 높이와 줄 간격이 같은 비율을 유지하면서 페이지 수가 달라지는 것을 확인할 수 있습니다.</p>
      <p>모바일처럼 폭이 좁은 화면에서는 한 줄에 단이 하나만 들어갑니다. 그래도 넘치는 내용은 아래쪽의 새 페이지로 넘어가므로, 독자는 같은 방식으로 한 페이지씩 읽어 내려갈 수 있습니다.</p>
      <h3>끝까지 읽은 사람에게</h3>
      <p>이 문단까지 왔다면 여러 번 페이지를 넘겼을 것입니다. 스크롤을 조금만 움직여도 페이지가 제자리에 멈추었는지, 단을 읽는 동안 위로 되돌아갈 필요가 있었는지 떠올려 보세요.</p>
      <p>이제 위쪽의 체크 상자를 해제해 보세요. 같은 기사가 예전 방식대로 가로로 넘쳐 흐르고, 가로 스크롤 막대가 나타납니다. 두 방식을 오가며 비교하면 단 줄바꿈이 해결하는 문제가 무엇인지 분명하게 보입니다.</p>
    </article>
  </div>
</div>`,
      css: `body {
  background: #f5f3ef;
  color: #2b2925;
  padding: 16px;
}

.app {
  max-width: 1000px;
  margin: 0 auto;
}

.bar {
  display: flex;
  flex-wrap: wrap;
  align-items: end;
  justify-content: space-between;
  gap: 8px 16px;
  margin-bottom: 12px;
}
h1 { font-size: 1.2rem; margin: 0; }
.hint { margin: 2px 0 0; font-size: 0.8125rem; color: #7a746a; }

.tools {
  display: flex;
  align-items: center;
  gap: 12px;
  font-size: 0.8125rem;
}
.switch { display: flex; align-items: center; gap: 6px; cursor: pointer; }
.switch input { accent-color: #b45309; }
.page {
  padding: 4px 10px;
  border-radius: 999px;
  background: #2b2925;
  color: #fff;
  font-variant-numeric: tabular-nums;
}

.notice {
  margin: 0 0 12px;
  padding: 10px 14px;
  border-radius: 10px;
  background: #fef3c7;
  font-size: 0.875rem;
}

/* 기사 프레임 하나가 한 페이지 높이입니다 */
.frame {
  --page: clamp(16rem, calc(100dvh - 8.5rem), 30rem);
  height: var(--page);
  overflow: auto;
  overscroll-behavior: contain;
  scroll-snap-type: y mandatory;
  background: #fffdf9;
  border-radius: 16px;
  box-shadow: 0 0 0 1px #e7e1d6, 0 12px 30px rgb(60 50 30 / 0.08);
}

.pages {
  column-width: 14rem;
  column-gap: 1.75rem;
  column-rule: 1px solid #efe9df;
  padding-inline: 1.5rem;
  line-height: 1.7;
  font-size: 0.9375rem;
}

/* 단 줄바꿈을 지원할 때만 페이지 크기를 맞춥니다 */
@supports (column-wrap: wrap) {
  .pages {
    column-height: calc(var(--page) * 0.95);
    column-wrap: wrap;
    column-fill: auto;
    row-gap: calc(var(--page) * 0.05);
    padding-block: calc(var(--page) * 0.025);
    row-rule: 1px dashed #d6cbb8;
  }

  .pages::column {
    scroll-snap-align: center;
    scroll-snap-stop: always;
  }

  .pages.nowrap {
    column-wrap: nowrap;
  }
}

.pages h2 { font-size: 1.5rem; line-height: 1.25; margin: 0 0 0.5rem; }
.pages h3 { font-size: 1rem; margin: 1rem 0 0.25rem; break-after: avoid; }
.pages p { margin: 0 0 0.75rem; }
.pages .lead { color: #7a5b2e; font-weight: 600; }
.pages code { font-size: 0.85em; background: #f3eee5; padding: 0 4px; border-radius: 4px; }`,
      js: `const frame = document.getElementById('frame');
const pages = document.getElementById('pages');
const label = document.getElementById('page');
const wrap = document.getElementById('wrap');

if (!CSS.supports('column-wrap: wrap')) {
  document.getElementById('notice').hidden = false;
  wrap.disabled = true;
}

let last = 0;
function updatePage() {
  if (pages.classList.contains('nowrap')) {
    label.textContent = '가로 넘침 모드';
    return;
  }
  const total = Math.max(1, Math.round(frame.scrollHeight / frame.clientHeight));
  const current = Math.min(total, Math.round(frame.scrollTop / frame.clientHeight) + 1);
  label.textContent = current + ' / ' + total + ' 페이지';
  if (current !== last) {
    last = current;
    console.log('현재 페이지:', current);
  }
}

wrap.addEventListener('change', () => {
  pages.classList.toggle('nowrap', !wrap.checked);
  frame.scrollTo({ top: 0, left: 0 });
  last = 0;
  updatePage();
});

frame.addEventListener('scroll', updatePage, { passive: true });
addEventListener('resize', updatePage);
updatePage();`,
    },
  },

  {
    id: 'text-scale-meta',
    cat: 'layout',
    name: '<meta name="text-scale">',
    ko: 'meta text-scale 태그',
    tagline: '운영체제에서 사용자가 설정한 글자 크기를 웹 페이지의 기준 글자 크기로 사용하겠다고 선언합니다.',
    chrome: 146,
    detect: () => {
      try {
        const probe = document.createElement('div');
        probe.style.width = 'calc(100px * env(preferred-text-scale, 0))';
        document.documentElement.append(probe);
        const ok = parseFloat(getComputedStyle(probe).width) > 0;
        probe.remove();
        return ok;
      } catch {
        return false;
      }
    },
    body: [
      '최근 자료에 따르면 Android와 iOS 사용자의 30% 이상이 운영체제의 접근성 설정에서 기본 글자 크기를 바꿔 두었습니다. 하지만 모바일 브라우저는 고정 픽셀로 만든 오래된 레이아웃이 깨지는 것을 막으려고, 지금까지 이런 시스템 수준의 글자 크기 설정을 웹에 적용하지 않았습니다.',
      'Chrome 146부터 사용할 수 있는 <code>&lt;meta name="text-scale" content="scale"&gt;</code>를 넣으면, 이 사이트가 커진 글자 크기를 감당할 수 있다고 브라우저에 알릴 수 있습니다. <code>&lt;meta name="viewport"&gt;</code>로 모바일 뷰포트 크기를 쓰겠다고 선언하는 방식과 비슷합니다. 이 태그를 적용하면 루트 <code>&lt;html&gt;</code> 요소의 초기 <code>font-size</code>가 운영체제의 글자 크기 설정으로 정해지고, 예전 모바일 텍스트 자동 크기 조정(text autosizing) 휴리스틱은 꺼집니다.',
      '따라서 <code>:root</code>에 고정 픽셀 <code>font-size</code>를 지정하면 안 됩니다. 대신 <code>rem</code>과 <code>em</code> 같은 글꼴 기준 단위로 크기를 정하면, <code>@media</code> 쿼리 안의 값까지 포함하여 모든 길이가 확대된 기준 글자 크기에 맞춰 자동으로 계산됩니다.',
      '데모 위쪽의 어두운 막대는 OS 글자 크기 설정을 흉내 냅니다. 배율을 올리면 <code>rem</code>으로 만든 제목, 본문, 버튼, 여백이 함께 커지고, 공간이 부족해지면 <code>rem</code> 기준 컨테이너 쿼리가 2단 레이아웃을 1단으로 바꿉니다. 맨 아래의 <code>16px</code> 고정 상자만 크기가 그대로인 점을 비교해 보세요.',
    ],
    syntax: [
      { lang: 'html', code: '<meta name="text-scale" content="scale">' },
      {
        lang: 'css',
        code: `:root {
  /* 여기에는 font-size를 지정하지 않습니다! */
}

h1 {
  font-size: 1.85rem;
}`,
      },
    ],
    simulated:
      '<code>&lt;meta name="text-scale"&gt;</code>는 최상위 문서에서 운영체제의 글자 크기 설정을 읽습니다. 미리보기 iframe에서는 이 설정을 바꿀 수 없으므로, 데모는 슬라이더로 루트 요소의 font-size를 직접 바꾸어 브라우저가 대신 해 줄 일을 흉내 냅니다. 실제 사이트에서는 루트 font-size를 지정하지 말고 meta 태그만 넣으세요. 실제 동작을 확인하려면 meta 태그를 넣은 페이지를 Chrome에서 열고, DevTools의 Rendering 탭에 있는 Emulate OS text scale 드롭다운에서 배율을 고르세요. 선택한 배율에 맞춰 페이지의 글자 크기가 바뀝니다.',
    fallback:
      '지원하지 않는 브라우저에서는 이 태그가 아무 효과를 내지 않으므로, 페이지가 브라우저의 기본 글자 크기(보통 16px)로 표시됩니다. 사용자는 여전히 브라우저의 페이지 확대나 손가락으로 확대하는 기능을 사용할 수 있습니다. 따라서 rem과 em으로 크기를 정해 두기만 하면 따로 대체 코드를 준비하지 않아도 됩니다.',
    links: [
      { label: 'MDN 문서', href: 'https://developer.mozilla.org/docs/Web/HTML/Reference/Elements/meta/name/text-scale' },
      { label: '명세', href: 'https://drafts.csswg.org/css-fonts-5/#text-scale-meta' },
      { label: 'joshtumath.uk 글', href: 'https://www.joshtumath.uk/posts/2026-01-27-try-text-scaling-support-in-chrome-canary/' },
    ],
    demo: {
      html: `<!-- 실제 사이트에서는 문서의 head 요소 안에 다음 태그를 넣습니다.
     <meta name="text-scale" content="scale">
     미리보기 iframe은 OS 글자 크기 설정을 받을 수 없으므로, 아래 막대로 그 효과를 흉내 냅니다. -->
<div class="os" role="group" aria-label="OS 글자 크기 시뮬레이션">
  <div class="os-title"><strong>OS 글자 크기</strong><span class="tag">시뮬레이션</span></div>
  <div class="os-row">
    <input type="range" id="scale" min="85" max="200" step="5" value="100" aria-label="글자 크기 배율">
    <output id="scaleOut">100%</output>
  </div>
  <div class="presets">
    <button type="button" data-v="100">기본</button>
    <button type="button" data-v="130">크게</button>
    <button type="button" data-v="200">아주 크게</button>
  </div>
  <p class="os-note">1rem = <b id="remPx">16px</b> · 레이아웃 <b id="cols">2단</b></p>
</div>

<p class="notice" id="notice" hidden>이 브라우저는 <code>&lt;meta name="text-scale"&gt;</code>를 지원하지 않는 것으로 보입니다. 아래 시뮬레이션은 그대로 동작합니다.</p>

<main class="page">
  <div class="layout" id="layout">
    <article class="story">
      <p class="kicker">접근성</p>
      <h1>글자 크기 설정을 존중하는 웹</h1>
      <p>많은 사람이 휴대폰의 접근성 설정에서 글자를 크게 키워 둡니다. 이 페이지는 모든 크기를 <code>rem</code>으로 정했기 때문에, 루트 글자 크기가 바뀌면 제목과 본문, 버튼, 여백이 같은 비율로 함께 커집니다.</p>
      <p>배율을 높여 보세요. 공간이 부족해지면 오른쪽 상자가 본문 아래로 내려갑니다. 이 기준점도 <code>rem</code>으로 정했기 때문입니다.</p>
      <a class="btn" href="#">계속 읽기</a>
    </article>
    <aside class="side">
      <h2>이 페이지의 규칙</h2>
      <ul>
        <li><code>:root</code>에 <code>font-size</code>를 쓰지 않습니다.</li>
        <li>글자와 여백은 <code>rem</code>, <code>em</code>으로 정합니다.</li>
        <li>레이아웃 기준점도 <code>rem</code>으로 정합니다.</li>
      </ul>
    </aside>
  </div>

  <section class="compare">
    <div class="box rem"><code>font-size: 1rem</code><span>배율을 따라 커집니다.</span></div>
    <div class="box px"><code>font-size: 16px</code><span>고정된 크기를 유지합니다.</span></div>
  </section>
</main>`,
      css: `/* 기본 스타일의 고정 글자 크기 대신 루트 크기를 그대로 물려받습니다 */
body {
  font-size: 1rem;
  background: #eef2f6;
  color: #14213d;
  padding: 16px 16px 28px;
}

/* OS 설정 패널은 일부러 px로 만들어 크기가 변하지 않게 했습니다 */
.os {
  max-width: 980px;
  margin: 0 auto 16px;
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 10px 18px;
  padding: 12px 16px;
  border-radius: 14px;
  background: #0f172a;
  color: #e2e8f0;
  font-size: 14px;
}
.os-title { display: flex; align-items: center; gap: 8px; }
.tag {
  font-size: 11px;
  padding: 2px 8px;
  border-radius: 999px;
  background: #334155;
  color: #cbd5e1;
}
.os-row { display: flex; align-items: center; gap: 8px; }
.os-row input { width: 160px; accent-color: #60a5fa; }
.os-row output { min-width: 44px; font-variant-numeric: tabular-nums; }
.presets { display: flex; gap: 6px; }
.presets button {
  font: inherit;
  font-size: 13px;
  padding: 4px 10px;
  border-radius: 999px;
  border: 1px solid #475569;
  background: transparent;
  color: inherit;
  cursor: pointer;
}
.presets button[aria-pressed="true"] { background: #60a5fa; border-color: #60a5fa; color: #0f172a; }
.os-note { margin: 0; font-size: 12px; color: #94a3b8; }
.os-note b { color: #f8fafc; font-weight: 600; }

.notice {
  max-width: 980px;
  margin: 0 auto 16px;
  padding: 10px 14px;
  border-radius: 10px;
  background: #fef3c7;
  font-size: 14px;
}

/* 여기부터는 모두 rem과 em으로 크기를 정합니다 */
.page {
  max-width: 980px;
  margin: 0 auto;
  container-type: inline-size;
}

.layout {
  display: grid;
  gap: 1.25rem;
}

/* 기준점도 rem이라서 글자가 커지면 더 일찍 1단으로 바뀝니다 */
@container (width > 42rem) {
  .layout { grid-template-columns: minmax(0, 1fr) 15rem; }
}

.story, .side, .box {
  background: #fff;
  border-radius: 1rem;
  box-shadow: 0 1px 2px rgb(15 23 42 / 0.06);
}

.story { padding: 1.5rem; }
.kicker {
  margin: 0 0 0.5rem;
  font-size: 0.8125rem;
  font-weight: 700;
  letter-spacing: 0.04em;
  color: #2563eb;
}
.story h1 { font-size: 1.85rem; line-height: 1.2; margin: 0 0 0.75rem; }
.story p { margin: 0 0 1rem; line-height: 1.6; }
.btn {
  display: inline-block;
  padding: 0.6rem 1.1rem;
  border-radius: 0.6rem;
  background: #2563eb;
  color: #fff;
  font-weight: 600;
  text-decoration: none;
}

.side { padding: 1.25rem; }
.side h2 { font-size: 1.125rem; margin: 0 0 0.5rem; }
.side ul { margin: 0; padding-left: 1.1rem; line-height: 1.6; }
.side li + li { margin-top: 0.4rem; }

code { font-size: 0.85em; background: #eef2ff; padding: 0 0.3em; border-radius: 0.3em; }

.compare {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(min(100%, 14rem), 1fr));
  gap: 1rem;
  margin-top: 1.25rem;
}
.box { padding: 1rem; display: grid; justify-items: start; gap: 0.25rem; border: 1px solid #dbe2ea; }
.box.rem { font-size: 1rem; }
.box.px { font-size: 16px; background: #f8fafc; }`,
      js: `const root = document.documentElement;
const slider = document.getElementById('scale');
const out = document.getElementById('scaleOut');
const remPx = document.getElementById('remPx');
const cols = document.getElementById('cols');
const layout = document.getElementById('layout');
const presets = document.querySelectorAll('.presets button');

// meta text-scale을 지원하는 브라우저는 env(preferred-text-scale)도 제공합니다.
const probe = document.createElement('div');
probe.style.width = 'calc(100px * env(preferred-text-scale, 0))';
document.body.append(probe);
if (!(parseFloat(getComputedStyle(probe).width) > 0)) document.getElementById('notice').hidden = false;
probe.remove();

function apply(percent) {
  // 시뮬레이션 전용입니다. 실제 사이트에서는 이 줄을 쓰지 않습니다.
  // meta 태그가 있으면 브라우저가 OS 설정에 맞춰 루트 글자 크기를 정합니다.
  root.style.fontSize = percent + '%';

  slider.value = percent;
  out.textContent = percent + '%';
  const px = parseFloat(getComputedStyle(root).fontSize);
  remPx.textContent = px + 'px';
  const count = getComputedStyle(layout).gridTemplateColumns.split(' ').length;
  cols.textContent = count + '단';
  for (const b of presets) b.setAttribute('aria-pressed', String(Number(b.dataset.v) === Number(percent)));
  console.log('배율 ' + percent + '% → 1rem = ' + px + 'px, 레이아웃 ' + count + '단');
}

slider.addEventListener('input', () => apply(Number(slider.value)));
for (const b of presets) b.addEventListener('click', () => apply(Number(b.dataset.v)));
addEventListener('resize', () => apply(Number(slider.value)));
apply(100);`,
    },
  },

  {
    id: 'border-shape',
    cat: 'layout',
    name: 'CSS border-shape',
    ko: 'CSS border-shape 속성',
    tagline: '요소를 잘라내는 대신 테두리의 모양 자체를 바꿔서, 테두리와 그림자가 새 윤곽을 그대로 따라가게 합니다.',
    chrome: null,
    detect: () => CSS.supports('border-shape: circle()'),
    body: [
      '말풍선, 쉐브론(chevron), 물결 모양 카드, 별 모양처럼 사각형이 아닌 요소를 만들려면 지금까지는 <code>clip-path</code>나 <code>mask</code>를 사용해야 했습니다. 하지만 이 속성들은 요소를 가릴 뿐이어서, 지정해 둔 <code>border</code>와 <code>box-shadow</code>까지 함께 잘라 냅니다. <code>corner-shape</code>로 모서리 모양은 바꿀 수 있지만, 여전히 모서리가 네 개인 사각형이라는 한계가 남습니다.',
      '<code>border-shape</code>는 요소를 가리는 대신 테두리의 실제 기하 형태를 다시 정의합니다. 원문은 테두리 경로 자체가 바뀌기 때문에 <code>border-width</code>, <code>border-color</code>, 그리고 <code>solid</code>, <code>dashed</code>, <code>dotted</code>, <code>double</code> 같은 <code>border-style</code> 값이 그대로 적용된다고 설명합니다. 다만 이 데모를 확인한 Chrome 158에서는 <code>dashed</code>와 <code>dotted</code>를 지정해도 <code>border-shape</code> 테두리가 아직 실선으로 그려졌기 때문에, 데모는 실선 테두리만 사용합니다. <code>background</code>, <code>outline</code>, <code>box-shadow</code>도 새 윤곽을 따라가고, <code>overflow: hidden</code>은 안쪽 콘텐츠를 같은 모양으로 잘라 냅니다.',
      '값으로는 <code>circle()</code>, <code>ellipse()</code>, <code>inset()</code>, <code>polygon()</code>, <code>path()</code>, 그리고 특히 <code>shape()</code> 같은 <code>&lt;basic-shape&gt;</code> 함수를 사용합니다. 도형을 하나만 지정하면 브라우저가 그 경로의 중심을 따라 테두리를 그립니다. 도형을 두 개 지정하면 각각 바깥 경계와 안쪽 경계가 되고(기본값은 <code>border-box</code>와 <code>padding-box</code>), 브라우저는 두 도형 사이의 영역을 채웁니다. 그래서 두께가 변하는 테두리나 안쪽이 뚫린 모양도 만들 수 있습니다.',
      '데모 첫 줄에서 <code>clip-path</code>로 자른 쉐브론과 <code>border-shape</code>로 그린 쉐브론을 비교해 보세요. 오른쪽 끝의 테두리와 그림자가 어떻게 다른지 보입니다. 그 아래 단계 내비게이션에서는 테두리 색상과 두께를 바꾸고 단계를 클릭할 수 있으며, 마지막 줄은 도형 두 개 사이를 채워 만든 컷아웃입니다.',
    ],
    syntax: [
      {
        lang: 'css',
        code: `/* 도형 하나: 경로를 따라 테두리를 그립니다 */
.chevron {
  border: 3px dashed rebeccapurple;
  border-shape: shape(
    from top left,
    hline to calc(100% - 1.5rem),
    line to right center,
    line to calc(100% - 1.5rem) bottom,
    hline to left,
    close
  );
}`,
      },
      {
        lang: 'css',
        code: `/* 도형 둘: 바깥 도형과 안쪽 도형 사이를 채웁니다 */
.heart {
  aspect-ratio: 1;
  border-shape: circle() shape(from 50% 100%,line to 90% 59%,arc to 50% 18% of 1%,arc to 10% 59% of 1%, close);
  border: 20px solid #f71c2d;
}`,
      },
    ],
    fallback:
      'border-shape를 지원하지 않는 브라우저에서는 이 속성이 무시되어, 요소가 일반적인 사각형 테두리로 표시됩니다. @supports (border-shape: circle())로 지원 여부를 감지하여, 지원하지 않는 브라우저에서 보여 줄 스타일을 따로 준비하세요.',
    links: [
      { label: '원본 데모 (CodePen)', href: 'https://codepen.io/editor/web-dot-dev/pen/01a1f89a-c8d7-7fde-8437-81b786bb21ea/afd6ec65d16cfc416b8c5dfd4788efae' },
      { label: '추가 데모 1', href: 'https://codepen.io/editor/web-dot-dev/pen/01a231ba-25a1-77a8-8cbe-78b6d0f34544/db56ba6ee78c5760d77aab243c41df50' },
      { label: '추가 데모 2', href: 'https://codepen.io/t_afif/pen/GgNyddj' },
      { label: '추가 데모 3', href: 'https://codepen.io/t_afif/pen/LEbezMj' },
      { label: 'MDN 문서', href: 'https://developer.mozilla.org/docs/Web/CSS/Reference/Properties/border-shape' },
      { label: '명세', href: 'https://drafts.csswg.org/css-borders-4/#border-shape' },
      { label: 'una.im 글', href: 'https://una.im/border-shape' },
      { label: 'CSS-Tricks 글', href: 'https://css-tricks.com/get-ready-for-the-powerful-css-border-shape-property/' },
    ],
    demo: {
      html: `<main>
  <p class="notice" id="notice" hidden>이 브라우저는 <code>border-shape</code>를 지원하지 않아서 아래 요소가 모두 사각형으로 보입니다.</p>

  <section>
    <h2>clip-path와 border-shape 비교</h2>
    <div class="compare">
      <div class="sample">
        <span class="chev clipped">다음 단계</span>
        <p><code>clip-path</code>: 오른쪽 테두리와 그림자가 잘려 나갑니다.</p>
      </div>
      <div class="sample">
        <span class="chev shaped">다음 단계</span>
        <p><code>border-shape</code>: 테두리와 그림자가 모양을 따라갑니다.</p>
      </div>
    </div>
  </section>

  <section>
    <h2>쉐브론 단계 내비게이션</h2>
    <div class="controls">
      <label><code>border-color</code>
        <select id="color">
          <option value="rebeccapurple">rebeccapurple</option>
          <option value="#0f766e">#0f766e</option>
          <option value="#c2410c">#c2410c</option>
          <option value="#1d4ed8">#1d4ed8</option>
        </select>
      </label>
      <label><code>border-width</code>
        <input id="width" type="range" min="1" max="8" value="3">
        <output id="widthOut">3px</output>
      </label>
    </div>
    <nav aria-label="주문 단계">
      <ol class="steps" id="steps">
        <li><button type="button" aria-current="step">장바구니</button></li>
        <li><button type="button">배송 정보</button></li>
        <li><button type="button">결제</button></li>
        <li><button type="button">완료</button></li>
      </ol>
    </nav>
  </section>

  <section>
    <h2>도형 두 개로 만든 컷아웃</h2>
    <div class="cutouts">
      <figure>
        <div class="heart"></div>
        <figcaption><code>circle()</code> 안쪽을 하트 모양으로 비웠습니다.</figcaption>
      </figure>
      <figure>
        <div class="crescent"></div>
        <figcaption>안쪽 도형을 옮겨 두께가 변하는 테두리를 만들었습니다.</figcaption>
      </figure>
    </div>
  </section>
</main>`,
      css: `body {
  background: #faf8fd;
  color: #221d33;
  padding: 20px 16px 32px;
}

main {
  max-width: 900px;
  margin: 0 auto;
  display: grid;
  gap: 18px;
}

section {
  background: #fff;
  border: 1px solid #ebe5f4;
  border-radius: 16px;
  padding: 16px 18px 20px;
}

h2 {
  margin: 0 0 14px;
  font-size: 0.95rem;
  color: #4b4364;
}

code { font-size: 0.85em; color: #5b21b6; }

.notice {
  margin: 0;
  padding: 10px 14px;
  border-radius: 10px;
  background: #fef3c7;
  font-size: 0.875rem;
}

/* 1. 비교 */
.compare {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(min(100%, 240px), 1fr));
  gap: 20px;
}
.sample { display: grid; gap: 10px; justify-items: start; }
.sample p { margin: 0; font-size: 0.8125rem; color: #6b6382; }

.chev {
  padding: 0.8rem 2.6rem 0.8rem 1.2rem;
  border: 3px solid rebeccapurple;
  background: #f3edfb;
  color: rebeccapurple;
  font-weight: 700;
  box-shadow: 0 6px 14px rgb(76 29 149 / 0.25);
}
.clipped {
  clip-path: polygon(0 0, calc(100% - 1.5rem) 0, 100% 50%, calc(100% - 1.5rem) 100%, 0 100%);
}
.shaped {
  border-shape: shape(
    from top left,
    hline to calc(100% - 1.5rem),
    line to right center,
    line to calc(100% - 1.5rem) bottom,
    hline to left,
    close
  );
}

/* 2. 단계 내비게이션 */
.controls {
  display: flex;
  flex-wrap: wrap;
  gap: 10px 20px;
  margin-bottom: 16px;
  font-size: 0.875rem;
}
.controls label { display: flex; align-items: center; gap: 8px; }
.controls select { font: inherit; padding: 4px 8px; border-radius: 8px; border: 1px solid #d8d0e6; }
.controls input { accent-color: rebeccapurple; }
.controls output { min-width: 2.5em; color: #6b6382; }

.steps {
  --bc: rebeccapurple;
  --bw: 3px;
  display: flex;
  flex-wrap: wrap;
  gap: 8px 4px;
  margin: 0;
  padding: 0;
  list-style: none;
}

.steps button {
  font: inherit;
  font-weight: 600;
  padding: 0.7rem 2.4rem 0.7rem 1.2rem;
  border: var(--bw) solid var(--bc);
  background: #fff;
  color: var(--bc);
  cursor: pointer;
  box-shadow: 0 4px 10px rgb(30 20 60 / 0.15);
  border-shape: shape(
    from top left,
    hline to calc(100% - 1.5rem),
    line to right center,
    line to calc(100% - 1.5rem) bottom,
    hline to left,
    close
  );
}

/* 두 번째 단계부터는 왼쪽에 홈을 파서 앞 단계와 맞물리게 합니다 */
.steps li + li button {
  padding-left: 2.2rem;
  border-shape: shape(
    from top left,
    hline to calc(100% - 1.5rem),
    line to right center,
    line to calc(100% - 1.5rem) bottom,
    hline to left,
    line to 1.5rem center,
    close
  );
}

.steps button:hover { background: color-mix(in oklab, var(--bc) 8%, white); }
.steps button[aria-current="step"] {
  background: var(--bc);
  color: #fff;
  border-color: color-mix(in oklab, var(--bc), black 35%);
}
.steps button:focus-visible { outline: 2px solid #f59e0b; outline-offset: 3px; }

/* 3. 도형 두 개 */
.cutouts {
  display: flex;
  flex-wrap: wrap;
  gap: 24px 40px;
}
figure {
  margin: 0;
  display: grid;
  justify-items: center;
  gap: 10px;
  max-width: 220px;
  text-align: center;
}
figcaption { font-size: 0.8125rem; color: #6b6382; }

.heart {
  width: 150px;
  aspect-ratio: 1;
  border-shape: circle() shape(from 50% 100%,line to 90% 59%,arc to 50% 18% of 1%,arc to 10% 59% of 1%, close);
  border: 20px solid #f71c2d;
}

.crescent {
  width: 150px;
  aspect-ratio: 1;
  border-shape: circle() circle(38% at 60% 45%);
  border: 20px solid #7c3aed;
}`,
      js: `if (!CSS.supports('border-shape: circle()')) {
  document.getElementById('notice').hidden = false;
}

const steps = document.getElementById('steps');
const color = document.getElementById('color');
const width = document.getElementById('width');
const widthOut = document.getElementById('widthOut');

color.addEventListener('change', () => steps.style.setProperty('--bc', color.value));
width.addEventListener('input', () => {
  steps.style.setProperty('--bw', width.value + 'px');
  widthOut.textContent = width.value + 'px';
});

steps.addEventListener('click', (event) => {
  const button = event.target.closest('button');
  if (!button) return;
  for (const b of steps.querySelectorAll('button')) b.removeAttribute('aria-current');
  button.setAttribute('aria-current', 'step');
  console.log('현재 단계:', button.textContent);
});`,
    },
  },

  {
    id: 'contrast-color',
    cat: 'layout',
    name: 'CSS contrast-color',
    ko: 'CSS contrast-color() 함수',
    tagline: '배경색을 넘겨주면 그 위에서 더 잘 읽히는 글자색으로 검정이나 흰색을 자동으로 골라 줍니다.',
    chrome: 147,
    detect: () => CSS.supports('color: contrast-color(red)'),
    body: [
      '버튼이나 배지의 배경색을 테마마다, 호버 상태마다, 또는 사용자가 고른 색으로 바꾸려면 지금까지는 배경색과 짝을 이루는 글자색 변수를 하나하나 따로 관리해야 했습니다. 배경이 밝아졌는데 글자색을 바꾸는 것을 잊으면 글자를 읽기 어려워집니다.',
      '<code>contrast-color()</code>는 <code>&lt;color&gt;</code> 값(보통 배경색)을 받아서, WCAG 2 알고리즘으로 계산했을 때 대비가 더 높은 쪽인 <code>black</code> 또는 <code>white</code>를 돌려줍니다. Chrome 147에서 Interop 2026의 일부로 출시되면서 이제 모든 최신 브라우저에서 Baseline Newly Available 상태가 되었습니다. 배경색 변수 하나만 관리하면 글자색은 브라우저가 자동으로 고릅니다.',
      '이 함수는 아직 WCAG 2 대비 알고리즘만 사용하고 검정이나 흰색만 반환합니다. 그래서 지각적인 대비가 다르게 느껴질 수 있는 중간 톤 배경에서는 주의해야 합니다. 대신 <code>color-mix()</code>나 스타일 쿼리와 함께 사용하면 결과에 색을 섞거나, 직접 만든 밝은 팔레트와 어두운 팔레트 사이를 전환할 수 있습니다.',
      '데모에서 색상 선택기나 아래 색상 칩을 눌러 브랜드 색을 바꿔 보세요. 버튼, 배지, 카드의 글자색이 검정과 흰색 사이에서 자동으로 바뀌고, 오른쪽 아래 카드는 <code>color-mix()</code>로 결과에 브랜드 색을 섞었습니다. 콘솔 패널에는 배경색마다 브라우저가 고른 글자색이 기록됩니다.',
    ],
    syntax: [
      {
        lang: 'css',
        code: `.button {
  background-color: var(--brand-color);
  color: contrast-color(var(--brand-color));
}`,
      },
    ],
    fallback:
      'contrast-color()를 지원하지 않는 브라우저는 이 값을 사용한 color 선언을 무시합니다. 그러므로 @supports 바깥에 고정 글자색을 먼저 선언하고, contrast-color()는 @supports (color: contrast-color(red)) 블록 안에서 적용하세요. 데모도 이 방식으로 흰색 글자를 기본값으로 둡니다.',
    links: [
      { label: '원본 데모 (CodePen)', href: 'https://codepen.io/editor/web-dot-dev/pen/01a1f89a-f1d6-7b86-a915-fa7611bbcd5e/7d2ddd6f3946c71d3574f87334af39d6' },
      { label: 'MDN 문서', href: 'https://developer.mozilla.org/docs/Web/CSS/Reference/Values/color_value/contrast-color' },
      { label: '명세', href: 'https://drafts.csswg.org/css-color-5/#contrast-color' },
      { label: 'una.im 글', href: 'https://una.im/contrast-color' },
      { label: 'una.im 글 (color-mix와 스타일 쿼리 응용)', href: 'https://una.im/advanced-contrast-color' },
      { label: 'Chrome 개발자 문서', href: 'https://developer.chrome.com/docs/modern-web-guidance/guides/visual-design/contrast-color' },
      { label: 'WebKit 블로그 글', href: 'https://webkit.org/blog/16929/contrast-color/' },
    ],
    demo: {
      html: `<main>
  <header>
    <h1>배경색만 고르면 글자색은 브라우저가 정합니다</h1>
    <p class="notice" id="notice" hidden>이 브라우저는 <code>contrast-color()</code>를 지원하지 않아서 모든 글자가 흰색으로 고정됩니다.</p>
  </header>

  <section class="picker">
    <label>브랜드 색상 <input type="color" id="brand" value="#4f46e5"></label>
    <span class="result">글자색: <b id="result">흰색</b></span>
  </section>

  <section class="preview">
    <article class="hero">
      <span class="badge">새 기능</span>
      <h2>이번 주의 테마 색상</h2>
      <p>배경색 변수 하나만 바꾸면 글자색과 테두리 색이 자동으로 따라옵니다.</p>
      <div class="actions">
        <button class="button" type="button">구독하기</button>
        <button class="outline" type="button">더 알아보기</button>
      </div>
    </article>
    <article class="tinted">
      <h2>color-mix()로 물들이기</h2>
      <p>검정이나 흰색 결과에 브랜드 색을 25% 섞어서 더 부드러운 글자색을 만듭니다.</p>
    </article>
  </section>

  <section>
    <h2 class="section-title">색상 칩을 눌러 브랜드 색으로 지정하기</h2>
    <div class="chips" id="chips"></div>
    <p class="hint">회색(<code>#808080</code>) 같은 중간 톤에서는 검정과 흰색 모두 대비가 충분하지 않을 수 있으니 주의하세요.</p>
  </section>
</main>`,
      css: `:root {
  --brand-color: #4f46e5;
}

body {
  background: #f6f6f8;
  color: #18181b;
  padding: 20px 16px 32px;
}

main {
  max-width: 920px;
  margin: 0 auto;
  display: grid;
  gap: 16px;
}

h1 { font-size: 1.2rem; margin: 0; }
code { font-size: 0.85em; }

.notice {
  margin: 8px 0 0;
  padding: 10px 14px;
  border-radius: 10px;
  background: #fef3c7;
  font-size: 0.875rem;
}

.picker {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  padding: 12px 16px;
  background: #fff;
  border: 1px solid #e4e4e7;
  border-radius: 14px;
}
.picker label { display: flex; align-items: center; gap: 10px; font-weight: 600; }
.picker input {
  width: 48px;
  height: 34px;
  padding: 2px;
  border: 1px solid #d4d4d8;
  border-radius: 8px;
  background: #fff;
  cursor: pointer;
}
.result { font-size: 0.875rem; color: #52525b; }

.preview {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(min(100%, 280px), 1fr));
  gap: 16px;
}

.hero, .tinted {
  border-radius: 18px;
  padding: 22px;
}
.hero h2, .tinted h2 { margin: 0 0 8px; font-size: 1.25rem; }
.hero p, .tinted p { margin: 0 0 16px; line-height: 1.6; }

.actions { display: flex; flex-wrap: wrap; gap: 10px; }

.button, .outline {
  font: inherit;
  font-weight: 700;
  padding: 10px 18px;
  border-radius: 999px;
  cursor: pointer;
}

.badge {
  display: inline-block;
  margin-bottom: 12px;
  padding: 2px 10px;
  border-radius: 999px;
  font-size: 0.75rem;
  font-weight: 700;
  border: 1px solid currentColor;
}

/* 지원하지 않는 브라우저를 위한 고정 글자색 */
.hero, .button, .tinted { color: #fff; }
.hero, .tinted { background-color: var(--brand-color); }
.button {
  background-color: color-mix(in oklab, var(--brand-color), white 18%);
  border: 0;
}
.outline {
  background: transparent;
  color: inherit;
  border: 2px solid currentColor;
}

@supports (color: contrast-color(red)) {
  .hero { color: contrast-color(var(--brand-color)); }
  .button { color: contrast-color(color-mix(in oklab, var(--brand-color), white 18%)); }
  /* contrast-color() 결과에 브랜드 색을 섞어 부드럽게 만듭니다 */
  .tinted { color: color-mix(in oklab, contrast-color(var(--brand-color)) 75%, var(--brand-color)); }
}

.section-title { font-size: 0.95rem; margin: 0 0 10px; color: #3f3f46; }

.chips {
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(96px, 1fr));
  gap: 8px;
}
.chip {
  --bg: #000;
  display: grid;
  gap: 2px;
  padding: 12px 10px;
  border: 0;
  border-radius: 12px;
  background: var(--bg);
  color: #fff;
  font: inherit;
  font-size: 0.75rem;
  text-align: left;
  cursor: pointer;
}
.chip strong { font-size: 1rem; }
.chip[aria-pressed="true"] { outline: 3px solid #18181b; outline-offset: 2px; }
@supports (color: contrast-color(red)) {
  .chip { color: contrast-color(var(--bg)); }
}

.hint { margin: 10px 0 0; font-size: 0.8125rem; color: #71717a; }`,
      js: `const colors = ['#4f46e5', '#facc15', '#0ea5e9', '#16a34a', '#f97316', '#e11d48', '#1f2937', '#a3e635', '#f5d0fe', '#808080', '#0f766e', '#fde68a'];
const root = document.documentElement;
const picker = document.getElementById('brand');
const result = document.getElementById('result');
const chips = document.getElementById('chips');
const hero = document.querySelector('.hero');

if (!CSS.supports('color: contrast-color(red)')) {
  document.getElementById('notice').hidden = false;
}

function nameOf(rgb) {
  if (rgb === 'rgb(0, 0, 0)') return '검정';
  if (rgb === 'rgb(255, 255, 255)') return '흰색';
  return rgb;
}

for (const hex of colors) {
  const chip = document.createElement('button');
  chip.type = 'button';
  chip.className = 'chip';
  chip.dataset.color = hex;
  chip.style.setProperty('--bg', hex);
  chip.innerHTML = '<strong>Aa</strong><span>' + hex + '</span><span class="pick"></span>';
  chips.append(chip);
  chip.querySelector('.pick').textContent = '글자: ' + nameOf(getComputedStyle(chip).color);
}

function apply(hex) {
  root.style.setProperty('--brand-color', hex);
  picker.value = hex;
  const picked = nameOf(getComputedStyle(hero).color);
  result.textContent = picked;
  for (const chip of chips.children) chip.setAttribute('aria-pressed', String(chip.dataset.color === hex));
  console.log('배경 ' + hex + ' → 글자색 ' + picked);
}

picker.addEventListener('input', () => apply(picker.value));
chips.addEventListener('click', (event) => {
  const chip = event.target.closest('.chip');
  if (chip) apply(chip.dataset.color);
});
apply(picker.value);`,
    },
  },

  {
    id: 'gap-decorations',
    cat: 'layout',
    name: 'CSS Gap Decorations',
    ko: 'CSS 간격 장식(Gap Decorations)',
    tagline: 'Grid, Flexbox, 다단 레이아웃의 항목 사이 간격에 구분선을 직접 그립니다.',
    chrome: 149,
    detect: () => CSS.supports('row-rule: 1px solid black'),
    body: [
      'Grid와 Flexbox 레이아웃에서 항목 사이에 구분선을 그리려면 지금까지는 항목의 테두리, 의사 요소, 배경 트릭 같은 우회 방법을 써야 했습니다. 이런 방법은 DOM 구조에 의존하기 때문에, 항목이 줄바꿈되거나 여러 트랙에 걸치면 쉽게 깨집니다. 다단 레이아웃에는 <code>column-rule</code>이 있었지만 Grid와 Flexbox에는 같은 기능이 없었습니다.',
      'Chrome 149부터 사용할 수 있는 CSS Gap Decorations를 사용하면 Grid와 Flexbox 컨테이너에서도 <code>column-rule</code>이 동작합니다. 가로 간격에 선을 긋는 <code>row-rule</code> 속성과 두 축을 한 번에 지정하는 <code>rule</code> 단축 속성도 새로 추가되었습니다. 간격 장식은 순수하게 시각적인 효과여서 레이아웃과 간격에는 아무 영향을 주지 않습니다.',
      '폭, 스타일, 색상 외에도 <code>repeat()</code> 문법으로 간격마다 스타일을 다르게 줄 수 있습니다. 그리고 교차점에서 선이 끊어지는 방식(<code>rule-break</code>), 가장자리나 교차점에서 선이 안쪽으로 물러나는 거리(<code>rule-inset</code>), 어느 축의 선을 위에 그릴지(<code>rule-overlap</code>), 빈 칸 옆에도 선을 그릴지(<code>rule-visibility-items</code>)를 조절할 수 있습니다.',
      '데모의 달력은 원본 예제의 규칙으로 시작합니다. 1일이 수요일이라 첫 줄에 빈 칸이 있으니 <code>rule-visibility-items</code>를 바꿔 보고, <code>rule-break</code>와 <code>rule-inset</code>을 바꿔 교차점 모양이 어떻게 달라지는지 확인하세요. 코드 상자는 현재 적용된 CSS를 보여 주고, 맨 아래 태그 목록은 Flexbox에도 같은 속성이 적용되는 모습을 보여 줍니다.',
    ],
    syntax: [
      {
        lang: 'css',
        code: `.calendar {
  display: grid;
  gap: 1rem;
  column-rule: 1px solid #ccc;
  row-rule: repeat(auto, 2px solid #999, 1px dashed #ccc);
  rule-break: intersection;
  rule-inset: 4px;
}`,
      },
    ],
    fallback:
      'Gap Decorations를 지원하지 않는 브라우저는 Grid와 Flexbox에 지정한 column-rule, row-rule, rule 관련 속성을 무시합니다. 간격 장식은 레이아웃에 영향을 주지 않으므로 선만 사라지고 배치는 그대로 유지됩니다. 구분선이 꼭 필요하다면 @supports (row-rule: 1px solid black)로 감지하여, 지원하지 않는 브라우저에서만 항목 테두리 같은 기존 방법을 적용하세요.',
    links: [
      { label: '원본 데모 (CodePen)', href: 'https://codepen.io/editor/web-dot-dev/pen/01a2322c-04fb-792f-93cb-9598f61b0c8c/fda773537a5ca58aef87a77afa82d474' },
      { label: '추가 데모 1 (Gap Decorations 플레이그라운드)', href: 'https://microsoftedge.github.io/Demos/css-gap-decorations/playground.html' },
      { label: 'MDN 문서', href: 'https://developer.mozilla.org/docs/Web/CSS/Guides/Gaps' },
      { label: '명세', href: 'https://drafts.csswg.org/css-gaps-1/' },
      { label: 'Chrome 개발자 블로그', href: 'https://developer.chrome.com/blog/gap-decorations' },
      { label: 'Chrome 개발자 블로그 (정식 출시)', href: 'https://developer.chrome.com/blog/gap-decorations-stable' },
      { label: 'CSS-Tricks 글', href: 'https://css-tricks.com/css-gap-decorations-now-available/' },
    ],
    demo: {
      html: `<main>
  <header>
    <h1>간격에 선 긋기</h1>
    <p class="notice" id="notice" hidden>이 브라우저는 CSS Gap Decorations를 지원하지 않아서 달력에 구분선이 보이지 않습니다. 배치는 그대로입니다.</p>
  </header>

  <section class="card">
    <h2>2026년 4월</h2>
    <div class="calendar" id="calendar"></div>
  </section>

  <aside class="card panel">
    <form id="controls">
      <label><code>rule-break</code>
        <select name="rule-break">
          <option>intersection</option>
          <option>normal</option>
          <option>none</option>
        </select>
      </label>
      <label><code>rule-inset</code> <output id="insetOut">4px</output>
        <input name="rule-inset" type="range" min="0" max="12" value="4">
      </label>
      <label><code>rule-overlap</code>
        <select name="rule-overlap">
          <option>row-over-column</option>
          <option>column-over-row</option>
        </select>
      </label>
      <label><code>rule-visibility-items</code>
        <select name="rule-visibility-items">
          <option>normal</option>
          <option>all</option>
          <option>around</option>
          <option>between</option>
        </select>
      </label>
      <label><code>row-rule</code>
        <select name="row-rule">
          <option value="repeat(auto, 2px solid #999, 1px dashed #ccc)">repeat() 번갈아</option>
          <option value="2px solid #999">2px solid #999</option>
          <option value="none">none</option>
        </select>
      </label>
    </form>
    <pre id="code"></pre>
  </aside>

  <section class="card wide">
    <h2>Flexbox에서도 동작합니다</h2>
    <ul class="tags">
      <li>Grid</li><li>Flexbox</li><li>Multi-column</li><li>column-rule</li><li>row-rule</li>
      <li>rule</li><li>rule-break</li><li>rule-inset</li><li>rule-overlap</li><li>repeat()</li>
      <li>rule-visibility-items</li><li>gap</li>
    </ul>
  </section>
</main>`,
      css: `body {
  background: #f4f6f9;
  color: #1f2933;
  padding: 20px 16px 32px;
}

main {
  max-width: 1000px;
  margin: 0 auto;
  display: grid;
  grid-template-columns: minmax(0, 1fr);
  gap: 16px;
}

@media (width > 760px) {
  main { grid-template-columns: minmax(0, 1fr) 290px; }
  header, .wide { grid-column: 1 / -1; }
}

h1 { font-size: 1.2rem; margin: 0; }
h2 { font-size: 0.95rem; margin: 0 0 14px; color: #3e4c59; }
code { font-size: 0.85em; }

.notice {
  margin: 8px 0 0;
  padding: 10px 14px;
  border-radius: 10px;
  background: #fef3c7;
  font-size: 0.875rem;
}

.card {
  background: #fff;
  border: 1px solid #e1e6ec;
  border-radius: 16px;
  padding: 16px;
}

/* 원본 예제의 규칙입니다 */
.calendar {
  display: grid;
  grid-template-columns: repeat(7, minmax(0, 1fr));
  gap: 1rem;
  column-rule: 1px solid #ccc;
  row-rule: repeat(auto, 2px solid #999, 1px dashed #ccc);
  rule-break: intersection;
  rule-inset: 4px;
}

.dow {
  font-size: 0.75rem;
  font-weight: 700;
  color: #7b8794;
  text-align: center;
}
.dow:first-child, .sun { color: #d64545; }

.day {
  min-height: 3.4rem;
  display: flex;
  flex-direction: column;
  gap: 4px;
  font-size: 0.8125rem;
  font-variant-numeric: tabular-nums;
}
/* 1일은 수요일이므로 네 번째 열에서 시작하고, 그 앞은 빈 칸이 됩니다 */
.day.first { grid-column-start: 4; }
.day.today b {
  display: inline-grid;
  place-items: center;
  width: 1.6rem;
  height: 1.6rem;
  border-radius: 50%;
  background: #4f46e5;
  color: #fff;
}
.ev {
  padding: 1px 6px;
  border-radius: 6px;
  background: #e0e7ff;
  color: #3730a3;
  font-size: 0.6875rem;
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}

@media (width < 520px) {
  .calendar { gap: 0.5rem; }
  .ev { height: 6px; padding: 0; font-size: 0; }
}

.panel form { display: grid; gap: 12px; }
.panel label {
  display: grid;
  grid-template-columns: 1fr auto;
  align-items: center;
  gap: 6px;
  font-size: 0.8125rem;
}
.panel select, .panel input { grid-column: 1 / -1; width: 100%; }
.panel select { font: inherit; padding: 5px 8px; border-radius: 8px; border: 1px solid #cbd2d9; background: #fff; }
.panel input { accent-color: #4f46e5; }
.panel output { color: #7b8794; }

pre {
  margin: 14px 0 0;
  padding: 12px;
  border-radius: 10px;
  background: #1f2933;
  color: #e4e7eb;
  font-size: 0.75rem;
  line-height: 1.5;
  white-space: pre-wrap;
  overflow-wrap: anywhere;
}

.tags {
  display: flex;
  flex-wrap: wrap;
  gap: 0.75rem 1.5rem;
  margin: 0;
  padding: 0;
  list-style: none;
  column-rule: 1px solid #cbd2d9;
  row-rule: 1px dashed #cbd2d9;
}
.tags li { font-size: 0.875rem; color: #3e4c59; }`,
      js: `const calendar = document.getElementById('calendar');
const form = document.getElementById('controls');
const code = document.getElementById('code');
const insetOut = document.getElementById('insetOut');

if (!CSS.supports('row-rule: 1px solid black')) {
  document.getElementById('notice').hidden = false;
}

const events = { 3: '디자인 리뷰', 8: '스프린트 시작', 14: '워크숍', 15: '워크숍', 21: '배포', 27: '회고' };
for (const d of ['일', '월', '화', '수', '목', '금', '토']) {
  const el = document.createElement('div');
  el.className = 'dow';
  el.textContent = d;
  calendar.append(el);
}
for (let day = 1; day <= 30; day++) {
  const el = document.createElement('div');
  el.className = 'day';
  if (day === 1) el.classList.add('first');
  if (day === 14) el.classList.add('today');
  if ((day + 3) % 7 === 0) el.classList.add('sun');
  const num = document.createElement('b');
  num.textContent = day;
  el.append(num);
  if (events[day]) {
    const ev = document.createElement('span');
    ev.className = 'ev';
    ev.textContent = events[day];
    el.append(ev);
  }
  calendar.append(el);
}

function update() {
  const values = {
    'row-rule': form.elements['row-rule'].value,
    'rule-break': form.elements['rule-break'].value,
    'rule-inset': form.elements['rule-inset'].value + 'px',
    'rule-overlap': form.elements['rule-overlap'].value,
    'rule-visibility-items': form.elements['rule-visibility-items'].value,
  };
  for (const [prop, value] of Object.entries(values)) calendar.style.setProperty(prop, value);
  insetOut.textContent = values['rule-inset'];

  const lines = ['.calendar {', '  display: grid;', '  gap: 1rem;', '  column-rule: 1px solid #ccc;'];
  for (const [prop, value] of Object.entries(values)) lines.push('  ' + prop + ': ' + value + ';');
  lines.push('}');
  code.textContent = lines.join('\\n');
}

form.addEventListener('input', (event) => {
  update();
  console.log(event.target.name + ' →', event.target.value);
});
update();`,
    },
  },
]);
