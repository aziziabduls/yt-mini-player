// ==UserScript==
// @name         YouTube Scroll Mini Player
// @namespace    https://github.com/aziziabduls/yt-mini-player
// @version      1.0.0
// @description  Menampilkan mini player mengambang di halaman YouTube saat scroll ke bawah.
// @match        https://www.youtube.com/*
// @grant        none
// @run-at       document-idle
// ==/UserScript==

// Cara pakai
// Safari (macOS / iOS): Pasang aplikasi Userscripts (gratis di App Store) 
// atau Tampermonkey, lalu masukkan/buka yt-mini-player.user.js.

// Firefox / Edge / Opera / browser lain yang mendukung userscript: 
// Pasang Tampermonkey atau Violentmonkey, lalu impor yt-mini-player.user.js.

// Catatan: Skrip ini menargetkan https://www.youtube.com/* (YouTube versi desktop). 
// Browser pencari / in-app browser yang tidak mendukung ekstensi maupun userscript 
// tetap tidak bisa menjalankannya.

(() => {
  'use strict';

  const STYLE_ID = 'ysmp-userscript-style';
  const CSS = `
/* Floating mini player (in-page, so only visible in this tab) */
#movie_player.ysmp-mini:not(.ytp-fullscreen) {
  position: fixed !important;
  left: var(--ysmp-x, auto) !important;
  top: var(--ysmp-y, auto) !important;
  right: var(--ysmp-r, 16px) !important;
  bottom: var(--ysmp-b, 16px) !important;
  width: var(--ysmp-w, 400px) !important;
  height: calc(var(--ysmp-w, 400px) * 9 / 16) !important;
  z-index: 2147483000 !important;
  border-radius: 12px;
  overflow: hidden;
  box-shadow: 0 8px 32px rgba(0, 0, 0, 0.5);
  background: #000;
  touch-action: none;
}

#movie_player.ysmp-mini:not(.ytp-fullscreen) .html5-video-container,
#movie_player.ysmp-mini:not(.ytp-fullscreen) video.html5-main-video {
  width: 100% !important;
  height: 100% !important;
  left: 0 !important;
  top: 0 !important;
  cursor: grab;
}

/* While dragging the mini player */
html.ysmp-dragging,
html.ysmp-dragging * {
  cursor: grabbing !important;
  user-select: none !important;
}

html.ysmp-dragging #movie_player.ysmp-mini:not(.ytp-fullscreen) {
  will-change: transform;
}

#movie_player.ysmp-mini:not(.ytp-fullscreen) .ytp-chrome-bottom {
  width: calc(100% - 24px) !important;
  left: 12px !important;
}

#movie_player.ysmp-mini:not(.ytp-fullscreen) .ytp-chrome-top,
#movie_player.ysmp-mini:not(.ytp-fullscreen) .ytp-ce-element,
#movie_player.ysmp-mini:not(.ytp-fullscreen) .ytp-endscreen-content {
  display: none !important;
}

/* Mini player controls */
.ysmp-controls {
  display: none;
  position: absolute;
  top: 6px;
  right: 30px;
  gap: 6px;
  z-index: 2147483001;
  opacity: 0;
  pointer-events: none;
  transition: opacity 0.15s;
}

#movie_player.ysmp-mini:not(.ytp-fullscreen) .ysmp-controls {
  display: flex;
}

#movie_player.ysmp-mini:not(.ytp-fullscreen):hover .ysmp-controls {
  opacity: 1;
  pointer-events: auto;
}

.ysmp-btn {
  width: 28px;
  height: 28px;
  border: 0;
  border-radius: 50%;
  background: rgba(0, 0, 0, 0.65);
  color: #fff;
  cursor: pointer;
  padding: 0;
  display: flex;
  align-items: center;
  justify-content: center;
}

.ysmp-btn svg {
  width: 16px;
  height: 16px;
  display: block;
  fill: currentColor;
  pointer-events: none;
}

.ysmp-btn:hover {
  background: rgba(0, 0, 0, 0.9);
}

.ysmp-lift {
  z-index: 100 !important;
}

.ysmp-lift-rel {
  position: relative !important;
}

/* Resize handles (all four corners) */
.ysmp-resize {
  display: none;
  position: absolute;
  width: 22px;
  height: 22px;
  z-index: 2147483001;
  touch-action: none;
  opacity: 0;
  transition: opacity 0.15s;
  background: linear-gradient(
    135deg,
    rgba(255, 255, 255, 0.9) 0 2px,
    transparent 2px 6px,
    rgba(255, 255, 255, 0.9) 6px 8px,
    transparent 8px 12px,
    rgba(255, 255, 255, 0.9) 12px 14px,
    transparent 14px
  );
}

.ysmp-resize--tl {
  top: 0;
  left: 0;
  cursor: nwse-resize;
}

.ysmp-resize--tr {
  top: 0;
  right: 0;
  cursor: nesw-resize;
  transform: scaleX(-1);
}

.ysmp-resize--bl {
  bottom: 0;
  left: 0;
  cursor: nesw-resize;
  transform: scaleY(-1);
}

.ysmp-resize--br {
  bottom: 0;
  right: 0;
  cursor: nwse-resize;
  transform: rotate(180deg);
}

#movie_player.ysmp-mini:not(.ytp-fullscreen) .ysmp-resize {
  display: block;
}

#movie_player.ysmp-mini:hover .ysmp-resize,
.ysmp-resize:active {
  opacity: 1;
}
`;

  if (!document.getElementById(STYLE_ID)) {
    const style = document.createElement('style');
    style.id = STYLE_ID;
    style.textContent = CSS;
    (document.head || document.documentElement).appendChild(style);
  }

  const MINI_CLASS = 'ysmp-mini';
  const RATIO = 0.25;

  let observer = null;
  let modeObserver = null;
  let setupTimer = 0;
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

  const EDGE = 16;
  const SNAP = 56;
  let miniPos = null;

  const miniHeight = (w) => Math.round((w * 9) / 16);

  function loadSetting(key) {
    try {
      const raw = localStorage.getItem(key);
      return raw ? JSON.parse(raw) : null;
    } catch (_) {
      return null;
    }
  }

  function saveSetting(key, value) {
    try {
      localStorage.setItem(key, JSON.stringify(value));
    } catch (_) { }
  }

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
    saveSetting('ysmpPos', miniPos);
  }

  const savedWidth = loadSetting('ysmpWidth');
  if (typeof savedWidth === 'number' && Number.isFinite(savedWidth)) {
    miniWidth = clampW(savedWidth);
    applyWidth();
  }
  const savedPos = loadSetting('ysmpPos');
  if (savedPos && Number.isFinite(savedPos.x) && Number.isFinite(savedPos.y)) {
    applyPos(clampPos(savedPos));
  }

  window.addEventListener('resize', () => {
    if (miniPos) applyPos(clampPos(miniPos));
  });

  const HOST_SELECTOR =
    '#player-full-bleed-container, #full-bleed-container, #player-theater-container, #player';

  const isWatchPage = () => location.pathname === '/watch';
  const getPlayer = () => document.getElementById('movie_player');
  const getHost = () => {
    const player = getPlayer();
    const flexy = document.querySelector('ytd-watch-flexy');
    if (player && flexy?.contains(player)) {
      const match = player.closest(HOST_SELECTOR);
      if (match && flexy.contains(match)) return match;
    }
    return (
      player?.closest(HOST_SELECTOR) ||
      document.querySelector('ytd-watch-flexy #player') ||
      document.querySelector('#player')
    );
  };

  const triggerResize = () =>
    requestAnimationFrame(() => window.dispatchEvent(new Event('resize')));

  function createIcon(pathData) {
    const ns = 'http://www.w3.org/2000/svg';
    const svg = document.createElementNS(ns, 'svg');
    svg.setAttribute('viewBox', '0 0 24 24');
    svg.setAttribute('aria-hidden', 'true');
    svg.setAttribute('focusable', 'false');
    const path = document.createElementNS(ns, 'path');
    path.setAttribute('d', pathData);
    svg.appendChild(path);
    return svg;
  }

  function attachResize(handle, player, corner) {
    handle.addEventListener('click', (e) => e.stopPropagation());

    handle.addEventListener('pointerdown', (e) => {
      e.preventDefault();
      e.stopPropagation();
      try {
        handle.setPointerCapture(e.pointerId);
      } catch (_) { }

      stopJelly(player);

      const rect = player.getBoundingClientRect();
      const startX = e.clientX;
      const startY = e.clientY;
      const startW = rect.width;
      const left = rect.left;
      const top = rect.top;
      const right = rect.right;
      const bottom = rect.bottom;
      let raf = 0;

      const dirX = corner === 'tr' || corner === 'br' ? 1 : -1;
      const dirY = corner === 'bl' || corner === 'br' ? 1 : -1;

      const onMove = (ev) => {
        const dx = (ev.clientX - startX) * dirX;
        const dy = (ev.clientY - startY) * dirY * (16 / 9);
        const delta = Math.abs(dx) > Math.abs(dy) ? dx : dy;
        miniWidth = clampW(startW + delta);
        applyWidth();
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
        saveSetting('ysmpWidth', miniWidth);
        triggerResize();
      };

      handle.addEventListener('pointermove', onMove);
      handle.addEventListener('pointerup', onUp);
      handle.addEventListener('pointercancel', onUp);
    });
  }

  let drag = null;
  let suppressClick = false;

  const jelly = {
    sx: 1,
    sy: 1,
    rot: 0,
    vsx: 0,
    vsy: 0,
    vrot: 0,
    tx: 1,
    ty: 1,
    trot: 0,
  };
  let jellyRaf = 0;
  let jellyOn = false;

  function resetJelly() {
    jelly.sx = jelly.sy = 1;
    jelly.rot = 0;
    jelly.vsx = jelly.vsy = jelly.vrot = 0;
    jelly.tx = jelly.ty = 1;
    jelly.trot = 0;
  }

  function stopJelly(player) {
    if (jellyRaf) cancelAnimationFrame(jellyRaf);
    jellyRaf = 0;
    resetJelly();
    if (jellyOn) {
      (player || getPlayer())?.style.removeProperty('transform');
      jellyOn = false;
    }
  }

  function clearDragPosition() {
    const p = getPlayer();
    if (!p) return;
    p.style.removeProperty('left');
    p.style.removeProperty('top');
    p.style.removeProperty('right');
    p.style.removeProperty('bottom');
  }

  function jellyTick(player) {
    if (drag && drag.moved) {
      const x = Math.min(Math.max(drag.baseX + (drag.px - drag.startX), EDGE), drag.maxX);
      const y = Math.min(Math.max(drag.baseY + (drag.py - drag.startY), drag.minY), drag.maxY);
      drag.curX = x;
      drag.curY = y;
      miniPos = { x, y };

      if (performance.now() - drag.lastMove > 90) {
        jelly.tx = jelly.ty = 1;
        jelly.trot = 0;
      }
    }

    const stiff = 0.18;
    const damp = 0.74;
    jelly.vsx = (jelly.vsx + (jelly.tx - jelly.sx) * stiff) * damp;
    jelly.sx += jelly.vsx;
    jelly.vsy = (jelly.vsy + (jelly.ty - jelly.sy) * stiff) * damp;
    jelly.sy += jelly.vsy;
    jelly.vrot = (jelly.vrot + (jelly.trot - jelly.rot) * stiff) * damp;
    jelly.rot += jelly.vrot;

    const idle =
      !drag &&
      Math.abs(jelly.sx - 1) < 0.002 &&
      Math.abs(jelly.sy - 1) < 0.002 &&
      Math.abs(jelly.rot) < 0.02 &&
      Math.abs(jelly.vsx) < 0.002 &&
      Math.abs(jelly.vsy) < 0.002 &&
      Math.abs(jelly.vrot) < 0.02;

    if (idle) {
      player.style.removeProperty('transform');
      jellyOn = false;
      resetJelly();
      jellyRaf = 0;
      return;
    }

    const tx = drag && drag.moved ? drag.curX - drag.baseX : 0;
    const ty = drag && drag.moved ? drag.curY - drag.baseY : 0;
    player.style.transform =
      `translate3d(${tx.toFixed(2)}px, ${ty.toFixed(2)}px, 0) ` +
      `scale(${jelly.sx.toFixed(4)}, ${jelly.sy.toFixed(4)}) ` +
      `rotate(${jelly.rot.toFixed(3)}deg)`;
    jellyOn = true;
    jellyRaf = requestAnimationFrame(() => jellyTick(player));
  }

  function startJelly(player) {
    if (!jellyRaf) jellyRaf = requestAnimationFrame(() => jellyTick(player));
  }

  function attachDrag(player) {
    if (player.dataset.ysmpDrag === '1') return;
    player.dataset.ysmpDrag = '1';

    player.addEventListener(
      'pointerdown',
      (e) => {
        if (!isMini || e.button !== 0) return;
        if (player.classList.contains('ytp-fullscreen')) return;
        if (
          e.target.closest(
            '.ysmp-controls, .ysmp-resize, .ytp-chrome-bottom, .ytp-chrome-top'
          )
        )
          return;

        stopJelly(player);

        const r = player.getBoundingClientRect();
        const minY = topLimit();
        const now = performance.now();
        drag = {
          id: e.pointerId,
          startX: e.clientX,
          startY: e.clientY,
          px: e.clientX,
          py: e.clientY,
          baseX: r.left,
          baseY: r.top,
          curX: r.left,
          curY: r.top,
          w: r.width,
          h: r.height,
          minY,
          maxX: Math.max(EDGE, window.innerWidth - r.width - EDGE),
          maxY: Math.max(minY, window.innerHeight - r.height - EDGE),
          lastX: e.clientX,
          lastY: e.clientY,
          lastT: now,
          lastMove: now,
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
        if (player.classList.contains('ytp-fullscreen')) return;

        drag.px = e.clientX;
        drag.py = e.clientY;
        drag.lastMove = performance.now();

        if (!drag.moved) {
          const dx = e.clientX - drag.startX;
          const dy = e.clientY - drag.startY;
          if (Math.hypot(dx, dy) < 5) return;

          drag.moved = true;
          try {
            player.setPointerCapture(e.pointerId);
          } catch (_) { }
          document.documentElement.classList.add('ysmp-dragging');

          player.style.setProperty('left', drag.baseX + 'px', 'important');
          player.style.setProperty('top', drag.baseY + 'px', 'important');
          player.style.setProperty('right', 'auto', 'important');
          player.style.setProperty('bottom', 'auto', 'important');
          startJelly(player);
        }

        e.preventDefault();
        e.stopPropagation();

        const now = performance.now();
        const dt = Math.max(8, now - drag.lastT);
        const vx = ((e.clientX - drag.lastX) / dt) * 16;
        const vy = ((e.clientY - drag.lastY) / dt) * 16;
        drag.lastX = e.clientX;
        drag.lastY = e.clientY;
        drag.lastT = now;

        const kx = Math.min(Math.abs(vx) / 35, 1) * 0.1;
        const ky = Math.min(Math.abs(vy) / 35, 1) * 0.1;
        jelly.tx = 1 + kx - ky * 0.5;
        jelly.ty = 1 + ky - kx * 0.5;
        jelly.trot = Math.max(-4, Math.min(4, vx * 0.14));
      },
      true
    );

    const end = (e) => {
      if (!drag || e.pointerId !== drag.id) return;
      if (!player.isConnected) return;

      const moved = drag.moved;
      const upX = e.type === 'pointercancel' ? drag.px : e.clientX;
      const upY = e.type === 'pointercancel' ? drag.py : e.clientY;
      let x = drag.curX;
      let y = drag.curY;
      if (moved) {
        x = Math.min(Math.max(drag.baseX + (upX - drag.startX), EDGE), drag.maxX);
        y = Math.min(Math.max(drag.baseY + (upY - drag.startY), drag.minY), drag.maxY);
      }

      drag = null;
      document.documentElement.classList.remove('ysmp-dragging');
      try {
        player.releasePointerCapture(e.pointerId);
      } catch (_) { }

      if (!moved) return;
      e.preventDefault();
      e.stopPropagation();

      if (player.classList.contains('ytp-fullscreen')) {
        clearDragPosition();
        stopJelly(player);
        return;
      }

      applyPos(snapPos({ x, y }, miniWidth, miniHeight(miniWidth)));
      clearDragPosition();
      player.style.transform =
        `scale(${jelly.sx.toFixed(4)}, ${jelly.sy.toFixed(4)}) ` +
        `rotate(${jelly.rot.toFixed(3)}deg)`;
      jellyOn = true;

      jelly.tx = jelly.ty = 1;
      jelly.trot = 0;
      startJelly(player);
      savePos();

      suppressClick = true;
      setTimeout(() => {
        suppressClick = false;
      }, 350);
    };

    player.addEventListener('pointerup', end, true);
    player.addEventListener('pointercancel', end, true);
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
    up.appendChild(createIcon('M12 4l8 8-1.5 1.5L13 8v12h-2V8l-5.5 5.5L4 12z'));
    up.addEventListener('click', (e) => {
      e.stopPropagation();
      window.scrollTo({ top: 0, behavior: 'smooth' });
    });

    const close = document.createElement('button');
    close.className = 'ysmp-btn';
    close.title = 'Close';
    close.appendChild(
      createIcon('M6.4 5 5 6.4 10.6 12 5 17.6 6.4 19 12 13.4 17.6 19 19 17.6 13.4 12 19 6.4 17.6 5 12 10.6z')
    );
    close.addEventListener('click', (e) => {
      e.stopPropagation();
      player.querySelector('video')?.pause();
      dismissed = true;
      exitMini();
    });

    controls.append(up, close);
    player.appendChild(controls);

    ['tl', 'tr', 'bl', 'br'].forEach((corner) => {
      const handle = document.createElement('div');
      handle.className = `ysmp-resize ysmp-resize--${corner}`;
      handle.title = 'Tarik untuk mengubah ukuran';
      player.appendChild(handle);
      attachResize(handle, player, corner);
    });

    attachDrag(player);
  }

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

    const h = host.getBoundingClientRect().height;
    if (h > 0) host.style.height = h + 'px';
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
    clearDragPosition();
    stopJelly(player);
    player?.classList.remove(MINI_CLASS);
    unliftAncestors();
    if (host) host.style.height = '';
    isMini = false;
    triggerResize();
  }

  function syncHost() {
    if (!isWatchPage()) return;
    const next = getHost();
    if (!next || next === host) return;

    if (host) {
      observer?.unobserve(host);
      host.style.height = '';
    }
    host = next;
    observer?.observe(host);

    if (isMini) {
      const player = getPlayer();
      if (!player) return exitMini();
      const h = host.getBoundingClientRect().height;
      if (h > 0) host.style.height = h + 'px';
      unliftAncestors();
      liftAncestors(player);
    }
  }

  function observeModeChanges() {
    modeObserver?.disconnect();
    const flexy = document.querySelector('ytd-watch-flexy');
    if (!flexy) return;

    modeObserver = new MutationObserver(syncHost);
    modeObserver.observe(flexy, {
      attributes: true,
      attributeFilter: ['theater', 'full-bleed-player'],
    });
    flexy
      .querySelectorAll(HOST_SELECTOR)
      .forEach((el) => modeObserver.observe(el, { childList: true }));
  }

  function onIntersect([entry]) {
    if (!isWatchPage()) return exitMini();
    syncHost();
    if (entry.target !== host) return;

    const scrolledPast =
      entry.intersectionRatio < RATIO && entry.boundingClientRect.top < 0;

    if (scrolledPast) {
      enterMini();
    } else {
      dismissed = false;
      exitMini();
    }
  }

  function setup() {
    clearInterval(setupTimer);
    setupTimer = 0;
    observer?.disconnect();
    modeObserver?.disconnect();
    exitMini();
    host = null;
    dismissed = false;

    if (!isWatchPage()) return;

    let tries = 0;
    setupTimer = setInterval(() => {
      const player = getPlayer();
      const flexy = document.querySelector('ytd-watch-flexy');
      const ready = player && (flexy?.contains(player) || tries >= 12);
      const nextHost = ready ? getHost() : null;
      if (nextHost && player) {
        clearInterval(setupTimer);
        setupTimer = 0;
        host = nextHost;
        observer = new IntersectionObserver(onIntersect, {
          threshold: [0, RATIO, 1],
        });
        observer.observe(host);
        observeModeChanges();
      } else if (++tries > 40) {
        clearInterval(setupTimer);
        setupTimer = 0;
      }
    }, 250);
  }

  document.addEventListener('fullscreenchange', () => {
    if (document.fullscreenElement) stopJelly();
  });

  window.addEventListener('yt-set-theater-mode-enabled', () =>
    requestAnimationFrame(syncHost)
  );

  window.addEventListener('yt-navigate-finish', setup);
  setup();
})();
