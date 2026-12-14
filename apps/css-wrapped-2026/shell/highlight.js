/**
 * Syntax highlighting for the editors and snippets: tiny regex tokenizers whose output is HTML.
 * Every piece of source text passes through esc(), so the output is safe for innerHTML.
 * No DOM access: test/css-wrapped-2026-shell.test.mjs runs this file in node:vm.
 */
const ShellHighlight = (() => {
  /** @param {string} s */
  const esc = (s) => s.replace(/[&<>]/g, (c) => (c === '&' ? '&amp;' : c === '<' ? '&lt;' : '&gt;'));
  /** @param {string} cls @param {string | undefined} s */
  const wrap = (cls, s) => (s ? `<span class="t-${cls}">${esc(s)}</span>` : '');

  /**
   * Runs a global regex over src; classify(match) returns markup, gaps are escaped as plain text.
   * @param {string} src @param {RegExp} re @param {(m: RegExpExecArray) => string} classify
   */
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

  /** @param {string} src */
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
  /** @param {RegExp} re @param {string} src @param {number} at */
  const ahead = (re, src, at) => ((re.lastIndex = at), re.test(src));

  /** @param {string} src */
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

  /** @param {string} attrs */
  const attrMarkup = (attrs) => scan(attrs, ATTR_RE, ([, sp, name, eq, val]) => esc(sp) + wrap('attr', name) + wrap('pun', eq) + wrap('str', val));

  /** HTML, with the contents of style and script elements highlighted as CSS and JS. @param {string} src */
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

  /** @param {Lang} lang @param {string} src @returns {string} escaped HTML */
  const highlight = (lang, src) => highlighters[lang](src);

  return { highlight };
})();
