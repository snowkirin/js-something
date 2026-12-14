/**
 * The feature list: support marks, "edited" marks, search, the current item, and the drawer it
 * becomes on medium and narrow screens.
 */
const ShellSidebar = (() => {
  const { $, el, icon, plainText } = ShellUtil;

  /**
   * @param {{
   *   categories: Category[],
   *   features: Feature[],
   *   supported: Map<string, boolean>,
   *   hasDraft: (id: string) => boolean,
   * }} opts
   */
  function create({ categories, features, supported, hasDraft }) {
    const drawerMq = matchMedia('(max-width: 1199px)');
    const ui = {
      list: $('sideList'),
      empty: $('sideEmpty'),
      search: /** @type {HTMLInputElement} */ ($('search')),
      sidebar: $('sidebar'),
      scrim: $('scrim'),
      menuBtn: $('menuBtn'),
      // Made inert while the drawer is open.
      behind: [$('work'), $('desc'), /** @type {HTMLElement} */ (document.querySelector('.footer'))],
    };

    /** @type {Map<string, { li: HTMLLIElement, a: HTMLAnchorElement, edited: HTMLSpanElement, haystack: string }>} */
    const items = new Map();
    /** @type {{ section: HTMLElement, count: HTMLSpanElement, items: Feature[] }[]} */
    const groups = [];

    function build() {
      const frag = document.createDocumentFragment();
      for (const cat of categories) {
        const catItems = features.filter((f) => f.cat === cat.key);
        if (!catItems.length) continue;
        const section = el('section', 'cat');
        const headingId = `cat-${cat.key}`;
        const title = el('h2', 'cat-title');
        title.id = headingId;
        const count = el('span', 'cat-count', String(catItems.length));
        count.setAttribute('aria-label', `${catItems.length}개`);
        title.append(el('span', '', cat.ko), count);
        const list = el('ul', 'cat-list');
        list.setAttribute('aria-labelledby', headingId);
        for (const f of catItems) {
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
          edited.hidden = !hasDraft(f.id);
          a.append(sup, text, edited);
          li.append(a);
          list.append(li);
          items.set(f.id, { li, a, edited, haystack: [f.ko, f.name, plainText(f.tagline)].join('\n').toLowerCase() });
        }
        section.append(title, list);
        groups.push({ section, count, items: catItems });
        frag.append(section);
      }
      ui.list.replaceChildren(frag);
    }

    function filter() {
      const q = ui.search.value.trim().toLowerCase();
      let total = 0;
      for (const g of groups) {
        let n = 0;
        for (const f of g.items) {
          const item = items.get(f.id);
          if (!item) continue;
          const hit = !q || item.haystack.includes(q);
          item.li.hidden = !hit;
          if (hit) n++;
        }
        g.section.hidden = n === 0;
        g.count.textContent = String(n);
        g.count.setAttribute('aria-label', `${n}개`);
        total += n;
      }
      ui.empty.hidden = total > 0;
    }

    /** Scrolls only the list, never the page: the list may sit in an off-screen drawer. @param {HTMLElement | undefined} node */
    function revealInList(node) {
      if (!node) return;
      const r = node.getBoundingClientRect();
      const box = ui.list.getBoundingClientRect();
      if (r.top < box.top || r.bottom > box.bottom) ui.list.scrollTop += r.top - box.top - (box.height - r.height) / 2;
    }

    const isNavOpen = () => document.body.classList.contains('nav-open');

    /** Opens or closes the drawer; on wide screens the list is always shown and this only closes. @param {boolean} open */
    function setNav(open) {
      const wasOpen = isNavOpen();
      const nowOpen = open && drawerMq.matches;
      document.body.classList.toggle('nav-open', nowOpen);
      ui.menuBtn.setAttribute('aria-expanded', String(nowOpen));
      ui.menuBtn.setAttribute('aria-label', nowOpen ? '기능 목록 닫기' : '기능 목록 열기');
      ui.scrim.hidden = !nowOpen;
      for (const node of ui.behind) node.inert = nowOpen;
      if (nowOpen) ui.search.focus();
      else if (wasOpen && ui.sidebar.contains(document.activeElement)) ui.menuBtn.focus();
    }

    ui.search.addEventListener('input', filter);
    ui.menuBtn.addEventListener('click', () => setNav(!isNavOpen()));
    ui.scrim.addEventListener('click', () => setNav(false));
    ui.list.addEventListener('click', (e) => {
      if (/** @type {Element} */ (e.target).closest('a')) setNav(false);
    });
    drawerMq.addEventListener('change', () => setNav(false));

    build();

    return {
      /** Marks id as the current feature and scrolls it into view in the list. @param {string} id */
      markCurrent(id) {
        for (const [fid, item] of items) {
          if (fid === id) item.a.setAttribute('aria-current', 'page');
          else item.a.removeAttribute('aria-current');
        }
        revealInList(items.get(id)?.a);
      },
      /** @param {string} id */
      paintEdited(id) {
        const item = items.get(id);
        if (item) item.edited.hidden = !hasDraft(id);
      },
      setNav,
      isNavOpen,
    };
  }

  return { create };
})();
