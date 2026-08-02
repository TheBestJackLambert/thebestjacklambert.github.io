/* ==========================================================================
   Project 02 — Wi-Fi field detector.

   One figure, worked out from the diode equation rather than measured. The
   page argues that the whole build came down to choosing germanium over
   silicon; this is that argument as a curve.

     I = Is * (exp(V / (n * Vt)) - 1)          Vt = 25.85 mV at 300 K

   Saturation current and ideality factor are textbook order-of-magnitude
   values for a small-signal part of each type, not numbers off a specific
   datasheet and not anything I measured. What survives that imprecision is
   the gap: at the tens-of-millivolts an antenna develops in a room, the
   germanium curve is already passing current and the silicon one is not.
   ========================================================================== */
(function () {
  'use strict';

  var canvas = document.getElementById('diode-plot');
  if (!canvas || !window.JLPlot) return;

  var VT = 0.02585;   // thermal voltage at 300 K
  var FLOOR = 1e-11;  // keeps log10 finite at V = 0

  function shockley(Is, n) {
    return function (v) {
      return Math.max(Is * (Math.exp(v / (n * VT)) - 1), FLOOR);
    };
  }

  var x = { min: 0, max: 0.7, log: false, label: 'V across the diode',
    ticks: [
      { v: 0, label: '0' },
      { v: 0.2, label: '0.2' },
      { v: 0.4, label: '0.4' },
      { v: 0.6, label: '0.6' }
    ] };

  var y = { min: 1e-9, max: 1e-1, log: true, label: 'I (A)',
    ticks: [
      { v: 1e-9, label: '1n' },
      { v: 1e-7, label: '100n' },
      { v: 1e-5, label: '10µ' },
      { v: 1e-3, label: '1m' },
      { v: 1e-1, label: '100m' }
    ] };

  window.JLPlot.attach(canvas, {
    x: x,
    y: y,
    series: [
      { color: window.JLPlot.INK.s1,
        points: window.JLPlot.sample(x, 200, shockley(1e-6, 1.4)) },
      { color: window.JLPlot.INK.s3, dash: true,
        points: window.JLPlot.sample(x, 200, shockley(1e-9, 1.9)) }
    ],
    marks: [
      { x: 0.3, label: 'Ge drop' },
      { x: 0.7, label: 'Si drop' }
    ]
  });
})();
