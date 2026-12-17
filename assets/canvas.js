/* Shared canvas helpers and stylesheet color tokens. */
window.JLCanvas = (() => {
  'use strict';

  let cachedInk = null;

  function ink() {
    if (cachedInk) return cachedInk;
    const styles = getComputedStyle(document.documentElement);
    const token = (name, fallback) => styles.getPropertyValue(name).trim() || fallback;
    const accentRGB = token('--accent-rgb', '248, 217, 174');
    const fgRGB = token('--fg-rgb', '244, 241, 236');
    cachedInk = {
      fg: token('--fg', '#f8f8f6'),
      muted: token('--fg-muted', '#b9bbc4'),
      faint: token('--fg-faint', '#9b9da7'),
      accent: token('--accent', '#f8d9ae'),
      sunken: token('--bg-sunken', '#040508'),
      s1: token('--series-1', '#ff5a1f'),
      s2: token('--series-2', '#7f63ae'),
      s3: token('--series-3', '#23a79d'),
      a: (alpha) => `rgba(${accentRGB},${alpha})`,
      f: (alpha) => `rgba(${fgRGB},${alpha})`
    };
    return cachedInk;
  }

  function fitCanvas(canvas, ctx) {
    const dpr = window.devicePixelRatio || 1;
    const w = canvas.clientWidth;
    const h = canvas.clientHeight;
    canvas.width = w * dpr;
    canvas.height = h * dpr;
    const context = ctx || canvas.getContext('2d');
    context.scale(dpr, dpr);
    return { ctx: context, w, h };
  }

  function mono(ctx, size) {
    ctx.font = `${size}px "JetBrains Mono", ui-monospace, monospace`;
  }

  return { ink, fitCanvas, mono };
})();
