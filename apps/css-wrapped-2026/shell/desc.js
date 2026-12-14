/** The description column: a feature's explanation, support badges, syntax snippets and links. */
const ShellDesc = (() => {
  const { $, el, icon, richEl, copyText, LANG_LABEL } = ShellUtil;
  const { highlight } = ShellHighlight;

  /** @param {Lang} lang @param {string} src */
  function snippet(lang, src) {
    const box = el('div', 'snippet');
    box.dataset.lang = lang;
    const head = el('div', 'snippet-head');
    const label = LANG_LABEL[lang];
    const copy = el('button', 'icon-btn');
    copy.type = 'button';
    copy.setAttribute('aria-label', `${label} 문법 예시 복사`);
    copy.title = '복사';
    copy.append(icon('copy'));
    copy.addEventListener('click', () => copyText(src, copy, `${label} 문법 예시를 복사했습니다.`));
    head.append(el('span', 'mark'), el('span', '', label), copy);
    const pre = el('pre');
    const codeEl = el('code');
    codeEl.innerHTML = highlight(lang, src);
    pre.append(codeEl);
    box.append(head, pre);
    return box;
  }

  /** @param {{ categories: Category[], supported: Map<string, boolean> }} opts */
  function create({ categories, supported }) {
    const desc = $('desc');
    const descBody = $('descBody');
    const catKo = new Map(categories.map((c) => [c.key, c.ko]));

    /** @param {Feature} f */
    function render(f) {
      const ok = supported.get(f.id);
      /** @type {Node[]} */
      const body = [];
      body.push(el('p', 'desc-cat', catKo.get(f.cat)));
      const h2 = el('h2', '', f.ko);
      h2.id = 'descTitle';
      body.push(h2);
      const name = el('p', 'desc-name');
      name.append(el('code', '', f.name));
      body.push(name);
      body.push(richEl('p', 'desc-tagline', f.tagline));

      const badges = el('div', 'badges');
      if (f.chrome != null) badges.append(el('span', 'chip', `Chrome ${f.chrome}`));
      const sup = el('span', `chip ${ok ? 'chip-yes' : 'chip-no'}`);
      sup.append(icon(ok ? 'check' : 'x'), el('span', '', ok ? '이 브라우저에서 지원됨' : '이 브라우저에서 지원하지 않음'));
      badges.append(sup);
      body.push(badges);
      if (f.detectNote) body.push(richEl('p', 'desc-note', f.detectNote));

      if (f.simulated) {
        const note = el('div', 'notice');
        note.setAttribute('role', 'note');
        const text = el('div');
        text.append(el('strong', '', '미리보기 안내'), richEl('p', '', f.simulated));
        note.append(icon('info'), text);
        body.push(note);
      }

      for (const para of f.body) body.push(richEl('p', 'desc-text', para));

      if (f.syntax.length) {
        body.push(el('h3', '', '핵심 문법'));
        for (const s of f.syntax) body.push(snippet(s.lang, s.code));
      }

      body.push(el('h3', '', '지원하지 않는 브라우저에서는'), richEl('p', 'desc-text', f.fallback));

      if (f.links.length) {
        body.push(el('h3', '', '더 알아보기'));
        const ul = el('ul', 'links');
        for (const link of f.links) {
          const a = el('a');
          a.href = link.href;
          a.target = '_blank';
          a.rel = 'noopener noreferrer';
          a.append(el('span', '', link.label), icon('ext'), el('span', 'sr-only', '(새 창에서 열림)'));
          const li = el('li');
          li.append(a);
          ul.append(li);
        }
        body.push(ul);
      }

      descBody.replaceChildren(...body);
      desc.scrollTop = 0;
    }

    /** @param {string} message */
    const showEmpty = (message) => descBody.replaceChildren(el('p', 'desc-empty', message));

    return { render, showEmpty };
  }

  return { create };
})();
