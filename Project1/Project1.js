/* ==========================================================================
   Project 01 — theremin.

   One figure, worked out from the tank relation rather than measured. It
   answers the question the page raises and does not otherwise show: what
   does the drift actually do to the instrument while you are holding still?

     f = 1 / (2*pi*sqrt(L*C))

   The reference oscillator sits at 400 kHz. The variable oscillator shares
   the same topology, so its frequency moves with its own tank capacitance:

     f_var(x) = f0 * (1 + x)^(-1/2)      x = fractional change in tank C

   Your hand is that x. The beat note you hear is the difference between the
   two oscillators, which is why a shift of a fraction of a percent at
   400 kHz lands in the audio band.

   The second curve is the same instrument after the reference oscillator has
   drifted by 0.05%, which is what warming up does to it. Nothing is measured
   here: this is the equation, plotted.
   ========================================================================== */
(function () {
  'use strict';

  var canvas = document.getElementById('drift-plot');
  if (!canvas || !window.JLPlot) return;

  var F0 = 400e3;      // reference oscillator, from the page copy
  var DRIFT = 0.0005;  // 0.05% differential drift between the two tanks

  /* variable oscillator frequency for a fractional tank capacitance change */
  function fVar(x) {
    return F0 * Math.pow(1 + x, -0.5);
  }

  /* The axes stop at 0.6% rather than running the tank all the way out. The
     whole point of the figure is the gap between the two curves at the left
     edge, and on a range wide enough to reach a few kilohertz that gap is a
     couple of pixels tall. */
  var x = { min: 0, max: 0.006, log: false, label: 'tank C change (%)',
    ticks: [
      { v: 0, label: '0' },
      { v: 0.002, label: '0.2' },
      { v: 0.004, label: '0.4' },
      { v: 0.006, label: '0.6' }
    ] };

  /* 1500 Hz of headroom keeps the drifted curve inside the frame all the way
     to the right edge; it reaches 1395 Hz there. */
  var y = { min: 0, max: 1500, log: false, label: 'beat (Hz)',
    ticks: [
      { v: 0, label: '0' },
      { v: 500, label: '500' },
      { v: 1000, label: '1000' },
      { v: 1500, label: '1500' }
    ] };

  window.JLPlot.attach(canvas, {
    x: x,
    y: y,
    series: [
      {
        /* in tune: hands away is silence, and the note rises from there */
        color: window.JLPlot.INK.s1,
        points: window.JLPlot.sample(x, 160, function (v) {
          return F0 - fVar(v);
        })
      },
      {
        /* after warm-up: the reference has moved, so hands away is a tone */
        color: window.JLPlot.INK.s3,
        dash: true,
        points: window.JLPlot.sample(x, 160, function (v) {
          return Math.abs(F0 * (1 + DRIFT) - fVar(v));
        })
      }
    ],
    marks: [{ x: 0.002, label: 'hand at the antenna' }]
  });
})();
