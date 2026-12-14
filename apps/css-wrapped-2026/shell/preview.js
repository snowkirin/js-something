/**
 * The preview iframe and the console under it: runs the current feature's code, retries a sandboxed
 * frame that never loads, forwards console output from the preview, and remembers a same-origin run
 * that may have hung the tab so the next visit does not run it again on its own.
 */
const ShellPreview = (() => {
  const { $, el, icon, store, announce } = ShellUtil;
  // Hang markers: one localStorage key per tab, so tabs never clear each other's marker.
  const PENDING_PREFIX = 'cssw:pending:';
  const LEGACY_PENDING_KEY = 'cssw:pending';
  const TAB_KEY = 'cssw:tab';
  // A live tab rewrites its marker this often; one not rewritten for ORPHAN_MS belongs to a tab
  // that hung or was killed.
  const HEARTBEAT_MS = 2000;
  const ORPHAN_MS = 10000;
  const AUTORUN_MS = 600;
  const STUCK_MS = 3000;
  const STUCK_RETRIES = 5;
  const CONSOLE_LIMIT = 300;
  const LEVELS = ['log', 'info', 'warn', 'error'];
  /** @type {Record<string, string>} */
  const LEVEL_LABEL = { log: '로그', info: '정보', warn: '경고', error: '오류' };
  const FRAME_STATUS = {
    retrying: '미리보기가 응답하지 않아서 다시 실행하고 있습니다. 바로 전에 실행한 미리보기가 멈췄다면 브라우저가 그 미리보기를 정리할 때까지 10초 정도 걸릴 수 있습니다.',
    failed: '미리보기가 계속 응답하지 않습니다. 코드에 끝나지 않는 반복문이 없는지 확인한 뒤 다시 실행하거나, 초기화를 눌러 원래 코드로 되돌리세요.',
  };

  /** This tab's id. sessionStorage survives reloads of the tab and is not shared with other tabs. */
  function tabId() {
    try {
      let id = sessionStorage.getItem(TAB_KEY);
      if (!id) {
        id = `${Date.now().toString(36)}${Math.random().toString(36).slice(2, 8)}`;
        sessionStorage.setItem(TAB_KEY, id);
      }
      return id;
    } catch {
      return 'shared';
    }
  }

  /**
   * Ids of same-origin features whose preview was live when a page went away without leaving
   * normally, so that page most likely hung on it: this tab's own marker from its previous load,
   * and markers that other tabs stopped rewriting. Read and removed once, at startup; markers that
   * live tabs keep rewriting are left alone.
   * @returns {Set<string>}
   */
  function takePending() {
    const own = PENDING_PREFIX + tabId();
    /** @type {Set<string>} */
    const ids = new Set();
    const legacy = store.get(LEGACY_PENDING_KEY);
    if (typeof legacy === 'string') ids.add(legacy);
    store.del(LEGACY_PENDING_KEY);
    for (const key of store.keys(PENDING_PREFIX)) {
      const m = store.get(key);
      const fresh = typeof m?.at === 'number' && Date.now() - m.at < ORPHAN_MS;
      if (key !== own && fresh) continue;
      if (typeof m?.id === 'string') ids.add(m.id);
      store.del(key);
    }
    return ids;
  }

  /**
   * @param {{
   *   buildDoc: (code: Code) => string,
   *   sandboxFor: (f: Feature) => string | null,
   *   getCode: () => Code,
   * }} opts
   */
  function create({ buildDoc, sandboxFor, getCode }) {
    const ui = {
      frameHost: $('frameHost'),
      frameStatus: $('frameStatus'),
      frameStatusMsg: $('frameStatusMsg'),
      frameStatusRun: $('frameStatusRun'),
      consoleBody: $('consoleBody'),
      consoleList: $('consoleList'),
      consoleCount: $('consoleCount'),
      consoleClear: $('consoleClear'),
    };

    /** @type {Feature | null} */
    let feature = null;
    /** @type {HTMLIFrameElement | null} */
    let frame = null;
    let runSeq = 0;
    let stuckTimer = 0;
    let autorunTimer = 0;
    let errorCount = 0;

    // ----- hang marker for same-origin previews -----
    // A same-origin preview shares the host's thread, so an endless loop in it freezes the whole
    // tab, whether the loop runs while the document loads or later in a timer or event handler.
    // The marker is kept while such a preview loads, and after that while the page is visible; it
    // is removed when the page is hidden or left, which a page that hangs can no longer do.
    const ownKey = PENDING_PREFIX + tabId();
    /** @type {string | null} */
    let marked = null;
    let markedLoading = false;
    // Set from pagehide to pageshow. Leaving fires visibilitychange after pagehide, and a marker
    // written then would make a normal reload look like a hang.
    let leaving = false;
    let heartbeat = 0;
    function syncMarker() {
      clearInterval(heartbeat);
      if (leaving || !(marked && (markedLoading || document.visibilityState === 'visible'))) {
        store.del(ownKey);
        return;
      }
      const write = () => store.set(ownKey, { id: marked, at: Date.now() });
      write();
      heartbeat = setInterval(write, HEARTBEAT_MS);
    }
    /** @param {string | null} id the live same-origin feature, or null @param {boolean} [loading] */
    function mark(id, loading = false) {
      marked = id;
      markedLoading = loading;
      syncMarker();
    }
    document.addEventListener('visibilitychange', syncMarker);
    addEventListener('pageshow', () => {
      leaving = false;
      syncMarker();
    });
    addEventListener('pagehide', () => {
      leaving = true;
      syncMarker();
    });

    // ----- console -----
    function paintCount() {
      const n = ui.consoleList.children.length;
      ui.consoleCount.textContent = String(n);
      ui.consoleCount.classList.toggle('has-error', errorCount > 0);
      ui.consoleCount.setAttribute('aria-label', errorCount ? `메시지 ${n}개, 오류 ${errorCount}개` : `메시지 ${n}개`);
    }

    function clearConsole() {
      errorCount = 0;
      ui.consoleList.replaceChildren();
      paintCount();
    }

    /** @param {string} level @param {string[]} args */
    function appendLog(level, args) {
      const li = el('li', `log log-${level}`);
      const tag = el('span', level === 'log' ? 'log-level sr-only' : 'log-level', LEVEL_LABEL[level]);
      li.append(tag, el('span', 'log-msg', args.join(' ')));
      ui.consoleList.append(li);
      if (level === 'error') errorCount++;
      if (ui.consoleList.children.length > CONSOLE_LIMIT) {
        const oldest = /** @type {Element} */ (ui.consoleList.firstElementChild);
        if (oldest.classList.contains('log-error')) errorCount--;
        oldest.remove();
      }
      paintCount();
      ui.consoleBody.scrollTop = ui.consoleBody.scrollHeight;
    }

    addEventListener('message', (e) => {
      if (!frame || e.source !== frame.contentWindow) return;
      const d = e.data;
      if (!d || d.cssw !== 'console') return;
      const level = LEVELS.includes(d.level) ? d.level : 'log';
      const args = Array.isArray(d.args) ? d.args.map(String) : [String(d.args)];
      appendLog(level, args);
    });

    // ----- running -----
    /** @param {'retrying' | 'failed' | null} state */
    function setFrameStatus(state) {
      ui.frameStatus.hidden = !state;
      if (!state) return;
      ui.frameStatusMsg.textContent = FRAME_STATUS[state];
      ui.frameStatusRun.hidden = state !== 'failed';
    }

    /**
     * A fresh iframe per run: no history entries pile up, and late messages from the old document
     * are ignored. Sandboxed previews run out of process, so a runaway loop cannot freeze the host.
     *
     * Chrome can hand a new sandboxed preview to the process of one that just hung and keep it
     * there for about 10 s (measured in Chrome 158); a frame stuck that way never loads. Every demo
     * loads in well under 1 s, so a sandboxed run without a load event after STUCK_MS is re-run,
     * up to STUCK_RETRIES times, which lands in a fresh process once Chrome reclaims the hung one.
     * @param {number} attempt 0 for a run the reader asked for
     */
    function start(attempt) {
      clearTimeout(autorunTimer);
      clearTimeout(stuckTimer);
      if (!feature) return;
      clearConsole();
      const seq = ++runSeq;
      const next = document.createElement('iframe');
      next.id = 'preview';
      next.title = `미리보기: ${feature.ko}`;
      const sandbox = sandboxFor(feature);
      if (sandbox) {
        mark(null);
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
            start(attempt + 1);
          } else setFrameStatus('failed');
        }, STUCK_MS);
      } else {
        mark(feature.id, true);
        next.addEventListener('load', () => {
          if (seq === runSeq) mark(marked);
        });
      }
      if (attempt === 0) setFrameStatus(null);
      next.srcdoc = buildDoc(getCode());
      ui.frameHost.replaceChildren(next);
      frame = next;
    }

    const run = () => start(0);

    /** Shown instead of running a same-origin demo whose last run likely hung the tab. */
    function skip() {
      clearConsole();
      clearTimeout(autorunTimer);
      clearTimeout(stuckTimer);
      setFrameStatus(null);
      mark(null);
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

    ui.frameStatusRun.addEventListener('click', run);
    ui.consoleClear.addEventListener('click', () => {
      clearConsole();
      announce('콘솔을 지웠습니다.');
    });

    return {
      /** Shows f in the preview: runs it, or with autoRun false shows the skipped notice. @param {Feature} f */
      load(f, autoRun = true) {
        feature = f;
        if (autoRun) run();
        else skip();
      },
      run,
      /** Re-runs after the reader pauses typing. */
      schedule() {
        clearTimeout(autorunTimer);
        autorunTimer = setTimeout(run, AUTORUN_MS);
      },
    };
  }

  return { create, takePending };
})();
