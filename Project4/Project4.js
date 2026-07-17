const MARKET_ITEMS = [
  { id: 'ENCHANTED_COBBLESTONE', label: 'Cobble', sell: 1520, buy: 1845, volatility: 0.024 },
  { id: 'ENCHANTED_REDSTONE', label: 'Redstone', sell: 910, buy: 1120, volatility: 0.032 },
  { id: 'ENCHANTED_GLOWSTONE', label: 'Glowstone', sell: 3880, buy: 4520, volatility: 0.026 },
  { id: 'ENCHANTED_BLAZE_ROD', label: 'Blaze Rod', sell: 84200, buy: 92100, volatility: 0.018 },
  { id: 'ENCHANTED_ENDER_PEARL', label: 'Ender Pearl', sell: 12800, buy: 14600, volatility: 0.022 }
];

const SCANNER_CONFIG = {
  priceDropThreshold: 0.2,
  priceRiseThreshold: 0.2,
  marginChangeThreshold: 0.2
};

const scannerVisual = {
  activeNode: 0,
  alert: false,
  bestLabel: '--',
  snapshot: 0
};

document.addEventListener('DOMContentLoaded', () => {
  if (typeof AOS !== 'undefined') {
    AOS.init({ duration: 520, once: true, easing: 'ease-out-cubic' });
  }

  const year = document.getElementById('current-year');
  if (year) year.textContent = new Date().getFullYear();

  initBazaarCanvas();
  initFlipperScanner();
});

function initBazaarCanvas() {
  const canvas = document.getElementById('bazaar-hero-canvas');
  if (!canvas) return;

  const ctx = canvas.getContext('2d');
  const ratio = Math.min(window.devicePixelRatio || 1, 2);
  let t = 0;

  function resize() {
    const rect = canvas.getBoundingClientRect();
    canvas.width = Math.max(1, Math.floor(rect.width * ratio));
    canvas.height = Math.max(1, Math.floor(rect.height * ratio));
    ctx.setTransform(ratio, 0, 0, ratio, 0, 0);
  }

  function draw() {
    const w = canvas.width / ratio;
    const h = canvas.height / ratio;
    t += 0.018;
    ctx.clearRect(0, 0, w, h);
    drawBazaarGrid(ctx, w, h);

    const chart = {
      x: w * 0.09,
      y: h * 0.12,
      w: w * 0.82,
      h: h * 0.5
    };
    const scan = (t * 0.22) % 1;
    const selected = scannerVisual.alert
      ? Math.max(0, MARKET_ITEMS.findIndex((item) => scannerVisual.bestLabel.includes(item.label)))
      : Math.floor(scan * MARKET_ITEMS.length) % MARKET_ITEMS.length;

    ctx.strokeStyle = 'rgba(243, 239, 231, 0.18)';
    ctx.strokeRect(chart.x, chart.y, chart.w, chart.h);

    ctx.strokeStyle = 'rgba(242, 193, 78, 0.3)';
    ctx.setLineDash([5, 6]);
    ctx.beginPath();
    ctx.moveTo(chart.x, chart.y + chart.h * 0.42);
    ctx.lineTo(chart.x + chart.w, chart.y + chart.h * 0.42);
    ctx.stroke();
    ctx.setLineDash([]);

    MARKET_ITEMS.forEach((item, itemIndex) => {
      ctx.strokeStyle = itemIndex === selected
        ? 'rgba(255, 77, 0, 0.95)'
        : `rgba(243, 239, 231, ${0.18 + itemIndex * 0.045})`;
      ctx.lineWidth = itemIndex === selected ? 2.3 : 1.1;
      ctx.beginPath();
      for (let i = 0; i < 44; i++) {
        const x = chart.x + chart.w * (i / 43);
        const drift = Math.sin(i * 0.46 + itemIndex * 1.2 + t * 3.2) * item.volatility * 8;
        const pulse = Math.cos(i * 0.17 + t * 1.7 + itemIndex) * item.volatility * 5;
        const normalized = 0.5 + drift + pulse + (itemIndex - 2) * 0.045;
        const y = chart.y + chart.h * clampValue(1 - normalized, 0.08, 0.92);
        if (i === 0) ctx.moveTo(x, y);
        else ctx.lineTo(x, y);
      }
      ctx.stroke();
    });

    const scanX = chart.x + chart.w * scan;
    ctx.strokeStyle = scannerVisual.alert ? 'rgba(255, 77, 0, 0.95)' : 'rgba(135, 211, 124, 0.84)';
    ctx.lineWidth = 1.4;
    ctx.beginPath();
    ctx.moveTo(scanX, chart.y - 12);
    ctx.lineTo(scanX, chart.y + chart.h + 14);
    ctx.stroke();

    ctx.fillStyle = scannerVisual.alert ? 'rgba(255, 77, 0, 0.9)' : 'rgba(135, 211, 124, 0.78)';
    ctx.beginPath();
    ctx.arc(scanX, chart.y + chart.h * (0.62 - MARKET_ITEMS[selected].volatility * 5), 5, 0, Math.PI * 2);
    ctx.fill();

    const rowsTop = h * 0.72;
    MARKET_ITEMS.slice(0, 4).forEach((item, index) => {
      const y = rowsTop + index * 23;
      const active = index === selected;
      const sell = item.sell * (1 + Math.sin(t * 1.2 + index) * item.volatility);
      const buy = item.buy * (1 + Math.cos(t * 0.8 + index) * item.volatility);
      const margin = Math.round(((buy - sell) / sell) * 1000) / 10;

      ctx.fillStyle = active ? 'rgba(255, 77, 0, 0.16)' : 'rgba(243, 239, 231, 0.045)';
      ctx.fillRect(w * 0.09, y - 14, w * 0.82, 18);
      ctx.fillStyle = active ? 'rgba(255, 77, 0, 0.95)' : 'rgba(243, 239, 231, 0.7)';
      ctx.font = '10px Space Mono, monospace';
      ctx.textAlign = 'left';
      ctx.fillText(item.label, w * 0.12, y);
      ctx.textAlign = 'right';
      ctx.fillStyle = margin > 18 ? 'rgba(135, 211, 124, 0.85)' : 'rgba(242, 193, 78, 0.78)';
      ctx.fillText(`+${margin.toFixed(1)}%`, w * 0.88, y);
    });

    ctx.fillStyle = 'rgba(243, 239, 231, 0.72)';
    ctx.font = '10px Space Mono, monospace';
    ctx.textAlign = 'left';
    ctx.fillText(`snapshot ${scannerVisual.snapshot}`, chart.x, 20);
    ctx.textAlign = 'right';
    ctx.fillStyle = scannerVisual.alert ? 'rgba(255, 77, 0, 0.9)' : 'rgba(243, 239, 231, 0.6)';
    ctx.fillText(scannerVisual.bestLabel === '--' ? 'waiting for spread' : `best ${scannerVisual.bestLabel}`, chart.x + chart.w, 20);

    requestAnimationFrame(draw);
  }

  resize();
  window.addEventListener('resize', resize);
  draw();
}

function initFlipperScanner() {
  const output = document.getElementById('bot-output');
  const next = document.getElementById('scan-next');
  const auto = document.getElementById('scan-auto');
  const reset = document.getElementById('scan-reset');
  if (!output || !next || !auto || !reset) return;

  let state = createScannerState();
  let autoTimer = null;
  initThresholdControls();

  const syncVisual = () => {
    scannerVisual.bestLabel = state.bestMargin ? `${state.bestMargin.label} +${state.bestMargin.percent}%` : '--';
    scannerVisual.snapshot = state.tick;
  };

  const scan = () => {
    const snapshot = makeMarketSnapshot(state.tick + 1);
    const result = analyzeBazaarSnapshot(snapshot, state, getScannerConfig());
    state = result.state;

    scannerVisual.activeNode = result.alerts.length ? 3 : (state.tick % 3);
    scannerVisual.alert = result.alerts.length > 0;
    renderScan(output, snapshot, result);
    syncVisual();
  };

  const resetScanner = () => {
    state = createScannerState();
    scannerVisual.activeNode = 0;
    scannerVisual.alert = false;
    renderReady(output);
    syncVisual();
  };

  next.addEventListener('click', scan);
  reset.addEventListener('click', () => {
    if (autoTimer) {
      window.clearInterval(autoTimer);
      autoTimer = null;
      auto.setAttribute('aria-pressed', 'false');
      auto.textContent = 'Auto scan';
    }
    resetScanner();
  });
  auto.addEventListener('click', () => {
    if (autoTimer) {
      window.clearInterval(autoTimer);
      autoTimer = null;
      auto.setAttribute('aria-pressed', 'false');
      auto.textContent = 'Auto scan';
      return;
    }
    scan();
    autoTimer = window.setInterval(scan, 1400);
    auto.setAttribute('aria-pressed', 'true');
    auto.textContent = 'Stop auto';
  });

  resetScanner();
  scan();
}

function getScannerConfig() {
  const asRatio = (id, fallback) => {
    const input = document.getElementById(id);
    if (!input) return fallback;
    const value = Number(input.value);
    return Number.isFinite(value) ? value / 100 : fallback;
  };

  return {
    priceDropThreshold: asRatio('threshold-drop', SCANNER_CONFIG.priceDropThreshold),
    priceRiseThreshold: asRatio('threshold-rise', SCANNER_CONFIG.priceRiseThreshold),
    marginChangeThreshold: asRatio('threshold-margin', SCANNER_CONFIG.marginChangeThreshold)
  };
}

function initThresholdControls() {
  const pairs = [
    ['threshold-drop', 'threshold-drop-label'],
    ['threshold-rise', 'threshold-rise-label'],
    ['threshold-margin', 'threshold-margin-label']
  ];

  pairs.forEach(([inputId, labelId]) => {
    const input = document.getElementById(inputId);
    const label = document.getElementById(labelId);
    if (!input || !label) return;
    const sync = () => { label.textContent = `${input.value}%`; };
    input.addEventListener('input', sync);
    sync();
  });
}

function createScannerState() {
  return {
    tick: 0,
    oldPricesSell: {},
    oldPricesBuy: {},
    priceDropList: [],
    bestMargin: null
  };
}

function makeMarketSnapshot(tick) {
  const products = {};

  MARKET_ITEMS.forEach((item, index) => {
    const wave = Math.sin(tick * 0.78 + index * 1.7) * item.volatility;
    const secondary = Math.cos(tick * 0.42 + index) * item.volatility * 0.55;
    let sell = item.sell * (1 + wave);
    let buy = item.buy * (1 + secondary);

    if (item.id === 'ENCHANTED_REDSTONE' && tick >= 2 && tick <= 4) sell *= 0.68;
    if (item.id === 'ENCHANTED_REDSTONE' && tick === 5) sell = item.sell * 1.04;
    if (item.id === 'ENCHANTED_GLOWSTONE' && tick === 3) buy *= 1.34;
    if (item.id === 'ENCHANTED_COBBLESTONE' && tick === 4) {
      sell *= 0.94;
      buy *= 1.32;
    }
    if (item.id === 'ENCHANTED_BLAZE_ROD' && tick === 6) {
      sell *= 0.76;
      buy *= 1.18;
    }

    sell = Math.max(1, Math.round(sell));
    buy = Math.max(sell + 1, Math.round(buy));
    products[item.id] = {
      label: item.label,
      sell_summary: [{ pricePerUnit: sell }],
      buy_summary: [{ pricePerUnit: buy }]
    };
  });

  return { tick, products };
}

function analyzeBazaarSnapshot(snapshot, previousState, config) {
  const state = {
    tick: snapshot.tick,
    oldPricesSell: { ...previousState.oldPricesSell },
    oldPricesBuy: { ...previousState.oldPricesBuy },
    priceDropList: previousState.priceDropList.map((item) => ({ ...item })),
    bestMargin: null
  };
  const alerts = [];
  const rows = [];

  Object.entries(snapshot.products).forEach(([productId, productData]) => {
    if (!productData.sell_summary.length || !productData.buy_summary.length) return;

    const sellPrice = productData.sell_summary[0].pricePerUnit;
    const buyPrice = productData.buy_summary[0].pricePerUnit;
    const oldSell = state.oldPricesSell[productId];
    const oldBuy = state.oldPricesBuy[productId];
    const margin = buyPrice - sellPrice;
    const marginPercent = Math.round((margin / sellPrice) * 1000) / 10;
    rows.push({ productId, label: productData.label, sellPrice, buyPrice, marginPercent });

    if (!state.bestMargin || marginPercent > state.bestMargin.percent) {
      state.bestMargin = { productId, label: productData.label, percent: marginPercent };
    }

    const alreadyWatched = state.priceDropList.some((item) => item.productId === productId);
    if (oldSell && oldBuy && buyPrice && sellPrice) {
      if (sellPrice < oldSell * (1 - config.priceDropThreshold) && !alreadyWatched) {
        const percent = Math.round((1 - sellPrice / oldSell) * 100);
        alerts.push({
          type: 'alert',
          text: `${productData.label} sell price fell ${percent}%. Add it to the watchlist and wait for a recovery.`
        });
        state.priceDropList.push({ productId, label: productData.label, originalPrice: oldSell });
      } else if (buyPrice > oldBuy * (1 + config.priceRiseThreshold)) {
        const percent = Math.round(((buyPrice / oldBuy) - 1) * 100);
        alerts.push({
          type: 'alert',
          text: `${productData.label} buy orders jumped ${percent}%. Demand is moving faster than supply.`
        });
      } else {
        const oldRatio = oldBuy / oldSell;
        const newRatio = buyPrice / sellPrice;
        const marginExpanded = newRatio > oldRatio && (newRatio / oldRatio) > 1 + config.marginChangeThreshold;
        if (marginExpanded) {
          const percent = Math.round(((newRatio / oldRatio) - 1) * 100);
          alerts.push({
            type: 'alert',
            text: `${productData.label} spread widened ${percent}%. Current flip margin is ${marginPercent}%.`
          });
        }
      }
    }

    state.oldPricesSell[productId] = sellPrice;
    state.oldPricesBuy[productId] = buyPrice;
  });

  state.priceDropList = state.priceDropList.filter((watched) => {
    const product = snapshot.products[watched.productId];
    const sellSummary = product?.sell_summary?.[0];
    if (sellSummary && sellSummary.pricePerUnit >= watched.originalPrice) {
      alerts.push({
        type: 'recovery',
        text: `${watched.label} recovered to ${formatCoins(sellSummary.pricePerUnit)}. The watched drop is cleared.`
      });
      return false;
    }
    return true;
  });

  return { state, alerts, rows };
}

function renderReady(output) {
  output.innerHTML = `
    <div class="scan-result idle">
      <div class="scan-status">Ready</div>
      <p class="scan-copy">Run a snapshot. The first pass stores prices; every pass after that compares movement and only calls out meaningful changes.</p>
      <div class="scan-line">
        <span>Signal</span>
        <strong>Waiting for data</strong>
      </div>
    </div>
  `;
}

function renderScan(output, snapshot, result) {
  const best = result.state.bestMargin;
  const watchlist = result.state.priceDropList.map((item) => item.label);
  const hasAlert = result.alerts.length > 0;
  const hasRecovery = result.alerts.some((alert) => alert.type === 'recovery');
  const isBaseline = snapshot.tick === 1 && !hasAlert;
  const status = isBaseline ? 'Baseline captured' : hasAlert ? 'Actionable signal' : 'No trade signal';
  const tone = hasAlert ? (hasRecovery ? 'recovery' : 'alert') : isBaseline ? 'idle' : 'quiet';
  const copy = isBaseline
    ? 'The scanner stored the first set of prices. The next snapshot is where comparisons start.'
    : hasAlert
      ? 'At least one item crossed the movement threshold, so this is worth checking.'
      : 'Prices moved, but nothing crossed the drop, spike, or spread threshold.';
  const alertItems = hasAlert
    ? result.alerts.map((alert) => `<li class="${alert.type}">${escapeHtml(alert.text)}</li>`).join('')
    : '<li class="state">Nothing to act on this snapshot.</li>';

  output.innerHTML = `
    <div class="scan-result ${tone}">
      <div class="scan-status">${status}</div>
      <p class="scan-copy">${copy}</p>
      <div class="scan-line">
        <span>Best current spread</span>
        <strong>${best ? `${escapeHtml(best.label)} +${best.percent}%` : 'Not enough data'}</strong>
      </div>
      <div class="scan-line">
        <span>Watchlist</span>
        <strong>${watchlist.length ? escapeHtml(watchlist.join(', ')) : 'None'}</strong>
      </div>
      <ul class="scan-alert-list">
        ${alertItems}
      </ul>
    </div>
  `;
}

function drawBazaarGrid(ctx, w, h) {
  ctx.strokeStyle = 'rgba(243, 239, 231, 0.08)';
  ctx.lineWidth = 1;
  const step = Math.max(34, Math.min(w, h) / 6);
  for (let x = 0; x <= w; x += step) {
    ctx.beginPath();
    ctx.moveTo(x, 0);
    ctx.lineTo(x, h);
    ctx.stroke();
  }
  for (let y = 0; y <= h; y += step) {
    ctx.beginPath();
    ctx.moveTo(0, y);
    ctx.lineTo(w, y);
    ctx.stroke();
  }
}

function formatCoins(value) {
  return `${Math.round(value).toLocaleString()} coins`;
}

function clampValue(value, min, max) {
  return Math.max(min, Math.min(max, value));
}

function escapeHtml(value) {
  return value
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#039;');
}
