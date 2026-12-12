/* ---------------------------------------------------------------------------
   Theme bridge. Every colour comes from the CSS tokens in assets/site.css so
   the canvases follow the light/dark switch instead of hard-coding orange.
   --------------------------------------------------------------------------- */
const INK = (function () {
  var c = {};
  function read() {
    var s = getComputedStyle(document.documentElement);
    var g = function (n, f) { return (s.getPropertyValue(n) || f).trim(); };
    c.fg = g('--fg', '#f4f1ec');
    c.muted = g('--fg-muted', '#a5a09a');
    c.faint = g('--fg-faint', '#847f78');
    c.accent = g('--accent', '#ff5a1f');
    c.s1 = g('--series-1', '#ff5a1f');
    c.s2 = g('--series-2', '#7f63ae');
    c.s3 = g('--series-3', '#23a79d');
    c.accentRGB = g('--accent-rgb', '255, 90, 31');
    c.fgRGB = g('--fg-rgb', '244, 241, 236');
  }
  read();
  document.documentElement.addEventListener('themechange', function () {
    read();
    window.dispatchEvent(new Event('resize'));
  });
  return {
    get fg() { return c.fg; },
    get muted() { return c.muted; },
    get faint() { return c.faint; },
    get accent() { return c.accent; },
    get s1() { return c.s1; },
    get s2() { return c.s2; },
    get s3() { return c.s3; },
    a: function (n) { return 'rgba(' + c.accentRGB + ',' + n + ')'; },
    f: function (n) { return 'rgba(' + c.fgRGB + ',' + n + ')'; }
  };
})();

// =============================================================
//  Project 10 — DSP Engine
//  PORTED DIRECTLY FROM Jack Lambert's Python DSP library
//  Source: github.com/thebestjacklambert — DSP/trig.py & signals.py
// =============================================================
(function () {
    'use strict';

    // =============================================================
    //  trig.py → JavaScript (Taylor series, no Math.sin/cos)
    // =============================================================
    const pi = 3.14159265359159;

    // factorial
    function fac(x) {
        let y = 1;
        for (let i = 1; i <= x; i++) y *= i;
        return y;
    }

    // mod along pi
    function wrap(a) {
        a = (a + pi) % (2 * pi) - pi;
        return a;
    }

    // cosine — Taylor series, 25 terms
    function cos(x) {
        x = wrap(x);
        let y = 0;
        for (let i = 0; i < 25; i++) {
            y += (1 / fac(2 * i)) * Math.pow(x, 2 * i) * Math.pow(-1, i);
        }
        return y;
    }

    // sine — Taylor series, 25 terms
    function sin(x) {
        x = wrap(x);
        let y = 0;
        for (let i = 0; i < 25; i++) {
            y += (1 / fac(1 + 2 * i)) * Math.pow(x, 2 * i + 1) * Math.pow(-1, i);
        }
        return y;
    }

    // tan
    function tan(x) {
        return sin(x) / cos(x);
    }

    // inverse tangent — Taylor series, 25 terms
    function arctan(x, y) {
        if (x === 0) {
            if (y > 0) return pi / 2;
            if (y < 0) return -pi / 2;
            return 0.0;
        }
        let u = y / x;
        let sgn = u >= 0 ? 1.0 : -1.0;
        let t = Math.abs(u);
        let inv = false;

        if (t > 1.0) { inv = true; t = 1.0 / t; }
        let a = 0.0;

        for (let i = 0; i < 25; i++) {
            a += Math.pow(-1, i) * Math.pow(t, 2 * i + 1) / (2 * i + 1);
        }

        a = inv ? sgn * (pi / 2 - a) : sgn * a;

        if (x < 0 && y >= 0) a += pi;
        else if (x < 0 && y < 0) a -= pi;
        return a;
    }

    // signal generators — exact port of trig.py sine/cosine
    function sine(x, freq, N, phase, amp) {
        return sin(x * 2 * pi * freq / N + phase) * amp;
    }

    function cosine(x, freq, N, phase, amp) {
        return cos(x * 2 * pi * freq / N + phase) * amp;
    }

    function square(x, freq, N, phase, amp) {
        let a = 0;
        for (let i = 1; i < 250; i++) {
            a += sin(2 * pi * (2 * i - 1) * freq * x / N) / (2 * i - 1);
        }
        return a * 4 * amp / pi;
    }

    function saw(x, freq, N, phase, amp) {
        let a = 0;
        for (let i = 1; i < 250; i++) {
            if (i % 2 === 0) {
                a -= sin(2 * pi * x * i * freq / N) / i;
            } else {
                a += sin(2 * pi * x * i * freq / N) / i;
            }
        }
        return a * 2 * amp / pi;
    }

    // =============================================================
    //  signals.py → JavaScript (exact port)
    // =============================================================
    function DFT(x) {
        const N = x.length;

        const freqa = [];  // reals (cos component)
        const freqb = [];  // imaginaries (-sin component)
        const stren = [];
        const phase = [];

        for (let i = 0; i < N; i++) {
            let a = 0;
            let b = 0;

            for (let j = 0; j < N; j++) {
                a += x[j] * cos(2 * pi * j * i * 1 / N);
                b -= x[j] * sin(2 * pi * j * i * 1 / N);
            }

            freqa.push(a);
            freqb.push(b);
        }

        for (let i = 0; i < N; i++) {
            stren.push(Math.pow(freqa[i] * freqa[i] + freqb[i] * freqb[i], 0.5));
            phase.push(arctan(freqa[i], freqb[i]));
        }

        return { stren, phase };
    }

    function noiseGenerator(signal, loudness) {
        const seed = 51925;
        const a = 987325234;
        const c = 40871212;
        const m = 1767174;
        const noiseArr = [seed];
        const noisy = [];

        for (let i = 1; i < signal.length; i++) {
            const b = ((noiseArr[noiseArr.length - 1] * a + c) % m);
            noiseArr.push(b);
        }
        for (let i = 0; i < noiseArr.length; i++) {
            noiseArr[i] -= m / 2;
        }

        let meanSignal = 0;
        for (let i = 0; i < signal.length; i++) {
            meanSignal += signal[i];
        }
        meanSignal /= signal.length;

        let nice = 0;
        for (let i = 0; i < signal.length; i++) {
            nice += Math.abs(signal[i] - meanSignal);
        }
        nice /= signal.length;

        let meanNoise = 0;
        for (let i = 0; i < noiseArr.length; i++) {
            meanNoise += Math.abs(noiseArr[i]);
        }
        meanNoise /= noiseArr.length;

        if (meanNoise === 0) meanNoise = 1;

        const factor = loudness * nice / meanNoise;
        for (let i = 0; i < noiseArr.length; i++) {
            noiseArr[i] *= factor;
        }

        for (let i = 0; i < signal.length; i++) {
            noisy.push(signal[i] + noiseArr[i]);
        }
        return noisy;
    }

    function fftorganize(x) {
        const N = x.length;
        if (N === 1) {
            return [[0], [x[0]]];
        }

        const even = [];
        const odd = [];
        let counter = 0;
        for (let i = 0; i < x.length; i++) {
            if (counter === 0) {
                even.push(x[i]);
                counter = 1;
            } else {
                odd.push(x[i]);
                counter = 0;
            }
        }

        const neven = fftorganize(even);
        const nodd = fftorganize(odd);

        const a = new Array(N).fill(0);
        const b = new Array(N).fill(0);

        for (let i = 0; i < Math.floor(N / 2); i++) {
            const phased = 2 * pi * i / N;
            const temp1 = nodd[0][i] * cos(phased) - nodd[1][i] * sin(phased);
            const temp2 = nodd[1][i] * cos(phased) + nodd[0][i] * sin(phased);

            a[i] = neven[0][i] + temp1;
            b[i] = neven[1][i] + temp2;
            a[i + Math.floor(N / 2)] = neven[0][i] - temp1;
            b[i + Math.floor(N / 2)] = neven[1][i] - temp2;
        }
        return [a, b];
    }

    function fft(x) {
        const strength = [];
        const phase = [];
        const xArr = [...x];
        let N = xArr.length;
        let bLen = 2;
        while (N > bLen) {
            bLen *= 2;
        }
        for (let i = N; i < bLen; i++) {
            xArr.push(0);
        }

        const a = fftorganize(xArr);

        for (let i = 0; i < bLen; i++) {
            strength.push(Math.pow(a[0][i] * a[0][i] + a[1][i] * a[1][i], 0.5));
            phase.push(arctan(a[1][i], a[0][i]));
        }
        return { stren: strength, phase: phase };
    }

    // Inverse Fourier Transform — exact port of signals.py ift()
    function ift(mag, phase) {
        const signal = [];
        const length = mag.length;
        for (let j = 0; j < length; j++) {
            let x = 0;
            for (let i = 0; i < mag.length; i++) {
                x += mag[i] * cos(i * j * 2 * pi / length + phase[i]);
            }
            signal.push(x / length);
        }
        return signal;
    }

    // Standard deviation — port of trig.py sd()
    function sd(arr) {
        let mean = 0;
        for (let i = 0; i < arr.length; i++) mean += arr[i];
        mean /= arr.length;
        let dev = 0;
        for (let i = 0; i < arr.length; i++) dev += (arr[i] - mean) * (arr[i] - mean);
        dev /= arr.length;
        return Math.pow(dev, 0.5);
    }

    // Spectral Denoiser — exact port of denoising.py spectral()
    function denoiseSpectral(x) {
        const N = x.length;
        const result = fft(x);
        const mag = [...result.stren];
        const phase = [...result.phase];

        // find mean magnitude
        let mean = 0;
        for (let i = 0; i < mag.length; i++) mean += mag[i];
        mean /= mag.length;

        // initial threshold
        let thresh = mean * 7;

        // find noise mean and sd below threshold
        const noiseVals = [];
        for (let i = 0; i < mag.length; i++) {
            if (mag[i] <= thresh) noiseVals.push(mag[i]);
        }
        let noisesd = sd(noiseVals);
        let noisemean = 0;
        for (let i = 0; i < noiseVals.length; i++) noisemean += noiseVals[i];
        noisemean /= noiseVals.length;
        thresh = noisemean + 3 * noisesd;

        // iterative threshold refinement (5 iterations)
        const iterations = 5;
        for (let j = 0; j < iterations; j++) {
            thresh = mean * 7;
            mean = 0;
            let count = 0;
            for (let i = 0; i < mag.length; i++) {
                if (mag[i] < thresh) {
                    mean += mag[i];
                    count += 1;
                }
            }
            if (count !== 0) mean /= count;
        }

        // subtract noise floor from surviving bins
        for (let i = 0; i < mag.length; i++) {
            if (mag[i] > mean) {
                mag[i] -= mean;
            } else {
                mag[i] = 0;
            }
        }

        return { signal: ift(mag, phase).slice(0, N), filteredMag: mag };
    }

    // Confidence Denoiser — exact port of denoising.py confidence()
    function denoiseConfidence(x) {
        const N = x.length;
        const result = fft(x);
        const mag = [...result.stren];
        const phase = [...result.phase];
        const eConst = 2.718281828459045;

        // generous initial threshold
        let mean = 0;
        for (let i = 0; i < mag.length; i++) mean += mag[i];
        mean /= mag.length;
        let sdVal = sd(mag);
        let thresh = mean + 5 * sdVal;

        // noise stats below threshold
        let noiseVals = [];
        for (let i = 0; i < mag.length; i++) {
            if (mag[i] <= thresh) noiseVals.push(mag[i]);
        }
        let noisesd = sd(noiseVals);
        let noisemean = 0;
        for (let i = 0; i < noiseVals.length; i++) noisemean += noiseVals[i];
        noisemean /= noiseVals.length;

        // iterative refinement
        const iterations = Math.max(2, Math.round(2 * noisemean / noisesd));
        for (let j = 0; j < iterations; j++) {
            noisemean = 0;
            let count = 0;
            for (let i = 0; i < mag.length; i++) {
                if (mag[i] <= thresh) { noisemean += mag[i]; count += 1; }
            }
            noisemean /= count;
            noisesd = 0;
            count = 0;
            for (let i = 0; i < mag.length; i++) {
                if (mag[i] <= thresh) { noisesd += (mag[i] - noisemean) * (mag[i] - noisemean); count += 1; }
            }
            noisesd = Math.pow(noisesd / count, 0.5);
            thresh = noisemean + 2 * noisesd;
        }

        // logistic curve: multiply by confidence
        for (let i = 0; i < mag.length; i++) {
            const factor = (thresh - mag[i]) / noisesd;
            mag[i] *= 1 / (1 + Math.pow(eConst, factor));
        }

        return { signal: ift(mag, phase).slice(0, N), filteredMag: mag };
    }

    // Sort Denoiser — exact port of denoising.py sort()
    function denoiseSort(x) {
        const N = x.length;
        const result = fft(x);
        const mag = [...result.stren];
        const phase = [...result.phase];
        const originalmag = [...mag];

        // sort descending
        const sorted = [...mag].sort((a, b) => b - a);

        // find differences
        const differences = [];
        for (let i = 1; i < sorted.length; i++) {
            differences.push(sorted[i - 1] - sorted[i]);
        }

        let remove = 1;
        const sdVal = sd(sorted);
        let diff = 2 * sdVal;

        // find last large drop-off
        for (let i = 0; i < differences.length; i++) {
            if (differences[i] > diff) remove = i + 1;
        }

        if (remove === 1) {
            diff = 0;
            for (let i = 0; i < differences.length; i++) {
                if (differences[i] > diff) { diff = differences[i]; remove = i; }
            }
        }

        // zero everything after drop-off
        for (let i = remove; i < sorted.length; i++) sorted[i] = 0;

        // unsort: zero original magnitudes that were removed
        for (let i = 0; i < originalmag.length; i++) {
            if (sorted.indexOf(originalmag[i]) === -1) originalmag[i] = 0;
        }

        return { signal: ift(originalmag, phase).slice(0, N), filteredMag: originalmag };
    }

    // Wrapper that selects denoiser by name
    function denoise(x, method) {
        if (method === 'confidence') return denoiseConfidence(x);
        if (method === 'sort') return denoiseSort(x);
        return denoiseSpectral(x);
    }

    // =============================================================
    //  Shared: generate the mathematical formula for current signal
    // =============================================================
    function buildFormula(entries) {
        const terms = [];
        entries.forEach(entry => {
            const type = entry.querySelector('.wave-type').value;
            const freq = parseInt(entry.querySelector('.wave-freq').value);
            const amp = (parseInt(entry.querySelector('.wave-amp').value) / 100).toFixed(2);
            if (parseFloat(amp) === 0) return;
            const fn = type === 'cosine' ? 'cos' : type === 'sine' ? 'sin' : type;
            terms.push(amp + '\u00B7' + fn + '(2\u03C0\u00B7' + freq + 't)');
        });
        return terms.length ? 'x(t) = ' + terms.join(' + ') : 'x(t) = 0';
    }

    // =============================================================
    //  Shared: signal builder from wave entries
    // =============================================================
    function buildSignalFromEntries(entries, N) {
        const composite = new Array(N).fill(0);
        entries.forEach(entry => {
            const type = entry.querySelector('.wave-type').value;
            const freq = parseInt(entry.querySelector('.wave-freq').value);
            const amp = parseInt(entry.querySelector('.wave-amp').value) / 100;

            for (let i = 0; i < N; i++) {
                switch (type) {
                    case 'sine':
                        composite[i] += sine(i, freq, N, 0, amp);
                        break;
                    case 'cosine':
                        composite[i] += cosine(i, freq, N, 0, amp);
                        break;
                    case 'square':
                        composite[i] += square(i, freq, N, 0, amp);
                        break;
                    case 'sawtooth':
                        composite[i] += saw(i, freq, N, 0, amp);
                        break;
                    case 'triangle':
                        composite[i] += amp * (2 * Math.abs(2 * ((freq * i / N) % 1) - 1) - 1);
                        break;
                }
            }
        });
        return composite;
    }

    // =============================================================
    //  Shared: size a canvas to its CSS box at device resolution
    //  Setting canvas.width resets the transform, so the scale has to come
    //  after it. Four draw routines had this inline; they are the reason it
    //  is a function now.
    // =============================================================
    function fitCanvas(canvas, ctx) {
        const dpr = window.devicePixelRatio || 1;
        canvas.width = canvas.clientWidth * dpr;
        canvas.height = canvas.clientHeight * dpr;
        ctx = ctx || canvas.getContext('2d');
        ctx.scale(dpr, dpr);
        return { ctx: ctx, w: canvas.clientWidth, h: canvas.clientHeight };
    }

    // =============================================================
    //  Shared: draw waveform on canvas
    // =============================================================
    function drawWave(canvas, signal, color, showDots) {
        const fit = fitCanvas(canvas);
        const ctx = fit.ctx, w = fit.w, h = fit.h;
        const N = signal.length;

        ctx.clearRect(0, 0, w, h);

        // Grid
        ctx.strokeStyle = INK.a(0.06);
        ctx.lineWidth = 1;
        for (let x = 0; x < w; x += 30) {
            ctx.beginPath(); ctx.moveTo(x, 0); ctx.lineTo(x, h); ctx.stroke();
        }
        ctx.strokeStyle = INK.f(0.15);
        ctx.beginPath(); ctx.moveTo(0, h / 2); ctx.lineTo(w, h / 2); ctx.stroke();

        const maxAmp = Math.max(...signal.map(Math.abs), 0.01);
        ctx.strokeStyle = color;
        ctx.lineWidth = showDots ? 2 : 1.5;
        ctx.beginPath();
        for (let i = 0; i < N; i++) {
            const x = (i / N) * w;
            const y = h / 2 - (signal[i] / maxAmp) * (h * 0.4);
            if (i === 0) ctx.moveTo(x, y); else ctx.lineTo(x, y);
        }
        ctx.stroke();

        // Sample dots
        if (showDots) {
            ctx.fillStyle = color.replace(')', ', 0.5)').replace('rgb', 'rgba');
            const step = Math.max(1, Math.floor(N / 64));
            for (let i = 0; i < N; i += step) {
                const x = (i / N) * w;
                const y = h / 2 - (signal[i] / maxAmp) * (h * 0.4);
                ctx.beginPath();
                ctx.arc(x, y, 2, 0, 2 * pi);
                ctx.fill();
            }
        }
    }

    // =============================================================
    //  1. OSCILLOSCOPE HERO ANIMATION
    // =============================================================
    /* The hero oscilloscope was removed when this page moved onto the shared
       design system; every project header is text-only now. */

    // =============================================================
    //  WAVEFORM PICKERS
    //  A select-only combobox built over the <select> already in each row.
    //  The select stays in the DOM as the value holder: everything below
    //  still reads .value off it. This builds the button and the menu, and
    //  both draw the waveform as a glyph.
    //  Add harmonic and Reset rebuild rows, so an observer picks up any new
    //  pickers and the rig handlers do not have to know about this at all.
    // =============================================================
    (function wavePickers() {
        let open = null;
        let uid = 0;

        function opts(pick) {
            return Array.prototype.slice.call(pick._menu.children);
        }

        function sync(pick) {
            const select = pick._select;
            const value = select.value;
            const chosen = select.options[select.selectedIndex];
            pick.dataset.wave = value;
            pick._glyph.dataset.wave = value;
            pick._name.textContent = chosen ? chosen.textContent : value;
            opts(pick).forEach((li) => {
                li.setAttribute('aria-selected', li.dataset.value === value ? 'true' : 'false');
            });
        }

        function place(pick) {
            const r = pick._btn.getBoundingClientRect();
            const menu = pick._menu;
            menu.style.width = r.width + 'px';
            menu.style.left = (r.left + window.scrollX) + 'px';
            // Drop down, unless the row sits low enough that the menu would
            // run off the bottom of the window.
            const h = menu.offsetHeight;
            const below = r.bottom + 4 + h <= window.innerHeight;
            menu.style.top = (below ? r.bottom + 4 : r.top - h - 4) + window.scrollY + 'px';
        }

        function setActive(pick, i) {
            const list = opts(pick);
            i = Math.max(0, Math.min(list.length - 1, i));
            list.forEach((li, k) => {
                if (k === i) li.dataset.active = '';
                else delete li.dataset.active;
            });
            pick._active = i;
            pick._btn.setAttribute('aria-activedescendant', list[i].id);
        }

        function openMenu(pick) {
            if (open && open !== pick) closeMenu(open);
            open = pick;
            document.body.appendChild(pick._menu);
            pick._menu.hidden = false;
            pick._btn.setAttribute('aria-expanded', 'true');
            place(pick);
            setActive(pick, pick._select.selectedIndex);
        }

        function closeMenu(pick, refocus) {
            pick._menu.hidden = true;
            if (pick._menu.parentNode) pick._menu.parentNode.removeChild(pick._menu);
            pick._btn.setAttribute('aria-expanded', 'false');
            pick._btn.removeAttribute('aria-activedescendant');
            if (open === pick) open = null;
            if (refocus) pick._btn.focus();
        }

        function choose(pick, value) {
            const select = pick._select;
            if (select.value !== value) {
                select.value = value;
                // The rigs listen for change on the row container.
                select.dispatchEvent(new Event('change', { bubbles: true }));
            }
            sync(pick);
        }

        function enhance(pick) {
            const select = pick.querySelector('.wave-type');
            if (!select || pick.dataset.enhanced !== undefined) return;

            const id = 'wave-menu-' + (++uid);
            const label = select.getAttribute('aria-label') || 'Waveform type';
            select.tabIndex = -1;
            select.setAttribute('aria-hidden', 'true');

            const btn = document.createElement('button');
            btn.type = 'button';
            btn.className = 'wave-pick__btn';
            btn.setAttribute('role', 'combobox');
            btn.setAttribute('aria-haspopup', 'listbox');
            btn.setAttribute('aria-expanded', 'false');
            btn.setAttribute('aria-controls', id);
            btn.setAttribute('aria-label', label);

            const glyph = document.createElement('span');
            glyph.className = 'wave-glyph';
            const name = document.createElement('span');
            name.className = 'wave-pick__name';
            const chev = document.createElement('span');
            chev.className = 'wave-pick__chev';
            btn.append(glyph, name, chev);

            const menu = document.createElement('ul');
            menu.className = 'wave-menu';
            menu.id = id;
            menu.hidden = true;
            menu.setAttribute('role', 'listbox');
            menu.setAttribute('aria-label', label);
            Array.prototype.forEach.call(select.options, (opt, i) => {
                const li = document.createElement('li');
                li.className = 'wave-menu__opt';
                li.id = id + '-' + i;
                li.setAttribute('role', 'option');
                li.dataset.value = opt.value;
                const g = document.createElement('span');
                g.className = 'wave-glyph';
                g.dataset.wave = opt.value;
                const t = document.createElement('span');
                t.textContent = opt.textContent;
                li.append(g, t);
                menu.appendChild(li);
            });

            pick._select = select;
            pick._btn = btn;
            pick._menu = menu;
            pick._glyph = glyph;
            pick._name = name;
            pick._active = select.selectedIndex;

            btn.addEventListener('click', () => {
                if (menu.hidden) openMenu(pick);
                else closeMenu(pick, true);
            });

            btn.addEventListener('keydown', (e) => {
                const isOpen = !menu.hidden;
                switch (e.key) {
                    case 'ArrowDown':
                        e.preventDefault();
                        isOpen ? setActive(pick, pick._active + 1) : openMenu(pick);
                        break;
                    case 'ArrowUp':
                        e.preventDefault();
                        isOpen ? setActive(pick, pick._active - 1) : openMenu(pick);
                        break;
                    case 'Home':
                        if (isOpen) { e.preventDefault(); setActive(pick, 0); }
                        break;
                    case 'End':
                        if (isOpen) { e.preventDefault(); setActive(pick, menu.children.length - 1); }
                        break;
                    case 'Enter':
                    case ' ':
                        e.preventDefault();
                        if (isOpen) {
                            choose(pick, menu.children[pick._active].dataset.value);
                            closeMenu(pick, true);
                        } else {
                            openMenu(pick);
                        }
                        break;
                    case 'Escape':
                        if (isOpen) { e.preventDefault(); closeMenu(pick, true); }
                        break;
                    case 'Tab':
                        if (isOpen) closeMenu(pick);
                        break;
                }
            });

            menu.addEventListener('click', (e) => {
                const li = e.target.closest('.wave-menu__opt');
                if (!li) return;
                choose(pick, li.dataset.value);
                closeMenu(pick, true);
            });

            menu.addEventListener('mousemove', (e) => {
                const li = e.target.closest('.wave-menu__opt');
                if (li) setActive(pick, opts(pick).indexOf(li));
            });

            pick.appendChild(btn);
            pick.dataset.enhanced = '';
            sync(pick);
        }

        function enhanceAll(root) {
            (root || document).querySelectorAll('.wave-pick').forEach(enhance);
        }

        enhanceAll();

        ['wave-rows', 'denoise-wave-rows'].forEach((id) => {
            const host = document.getElementById(id);
            if (!host) return;
            new MutationObserver(() => {
                enhanceAll(host);
                // A row can be removed while its menu is open.
                if (open && !document.contains(open)) closeMenu(open);
            }).observe(host, { childList: true, subtree: true });
        });

        // Keep the button honest if anything sets the select directly.
        document.addEventListener('change', (e) => {
            const pick = e.target.closest && e.target.closest('.wave-pick');
            if (pick && pick._select) sync(pick);
        });

        document.addEventListener('pointerdown', (e) => {
            if (!open) return;
            if (open.contains(e.target) || open._menu.contains(e.target)) return;
            closeMenu(open);
        });

        window.addEventListener('resize', () => {
            if (open) closeMenu(open);
        });
    })();

    // =============================================================
    //  2. INTERACTIVE DFT CALCULATOR
    // =============================================================
    const timeCanvas = document.getElementById('time-canvas');
    const freqCanvas = document.getElementById('freq-canvas');

    if (timeCanvas && freqCanvas) {
        const tctx = timeCanvas.getContext('2d');
        const fctx = freqCanvas.getContext('2d');
        const N = 128;
        let noiseLevel = 0;

        function buildSignal() {
            const entries = document.querySelectorAll('#wave-rows .wave-entry');
            const composite = buildSignalFromEntries(entries, N);
            if (noiseLevel > 0) {
                const noisySignal = noiseGenerator(composite, noiseLevel);
                for (let i = 0; i < N; i++) {
                    composite[i] = noisySignal[i];
                }
            }
            return composite;
        }

        function drawTimeDomain(signal) {
            drawWave(timeCanvas, signal, INK.accent, true);
            const ctx = timeCanvas.getContext('2d');
            const w = timeCanvas.clientWidth;
            const h = timeCanvas.clientHeight;
            ctx.font = '10px "Space Mono", monospace';
            ctx.fillStyle = INK.f(0.3);
            ctx.fillText('n \u2192', w - 30, h / 2 + 15);
            ctx.fillText('x[n]', 5, 15);
        }

        function drawFreqDomain(stren) {
            const fit = fitCanvas(freqCanvas, fctx);
            const w = fit.w, h = fit.h;

            fctx.clearRect(0, 0, w, h);

            fctx.strokeStyle = INK.a(0.06);
            fctx.lineWidth = 1;
            for (let x = 0; x < w; x += 30) {
                fctx.beginPath(); fctx.moveTo(x, 0); fctx.lineTo(x, h); fctx.stroke();
            }
            fctx.strokeStyle = INK.f(0.15);
            fctx.beginPath(); fctx.moveTo(0, h - 30); fctx.lineTo(w, h - 30); fctx.stroke();

            const halfN = Math.floor(N / 2);
            const maxMag = Math.max(...stren.slice(0, halfN), 0.01);
            const barWidth = (w - 10) / halfN;

            for (let k = 0; k < halfN; k++) {
                const barH = (stren[k] / maxMag) * (h - 50);
                const x = 5 + k * barWidth;
                const y = h - 30 - barH;

                const grad = fctx.createLinearGradient(x, y, x, h - 30);
                grad.addColorStop(0, INK.accent);
                grad.addColorStop(1, INK.a(0.2));
                fctx.fillStyle = grad;
                fctx.fillRect(x, y, barWidth - 1, barH);

                if (stren[k] / maxMag > 0.15) {
                    fctx.fillRect(x, y, barWidth - 1, 3);

                    if (stren[k] / maxMag > 0.35) {
                        fctx.font = '9px "Space Mono", monospace';
                        fctx.fillStyle = INK.faint;
                        fctx.fillText(`${k} Hz`, x - 2, y - 6);
                    }
                }
            }

            fctx.font = '10px "Space Mono", monospace';
            fctx.fillStyle = INK.f(0.3);
            fctx.fillText('k (Hz) \u2192', w - 60, h - 12);
            fctx.fillText('|X[k]|', 5, 15);
        }

        function updateDFT() {
            const signal = buildSignal();
            const { stren } = fft(signal);
            drawTimeDomain(signal);
            drawFreqDomain(stren);

            // Update formula display
            const formulaEl = document.getElementById('signal-formula');
            if (formulaEl) {
                const entries = document.querySelectorAll('#wave-rows .wave-entry');
                let formula = buildFormula(entries);
                if (noiseLevel > 0) formula += ' + noise';
                formulaEl.textContent = formula;
            }
        }

        // Event delegation for wave controls
        document.getElementById('wave-rows').addEventListener('input', (e) => {
            if (e.target.classList.contains('wave-freq')) {
                e.target.closest('.wave-entry').querySelector('.wave-freq-val').textContent = e.target.value;
            }
            if (e.target.classList.contains('wave-amp')) {
                e.target.closest('.wave-entry').querySelector('.wave-amp-val').textContent = (parseInt(e.target.value) / 100).toFixed(2);
            }
            updateDFT();
        });
        document.getElementById('wave-rows').addEventListener('change', updateDFT);

        // Add harmonic
        let waveIndex = 1;
        document.getElementById('add-wave').addEventListener('click', () => {
            const row = document.getElementById('wave-rows');
            const entry = document.createElement('div');
            entry.className = 'wave-entry';
            entry.dataset.index = waveIndex++;
            const nextFreq = 5 * (waveIndex);
            entry.innerHTML = `
        <div class="wave-pick" data-wave="sine">
          <select class="wave-type" aria-label="Waveform ${waveIndex} type">
            <option value="sine">Sine</option>
            <option value="cosine">Cosine</option>
            <option value="square">Square</option>
            <option value="sawtooth">Sawtooth</option>
            <option value="triangle">Triangle</option>
          </select>
        </div>
        <div class="wave-param">
          <label>Freq (Hz)</label>
          <input type="range" class="wave-freq styled-slider" min="1" max="32" value="${Math.min(nextFreq, 32)}">
          <span class="wave-freq-val">${Math.min(nextFreq, 32)}</span>
        </div>
        <div class="wave-param">
          <label>Amp</label>
          <input type="range" class="wave-amp styled-slider" min="0" max="100" value="50">
          <span class="wave-amp-val">0.50</span>
        </div>
        <button class="wave-remove" title="Remove">\u2715</button>
      `;
            row.appendChild(entry);

            entry.querySelector('.wave-remove').addEventListener('click', () => {
                entry.remove();
                updateDFT();
            });

            updateDFT();
        });

        // Add noise
        document.getElementById('add-noise').addEventListener('click', () => {
            noiseLevel = noiseLevel > 0 ? 0 : 0.15;
            document.getElementById('add-noise').style.borderColor =
                noiseLevel > 0 ? INK.accent : INK.a(0.3);
            updateDFT();
        });

        // Reset
        document.getElementById('reset-waves').addEventListener('click', () => {
            const row = document.getElementById('wave-rows');
            row.innerHTML = `
        <div class="wave-entry" data-index="0">
          <div class="wave-pick" data-wave="sine">
            <select class="wave-type" aria-label="Waveform 1 type">
              <option value="sine">Sine</option>
              <option value="cosine">Cosine</option>
              <option value="square">Square</option>
              <option value="sawtooth">Sawtooth</option>
              <option value="triangle">Triangle</option>
            </select>
          </div>
          <div class="wave-param">
            <label>Freq (Hz)</label>
            <input type="range" class="wave-freq styled-slider" min="1" max="32" value="5">
            <span class="wave-freq-val">5</span>
          </div>
          <div class="wave-param">
            <label>Amp</label>
            <input type="range" class="wave-amp styled-slider" min="0" max="100" value="80">
            <span class="wave-amp-val">0.80</span>
          </div>
        </div>
      `;
            noiseLevel = 0;
            waveIndex = 1;
            updateDFT();
        });

        // Initial render
        setTimeout(updateDFT, 300);
        window.addEventListener('resize', updateDFT);
    }

    // =============================================================
    //  3. INTERACTIVE SPECTRAL DENOISER
    //  Original + Noisy update in real-time on any control change.
    //  Denoise button runs all 3 algorithms into the comparison grid.
    // =============================================================
    const denoiseOriginal = document.getElementById('denoise-original');
    const denoiseNoisy = document.getElementById('denoise-noisy');

    if (denoiseOriginal && denoiseNoisy) {
        const DN = 200;
        let lastClean = null;
        let lastNoisy = null;

        function getDenoiseCleanSignal() {
            const entries = document.querySelectorAll('#denoise-wave-rows .wave-entry');
            return buildSignalFromEntries(entries, DN);
        }

        function updateDenoisePreview() {
            const clean = getDenoiseCleanSignal();
            const noiseLvl = parseInt(document.getElementById('denoise-noise-level').value) / 100;
            const noisy = noiseGenerator(clean, noiseLvl);

            lastClean = clean;
            lastNoisy = noisy;

            drawWave(denoiseOriginal, clean, INK.accent, false);
            drawWave(denoiseNoisy, noisy, INK.accent, false);

            // Update formula display
            const formulaEl = document.getElementById('denoise-formula');
            if (formulaEl) {
                const entries = document.querySelectorAll('#denoise-wave-rows .wave-entry');
                formulaEl.textContent = buildFormula(entries) + ' + noise(' + noiseLvl.toFixed(2) + ')';
            }
        }

        // Compute R² correlation
        function computeR2(original, denoised, n) {
            let sumA = 0, sumB = 0;
            for (let i = 0; i < n; i++) { sumA += original[i]; sumB += denoised[i]; }
            const mA = sumA / n, mB = sumB / n;
            let num = 0, dA = 0, dB = 0;
            for (let i = 0; i < n; i++) {
                const a = original[i] - mA, b = denoised[i] - mB;
                num += a * b; dA += a * a; dB += b * b;
            }
            const r = (dA > 0 && dB > 0) ? num / Math.pow(dA * dB, 0.5) : 0;
            return r * r;
        }

        // Channel colors — oscilloscope style
        const chColors = {
            spectral:   INK.s1,
            confidence: INK.s2,
            sort:       INK.s3
        };

        // Draw a single algorithm result with the original signal as a visible ghost
        function drawCompareCard(canvas, original, denoised, color) {
            const fit = fitCanvas(canvas);
            const ctx = fit.ctx, w = fit.w, h = fit.h;
            const N = denoised.length;

            ctx.clearRect(0, 0, w, h);

            // Grid
            ctx.strokeStyle = INK.a(0.06);
            ctx.lineWidth = 1;
            for (let x = 0; x < w; x += 30) {
                ctx.beginPath(); ctx.moveTo(x, 0); ctx.lineTo(x, h); ctx.stroke();
            }
            ctx.strokeStyle = INK.f(0.12);
            ctx.beginPath(); ctx.moveTo(0, h / 2); ctx.lineTo(w, h / 2); ctx.stroke();

            const maxAmp = Math.max(
                ...original.map(Math.abs),
                ...denoised.map(Math.abs),
                0.01
            );

            // Original — dashed ghost (warm tone, more visible)
            ctx.strokeStyle = INK.f(0.18);
            ctx.lineWidth = 1.2;
            ctx.setLineDash([4, 3]);
            ctx.beginPath();
            for (let i = 0; i < N; i++) {
                const x = (i / N) * w;
                const y = h / 2 - (original[i] / maxAmp) * (h * 0.4);
                if (i === 0) ctx.moveTo(x, y); else ctx.lineTo(x, y);
            }
            ctx.stroke();
            ctx.setLineDash([]);

            // Denoised — channel color
            ctx.strokeStyle = color;
            ctx.lineWidth = 1.5;
            ctx.beginPath();
            for (let i = 0; i < N; i++) {
                const x = (i / N) * w;
                const y = h / 2 - (denoised[i] / maxAmp) * (h * 0.4);
                if (i === 0) ctx.moveTo(x, y); else ctx.lineTo(x, y);
            }
            ctx.stroke();
        }

        // Draw filter retention — shows what % of each frequency bin was kept
        function drawSpectrum(canvas, noisyMag, denoisedMag, color) {
            const fit = fitCanvas(canvas);
            const ctx = fit.ctx, w = fit.w, h = fit.h;
            const halfN = Math.floor(noisyMag.length / 2);

            ctx.clearRect(0, 0, w, h);

            // Compute retention ratio per bin
            const barW = w / halfN;
            let binsKept = 0;
            for (let k = 0; k < halfN; k++) {
                const ratio = noisyMag[k] > 0.5 ? Math.min(denoisedMag[k] / noisyMag[k], 1) : 0;
                const barH = ratio * (h - 2);
                const x = k * barW;

                if (ratio > 0.1) binsKept++;

                // Dim background for every bin (shows the frequency axis)
                ctx.fillStyle = INK.f(0.03);
                ctx.fillRect(x, 2, barW - 0.5, h - 2);

                if (barH < 0.5) continue;

                // Retention bar — opacity scales with retention
                ctx.globalAlpha = 0.25 + ratio * 0.65;
                ctx.fillStyle = color;
                ctx.fillRect(x, h - barH, barW - 0.5, barH);

                // Glow cap on strongly retained bins
                if (ratio > 0.5) {
                    ctx.globalAlpha = ratio;
                    ctx.fillRect(x, h - barH, barW - 0.5, 1.5);
                }
                ctx.globalAlpha = 1;
            }

            // Bin count annotation
            ctx.font = '8px "Space Mono", monospace';
            ctx.fillStyle = INK.f(0.3);
            ctx.textAlign = 'right';
            ctx.fillText(binsKept + '/' + halfN + ' bins', w - 4, 10);
            ctx.textAlign = 'left';
        }

        function runDenoiser() {
            if (!lastNoisy) updateDenoisePreview();

            const methods = ['spectral', 'confidence', 'sort'];
            const r2scores = {};

            // Get noisy spectrum once for all spectrum comparisons
            const noisyFFT = fft(lastNoisy);

            methods.forEach((m) => {
                const canvas = document.getElementById('compare-canvas-' + m);
                const specCanvas = document.getElementById('compare-spectrum-' + m);
                const badge = document.getElementById('compare-r2-' + m);
                if (canvas) {
                    const { signal, filteredMag } = denoise(lastNoisy, m);
                    drawCompareCard(canvas, lastClean, signal, chColors[m]);
                    const r2val = computeR2(lastClean, signal, DN);
                    r2scores[m] = r2val;
                    if (badge) badge.textContent = 'R\u00B2 = ' + r2val.toFixed(4);

                    // Draw filter retention — actual internal magnitudes, no roundtrip
                    if (specCanvas) {
                        drawSpectrum(specCanvas, noisyFFT.stren, filteredMag, chColors[m]);
                    }
                }
            });

            // Highlight the winner card with subtle emphasis
            let bestMethod = null, bestR2 = -1;
            for (const m in r2scores) {
                if (r2scores[m] > bestR2) { bestR2 = r2scores[m]; bestMethod = m; }
            }
            document.querySelectorAll('.compare-card').forEach(card => {
                const isWinner = card.dataset.algo === bestMethod;
                card.classList.toggle('compare-winner', isWinner);
            });
        }

        // Debounced auto-denoise — runs algorithms as user adjusts sliders
        let _denoiseTimer = null;
        function queueDenoise() {
            clearTimeout(_denoiseTimer);
            _denoiseTimer = setTimeout(runDenoiser, 280);
        }

        // Denoise wave builder controls
        const denoiseRows = document.getElementById('denoise-wave-rows');
        denoiseRows.addEventListener('input', (e) => {
            if (e.target.classList.contains('wave-freq')) {
                e.target.closest('.wave-entry').querySelector('.wave-freq-val').textContent = e.target.value;
            }
            if (e.target.classList.contains('wave-amp')) {
                e.target.closest('.wave-entry').querySelector('.wave-amp-val').textContent = (parseInt(e.target.value) / 100).toFixed(2);
            }
            updateDenoisePreview();
            queueDenoise();
        });
        denoiseRows.addEventListener('change', () => {
            updateDenoisePreview();
            queueDenoise();
        });

        // Noise level slider
        document.getElementById('denoise-noise-level').addEventListener('input', (e) => {
            document.getElementById('denoise-noise-val').textContent = (parseInt(e.target.value) / 100).toFixed(2);
            updateDenoisePreview();
            queueDenoise();
        });

        // Add harmonic
        let denoiseWaveIdx = 2;
        document.getElementById('denoise-add-wave').addEventListener('click', () => {
            const entry = document.createElement('div');
            entry.className = 'wave-entry denoise-wave';
            entry.dataset.index = denoiseWaveIdx++;
            const nextFreq = Math.min(3 + denoiseWaveIdx * 4, 30);
            entry.innerHTML = `
        <div class="wave-pick" data-wave="sine">
          <select class="wave-type" aria-label="Waveform ${denoiseWaveIdx} type">
            <option value="sine">Sine</option>
            <option value="cosine">Cosine</option>
            <option value="square">Square</option>
            <option value="sawtooth">Sawtooth</option>
            <option value="triangle">Triangle</option>
          </select>
        </div>
        <div class="wave-param">
          <label>Freq (Hz)</label>
          <input type="range" class="wave-freq styled-slider" min="1" max="30" value="${nextFreq}">
          <span class="wave-freq-val">${nextFreq}</span>
        </div>
        <div class="wave-param">
          <label>Amp</label>
          <input type="range" class="wave-amp styled-slider" min="0" max="100" value="50">
          <span class="wave-amp-val">0.50</span>
        </div>
        <button class="wave-remove" title="Remove">\u2715</button>
      `;
            denoiseRows.appendChild(entry);

            entry.querySelector('.wave-remove').addEventListener('click', () => {
                entry.remove();
                updateDenoisePreview();
                queueDenoise();
            });

            updateDenoisePreview();
            queueDenoise();
        });

        // Reset
        document.getElementById('denoise-reset').addEventListener('click', () => {
            denoiseRows.innerHTML = `
        <div class="wave-entry denoise-wave" data-index="0">
          <div class="wave-pick" data-wave="sine">
            <select class="wave-type" aria-label="Waveform 1 type">
              <option value="sine">Sine</option>
              <option value="cosine">Cosine</option>
              <option value="square">Square</option>
              <option value="sawtooth">Sawtooth</option>
              <option value="triangle">Triangle</option>
            </select>
          </div>
          <div class="wave-param">
            <label>Freq (Hz)</label>
            <input type="range" class="wave-freq styled-slider" min="1" max="30" value="3">
            <span class="wave-freq-val">3</span>
          </div>
          <div class="wave-param">
            <label>Amp</label>
            <input type="range" class="wave-amp styled-slider" min="0" max="100" value="80">
            <span class="wave-amp-val">0.80</span>
          </div>
        </div>
        <div class="wave-entry denoise-wave" data-index="1">
          <div class="wave-pick" data-wave="cosine">
            <select class="wave-type" aria-label="Waveform 2 type">
              <option value="sine">Sine</option>
              <option value="cosine" selected>Cosine</option>
              <option value="square">Square</option>
              <option value="sawtooth">Sawtooth</option>
              <option value="triangle">Triangle</option>
            </select>
          </div>
          <div class="wave-param">
            <label>Freq (Hz)</label>
            <input type="range" class="wave-freq styled-slider" min="1" max="30" value="7">
            <span class="wave-freq-val">7</span>
          </div>
          <div class="wave-param">
            <label>Amp</label>
            <input type="range" class="wave-amp styled-slider" min="0" max="100" value="60">
            <span class="wave-amp-val">0.60</span>
          </div>
        </div>
      `;
            denoiseWaveIdx = 2;
            updateDenoisePreview();
            queueDenoise();
        });

        // Initial render — auto-run denoiser so comparison cards aren't empty
        setTimeout(() => {
            updateDenoisePreview();
            runDenoiser();
        }, 400);
        window.addEventListener('resize', updateDenoisePreview);
    }

    // =============================================================
    //  4. SOURCE
    //  The function cards carry data-code and point at the real files
    //  in the DSP repo, so the shared viewer in assets/site.js opens
    //  them. This page no longer keeps its own copy of the source,
    //  which is why it can no longer disagree with it.
    // =============================================================

})();
