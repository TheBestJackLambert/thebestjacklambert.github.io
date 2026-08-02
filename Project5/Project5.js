/* ==========================================================================
   Project 05 — water-game robot. Model view switching.
   ========================================================================== */
(function () {
  'use strict';

  var viewer = document.getElementById('mv');
  var tabs = Array.prototype.slice.call(document.querySelectorAll('.model-tab'));
  var status = document.querySelector('[data-model-status]');
  if (!viewer || !tabs.length) return;

  function say(msg) {
    if (status) status.textContent = msg || '';
  }

  /* The exports are .gltf; try .glb as a fallback in case one gets re-exported. */
  function load(name) {
    var order = [name + '.gltf', name + '.glb'];
    var i = 0;

    function attempt() {
      if (i >= order.length) {
        say('Could not load ' + name + '.');
        return;
      }
      var src = order[i++];
      viewer.removeAttribute('src');
      viewer.addEventListener('error', onError, { once: true });
      viewer.addEventListener('load', onLoad, { once: true });
      viewer.src = src;
    }

    function onLoad() {
      viewer.removeEventListener('error', onError);
      say('');
    }

    function onError() {
      viewer.removeEventListener('load', onLoad);
      attempt();
    }

    say('Loading ' + name + '…');
    attempt();
  }

  function activate(tab) {
    tabs.forEach(function (t) {
      t.setAttribute('aria-selected', t === tab ? 'true' : 'false');
    });
    viewer.setAttribute('alt', 'Interactive 3D model — ' + tab.textContent.trim());
    load(tab.getAttribute('data-model'));
  }

  tabs.forEach(function (tab) {
    tab.addEventListener('click', function () {
      activate(tab);
    });

    /* Arrow-key movement between tabs, as a tablist should */
    tab.addEventListener('keydown', function (e) {
      var i = tabs.indexOf(tab);
      if (e.key === 'ArrowRight' || e.key === 'ArrowDown') {
        e.preventDefault();
        tabs[(i + 1) % tabs.length].focus();
      } else if (e.key === 'ArrowLeft' || e.key === 'ArrowUp') {
        e.preventDefault();
        tabs[(i - 1 + tabs.length) % tabs.length].focus();
      }
    });
  });
})();
