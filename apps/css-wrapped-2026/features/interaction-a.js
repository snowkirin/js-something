CSSW.add([
  {
    id: 'overscroll-non-scrollable',
    cat: 'interaction',
    name: 'Respect overscroll-behavior on non-scrollable scroll containers',
    ko: '스크롤되지 않는 컨테이너에도 적용되는 overscroll-behavior',
    tagline: '내용이 넘치지 않는 스크롤 컨테이너에서도 스크롤 체이닝을 막아 줍니다.',
    chrome: 144,
    detect: () => CSS.supports('overscroll-behavior', 'contain'),
    detectNote:
      '스크롤되지 않는 컨테이너에서도 동작하는 새 방식은 기능 감지로 구분할 수 없습니다. 그래서 이 배지는 <code>overscroll-behavior</code> 속성 지원 여부만 나타내며, Chrome 144 이전 브라우저에서도 지원으로 표시됩니다.',
    body: [
      '스크롤 컨테이너에 <code>overscroll-behavior: contain</code>을 지정하면, 스크롤이 끝에 닿았을 때 바깥 요소까지 이어서 스크롤되는 현상인 <strong>스크롤 체이닝</strong>을 막을 수 있습니다. 그런데 지금까지는 컨테이너가 실제로 스크롤될 수 있을 때에만 이 속성이 동작했습니다. 다시 말해 내용이 1픽셀 이상 넘쳐야 했습니다.',
      'Chrome 144부터는 스크롤되지 않는 스크롤 컨테이너에도 <code>overscroll-behavior</code>가 적용됩니다. 내용이 아직 넘치지 않는 <code>overflow: auto</code> 요소나 <code>overflow: hidden</code> 요소가 여기에 해당합니다. 작은 변화처럼 보이지만, 덕분에 모달 <code>&lt;dialog&gt;</code>가 열려 있는 동안 루트 요소에 <code>overflow: hidden</code>을 지정하지 않고도 뒤 페이지가 스크롤되지 않게 만들 수 있습니다.',
      '핵심은 <code>dialog::backdrop</code>에 <code>overflow: hidden</code>을 지정하는 것입니다. 이렇게 하면 백드롭이 스크롤되지 않는 스크롤 컨테이너가 되므로, <code>overscroll-behavior: contain</code>이 대화상자와 백드롭에서 일어난 스크롤을 뒤 페이지로 넘기지 않습니다.',
      '데모에서 <strong>모달 열기</strong>를 누른 뒤, 대화상자 안이나 바깥의 어두운 영역에서 마우스 휠을 굴려 보세요. 뒤 페이지의 스크롤 위치가 0px에 그대로 머뭅니다. 대화상자 안의 스위치를 끄면 같은 동작에서 뒤 페이지가 스크롤되는 모습과 비교할 수 있습니다.',
    ],
    syntax: [
      {
        lang: 'css',
        code: `dialog {
  overscroll-behavior: contain;
}

dialog::backdrop {
  overflow: hidden;
  overscroll-behavior: contain;
}`,
      },
    ],
    fallback:
      '이 동작을 지원하지 않는 브라우저에서는 대화상자의 내용이 넘쳐서 실제로 스크롤될 때에만 <code>overscroll-behavior: contain</code>이 적용되고, 백드롭 위에서 스크롤하면 뒤 페이지가 그대로 스크롤됩니다. 새 동작은 기능 감지로 구분할 수 없습니다. 예전 브라우저도 <code>CSS.supports(\'overscroll-behavior\', \'contain\')</code>에 <code>true</code>를 반환하기 때문에, 이 페이지의 지원 표시도 속성 자체의 지원 여부만 보여 줍니다. 따라서 이 기능은 점진적 향상으로 적용하는 것이 좋습니다. 그래도 <code>showModal()</code>은 여전히 포커스를 대화상자 안에 가두고 뒤 페이지를 비활성화하므로, 루트 요소에 <code>overflow: hidden</code>이나 <code>position: fixed</code>를 지정하는 예전 방식보다 안전합니다.',
    links: [
      { label: '원본 데모 (CodePen)', href: 'https://codepen.io/editor/web-dot-dev/pen/01a1f89a-2a57-7b57-962a-53b48682cef8/0c12c46cd4983fa34d36f301bfe60e79' },
      { label: 'MDN 문서', href: 'https://developer.mozilla.org/docs/Web/CSS/Reference/Properties/overscroll-behavior' },
      { label: '명세', href: 'https://drafts.csswg.org/css-overscroll/#overscroll-behavior-properties' },
      { label: 'bram.us 글', href: 'https://www.bram.us/2025/11/25/use-overscroll-behavior-contain-to-prevent-a-page-from-scrolling-while-a-dialog-is-open/' },
    ],
    demo: {
      html: `<div class="bar">
  <strong>뒤 페이지</strong>
  <span class="readout">스크롤 위치 <output class="pos">0</output>px</span>
  <button id="open" class="btn">모달 열기</button>
</div>

<main class="page">
  <p class="notice" id="notice" hidden>이 브라우저는 overscroll-behavior를 지원하지 않습니다.</p>
  <h1>모달 뒤 페이지가 스크롤되지 않게 막기</h1>
  <p class="lead">모달을 연 다음 대화상자 안이나 바깥의 어두운 영역에서 휠을 굴려 보세요. 위쪽의 스크롤 위치가 바뀌지 않으면 스크롤 체이닝이 막힌 것입니다.</p>
  <div id="sections"></div>
</main>

<dialog id="dlg">
  <h2>알림 설정</h2>
  <p>이 대화상자는 내용이 넘치지 않으므로 스크롤되지 않는 스크롤 컨테이너입니다.</p>
  <p class="live">뒤 페이지 스크롤 위치: <output class="pos">0</output>px</p>
  <label class="switch">
    <input type="checkbox" id="guard" checked>
    overscroll-behavior: contain
  </label>
  <form method="dialog"><button class="btn">닫기</button></form>
</dialog>`,
      css: `:root {
  --ink: #1f2433;
  --muted: #5b6275;
  --line: #e4e7ef;
  --soft: #f5f6fb;
  --accent: #4f46e5;
}

body {
  color: var(--ink);
  background: #fff;
}

/* 핵심: 대화상자와 백드롭에서 일어난 스크롤이 뒤 페이지로 이어지지 않게 막습니다. */
dialog {
  overscroll-behavior: contain;
}

dialog::backdrop {
  overflow: hidden;
  overscroll-behavior: contain;
  background: rgb(20 22 40 / 0.55);
}

/* 비교용: 스위치를 끄면 원래 동작으로 돌아갑니다. */
dialog.unguarded,
dialog.unguarded::backdrop {
  overscroll-behavior: auto;
}

.bar {
  position: sticky;
  top: 0;
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 8px 16px;
  padding: 12px 20px;
  background: rgb(255 255 255 / 0.94);
  border-bottom: 1px solid var(--line);
}

.readout {
  margin-right: auto;
  color: var(--muted);
  font-size: 14px;
  font-variant-numeric: tabular-nums;
}

.btn {
  font: inherit;
  font-weight: 600;
  padding: 8px 16px;
  border: 0;
  border-radius: 10px;
  background: var(--accent);
  color: #fff;
  cursor: pointer;
}

.btn:focus-visible {
  outline: 3px solid #a5b4fc;
  outline-offset: 2px;
}

.page {
  max-width: 680px;
  margin: 0 auto;
  padding: 24px 20px 64px;
}

h1 {
  margin: 4px 0 10px;
  font-size: clamp(22px, 4vw, 30px);
  line-height: 1.3;
}

.lead {
  margin: 0 0 8px;
  color: var(--muted);
}

.section {
  margin-top: 14px;
  padding: 16px 20px;
  border: 1px solid var(--line);
  border-radius: 14px;
  background: var(--soft);
}

.section h2 {
  margin: 0 0 4px;
  font-size: 16px;
}

.section p {
  margin: 0;
  color: var(--muted);
  font-size: 14px;
}

dialog {
  width: min(420px, calc(100% - 32px));
  padding: 24px;
  border: 0;
  border-radius: 18px;
  color: var(--ink);
  box-shadow: 0 24px 60px rgb(20 22 40 / 0.3);
}

dialog h2 {
  margin: 0 0 8px;
  font-size: 20px;
}

dialog p {
  margin: 0 0 12px;
  color: var(--muted);
  font-size: 14px;
}

dialog p.live {
  padding: 10px 12px;
  border-radius: 10px;
  background: var(--soft);
  color: var(--ink);
  font-variant-numeric: tabular-nums;
}

.switch {
  display: flex;
  align-items: center;
  gap: 10px;
  margin: 4px 0 18px;
  font: 14px ui-monospace, SFMono-Regular, Menlo, monospace;
}

.switch input {
  width: 18px;
  height: 18px;
  accent-color: var(--accent);
}

.notice {
  padding: 10px 14px;
  border-radius: 10px;
  background: #fff7e0;
  color: #7a5200;
  font-size: 14px;
}`,
      js: `const dlg = document.getElementById('dlg');
const guard = document.getElementById('guard');
const outputs = document.querySelectorAll('.pos');

if (!CSS.supports('overscroll-behavior', 'contain')) {
  document.getElementById('notice').hidden = false;
}

// 스크롤할 수 있도록 뒤 페이지에 내용을 채웁니다.
const topics = [
  '스크롤 체이닝이란?', '예전에는 왜 안 됐을까?', '스크롤되지 않는 스크롤 컨테이너',
  'dialog::backdrop의 역할', 'overflow: hidden 대신', 'showModal()과 inert',
  '스크롤 위치가 그대로입니다', '포커스도 안전합니다', '점진적 향상',
  '레이아웃이 흔들리지 않습니다', 'sticky 요소도 그대로', '마지막 섹션',
];
const sections = document.getElementById('sections');
topics.forEach((title, i) => {
  const section = document.createElement('section');
  section.className = 'section';
  section.innerHTML = '<h2>' + (i + 1) + '. ' + title + '</h2>' +
    '<p>뒤 페이지의 내용입니다. 모달이 열려 있는 동안에는 이 영역이 움직이지 않아야 합니다.</p>';
  sections.append(section);
});

document.getElementById('open').addEventListener('click', () => dlg.showModal());

guard.addEventListener('change', () => {
  dlg.classList.toggle('unguarded', !guard.checked);
  console.log('overscroll-behavior: ' + (guard.checked ? 'contain' : 'auto'));
});

addEventListener('scroll', () => {
  outputs.forEach((o) => { o.textContent = Math.round(scrollY); });
});

addEventListener('scrollend', () => {
  if (dlg.open) console.log('대화상자가 열린 채로 뒤 페이지가 스크롤되었습니다: ' + Math.round(scrollY) + 'px');
});`,
    },
  },

  {
    id: 'scroll-triggered-animations',
    cat: 'interaction',
    name: 'Scroll-Triggered Animations',
    ko: '스크롤 트리거 애니메이션',
    tagline: '요소가 특정 스크롤 범위에 들어오거나 벗어날 때 CSS 애니메이션을 시작하거나 멈춥니다.',
    chrome: null,
    detect: () => CSS.supports('timeline-trigger', '--t view() entry 100% exit 0%') && CSS.supports('animation-trigger', '--t play-forwards play-backwards'),
    body: [
      '2026년에 Baseline이 된 스크롤 기반 애니메이션(Scroll-Driven Animations)은 스크롤한 만큼 애니메이션을 진행하거나 되감습니다. 반면 스크롤 트리거 애니메이션은 특정 스크롤 위치를 지나는 순간 <strong>시간 기반</strong> 애니메이션을 시작합니다. 이런 효과를 만들려고 <code>IntersectionObserver</code>를 쓸 필요 없이, 이제는 CSS만으로 선언할 수 있습니다.',
      '이 기능은 애니메이션 트리거를 바탕으로 동작합니다. 트리거가 활성화되거나 비활성화되면, 애니메이션은 앞으로 재생하기, 거꾸로 재생하기, 일시 정지하기, 초기화하기 중 하나로 반응합니다. 스크롤 트리거 애니메이션에서는 스크롤 기반 애니메이션에서 쓰던 <code>ScrollTimeline</code>과 <code>ViewTimeline</code>이 트리거의 타임라인이 됩니다.',
      '<code>timeline-trigger</code>로 타임라인 소스와 활성화 범위를 가진 이름 있는 트리거를 정의하고, <code>animation-trigger</code>로 그 트리거를 일반 CSS 애니메이션에 연결합니다. 아래 예시에서 <code>.subject</code>가 <code>entry 100% exit 0%</code> 범위 안에 들어오면 <code>--t</code> 트리거가 활성화되어 <code>unclip</code> 애니메이션이 앞으로 재생됩니다(<code>play-forwards</code>). 범위를 벗어나면 트리거가 비활성화되어 애니메이션이 거꾸로 재생됩니다(<code>play-backwards</code>).',
      '데모를 아래로 스크롤해 보세요. 각 카드는 화면 안에 완전히 들어온 순간 0.35초 동안 펼쳐지고, 화면 위쪽으로 벗어나기 시작하면 다시 접힙니다. 스크롤 속도와 상관없이 재생 시간이 늘 같다는 점이 스크롤 기반 애니메이션과 다릅니다. 콘솔에서는 각 카드가 언제 어느 방향으로 재생되는지 확인할 수 있습니다.',
    ],
    syntax: [
      {
        lang: 'css',
        code: `.subject {
  timeline-trigger: --t view() entry 100% exit 0%;
  animation: unclip 0.35s ease-in-out both;
  animation-trigger: --t play-forwards play-backwards;
}`,
      },
    ],
    fallback:
      '지원하지 않는 브라우저는 <code>timeline-trigger</code>와 <code>animation-trigger</code> 선언을 무시합니다. 데모처럼 이 선언들을 <code>@supports</code>로 감싸 두면, 지원하지 않는 브라우저에서는 카드가 애니메이션 없이 그대로 보입니다. 같은 효과가 꼭 필요하다면 예전처럼 <code>IntersectionObserver</code>로 클래스를 바꿔서 애니메이션을 시작하는 방식으로 대신할 수 있습니다. 애니메이션을 디버깅할 때는 Chrome DevTools용 Scroll-Triggered Animations 디버거 확장 프로그램이 도움이 됩니다.',
    links: [
      { label: '원본 데모 (CodePen)', href: 'https://codepen.io/editor/web-dot-dev/pen/01a1f89a-84fb-7fcc-9c2e-4f9ab4261c96/ea1967254c4f761487f210262c30ca7a' },
      { label: '추가 데모 1', href: 'https://codepen.io/bramus/pen/ZYWPRbr' },
      { label: '추가 데모 2', href: 'https://codepen.io/una/pen/ZYWPbxG' },
      { label: 'MDN 문서', href: 'https://developer.mozilla.org/docs/Web/CSS/Guides/Animation_triggers/Using_scroll-triggered_animations' },
      { label: '명세', href: 'https://drafts.csswg.org/animation-triggers-1/#timeline-triggers' },
      { label: 'Chrome 개발자 블로그', href: 'https://developer.chrome.com/blog/scroll-triggered-animations' },
      { label: 'cydstumpel.nl 글', href: 'https://cydstumpel.nl/css-scroll-triggered-animations-are-here-and-i-completely-missed-them/' },
      { label: '디버거 확장 프로그램 (bram.us)', href: 'https://www.bram.us/2026/10/14/scroll-triggered-animations-debugger-devtools-extension/' },
    ],
    demo: {
      html: `<section class="intro">
  <p class="notice" id="notice" hidden>이 브라우저는 스크롤 트리거 애니메이션을 지원하지 않아서 카드가 애니메이션 없이 보입니다.</p>
  <p class="eyebrow">timeline-trigger + animation-trigger</p>
  <h1>아래로 스크롤해 보세요</h1>
  <p>카드가 화면 안에 완전히 들어오면 펼쳐지고, 위로 벗어나기 시작하면 다시 접힙니다.</p>
  <span class="arrow" aria-hidden="true">↓</span>
</section>

<main class="cards">
  <article class="subject" style="--h: 245" data-n="1">
    <b>1</b>
    <div><h2>트리거 정의</h2><p>timeline-trigger로 --t라는 이름의 트리거를 만듭니다.</p></div>
  </article>
  <article class="subject" style="--h: 200" data-n="2">
    <b>2</b>
    <div><h2>활성화 범위</h2><p>entry 100%부터 exit 0%까지가 활성화 범위입니다.</p></div>
  </article>
  <article class="subject" style="--h: 160" data-n="3">
    <b>3</b>
    <div><h2>앞으로 재생</h2><p>범위에 들어오면 play-forwards로 unclip 애니메이션을 재생합니다.</p></div>
  </article>
  <article class="subject" style="--h: 35" data-n="4">
    <b>4</b>
    <div><h2>거꾸로 재생</h2><p>범위를 벗어나면 play-backwards로 애니메이션을 되돌립니다.</p></div>
  </article>
  <article class="subject" style="--h: 330" data-n="5">
    <b>5</b>
    <div><h2>시간 기반</h2><p>스크롤 속도와 상관없이 늘 0.35초 동안 재생됩니다.</p></div>
  </article>
  <article class="subject" style="--h: 280" data-n="6">
    <b>6</b>
    <div><h2>JavaScript 없이</h2><p>IntersectionObserver 없이 CSS 선언만으로 동작합니다.</p></div>
  </article>
</main>

<footer class="outro">끝까지 왔습니다. 다시 위로 스크롤해 보세요.</footer>`,
      css: `body {
  color: #1f2433;
  background: #fff;
}

.intro {
  min-height: 92vh;
  display: grid;
  place-content: center;
  justify-items: center;
  gap: 6px;
  padding: 32px 20px;
  text-align: center;
}

.intro h1 {
  margin: 0;
  font-size: clamp(26px, 5vw, 38px);
}

.intro p {
  margin: 0;
  color: #5b6275;
}

.eyebrow {
  font: 13px ui-monospace, SFMono-Regular, Menlo, monospace;
  color: #4f46e5 !important;
}

.arrow {
  margin-top: 12px;
  font-size: 28px;
  color: #4f46e5;
}

.cards {
  display: grid;
  gap: 28px;
  max-width: 640px;
  margin: 0 auto;
  padding: 0 20px;
}

.subject {
  display: grid;
  grid-template-columns: 96px 1fr;
  align-items: center;
  gap: 20px;
  min-height: 160px;
  padding: 20px;
  border-radius: 20px;
  background: hsl(var(--h) 80% 96%);
  border: 1px solid hsl(var(--h) 60% 86%);
}

.subject b {
  display: grid;
  place-items: center;
  aspect-ratio: 1;
  border-radius: 16px;
  background: linear-gradient(135deg, hsl(var(--h) 85% 62%), hsl(calc(var(--h) + 40) 85% 55%));
  color: #fff;
  font-size: 36px;
}

.subject h2 {
  margin: 0 0 4px;
  font-size: 19px;
}

.subject p {
  margin: 0;
  color: #4a5164;
}

.outro {
  min-height: 70vh;
  display: grid;
  place-items: center;
  padding: 20px;
  color: #5b6275;
}

.notice {
  margin-bottom: 12px !important;
  padding: 10px 14px;
  border-radius: 10px;
  background: #fff7e0;
  color: #7a5200 !important;
  font-size: 14px;
}

/* 카드가 화면에 완전히 들어오면 왼쪽부터 펼칩니다. */
@keyframes unclip {
  from { clip-path: inset(0 100% 0 0 round 20px); }
  to { clip-path: inset(0 0 0 0 round 20px); }
}

@supports (animation-trigger: --t play-forwards) {
  @media (prefers-reduced-motion: no-preference) {
    .subject {
      timeline-trigger: --t view() entry 100% exit 0%;
      animation: unclip 0.35s ease-in-out both;
      /* animation 단축 속성 뒤에 선언해야 초기화되지 않습니다. */
      animation-trigger: --t play-forwards play-backwards;
    }
  }
}`,
      js: `const supported = CSS.supports('timeline-trigger', '--t view() entry 100% exit 0%') &&
  CSS.supports('animation-trigger', '--t play-forwards play-backwards');

if (!supported) {
  document.getElementById('notice').hidden = false;
}

// 트리거에 반응해 애니메이션이 시작될 때마다 재생 방향을 콘솔에 기록합니다.
document.querySelectorAll('.subject').forEach((card) => {
  card.addEventListener('animationstart', () => {
    const forwards = card.getAnimations()[0]?.playbackRate > 0;
    console.log('카드 ' + card.dataset.n + ': ' + (forwards ? 'play-forwards (펼치기)' : 'play-backwards (접기)'));
  });
});`,
    },
  },

  {
    id: 'scroll-state-scrolled',
    cat: 'interaction',
    name: '@scroll-state scrolled support',
    ko: '스크롤 상태 쿼리의 scrolled 지원',
    tagline: '가장 최근에 스크롤한 방향에 따라 하위 요소의 스타일을 바꿉니다.',
    chrome: 144,
    detect: () => {
      // CSS.supports() cannot test a container query feature, so apply one for real:
      // an unscrolled scroll-state container matches scrolled: none only where the feature exists.
      const sheet = new CSSStyleSheet();
      sheet.replaceSync('@container scroll-state(scrolled: none) { .cssw-scrolled-probe { --cssw-scrolled: 1; } }');
      const box = document.createElement('div');
      box.style.cssText = 'position: absolute; width: 10px; height: 10px; overflow: auto; visibility: hidden; container-type: scroll-state';
      const probe = box.appendChild(document.createElement('i'));
      probe.className = 'cssw-scrolled-probe';
      document.adoptedStyleSheets = [...document.adoptedStyleSheets, sheet];
      document.body.append(box);
      try {
        return getComputedStyle(probe).getPropertyValue('--cssw-scrolled').trim() === '1';
      } finally {
        box.remove();
        document.adoptedStyleSheets = document.adoptedStyleSheets.filter((s) => s !== sheet);
      }
    },
    body: [
      'Chrome 144에서 <code>scroll-state</code> 컨테이너 쿼리에 <code>scrolled</code> 기능이 추가되었습니다. 이 쿼리를 사용하면 <code>container-type: scroll-state</code>가 지정된 컨테이너에서 가장 최근에 어느 방향으로 스크롤했는지 감지할 수 있습니다.',
      '마지막으로 아래쪽으로 스크롤했다면 값은 <code>bottom</code>(논리 값으로는 <code>block-end</code>)입니다. 그 밖에도 <code>top</code>(<code>block-start</code>), <code>left</code>(<code>inline-start</code>), <code>right</code>(<code>inline-end</code>)와 축 단위 값인 <code>x</code>, <code>y</code>, <code>block</code>, <code>inline</code>이 있습니다. 컨테이너를 아직 스크롤하지 않았다면 값은 <code>none</code>입니다.',
      '이 쿼리로 “숨는 바(The Hidey Bar)”라는 패턴을 만들 수 있습니다. 페이지 끝 쪽으로 스크롤하는 동안에는 헤더가 화면 밖으로 숨고, 다시 위로 스크롤하면 나타나는 패턴입니다. <code>html</code> 요소를 <code>scroll-state</code> 컨테이너로 만들고, 헤더는 기본적으로 보이게 둡니다. 그리고 <code>@container scroll-state(scrolled: bottom)</code> 쿼리가 참일 때 헤더를 위로 밀어 내고, 움직임은 일반 CSS <code>transition</code>으로 처리합니다.',
      '데모를 아래로 스크롤하면 헤더가 숨고, 조금이라도 위로 스크롤하면 다시 나타납니다. 화면 아래쪽 배지는 JavaScript 없이 같은 쿼리만으로 현재 <code>scrolled</code> 값을 보여 줍니다.',
    ],
    syntax: [
      {
        lang: 'css',
        code: `html {
  container-type: scroll-state;
}

/* 기본으로 보이게 둡니다 */
header {
  position: fixed;
  inset: 0 0 auto;
  transition: translate 0.2s;
  translate: 0 0;

  /* 아래쪽으로 스크롤하면 숨깁니다 */
  @container scroll-state(scrolled: bottom) {
    translate: 0 -100%;
  }
}`,
      },
    ],
    fallback:
      '<code>@container scroll-state(scrolled: bottom)</code>을 지원하지 않는 브라우저에서는 쿼리가 참이 되지 않으므로, 스크롤해도 헤더가 제자리에 그대로 남아 있습니다. 헤더의 기본 상태를 “보이는 상태”로 두었기 때문에 별도의 대체 코드 없이도 사용하는 데 문제가 없습니다. 참고로 <code>scrolled</code> 기능 자체는 <code>CSS.supports()</code>로 감지할 수 없으므로, 이 페이지는 화면 밖에 스크롤되지 않은 <code>scroll-state</code> 컨테이너를 잠시 만들고, <code>@container scroll-state(scrolled: none)</code> 규칙이 실제로 적용되는지 확인해서 지원 여부를 판단합니다.',
    links: [
      { label: '원본 데모 (CodePen)', href: 'https://codepen.io/editor/web-dot-dev/pen/01a1f89a-6e6e-7b63-88b7-abb8f6379419/3e94b617c5373fa9374866ac45499518' },
      { label: 'MDN 문서', href: 'https://developer.mozilla.org/docs/Web/CSS/Guides/Conditional_rules/Container_scroll-state_queries#using_scrolled_queries' },
      { label: '명세', href: 'https://drafts.csswg.org/css-conditional-5/#scrolled' },
      { label: 'bram.us 글', href: 'https://www.bram.us/2025/10/22/solved-by-css-scroll-state-queries-hide-a-header-when-scrolling-down-show-it-again-when-scrolling-up/' },
    ],
    demo: {
      html: `<div class="site-header" role="banner">
  <strong class="logo">스크롤 매거진</strong>
  <nav aria-label="분야">
    <span>홈</span><span>기술</span><span>디자인</span>
  </nav>
</div>

<main>
  <p class="notice" id="notice" hidden>이 브라우저는 scroll-state 컨테이너 쿼리를 지원하지 않아서 헤더가 숨지 않습니다.</p>
  <h1>아래로 스크롤하면 헤더가 숨습니다</h1>
  <p class="lead">위로 조금만 스크롤해도 헤더가 다시 나타납니다. 아래쪽 배지에서 현재 scrolled 값을 확인해 보세요.</p>
  <div id="articles"></div>
</main>

<div class="badge" aria-hidden="true">scrolled: <b class="dir"></b></div>`,
      css: `html {
  container-type: scroll-state;
}

body {
  color: #1f2433;
  background: #fff;
}

/* 기본으로 보이게 둡니다 */
.site-header {
  position: fixed;
  inset: 0 0 auto;
  transition: translate 0.2s;
  translate: 0 0;

  /* 아래쪽으로 스크롤하면 숨깁니다 */
  @container scroll-state(scrolled: bottom) {
    translate: 0 -100%;
  }
}

@media (prefers-reduced-motion: reduce) {
  .site-header { transition: none; }
}

/* 같은 쿼리로 마지막 스크롤 방향을 글자로 보여 줍니다. */
.dir::after { content: "none"; }

@container scroll-state(scrolled: top) {
  .dir::after { content: "top"; }
}

@container scroll-state(scrolled: bottom) {
  .dir::after { content: "bottom"; }
}

.site-header {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 16px;
  height: 60px;
  padding: 0 20px;
  background: #1f2433;
  color: #fff;
  box-shadow: 0 4px 16px rgb(20 22 40 / 0.18);
}

.logo {
  font-size: 17px;
}

nav {
  display: flex;
  gap: 16px;
  font-size: 14px;
  color: #c7cbe0;
}

main {
  max-width: 680px;
  margin: 0 auto;
  padding: 88px 20px 96px;
}

h1 {
  margin: 0 0 8px;
  font-size: clamp(22px, 4vw, 30px);
  line-height: 1.3;
}

.lead {
  margin: 0 0 20px;
  color: #5b6275;
}

article {
  padding: 18px 0;
  border-top: 1px solid #e4e7ef;
}

article h2 {
  margin: 0 0 6px;
  font-size: 18px;
}

article p {
  margin: 0;
  color: #5b6275;
}

.badge {
  position: fixed;
  left: 50%;
  bottom: 16px;
  translate: -50% 0;
  padding: 8px 16px;
  border-radius: 999px;
  background: #eef0ff;
  border: 1px solid #c9ccfb;
  color: #3730a3;
  font: 14px ui-monospace, SFMono-Regular, Menlo, monospace;
}

.notice {
  padding: 10px 14px;
  border-radius: 10px;
  background: #fff7e0;
  color: #7a5200;
  font-size: 14px;
}`,
      js: `if (!CSS.supports('container-type', 'scroll-state')) {
  document.getElementById('notice').hidden = false;
}

// 스크롤할 수 있도록 기사 목록을 채웁니다.
const titles = [
  'CSS만으로 만드는 숨는 헤더', '스크롤 방향을 감지하는 새 방법', 'scroll-state 컨테이너 쿼리 정리',
  '논리 값 block-end와 bottom', '자바스크립트 스크롤 리스너와 작별하기', 'transition으로 부드럽게',
  '지원하지 않는 브라우저에서는?', '모바일 화면을 넓게 쓰는 법', '다음 글 예고',
];
const list = document.getElementById('articles');
titles.forEach((title) => {
  const article = document.createElement('article');
  article.innerHTML = '<h2>' + title + '</h2><p>본문 미리보기입니다. 스크롤 방향이 바뀔 때마다 헤더와 배지가 어떻게 달라지는지 지켜보세요.</p>';
  list.append(article);
});`,
    },
  },

  {
    id: 'element-scoped-view-transitions',
    cat: 'interaction',
    name: 'Element-Scoped View Transitions',
    ko: '요소 범위 뷰 전환',
    tagline: '뷰 전환을 특정 요소 안으로 한정해서, 여러 전환을 동시에 또는 중첩해서 실행합니다.',
    chrome: 147,
    detect: () => 'startViewTransition' in Element.prototype,
    body: [
      '<code>document.startViewTransition()</code>은 문서 전체를 대상으로 뷰 전환을 실행합니다. 그래서 한 번에 하나의 전환만 실행할 수 있고, 전환하는 동안 페이지 전체의 상호작용이 멈추며, <code>::view-transition</code> 레이어가 모든 요소의 위에 올라갑니다. 그 결과 조상 요소의 <code>overflow</code> 잘라내기가 깨지고, 전환 중인 요소가 <code>position: fixed</code> 요소나 팝오버 같은 최상위 레이어 요소를 가리게 됩니다.',
      'Chrome 147부터는 어떤 HTML 요소에서든 <code>startViewTransition()</code>을 직접 호출해서, 같은 문서 안의 전환을 그 요소의 하위 트리로 한정할 수 있습니다. <code>::view-transition</code> 의사 요소 트리가 <code>:root</code> 대신 전환의 루트 요소에 붙기 때문에, 그 바깥의 요소는 계속 조작할 수 있습니다. 여러 전환을 동시에 실행할 수도 있고, 자동으로 적용되는 <code>view-transition-scope: all</code> 덕분에 <code>view-transition-name</code>이 충돌하지 않게 중첩할 수도 있습니다. overflow 잘라내기와 쌓임 순서도 자동으로 유지됩니다.',
      '데모에서 먼저 <strong>알림 열기/닫기</strong>로 최상위 레이어 팝오버를 연 다음 <strong>목록 재정렬</strong>을 눌러 보세요. 전환은 스크롤되는 <code>&lt;ul&gt;</code> 안에서 잘린 채로 실행되고, 열린 팝오버 아래에서 깔끔하게 움직입니다. <strong>두 목록 동시에</strong>를 누르면 두 전환이 서로를 건너뛰지 않고 함께 실행되며, 전환하는 동안에도 <strong>클릭 수 세기</strong> 버튼은 계속 눌립니다.',
    ],
    syntax: [
      {
        lang: 'js',
        code: `const list = document.querySelector("ul");

if ('startViewTransition' in Element.prototype) {
  list.startViewTransition(() => shuffleElements(list));
} else {
  shuffleElements(list);
}`,
      },
    ],
    fallback:
      '지원하지 않는 브라우저에서 <code>element.startViewTransition()</code>을 호출하면 오류가 발생합니다. 따라서 항상 <code>\'startViewTransition\' in Element.prototype</code>으로 기능을 감지하고, 지원하지 않으면 DOM을 바로 갱신하세요. 페이지 전체 전환이어도 괜찮다면 <code>document.startViewTransition()</code>으로 대신할 수도 있습니다. 또는 <code>view-transitions-mock</code>을 사용하면, 지원하지 않는 브라우저에서도 시각 효과 없이 요소 범위 뷰 전환을 폴리필할 수 있습니다.',
    links: [
      { label: '원본 데모 (CodePen)', href: 'https://codepen.io/editor/web-dot-dev/pen/01a1f89a-07c3-7fa8-bd15-6ba883f5636f/45fe32251edeb0bb4fc6d24f23c018ac' },
      { label: 'MDN 문서', href: 'https://developer.mozilla.org/docs/Web/API/View_Transition_API/Using_element-scoped' },
      { label: '명세', href: 'https://drafts.csswg.org/css-view-transitions-2/#additions-to-element-api' },
      { label: 'Chrome 개발자 문서', href: 'https://developer.chrome.com/docs/css-ui/view-transitions/element-scoped-view-transitions' },
    ],
    demo: {
      html: `<p class="notice" id="notice" hidden>이 브라우저는 요소 범위 뷰 전환을 지원하지 않아서 목록이 애니메이션 없이 바뀝니다.</p>

<div class="toolbar">
  <button class="btn" popovertarget="toast">알림 열기/닫기</button>
  <button class="btn" id="both">두 목록 동시에</button>
  <button class="btn ghost" id="count">클릭 수 세기 <b id="clicks">0</b></button>
</div>

<div class="lists">
  <section class="card">
    <div class="card-head">
      <h2>오늘 할 일</h2>
      <button class="btn small" data-list="todo">목록 재정렬</button>
    </div>
    <ul id="todo" class="list" data-name="오늘 할 일">
      <li style="--c: #6366f1">디자인 리뷰</li>
      <li style="--c: #0ea5e9">회의록 정리</li>
      <li style="--c: #10b981">코드 리뷰</li>
      <li style="--c: #f59e0b">배포 준비</li>
      <li style="--c: #ef4444">버그 수정</li>
      <li style="--c: #8b5cf6">문서 작성</li>
      <li style="--c: #14b8a6">테스트 추가</li>
      <li style="--c: #ec4899">회고 준비</li>
    </ul>
  </section>
  <section class="card">
    <div class="card-head">
      <h2>장보기 목록</h2>
      <button class="btn small" data-list="shop">목록 재정렬</button>
    </div>
    <ul id="shop" class="list" data-name="장보기 목록">
      <li style="--c: #f97316">사과</li>
      <li style="--c: #84cc16">브로콜리</li>
      <li style="--c: #eab308">바나나</li>
      <li style="--c: #a855f7">포도</li>
      <li style="--c: #06b6d4">우유</li>
      <li style="--c: #d946ef">딸기</li>
      <li style="--c: #22c55e">시금치</li>
      <li style="--c: #f43f5e">토마토</li>
    </ul>
  </section>
</div>

<div id="toast" popover="manual">
  <strong>최상위 레이어 팝오버</strong>
  <p>목록을 재정렬해도 이 팝오버는 항상 위에 보입니다.</p>
  <button class="btn small" popovertarget="toast" popovertargetaction="hide">닫기</button>
</div>`,
      css: `body {
  padding: 20px;
  color: #1f2433;
  background: #fff;
}

/* 목록 항목마다 DOM 노드를 기준으로 전환 이름을 붙입니다. */
.list li {
  view-transition-name: match-element;
}

/* 범위가 지정된 전환의 의사 요소는 목록 요소에 붙습니다. */
.list::view-transition-group(*) {
  animation-duration: 0.8s;
  animation-timing-function: ease-in-out;
}

@media (prefers-reduced-motion: reduce) {
  .list::view-transition-group(*),
  .list::view-transition-old(*),
  .list::view-transition-new(*) {
    animation: none !important;
  }
}

.toolbar {
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
  margin-bottom: 16px;
}

.btn {
  font: inherit;
  font-weight: 600;
  padding: 8px 14px;
  border: 0;
  border-radius: 10px;
  background: #4f46e5;
  color: #fff;
  cursor: pointer;
}

.btn.ghost {
  background: #eef0ff;
  color: #3730a3;
}

.btn.small {
  padding: 6px 10px;
  font-size: 13px;
}

.btn:focus-visible {
  outline: 3px solid #a5b4fc;
  outline-offset: 2px;
}

.lists {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(260px, 1fr));
  gap: 16px;
}

.card {
  padding: 16px;
  border: 1px solid #e4e7ef;
  border-radius: 16px;
  background: #f7f8fc;
}

.card-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
  margin-bottom: 12px;
}

.card h2 {
  margin: 0;
  font-size: 17px;
}

.list {
  height: 230px;
  margin: 0;
  padding: 8px;
  overflow: auto;
  list-style: none;
  border-radius: 12px;
  background: #fff;
  border: 1px solid #e4e7ef;
}

.list li {
  display: flex;
  align-items: center;
  gap: 10px;
  margin-bottom: 6px;
  padding: 10px 12px;
  border-radius: 10px;
  background: color-mix(in srgb, var(--c) 12%, white);
}

.list li::before {
  content: "";
  width: 10px;
  height: 10px;
  border-radius: 50%;
  background: var(--c);
}

#toast {
  width: min(280px, calc(100% - 40px));
  padding: 16px 18px;
  border: 0;
  border-radius: 14px;
  background: #1f2433;
  color: #fff;
  box-shadow: 0 18px 50px rgb(20 22 40 / 0.35);
}

#toast p {
  margin: 6px 0 12px;
  color: #c7cbe0;
  font-size: 14px;
}

.notice {
  margin: 0 0 16px;
  padding: 10px 14px;
  border-radius: 10px;
  background: #fff7e0;
  color: #7a5200;
  font-size: 14px;
}`,
      js: `const supported = 'startViewTransition' in Element.prototype;
if (!supported) {
  document.getElementById('notice').hidden = false;
}

// 기존 DOM 노드를 옮겨서 순서를 섞습니다. match-element는 노드를 기준으로 이름을 붙이기 때문입니다.
function shuffleElements(list) {
  const items = [...list.children];
  let order = items;
  do {
    order = [...items].sort(() => Math.random() - 0.5);
  } while (order.every((li, i) => li === items[i]));
  order.forEach((li) => list.append(li));
}

function reorder(list) {
  if (!supported) {
    shuffleElements(list);
    return;
  }
  const transition = list.startViewTransition(() => shuffleElements(list));
  // 같은 요소에서 전환을 다시 시작하면 이전 전환은 건너뛰므로 거부를 처리합니다.
  transition.ready.catch(() => {});
  console.log(list.dataset.name + ': 전환 시작');
  transition.finished.then(() => console.log(list.dataset.name + ': 전환 끝'));
}

document.querySelectorAll('[data-list]').forEach((btn) => {
  btn.addEventListener('click', () => reorder(document.getElementById(btn.dataset.list)));
});

document.getElementById('both').addEventListener('click', () => {
  reorder(document.getElementById('todo'));
  reorder(document.getElementById('shop'));
});

let clicks = 0;
document.getElementById('count').addEventListener('click', () => {
  clicks += 1;
  document.getElementById('clicks').textContent = clicks;
});`,
    },
  },

  {
    id: 'css-pseudo-element',
    cat: 'interaction',
    name: 'CSSPseudoElement objects',
    ko: 'CSSPseudoElement 객체',
    tagline: '의사 요소를 JavaScript 객체로 다루고, 이벤트가 어느 의사 요소에서 일어났는지 알려 줍니다.',
    chrome: 147,
    detect: () => 'CSSPseudoElement' in window && 'pseudoTarget' in UIEvent.prototype,
    body: [
      'Chrome 147에 도입된 <code>CSSPseudoElement</code> 인터페이스는 <code>element.pseudo(type)</code>을 통해 의사 요소를 JavaScript의 프록시 객체로 노출합니다. 각 객체에는 <code>type</code>(예: <code>"::before"</code>), 의사 요소를 만든 최종 원본 요소인 <code>element</code>, 바로 위 부모인 <code>parent</code>가 있습니다. 중첩된 의사 요소라면 <code>parent</code>도 <code>CSSPseudoElement</code>일 수 있습니다. 하위 의사 요소를 가져오는 <code>pseudo()</code> 메서드와 <code>getBoxQuads()</code> 같은 위치 계산 메서드도 제공합니다. 다만 Chrome 158에는 아직 <code>getBoxQuads()</code>가 노출되어 있지 않아서, 데모에서는 이 메서드를 사용하지 않습니다.',
      '이와 함께 <code>UIEvent</code>, <code>AnimationEvent</code>, <code>TransitionEvent</code>에 읽기 전용 속성인 <code>pseudoTarget</code>이 추가되었습니다. 이 속성은 이벤트가 일어난 <code>CSSPseudoElement</code>를 반환하고, 해당하는 의사 요소가 없으면 <code>null</code>을 반환합니다. 기존 코드와 호환되도록 <code>event.target</code>은 그대로 원래 요소를 가리킵니다.',
      'Chrome 152에서는 <code>::before</code>, <code>::after</code>, <code>::marker</code>에 더해 <code>::backdrop</code>, <code>::scroll-marker</code>, 뷰 전환 의사 요소까지 지원 범위가 넓어졌습니다. 그래서 <code>&lt;dialog&gt;</code>의 백드롭을 클릭했는지도 쉽게 감지할 수 있습니다.',
      '데모에서 버튼의 글자, 노란 별 아이콘(<code>::before</code>), 빨간 <code>NEW</code> 태그(<code>::after</code>)를 각각 클릭해 보세요. 검사기 패널에 <code>event.target</code>, <code>event.pseudoTarget</code>, <code>parent</code>, <code>element</code> 값이 바로 표시되고, 클릭한 부분이 점선으로 강조됩니다. <strong>대화상자 열기</strong>를 누른 뒤 바깥의 어두운 영역을 클릭하면 <code>::backdrop</code> 클릭을 감지해서 대화상자를 닫습니다.',
    ],
    syntax: [
      {
        lang: 'js',
        code: `const before = btn.pseudo("::before");

btn.addEventListener("click", (event) => {
  if (event.pseudoTarget?.type === "::after") {
    console.log("Clicked ::after on", event.pseudoTarget.element);
  }
});`,
      },
    ],
    fallback:
      '<code>\'CSSPseudoElement\' in window</code>로 기능을 감지하고, 이벤트에서 사용할 때는 <code>\'pseudoTarget\' in UIEvent.prototype</code>도 함께 확인하세요. 지원하지 않는 브라우저에서는 <code>event.pseudoTarget</code>이 <code>undefined</code>이므로 어느 의사 요소를 클릭했는지 구분할 수 없습니다. 지원하지 않는 브라우저에서도 클릭할 수 있는 영역이 필요하다면, 생성된 콘텐츠 대신 실제 DOM 자식 요소를 사용하세요.',
    links: [
      { label: '원본 데모 (CodePen)', href: 'https://codepen.io/editor/web-dot-dev/pen/01a1f899-f1c4-7b4a-83f3-7962fccd1e9d/c3baa7ccee5b3033083f8f51008aa2da' },
      { label: 'MDN 문서', href: 'https://developer.mozilla.org/docs/Web/API/CSSPseudoElement' },
      { label: '명세', href: 'https://drafts.csswg.org/css-pseudo-4/#CSSPseudoElement-interface' },
    ],
    demo: {
      html: `<p class="notice" id="notice" hidden>이 브라우저는 CSSPseudoElement와 event.pseudoTarget을 지원하지 않습니다.</p>

<div class="layout">
  <section class="stage">
    <p class="hint">글자, 별 아이콘, NEW 태그를 각각 클릭해 보세요.</p>
    <button id="btn" class="fancy">구독하기</button>
    <button id="openDlg" class="btn ghost">대화상자 열기</button>
  </section>

  <section class="inspector">
    <h2>이벤트 검사기</h2>
    <dl>
      <dt>event.target</dt><dd id="o-target">-</dd>
      <dt>event.pseudoTarget</dt><dd id="o-pseudo">-</dd>
      <dt>pseudoTarget.type</dt><dd id="o-type">-</dd>
      <dt>pseudoTarget.parent</dt><dd id="o-parent">-</dd>
      <dt>pseudoTarget.element</dt><dd id="o-element">-</dd>
    </dl>
  </section>
</div>

<dialog id="dlg">
  <h2>백드롭 클릭 감지</h2>
  <p>대화상자 바깥의 어두운 영역(::backdrop)을 클릭하면 닫힙니다.</p>
</dialog>`,
      css: `body {
  padding: 20px;
  color: #1f2433;
  background: #fff;
}

.layout {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(280px, 1fr));
  gap: 20px;
  align-items: start;
}

.stage {
  display: grid;
  justify-items: center;
  gap: 20px;
  padding: 28px 20px;
  border: 1px solid #e4e7ef;
  border-radius: 18px;
  background: #f7f8fc;
}

.hint {
  margin: 0;
  color: #5b6275;
  font-size: 14px;
  text-align: center;
}

/* 별 아이콘과 NEW 태그는 의사 요소입니다. */
.fancy {
  display: inline-flex;
  align-items: center;
  gap: 10px;
  padding: 12px 14px 12px 12px;
  border: 0;
  border-radius: 14px;
  background: #1f2433;
  color: #fff;
  font: inherit;
  font-size: 18px;
  font-weight: 600;
  line-height: 1;
  cursor: pointer;
}

.fancy::before {
  content: "★" / "";
  display: inline-grid;
  place-items: center;
  width: 34px;
  height: 34px;
  border-radius: 10px;
  background: #facc15;
  color: #713f12;
  font-size: 18px;
}

.fancy::after {
  content: "NEW";
  padding: 6px 8px;
  border-radius: 8px;
  background: #ef4444;
  font-size: 12px;
  letter-spacing: 0.06em;
}

.fancy:focus-visible,
.btn:focus-visible {
  outline: 3px solid #a5b4fc;
  outline-offset: 3px;
}

.btn {
  font: inherit;
  font-weight: 600;
  padding: 8px 14px;
  border: 0;
  border-radius: 10px;
  cursor: pointer;
}

.btn.ghost {
  background: #eef0ff;
  color: #3730a3;
}

.inspector {
  padding: 18px 20px;
  border: 1px solid #e4e7ef;
  border-radius: 18px;
}

.inspector h2 {
  margin: 0 0 12px;
  font-size: 16px;
}

dl {
  display: grid;
  grid-template-columns: auto 1fr;
  gap: 8px 14px;
  margin: 0;
  font: 13px/1.4 ui-monospace, SFMono-Regular, Menlo, monospace;
}

dt {
  color: #5b6275;
}

dd {
  margin: 0;
  color: #3730a3;
  font-weight: 600;
  overflow-wrap: anywhere;
}

dd.flash {
  animation: flash 0.6s;
}

@keyframes flash {
  from { background: #fde68a; }
}

/* 마지막으로 클릭한 부분을 점선으로 강조합니다. */
.fancy[data-hit="::before"]::before,
.fancy[data-hit="::after"]::after,
.fancy[data-hit="button"] {
  outline: 2px dashed #4f46e5;
  outline-offset: 3px;
}

dialog {
  width: min(360px, calc(100% - 32px));
  padding: 22px;
  border: 0;
  border-radius: 16px;
  box-shadow: 0 24px 60px rgb(20 22 40 / 0.3);
}

dialog h2 {
  margin: 0 0 6px;
  font-size: 18px;
}

dialog p {
  margin: 0;
  color: #5b6275;
}

dialog::backdrop {
  background: rgb(20 22 40 / 0.5);
}

.notice {
  margin: 0 0 16px;
  padding: 10px 14px;
  border-radius: 10px;
  background: #fff7e0;
  color: #7a5200;
  font-size: 14px;
}`,
      js: `const supported = 'CSSPseudoElement' in window && 'pseudoTarget' in UIEvent.prototype;
if (!supported) {
  document.getElementById('notice').hidden = false;
}

const btn = document.getElementById('btn');
const dlg = document.getElementById('dlg');
const fields = {
  target: document.getElementById('o-target'),
  pseudo: document.getElementById('o-pseudo'),
  type: document.getElementById('o-type'),
  parent: document.getElementById('o-parent'),
  element: document.getElementById('o-element'),
};

function describe(value) {
  if (value === undefined) return 'undefined';
  if (value === null) return 'null';
  if (window.CSSPseudoElement && value instanceof CSSPseudoElement) return 'CSSPseudoElement(' + value.type + ')';
  if (value instanceof Element) return '<' + value.localName + (value.id ? '#' + value.id : '') + '>';
  return String(value);
}

function show(event) {
  const pt = event.pseudoTarget;
  const values = {
    target: describe(event.target),
    pseudo: describe(pt),
    type: pt ? pt.type : '-',
    parent: pt ? describe(pt.parent) : '-',
    element: pt ? describe(pt.element) : '-',
  };
  for (const key in fields) {
    fields[key].textContent = values[key];
    fields[key].classList.remove('flash');
    void fields[key].offsetWidth;
    fields[key].classList.add('flash');
  }
  console.log('event.target: ' + values.target + ' / event.pseudoTarget: ' + values.pseudo);
}

// element.pseudo()는 클릭하기 전에도 의사 요소 객체를 돌려줍니다.
if (supported) {
  const before = btn.pseudo('::before');
  console.log('btn.pseudo("::before"): ' + describe(before) + ', element: ' + describe(before.element));
}

btn.addEventListener('click', (event) => {
  show(event);
  btn.dataset.hit = event.pseudoTarget ? event.pseudoTarget.type : 'button';
});

document.getElementById('openDlg').addEventListener('click', () => dlg.showModal());

dlg.addEventListener('click', (event) => {
  if (event.pseudoTarget?.type === '::backdrop') {
    show(event);
    console.log('::backdrop 클릭을 감지해서 대화상자를 닫습니다.');
    dlg.close();
  }
});`,
    },
  },

  {
    id: 'timeline-range-scroll',
    cat: 'interaction',
    name: 'The Named Timeline Range “scroll”',
    ko: '이름 있는 타임라인 범위 scroll',
    tagline: '뷰 진행 타임라인의 바탕이 되는 스크롤 컨테이너의 전체 범위를 가리킵니다.',
    chrome: 147,
    detect: () => CSS.supports('animation-range', 'scroll 0% scroll 100%'),
    body: [
      '뷰 진행 타임라인(<code>view()</code>)에는 이미 <code>cover</code>, <code>contain</code>, <code>entry</code>, <code>exit</code>, <code>entry-crossing</code>, <code>exit-crossing</code> 같은 이름 있는 타임라인 범위가 있습니다. 이 범위들은 대상 요소가 스크롤포트 안에 보이는 구간에 애니메이션을 연결합니다. 하지만 스크롤 컨테이너의 맨 처음이나 맨 끝처럼, 대상이 보이는 구간 바깥의 위치는 가리킬 수 없었습니다.',
      'Chrome 147에 추가된 <code>scroll</code> 범위는 뷰 진행 타임라인의 바탕이 되는 스크롤 컨테이너의 전체 범위를 가리킵니다. <code>scroll 0%</code>는 가장 처음 스크롤 위치이고, <code>scroll 100%</code>는 가장 마지막 스크롤 위치입니다. 따라서 JavaScript로 위치를 계산하거나 <code>cover 10000%</code> 같은 임의의 큰 값을 쓸 필요가 없습니다. 스크롤 기반 애니메이션의 <code>animation-range</code>와 키프레임 선택자, 스크롤 트리거 애니메이션의 <code>timeline-trigger</code>에서 모두 사용할 수 있습니다.',
      '데모 위쪽의 막대 세 개는 가운데의 기준 섹션을 중심으로, 섹션이 보이기 전(<code>scroll 0% entry 0%</code>), 섹션이 보이는 동안(<code>entry 0% exit 100%</code>), 섹션이 지나간 뒤(<code>exit 100% scroll 100%</code>)의 진행률을 각각 보여 줍니다.',
      '아래쪽 두 카드는 모두 <code>entry 50%</code>에서 나타납니다. 활성 범위가 <code>scroll 100%</code>까지인 카드는 화면 위로 지나갔다가 다시 돌아와도 되감기지 않습니다. 반면 <code>exit 100%</code>에서 끝나는 카드는 다시 돌아올 때 등장 애니메이션을 한 번 더 재생합니다. 카드에 표시되는 등장 애니메이션 재생 횟수와 콘솔 기록으로 차이를 확인해 보세요.',
    ],
    syntax: [
      {
        lang: 'css',
        code: `/* 섹션이 보이기 전, 보이는 동안, 지나간 뒤의 진행률을 추적합니다 */
.indicator-before { animation-range: scroll 0% entry 0%; }
.indicator-in { animation-range: entry 0% exit 100%; }
.indicator-after { animation-range: exit 100% scroll 100%; }

/* 한쪽만 끝나는 스크롤 트리거 애니메이션: 스크롤 컨테이너 끝까지 활성 상태를 유지합니다 */
.card {
  timeline-trigger: --reveal view() entry 50% scroll 100%;
  animation: slide-in 0.3s ease-out both;
  animation-trigger: --reveal play-forwards play-backwards;
}`,
      },
    ],
    fallback:
      '<code>scroll</code>을 <code>&lt;timeline-range-name&gt;</code>으로 인식하지 못하는 브라우저는 그 선언을 무시합니다. 효과가 이 범위에 의존한다면, 앞에 대체 범위를 먼저 선언하거나 <code>@supports (animation-range: scroll 0% scroll 100%)</code>로 감싸세요.',
    links: [
      { label: 'MDN 문서', href: 'https://developer.mozilla.org/docs/Web/CSS/Reference/Values/timeline-range-name#scroll' },
      { label: '명세', href: 'https://drafts.csswg.org/scroll-animations-1/#valdef-animation-timeline-range-scroll' },
    ],
    demo: {
      html: `<div class="hud" aria-hidden="true">
  <div class="meter"><span>섹션 전</span><i class="indicator indicator-before"></i></div>
  <div class="meter"><span>섹션 안</span><i class="indicator indicator-in"></i></div>
  <div class="meter"><span>섹션 후</span><i class="indicator indicator-after"></i></div>
</div>

<main>
  <p class="notice" id="notice" hidden>이 브라우저는 scroll 타임라인 범위를 지원하지 않습니다.</p>
  <h1>스크롤하면서 위쪽 막대를 지켜보세요</h1>
  <p class="lead">막대 세 개는 아래의 기준 섹션이 보이기 전, 보이는 동안, 지나간 뒤의 진행률입니다.</p>
  <div class="filler"></div>

  <section class="target">
    <h2>기준 섹션</h2>
    <p>view-timeline: --section</p>
  </section>

  <div class="filler"></div>

  <div class="pair">
    <article class="card reveal-scroll">
      <h2>scroll 100%까지</h2>
      <p>entry 50% scroll 100%</p>
      <p class="count">등장 애니메이션 재생 <b>0</b>회</p>
    </article>
    <article class="card reveal-exit">
      <h2>exit 100%까지</h2>
      <p>entry 50% exit 100%</p>
      <p class="count">등장 애니메이션 재생 <b>0</b>회</p>
    </article>
  </div>

  <p class="tip">카드를 화면 위로 지나가게 스크롤한 다음 다시 올라와 보세요.</p>
  <div class="filler tall"></div>
</main>`,
      css: `body {
  timeline-scope: --section;
  color: #1f2433;
  background: #fff;
}

.target {
  view-timeline: --section;
}

/* 막대 세 개가 같은 뷰 진행 타임라인을 서로 다른 범위로 나눠 씁니다. */
@keyframes fill {
  from { scale: 0 1; }
  to { scale: 1 1; }
}

/* animation 단축 속성이 animation-range를 초기화하지 않도록, 범위는 같은 명시도의 뒤쪽 규칙에서 지정합니다. */
.indicator {
  animation: fill auto linear both;
  animation-timeline: --section;
}

.indicator-before { animation-range: scroll 0% entry 0%; }
.indicator-in { animation-range: entry 0% exit 100%; }
.indicator-after { animation-range: exit 100% scroll 100%; }

/* 한쪽만 끝나는 트리거: scroll 100%까지 활성 상태를 유지합니다. */
@keyframes slide-in {
  from { translate: -40px 0; opacity: 0; }
}

@media (prefers-reduced-motion: no-preference) {
  .reveal-scroll {
    timeline-trigger: --reveal view() entry 50% scroll 100%;
    animation: slide-in 0.3s ease-out both;
    animation-trigger: --reveal play-forwards play-backwards;
  }

  /* 비교용: exit 100%에서 비활성화됩니다. */
  .reveal-exit {
    timeline-trigger: --reveal view() entry 50% exit 100%;
    animation: slide-in 0.3s ease-out both;
    animation-trigger: --reveal play-forwards play-backwards;
  }
}

.hud {
  position: fixed;
  inset: 0 0 auto;
  z-index: 1;
  display: grid;
  grid-template-columns: repeat(3, 1fr);
  gap: 12px;
  padding: 12px 20px;
  background: rgb(255 255 255 / 0.95);
  border-bottom: 1px solid #e4e7ef;
}

.meter {
  display: grid;
  gap: 6px;
  font-size: 13px;
  color: #5b6275;
}

.meter::after {
  content: "";
  grid-area: 2 / 1;
  height: 10px;
  border-radius: 999px;
  background: #eceef5;
}

.meter i {
  grid-area: 2 / 1;
  z-index: 1;
  height: 10px;
  border-radius: 999px;
  background: linear-gradient(90deg, #6366f1, #22d3ee);
  transform-origin: left;
}

main {
  max-width: 640px;
  margin: 0 auto;
  padding: 96px 20px 0;
}

h1 {
  margin: 0 0 8px;
  font-size: clamp(22px, 4vw, 30px);
  line-height: 1.3;
}

.lead,
.tip {
  margin: 0;
  color: #5b6275;
}

.tip {
  margin-top: 24px;
  text-align: center;
  font-size: 14px;
}

.filler {
  height: 520px;
  margin: 24px 0;
  border-radius: 16px;
  background:
    repeating-linear-gradient(#fff 0 22px, #eef0f5 22px 34px) content-box,
    #fff;
  padding: 8px 0;
}

.filler.tall {
  height: 720px;
}

.target {
  display: grid;
  place-content: center;
  min-height: 220px;
  border-radius: 20px;
  background: linear-gradient(135deg, #6366f1, #22d3ee);
  color: #fff;
  text-align: center;
}

.target h2 {
  margin: 0;
  font-size: 26px;
}

.target p {
  margin: 4px 0 0;
  font: 14px ui-monospace, SFMono-Regular, Menlo, monospace;
  opacity: 0.9;
}

.pair {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(220px, 1fr));
  gap: 16px;
}

.card {
  padding: 20px;
  border-radius: 18px;
  border: 1px solid #e4e7ef;
  background: #f7f8fc;
}

.card h2 {
  margin: 0 0 4px;
  font-size: 18px;
}

.card p {
  margin: 0;
  color: #5b6275;
  font: 13px ui-monospace, SFMono-Regular, Menlo, monospace;
}

.card p.count {
  margin-top: 12px;
  font-family: inherit;
  font-size: 14px;
  color: #1f2433;
}

.reveal-scroll { border-color: #a5b4fc; }
.reveal-exit { border-color: #fca5a5; }

.notice {
  margin: 0 0 12px;
  padding: 10px 14px;
  border-radius: 10px;
  background: #fff7e0;
  color: #7a5200;
  font-size: 14px;
}`,
      js: `if (!CSS.supports('animation-range', 'scroll 0% scroll 100%')) {
  document.getElementById('notice').hidden = false;
}

// animationstart는 거꾸로 재생할 때도 발생하므로, 앞으로 재생할 때만 횟수를 셉니다.
document.querySelectorAll('.card').forEach((card) => {
  let plays = 0;
  card.addEventListener('animationstart', () => {
    const forwards = card.getAnimations()[0]?.playbackRate > 0;
    const name = card.querySelector('h2').textContent;
    if (!forwards) {
      console.log(name + ': 트리거 비활성화, 거꾸로 재생');
      return;
    }
    plays += 1;
    card.querySelector('.count b').textContent = plays;
    console.log(name + ': 트리거 활성화, 등장 애니메이션 ' + plays + '번째 재생');
  });
});`,
    },
  },
]);
