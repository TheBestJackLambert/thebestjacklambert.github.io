// ===== Utilities =====
const $ = (sel, root = document) => root.querySelector(sel);
const $$ = (sel, root = document) => Array.from(root.querySelectorAll(sel));
$('#year') && ($('#year').textContent = new Date().getFullYear());

// ===== Custom Cursor =====
// Cursor logic now handled by shared-interactions.js

// ===== Typed headline =====
(function typedHeadline() {
  const el = $('#typed'); if (!el) return;
  const words = ['Design', 'Controls', 'Iteration'];
  let wi = 0, ci = 0, del = false;
  function tick() {
    const w = words[wi];
    if (!del) {
      ci++; el.textContent = w.slice(0, ci);
      if (ci === w.length) { del = true; setTimeout(tick, 900); return; }
    } else {
      ci--; el.textContent = w.slice(0, ci);
      if (ci === 0) { del = false; wi = (wi + 1) % words.length; }
    }
    setTimeout(tick, del ? 38 : 65);
  }
  tick();
})();

// ===== 3D Viewer (tabs + ORIGINAL file paths) =====
(function initModelViewer() {
  const mv = $('#mv'); if (!mv) return;
  const logEl = $('#mv-log');
  const fileLink = $('#mv-file-link');
  const log = (msg) => {
    if (!logEl) return;
    const item = document.createElement('li');
    item.textContent = msg;
    logEl.appendChild(item);
    if (logEl.children.length > 8) logEl.removeChild(logEl.firstElementChild);
  };

  // EXACT original file paths (no folder prefix). Update if your files live elsewhere.
  const FILE_PATHS = {
    Assembly: 'Assembly.gltf',
    Motor: 'Motor.gltf',
    Plates: 'Plates.gltf',
    Propeller: 'Propeller.gltf'
  };

  // Optional: if you later set window.MODEL_BASE, it will prefix these.
  const BASE = (window.MODEL_BASE || '');
  let loadToken = 0;

  function loadExact(baseKey) {
    const original = FILE_PATHS[baseKey];
    if (!original) {
      log('Unknown model key: ' + baseKey);
      return;
    }

    const src = BASE + original;
    const token = ++loadToken;
    if (fileLink) {
      fileLink.href = src;
      fileLink.textContent = 'Open ' + src.split('/').pop();
    }
    mv.setAttribute('alt', baseKey + ' GLTF model');
    mv.dataset.modelLabel = baseKey + ' CAD model';
    mv.dataset.modelLoading = 'Loading the ' + baseKey.toLowerCase() + ' GLTF asset from this project folder.';

    const cleanup = () => {
      mv.removeEventListener('error', onError);
      mv.removeEventListener('load', onLoad);
    };
    const onError = () => {
      if (token !== loadToken) return;
      cleanup();
      log('Failed: ' + src);
    };
    const onLoad = () => {
      if (token !== loadToken) return;
      cleanup();
      log('Loaded: ' + src);
    };

    mv.addEventListener('error', onError);
    mv.addEventListener('load', onLoad);
    // Avoid restarting the fetch when the requested model is already the active src
    // (initial activation re-selects the Assembly model declared in the HTML).
    if (mv.getAttribute('src') === src) {
      if (mv.loaded) {
        cleanup();
        log('Loaded: ' + src);
      }
      return;
    }
    mv.setAttribute('src', src);
  }

  const tabs = $$('.model-tab');
  if (!tabs.length) return;

  function activate(tab) {
    tabs.forEach(t => {
      const on = (t === tab);
      t.classList.toggle('active', on);
      t.setAttribute('aria-selected', on ? 'true' : 'false');
    });
    loadExact(tab.getAttribute('data-model'));
  }

  tabs.forEach(t => t.addEventListener('click', () => activate(t)));
  tabs.forEach(t => t.addEventListener('keydown', (e) => {
    const i = tabs.indexOf(t);
    if (e.key === 'ArrowRight') { e.preventDefault(); tabs[(i + 1) % tabs.length].focus(); }
    if (e.key === 'ArrowLeft') { e.preventDefault(); tabs[(i - 1 + tabs.length) % tabs.length].focus(); }
    if (e.key === ' ' || e.key === 'Enter') { e.preventDefault(); t.click(); }
  }));

  // Initial
  activate($('.model-tab.active') || tabs[0]);
})();

// ===== Photo Gallery (carousel) — pixel-based movement =====
(function waterGallery() {
  const roots = document.querySelectorAll('[data-gallery]');
  roots.forEach(setup);

  function setup(root) {
    const track = root.querySelector('[data-track]');
    const items = Array.from(root.querySelectorAll('.wg-item'));
    const prevBtn = root.querySelector('[data-prev]');
    const nextBtn = root.querySelector('[data-next]');
    const dotsHost = root.querySelector('[data-dots]');
    const viewport = root.querySelector('.wg-viewport');
    if (!track || !items.length || !viewport) return;

    let index = Math.max(0, items.findIndex(el => el.classList.contains('current')));
    if (index < 0) index = 0;

    // Build dots
    const dots = items.map((_, i) => {
      const b = document.createElement('button');
      b.type = 'button';
      b.setAttribute('aria-label', 'Go to slide ' + (i + 1));
      if (i === index) b.classList.add('active');
      dotsHost && dotsHost.appendChild(b);
      b.addEventListener('click', () => go(i));
      return b;
    });

    // Pixel-based positioning
    let slideW = viewport.clientWidth;

    function setSlideW() {
      slideW = viewport.clientWidth;
      update(0); // snap to current slide on resize
    }
    window.addEventListener('resize', setSlideW);

    function update(offsetPx = 0) {
      track.style.transform = 'translateX(' + ((-index * slideW) + offsetPx) + 'px)';
      items.forEach((el, i) => el.classList.toggle('current', i === index));
      dots.forEach((d, i) => d.classList.toggle('active', i === index));
    }

    function clamp(i) { return Math.max(0, Math.min(i, items.length - 1)); }
    function go(i) { index = clamp(i); update(0); }
    function goNext() { go(index + 1); }
    function goPrev() { go(index - 1); }

    prevBtn && prevBtn.addEventListener('click', goPrev);
    nextBtn && nextBtn.addEventListener('click', goNext);

    // Keyboard when focused inside carousel
    root.addEventListener('keydown', (e) => {
      if (e.key === 'ArrowRight') { e.preventDefault(); goNext(); }
      if (e.key === 'ArrowLeft') { e.preventDefault(); goPrev(); }
    });

    // Pointer drag/swipe (pixels, not %)
    let startX = 0, dragging = false, lastDx = 0, pid = null;

    function onDown(e) {
      dragging = true;
      startX = e.clientX;
      lastDx = 0;
      pid = e.pointerId;
      viewport.setPointerCapture(pid);
    }
    function onMove(e) {
      if (!dragging) return;
      lastDx = e.clientX - startX;
      update(lastDx);
    }
    function onUp(e) {
      if (!dragging) return;
      dragging = false;
      if (pid != null) viewport.releasePointerCapture(pid);
      const threshold = slideW * 0.15;
      if (Math.abs(lastDx) > threshold) {
        if (lastDx < 0) goNext(); else goPrev();
      } else {
        update(0); // snap back
      }
      lastDx = 0; pid = null;
    }

    viewport.addEventListener('pointerdown', onDown);
    viewport.addEventListener('pointermove', onMove);
    viewport.addEventListener('pointerup', onUp);
    viewport.addEventListener('pointercancel', onUp);
    viewport.addEventListener('pointerleave', () => dragging && onUp(new PointerEvent('pointerup')));

    // Autoplay (pause on hover)
    let timer = setInterval(goNext, 5000);
    root.addEventListener('mouseenter', () => clearInterval(timer));
    root.addEventListener('mouseleave', () => { clearInterval(timer); timer = setInterval(goNext, 5000); });

    setSlideW();
  }
})();
