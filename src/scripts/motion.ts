// Unified Motion Engine — Diagonal Theme Sweep, Clean Cross-Page Fade, Gliding Rails & Bookmarks

export interface BookmarkEntry {
  slug: string;
  title: string;
  date: string;
  url: string;
}

const BOOKMARK_KEY = 'lumidouce:bookmarks';
const VEIL_FLAG = 'lumidouce:veil-in';

function isReducedMotion(): boolean {
  return window.matchMedia('(prefers-reduced-motion: reduce)').matches;
}

// ============== 1. Diagonal Light-Sweep Theme Toggle ==============
function runViewSweep(reverse: boolean, mutate: () => void): void {
  const doc = document as Document & {
    startViewTransition?: (cb: () => void) => { finished: Promise<void> };
  };
  if (isReducedMotion() || typeof doc.startViewTransition !== 'function') {
    mutate();
    return;
  }
  document.documentElement.dataset.flip = reverse ? 'back' : 'forward';
  const vt = doc.startViewTransition(() => {
    mutate();
  });
  vt.finished.finally(() => {
    delete document.documentElement.dataset.flip;
  });
}

export function toggleTheme(): void {
  const cur = document.documentElement.dataset.theme || 'light';
  const next = cur === 'dark' ? 'light' : 'dark';
  runViewSweep(next === 'light', () => {
    document.documentElement.dataset.theme = next;
    try { localStorage.setItem('lumidouce:theme', next); } catch {}
    syncUI();
    window.dispatchEvent(new CustomEvent('lumidouce:visualchange'));
  });
}

// ============== 2. Fast, Clean Cross-Page Fade ==============
async function playVeil(phase: 'cover' | 'reveal'): Promise<void> {
  const veil = document.getElementById('page-veil');
  if (!veil || isReducedMotion()) return;

  const dur = phase === 'cover' ? 160 : 240;
  const frames = phase === 'cover' ? [{ opacity: 0 }, { opacity: 1 }] : [{ opacity: 1 }, { opacity: 0 }];

  const anim = veil.animate(frames, {
    duration: dur,
    easing: 'cubic-bezier(0.22, 1, 0.36, 1)',
    fill: 'forwards',
  });
  await anim.finished;
  if (phase === 'reveal') {
    anim.cancel();
    veil.style.opacity = '0';
  }
}

function initVeilNavigation(): void {
  try {
    if (sessionStorage.getItem(VEIL_FLAG)) {
      sessionStorage.removeItem(VEIL_FLAG);
      const veil = document.getElementById('page-veil');
      if (veil && !isReducedMotion()) {
        veil.style.opacity = '1';
        requestAnimationFrame(() => {
          void playVeil('reveal');
        });
      }
    }
  } catch {}

  document.addEventListener('click', (e) => {
    if (e.defaultPrevented || e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
    const anchor = (e.target as HTMLElement | null)?.closest('a[href]') as HTMLAnchorElement | null;
    if (!anchor) return;
    if (anchor.target === '_blank' || anchor.hasAttribute('download')) return;

    const href = anchor.getAttribute('href') || '';
    if (!href || href.startsWith('#') || href.endsWith('.xml') || href.endsWith('.json')) return;

    const dest = new URL(anchor.href, window.location.href);
    if (dest.origin !== window.location.origin) return;
    if (dest.pathname === window.location.pathname && dest.search === window.location.search) return;

    e.preventDefault();
    try { sessionStorage.setItem(VEIL_FLAG, '1'); } catch {}
    void playVeil('cover').then(() => {
      window.location.href = dest.href;
    });
  });
}

// ============== 3. Sliding Navbar Rail & Gliding List Focus ==============
function initNavRail(): void {
  const track = document.querySelector('[data-nav-track]') as HTMLElement | null;
  const rail = track?.querySelector('.nav-rail') as HTMLElement | null;
  if (!track || !rail) return;

  const links = Array.from(track.querySelectorAll('a[data-nav-item]')) as HTMLElement[];
  const activeLink = links.find((a) => a.dataset.navActive === 'true') || null;

  function placeRail(el: HTMLElement | null) {
    if (!el || !track || !rail) {
      rail?.classList.remove('ready');
      return;
    }
    const tr = track.getBoundingClientRect();
    const r = el.getBoundingClientRect();
    rail.style.setProperty('--rail-x', `${Math.round(r.left - tr.left)}px`);
    rail.style.setProperty('--rail-w', `${Math.round(r.width)}px`);
    rail.classList.add('ready');
  }

  links.forEach((link) => {
    link.addEventListener('pointerenter', () => placeRail(link));
    link.addEventListener('focus', () => placeRail(link));
  });

  track.addEventListener('pointerleave', () => placeRail(activeLink));
  window.addEventListener('resize', () => placeRail(activeLink));
  requestAnimationFrame(() => placeRail(activeLink));
}

function initFocusRails(): void {
  document.querySelectorAll('[data-focus-list]').forEach((listEl) => {
    const list = listEl as HTMLElement;
    const rail = list.querySelector('.focus-rail') as HTMLElement | null;
    if (!rail) return;

    const rows = Array.from(list.querySelectorAll('[data-focus-row]')) as HTMLElement[];

    function snapTo(row: HTMLElement | null) {
      if (!row || !rail) {
        rail?.classList.remove('active');
        return;
      }
      const lr = list.getBoundingClientRect();
      const rr = row.getBoundingClientRect();
      rail.style.setProperty('--rail-y', `${Math.round(rr.top - lr.top)}px`);
      rail.style.setProperty('--rail-h', `${Math.round(rr.height)}px`);
      rail.classList.add('active');
    }

    rows.forEach((row) => {
      row.addEventListener('pointerenter', () => snapTo(row));
      row.addEventListener('focusin', () => snapTo(row));
    });

    list.addEventListener('pointerleave', () => snapTo(null));
  });
}

// ============== 4. Resilient Scroll Reveal ==============
function initScrollReveal(): void {
  const els = Array.from(document.querySelectorAll('[data-reveal]'));
  if (!els.length) return;
  if (isReducedMotion() || typeof IntersectionObserver === 'undefined') {
    els.forEach((el) => el.classList.add('is-visible'));
    return;
  }

  function revealInView() {
    const vh = window.innerHeight || 900;
    els.forEach((el) => {
      if (el.classList.contains('is-visible')) return;
      const r = el.getBoundingClientRect();
      if (r.top < vh + 60 && r.bottom > -60) {
        el.classList.add('is-visible');
      }
    });
  }

  const io = new IntersectionObserver(
    (entries) => {
      entries.forEach((entry) => {
        if (entry.isIntersecting) {
          entry.target.classList.add('is-visible');
          io.unobserve(entry.target);
        }
      });
    },
    { threshold: 0.01, rootMargin: '80px 0px 80px 0px' },
  );

  els.forEach((el) => io.observe(el));
  window.addEventListener('scroll', revealInView, { passive: true });
  requestAnimationFrame(revealInView);
}

// ============== 5. Reading Shelf (收藏夹) ==============
export function getBookmarks(): BookmarkEntry[] {
  try {
    return JSON.parse(localStorage.getItem(BOOKMARK_KEY) || '[]');
  } catch {
    return [];
  }
}

export function toggleBookmark(entry: BookmarkEntry): boolean {
  const list = getBookmarks();
  const idx = list.findIndex((b) => b.slug === entry.slug);
  let saved = false;
  if (idx >= 0) {
    list.splice(idx, 1);
  } else {
    list.unshift(entry);
    saved = true;
  }
  try { localStorage.setItem(BOOKMARK_KEY, JSON.stringify(list)); } catch {}
  syncBookmarksUI();
  return saved;
}

export function syncBookmarksUI(): void {
  const list = getBookmarks();
  const slugs = new Set(list.map((b) => b.slug));

  document.querySelectorAll('[data-shelf-count]').forEach((el) => {
    el.textContent = list.length > 0 ? String(list.length) : '';
    el.classList.toggle('hidden', list.length === 0);
  });

  document.querySelectorAll('[data-bookmark-btn]').forEach((el) => {
    const btn = el as HTMLElement;
    const slug = btn.dataset.bookmarkSlug || '';
    const active = slugs.has(slug);
    btn.setAttribute('aria-pressed', active ? 'true' : 'false');
    btn.classList.toggle('ink-accent', active);
    const label = btn.querySelector('[data-bookmark-label]');
    if (label) label.textContent = active ? '已收藏' : '收藏';
  });

  const shelfList = document.getElementById('shelf-items');
  if (shelfList) {
    if (!list.length) {
      shelfList.innerHTML =
        '<div class="py-7 text-center text-xs ink-muted">还没有收藏的文章</div>';
    } else {
      shelfList.innerHTML = list
        .map(
          (b) => `
          <div class="py-2.5 flex items-baseline justify-between gap-3 border-b hairline last:border-b-0">
            <a href="${b.url}" class="min-w-0 flex-1 group">
              <div class="text-sm font-medium truncate group-hover:underline">${b.title.replace(/</g, '&lt;')}</div>
              <div class="text-xs ink-muted mt-0.5 tabular-nums">${b.date}</div>
            </a>
            <button type="button" data-remove-bookmark="${b.slug}" class="text-xs ink-muted hover:opacity-100 cursor-pointer shrink-0">移除</button>
          </div>`,
        )
        .join('');

      shelfList.querySelectorAll('[data-remove-bookmark]').forEach((btn) => {
        btn.addEventListener('click', () => {
          const slug = (btn as HTMLElement).dataset.removeBookmark || '';
          const found = getBookmarks().find((x) => x.slug === slug);
          if (found) toggleBookmark(found);
        });
      });
    }
  }
}

function initBookmarks(): void {
  document.addEventListener('click', (e) => {
    const btn = (e.target as HTMLElement | null)?.closest('[data-bookmark-btn]') as HTMLElement | null;
    if (!btn) return;
    e.preventDefault();
    e.stopPropagation();
    toggleBookmark({
      slug: btn.dataset.bookmarkSlug || '',
      title: btn.dataset.bookmarkTitle || '',
      date: btn.dataset.bookmarkDate || '',
      url: btn.dataset.bookmarkUrl || '/',
    });
  });

  const shelfTrigger = document.getElementById('shelf-toggle-btn');
  const shelfPanel = document.getElementById('shelf-panel');
  if (shelfTrigger && shelfPanel) {
    shelfTrigger.addEventListener('click', (e) => {
      e.stopPropagation();
      const open = !shelfPanel.classList.contains('hidden');
      shelfPanel.classList.toggle('hidden', open);
      if (!open) {
        syncBookmarksUI();
        shelfPanel.animate(
          [{ opacity: 0, transform: 'translateY(-6px)' }, { opacity: 1, transform: 'translateY(0)' }],
          { duration: 200, easing: 'cubic-bezier(0.22, 1, 0.36, 1)' },
        );
      }
    });
    document.addEventListener('click', (e) => {
      if (!shelfPanel.classList.contains('hidden') && !shelfPanel.contains(e.target as Node) && e.target !== shelfTrigger) {
        shelfPanel.classList.add('hidden');
      }
    });
  }
}

// ============== 6. Global State Sync ==============
export function syncUI(): void {
  const th = document.documentElement.dataset.theme || 'light';
  document.querySelectorAll('[data-theme-label]').forEach((el) => {
    el.textContent = th === 'dark' ? '浅色' : '深色';
  });
}

export function bootMotion(): void {
  const win = window as unknown as Record<string, unknown>;
  win.__toggleLumidouceTheme = toggleTheme;

  syncUI();
  syncBookmarksUI();
  initVeilNavigation();
  initNavRail();
  initFocusRails();
  initScrollReveal();
  initBookmarks();
}

bootMotion();
