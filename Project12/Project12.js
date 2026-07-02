/* =============================================================
   Project 12 — Neural Denoiser
   PORTED DIRECTLY FROM Jack Lambert's Python neural network
   Source: github.com/TheBestJackLambert/Neural-Networks
     Train.py — 50-16-16-50 ReLU network, hand-written backprop
     Data.py  — training pairs built with the DSP repo's own
                Taylor-series trig, LCG noise, and radix-2 FFT
   The math mirrors the Python line by line. Two additions:
     1. a cache for the Taylor trig calls inside the FFT (same
        outputs, just not recomputed), and
     2. an optional input-scaling factor. Train.py trained on raw
        FFT magnitudes and its weights diverged to ~1e+86 (see
        weights.txt in the repo); dividing the spectra by a
        constant is the one change that lets the same network
        converge. The page lets you reproduce both outcomes.
   ============================================================= */
(function () {
  'use strict';

  /* =============================================================
     trig.py -> JavaScript (Taylor series, no Math.sin/cos)
     ============================================================= */
  var pi = 3.14159265359159;

  function fac(x) {
    var y = 1;
    for (var i = 1; i <= x; i++) y *= i;
    return y;
  }

  function wrap(a) {
    a = (a + pi) % (2 * pi) - pi;
    return a;
  }

  // The FFT asks for the same angles over and over; remember the answers.
  var cosCache = {};
  var sinCache = {};

  function cos(x) {
    x = wrap(x);
    var hit = cosCache[x];
    if (hit !== undefined) return hit;
    var y = 0;
    for (var i = 0; i < 25; i++) {
      y += (1 / fac(2 * i)) * Math.pow(x, 2 * i) * Math.pow(-1, i);
    }
    cosCache[x] = y;
    return y;
  }

  function sin(x) {
    x = wrap(x);
    var hit = sinCache[x];
    if (hit !== undefined) return hit;
    var y = 0;
    for (var i = 0; i < 25; i++) {
      y += (1 / fac(1 + 2 * i)) * Math.pow(x, 2 * i + 1) * Math.pow(-1, i);
    }
    sinCache[x] = y;
    return y;
  }

  function sd(arr) {
    var mean = 0;
    for (var i = 0; i < arr.length; i++) mean += arr[i];
    mean /= arr.length;
    var dev = 0;
    for (var j = 0; j < arr.length; j++) dev += (arr[j] - mean) * (arr[j] - mean);
    dev /= arr.length;
    return Math.pow(dev, 0.5);
  }

  // trig.py correlation(): 1 - residual/squaresum ("how well y predicts x")
  function correlation(x, y) {
    var meanx = 0;
    var N = x.length;
    var squaresum = 0;
    var residual = 0;
    for (var i = 0; i < N; i++) meanx += x[i];
    meanx /= N;
    for (var j = 0; j < N; j++) {
      squaresum += (x[j] - meanx) * (x[j] - meanx);
      residual += (x[j] - y[j]) * (x[j] - y[j]);
    }
    if (squaresum === 0) return 0;
    return 1 - residual / squaresum;
  }

  function sine(x, freq, N, phase, amp) {
    return sin(x * 2 * pi * freq / N + phase) * amp;
  }

  function cosine(x, freq, N, phase, amp) {
    return cos(x * 2 * pi * freq / N + phase) * amp;
  }

  /* =============================================================
     signals.py -> JavaScript: noise(), fft(), ift()
     ============================================================= */

  // signals.noise() with the caller-supplied LCG parameters Data.py uses
  function noiseGenerator(signal, loudness, seed, a, c, m) {
    if (m < 2) m = 2; // Data.py rolls random moduli; zero would divide the world
    var noiseArr = [seed];
    var noisy = [];
    for (var i = 1; i < signal.length; i++) {
      noiseArr.push((noiseArr[noiseArr.length - 1] * a + c) % m);
    }
    for (var j = 0; j < noiseArr.length; j++) noiseArr[j] -= m / 2;

    var nice = sd(signal);
    var mean = 0;
    for (var k = 0; k < noiseArr.length; k++) mean += Math.abs(noiseArr[k]);
    mean /= noiseArr.length;

    var factor = mean === 0 ? 0 : loudness * nice / mean;
    for (var l = 0; l < noiseArr.length; l++) noiseArr[l] *= factor;
    for (var n = 0; n < signal.length; n++) noisy.push(signal[n] + noiseArr[n]);
    return noisy;
  }

  function fftorganize(x) {
    var N = x.length;
    if (N === 1) return [[0], [x[0]]];
    var even = [];
    var odd = [];
    for (var i = 0; i < N; i++) {
      if (i % 2 === 0) even.push(x[i]);
      else odd.push(x[i]);
    }
    var neven = fftorganize(even);
    var nodd = fftorganize(odd);
    var a = new Array(N).fill(0);
    var b = new Array(N).fill(0);
    var half = Math.floor(N / 2);
    for (var k = 0; k < half; k++) {
      var phased = 2 * pi * k / N;
      var temp1 = nodd[0][k] * cos(phased) - nodd[1][k] * sin(phased);
      var temp2 = nodd[1][k] * cos(phased) + nodd[0][k] * sin(phased);
      a[k] = neven[0][k] + temp1;
      b[k] = neven[1][k] + temp2;
      a[k + half] = neven[0][k] - temp1;
      b[k + half] = neven[1][k] - temp2;
    }
    return [a, b];
  }

  // returns magnitude AND the raw real/imag pair so phases survive
  function fft(x) {
    var xArr = x.slice();
    var N = xArr.length;
    var bLen = 2;
    while (N > bLen) bLen *= 2;
    for (var i = N; i < bLen; i++) xArr.push(0);
    var parts = fftorganize(xArr);
    var stren = [];
    for (var k = 0; k < bLen; k++) {
      stren.push(Math.pow(parts[0][k] * parts[0][k] + parts[1][k] * parts[1][k], 0.5));
    }
    return { stren: stren, real: parts[0], imag: parts[1], size: bLen };
  }

  function ift(mag, phase) {
    var signal = [];
    var length = mag.length;
    for (var j = 0; j < length; j++) {
      var x = 0;
      for (var i = 0; i < length; i++) {
        x += mag[i] * cos(i * j * 2 * pi / length + phase[i]);
      }
      signal.push(x / length);
    }
    return signal;
  }

  /* =============================================================
     Data.py -> JavaScript: one training pair
     ============================================================= */

  var LENGTH = 100;      // samples per signal
  var HALF = 50;         // int(Length / 2) bins kept, as in Data.py
  var COMPLEXITY = 5;    // waves stacked per signal

  function randint(lo, hi) {
    return lo + Math.floor(Math.random() * (hi - lo + 1));
  }

  function makeSample(noiseLoudness) {
    var data = new Array(LENGTH).fill(0);
    for (var j = 0; j < COMPLEXITY; j++) {
      var graph = randint(0, 2); // 0 contributes nothing — faithful to Data.py
      var amplitude = Math.random() * 25;
      var frequency = Math.random() * 50;
      var phase = Math.random() * 25;
      if (graph === 0) continue;
      for (var k = 0; k < LENGTH; k++) {
        if (graph === 1) data[k] += sine(k, frequency, LENGTH, phase, amplitude);
        else data[k] += cosine(k, frequency, LENGTH, phase, amplitude);
      }
    }

    var loud = noiseLoudness !== undefined ? noiseLoudness : Math.random() * 10;
    var noisyTime = noiseGenerator(
      data, loud,
      randint(0, 100000), randint(0, 1000000), randint(0, 1000000), randint(0, 1000000)
    );

    var dirtyFft = fft(noisyTime);
    var cleanFft = fft(data);

    return {
      cleanTime: data,
      noisyTime: noisyTime,
      dirty: dirtyFft.stren.slice(0, HALF),
      clean: cleanFft.stren.slice(0, HALF),
      dirtyFft: dirtyFft,
      loudness: loud
    };
  }

  /* =============================================================
     Train.py -> JavaScript: the network itself
     layers = [input(50), layer1(16), layer3(16), output(50)]
     (layer2, 32 wide, is defined in Train.py but never wired in)
     ============================================================= */

  var SIZES = [50, 16, 16, 50];

  function makeNetwork() {
    var net = { weights: [], bias: [] };
    for (var i = 0; i < SIZES.length - 1; i++) {
      var weighty = [];
      for (var j = 0; j < SIZES[i + 1]; j++) {
        var weightier = [];
        for (var k = 0; k < SIZES[i]; k++) {
          weightier.push(Math.random() - 0.5);
        }
        weighty.push(weightier);
      }
      net.weights.push(weighty);
      net.bias.push(new Array(SIZES[i + 1]).fill(0));
    }
    net.samplesSeen = 0;
    return net;
  }

  function activate(value) {
    return value > 0 ? value : 0; // ReLU, as in Train.py
  }

  // test() — forward pass, returning every layer's activations
  function forward(net, input) {
    var layers = [input];
    for (var i = 0; i < net.weights.length; i++) {
      var next = [];
      for (var j = 0; j < net.weights[i].length; j++) {
        var sum = 0;
        var row = net.weights[i][j];
        var prev = layers[i];
        for (var k = 0; k < row.length; k++) sum += row[k] * prev[k];
        sum += net.bias[i][j];
        next.push(activate(sum));
      }
      layers.push(next);
    }
    return layers;
  }

  // train() inner loop — one minibatch of hand-written backprop
  function trainBatch(net, batch, learningrate, scale) {
    var gradient = net.weights.map(function (layer) {
      return layer.map(function (row) { return new Array(row.length).fill(0); });
    });
    var biased = net.bias.map(function (row) { return new Array(row.length).fill(0); });
    var group = batch.length;
    var L = SIZES.length;
    var loss = 0;

    for (var s = 0; s < group; s++) {
      var input = batch[s].dirty.map(function (v) { return v * scale; });
      var answer = batch[s].clean.map(function (v) { return v * scale; });

      var layers = forward(net, input);
      var guess = layers[L - 1];

      var blame = layers.map(function (layer) { return new Array(layer.length).fill(0); });

      // output blame: 2·(guess − answer), gated by the ReLU
      for (var j = 0; j < blame[L - 1].length; j++) {
        blame[L - 1][j] = layers[L - 1][j] === 0 ? 0 : 2 * (guess[j] - answer[j]);
        var diff = guess[j] - answer[j];
        loss += diff * diff;
      }

      // hidden blame, walked backwards exactly as in Train.py
      for (var b = 1; b < L - 1; b++) {
        var layerIndex = L - 1 - b;
        for (var k = 0; k < blame[layerIndex].length; k++) {
          blame[layerIndex][k] = 0;
          for (var l = 0; l < layers[layerIndex + 1].length; l++) {
            blame[layerIndex][k] += layers[layerIndex][k] === 0
              ? 0
              : net.weights[layerIndex][l][k] * blame[layerIndex + 1][l];
          }
        }
      }

      // gradient accumulation
      for (var gi = 0; gi < gradient.length; gi++) {
        for (var gj = 0; gj < gradient[gi].length; gj++) {
          var g = blame[gi + 1][gj];
          if (g === 0) continue;
          var prev = layers[gi];
          var row = gradient[gi][gj];
          for (var gk = 0; gk < row.length; gk++) row[gk] += g * prev[gk];
        }
      }
      for (var bi = 0; bi < biased.length; bi++) {
        for (var bj = 0; bj < biased[bi].length; bj++) {
          biased[bi][bj] += blame[bi + 1][bj];
        }
      }
    }

    // descent: weights -= gradient · lr / group
    for (var wi = 0; wi < net.weights.length; wi++) {
      for (var wj = 0; wj < net.weights[wi].length; wj++) {
        var wrow = net.weights[wi][wj];
        var grow = gradient[wi][wj];
        for (var wk = 0; wk < wrow.length; wk++) {
          wrow[wk] -= grow[wk] * learningrate / group;
        }
      }
    }
    for (var vi = 0; vi < net.bias.length; vi++) {
      for (var vj = 0; vj < net.bias[vi].length; vj++) {
        net.bias[vi][vj] -= biased[vi][vj] * learningrate / group;
      }
    }

    net.samplesSeen += group;
    return loss / (group * HALF);
  }

  function predict(net, dirty, scale) {
    var layers = forward(net, dirty.map(function (v) { return v * scale; }));
    return {
      layers: layers,
      output: layers[SIZES.length - 1].map(function (v) { return v / scale; })
    };
  }

  // rebuild a time-domain signal from the predicted half-spectrum,
  // borrowing phases from the noisy FFT (magnitudes are all the net knows)
  function reconstruct(prediction, dirtyFft) {
    var N = dirtyFft.size;
    var mag = new Array(N).fill(0);
    var phase = new Array(N).fill(0);
    for (var k = 0; k < N; k++) {
      phase[k] = Math.atan2(dirtyFft.imag[k], dirtyFft.real[k]);
    }
    for (var i = 0; i < HALF; i++) {
      var value = Math.max(0, prediction[i]);
      mag[i] = value;
      if (i > 0 && N - i > HALF) mag[N - i] = value; // real signals mirror their spectrum
    }
    return ift(mag, phase).slice(0, LENGTH);
  }

  var CORE = {
    pi: pi,
    sd: sd,
    correlation: correlation,
    sine: sine,
    cosine: cosine,
    noiseGenerator: noiseGenerator,
    fft: fft,
    ift: ift,
    makeSample: makeSample,
    makeNetwork: makeNetwork,
    forward: forward,
    trainBatch: trainBatch,
    predict: predict,
    reconstruct: reconstruct,
    SIZES: SIZES,
    HALF: HALF,
    LENGTH: LENGTH
  };

  /* Headless export so the trainer can be exercised without a browser. */
  if (typeof document === 'undefined') {
    globalThis.NN = CORE;
    return;
  }

  /* =============================================================
     DOM application
     ============================================================= */

  document.addEventListener('DOMContentLoaded', function () {
    var lossCanvas = document.getElementById('nn-loss');
    if (!lossCanvas) return;

    var netCanvas = document.getElementById('nn-network');
    var spectraCanvas = document.getElementById('nn-spectra');
    var timeCanvas = document.getElementById('nn-time');
    var heroCanvas = document.getElementById('nn-hero');

    var ACCENT = '#ff4d00';
    var CREAM = 'rgba(243, 239, 231, 0.8)';
    var GREEN = '#87d37c';
    var GOLD = '#f2c14e';
    var BLUE = '#5ec7d9';

    var SCALE_STABLE = 1 / 600;
    var POOL_TARGET = 360;
    var TEST_COUNT = 32;
    // Data.py rolls noise loudness from 0-10x; the live pool trains on 0-3x
    // so learning is visible in seconds. The fresh-sample slider still goes
    // to 10 so you can walk the network out past what it trained on.
    var POOL_LOUDNESS = 3;

    var state = {
      net: makeNetwork(),
      pool: [],
      testSet: [],
      training: false,
      diverged: false,
      raw: false,          // "reproduce Train.py" mode: no input scaling
      lr: 0.1,
      batchesPerFrame: 6,
      lossHistory: [],
      currentSample: null,
      currentPrediction: null,
      currentRecon: null,
      poolReady: false,
      pendingTrain: false,
      generating: false,
      batchesSinceEval: 0
    };
    window.__nnState = state; // inspection hook for tests and curious visitors

    var dom = {
      trainBtn: document.getElementById('nn-train'),
      resetBtn: document.getElementById('nn-reset'),
      freshBtn: document.getElementById('nn-fresh'),
      speed: document.getElementById('nn-speed'),
      speedLabel: document.getElementById('nn-speed-label'),
      lr: document.getElementById('nn-lr'),
      rawToggle: document.getElementById('nn-raw'),
      noise: document.getElementById('nn-noise'),
      noiseLabel: document.getElementById('nn-noise-label'),
      statusLine: document.getElementById('nn-status'),
      samples: document.getElementById('nn-samples'),
      lossNow: document.getElementById('nn-loss-now'),
      floorStat: document.getElementById('nn-floor'),
      spikeStat: document.getElementById('nn-spike'),
      divergeNote: document.getElementById('nn-diverge-note'),
      poolBar: document.getElementById('nn-pool-bar'),
      poolLabel: document.getElementById('nn-pool-label')
    };

    function scaleNow() {
      return state.raw ? 1 : SCALE_STABLE;
    }

    /* ---------- dataset pool (Data.py, chunked so the page stays alive) */

    function fillPool() {
      if (state.generating) return;
      state.generating = true;
      var step = function () {
        var chunk = 24;
        while (chunk-- > 0 && state.pool.length + state.testSet.length < POOL_TARGET + TEST_COUNT) {
          var sample = makeSample(Math.random() * POOL_LOUDNESS);
          if (state.testSet.length < TEST_COUNT) state.testSet.push(sample);
          else state.pool.push(sample);
        }
        var total = state.pool.length + state.testSet.length;
        var goal = POOL_TARGET + TEST_COUNT;
        if (dom.poolBar) dom.poolBar.style.width = Math.round(100 * total / goal) + '%';
        if (dom.poolLabel) {
          dom.poolLabel.textContent = total < goal
            ? 'generating training pairs — ' + total + ' / ' + goal
            : POOL_TARGET + ' training pairs + ' + TEST_COUNT + ' held-out test pairs';
        }
        if (total < goal) {
          setTimeout(step, 0);
        } else {
          state.poolReady = true;
          state.generating = false;
          if (!state.currentSample) freshSample();
          if (state.pendingTrain) {
            state.pendingTrain = false;
            setTraining(true);
          }
        }
      };
      setTimeout(step, 0);
    }

    /* ---------- training loop ---------------------------------- */

    function randomBatch(size) {
      var batch = [];
      for (var i = 0; i < size; i++) {
        batch.push(state.pool[Math.floor(Math.random() * state.pool.length)]);
      }
      return batch;
    }

    function setTraining(on) {
      if (on && !state.poolReady && !state.diverged) {
        // dataset still generating — queue the start instead of ignoring the click
        state.pendingTrain = true;
        if (dom.trainBtn) {
          dom.trainBtn.textContent = 'QUEUED…';
          dom.trainBtn.setAttribute('aria-pressed', 'true');
        }
        return;
      }
      state.training = on && state.poolReady && !state.diverged;
      if (!on) state.pendingTrain = false;
      if (dom.trainBtn) {
        dom.trainBtn.textContent = state.training ? 'PAUSE' : 'TRAIN';
        dom.trainBtn.setAttribute('aria-pressed', state.training ? 'true' : 'false');
      }
    }

    function resetNetwork() {
      state.net = makeNetwork();
      state.lossHistory = [];
      state.diverged = false;
      if (dom.divergeNote) dom.divergeNote.hidden = true;
      refreshTest();
    }

    // Raw-magnitude training fails one of two ways, and both shipped in the
    // repo's history: the weights explode out of floating-point range (that
    // is what weights.txt holds), or the first oversized step drives every
    // ReLU negative — activations hit exact zero, Train.py's backprop gates
    // zero activations to zero gradient, and the network freezes forever.
    var DIVERGE_NOTES = {
      explode: 'Diverged — the loss left the floating-point range and the ' +
        'weights are garbage now, which is precisely what the 1e+86 values ' +
        'in the repo’s weights.txt are. Untick raw mode and reset to recover.',
      dead: 'Frozen — the first oversized update drove every ReLU negative. ' +
        'All activations are exactly zero, and Train.py’s backprop gates zero ' +
        'activations to zero gradient, so no step can ever change anything ' +
        'again. The other classic raw-magnitude failure. Untick raw mode and ' +
        'reset to recover.'
    };

    function markDiverged(kind) {
      state.diverged = true;
      setTraining(false);
      if (dom.divergeNote) {
        dom.divergeNote.textContent = DIVERGE_NOTES[kind] || DIVERGE_NOTES.explode;
        dom.divergeNote.hidden = false;
      }
    }

    function weightsLeftFloatRange() {
      for (var i = 0; i < state.net.weights.length; i++) {
        var row = state.net.weights[i][0];
        for (var k = 0; k < row.length; k++) {
          if (!isFinite(row[k]) || Math.abs(row[k]) > 1e12) return true;
        }
      }
      return false;
    }

    function looksFrozen() {
      var history = state.lossHistory;
      if (history.length < 40) return false;
      var recent = history.slice(-40);
      var min = Infinity;
      var max = -Infinity;
      for (var i = 0; i < recent.length; i++) {
        if (recent[i] < min) min = recent[i];
        if (recent[i] > max) max = recent[i];
      }
      return min > 1e3 && max < min * 1.02;
    }

    /* ---------- evaluation -------------------------------------- */

    function refreshTest() {
      if (!state.currentSample) return;
      var sample = state.currentSample;
      var result = predict(state.net, sample.dirty, scaleNow());
      state.currentPrediction = result;
      state.currentRecon = reconstruct(result.output, sample.dirtyFft);
      drawSpectra();
      drawTime();
      drawNetwork();
    }

    // Held-out scorecard. Per-sample R² blows up on near-zero signals
    // (Data.py can roll all-silent components), so the page reports two
    // stable physical numbers instead: how much of the noise floor the
    // network removes, and how much true spike energy it keeps.
    function evaluateHeldOut() {
      if (!state.testSet.length) return;
      var floorBefore = 0;
      var floorAfter = 0;
      var spikeTrue = 0;
      var spikeKept = 0;
      for (var i = 0; i < state.testSet.length; i++) {
        var sample = state.testSet[i];
        var maxClean = 0;
        for (var m = 0; m < HALF; m++) maxClean = Math.max(maxClean, sample.clean[m]);
        if (maxClean < 20) continue;
        var output = predict(state.net, sample.dirty, scaleNow()).output;
        var thresh = maxClean * 0.2;
        for (var k = 0; k < HALF; k++) {
          if (sample.clean[k] < thresh) {
            floorBefore += Math.abs(sample.dirty[k] - sample.clean[k]);
            floorAfter += Math.abs(output[k] - sample.clean[k]);
          } else {
            spikeTrue += sample.clean[k];
            spikeKept += Math.min(Math.max(0, output[k]), sample.clean[k]);
          }
        }
      }
      if (floorBefore > 0 && dom.floorStat) {
        var removed = Math.max(0, Math.min(100, 100 * (1 - floorAfter / floorBefore)));
        dom.floorStat.textContent = removed.toFixed(0) + '%';
      }
      if (spikeTrue > 0 && dom.spikeStat) {
        dom.spikeStat.textContent = (100 * spikeKept / spikeTrue).toFixed(0) + '%';
      }
    }

    function freshSample() {
      var loud = dom.noise ? Number(dom.noise.value) / 10 : 1.5;
      // reroll the occasional all-silent sample so the charts mean something
      for (var attempt = 0; attempt < 10; attempt++) {
        var candidate = makeSample(loud);
        var peak = 0;
        for (var i = 0; i < HALF; i++) peak = Math.max(peak, candidate.clean[i]);
        if (peak >= 20 || attempt === 9) {
          state.currentSample = candidate;
          break;
        }
      }
      refreshTest();
    }

    /* ---------- canvas helpers ----------------------------------- */

    function fit(canvas) {
      var ratio = Math.min(window.devicePixelRatio || 1, 2);
      var rect = canvas.getBoundingClientRect();
      var w = Math.max(1, Math.floor(rect.width * ratio));
      var h = Math.max(1, Math.floor(rect.height * ratio));
      if (canvas.width !== w || canvas.height !== h) {
        canvas.width = w;
        canvas.height = h;
      }
      var ctx = canvas.getContext('2d');
      ctx.setTransform(ratio, 0, 0, ratio, 0, 0);
      return { ctx: ctx, w: rect.width, h: rect.height };
    }

    function grid(ctx, w, h, alpha) {
      ctx.strokeStyle = 'rgba(243, 239, 231, ' + alpha + ')';
      ctx.lineWidth = 1;
      var step = Math.max(24, Math.min(w, h) / 5);
      for (var x = 0; x <= w; x += step) {
        ctx.beginPath(); ctx.moveTo(x, 0); ctx.lineTo(x, h); ctx.stroke();
      }
      for (var y = 0; y <= h; y += step) {
        ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(w, y); ctx.stroke();
      }
    }

    /* ---------- loss curve ---------------------------------------- */

    function drawLoss() {
      var box = fit(lossCanvas);
      var ctx = box.ctx;
      ctx.clearRect(0, 0, box.w, box.h);
      grid(ctx, box.w, box.h, 0.05);

      var history = state.lossHistory;
      if (history.length < 2) {
        ctx.fillStyle = 'rgba(243, 239, 231, 0.45)';
        ctx.font = '11px "Space Mono", monospace';
        ctx.fillText(state.poolReady ? 'press TRAIN to start descending' : 'building dataset…', 14, 24);
        return;
      }

      var min = Infinity;
      var max = -Infinity;
      for (var i = 0; i < history.length; i++) {
        var v = Math.log10(Math.max(1e-8, history[i]));
        if (v < min) min = v;
        if (v > max) max = v;
      }
      if (max - min < 0.4) { max += 0.2; min -= 0.2; }

      ctx.strokeStyle = ACCENT;
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      for (var j = 0; j < history.length; j++) {
        var x = (j / (history.length - 1)) * (box.w - 20) + 10;
        var value = Math.log10(Math.max(1e-8, history[j]));
        var y = box.h - 16 - ((value - min) / (max - min)) * (box.h - 34);
        if (j === 0) ctx.moveTo(x, y);
        else ctx.lineTo(x, y);
      }
      ctx.stroke();

      ctx.fillStyle = 'rgba(243, 239, 231, 0.5)';
      ctx.font = '10px "Space Mono", monospace';
      ctx.fillText('log₁₀ MSE', 10, 16);
      ctx.textAlign = 'right';
      ctx.fillText(history.length + ' batches', box.w - 10, 16);
      ctx.textAlign = 'left';
    }

    /* ---------- network diagram ----------------------------------- */

    function drawNetwork() {
      if (!netCanvas) return;
      var box = fit(netCanvas);
      var ctx = box.ctx;
      ctx.clearRect(0, 0, box.w, box.h);

      var activations = state.currentPrediction ? state.currentPrediction.layers : null;
      var colX = [];
      for (var c = 0; c < SIZES.length; c++) {
        colX.push(28 + (box.w - 56) * (c / (SIZES.length - 1)));
      }

      var nodeY = function (layer, index) {
        var count = SIZES[layer];
        var usable = box.h - 36;
        return 18 + usable * (count === 1 ? 0.5 : index / (count - 1));
      };

      // strongest edges only; 1,856 lines would be soup
      for (var li = 0; li < state.net.weights.length; li++) {
        var flat = [];
        for (var t = 0; t < state.net.weights[li].length; t++) {
          for (var f = 0; f < state.net.weights[li][t].length; f++) {
            flat.push({ t: t, f: f, w: state.net.weights[li][t][f] });
          }
        }
        flat.sort(function (a, b) { return Math.abs(b.w) - Math.abs(a.w); });
        var top = flat.slice(0, 90);
        var maxW = Math.abs(top.length ? top[0].w : 1) || 1;
        for (var e = 0; e < top.length; e++) {
          var edge = top[e];
          var alpha = 0.05 + 0.4 * Math.abs(edge.w) / maxW;
          ctx.strokeStyle = edge.w >= 0
            ? 'rgba(255, 77, 0, ' + alpha.toFixed(3) + ')'
            : 'rgba(94, 199, 217, ' + alpha.toFixed(3) + ')';
          ctx.lineWidth = 0.6 + 1.4 * Math.abs(edge.w) / maxW;
          ctx.beginPath();
          ctx.moveTo(colX[li], nodeY(li, edge.f));
          ctx.lineTo(colX[li + 1], nodeY(li + 1, edge.t));
          ctx.stroke();
        }
      }

      for (var layer = 0; layer < SIZES.length; layer++) {
        var acts = activations ? activations[layer] : null;
        var peak = 0;
        if (acts) {
          for (var p = 0; p < acts.length; p++) peak = Math.max(peak, acts[p]);
        }
        for (var node = 0; node < SIZES[layer]; node++) {
          var big = SIZES[layer] <= 16;
          var radius = big ? 4.4 : 1.6;
          var glow = acts && peak > 0 ? acts[node] / peak : 0;
          ctx.fillStyle = glow > 0
            ? 'rgba(255, ' + Math.round(120 + 100 * (1 - glow)) + ', ' + Math.round(60 * (1 - glow)) + ', ' + (0.35 + 0.65 * glow).toFixed(3) + ')'
            : 'rgba(243, 239, 231, 0.28)';
          ctx.beginPath();
          ctx.arc(colX[layer], nodeY(layer, node), radius, 0, 2 * Math.PI);
          ctx.fill();
        }
      }

      ctx.fillStyle = 'rgba(243, 239, 231, 0.55)';
      ctx.font = '10px "Space Mono", monospace';
      ctx.textAlign = 'center';
      var labels = ['50 in', '16', '16', '50 out'];
      for (var lab = 0; lab < labels.length; lab++) {
        ctx.fillText(labels[lab], colX[lab], box.h - 4);
      }
      ctx.textAlign = 'left';
    }

    /* ---------- spectra + time domain ------------------------------ */

    function drawSpectra() {
      if (!spectraCanvas || !state.currentSample) return;
      var box = fit(spectraCanvas);
      var ctx = box.ctx;
      ctx.clearRect(0, 0, box.w, box.h);
      grid(ctx, box.w, box.h, 0.045);

      var sample = state.currentSample;
      var prediction = state.currentPrediction ? state.currentPrediction.output : null;
      var top = 18;
      var bottom = box.h - 22;
      var maxVal = 0.01;
      for (var i = 0; i < HALF; i++) {
        maxVal = Math.max(maxVal, sample.dirty[i], sample.clean[i], prediction ? prediction[i] : 0);
      }
      var xAt = function (k) { return 12 + (box.w - 24) * (k / (HALF - 1)); };
      var yAt = function (v) { return bottom - (bottom - top) * Math.min(1, v / maxVal); };

      // noisy input bars
      var barW = (box.w - 24) / HALF;
      ctx.fillStyle = 'rgba(243, 239, 231, 0.22)';
      for (var b = 0; b < HALF; b++) {
        ctx.fillRect(xAt(b) - barW * 0.32, yAt(sample.dirty[b]), barW * 0.64, bottom - yAt(sample.dirty[b]));
      }

      // clean target
      ctx.strokeStyle = GREEN;
      ctx.lineWidth = 1.4;
      ctx.beginPath();
      for (var c = 0; c < HALF; c++) {
        if (c === 0) ctx.moveTo(xAt(c), yAt(sample.clean[c]));
        else ctx.lineTo(xAt(c), yAt(sample.clean[c]));
      }
      ctx.stroke();

      // network output
      if (prediction) {
        ctx.strokeStyle = ACCENT;
        ctx.lineWidth = 1.8;
        ctx.beginPath();
        for (var p = 0; p < HALF; p++) {
          if (p === 0) ctx.moveTo(xAt(p), yAt(prediction[p]));
          else ctx.lineTo(xAt(p), yAt(prediction[p]));
        }
        ctx.stroke();
      }

      ctx.font = '10px "Space Mono", monospace';
      ctx.fillStyle = 'rgba(243, 239, 231, 0.5)';
      ctx.fillText('bars: noisy in', 12, 14);
      ctx.fillStyle = GREEN;
      ctx.fillText('target', 110, 14);
      ctx.fillStyle = ACCENT;
      ctx.fillText('network out', 165, 14);
      ctx.fillStyle = 'rgba(243, 239, 231, 0.4)';
      ctx.fillText('bin 0 → 49', box.w - 80, box.h - 8);
    }

    function drawTime() {
      if (!timeCanvas || !state.currentSample) return;
      var box = fit(timeCanvas);
      var ctx = box.ctx;
      ctx.clearRect(0, 0, box.w, box.h);
      grid(ctx, box.w, box.h, 0.045);

      var sample = state.currentSample;
      var series = [
        { data: sample.noisyTime, color: 'rgba(243, 239, 231, 0.28)', width: 1 },
        { data: sample.cleanTime, color: GREEN, width: 1.4 },
        { data: state.currentRecon, color: ACCENT, width: 1.8 }
      ];
      var maxAbs = 0.01;
      series.forEach(function (s) {
        if (!s.data) return;
        for (var i = 0; i < s.data.length; i++) maxAbs = Math.max(maxAbs, Math.abs(s.data[i]));
      });

      series.forEach(function (s) {
        if (!s.data) return;
        ctx.strokeStyle = s.color;
        ctx.lineWidth = s.width;
        ctx.beginPath();
        for (var i = 0; i < s.data.length; i++) {
          var x = 12 + (box.w - 24) * (i / (s.data.length - 1));
          var y = box.h / 2 - (s.data[i] / maxAbs) * (box.h * 0.4);
          if (i === 0) ctx.moveTo(x, y);
          else ctx.lineTo(x, y);
        }
        ctx.stroke();
      });

      ctx.font = '10px "Space Mono", monospace';
      ctx.fillStyle = 'rgba(243, 239, 231, 0.5)';
      ctx.fillText('noisy', 12, 14);
      ctx.fillStyle = GREEN;
      ctx.fillText('clean', 55, 14);
      ctx.fillStyle = ACCENT;
      ctx.fillText('rebuilt from network bins + noisy phase', 100, 14);

      if (state.currentRecon) {
        var r2 = correlation(sample.cleanTime, state.currentRecon);
        ctx.fillStyle = r2 > 0.6 ? GREEN : GOLD;
        ctx.textAlign = 'right';
        ctx.fillText('R² ' + r2.toFixed(3), box.w - 12, 14);
        ctx.textAlign = 'left';
      }
    }

    /* ---------- hero: miniature loss + spectra pulse ---------------- */

    var heroT = 0;
    function drawHero() {
      if (!heroCanvas) return;
      var box = fit(heroCanvas);
      var ctx = box.ctx;
      heroT += 1;
      ctx.clearRect(0, 0, box.w, box.h);
      grid(ctx, box.w, box.h, 0.05);

      var history = state.lossHistory;
      if (history.length > 2) {
        var min = Infinity;
        var max = -Infinity;
        for (var i = 0; i < history.length; i++) {
          var v = Math.log10(Math.max(1e-8, history[i]));
          if (v < min) min = v;
          if (v > max) max = v;
        }
        if (max - min < 0.4) { max += 0.2; min -= 0.2; }
        ctx.strokeStyle = 'rgba(255, 77, 0, 0.85)';
        ctx.lineWidth = 1.6;
        ctx.beginPath();
        for (var j = 0; j < history.length; j++) {
          var x = (j / (history.length - 1)) * (box.w - 24) + 12;
          var val = Math.log10(Math.max(1e-8, history[j]));
          var y = box.h - 20 - ((val - min) / (max - min)) * (box.h - 44);
          if (j === 0) ctx.moveTo(x, y);
          else ctx.lineTo(x, y);
        }
        ctx.stroke();
        ctx.fillStyle = 'rgba(243, 239, 231, 0.55)';
        ctx.font = '10px "Space Mono", monospace';
        ctx.fillText('loss, live', 12, 16);
      } else {
        // idle sketch of the architecture while the dataset builds
        var cols = [0.12, 0.38, 0.62, 0.88];
        var counts = [10, 6, 6, 10];
        for (var l = 0; l < 3; l++) {
          for (var a = 0; a < counts[l]; a++) {
            for (var b2 = 0; b2 < counts[l + 1]; b2++) {
              var pulse = Math.sin(heroT * 0.02 + a * 0.9 + b2 * 0.7 + l) * 0.5 + 0.5;
              ctx.strokeStyle = 'rgba(255, 77, 0, ' + (0.03 + pulse * 0.08).toFixed(3) + ')';
              ctx.lineWidth = 0.7;
              ctx.beginPath();
              ctx.moveTo(box.w * cols[l], box.h * (0.14 + 0.72 * a / (counts[l] - 1)));
              ctx.lineTo(box.w * cols[l + 1], box.h * (0.14 + 0.72 * b2 / (counts[l + 1] - 1)));
              ctx.stroke();
            }
          }
        }
        for (var c2 = 0; c2 < cols.length; c2++) {
          for (var n = 0; n < counts[c2]; n++) {
            var glow = Math.sin(heroT * 0.03 + n * 1.3 + c2 * 2) * 0.5 + 0.5;
            ctx.fillStyle = 'rgba(243, 239, 231, ' + (0.25 + glow * 0.4).toFixed(3) + ')';
            ctx.beginPath();
            ctx.arc(box.w * cols[c2], box.h * (0.14 + 0.72 * n / (counts[c2] - 1)), 2.4, 0, 2 * Math.PI);
            ctx.fill();
          }
        }
        ctx.fillStyle = 'rgba(243, 239, 231, 0.55)';
        ctx.font = '10px "Space Mono", monospace';
        ctx.fillText('50 → 16 → 16 → 50', 12, 16);
      }
    }

    /* ---------- controls ------------------------------------------- */

    if (dom.trainBtn) {
      dom.trainBtn.addEventListener('click', function () {
        if (state.diverged) return;
        setTraining(!(state.training || state.pendingTrain));
      });
    }
    if (dom.resetBtn) {
      dom.resetBtn.addEventListener('click', function () {
        resetNetwork();
        evaluateHeldOut();
      });
    }
    if (dom.freshBtn) dom.freshBtn.addEventListener('click', freshSample);
    if (dom.speed) {
      dom.speed.addEventListener('input', function () {
        state.batchesPerFrame = Number(dom.speed.value);
        if (dom.speedLabel) dom.speedLabel.textContent = dom.speed.value;
      });
    }
    if (dom.lr) {
      dom.lr.addEventListener('change', function () {
        state.lr = Number(dom.lr.value);
      });
    }
    if (dom.noise) {
      dom.noise.addEventListener('input', function () {
        if (dom.noiseLabel) dom.noiseLabel.textContent = (Number(dom.noise.value) / 10).toFixed(1);
      });
      dom.noise.addEventListener('change', freshSample);
    }
    if (dom.rawToggle) {
      dom.rawToggle.addEventListener('change', function () {
        state.raw = dom.rawToggle.checked;
        resetNetwork();
        evaluateHeldOut();
      });
    }

    /* ---------- main loop ------------------------------------------- */

    var frame = 0;
    function tick() {
      frame += 1;

      if (state.training && state.poolReady) {
        var lastLoss = 0;
        for (var i = 0; i < state.batchesPerFrame; i++) {
          lastLoss = trainBatch(state.net, randomBatch(20), state.lr, scaleNow());
          state.lossHistory.push(lastLoss);
          if (!isFinite(lastLoss) || lastLoss > 1e12) {
            markDiverged('explode');
            break;
          }
        }
        state.batchesSinceEval += state.batchesPerFrame;
        if (state.lossHistory.length > 900) {
          state.lossHistory.splice(0, state.lossHistory.length - 900);
        }
        if (!state.diverged && state.raw && weightsLeftFloatRange()) {
          markDiverged('explode');
        }
        if (!state.diverged && state.raw && looksFrozen()) {
          markDiverged('dead');
        }
        if (dom.lossNow) {
          dom.lossNow.textContent = isFinite(lastLoss) ? lastLoss.toExponential(2) : '∞';
        }
        if (dom.samples) dom.samples.textContent = state.net.samplesSeen.toLocaleString();

        if (frame % 18 === 0) refreshTest();
        if (state.batchesSinceEval >= 48) {
          state.batchesSinceEval = 0;
          evaluateHeldOut();
        }
      }

      if (document.visibilityState === 'visible') {
        drawLoss();
        drawHero();
        if (!state.training && frame % 30 === 0) drawNetwork();
      }
      requestAnimationFrame(tick);
    }

    if (dom.statusLine) {
      dom.statusLine.textContent = 'architecture 50-16-16-50 / ' +
        (50 * 16 + 16 * 16 + 16 * 50) + ' weights / ' + (16 + 16 + 50) + ' biases / ReLU';
    }

    function paintPlaceholder(canvas, label) {
      if (!canvas) return;
      var box = fit(canvas);
      box.ctx.clearRect(0, 0, box.w, box.h);
      grid(box.ctx, box.w, box.h, 0.045);
      box.ctx.fillStyle = 'rgba(243, 239, 231, 0.45)';
      box.ctx.font = '11px "Space Mono", monospace';
      box.ctx.fillText(label, 14, 24);
    }
    paintPlaceholder(spectraCanvas, 'fills as soon as the dataset is ready…');
    paintPlaceholder(timeCanvas, 'fills as soon as the dataset is ready…');

    fillPool();
    evaluateHeldOut();
    drawNetwork();
    requestAnimationFrame(tick);
    window.addEventListener('resize', function () {
      drawLoss();
      drawNetwork();
      drawSpectra();
      drawTime();
    });

    /* ---------- code modal (Project10 pattern) ----------------------- */

    var codeData = {
      'nn-forward': {
        title: 'Train.py — test(): the forward pass',
        code: '<span class="keyword">def</span> <span class="function">activate</span>(value):\n    <span class="keyword">if</span> value &gt; <span class="number">0</span>:\n        <span class="keyword">return</span> value\n    <span class="keyword">return</span> <span class="number">0</span>\n\n<span class="keyword">def</span> <span class="function">test</span>():\n    <span class="keyword">for</span> i <span class="keyword">in</span> range(len(layers) - <span class="number">1</span>):\n\n        <span class="keyword">for</span> j <span class="keyword">in</span> range(len(layers[i + <span class="number">1</span>])):\n            sum = <span class="number">0</span>\n\n            <span class="keyword">for</span> k <span class="keyword">in</span> range(len(layers[i])):\n                sum += weights[i][j][k] * layers[i][k]\n\n            sum += bias[i][j]\n\n            layers[i + <span class="number">1</span>][j] = activate(sum)\n\n    <span class="keyword">return</span> layers[len(layers) - <span class="number">1</span>]'
      },
      'nn-blame': {
        title: 'Train.py — backprop, written by hand',
        code: '<span class="comment"># output layer: d(loss)/d(guess) with the ReLU gate</span>\n<span class="keyword">for</span> j <span class="keyword">in</span> range(len(blame[len(blame) - <span class="number">1</span>])):\n    blame[len(blame) - <span class="number">1</span>][j] = <span class="number">0</span> <span class="keyword">if</span> layers[len(blame) - <span class="number">1</span>][j] == <span class="number">0</span> \\\n        <span class="keyword">else</span> <span class="number">2</span> * (guess[j] - answer[j])\n\n<span class="comment"># hidden layers: pull blame backwards through the weights</span>\n<span class="keyword">for</span> j <span class="keyword">in</span> range(<span class="number">1</span>, len(blame) - <span class="number">1</span>):\n    <span class="keyword">for</span> k <span class="keyword">in</span> range(len(blame[len(blame) - j - <span class="number">1</span>])):\n        blame[len(blame) - j - <span class="number">1</span>][k] = <span class="number">0</span>\n        <span class="keyword">for</span> l <span class="keyword">in</span> range(len(layers[len(blame) - j])):\n            blame[len(blame) - j - <span class="number">1</span>][k] += <span class="number">0</span> <span class="keyword">if</span> layers[len(blame) - <span class="number">1</span> - j][k] == <span class="number">0</span> \\\n                <span class="keyword">else</span> weights[len(blame) - j - <span class="number">1</span>][l][k] * blame[len(blame) - j][l]'
      },
      'nn-descent': {
        title: 'Train.py — minibatch gradient descent',
        code: '<span class="comment"># gradients accumulate over a group of 20 samples…</span>\n<span class="keyword">for</span> j <span class="keyword">in</span> range(len(gradient)):\n    <span class="keyword">for</span> k <span class="keyword">in</span> range(len(gradient[j])):\n        <span class="keyword">for</span> l <span class="keyword">in</span> range(len(gradient[j][k])):\n            gradient[j][k][l] += blame[j + <span class="number">1</span>][k] * layers[j][l]\n\n<span class="comment"># …then the step is averaged and applied</span>\n<span class="keyword">for</span> j <span class="keyword">in</span> range(len(weights)):\n    <span class="keyword">for</span> k <span class="keyword">in</span> range(len(weights[j])):\n        <span class="keyword">for</span> l <span class="keyword">in</span> range(len(weights[j][k])):\n            weights[j][k][l] -= gradient[j][k][l] * learningrate / group'
      },
      'nn-data': {
        title: 'Data.py — 25,000 spectra from the DSP repo',
        code: '<span class="keyword">import</span> trig\n<span class="keyword">import</span> signals\n\n<span class="keyword">for</span> j <span class="keyword">in</span> range(complexity):\n    graphs.append(random.randint(<span class="number">0</span>, <span class="number">2</span>))\n    amplitude = random.random() * <span class="number">25</span>\n    frequency = random.random() * <span class="number">50</span>\n    phase = random.random() * <span class="number">25</span>\n\n<span class="comment"># dirty spectra: LCG noise, then the hand-written FFT</span>\nDirty[i] = signals.fft(\n    signals.noise(Dirty[i],\n    random.random() * <span class="number">10</span>,\n    seed = random.randint(<span class="number">0</span>,<span class="number">100000</span>),\n    ...))[<span class="number">0</span>]\nClean[i] = signals.fft(Clean[i])[<span class="number">0</span>]'
      }
    };

    var modal = document.getElementById('code-modal');
    if (modal) {
      var modalTitle = document.getElementById('code-modal-title');
      var modalContent = document.getElementById('code-modal-content');
      var closeModal = function () {
        modal.classList.remove('active');
        document.body.style.overflow = '';
      };
      document.querySelectorAll('.fn-card').forEach(function (card) {
        card.addEventListener('click', function () {
          var data = codeData[card.dataset.fn];
          if (!data) return;
          modalTitle.textContent = data.title;
          modalContent.innerHTML = data.code;
          modal.classList.add('active');
          document.body.style.overflow = 'hidden';
        });
      });
      document.getElementById('code-modal-close').addEventListener('click', closeModal);
      modal.addEventListener('click', function (event) {
        if (event.target === modal) closeModal();
      });
      document.addEventListener('keydown', function (event) {
        if (event.key === 'Escape' && modal.classList.contains('active')) closeModal();
      });
    }
  });
})();
