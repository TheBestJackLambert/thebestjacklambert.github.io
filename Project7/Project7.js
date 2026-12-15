/* Read the drawing colours once from the page stylesheet. */
const INK = (function () {
  var styles = getComputedStyle(document.documentElement);
  function token(name, fallback) {
    return styles.getPropertyValue(name).trim() || fallback;
  }
  var accentRGB = token('--accent-rgb', '255, 90, 31');
  var fgRGB = token('--fg-rgb', '244, 241, 236');
  return {
    fg: token('--fg', '#f4f1ec'),
    muted: token('--fg-muted', '#a5a09a'),
    faint: token('--fg-faint', '#847f78'),
    accent: token('--accent', '#ff5a1f'),
    sunken: token('--bg-sunken', '#080807'),
    a: function (n) { return 'rgba(' + accentRGB + ',' + n + ')'; },
    f: function (n) { return 'rgba(' + fgRGB + ',' + n + ')'; }
  };
})();


// ============================================================================
// PROJECT 7: ADVANCED KINEMATICS VISUALIZER
// Supports: Multi-Instance 2D/3D FK/IK
// Author: Jack Lambert
// ============================================================================

document.addEventListener('DOMContentLoaded', () => {
  // Instantiate 4 separate visualizers
  const vizFK2D = new App({
    canvasId: 'canvas-fk2d',
    controlsId: 'controls-fk2d',
    containerId: 'viz-container-fk2d',
    mode: '2D_FK'
  });

  const vizIK2D = new App({
    canvasId: 'canvas-ik2d',
    controlsId: 'controls-ik2d',
    containerId: 'viz-container-ik2d',
    mode: '2D_IK'
  });

  const vizFK3D = new App({
    canvasId: 'canvas-fk3d',
    controlsId: 'controls-fk3d',
    containerId: 'viz-container-fk3d',
    mode: '3D_FK'
  });

  const vizIK3D = new App({
    canvasId: 'canvas-ik3d',
    controlsId: 'controls-ik3d',
    containerId: 'viz-container-ik3d',
    mode: '3D_IK'
  });
});

/* ============================================================================
   MATH & ALGORITHMS
   ============================================================================ */
class Math3D {
  static toRad(deg) { return deg * Math.PI / 180; }
  static toDeg(rad) { return rad * 180 / Math.PI; }

  static multiplyMatrix(A, B) {
    const C = new Array(4).fill(0).map(() => new Array(4).fill(0));
    for (let i = 0; i < 4; i++) {
      for (let j = 0; j < 4; j++) {
        for (let k = 0; k < 4; k++) {
          C[i][j] += A[i][k] * B[k][j];
        }
      }
    }
    return C;
  }

  static identity() {
    return [
      [1, 0, 0, 0],
      [0, 1, 0, 0],
      [0, 0, 1, 0],
      [0, 0, 0, 1]
    ];
  }

  static translate(x, y, z) {
    return [
      [1, 0, 0, x],
      [0, 1, 0, y],
      [0, 0, 1, z],
      [0, 0, 0, 1]
    ];
  }

  static rotateX(rad) {
    const c = Math.cos(rad), s = Math.sin(rad);
    return [
      [1, 0, 0, 0],
      [0, c, -s, 0],
      [0, s, c, 0],
      [0, 0, 0, 1]
    ];
  }

  static rotateY(rad) {
    const c = Math.cos(rad), s = Math.sin(rad);
    return [
      [c, 0, s, 0],
      [0, 1, 0, 0],
      [-s, 0, c, 0],
      [0, 0, 0, 1]
    ];
  }

  static rotateZ(rad) {
    const c = Math.cos(rad), s = Math.sin(rad);
    return [
      [c, -s, 0, 0],
      [s, c, 0, 0],
      [0, 0, 1, 0],
      [0, 0, 0, 1]
    ];
  }
}

/* ============================================================================
   ROBOT ARM LOGIC
   ============================================================================ */
class RobotArm {
  constructor(mode) {
    this.joints = [];
    this.mode = mode;
    this.target = { x: 100, y: 100, z: 0 };
  }

  updateJoint(index, props) {
    if (this.joints[index]) Object.assign(this.joints[index], props);
  }

  setJoints(configs) { this.joints = configs; }
  getJoints() { return this.joints; }

  solveFK() {
    let currentMat = Math3D.identity();
    const positions = [{ x: 0, y: 0, z: 0 }];
    const frames = [];

    for (const joint of this.joints) {
      frames.push(currentMat);
      let rotMat;
      if (this.mode.includes('2D')) {
        rotMat = Math3D.rotateZ(joint.theta);
      } else {
        if (joint.axis === 'x') rotMat = Math3D.rotateX(joint.theta);
        else if (joint.axis === 'y') rotMat = Math3D.rotateY(joint.theta);
        else rotMat = Math3D.rotateZ(joint.theta);
      }

      const transMat = Math3D.translate(joint.length, 0, 0);
      currentMat = Math3D.multiplyMatrix(currentMat, rotMat);
      currentMat = Math3D.multiplyMatrix(currentMat, transMat);

      positions.push({
        x: currentMat[0][3],
        y: currentMat[1][3],
        z: currentMat[2][3]
      });
    }
    return { positions, frames, finalMat: currentMat };
  }

  reach() {
    const lengths = this.joints.map(j => j.length);
    const max = lengths.reduce((sum, n) => sum + n, 0);
    return { min: Math.max(0, 2 * Math.max(...lengths) - max), max };
  }

  solveIK() {
    const planar = this.mode === '2D_IK';
    if (planar) {
      const { min, max } = this.reach();
      const distance = Math.hypot(this.target.x, this.target.y);
      // At either limit the links line up. CCD only approaches these poses slowly.
      if (distance >= max || (min > 0 && distance <= min)) {
        const heading = Math.atan2(this.target.y, this.target.x);
        const longest = Math.max(...this.joints.map(j => j.length));
        let previous = 0;
        for (const joint of this.joints) {
          const fold = distance < max && joint.length !== longest;
          const angle = heading + (fold ? Math.PI : 0);
          joint.theta = Math.atan2(Math.sin(angle - previous), Math.cos(angle - previous));
          previous = angle;
        }
        return false;
      }
    }
    let pose = this.solveFK();
    for (let pass = 0; pass < 10; pass++) {
      let changed = false;
      for (let i = this.joints.length - 1; i >= 0; i--) {
        const tip = pose.positions[this.joints.length];
        const target = this.target;
        if (Math.hypot(tip.x - target.x, tip.y - target.y, tip.z - target.z) < 1e-5) return false;

        const joint = this.joints[i];
        const pivot = pose.positions[i];
        const frame = pose.frames[i];
        // The two columns perpendicular to the local hinge form its plane.
        // In particular, a Y hinge turns Z toward X, so use (Z, X).
        const u = planar || joint.axis === 'z' ? 0 : joint.axis === 'x' ? 1 : 2;
        const v = (u + 1) % 3;
        const project = (p, col) => (p.x - pivot.x) * frame[0][col]
          + (p.y - pivot.y) * frame[1][col] + (p.z - pivot.z) * frame[2][col];
        const x = project(tip, u), y = project(tip, v);
        const tx = project(target, u), ty = project(target, v);
        if (Math.hypot(x, y) < 1e-9 || Math.hypot(tx, ty) < 1e-9) continue;

        const diff = Math.atan2(ty, tx) - Math.atan2(y, x);
        const turn = Math.atan2(Math.sin(diff), Math.cos(diff));
        if (Math.abs(turn) < 1e-9) continue;
        joint.theta += planar ? turn : turn / 2;
        joint.theta = Math.atan2(Math.sin(joint.theta), Math.cos(joint.theta));
        pose = this.solveFK();
        changed = true;
      }
      if (!changed) {
        // A straight arm aimed through a nearer target has no angular error.
        // Start a small bend so the next sweep can shorten the reach.
        if (!planar || this.joints.length < 2) return false;
        this.joints[0].theta += 0.05;
        pose = this.solveFK();
      }
    }
    return true;
  }
}

/* Starting poses for the worked examples. Angles are in degrees. */
const EXAMPLES = {
  '2D_FK': { links: [[80, 30, 'z'], [60, 60, 'z']] },
  '2D_IK': { links: [[80, 0, 'z'], [60, 0, 'z']], target: [80, 60, 0] },
  '3D_FK': { links: [[80, 30, 'z'], [60, -30, 'y']] },
  '3D_IK': { links: [[80, 0, 'z'], [60, 0, 'y'], [40, 0, 'y']], target: [80, 60, 60] }
};

class App {
  constructor(config) {
    this.svg = document.getElementById(config.canvasId);
    if (!this.svg) return;

    this.controlsContainer = document.getElementById(config.controlsId);
    this.container = document.getElementById(config.containerId);
    this.mode = config.mode;
    this.svgNS = "http://www.w3.org/2000/svg";

    this.width = 400;
    this.height = 300;
    // SVGs scale automatically, but we set internal viewBox
    this.svg.setAttribute('viewBox', `0 0 ${this.width} ${this.height}`);
    this.svg.setAttribute('preserveAspectRatio', 'xMidYMid slice');

    this.arm = new RobotArm(this.mode);

    this.camera = { zoom: 1.0, panX: 0, panY: 0 };
    this.isDragging = false;
    this.isPanning = false;
    this.lastMouse = { x: 0, y: 0 };
    this.yaw = 0;
    this.viewAngle = Math.PI / 6;

    this.uiRefs = {};

    // SVG Groups for layering
    this.groups = {};

    this.init();
  }

  init() {
    this.createLayers();
    this.setupListeners();
    this.reset();
  }

  createLayers() {
    // Clear existing
    this.svg.innerHTML = '';

    // Background Color
    const bg = document.createElementNS(this.svgNS, 'rect');
    bg.setAttribute('width', '100%');
    bg.setAttribute('height', '100%');
    bg.setAttribute('fill', INK.sunken);
    this.svg.appendChild(bg);

    // Create groups in order
    ['grid', 'reach', 'arm', 'target'].forEach(name => {
      const g = document.createElementNS(this.svgNS, 'g');
      g.id = `${this.svg.id}-${name}`;
      this.svg.appendChild(g);
      this.groups[name] = g;
    });
  }

  setupListeners() {
    this.svg.addEventListener('wheel', (e) => this.handleWheel(e), { passive: false });
    this.svg.addEventListener('pointerdown', e => {
      this.svg.setPointerCapture(e.pointerId);
      this.handleMouseDown(e);
    });
    this.svg.addEventListener('pointermove', e => this.handleMouseMove(e));
    this.svg.addEventListener('lostpointercapture', () => this.handleMouseUp());
    this.svg.addEventListener('contextmenu', (e) => e.preventDefault());

    if (this.container) {
      const resetBtn = this.container.querySelector('[data-action="reset"]');
      if (resetBtn) resetBtn.addEventListener('click', () => this.reset());

      const recenterBtn = this.container.querySelector('[data-action="recenter"]');
      if (recenterBtn) recenterBtn.addEventListener('click', () => this.recenter());

      const autoRotate = this.container.querySelector('input[type="checkbox"]');
      if (autoRotate) autoRotate.addEventListener('change', (e) => {
        this.autoRotate = e.target.checked;
        this.requestDraw();
      });
    }
  }

  handleWheel(e) {
    e.preventDefault();
    const zoomSensitivity = 0.001;
    this.camera.zoom -= e.deltaY * zoomSensitivity;
    this.camera.zoom = Math.max(0.1, Math.min(5.0, this.camera.zoom));
    this.requestDraw();
  }

  handleMouseDown(e) {
    const x = e.clientX;
    const y = e.clientY;
    this.lastMouse = { x, y };

    if (e.button === 2 || e.shiftKey) {
      this.isPanning = true;
      this.svg.style.cursor = 'move';
    } else {
      if (this.mode.includes('IK')) {
        this.isDragging = true;
        // Drag on a fixed XY plane at the target's current Z.
        if (this.autoRotate) {
          this.autoRotate = false;
          this.container.querySelector('input[type="checkbox"]').checked = false;
        }
        this.handleIKInput(x, y);
      }
    }
  }

  handleMouseMove(e) {
    if (this.isPanning) {
      const dx = e.clientX - this.lastMouse.x;
      const dy = e.clientY - this.lastMouse.y;
      this.camera.panX += dx;
      this.camera.panY += dy;
      this.requestDraw();
      this.lastMouse = { x: e.clientX, y: e.clientY };
    } else if (this.isDragging && this.mode.includes('IK')) {
      this.handleIKInput(e.clientX, e.clientY);
    }
  }

  handleMouseUp() {
    this.isPanning = false;
    this.isDragging = false;
    this.svg.style.cursor = 'default';
  }

  handleIKInput(clientX, clientY) {
    const rect = this.svg.getBoundingClientRect();
    const splitScaleX = this.width / rect.width;
    const splitScaleY = this.height / rect.height;

    // Mouse relative to SVG 0,0 (in viewbox coords)
    const mouseX = (clientX - rect.left) * splitScaleX;
    const mouseY = (clientY - rect.top) * splitScaleY;

    // Visual Center (adjusted by pan)
    const cx = (this.width / 2) + this.camera.panX;
    const cy = (this.height / 2) + this.camera.panY;
    const visualScale = this.getScale();

    let x = (mouseX - cx) / visualScale;
    let y = (cy - mouseY) / visualScale;
    if (this.mode === '3D_IK') {
      // Invert the resting view at the selected height Z.
      const c = Math.cos(this.viewAngle), s = Math.sin(this.viewAngle);
      const depth = (y - this.arm.target.z * c) / s;
      [x, y] = [x * c - depth * s, x * s + depth * c];
    }
    this.arm.target.x = Math.round(x);
    this.arm.target.y = Math.round(y);
    this.requestSolve();
    this.updateTargetInputs();
  }

  recenter() {
    this.camera = { zoom: 1.0, panX: 0, panY: 0 };
    this.requestDraw();
  }

  setLinkCount(n) {
    n = Math.max(1, Math.min(10, n));
    const currentJoints = this.arm.getJoints();
    const newJoints = [];
    for (let i = 0; i < n; i++) {
      if (currentJoints[i]) newJoints.push(currentJoints[i]);
      else newJoints.push({ length: Math.max(25, Math.round(80 * Math.pow(0.85, i))), theta: 0, axis: 'z' });
    }
    this.arm.setJoints(newJoints);
    this.rebuildInputs();
  }

  rebuildInputs() {
    this.requestSolve();
    this.controlsContainer.innerHTML = '';

    // HEADER
    const headerRow = document.createElement('div');
    headerRow.className = 'control-row header';

    const label = document.createElement('span');
    label.innerText = `LINKS: ${this.arm.getJoints().length}`;
    label.className = 'control-row__count';

    const btnGroup = document.createElement('div');
    btnGroup.style.display = 'flex';
    btnGroup.style.gap = '5px';

    const minus = document.createElement('button'); minus.className = 'control-btn control-btn--xs'; minus.innerText = '-';
    minus.onclick = () => this.setLinkCount(this.arm.getJoints().length - 1);

    const plus = document.createElement('button'); plus.className = 'control-btn control-btn--xs'; plus.innerText = '+';
    plus.onclick = () => this.setLinkCount(this.arm.getJoints().length + 1);

    minus.setAttribute('aria-label', 'Remove last link');
    plus.setAttribute('aria-label', 'Add a link');
    minus.disabled = this.arm.joints.length <= 1;
    plus.disabled = this.arm.joints.length >= 10;
    btnGroup.append(minus, plus);
    headerRow.append(label, btnGroup);
    this.controlsContainer.append(headerRow);

    // TARGET INPUTS
    if (this.mode.includes('IK')) {
      const row = document.createElement('div');
      row.className = 'control-row target-inputs';
      const caption = document.createElement('span');
      caption.className = 'eyebrow';
      caption.textContent = 'Target';
      this.controlsContainer.append(caption);

      const tx = this.createInput('X', this.arm.target.x, v => this.arm.target.x = v);
      const ty = this.createInput('Y', this.arm.target.y, v => this.arm.target.y = v);
      row.append(tx.label, tx.input, ty.label, ty.input);
      this.uiRefs.targetX = tx.input;
      this.uiRefs.targetY = ty.input;

      if (this.mode.includes('3D')) {
        const tz = this.createInput('Z', this.arm.target.z || 0, v => this.arm.target.z = v);
        row.append(tz.label, tz.input);
        this.uiRefs.targetZ = tz.input;
      }
      this.controlsContainer.append(row);
    }

    const headings = document.createElement('div');
    headings.className = 'control-row link-row eyebrow';
    const columns = ['Link', 'Length', 'Turn (°)'];
    if (this.mode.includes('3D')) columns.push('Axis');
    for (const title of columns) {
      const span = document.createElement('span');
      span.textContent = title;
      headings.append(span);
    }
    this.controlsContainer.append(headings);

    this.arm.getJoints().forEach((j, i) => {
      const row = document.createElement('div');
      row.className = 'control-row link-row';

      const lbl = document.createElement('label'); lbl.innerText = `L${i + 1}`;
      const lInp = this.numberInput(j.length, v => j.length = v, true);
      lInp.id = this.svg.id + '-length-' + i;
      lInp.setAttribute('aria-label', 'Link ' + (i + 1) + ' length');
      lbl.htmlFor = lInp.id;
      row.append(lbl, lInp);

      const tInp = this.numberInput(Number(Math3D.toDeg(j.theta).toFixed(6)), v => j.theta = Math3D.toRad(v));
      tInp.setAttribute('aria-label', 'Joint ' + (i + 1) + ' turn in degrees');
      if (this.mode.includes('IK')) {
        tInp.readOnly = true;
        j._domInput = tInp;
      }
      row.append(tInp);

      if (this.mode.includes('3D')) {
        const sel = document.createElement('select');
        sel.setAttribute('aria-label', 'Joint ' + (i + 1) + ' axis');
        ['x', 'y', 'z'].forEach(ax => {
          const opt = document.createElement('option'); opt.value = ax; opt.text = ax.toUpperCase();
          if (j.axis === ax) opt.selected = true;
          sel.appendChild(opt);
        });
        sel.onchange = e => {
          j.axis = e.target.value;
          this.requestSolve();
        };
        row.appendChild(sel);
      }
      this.controlsContainer.appendChild(row);
    });

    const outRow = document.createElement('div');
    outRow.className = 'output-row';
    this.controlsContainer.append(outRow);
    this.uiRefs.output = outRow;
  }

  numberInput(value, callback, positive = false) {
    const input = document.createElement('input');
    input.type = 'number';
    input.step = 'any';
    input.value = value;
    input.addEventListener('focus', () => { value = input.valueAsNumber; });
    input.addEventListener('input', () => {
      const n = input.valueAsNumber;
      if (!Number.isFinite(n) || (positive && n <= 0)) return;
      value = n;
      callback(n);
      this.requestSolve();
    });
    input.addEventListener('blur', () => {
      if (!Number.isFinite(input.valueAsNumber) || (positive && input.valueAsNumber <= 0)) input.value = value;
    });
    return input;
  }

  createInput(labelName, val, callback) {
    const label = document.createElement('label');
    label.textContent = labelName;
    const input = this.numberInput(val, callback);
    input.id = this.svg.id + '-target-' + labelName;
    input.setAttribute('aria-label', 'Target ' + labelName);
    label.htmlFor = input.id;
    return { label, input };
  }

  updateTargetInputs() {
    this.uiRefs.targetX.value = this.arm.target.x;
    this.uiRefs.targetY.value = this.arm.target.y;
  }

  updateOutputs({ positions }) {
    const spatial = this.mode.includes('3D');
    const fmt = n => Number(n.toFixed(1));
    const coords = (x, y, z) => '(' + (spatial ? [x, y, z] : [x, y]).map(fmt).join(', ') + ')';
    const tip = positions[positions.length - 1];
    const rows = [];
    if (this.mode.includes('FK') || spatial) {
      rows.push(spatial ? 'Offsets (Δx, Δy, Δz)' : 'Heading and offsets (Δx, Δy)');
      let heading = 0;
      this.arm.joints.forEach((j, i) => {
        heading += Math3D.toDeg(j.theta);
        const a = positions[i], b = positions[i + 1];
        const label = 'L' + (i + 1) + (spatial ? '' : '  ' + fmt(heading) + '°');
        rows.push(label + '  ' + coords(b.x - a.x, b.y - a.y, b.z - a.z));
      });
    }
    rows.push('Tip  ' + coords(tip.x, tip.y, tip.z));
    if (this.mode.includes('IK')) {
      const { x, y, z } = this.arm.target;
      const error = Math.hypot(x - tip.x, y - tip.y, z - tip.z);
      rows.push('Error  ' + (error > 1e-5 && error < 0.001 ? '< 0.001' : Number(error.toFixed(3))));
      const { min, max } = this.arm.reach();
      if (!spatial) rows.push('Reach  ' + fmt(min) + ' to ' + fmt(max));
      const d = Math.hypot(x, y, z);
      if (d > max + 1e-8 || d < min - 1e-8) rows.push('Outside reach');
    }
    const text = rows.join('\n');
    if (this.uiRefs.output.textContent !== text) this.uiRefs.output.textContent = text;
  }

  requestSolve() {
    this.batches = this.mode.includes('IK') ? 30 : 0;
    this.requestDraw();
  }

  reset() {
    const example = EXAMPLES[this.mode];
    this.arm.setJoints(example.links.map(([length, angle, axis]) => ({ length, theta: Math3D.toRad(angle), axis })));
    if (example.target) {
      const [x, y, z] = example.target;
      this.arm.target = { x, y, z };
    }
    this.autoRotate = false;
    const checkbox = this.container.querySelector('input[type="checkbox"]');
    if (checkbox) checkbox.checked = false;
    this.recenter();
    this.rebuildInputs();
  }

  getScale() {
    const totalLen = this.arm.getJoints().reduce((s, j) => s + j.length, 0);
    const minDim = Math.min(this.width, this.height);
    const baseScale = (minDim * 0.45) / (totalLen || 1);
    return baseScale * this.camera.zoom;
  }

  requestDraw() {
    if (this.pending) return;
    this.pending = requestAnimationFrame(() => {
      this.pending = null;
      this.draw();
    });
  }

  draw() {
    if (this.batches > 0) {
      this.batches = this.arm.solveIK() ? this.batches - 1 : 0;
      this.arm.getJoints().forEach(j => {
        j._domInput.value = Number(Math3D.toDeg(j.theta).toFixed(1));
      });
    }

    if (this.autoRotate && this.mode.includes('3D')) {
      this.yaw += 0.01;
    } else if (!this.autoRotate) {
      this.yaw = -this.viewAngle;
    }

    const fkResult = this.arm.solveFK();
    this.updateOutputs(fkResult);
    this.render(fkResult);
    if (this.autoRotate || this.batches > 0) this.requestDraw();
  }

  // --- VECTOR RENDERER ---
  render(fkResult) {
    const cx = (this.width / 2) + this.camera.panX;
    const cy = (this.height / 2) + this.camera.panY;
    const scale = this.getScale();
    const positions = fkResult.positions;

    if (this.mode.includes('3D')) {
      this.renderAxes(cx, cy);
    } else {
      this.renderGrid(cx, cy, scale);
      this.renderReach(cx, cy, scale);
    }

    // 3. Draw Target (IK Only)
    this.renderTarget(cx, cy, scale);

    // 4. Draw Arm
    this.renderArm(positions, cx, cy, scale);
  }

  renderGrid(cx, cy, scale) {
    const group = this.groups.grid;
    // Simple approach: Clear and redraw path (efficient enough for SVG usually)
    // Optimization: Reuse path element
    let path = group.firstElementChild;
    if (!path) {
      path = document.createElementNS(this.svgNS, 'path');
      path.setAttribute('stroke', INK.f(0.08));
      path.setAttribute('stroke-width', '1');
      path.setAttribute('fill', 'none');
      group.appendChild(path);
    }

    // Axes line
    let axesPath = group.children[1];
    if (!axesPath) {
      axesPath = document.createElementNS(this.svgNS, 'path');
      axesPath.setAttribute('stroke', INK.f(0.2));
      axesPath.setAttribute('stroke-width', '2');
      axesPath.setAttribute('fill', 'none');
      group.appendChild(axesPath);
    }

    const step = 20 * scale;
    let d = '';
    const w = this.width; const h = this.height;

    // Grid lines
    if (step > 2) { // Don't render ridiculously dense grids
      let startX = cx % step;
      if (startX < 0) startX += step;
      for (let x = startX; x <= w; x += step) d += `M${x},0 L${x},${h} `;

      let startY = cy % step;
      if (startY < 0) startY += step;
      for (let y = startY; y <= h; y += step) d += `M0,${y} L${w},${y} `;
    }
    path.setAttribute('d', d);

    // Axes
    axesPath.setAttribute('d', `M${cx},0 L${cx},${h} M0,${cy} L${w},${cy}`);
  }

  renderReach(cx, cy, scale) {
    const group = this.groups.reach;
    const { min, max } = this.arm.reach();
    [min, max].forEach((radius, i) => {
      let circle = group.children[i];
      if (!circle) {
        circle = document.createElementNS(this.svgNS, 'circle');
        circle.setAttribute('stroke', INK.a(0.45));
        circle.setAttribute('fill', 'none');
        circle.setAttribute('stroke-dasharray', '5,5');
        group.appendChild(circle);
      }
      circle.setAttribute('cx', cx);
      circle.setAttribute('cy', cy);
      circle.setAttribute('r', radius * scale);
    });
  }

  renderAxes(cx, cy) {
    const group = this.groups.grid;
    for (const [i, axis] of ['x', 'y', 'z'].entries()) {
      const d = this.orbit({ x: 0, y: 0, z: 0, [axis]: 1 });
      let line = group.children[2 * i], label = group.children[2 * i + 1];
      if (!line) {
        line = document.createElementNS(this.svgNS, 'path');
        line.setAttribute('stroke', INK.f(0.28));
        label = document.createElementNS(this.svgNS, 'text');
        label.textContent = axis.toUpperCase();
        label.setAttribute('text-anchor', 'middle');
        label.setAttribute('fill', INK.muted);
        group.append(line, label);
      }
      line.setAttribute('d', `M${cx},${cy} l${d.x * 137},${-d.y * 137}`);
      label.setAttribute('x', cx + d.x * 153);
      label.setAttribute('y', cy - d.y * 153 + 4);
    }
  }

  renderTarget(cx, cy, scale) {
    const group = this.groups.target;
    group.innerHTML = ''; // lazy clear

    if (this.mode.includes('IK')) {
      let tScreen;
      if (this.mode.includes('3D')) {
        tScreen = this.project(this.arm.target, scale, cx, cy);
      } else {
        tScreen = { x: cx + this.arm.target.x * scale, y: cy - this.arm.target.y * scale };
      }

      const halo = document.createElementNS(this.svgNS, 'circle');
      halo.setAttribute('cx', tScreen.x); halo.setAttribute('cy', tScreen.y);
      halo.setAttribute('r', 8 * this.camera.zoom);
      halo.setAttribute('fill', INK.a(0.22));
      group.appendChild(halo);

      const dot = document.createElementNS(this.svgNS, 'circle');
      dot.setAttribute('cx', tScreen.x); dot.setAttribute('cy', tScreen.y);
      dot.setAttribute('r', 3);
      dot.setAttribute('fill', INK.accent);
      group.appendChild(dot);
    }
  }

  renderArm(positions, cx, cy, scale) {
    const group = this.groups.arm;
    group.innerHTML = ''; // lazy clear for dynamic number of links

    const projected = positions.map(p => {
      if (this.mode.includes('3D')) {
        return this.project(p, scale, cx, cy);
      } else {
        return { x: cx + p.x * scale, y: cy - p.y * scale, z: 0 };
      }
    });

    for (let i = 0; i < projected.length - 1; i++) {
      const start = projected[i];
      const end = projected[i + 1];
      const zAvg = (start.z + end.z) / 2;
      const alpha = this.mode.includes('3D') ? Math.max(0.2, 1 - (zAvg / 1000)) : 1;

      const line = document.createElementNS(this.svgNS, 'line');
      line.setAttribute('x1', start.x); line.setAttribute('y1', start.y);
      line.setAttribute('x2', end.x); line.setAttribute('y2', end.y);
      line.setAttribute('stroke', INK.a(alpha));
      line.setAttribute('stroke-width', 5 * this.camera.zoom);
      line.setAttribute('stroke-linecap', 'round');
      group.appendChild(line);

      const joint = document.createElementNS(this.svgNS, 'circle');
      joint.setAttribute('cx', start.x); joint.setAttribute('cy', start.y);
      joint.setAttribute('r', 3 * this.camera.zoom);
      joint.setAttribute('fill', INK.fg);
      group.appendChild(joint);
    }
  }

  // Orthographic view keeps the XY, XZ and YZ bends visible at rest.
  project(p, scale, cx, cy) {
    const rotated = this.orbit(p);
    return { x: cx + rotated.x * scale, y: cy - rotated.y * scale, z: rotated.z * scale };
  }

  orbit(p) {
    const cos = Math.cos(this.yaw), sin = Math.sin(this.yaw);
    const depth = p.x * sin + p.y * cos;
    const c = Math.cos(this.viewAngle), s = Math.sin(this.viewAngle);
    return {
      x: p.x * cos - p.y * sin,
      y: p.z * c + depth * s,
      z: depth * c - p.z * s
    };
  }
}
