CSSW.add([
  {
    id: 'template-for-streaming',
    cat: 'nextgen',
    name: 'Out-of-order Streaming',
    ko: '순서와 무관한 HTML 스트리밍',
    tagline: '<code>&lt;template for&gt;</code>를 사용하면 JavaScript 없이 나중에 도착한 HTML로 앞쪽의 자리 표시자를 채울 수 있습니다.',
    chrome: null,
    detect: () => 'htmlFor' in HTMLTemplateElement.prototype,
    simulated:
      '미리보기는 실제 네트워크 응답을 받는 대신, 늦게 도착하는 HTML을 <code>streamAppendHTMLUnsafe()</code>로 앨범 끝에 조각 단위로 추가해서 스트리밍을 흉내 냅니다.',
    body: [
      'HTML은 원래 위에서 아래로 순서대로 전달되고 처리됩니다. 그래서 페이지 위쪽에 들어갈 내용이 서버에서 늦게 준비되면, 그 뒤의 HTML까지 모두 기다리게 하거나 JavaScript로 나중에 끼워 넣어야 했습니다. 올해 HTML에 기본 패치 기능이 추가되어 <strong>순서와 무관한(out-of-order) 스트리밍</strong>이 가능해졌습니다.',
      '먼저 처리 명령(processing instruction) 형태의 자리 표시자를 둡니다. 단독 마커 <code>&lt;?marker name="my-marker"&gt;</code>를 쓰거나, 시작 마커와 끝 마커(<code>&lt;?start name="my-marker"&gt;</code>와 <code>&lt;?end&gt;</code>) 사이에 임시 내용을 넣을 수 있습니다. 그리고 HTML의 뒤쪽에 <code>&lt;template for="my-marker"&gt;</code>를 넣으면, 브라우저가 템플릿의 내용을 이름이 같은 마커 위치로 옮겨서 마커를 교체하고 <code>&lt;template&gt;</code>는 제거합니다.',
      '이 기능을 활용하면 느린 동적 콘텐츠를 기다리지 않고 HTML을 먼저 보낸 뒤 나중에 채워 넣을 수 있습니다. 또한 첫 렌더링에 필요한 HTML을 먼저 스트리밍하고, 수백 KB에 이르는 내비게이션 메가 메뉴처럼 처음에는 보이지 않는 내용을 나중에 패치할 수도 있습니다. 프레임워크가 직접 구현하던 아일랜드 아키텍처를 기본 기능 위에 구축할 수도 있습니다.',
      '데모는 사진 앨범의 뼈대를 먼저 보여 주고, 데이터베이스 조회가 오래 걸리는 사진들을 무작위 순서로 늦게 스트리밍합니다. 패치 자체는 JavaScript가 아니라 HTML 파서가 수행합니다. 부제목은 HTML 안에 있는 <code>&lt;template for&gt;</code>만으로 채워지므로 <code>&lt;template for&gt;</code>만 지원하면 되고, 사진을 늦게 스트리밍하는 부분에는 <code>streamAppendHTMLUnsafe()</code> 메서드도 필요합니다.',
    ],
    syntax: [
      {
        lang: 'html',
        code: `<h1>My article</h1>

<p>As you can see from this dynamic widget:</p>
<?start name="my-widget">Loading…<?end>

…

<template for="my-widget">
 <div>
 <!-- 포함하고 싶은 다른 HTML을 무엇이든 넣습니다 -->
 </div>
</template>`,
      },
    ],
    fallback:
      '지원하지 않는 브라우저에서는 처리 명령 마커가 주석처럼 무시되고, <code>&lt;template for&gt;</code>는 일반 템플릿처럼 숨겨진 채 남습니다. 따라서 <code>&lt;?start&gt;</code>와 <code>&lt;?end&gt;</code> 사이의 임시 내용만 계속 보입니다. 이런 브라우저를 위해 <code>template-for-polyfill</code> npm 패키지로 배포되는 폴리필을 사용할 수 있습니다.',
    links: [
      { label: '원본 데모 (GitHub)', href: 'https://github.com/GoogleChromeLabs/web-perf-demos/tree/main/patching-demos' },
      { label: '폴리필 (GitHub)', href: 'https://github.com/GoogleChromeLabs/template-for-polyfill' },
      { label: 'template-for-polyfill npm 패키지', href: 'https://www.npmjs.com/package/template-for-polyfill' },
      { label: 'MDN 문서', href: 'https://developer.mozilla.org/docs/Web/HTML/Reference/Elements/template#out-of-order_patching' },
      { label: '명세', href: 'https://html.spec.whatwg.org/multipage/scripting.html#the-template-element' },
      { label: 'Chrome 개발자 문서', href: 'https://developer.chrome.com/docs/web-platform/declarative-partial-updates#out-of-order_streaming' },
      { label: 'jadjoubran.io 글', href: 'https://jadjoubran.io/blog/declarative-partial-updates' },
    ],
    demo: {
      html: `<main id="album" class="album">
  <div class="top">
    <div>
      <h1>제주 여름 앨범</h1>
      <p class="sub"><?marker name="subtitle"></p>
      <p class="meta">사진 <?start name="count">…<?end>장</p>
    </div>
    <button type="button" id="replay" disabled>다시 스트리밍</button>
  </div>

  <p class="notice" id="notice" hidden></p>

  <ol class="grid">
    <li><?start name="photo-1"><div class="skeleton">불러오는 중…</div><?end></li>
    <li><?start name="photo-2"><div class="skeleton">불러오는 중…</div><?end></li>
    <li><?start name="photo-3"><div class="skeleton">불러오는 중…</div><?end></li>
    <li><?start name="photo-4"><div class="skeleton">불러오는 중…</div><?end></li>
    <li><?start name="photo-5"><div class="skeleton">불러오는 중…</div><?end></li>
    <li><?start name="photo-6"><div class="skeleton">불러오는 중…</div><?end></li>
  </ol>

  <!-- JavaScript 없이 HTML만으로 위쪽의 subtitle 마커를 채웁니다. -->
  <template for="subtitle">뼈대는 먼저, 사진은 준비되는 대로 도착합니다.</template>
</main>

<aside class="log">
  <h2>패치 기록</h2>
  <ol id="log"></ol>
</aside>`,
      css: `:root {
  --ink: #1d2433;
  --muted: #667085;
  --line: #e2e5ec;
  color: var(--ink);
  background: #f5f6fa;
}

body {
  display: grid;
  gap: 16px;
  max-width: 980px;
  margin: 0 auto;
  padding: 20px 16px 28px;
}

.top {
  display: flex;
  flex-wrap: wrap;
  align-items: start;
  justify-content: space-between;
  gap: 12px;
  margin-bottom: 14px;
}

h1 {
  margin: 0;
  font-size: 1.35rem;
}

.sub,
.meta {
  margin: 2px 0 0;
  color: var(--muted);
}

.meta {
  font-weight: 600;
}

button {
  padding: 8px 14px;
  border: 1px solid #c9cfdb;
  border-radius: 999px;
  background: #fff;
  color: var(--ink);
  font: inherit;
  font-size: 0.9rem;
  cursor: pointer;
}

button:disabled {
  color: #a3a9b6;
  cursor: progress;
}

button:focus-visible {
  outline: 3px solid #4263eb;
  outline-offset: 2px;
}

.notice {
  padding: 10px 14px;
  border-radius: 10px;
  background: #fff4e5;
  color: #8a4b00;
}

.grid {
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(150px, 1fr));
  gap: 12px;
  margin: 0;
  padding: 0;
  list-style: none;
}

.grid li {
  min-block-size: 170px;
}

.skeleton {
  display: grid;
  place-items: center;
  block-size: 100%;
  min-block-size: 170px;
  border-radius: 14px;
  background: linear-gradient(100deg, #e9ecf2 30%, #f6f7fa 50%, #e9ecf2 70%) 0 0 / 300% 100%;
  color: #98a1b3;
  font-size: 0.85rem;
}

.photo {
  margin: 0;
  overflow: hidden;
  border: 1px solid var(--line);
  border-radius: 14px;
  background: #fff;
}

/* 사진 대신 CSS 그라데이션으로 그린 풍경 */
.art {
  aspect-ratio: 4 / 3;
  background:
    radial-gradient(circle at 72% 30%, oklch(0.95 0.12 calc(var(--hue) + 60)) 0 9%, transparent 10%),
    radial-gradient(120% 70% at 20% 100%, oklch(0.55 0.12 var(--hue)) 0 50%, transparent 51%),
    radial-gradient(110% 60% at 85% 105%, oklch(0.45 0.1 var(--hue)) 0 50%, transparent 51%),
    linear-gradient(oklch(0.85 0.08 calc(var(--hue) + 180)), oklch(0.95 0.05 calc(var(--hue) + 40)));
}

figcaption {
  display: grid;
  padding: 8px 10px 10px;
}

figcaption span {
  color: var(--muted);
  font-size: 0.8rem;
}

.log {
  padding: 12px 16px;
  border: 1px solid var(--line);
  border-radius: 14px;
  background: #fff;
}

.log h2 {
  margin: 0 0 6px;
  font-size: 0.95rem;
}

.log ol {
  margin: 0;
  padding-inline-start: 1.2em;
  color: var(--muted);
  font-size: 0.85rem;
}

@media (prefers-reduced-motion: no-preference) {
  .skeleton {
    animation: shimmer 1.4s linear infinite;
  }
  .photo {
    animation: arrive 0.4s ease-out;
  }
  @keyframes shimmer {
    to { background-position: -150% 0; }
  }
  @keyframes arrive {
    from { opacity: 0; transform: scale(0.96); }
  }
}`,
      js: `const album = document.getElementById('album');
const log = document.getElementById('log');
const replay = document.getElementById('replay');

// 데이터베이스에서 늦게 조회되는 사진이라고 가정합니다.
const photos = [
  ['성산 일출봉', '이른 아침의 분화구', 30],
  ['협재 해변', '에메랄드빛 바다', 190],
  ['우도', '자전거로 한 바퀴', 60],
  ['한라산', '구름 위 백록담', 150],
  ['비자림', '천 년 숲길 산책', 125],
  ['동문시장', '저녁 야시장 구경', 10],
];

// 부제목 패치는 <template for>만 있으면 되고, 사진 스트리밍에는 streamAppendHTMLUnsafe()도 필요합니다.
const patches = 'htmlFor' in HTMLTemplateElement.prototype;
const streams = 'streamAppendHTMLUnsafe' in Element.prototype;

// 스트리밍 전의 앨범 HTML(마커 포함)을 저장해 두고 다시 스트리밍할 때 되돌립니다.
const initial = album.innerHTML;
let started = 0;

function addLog(text) {
  const item = document.createElement('li');
  item.textContent = '+' + ((performance.now() - started) / 1000).toFixed(2) + '초  ' + text;
  log.append(item);
  console.log(text);
}

// 늦게 도착한 <template for>가 마커를 교체하는 순간을 기록합니다.
new MutationObserver((records) => {
  for (const record of records) {
    for (const node of record.addedNodes) {
      if (node.classList && node.classList.contains('photo')) {
        addLog(node.dataset.slot + ' 마커 자리를 사진으로 교체했습니다.');
      }
    }
  }
}).observe(album, { childList: true, subtree: true });

const wait = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

function photoTemplate(n) {
  const [title, desc, hue] = photos[n - 1];
  return '<template for="photo-' + n + '">' +
    '<figure class="photo" data-slot="photo-' + n + '" style="--hue: ' + hue + '">' +
    '<div class="art"></div>' +
    '<figcaption><strong>' + title + '</strong><span>' + desc + '</span></figcaption>' +
    '</figure></template>';
}

async function stream() {
  replay.disabled = true;
  log.replaceChildren();
  started = performance.now();
  addLog('뼈대를 먼저 보여 줍니다. 사진은 준비되는 대로 도착합니다.');

  // 서버가 HTML 끝부분을 조금씩 보내는 상황을 흉내 냅니다.
  const writer = album.streamAppendHTMLUnsafe().getWriter();
  const order = [1, 2, 3, 4, 5, 6].sort(() => Math.random() - 0.5);
  for (const n of order) {
    await wait(350 + Math.random() * 650);
    await writer.write(photoTemplate(n));
  }
  await writer.write('<template for="count">' + photos.length + '</template>');
  await writer.close();
  addLog('스트리밍이 끝났습니다. 남은 <template> 요소는 ' + album.querySelectorAll('template').length + '개입니다.');
  replay.disabled = false;
}

replay.addEventListener('click', () => {
  album.setHTMLUnsafe(initial);
  stream();
});

if (patches && streams) {
  stream();
} else {
  const missing = [!patches && '<template for> 패치', !streams && 'streamAppendHTMLUnsafe() 메서드'].filter(Boolean);
  const notice = document.getElementById('notice');
  notice.textContent = '이 브라우저는 ' + missing.join('와 ') + '를 지원하지 않습니다. ' + (patches
    ? '부제목은 HTML 안의 <template for>만으로 채워졌지만, 사진은 스트리밍할 수 없어서 임시 내용만 표시됩니다.'
    : '그래서 부제목은 비어 있고, 사진 자리에는 임시 내용만 표시됩니다.');
  notice.hidden = false;
}`,
    },
  },
  {
    id: 'html-insertion-methods',
    cat: 'nextgen',
    name: 'Renewed HTML insertion & streaming methods',
    ko: '새로워진 HTML 삽입 및 스트리밍 메서드',
    tagline: '새니타이즈, script 실행, 스트리밍을 지원하는 일관된 메서드로 HTML을 동적으로 삽입합니다.',
    chrome: null,
    detect: () => 'appendHTML' in Element.prototype && 'streamAppendHTML' in Element.prototype,
    body: [
      'HTML 문자열을 페이지에 넣는 JavaScript API로는 <code>innerHTML</code>, <code>createContextualFragment</code>, <code>insertAdjacentHTML</code> 등이 오래전부터 있었지만, 각각 동작 방식이 조금씩 다릅니다. 또한 기존 메서드들은 HTML Sanitizer API와 함께 쓸 수 없습니다. 신뢰할 수 없는 사용자 입력이 보안 문제로 이어질 수 있는 지금은 HTML을 안전하게 삽입하는 기능이 반드시 필요합니다.',
      '올해 Sanitizer API와 함께 도입된 <code>setHTML()</code>과 <code>setHTMLUnsafe()</code>가 확장되었습니다. 이제 요소의 자식으로 넣기(<code>append</code>), 첫 자식으로 넣기(<code>prepend</code>), 요소 앞이나 뒤에 넣기(<code>before</code>, <code>after</code>), 요소 전체를 교체하기(<code>replaceWith</code>)를 같은 형태의 메서드로 수행할 수 있습니다. 이름에 <code>Unsafe</code>가 없는 메서드는 항상 XSS에 위험한 요소와 속성을 제거하고, <code>Unsafe</code> 메서드는 <code>runScripts: true</code> 옵션을 주면 삽입한 <code>&lt;script&gt;</code>도 실행합니다.',
      '스트리밍 메서드도 추가되었습니다. <code>streamHTML()</code>, <code>streamAppendHTML()</code> 같은 메서드는 <code>WritableStream</code>을 반환하므로, 처음 문서를 불러올 때처럼 이미 열린 문서에도 HTML을 스트리밍으로 삽입할 수 있습니다. 문서를 불러온 뒤에 가져오는 콘텐츠도 전부 내려받을 때까지 기다리지 않고 도착하는 대로 보여 줄 수 있습니다.',
      '변형이 모두 24개라서 복잡해 보이지만, 데모에서 보듯이 사실은 같은 API의 변형입니다. 삽입 위치, Unsafe 여부, 스트리밍 여부를 고르면 메서드 이름이 조합되고 지원 여부를 확인한 뒤 실행합니다. 기본 HTML에는 <code>onclick</code> 속성과 <code>&lt;script&gt;</code>가 들어 있으므로, 안전한 메서드와 Unsafe 메서드의 결과를 비교해 보세요.',
    ],
    syntax: [
      {
        lang: 'js',
        code: `// 안전한 메서드: XSS에 위험한 요소와 속성을 제거한 뒤 삽입합니다.
target.setHTML(html);
target.appendHTML(html);
target.prependHTML(html);
target.beforeHTML(html);
target.afterHTML(html);
target.replaceWithHTML(html);

// Unsafe 메서드: 제거하지 않으며, runScripts로 script 실행도 허용할 수 있습니다.
target.appendHTMLUnsafe(html, { runScripts: true });

// 스트리밍 메서드: WritableStream을 반환합니다.
const response = await fetch('/fragment.html');
await response.body
  .pipeThrough(new TextDecoderStream())
  .pipeTo(target.streamAppendHTML());`,
      },
    ],
    fallback:
      '지원하지 않는 브라우저에는 새 메서드가 없으므로 호출하면 <code>TypeError</code>가 발생합니다. <code>\'appendHTML\' in Element.prototype</code>처럼 메서드마다 지원 여부를 확인하세요. 새로운 삽입 및 스트리밍 API를 위한 폴리필이 <code>html-setters-polyfill</code> npm 패키지로 배포되어 있습니다.',
    links: [
      { label: '원본 데모 (CodePen)', href: 'https://codepen.io/editor/web-dot-dev/pen/01a22c4d-46a6-7a89-ad82-2e7be63c05c7/402acc9f779d16e1066e4a104ab43728' },
      { label: '추가 데모 1', href: 'https://github.com/WICG/declarative-partial-updates/tree/main/examples' },
      { label: '폴리필 (GitHub)', href: 'https://github.com/GoogleChromeLabs/html-setters-polyfill' },
      { label: 'html-setters-polyfill npm 패키지', href: 'https://www.npmjs.com/package/html-setters-polyfill' },
      { label: 'MDN 문서', href: 'https://developer.mozilla.org/docs/Web/API/HTML_Sanitizer_API#sanitization_methods' },
      { label: '명세', href: 'https://html.spec.whatwg.org/multipage/dynamic-markup-insertion.html#html-parsing-methods' },
      { label: 'Chrome 개발자 문서', href: 'https://developer.chrome.com/docs/web-platform/declarative-partial-updates#renewed_html_insertion_and_streaming_methods' },
      { label: 'MDN: HTML Sanitizer API', href: 'https://developer.mozilla.org/docs/Web/API/HTML_Sanitizer_API' },
    ],
    demo: {
      html: `<main class="app">
  <form id="form" class="controls">
    <h1>HTML 삽입 메서드 실험실</h1>
    <p class="notice" id="notice" hidden>
      이 브라우저는 새 HTML 삽입 메서드를 지원하지 않습니다. 메서드 이름만 확인할 수 있습니다.
    </p>

    <fieldset class="positions">
      <legend>삽입 위치</legend>
      <label><input type="radio" name="pos" value="set" checked> 내용 교체 <code>set</code></label>
      <label><input type="radio" name="pos" value="append"> 끝에 추가 <code>append</code></label>
      <label><input type="radio" name="pos" value="prepend"> 앞에 추가 <code>prepend</code></label>
      <label><input type="radio" name="pos" value="before"> 요소 앞 <code>before</code></label>
      <label><input type="radio" name="pos" value="after"> 요소 뒤 <code>after</code></label>
      <label><input type="radio" name="pos" value="replaceWith"> 요소 대체 <code>replaceWith</code></label>
    </fieldset>

    <fieldset class="options">
      <legend>옵션</legend>
      <label><input type="checkbox" name="unsafe"> Unsafe (위험한 요소를 제거하지 않음)</label>
      <label><input type="checkbox" name="runScripts" disabled> <code>runScripts: true</code> (Unsafe 전용)</label>
      <label><input type="checkbox" name="stream"> 스트리밍 (조각 단위로 쓰기)</label>
    </fieldset>

    <label class="source-label" for="source">삽입할 HTML</label>
    <textarea id="source" name="source" rows="4" spellcheck="false"><p>새 조각: <b>굵은 글씨</b>와 <i>기울임</i></p>
<button onclick="console.log('onclick 실행됨')">눌러 보세요</button>
<script>console.log('삽입한 script 실행됨')</script></textarea>

    <pre class="call"><code id="call"></code></pre>
    <div class="actions">
      <button type="submit" id="run">실행</button>
      <button type="button" id="reset">초기화</button>
      <span id="support" class="badge"></span>
    </div>
  </form>

  <section class="stage-wrap">
    <h2>결과</h2>
    <div id="stage" class="stage">
      <div id="target" class="target"><p>원래 있던 내용입니다.</p></div>
    </div>
    <p id="report" class="report">실행하면 새로 삽입된 요소 중 남아 있는 script와 onclick 속성의 개수를 알려 줍니다.</p>
  </section>
</main>`,
      css: `:root {
  --ink: #1e2432;
  --muted: #667085;
  --line: #dfe3ea;
  --accent: #0b7285;
  color: var(--ink);
  background: #f5f7f9;
}

.app {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(310px, 1fr));
  gap: 16px;
  max-width: 980px;
  margin: 0 auto;
  padding: 20px 16px 28px;
}

h1 {
  margin: 0 0 10px;
  font-size: 1.25rem;
}

h2 {
  margin: 0 0 10px;
  font-size: 1rem;
}

.controls,
.stage-wrap {
  padding: 16px;
  border: 1px solid var(--line);
  border-radius: 16px;
  background: #fff;
}

.notice {
  padding: 8px 12px;
  border-radius: 10px;
  background: #fff4e5;
  color: #8a4b00;
}

fieldset {
  margin: 0 0 12px;
  padding: 8px 12px 10px;
  border: 1px solid var(--line);
  border-radius: 12px;
}

legend {
  padding: 0 4px;
  color: var(--muted);
  font-size: 0.8rem;
  font-weight: 700;
}

.positions {
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(140px, 1fr));
  gap: 4px 10px;
}

.options {
  display: grid;
  gap: 4px;
}

label {
  font-size: 0.88rem;
}

code {
  font: 0.82rem ui-monospace, monospace;
  color: var(--accent);
}

.source-label {
  display: block;
  margin-bottom: 4px;
  font-weight: 700;
}

textarea {
  inline-size: 100%;
  padding: 8px 10px;
  border: 1px solid var(--line);
  border-radius: 10px;
  font: 0.8rem/1.5 ui-monospace, monospace;
  resize: vertical;
}

.call {
  margin: 10px 0;
  padding: 10px 12px;
  overflow-x: auto;
  border-radius: 10px;
  background: #1e2432;
}

.call code {
  color: #e6f6f9;
}

.actions {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 8px;
}

button {
  padding: 8px 16px;
  border: 1px solid #c8ced9;
  border-radius: 999px;
  background: #fff;
  color: var(--ink);
  font: inherit;
  font-size: 0.9rem;
  cursor: pointer;
}

#run {
  border-color: var(--accent);
  background: var(--accent);
  color: #fff;
}

button:disabled {
  opacity: 0.5;
  cursor: not-allowed;
}

button:focus-visible,
input:focus-visible,
textarea:focus-visible {
  outline: 3px solid #4dabf7;
  outline-offset: 2px;
}

.badge {
  font-size: 0.8rem;
  font-weight: 700;
}

.badge.yes { color: #2b8a3e; }
.badge.no { color: #c92a2a; }

.stage {
  display: grid;
  gap: 8px;
  min-block-size: 200px;
  padding: 14px;
  border: 1px dashed #b7c0cf;
  border-radius: 12px;
  background: repeating-linear-gradient(45deg, #fafbfc 0 10px, #f3f5f8 10px 20px);
}

.stage > * {
  margin: 0;
  padding: 8px 12px;
  border-radius: 10px;
  background: #fff;
  box-shadow: 0 1px 2px rgb(0 0 0 / 0.08);
}

.target {
  position: relative;
  border: 2px solid var(--accent);
  padding-top: 22px !important;
}

.target::before {
  content: "#target";
  position: absolute;
  top: 4px;
  left: 10px;
  color: var(--accent);
  font: 700 0.7rem ui-monospace, monospace;
}

.target > * {
  margin: 4px 0;
}

.report {
  margin: 10px 0 0;
  color: var(--muted);
  font-size: 0.85rem;
}`,
      js: `const form = document.getElementById('form');
const stage = document.getElementById('stage');
const callEl = document.getElementById('call');
const supportEl = document.getElementById('support');
const report = document.getElementById('report');
const runButton = document.getElementById('run');
const resetButton = document.getElementById('reset');
const original = document.getElementById('target').cloneNode(true);

document.getElementById('notice').hidden = 'appendHTML' in Element.prototype;

// 위치, Unsafe 여부, 스트리밍 여부로 메서드 이름을 조합합니다. 6 x 2 x 2 = 24개입니다.
function methodName({ pos, unsafe, stream }) {
  const cap = pos[0].toUpperCase() + pos.slice(1);
  const base = stream ? (pos === 'set' ? 'stream' : 'stream' + cap) : pos;
  return base + 'HTML' + (unsafe ? 'Unsafe' : '');
}

function readForm() {
  const data = new FormData(form);
  const unsafe = data.has('unsafe');
  return {
    pos: data.get('pos'),
    unsafe,
    stream: data.has('stream'),
    runScripts: unsafe && data.has('runScripts'),
    html: data.get('source'),
  };
}

function update() {
  const choice = readForm();
  form.elements.runScripts.disabled = !choice.unsafe;
  if (!choice.unsafe) form.elements.runScripts.checked = false;
  const name = methodName(choice);
  const opts = choice.runScripts ? '{ runScripts: true }' : '';
  callEl.textContent = choice.stream
    ? 'const writer = target.' + name + '(' + opts + ').getWriter();'
    : 'target.' + name + '(html' + (opts ? ', ' + opts : '') + ');';
  const ok = name in Element.prototype;
  supportEl.textContent = ok ? '지원됨' : '이 브라우저에서 지원하지 않음';
  supportEl.className = 'badge ' + (ok ? 'yes' : 'no');
  runButton.disabled = busy || !ok;
}

// 스트리밍 중에 #target을 바꾸면 writer가 쓸 위치를 잃으므로, 실행이 끝날 때까지 두 버튼을 잠급니다.
let busy = false;
function setBusy(value) {
  busy = value;
  resetButton.disabled = value;
  update();
}

const wait = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

form.addEventListener('input', update);

form.addEventListener('submit', async (event) => {
  event.preventDefault();
  const target = document.getElementById('target');
  if (!target) {
    report.textContent = '#target이 이미 교체되었습니다. 초기화를 누르세요.';
    return;
  }
  const choice = readForm();
  const name = methodName(choice);
  const options = choice.runScripts ? { runScripts: true } : undefined;
  console.log('target.' + name + '(…)');
  const existing = new Set(stage.querySelectorAll('*'));

  if (choice.stream) {
    // 스트리밍 메서드는 WritableStream을 반환합니다. 6글자씩 나누어 씁니다.
    setBusy(true);
    try {
      const writer = target[name](options).getWriter();
      for (let i = 0; i < choice.html.length; i += 6) {
        await writer.write(choice.html.slice(i, i + 6));
        await wait(40);
      }
      await writer.close();
    } finally {
      setBusy(false);
    }
  } else {
    target[name](choice.html, options);
  }

  // 이번 실행으로 새로 들어온 요소만 세어서 새니타이즈 결과를 보여 줍니다.
  const added = Array.from(stage.querySelectorAll('*')).filter((el) => !existing.has(el));
  report.textContent =
    name + ' 실행 결과: 새로 삽입된 요소 중 script ' + added.filter((el) => el.matches('script')).length +
    '개, onclick 속성 ' + added.filter((el) => el.matches('[onclick]')).length + '개가 남았습니다.';
});

resetButton.addEventListener('click', () => {
  stage.replaceChildren(original.cloneNode(true));
  report.textContent = '결과 영역을 처음 상태로 되돌렸습니다.';
});

update();`,
    },
  },
  {
    id: 'html-in-canvas',
    cat: 'nextgen',
    name: 'HTML-in-Canvas',
    ko: 'HTML-in-Canvas',
    tagline: '실제로 동작하는 DOM 하위 트리를 2D, WebGL, WebGPU 캔버스 컨텍스트에 직접 그립니다.',
    chrome: 157,
    detect: () => 'content' in HTMLCanvasElement.prototype,
    body: [
      '캔버스 중심의 앱이나 창작 도구, 3D WebGL/WebGPU 장면에 풍부한 텍스트나 UI를 넣으려면 그동안 불편한 선택을 해야 했습니다. <code>fillText()</code>처럼 UI를 픽셀로 직접 그리면 접근성, 텍스트 선택, 페이지 내 찾기, 자동 완성, 다국어 텍스트 레이아웃을 잃습니다. 캔버스 위에 HTML을 겹쳐 띄우면 프레임 동기화 때문에 흔들림이 생기고, 변환 비용이 들며, 3D 장면 안에서 DOM 요소를 잘라 내거나 셰이딩할 수 없습니다.',
      'Chrome 157에 출시된 HTML-in-Canvas API는 CSS로 스타일을 지정한 실제로 동작하는 DOM 하위 트리를 2D, WebGL, WebGPU 캔버스 컨텍스트에 바로 그리면서도 브라우저의 기본 기능을 유지합니다. <code>&lt;canvas&gt;</code>에 <code>content="drawable"</code>을 지정하면 자손 요소가 숨겨진 대체 콘텐츠가 아니라 레이아웃에 참여하고, 따로 그리고 싶은 하위 트리마다 <code>drawable</code> 속성을 추가합니다.',
      '캔버스의 <code>paint</code> 이벤트(<code>CanvasPaintEvent</code>)는 <code>drawable</code> 자손의 모양이 바뀔 때마다 자동으로 발생하고, 바뀐 요소는 <code>event.changedElements</code>에 담깁니다. 계속 움직이는 애니메이션에는 <code>canvas.requestPaint()</code>를 호출합니다. 2D에서는 <code>ctx.drawElementImage()</code>로 그리며, 이 메서드가 히트 테스트와 접근성 경계를 자동으로 맞춰 줍니다. WebGL에서는 <code>gl.texElementSubImage2D()</code>, WebGPU에서는 <code>queue.drawElementImageToTexture()</code>를 사용하고, 3D 컨텍스트에서는 <code>canvas.updateElementGeometry()</code>에 <code>DOMMatrix</code>를 전달해서 클릭, 텍스트 선택, 화면 낭독기, 페이지 내 찾기, DevTools가 그려진 픽셀과 일치하도록 합니다.',
      '데모의 엽서는 실제 <code>&lt;form&gt;</code>이지만 캔버스 안에 기울어진 채로 그려집니다. 그려진 입력란을 클릭해서 글자를 고치면 <code>paint</code> 이벤트가 다시 발생해 캔버스가 갱신됩니다. 기울기 슬라이더는 <code>requestPaint()</code>를 호출하고, <strong>도장 찍기</strong> 버튼은 DOM 버튼이지만 도장은 캔버스 API로 그립니다.',
    ],
    syntax: [
      {
        lang: 'html',
        code: `<canvas width="600" height="400" content="drawable">
 <form id="card" drawable>
 <label for="name">Name:</label>
 <input id="name">
 </form>
</canvas>`,
      },
      {
        lang: 'js',
        code: `const ctx = canvas.getContext("2d");

canvas.addEventListener("paint", () => {
 ctx.reset();
 ctx.drawElementImage(card, 100, 50);
});

// 캔버스 픽셀 격자를 기기 배율에 맞춥니다.
new ResizeObserver((entries) => {
 canvas.width = entries[0].devicePixelContentBoxSize[0].inlineSize;
 canvas.height = entries[0].devicePixelContentBoxSize[0].blockSize;
}).observe(canvas, { box: 'device-pixel-content-box' });`,
      },
    ],
    fallback:
      '지원하지 않는 브라우저는 <code>&lt;canvas&gt;</code>의 자식을 숨겨진 대체 콘텐츠로 취급합니다. 따라서 캔버스 렌더링을 켜기 전에 <code>\'content\' in HTMLCanvasElement.prototype</code>으로 지원 여부를 확인해야 합니다. 지원하지 않으면 일반 DOM으로 된 대체 화면을 보여 주거나 HTML 오버레이를 캔버스 위에 띄웁니다. 이 데모는 지원하지 않는 브라우저에서 엽서 폼을 캔버스 밖으로 옮겨 평범한 DOM으로 보여 줍니다.',
    links: [
      { label: '원본 데모 (CodePen)', href: 'https://codepen.io/editor/web-dot-dev/pen/01a20a8f-0429-7d14-afc7-814ea018c9d9/3be05ddc4330c75802ab5dedc5df42ea' },
      { label: '추가 데모 1', href: 'https://chrome.dev/html-in-canvas/' },
      { label: '명세', href: 'https://wicg.github.io/html-in-canvas/' },
      { label: 'Chrome 개발자 문서', href: 'https://developer.chrome.com/docs/web-platform/html-in-canvas' },
    ],
    demo: {
      html: `<main>
  <div class="top">
    <h1>캔버스에 그린 엽서</h1>
    <label class="tilt">기울기
      <input type="range" id="tilt" min="-20" max="20" value="-6">
      <output id="tilt-out" for="tilt">-6°</output>
    </label>
  </div>
  <p class="notice" id="notice" hidden>
    이 브라우저는 HTML-in-Canvas를 지원하지 않으므로 엽서를 일반 DOM으로 보여 줍니다.
  </p>

  <canvas id="canvas" content="drawable">
    <form id="card" class="card" drawable>
      <h2>제주에서 보내는 엽서</h2>
      <label for="to">받는 사람</label>
      <input id="to" value="지민" autocomplete="off">
      <label for="msg">한 줄 메시지</label>
      <input id="msg" value="바다가 정말 파래요!" autocomplete="off">
      <div class="row">
        <button type="button" id="stamp">도장 찍기</button>
        <span>도장 <strong id="count">0</strong>개</span>
      </div>
    </form>
  </canvas>

  <p class="caption">
    그려진 입력란을 클릭해서 글자를 고쳐 보세요. 픽셀로 그린 그림이지만 실제 DOM이라 입력, 선택, 포커스가 그대로 동작합니다.
  </p>
  <p class="caption">paint 이벤트: <strong id="paints">0</strong>회</p>
</main>`,
      css: `:root {
  --ink: #1d2433;
  --muted: #667085;
  color: var(--ink);
  background: #f4f6fb;
}

main {
  max-width: 820px;
  margin: 0 auto;
  padding: 18px 16px 24px;
}

.top {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  justify-content: space-between;
  gap: 8px 16px;
  margin-bottom: 12px;
}

h1 {
  margin: 0;
  font-size: 1.3rem;
}

.tilt {
  display: flex;
  align-items: center;
  gap: 8px;
  color: var(--muted);
  font-size: 0.9rem;
}

.tilt output {
  min-inline-size: 3ch;
  color: var(--ink);
  font-weight: 700;
}

.notice {
  padding: 10px 14px;
  border-radius: 10px;
  background: #fff4e5;
  color: #8a4b00;
}

canvas {
  display: block;
  inline-size: 100%;
  block-size: 360px;
  border-radius: 18px;
  box-shadow: 0 1px 3px rgb(0 0 0 / 0.12);
}

/* 캔버스 안에서 레이아웃되고, paint 이벤트에서 캔버스에 그려지는 실제 폼 */
.card {
  display: grid;
  gap: 4px;
  inline-size: min(280px, 72vw);
  padding: 16px 18px;
  border-radius: 14px;
  background: #fffdf7;
  color: var(--ink);
}

.card h2 {
  margin: 0 0 6px;
  font-size: 1.05rem;
}

.card label {
  color: var(--muted);
  font-size: 0.8rem;
}

.card input {
  padding: 6px 8px;
  border: 1px solid #d8dbe3;
  border-radius: 8px;
  font: inherit;
  font-size: 0.9rem;
}

.card input:focus-visible,
.card button:focus-visible {
  outline: 2px solid #1c7ed6;
  outline-offset: 1px;
}

.row {
  display: flex;
  align-items: center;
  justify-content: space-between;
  margin-top: 8px;
  font-size: 0.85rem;
}

.card button {
  padding: 6px 12px;
  border: 0;
  border-radius: 999px;
  background: #e03131;
  color: #fff;
  font: inherit;
  font-size: 0.85rem;
  cursor: pointer;
}

.caption {
  margin: 10px 0 0;
  color: var(--muted);
  font-size: 0.88rem;
}

.caption strong {
  color: var(--ink);
}`,
      js: `const canvas = document.getElementById('canvas');
const card = document.getElementById('card');
const tiltInput = document.getElementById('tilt');
const paintsEl = document.getElementById('paints');
const stamps = [];
let paints = 0;

if (!('content' in HTMLCanvasElement.prototype)) {
  // 지원하지 않으면 캔버스의 자식은 보이지 않으므로, 폼을 밖으로 꺼내 일반 DOM으로 보여 줍니다.
  canvas.after(card);
  canvas.hidden = true;
  document.getElementById('notice').hidden = false;
} else {
  const ctx = canvas.getContext('2d');

  function drawScene(w, h) {
    const sky = ctx.createLinearGradient(0, 0, 0, h);
    sky.addColorStop(0, '#a5d8ff');
    sky.addColorStop(1, '#e7f5ff');
    ctx.fillStyle = sky;
    ctx.fillRect(0, 0, w, h);
    ctx.fillStyle = '#ffd43b';
    ctx.beginPath();
    ctx.arc(w * 0.85, h * 0.2, 34, 0, Math.PI * 2);
    ctx.fill();
    // 물결 세 줄
    ['#74c0fc', '#4dabf7', '#228be6'].forEach((color, i) => {
      const y = h * (0.68 + i * 0.1);
      ctx.fillStyle = color;
      ctx.beginPath();
      ctx.moveTo(0, h);
      for (let x = 0; x <= w; x += 8) ctx.lineTo(x, y + Math.sin(x / 40 + i) * 8);
      ctx.lineTo(w, h);
      ctx.fill();
    });
  }

  function drawStamp({ x, y, angle }) {
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(angle);
    ctx.strokeStyle = 'rgba(224, 49, 49, 0.8)';
    ctx.fillStyle = 'rgba(224, 49, 49, 0.8)';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.arc(0, 0, 26, 0, Math.PI * 2);
    ctx.stroke();
    ctx.font = '700 13px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('JEJU', 0, 0);
    ctx.restore();
  }

  // drawable 자손이 바뀌거나 requestPaint()를 호출하면 발생합니다.
  canvas.addEventListener('paint', () => {
    paints += 1;
    const w = canvas.clientWidth;
    const h = canvas.clientHeight;
    const scale = canvas.width / w;
    ctx.reset();
    ctx.scale(scale, scale);
    drawScene(w, h);

    ctx.save();
    ctx.translate(w / 2, h / 2);
    ctx.rotate((tiltInput.value * Math.PI) / 180);
    ctx.shadowColor = 'rgba(20, 40, 80, 0.25)';
    ctx.shadowBlur = 24;
    ctx.shadowOffsetY = 10;
    // 실제 폼을 그립니다. 클릭과 포커스 위치도 그려진 자리에 맞춰집니다.
    // 폼 스냅샷은 기기 픽셀 크기라서, 위에서 CSS 픽셀로 맞춘 배율과 겹치지 않도록 그릴 크기를 CSS 픽셀로 지정합니다.
    const cardW = card.offsetWidth;
    const cardH = card.offsetHeight;
    ctx.drawElementImage(card, -cardW / 2, -cardH / 2, cardW, cardH);
    ctx.shadowColor = 'transparent';
    stamps.forEach(drawStamp);
    ctx.restore();

    paintsEl.textContent = paints;
  });

  // 캔버스 픽셀 격자를 기기 배율에 맞추고 다시 그립니다.
  new ResizeObserver((entries) => {
    canvas.width = entries[0].devicePixelContentBoxSize[0].inlineSize;
    canvas.height = entries[0].devicePixelContentBoxSize[0].blockSize;
    canvas.requestPaint();
  }).observe(canvas, { box: 'device-pixel-content-box' });

  tiltInput.addEventListener('input', () => {
    document.getElementById('tilt-out').textContent = tiltInput.value + '°';
    canvas.requestPaint();
  });
}

// DOM 버튼을 누르면 캔버스 API로 도장을 그립니다. 카운트가 바뀌므로 paint가 자동으로 다시 발생합니다.
document.getElementById('stamp').addEventListener('click', () => {
  stamps.push({
    x: card.offsetWidth / 2 - 30 - Math.random() * 16,
    y: -card.offsetHeight / 2 + 26 + Math.random() * 16,
    angle: (Math.random() - 0.5) * 0.8,
  });
  document.getElementById('count').textContent = stamps.length;
  console.log('도장 ' + stamps.length + '개');
});`,
    },
  },
]);
