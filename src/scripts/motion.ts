// Unified Silky Motion Engine — Diagonal Theme Sweep, Ethereal Veil, Gliding Rails, Bookmarks & Opt-in Gentle Chime

export interface BookmarkEntry {
  slug: string;
  title: string;
  date: string;
  url: string;
}

const SOUND_KEY = 'lumidouce:sound';
const BOOKMARK_KEY = 'lumidouce:bookmarks';
const VEIL_FLAG = 'lumidouce:veil-in';

let audioCtx: AudioContext | null = null;
let lastMoveTick = 0;

function isReducedMotion(): boolean {
  return window.matchMedia('(prefers-reduced-motion: reduce)').matches;
}

export function isSoundOn(): boolean {
  try { return localStorage.getItem(SOUND_KEY) === 'on'; } catch { return false; }
}

export function playCue(cue: 'move' | 'press' | 'confirm' | 'switch' | 'navigate'): void {
  if (!isSoundOn() || isReducedMotion()) return;
  const nowMs = performance.now();
  if (cue === 'move' && nowMs - lastMoveTick < 60) return;
  if (cue === 'move') lastMoveTick = nowMs;

  try {
    const AudioCtor = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    if (!audioCtx) audioCtx = new AudioCtor();
    if (audioCtx.state === 'suspended') audioCtx.resume();

    const t = audioCtx.currentTime;
    const osc = audioCtx.createOscillator();
    const gain = audioCtx.createGain();
    const profiles = {
      move:     { type: 'sine' as OscillatorType,     f0: 880, f1: 1040, dur: 0.032, vol: 0.016 },
      press:    { type: 'sine' as OscillatorType,     f0: 520, f1: 660,  dur: 0.045, vol: 0.026 },
      confirm:  { type: 'triangle' as OscillatorType, f0: 660, f1: 990,  dur: 0.08,  vol: 0.03 },
      switch:   { type: 'sine' as OscillatorType,     f0: 587, f1: 880,  dur: 0.09,  vol: 0.026 },
      navigate: { type: 'sine' as OscillatorType,     f0: 440, f1: 659,  dur: 0.10,  vol: 0.024 },
    };
    const p = profiles[cue];
    osc.type = p.type;
    osc.frequency.setValueAtTime(p.f0, t);
    osc.frequency.exponentialRampToValueAtTime(p.f1, t + p.dur);
    gain.gain.setValueAtTime(0.0001, t);
    gain.gain.linearRampToValueAtTime(p.vol, t + 0.008);
    gain.gain.exponentialRampToValueAtTime(0.0001, t + p.dur);
    osc.connect(gain);
    gain.connect(audioCtx.destination);
    osc.start(t);
    osc.stop(t + p.dur + 0.015);
  } catch {}
}

export function toggleSound(): boolean {
  const next = !isSoundOn();
  try { localStorage.setItem(SOUND_KEY, next ? 'on' : 'off'); } catch {}
  syncUI();
  if (next) playCue('confirm');
  return next;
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
  const isDark = next === 'dark';
  playCue('switch');
  runViewSweep(next === 'light', () => {
    document.documentElement.dataset.theme = next;
    document.documentElement.style.colorScheme = isDark ? 'only dark' : 'only light';
    const mcs = document.getElementById('meta-color-scheme');
    if (mcs) mcs.setAttribute('content', isDark ? 'only dark' : 'only light');
    const mtc = document.getElementById('meta-theme-color');
    if (mtc) mtc.setAttribute('content', isDark ? '#14111d' : '#fcf9fb');
    try { localStorage.setItem('lumidouce:theme', next); } catch {}
    syncUI();
    window.dispatchEvent(new CustomEvent('lumidouce:visualchange'));
  });
}

// ============== 2. Ethereal Silky Cross-Page Veil ==============
async function playVeil(phase: 'cover' | 'reveal', label?: string): Promise<void> {
  const veil = document.getElementById('page-veil');
  const word = document.getElementById('page-veil-word');
  if (!veil || isReducedMotion()) return;
  if (word && label) word.textContent = label;

  const dur = phase === 'cover' ? 210 : 310;
  const frames =
    phase === 'cover'
      ? [{ opacity: 0, transform: 'scale(1.012)' }, { opacity: 1, transform: 'scale(1)' }]
      : [{ opacity: 1, transform: 'scale(1)' }, { opacity: 0, transform: 'scale(0.99)' }];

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
    const incoming = sessionStorage.getItem(VEIL_FLAG);
    if (incoming) {
      sessionStorage.removeItem(VEIL_FLAG);
      const veil = document.getElementById('page-veil');
      if (veil && !isReducedMotion()) {
        veil.style.opacity = '1';
        requestAnimationFrame(() => {
          void playVeil('reveal', incoming);
        });
      }
    }
  } catch {}

  // Back/forward cache restores the page exactly as it was frozen: with the cover veil still
  // fully opaque. Reset it so returning to a page never leaves a blank screen.
  window.addEventListener('pageshow', (e) => {
    if (!e.persisted) return;
    // The reveal flag was set for a navigation that bfcache just undid; a stale flag would make
    // the next reload/typed-URL load play a bogus reveal.
    try { sessionStorage.removeItem(VEIL_FLAG); } catch {}
    const veil = document.getElementById('page-veil');
    if (veil) {
      veil.getAnimations().forEach((a) => a.cancel());
      veil.style.opacity = '0';
    }
    // The frozen page may predate theme / sound / reading-shelf changes made on other pages.
    try {
      const saved = localStorage.getItem('lumidouce:theme') === 'dark' ? 'dark' : 'light';
      const root = document.documentElement;
      if ((root.dataset.theme || 'light') !== saved) {
        root.dataset.theme = saved;
        window.dispatchEvent(new CustomEvent('lumidouce:visualchange'));
      }
    } catch {}
    syncUI();
    syncBookmarksUI();
  });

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
    playCue('navigate');

    const label =
      dest.pathname === '/'
        ? 'Lumidouce'
        : dest.pathname.startsWith('/posts/')
          ? 'Chronicle'
          : dest.pathname.startsWith('/posts')
            ? 'Essays'
            : dest.pathname.startsWith('/moments')
              ? 'Moments'
              : dest.pathname.startsWith('/projects')
                ? 'Works'
                : dest.pathname.startsWith('/collection')
                  ? 'Collection'
                  : dest.pathname.startsWith('/about')
                    ? 'About'
                    : 'Lumidouce';

    try { sessionStorage.setItem(VEIL_FLAG, label); } catch {}
    void playVeil('cover', label).then(() => {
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
    link.addEventListener('pointerenter', () => { playCue('move'); placeRail(link); });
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
      row.addEventListener('pointerenter', () => { playCue('move'); snapTo(row); });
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
      if (r.top < vh + 60 && r.bottom > -60) el.classList.add('is-visible');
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

// ============== 5. Reading Shelf (阅读夹) ==============
export function getBookmarks(): BookmarkEntry[] {
  try { return JSON.parse(localStorage.getItem(BOOKMARK_KEY) || '[]'); } catch { return []; }
}

export function toggleBookmark(entry: BookmarkEntry): boolean {
  const list = getBookmarks();
  const idx = list.findIndex((b) => b.slug === entry.slug);
  let saved = false;
  if (idx >= 0) list.splice(idx, 1);
  else { list.unshift(entry); saved = true; }
  try { localStorage.setItem(BOOKMARK_KEY, JSON.stringify(list)); } catch {}
  playCue('confirm');
  syncBookmarksUI();
  return saved;
}

export function syncBookmarksUI(): void {
  const list = getBookmarks();
  const slugs = new Set(list.map((b) => b.slug));

  document.querySelectorAll('[data-shelf-count]').forEach((el) => {
    el.textContent = list.length > 0 ? String(list.length).padStart(2, '0') : '';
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
      shelfList.innerHTML = '<div class="py-7 text-center text-xs ink-muted">阅读夹还是空的</div>';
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
        playCue('press');
        shelfPanel.animate(
          [{ opacity: 0, transform: 'translateY(-6px)' }, { opacity: 1, transform: 'translateY(0)' }],
          { duration: 200, easing: 'cubic-bezier(0.22, 1, 0.36, 1)' },
        );
      }
    });
    document.addEventListener('click', (e) => {
      // composedPath() is captured at dispatch time; `e.target` may already be detached because
      // the shelf list re-renders (e.g. after clicking "移除"), which made contains() fail.
      const inside = e.composedPath().includes(shelfPanel);
      if (!shelfPanel.classList.contains('hidden') && !inside && e.target !== shelfTrigger) {
        shelfPanel.classList.add('hidden');
      }
    });
  }
}

export function syncUI(): void {
  const th = document.documentElement.dataset.theme || 'light';
  const isDark = th === 'dark';
  const sound = isSoundOn();
  document.documentElement.style.colorScheme = isDark ? 'only dark' : 'only light';
  const mcs = document.getElementById('meta-color-scheme');
  if (mcs) mcs.setAttribute('content', isDark ? 'only dark' : 'only light');
  const mtc = document.getElementById('meta-theme-color');
  if (mtc) mtc.setAttribute('content', isDark ? '#14111d' : '#fcf9fb');
  document.querySelectorAll('[data-theme-label]').forEach((el) => {
    el.textContent = isDark ? '星穹' : '晨星';
  });
  document.querySelectorAll('[data-sound-label]').forEach((el) => {
    el.textContent = sound ? '轻音 开' : '轻音 关';
  });
}

function initProseExtras(): void {
  // Tap / keyboard toggle for spoiler masks
  function toggleSpoiler(sp: Element) {
    const revealed = sp.classList.toggle('is-revealed');
    sp.setAttribute('aria-pressed', revealed ? 'true' : 'false');
  }
  document.addEventListener('click', (e) => {
    const sp = (e.target as HTMLElement | null)?.closest('.lm-spoiler');
    if (!sp) return;
    toggleSpoiler(sp);
  });
  document.addEventListener('keydown', (e) => {
    if (e.key !== 'Enter' && e.key !== ' ') return;
    const sp = (e.target as HTMLElement | null)?.closest('.lm-spoiler');
    if (!sp) return;
    e.preventDefault();
    toggleSpoiler(sp);
  });

  // Optional live GitHub repo card enrichment (gracefully skips on rate limit/offline)
  document.querySelectorAll<HTMLElement>('[data-github-repo]').forEach((card) => {
    const repo = card.dataset.githubRepo;
    if (!repo) return;
    fetch(`https://api.github.com/repos/${repo}`)
      .then((res) => (res.ok ? res.json() : null))
      .then((data: { stargazers_count?: number; language?: string; description?: string } | null) => {
        if (!data) return;
        const metaEl = card.querySelector('[data-gh-meta]');
        const parts: string[] = [];
        if (data.language) parts.push(data.language);
        if (typeof data.stargazers_count === 'number') parts.push(`✦ ${data.stargazers_count}`);
        if (metaEl && parts.length) metaEl.textContent = parts.join(' · ');
        const descEl = card.querySelector('[data-gh-desc]');
        if (descEl && data.description && descEl.textContent === '点击前往 GitHub 查看源码与最新动态') {
          descEl.textContent = data.description;
        }
      })
      .catch(() => {});
  });
}

export function bootMotion(): void {
  const win = window as unknown as Record<string, unknown>;
  win.__toggleLumidouceTheme = toggleTheme;
  win.__toggleLumidouceSound = toggleSound;
  win.__playCue = playCue;

  syncUI();
  syncBookmarksUI();
  initVeilNavigation();
  initNavRail();
  initFocusRails();
  initScrollReveal();
  initBookmarks();
  initProseExtras();
}

bootMotion();
