/* ==========================================================================
   Project 05 — water-game robot.

   One figure, worked out from propeller scaling rather than measured. The
   page says thrust comes from spinning a small propeller fast, and that the
   drivetrain is what broke. Both of those fall out of the same two laws:

     T = rho * n^2 * D^4 * Kt          thrust  goes as n^2
     P = rho * n^3 * D^5 * Kp          power   goes as n^3

   Diameter, water density and the blade coefficients are fixed by the hull
   and the MIT profile, so against a step-up ratio R the whole thing reduces
   to R^2 and R^3, both relative to running the propeller straight off the
   motor. That is why the two curves can share one axis: they are both
   multiples of the same direct-drive baseline.

   Nothing here was measured. We never put a load cell on the robot.
   ========================================================================== */
(function () {
  'use strict';

  var canvas = document.getElementById('scaling-plot');
  if (!canvas || !window.JLPlot) return;

  var x = { min: 1, max: 64, log: true, label: 'step-up ratio',
    ticks: [
      { v: 1, label: '1' },
      { v: 4, label: '4' },
      { v: 16, label: '16' },
      { v: 64, label: '64' }
    ] };

  var y = { min: 1, max: 1e6, log: true, label: '× direct drive',
    ticks: [
      { v: 1, label: '1' },
      { v: 1e2, label: '100' },
      { v: 1e4, label: '10k' },
      { v: 1e6, label: '1M' }
    ] };

  window.JLPlot.attach(canvas, {
    x: x,
    y: y,
    series: [
      { color: window.JLPlot.INK.s1,
        points: window.JLPlot.sample(x, 120, function (r) { return r * r; }) },
      { color: window.JLPlot.INK.s3, dash: true,
        points: window.JLPlot.sample(x, 120, function (r) { return r * r * r; }) }
    ],
    marks: [{ x: 48, label: 'ours, 1:48' }]
  });
})();
