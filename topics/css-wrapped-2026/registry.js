/**
 * Data contract shared by the app shell (app.js), every features/*.js file,
 * and scripts/verify.mjs. Classic script: it must also run from file://.
 *
 * @typedef {'ui'|'interaction'|'layout'|'productivity'|'nextgen'} CategoryKey
 * @typedef {'html'|'css'|'js'} Lang
 * @typedef {{ label: string, href: string }} Link
 * @typedef {{ html: string, css: string, js: string }} Code
 *
 * @typedef {Object} Feature
 * @property {string} id         kebab-case slug, unique; doubles as location.hash
 * @property {CategoryKey} cat
 * @property {string} name       original English name as written on chrome.dev
 * @property {string} ko         Korean title
 * @property {string} tagline    one Korean sentence: what it does
 * @property {number|null} chrome  Chrome version stated by the source, else null
 * @property {() => boolean} detect  feature test, runs in the host page and in the preview
 * @property {string[]} body     Korean paragraphs; inline <code>, <strong>, <kbd> only
 * @property {{ lang: Lang, code: string }[]} syntax  minimal snippets from the source
 * @property {string} fallback   Korean: what unsupported browsers do and how to cope
 * @property {string} [simulated] Korean: why the preview can only approximate the feature
 * @property {Code} demo         editable demo, rendered by buildDoc into the preview iframe
 * @property {Link[]} links      original CodePen demo first, then MDN / spec / articles
 * @property {true} [sameOrigin] run the preview without `sandbox`, sharing the host's origin and
 *   thread. Only for demos that need behavior an opaque origin disables (Navigation API events,
 *   responsive iframe sizing); measured in Chrome 158.
 *   Every other preview gets `sandbox`, which isolates it so a runaway loop cannot freeze the host.
 */
(() => {
  const categories = [
    { key: 'ui', ko: '기본 UI 컴포넌트', en: 'Foundational UI Components' },
    { key: 'interaction', ko: '동적 인터랙션', en: 'Dynamic Interactions' },
    { key: 'layout', ko: '레이아웃과 타이포그래피', en: 'Layout & Typography' },
    { key: 'productivity', ko: 'CSS 생산성', en: 'CSS Productivity' },
    { key: 'nextgen', ko: '진화하는 차세대 API', en: 'Evolving & Next-gen APIs' },
  ];
  const catKeys = categories.map((c) => c.key);
  const required = ['id', 'cat', 'name', 'ko', 'tagline', 'detect', 'body', 'syntax', 'fallback', 'demo', 'links'];

  /** @type {Feature[]} */
  const features = [];

  /** @param {Feature} f @returns {string[]} problems, empty when the record is valid */
  function validate(f) {
    const p = required.filter((k) => f[k] === undefined).map((k) => `missing ${k}`);
    if (!/^[a-z0-9]+(-[a-z0-9]+)*$/.test(f.id ?? '')) p.push(`bad id ${f.id}`);
    if (!catKeys.includes(f.cat)) p.push(`bad cat ${f.cat}`);
    if (typeof f.detect !== 'function') p.push('detect is not a function');
    if (!(f.chrome === null || Number.isInteger(f.chrome))) p.push('chrome must be an integer or null');
    for (const k of ['html', 'css', 'js']) if (typeof f.demo?.[k] !== 'string') p.push(`demo.${k} must be a string`);
    if (!(f.sameOrigin === undefined || f.sameOrigin === true)) p.push('sameOrigin must be true or absent');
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
