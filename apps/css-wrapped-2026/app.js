/**
 * Entry point of the CSS Wrapped 2026 playground. Classic script that runs last, after registry.js,
 * features/*.js and shell/*.js. It is the only file that reads window.CSSW: it builds the shell parts
 * and owns what ties them together, which is the current feature, saving drafts, the toast and routing.
 */
(() => {
  'use strict';

  const APP_TITLE = 'CSS Wrapped 2026 플레이그라운드';
  const TOAST_MS = 7000;
  const STALE_TOAST_MS = 12000;
  const STALE_MESSAGE = {
    changed: '이 예제의 원래 코드가 바뀌었습니다. 지금 보이는 코드는 예전에 수정한 코드입니다.',
    unknown: '지금 보이는 코드는 예전에 수정한 코드입니다. 그사이 원래 예제 코드가 바뀌었을 수 있습니다.',
  };

  /** @param {Feature} f */
  function detect(f) {
    try {
      return !!f.detect();
    } catch (err) {
      console.error(`[CSSW] ${f.id}: detect() threw`, err);
      return false;
    }
  }

  function start() {
    const CSSW = window.CSSW;
    if (!CSSW || typeof CSSW.buildDoc !== 'function') throw new Error('registry.js를 불러오지 못했습니다.');
    const { $, LANGS, store, announce, chromeMajor, isMac } = ShellUtil;

    const features = CSSW.features;
    const byId = new Map(features.map((f) => [f.id, f]));
    const pendingAtStart = ShellPreview.takePending();
    const supported = new Map(features.map((f) => [f.id, detect(f)]));
    const drafts = ShellDrafts.create(features, store);
    const layout = ShellLayout.create();
    const { prefs } = layout;
    const editors = ShellEditors.create({
      onEdit,
      hintSeen: () => prefs.hintSeen,
      markHintSeen: () => layout.set('hintSeen', true),
    });
    const preview = ShellPreview.create({ buildDoc: CSSW.buildDoc, sandboxFor: CSSW.sandboxFor, getCode: editors.get });
    const sidebar = ShellSidebar.create({ categories: CSSW.categories, features, supported, hasDraft: drafts.has });
    const desc = ShellDesc.create({ categories: CSSW.categories, supported });

    /** @param {string} id */
    const button = (id) => /** @type {HTMLButtonElement} */ ($(id));
    const ui = {
      curKo: $('curKo'),
      curName: $('curName'),
      supportSum: $('supportSum'),
      runBtn: button('runBtn'),
      runKbd: $('runKbd'),
      autorunBtn: button('autorunBtn'),
      resetBtn: button('resetBtn'),
      prevBtn: button('prevBtn'),
      nextBtn: button('nextBtn'),
      toast: $('toast'),
      toastMsg: $('toastMsg'),
      toastAction: button('toastAction'),
    };

    /** @type {Feature | null} */
    let current = null;
    let toastTimer = 0;
    /** @type {(() => void) | null} */
    let toastAction = null;

    /** @param {Feature} f @returns {Code} */
    const original = (f) => ({ html: f.demo.html, css: f.demo.css, js: f.demo.js });

    // ----- top bar summary -----
    const supportCount = [...supported.values()].filter(Boolean).length;
    const major = chromeMajor();
    const mac = isMac();
    ui.supportSum.textContent = `이 브라우저 지원 ${supportCount}/${features.length}${major ? ` · Chrome ${major}` : ''}`;
    if (mac) ui.runKbd.textContent = '⌘ Enter';
    ui.runBtn.title = `미리보기 실행 (${mac ? '⌘' : 'Ctrl'}+Enter)`;

    // ----- toast with one action, e.g. undo after reset (reset has no confirmation step) -----
    /** Whether the toast should close when the reader edits: an undo would discard the edit. */
    let toastClosesOnEdit = true;
    /**
     * @param {{ message: string, action: string, spoken: string, onAction: () => void, ms?: number, closesOnEdit?: boolean }} t
     *   spoken is read to screen readers after message and tells what the button does
     */
    function showToast({ message, action, spoken, onAction, ms = TOAST_MS, closesOnEdit = true }) {
      clearTimeout(toastTimer);
      editors.hideHint();
      toastAction = onAction;
      toastClosesOnEdit = closesOnEdit;
      ui.toastMsg.textContent = message;
      ui.toastAction.textContent = action;
      ui.toast.hidden = false;
      announce(`${message} ${spoken}`);
      toastTimer = setTimeout(hideToast, ms);
    }
    function hideToast() {
      clearTimeout(toastTimer);
      ui.toast.hidden = true;
      toastAction = null;
    }
    ui.toastAction.addEventListener('click', () => {
      const action = toastAction;
      hideToast();
      action?.();
    });

    // ----- editing -----
    function saveDraft() {
      if (!current) return;
      const had = drafts.has(current.id);
      if (drafts.save(current, editors.get()) !== had) sidebar.paintEdited(current.id);
    }

    function onEdit() {
      if (!ui.toast.hidden && toastClosesOnEdit) hideToast();
      saveDraft();
      if (prefs.autorun) preview.schedule();
    }

    function reset() {
      if (!current) return;
      const f = current;
      const before = editors.get();
      if (LANGS.every((l) => before[l] === f.demo[l])) {
        announce('이미 원래 예제 코드입니다.');
        return;
      }
      editors.set(original(f));
      saveDraft();
      preview.run();
      showToast({
        message: '원래 예제 코드로 되돌렸습니다.',
        action: '실행 취소',
        spoken: '실행 취소 버튼으로 되돌릴 수 있습니다.',
        onAction: () => {
          if (current !== f) return;
          editors.set(before);
          saveDraft();
          preview.run();
        },
      });
    }

    // ----- feature selection and routing -----
    /** @param {Feature} f @param {boolean} [autoRun] false shows the skipped notice instead of running */
    function select(f, autoRun = true) {
      hideToast();
      current = f;
      editors.set(drafts.code(f.id) ?? original(f));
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
      sidebar.markCurrent(f.id);
      desc.render(f);
      preview.load(f, autoRun);
      const stale = drafts.staleness(f);
      if (stale) {
        // Reset keeps its own undo, so this toast can stay open while the reader edits.
        showToast({
          message: STALE_MESSAGE[stale],
          action: '원래 예제 보기',
          spoken: '원래 예제 보기 버튼을 누르면 지금의 원래 예제 코드로 되돌립니다.',
          onAction: reset,
          ms: STALE_TOAST_MS,
          closesOnEdit: false,
        });
      }
    }

    const idFromHash = () => {
      try {
        return decodeURIComponent(location.hash.slice(1));
      } catch {
        return '';
      }
    };
    /** @param {Feature | undefined} f */
    const go = (f) => {
      if (f) location.hash = f.id;
    };
    /** @param {number} step */
    const neighbor = (step) => (current ? features[features.indexOf(current) + step] : undefined);

    // ----- wiring -----
    ui.runBtn.addEventListener('click', preview.run);
    ui.autorunBtn.addEventListener('click', () => {
      layout.set('autorun', !prefs.autorun);
      if (prefs.autorun) preview.run();
    });
    ui.resetBtn.addEventListener('click', reset);
    ui.prevBtn.addEventListener('click', () => go(neighbor(-1)));
    ui.nextBtn.addEventListener('click', () => go(neighbor(1)));

    /** Only feature ids route; any other hash (an in-page anchor) leaves the current feature alone. */
    addEventListener('hashchange', () => {
      const f = byId.get(idFromHash());
      if (!f) return;
      if (f !== current) select(f);
      sidebar.setNav(false);
    });

    $('skipLink').addEventListener('click', (e) => {
      e.preventDefault();
      const lang = layout.visibleLang();
      if (lang) editors.focus(lang);
      else $('editors').focus();
    });

    document.addEventListener(
      'keydown',
      (e) => {
        if (e.key === 'Enter' && (e.ctrlKey || e.metaKey)) {
          e.preventDefault();
          preview.run();
        } else if (e.key === 'Escape' && sidebar.isNavOpen()) {
          sidebar.setNav(false);
        }
      },
      true,
    );

    // ----- first paint -----
    if (!features.length) {
      ui.curKo.textContent = '기능 데이터를 불러오지 못했습니다.';
      desc.showEmpty('features 폴더의 파일을 불러오지 못했습니다. 파일이 있는지 확인한 뒤 새로고침해 주세요.');
      ui.runBtn.disabled = ui.resetBtn.disabled = ui.prevBtn.disabled = ui.nextBtn.disabled = true;
      return;
    }
    const first = byId.get(idFromHash()) ?? features[0];
    select(first, !pendingAtStart.has(first.id));
  }

  try {
    start();
  } catch (err) {
    const box = document.getElementById('fatal');
    if (box) {
      box.textContent = `앱을 시작하지 못했습니다. 새로고침해 보세요. (오류: ${err instanceof Error ? err.message : err})`;
      box.hidden = false;
    }
    console.error(err);
  }
})();
