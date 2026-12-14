/**
 * Reader preferences (layout, panes, split, toggles) and the one place that applies them to the DOM,
 * plus the controls that only change preferences: layout buttons, pane toggles, the description and
 * console toggles, and the splitter.
 */
const ShellLayout = (() => {
  const { $, LANGS, LANG_LABEL, store } = ShellUtil;
  const KEY = 'cssw:prefs';
  const LAYOUTS = ['top', 'left', 'right'];
  const SPLIT_MIN = 0.15;
  const SPLIT_MAX = 0.85;
  // Editors' share of the work area; under half so the preview gets the larger part.
  const SPLIT_DEFAULT = 0.4;

  /** @param {number} v */
  const clampSplit = (v) => Math.min(SPLIT_MAX, Math.max(SPLIT_MIN, v));

  function loadPrefs() {
    const p = store.get(KEY) ?? {};
    const c = p.collapsed ?? {};
    return {
      layout: LAYOUTS.includes(p.layout) ? p.layout : 'top',
      autorun: typeof p.autorun === 'boolean' ? p.autorun : true,
      desc: typeof p.desc === 'boolean' ? p.desc : true,
      /** @type {Record<Lang, boolean>} */
      collapsed: { html: c.html === true, css: c.css === true, js: c.js === true },
      split: typeof p.split === 'number' && p.split >= SPLIT_MIN && p.split <= SPLIT_MAX ? p.split : SPLIT_DEFAULT,
      /** @type {Lang} */
      tab: LANGS.includes(p.tab) ? p.tab : 'html',
      consoleOpen: p.consoleOpen === true,
      hintSeen: p.hintSeen === true,
    };
  }

  function create() {
    const prefs = loadPrefs();
    const narrowMq = matchMedia('(max-width: 759px)');
    const ui = {
      work: $('work'),
      splitter: $('splitter'),
      desc: $('desc'),
      autorunBtn: $('autorunBtn'),
      descBtn: $('descBtn'),
      layoutBtns: /** @type {HTMLElement[]} */ ([...document.querySelectorAll('#layoutGroup .seg-btn')]),
      console: $('console'),
      consoleToggle: $('consoleToggle'),
      consoleBody: $('consoleBody'),
    };

    const save = () => store.set(KEY, prefs);

    function applySplit() {
      ui.work.style.setProperty('--split', String(prefs.split));
      ui.splitter.setAttribute('aria-valuenow', String(Math.round(prefs.split * 100)));
      ui.splitter.setAttribute('aria-orientation', prefs.layout === 'top' ? 'horizontal' : 'vertical');
    }

    function apply() {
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

    /**
     * @template {keyof typeof prefs} K
     * @param {K} key @param {(typeof prefs)[K]} value
     */
    function set(key, value) {
      prefs[key] = value;
      save();
      apply();
    }

    /** The editor a reader sees first: the open tab on narrow screens, else the first expanded pane. */
    const visibleLang = () => (narrowMq.matches ? prefs.tab : LANGS.find((l) => !prefs.collapsed[l]));

    // ----- splitter: pointer drag and keyboard -----
    ui.splitter.addEventListener('pointerdown', (e) => {
      if (e.button !== 0) return;
      e.preventDefault();
      ui.splitter.setPointerCapture(e.pointerId);
      document.body.classList.add('dragging');
      document.body.classList.toggle('dragging-x', prefs.layout !== 'top');
      /** @param {PointerEvent} ev */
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
        save();
      };
      ui.splitter.addEventListener('pointermove', move);
      ui.splitter.addEventListener('pointerup', end);
      ui.splitter.addEventListener('pointercancel', end);
    });
    ui.splitter.addEventListener('dblclick', () => set('split', SPLIT_DEFAULT));
    ui.splitter.addEventListener('keydown', (e) => {
      const step = e.shiftKey ? 0.1 : 0.05;
      const grow = prefs.layout === 'right' ? -1 : 1;
      /** @type {Record<string, number>} */
      const deltas = {
        ArrowUp: prefs.layout === 'top' ? -step : 0,
        ArrowDown: prefs.layout === 'top' ? step : 0,
        ArrowLeft: prefs.layout === 'top' ? 0 : -step * grow,
        ArrowRight: prefs.layout === 'top' ? 0 : step * grow,
      };
      const delta = deltas[e.key];
      let next;
      if (delta) next = prefs.split + delta;
      else if (e.key === 'Home') next = SPLIT_MIN;
      else if (e.key === 'End') next = SPLIT_MAX;
      else if (e.key === 'Enter') next = SPLIT_DEFAULT;
      if (next === undefined) return;
      e.preventDefault();
      set('split', clampSplit(next));
    });

    // ----- controls that only change preferences -----
    for (const b of ui.layoutBtns) b.addEventListener('click', () => set('layout', b.dataset.layout ?? 'top'));
    ui.descBtn.addEventListener('click', () => {
      set('desc', !prefs.desc);
      if (prefs.desc && narrowMq.matches) ui.desc.scrollIntoView({ block: 'start' });
    });
    for (const lang of LANGS) {
      $(`toggle-${lang}`).addEventListener('click', () => {
        if (narrowMq.matches) {
          set('tab', lang);
          $(`ed-${lang}`).focus();
        } else {
          set('collapsed', { ...prefs.collapsed, [lang]: !prefs.collapsed[lang] });
        }
      });
    }
    ui.consoleToggle.addEventListener('click', () => set('consoleOpen', !prefs.consoleOpen));

    narrowMq.addEventListener('change', apply);
    apply();

    return { prefs, set, visibleLang };
  }

  return { create };
})();
