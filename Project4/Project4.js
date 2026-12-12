/* ==========================================================================
   Project 04 — market arbitrage bot, signal feed.

   The real bot polls the live bazaar API. This panel runs the same decision
   rules against a synthetic order book instead, for two reasons: an API key
   has no business being shipped to a visitor's browser, and a demo that
   depends on a third-party endpoint staying up is a demo that breaks.

   The thresholds, the watch-list bookkeeping and the message set are the
   ones from the Python version.
   ========================================================================== */
(function () {
  'use strict';

  var out = document.getElementById('bot-output');
  if (!out) return;

  /* --- thresholds, straight from the Python --- */
  var DROP = 0.01; // 1% fall below the previous print triggers a buy
  var RISE = 0.01; // 1% rise above it triggers a sell
  var MARGIN = 0.05; // 5% spread widening is its own signal
  var TICK_MS = 1500;
  var MAX_LINES = 60;

  var ITEMS = [
    { id: 'ENCHANTED_DIAMOND', sell: 122400, spread: 0.042 },
    { id: 'SUPERIOR_FRAGMENT', sell: 2148000, spread: 0.061 },
    { id: 'ENCHANTED_LAPIS_BLOCK', sell: 42800, spread: 0.035 },
    { id: 'HYPER_CATALYST', sell: 1904000, spread: 0.058 },
    { id: 'ENCHANTED_REDSTONE_BLOCK', sell: 63500, spread: 0.031 },
    { id: 'TARANTULA_WEB', sell: 1240, spread: 0.072 },
    { id: 'ENCHANTED_CARROT', sell: 8760, spread: 0.028 },
    { id: 'GRAND_EXP_BOTTLE', sell: 178000, spread: 0.045 },
    { id: 'REVENANT_VISCERA', sell: 96400, spread: 0.055 },
    { id: 'ENCHANTED_QUARTZ_BLOCK', sell: 51200, spread: 0.033 },
    { id: 'REFINED_MINERAL', sell: 3620000, spread: 0.068 },
    { id: 'PLASMA_BUCKET', sell: 12800000, spread: 0.081 }
  ];

  /* Lehmer generator — deterministic, and 2^31 * 48271 stays inside the
     double-precision safe-integer range, which a 1103515245 multiplier does not. */
  var seed = 20260730;
  function rnd() {
    seed = (seed * 48271) % 2147483647;
    return seed / 2147483647;
  }

  var state = ITEMS.map(function (item) {
    return {
      id: item.id,
      sell: item.sell,
      prev: item.sell,
      spread: item.spread,
      prevSpread: item.spread
    };
  });
  var watching = [];

  function fmt(n) {
    if (n >= 1e6) return (n / 1e6).toFixed(2) + 'M';
    if (n >= 1e3) return (n / 1e3).toFixed(1) + 'k';
    return n.toFixed(0);
  }

  var clock = new Date(2026, 6, 30, 14, 2, 11);

  function stamp() {
    clock = new Date(clock.getTime() + TICK_MS + Math.round(rnd() * 400));
    return (
      String(clock.getHours()).padStart(2, '0') +
      ':' +
      String(clock.getMinutes()).padStart(2, '0') +
      ':' +
      String(clock.getSeconds()).padStart(2, '0')
    );
  }

  function emit(kind, tag, text) {
    var line = document.createElement('div');
    line.className = 'log__line log__line--' + kind;
    if (kind === 'sys') {
      line.innerHTML = '<span class="log__t">' + stamp() + '</span><span class="log__tag">' + text + '</span>';
    } else {
      line.innerHTML =
        '<span class="log__t">' + stamp() + '</span>' +
        '<span class="log__tag">' + tag + '</span>' +
        '<span>' + text + '</span>';
    }
    out.prepend(line);
    while (out.children.length > MAX_LINES) out.removeChild(out.lastChild);
  }

  /* --- price evolution: random walk with occasional shocks --- */
  function step(s) {
    s.prev = s.sell;
    s.prevSpread = s.spread;

    var drift = (rnd() - 0.5) * 0.008;
    if (rnd() < 0.06) drift -= 0.02 + rnd() * 0.06; // sell-off
    else if (rnd() < 0.05) drift += 0.015 + rnd() * 0.04; // squeeze

    s.sell = Math.max(1, s.sell * (1 + drift));
    /* spreads move less than prices; tuned so MARGIN appears without swamping
       the buy and sell signals (roughly 11 : 25 : 14 over a minute) */
    s.spread = Math.min(0.24, Math.max(0.012, s.spread * (1 + (rnd() - 0.5) * 0.11)));
  }

  function held(id) {
    return watching.some(function (w) {
      return w.id === id;
    });
  }

  function scan() {
    var fired = 0;

    for (var i = 0; i < state.length && fired < 3; i++) {
      var s = state[i];
      step(s);
      var buyPrice = s.sell * (1 + s.spread);

      /* oversold — open a position and remember the level to unwind at */
      if (s.sell < s.prev * (1 - DROP) && !held(s.id)) {
        emit('buy', 'BUY', s.id + ' &minus;' + Math.round((1 - s.sell / s.prev) * 100) +
          '% &middot; sell ' + fmt(s.sell) + ' / buy ' + fmt(buyPrice));
        watching.push({ id: s.id, at: s.prev });
        fired++;
        continue;
      }

      /* bought up past the previous ask */
      if (buyPrice > s.prev * (1 + s.prevSpread) * (1 + RISE)) {
        emit('sell', 'SELL', s.id + ' +' +
          Math.round((buyPrice / (s.prev * (1 + s.prevSpread)) - 1) * 100) +
          '% &middot; buy ' + fmt(buyPrice));
        fired++;
        continue;
      }

      /* spread widening is a separate signal from price falling */
      if (s.spread / s.prevSpread > 1 + MARGIN) {
        emit('margin', 'MARGIN', s.id + ' spread +' +
          Math.round((s.spread / s.prevSpread - 1) * 100) +
          '% &middot; now ' + (s.spread * 100).toFixed(1) + '%');
        fired++;
      }
    }

    /* recovery closes an open position */
    watching = watching.filter(function (w) {
      var s = null;
      for (var i = 0; i < state.length; i++) {
        if (state[i].id === w.id) {
          s = state[i];
          break;
        }
      }
      if (s && s.sell >= w.at) {
        emit('recovery', 'RECOVERY', w.id + ' back to ' + fmt(w.at) + ' &middot; position closed');
        return false;
      }
      return true;
    });
  }

  emit('sys', '', 'bazaar tracker &mdash; ' + state.length + ' products in scope');
  emit('sys', '', 'thresholds: drop ' + DROP * 100 + '% / rise ' + RISE * 100 + '% / margin ' + MARGIN * 100 + '%');
  emit('sys', '', 'streaming&hellip;');

  /* Prime the feed so the panel already shows real output when it scrolls into
     view, rather than three status lines and a lot of empty space. */
  for (var warm = 0; warm < 8; warm++) scan();

  var timer = null;

  function start() {
    if (timer) return;
    timer = setInterval(scan, TICK_MS);
  }

  function stop() {
    if (!timer) return;
    clearInterval(timer);
    timer = null;
  }

  /* Only run while the panel is actually on screen */
  if ('IntersectionObserver' in window) {
    new IntersectionObserver(
      function (entries) {
        entries.forEach(function (e) {
          if (e.isIntersecting) start();
          else stop();
        });
      },
      { threshold: 0.15 }
    ).observe(out);
  } else {
    start();
  }

  document.addEventListener('visibilitychange', function () {
    if (document.hidden) stop();
    else if (out.getBoundingClientRect().top < window.innerHeight) start();
  });
})();
