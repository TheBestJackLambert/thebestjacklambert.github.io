/* =============================================================
   Project 11 — Terminal Raytracer
   PORTED DIRECTLY FROM Jack Lambert's C++ renderers
   Source: github.com/TheBestJackLambert/Raytracer
     march.cpp   — ray marcher with reflections (objects.txt)
     raycast.cpp — layered ray-line intersector (lines.txt)
   The math below mirrors the C++ line by line; the only additions
   are guards against NaN columns and the canvas cell painter that
   stands in for ncurses color pairs.
   ============================================================= */
(function () {
  'use strict';

  var pi = Math.PI;

  /* =============================================================
     march.cpp -> JavaScript
     ============================================================= */

  // collision checker(float x, float y, object shape) — exact port
  function checker(x, y, shape) {
    var result = { coll: false, angle: shape.angle };
    if (shape.type === 'circle') {
      var dist = (x - shape.x) * (x - shape.x) + (y - shape.y) * (y - shape.y);
      if (dist <= shape.size * shape.size) {
        result.coll = true;
        result.angle = Math.atan2(y - shape.y, x - shape.x);
      }
      return result;
    }
    if (shape.type === 'square') {
      var newx = x;
      var newy = y;
      if (shape.angle !== 0) {
        newx = shape.x + (x - shape.x) * Math.cos(-shape.angle) - (y - shape.y) * Math.sin(-shape.angle);
        newy = shape.y + (x - shape.x) * Math.sin(-shape.angle) + (y - shape.y) * Math.cos(-shape.angle);
      }
      if (shape.size > Math.abs(shape.x - newx) && shape.size > Math.abs(shape.y - newy)) {
        result.coll = true;
        if (Math.abs(shape.y - newy) > Math.abs(shape.x - newx)) {
          if (0 < shape.y - newy) result.angle += pi / 2;
          else result.angle -= pi / 2;
        } else {
          if (0 > shape.x - newx) result.angle += pi;
        }
      }
    }
    return result;
  }

  // one ray of calculate() — steps forward, reflects, accumulates hue
  function marchColumn(shapes, xpo, ypo, angle, speed, maxSteps, capturePath) {
    var hue = 0;
    var light = 0;
    var count = 0;
    var stren = 1;
    var dist = 1;
    var xpos = xpo;
    var ypos = ypo;
    var bounces = 0;
    var path = capturePath ? [{ x: xpos, y: ypos }] : null;

    for (var t = 0; t < maxSteps; t++) {
      dist *= 0.975;
      var sinner = Math.sin(angle);
      var cosser = Math.cos(angle);
      var oldx = xpos;
      var oldy = ypos;
      xpos += cosser * speed;
      ypos += sinner * speed;
      for (var s = 0; s < shapes.length; s++) {
        var check = checker(xpos, ypos, shapes[s]);
        if (check.coll) {
          hue += stren * shapes[s].color;
          light += dist * stren / 2;
          count += stren;
          stren *= 0.5;
          angle = 2 * check.angle - angle + pi; // reflect off the surface normal
          xpos = oldx;
          ypos = oldy;
          bounces += 1;
          if (path) path.push({ x: xpos, y: ypos });
        }
      }
    }
    if (path) path.push({ x: xpos, y: ypos });

    if (count !== 0) hue /= count;
    var h = hue % 360;
    while (h < 0) h += 360;
    return { hue: h, light: light, count: count, bounces: bounces, path: path };
  }

  // full frame of calculate(): one color per screen column
  function marchFrame(shapes, cam, opts) {
    var columns = [];
    var bounces = 0;
    for (var j = -opts.range / 2; j < opts.range / 2; j++) {
      var angle = (j / opts.range) * opts.fov + cam.facing;
      var col = marchColumn(shapes, cam.x, cam.y, angle, opts.speed, opts.steps, false);
      bounces += col.bounces;
      columns.push(col);
    }
    return { columns: columns, bounces: bounces };
  }

  /* =============================================================
     raycast.cpp -> JavaScript
     ============================================================= */

  // the per-frame endpoint list from calculate()
  function buildEndpoints(linelist, xpo, ypo) {
    var points = [];
    for (var i = 0; i < linelist.length; i++) {
      var current = linelist[i];
      var point = {
        startangle: Math.atan2(current.one.y - ypo, current.one.x - xpo),
        endangle: Math.atan2(current.two.y - ypo, current.two.x - xpo),
        sdist: Math.pow(current.one.x - xpo, 2) + Math.pow(current.one.y - ypo, 2),
        fdist: Math.pow(current.two.x - xpo, 2) + Math.pow(current.two.y - ypo, 2),
        color: current.color
      };
      if (point.endangle < point.startangle) {
        point.endangle += 2 * pi;
      }
      if (point.endangle - point.startangle > pi) {
        var swap = point.startangle;
        point.startangle = point.endangle;
        point.endangle = swap;
        point.endangle += 2 * pi;
      }
      points.push(point);
    }
    points.sort(function (a, b) { return a.startangle - b.startangle; });
    return points;
  }

  // endpoint::dist(float theta) — law-of-sines perpendicular height
  function endpointDist(point, theta) {
    var height = Math.sqrt(point.sdist * point.fdist) * Math.sin(point.endangle - point.startangle) /
      Math.sqrt(point.sdist + point.fdist - 2 * Math.sqrt(point.sdist * point.fdist) * Math.cos(point.endangle - point.startangle));
    return height / Math.cos(point.endangle - Math.acos(height / Math.sqrt(point.fdist)) - theta);
  }

  // nearest line for one pixel angle
  function raycastColumn(endpoints, theta) {
    var check = true;
    var best = null;
    var bestdist = 0;
    for (var i = 0; i < endpoints.length; i++) {
      var current = endpoints[i];
      var adj = theta + (theta < current.startangle ? 2 * pi : 0);
      if (current.startangle <= adj && adj <= current.endangle) {
        var currentdist = endpointDist(current, adj);
        if (!isFinite(currentdist) || currentdist <= 0) continue;
        if (check) {
          best = current;
          bestdist = currentdist;
          check = false;
        } else if (currentdist < bestdist) {
          best = current;
          bestdist = currentdist;
        }
      }
    }
    if (check) return null;
    // distance fog: float gilbert = pow(.99, bestdist * 10)
    return { color: best.color, gilbert: Math.pow(0.99, bestdist * 10), dist: bestdist };
  }

  // full frame: every layer renders as its own row
  function raycastFrame(layers, cam, opts) {
    var rows = [];
    for (var l = 0; l < layers.length; l++) {
      var endpoints = buildEndpoints(layers[l], cam.x, cam.y);
      var row = [];
      for (var i = -opts.range / 2; i < opts.range / 2; i++) {
        var theta = (i / opts.range) * opts.fov + cam.facing;
        row.push(raycastColumn(endpoints, wrapAngle(theta)));
      }
      rows.push(row);
    }
    return rows;
  }

  function wrapAngle(a) {
    while (a > pi) a -= 2 * pi;
    while (a < -pi) a += 2 * pi;
    return a;
  }

  /* =============================================================
     File format parsers — importobjects() ports
     ============================================================= */

  // objects.txt: "| name \n type x y size angle color" blocks
  function parseObjects(text) {
    var tokens = text.split(/\s+/).filter(Boolean);
    var shapes = [];
    var i = 0;
    while (i < tokens.length) {
      if (tokens[i] !== '|') { i += 1; continue; }
      if (i + 7 > tokens.length) break;
      var shape = {
        name: tokens[i + 1],
        type: tokens[i + 2],
        x: parseFloat(tokens[i + 3]),
        y: parseFloat(tokens[i + 4]),
        size: parseFloat(tokens[i + 5]),
        angle: parseFloat(tokens[i + 6]),
        color: parseFloat(tokens[i + 7])
      };
      if ((shape.type === 'circle' || shape.type === 'square') && isFinite(shape.x)) {
        shapes.push(shape);
      }
      i += 8;
    }
    return shapes;
  }

  // lines.txt: "x1 y1 x2 y2 color" rows, layers split on "|"
  function parseLines(text) {
    var tokens = text.split(/\s+/).filter(Boolean);
    var layers = [];
    var lines = [];
    var i = 0;
    while (i < tokens.length) {
      if (tokens[i] === '|') {
        layers.push(lines);
        lines = [];
        i += 1;
        continue;
      }
      if (i + 5 > tokens.length) break;
      lines.push({
        one: { x: parseFloat(tokens[i]), y: parseFloat(tokens[i + 1]) },
        two: { x: parseFloat(tokens[i + 2]), y: parseFloat(tokens[i + 3]) },
        color: parseFloat(tokens[i + 4])
      });
      i += 5;
    }
    if (lines.length) layers.push(lines);
    return layers.filter(function (layer) { return layer.length > 0; });
  }

  /* =============================================================
     Fallback scenes (used when fetch of the real files is blocked,
     e.g. when the page is opened straight from disk)
     ============================================================= */

  var OBJECTS_FALLBACK = '| jonathan square -5 0 1 0 120 | robertathan circle 10 1 9 0 280 |';

  // Approximates lines.txt: 16 stacked cross-sections of a sphere at (5,5),
  // 24 segments each, hues sweeping the rainbow. The real file wins when it loads.
  function sphereFallback() {
    var layers = [];
    for (var l = 0; l < 16; l++) {
      var radius = 4.2 * Math.sin(pi * (l + 0.5) / 16);
      var lines = [];
      for (var s = 0; s < 24; s++) {
        var a1 = (s / 24) * 2 * pi;
        var a2 = ((s + 1) / 24) * 2 * pi;
        lines.push({
          one: { x: 5 + Math.cos(a1) * radius, y: 5 + Math.sin(a1) * radius },
          two: { x: 5 + Math.cos(a2) * radius, y: 5 + Math.sin(a2) * radius },
          color: l * 22
        });
      }
      layers.push(lines);
    }
    return layers;
  }

  /* Headless export so the math can be exercised without a browser. */
  if (typeof document === 'undefined') {
    globalThis.RT = {
      checker: checker,
      marchColumn: marchColumn,
      marchFrame: marchFrame,
      buildEndpoints: buildEndpoints,
      endpointDist: endpointDist,
      raycastColumn: raycastColumn,
      raycastFrame: raycastFrame,
      parseObjects: parseObjects,
      parseLines: parseLines,
      sphereFallback: sphereFallback,
      OBJECTS_FALLBACK: OBJECTS_FALLBACK
    };
    return;
  }

  /* =============================================================
     DOM application
     ============================================================= */

  document.addEventListener('DOMContentLoaded', function () {
    var view = document.getElementById('rt-view');
    if (!view) return;

    var map = document.getElementById('rt-map');
    var hero = document.getElementById('rt-hero-view');
    var vctx = view.getContext('2d');
    var mctx = map.getContext('2d');
    var hctx = hero ? hero.getContext('2d') : null;
    var reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

    // C++ defaults: march.cpp main() and raycast.cpp main()
    var MARCH_DEFAULTS = { x: -10, y: 10, facing: -pi / 6, fov: pi / 2, speed: 0.5, range: 60, steps: 1000 };
    var CAST_DEFAULTS = { x: 0, y: 1.5, facing: 0.61, fov: pi / 6, range: 60 };

    var state = {
      mode: 'march',
      march: {
        cam: { x: MARCH_DEFAULTS.x, y: MARCH_DEFAULTS.y, facing: MARCH_DEFAULTS.facing },
        fov: MARCH_DEFAULTS.fov,
        range: MARCH_DEFAULTS.range,
        steps: MARCH_DEFAULTS.steps,
        speed: MARCH_DEFAULTS.speed,
        shapes: parseObjects(OBJECTS_FALLBACK)
      },
      cast: {
        cam: { x: CAST_DEFAULTS.x, y: CAST_DEFAULTS.y, facing: CAST_DEFAULTS.facing },
        fov: CAST_DEFAULTS.fov,
        range: CAST_DEFAULTS.range,
        layers: sphereFallback()
      },
      keys: {},
      dragging: false,
      lastDragX: 0,
      interacted: false,
      idleTime: 0,
      lastBounces: 0,
      mapScale: null,
      rayTraceKey: '',
      rayTracePaths: [],
      gridKey: '',
      gridCache: null,
      castVersion: 0,
      fps: 0
    };
    window.__rtState = state; // inspection hook for tests and curious visitors

    var dom = {
      tabs: Array.prototype.slice.call(document.querySelectorAll('.rt-mode-tab')),
      viewWrap: document.getElementById('rt-view-wrap'),
      hudLeft: document.getElementById('rt-hud-left'),
      hudRight: document.getElementById('rt-hud-right'),
      status: document.getElementById('rt-file-status'),
      fov: document.getElementById('rt-fov'),
      fovLabel: document.getElementById('rt-fov-label'),
      rays: document.getElementById('rt-rays'),
      raysLabel: document.getElementById('rt-rays-label'),
      steps: document.getElementById('rt-steps'),
      stepsLabel: document.getElementById('rt-steps-label'),
      stepsMeter: document.getElementById('rt-steps-meter'),
      showRays: document.getElementById('rt-show-rays'),
      reset: document.getElementById('rt-reset'),
      sceneRows: document.getElementById('rt-scene-rows'),
      sceneAdd: document.getElementById('rt-scene-add'),
      sceneReset: document.getElementById('rt-scene-reset'),
      scenePanel: document.getElementById('rt-scene-panel'),
      castPanel: document.getElementById('rt-cast-panel'),
      castMeta: document.getElementById('rt-cast-meta'),
      padButtons: Array.prototype.slice.call(document.querySelectorAll('[data-rt-key]'))
    };

    /* ---------- real scene files -------------------------------- */

    fetch('objects.txt', { cache: 'no-store' })
      .then(function (r) { return r.ok ? r.text() : null; })
      .then(function (text) {
        if (!text) return;
        var shapes = parseObjects(text);
        if (shapes.length) {
          state.march.shapes = shapes;
          rebuildSceneEditor();
          setStatus();
        }
      })
      .catch(function () { setStatus(); });

    fetch('lines.txt', { cache: 'no-store' })
      .then(function (r) { return r.ok ? r.text() : null; })
      .then(function (text) {
        if (!text) return;
        var layers = parseLines(text);
        if (layers.length) {
          state.cast.layers = layers;
          state.castVersion += 1;
          setStatus();
        }
      })
      .catch(function () { setStatus(); });

    function setStatus() {
      if (!dom.status) return;
      if (state.mode === 'march') {
        var names = state.march.shapes.map(function (s) { return s.name || s.type; }).join(', ');
        dom.status.textContent = 'objects.txt — ' + state.march.shapes.length + ' objects (' + names + ')';
      } else {
        var segments = state.cast.layers.reduce(function (n, layer) { return n + layer.length; }, 0);
        dom.status.textContent = 'lines.txt — ' + state.cast.layers.length + ' layers, ' + segments + ' segments';
      }
      if (dom.castMeta) {
        var segs = state.cast.layers.reduce(function (n, layer) { return n + layer.length; }, 0);
        dom.castMeta.textContent = state.cast.layers.length + ' layers / ' + segs + ' line segments / one row each';
      }
    }

    /* ---------- controls ---------------------------------------- */

    function activeConfig() {
      return state.mode === 'march' ? state.march : state.cast;
    }

    function syncControls() {
      var cfg = activeConfig();
      dom.fov.value = Math.round(cfg.fov * 180 / pi);
      dom.fovLabel.textContent = dom.fov.value + '°';
      dom.rays.value = cfg.range;
      dom.raysLabel.textContent = cfg.range;
      if (state.mode === 'march') {
        dom.steps.value = state.march.steps;
        dom.stepsLabel.textContent = state.march.steps;
      }
      dom.stepsMeter.style.display = state.mode === 'march' ? '' : 'none';
      dom.scenePanel.style.display = state.mode === 'march' ? '' : 'none';
      dom.castPanel.style.display = state.mode === 'march' ? 'none' : '';
      setStatus();
    }

    dom.fov.addEventListener('input', function () {
      activeConfig().fov = Number(dom.fov.value) * pi / 180;
      dom.fovLabel.textContent = dom.fov.value + '°';
      markInteracted();
    });
    dom.rays.addEventListener('input', function () {
      activeConfig().range = Number(dom.rays.value);
      dom.raysLabel.textContent = dom.rays.value;
      markInteracted();
    });
    dom.steps.addEventListener('input', function () {
      state.march.steps = Number(dom.steps.value);
      dom.stepsLabel.textContent = dom.steps.value;
      markInteracted();
    });

    dom.reset.addEventListener('click', function () {
      if (state.mode === 'march') {
        state.march.cam = { x: MARCH_DEFAULTS.x, y: MARCH_DEFAULTS.y, facing: MARCH_DEFAULTS.facing };
        state.march.fov = MARCH_DEFAULTS.fov;
        state.march.range = MARCH_DEFAULTS.range;
        state.march.steps = MARCH_DEFAULTS.steps;
      } else {
        state.cast.cam = { x: CAST_DEFAULTS.x, y: CAST_DEFAULTS.y, facing: CAST_DEFAULTS.facing };
        state.cast.fov = CAST_DEFAULTS.fov;
        state.cast.range = CAST_DEFAULTS.range;
      }
      state.mapScale = null;
      syncControls();
      markInteracted();
    });

    dom.tabs.forEach(function (tab) {
      tab.addEventListener('click', function () {
        state.mode = tab.dataset.rtMode;
        dom.tabs.forEach(function (other) {
          other.classList.toggle('active', other === tab);
          other.setAttribute('aria-selected', other === tab ? 'true' : 'false');
        });
        state.mapScale = null;
        syncControls();
        markInteracted();
      });
    });

    /* ---------- march scene editor ------------------------------ */

    function rebuildSceneEditor() {
      if (!dom.sceneRows) return;
      dom.sceneRows.innerHTML = '';
      state.march.shapes.forEach(function (shape, index) {
        var row = document.createElement('div');
        row.className = 'rt-scene-row';
        row.innerHTML =
          '<select data-field="type" aria-label="Shape type">' +
          '<option value="circle"' + (shape.type === 'circle' ? ' selected' : '') + '>circle</option>' +
          '<option value="square"' + (shape.type === 'square' ? ' selected' : '') + '>square</option>' +
          '</select>' +
          '<label><span>x</span><input data-field="x" type="number" step="0.5" value="' + shape.x + '"></label>' +
          '<label><span>y</span><input data-field="y" type="number" step="0.5" value="' + shape.y + '"></label>' +
          '<label><span>size</span><input data-field="size" type="number" step="0.5" min="0.5" value="' + shape.size + '"></label>' +
          '<label><span>rot°</span><input data-field="angleDeg" type="number" step="5" value="' + Math.round(shape.angle * 180 / pi) + '"></label>' +
          '<label class="rt-hue-label"><span>hue</span><input data-field="color" type="range" min="0" max="360" value="' + Math.round(shape.color) + '">' +
          '<i style="background:hsl(' + Math.round(shape.color) + ', 100%, 55%)"></i></label>' +
          '<button type="button" class="rt-remove" aria-label="Remove object">×</button>';

        row.addEventListener('input', function (event) {
          var field = event.target.dataset.field;
          if (!field) return;
          var value = Number(event.target.value);
          if (!isFinite(value) && field !== 'type') return;
          if (field === 'angleDeg') shape.angle = value * pi / 180;
          else if (field === 'type') shape.type = event.target.value;
          else shape[field] = value;
          if (field === 'color') {
            var swatch = row.querySelector('.rt-hue-label i');
            if (swatch) swatch.style.background = 'hsl(' + Math.round(value) + ', 100%, 55%)';
          }
          markInteracted();
          setStatus();
        });
        row.querySelector('select').addEventListener('change', function (event) {
          shape.type = event.target.value;
          markInteracted();
        });
        row.querySelector('.rt-remove').addEventListener('click', function () {
          state.march.shapes.splice(index, 1);
          rebuildSceneEditor();
          markInteracted();
          setStatus();
        });
        dom.sceneRows.appendChild(row);
      });
    }

    if (dom.sceneAdd) {
      dom.sceneAdd.addEventListener('click', function () {
        var cam = state.march.cam;
        state.march.shapes.push({
          name: 'object' + (state.march.shapes.length + 1),
          type: Math.random() > 0.5 ? 'circle' : 'square',
          x: Math.round(cam.x + Math.cos(cam.facing) * 14 + (Math.random() - 0.5) * 8),
          y: Math.round(cam.y + Math.sin(cam.facing) * 14 + (Math.random() - 0.5) * 8),
          size: 2 + Math.round(Math.random() * 4),
          angle: 0,
          color: Math.round(Math.random() * 360)
        });
        rebuildSceneEditor();
        markInteracted();
        setStatus();
      });
    }
    if (dom.sceneReset) {
      dom.sceneReset.addEventListener('click', function () {
        fetch('objects.txt', { cache: 'no-store' })
          .then(function (r) { return r.ok ? r.text() : OBJECTS_FALLBACK; })
          .catch(function () { return OBJECTS_FALLBACK; })
          .then(function (text) {
            state.march.shapes = parseObjects(text);
            rebuildSceneEditor();
            markInteracted();
            setStatus();
          });
      });
    }

    /* ---------- input: keyboard, drag, touch pad ---------------- */

    var MOVE_KEYS = ['w', 'a', 's', 'd', 'arrowleft', 'arrowright', 'arrowup', 'arrowdown'];

    function keyName(event) {
      return (event.key || '').toLowerCase();
    }

    function viewportEngaged() {
      return dom.viewWrap === document.activeElement ||
        dom.viewWrap.contains(document.activeElement) ||
        dom.viewWrap.matches(':hover');
    }

    window.addEventListener('keydown', function (event) {
      var key = keyName(event);
      if (MOVE_KEYS.indexOf(key) === -1) return;
      var tag = (event.target.tagName || '').toLowerCase();
      if (tag === 'input' || tag === 'select' || tag === 'textarea') return;
      if (!viewportEngaged()) return;
      if (key.indexOf('arrow') === 0) event.preventDefault();
      state.keys[key] = true;
      markInteracted();
    });
    window.addEventListener('keyup', function (event) {
      state.keys[keyName(event)] = false;
    });
    window.addEventListener('blur', function () { state.keys = {}; });

    view.addEventListener('pointerdown', function (event) {
      state.dragging = true;
      state.lastDragX = event.clientX;
      dom.viewWrap.focus({ preventScroll: true });
      view.setPointerCapture(event.pointerId);
      markInteracted();
    });
    view.addEventListener('pointermove', function (event) {
      if (!state.dragging) return;
      var dx = event.clientX - state.lastDragX;
      state.lastDragX = event.clientX;
      activeConfig().cam.facing += dx * 0.004;
    });
    view.addEventListener('pointerup', function () { state.dragging = false; });
    view.addEventListener('pointercancel', function () { state.dragging = false; });

    dom.padButtons.forEach(function (button) {
      var key = button.dataset.rtKey;
      var press = function (event) {
        event.preventDefault();
        state.keys[key] = true;
        markInteracted();
      };
      var release = function () { state.keys[key] = false; };
      button.addEventListener('pointerdown', press);
      button.addEventListener('pointerup', release);
      button.addEventListener('pointerleave', release);
      button.addEventListener('pointercancel', release);
    });

    function markInteracted() {
      state.interacted = true;
      state.idleTime = 0;
    }

    // C++: w/s move along facing, a/d strafe, arrows rotate by sensitivity.
    // Held keys integrate over time so motion is smooth instead of stepped.
    function applyMovement(dt) {
      var cfg = activeConfig();
      var cam = cfg.cam;
      var moveSpeed = 4.2 * dt;
      var turnSpeed = 1.5 * dt;

      if (state.keys.w || state.keys.arrowup) {
        cam.x += Math.cos(cam.facing) * moveSpeed;
        cam.y += Math.sin(cam.facing) * moveSpeed;
      }
      if (state.keys.s || state.keys.arrowdown) {
        cam.x -= Math.cos(cam.facing) * moveSpeed;
        cam.y -= Math.sin(cam.facing) * moveSpeed;
      }
      if (state.keys.a) {
        cam.y -= Math.cos(cam.facing) * moveSpeed;
        cam.x += Math.sin(cam.facing) * moveSpeed;
      }
      if (state.keys.d) {
        cam.y += Math.cos(cam.facing) * moveSpeed;
        cam.x -= Math.sin(cam.facing) * moveSpeed;
      }
      if (state.keys.arrowleft) cam.facing -= turnSpeed;
      if (state.keys.arrowright) cam.facing += turnSpeed;
      cam.facing = wrapAngle(cam.facing);
    }

    /* ---------- canvas sizing ----------------------------------- */

    function fitCanvas(canvas, ctx) {
      var ratio = Math.min(window.devicePixelRatio || 1, 2);
      var rect = canvas.getBoundingClientRect();
      var w = Math.max(1, Math.floor(rect.width * ratio));
      var h = Math.max(1, Math.floor(rect.height * ratio));
      if (canvas.width !== w || canvas.height !== h) {
        canvas.width = w;
        canvas.height = h;
      }
      ctx.setTransform(ratio, 0, 0, ratio, 0, 0);
      return { w: rect.width, h: rect.height };
    }

    /* ---------- viewport painter (the ncurses stand-in) --------- */

    // Paint a grid of {h, l} cells (null = empty sky) as chunky terminal cells.
    function paintCells(ctx, size, grid) {
      var rows = grid.length;
      var cols = rows ? grid[0].length : 0;
      if (!rows || !cols) return;
      var cw = size.w / cols;
      var rh = size.h / rows;
      ctx.clearRect(0, 0, size.w, size.h);
      for (var r = 0; r < rows; r++) {
        for (var c = 0; c < cols; c++) {
          var cell = grid[r][c];
          if (!cell) continue;
          ctx.fillStyle = 'hsl(' + cell.h.toFixed(1) + ', 100%, ' + (cell.l * 100).toFixed(1) + '%)';
          ctx.fillRect(c * cw + 0.5, r * rh + 0.5, Math.max(0.5, cw - 1), Math.max(0.5, rh - 1));
        }
      }
    }

    function buildMarchGrid() {
      var frame = marchFrame(state.march.shapes, state.march.cam, state.march);
      state.lastBounces = frame.bounces;
      var strip = frame.columns.map(function (col) {
        if (col.count === 0) return null;
        return { h: col.hue, l: Math.max(0, Math.min(0.92, col.light)) };
      });
      var grid = [];
      for (var r = 0; r < 15; r++) grid.push(strip); // march.cpp repeats the strip for 15 rows
      return grid;
    }

    function buildCastGrid() {
      var frame = raycastFrame(state.cast.layers, state.cast.cam, state.cast);
      return frame.map(function (row) {
        return row.map(function (cell) {
          if (!cell) return null;
          return { h: cell.color, l: Math.max(0, Math.min(0.96, cell.gilbert)) };
        });
      });
    }

    /* ---------- map painter ------------------------------------- */

    function sceneBounds() {
      var cfg = activeConfig();
      var minX = cfg.cam.x - 4;
      var maxX = cfg.cam.x + 4;
      var minY = cfg.cam.y - 4;
      var maxY = cfg.cam.y + 4;
      var include = function (x, y) {
        if (x < minX) minX = x;
        if (x > maxX) maxX = x;
        if (y < minY) minY = y;
        if (y > maxY) maxY = y;
      };
      if (state.mode === 'march') {
        state.march.shapes.forEach(function (shape) {
          include(shape.x - shape.size, shape.y - shape.size);
          include(shape.x + shape.size, shape.y + shape.size);
        });
      } else {
        state.cast.layers.forEach(function (layer) {
          layer.forEach(function (line) {
            include(line.one.x, line.one.y);
            include(line.two.x, line.two.y);
          });
        });
      }
      return { minX: minX, maxX: maxX, minY: minY, maxY: maxY };
    }

    function paintMap(size) {
      var cfg = activeConfig();
      var bounds = sceneBounds();
      var pad = 0.14;
      var spanX = (bounds.maxX - bounds.minX) || 1;
      var spanY = (bounds.maxY - bounds.minY) || 1;
      var targetScale = Math.min(
        size.w * (1 - pad * 2) / spanX,
        size.h * (1 - pad * 2) / spanY
      );
      if (state.mapScale === null) state.mapScale = targetScale;
      state.mapScale += (targetScale - state.mapScale) * 0.12;
      var scale = state.mapScale;
      var cx = (bounds.minX + bounds.maxX) / 2;
      var cy = (bounds.minY + bounds.maxY) / 2;
      var toX = function (x) { return size.w / 2 + (x - cx) * scale; };
      var toY = function (y) { return size.h / 2 - (y - cy) * scale; };

      mctx.clearRect(0, 0, size.w, size.h);

      // grid
      mctx.strokeStyle = 'rgba(243, 239, 231, 0.07)';
      mctx.lineWidth = 1;
      var step = Math.max(26, Math.min(size.w, size.h) / 6);
      for (var gx = 0; gx <= size.w; gx += step) {
        mctx.beginPath(); mctx.moveTo(gx, 0); mctx.lineTo(gx, size.h); mctx.stroke();
      }
      for (var gy = 0; gy <= size.h; gy += step) {
        mctx.beginPath(); mctx.moveTo(0, gy); mctx.lineTo(size.w, gy); mctx.stroke();
      }

      if (state.mode === 'march') {
        state.march.shapes.forEach(function (shape) {
          mctx.strokeStyle = 'hsl(' + Math.round(shape.color) + ', 100%, 62%)';
          mctx.fillStyle = 'hsla(' + Math.round(shape.color) + ', 100%, 55%, 0.13)';
          mctx.lineWidth = 1.6;
          if (shape.type === 'circle') {
            mctx.beginPath();
            mctx.arc(toX(shape.x), toY(shape.y), shape.size * scale, 0, 2 * pi);
            mctx.fill();
            mctx.stroke();
          } else {
            mctx.save();
            mctx.translate(toX(shape.x), toY(shape.y));
            mctx.rotate(-shape.angle);
            mctx.fillRect(-shape.size * scale, -shape.size * scale, shape.size * 2 * scale, shape.size * 2 * scale);
            mctx.strokeRect(-shape.size * scale, -shape.size * scale, shape.size * 2 * scale, shape.size * 2 * scale);
            mctx.restore();
          }
        });

        if (dom.showRays && dom.showRays.checked) {
          // re-trace the illustration rays only when the world actually moved
          var traceKey = cfg.cam.x + '/' + cfg.cam.y + '/' + cfg.cam.facing + '/' +
            state.march.fov + '/' + state.march.steps + '/' +
            state.march.shapes.map(function (s) {
              return s.type + s.x + ',' + s.y + ',' + s.size + ',' + s.angle + ',' + s.color;
            }).join('|');
          if (traceKey !== state.rayTraceKey) {
            state.rayTraceKey = traceKey;
            state.rayTracePaths = [];
            var rayCount = 13;
            for (var rr = 0; rr < rayCount; rr++) {
              var frac = rayCount === 1 ? 0.5 : rr / (rayCount - 1);
              var angle = (frac - 0.5) * state.march.fov + cfg.cam.facing;
              state.rayTracePaths.push(
                marchColumn(state.march.shapes, cfg.cam.x, cfg.cam.y, angle, state.march.speed, state.march.steps, true).path
              );
            }
          }
          state.rayTracePaths.forEach(function (path) {
            var alpha = 0.4;
            for (var p = 1; p < path.length; p++) {
              mctx.strokeStyle = 'rgba(255, 77, 0, ' + alpha.toFixed(3) + ')';
              mctx.lineWidth = 1;
              mctx.beginPath();
              mctx.moveTo(toX(path[p - 1].x), toY(path[p - 1].y));
              mctx.lineTo(toX(path[p].x), toY(path[p].y));
              mctx.stroke();
              alpha *= 0.55;
            }
          });
        }
      } else {
        state.cast.layers.forEach(function (layer) {
          layer.forEach(function (line) {
            mctx.strokeStyle = 'hsla(' + line.color + ', 100%, 60%, 0.55)';
            mctx.lineWidth = 1.2;
            mctx.beginPath();
            mctx.moveTo(toX(line.one.x), toY(line.one.y));
            mctx.lineTo(toX(line.two.x), toY(line.two.y));
            mctx.stroke();
          });
        });

        if (dom.showRays && dom.showRays.checked && state.cast.layers.length) {
          var mid = state.cast.layers[Math.floor(state.cast.layers.length / 2)];
          var endpoints = buildEndpoints(mid, cfg.cam.x, cfg.cam.y);
          for (var i = -cfg.range / 2; i < cfg.range / 2; i += 5) {
            var theta = wrapAngle((i / cfg.range) * cfg.fov + cfg.cam.facing);
            var hit = raycastColumn(endpoints, theta);
            if (!hit) continue;
            var hx = cfg.cam.x + Math.cos(theta) * hit.dist;
            var hy = cfg.cam.y + Math.sin(theta) * hit.dist;
            mctx.strokeStyle = 'rgba(255, 77, 0, 0.3)';
            mctx.lineWidth = 1;
            mctx.beginPath();
            mctx.moveTo(toX(cfg.cam.x), toY(cfg.cam.y));
            mctx.lineTo(toX(hx), toY(hy));
            mctx.stroke();
            mctx.fillStyle = 'rgba(255, 77, 0, 0.9)';
            mctx.fillRect(toX(hx) - 1.6, toY(hy) - 1.6, 3.2, 3.2);
          }
        }
      }

      // camera and field-of-view wedge
      var camX = toX(cfg.cam.x);
      var camY = toY(cfg.cam.y);
      var wedge = Math.max(30, Math.min(size.w, size.h) * 0.24);
      mctx.strokeStyle = 'rgba(243, 239, 231, 0.55)';
      mctx.lineWidth = 1;
      [-0.5, 0.5].forEach(function (half) {
        var a = cfg.cam.facing + half * cfg.fov;
        mctx.beginPath();
        mctx.moveTo(camX, camY);
        mctx.lineTo(camX + Math.cos(a) * wedge, camY - Math.sin(a) * wedge);
        mctx.stroke();
      });
      mctx.strokeStyle = 'rgba(243, 239, 231, 0.85)';
      mctx.lineWidth = 1.6;
      mctx.beginPath();
      mctx.moveTo(camX, camY);
      mctx.lineTo(camX + Math.cos(cfg.cam.facing) * wedge * 0.6, camY - Math.sin(cfg.cam.facing) * wedge * 0.6);
      mctx.stroke();
      mctx.fillStyle = '#f3efe7';
      mctx.beginPath();
      mctx.arc(camX, camY, 4, 0, 2 * pi);
      mctx.fill();
      mctx.fillStyle = 'rgba(255, 77, 0, 0.95)';
      mctx.beginPath();
      mctx.arc(camX, camY, 2, 0, 2 * pi);
      mctx.fill();
    }

    /* ---------- HUD (the addstr() stand-in) ---------------------- */

    var hudTimer = 0;
    function paintHud(dt) {
      hudTimer += dt;
      if (hudTimer < 0.18) return;
      hudTimer = 0;
      var cfg = activeConfig();
      if (dom.hudLeft) {
        dom.hudLeft.textContent =
          'x ' + cfg.cam.x.toFixed(2) +
          '  y ' + cfg.cam.y.toFixed(2) +
          '  angle ' + (cfg.cam.facing * 180 / pi).toFixed(1) + '°';
      }
      if (dom.hudRight) {
        var detail = state.mode === 'march'
          ? state.lastBounces + ' bounces'
          : state.cast.layers.length + ' layers';
        dom.hudRight.textContent = Math.round(state.fps) + ' fps  /  ' + cfg.range + ' rays  /  ' + detail;
      }
    }

    /* ---------- main loop --------------------------------------- */

    var lastTime = performance.now();
    function tick(now) {
      var dt = Math.min(0.05, (now - lastTime) / 1000);
      lastTime = now;
      if (dt > 0) state.fps += ((1 / dt) - state.fps) * 0.08;

      if (document.visibilityState === 'visible') {
        applyMovement(dt);

        // attract mode: slow pan until the visitor takes over
        if (!reducedMotion) {
          if (!state.interacted) {
            activeConfig().cam.facing = wrapAngle(activeConfig().cam.facing + dt * 0.1);
          } else {
            state.idleTime += dt;
          }
        }

        var cfg = activeConfig();
        var frameKey = state.mode + '|' + cfg.cam.x + '/' + cfg.cam.y + '/' + cfg.cam.facing +
          '|' + cfg.fov + '/' + cfg.range +
          (state.mode === 'march'
            ? '|' + state.march.steps + '|' + state.march.shapes.map(function (s) {
                return s.type + s.x + ',' + s.y + ',' + s.size + ',' + s.angle + ',' + s.color;
              }).join(';')
            : '|v' + state.castVersion);
        if (frameKey !== state.gridKey || !state.gridCache) {
          state.gridKey = frameKey;
          state.gridCache = state.mode === 'march' ? buildMarchGrid() : buildCastGrid();
        }
        var grid = state.gridCache;
        var viewSize = fitCanvas(view, vctx);
        paintCells(vctx, viewSize, grid);
        if (hctx && hero.offsetParent !== null) {
          var heroSize = fitCanvas(hero, hctx);
          paintCells(hctx, heroSize, grid);
        }

        var mapSize = fitCanvas(map, mctx);
        paintMap(mapSize);
        paintHud(dt);
      }
      requestAnimationFrame(tick);
    }

    rebuildSceneEditor();
    syncControls();
    requestAnimationFrame(tick);

    /* ---------- source focus tabs -------------------------------- */

    var snippets = {
      reflect: {
        title: 'march.cpp — the bounce',
        note: 'On a hit the ray reflects around the surface normal, teleports back one step, and keeps marching. Every bounce halves its contribution: nearby surfaces dominate the final color.',
        code: 'for (const auto&amp; [name, shape] : shapes){\n    check = checker(xpos, ypos, shape);\n    if (check.coll){\n        colors.back().front() += stren * shape.color;\n        colors.back().back()  += dist * stren/2;\n        count += stren;\n        stren *= .5;\n        angle = 2 * check.angle - angle + pi;\n        xpos = oldx;\n        ypos = oldy;\n    };\n};'
      },
      normals: {
        title: 'march.cpp — surface normals',
        note: 'Circles get an exact atan2 normal. Squares un-rotate the sample point into the square’s own frame, then pick the axis-aligned face that was crossed.',
        code: 'if (shape.type == "circle"){\n    float dist = std::pow(x-shape.x, 2) + std::pow(y-shape.y, 2);\n    if( dist &lt;= shape.size * shape.size){\n        result.coll = true;\n        result.angle = std::atan2((y-shape.y), (x-shape.x));\n    };\n};\nif (shape.type == "square"){\n    newx = shape.x + (x - shape.x)*std::cos(-shape.angle)\n                   - (y - shape.y)*std::sin(-shape.angle);\n    newy = shape.y + (x - shape.x)*std::sin(-shape.angle)\n                   + (y - shape.y)*std::cos(-shape.angle);\n    ...\n};'
      },
      dist: {
        title: 'raycast.cpp — endpoint::dist()',
        note: 'Instead of stepping, the raycaster solves each column in closed form: triangle height from the law of sines gives the perpendicular distance to the wall, then a cosine correction maps it onto the exact ray angle.',
        code: 'float dist(float theta) const{\n    float height = sqrt(sdist * fdist) * sin(endangle - startangle)\n        / (sqrt(sdist + fdist\n            - 2 * sqrt(sdist * fdist) * cos(endangle - startangle)));\n    distance = height\n        / cos(endangle - acos(height/sqrt(fdist)) - theta);\n    return distance;\n};'
      },
      color: {
        title: 'shared — HSL to ncurses',
        note: 'Both renderers speak hue. hsl_to_rgb converts accumulated hue and attenuated lightness into RGB, then registers ncurses color pairs on the fly — the raycaster quantizes and caches them to stay under the terminal’s pair limit.',
        code: 'rgb rbg = hsl_to_rgb(i.front(), 1, i.back());\nint key = (rbg.r/8 &lt;&lt; 16) | (rbg.g/8 &lt;&lt; 8) | (rbg.b/8);\nif (colorCache.count(key)){ cid = colorCache[key]; }\nelse {\n    cid = nextColorId++;\n    init_color(cid, rbg.r * 1000/255, rbg.g * 1000/255, rbg.b * 1000/255);\n    init_pair(cid, COLOR_WHITE, cid);\n    colorCache[key] = cid;\n}\nmvaddch(row, col, \' \');'
      },
      files: {
        title: 'shared — scene files',
        note: 'Scenes are plain text. march.cpp streams objects straight into a struct with a custom operator&gt;&gt;; raycast.cpp groups line segments into layers on "|" delimiters. This page fetches and parses the same two files.',
        code: 'std::istream&amp; operator&gt;&gt;(std::istream&amp; is, object&amp; obj){\n    return is &gt;&gt; obj.type &gt;&gt; obj.x &gt;&gt; obj.y\n              &gt;&gt; obj.size &gt;&gt; obj.angle &gt;&gt; obj.color;\n};\n\nwhile (read &gt;&gt; token){\n    if (token == "|"){\n        layers.push_back(lines);\n        lines.clear();\n        continue;\n    }\n    ...\n}'
      }
    };

    var snippetTabs = Array.prototype.slice.call(document.querySelectorAll('.snippet-tab'));
    var snippetTitle = document.getElementById('snippet-title');
    var snippetNote = document.getElementById('snippet-note');
    var snippetCode = document.getElementById('snippet-code');
    snippetTabs.forEach(function (tab) {
      tab.addEventListener('click', function () {
        var data = snippets[tab.dataset.snippet];
        if (!data) return;
        snippetTabs.forEach(function (other) {
          other.classList.toggle('active', other === tab);
          other.setAttribute('aria-selected', other === tab ? 'true' : 'false');
        });
        if (snippetTitle) snippetTitle.textContent = data.title;
        if (snippetNote) snippetNote.textContent = data.note;
        if (snippetCode) snippetCode.innerHTML = data.code;
      });
    });
  });
})();
