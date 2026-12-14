/**
 * The three code editors: a textarea over a highlighted pre, Tab indentation that keeps the
 * native undo history, the one-time keyboard hint, and the copy buttons in the pane headers.
 * The textareas hold the code being edited; get() reads it back.
 */
const ShellEditors = (() => {
  const { $, LANGS, LANG_LABEL, copyText } = ShellUtil;
  const { highlight } = ShellHighlight;

  /**
   * execCommand is deprecated but is still the only way to insert text that the textarea's
   * native undo (Ctrl+Z) can take back; setRangeText is the fallback.
   * @param {HTMLTextAreaElement} ta @param {string} text
   */
  function insertText(ta, text) {
    if (!document.execCommand('insertText', false, text)) {
      ta.setRangeText(text, ta.selectionStart, ta.selectionEnd, 'end');
      ta.dispatchEvent(new Event('input', { bubbles: true }));
    }
  }

  /**
   * Tab indents by two spaces (each selected line when the selection spans lines); Shift+Tab outdents.
   * @param {HTMLTextAreaElement} ta @param {boolean} outdent
   */
  function indent(ta, outdent) {
    const { value, selectionStart: s } = ta;
    let e = ta.selectionEnd;
    const multi = value.slice(s, e).includes('\n');
    if (!outdent && !multi) return insertText(ta, '  ');
    if (multi && value[e - 1] === '\n') e--;
    const lineStart = value.lastIndexOf('\n', s - 1) + 1;
    const block = value.slice(lineStart, e);
    const next = block
      .split('\n')
      .map((line) => (outdent ? line.replace(/^ {1,2}/, '') : `  ${line}`))
      .join('\n');
    if (next === block) return;
    ta.setSelectionRange(lineStart, e);
    insertText(ta, next);
    ta.setSelectionRange(lineStart, lineStart + next.length);
  }

  /**
   * @param {{
   *   onEdit: (lang: Lang, value: string) => void,
   *   hintSeen: () => boolean,
   *   markHintSeen: () => void,
   * }} opts
   */
  function create({ onEdit, hintSeen, markHintSeen }) {
    const section = $('editors');
    const hint = $('editorHint');
    let escArmed = false;
    let hintTimer = 0;

    /** @type {Record<Lang, { ta: HTMLTextAreaElement, set: (value: string) => void }>} */
    const panes = /** @type {any} */ ({});
    for (const lang of LANGS) {
      const ta = /** @type {HTMLTextAreaElement} */ ($(`ed-${lang}`));
      const hl = $(`hl-${lang}`);
      const paint = () => {
        hl.innerHTML = `${highlight(lang, ta.value)}\n`;
      };
      const sync = () => {
        hl.style.transform = `translate(${-ta.scrollLeft}px, ${-ta.scrollTop}px)`;
      };
      ta.addEventListener('input', () => {
        paint();
        sync();
        onEdit(lang, ta.value);
      });
      ta.addEventListener('scroll', sync);
      ta.addEventListener('keydown', onKey);
      ta.addEventListener('focus', showHintOnce);
      ta.addEventListener('blur', () => (escArmed = false));
      panes[lang] = {
        ta,
        set(value) {
          ta.value = value;
          paint();
          ta.scrollTop = 0;
          ta.scrollLeft = 0;
          sync();
        },
      };
    }

    /** Esc then Tab leaves the editor; Tab alone indents. @param {KeyboardEvent} e */
    function onKey(e) {
      if (['Shift', 'Control', 'Alt', 'Meta'].includes(e.key)) return;
      if (e.key === 'Escape') {
        escArmed = true;
        return;
      }
      if (e.key === 'Tab' && !e.ctrlKey && !e.metaKey && !e.altKey) {
        if (escArmed) {
          escArmed = false;
          return;
        }
        e.preventDefault();
        indent(/** @type {HTMLTextAreaElement} */ (e.currentTarget), e.shiftKey);
        return;
      }
      escArmed = false;
    }

    function showHintOnce() {
      if (hintSeen()) return;
      markHintSeen();
      hint.hidden = false;
      hintTimer = setTimeout(() => (hint.hidden = true), 9000);
    }

    function hideHint() {
      clearTimeout(hintTimer);
      hint.hidden = true;
    }

    section.addEventListener('focusout', (e) => {
      if (!section.contains(/** @type {Node | null} */ (e.relatedTarget))) hideHint();
    });

    for (const btn of /** @type {NodeListOf<HTMLElement>} */ (document.querySelectorAll('.copy-btn'))) {
      const lang = /** @type {Lang} */ (btn.dataset.copy);
      btn.addEventListener('click', () => copyText(panes[lang].ta.value, btn, `${LANG_LABEL[lang]} 코드를 복사했습니다.`));
    }

    return {
      /** Replaces the code in all three editors; no input event fires, so this is not an edit. @param {Code} code */
      set(code) {
        for (const lang of LANGS) panes[lang].set(code[lang]);
      },
      /** @returns {Code} */
      get: () => ({ html: panes.html.ta.value, css: panes.css.ta.value, js: panes.js.ta.value }),
      /** @param {Lang} lang */
      focus: (lang) => panes[lang].ta.focus(),
      hideHint,
    };
  }

  return { create };
})();
