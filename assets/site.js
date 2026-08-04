/* ==========================================================================
   Jack Lambert — portfolio interactions
   Vanilla, no dependencies. Motion tier L2 + one canvas signature.
   See DESIGN.md §7 for the performance red lines this file has to respect.
   ========================================================================== */
(function () {
  'use strict';

  var root = document.documentElement;
  root.setAttribute('data-js', '');

  var reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)');
  var finePointer = window.matchMedia('(hover: hover) and (pointer: fine)');

  function on(el, type, fn, opts) {
    if (el) el.addEventListener(type, fn, opts);
  }

  function list(scope, selector) {
    return Array.prototype.slice.call((scope || document).querySelectorAll(selector));
  }

  function each(scope, selector, fn) {
    list(scope, selector).forEach(fn);
  }

  /* ------------------------------------------------------------------------
     Dialog — the five things every overlay on this site has to get right:
     open state, the page behind it not scrolling, the `data-overlay` flag
     that suspends page-level keyboard shortcuts, Escape, and a focus trap
     that returns focus where it came from.

     The lightbox and the code viewer are both built on this. They differ in
     what they show and in their own extra keys (arrows, zoom), which is what
     `onKey` and `onClose` are for; everything above is not allowed to differ.
     ------------------------------------------------------------------------ */
  var FOCUSABLE = 'button:not([disabled]):not([hidden]), a[href], [tabindex="0"]';

  function createDialog(el, opts) {
    opts = opts || {};
    var lastFocused = null;

    function isOpen() {
      return el.hasAttribute('data-open');
    }

    /* Idempotent, so re-opening with new content does not lose the element
       that focus has to return to. */
    function open() {
      if (isOpen()) return;
      lastFocused = document.activeElement;
      el.setAttribute('data-open', ''); /* set first so contents can be measured */
      root.setAttribute('data-overlay', '');
      document.body.style.overflow = 'hidden';
    }

    function close() {
      if (!isOpen()) return;
      el.removeAttribute('data-open');
      root.removeAttribute('data-overlay');
      document.body.style.overflow = '';
      if (opts.onClose) opts.onClose();
      if (lastFocused && lastFocused.focus) lastFocused.focus();
    }

    function trapTab(e) {
      var focusables = Array.prototype.filter.call(el.querySelectorAll(FOCUSABLE), function (node) {
        return node.offsetParent !== null || node === document.activeElement;
      });
      if (!focusables.length) return;
      e.preventDefault();
      var i = focusables.indexOf(document.activeElement);
      focusables[(i + (e.shiftKey ? -1 : 1) + focusables.length) % focusables.length].focus();
    }

    on(document, 'keydown', function (e) {
      if (!isOpen()) return;
      if (e.key === 'Escape') {
        e.preventDefault();
        return close();
      }
      if (e.key === 'Tab') return trapTab(e);
      if (opts.onKey) opts.onKey(e);
    });

    return { open: open, close: close, isOpen: isOpen };
  }

  /* ------------------------------------------------------------------------
     Theme — stored preference wins, else the OS
     ------------------------------------------------------------------------ */
  var THEME_KEY = 'jl-theme';

  function readStoredTheme() {
    try {
      return localStorage.getItem(THEME_KEY);
    } catch (e) {
      return null;
    }
  }

  function applyTheme(theme) {
    root.setAttribute('data-theme', theme);
    each(document, '[data-theme-toggle]', function (btn) {
      btn.setAttribute('aria-label', theme === 'light' ? 'Switch to dark theme' : 'Switch to light theme');
      btn.setAttribute('aria-pressed', theme === 'light' ? 'true' : 'false');
    });
    var meta = document.querySelector('meta[name="theme-color"]');
    if (meta) meta.setAttribute('content', theme === 'light' ? '#f7f5f1' : '#0e0d0c');
  }

  applyTheme(readStoredTheme() || (window.matchMedia('(prefers-color-scheme: light)').matches ? 'light' : 'dark'));

  each(document, '[data-theme-toggle]', function (btn) {
    on(btn, 'click', function () {
      var next = root.getAttribute('data-theme') === 'light' ? 'dark' : 'light';
      applyTheme(next);
      try {
        localStorage.setItem(THEME_KEY, next);
      } catch (e) {
        /* private mode — session only */
      }
      root.dispatchEvent(new CustomEvent('themechange'));
    });
  });

  /* ------------------------------------------------------------------------
     Nav — scrolled hairline, mobile disclosure, current section
     ------------------------------------------------------------------------ */
  var nav = document.querySelector('.nav');

  if (nav) {
    var ticking = false;
    var syncNav = function () {
      if (window.scrollY > 8) nav.setAttribute('data-scrolled', '');
      else nav.removeAttribute('data-scrolled');
      ticking = false;
    };
    on(
      window,
      'scroll',
      function () {
        if (!ticking) {
          ticking = true;
          requestAnimationFrame(syncNav);
        }
      },
      { passive: true }
    );
    syncNav();

    var toggle = nav.querySelector('[data-nav-toggle]');
    var links = nav.querySelector('.nav__links');

    if (toggle && links) {
      on(toggle, 'click', function () {
        var open = links.hasAttribute('data-open');
        if (open) links.removeAttribute('data-open');
        else links.setAttribute('data-open', '');
        toggle.setAttribute('aria-expanded', open ? 'false' : 'true');
      });

      each(links, 'a', function (a) {
        on(a, 'click', function () {
          links.removeAttribute('data-open');
          toggle.setAttribute('aria-expanded', 'false');
        });
      });

      on(document, 'keydown', function (e) {
        if (e.key === 'Escape' && links.hasAttribute('data-open')) {
          links.removeAttribute('data-open');
          toggle.setAttribute('aria-expanded', 'false');
          toggle.focus();
        }
      });
    }

    /* Scrollspy — only on pages whose nav points at in-page sections */
    var spy = [];
    each(nav, '.nav__link[href^="#"]', function (link) {
      var target = document.querySelector(link.getAttribute('href'));
      if (target) spy.push({ link: link, target: target });
    });

    if (spy.length && 'IntersectionObserver' in window) {
      var visible = new Set();
      var spyObserver = new IntersectionObserver(
        function (entries) {
          entries.forEach(function (entry) {
            if (entry.isIntersecting) visible.add(entry.target);
            else visible.delete(entry.target);
          });
          var current = null;
          spy.forEach(function (pair) {
            if (visible.has(pair.target)) current = current || pair;
          });
          spy.forEach(function (pair) {
            if (pair === current) pair.link.setAttribute('aria-current', 'true');
            else pair.link.removeAttribute('aria-current');
          });
        },
        { rootMargin: '-45% 0px -45% 0px' }
      );
      spy.forEach(function (pair) {
        spyObserver.observe(pair.target);
      });
    }
  }

  /* ------------------------------------------------------------------------
     Reveal on scroll — once, then the observer disconnects
     ------------------------------------------------------------------------ */
  (function () {
    var targets = list(document, '.reveal');
    if (!targets.length) return;

    if (!('IntersectionObserver' in window) || reduceMotion.matches) {
      targets.forEach(function (el) {
        el.setAttribute('data-shown', '');
      });
      return;
    }

    var remaining = targets.length;
    var observer = new IntersectionObserver(
      function (entries) {
        entries.forEach(function (entry) {
          if (!entry.isIntersecting) return;
          var el = entry.target;
          var group = list(el.parentElement || document, ':scope > .reveal');
          var i = Math.max(0, group.indexOf(el));
          el.style.transitionDelay = Math.min(i * 60, 300) + 'ms';
          el.setAttribute('data-shown', '');
          observer.unobserve(el);
          remaining -= 1;
          if (remaining <= 0) observer.disconnect();
        });
      },
      { threshold: 0.12, rootMargin: '0px 0px -5% 0px' }
    );

    targets.forEach(function (el) {
      observer.observe(el);
    });
  })();

  /* ------------------------------------------------------------------------
     Count-up for metric numerals
     ------------------------------------------------------------------------ */
  (function () {
    var nodes = list(document, '[data-count]');
    if (!nodes.length) return;

    if (!('IntersectionObserver' in window) || reduceMotion.matches) return; // final value already in the DOM

    var parse = function (text) {
      var m = /^\s*([0-9]+(?:,[0-9]{3})*(?:\.[0-9]+)?)(.*)$/.exec(text);
      if (!m) return null;
      var digits = m[1];
      return {
        value: parseFloat(digits.replace(/,/g, '')),
        decimals: (digits.split('.')[1] || '').length,
        grouped: digits.indexOf(',') !== -1,
        rest: m[2]
      };
    };

    var render = function (p, v) {
      var opts = { minimumFractionDigits: p.decimals, maximumFractionDigits: p.decimals };
      return (p.grouped ? v.toLocaleString('en-US', opts) : v.toFixed(p.decimals)) + p.rest;
    };

    var observer = new IntersectionObserver(
      function (entries) {
        entries.forEach(function (entry) {
          if (!entry.isIntersecting) return;
          var el = entry.target;
          observer.unobserve(el);

          /* Animate the number's own text node so sibling markup — the
             <span class="unit"> — survives. */
          var node = el.firstChild;
          if (!node || node.nodeType !== 3) return;
          var parsed = parse(node.nodeValue);
          if (!parsed) return;

          var start = performance.now();
          var dur = 900;
          var step = function (now) {
            var p = Math.min(1, (now - start) / dur);
            var eased = 1 - Math.pow(1 - p, 3);
            node.nodeValue = render(parsed, parsed.value * eased);
            if (p < 1) requestAnimationFrame(step);
            else node.nodeValue = render(parsed, parsed.value);
          };
          requestAnimationFrame(step);
        });
      },
      { threshold: 0.5 }
    );

    nodes.forEach(function (el) {
      observer.observe(el);
    });
  })();

  /* ------------------------------------------------------------------------
     Work index — discipline filters
     ------------------------------------------------------------------------ */
  (function () {
    var index = document.querySelector('[data-index]');
    if (!index) return;

    var rows = list(index, '.idx__row');

    var filterBar = document.querySelector('[data-filters]');
    if (filterBar) {
      var empty = document.querySelector('[data-index-empty]');
      var buttons = list(filterBar, '.filter');

      var applyFilter = function (tag) {
        var shown = 0;
        rows.forEach(function (row) {
          var tags = (row.getAttribute('data-tags') || '').split(/[\s,]+/);
          var match = tag === 'all' || tags.indexOf(tag) !== -1;
          if (match) {
            row.removeAttribute('hidden');
            shown += 1;
          } else {
            row.setAttribute('hidden', '');
          }
        });
        buttons.forEach(function (btn) {
          btn.setAttribute('aria-pressed', btn.getAttribute('data-filter') === tag ? 'true' : 'false');
        });
        if (empty) empty.hidden = shown !== 0;
      };

      buttons.forEach(function (btn) {
        var tag = btn.getAttribute('data-filter');
        if (tag && tag !== 'all') {
          var n = rows.filter(function (row) {
            return (row.getAttribute('data-tags') || '').split(/[\s,]+/).indexOf(tag) !== -1;
          }).length;
          var count = btn.querySelector('.filter__count');
          if (count) count.textContent = n;
        }
        on(btn, 'click', function () {
          applyFilter(btn.getAttribute('data-filter'));
        });
      });
    }
  })();

  /* ------------------------------------------------------------------------
     Copy to clipboard
     ------------------------------------------------------------------------ */
  each(document, '[data-copy]', function (btn) {
    var label = btn.querySelector('[data-copy-label]') || btn;
    var original = label.textContent;

    on(btn, 'click', function () {
      var text = btn.getAttribute('data-copy');
      var done = function () {
        btn.setAttribute('data-done', '');
        label.textContent = 'Copied';
        setTimeout(function () {
          btn.removeAttribute('data-done');
          label.textContent = original;
        }, 1400);
      };

      if (navigator.clipboard && navigator.clipboard.writeText) {
        navigator.clipboard.writeText(text).then(done, function () {
          label.textContent = text;
        });
      } else {
        label.textContent = text;
      }
    });
  });

  /* ------------------------------------------------------------------------
     Lightbox — every image on the page is one gallery: arrow through them,
     zoom in steps, drag to pan.
     ------------------------------------------------------------------------ */
  (function () {
    var triggers = list(document, 'a.shot[data-lb]');
    if (!triggers.length) return;

    var ICON = {
      close: '<path d="M6 6l12 12M18 6L6 18"/>',
      prev: '<path d="M15 5l-7 7 7 7"/>',
      next: '<path d="M9 5l7 7-7 7"/>',
      zoomIn: '<circle cx="11" cy="11" r="6.5"/><path d="M11 8.5v5M8.5 11h5M15.8 15.8L21 21"/>',
      zoomOut: '<circle cx="11" cy="11" r="6.5"/><path d="M8.5 11h5M15.8 15.8L21 21"/>'
    };

    function svg(paths) {
      return (
        '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" ' +
        'stroke-linecap="round" aria-hidden="true">' + paths + '</svg>'
      );
    }

    var items = triggers.map(function (a) {
      var inner = a.querySelector('img');
      return {
        src: a.getAttribute('href'),
        thumb: inner ? inner.getAttribute('src') : a.getAttribute('href'),
        caption: a.getAttribute('data-caption') || (inner ? inner.alt : ''),
        trigger: a
      };
    });

    var ZOOM_STEPS = [1, 1.6, 2.4, 3.5];

    var box = document.createElement('div');
    box.className = 'lb';
    box.setAttribute('role', 'dialog');
    box.setAttribute('aria-modal', 'true');
    box.setAttribute('aria-label', 'Image viewer');
    box.innerHTML =
      '<div class="lb__bar">' +
      '<span class="lb__count" data-lb-count></span>' +
      '<div class="lb__tools">' +
      '<button class="icon-btn" type="button" data-lb-zoomout aria-label="Zoom out">' + svg(ICON.zoomOut) + '</button>' +
      '<span class="lb__zoomval" data-lb-zoomval>100%</span>' +
      '<button class="icon-btn" type="button" data-lb-zoomin aria-label="Zoom in">' + svg(ICON.zoomIn) + '</button>' +
      '<button class="icon-btn" type="button" data-lb-close aria-label="Close image viewer">' + svg(ICON.close) + '</button>' +
      '</div></div>' +
      '<div class="lb__stage" data-lb-stage>' +
      '<button class="lb__nav lb__nav--prev" type="button" data-lb-prev aria-label="Previous image">' + svg(ICON.prev) + '</button>' +
      '<img alt="" data-lb-img>' +
      '<button class="lb__nav lb__nav--next" type="button" data-lb-next aria-label="Next image">' + svg(ICON.next) + '</button>' +
      '</div>' +
      '<div class="lb__foot">' +
      '<span data-lb-cap></span>' +
      '<span class="lb__hint">' +
      '<kbd>&larr;</kbd> <kbd>&rarr;</kbd> browse &nbsp;&middot;&nbsp; <kbd>+</kbd> <kbd>&minus;</kbd> zoom ' +
      '&nbsp;&middot;&nbsp; <kbd>Esc</kbd> close</span>' +
      '</div>' +
      '<div class="lb__strip" data-lb-strip></div>';
    document.body.appendChild(box);

    var img = box.querySelector('[data-lb-img]');
    var stage = box.querySelector('[data-lb-stage]');
    var cap = box.querySelector('[data-lb-cap]');
    var counter = box.querySelector('[data-lb-count]');
    var zoomVal = box.querySelector('[data-lb-zoomval]');
    var strip = box.querySelector('[data-lb-strip]');
    var btnPrev = box.querySelector('[data-lb-prev]');
    var btnNext = box.querySelector('[data-lb-next]');
    var btnClose = box.querySelector('[data-lb-close]');
    var btnIn = box.querySelector('[data-lb-zoomin]');
    var btnOut = box.querySelector('[data-lb-zoomout]');

    var current = 0;
    var zoomIdx = 0;
    var dots = [];

    var dialog = createDialog(box, {
      onClose: function () {
        zoomIdx = 0;
        applyZoom();
      },
      onKey: function (e) {
        if (e.key === 'ArrowRight') return show(current + 1);
        if (e.key === 'ArrowLeft') return show(current - 1);
        if (e.key === '+' || e.key === '=') return setZoom(zoomIdx + 1);
        if (e.key === '-' || e.key === '_') return setZoom(zoomIdx - 1);
        if (e.key === '0') return setZoom(0);
      }
    });

    var hide = dialog.close;

    /* filmstrip, only worth showing for a real set */
    if (items.length > 1) {
      items.forEach(function (item, i) {
        var dot = document.createElement('button');
        dot.type = 'button';
        dot.className = 'lb__dot';
        dot.setAttribute('aria-label', 'Image ' + (i + 1) + (item.caption ? ': ' + item.caption : ''));
        dot.innerHTML = '<img src="' + item.thumb + '" alt="">';
        on(dot, 'click', function () {
          show(i);
        });
        strip.appendChild(dot);
        dots.push(dot);
      });
    } else {
      strip.hidden = true;
      btnPrev.hidden = true;
      btnNext.hidden = true;
    }

    /* Fit the image to the stage, but never enlarge it more than 2x its own
       pixels — past that a small source is just a blurry big rectangle. */
    var MAX_UPSCALE = 2;

    function fitToStage() {
      if (!img.naturalWidth) return;
      var pad = 48;
      var sw = Math.max(120, stage.clientWidth - pad);
      var sh = Math.max(120, stage.clientHeight - pad);
      var fit = Math.min(sw / img.naturalWidth, sh / img.naturalHeight);
      var base = Math.min(fit, MAX_UPSCALE);
      img.style.width = Math.round(img.naturalWidth * base) + 'px';
      img.style.height = 'auto';
    }

    function applyZoom() {
      var z = ZOOM_STEPS[zoomIdx];
      img.style.scale = z;
      zoomVal.textContent = Math.round(z * 100) + '%';
      if (zoomIdx > 0) box.setAttribute('data-zoomed', '');
      else box.removeAttribute('data-zoomed');
      btnOut.disabled = zoomIdx === 0;
      btnIn.disabled = zoomIdx === ZOOM_STEPS.length - 1;
      if (zoomIdx === 0) {
        stage.scrollTop = 0;
        stage.scrollLeft = 0;
      }
    }

    function setZoom(i, origin) {
      var next = Math.max(0, Math.min(ZOOM_STEPS.length - 1, i));
      if (next === zoomIdx) return;
      zoomIdx = next;
      applyZoom();
      if (origin && zoomIdx > 0) {
        /* keep whatever the pointer was over roughly centred */
        requestAnimationFrame(function () {
          stage.scrollLeft = (stage.scrollWidth - stage.clientWidth) * origin.x;
          stage.scrollTop = (stage.scrollHeight - stage.clientHeight) * origin.y;
        });
      }
    }

    on(img, 'load', fitToStage);
    on(
      window,
      'resize',
      function () {
        if (dialog.isOpen()) fitToStage();
      },
      { passive: true }
    );

    function show(i) {
      current = (i + items.length) % items.length;
      var item = items[current];
      img.style.width = '';
      img.src = item.src;
      img.alt = item.caption || '';
      if (img.complete) fitToStage();
      cap.textContent = item.caption || '';
      counter.textContent = items.length > 1 ? String(current + 1).padStart(2, '0') + ' / ' + String(items.length).padStart(2, '0') : '';
      dots.forEach(function (d, n) {
        d.setAttribute('aria-current', n === current ? 'true' : 'false');
      });
      if (dots[current] && dots[current].scrollIntoView) {
        dots[current].scrollIntoView({ block: 'nearest', inline: 'center' });
      }
      zoomIdx = 0;
      applyZoom();
    }

    function open(i) {
      dialog.open();
      show(i);
      btnClose.focus();
    }

    items.forEach(function (item, i) {
      on(item.trigger, 'click', function (e) {
        e.preventDefault();
        open(i);
      });
    });

    on(btnClose, 'click', hide);
    on(btnPrev, 'click', function () {
      show(current - 1);
    });
    on(btnNext, 'click', function () {
      show(current + 1);
    });
    on(btnIn, 'click', function () {
      setZoom(zoomIdx + 1);
    });
    on(btnOut, 'click', function () {
      setZoom(zoomIdx - 1);
    });

    /* click the image to step zoom, centred on where you clicked */
    on(img, 'click', function (e) {
      var r = img.getBoundingClientRect();
      var origin = { x: (e.clientX - r.left) / r.width, y: (e.clientY - r.top) / r.height };
      setZoom(zoomIdx >= ZOOM_STEPS.length - 1 ? 0 : zoomIdx + 1, origin);
    });

    /* clicking the surround closes, but only when not zoomed in */
    on(stage, 'click', function (e) {
      if (e.target === stage && zoomIdx === 0) hide();
    });

    /* wheel zoom */
    on(
      stage,
      'wheel',
      function (e) {
        if (!dialog.isOpen()) return;
        if (!(e.ctrlKey || e.metaKey) && zoomIdx === 0) return;
        e.preventDefault();
        setZoom(zoomIdx + (e.deltaY < 0 ? 1 : -1));
      },
      { passive: false }
    );

    /* drag to pan once zoomed */
    var pan = null;
    on(img, 'pointerdown', function (e) {
      if (zoomIdx === 0) return;
      pan = { x: e.clientX, y: e.clientY, l: stage.scrollLeft, t: stage.scrollTop };
      box.setAttribute('data-panning', '');
      img.setPointerCapture(e.pointerId);
    });
    on(img, 'pointermove', function (e) {
      if (!pan) return;
      stage.scrollLeft = pan.l - (e.clientX - pan.x);
      stage.scrollTop = pan.t - (e.clientY - pan.y);
    });
    ['pointerup', 'pointercancel'].forEach(function (type) {
      on(img, type, function () {
        pan = null;
        box.removeAttribute('data-panning');
      });
    });

    applyZoom();
  })();

  /* ------------------------------------------------------------------------
     Code viewer — source opens here, never in a new tab

     A trigger is any element carrying [data-code]. The file is fetched when
     you click it, so the page never carries a stale copy of its own source.

       <a class="file" href="FK.py" data-code>…</a>
       <a href="https://github.com/u/r/blob/main/Train.py" data-code>…</a>
       <button data-code data-code-src="…" data-code-mark="def cos(">…</button>

     Optional attributes: data-code-src (overrides href), data-code-title,
     data-code-lang, data-code-mark (jump to the first line containing it).
     If the fetch fails the trigger falls back to its own href.
     ------------------------------------------------------------------------ */
  var JLCode = (function () {
    var LANG_BY_EXT = {
      py: 'python', pyw: 'python',
      cpp: 'cpp', cc: 'cpp', cxx: 'cpp', c: 'cpp', h: 'cpp', hpp: 'cpp', ino: 'cpp',
      js: 'js', mjs: 'js',
      json: 'json',
      md: 'markdown', markdown: 'markdown',
      pgn: 'pgn'
    };

    /* Every group inside a pattern must be non-capturing: the combined regex
       maps capture-group index back to token class by position. */
    var GRAMMAR = {
      python: [
        ['tok-c', '#[^\\n]*'],
        ['tok-s', '(?:[rbfuRBFU]{0,2})(?:\'\'\'[\\s\\S]*?\'\'\'|"""[\\s\\S]*?"""|\'(?:\\\\.|[^\'\\\\\\n])*\'|"(?:\\\\.|[^"\\\\\\n])*")'],
        ['tok-k', '\\b(?:False|None|True|and|as|assert|async|await|break|class|continue|def|del|elif|else|except|finally|for|from|global|if|import|in|is|lambda|nonlocal|not|or|pass|raise|return|try|while|with|yield)\\b'],
        ['tok-f', '\\b[A-Za-z_][A-Za-z0-9_]*(?=\\s*\\()'],
        ['tok-n', '\\b(?:0[xXbBoO][0-9a-fA-F_]+|\\d[\\d_]*(?:\\.\\d[\\d_]*)?(?:[eE][+-]?\\d+)?)\\b']
      ],
      cpp: [
        ['tok-c', '//[^\\n]*|/\\*[\\s\\S]*?\\*/'],
        ['tok-s', '"(?:\\\\.|[^"\\\\\\n])*"|\'(?:\\\\.|[^\'\\\\\\n])*\''],
        ['tok-k', '^[ \\t]*#[ \\t]*[a-z]+'],
        ['tok-k', '\\b(?:alignas|alignof|and|asm|auto|bool|break|case|catch|char|class|const|constexpr|continue|decltype|default|delete|do|double|else|enum|explicit|export|extern|false|float|for|friend|goto|if|inline|int|long|mutable|namespace|new|noexcept|nullptr|operator|or|private|protected|public|register|return|short|signed|sizeof|static|struct|switch|template|this|throw|true|try|typedef|typename|union|unsigned|using|virtual|void|volatile|while)\\b'],
        ['tok-f', '\\b[A-Za-z_][A-Za-z0-9_]*(?=\\s*\\()'],
        ['tok-n', '\\b(?:0[xX][0-9a-fA-F]+|\\d+(?:\\.\\d+)?(?:[eE][+-]?\\d+)?[fFuUlL]*)\\b']
      ],
      js: [
        ['tok-c', '//[^\\n]*|/\\*[\\s\\S]*?\\*/'],
        ['tok-s', '`(?:\\\\.|[^`\\\\])*`|"(?:\\\\.|[^"\\\\\\n])*"|\'(?:\\\\.|[^\'\\\\\\n])*\''],
        ['tok-k', '\\b(?:async|await|break|case|catch|class|const|continue|debugger|default|delete|do|else|export|extends|false|finally|for|function|if|import|in|instanceof|let|new|null|of|return|super|switch|this|throw|true|try|typeof|undefined|var|void|while|with|yield)\\b'],
        ['tok-f', '\\b[A-Za-z_$][A-Za-z0-9_$]*(?=\\s*\\()'],
        ['tok-n', '\\b(?:0[xX][0-9a-fA-F]+|\\d+(?:\\.\\d+)?(?:[eE][+-]?\\d+)?)\\b']
      ],
      json: [
        ['tok-f', '"(?:\\\\.|[^"\\\\])*"(?=\\s*:)'],
        ['tok-s', '"(?:\\\\.|[^"\\\\])*"'],
        ['tok-k', '\\b(?:true|false|null)\\b'],
        ['tok-n', '-?\\b\\d+(?:\\.\\d+)?(?:[eE][+-]?\\d+)?\\b']
      ],
      markdown: [
        ['tok-s', '```[\\s\\S]*?```|`[^`\\n]+`'],
        ['tok-k', '^#{1,6}[ \\t].*'],
        ['tok-c', '^[ \\t]*>.*'],
        ['tok-f', '\\[[^\\]\\n]*\\]\\([^)\\n]*\\)'],
        ['tok-n', '^[ \\t]*(?:[-*+]|\\d+\\.)(?=[ \\t])']
      ],
      /* Chess notation: tag pairs read as structure, annotations as comments */
      pgn: [
        ['tok-c', '\\{[^}]*\\}|;[^\\n]*'],
        ['tok-k', '^\\[[^\\]\\n]*\\]'],
        ['tok-f', '1-0|0-1|1/2-1/2'],
        ['tok-n', '\\b\\d+\\.(?:\\.\\.)?']
      ]
    };

    function esc(s) {
      return s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
    }

    function langFor(url, override) {
      if (override) return override;
      var ext = (url.split(/[?#]/)[0].split('.').pop() || '').toLowerCase();
      return LANG_BY_EXT[ext] || 'text';
    }

    /* GitHub blob pages are HTML. The raw host serves the file itself and
       sends access-control-allow-origin: *, so it is the one we fetch. */
    function rawUrl(url) {
      var m = /^https?:\/\/github\.com\/([^/]+)\/([^/]+)\/blob\/(.+)$/.exec(url);
      return m ? 'https://raw.githubusercontent.com/' + m[1] + '/' + m[2] + '/' + m[3] : url;
    }

    /* Highlight to an array of per-line HTML. Tokens that span newlines are
       split and re-wrapped so every line is independently well-formed. */
    function highlight(src, lang) {
      var rules = GRAMMAR[lang];
      var lines = [''];

      function emit(text, cls) {
        if (!text) return;
        var parts = text.split('\n');
        for (var i = 0; i < parts.length; i++) {
          if (i > 0) lines.push('');
          if (!parts[i]) continue;
          lines[lines.length - 1] += cls
            ? '<span class="' + cls + '">' + esc(parts[i]) + '</span>'
            : esc(parts[i]);
        }
      }

      if (!rules) {
        emit(src, null);
        return lines;
      }

      var re = new RegExp(
        rules
          .map(function (r) {
            return '(' + r[1] + ')';
          })
          .join('|'),
        'gm'
      );

      var last = 0;
      var m;
      while ((m = re.exec(src)) !== null) {
        if (m[0] === '') {
          re.lastIndex += 1;
          continue;
        }
        emit(src.slice(last, m.index), null);
        var cls = null;
        for (var i = 1; i < m.length; i++) {
          if (m[i] !== undefined) {
            cls = rules[i - 1][0];
            break;
          }
        }
        emit(m[0], cls);
        last = m.index + m[0].length;
      }
      emit(src.slice(last), null);
      return lines;
    }

    function bytes(text) {
      var n = text.length;
      try {
        n = new TextEncoder().encode(text).length;
      } catch (e) {
        /* older engine — character count is close enough for a size hint */
      }
      return n < 1024 ? n + ' B' : (n / 1024).toFixed(1) + ' KB';
    }

    /* ---- shell ---- */
    var box = null;
    var dialog = null;
    var elTitle, elMeta, elBody, elSrc, btnCopy, btnRaw, btnWrap, btnClose;
    var currentText = '';
    var cache = {};
    var inflight = {};

    /* One fetch per file per page, shared by the viewer and by the live card
       previews. The DSP page has ten cards drawn from three files, so without
       the in-flight map opening the page would fire ten requests for three
       resources. */
    function load(url) {
      if (cache[url]) return Promise.resolve(cache[url]);
      if (inflight[url]) return inflight[url];

      inflight[url] = fetch(url, { cache: 'no-cache' })
        .then(function (res) {
          if (!res.ok) throw new Error('HTTP ' + res.status);
          return res.text();
        })
        .then(function (text) {
          cache[url] = text;
          delete inflight[url];
          return text;
        }, function (err) {
          delete inflight[url];
          throw err;
        });

      return inflight[url];
    }

    function build() {
      box = document.createElement('div');
      box.className = 'cv';
      box.setAttribute('role', 'dialog');
      box.setAttribute('aria-modal', 'true');
      box.setAttribute('aria-label', 'Source viewer');
      box.innerHTML =
        '<div class="cv__panel">' +
        '<div class="cv__head">' +
        '<div class="cv__id"><span class="cv__title" data-cv-title></span>' +
        '<span class="cv__meta" data-cv-meta></span></div>' +
        '<div class="cv__actions">' +
        '<button class="control-btn" type="button" data-cv-wrap aria-pressed="false">Wrap</button>' +
        '<button class="control-btn" type="button" data-cv-copy>Copy</button>' +
        '<a class="control-btn" data-cv-raw target="_blank" rel="noopener noreferrer">Raw &#8599;</a>' +
        '<button class="control-btn" type="button" data-cv-close>Close</button>' +
        '</div></div>' +
        '<div class="cv__body" data-cv-body tabindex="0"></div>' +
        '<div class="cv__foot"><span class="cv__src" data-cv-srclabel></span>' +
        '<span class="cv__hint"><kbd>Esc</kbd> close</span></div>' +
        '</div>';
      document.body.appendChild(box);

      elTitle = box.querySelector('[data-cv-title]');
      elMeta = box.querySelector('[data-cv-meta]');
      elBody = box.querySelector('[data-cv-body]');
      elSrc = box.querySelector('[data-cv-srclabel]');
      btnCopy = box.querySelector('[data-cv-copy]');
      btnRaw = box.querySelector('[data-cv-raw]');
      btnWrap = box.querySelector('[data-cv-wrap]');
      btnClose = box.querySelector('[data-cv-close]');

      dialog = createDialog(box);

      on(btnClose, 'click', close);
      on(box, 'click', function (e) {
        if (e.target === box) close();
      });

      on(btnWrap, 'click', function () {
        var wrap = box.hasAttribute('data-wrap');
        if (wrap) box.removeAttribute('data-wrap');
        else box.setAttribute('data-wrap', '');
        btnWrap.setAttribute('aria-pressed', wrap ? 'false' : 'true');
      });

      on(btnCopy, 'click', function () {
        if (!currentText) return;
        var restore = function () {
          setTimeout(function () {
            btnCopy.textContent = 'Copy';
          }, 1400);
        };
        if (navigator.clipboard && navigator.clipboard.writeText) {
          navigator.clipboard.writeText(currentText).then(
            function () {
              btnCopy.textContent = 'Copied';
              restore();
            },
            function () {
              btnCopy.textContent = 'Press ⌘C';
              restore();
            }
          );
        } else {
          btnCopy.textContent = 'Press ⌘C';
          restore();
        }
      });

    }

    function state(kind, message, href) {
      elBody.innerHTML =
        '<div class="cv__state">' +
        '<p>' + esc(message) + '</p>' +
        (href
          ? '<a class="control-btn" href="' + esc(href) + '" target="_blank" rel="noopener noreferrer">Open the file &#8599;</a>'
          : '') +
        '</div>';
      elBody.setAttribute('data-state', kind);
    }

    function paint(text, lang, mark) {
      currentText = text;
      var normalized = text.replace(/\r\n?/g, '\n');
      var rawLines = normalized.split('\n');
      /* a trailing newline is a terminator, not an extra line */
      if (rawLines.length > 1 && rawLines[rawLines.length - 1] === '') rawLines.pop();

      var painted = highlight(normalized, lang);
      var markIdx = -1;
      var rows = [];

      for (var i = 0; i < rawLines.length; i++) {
        var isMark = false;
        if (mark && markIdx === -1 && rawLines[i].indexOf(mark) !== -1) {
          isMark = true;
          markIdx = i;
        }
        rows.push(
          '<span class="cv__row"' + (isMark ? ' data-mark' : '') + '>' +
          '<span class="cv__n">' + (i + 1) + '</span>' +
          '<span class="cv__t">' + (painted[i] || '') + '</span>' +
          '</span>'
        );
      }

      elBody.removeAttribute('data-state');
      elBody.innerHTML = '<pre class="cv__pre">' + rows.join('') + '</pre>';
      elMeta.textContent =
        lang + ' · ' + rawLines.length + ' line' + (rawLines.length === 1 ? '' : 's') + ' · ' + bytes(text);

      if (markIdx > -1) {
        var row = elBody.querySelector('.cv__row[data-mark]');
        if (row) {
          /* put the marked line near the top, with a little context above it */
          elBody.scrollTop = Math.max(0, row.offsetTop - elBody.clientHeight * 0.25);
        }
      } else {
        elBody.scrollTop = 0;
      }
      elBody.scrollLeft = 0;
    }

    function close() {
      if (dialog) dialog.close();
    }

    /* Content is set on every call, but the dialog only opens once — so
       opening the viewer over an already-open viewer swaps the file without
       losing the element focus has to return to. */
    function open(opts) {
      if (!box) build();
      var url = opts.src ? rawUrl(opts.src) : '';
      var lang = langFor(opts.src || opts.title || '', opts.lang);

      dialog.open();

      elTitle.textContent = opts.title || (url ? url.split('/').pop() : 'Source');
      elMeta.textContent = '';
      btnCopy.textContent = 'Copy';
      box.removeAttribute('data-wrap');
      btnWrap.setAttribute('aria-pressed', 'false');

      if (url) {
        btnRaw.href = url;
        btnRaw.hidden = false;
        /* the footer says where this actually came from, which for a local
           file is its path on the site rather than the bare filename */
        var display = url;
        try {
          var u = new URL(url, location.href);
          display = u.host === location.host ? u.pathname : u.host + u.pathname;
        } catch (e) {
          /* keep the raw string */
        }
        elSrc.textContent = opts.label || decodeURI(display);
      } else {
        btnRaw.removeAttribute('href');
        btnRaw.hidden = true;
        elSrc.textContent = opts.label || '';
      }

      btnClose.focus();

      if (typeof opts.text === 'string') {
        paint(opts.text, lang, opts.mark);
        return;
      }

      currentText = '';
      state('loading', 'Loading …');

      load(url).then(
        function (text) {
          if (!dialog.isOpen()) return;
          paint(text, lang, opts.mark);
        },
        function (err) {
          if (!dialog.isOpen()) return;
          state(
            'error',
            'Could not load this file (' + err.message + '). It is still readable at the source.',
            url
          );
          elMeta.textContent = 'unavailable';
        }
      );
    }

    /* ---- declarative triggers ---- */
    each(document, '[data-code]', function (el) {
      on(el, 'click', function (e) {
        /* Real links keep their href, so a modified click should still open
           the file in a tab. A <button> has no such meaning, so it always
           opens the viewer. */
        var isLink = el.tagName === 'A' && el.getAttribute('href');
        if (isLink && (e.metaKey || e.ctrlKey || e.shiftKey || e.altKey || e.button !== 0)) return;

        var src = el.getAttribute('data-code-src') || el.getAttribute('href') || '';
        if (!src) return;
        e.preventDefault();
        open({
          src: src,
          title: el.getAttribute('data-code-title') || src.split(/[?#]/)[0].split('/').pop(),
          lang: el.getAttribute('data-code-lang') || null,
          mark: el.getAttribute('data-code-mark') || null,
          label: el.getAttribute('data-code-label') || null
        });
      });
    });

    return {
      open: open,
      close: close,
      /* exposed so the live card previews below reuse this file's fetching,
         URL rewriting and highlighting instead of growing a second copy */
      load: load,
      rawUrl: rawUrl,
      langFor: langFor,
      highlight: highlight
    };
  })();

  window.JLCode = JLCode;

  /* ------------------------------------------------------------------------
     Live code previews

     A card that links to a function shows a few lines of that function. Those
     lines used to be typed into the HTML by hand, which is the same mistake
     the code viewer exists to avoid, and it had already gone wrong: the card
     marked `def sine` was showing `def square`, and the one marked `def fft`
     was showing `fftorganize`. A preview that is maintained separately from
     the thing it previews is a preview that lies.

     So the preview is now read out of the file at the mark the card already
     carries. The markup keeps its hand-written lines and they stay visible
     until real ones arrive, so a reader with no network, or a moved function,
     sees the old preview rather than an empty box.
     ------------------------------------------------------------------------ */
  (function () {
    var cards = list(document, '[data-code-src][data-code-mark]').filter(function (el) {
      return el.querySelector('.fn-card__preview code');
    });
    if (!cards.length || typeof fetch !== 'function') return;

    var LINES = 3; // the signature plus two statements, which is what fits

    /* Blank lines and comment-only lines are skipped. Taking three consecutive
       lines from a mark mostly yields a signature followed by a blank and a
       `# defines variables`, which tells a reader nothing. */
    function excerpt(text, mark) {
      var lines = text.replace(/\r\n?/g, '\n').split('\n');
      var start = -1;
      for (var i = 0; i < lines.length; i++) {
        if (lines[i].indexOf(mark) !== -1) { start = i; break; }
      }
      if (start === -1) return null;

      var out = [lines[start].replace(/\s+$/, '')];
      for (var j = start + 1; j < lines.length && out.length < LINES; j++) {
        var trimmed = lines[j].trim();
        if (!trimmed) continue;
        if (trimmed.charAt(0) === '#' || trimmed.slice(0, 2) === '//') continue;
        out.push(lines[j].replace(/\s+$/, ''));
      }
      if (out.length < 2) return null;

      /* Drop the indentation the body shares so a nested function does not
         arrive pinned to the right-hand side of a narrow card. */
      var pad = Infinity;
      for (var k = 1; k < out.length; k++) {
        if (!out[k].trim()) continue;
        pad = Math.min(pad, out[k].length - out[k].replace(/^\s+/, '').length);
      }
      if (pad === Infinity) pad = 0;
      for (var m = 1; m < out.length; m++) out[m] = out[m].slice(pad);

      return out;
    }

    function fill(card) {
      var host = card.querySelector('.fn-card__preview code');
      var src = card.getAttribute('data-code-src');
      var mark = card.getAttribute('data-code-mark');
      if (!host || !src || !mark) return;

      var url = JLCode.rawUrl(src);

      JLCode.load(url).then(function (text) {
        var lines = excerpt(text, mark);
        if (!lines) {
          /* The function was renamed or removed, so the card's mark no longer
             finds anything. A reader should not be shown a warning about the
             author's bookkeeping, and the hand-written lines are still there,
             so this goes to the console where the author will see it. */
          card.setAttribute('data-preview', 'stale');
          if (window.console && console.warn) {
            console.warn('live preview: mark ' + JSON.stringify(mark) + ' not found in ' + url);
          }
          return;
        }
        var painted = JLCode.highlight(lines.join('\n'), JLCode.langFor(src, card.getAttribute('data-code-lang')));
        host.innerHTML = painted.join('\n');
        card.setAttribute('data-preview', 'live');
      }, function () {
        /* offline, rate-limited, or the repo went private. The hand-written
           lines are still sitting in the markup, so leave them there. */
        card.setAttribute('data-preview', 'offline');
      });
    }

    if (!('IntersectionObserver' in window)) {
      cards.forEach(fill);
      return;
    }

    var remaining = cards.length;
    var observer = new IntersectionObserver(function (entries) {
      entries.forEach(function (entry) {
        if (!entry.isIntersecting) return;
        observer.unobserve(entry.target);
        remaining -= 1;
        fill(entry.target);
        if (remaining <= 0) observer.disconnect();
      });
    }, { rootMargin: '300px' });

    cards.forEach(function (el) { observer.observe(el); });
  })();

  /* ------------------------------------------------------------------------
     Prev / next project by arrow key
     ------------------------------------------------------------------------ */
  (function () {
    var pager = document.querySelector('.pager');
    if (!pager) return;

    var next = pager.querySelector('.pager__link--next');
    var prev = pager.querySelector('.pager__link:not(.pager__link--next)');
    if (!prev && !next) return;

    /* The footer already advertises the one keyboard trick this site has;
       on a project page there are two, so say so. */
    var hint = document.querySelector('.hint');
    if (hint) {
      hint.insertAdjacentHTML('afterbegin', '<kbd>&larr;</kbd> <kbd>&rarr;</kbd> project &nbsp;&middot;&nbsp; ');
    }

    on(document, 'keydown', function (e) {
      if (e.metaKey || e.ctrlKey || e.altKey || e.shiftKey) return;
      if (root.hasAttribute('data-overlay')) return;
      var tag = (e.target.tagName || '').toLowerCase();
      if (tag === 'input' || tag === 'textarea' || tag === 'select' || e.target.isContentEditable) return;

      if (e.key === 'ArrowLeft' && prev) {
        e.preventDefault();
        window.location.href = prev.href;
      } else if (e.key === 'ArrowRight' && next) {
        e.preventDefault();
        window.location.href = next.href;
      }
    });
  })();

  /* ------------------------------------------------------------------------
     "press jl" — blueprint layout guides
     ------------------------------------------------------------------------ */
  (function () {
    var overlay = document.createElement('div');
    overlay.className = 'bp';
    overlay.setAttribute('aria-hidden', 'true');
    overlay.innerHTML = '<span class="bp__note">Layout guides on — press jl to hide</span>';
    document.body.appendChild(overlay);

    each(document, '.rail', function (rail) {
      rail.setAttribute('data-measure', Math.round(rail.getBoundingClientRect().width) + 'px rail');
    });

    var buffer = '';
    on(document, 'keydown', function (e) {
      var tag = (e.target.tagName || '').toLowerCase();
      if (tag === 'input' || tag === 'textarea' || tag === 'select' || e.target.isContentEditable) return;
      if (e.metaKey || e.ctrlKey || e.altKey) return;
      /* a dialog is open — its own keys own the keyboard */
      if (root.hasAttribute('data-overlay')) return;
      if (e.key.length !== 1) return;

      buffer = (buffer + e.key.toLowerCase()).slice(-2);
      if (buffer === 'jl') {
        if (root.hasAttribute('data-bp')) root.removeAttribute('data-bp');
        else root.setAttribute('data-bp', '');
        buffer = '';
      }
    });
  })();

  /* ------------------------------------------------------------------------
     Hero signature — three-link planar arm solving IK toward the pointer
     ------------------------------------------------------------------------ */
  (function () {
    var canvas = document.querySelector('[data-arm]');
    if (!canvas || !canvas.getContext) return;

    var ctx = canvas.getContext('2d');
    var readout = document.querySelector('[data-arm-readout]');

    var LINKS = [0.42, 0.34, 0.24]; // fractions of the reach radius
    var angles = [-0.55, 0.85, 0.7];
    var trail = [];
    var TRAIL_MAX = 90;

    var w = 0;
    var h = 0;
    var originX = 0;
    var originY = 0;
    var reach = 0;

    var target = { x: 0, y: 0 };
    var pointerTarget = null;
    var lastPointer = 0;
    var t0 = performance.now();

    var ink = { fg: '#f4f1ec', muted: '#a5a09a', faint: '#847f78', line: 'rgba(244,241,236,0.1)', accent: '#ff5a1f' };

    function readInk() {
      var s = getComputedStyle(root);
      ink.fg = s.getPropertyValue('--fg').trim() || ink.fg;
      ink.muted = s.getPropertyValue('--fg-muted').trim() || ink.muted;
      ink.faint = s.getPropertyValue('--fg-faint').trim() || ink.faint;
      ink.line = s.getPropertyValue('--line').trim() || ink.line;
      ink.accent = s.getPropertyValue('--accent').trim() || ink.accent;
    }

    function resize() {
      var box = canvas.getBoundingClientRect();
      if (!box.width) return;
      var dpr = Math.min(window.devicePixelRatio || 1, 2);
      w = box.width;
      h = box.height;
      canvas.width = Math.round(w * dpr);
      canvas.height = Math.round(h * dpr);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      originX = w * 0.5;
      originY = h * 0.9;
      /* the half-disc is 2:1, so let whichever axis binds set the radius */
      reach = Math.min(w * 0.46, h * 0.84);
      trail.length = 0;
    }

    function fk(a) {
      var pts = [{ x: originX, y: originY }];
      var acc = 0;
      for (var i = 0; i < LINKS.length; i++) {
        acc += a[i];
        var len = LINKS[i] * reach;
        pts.push({ x: pts[i].x + Math.cos(acc) * len, y: pts[i].y - Math.sin(acc) * len });
      }
      return pts;
    }

    /* Cyclic coordinate descent, damped so the settle reads as motion */
    function solve(iterations, damping) {
      for (var it = 0; it < iterations; it++) {
        var pts = fk(angles);
        var end = pts[pts.length - 1];
        for (var i = LINKS.length - 1; i >= 0; i--) {
          var joint = pts[i];
          var ex = end.x - joint.x;
          var ey = end.y - joint.y;
          var tx = target.x - joint.x;
          var ty = target.y - joint.y;
          var cross = ex * ty - ey * tx;
          var dot = ex * tx + ey * ty;
          if (!cross && !dot) continue;
          var delta = -Math.atan2(cross, dot) * damping;
          angles[i] += Math.max(-0.16, Math.min(0.16, delta));

          /* Joint limits: the shoulder stays above its base, the rest can't fold flat */
          if (i === 0) angles[0] = Math.max(0.12, Math.min(Math.PI - 0.12, angles[0]));
          else angles[i] = Math.max(-2.5, Math.min(2.5, angles[i]));

          pts = fk(angles);
          end = pts[pts.length - 1];
        }
      }
      return fk(angles);
    }

    /* Pointer input is pulled into the reachable half-disc so the arm never flails */
    function clampToWorkspace(x, y) {
      var dx = x - originX;
      var dy = Math.min(y - originY, -reach * 0.04);
      var d = Math.hypot(dx, dy);
      var max = reach * 0.985;
      var min = reach * 0.2;
      if (d > max) {
        dx *= max / d;
        dy *= max / d;
      } else if (d < min && d > 0) {
        dx *= min / d;
        dy *= min / d;
      }
      return { x: originX + dx, y: originY + dy };
    }

    /* Keeps the idle target inside the reachable half-disc */
    function idleTarget(now) {
      var s = (now - t0) / 1000;
      var ang = Math.PI * (0.12 + 0.76 * (0.5 + 0.5 * Math.sin(s * 0.21)));
      var rad = reach * (0.55 + 0.33 * Math.sin(s * 0.33 + 1.1));
      return { x: originX + Math.cos(ang) * rad, y: originY - Math.sin(ang) * rad };
    }

    function draw(pts) {
      ctx.clearRect(0, 0, w, h);

      var end = pts[pts.length - 1];

      /* reachable workspace — upper half-disc */
      ctx.lineWidth = 1;
      ctx.strokeStyle = ink.line;
      ctx.setLineDash([]);
      ctx.beginPath();
      ctx.arc(originX, originY, reach, Math.PI, 0);
      ctx.stroke();

      /* inner ring at the first joint's radius, for scale */
      ctx.beginPath();
      ctx.arc(originX, originY, reach * LINKS[0], Math.PI, 0);
      ctx.stroke();

      /* ground rule + ticks */
      ctx.beginPath();
      ctx.moveTo(originX - reach, originY);
      ctx.lineTo(originX + reach, originY);
      ctx.stroke();

      ctx.strokeStyle = ink.line;
      for (var t = -4; t <= 4; t++) {
        var tickX = originX + (reach / 4) * t;
        ctx.beginPath();
        ctx.moveTo(tickX, originY);
        ctx.lineTo(tickX, originY + (t % 2 === 0 ? 7 : 4));
        ctx.stroke();
      }

      /* vertical axis */
      ctx.setLineDash([3, 5]);
      ctx.beginPath();
      ctx.moveTo(originX, originY);
      ctx.lineTo(originX, originY - reach);
      ctx.stroke();

      /* projection of the end effector onto both axes */
      ctx.strokeStyle = hexToRgba(ink.accent, 0.32);
      ctx.beginPath();
      ctx.moveTo(end.x, end.y);
      ctx.lineTo(end.x, originY);
      ctx.moveTo(end.x, end.y);
      ctx.lineTo(originX, end.y);
      ctx.stroke();
      ctx.setLineDash([]);

      /* end-effector trail */
      if (trail.length > 1) {
        ctx.lineWidth = 1;
        for (var i = 1; i < trail.length; i++) {
          ctx.strokeStyle = hexToRgba(ink.accent, (i / trail.length) * 0.55);
          ctx.beginPath();
          ctx.moveTo(trail[i - 1].x, trail[i - 1].y);
          ctx.lineTo(trail[i].x, trail[i].y);
          ctx.stroke();
        }
      }

      /* target ring — the effector dot settles inside it */
      ctx.lineWidth = 1;
      ctx.strokeStyle = hexToRgba(ink.accent, 0.6);
      ctx.beginPath();
      ctx.arc(target.x, target.y, 8, 0, Math.PI * 2);
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(target.x - 12, target.y);
      ctx.lineTo(target.x - 4, target.y);
      ctx.moveTo(target.x + 4, target.y);
      ctx.lineTo(target.x + 12, target.y);
      ctx.stroke();

      /* links */
      ctx.strokeStyle = ink.fg;
      ctx.lineWidth = 1.75;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(pts[0].x, pts[0].y);
      for (var j = 1; j < pts.length; j++) ctx.lineTo(pts[j].x, pts[j].y);
      ctx.stroke();

      /* joints */
      var hole = root.getAttribute('data-theme') === 'light' ? '#fdfcfa' : '#0e0d0c';
      for (var k = 1; k < pts.length; k++) {
        var last = k === pts.length - 1;
        ctx.beginPath();
        ctx.arc(pts[k].x, pts[k].y, last ? 4 : 3.5, 0, Math.PI * 2);
        ctx.fillStyle = last ? ink.accent : hole;
        ctx.fill();
        ctx.strokeStyle = last ? ink.accent : ink.muted;
        ctx.lineWidth = 1.25;
        ctx.stroke();
      }

      /* base pedestal */
      ctx.strokeStyle = ink.faint;
      ctx.lineWidth = 1.25;
      ctx.beginPath();
      ctx.moveTo(originX - 13, originY + 11);
      ctx.lineTo(originX, originY);
      ctx.lineTo(originX + 13, originY + 11);
      ctx.closePath();
      ctx.stroke();
      ctx.beginPath();
      ctx.arc(originX, originY, 3.5, 0, Math.PI * 2);
      ctx.fillStyle = hole;
      ctx.fill();
      ctx.strokeStyle = ink.muted;
      ctx.stroke();
    }

    function hexToRgba(color, alpha) {
      var hex = color.replace('#', '');
      if (hex.length === 3) hex = hex[0] + hex[0] + hex[1] + hex[1] + hex[2] + hex[2];
      if (!/^[0-9a-f]{6}$/i.test(hex)) return color;
      var n = parseInt(hex, 16);
      return 'rgba(' + ((n >> 16) & 255) + ',' + ((n >> 8) & 255) + ',' + (n & 255) + ',' + alpha + ')';
    }

    var qOut = [
      document.querySelector('[data-arm-q1]'),
      document.querySelector('[data-arm-q2]'),
      document.querySelector('[data-arm-q3]')
    ];

    function report(pts) {
      if (readout) {
        var end = pts[pts.length - 1];
        readout.textContent =
          'x ' + ((end.x - originX) / reach).toFixed(2) + '  y ' + ((originY - end.y) / reach).toFixed(2);
      }
      for (var i = 0; i < qOut.length; i++) {
        if (qOut[i]) qOut[i].textContent = ((angles[i] * 180) / Math.PI).toFixed(1) + '°';
      }
    }

    var raf = 0;
    var running = false;

    function loop(now) {
      raf = 0;
      if (pointerTarget && now - lastPointer < 2600) {
        target.x += (pointerTarget.x - target.x) * 0.2;
        target.y += (pointerTarget.y - target.y) * 0.2;
      } else {
        pointerTarget = null;
        var idle = idleTarget(now);
        target.x += (idle.x - target.x) * 0.045;
        target.y += (idle.y - target.y) * 0.045;
      }

      var pts = solve(2, 0.34);
      var end = pts[pts.length - 1];
      trail.push({ x: end.x, y: end.y });
      if (trail.length > TRAIL_MAX) trail.shift();

      draw(pts);
      report(pts);
      if (running) raf = requestAnimationFrame(loop);
    }

    function start() {
      if (running || reduceMotion.matches) return;
      running = true;
      raf = requestAnimationFrame(loop);
    }

    function stop() {
      running = false;
      if (raf) cancelAnimationFrame(raf);
      raf = 0;
    }

    function staticFrame() {
      angles = [-0.35, 0.9, 0.55];
      var pts = fk(angles);
      target.x = pts[pts.length - 1].x;
      target.y = pts[pts.length - 1].y;
      draw(pts);
      report(pts);
    }

    readInk();
    resize();
    target = idleTarget(performance.now());
    staticFrame(); /* draw one frame immediately — the panel is never blank */

    if ('ResizeObserver' in window) {
      var sizeTick = false;
      new ResizeObserver(function () {
        if (sizeTick) return;
        sizeTick = true;
        requestAnimationFrame(function () {
          sizeTick = false;
          resize();
          if (!running) staticFrame();
        });
      }).observe(canvas);
    } else {
      on(
        window,
        'resize',
        function () {
          resize();
          if (!running) staticFrame();
        },
        { passive: true }
      );
    }

    on(root, 'themechange', function () {
      readInk();
      if (reduceMotion.matches) staticFrame();
    });

    if (finePointer.matches) {
      on(
        canvas,
        'pointermove',
        function (e) {
          if (reduceMotion.matches) return;
          var box = canvas.getBoundingClientRect();
          pointerTarget = clampToWorkspace(e.clientX - box.left, e.clientY - box.top);
          lastPointer = performance.now();
        },
        { passive: true }
      );
    }

    /* Visibility is handled by the browser: rAF does not fire in a hidden tab,
       so intersection alone decides whether the loop is live. */
    if ('IntersectionObserver' in window) {
      new IntersectionObserver(function (entries) {
        entries.forEach(function (entry) {
          if (entry.isIntersecting) start();
          else stop();
        });
      }).observe(canvas);
    } else {
      start();
    }

    reduceMotion.addEventListener('change', function () {
      if (reduceMotion.matches) {
        stop();
        staticFrame();
      } else {
        start();
      }
    });
  })();

  /* ------------------------------------------------------------------------
     Footer year
     ------------------------------------------------------------------------ */
  each(document, '[data-year]', function (el) {
    el.textContent = new Date().getFullYear();
  });
})();
