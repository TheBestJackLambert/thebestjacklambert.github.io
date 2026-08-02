/* Project 04 — terminal raytracer.
   Drives the two scene switchers. Each stage holds one <img> per scene: the
   poster is in the markup so the box paints at the right size immediately, and
   the recording is fetched only once its scene is asked for. Six recordings
   come to about 3 MB, and this way a reader who never opens the mirror room
   never pays for it. */
(function () {
  'use strict';

  var stages = Array.prototype.slice.call(document.querySelectorAll('[data-demo]'));
  if (!stages.length) return;

  var reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)');

  /* Swap a poster for its recording only once the recording has decoded, so
     the change is one repaint rather than a flash of empty box. */
  function animate(img) {
    var src = img.getAttribute('data-gif');
    if (!src || img.hasAttribute('data-playing')) return;
    img.setAttribute('data-playing', '');

    var pre = new Image();
    pre.onload = function () {
      img.src = src;
    };
    pre.onerror = function () {
      /* Leave the poster up. A still frame of the render is a worse answer
         than the animation and a much better one than a broken image. */
      img.removeAttribute('data-playing');
    };
    pre.src = src;
  }

  stages.forEach(function (stage) {
    var tabs = Array.prototype.slice.call(stage.querySelectorAll('[data-demo-tab]'));
    var shots = Array.prototype.slice.call(stage.querySelectorAll('[data-demo-shot]'));
    var cap = stage.querySelector('[data-demo-cap]');
    var foot = stage.querySelector('.demo__foot');
    if (!tabs.length || tabs.length !== shots.length) return;

    /* Reduced motion holds every stage on its poster. Pressing play is a
       standing request for this stage, so later scenes animate too. */
    var wantsMotion = !reduceMotion.matches;
    var play = null;
    var current = 0;

    function show(i) {
      current = i;
      tabs.forEach(function (tab, n) {
        tab.setAttribute('aria-pressed', n === i ? 'true' : 'false');
      });
      shots.forEach(function (shot, n) {
        shot.hidden = n !== i;
      });
      if (cap) cap.textContent = tabs[i].getAttribute('data-scene') || '';
      if (wantsMotion) animate(shots[i]);
      syncPlay();
    }

    /* The control only exists while it has something to do: reduced motion is
       on and this stage is still a still. */
    function syncPlay() {
      var needed = !wantsMotion;
      if (needed && !play && foot) {
        play = document.createElement('button');
        play.type = 'button';
        play.className = 'control-btn control-btn--xs demo__play';
        play.textContent = 'Play scene';
        play.addEventListener('click', function () {
          wantsMotion = true;
          animate(shots[current]);
          syncPlay();
        });
        foot.appendChild(play);
      } else if (!needed && play) {
        play.remove();
        play = null;
      }
    }

    tabs.forEach(function (tab, i) {
      tab.addEventListener('click', function () {
        show(i);
      });
    });

    show(0);
  });
})();
