/**
 * DOM, storage and environment helpers shared by the shell scripts.
 *
 * The shell is split into classic scripts, not modules, because Chrome refuses to load module
 * scripts from file://. Each shell file declares exactly one global const named Shell<Part>;
 * app.js is the only file that reads window.CSSW and wires the parts together.
 * Nothing here touches the DOM at load time, so tests can run these files in node:vm.
 */
const ShellUtil = (() => {
  /** @type {Lang[]} */
  const LANGS = ['html', 'css', 'js'];
  /** @type {Record<Lang, string>} */
  const LANG_LABEL = { html: 'HTML', css: 'CSS', js: 'JS' };

  /** @param {string} id */
  const $ = (id) => /** @type {HTMLElement} */ (document.getElementById(id));

  /**
   * @template {keyof HTMLElementTagNameMap} K
   * @param {K} tag @param {string} [className] @param {string | null} [text]
   * @returns {HTMLElementTagNameMap[K]}
   */
  function el(tag, className, text) {
    const node = document.createElement(tag);
    if (className) node.className = className;
    if (text != null) node.textContent = text;
    return node;
  }

  /** An inline SVG that uses a symbol from the sprite in index.html. @param {string} name */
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

  /**
   * A rich field: registry.js validated that its only markup is <code>, <strong> and <kbd>.
   * @template {keyof HTMLElementTagNameMap} K
   * @param {K} tag @param {string} className @param {string} html
   */
  function richEl(tag, className, html) {
    const node = el(tag, className);
    node.innerHTML = html;
    return node;
  }

  /** The text a rich field reads as: tags dropped, entities decoded. @param {string} html */
  function plainText(html) {
    const t = document.createElement('template');
    t.innerHTML = html;
    return t.content.textContent ?? '';
  }

  /** localStorage as JSON. Every access may throw (private mode, sandboxed frames), so each is guarded. */
  const store = {
    /** @param {string} key @returns {any} */
    get(key) {
      try {
        const raw = localStorage.getItem(key);
        return raw == null ? null : JSON.parse(raw);
      } catch {
        return null;
      }
    },
    /** @param {string} key @param {unknown} value */
    set(key, value) {
      try {
        localStorage.setItem(key, JSON.stringify(value));
      } catch {}
    },
    /** @param {string} key */
    del(key) {
      try {
        localStorage.removeItem(key);
      } catch {}
    },
    /** @param {string} prefix @returns {string[]} */
    keys(prefix) {
      try {
        return Object.keys(localStorage).filter((k) => k.startsWith(prefix));
      } catch {
        return [];
      }
    },
  };

  let queued = '';
  /**
   * Reads text to screen readers through the polite live region. Messages from the same frame
   * are read together; otherwise only the last one would be read.
   * @param {string} text
   */
  function announce(text) {
    const status = $('status');
    if (!queued) {
      status.textContent = '';
      requestAnimationFrame(() => {
        status.textContent = queued;
        queued = '';
      });
    }
    queued = queued ? `${queued} ${text}` : text;
  }

  /** @param {string} text @param {HTMLElement} btn @param {string} okMessage */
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

  /**
   * navigator.userAgentData is Chromium-only and missing from TypeScript's DOM types.
   * @returns {{ brands?: { brand: string, version: string }[], platform?: string } | undefined}
   */
  const uaData = () => /** @type {any} */ (navigator).userAgentData;

  function chromeMajor() {
    const brands = uaData()?.brands ?? [];
    const b = brands.find((x) => x.brand === 'Google Chrome') ?? brands.find((x) => x.brand === 'Chromium');
    if (b && Number(b.version)) return Number(b.version);
    const m = navigator.userAgent.match(/(?:Chrome|CriOS)\/(\d+)/);
    return m ? Number(m[1]) : null;
  }

  const isMac = () => /Mac|iPhone|iPad/.test(uaData()?.platform ?? navigator.platform ?? '');

  return { LANGS, LANG_LABEL, $, el, icon, richEl, plainText, store, announce, copyText, chromeMajor, isMac };
})();
