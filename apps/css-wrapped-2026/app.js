/**
 * App shell for the CSS Wrapped 2026 playground. Classic script that runs after
 * registry.js and features/*.js; it only reads window.CSSW and never assumes any
 * particular feature file loaded.
 */
(() => {
  'use strict';

  const LANGS = ['html', 'css', 'js'];
  const LANG_LABEL = { html: 'HTML', css: 'CSS', js: 'JS' };
  const LAYOUTS = ['top', 'left', 'right'];
  const LEVELS = ['log', 'info', 'warn', 'error'];
  const LEVEL_LABEL = { log: '로그', info: '정보', warn: '경고', error: '오류' };
  const PREFS_KEY = 'cssw:prefs';
  const DRAFT_PREFIX = 'cssw:draft:';
  const PENDING_KEY = 'cssw:pending';
  const AUTORUN_MS = 600;
  const STUCK_MS = 3000;
  const STUCK_RETRIES = 5;
  const CONSOLE_LIMIT = 300;
  const SPLIT_MIN = 0.15;
  const SPLIT_MAX = 0.85;
  // Editors' share of the work area; under half so the preview gets the larger part.
  const SPLIT_DEFAULT = 0.4;
  const APP_TITLE = 'CSS Wrapped 2026 플레이그라운드';

  const $ = (id) => document.getElementById(id);

  function el(tag, className, text) {
    const node = document.createElement(tag);
    if (className) node.className = className;
    if (text != null) node.textContent = text;
    return node;
  }

  function icon(name, className = 'ic') {
    const ns = 'http://www.w3.org/2000/svg';
    const svg = document.createElementNS(ns, 'svg');
    svg.setAttribute('class', className);
    svg.setAttribute('aria-hidden', 'true');
    const use = document.createElementNS(ns, 'use');
    use.setAttribute('href', `#i-${name}`);
    svg.append(use);
    return svg;
  }

  // ---------- storage: every access may throw (private mode, sandboxed frames) ----------
  const store = {
    get(key) {
      try {
        const raw = localStorage.getItem(key);
        return raw == null ? null : JSON.parse(raw);
      } catch {
        return null;
      }
    },
    set(key, value) {
      try {
        localStorage.setItem(key, JSON.stringify(value));
      } catch {}
    },
    del(key) {
      try {
        localStorage.removeItem(key);
      } catch {}
    },
  };

  /** @returns {{layout:string, autorun:boolean, desc:boolean, collapsed:Record<string,boolean>, split:number, tab:string, consoleOpen:boolean, hintSeen:boolean}} */
  function loadPrefs() {
    const p = store.get(PREFS_KEY) ?? {};
    const c = p.collapsed ?? {};
    return {
      layout: LAYOUTS.includes(p.layout) ? p.layout : 'top',
      autorun: typeof p.autorun === 'boolean' ? p.autorun : true,
      desc: typeof p.desc === 'boolean' ? p.desc : true,
      collapsed: Object.fromEntries(LANGS.map((l) => [l, c[l] === true])),
      split: typeof p.split === 'number' && p.split >= SPLIT_MIN && p.split <= SPLIT_MAX ? p.split : SPLIT_DEFAULT,
      tab: LANGS.includes(p.tab) ? p.tab : 'html',
      consoleOpen: p.consoleOpen === true,
      hintSeen: p.hintSeen === true,
    };
  }

  // ---------- syntax highlighting: tiny regex tokenizers, output is escaped HTML ----------
  const esc = (s) => s.replace(/[&<>]/g, (c) => (c === '&' ? '&amp;' : c === '<' ? '&lt;' : '&gt;'));
  const wrap = (cls, s) => (s ? `<span class="t-${cls}">${esc(s)}</span>` : '');

  /** Runs a global regex over src; classify(match) returns markup, gaps are escaped as plain text. */
  function scan(src, re, classify) {
    let out = '';
    let last = 0;
    for (const m of src.matchAll(re)) {
      out += esc(src.slice(last, m.index)) + classify(m);
      last = m.index + m[0].length;
    }
    return out + esc(src.slice(last));
  }

  const JS_KW = new Set(
    'async await break case catch class const continue debugger default delete do else export extends finally for function if import in instanceof let new of return static super switch this throw try typeof var void while with yield'.split(' '),
  );
  const JS_LIT = new Set(['true', 'false', 'null', 'undefined', 'NaN', 'Infinity']);
  const JS_RE =
    /(\/\/[^\n]*|\/\*[\s\S]*?(?:\*\/|$))|("(?:[^"\\\n]|\\.)*"?|'(?:[^'\\\n]|\\.)*'?|`(?:[^`\\]|\\[\s\S])*`?)|(\b(?:0[xob][\da-f_]+|\d[\d_]*(?:\.\d*)?(?:e[+-]?\d+)?)n?\b|\.\d+\b)|([a-z_$][\w$]*)|([{}()[\];,.<>=+\-*/%!&|?:^~])/gi;

  function highlightJS(src) {
    return scan(src, JS_RE, (m) => {
      const [t, com, str, num, id] = m;
      if (com) return wrap('com', t);
      if (str) return wrap('str', t);
      if (num) return wrap('num', t);
      if (id) {
        if (JS_KW.has(t)) return wrap('kw', t);
        if (JS_LIT.has(t)) return wrap('num', t);
        const end = m.index + t.length;
        if (/^\s*\(/.test(src.slice(end, end + 40))) return wrap('fn', t);
        if (src[m.index - 1] === '.') return wrap('prop', t);
        return esc(t);
      }
      return wrap('pun', t);
    });
  }

  const CSS_RE =
    /(\/\*[\s\S]*?(?:\*\/|$))|("(?:[^"\\\n]|\\.)*"?|'(?:[^'\\\n]|\\.)*'?)|(@[\w-]+)|(!important\b)|(#[\w-]+)|(-?(?:\d+\.?\d*|\.\d+)(?:[a-z%]+)?)|(--[\w-]+|-?[a-z_][\w-]*)|([{}();:])/gi;
  const PROP_AHEAD = /\s*:[^{};]*(?:[;}]|$)/y;
  const COLON_AHEAD = /\s*:/y;
  const ahead = (re, src, at) => ((re.lastIndex = at), re.test(src));

  function highlightCSS(src) {
    let depth = 0;
    let paren = 0;
    let inValue = false;
    let afterProp = false;
    let prelude = false;
    return scan(src, CSS_RE, (m) => {
      const [t, com, str, at, imp, hash, num, id] = m;
      if (com) return wrap('com', t);
      if (str) return wrap('str', t);
      if (at) {
        prelude = true;
        return wrap('kw', t);
      }
      if (imp) return wrap('kw', t);
      if (hash) return wrap(inValue ? 'num' : 'sel', t);
      if (num) return wrap('num', t);
      if (id) {
        const end = m.index + t.length;
        const call = src[end] === '(';
        if (inValue) return wrap(call ? 'fn' : t.startsWith('--') ? 'prop' : 'val', t);
        if (paren > 0 ? ahead(COLON_AHEAD, src, end) : depth > 0 && ahead(PROP_AHEAD, src, end)) {
          afterProp = true;
          return wrap('prop', t);
        }
        if (src[m.index - 1] === ':') return wrap('pseudo', t);
        if (call) return wrap('fn', t);
        return wrap(prelude ? 'val' : 'sel', t);
      }
      switch (t) {
        case '{':
          depth++;
          inValue = afterProp = prelude = false;
          break;
        case '}':
          depth = Math.max(0, depth - 1);
          inValue = afterProp = false;
          break;
        case ';':
          inValue = afterProp = prelude = false;
          break;
        case ':':
          if (afterProp) inValue = true;
          afterProp = false;
          break;
        case '(':
          paren++;
          break;
        case ')':
          paren = Math.max(0, paren - 1);
          if (prelude) inValue = false;
          break;
      }
      return wrap('pun', t);
    });
  }

  const HTML_RE =
    /(<!--[\s\S]*?(?:-->|$))|(<!doctype[^>]*>?)|(<\/?)([a-z][\w:-]*)((?:\s+[^\s=>\/]+(?:\s*=\s*(?:"[^"]*"?|'[^']*'?|[^\s>]+))?)*)(\s*\/?>)?|(&#?\w+;)/gi;
  const ATTR_RE = /(\s+)([^\s=>\/]+)(?:(\s*=\s*)("[^"]*"?|'[^']*'?|[^\s>]+))?/g;

  const attrMarkup = (attrs) => scan(attrs, ATTR_RE, ([, sp, name, eq, val]) => esc(sp) + wrap('attr', name) + wrap('pun', eq) + wrap('str', val));

  /** HTML, with the contents of style and script elements highlighted as CSS and JS. */
  function highlightHTML(src) {
    const re = new RegExp(HTML_RE.source, 'gi');
    let out = '';
    let last = 0;
    let m;
    while ((m = re.exec(src))) {
      const [t, com, doctype, open, name, attrs, close, ent] = m;
      out += esc(src.slice(last, m.index));
      if (com || doctype) out += wrap('com', t);
      else if (ent) out += wrap('ent', t);
      else out += wrap('pun', open) + wrap('tag', name) + attrMarkup(attrs) + wrap('pun', close);
      last = re.lastIndex;
      const tag = name?.toLowerCase();
      if (open === '<' && close && (tag === 'style' || tag === 'script')) {
        const endTag = src.toLowerCase().indexOf(`</${tag}`, last);
        const end = endTag < 0 ? src.length : endTag;
        out += (tag === 'style' ? highlightCSS : highlightJS)(src.slice(last, end));
        last = re.lastIndex = end;
      }
    }
    return out + esc(src.slice(last));
  }

  const highlighters = { html: highlightHTML, css: highlightCSS, js: highlightJS };
  const highlight = (lang, src) => highlighters[lang](src);

  /** A rich field: registry.js validated that its only markup is <code>, <strong> and <kbd>. */
  function richEl(tag, className, html) {
    const node = el(tag, className);
    node.innerHTML = html;
    return node;
  }

  /** The text a rich field reads as: tags dropped, entities decoded. */
  function plainText(html) {
    const t = document.createElement('template');
    t.innerHTML = html;
    return t.content.textContent;
  }

  // ---------- environment ----------
  function chromeMajor() {
    const brands = navigator.userAgentData?.brands ?? [];
    const b = brands.find((x) => x.brand === 'Google Chrome') ?? brands.find((x) => x.brand === 'Chromium');
    if (b && Number(b.version)) return Number(b.version);
    const m = navigator.userAgent.match(/(?:Chrome|CriOS)\/(\d+)/);
    return m ? Number(m[1]) : null;
  }
  const isMac = /Mac|iPhone|iPad/.test(navigator.userAgentData?.platform ?? navigator.platform ?? '');

  function detect(f) {
    try {
      return !!f.detect();
    } catch (err) {
      console.error(`[CSSW] ${f.id}: detect() threw`, err);
      return false;
    }
  }

  // ---------- startup ----------
  function start() {
    const CSSW = window.CSSW;
    if (!CSSW || typeof CSSW.buildDoc !== 'function') throw new Error('registry.js를 불러오지 못했습니다.');

    const features = CSSW.features;
    const byId = new Map(features.map((f) => [f.id, f]));
    const { sandboxFor } = CSSW;
    /** Id of a same-origin run that never finished loading last time (the tab likely hung on it). */
    const pendingAtStart = store.get(PENDING_KEY);
    store.del(PENDING_KEY);
    const supported = new Map(features.map((f) => [f.id, detect(f)]));
    const catKo = new Map(CSSW.categories.map((c) => [c.key, c.ko]));
    const prefs = loadPrefs();
    const narrowMq = matchMedia('(max-width: 759px)');
    const drawerMq = matchMedia('(max-width: 1199px)');

    /** Drafts live in memory first, mirrored to storage, so editing still works without storage. */
    const drafts = new Map();
    for (const f of features) {
      const d = store.get(DRAFT_PREFIX + f.id);
      if (d && LANGS.every((l) => typeof d[l] === 'string')) drafts.set(f.id, { html: d.html, css: d.css, js: d.js });
    }

    const ui = {
      work: $('work'),
      editors: $('editors'),
      splitter: $('splitter'),
      frameHost: $('frameHost'),
      frameStatus: $('frameStatus'),
      frameStatusMsg: $('frameStatusMsg'),
      frameStatusRun: $('frameStatusRun'),
      sideList: $('sideList'),
      sideEmpty: $('sideEmpty'),
      search: $('search'),
      sidebar: $('sidebar'),
      scrim: $('scrim'),
      menuBtn: $('menuBtn'),
      desc: $('desc'),
      descBody: $('descBody'),
      curKo: $('curKo'),
      curName: $('curName'),
      supportSum: $('supportSum'),
      runBtn: $('runBtn'),
      runKbd: $('runKbd'),
      autorunBtn: $('autorunBtn'),
      resetBtn: $('resetBtn'),
      descBtn: $('descBtn'),
      prevBtn: $('prevBtn'),
      nextBtn: $('nextBtn'),
      layoutBtns: [...document.querySelectorAll('#layoutGroup .seg-btn')],
      console: $('console'),
      consoleToggle: $('consoleToggle'),
      consoleBody: $('consoleBody'),
      consoleList: $('consoleList'),
      consoleCount: $('consoleCount'),
      consoleClear: $('consoleClear'),
      hint: $('editorHint'),
      toast: $('toast'),
      toastMsg: $('toastMsg'),
      toastAction: $('toastAction'),
      status: $('status'),
      footer: document.querySelector('.footer'),
    };

    let current = null;
    const code = { html: '', css: '', js: '' };
    let frame = null;
    let runSeq = 0;
    let stuckTimer = 0;
    let autorunTimer = 0;
    let errorCount = 0;
    let toastTimer = 0;
    let toastUndo = null;
    let escArmed = false;
    let hintTimer = 0;

    const savePrefs = () => store.set(PREFS_KEY, prefs);
    const announce = (text) => {
      ui.status.textContent = '';
      requestAnimationFrame(() => (ui.status.textContent = text));
    };
    const original = (f) => ({ html: f.demo.html, css: f.demo.css, js: f.demo.js });

    // ----- top bar summary -----
    const supportCount = [...supported.values()].filter(Boolean).length;
    const major = chromeMajor();
    ui.supportSum.textContent = `이 브라우저 지원 ${supportCount}/${features.length}${major ? ` · Chrome ${major}` : ''}`;
    if (isMac) ui.runKbd.textContent = '⌘ Enter';
    ui.runBtn.title = `미리보기 실행 (${isMac ? '⌘' : 'Ctrl'}+Enter)`;

    // ----- sidebar -----
    const sideItems = new Map();
    const catGroups = [];
    function buildSidebar() {
      const frag = document.createDocumentFragment();
      for (const cat of CSSW.categories) {
        const items = features.filter((f) => f.cat === cat.key);
        if (!items.length) continue;
        const section = el('section', 'cat');
        const headingId = `cat-${cat.key}`;
        const title = el('h2', 'cat-title');
        title.id = headingId;
        const count = el('span', 'cat-count', String(items.length));
        count.setAttribute('aria-label', `${items.length}개`);
        title.append(el('span', '', cat.ko), count);
        const list = el('ul', 'cat-list');
        list.setAttribute('aria-labelledby', headingId);
        for (const f of items) {
          const li = el('li');
          const a = el('a', 'side-link');
          a.href = `#${f.id}`;
          const ok = supported.get(f.id);
          const sup = el('span', `sup ${ok ? 'sup-yes' : 'sup-no'}`);
          sup.title = ok ? '이 브라우저에서 지원됨' : '이 브라우저에서 지원하지 않음';
          sup.append(icon(ok ? 'check' : 'x'), el('span', 'sr-only', ok ? '지원됨,' : '지원하지 않음,'));
          const text = el('span', 'side-text');
          text.append(el('span', 'side-ko', f.ko));
          if (f.chrome != null) text.append(el('span', 'side-meta', `Chrome ${f.chrome}`));
          const edited = el('span', 'side-edited', '수정됨');
          edited.hidden = !drafts.has(f.id);
          a.append(sup, text, edited);
          li.append(a);
          list.append(li);
          sideItems.set(f.id, { li, a, edited, haystack: [f.ko, f.name, plainText(f.tagline)].join('\n').toLowerCase() });
        }
        section.append(title, list);
        catGroups.push({ section, count, items });
        frag.append(section);
      }
      ui.sideList.replaceChildren(frag);
    }

    function filterSidebar() {
      const q = ui.search.value.trim().toLowerCase();
      let total = 0;
      for (const g of catGroups) {
        let n = 0;
        for (const f of g.items) {
          const item = sideItems.get(f.id);
          const hit = !q || item.haystack.includes(q);
          item.li.hidden = !hit;
          if (hit) n++;
        }
        g.section.hidden = n === 0;
        g.count.textContent = String(n);
        g.count.setAttribute('aria-label', `${n}개`);
        total += n;
      }
      ui.sideEmpty.hidden = total > 0;
    }

    /** Scrolls only the list, never the page: the list may sit in an off-screen drawer. */
    function revealInList(node) {
      if (!node) return;
      const r = node.getBoundingClientRect();
      const box = ui.sideList.getBoundingClientRect();
      if (r.top < box.top || r.bottom > box.bottom) ui.sideList.scrollTop += r.top - box.top - (box.height - r.height) / 2;
    }

    const paintEdited = (id) => {
      const item = sideItems.get(id);
      if (item) item.edited.hidden = !drafts.has(id);
    };

    // ----- drawer (sidebar on medium and narrow screens) -----
    function setNav(open) {
      const wasOpen = document.body.classList.contains('nav-open');
      const isOpen = open && drawerMq.matches;
      document.body.classList.toggle('nav-open', isOpen);
      ui.menuBtn.setAttribute('aria-expanded', String(isOpen));
      ui.menuBtn.setAttribute('aria-label', isOpen ? '기능 목록 닫기' : '기능 목록 열기');
      ui.scrim.hidden = !isOpen;
      for (const node of [ui.work, ui.desc, ui.footer]) node.inert = isOpen;
      if (isOpen) ui.search.focus();
      else if (wasOpen && ui.sidebar.contains(document.activeElement)) ui.menuBtn.focus();
    }

    // ----- editors -----
    const editors = {};
    for (const lang of LANGS) {
      const ta = $(`ed-${lang}`);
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
      ta.addEventListener('keydown', onEditorKey);
      ta.addEventListener('focus', showHintOnce);
      ta.addEventListener('blur', () => (escArmed = false));
      editors[lang] = {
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

    function insertText(ta, text) {
      if (!document.execCommand('insertText', false, text)) {
        ta.setRangeText(text, ta.selectionStart, ta.selectionEnd, 'end');
        ta.dispatchEvent(new Event('input', { bubbles: true }));
      }
    }

    /** Tab indents by two spaces (each selected line when the selection spans lines); Shift+Tab outdents. */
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

    function onEditorKey(e) {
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
        indent(e.currentTarget, e.shiftKey);
        return;
      }
      escArmed = false;
    }

    function showHintOnce() {
      if (prefs.hintSeen) return;
      prefs.hintSeen = true;
      savePrefs();
      ui.hint.hidden = false;
      hintTimer = setTimeout(() => (ui.hint.hidden = true), 9000);
    }

    function setCode(next) {
      for (const lang of LANGS) {
        code[lang] = next[lang];
        editors[lang].set(next[lang]);
      }
    }

    function saveDraft() {
      const id = current.id;
      const changed = LANGS.some((l) => code[l] !== current.demo[l]);
      const had = drafts.has(id);
      if (changed) {
        drafts.set(id, { ...code });
        store.set(DRAFT_PREFIX + id, drafts.get(id));
      } else {
        drafts.delete(id);
        store.del(DRAFT_PREFIX + id);
      }
      if (had !== changed) paintEdited(id);
    }

    function onEdit(lang, value) {
      code[lang] = value;
      if (!ui.toast.hidden) hideToast();
      saveDraft();
      if (prefs.autorun) {
        clearTimeout(autorunTimer);
        autorunTimer = setTimeout(run, AUTORUN_MS);
      }
    }

    // ----- preview and console -----
    function clearConsole() {
      errorCount = 0;
      ui.consoleList.replaceChildren();
      paintCount();
    }

    function paintCount() {
      const n = ui.consoleList.children.length;
      ui.consoleCount.textContent = String(n);
      ui.consoleCount.classList.toggle('has-error', errorCount > 0);
      ui.consoleCount.setAttribute('aria-label', errorCount ? `메시지 ${n}개, 오류 ${errorCount}개` : `메시지 ${n}개`);
    }

    function appendLog(level, args) {
      const li = el('li', `log log-${level}`);
      const tag = el('span', level === 'log' ? 'log-level sr-only' : 'log-level', LEVEL_LABEL[level]);
      li.append(tag, el('span', 'log-msg', args.join(' ')));
      ui.consoleList.append(li);
      if (level === 'error') errorCount++;
      if (ui.consoleList.children.length > CONSOLE_LIMIT) {
        const oldest = ui.consoleList.firstElementChild;
        if (oldest.classList.contains('log-error')) errorCount--;
        oldest.remove();
      }
      paintCount();
      ui.consoleBody.scrollTop = ui.consoleBody.scrollHeight;
    }

    function run() {
      startRun(0);
    }

    /**
     * A fresh iframe per run: no history entries pile up, and late messages from the old document
     * are ignored. Sandboxed previews run out of process, so a runaway loop cannot freeze the host.
     * A same-origin preview shares the host's thread, so it is recorded as pending until it loads.
     *
     * Chrome can hand a new sandboxed preview to the process of one that just hung and keep it
     * there for about 10 s (measured in Chrome 158); a frame stuck that way never loads. Every demo
     * loads in well under 1 s, so a sandboxed run without a load event after STUCK_MS is re-run,
     * up to STUCK_RETRIES times, which lands in a fresh process once Chrome reclaims the hung one.
     * @param {number} attempt 0 for a run the reader asked for
     */
    function startRun(attempt) {
      clearTimeout(autorunTimer);
      clearTimeout(stuckTimer);
      if (!current) return;
      clearConsole();
      const seq = ++runSeq;
      const next = document.createElement('iframe');
      next.id = 'preview';
      next.title = `미리보기: ${current.ko}`;
      const sandbox = sandboxFor(current);
      if (sandbox) {
        next.setAttribute('sandbox', sandbox);
        next.addEventListener('load', () => {
          if (seq !== runSeq) return;
          clearTimeout(stuckTimer);
          setFrameStatus(null);
        });
        stuckTimer = setTimeout(() => {
          if (seq !== runSeq) return;
          if (attempt < STUCK_RETRIES) {
            setFrameStatus('retrying');
            startRun(attempt + 1);
          } else setFrameStatus('failed');
        }, STUCK_MS);
      } else {
        store.set(PENDING_KEY, current.id);
        next.addEventListener('load', () => {
          if (next.contentWindow?.location.href === 'about:srcdoc') store.del(PENDING_KEY);
        });
      }
      if (attempt === 0) setFrameStatus(null);
      next.srcdoc = CSSW.buildDoc({ html: code.html, css: code.css, js: code.js });
      ui.frameHost.replaceChildren(next);
      frame = next;
    }

    const FRAME_STATUS = {
      retrying: '미리보기가 응답하지 않아서 다시 실행하고 있습니다. 바로 전에 실행한 미리보기가 멈췄다면 브라우저가 그 미리보기를 정리할 때까지 10초 정도 걸릴 수 있습니다.',
      failed: '미리보기가 계속 응답하지 않습니다. 코드에 끝나지 않는 반복문이 없는지 확인한 뒤 다시 실행하거나, 초기화를 눌러 원래 코드로 되돌리세요.',
    };
    /** @param {'retrying'|'failed'|null} state */
    function setFrameStatus(state) {
      ui.frameStatus.hidden = !state;
      if (!state) return;
      ui.frameStatusMsg.textContent = FRAME_STATUS[state];
      ui.frameStatusRun.hidden = state !== 'failed';
    }

    /** Shown instead of auto-running a same-origin demo whose last run never finished loading. */
    function showSkipped() {
      clearConsole();
      clearTimeout(stuckTimer);
      setFrameStatus(null);
      runSeq++;
      frame = null;
      const box = el('div', 'run-skipped');
      const msg = el('p', '', '지난번에 이 예제를 실행하는 동안 페이지가 응답하지 않아서 이번에는 자동 실행을 건너뛰었습니다. 코드에 끝나지 않는 반복문이 없는지 확인한 뒤 실행하거나, 초기화를 눌러 원래 코드로 되돌리세요.');
      const btn = el('button', 'btn btn-run');
      btn.type = 'button';
      btn.id = 'skippedRun';
      btn.append(icon('play'), el('span', '', '실행'));
      btn.addEventListener('click', run);
      box.append(msg, btn);
      ui.frameHost.replaceChildren(box);
      announce('자동 실행을 건너뛰었습니다. 코드를 확인한 뒤 실행하세요.');
    }

    addEventListener('message', (e) => {
      if (!frame || e.source !== frame.contentWindow) return;
      const d = e.data;
      if (!d || d.cssw !== 'console') return;
      const level = LEVELS.includes(d.level) ? d.level : 'log';
      const args = Array.isArray(d.args) ? d.args.map(String) : [String(d.args)];
      appendLog(level, args);
    });

    // ----- description column -----
    function renderDesc(f) {
      const ok = supported.get(f.id);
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

      ui.descBody.replaceChildren(...body);
      ui.desc.scrollTop = 0;
    }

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

    async function copyText(text, btn, okMessage) {
      let ok = false;
      try {
        await navigator.clipboard.writeText(text);
        ok = true;
      } catch {
        const ta = el('textarea');
        ta.value = text;
        ta.setAttribute('readonly', '');
        ta.style.cssText = 'position:fixed;left:-9999px;top:0;opacity:0';
        document.body.append(ta);
        ta.select();
        try {
          ok = document.execCommand('copy');
        } catch {}
        ta.remove();
        btn.focus();
      }
      announce(ok ? okMessage : '복사하지 못했습니다. 코드를 직접 선택해서 복사해 주세요.');
      if (!ok) return;
      btn.classList.add('is-done');
      btn.querySelector('use')?.setAttribute('href', '#i-check');
      setTimeout(() => {
        btn.classList.remove('is-done');
        btn.querySelector('use')?.setAttribute('href', '#i-copy');
      }, 1500);
    }

    // ----- prefs -> DOM, one place -----
    function applyPrefs() {
      const narrow = narrowMq.matches;
      ui.work.dataset.layout = prefs.layout;
      for (const b of ui.layoutBtns) b.setAttribute('aria-pressed', String(b.dataset.layout === prefs.layout));
      ui.autorunBtn.setAttribute('aria-pressed', String(prefs.autorun));
      ui.descBtn.setAttribute('aria-pressed', String(prefs.desc));
      document.body.classList.toggle('desc-off', !prefs.desc);
      for (const lang of LANGS) {
        const pane = $(`pane-${lang}`);
        const shown = narrow ? prefs.tab === lang : !prefs.collapsed[lang];
        pane.dataset.collapsed = String(prefs.collapsed[lang]);
        pane.classList.toggle('is-tab', prefs.tab === lang);
        const toggle = $(`toggle-${lang}`);
        toggle.setAttribute('aria-expanded', String(shown));
        toggle.title = narrow ? `${LANG_LABEL[lang]} 편집기 보기` : shown ? `${LANG_LABEL[lang]} 편집기 접기` : `${LANG_LABEL[lang]} 편집기 펼치기`;
      }
      applySplit();
      ui.console.dataset.open = String(prefs.consoleOpen);
      ui.consoleToggle.setAttribute('aria-expanded', String(prefs.consoleOpen));
      ui.consoleBody.hidden = !prefs.consoleOpen;
    }

    function applySplit() {
      ui.work.style.setProperty('--split', String(prefs.split));
      ui.splitter.setAttribute('aria-valuenow', String(Math.round(prefs.split * 100)));
      ui.splitter.setAttribute('aria-orientation', prefs.layout === 'top' ? 'horizontal' : 'vertical');
    }

    function setPref(key, value) {
      prefs[key] = value;
      savePrefs();
      applyPrefs();
    }

    const clampSplit = (v) => Math.min(SPLIT_MAX, Math.max(SPLIT_MIN, v));

    // ----- splitter: pointer drag and keyboard -----
    ui.splitter.addEventListener('pointerdown', (e) => {
      if (e.button !== 0) return;
      e.preventDefault();
      ui.splitter.setPointerCapture(e.pointerId);
      document.body.classList.add('dragging');
      document.body.classList.toggle('dragging-x', prefs.layout !== 'top');
      const move = (ev) => {
        const r = ui.work.getBoundingClientRect();
        let frac = prefs.layout === 'top' ? (ev.clientY - r.top) / r.height : (ev.clientX - r.left) / r.width;
        if (prefs.layout === 'right') frac = 1 - frac;
        prefs.split = clampSplit(frac);
        applySplit();
      };
      const end = () => {
        ui.splitter.removeEventListener('pointermove', move);
        ui.splitter.removeEventListener('pointerup', end);
        ui.splitter.removeEventListener('pointercancel', end);
        document.body.classList.remove('dragging', 'dragging-x');
        savePrefs();
      };
      ui.splitter.addEventListener('pointermove', move);
      ui.splitter.addEventListener('pointerup', end);
      ui.splitter.addEventListener('pointercancel', end);
    });
    ui.splitter.addEventListener('dblclick', () => setPref('split', SPLIT_DEFAULT));
    ui.splitter.addEventListener('keydown', (e) => {
      const step = e.shiftKey ? 0.1 : 0.05;
      const grow = prefs.layout === 'right' ? -1 : 1;
      const delta = {
        ArrowUp: prefs.layout === 'top' ? -step : 0,
        ArrowDown: prefs.layout === 'top' ? step : 0,
        ArrowLeft: prefs.layout === 'top' ? 0 : -step * grow,
        ArrowRight: prefs.layout === 'top' ? 0 : step * grow,
      }[e.key];
      let next;
      if (delta) next = prefs.split + delta;
      else if (e.key === 'Home') next = SPLIT_MIN;
      else if (e.key === 'End') next = SPLIT_MAX;
      else if (e.key === 'Enter') next = SPLIT_DEFAULT;
      if (next === undefined) return;
      e.preventDefault();
      setPref('split', clampSplit(next));
    });

    // ----- toast with undo (reset has no confirmation step) -----
    function showToast(message, onUndo) {
      clearTimeout(toastTimer);
      clearTimeout(hintTimer);
      ui.hint.hidden = true;
      toastUndo = onUndo;
      ui.toastMsg.textContent = message;
      ui.toast.hidden = false;
      announce(`${message} 실행 취소 버튼으로 되돌릴 수 있습니다.`);
      toastTimer = setTimeout(hideToast, 7000);
    }
    function hideToast() {
      clearTimeout(toastTimer);
      ui.toast.hidden = true;
      toastUndo = null;
    }
    ui.toastAction.addEventListener('click', () => {
      const undo = toastUndo;
      hideToast();
      undo?.();
    });

    // ----- feature selection and routing -----
    /** @param {object} f a Feature from CSSW.features @param {boolean} [autoRun] */
    function select(f, autoRun = true) {
      hideToast();
      current = f;
      setCode(drafts.get(f.id) ?? original(f));
      const i = features.indexOf(f);
      ui.curKo.textContent = f.ko;
      ui.curName.textContent = f.name;
      const prev = features[i - 1];
      const next = features[i + 1];
      ui.prevBtn.disabled = !prev;
      ui.nextBtn.disabled = !next;
      ui.prevBtn.setAttribute('aria-label', prev ? `이전 기능: ${prev.ko}` : '이전 기능 없음');
      ui.nextBtn.setAttribute('aria-label', next ? `다음 기능: ${next.ko}` : '다음 기능 없음');
      ui.prevBtn.title = prev ? `이전: ${prev.ko}` : '';
      ui.nextBtn.title = next ? `다음: ${next.ko}` : '';
      document.title = `${f.ko} · ${APP_TITLE}`;
      for (const [fid, item] of sideItems) {
        if (fid === f.id) item.a.setAttribute('aria-current', 'page');
        else item.a.removeAttribute('aria-current');
      }
      revealInList(sideItems.get(f.id)?.a);
      renderDesc(f);
      if (autoRun) run();
      else showSkipped();
    }

    const idFromHash = () => {
      try {
        return decodeURIComponent(location.hash.slice(1));
      } catch {
        return '';
      }
    };
    const go = (f) => {
      if (f) location.hash = f.id;
    };

    function reset() {
      if (!current) return;
      const f = current;
      const before = { ...code };
      if (LANGS.every((l) => before[l] === f.demo[l])) {
        announce('이미 원래 예제 코드입니다.');
        return;
      }
      setCode(original(f));
      saveDraft();
      run();
      showToast('원래 예제 코드로 되돌렸습니다.', () => {
        if (current !== f) return;
        setCode(before);
        saveDraft();
        run();
      });
    }

    // ----- wiring -----
    ui.runBtn.addEventListener('click', run);
    ui.frameStatusRun.addEventListener('click', run);
    ui.autorunBtn.addEventListener('click', () => {
      setPref('autorun', !prefs.autorun);
      if (prefs.autorun) run();
    });
    ui.resetBtn.addEventListener('click', reset);
    ui.descBtn.addEventListener('click', () => {
      setPref('desc', !prefs.desc);
      if (prefs.desc && narrowMq.matches) ui.desc.scrollIntoView({ block: 'start' });
    });
    for (const b of ui.layoutBtns) b.addEventListener('click', () => setPref('layout', b.dataset.layout));
    ui.prevBtn.addEventListener('click', () => go(features[features.indexOf(current) - 1]));
    ui.nextBtn.addEventListener('click', () => go(features[features.indexOf(current) + 1]));

    for (const lang of LANGS) {
      $(`toggle-${lang}`).addEventListener('click', () => {
        if (narrowMq.matches) {
          setPref('tab', lang);
          editors[lang].ta.focus();
        } else {
          setPref('collapsed', { ...prefs.collapsed, [lang]: !prefs.collapsed[lang] });
        }
      });
    }
    for (const btn of document.querySelectorAll('.copy-btn')) {
      const lang = btn.dataset.copy;
      btn.addEventListener('click', () => copyText(code[lang], btn, `${LANG_LABEL[lang]} 코드를 복사했습니다.`));
    }

    ui.consoleToggle.addEventListener('click', () => setPref('consoleOpen', !prefs.consoleOpen));
    ui.consoleClear.addEventListener('click', () => {
      clearConsole();
      announce('콘솔을 지웠습니다.');
    });

    ui.search.addEventListener('input', filterSidebar);
    ui.menuBtn.addEventListener('click', () => setNav(!document.body.classList.contains('nav-open')));
    ui.scrim.addEventListener('click', () => setNav(false));
    ui.sideList.addEventListener('click', (e) => {
      if (e.target.closest('a')) setNav(false);
    });

    /** Only feature ids route; any other hash (an in-page anchor) leaves the current feature alone. */
    addEventListener('hashchange', () => {
      const f = byId.get(idFromHash());
      if (!f) return;
      if (f !== current) select(f);
      setNav(false);
    });

    $('skipLink').addEventListener('click', (e) => {
      e.preventDefault();
      const lang = narrowMq.matches ? prefs.tab : LANGS.find((l) => !prefs.collapsed[l]);
      (lang ? editors[lang].ta : ui.editors).focus();
    });

    document.addEventListener(
      'keydown',
      (e) => {
        if (e.key === 'Enter' && (e.ctrlKey || e.metaKey)) {
          e.preventDefault();
          run();
        } else if (e.key === 'Escape' && document.body.classList.contains('nav-open')) {
          setNav(false);
        }
      },
      true,
    );

    ui.editors.addEventListener('focusout', (e) => {
      if (!ui.editors.contains(e.relatedTarget)) {
        clearTimeout(hintTimer);
        ui.hint.hidden = true;
      }
    });

    narrowMq.addEventListener('change', applyPrefs);
    drawerMq.addEventListener('change', () => setNav(false));

    // ----- first paint -----
    buildSidebar();
    applyPrefs();
    if (!features.length) {
      ui.curKo.textContent = '기능 데이터를 불러오지 못했습니다.';
      ui.descBody.replaceChildren(el('p', 'desc-empty', 'features 폴더의 파일을 불러오지 못했습니다. 파일이 있는지 확인한 뒤 새로고침해 주세요.'));
      ui.runBtn.disabled = ui.resetBtn.disabled = ui.prevBtn.disabled = ui.nextBtn.disabled = true;
      return;
    }
    const first = byId.get(idFromHash()) ?? features[0];
    select(first, pendingAtStart !== first.id);
  }

  try {
    start();
  } catch (err) {
    const box = document.getElementById('fatal');
    if (box) {
      box.textContent = `앱을 시작하지 못했습니다. 새로고침해 보세요. (오류: ${err?.message ?? err})`;
      box.hidden = false;
    }
    console.error(err);
  }
})();
