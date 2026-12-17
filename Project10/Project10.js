/* Project 10 — DSP interactive demos (uses JLCanvas and JLDSP). */
(function () {
    'use strict';

    const INK = window.JLCanvas.ink();
    const { fitCanvas } = window.JLCanvas;
    const { pi, sine, cosine, square, saw, noiseGenerator, fft, denoise } = window.JLDSP;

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
    //  Shared: draw waveform on canvas
    // =============================================================
    function drawWave(canvas, signal, color, showDots, opts) {
        const fit = fitCanvas(canvas);
        const ctx = fit.ctx, w = fit.w, h = fit.h;
        const N = signal.length;
        const padTop = (opts && opts.padTop) || 0;
        const padBottom = (opts && opts.padBottom) || 0;
        const plotH = h - padTop - padBottom;
        const midY = padTop + plotH / 2;

        ctx.clearRect(0, 0, w, h);

        // Grid
        ctx.strokeStyle = INK.a(0.06);
        ctx.lineWidth = 1;
        for (let x = 0; x < w; x += 30) {
            ctx.beginPath(); ctx.moveTo(x, 0); ctx.lineTo(x, h); ctx.stroke();
        }
        ctx.strokeStyle = INK.f(0.15);
        ctx.beginPath(); ctx.moveTo(0, midY); ctx.lineTo(w, midY); ctx.stroke();

        const maxAmp = Math.max(...signal.map(Math.abs), 0.01);
        ctx.strokeStyle = color;
        ctx.lineWidth = showDots ? 2 : 1.5;
        ctx.beginPath();
        for (let i = 0; i < N; i++) {
            const x = (i / N) * w;
            const y = midY - (signal[i] / maxAmp) * (plotH * 0.42);
            if (i === 0) ctx.moveTo(x, y); else ctx.lineTo(x, y);
        }
        ctx.stroke();

        // Sample dots
        if (showDots) {
            ctx.fillStyle = color.replace(')', ', 0.5)').replace('rgb', 'rgba');
            const step = Math.max(1, Math.floor(N / 64));
            for (let i = 0; i < N; i += step) {
                const x = (i / N) * w;
                const y = midY - (signal[i] / maxAmp) * (plotH * 0.42);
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
            drawWave(timeCanvas, signal, INK.accent, true, { padTop: 22, padBottom: 20 });
            const ctx = timeCanvas.getContext('2d');
            const w = timeCanvas.clientWidth;
            const h = timeCanvas.clientHeight;
            ctx.font = '10px "JetBrains Mono", ui-monospace, monospace';
            ctx.fillStyle = INK.f(0.42);
            ctx.textAlign = 'left';
            ctx.fillText('x[n]', 8, 14);
            ctx.textAlign = 'right';
            ctx.fillText('n \u2192', w - 8, h - 6);
            ctx.textAlign = 'left';
        }

        function drawFreqDomain(stren) {
            const fit = fitCanvas(freqCanvas, fctx);
            const w = fit.w, h = fit.h;
            const topPad = 34;
            const bottomPad = 26;
            const leftPad = 12;
            const rightPad = 12;
            const baseY = h - bottomPad;
            const maxBarH = Math.max(10, baseY - topPad);

            fctx.clearRect(0, 0, w, h);

            fctx.strokeStyle = INK.a(0.06);
            fctx.lineWidth = 1;
            for (let x = 0; x < w; x += 30) {
                fctx.beginPath(); fctx.moveTo(x, 0); fctx.lineTo(x, h); fctx.stroke();
            }
            fctx.strokeStyle = INK.f(0.15);
            fctx.beginPath(); fctx.moveTo(0, baseY); fctx.lineTo(w, baseY); fctx.stroke();

            const halfN = Math.floor(N / 2);
            const maxMag = Math.max(...stren.slice(0, halfN), 0.01);
            const barWidth = (w - leftPad - rightPad) / halfN;

            for (let k = 0; k < halfN; k++) {
                const barH = (stren[k] / maxMag) * maxBarH;
                const x = leftPad + k * barWidth;
                const y = baseY - barH;

                const grad = fctx.createLinearGradient(x, y, x, baseY);
                grad.addColorStop(0, INK.accent);
                grad.addColorStop(1, INK.a(0.2));
                fctx.fillStyle = grad;
                fctx.fillRect(x, y, Math.max(1, barWidth - 1), barH);

                if (stren[k] / maxMag > 0.15) {
                    fctx.fillRect(x, y, Math.max(1, barWidth - 1), 3);

                    if (stren[k] / maxMag > 0.35) {
                        fctx.font = '9px "JetBrains Mono", ui-monospace, monospace';
                        fctx.fillStyle = INK.faint;
                        fctx.textAlign = 'center';
                        const labelX = Math.min(w - 22, Math.max(22, x + barWidth / 2));
                        fctx.fillText(`${k} Hz`, labelX, y - 6);
                    }
                }
            }

            fctx.font = '10px "JetBrains Mono", ui-monospace, monospace';
            fctx.fillStyle = INK.f(0.42);
            fctx.textAlign = 'left';
            fctx.fillText('|X[k]|', 8, 14);
            fctx.textAlign = 'right';
            fctx.fillText('k (Hz) \u2192', w - 8, h - 8);
            fctx.textAlign = 'left';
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

        // Squared Pearson correlation between the two waveforms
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
            ctx.font = '8px "JetBrains Mono", ui-monospace, monospace';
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
                    if (badge) badge.textContent = 'r\u00B2 = ' + r2val.toFixed(4);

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
