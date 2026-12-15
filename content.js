(() => {
  const MINI_CLASS = 'ysmp-mini';
  const RATIO = 0.25; // mini activate when player < 25% visible

  let observer = null;
  let host = null;
  let controls = null;
  let dismissed = false;
  let isMini = false;
  let lifted = [];

  const MIN_W = 240;
  const maxWidth = () => Math.min(window.innerWidth * 0.8, 960);
  const clampW = (w) => Math.max(MIN_W, Math.min(w, maxWidth()));
  let miniWidth = 400;

  const applyWidth = () =>
    document.documentElement.style.setProperty('--ysmp-w', miniWidth + 'px');

  // Posisi mini player (px dari kiri atas). null = pakai default kanan bawah dari CSS.
  const EDGE = 16; // jarak minimal dari tepi layar
  const SNAP = 56; // jarak (px) agar player menempel ke tepi saat dilepas
  let miniPos = null;

  const miniHeight = (w) => Math.round((w * 9) / 16);

  // Batas atas: mini player tetap di bawah masthead YouTube
  function topLimit() {
    const m = document.querySelector('#masthead-container');
    if (m) {
      const r = m.getBoundingClientRect();
      if (r.height > 0 && r.bottom > 0) return Math.max(EDGE, Math.ceil(r.bottom) + 8);
    }
    return EDGE;
  }

  function clampPos(p, w = miniWidth, h = miniHeight(w)) {
    const minY = topLimit();
    const maxX = Math.max(EDGE, window.innerWidth - w - EDGE);
    const maxY = Math.max(minY, window.innerHeight - h - EDGE);
    return {
      x: Math.min(Math.max(p.x, EDGE), maxX),
      y: Math.min(Math.max(p.y, minY), maxY),
    };
  }

  // Dilepas dekat tepi layar -> menempel ke tepi tersebut (kiri/kanan/atas/bawah).
  function snapPos(p, w = miniWidth, h = miniHeight(w)) {
    const { x, y } = clampPos(p, w, h);
    const minY = topLimit();
    const maxX = Math.max(EDGE, window.innerWidth - w - EDGE);
    const maxY = Math.max(minY, window.innerHeight - h - EDGE);
    const snapX = x - EDGE <= SNAP ? EDGE : maxX - x <= SNAP ? maxX : x;
    const snapY = y - minY <= SNAP ? minY : maxY - y <= SNAP ? maxY : y;
    return { x: snapX, y: snapY };
  }

  function applyPos(p) {
    miniPos = p;
    const s = document.documentElement.style;
    s.setProperty('--ysmp-x', p.x + 'px');
    s.setProperty('--ysmp-y', p.y + 'px');
    s.setProperty('--ysmp-r', 'auto');
    s.setProperty('--ysmp-b', 'auto');
  }

  function savePos() {
    try {
      chrome.storage.local.set({ ysmpPos: miniPos });
    } catch (_) {}
  }

  // Muat ukuran & posisi terakhir yang disimpan
  try {
    chrome.storage.local.get(['ysmpWidth', 'ysmpPos'], (r) => {
      if (r && r.ysmpWidth) {
        miniWidth = clampW(r.ysmpWidth);
        applyWidth();
      }
      const p = r && r.ysmpPos;
      if (p && Number.isFinite(p.x) && Number.isFinite(p.y)) {
        applyPos(clampPos(p));
      }
    });
  } catch (_) {}

  // Jaga player tetap di dalam layar saat jendela berubah ukuran
  window.addEventListener('resize', () => {
    if (miniPos) applyPos(clampPos(miniPos));
  });

  const isWatchPage = () => location.pathname === '/watch';
  const getPlayer = () => document.getElementById('movie_player');
  const getHost = () =>
    document.querySelector('ytd-watch-flexy #player') ||
    document.querySelector('#player');

  const triggerResize = () =>
    requestAnimationFrame(() => window.dispatchEvent(new Event('resize')));

  function attachResize(handle, player, corner) {
    // Cegah klik handle ikut men-toggle play/pause milik YouTube
    handle.addEventListener('click', (e) => e.stopPropagation());

    handle.addEventListener('pointerdown', (e) => {
      e.preventDefault();
      e.stopPropagation();
      handle.setPointerCapture(e.pointerId);

      const rect = player.getBoundingClientRect();
      const startX = e.clientX;
      const startY = e.clientY;
      const startW = rect.width;
      const left = rect.left;
      const top = rect.top;
      const right = rect.right;
      const bottom = rect.bottom;
      let raf = 0;

      // tarik ke arah luar corner = membesar
      const dirX = corner === 'tr' || corner === 'br' ? 1 : -1;
      const dirY = corner === 'bl' || corner === 'br' ? 1 : -1;

      const onMove = (ev) => {
        const dx = (ev.clientX - startX) * dirX;
        const dy = (ev.clientY - startY) * dirY * (16 / 9);
        const delta = Math.abs(dx) > Math.abs(dy) ? dx : dy;
        miniWidth = clampW(startW + delta);
        applyWidth();
        // pojok yang berlawanan tetap di tempatnya selama resize
        const h = miniHeight(miniWidth);
        const x = corner === 'tl' || corner === 'bl' ? right - miniWidth : left;
        const y = corner === 'tl' || corner === 'tr' ? bottom - h : top;
        applyPos(clampPos({ x, y }, miniWidth, h));
        if (!raf) {
          raf = requestAnimationFrame(() => {
            raf = 0;
            window.dispatchEvent(new Event('resize'));
          });
        }
      };

      const onUp = () => {
        handle.removeEventListener('pointermove', onMove);
        handle.removeEventListener('pointerup', onUp);
        handle.removeEventListener('pointercancel', onUp);
        try {
          chrome.storage.local.set({ ysmpWidth: miniWidth });
        } catch (_) {}
        triggerResize();
      };

      handle.addEventListener('pointermove', onMove);
      handle.addEventListener('pointerup', onUp);
      handle.addEventListener('pointercancel', onUp);
    });
  }

  let drag = null;
  let suppressClick = false;

  // Drag di area video untuk memindahkan mini player
  function attachDrag(player) {
    if (player.dataset.ysmpDrag === '1') return;
    player.dataset.ysmpDrag = '1';

    player.addEventListener(
      'pointerdown',
      (e) => {
        if (!isMini || e.button !== 0) return;
        if (player.classList.contains('ytp-fullscreen')) return;
        // jangan drag dari tombol/handle/progress bar
        if (
          e.target.closest(
            '.ysmp-controls, .ysmp-resize, .ytp-chrome-bottom, .ytp-chrome-top'
          )
        )
          return;

        const r = player.getBoundingClientRect();
        drag = {
          id: e.pointerId,
          startX: e.clientX,
          startY: e.clientY,
          origX: r.left,
          origY: r.top,
          w: r.width,
          h: r.height,
          moved: false,
        };
      },
      true
    );

    player.addEventListener(
      'pointermove',
      (e) => {
        if (!drag || e.pointerId !== drag.id) return;
        if (!player.isConnected) return;
        const dx = e.clientX - drag.startX;
        const dy = e.clientY - drag.startY;

        // tunggu sampai benar-benar digeser, supaya klik play/pause tetap jalan
        if (!drag.moved) {
          if (Math.hypot(dx, dy) < 5) return;
          drag.moved = true;
          try {
            player.setPointerCapture(e.pointerId);
          } catch (_) {}
          document.documentElement.classList.add('ysmp-dragging');
        }

        e.preventDefault();
        e.stopPropagation();
        applyPos(clampPos({ x: drag.origX + dx, y: drag.origY + dy }, drag.w, drag.h));
      },
      true
    );

    const end = (e) => {
      if (!drag || e.pointerId !== drag.id) return;
      if (!player.isConnected) return;
      const moved = drag.moved;
      drag = null;
      document.documentElement.classList.remove('ysmp-dragging');
      try {
        player.releasePointerCapture(e.pointerId);
      } catch (_) {}

      if (!moved) return;
      e.preventDefault();
      e.stopPropagation();

      const r = player.getBoundingClientRect();
      applyPos(snapPos(miniPos || { x: r.left, y: r.top }, r.width, r.height));
      savePos();

      // buang klik yang ikut terpicu setelah drag
      suppressClick = true;
      setTimeout(() => {
        suppressClick = false;
      }, 350);
    };

    player.addEventListener('pointerup', end, true);
    player.addEventListener('pointercancel', end, true);
    // tetap selesaikan drag kalau pointer dilepas di luar player
    window.addEventListener('pointerup', end, true);
    window.addEventListener('pointercancel', end, true);

    const swallow = (e) => {
      if (!suppressClick) return;
      suppressClick = false;
      e.preventDefault();
      e.stopPropagation();
      e.stopImmediatePropagation();
    };
    player.addEventListener('click', swallow, true);
    player.addEventListener('dblclick', swallow, true);
  }

  function ensureControls(player) {
    if (controls && player.contains(controls)) return;

    controls = document.createElement('div');
    controls.className = 'ysmp-controls';

    const up = document.createElement('button');
    up.className = 'ysmp-btn';
    up.title = 'Back to top';
    up.innerHTML =
      '<svg viewBox="0 0 24 24" aria-hidden="true" focusable="false"><path d="M12 4l8 8-1.5 1.5L13 8v12h-2V8l-5.5 5.5L4 12z"/></svg>';
    up.addEventListener('click', (e) => {
      e.stopPropagation();
      window.scrollTo({ top: 0, behavior: 'smooth' });
    });

    const close = document.createElement('button');
    close.className = 'ysmp-btn';
    close.title = 'Close';
    close.innerHTML =
      '<svg viewBox="0 0 24 24" aria-hidden="true" focusable="false"><path d="M6.4 5 5 6.4 10.6 12 5 17.6 6.4 19 12 13.4 17.6 19 19 17.6 13.4 12 19 6.4 17.6 5 12 10.6z"/></svg>';
    close.addEventListener('click', (e) => {
      e.stopPropagation();
      player.querySelector('video')?.pause();
      dismissed = true;
      exitMini();
    });

    controls.append(up, close);
    player.appendChild(controls);

    // handle resize di keempat pojok
    ['tl', 'tr', 'bl', 'br'].forEach((corner) => {
      const handle = document.createElement('div');
      handle.className = `ysmp-resize ysmp-resize--${corner}`;
      handle.title = 'Tarik untuk mengubah ukuran';
      player.appendChild(handle);
      attachResize(handle, player, corner);
    });

    attachDrag(player);
  }

  // Stacking context fix: increase z-index of all player ancestors
  // so that mini player is not overlapped by sidebar (recommended videos).
  function liftAncestors(player) {
    const root = document.querySelector('ytd-watch-flexy');
    let el = player.parentElement;
    while (el && el !== document.body) {
      el.classList.add('ysmp-lift');
      if (getComputedStyle(el).position === 'static') {
        el.classList.add('ysmp-lift-rel');
      }
      lifted.push(el);
      if (el === root) break;
      el = el.parentElement;
    }
  }

  function unliftAncestors() {
    lifted.forEach((el) => el.classList.remove('ysmp-lift', 'ysmp-lift-rel'));
    lifted = [];
  }

  function enterMini() {
    const player = getPlayer();
    if (isMini || dismissed || !player || !host) return;

    // retain the original height so that the page layout doesn't jump
    host.style.height = host.getBoundingClientRect().height + 'px';
    ensureControls(player);
    liftAncestors(player);
    if (miniPos) applyPos(clampPos(miniPos));
    player.classList.add(MINI_CLASS);
    isMini = true;
    triggerResize();
  }

  function exitMini() {
    const player = getPlayer();
    if (!isMini) return;

    drag = null;
    document.documentElement.classList.remove('ysmp-dragging');
    player?.classList.remove(MINI_CLASS);
    unliftAncestors();
    if (host) host.style.height = '';
    isMini = false;
    triggerResize();
  }

  function onIntersect([entry]) {
    if (!isWatchPage()) return exitMini();

    const scrolledPast =
      entry.intersectionRatio < RATIO && entry.boundingClientRect.top < 0;

    if (scrolledPast) {
      enterMini();
    } else {
      dismissed = false; // player back in view, reset dismissed state
      exitMini();
    }
  }

  function setup() {
    observer?.disconnect();
    exitMini();
    dismissed = false;

    if (!isWatchPage()) return;

    // Wait for the player element to be ready (YouTube SPA renders asynchronously)
    let tries = 0;
    const timer = setInterval(() => {
      host = getHost();
      if (host && getPlayer()) {
        clearInterval(timer);
        observer = new IntersectionObserver(onIntersect, {
          threshold: [0, RATIO, 1],
        });
        observer.observe(host);
      } else if (++tries > 40) {
        clearInterval(timer);
      }
    }, 250);
  }

  // youtube = SPA, so listen to its internal navigation events
  window.addEventListener('yt-navigate-finish', setup);
  setup();
})();
