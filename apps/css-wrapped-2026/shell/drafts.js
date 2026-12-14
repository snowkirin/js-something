/**
 * The reader's edits per feature. Drafts live in memory first and are mirrored to storage,
 * so editing still works when storage is unavailable.
 *
 * Each stored draft records a fingerprint of the original demo it was edited from. When a later
 * version of features/*.js changes that demo, the draft is reported as stale, so the app can tell
 * the reader instead of silently showing old code in place of the updated example.
 */
const ShellDrafts = (() => {
  const PREFIX = 'cssw:draft:';
  const { LANGS } = ShellUtil;

  /** FNV-1a hash of the three sources, in base 36. @param {Code} code */
  function fingerprint({ html, css, js }) {
    const s = `${html}\u0000${css}\u0000${js}`;
    let h = 0x811c9dc5;
    for (let i = 0; i < s.length; i++) {
      h ^= s.charCodeAt(i);
      h = Math.imul(h, 0x01000193);
    }
    return (h >>> 0).toString(36);
  }

  /**
   * @param {Feature[]} features
   * @param {{ get(key: string): any, set(key: string, value: unknown): void, del(key: string): void }} store
   */
  function create(features, store) {
    /** @type {Map<string, { code: Code, base: string | null }>} base is null for drafts saved before fingerprints */
    const drafts = new Map();
    for (const f of features) {
      const d = store.get(PREFIX + f.id);
      if (!(d && LANGS.every((l) => typeof d[l] === 'string'))) continue;
      // The original may have been updated to exactly what the reader had typed.
      if (LANGS.every((l) => d[l] === f.demo[l])) {
        store.del(PREFIX + f.id);
        continue;
      }
      drafts.set(f.id, { code: { html: d.html, css: d.css, js: d.js }, base: typeof d.base === 'string' ? d.base : null });
    }

    return {
      /** @param {string} id */
      has: (id) => drafts.has(id),
      /** @param {string} id @returns {Code | undefined} */
      code: (id) => drafts.get(id)?.code,
      /**
       * Whether f's draft was edited from the original f has now: 'changed' when it was edited from
       * another one, 'unknown' when it was saved before drafts recorded their original.
       * @param {Feature} f @returns {'changed' | 'unknown' | null}
       */
      staleness(f) {
        const d = drafts.get(f.id);
        if (!d || d.base === fingerprint(f.demo)) return null;
        return d.base === null ? 'unknown' : 'changed';
      },
      /**
       * Keeps code as f's draft, or drops the draft when code equals the original.
       * @param {Feature} f @param {Code} code @returns {boolean} whether f has a draft now
       */
      save(f, code) {
        const changed = LANGS.some((l) => code[l] !== f.demo[l]);
        if (changed) {
          const base = fingerprint(f.demo);
          drafts.set(f.id, { code: { ...code }, base });
          store.set(PREFIX + f.id, { ...code, base });
        } else {
          drafts.delete(f.id);
          store.del(PREFIX + f.id);
        }
        return changed;
      },
    };
  }

  return { create };
})();
