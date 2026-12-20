(() => {
  'use strict';
  if (window.__roxStudioMotionInit) return;
  window.__roxStudioMotionInit = true;

  const reduced = window.matchMedia('(prefers-reduced-motion: reduce)');
  const videos = [...document.querySelectorAll('main .rox-studio-motion')];
  if (!videos.length) return;

  const items = videos.map(v => ({
    v,
    card: v.parentElement,
    visible: false,
    pending: false,
    failed: false,
    retry: 0,
    intentionalPause: false,
    retryTimer: 0
  }));

  function isInViewport(el) {
    const r = el.getBoundingClientRect();
    const vh = window.innerHeight || document.documentElement.clientHeight;
    return r.width > 0 && r.height > 0 && r.bottom > -120 && r.top < vh + 120;
  }

  function isActive(item) {
    return item.visible && !document.hidden && !reduced.matches && !item.failed;
  }

  function ensureAttributes(v) {
    v.defaultMuted = true;
    v.muted = true;
    v.loop = true;
    v.playsInline = true;
    v.setAttribute('muted', '');
    v.setAttribute('playsinline', '');
    v.setAttribute('webkit-playsinline', '');
    v.setAttribute('loop', '');
  }

  function sync(item) {
    const v = item.v;
    if (!isActive(item)) {
      item.intentionalPause = true;
      if (!v.paused) v.pause();
      return;
    }

    ensureAttributes(v);
    if (!v.hasAttribute('src') && v.dataset.src) {
      v.src = v.dataset.src;
      v.preload = 'auto';
    }
    if (!v.paused || item.pending) return;

    item.intentionalPause = false;
    item.pending = true;
    Promise.resolve(v.play())
      .then(() => {
        item.retry = 0;
        item.failed = false;
        item.card.classList.add('rox-studio-playing');
      })
      .catch(() => {
        // Keep poster visible only if video isn't actively playing; retry on next interaction/tick.
        if (v.paused) item.card.classList.remove('rox-studio-playing');
      })
      .finally(() => {
        item.pending = false;
        if (!isActive(item)) {
          item.intentionalPause = true;
          v.pause();
        }
      });
  }

  function refreshAll() {
    for (const item of items) {
      item.visible = isInViewport(item.card);
      sync(item);
    }
  }

  for (const item of items) {
    const v = item.v;
    ensureAttributes(v);

    v.addEventListener('playing', () => {
      item.retry = 0;
      item.failed = false;
      item.card.classList.add('rox-studio-playing');
    });

    v.addEventListener('canplay', () => {
      if (isActive(item) && v.paused) sync(item);
    });

    v.addEventListener('pause', () => {
      if (item.intentionalPause) {
        item.intentionalPause = false;
        return;
      }
      if (isActive(item)) {
        setTimeout(() => {
          if (isActive(item) && v.paused) sync(item);
        }, 180);
      }
    });

    v.addEventListener('stalled', () => {
      if (isActive(item) && v.paused) {
        setTimeout(() => sync(item), 400);
      }
    });

    v.addEventListener('ended', () => {
      if (!isActive(item)) return;
      v.currentTime = 0;
      Promise.resolve(v.play()).catch(() => {});
    });

    v.addEventListener('error', () => {
      item.card.classList.remove('rox-studio-playing');
      item.failed = true;
      if (item.retry < 5) {
        item.retry += 1;
        clearTimeout(item.retryTimer);
        item.retryTimer = setTimeout(() => {
          item.failed = false;
          v.removeAttribute('src');
          v.load();
          item.visible = isInViewport(item.card);
          if (item.visible) sync(item);
        }, 1000 * Math.min(item.retry, 4));
      }
    });
  }

  const hasIntersectionObserver = 'IntersectionObserver' in window;
  if (hasIntersectionObserver) {
    const observer = new IntersectionObserver(entries => {
      for (const e of entries) {
        const item = items.find(x => x.card === e.target);
        if (item) {
          item.visible = e.isIntersecting || isInViewport(item.card);
          sync(item);
        }
      }
    }, { rootMargin: '120px 0px', threshold: 0.01 });
    items.forEach(item => observer.observe(item.card));
  }

  let rafPending = false;
  function scheduleRefresh() {
    if (rafPending) return;
    rafPending = true;
    requestAnimationFrame(() => {
      rafPending = false;
      refreshAll();
    });
  }

  // IntersectionObserver already tracks visibility; avoid repeated layout reads on scroll.
  if (!hasIntersectionObserver) window.addEventListener('scroll', scheduleRefresh, { passive: true });
  window.addEventListener('resize', scheduleRefresh, { passive: true });
  document.addEventListener('visibilitychange', refreshAll);
  window.addEventListener('pageshow', refreshAll);
  window.addEventListener('pagehide', () => {
    for (const item of items) {
      item.intentionalPause = true;
      item.v.pause();
    }
  });
  reduced.addEventListener('change', refreshAll);
  window.addEventListener('pointerdown', refreshAll, { passive: true });
  window.addEventListener('touchstart', refreshAll, { passive: true });

  // Self-healing watchdog: resumes any visible 3D motion card paused by browser resource throttling
  setInterval(() => {
    if (document.hidden || reduced.matches) return;
    for (const item of items) {
      if (!hasIntersectionObserver) item.visible = isInViewport(item.card);
      if (item.visible && !item.failed && item.v.paused && !item.pending) {
        sync(item);
      }
    }
  }, 2500);

  refreshAll();
})();
