/* One simulated Bazaar item. Each pair is [sell, buy] in coins. */
(function () {
  'use strict';

  const log = document.getElementById('bot-output');
  const replay = document.getElementById('replay-prices');
  const prices = [[100, 110], [75, 82], [55, 60], [70, 77], [60, 84], [80, 95], [100, 110]];
  const threshold = 0.2;
  let watchedPrice = null;

  function row(step, tag, message) {
    const line = document.createElement('div');
    line.className = 'log__line log__line--' + tag.toLowerCase();
    for (const [className, text] of [['log__t', 'Check ' + step], ['log__tag', tag], ['', message]]) {
      const span = document.createElement('span');
      span.className = className;
      span.textContent = text;
      line.append(span);
    }
    log.append(line);
  }

  function scan(i) {
    const [sell, buy] = prices[i];
    if (i === 0) {
      watchedPrice = null;
      row(1, 'START', 'Sell ' + sell + ' coins, buy ' + buy + ' coins.');
      return;
    }
    const [lastSell, lastBuy] = prices[i - 1];
    const step = i + 1;
    // Match the order and strict comparisons in test.py. Recovery is independent.
    if (sell < lastSell * (1 - threshold) && watchedPrice === null) {
      watchedPrice = lastSell;
      row(step, 'DROP', 'Sell ' + lastSell + ' → ' + sell + '. Watching for a return to ' + watchedPrice + '.');
    } else if (buy > lastBuy * (1 + threshold)) {
      row(step, 'RISE', 'Buy ' + lastBuy + ' → ' + buy + ' coins.');
    } else if ((buy / sell) / (lastBuy / lastSell) > 1 + threshold) {
      row(step, 'RATIO', 'Buy/sell ' + (lastBuy / lastSell).toFixed(2) + ' → ' + (buy / sell).toFixed(2) + '.');
    } else if (watchedPrice === null || sell < watchedPrice) {
      const note = watchedPrice === null ? '' : ' Still watching for ' + watchedPrice + '.';
      row(step, 'NO ALERT', 'Sell ' + sell + ', buy ' + buy + '.' + note);
    }
    if (watchedPrice !== null && sell >= watchedPrice) {
      row(step, 'RECOVERY', 'Sell price back to ' + sell + ' coins. Removed from watch list.');
      watchedPrice = null;
    }
  }

  // Let readers see the complete example immediately or replay it at their own pace.
  prices.forEach((_, i) => scan(i));
  let next = 0;
  replay.hidden = false;
  replay.addEventListener('click', () => {
    if (next === 0) {
      // Keep the button in place while the example fills back up.
      log.style.height = log.offsetHeight + 'px';
      log.replaceChildren();
    }
    scan(next);
    log.scrollTop = log.scrollHeight;
    next = (next + 1) % prices.length;
    if (next === 0) log.style.height = '';
    replay.textContent = next === 0 ? 'Start over' : 'Next check (' + (next + 1) + ' of ' + prices.length + ')';
  });
})();
