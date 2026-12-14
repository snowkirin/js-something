/**
 * Feature registry shared by the app shell (shell/*.js, app.js), every features/*.js file,
 * and scripts/verify.mjs. Classic script: it must also run from file://.
 * The record types (Feature, Code, Category, Lang) and their rules are in types.d.ts;
 * validate() enforces the same rules at runtime.
 */
(() => {
  /** @type {Category[]} */
  const categories = [
    { key: 'ui', ko: '기본 UI 컴포넌트', en: 'Foundational UI Components' },
    { key: 'interaction', ko: '동적 인터랙션', en: 'Dynamic Interactions' },
    { key: 'layout', ko: '레이아웃과 타이포그래피', en: 'Layout & Typography' },
    { key: 'productivity', ko: 'CSS 생산성', en: 'CSS Productivity' },
    { key: 'nextgen', ko: '진화하는 차세대 API', en: 'Evolving & Next-gen APIs' },
  ];
  const catKeys = categories.map((c) => c.key);
  const langs = ['html', 'css', 'js'];
  const RICH_TAG = /<\/?(?:code|strong|kbd)>/g;
  /** @param {unknown} s */
  const text = (s) => typeof s === 'string' && s.trim() !== '';

  /** @type {Feature[]} */
  const features = [];

  /** @param {any} f a record of unknown shape @returns {string[]} problems, empty when the record is valid */
  function validate(f) {
    const p = [];
    if (!/^[a-z0-9]+(-[a-z0-9]+)*$/.test(f.id ?? '')) p.push(`bad id ${f.id}`);
    if (!catKeys.includes(f.cat)) p.push(`bad cat ${f.cat}`);
    if (typeof f.detect !== 'function') p.push('detect is not a function');
    if (!(f.chrome === null || Number.isInteger(f.chrome))) p.push('chrome must be an integer or null');
    for (const k of langs) if (typeof f.demo?.[k] !== 'string') p.push(`demo.${k} must be a string`);
    if (!(f.sameOrigin === undefined || f.sameOrigin === true)) p.push('sameOrigin must be true or absent');
    for (const k of ['name', 'ko', 'tagline', 'fallback']) if (!text(f[k])) p.push(`${k} must be a non-empty string`);
    for (const k of ['simulated', 'detectNote']) if (!(f[k] === undefined || text(f[k]))) p.push(`${k} must be a non-empty string or absent`);
    const body = Array.isArray(f.body) && f.body.length && f.body.every((/** @type {unknown} */ s) => typeof s === 'string');
    if (!body) p.push('body must be a non-empty array of strings');
    if (!(Array.isArray(f.syntax) && f.syntax.every((/** @type {any} */ s) => langs.includes(s?.lang) && typeof s.code === 'string'))) {
      p.push('syntax must be an array of { lang: html|css|js, code: string }');
    }
    if (!(Array.isArray(f.links) && f.links.every((/** @type {any} */ l) => typeof l?.label === 'string' && typeof l.href === 'string' && l.href.startsWith('https://')))) {
      p.push('links must be an array of { label: string, href: https://... }');
    }
    const rich = [['tagline', f.tagline], ['fallback', f.fallback], ['simulated', f.simulated], ['detectNote', f.detectNote]];
    if (body) f.body.forEach((/** @type {string} */ s, /** @type {number} */ i) => rich.push([`body[${i}]`, s]));
    for (const [k, s] of rich) {
      if (typeof s === 'string' && s.replace(RICH_TAG, '').includes('<')) p.push(`${k} has markup other than <code>, <strong>, <kbd> (write &lt;)`);
    }
    if (features.some((g) => g !== f && g.id === f.id)) p.push(`duplicate id ${f.id}`);
    return p;
  }

  /** Invalid records are reported and dropped, so the app only ever sees valid ones. @param {Feature[]} list */
  function add(list) {
    for (const f of list) {
      const p = validate(f);
      if (p.length) console.error(`[CSSW] ${f.id}: ${p.join(', ')}`);
      else features.push(f);
    }
    features.sort((a, b) => catKeys.indexOf(a.cat) - catKeys.indexOf(b.cat));
  }

  /** Forwards console output and errors from the preview to the host page. */
  const bridge = `(()=>{const send=(level,args)=>{try{parent.postMessage({cssw:'console',level,args:args.map(a=>{if(typeof a==='string')return a;try{return a instanceof Element?a.outerHTML.slice(0,200):JSON.stringify(a)??String(a)}catch{return String(a)}})},'*')}catch{}};for(const level of ['log','info','warn','error']){const orig=console[level].bind(console);console[level]=(...args)=>{send(level,args);orig(...args)}}addEventListener('error',e=>send('error',[e.message+(e.lineno?' (line '+e.lineno+')':'')]));addEventListener('unhandledrejection',e=>send('error',['Unhandled rejection: '+(e.reason?.message??e.reason)]))})();`;

  const base = '*,*::before,*::after{box-sizing:border-box}body{margin:0;font:15px/1.5 system-ui,-apple-system,"Apple SD Gothic Neo","Noto Sans KR",sans-serif}';

  /**
   * A srcdoc document inherits the host's base URL, so a href="#x" link would load the host
   * page inside the preview. A base element cannot fix that: the hosted page's CSP sets
   * base-uri 'none'. Instead, a link to a fragment gets the preview's own URL for the duration
   * of the click, which keeps the navigation in the document and keeps the link as its source.
   */
  const fragmentLinks = `document.addEventListener('click',(e)=>{const a=e.target.closest?.('a[href^="#"],area[href^="#"]');if(!a)return;const h=a.getAttribute('href');a.setAttribute('href',location.href.split('#')[0]+h);setTimeout(()=>a.setAttribute('href',h))},true);`;

  /**
   * Builds the preview document, meant for iframe.srcdoc. No literal head tag: the parser
   * infers it, and a head tag inside an attribute blocks outside sharing of a published page.
   * @param {Code} code
   */
  function buildDoc({ html, css, js }) {
    const safeJs = js.replace(/<\/script/gi, '<\\/script');
    return `<!DOCTYPE html><html lang="ko"><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><script>${bridge}${fragmentLinks}</script><style>${base}</style><style>${css}</style><body>${html}<script>${safeJs}</script></body></html>`;
  }

  /**
   * The preview iframe's sandbox attribute, or null for a sameOrigin feature. Without
   * allow-same-origin the srcdoc gets an opaque origin, which Chrome runs out of process.
   * @param {Feature} f
   */
  const sandboxFor = (f) => (f.sameOrigin ? null : 'allow-scripts allow-forms allow-modals');

  window.CSSW = { categories, features, add, validate, buildDoc, sandboxFor };
})();
