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

  // Muat ukuran terakhir yang disimpan
  try {
    chrome.storage.local.get('ysmpWidth', (r) => {
      if (r && r.ysmpWidth) {
        miniWidth = clampW(r.ysmpWidth);
        applyWidth();
      }
    });
  } catch (_) {}

  const isWatchPage = () => location.pathname === '/watch';
  const getPlayer = () => document.getElementById('movie_player');
  const getHost = () =>
    document.querySelector('ytd-watch-flexy #player') ||
    document.querySelector('#player');

  const triggerResize = () =>
    requestAnimationFrame(() => window.dispatchEvent(new Event('resize')));

  function attachResize(handle, player) {
    // Cegah klik handle ikut men-toggle play/pause milik YouTube
    handle.addEventListener('click', (e) => e.stopPropagation());

    handle.addEventListener('pointerdown', (e) => {
      e.preventDefault();
      e.stopPropagation();
      handle.setPointerCapture(e.pointerId);

      const startX = e.clientX;
      const startY = e.clientY;
      const startW = player.getBoundingClientRect().width;
      let raf = 0;

      const onMove = (ev) => {
        // mini player stick on bottom-right: drag left/up = enlarge
        const dx = startX - ev.clientX;
        const dy = (startY - ev.clientY) * (16 / 9);
        const delta = Math.abs(dx) > Math.abs(dy) ? dx : dy;
        miniWidth = clampW(startW + delta);
        applyWidth();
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

  function ensureControls(player) {
    if (controls && player.contains(controls)) return;

    controls = document.createElement('div');
    controls.className = 'ysmp-controls';

    const up = document.createElement('button');
    up.className = 'ysmp-btn';
    up.title = 'Kembali ke video';
    up.textContent = '↑';
    up.addEventListener('click', (e) => {
      e.stopPropagation();
      window.scrollTo({ top: 0, behavior: 'smooth' });
    });

    const close = document.createElement('button');
    close.className = 'ysmp-btn';
    close.title = 'Tutup (pause)';
    close.textContent = '×';
    close.addEventListener('click', (e) => {
      e.stopPropagation();
      player.querySelector('video')?.pause();
      dismissed = true;
      exitMini();
    });

    controls.append(up, close);
    player.appendChild(controls);

    const handle = document.createElement('div');
    handle.className = 'ysmp-resize';
    handle.title = 'Tarik untuk mengubah ukuran';
    player.appendChild(handle);
    attachResize(handle, player);
  }

  // Stacking contect fixL increase z-index of all player ancestors 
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
    player.classList.add(MINI_CLASS);
    isMini = true;
    triggerResize();
  }

  function exitMini() {
    const player = getPlayer();
    if (!isMini) return;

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
