/* ==========================================================================
   Shared plotting for the calculated-model figures.

   Projects 01, 02 and 05 each carry one figure that is worked out from an
   equation rather than measured on a bench. They all want the same thing: a
   recessive frame, one or two hairline curves, tick labels in mono, and a
   redraw when the theme flips. That code lives here once instead of three
   times, because two copies of a drawing routine drift and three is worse.

   The DSP page keeps its own canvas code. It is a much larger interactive
   rig and folding it in here would be a rewrite, not a de-duplication.

   Usage:
     JLPlot.attach(canvas, spec)

   Spec:
     x, y   { min, max, label, log, ticks: [{ v, label }] }
     series [{ color, points: [[x, y], ...], dash }]
     marks  [{ x, label }]   vertical rule with a label at the top
   ========================================================================== */
window.JLPlot = (function () {
  'use strict';

  /* ---------------------------------------------------------------------
     Theme bridge. Every colour is read from the CSS tokens in site.css so
     the canvases follow the light/dark switch instead of hard-coding orange.
     --------------------------------------------------------------------- */
  var c = {};
  function readTokens() {
    var s = getComputedStyle(document.documentElement);
    var g = function (n, f) { return (s.getPropertyValue(n) || f).trim(); };
    c.faint = g('--fg-faint', '#847f78');
    c.s1 = g('--series-1', '#ff5a1f');
    c.s2 = g('--series-2', '#7f63ae');
    c.s3 = g('--series-3', '#23a79d');
    c.fgRGB = g('--fg-rgb', '244, 241, 236');
  }
  readTokens();

  var INK = {
    get faint() { return c.faint; },
    get s1() { return c.s1; },
    get s2() { return c.s2; },
    get s3() { return c.s3; },
    f: function (n) { return 'rgba(' + c.fgRGB + ',' + n + ')'; }
  };

  var PAD = { l: 52, r: 16, t: 20, b: 40 };

  function fitCanvas(canvas) {
    var dpr = window.devicePixelRatio || 1;
    canvas.width = canvas.clientWidth * dpr;
    canvas.height = canvas.clientHeight * dpr;
    var ctx = canvas.getContext('2d');
    ctx.scale(dpr, dpr);
    return { ctx: ctx, w: canvas.clientWidth, h: canvas.clientHeight };
  }

  function mono(ctx, size) {
    ctx.font = size + 'px "JetBrains Mono", ui-monospace, monospace';
  }

  /* Position of a value along an axis, 0 at min and 1 at max. A log axis
     interpolates the exponent, which is the only sane way to show a diode
     curve or a cube law next to a square law. */
  function norm(axis, v) {
    if (axis.log) {
      var lo = Math.log10(axis.min), hi = Math.log10(axis.max);
      return (Math.log10(v) - lo) / (hi - lo);
    }
    return (v - axis.min) / (axis.max - axis.min);
  }

  function draw(canvas, spec) {
    var fit = fitCanvas(canvas);
    var ctx = fit.ctx, w = fit.w, h = fit.h;
    ctx.clearRect(0, 0, w, h);

    var x0 = PAD.l, x1 = w - PAD.r, y0 = PAD.t, y1 = h - PAD.b;
    if (x1 <= x0 || y1 <= y0) return;

    var px = function (v) { return x0 + (x1 - x0) * norm(spec.x, v); };
    var py = function (v) { return y1 - (y1 - y0) * norm(spec.y, v); };

    /* --- grid, drawn first and kept faint so it never competes --- */
    ctx.lineWidth = 1;
    ctx.strokeStyle = INK.f(0.06);
    var i;
    for (i = 0; i < spec.x.ticks.length; i++) {
      var gx = px(spec.x.ticks[i].v);
      ctx.beginPath();
      ctx.moveTo(gx, y0);
      ctx.lineTo(gx, y1);
      ctx.stroke();
    }
    for (i = 0; i < spec.y.ticks.length; i++) {
      var gy = py(spec.y.ticks[i].v);
      ctx.beginPath();
      ctx.moveTo(x0, gy);
      ctx.lineTo(x1, gy);
      ctx.stroke();
    }

    /* --- axes --- */
    ctx.strokeStyle = INK.f(0.15);
    ctx.beginPath();
    ctx.moveTo(x0, y0);
    ctx.lineTo(x0, y1);
    ctx.lineTo(x1, y1);
    ctx.stroke();

    /* --- tick labels --- */
    mono(ctx, 9);
    ctx.fillStyle = INK.faint;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'top';
    for (i = 0; i < spec.x.ticks.length; i++) {
      ctx.fillText(spec.x.ticks[i].label, px(spec.x.ticks[i].v), y1 + 8);
    }
    ctx.textAlign = 'right';
    ctx.textBaseline = 'middle';
    for (i = 0; i < spec.y.ticks.length; i++) {
      ctx.fillText(spec.y.ticks[i].label, x0 - 8, py(spec.y.ticks[i].v));
    }

    /* --- axis names, each on its own line clear of the tick labels --- */
    ctx.textAlign = 'left';
    ctx.textBaseline = 'alphabetic';
    ctx.fillText(spec.y.label, 4, y0 - 7);
    ctx.textAlign = 'center';
    ctx.textBaseline = 'top';
    ctx.fillText(spec.x.label, (x0 + x1) / 2, y1 + 21);

    /* --- reference marks: a dotted vertical at an operating point --- */
    var marks = spec.marks || [];
    for (i = 0; i < marks.length; i++) {
      var mx = px(marks[i].x);
      ctx.strokeStyle = INK.f(0.28);
      ctx.setLineDash([3, 3]);
      ctx.beginPath();
      ctx.moveTo(mx, y0 + 10);
      ctx.lineTo(mx, y1);
      ctx.stroke();
      ctx.setLineDash([]);

      ctx.fillStyle = INK.faint;
      ctx.textAlign = mx > x1 - 70 ? 'right' : 'left';
      ctx.textBaseline = 'top';
      ctx.fillText(marks[i].label, mx + (mx > x1 - 70 ? -4 : 4), y0 - 1);
    }

    /* --- the curves --- */
    ctx.save();
    ctx.beginPath();
    ctx.rect(x0, y0, x1 - x0, y1 - y0);
    ctx.clip();

    for (i = 0; i < spec.series.length; i++) {
      var s = spec.series[i];
      ctx.strokeStyle = s.color;
      ctx.lineWidth = 2;
      ctx.lineJoin = 'round';
      ctx.lineCap = 'round';
      ctx.setLineDash(s.dash ? [5, 4] : []);
      ctx.beginPath();
      for (var k = 0; k < s.points.length; k++) {
        var p = s.points[k];
        var cx = px(p[0]);
        var cy = py(p[1]);
        if (k === 0) ctx.moveTo(cx, cy); else ctx.lineTo(cx, cy);
      }
      ctx.stroke();
      ctx.setLineDash([]);
    }
    ctx.restore();
  }

  /* Draw now, and again whenever the box changes size or the theme flips.
     Nothing animates: these are static figures that happen to be computed. */
  function attach(canvas, spec) {
    if (!canvas) return;

    var raf = null;
    function schedule() {
      if (raf) cancelAnimationFrame(raf);
      raf = requestAnimationFrame(function () { draw(canvas, spec); });
    }

    document.documentElement.addEventListener('themechange', function () {
      readTokens();
      schedule();
    });
    window.addEventListener('resize', schedule);

    /* the canvas has no size until it has been laid out */
    if (canvas.clientWidth) draw(canvas, spec);
    else schedule();
  }

  /* Sample f(x) across an axis. Log axes get log-spaced samples so the curve
     is smooth at the left end instead of only at the right. */
  function sample(axis, n, f) {
    var pts = [];
    for (var i = 0; i <= n; i++) {
      var t = i / n;
      var x = axis.log
        ? Math.pow(10, Math.log10(axis.min) + t * (Math.log10(axis.max) - Math.log10(axis.min)))
        : axis.min + t * (axis.max - axis.min);
      pts.push([x, f(x)]);
    }
    return pts;
  }

  return { INK: INK, attach: attach, sample: sample };
})();
