// Data contract shared by registry.js, every features/*.js file, the shell (shell/*.js, app.js)
// and scripts/verify.mjs. The browser never loads this file: `pnpm typecheck` checks the page's
// classic scripts against it, and registry.js validates the same rules at runtime.
//
// The types live here rather than as JSDoc @typedef in registry.js because TypeScript 7 reports a
// typedef written right before an IIFE as a duplicate identifier.

type CategoryKey = 'ui' | 'interaction' | 'layout' | 'productivity' | 'nextgen';

interface Category {
  key: CategoryKey;
  ko: string;
  en: string;
}

type Lang = 'html' | 'css' | 'js';

interface Link {
  label: string;
  /** Always https:// */
  href: string;
}

interface Code {
  html: string;
  css: string;
  js: string;
}

/**
 * One feature record.
 *
 * Rich fields (tagline, body paragraphs, fallback, simulated, detectNote) are rendered as HTML.
 * Their only markup is <code>, <strong> and <kbd> without attributes; any other < is written as
 * &lt;. name, ko and link labels are plain text and may contain < literally.
 */
interface Feature {
  /** kebab-case slug, unique; doubles as location.hash */
  id: string;
  cat: CategoryKey;
  /** original English name as written on chrome.dev */
  name: string;
  /** Korean title */
  ko: string;
  /** one Korean sentence: what it does */
  tagline: string;
  /** Chrome version stated by the source, else null */
  chrome: number | null;
  /** feature test, runs in the host page and in the preview */
  detect: () => boolean;
  /** Korean paragraphs */
  body: string[];
  /** minimal snippets from the source */
  syntax: { lang: Lang; code: string }[];
  /** Korean: what unsupported browsers do and how to cope */
  fallback: string;
  /** Korean: why the preview can only approximate the feature */
  simulated?: string;
  /**
   * Korean, shown under the support badge: what detect() cannot tell apart, for records whose
   * test only checks that a related property parses
   */
  detectNote?: string;
  /** editable demo, rendered by buildDoc into the preview iframe */
  demo: Code;
  /** original CodePen demo first, then MDN / spec / articles */
  links: Link[];
  /**
   * Run the preview without `sandbox`, sharing the host's origin and thread. Only for demos that
   * need behavior an opaque origin disables (Navigation API events, responsive iframe sizing);
   * measured in Chrome 158. Every other preview gets `sandbox`, which isolates it so a runaway
   * loop cannot freeze the host.
   *
   * A sameOrigin preview can read and change the host page and its storage, which is safe only
   * because its code is either this repo's demo or what the reader typed. Never run code from
   * anywhere else (a shared link, an import) in a sameOrigin preview: that would be XSS.
   */
  sameOrigin?: true;
}

interface CSSWRegistry {
  categories: Category[];
  features: Feature[];
  /** Validates each record; invalid ones are reported with console.error and dropped. */
  add(list: Feature[]): void;
  /** Problems with a record, empty when it is valid. Takes anything, since it checks the shape. */
  validate(f: unknown): string[];
  /** The preview document, meant for iframe.srcdoc. */
  buildDoc(code: Code): string;
  /** The preview iframe's sandbox attribute, or null for a sameOrigin feature. */
  sandboxFor(f: Feature): string | null;
}

declare var CSSW: CSSWRegistry;
