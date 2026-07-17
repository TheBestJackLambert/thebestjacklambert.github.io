const SNIPPETS = {
  rooms: {
    title: 'Pointer navigation',
    note: 'The room game turns navigation into pointer reseating: the current location is a room*, and movement follows one of the four directional members when it exists.',
    file: 'Rooms/game.cpp',
    code: `std::map<char, room*> directions = {
  {'s', loc->south},
  {'e', loc->east},
  {'w', loc->west},
  {'n', loc->north}
};

if (directions[where] != nullptr) {
  loc = directions[where];
  std::cout << filler + loc->name << std::endl;
}`
  },
  calculator: {
    title: 'Lambda dispatch',
    note: 'The calculator maps command strings directly to functions, using lambdas that capture the accumulator object by reference.',
    file: 'Calculator.cpp',
    code: `std::map<std::string, std::function<void(float)>> operations;
operations["add"]  = [&num](float n) { num.add(n); };
operations["sub"]  = [&num](float n) { num.sub(n); };
operations["mult"] = [&num](float n) { num.mult(n); };
operations["div"]  = [&num](float n) { num.div(n); };

operations[op](num2);`
  },
  encrypter: {
    title: 'Base-128 packing',
    note: 'The encrypter groups characters into integers, reverses the blocks, then applies a reversible arithmetic transform before writing output.',
    file: 'encrypter.cpp',
    code: `while (txt.size() % 4 != 0) {
  txt += ((char) 31);
}

auto input = chartoint(txt);
std::reverse(input.begin(), input.end());

for (auto& i : input) {
  i = 266321790 - i + 67637280;
}`
  },
  contacts: {
    title: 'Text persistence',
    note: 'The contact book loads a plain text contact file, edits records in memory, then serializes the map back to disk on exit.',
    file: 'Contact Book/book.cpp',
    code: `std::ofstream file("contacts.txt");
file << "|" << std::endl;

for (auto [label, contacter] : contacts) {
  file << ("name: " + label) << std::endl;
  for (auto [tag, info] : contacter.information) {
    if (tag == "name") continue;
    file << (tag + ": " + info) << std::endl;
  }
  file << "|" << std::endl;
}`
  }
};

document.addEventListener('DOMContentLoaded', () => {
  const title = document.getElementById('snippet-title');
  const note = document.getElementById('snippet-note');
  const code = document.getElementById('snippet-code');
  const file = document.querySelector('.code-window-bar span');
  const tabs = [...document.querySelectorAll('[data-snippet]')];

  const render = (key) => {
    const snippet = SNIPPETS[key] || SNIPPETS.rooms;
    if (title) title.textContent = snippet.title;
    if (note) note.textContent = snippet.note;
    if (code) code.textContent = snippet.code;
    if (file) file.textContent = snippet.file;
    tabs.forEach((tab) => {
      const active = tab.dataset.snippet === key;
      tab.classList.toggle('active', active);
      tab.setAttribute('aria-selected', active ? 'true' : 'false');
    });
  };

  tabs.forEach((tab) => {
    tab.addEventListener('click', () => render(tab.dataset.snippet));
  });

  initWorkbenchTabs();
  initRoomLab();
  initCalculatorLab();
  initEncoderLab();
  initContactLab();
});

function initWorkbenchTabs() {
  const tabs = [...document.querySelectorAll('[data-lab]')];
  const panels = [...document.querySelectorAll('[data-lab-panel]')];
  const file = document.getElementById('lab-file');
  const concept = document.getElementById('lab-concept');

  if (!tabs.length || !panels.length) return;

  const meta = {
    rooms: ['Rooms/game.cpp', 'raw pointers'],
    calculator: ['Calculator.cpp', 'lambda dispatch'],
    encrypter: ['encrypter.cpp', 'base-128 blocks'],
    contacts: ['Contact Book/book.cpp', 'text serialization']
  };

  const activate = (key) => {
    tabs.forEach((tab) => {
      const active = tab.dataset.lab === key;
      tab.classList.toggle('active', active);
      tab.setAttribute('aria-selected', active ? 'true' : 'false');
      tab.tabIndex = active ? 0 : -1;
    });

    panels.forEach((panel) => {
      const active = panel.dataset.labPanel === key;
      panel.classList.toggle('active', active);
      panel.hidden = !active;
    });

    if (file && meta[key]) file.textContent = meta[key][0];
    if (concept && meta[key]) concept.textContent = meta[key][1];
    window.dispatchEvent(new CustomEvent('project9-lab-change', { detail: { key } }));
  };

  tabs.forEach((tab, index) => {
    tab.addEventListener('click', () => activate(tab.dataset.lab));
    tab.addEventListener('keydown', (event) => {
      if (event.key !== 'ArrowRight' && event.key !== 'ArrowLeft') return;
      event.preventDefault();
      const direction = event.key === 'ArrowRight' ? 1 : -1;
      const next = tabs[(index + direction + tabs.length) % tabs.length];
      next.focus();
      activate(next.dataset.lab);
    });
  });

  activate((tabs.find((tab) => tab.classList.contains('active')) || tabs[0]).dataset.lab);
}

function initRoomLab() {
  const canvas = document.getElementById('room-map');
  const current = document.getElementById('room-current');
  const moves = document.getElementById('room-moves');
  const edges = document.getElementById('room-edges');
  const log = document.getElementById('room-log');
  const buttons = [...document.querySelectorAll('[data-move]')];
  if (!canvas || !current || !moves || !edges || !log || !buttons.length) return;

  const graph = {
    atrium: {
      label: 'Atrium',
      x: 0.5,
      y: 0.52,
      exits: { n: 'archive', e: 'calculator', s: 'dock', w: 'encoder' }
    },
    archive: {
      label: 'Archive',
      x: 0.5,
      y: 0.18,
      exits: { s: 'atrium', e: 'contacts' }
    },
    calculator: {
      label: 'Calculator',
      x: 0.78,
      y: 0.52,
      exits: { w: 'atrium', n: 'contacts', s: 'terminal' }
    },
    encoder: {
      label: 'Encoder',
      x: 0.22,
      y: 0.52,
      exits: { e: 'atrium', s: 'terminal' }
    },
    contacts: {
      label: 'Contacts',
      x: 0.74,
      y: 0.22,
      exits: { w: 'archive', s: 'calculator' }
    },
    terminal: {
      label: 'Terminal',
      x: 0.38,
      y: 0.82,
      exits: { n: 'encoder', e: 'dock' }
    },
    dock: {
      label: 'Build Dock',
      x: 0.62,
      y: 0.82,
      exits: { n: 'atrium', w: 'terminal' }
    }
  };

  let room = 'atrium';
  let moveCount = 0;
  const path = [room];
  const lines = [
    '$ ./game rooms.txt',
    'loaded 7 room nodes',
    'loc = &Atrium'
  ];
  const directionLabels = { n: 'north', e: 'east', s: 'south', w: 'west' };

  const edgeCount = Object.values(graph)
    .reduce((sum, node) => sum + Object.keys(node.exits).length, 0) / 2;
  edges.textContent = String(edgeCount);

  const append = (line) => {
    lines.push(line);
    while (lines.length > 9) lines.shift();
    log.textContent = lines.join('\n');
    log.scrollTop = log.scrollHeight;
  };

  const scaleCanvas = () => {
    const rect = canvas.getBoundingClientRect();
    const dpr = window.devicePixelRatio || 1;
    const width = Math.max(320, Math.floor(rect.width || canvas.clientWidth || 760));
    const height = Math.max(300, Math.floor(rect.height || canvas.clientHeight || 420));
    canvas.width = Math.floor(width * dpr);
    canvas.height = Math.floor(height * dpr);
    const ctx = canvas.getContext('2d');
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    return { ctx, width, height };
  };

  const draw = () => {
    if (document.getElementById('panel-rooms')?.hidden) return;
    const { ctx, width, height } = scaleCanvas();
    const point = (node) => ({
      x: node.x * width,
      y: node.y * height
    });

    ctx.clearRect(0, 0, width, height);
    ctx.fillStyle = 'rgba(0, 0, 0, 0.28)';
    ctx.fillRect(0, 0, width, height);

    ctx.strokeStyle = 'rgba(243, 239, 231, 0.055)';
    ctx.lineWidth = 1;
    for (let x = 0; x < width; x += 38) {
      ctx.beginPath();
      ctx.moveTo(x, 0);
      ctx.lineTo(x, height);
      ctx.stroke();
    }
    for (let y = 0; y < height; y += 38) {
      ctx.beginPath();
      ctx.moveTo(0, y);
      ctx.lineTo(width, y);
      ctx.stroke();
    }

    const seen = new Set();
    Object.entries(graph).forEach(([key, node]) => {
      Object.values(node.exits).forEach((target) => {
        const pair = [key, target].sort().join(':');
        if (seen.has(pair)) return;
        seen.add(pair);
        const a = point(node);
        const b = point(graph[target]);
        ctx.strokeStyle = 'rgba(107, 188, 255, 0.24)';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.moveTo(a.x, a.y);
        ctx.lineTo(b.x, b.y);
        ctx.stroke();
      });
    });

    if (path.length > 1) {
      ctx.strokeStyle = 'rgba(135, 211, 124, 0.78)';
      ctx.lineWidth = 4;
      ctx.lineJoin = 'round';
      ctx.beginPath();
      path.forEach((key, index) => {
        const p = point(graph[key]);
        if (index === 0) ctx.moveTo(p.x, p.y);
        else ctx.lineTo(p.x, p.y);
      });
      ctx.stroke();
    }

    Object.entries(graph).forEach(([key, node]) => {
      const p = point(node);
      const isActive = key === room;
      const isVisited = path.includes(key);
      ctx.beginPath();
      ctx.arc(p.x, p.y, isActive ? 17 : 13, 0, Math.PI * 2);
      ctx.fillStyle = isActive
        ? 'rgba(255, 77, 0, 0.92)'
        : isVisited ? 'rgba(135, 211, 124, 0.72)' : 'rgba(13, 13, 12, 0.96)';
      ctx.fill();
      ctx.strokeStyle = isActive ? 'rgba(255, 205, 150, 0.9)' : 'rgba(243, 239, 231, 0.28)';
      ctx.lineWidth = 2;
      ctx.stroke();

      ctx.fillStyle = isActive ? '#f3efe7' : 'rgba(243, 239, 231, 0.8)';
      ctx.font = '12px "Space Mono", monospace';
      ctx.textAlign = 'center';
      ctx.fillText(node.label, p.x, p.y + 34);
    });
  };

  const render = () => {
    const node = graph[room];
    current.textContent = node.label;
    moves.textContent = String(moveCount);
    buttons.forEach((button) => {
      const available = Boolean(node.exits[button.dataset.move]);
      button.classList.toggle('is-unavailable', !available);
      button.setAttribute('aria-label', available ? `${button.textContent} exit` : `${button.textContent} null pointer`);
    });
    draw();
  };

  buttons.forEach((button) => {
    button.addEventListener('click', () => {
      const direction = button.dataset.move;
      const target = graph[room].exits[direction];
      if (!target) {
        append(`> ${directionLabels[direction]} == nullptr`);
        return;
      }
      room = target;
      moveCount += 1;
      path.push(room);
      if (path.length > 12) path.shift();
      append(`> loc = loc->${directionLabels[direction]} // ${graph[room].label}`);
      render();
    });
  });

  window.addEventListener('resize', draw);
  window.addEventListener('project9-lab-change', (event) => {
    if (event.detail?.key === 'rooms') requestAnimationFrame(draw);
  });
  append('available: north east south west');
  render();
}

function initCalculatorLab() {
  const total = document.getElementById('calc-total');
  const input = document.getElementById('calc-input');
  const operation = document.getElementById('calc-operation');
  const run = document.getElementById('calc-run');
  const reset = document.getElementById('calc-reset');
  const log = document.getElementById('calc-log');
  const canvas = document.getElementById('calc-spark');
  if (!total || !input || !operation || !run || !reset || !log || !canvas) return;

  let value = 0;
  let history = [0];
  const lines = [
    'std::map<string, function<void(float)>> operations;',
    'num = 0.00'
  ];

  const operations = {
    add: (n) => { value += n; },
    sub: (n) => { value -= n; },
    mult: (n) => { value *= n; },
    div: (n) => {
      if (n === 0) throw new Error('division by zero');
      value /= n;
    }
  };

  const draw = () => {
    if (document.getElementById('panel-calculator')?.hidden) return;
    const rect = canvas.getBoundingClientRect();
    const dpr = window.devicePixelRatio || 1;
    const width = Math.max(260, Math.floor(rect.width || 520));
    const height = Math.max(140, Math.floor(rect.height || 180));
    canvas.width = Math.floor(width * dpr);
    canvas.height = Math.floor(height * dpr);
    const ctx = canvas.getContext('2d');
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, width, height);

    ctx.strokeStyle = 'rgba(243, 239, 231, 0.08)';
    ctx.lineWidth = 1;
    for (let x = 0; x <= width; x += 36) {
      ctx.beginPath();
      ctx.moveTo(x, 0);
      ctx.lineTo(x, height);
      ctx.stroke();
    }

    const maxAbs = Math.max(10, ...history.map((item) => Math.abs(item)));
    const zero = height / 2;
    ctx.strokeStyle = 'rgba(242, 193, 78, 0.28)';
    ctx.beginPath();
    ctx.moveTo(0, zero);
    ctx.lineTo(width, zero);
    ctx.stroke();

    ctx.strokeStyle = 'rgba(135, 211, 124, 0.88)';
    ctx.lineWidth = 3;
    ctx.beginPath();
    history.forEach((item, index) => {
      const x = history.length === 1 ? width / 2 : (index / (history.length - 1)) * width;
      const y = zero - (item / maxAbs) * (height * 0.38);
      if (index === 0) ctx.moveTo(x, y);
      else ctx.lineTo(x, y);
    });
    ctx.stroke();
  };

  const render = () => {
    total.textContent = value.toFixed(2);
    log.textContent = lines.slice(-8).join('\n');
    log.scrollTop = log.scrollHeight;
    draw();
  };

  run.addEventListener('click', () => {
    const op = operation.value;
    const n = Number(input.value);
    if (!Number.isFinite(n)) return;
    try {
      operations[op](n);
      history.push(value);
      if (history.length > 28) history.shift();
      lines.push(`operations["${op}"](${n}) -> ${value.toFixed(2)}`);
    } catch (error) {
      lines.push(`operations["${op}"](${n}) -> ${error.message}`);
    }
    render();
  });

  reset.addEventListener('click', () => {
    value = 0;
    history = [0];
    lines.length = 0;
    lines.push('num = 0.00');
    render();
  });

  window.addEventListener('resize', draw);
  window.addEventListener('project9-lab-change', (event) => {
    if (event.detail?.key === 'calculator') requestAnimationFrame(draw);
  });
  render();
}

function initEncoderLab() {
  const plain = document.getElementById('plain-text');
  const encoded = document.getElementById('encoded-text');
  const encode = document.getElementById('encode-text');
  const decode = document.getElementById('decode-text');
  const blocksPreview = document.getElementById('encoded-blocks');
  if (!plain || !encoded || !encode || !decode || !blocksPreview) return;

  const key = 333959070;
  const pad = String.fromCharCode(31);

  const toAscii = (text) => [...text].map((char) => {
    const code = char.charCodeAt(0);
    return code < 128 ? char : '?';
  }).join('');

  const pack = (text) => {
    let safe = toAscii(text);
    while (safe.length % 4 !== 0) safe += pad;
    const blocks = [];
    for (let i = 0; i < safe.length; i += 4) {
      let value = 0;
      for (let j = 0; j < 4; j += 1) {
        value = value * 128 + safe.charCodeAt(i + j);
      }
      blocks.push(key - value);
    }
    return blocks.reverse();
  };

  const unpack = (blocks) => blocks.slice().reverse().map((block) => {
    let value = key - block;
    const chars = new Array(4);
    for (let i = 3; i >= 0; i -= 1) {
      chars[i] = String.fromCharCode(value % 128);
      value = Math.floor(value / 128);
    }
    return chars.join('');
  }).join('').replace(/\x1f+$/g, '');

  const parseBlocks = (text) => text
    .split(/[\s,]+/)
    .map((item) => Number(item.trim()))
    .filter((item) => Number.isFinite(item));

  const renderBlocks = (blocks) => {
    blocksPreview.innerHTML = '';
    blocks.slice(0, 12).forEach((block) => {
      const span = document.createElement('span');
      span.textContent = block.toString(16).toUpperCase();
      blocksPreview.appendChild(span);
    });
    if (blocks.length > 12) {
      const span = document.createElement('span');
      span.textContent = `+${blocks.length - 12}`;
      blocksPreview.appendChild(span);
    }
  };

  encode.addEventListener('click', () => {
    const blocks = pack(plain.value);
    encoded.value = blocks.join(', ');
    renderBlocks(blocks);
  });

  decode.addEventListener('click', () => {
    const blocks = parseBlocks(encoded.value);
    if (!blocks.length) return;
    plain.value = unpack(blocks);
    renderBlocks(blocks);
  });

  const initialBlocks = pack(plain.value);
  encoded.value = initialBlocks.join(', ');
  renderBlocks(initialBlocks);
}

function initContactLab() {
  const nameInput = document.getElementById('contact-name');
  const tagInput = document.getElementById('contact-tag');
  const infoInput = document.getElementById('contact-info');
  const save = document.getElementById('contact-save');
  const reset = document.getElementById('contact-reset');
  const list = document.getElementById('contact-list');
  const file = document.getElementById('contact-file');
  if (!nameInput || !tagInput || !infoInput || !save || !reset || !list || !file) return;

  const seed = () => ({
    'Ada Lovelace': {
      language: 'analytical engine notes',
      role: 'first programmer'
    },
    'Katherine Johnson': {
      math: 'orbital mechanics',
      status: 'mission critical'
    }
  });

  let contacts = seed();

  const serialize = () => {
    const rows = ['|'];
    Object.entries(contacts).forEach(([name, fields]) => {
      rows.push(`name: ${name}`);
      Object.entries(fields).forEach(([tag, info]) => {
        rows.push(`${tag}: ${info}`);
      });
      rows.push('|');
    });
    return rows.join('\n');
  };

  const render = () => {
    list.innerHTML = '';
    Object.entries(contacts).forEach(([name, fields]) => {
      const record = document.createElement('div');
      record.className = 'contact-record';
      const body = document.createElement('div');
      const title = document.createElement('strong');
      title.textContent = name;
      const detail = document.createElement('span');
      detail.textContent = Object.entries(fields).map(([tag, info]) => `${tag}: ${info}`).join(' / ');
      body.append(title, detail);

      const remove = document.createElement('button');
      remove.type = 'button';
      remove.textContent = 'DEL';
      remove.addEventListener('click', () => {
        delete contacts[name];
        render();
      });

      record.append(body, remove);
      list.appendChild(record);
    });
    file.textContent = serialize();
  };

  save.addEventListener('click', () => {
    const name = nameInput.value.trim();
    const tag = tagInput.value.trim() || 'note';
    const info = infoInput.value.trim();
    if (!name || !info) return;
    contacts[name] = contacts[name] || {};
    contacts[name][tag] = info;
    render();
  });

  reset.addEventListener('click', () => {
    contacts = seed();
    render();
  });

  render();
}
