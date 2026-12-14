CSSW.add([
  {
    id: 'focusgroup',
    cat: 'ui',
    name: '[focusgroup]',
    ko: 'focusgroup 속성',
    tagline: 'JavaScript 없이 HTML 속성 하나로 "roving tabindex" 키보드 탐색 패턴을 구현합니다.',
    chrome: null,
    detect: () => 'focusGroup' in HTMLElement.prototype,
    body: [
      '툴바, 탭 목록, 메뉴, 라디오 그룹, 리스트박스 같은 복합 위젯은 ARIA Authoring Practices Guide를 따르려면 보통 <strong>roving tabindex</strong> 패턴을 JavaScript로 직접 구현해야 했습니다. 그룹 전체가 <kbd>Tab</kbd> 정지 지점 하나만 차지하고, 그룹 안에서는 방향키로 움직이도록 <code>tabindex</code>를 계속 바꿔 주는 코드가 필요했습니다.',
      '전역 HTML 속성인 <code>focusgroup</code>을 사용하면 이 패턴을 선언적으로 작성할 수 있습니다. 컨테이너에 동작 토큰(<code>toolbar</code>, <code>tablist</code>, <code>radiogroup</code>, <code>listbox</code>, <code>menu</code>, <code>menubar</code>)과 선택적인 수정자(<code>inline</code>, <code>block</code>, <code>wrap</code>, <code>nowrap</code>, <code>nomemory</code>)를 지정하면 됩니다.',
      '그러면 브라우저가 중첩된 래퍼와 Shadow DOM까지 포함해서 순차적으로 포커스할 수 있는 모든 자손을 그룹당 <kbd>Tab</kbd> 정지 지점 하나로 묶습니다. 또한 방향키 탐색을 처리하고, 그룹에 다시 들어오면 마지막으로 포커스했던 항목으로 돌아가며(<code>nomemory</code>를 지정하면 제외됩니다), 명시적인 <code>role</code>이 없는 일반 컨테이너와 <code>&lt;button&gt;</code> 항목에는 최소한의 ARIA 역할을 추론해서 부여합니다.',
      '데모의 편집기 툴바에는 독립적인 <code>focusgroup</code> 컨테이너가 네 개 있습니다. <kbd>Tab</kbd> 키를 누르면 그룹 단위로 건너뛰고, <kbd>←</kbd> / <kbd>→</kbd> 키를 누르면 그룹 안에서 이동합니다. 정렬과 글자 크기 그룹은 <code>nomemory</code>와 <code>focusgroupstart</code>를 함께 사용하므로, 다시 들어오면 마지막 위치가 아니라 현재 선택된 항목에 포커스가 놓입니다.',
    ],
    syntax: [
      {
        lang: 'html',
        code: `<!-- Tab 정지 지점 하나, 가로 방향키 이동, 끝에서 처음으로 순환, 마지막 포커스 기억 -->
<div focusgroup="toolbar wrap" aria-label="Text formatting">
 <button type="button" aria-pressed="false">Bold</button>
 <button type="button" aria-pressed="false">Italic</button>
 <button type="button" aria-pressed="false">Underline</button>
 <button type="button" aria-pressed="false">Strikethrough</button>
</div>

<!-- radio 역할을 추론하고, nomemory + focusgroupstart로 선택된 항목에서 시작 -->
<div focusgroup="radiogroup wrap nomemory" aria-label="Text alignment">
 <button type="button" aria-checked="true" focusgroupstart>Align left</button>
 <button type="button" aria-checked="false">Align center</button>
 <button type="button" aria-checked="false">Align right</button>
</div>`,
      },
      { lang: 'js', code: `'focusGroup' in HTMLElement.prototype` },
    ],
    fallback:
      '<code>focusgroup</code>을 지원하지 않는 브라우저에서도 <code>&lt;button&gt;</code> 같은 기본 컨트롤은 <kbd>Tab</kbd> 키로 계속 도달할 수 있습니다. 다만 방향키 탐색, 그룹당 하나의 Tab 정지 지점, 추론된 ARIA 역할은 제공되지 않습니다. <code>\'focusGroup\' in HTMLElement.prototype</code>으로 지원 여부를 확인하고, 지원하지 않으면 JavaScript로 작성한 roving tabindex 헬퍼와 명시적인 <code>role</code> 속성으로 대체하는 것이 좋습니다. 폴리필도 제공됩니다.',
    links: [
      { label: '원본 데모 (CodePen)', href: 'https://codepen.io/editor/web-dot-dev/pen/01a208e6-3ba8-78c6-af45-2c1d7d81bd53/535f5b90debf9e25ea044a7766a1b756' },
      { label: '추가 데모 1', href: 'https://microsoftedge.github.io/Demos/focusgroup/' },
      { label: '폴리필', href: 'https://github.com/microsoft/polyfills/tree/main/packages/focusgroup' },
      { label: '명세 (Open UI 설명서)', href: 'https://open-ui.org/components/scoped-focusgroup.explainer/' },
      { label: 'Chrome 개발자 블로그', href: 'https://developer.chrome.com/blog/focusgroup-rfc' },
      { label: 'MDN: roving tabindex 기법', href: 'https://developer.mozilla.org/docs/Web/Accessibility/Guides/Keyboard-navigable_JavaScript_widgets#technique_1_roving_tabindex' },
      { label: 'ARIA Authoring Practices Guide', href: 'https://www.w3.org/WAI/ARIA/apg/' },
    ],
    demo: {
      html: `<main class="editor">
  <div class="intro">
    <h1>focusgroup 텍스트 편집기</h1>
    <p class="hint">
      <kbd>Tab</kbd> 키로 네 그룹 사이를 건너뛰고,
      <kbd>←</kbd> <kbd>→</kbd> 키로 그룹 안에서 이동해 보세요.
      <kbd>Space</kbd> 키나 클릭으로 버튼을 누릅니다.
    </p>
    <p class="notice" id="notice" hidden>
      이 브라우저는 focusgroup 속성을 지원하지 않습니다.
      버튼마다 Tab 키를 눌러야 하고, 방향키로는 이동할 수 없습니다.
    </p>
  </div>

  <div class="bar">
    <!-- 그룹 1: 토글 버튼 툴바 -->
    <div focusgroup="toolbar wrap" aria-label="글자 서식" class="group">
      <button type="button" aria-pressed="false" data-style="bold" class="b">굵게</button>
      <button type="button" aria-pressed="false" data-style="italic" class="i">기울임</button>
      <button type="button" aria-pressed="false" data-style="underline" class="u">밑줄</button>
      <button type="button" aria-pressed="false" data-style="strike" class="s">취소선</button>
    </div>

    <!-- 그룹 2: 정렬 라디오 그룹 -->
    <div focusgroup="radiogroup wrap nomemory" aria-label="문단 정렬" class="group" data-prop="align">
      <button type="button" aria-checked="true" focusgroupstart data-default data-value="start">왼쪽</button>
      <button type="button" aria-checked="false" data-value="center">가운데</button>
      <button type="button" aria-checked="false" data-value="end">오른쪽</button>
    </div>

    <!-- 그룹 3: 글자 크기 라디오 그룹 -->
    <div focusgroup="radiogroup wrap nomemory" aria-label="글자 크기" class="group" data-prop="size">
      <button type="button" aria-checked="false" data-value="0.95rem">작게</button>
      <button type="button" aria-checked="true" focusgroupstart data-default data-value="1.15rem">보통</button>
      <button type="button" aria-checked="false" data-value="1.45rem">크게</button>
    </div>

    <!-- 그룹 4: 일회성 작업 버튼 -->
    <div focusgroup="toolbar wrap" aria-label="작업" class="group">
      <button type="button" id="next">예시 바꾸기</button>
      <button type="button" id="reset">초기화</button>
    </div>
  </div>

  <article class="page">
    <p id="doc">키보드만으로도 편하게 쓸 수 있는 툴바는 좋은 편집기의 기본입니다.</p>
  </article>

  <p class="status">현재 포커스: <strong id="status">없음</strong></p>
</main>`,
      css: `:root {
  --ink: #1f2430;
  --muted: #5d6475;
  --line: #d9dce5;
  --accent: #3b5bdb;
  --accent-soft: #e7ecff;
  color: var(--ink);
  background: #f6f7fb;
}

.editor {
  max-width: 760px;
  margin: 0 auto;
  padding: 24px 16px 32px;
}

h1 {
  margin: 0 0 6px;
  font-size: 1.35rem;
}

.hint {
  margin: 0 0 16px;
  color: var(--muted);
}

kbd {
  display: inline-block;
  min-width: 1.6em;
  padding: 0 6px;
  border: 1px solid var(--line);
  border-bottom-width: 2px;
  border-radius: 6px;
  background: #fff;
  font: 600 0.8rem/1.6 ui-monospace, monospace;
  text-align: center;
}

.notice {
  margin: 0 0 16px;
  padding: 10px 14px;
  border-radius: 10px;
  background: #fff4e5;
  color: #8a4b00;
}

.bar {
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
  padding: 10px;
  border: 1px solid var(--line);
  border-radius: 14px 14px 0 0;
  background: #fff;
}

.group {
  display: flex;
  flex-wrap: wrap;
  gap: 4px;
  padding-inline-end: 10px;
  border-inline-end: 1px solid var(--line);
}

.group:last-child {
  border-inline-end: 0;
}

button {
  min-block-size: 2.25rem;
  padding: 0 10px;
  border: 1px solid transparent;
  border-radius: 8px;
  background: transparent;
  color: var(--ink);
  font: inherit;
  font-size: 0.9rem;
  cursor: pointer;
}

button.b { font-weight: 700; }
button.i { font-style: italic; }
button.u { text-decoration: underline; }
button.s { text-decoration: line-through; }

button[aria-pressed="true"],
button[aria-checked="true"] {
  border-color: var(--accent);
  background: var(--accent-soft);
  color: var(--accent);
}

button:focus-visible {
  outline: 3px solid var(--accent);
  outline-offset: 2px;
}

@media (hover: hover) {
  button:not([aria-pressed="true"], [aria-checked="true"]):hover {
    background: #f0f2f8;
  }
}

.page {
  padding: 28px 24px;
  border: 1px solid var(--line);
  border-top: 0;
  border-radius: 0 0 14px 14px;
  background: #fff;
}

#doc {
  margin: 0;
  font-size: var(--size, 1.15rem);
  text-align: var(--align, start);
}

#doc.bold { font-weight: 700; }
#doc.italic { font-style: italic; }
#doc.underline { text-decoration-line: underline; }
#doc.strike { text-decoration-line: line-through; }
#doc.underline.strike { text-decoration-line: underline line-through; }

.status {
  margin: 14px 0 0;
  color: var(--muted);
}

.status strong {
  color: var(--ink);
}

@media (prefers-reduced-motion: no-preference) {
  button {
    transition: background-color 0.15s, border-color 0.15s;
  }
}`,
      js: `const supported = 'focusGroup' in HTMLElement.prototype;
document.getElementById('notice').hidden = supported;

const doc = document.getElementById('doc');
const status = document.getElementById('status');
const samples = [
  '키보드만으로도 편하게 쓸 수 있는 툴바는 좋은 편집기의 기본입니다.',
  'focusgroup 속성 하나가 roving tabindex 스크립트를 대신합니다.',
  '그룹 안에서는 방향키로, 그룹 사이에서는 Tab 키로 이동합니다.',
];
let sample = 0;

// 토글 버튼: aria-pressed를 바꾸고 문단에 서식을 적용합니다.
for (const btn of document.querySelectorAll('[aria-pressed]')) {
  btn.addEventListener('click', () => {
    const on = btn.getAttribute('aria-pressed') !== 'true';
    btn.setAttribute('aria-pressed', String(on));
    doc.classList.toggle(btn.dataset.style, on);
  });
}

// 라디오 그룹: 하나만 선택하고 focusgroupstart를 선택된 항목으로 옮깁니다.
function check(group, btn) {
  for (const b of group.querySelectorAll('button')) {
    const on = b === btn;
    b.setAttribute('aria-checked', String(on));
    b.toggleAttribute('focusgroupstart', on);
  }
  doc.style.setProperty('--' + group.dataset.prop, btn.dataset.value);
}

for (const group of document.querySelectorAll('[data-prop]')) {
  group.addEventListener('click', (event) => {
    const btn = event.target.closest('button');
    if (btn) check(group, btn);
  });
}

document.getElementById('next').addEventListener('click', () => {
  sample = (sample + 1) % samples.length;
  doc.textContent = samples[sample];
});

document.getElementById('reset').addEventListener('click', () => {
  for (const btn of document.querySelectorAll('[aria-pressed]')) btn.setAttribute('aria-pressed', 'false');
  doc.className = '';
  for (const group of document.querySelectorAll('[data-prop]')) {
    check(group, group.querySelector('[data-default]'));
  }
});

// 어느 그룹의 어느 버튼에 포커스가 있는지 보여 줍니다.
document.addEventListener('focusin', (event) => {
  const group = event.target.closest('[focusgroup]');
  status.textContent = group ? group.getAttribute('aria-label') + ' › ' + event.target.textContent : '없음';
});`,
    },
  },
  {
    id: 'select-listbox',
    cat: 'ui',
    name: 'Customizable Select Listbox',
    ko: '커스터마이즈 가능한 select 리스트박스',
    tagline: 'appearance: base-select를 리스트박스 렌더링 모드의 단일 선택과 다중 선택 select에도 적용할 수 있습니다.',
    chrome: null,
    detect: () => CSS.supports('appearance', 'base-select'),
    body: [
      '<code>appearance: base-select</code>로 <code>&lt;select&gt;</code>를 자유롭게 꾸미는 기능은 처음에는 드롭다운 형태의 select에만 적용되었습니다. 이제는 <strong>리스트박스 렌더링 모드</strong>의 <code>&lt;select&gt;</code>에도 적용됩니다. 리스트박스 모드는 <code>multiple</code> 속성을 지정하거나 <code>size</code>를 <code>1</code>보다 크게 지정했을 때(예: <code>&lt;select size="5"&gt;</code>, <code>&lt;select multiple&gt;</code>) 사용됩니다.',
      '리스트박스는 트리거 버튼이나 떠 있는 팝업 없이 문서 흐름 안에 바로 그려지므로, 일반 커스터마이즈 select보다 스타일을 지정하기가 더 간단합니다. <code>::picker(select)</code>, <code>::picker-icon</code>, <code>&lt;selectedcontent&gt;</code>를 연결할 필요가 없고, select 자체를 flex 컨테이너처럼 다루면서 <code>option</code>과 <code>option::checkmark</code>를 꾸미면 됩니다.',
      '데모에서는 두 모드를 나란히 보여 줍니다. 왼쪽은 아이콘과 뒤쪽 체크 배지가 있는 단일 선택 <code>&lt;select size="5"&gt;</code>이고, 오른쪽은 <code>&lt;optgroup&gt;&lt;legend&gt;</code> 제목으로 묶고 <code>::checkmark</code>를 체크박스 모양으로 꾸민 다중 선택 <code>&lt;select multiple size="7"&gt;</code>입니다. 다중 선택 목록에서 <kbd>Ctrl</kbd> 또는 <kbd>⌘</kbd> 키를 누른 채 클릭하면 여러 항목을 선택할 수 있고, 선택 결과는 아래와 콘솔에 표시됩니다.',
    ],
    syntax: [
      {
        lang: 'html',
        code: `<select name="features" multiple size="7" class="custom-listbox">
 <optgroup>
 <legend>Layout &amp; Color</legend>
 <option value="border-shape" selected>
 <span class="option-copy">
 <span class="option-title">border-shape</span>
 <span class="option-desc">Custom geometric borders</span>
 </span>
 </option>
 <!-- ... -->
 </optgroup>
</select>`,
      },
      {
        lang: 'css',
        code: `.custom-listbox {
 appearance: base-select;
 display: flex;
 flex-direction: column;
 gap: 0.35rem;
}

.custom-listbox option::checkmark {
 order: 1;
 margin-inline-start: auto;
 visibility: visible;
 content: "";
}

.custom-listbox option:checked::checkmark {
 content: "✓";
}`,
      },
    ],
    fallback:
      '지원하지 않는 브라우저에서도 기본 모양의 <code>&lt;select&gt;</code> 리스트박스가 정상적으로 동작하도록, 커스텀 CSS는 약간의 JavaScript로 조건을 걸어 적용하는 것이 좋습니다(CSSWG Issue #14915 참고). 데모는 <code>CSS.supports(\'appearance\', \'base-select\')</code>가 참일 때만 <code>&lt;html&gt;</code>에 클래스를 추가하고, 모든 커스텀 스타일을 그 클래스 아래에 작성했습니다. 지원하지 않는 브라우저는 option 안의 태그를 무시하고 텍스트만 보여 주므로, 각 option의 텍스트만으로도 의미가 통하도록 작성해야 합니다.',
    links: [
      { label: '원본 데모 (CodePen)', href: 'https://codepen.io/editor/web-dot-dev/pen/01a20858-63df-7b55-ab40-59e5b6533bfe/755e7d1f729d6a20d5e40ad7208c7750' },
      { label: 'MDN 문서', href: 'https://developer.mozilla.org/docs/Learn_web_development/Extensions/Forms/Customizable_select_listboxes' },
      { label: '명세', href: 'https://html.spec.whatwg.org/multipage/rendering.html#the-select-element-2' },
      { label: 'CSSWG Issue #14915', href: 'https://github.com/w3c/csswg-drafts/issues/14915' },
    ],
    demo: {
      html: `<main>
  <h1>커스터마이즈 가능한 리스트박스</h1>
  <p class="lead">두 select 모두 <code>appearance: base-select</code>로 꾸민 리스트박스입니다.</p>
  <p class="notice" id="notice" hidden>
    이 브라우저는 appearance: base-select를 지원하지 않으므로 기본 모양의 리스트박스를 보여 줍니다.
  </p>

  <div class="grid">
    <section class="panel">
      <label for="theme">테마 <small>단일 선택 · size="5"</small></label>
      <select id="theme" name="theme" size="5" class="custom-listbox single">
        <option value="light" selected>
          <span class="icon" style="--c: #f59f00">☀</span>
          <span class="option-copy">
            <span class="option-title">라이트</span>
            <span class="option-desc">밝은 배경과 어두운 글자</span>
          </span>
        </option>
        <option value="dark">
          <span class="icon" style="--c: #364fc7">☾</span>
          <span class="option-copy">
            <span class="option-title">다크</span>
            <span class="option-desc">눈부심을 줄인 어두운 화면</span>
          </span>
        </option>
        <option value="sepia">
          <span class="icon" style="--c: #a0522d">❦</span>
          <span class="option-copy">
            <span class="option-title">세피아</span>
            <span class="option-desc">종이처럼 따뜻한 색감</span>
          </span>
        </option>
        <option value="contrast">
          <span class="icon" style="--c: #212529">◐</span>
          <span class="option-copy">
            <span class="option-title">고대비</span>
            <span class="option-desc">경계와 글자를 또렷하게</span>
          </span>
        </option>
        <option value="system">
          <span class="icon" style="--c: #2b8a3e">⚙</span>
          <span class="option-copy">
            <span class="option-title">시스템 설정</span>
            <span class="option-desc">운영체제 설정을 따름</span>
          </span>
        </option>
      </select>
      <p class="out">선택: <output id="theme-out" for="theme"></output></p>
    </section>

    <section class="panel">
      <label for="features">관심 있는 기능 <small>다중 선택 · multiple size="7"</small></label>
      <select id="features" name="features" multiple size="7" class="custom-listbox multi">
        <optgroup>
          <legend>레이아웃 &amp; 색상</legend>
          <option value="border-shape" selected>
            <span class="option-copy">
              <span class="option-title">border-shape</span>
              <span class="option-desc">기하학적인 테두리 모양</span>
            </span>
          </option>
          <option value="contrast-color">
            <span class="option-copy">
              <span class="option-title">contrast-color()</span>
              <span class="option-desc">배경에 맞는 글자색 자동 선택</span>
            </span>
          </option>
          <option value="text-fit" selected>
            <span class="option-copy">
              <span class="option-title">text-fit</span>
              <span class="option-desc">줄 너비에 맞춘 글자 크기</span>
            </span>
          </option>
        </optgroup>
        <optgroup>
          <legend>인터랙션</legend>
          <option value="focusgroup">
            <span class="option-copy">
              <span class="option-title">focusgroup</span>
              <span class="option-desc">방향키 탐색을 HTML로</span>
            </span>
          </option>
          <option value="scroll-triggered">
            <span class="option-copy">
              <span class="option-title">스크롤 트리거 애니메이션</span>
              <span class="option-desc">스크롤 위치로 재생 시작</span>
            </span>
          </option>
        </optgroup>
      </select>
      <p class="out">선택: <output id="features-out" for="features"></output></p>
    </section>
  </div>
</main>`,
      css: `:root {
  --ink: #1f2430;
  --muted: #646b7d;
  --line: #dde0e8;
  --accent: #5f3dc4;
  --accent-soft: #f1ecff;
  color: var(--ink);
  background: #f7f7fb;
}

main {
  max-width: 880px;
  margin: 0 auto;
  padding: 24px 16px 32px;
}

h1 {
  margin: 0 0 4px;
  font-size: 1.35rem;
}

.lead {
  margin: 0 0 18px;
  color: var(--muted);
}

.notice {
  padding: 10px 14px;
  border-radius: 10px;
  background: #fff4e5;
  color: #8a4b00;
}

.grid {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(300px, 1fr));
  gap: 18px;
}

.panel {
  display: grid;
  gap: 10px;
  align-content: start;
  padding: 16px;
  border: 1px solid var(--line);
  border-radius: 16px;
  background: #fff;
}

label {
  font-weight: 700;
}

label small {
  margin-inline-start: 6px;
  color: var(--muted);
  font-weight: 400;
}

select {
  inline-size: 100%;
  font: inherit;
}

.out {
  margin: 0;
  color: var(--muted);
  font-size: 0.9rem;
}

output {
  color: var(--ink);
  font-weight: 600;
}

/* 아래 스타일은 base-select를 지원할 때만 적용됩니다 (JS가 클래스를 추가). */
.has-base-select .custom-listbox {
  appearance: base-select;
  display: flex;
  flex-direction: column;
  gap: 0.35rem;
  /* 옵션이 두 줄이라 size로 계산한 기본 높이로는 잘리므로, 내용 높이에 맞춥니다. */
  block-size: auto;
  padding: 6px;
  border: 1px solid var(--line);
  border-radius: 12px;
  background: #fbfbfd;
}

.has-base-select .custom-listbox:focus-visible {
  outline: 3px solid var(--accent);
  outline-offset: 2px;
}

.has-base-select .custom-listbox option {
  flex: none;
  display: flex;
  align-items: center;
  gap: 10px;
  padding: 8px 10px;
  border: 1px solid transparent;
  border-radius: 10px;
}

.has-base-select .custom-listbox option:checked {
  border-color: var(--accent);
  background: var(--accent-soft);
}

.has-base-select .custom-listbox option:focus-visible {
  outline: 2px solid var(--accent);
  outline-offset: -2px;
}

.option-copy {
  display: grid;
}

.option-title {
  font-weight: 600;
}

.option-desc {
  color: var(--muted);
  font-size: 0.8rem;
}

.icon {
  display: grid;
  place-items: center;
  inline-size: 2rem;
  block-size: 2rem;
  flex: none;
  border-radius: 8px;
  background: color-mix(in oklab, var(--c) 14%, white);
  color: var(--c);
  font-size: 1.05rem;
}

/* 체크 표시를 뒤쪽으로 옮기고 항상 보이게 합니다. */
.has-base-select .custom-listbox option::checkmark {
  order: 1;
  margin-inline-start: auto;
  visibility: visible;
  content: "";
}

/* 단일 선택: 선택된 항목에만 동그란 배지 */
.has-base-select .single option::checkmark {
  display: grid;
  place-items: center;
  inline-size: 1.4rem;
  block-size: 1.4rem;
  border-radius: 50%;
  font-size: 0.8rem;
  font-weight: 700;
}

.has-base-select .single option:checked::checkmark {
  content: "✓";
  background: var(--accent);
  color: #fff;
}

/* 다중 선택: 체크박스 모양 */
.has-base-select .multi option::checkmark {
  display: grid;
  place-items: center;
  inline-size: 1.2rem;
  block-size: 1.2rem;
  border: 2px solid #b4b9c7;
  border-radius: 5px;
  font-size: 0.75rem;
  font-weight: 700;
}

.has-base-select .multi option:checked::checkmark {
  content: "✓";
  border-color: var(--accent);
  background: var(--accent);
  color: #fff;
}

.has-base-select .custom-listbox legend {
  padding: 8px 10px 2px;
  color: var(--muted);
  font-size: 0.75rem;
  font-weight: 700;
  letter-spacing: 0.04em;
}

@media (hover: hover) {
  .has-base-select .custom-listbox option:hover {
    background: #f2f3f8;
  }
  .has-base-select .custom-listbox option:checked:hover {
    background: var(--accent-soft);
  }
}

@media (prefers-reduced-motion: no-preference) {
  .has-base-select .custom-listbox option {
    transition: background-color 0.15s, border-color 0.15s;
  }
}`,
      js: `// 지원할 때만 커스텀 스타일을 켭니다. 지원하지 않으면 기본 리스트박스가 그대로 동작합니다.
if (CSS.supports('appearance', 'base-select')) {
  document.documentElement.classList.add('has-base-select');
} else {
  document.getElementById('notice').hidden = false;
}

function show(select) {
  const names = Array.from(select.selectedOptions, (option) =>
    (option.querySelector('.option-title') || option).textContent.trim()
  );
  document.getElementById(select.id + '-out').textContent = names.join(', ') || '없음';
  return names;
}

for (const select of document.querySelectorAll('.custom-listbox')) {
  show(select);
  select.addEventListener('change', () => {
    console.log(select.name + ':', show(select));
  });
}`,
    },
  },
]);
