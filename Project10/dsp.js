/* Pure DSP math ported from Jack Lambert's Python DSP library (trig.py, signals.py, denoising.py). */
window.JLDSP = (() => {
  'use strict';

  const pi = 3.14159265359159;

  function fac(x) {
    let y = 1;
    for (let i = 1; i <= x; i++) y *= i;
    return y;
  }

  function wrap(a) {
    return ((a + pi) % (2 * pi)) - pi;
  }

  // Cosine — 25-term Taylor series
  function cos(x) {
    x = wrap(x);
    let y = 0;
    for (let i = 0; i < 25; i++) {
      y += (1 / fac(2 * i)) * Math.pow(x, 2 * i) * Math.pow(-1, i);
    }
    return y;
  }

  // Sine — 25-term Taylor series
  function sin(x) {
    x = wrap(x);
    let y = 0;
    for (let i = 0; i < 25; i++) {
      y += (1 / fac(1 + 2 * i)) * Math.pow(x, 2 * i + 1) * Math.pow(-1, i);
    }
    return y;
  }

  function tan(x) {
    return sin(x) / cos(x);
  }

  // Inverse tangent — 25-term Taylor series
  function arctan(x, y) {
    if (x === 0) {
      if (y > 0) return pi / 2;
      if (y < 0) return -pi / 2;
      return 0.0;
    }
    const u = y / x;
    const sgn = u >= 0 ? 1.0 : -1.0;
    let t = Math.abs(u);
    let inv = false;

    if (t > 1.0) {
      inv = true;
      t = 1.0 / t;
    }
    let a = 0.0;
    for (let i = 0; i < 25; i++) {
      a += (Math.pow(-1, i) * Math.pow(t, 2 * i + 1)) / (2 * i + 1);
    }

    a = inv ? sgn * (pi / 2 - a) : sgn * a;
    if (x < 0 && y >= 0) a += pi;
    else if (x < 0 && y < 0) a -= pi;
    return a;
  }

  function sine(x, freq, N, phase, amp) {
    return sin((x * 2 * pi * freq) / N + phase) * amp;
  }

  function cosine(x, freq, N, phase, amp) {
    return cos((x * 2 * pi * freq) / N + phase) * amp;
  }

  function square(x, freq, N, phase, amp) {
    let a = 0;
    for (let i = 1; i < 250; i++) {
      a += sin((2 * pi * (2 * i - 1) * freq * x) / N) / (2 * i - 1);
    }
    return (a * 4 * amp) / pi;
  }

  function saw(x, freq, N, phase, amp) {
    let a = 0;
    for (let i = 1; i < 250; i++) {
      if (i % 2 === 0) a -= sin((2 * pi * x * i * freq) / N) / i;
      else a += sin((2 * pi * x * i * freq) / N) / i;
    }
    return (a * 2 * amp) / pi;
  }

  function DFT(x) {
    const N = x.length;
    const freqa = [];
    const freqb = [];
    const stren = [];
    const phase = [];

    for (let i = 0; i < N; i++) {
      let a = 0;
      let b = 0;
      for (let j = 0; j < N; j++) {
        a += x[j] * cos((2 * pi * j * i) / N);
        b -= x[j] * sin((2 * pi * j * i) / N);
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
      noiseArr.push((noiseArr[noiseArr.length - 1] * a + c) % m);
    }
    for (let i = 0; i < noiseArr.length; i++) {
      noiseArr[i] -= m / 2;
    }

    let meanSignal = 0;
    for (let i = 0; i < signal.length; i++) meanSignal += signal[i];
    meanSignal /= signal.length;

    let nice = 0;
    for (let i = 0; i < signal.length; i++) nice += Math.abs(signal[i] - meanSignal);
    nice /= signal.length;

    let meanNoise = 0;
    for (let i = 0; i < noiseArr.length; i++) meanNoise += Math.abs(noiseArr[i]);
    meanNoise /= noiseArr.length;
    if (meanNoise === 0) meanNoise = 1;

    const factor = (loudness * nice) / meanNoise;
    for (let i = 0; i < signal.length; i++) {
      noisy.push(signal[i] + noiseArr[i] * factor);
    }
    return noisy;
  }

  function fftorganize(x) {
    const N = x.length;
    if (N === 1) return [[0], [x[0]]];

    const even = [];
    const odd = [];
    for (let i = 0; i < x.length; i++) {
      if (i % 2 === 0) even.push(x[i]);
      else odd.push(x[i]);
    }

    const neven = fftorganize(even);
    const nodd = fftorganize(odd);
    const a = new Array(N).fill(0);
    const b = new Array(N).fill(0);
    const half = Math.floor(N / 2);

    for (let i = 0; i < half; i++) {
      const phased = (2 * pi * i) / N;
      const temp1 = nodd[0][i] * cos(phased) - nodd[1][i] * sin(phased);
      const temp2 = nodd[1][i] * cos(phased) + nodd[0][i] * sin(phased);
      a[i] = neven[0][i] + temp1;
      b[i] = neven[1][i] + temp2;
      a[i + half] = neven[0][i] - temp1;
      b[i + half] = neven[1][i] - temp2;
    }
    return [a, b];
  }

  function fft(x) {
    const strength = [];
    const phase = [];
    const xArr = [...x];
    const N = xArr.length;
    let bLen = 2;
    while (N > bLen) bLen *= 2;
    for (let i = N; i < bLen; i++) xArr.push(0);

    const a = fftorganize(xArr);
    for (let i = 0; i < bLen; i++) {
      strength.push(Math.pow(a[0][i] * a[0][i] + a[1][i] * a[1][i], 0.5));
      phase.push(arctan(a[1][i], a[0][i]));
    }
    return { stren: strength, phase };
  }

  function ift(mag, phase) {
    const signal = [];
    const length = mag.length;
    for (let j = 0; j < length; j++) {
      let x = 0;
      for (let i = 0; i < mag.length; i++) {
        x += mag[i] * cos((i * j * 2 * pi) / length + phase[i]);
      }
      signal.push(x / length);
    }
    return signal;
  }

  function sd(arr) {
    let mean = 0;
    for (let i = 0; i < arr.length; i++) mean += arr[i];
    mean /= arr.length;
    let dev = 0;
    for (let i = 0; i < arr.length; i++) dev += (arr[i] - mean) * (arr[i] - mean);
    dev /= arr.length;
    return Math.pow(dev, 0.5);
  }

  function denoiseSpectral(x) {
    const N = x.length;
    const result = fft(x);
    const mag = [...result.stren];
    const phase = [...result.phase];

    let mean = 0;
    for (let i = 0; i < mag.length; i++) mean += mag[i];
    mean /= mag.length;

    let thresh = mean * 7;
    const noiseVals = [];
    for (let i = 0; i < mag.length; i++) {
      if (mag[i] <= thresh) noiseVals.push(mag[i]);
    }
    const noisesd = sd(noiseVals);
    let noisemean = 0;
    for (let i = 0; i < noiseVals.length; i++) noisemean += noiseVals[i];
    noisemean /= noiseVals.length;
    thresh = noisemean + 3 * noisesd;

    for (let j = 0; j < 5; j++) {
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

    for (let i = 0; i < mag.length; i++) {
      mag[i] = mag[i] > mean ? mag[i] - mean : 0;
    }

    return { signal: ift(mag, phase).slice(0, N), filteredMag: mag };
  }

  function denoiseConfidence(x) {
    const N = x.length;
    const result = fft(x);
    const mag = [...result.stren];
    const phase = [...result.phase];
    const eConst = 2.718281828459045;

    let mean = 0;
    for (let i = 0; i < mag.length; i++) mean += mag[i];
    mean /= mag.length;
    let thresh = mean + 5 * sd(mag);

    const noiseVals = [];
    for (let i = 0; i < mag.length; i++) {
      if (mag[i] <= thresh) noiseVals.push(mag[i]);
    }
    let noisesd = sd(noiseVals);
    let noisemean = 0;
    for (let i = 0; i < noiseVals.length; i++) noisemean += noiseVals[i];
    noisemean /= noiseVals.length;

    const iterations = Math.max(2, Math.round((2 * noisemean) / noisesd));
    for (let j = 0; j < iterations; j++) {
      noisemean = 0;
      let count = 0;
      for (let i = 0; i < mag.length; i++) {
        if (mag[i] <= thresh) {
          noisemean += mag[i];
          count += 1;
        }
      }
      noisemean /= count;
      noisesd = 0;
      count = 0;
      for (let i = 0; i < mag.length; i++) {
        if (mag[i] <= thresh) {
          noisesd += (mag[i] - noisemean) * (mag[i] - noisemean);
          count += 1;
        }
      }
      noisesd = Math.pow(noisesd / count, 0.5);
      thresh = noisemean + 2 * noisesd;
    }

    for (let i = 0; i < mag.length; i++) {
      const factor = (thresh - mag[i]) / noisesd;
      mag[i] *= 1 / (1 + Math.pow(eConst, factor));
    }

    return { signal: ift(mag, phase).slice(0, N), filteredMag: mag };
  }

  function denoiseSort(x) {
    const N = x.length;
    const result = fft(x);
    const mag = [...result.stren];
    const phase = [...result.phase];
    const originalmag = [...mag];

    const sorted = [...mag].sort((a, b) => b - a);
    const differences = [];
    for (let i = 1; i < sorted.length; i++) {
      differences.push(sorted[i - 1] - sorted[i]);
    }

    let remove = 1;
    let diff = 2 * sd(sorted);
    for (let i = 0; i < differences.length; i++) {
      if (differences[i] > diff) remove = i + 1;
    }

    if (remove === 1) {
      diff = 0;
      for (let i = 0; i < differences.length; i++) {
        if (differences[i] > diff) {
          diff = differences[i];
          remove = i;
        }
      }
    }

    for (let i = remove; i < sorted.length; i++) sorted[i] = 0;
    for (let i = 0; i < originalmag.length; i++) {
      if (sorted.indexOf(originalmag[i]) === -1) originalmag[i] = 0;
    }

    return { signal: ift(originalmag, phase).slice(0, N), filteredMag: originalmag };
  }

  function denoise(x, method) {
    if (method === 'confidence') return denoiseConfidence(x);
    if (method === 'sort') return denoiseSort(x);
    return denoiseSpectral(x);
  }

  return {
    pi,
    cos,
    sin,
    tan,
    arctan,
    sine,
    cosine,
    square,
    saw,
    DFT,
    fft,
    ift,
    sd,
    noiseGenerator,
    denoiseSpectral,
    denoiseConfidence,
    denoiseSort,
    denoise
  };
})();
