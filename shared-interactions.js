/* ==========================================================================
   Jack Lambert Portfolio - Shared Interactions
   Static, performant, GitHub Pages friendly.
   ========================================================================== */

document.addEventListener('DOMContentLoaded', () => {
  const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  normalizeLegacyNav();
  initSamePageNavLinks(reducedMotion);
  initAutoHideNav();
  initProgress();
  initNavSpy();
  initProjectFilters();
  initCursorTracking();
  initProjectPreviews(reducedMotion);
  initModeToggle();
  initSignalLabScope(reducedMotion);
  initProjectExhibitTools(reducedMotion);
  initModelViewerFallbacks();
  initLightbox();
  initBackToTop();
  setCurrentYear();
});

function normalizeLegacyNav() {
  document.querySelectorAll('.hud-brand').forEach((brand) => {
    brand.textContent = 'Jack Lambert';
  });

  const labels = [
    ['#hero', 'Home'],
    ['#about', 'About'],
    ['#experience', 'Notes'],
    ['#projects', 'Work'],
    ['#achievements', 'Data'],
    ['#contact', 'Contact']
  ];

  document.querySelectorAll('.hud-link').forEach((link) => {
    const href = link.getAttribute('href') || '';
    const found = labels.find(([hash]) => href.endsWith(hash) || href.includes(hash));
    if (found) link.textContent = found[1];
  });

  document.querySelectorAll('.toggle-switch').forEach((toggle) => {
    toggle.setAttribute('role', 'button');
    toggle.setAttribute('tabindex', '0');
    toggle.setAttribute('aria-label', 'Toggle technical overlay');
  });

  document.querySelectorAll('.archive-toggle').forEach((toggle) => {
    toggle.type = 'button';
    toggle.setAttribute('role', 'switch');
    toggle.setAttribute('tabindex', '0');
    toggle.setAttribute('aria-label', 'Toggle technical overlay');
    toggle.setAttribute('title', 'Toggle technical overlay');
  });
}

function initSamePageNavLinks(reducedMotion) {
  const path = window.location.pathname;
  const onProjectPage = /\/Project\d+\//.test(path);
  if (onProjectPage) return;

  const normalizePath = (value) => value.replace(/\/index\.html$/i, '/');
  const currentPath = normalizePath(path);
  const navLinks = [...document.querySelectorAll('.site-nav a[href*="#"], .hud-nav a[href*="#"], .tech-nav a[href*="#"]')];

  navLinks.forEach((link) => {
    link.addEventListener('click', (event) => {
      const href = link.getAttribute('href');
      if (!href) return;

      const url = new URL(href, window.location.href);
      if (url.origin !== window.location.origin || normalizePath(url.pathname) !== currentPath || !url.hash) return;

      const target = document.querySelector(url.hash);
      if (!target) return;

      event.preventDefault();
      window.dispatchEvent(new CustomEvent('jl-nav-scroll-start'));
      target.scrollIntoView({
        behavior: reducedMotion ? 'auto' : 'smooth',
        block: 'start'
      });

      navLinks.forEach((item) => item.classList.remove('active'));
      if (link.classList.contains('hud-link') || link.classList.contains('nav-link')) {
        link.classList.add('active');
      }
      if (window.location.hash) {
        history.replaceState(null, '', `${window.location.pathname}${window.location.search}`);
      }
      if (event.detail > 0) link.blur();
    });
  });

  if (window.location.hash && document.querySelector(window.location.hash)) {
    requestAnimationFrame(() => {
      history.replaceState(null, '', `${window.location.pathname}${window.location.search}`);
    });
  }
}

function initAutoHideNav() {
  const nav = document.querySelector('.site-nav, .hud-nav, .tech-nav');
  if (!nav) return;

  let lastY = Math.max(0, window.scrollY || document.documentElement.scrollTop || 0);
  let downDistance = 0;
  let upDistance = 0;
  let suppressUntil = performance.now() + 700;
  let canHide = false;
  let ticking = false;

  const reveal = () => nav.classList.remove('nav-hidden');
  const hide = () => nav.classList.add('nav-hidden');
  const armHide = () => { canHide = true; };

  const update = () => {
    const y = Math.max(0, window.scrollY || document.documentElement.scrollTop || 0);
    const delta = y - lastY;

    if (!canHide) {
      downDistance = 0;
      upDistance = 0;
      lastY = y;
      reveal();
      ticking = false;
      return;
    }

    if (performance.now() < suppressUntil) {
      downDistance = 0;
      upDistance = 0;
      lastY = y;
      reveal();
      ticking = false;
      return;
    }

    if (y <= 16) {
      downDistance = 0;
      upDistance = 0;
      reveal();
    } else if (delta > 0) {
      downDistance += delta;
      upDistance = 0;
      if (y > 72 && downDistance > 42) hide();
    } else if (delta < 0) {
      upDistance += Math.abs(delta);
      downDistance = 0;
      if (upDistance > 8) reveal();
    }

    lastY = y;
    ticking = false;
  };

  window.addEventListener('scroll', () => {
    if (ticking) return;
    ticking = true;
    requestAnimationFrame(update);
  }, { passive: true });

  window.addEventListener('jl-nav-scroll-start', () => {
    canHide = true;
    suppressUntil = 0;
  });
  window.addEventListener('wheel', armHide, { passive: true });
  window.addEventListener('touchmove', armHide, { passive: true });
  window.addEventListener('keydown', (event) => {
    if (['ArrowDown', 'ArrowUp', 'PageDown', 'PageUp', 'Home', 'End', ' '].includes(event.key)) armHide();
  });

  window.addEventListener('resize', () => {
    lastY = Math.max(0, window.scrollY || document.documentElement.scrollTop || 0);
    suppressUntil = performance.now() + 250;
    reveal();
  });

  nav.addEventListener('focusin', reveal);
  nav.addEventListener('pointerenter', reveal);
}

function initProgress() {
  const bar = document.getElementById('scroll-progress');
  if (!bar) return;

  let ticking = false;

  const update = () => {
    const scrollTop = Math.max(0, window.scrollY || document.documentElement.scrollTop || 0);
    const max = Math.max(0, document.documentElement.scrollHeight - window.innerHeight);
    const progress = max > 0 ? Math.max(0, Math.min(100, (scrollTop / max) * 100)) : 0;
    bar.style.transform = `scaleX(${progress / 100})`;
    const hud = document.getElementById('hud-scroll');
    if (hud) hud.textContent = `${Math.round(progress)}%`;
    ticking = false;
  };

  const requestUpdate = () => {
    if (ticking) return;
    ticking = true;
    requestAnimationFrame(update);
  };

  update();
  window.addEventListener('scroll', requestUpdate, { passive: true });
  window.addEventListener('resize', requestUpdate);
}

function initNavSpy() {
  const links = [...document.querySelectorAll('.hud-link[href*="#"], .nav-link[href*="#"]')];
  const sections = [...document.querySelectorAll('section[id], header[id]')];
  if (!links.length || !sections.length || window.location.pathname.includes('/Project')) return;

  const byHash = new Map();
  links.forEach((link) => {
    const hash = new URL(link.href, window.location.href).hash;
    if (hash) byHash.set(hash, link);
  });

  const observer = new IntersectionObserver((entries) => {
    const visible = entries
      .filter((entry) => entry.isIntersecting)
      .sort((a, b) => b.intersectionRatio - a.intersectionRatio)[0];
    if (!visible) return;
    links.forEach((link) => link.classList.remove('active'));
    const link = byHash.get(`#${visible.target.id}`);
    if (link) link.classList.add('active');
  }, { rootMargin: '-35% 0px -55% 0px', threshold: [0, 0.25, 0.5, 0.75] });

  sections.forEach((section) => observer.observe(section));
}

function initProjectFilters() {
  const buttons = [...document.querySelectorAll('.filter-btn')];
  const items = [...document.querySelectorAll('.project-item')];
  const search = document.getElementById('project-search');
  if (!items.length) return;

  let active = 'all';
  let query = '';

  const apply = () => {
    items.forEach((item) => {
      const tags = (item.dataset.tags || '').toLowerCase();
      const text = item.textContent.toLowerCase();
      const matchesTag = active === 'all' || tags.includes(active);
      const matchesQuery = !query || text.includes(query) || tags.includes(query);
      item.classList.toggle('is-filtered-out', !(matchesTag && matchesQuery));
    });
  };

  buttons.forEach((button) => {
    button.setAttribute('aria-pressed', button.classList.contains('active') ? 'true' : 'false');
    button.addEventListener('click', () => {
      active = button.dataset.filter || 'all';
      if (search && query) {
        query = '';
        search.value = '';
      }
      buttons.forEach((other) => {
        other.classList.toggle('active', other === button);
        other.setAttribute('aria-pressed', other === button ? 'true' : 'false');
      });
      apply();
    });
  });

  if (search) {
    search.addEventListener('input', () => {
      query = search.value.trim().toLowerCase();
      apply();
    });
  }

  apply();
}

function initCursorTracking() {
  const activeCards = new Map();

  document.addEventListener('pointermove', (event) => {
    activeCards.forEach(({ hitArea, reset }, card) => {
      if (isPointerInside(hitArea, event)) return;
      reset();
      activeCards.delete(card);
    });
  }, { passive: true });

  document.querySelectorAll('.project-card').forEach((card) => {
    const hitArea = card;
    const update = (event) => {
      setCursorProperties(card, event, card);
    };
    const reset = () => {
      card.style.setProperty('--cursor-x', '50%');
      card.style.setProperty('--cursor-y', '50%');
    };

    const activate = (event) => {
      activeCards.set(card, { hitArea, reset });
      update(event);
    };

    hitArea.addEventListener('pointerenter', activate, { passive: true });
    hitArea.addEventListener('pointermove', activate, { passive: true });
    hitArea.addEventListener('pointerleave', () => {
      reset();
      activeCards.delete(card);
    }, { passive: true });
  });

  document.querySelectorAll('.filter-btn').forEach((button) => {
    const update = (event) => {
      setCursorProperties(button, event, button);
    };
    const reset = () => {
      button.style.setProperty('--cursor-x', '50%');
      button.style.setProperty('--cursor-y', '50%');
    };

    button.addEventListener('pointerenter', update, { passive: true });
    button.addEventListener('pointermove', update, { passive: true });
    button.addEventListener('pointerleave', reset, { passive: true });
  });
}

function initProjectPreviews(reducedMotion) {
  const cards = [...document.querySelectorAll('.project-card[data-preview]')];
  if (!cards.length) return;
  const previews = [];
  const previewsByCard = new Map();
  const activePreviews = new Set();
  const visibilityObserver = 'IntersectionObserver' in window
    ? new IntersectionObserver((entries) => {
      entries.forEach((entry) => {
        const preview = previewsByCard.get(entry.target);
        if (!preview) return;
        preview.state.visible = entry.isIntersecting;
        if (entry.isIntersecting) preview.state.dirty = true;
      });
    }, { rootMargin: '180px 0px' })
    : null;

  cards.forEach((card, index) => {
    const canvas = card.querySelector('canvas');
    if (!canvas) return;

    const ctx = canvas.getContext('2d');
    const state = {
      type: card.dataset.preview,
      t: index * 19,
      hover: false,
      mx: 0.5,
      my: 0.5,
      cursorMx: 0.5,
      cursorMy: 0.5,
      targetMx: 0.5,
      targetMy: 0.5,
      hoverAmount: 0,
      propAngle: index * 0.72,
      speed: reducedMotion ? 0 : 1,
      seed: index * 41 + 7,
      points: makeMarketPoints(index),
      visible: !visibilityObserver,
      dirty: true,
      lastPaint: 0,
      resizeObserver: null
    };
    const preview = card.querySelector('.card-preview') || canvas.parentElement || card;
    const trackSurface = canvas || preview;

    const resize = () => {
      resizeCanvas(canvas, ctx);
      state.dirty = true;
      drawPreview(ctx, canvas, state);
    };
    resize();
    if ('ResizeObserver' in window) {
      const resizeObserver = new ResizeObserver(resize);
      resizeObserver.observe(preview);
      state.resizeObserver = resizeObserver;
    } else {
      window.addEventListener('resize', resize);
    }

    let item;

    const updatePointer = (event, immediate = false) => {
      const pointer = getPointerPosition(trackSurface, event);
      if (pointer) {
        state.cursorMx = pointer.x;
        state.cursorMy = pointer.y;
        state.targetMx = pointer.x;
        state.targetMy = pointer.y;
        if (immediate) {
          state.mx += (state.targetMx - state.mx) * 0.38;
          state.my += (state.targetMy - state.my) * 0.38;
        }
      }
      state.dirty = true;
    };
    const deactivatePreview = () => {
      state.hover = false;
      state.targetMx = 0.5;
      state.targetMy = 0.5;
      state.dirty = true;
      activePreviews.delete(item);
    };

    const activatePreview = (event) => {
      const firstHover = !state.hover;
      state.hover = true;
      activePreviews.add(item);
      updatePointer(event, firstHover);
    };

    item = { card, preview, canvas, ctx, state };
    preview.addEventListener('pointerenter', activatePreview, { passive: true });
    preview.addEventListener('pointermove', activatePreview, { passive: true });
    preview.addEventListener('pointerleave', deactivatePreview, { passive: true });
    previews.push(item);
    previewsByCard.set(card, item);
    if (visibilityObserver) visibilityObserver.observe(card);
  });

  document.addEventListener('pointermove', (event) => {
    activePreviews.forEach((item) => {
      if (isPointerInside(item.preview, event)) return;
      item.state.hover = false;
      item.state.targetMx = 0.5;
      item.state.targetMy = 0.5;
      item.state.dirty = true;
      activePreviews.delete(item);
    });
  }, { passive: true });

  const tick = (now) => {
    if (document.visibilityState === 'visible') {
      previews.forEach(({ canvas, ctx, state }) => {
        const shouldPaint = state.hover || state.visible || state.dirty;
        if (!shouldPaint) return;
        const easingActive = Math.abs(state.hoverAmount - (state.hover ? 1 : 0)) > 0.01;
        if (!state.hover && !state.dirty && !easingActive && now - state.lastPaint < 34) return;

        state.hoverAmount += ((state.hover ? 1 : 0) - state.hoverAmount) * 0.24;
        const timeScale = state.type === 'scope' ? 0.62 : state.type === 'prop' ? 0.8 : 1;
        const hoverBoost = state.type === 'scope' ? 0.95 : state.type === 'prop' ? 0.65 : 1.55;
        state.t += state.speed * timeScale * (0.7 + state.hoverAmount * hoverBoost);
        if (state.type === 'prop') state.propAngle += state.speed * (0.22 + state.hoverAmount * 0.38);
        else state.propAngle += state.speed * (0.28 + state.hoverAmount * 0.62);
        state.mx += (state.targetMx - state.mx) * (state.hover ? 0.66 : 0.075);
        state.my += (state.targetMy - state.my) * (state.hover ? 0.66 : 0.075);
        drawPreview(ctx, canvas, state);
        state.dirty = false;
        state.lastPaint = now;
      });
    }
    requestAnimationFrame(tick);
  };
  requestAnimationFrame(tick);
}

function drawPreview(ctx, canvas, state) {
  const w = canvas.width / devicePixelRatioSafe();
  const h = canvas.height / devicePixelRatioSafe();
  // Cards hidden by filters collapse to ~1x1; geometry math breaks below a real size.
  if (w < 24 || h < 24) return;
  ctx.clearRect(0, 0, w, h);

  if (state.type === 'signal') drawSignal(ctx, w, h, state);
  else if (state.type === 'payload') drawPayload(ctx, w, h, state);
  else if (state.type === 'prop') drawProp(ctx, w, h, state);
  else if (state.type === 'channel') drawChannel(ctx, w, h, state);
  else if (state.type === 'arm') drawArm(ctx, w, h, state);
  else if (state.type === 'built-arm') drawBuiltArm(ctx, w, h, state);
  else if (state.type === 'scope') drawScope(ctx, w, h, state);
  else if (state.type === 'market') drawMarket(ctx, w, h, state);
  else if (state.type === 'raytrace') drawRaytrace(ctx, w, h, state);
  else if (state.type === 'neural') drawNeural(ctx, w, h, state);
}

// Miniature of the Project 11 engine: the real march.cpp math on the real
// objects.txt scene, orbiting the two shapes. Hover steers the camera.
function drawRaytrace(ctx, w, h, state) {
  const scene = [
    { type: 'square', x: -5, y: 0, size: 1, color: 120 },
    { type: 'circle', x: 10, y: 1, size: 9, color: 280 }
  ];
  const orbit = state.t * 0.006 + state.mx * 1.4;
  const cam = { x: 2.5 + Math.cos(orbit) * 22, y: 0.5 + Math.sin(orbit) * 22 };
  const facing = Math.atan2(0.5 - cam.y, 2.5 - cam.x) + (state.my - 0.5) * 0.5;
  const fov = Math.PI / 2;
  const cols = 44;
  const steps = 260;
  const speed = 1;

  ctx.fillStyle = 'rgba(6, 6, 5, 0.92)';
  ctx.fillRect(0, 0, w, h);

  const cellW = w / cols;
  const rows = 10;
  const cellH = h / rows;
  for (let c = 0; c < cols; c++) {
    let angle = ((c - cols / 2) / cols) * fov + facing;
    let x = cam.x;
    let y = cam.y;
    let hue = 0;
    let light = 0;
    let count = 0;
    let stren = 1;
    let dist = 1;
    for (let t = 0; t < steps; t++) {
      dist *= 0.965;
      const oldx = x;
      const oldy = y;
      x += Math.cos(angle) * speed;
      y += Math.sin(angle) * speed;
      for (let s = 0; s < scene.length; s++) {
        const shape = scene[s];
        let hit = false;
        let normal = 0;
        if (shape.type === 'circle') {
          const d2 = (x - shape.x) * (x - shape.x) + (y - shape.y) * (y - shape.y);
          if (d2 <= shape.size * shape.size) {
            hit = true;
            normal = Math.atan2(y - shape.y, x - shape.x);
          }
        } else if (Math.abs(x - shape.x) < shape.size && Math.abs(y - shape.y) < shape.size) {
          hit = true;
          normal = Math.abs(shape.y - y) > Math.abs(shape.x - x)
            ? (shape.y - y < 0 ? Math.PI / 2 : -Math.PI / 2)
            : (shape.x - x < 0 ? Math.PI : 0);
        }
        if (hit) {
          hue += stren * shape.color;
          light += dist * stren / 2;
          count += stren;
          stren *= 0.5;
          angle = 2 * normal - angle + Math.PI;
          x = oldx;
          y = oldy;
        }
      }
    }
    if (count === 0) continue;
    let hh = (hue / count) % 360;
    if (hh < 0) hh += 360;
    const ll = clamp(light, 0.05, 0.85);
    ctx.fillStyle = `hsl(${hh.toFixed(0)}, 100%, ${(ll * 100).toFixed(0)}%)`;
    for (let r = 0; r < rows; r++) {
      ctx.fillRect(c * cellW + 0.5, r * cellH + 0.5, Math.max(0.5, cellW - 1), Math.max(0.5, cellH - 1));
    }
  }

  // tiny top-down inset
  const inset = { x: w - 74, y: 12, w: 62, h: 52 };
  ctx.fillStyle = 'rgba(6, 6, 5, 0.85)';
  ctx.strokeStyle = 'rgba(243, 239, 231, 0.25)';
  ctx.fillRect(inset.x, inset.y, inset.w, inset.h);
  ctx.strokeRect(inset.x, inset.y, inset.w, inset.h);
  const mapX = (wx) => inset.x + inset.w / 2 + wx * 1.1;
  const mapY = (wy) => inset.y + inset.h / 2 - wy * 0.9;
  ctx.fillStyle = 'hsla(280, 100%, 60%, 0.5)';
  ctx.beginPath();
  ctx.arc(mapX(10), mapY(1), 9, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = 'hsla(120, 100%, 55%, 0.7)';
  ctx.fillRect(mapX(-5) - 2, mapY(0) - 2, 4, 4);
  ctx.fillStyle = 'rgba(243, 239, 231, 0.95)';
  ctx.beginPath();
  ctx.arc(mapX(clamp(cam.x, -26, 26)), mapY(clamp(cam.y, -24, 24)), 2, 0, Math.PI * 2);
  ctx.fill();

  ctx.fillStyle = 'rgba(243, 239, 231, 0.72)';
  ctx.font = '10px Space Mono, monospace';
  ctx.textAlign = 'left';
  ctx.fillText('march.cpp / 44 rays', 12, 18);
}

// Miniature of the Project 12 lab: network sketch plus a descending loss curve.
function drawNeural(ctx, w, h, state) {
  ctx.fillStyle = 'rgba(6, 6, 5, 0.9)';
  ctx.fillRect(0, 0, w, h);
  drawGrid(ctx, w, h, 0.04);

  const cols = [0.1, 0.36, 0.6, 0.86];
  const counts = [9, 5, 5, 9];
  const colX = cols.map((c) => w * c);
  const nodeY = (layer, index) => h * (0.16 + 0.6 * (counts[layer] === 1 ? 0.5 : index / (counts[layer] - 1)));

  for (let l = 0; l < 3; l++) {
    for (let a = 0; a < counts[l]; a++) {
      for (let b = 0; b < counts[l + 1]; b++) {
        const pulse = Math.sin(state.t * 0.045 + a * 1.1 + b * 0.8 + l * 2) * 0.5 + 0.5;
        const near = 1 - Math.min(1, Math.abs(state.my - (a / counts[l])) * 2);
        const alpha = 0.04 + pulse * 0.1 + state.hoverAmount * near * 0.14;
        ctx.strokeStyle = (a + b + l) % 3 === 0
          ? `rgba(94, 199, 217, ${alpha.toFixed(3)})`
          : `rgba(255, 77, 0, ${alpha.toFixed(3)})`;
        ctx.lineWidth = 0.8;
        ctx.beginPath();
        ctx.moveTo(colX[l], nodeY(l, a));
        ctx.lineTo(colX[l + 1], nodeY(l + 1, b));
        ctx.stroke();
      }
    }
  }

  for (let l = 0; l < 4; l++) {
    for (let n = 0; n < counts[l]; n++) {
      const glow = Math.sin(state.t * 0.06 + n * 1.4 + l * 2.2) * 0.5 + 0.5;
      ctx.fillStyle = `rgba(243, 239, 231, ${(0.3 + glow * 0.5).toFixed(3)})`;
      ctx.beginPath();
      ctx.arc(colX[l], nodeY(l, n), l === 0 || l === 3 ? 2 : 3.2, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  // descending loss curve along the bottom
  const baseY = h * 0.92;
  const lossH = h * 0.14;
  ctx.strokeStyle = 'rgba(255, 77, 0, 0.85)';
  ctx.lineWidth = 1.4;
  ctx.beginPath();
  for (let i = 0; i <= 40; i++) {
    const frac = i / 40;
    const phase = (state.t * 0.01) % 1;
    const progress = (frac + phase) % 1;
    const value = Math.exp(-progress * 4) + 0.06 + Math.sin(i * 3.1 + state.t * 0.2) * 0.02;
    const x = w * 0.06 + (w * 0.88) * frac;
    const y = baseY - clamp(value, 0, 1.1) * lossH;
    if (i === 0) ctx.moveTo(x, y);
    else ctx.lineTo(x, y);
  }
  ctx.stroke();

  ctx.fillStyle = 'rgba(243, 239, 231, 0.72)';
  ctx.font = '10px Space Mono, monospace';
  ctx.textAlign = 'left';
  ctx.fillText('50 -> 16 -> 16 -> 50', 12, 18);
  ctx.textAlign = 'right';
  ctx.fillStyle = 'rgba(255, 77, 0, 0.78)';
  ctx.fillText('loss descending', w - 12, 18);
}

function previewCursor(w, h, state, inset = 0) {
  const mx = state.mx;
  const my = state.my;

  return {
    mx,
    my,
    x: clamp(w * mx, inset, w - inset),
    y: clamp(h * my, inset, h - inset),
    targetMx: state.targetMx,
    targetMy: state.targetMy,
    targetX: clamp(w * state.targetMx, inset, w - inset),
    targetY: clamp(h * state.targetMy, inset, h - inset)
  };
}

function drawSignal(ctx, w, h, state) {
  const meterX = w - 28;
  const meterTop = h * 0.22;
  const meterH = h * 0.56;
  const meterPointerY = h * state.my;
  const meterRatio = clamp((meterPointerY - meterTop) / meterH, 0, 1);
  const magnitude = 1 - meterRatio;
  const amp = Math.max(5, meterH * 0.28 * magnitude);
  const freq = 1.9 + state.mx * 6.8;
  const signalY = (x) => h * 0.5
    + Math.sin((x / w) * Math.PI * 2 * freq + state.t * 0.082) * amp
    + Math.sin((x / w) * Math.PI * 2 * (freq * 0.31) - state.t * 0.052) * amp * 0.28;
  drawGrid(ctx, w, h, 0.08);

  ctx.strokeStyle = 'rgba(255, 77, 0, 0.95)';
  ctx.lineWidth = 1.7;
  ctx.beginPath();
  for (let x = 0; x <= w; x += 3) {
    const y = signalY(x);
    if (x === 0) ctx.moveTo(x, y);
    else ctx.lineTo(x, y);
  }
  ctx.stroke();

  ctx.strokeStyle = 'rgba(243, 239, 231, 0.28)';
  ctx.strokeRect(meterX, meterTop, 8, meterH);
  ctx.fillStyle = 'rgba(255, 77, 0, 0.8)';
  ctx.fillRect(meterX, meterTop + meterH * meterRatio, 8, meterH * (1 - meterRatio));
}

function drawPayload(ctx, w, h, state) {
  drawGrid(ctx, w, h, 0.045);
  const cursor = previewCursor(w, h, state, 18);
  const pulse = (Math.sin(state.t * 0.055) + 1) / 2;
  const sweep = (state.t * 0.012 + cursor.mx * 0.25) % 1;
  const groundY = h * 0.78;
  const payloadX = clamp(cursor.x, w * 0.16, w * 0.84);
  const payloadY = clamp(cursor.y, h * 0.22, groundY - h * 0.12) + Math.sin(state.t * 0.04) * 2;
  const wind = (cursor.mx - 0.5) * 18;
  const balloonY = payloadY - h * 0.24;
  const balloonX = payloadX - wind * 0.45;

  ctx.fillStyle = 'rgba(243, 239, 231, 0.045)';
  ctx.fillRect(0, groundY, w, h - groundY);
  ctx.strokeStyle = 'rgba(243, 239, 231, 0.15)';
  ctx.lineWidth = 1;
  for (let i = 0; i < 4; i++) {
    const y = groundY + 9 + i * 13;
    ctx.beginPath();
    ctx.moveTo(0, y);
    for (let x = 0; x <= w; x += 16) {
      ctx.lineTo(x, y + Math.sin(x * 0.035 + i + state.t * 0.018) * 3);
    }
    ctx.stroke();
  }

  const towers = [
    { x: w * 0.18, y: groundY - 4, label: 'GPS' },
    { x: w * 0.82, y: groundY - 4, label: 'Wi-Fi' }
  ];

  towers.forEach((tower, index) => {
    drawTower(ctx, tower.x, tower.y, 18, index ? 'rgba(242, 193, 78, 0.78)' : 'rgba(135, 211, 124, 0.78)');
    for (let r = 22; r <= 72; r += 20) {
      ctx.strokeStyle = `rgba(255, 77, 0, ${0.08 + pulse * 0.08})`;
      ctx.beginPath();
      ctx.arc(tower.x, tower.y - 18, r + sweep * 12, Math.PI * 1.06, Math.PI * 1.94);
      ctx.stroke();
    }
  });

  const mapX = w * (0.16 + sweep * 0.68);
  const mapY = groundY + 20 + Math.sin(sweep * Math.PI * 2) * 3;
  ctx.fillStyle = 'rgba(255, 77, 0, 0.18)';
  ctx.beginPath();
  ctx.ellipse(mapX, mapY, 28 + pulse * 7, 9, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = 'rgba(255, 77, 0, 0.72)';
  ctx.beginPath();
  ctx.moveTo(mapX, groundY);
  ctx.lineTo(mapX, groundY + 42);
  ctx.stroke();

  ctx.strokeStyle = 'rgba(243, 239, 231, 0.5)';
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.moveTo(balloonX, balloonY + 30);
  ctx.quadraticCurveTo(payloadX + wind * 0.2, payloadY - 30, payloadX, payloadY - 16);
  ctx.stroke();

  ctx.fillStyle = 'rgba(243, 239, 231, 0.86)';
  ctx.strokeStyle = 'rgba(255, 77, 0, 0.55)';
  ctx.lineWidth = 1.2;
  ctx.beginPath();
  ctx.ellipse(balloonX, balloonY, 22, 30, wind * 0.004, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();
  ctx.beginPath();
  ctx.moveTo(balloonX - 10, balloonY + 27);
  ctx.lineTo(balloonX + 10, balloonY + 27);
  ctx.lineTo(balloonX, balloonY + 38);
  ctx.closePath();
  ctx.fillStyle = 'rgba(255, 77, 0, 0.78)';
  ctx.fill();

  ctx.fillStyle = 'rgba(12, 12, 10, 0.9)';
  ctx.strokeStyle = 'rgba(243, 239, 231, 0.78)';
  ctx.lineWidth = 1.4;
  ctx.beginPath();
  ctx.roundRect(payloadX - 22, payloadY - 13, 44, 26, 5);
  ctx.fill();
  ctx.stroke();

  ctx.fillStyle = 'rgba(255, 77, 0, 0.95)';
  ctx.fillRect(payloadX - 14, payloadY - 5, 28, 4);
  ctx.fillStyle = pulse > 0.45 ? 'rgba(135, 211, 124, 0.95)' : 'rgba(242, 193, 78, 0.9)';
  ctx.beginPath();
  ctx.arc(payloadX + 15, payloadY + 6, 2.8, 0, Math.PI * 2);
  ctx.fill();

  ctx.strokeStyle = `rgba(255, 77, 0, ${0.2 + pulse * 0.28})`;
  ctx.setLineDash([5, 5]);
  towers.forEach((tower) => {
    ctx.beginPath();
    ctx.moveTo(payloadX, payloadY + 10);
    ctx.lineTo(tower.x, tower.y - 18);
    ctx.stroke();
  });
  ctx.setLineDash([]);

  for (let i = 0; i < 5; i++) {
    const packet = (sweep + i * 0.19) % 1;
    const tower = towers[i % towers.length];
    const x = payloadX + (tower.x - payloadX) * packet;
    const y = payloadY + 10 + (tower.y - 18 - payloadY) * packet;
    ctx.fillStyle = 'rgba(255, 77, 0, 0.82)';
    ctx.fillRect(x - 2, y - 2, 4, 4);
  }
  ctx.fillStyle = 'rgba(243, 239, 231, 0.72)';
  ctx.font = '10px Space Mono, monospace';
  ctx.textAlign = 'left';
  ctx.fillText('GPS/Wi-Fi sweep', 12, 18);
  ctx.textAlign = 'right';
  ctx.fillStyle = 'rgba(255, 77, 0, 0.78)';
  ctx.fillText(`${Math.round(1200 + (1 - cursor.my) * 8600)} ft`, w - 12, 18);
}

function drawTower(ctx, x, y, size, color) {
  ctx.strokeStyle = color;
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.moveTo(x, y - size);
  ctx.lineTo(x - size * 0.55, y);
  ctx.lineTo(x + size * 0.55, y);
  ctx.closePath();
  ctx.stroke();
  ctx.beginPath();
  ctx.moveTo(x, y - size);
  ctx.lineTo(x, y);
  ctx.moveTo(x - size * 0.32, y - size * 0.38);
  ctx.lineTo(x + size * 0.32, y - size * 0.38);
  ctx.stroke();
  ctx.fillStyle = color;
  ctx.beginPath();
  ctx.arc(x, y - size - 2, 2.5, 0, Math.PI * 2);
  ctx.fill();
}

function drawProp(ctx, w, h, state) {
  drawGrid(ctx, w, h, 0.05);
  const cursor = previewCursor(w, h, state, 18);
  const hover = state.hoverAmount;
  const cx = w * 0.5 + (cursor.x - w * 0.5) * hover;
  const cy = h * 0.52 + (cursor.y - h * 0.52) * hover;
  const r = Math.min(w, h) * 0.18;
  const spin = state.propAngle;

  ctx.save();
  ctx.translate(cx, cy);
  ctx.rotate(spin);
  for (let i = 0; i < 3; i++) {
    ctx.rotate((Math.PI * 2) / 3);
    ctx.fillStyle = 'rgba(255, 77, 0, 0.58)';
    ctx.beginPath();
    ctx.ellipse(r * 0.72, 0, r * 0.72, r * 0.18, 0.32, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.fillStyle = 'rgba(243, 239, 231, 0.85)';
  ctx.beginPath();
  ctx.arc(0, 0, r * 0.2, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();

  ctx.strokeStyle = 'rgba(243, 239, 231, 0.22)';
  ctx.lineWidth = 1;
  for (let i = 0; i < 4; i++) {
    const y = h * (0.3 + i * 0.14) + Math.sin(state.t * 0.04 + i) * 3;
    const pull = (cursor.y - y) * 0.09 * hover;
    ctx.beginPath();
    ctx.moveTo(w * 0.12, y);
    ctx.bezierCurveTo(w * 0.32, y + 10 + pull, w * 0.66, y - 10 + pull, w * 0.88, y);
    ctx.stroke();
  }
}

function drawChannel(ctx, w, h, state) {
  ctx.fillStyle = 'rgba(8, 8, 7, 0.48)';
  ctx.fillRect(0, 0, w, h);
  drawGrid(ctx, w, h, 0.035);

  const cursor = previewCursor(w, h, state, 12);
  const hover = state.hoverAmount;
  const pulse = (Math.sin(state.t * 0.06) + 1) / 2;
  const scrub = clamp(cursor.mx, 0.06, 0.94);
  const hoverLift = hover;
  const left = w * 0.08;
  const top = h * 0.16;
  const thumbW = w * 0.28;
  const thumbH = h * 0.32;
  const gap = w * 0.04;
  const activeIndex = clamp(Math.floor(scrub * 3), 0, 2);
  const titles = ['Hook', 'Cut', 'Publish'];

  for (let i = 0; i < 3; i++) {
    const x = left + i * (thumbW + gap);
    const y = top + Math.sin(state.t * 0.025 + i) * (1.1 + hover * 1.7);
    const active = i === activeIndex;

    ctx.fillStyle = active ? 'rgba(255, 77, 0, 0.2)' : 'rgba(12, 12, 10, 0.7)';
    ctx.strokeStyle = active ? 'rgba(255, 77, 0, 0.82)' : 'rgba(243, 239, 231, 0.18)';
    ctx.lineWidth = active ? 1.5 : 1;
    ctx.beginPath();
    ctx.roundRect(x, y - active * hoverLift * 4, thumbW, thumbH, 8);
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = active ? 'rgba(255, 77, 0, 0.86)' : 'rgba(243, 239, 231, 0.62)';
    ctx.font = '10px Space Mono, monospace';
    ctx.textAlign = 'left';
    ctx.fillText(titles[i], x + 9, y + 16);

    ctx.strokeStyle = active ? 'rgba(243, 239, 231, 0.62)' : 'rgba(243, 239, 231, 0.25)';
    ctx.lineWidth = 1;
    for (let j = 0; j < 3; j++) {
      const lineY = y + thumbH - 25 + j * 7;
      ctx.beginPath();
      ctx.moveTo(x + 10, lineY);
      ctx.lineTo(x + thumbW - 10 - j * 12, lineY);
      ctx.stroke();
    }

    const playX = x + thumbW * 0.52;
    const playY = y + thumbH * 0.48;
    const playSize = 8 + active * (2 + pulse * 2);
    ctx.fillStyle = active ? 'rgba(255, 77, 0, 0.94)' : 'rgba(243, 239, 231, 0.34)';
    ctx.beginPath();
    ctx.moveTo(playX - playSize * 0.45, playY - playSize);
    ctx.lineTo(playX - playSize * 0.45, playY + playSize);
    ctx.lineTo(playX + playSize, playY);
    ctx.closePath();
    ctx.fill();
  }

  const timelineY = h * 0.76;
  const timelineL = w * 0.1;
  const timelineR = w * 0.9;
  ctx.strokeStyle = 'rgba(243, 239, 231, 0.2)';
  ctx.lineWidth = 4;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(timelineL, timelineY);
  ctx.lineTo(timelineR, timelineY);
  ctx.stroke();

  for (let i = 0; i < 18; i++) {
    const x = timelineL + (timelineR - timelineL) * (i / 17);
    const height = 7 + Math.sin(i * 1.7 + state.t * 0.05) * 4 + (i % 4 === activeIndex ? 6 : 0);
    ctx.strokeStyle = i / 17 < scrub ? 'rgba(255, 77, 0, 0.88)' : 'rgba(243, 239, 231, 0.22)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(x, timelineY - height);
    ctx.lineTo(x, timelineY + height);
    ctx.stroke();
  }

  const scrubX = timelineL + (timelineR - timelineL) * scrub;
  ctx.strokeStyle = 'rgba(255, 77, 0, 0.92)';
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.moveTo(scrubX, h * 0.12);
  ctx.lineTo(scrubX, h * 0.86);
  ctx.stroke();
  ctx.fillStyle = 'rgba(255, 77, 0, 0.95)';
  ctx.beginPath();
  ctx.arc(scrubX, timelineY, 5 + hoverLift * 2, 0, Math.PI * 2);
  ctx.fill();

  const barsX = w * 0.68;
  const barsTop = h * 0.58;
  for (let i = 0; i < 5; i++) {
    const barH = 8 + (Math.sin(state.t * 0.03 + i * 0.8) + 1) * 8 + hoverLift * scrub * 12;
    ctx.fillStyle = i === activeIndex + 1 ? 'rgba(255, 77, 0, 0.86)' : 'rgba(135, 211, 124, 0.52)';
    ctx.fillRect(barsX + i * 11, barsTop - barH, 6, barH);
  }

  ctx.fillStyle = 'rgba(243, 239, 231, 0.74)';
  ctx.font = '10px Space Mono, monospace';
  ctx.textAlign = 'left';
  ctx.fillText('thumbnail -> edit -> upload', 12, 18);
  ctx.textAlign = 'right';
  ctx.fillStyle = 'rgba(255, 77, 0, 0.82)';
  ctx.fillText(`${Math.round(42 + scrub * 58)}% retention`, w - 12, 18);
}

function drawArm(ctx, w, h, state) {
  drawGrid(ctx, w, h, 0.045);
  const cursor = previewCursor(w, h, state, 14);
  const hover = state.hoverAmount;
  const base = { x: w * 0.5, y: h * 0.8 };
  const l1 = Math.min(w, h) * 0.27;
  const l2 = Math.min(w, h) * 0.25;
  const rawTarget = {
    x: cursor.x,
    y: cursor.y
  };
  const dx = rawTarget.x - base.x;
  const dy = rawTarget.y - base.y;
  const rawDist = Math.max(1, Math.hypot(dx, dy));
  const dist = clamp(rawDist, Math.abs(l1 - l2) + 2, l1 + l2 - 2);
  const target = {
    x: base.x + dx * (dist / rawDist),
    y: base.y + dy * (dist / rawDist)
  };
  const angle = Math.atan2(target.y - base.y, target.x - base.x);
  const cosA = clamp((l1 * l1 + dist * dist - l2 * l2) / (2 * l1 * dist), -1, 1);
  const shoulder = angle - Math.acos(cosA);
  const elbow = Math.acos(clamp((l1 * l1 + l2 * l2 - dist * dist) / (2 * l1 * l2), -1, 1));
  const joint = {
    x: base.x + Math.cos(shoulder) * l1,
    y: base.y + Math.sin(shoulder) * l1
  };
  const tip = {
    x: joint.x + Math.cos(shoulder + Math.PI - elbow) * l2,
    y: joint.y + Math.sin(shoulder + Math.PI - elbow) * l2
  };

  ctx.fillStyle = 'rgba(12, 12, 10, 0.44)';
  ctx.beginPath();
  ctx.ellipse(base.x, base.y + 8, l1 + l2 + 12, (l1 + l2) * 0.42, 0, Math.PI, Math.PI * 2);
  ctx.fill();

  ctx.strokeStyle = 'rgba(243, 239, 231, 0.18)';
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.arc(base.x, base.y, l1 + l2, Math.PI * 1.05, Math.PI * 1.95);
  ctx.stroke();
  ctx.strokeStyle = 'rgba(255, 77, 0, 0.22)';
  ctx.beginPath();
  ctx.arc(base.x, base.y, Math.abs(l1 - l2), Math.PI * 1.05, Math.PI * 1.95);
  ctx.stroke();

  ctx.strokeStyle = 'rgba(243, 239, 231, 0.24)';
  ctx.setLineDash([4, 5]);
  ctx.beginPath();
  ctx.moveTo(base.x, base.y);
  ctx.lineTo(rawTarget.x, rawTarget.y);
  ctx.stroke();
  ctx.setLineDash([]);

  ctx.strokeStyle = 'rgba(255, 77, 0, 0.92)';
  ctx.lineWidth = 5 + hover;
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  ctx.shadowColor = `rgba(255, 77, 0, ${0.16 + hover * 0.26})`;
  ctx.shadowBlur = hover * 14;
  ctx.beginPath();
  ctx.moveTo(base.x, base.y);
  ctx.lineTo(joint.x, joint.y);
  ctx.lineTo(tip.x, tip.y);
  ctx.stroke();
  ctx.shadowBlur = 0;

  ctx.fillStyle = 'rgba(243, 239, 231, 0.9)';
  [base, joint, tip].forEach((p) => {
    ctx.beginPath();
    ctx.arc(p.x, p.y, p === base ? 5.5 : 4.2, 0, Math.PI * 2);
    ctx.fill();
  });

  ctx.fillStyle = 'rgba(12, 12, 10, 0.68)';
  ctx.beginPath();
  ctx.arc(rawTarget.x, rawTarget.y + 3, 10 + hover * 2, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = rawDist > dist ? 'rgba(242, 193, 78, 0.88)' : 'rgba(255, 77, 0, 0.82)';
  ctx.lineWidth = 1.6;
  ctx.beginPath();
  ctx.arc(rawTarget.x, rawTarget.y + 3, 9 + hover * 2, 0, Math.PI * 2);
  ctx.moveTo(rawTarget.x - 13, rawTarget.y);
  ctx.lineTo(rawTarget.x + 13, rawTarget.y);
  ctx.moveTo(rawTarget.x, rawTarget.y - 13);
  ctx.lineTo(rawTarget.x, rawTarget.y + 13);
  ctx.stroke();
  ctx.fillStyle = 'rgba(255, 77, 0, 0.38)';
  ctx.beginPath();
  ctx.arc(rawTarget.x, rawTarget.y + 3, 2.8 + hover, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = 'rgba(243, 239, 231, 0.7)';
  ctx.font = '10px Space Mono, monospace';
  ctx.textAlign = 'left';
  ctx.fillText(`IK target ${Math.round(cursor.mx * 100)},${Math.round((1 - cursor.my) * 100)}`, 12, 18);
}

function drawBuiltArm(ctx, w, h, state) {
  ctx.fillStyle = 'rgba(5, 5, 4, 0.46)';
  ctx.fillRect(0, 0, w, h);
  drawGrid(ctx, w, h, 0.035);

  const cursor = previewCursor(w, h, state, 18);
  const hover = state.hoverAmount;
  const base = { x: w * 0.34, y: h * 0.76 };
  const l1 = Math.min(w, h) * 0.3;
  const l2 = Math.min(w, h) * 0.27;
  const idleTarget = {
    x: w * (0.6 + Math.sin(state.t * 0.018) * 0.1),
    y: h * (0.42 + Math.cos(state.t * 0.016) * 0.09)
  };
  const rawTarget = state.hover
    ? { x: clamp(cursor.x, w * 0.18, w * 0.88), y: clamp(cursor.y, h * 0.14, h * 0.68) }
    : idleTarget;
  const dx = rawTarget.x - base.x;
  const dy = rawTarget.y - base.y;
  const rawDist = Math.max(1, Math.hypot(dx, dy));
  const maxReach = l1 + l2 - 4;
  const minReach = Math.abs(l1 - l2) + 3;
  const dist = clamp(rawDist, minReach, maxReach);
  const target = {
    x: base.x + dx * (dist / rawDist),
    y: base.y + dy * (dist / rawDist)
  };
  const baseAngle = Math.atan2(target.y - base.y, target.x - base.x);
  const shoulderOffset = Math.acos(clamp((dist * dist + l1 * l1 - l2 * l2) / (2 * l1 * dist), -1, 1));
  const elbowOffset = Math.acos(clamp((dist * dist - l1 * l1 - l2 * l2) / (2 * l1 * l2), -1, 1));
  const shoulder = baseAngle - shoulderOffset;
  const elbowWorld = shoulder + elbowOffset;
  const elbow = {
    x: base.x + Math.cos(shoulder) * l1,
    y: base.y + Math.sin(shoulder) * l1
  };
  const wrist = {
    x: elbow.x + Math.cos(elbowWorld) * l2,
    y: elbow.y + Math.sin(elbowWorld) * l2
  };

  ctx.fillStyle = 'rgba(12, 12, 10, 0.76)';
  ctx.strokeStyle = 'rgba(243, 239, 231, 0.26)';
  ctx.lineWidth = 1.2;
  ctx.beginPath();
  ctx.roundRect(base.x - 44, base.y + 18, 88, 18, 5);
  ctx.fill();
  ctx.stroke();

  ctx.strokeStyle = 'rgba(255, 77, 0, 0.22)';
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.arc(base.x, base.y, maxReach, Math.PI * 1.08, Math.PI * 1.92);
  ctx.stroke();

  const drawLink = (a, b, widthPx, color) => {
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    ctx.strokeStyle = 'rgba(5, 5, 4, 0.82)';
    ctx.lineWidth = widthPx + 4;
    ctx.beginPath();
    ctx.moveTo(a.x, a.y);
    ctx.lineTo(b.x, b.y);
    ctx.stroke();

    ctx.shadowColor = 'rgba(255, 77, 0, 0.28)';
    ctx.shadowBlur = 7 + hover * 5;
    ctx.strokeStyle = color;
    ctx.lineWidth = widthPx;
    ctx.beginPath();
    ctx.moveTo(a.x, a.y);
    ctx.lineTo(b.x, b.y);
    ctx.stroke();
    ctx.shadowBlur = 0;
  };

  drawLink(base, elbow, 9, 'rgba(255, 77, 0, 0.92)');
  drawLink(elbow, wrist, 7, 'rgba(242, 193, 78, 0.9)');

  const drawJoint = (p, radius) => {
    ctx.fillStyle = 'rgba(5, 5, 4, 0.9)';
    ctx.strokeStyle = 'rgba(243, 239, 231, 0.86)';
    ctx.lineWidth = 1.8;
    ctx.beginPath();
    ctx.arc(p.x, p.y, radius, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = 'rgba(255, 77, 0, 0.95)';
    ctx.beginPath();
    ctx.arc(p.x, p.y, radius * 0.38, 0, Math.PI * 2);
    ctx.fill();
  };

  drawJoint(base, 10);
  drawJoint(elbow, 8);
  drawJoint(wrist, 6);

  ctx.save();
  ctx.translate(wrist.x, wrist.y);
  ctx.rotate(elbowWorld);
  ctx.strokeStyle = 'rgba(243, 239, 231, 0.92)';
  ctx.lineWidth = 2.2;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(0, 0);
  ctx.lineTo(17, -7 - hover * 1.5);
  ctx.moveTo(0, 0);
  ctx.lineTo(17, 7 + hover * 1.5);
  ctx.stroke();
  ctx.restore();

  ctx.strokeStyle = rawDist > maxReach ? 'rgba(242, 193, 78, 0.88)' : 'rgba(135, 211, 124, 0.86)';
  ctx.fillStyle = rawDist > maxReach ? 'rgba(242, 193, 78, 0.12)' : 'rgba(135, 211, 124, 0.1)';
  ctx.lineWidth = 1.6;
  ctx.beginPath();
  ctx.arc(rawTarget.x, rawTarget.y, 10 + hover * 2, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();
  ctx.beginPath();
  ctx.moveTo(rawTarget.x - 13, rawTarget.y);
  ctx.lineTo(rawTarget.x + 13, rawTarget.y);
  ctx.moveTo(rawTarget.x, rawTarget.y - 13);
  ctx.lineTo(rawTarget.x, rawTarget.y + 13);
  ctx.stroke();

  ctx.fillStyle = 'rgba(243, 239, 231, 0.76)';
  ctx.font = '10px Space Mono, monospace';
  ctx.textAlign = 'left';
  ctx.fillText('2-DOF IK', 12, 18);
  ctx.fillStyle = 'rgba(242, 193, 78, 0.78)';
  ctx.textAlign = 'right';
  ctx.fillText('target', w - 12, 18);
}

function drawScope(ctx, w, h, state) {
  drawGrid(ctx, w, h, 0.08);
  const noise = 3 + state.hoverAmount * 5;
  ctx.strokeStyle = 'rgba(255, 77, 0, 0.9)';
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  for (let x = 0; x <= w; x += 2) {
    const jitter = Math.sin(x * 0.67 + state.t * 0.52) * noise;
    const y = h * 0.5
      + Math.sin(x * 0.035 + state.t * 0.23) * h * 0.18
      + Math.sin(x * 0.091 - state.t * 0.14) * h * 0.08
      + jitter;
    if (x === 0) ctx.moveTo(x, y);
    else ctx.lineTo(x, y);
  }
  ctx.stroke();
}

function drawMarket(ctx, w, h, state) {
  ctx.fillStyle = 'rgba(8, 8, 7, 0.5)';
  ctx.fillRect(0, 0, w, h);
  drawGrid(ctx, w, h, 0.032);
  const cursor = previewCursor(w, h, state, 12);
  const hover = state.hoverAmount;
  const pointerX = state.hover ? w * state.targetMx : cursor.x;
  const pointerY = state.hover ? h * state.targetMy : cursor.y;

  const items = [
    { name: 'cookie', margin: 0.18, trend: 0.62 },
    { name: 'essence', margin: 0.11, trend: 0.48 },
    { name: 'gemstone', margin: 0.24, trend: 0.73 },
    { name: 'fuel', margin: 0.07, trend: 0.36 }
  ];
  const chartLeft = w * 0.42;
  const chartTop = h * 0.2;
  const chartW = w * 0.5;
  const chartH = h * 0.52;
  const firstRowY = h * 0.24;
  const rowGap = h * 0.14;
  const selected = state.hover
    ? clamp(Math.round((pointerY - firstRowY) / rowGap), 0, items.length - 1)
    : Math.floor((state.t * 0.018) % items.length);
  const scanX = state.hover
    ? clamp(pointerX, chartLeft, chartLeft + chartW)
    : chartLeft + chartW * clamp(cursor.mx, 0.05, 0.95);
  const scan = clamp((scanX - chartLeft) / chartW, 0.05, 0.95);
  const points = state.points || makeMarketPoints(0);
  const chartValueAt = (ratio) => {
    const rawIndex = clamp(ratio, 0, 1) * (points.length - 1);
    const left = Math.floor(rawIndex);
    const right = Math.min(points.length - 1, left + 1);
    const local = rawIndex - left;
    const point = points[left] + (points[right] - points[left]) * local;
    const wave = Math.sin(state.t * 0.035 + rawIndex * 0.4 + selected) * 0.035;
    return clamp(point + wave + items[selected].margin * 0.25, 0.08, 0.92);
  };

  ctx.font = '10px Space Mono, monospace';
  ctx.textAlign = 'left';
  items.forEach((item, index) => {
    const rowX = w * 0.08;
    const rowY = h * (0.24 + index * 0.14);
    const active = index === selected;
    const confidence = Math.round((item.trend + scan * 0.2) * 100);

    ctx.fillStyle = active ? 'rgba(255, 77, 0, 0.2)' : 'rgba(12, 12, 10, 0.62)';
    ctx.strokeStyle = active ? 'rgba(255, 77, 0, 0.82)' : 'rgba(243, 239, 231, 0.16)';
    ctx.beginPath();
    ctx.roundRect(rowX, rowY - 16, w * 0.27, 30, 6);
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = active ? 'rgba(255, 77, 0, 0.95)' : 'rgba(243, 239, 231, 0.74)';
    ctx.fillText(item.name, rowX + 8, rowY - 2);
    ctx.fillStyle = active ? 'rgba(135, 211, 124, 0.88)' : 'rgba(243, 239, 231, 0.5)';
    ctx.font = '8px Space Mono, monospace';
    ctx.fillText(`${Math.round(item.margin * 100)}% / ${confidence}`, rowX + 8, rowY + 10);
    ctx.font = '10px Space Mono, monospace';
  });

  ctx.strokeStyle = 'rgba(243, 239, 231, 0.18)';
  ctx.strokeRect(chartLeft, chartTop, chartW, chartH);
  ctx.strokeStyle = 'rgba(242, 193, 78, 0.36)';
  ctx.setLineDash([5, 6]);
  ctx.beginPath();
  ctx.moveTo(chartLeft, chartTop + chartH * 0.42);
  ctx.lineTo(chartLeft + chartW, chartTop + chartH * 0.42);
  ctx.stroke();
  ctx.setLineDash([]);

  ctx.strokeStyle = 'rgba(255, 77, 0, 0.92)';
  ctx.lineWidth = 2;
  ctx.beginPath();
  points.forEach((point, index) => {
    const wave = Math.sin(state.t * 0.035 + index * 0.4 + selected) * 0.035;
    const x = chartLeft + chartW * (index / (points.length - 1));
    const y = chartTop + chartH * (1 - clamp(point + wave + items[selected].margin * 0.25, 0.08, 0.92));
    if (index === 0) ctx.moveTo(x, y);
    else ctx.lineTo(x, y);
  });
  ctx.stroke();

  const scanY = chartTop + chartH * (1 - chartValueAt(scan));

  ctx.strokeStyle = hover > 0.02 ? `rgba(242, 193, 78, ${0.42 + hover * 0.42})` : 'rgba(255, 77, 0, 0.58)';
  ctx.lineWidth = 1.4;
  ctx.beginPath();
  ctx.moveTo(scanX, chartTop - 10);
  ctx.lineTo(scanX, chartTop + chartH + 10);
  ctx.stroke();

  const profit = Math.round((items[selected].margin * 100 + scan * 7) * 10) / 10;
  ctx.fillStyle = hover > 0.02 ? `rgba(242, 193, 78, ${0.5 + hover * 0.38})` : 'rgba(255, 77, 0, 0.86)';
  ctx.beginPath();
  ctx.arc(scanX, scanY, 4 + hover * 2, 0, Math.PI * 2);
  ctx.fill();

  ctx.fillStyle = 'rgba(243, 239, 231, 0.74)';
  ctx.font = '10px Space Mono, monospace';
  ctx.textAlign = 'left';
  ctx.fillText('poll -> compare -> flip', 12, 18);
  ctx.textAlign = 'right';
  ctx.fillStyle = profit > 16 ? 'rgba(135, 211, 124, 0.86)' : 'rgba(242, 193, 78, 0.82)';
  ctx.fillText(`edge ${profit.toFixed(1)}%`, w - 12, 18);
}

function initModeToggle() {
  const toggles = [...document.querySelectorAll('#view-toggle, .archive-toggle, .toggle-switch')];
  if (!toggles.length) return;
  let isOn = false;

  const syncToggleState = () => {
    document.body.classList.toggle('archive-xray', isOn);
    toggles.forEach((item) => {
      item.classList.toggle('is-on', isOn);
      item.setAttribute('aria-pressed', isOn ? 'true' : 'false');
      item.setAttribute('aria-checked', isOn ? 'true' : 'false');
    });
  };

  const activate = () => {
    isOn = !isOn;
    syncToggleState();
    try {
      localStorage.setItem('jl-technical-overlay', isOn ? 'on' : 'off');
    } catch (error) {
      /* localStorage can be disabled in private contexts. */
    }
  };

  toggles.forEach((toggle) => {
    toggle.addEventListener('click', activate);
    toggle.addEventListener('keydown', (event) => {
      if (event.key === 'Enter' || event.key === ' ') {
        event.preventDefault();
        activate();
      }
    });
  });

  try {
    isOn = localStorage.getItem('jl-technical-overlay') === 'on';
  } catch (error) {
    /* Ignore persistence failures. */
  }

  syncToggleState();
}

function initSignalLabScope(reducedMotion) {
  const canvas = document.getElementById('signal-lab-canvas');
  if (!canvas) return;
  const ctx = canvas.getContext('2d');
  const state = { t: 0, mx: 0.5, my: 0.5, hover: false, speed: reducedMotion ? 0 : 1 };
  const resize = () => resizeCanvas(canvas, ctx);
  resize();
  window.addEventListener('resize', resize);

  canvas.addEventListener('pointerenter', () => { state.hover = true; });
  canvas.addEventListener('pointerleave', () => {
    state.hover = false;
    state.mx = 0.5;
    state.my = 0.5;
  });
  canvas.addEventListener('pointermove', (event) => {
    const rect = canvas.getBoundingClientRect();
    state.mx = clamp((event.clientX - rect.left) / rect.width, 0, 1);
    state.my = clamp((event.clientY - rect.top) / rect.height, 0, 1);
  });

  const tick = () => {
    state.t += state.speed * 0.8;
    const w = canvas.width / devicePixelRatioSafe();
    const h = canvas.height / devicePixelRatioSafe();
    ctx.clearRect(0, 0, w, h);
    drawGrid(ctx, w, h, 0.1);
    drawSignal(ctx, w, h, state);

    ctx.fillStyle = 'rgba(243, 239, 231, 0.72)';
    ctx.font = '12px Space Mono, monospace';
    ctx.fillText(`carrier ${(2.4 + state.mx * 2.6).toFixed(2)} GHz`, 18, 24);
    ctx.fillText(`gain ${Math.round((1 - state.my) * 100)}%`, 18, 44);
    requestAnimationFrame(tick);
  };
  tick();
}

function initProjectExhibitTools(reducedMotion) {
  initWifiFieldCanvas(reducedMotion);
  initIdealArmCanvas(reducedMotion);
}

function initWifiFieldCanvas(reducedMotion) {
  const canvas = document.getElementById('wifi-field-canvas');
  const readout = document.getElementById('wifi-field-readout');
  if (!canvas) return;

  const ctx = canvas.getContext('2d');
  const state = { t: 0, mx: 0.62, my: 0.48, hover: false, speed: reducedMotion ? 0 : 1 };
  const resize = () => resizeCanvas(canvas, ctx);
  resize();
  window.addEventListener('resize', resize);

  canvas.addEventListener('pointerenter', () => { state.hover = true; });
  canvas.addEventListener('pointerleave', () => { state.hover = false; });
  canvas.addEventListener('pointermove', (event) => {
    const rect = canvas.getBoundingClientRect();
    state.mx = clamp((event.clientX - rect.left) / rect.width, 0, 1);
    state.my = clamp((event.clientY - rect.top) / rect.height, 0, 1);
  });

  const tick = () => {
    state.t += state.speed * 0.42;
    const w = canvas.width / devicePixelRatioSafe();
    const h = canvas.height / devicePixelRatioSafe();
    ctx.clearRect(0, 0, w, h);
    drawGrid(ctx, w, h, 0.055);

    const router = { x: w * 0.22, y: h * 0.34 };
    const probe = { x: w * state.mx, y: h * state.my };
    const distance = Math.hypot(probe.x - router.x, probe.y - router.y);
    const normalized = clamp(1 - distance / (Math.min(w, h) * 0.82), 0, 1);
    const noise = 0.08 + Math.abs(Math.sin(state.t * 0.09)) * 0.05;
    const strength = clamp(normalized - noise * 0.45, 0, 1);

    for (let r = 38; r < Math.max(w, h); r += 34) {
      const alpha = clamp(0.28 - r / Math.max(w, h) * 0.24, 0.025, 0.18);
      ctx.strokeStyle = `rgba(255, 77, 0, ${alpha})`;
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.arc(router.x, router.y, r + Math.sin(state.t * 0.04 + r) * 2, 0, Math.PI * 2);
      ctx.stroke();
    }

    ctx.fillStyle = 'rgba(243, 239, 231, 0.88)';
    ctx.beginPath();
    ctx.arc(router.x, router.y, 6, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = 'rgba(255, 77, 0, 0.92)';
    ctx.fillRect(router.x - 12, router.y + 10, 24, 8);

    ctx.strokeStyle = 'rgba(243, 239, 231, 0.35)';
    ctx.setLineDash([5, 5]);
    ctx.beginPath();
    ctx.moveTo(router.x, router.y);
    ctx.lineTo(probe.x, probe.y);
    ctx.stroke();
    ctx.setLineDash([]);

    ctx.strokeStyle = strength > 0.45 ? 'rgba(135, 211, 124, 0.9)' : 'rgba(242, 193, 78, 0.9)';
    ctx.fillStyle = 'rgba(8, 8, 7, 0.84)';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.arc(probe.x, probe.y, 13, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    for (let i = 0; i < 6; i += 1) {
      const on = strength > i / 6;
      ctx.fillStyle = on ? 'rgba(255, 77, 0, 0.9)' : 'rgba(243, 239, 231, 0.12)';
      ctx.fillRect(w - 34, h - 28 - i * 16, 12, 10);
    }

    ctx.fillStyle = 'rgba(243, 239, 231, 0.74)';
    ctx.font = '10px Space Mono, monospace';
    ctx.fillText('router field', 14, 20);
    ctx.fillStyle = 'rgba(255, 77, 0, 0.82)';
    ctx.textAlign = 'right';
    ctx.fillText(`${Math.round(strength * 100)}% LED`, w - 14, 20);
    ctx.textAlign = 'left';
    if (readout) readout.textContent = `${Math.round(strength * 100)}% analog feedback`;
    requestAnimationFrame(tick);
  };

  tick();
}

function initIdealArmCanvas(reducedMotion) {
  const canvas = document.getElementById('ideal-arm-canvas');
  const targetX = document.getElementById('arm-target-x');
  const targetY = document.getElementById('arm-target-y');
  const servoLimit = document.getElementById('arm-servo-limit');
  const readout = document.getElementById('arm-comparison-readout');
  if (!canvas || !targetX || !targetY || !servoLimit) return;

  const ctx = canvas.getContext('2d');
  const resize = () => resizeCanvas(canvas, ctx);
  resize();
  window.addEventListener('resize', resize);

  const draw = () => {
    const w = canvas.width / devicePixelRatioSafe();
    const h = canvas.height / devicePixelRatioSafe();
    ctx.clearRect(0, 0, w, h);
    drawGrid(ctx, w, h, 0.05);

    const base = { x: w * 0.5, y: h * 0.78 };
    const scale = Math.min(w, h) * 0.19;
    const l1 = scale;
    const l2 = scale;
    const tx = base.x + Number(targetX.value) * scale;
    const ty = base.y - Number(targetY.value) * scale;
    const dx = tx - base.x;
    const dy = ty - base.y;
    const dist = Math.max(1, Math.hypot(dx, dy));
    const reachable = dist <= l1 + l2 && dist >= Math.abs(l1 - l2);
    const clampedDist = clamp(dist, Math.abs(l1 - l2) + 1, l1 + l2 - 1);
    const angle = Math.atan2(dy, dx);
    const cosA = clamp((l1 * l1 + clampedDist * clampedDist - l2 * l2) / (2 * l1 * clampedDist), -1, 1);
    const q1 = angle - Math.acos(cosA);
    const q2 = Math.acos(clamp((l1 * l1 + l2 * l2 - clampedDist * clampedDist) / (2 * l1 * l2), -1, 1));
    const joint = { x: base.x + Math.cos(q1) * l1, y: base.y + Math.sin(q1) * l1 };
    const tip = { x: joint.x + Math.cos(q1 + Math.PI - q2) * l2, y: joint.y + Math.sin(q1 + Math.PI - q2) * l2 };
    const limit = Number(servoLimit.value);
    const q1Deg = Math.abs(q1 * 180 / Math.PI);
    const q2Deg = Math.abs((Math.PI - q2) * 180 / Math.PI);
    const clipped = q1Deg > limit || q2Deg > limit;

    ctx.strokeStyle = 'rgba(255, 77, 0, 0.24)';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.arc(base.x, base.y, l1 + l2, Math.PI, Math.PI * 2);
    ctx.stroke();

    ctx.strokeStyle = clipped ? 'rgba(242, 193, 78, 0.95)' : 'rgba(255, 77, 0, 0.95)';
    ctx.lineWidth = 6;
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    ctx.beginPath();
    ctx.moveTo(base.x, base.y);
    ctx.lineTo(joint.x, joint.y);
    ctx.lineTo(tip.x, tip.y);
    ctx.stroke();

    [base, joint, tip].forEach((p, i) => {
      ctx.fillStyle = i === 2 ? 'rgba(255, 77, 0, 0.95)' : 'rgba(243, 239, 231, 0.92)';
      ctx.beginPath();
      ctx.arc(p.x, p.y, i === 0 ? 6 : 4.5, 0, Math.PI * 2);
      ctx.fill();
    });

    ctx.strokeStyle = reachable ? 'rgba(135, 211, 124, 0.88)' : 'rgba(242, 193, 78, 0.9)';
    ctx.lineWidth = 1.4;
    ctx.beginPath();
    ctx.arc(tx, ty, 11, 0, Math.PI * 2);
    ctx.moveTo(tx - 15, ty);
    ctx.lineTo(tx + 15, ty);
    ctx.moveTo(tx, ty - 15);
    ctx.lineTo(tx, ty + 15);
    ctx.stroke();

    const stateText = !reachable ? 'outside workspace' : clipped ? 'servo limit clipped' : 'reachable';
    ctx.fillStyle = 'rgba(243, 239, 231, 0.74)';
    ctx.font = '10px Space Mono, monospace';
    ctx.fillText(`target ${Number(targetX.value).toFixed(1)}, ${Number(targetY.value).toFixed(1)}`, 14, 20);
    ctx.textAlign = 'right';
    ctx.fillStyle = clipped || !reachable ? 'rgba(242, 193, 78, 0.86)' : 'rgba(135, 211, 124, 0.82)';
    ctx.fillText(stateText, w - 14, 20);
    ctx.textAlign = 'left';
    if (readout) readout.textContent = `${stateText} / q1 ${Math.round(q1Deg)} deg / q2 ${Math.round(q2Deg)} deg`;
  };

  [targetX, targetY, servoLimit].forEach((input) => input.addEventListener('input', draw));
  draw();
  if (!reducedMotion) window.addEventListener('resize', draw);
}

function initModelViewerFallbacks() {
  const viewers = [...document.querySelectorAll('model-viewer')];
  if (!viewers.length) return;

  viewers.forEach((viewer) => {
    const host = viewer.parentElement;
    if (!host || host.querySelector('.model-fallback')) return;

    const fallback = document.createElement('div');
    fallback.className = 'model-fallback';
    fallback.innerHTML = `
      <span class="model-fallback-title">3D model loading</span>
      <span class="model-fallback-copy">Loading the real model asset.</span>
      <span class="model-fallback-meta"></span>
      <a class="archive-link" href="${viewer.getAttribute('src') || '#'}">Open model asset</a>
    `;
    host.appendChild(fallback);

    const title = fallback.querySelector('.model-fallback-title');
    const copy = fallback.querySelector('.model-fallback-copy');
    const meta = fallback.querySelector('.model-fallback-meta');
    const link = fallback.querySelector('.archive-link');
    let watchdog = null;
    let loadToken = 0;

    const syncAsset = () => {
      const src = viewer.getAttribute('src') || '#';
      link.setAttribute('href', src);
      link.textContent = src && src !== '#' ? `Open ${src.split('/').pop()}` : 'Open model asset';
      loadModelMeta(src, meta);
      return src;
    };

    const label = () => viewer.dataset.modelLabel || viewer.getAttribute('alt') || '3D model';
    const markLoading = () => {
      const token = ++loadToken;
      host.classList.remove('model-ready', 'model-error');
      title.textContent = '3D model loading';
      copy.textContent = viewer.dataset.modelLoading || `Loading ${label()}.`;
      const src = syncAsset();
      verifyModelAsset(src, token);
      if (watchdog) clearTimeout(watchdog);
      watchdog = setTimeout(() => {
        if (token !== loadToken || viewer.loaded || host.classList.contains('model-ready')) return;
        if (!window.customElements?.get('model-viewer')) {
          markError('The model asset is present, but the local model-viewer component did not load.');
        } else {
          title.textContent = '3D model still loading';
          copy.textContent = `${label()} is still loading; use the asset link if this network or browser is blocking the viewer.`;
        }
      }, 2600);
    };

    const markReady = () => {
      loadToken += 1;
      host.classList.add('model-ready');
      host.classList.remove('model-error');
      if (watchdog) clearTimeout(watchdog);
    };
    const markError = (message) => {
      loadToken += 1;
      host.classList.add('model-error');
      host.classList.remove('model-ready');
      title.textContent = '3D model unavailable';
      copy.textContent = message || `${label()} did not finish loading in this browser.`;
      syncAsset();
      if (watchdog) clearTimeout(watchdog);
    };

    const verifyModelAsset = (src, token) => {
      if (!src || src === '#') return;

      let url;
      try {
        url = new URL(src, document.baseURI);
      } catch (error) {
        return;
      }

      if (url.origin !== window.location.origin) return;

      fetch(url.href, { method: 'HEAD', cache: 'no-store' })
        .then((response) => {
          if (token !== loadToken || host.classList.contains('model-ready')) return;
          if (!response.ok && response.status !== 405) {
            markError(`${label()} could not be found at ${url.pathname.split('/').pop()}.`);
          }
        })
        .catch(() => {
          // Let model-viewer's own error event or the watchdog handle blocked checks.
        });
    };

    viewer.addEventListener('load', markReady);
    viewer.addEventListener('poster-dismissed', markReady);
    viewer.addEventListener('error', () => markError(`${label()} is present, but the viewer reported a loading error.`));

    const observer = new MutationObserver(markLoading);
    observer.observe(viewer, { attributes: true, attributeFilter: ['src'] });
    markLoading();

    if (window.customElements?.whenDefined) {
      window.customElements.whenDefined('model-viewer').then(() => {
        if (viewer.loaded) markReady();
        else {
          title.textContent = '3D model loading';
          copy.textContent = 'The model viewer is active and waiting on the asset.';
        }
      }).catch(() => markError('The model-viewer component failed to initialize.'));
    }
  });
}

function loadModelMeta(src, target) {
  if (!target) return;
  if (!src || !src.toLowerCase().endsWith('.gltf')) {
    target.textContent = '';
    return;
  }

  target.textContent = 'Reading model metadata...';
  fetch(src)
    .then((response) => response.ok ? response.json() : null)
    .then((data) => {
      if (!data) {
        target.textContent = '';
        return;
      }
      const meshes = data.meshes?.length || 0;
      const nodes = data.nodes?.length || 0;
      const materials = data.materials?.length || 0;
      target.textContent = `${meshes} meshes / ${nodes} nodes / ${materials} materials`;
    })
    .catch(() => {
      target.textContent = '';
    });
}

function initLightbox() {
  const images = [...document.querySelectorAll('.gallery-item img, .evidence-card img')];
  if (!images.length || document.querySelector('.lightbox-overlay')) return;

  const overlay = document.createElement('div');
  overlay.className = 'lightbox-overlay';
  overlay.innerHTML = `
    <button class="lightbox-close" aria-label="Close image">x</button>
    <button class="lightbox-btn lightbox-prev" aria-label="Previous image">&lt;</button>
    <button class="lightbox-btn lightbox-next" aria-label="Next image">&gt;</button>
  `;
  document.body.appendChild(overlay);

  const close = overlay.querySelector('.lightbox-close');
  const prev = overlay.querySelector('.lightbox-prev');
  const next = overlay.querySelector('.lightbox-next');
  const content = document.createElement('img');
  content.className = 'lightbox-content';
  let current = 0;

  const show = (index) => {
    current = (index + images.length) % images.length;
    if (!content.isConnected) overlay.insertBefore(content, next);
    content.src = images[current].src;
    content.alt = images[current].alt || 'Project image';
    overlay.classList.add('active');
    document.body.classList.add('lightbox-open');
  };
  const hide = () => {
    overlay.classList.remove('active');
    document.body.classList.remove('lightbox-open');
    content.removeAttribute('src');
    content.removeAttribute('alt');
    content.remove();
  };

  images.forEach((img, index) => {
    img.classList.add('lightbox-trigger');
    img.addEventListener('click', () => show(index));
  });
  close.addEventListener('click', hide);
  overlay.addEventListener('click', (event) => {
    if (event.target === overlay) hide();
  });
  prev.addEventListener('click', (event) => {
    event.stopPropagation();
    show(current - 1);
  });
  next.addEventListener('click', (event) => {
    event.stopPropagation();
    show(current + 1);
  });
  document.addEventListener('keydown', (event) => {
    if (!overlay.classList.contains('active')) return;
    if (event.key === 'Escape') hide();
    if (event.key === 'ArrowLeft') show(current - 1);
    if (event.key === 'ArrowRight') show(current + 1);
  });
}

function initBackToTop() {
  const button = document.querySelector('.back-to-top');
  if (!button) return;
  const update = () => button.classList.toggle('show', window.scrollY > 420);
  update();
  window.addEventListener('scroll', update, { passive: true });
  button.addEventListener('click', (event) => {
    event.preventDefault();
    const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    window.scrollTo({ top: 0, behavior: reducedMotion ? 'auto' : 'smooth' });
  });
}

function setCurrentYear() {
  const year = new Date().getFullYear();
  document.querySelectorAll('#current-year, #year').forEach((el) => {
    el.textContent = year;
  });
}

function resizeCanvas(canvas, ctx) {
  const ratio = devicePixelRatioSafe();
  const rect = canvas.getBoundingClientRect();
  const width = Math.max(1, Math.floor(rect.width * ratio));
  const height = Math.max(1, Math.floor(rect.height * ratio));
  if (canvas.width !== width || canvas.height !== height) {
    canvas.width = width;
    canvas.height = height;
  }
  ctx.setTransform(ratio, 0, 0, ratio, 0, 0);
}

function drawGrid(ctx, w, h, alpha) {
  ctx.strokeStyle = `rgba(243, 239, 231, ${alpha})`;
  ctx.lineWidth = 1;
  const step = Math.max(24, Math.min(w, h) / 5);
  for (let x = 0; x <= w; x += step) {
    ctx.beginPath();
    ctx.moveTo(x, 0);
    ctx.lineTo(x, h);
    ctx.stroke();
  }
  for (let y = 0; y <= h; y += step) {
    ctx.beginPath();
    ctx.moveTo(0, y);
    ctx.lineTo(w, y);
    ctx.stroke();
  }
}

function makeMarketPoints(seed) {
  const points = [];
  let value = 0.45 + seed * 0.025;
  for (let i = 0; i < 34; i++) {
    value = clamp(value + Math.sin(i * 0.7 + seed) * 0.045 + (i % 5 === 0 ? 0.03 : -0.008), 0.18, 0.84);
    points.push(value);
  }
  return points;
}

function getPointerPosition(element, event) {
  const rect = element.getBoundingClientRect();
  if (rect.width <= 0 || rect.height <= 0) return null;

  return {
    x: clamp((event.clientX - rect.left) / rect.width, 0, 1),
    y: clamp((event.clientY - rect.top) / rect.height, 0, 1)
  };
}

function isPointerInside(element, event) {
  const rect = element.getBoundingClientRect();
  return event.clientX >= rect.left
    && event.clientX <= rect.right
    && event.clientY >= rect.top
    && event.clientY <= rect.bottom;
}

function setCursorProperties(element, event, sourceElement = element) {
  const pointer = getPointerPosition(sourceElement, event);
  if (!pointer) return;
  element.style.setProperty('--cursor-x', `${(pointer.x * 100).toFixed(1)}%`);
  element.style.setProperty('--cursor-y', `${(pointer.y * 100).toFixed(1)}%`);
}

function clamp(value, min, max) {
  return Math.max(min, Math.min(max, value));
}

function devicePixelRatioSafe() {
  return Math.min(window.devicePixelRatio || 1, 2);
}
