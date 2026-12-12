/* ==========================================================================
   Project 03 — high-altitude signal payload.

   Two things live here: the gate in front of the CAD model, and the capture
   figures, which fetch raw_data.txt and plot it rather than carrying a copy
   of the numbers. Same rule as the code viewer — the page holds no copy of
   its own data, so it cannot drift from the data.
   ========================================================================== */

/* ---------------------------------------------------------------------------
   Theme bridge. Every colour comes from the CSS tokens in assets/site.css so
   the canvases follow the light/dark switch instead of hard-coding orange.
   --------------------------------------------------------------------------- */
var INK = (function () {
  var c = {};
  function read() {
    var s = getComputedStyle(document.documentElement);
    var g = function (n, f) { return (s.getPropertyValue(n) || f).trim(); };
    c.faint = g('--fg-faint', '#847f78');
    c.s1 = g('--series-1', '#ff5a1f');
    c.accentRGB = g('--accent-rgb', '255, 90, 31');
    c.fgRGB = g('--fg-rgb', '244, 241, 236');
  }
  read();
  document.documentElement.addEventListener('themechange', function () {
    read();
    window.dispatchEvent(new Event('resize'));
  });
  return {
    get faint() { return c.faint; },
    get s1() { return c.s1; },
    a: function (n) { return 'rgba(' + c.accentRGB + ',' + n + ')'; },
    f: function (n) { return 'rgba(' + c.fgRGB + ',' + n + ')'; }
  };
})();

/* ==========================================================================
   1. The CAD export stays behind an explicit click rather than quietly eating
      someone's data plan on page load.
   ========================================================================== */
(function () {
  'use strict';

  var viewer = document.getElementById('payload-model');
  var gate = document.querySelector('[data-model-gate]');
  var btn = document.querySelector('[data-model-load]');
  if (!viewer || !gate || !btn) return;

  btn.addEventListener('click', function () {
    btn.disabled = true;
    btn.textContent = 'Loading…';

    /* model-viewer with reveal="manual" waits for this call */
    if (typeof viewer.dismissPoster === 'function') viewer.dismissPoster();
    else viewer.setAttribute('reveal', 'auto');

    viewer.addEventListener(
      'load',
      function () {
        gate.hidden = true;
      },
      { once: true }
    );

    viewer.addEventListener(
      'error',
      function () {
        btn.disabled = false;
        btn.textContent = 'Retry';
      },
      { once: true }
    );

    /* progress, so a long download does not look like a hang */
    viewer.addEventListener('progress', function (e) {
      var pct = Math.round((e.detail && e.detail.totalProgress ? e.detail.totalProgress : 0) * 100);
      if (pct > 0 && pct < 100) btn.textContent = 'Loading… ' + pct + '%';
      if (pct >= 100) gate.hidden = true;
    });
  });
})();

/* ==========================================================================
   2. The capture figures.

      raw_data.txt is 200 kB of "time, amplitude" pairs, so it is fetched when
      the section comes into view rather than on page load, and the FFT runs
      once and is cached. Nothing here is animated: both canvases are drawn on
      load and again on resize or theme change.
   ========================================================================== */
(function () {
  'use strict';

  var root = document.querySelector('[data-capture]');
  if (!root) return;

  var timeCanvas = document.getElementById('cap-time');
  var freqCanvas = document.getElementById('cap-freq');
  var status = document.querySelector('[data-capture-status]');
  var peakBody = document.querySelector('[data-peak-rows]');
  if (!timeCanvas || !freqCanvas) return;

  var SRC = 'GT-NASA-Payload-Challenge-main/raw_data.txt';
  var NFFT = 4096;      // power of two, 4.096 ms of record at 1 MHz
  var TIME_SPAN = 401;  // samples drawn in the time figure, an even 400 µs
  var PAD = { l: 46, r: 14, t: 16, b: 36 };

  var state = null; // { fs, t, v, freqs, mags, peaks }

  /* ------------------------------------------------------------------
     Radix-2 Cooley-Tukey, the same decimation-in-time split as the
     Project 10 port of signals.py. The trig there is a 25-term Taylor
     series because that page is about writing DSP without a library;
     this payload's own Python calls numpy.fft, so this calls Math.cos.
     ------------------------------------------------------------------ */
  function fftSplit(re) {
    var N = re.length;
    if (N === 1) return [[re[0]], [0]];

    var even = new Float64Array(N / 2);
    var odd = new Float64Array(N / 2);
    for (var i = 0; i < N / 2; i++) {
      even[i] = re[2 * i];
      odd[i] = re[2 * i + 1];
    }

    var ne = fftSplit(even);
    var no = fftSplit(odd);

    var a = new Float64Array(N);
    var b = new Float64Array(N);
    for (var k = 0; k < N / 2; k++) {
      var ph = -2 * Math.PI * k / N;
      var cw = Math.cos(ph);
      var sw = Math.sin(ph);
      var tr = no[0][k] * cw - no[1][k] * sw;
      var ti = no[1][k] * cw + no[0][k] * sw;
      a[k] = ne[0][k] + tr;
      b[k] = ne[1][k] + ti;
      a[k + N / 2] = ne[0][k] - tr;
      b[k + N / 2] = ne[1][k] - ti;
    }
    return [a, b];
  }

  /* Magnitude spectrum of the first NFFT samples, Hann-windowed. The window
     costs a little resolution and buys back the leakage skirts that a hard
     cut at 4096 samples would otherwise smear across the noise floor. */
  function spectrum(v, fs) {
    var win = new Float64Array(NFFT);
    var coherentGain = 0;
    for (var i = 0; i < NFFT; i++) {
      var w = 0.5 - 0.5 * Math.cos(2 * Math.PI * i / (NFFT - 1));
      win[i] = v[i] * w;
      coherentGain += w;
    }

    var out = fftSplit(win);
    var half = NFFT / 2;
    var freqs = new Float64Array(half);
    var mags = new Float64Array(half);
    for (var k = 0; k < half; k++) {
      freqs[k] = k * fs / NFFT;
      /* scaled to amplitude, so a unit-amplitude sine reads about 1.0 */
      mags[k] = 2 * Math.hypot(out[0][k], out[1][k]) / coherentGain;
    }
    return { freqs: freqs, mags: mags };
  }

  /* The tallest local maxima, so the labels come out of the data instead of
     being typed in next to it. Bins within `guard` of an accepted peak are
     skipped, which stops one tone being labelled three times. */
  function findPeaks(freqs, mags, count, guard) {
    var idx = [];
    for (var i = 1; i < mags.length - 1; i++) {
      if (mags[i] > mags[i - 1] && mags[i] >= mags[i + 1]) idx.push(i);
    }
    idx.sort(function (a, b) { return mags[b] - mags[a]; });

    var out = [];
    for (var j = 0; j < idx.length && out.length < count; j++) {
      var clear = true;
      for (var k = 0; k < out.length; k++) {
        if (Math.abs(idx[j] - out[k].bin) < guard) { clear = false; break; }
      }
      if (clear) out.push({ bin: idx[j], f: freqs[idx[j]], mag: mags[idx[j]] });
    }
    out.sort(function (a, b) { return a.f - b.f; });
    return out;
  }

  /* ------------------------------------------------------------------
     Canvas helpers
     ------------------------------------------------------------------ */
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

  /* Recessive frame: hairline verticals, a stronger baseline, tick labels in
     caption ink. The axes should be readable and never compete with the trace. */
  function frame(ctx, w, h, xTicks, yLabel, xLabel) {
    var x0 = PAD.l, x1 = w - PAD.r, y0 = PAD.t, y1 = h - PAD.b;

    ctx.strokeStyle = INK.f(0.06);
    ctx.lineWidth = 1;
    for (var i = 0; i < xTicks.length; i++) {
      var x = x0 + (x1 - x0) * xTicks[i].at;
      ctx.beginPath();
      ctx.moveTo(x, y0);
      ctx.lineTo(x, y1);
      ctx.stroke();
    }

    ctx.strokeStyle = INK.f(0.15);
    ctx.beginPath();
    ctx.moveTo(x0, y1);
    ctx.lineTo(x1, y1);
    ctx.stroke();

    mono(ctx, 9);
    ctx.fillStyle = INK.faint;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'top';
    for (var j = 0; j < xTicks.length; j++) {
      ctx.fillText(xTicks[j].label, x0 + (x1 - x0) * xTicks[j].at, y1 + 7);
    }

    /* Axis names get their own line under the ticks. Tucking the x name into
       the bottom-right corner puts it straight through the last tick label. */
    ctx.textAlign = 'left';
    ctx.fillText(yLabel, 4, y0 - 3);
    ctx.textAlign = 'center';
    ctx.fillText(xLabel, (x0 + x1) / 2, y1 + 20);

    return { x0: x0, x1: x1, y0: y0, y1: y1 };
  }

  function drawTime() {
    var fit = fitCanvas(timeCanvas);
    var ctx = fit.ctx, w = fit.w, h = fit.h;
    ctx.clearRect(0, 0, w, h);
    if (!state) return;

    var n = Math.min(TIME_SPAN, state.v.length);
    var span = (n - 1) / state.fs * 1e6; // µs

    var ticks = [];
    for (var i = 0; i <= 4; i++) {
      ticks.push({ at: i / 4, label: Math.round(span * i / 4) });
    }

    var box = frame(ctx, w, h, ticks, 'x[n]', 't (µs)');

    /* symmetric about zero so the waveform is not visually biased */
    var peak = 0;
    for (var k = 0; k < n; k++) peak = Math.max(peak, Math.abs(state.v[k]));
    peak = peak || 1;

    var mid = (box.y0 + box.y1) / 2;
    var half = (box.y1 - box.y0) / 2;

    ctx.strokeStyle = INK.f(0.15);
    ctx.beginPath();
    ctx.moveTo(box.x0, mid);
    ctx.lineTo(box.x1, mid);
    ctx.stroke();

    ctx.strokeStyle = INK.s1;
    ctx.lineWidth = 1.5;
    ctx.lineJoin = 'round';
    ctx.beginPath();
    for (var m = 0; m < n; m++) {
      var x = box.x0 + (box.x1 - box.x0) * (m / (n - 1));
      var y = mid - (state.v[m] / peak) * half;
      if (m === 0) ctx.moveTo(x, y); else ctx.lineTo(x, y);
    }
    ctx.stroke();
  }

  function drawSpectrum() {
    var fit = fitCanvas(freqCanvas);
    var ctx = fit.ctx, w = fit.w, h = fit.h;
    ctx.clearRect(0, 0, w, h);
    if (!state) return;

    var nyq = state.fs / 2;
    var ticks = [];
    for (var i = 0; i <= 5; i++) {
      ticks.push({ at: i / 5, label: Math.round(nyq * i / 5 / 1000) });
    }

    var box = frame(ctx, w, h, ticks, '|X[k]|', 'f (kHz)');

    var top = 0;
    for (var k = 1; k < state.mags.length; k++) top = Math.max(top, state.mags[k]);
    top = top * 1.2 || 1;

    var xAt = function (bin) {
      return box.x0 + (box.x1 - box.x0) * (bin / (state.mags.length - 1));
    };
    var yAt = function (mag) {
      return box.y1 - (mag / top) * (box.y1 - box.y0);
    };

    /* fill under the trace, fading out downward — the same weight as the DSP
       page's bar gradient, so the two pages read as one instrument */
    var grad = ctx.createLinearGradient(0, box.y0, 0, box.y1);
    grad.addColorStop(0, INK.a(0.28));
    grad.addColorStop(1, INK.a(0.02));
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.moveTo(box.x0, box.y1);
    for (var b = 0; b < state.mags.length; b++) ctx.lineTo(xAt(b), yAt(state.mags[b]));
    ctx.lineTo(box.x1, box.y1);
    ctx.closePath();
    ctx.fill();

    ctx.strokeStyle = INK.s1;
    ctx.lineWidth = 1.2;
    ctx.beginPath();
    for (var c = 0; c < state.mags.length; c++) {
      var x = xAt(c), y = yAt(state.mags[c]);
      if (c === 0) ctx.moveTo(x, y); else ctx.lineTo(x, y);
    }
    ctx.stroke();

    /* direct labels on the peaks — a legend would be pointless for one series,
       and a number on every bin would be unreadable */
    mono(ctx, 9);
    ctx.textBaseline = 'bottom';
    for (var p = 0; p < state.peaks.length; p++) {
      var pk = state.peaks[p];
      var px = xAt(pk.bin);
      var py = yAt(pk.mag);
      var flip = px > box.x1 - 62;

      ctx.strokeStyle = INK.f(0.28);
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(px, py - 4);
      ctx.lineTo(px, py - 11);
      ctx.stroke();

      ctx.fillStyle = INK.faint;
      ctx.textAlign = flip ? 'right' : 'left';
      ctx.fillText(Math.round(pk.f / 1000) + ' kHz', px + (flip ? -3 : 3), py - 12);
    }
  }

  function draw() {
    drawTime();
    drawSpectrum();
  }

  function fillTable() {
    if (!peakBody || !state) return;
    var rows = '';
    for (var i = 0; i < state.peaks.length; i++) {
      var pk = state.peaks[i];
      rows += '<tr><td>' + (pk.f / 1000).toFixed(1) + '</td><td>'
        + pk.mag.toFixed(2) + '</td></tr>';
    }
    peakBody.innerHTML = rows;
  }

  function parse(text) {
    var lines = text.split('\n');
    var t = [];
    var v = [];
    for (var i = 0; i < lines.length; i++) {
      var line = lines[i];
      if (!line) continue;
      var comma = line.indexOf(',');
      if (comma < 0) continue;
      var a = parseFloat(line.slice(0, comma));
      var b = parseFloat(line.slice(comma + 1));
      if (isNaN(a) || isNaN(b)) continue;
      t.push(a);
      v.push(b);
    }
    return { t: t, v: v };
  }

  function load() {
    if (status) status.textContent = 'Fetching raw_data.txt…';

    fetch(SRC)
      .then(function (r) {
        if (!r.ok) throw new Error(r.status + ' ' + r.statusText);
        return r.text();
      })
      .then(function (text) {
        var d = parse(text);
        if (d.v.length < NFFT) throw new Error('only ' + d.v.length + ' samples, need ' + NFFT);

        /* sample rate read off the file rather than assumed */
        var fs = Math.round(1 / (d.t[1] - d.t[0]));

        if (status) status.textContent = 'Running the FFT…';
        var s = spectrum(d.v, fs);

        state = {
          fs: fs, t: d.t, v: d.v,
          freqs: s.freqs, mags: s.mags,
          peaks: findPeaks(s.freqs, s.mags, 3, 12)
        };

        if (status) {
          status.textContent = d.v.length.toLocaleString() + ' samples at '
            + (fs / 1e6) + ' MHz, ' + NFFT + '-point FFT, '
            + Math.round(fs / NFFT) + ' Hz per bin.';
        }
        root.setAttribute('data-capture', 'ready');
        fillTable();
        draw();
      })
      .catch(function (err) {
        if (status) {
          status.textContent = 'Could not load the capture (' + err.message
            + '). The file itself is linked below.';
        }
        root.setAttribute('data-capture', 'error');
      });
  }

  /* redraw on resize, and on the theme switch, which arrives as a resize */
  var raf = null;
  window.addEventListener('resize', function () {
    if (!state) return;
    if (raf) cancelAnimationFrame(raf);
    raf = requestAnimationFrame(draw);
  });

  if ('IntersectionObserver' in window) {
    var io = new IntersectionObserver(function (entries) {
      if (entries[0].isIntersecting) {
        io.disconnect();
        load();
      }
    }, { rootMargin: '200px' });
    io.observe(root);
  } else {
    load();
  }
})();
