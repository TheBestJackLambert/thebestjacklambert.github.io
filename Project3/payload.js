/* The model is a reduced copy of Project3/model.glb. See tools/pack-payload.mjs.
   All the camera and separation distances below are in millimetres. */
(async function () {
  'use strict';
  const stage = document.querySelector('[data-scene]');
  const canvas = stage.querySelector('canvas');
  const slider = stage.querySelector('input');
  const reset = stage.querySelector('[data-reset]');
  const motion = matchMedia('(prefers-reduced-motion: reduce)');
  const gl = canvas.getContext('webgl2', { alpha: true, antialias: true, premultipliedAlpha: true });
  if (!gl || !window.MeshoptDecoder?.supported) return;

  const vertex = `#version 300 es
    layout(location=0) in vec3 position;
    layout(location=1) in vec2 part;
    layout(location=2) in vec3 normal;
    uniform mat3 orientation;
    uniform vec2 scale;
    uniform float separation;
    uniform bool depthPass;
    out vec3 n;
    out vec3 p;
    out vec3 local;
    out vec3 shadowPos;
    flat out int material;
    flat out int layer;

    void main() {
      // Undo the quantization in the CAD export and centre the assembly.
      local = (position - vec3(8191., 7290., 7260.)) * .00506847937;
      vec3 assembled = local;
      assembled.z += (part.y - 1.5) * separation;
      p = orientation * assembled;
      n = orientation * normal;
      material = int(part.x);
      layer = int(part.y);
      vec3 sun = normalize(vec3(-.64, .82, .42));
      vec3 u = normalize(cross(vec3(0., 1., 0.), sun));
      shadowPos = vec3(dot(u, p), dot(cross(sun, u), p), -dot(sun, p)) / 145.;
      float w = 1. - p.z / 570.;
      gl_Position = depthPass ? vec4(shadowPos, 1.) : vec4(p.xy * scale, -p.z / 210., w);
    }`;

  const fragment = `#version 300 es
    precision highp float;
    precision highp sampler2DShadow;
    in vec3 n;
    in vec3 p;
    in vec3 local;
    in vec3 shadowPos;
    flat in int material;
    flat in int layer;
    uniform int selected;
    uniform sampler2DShadow shadow;
    out vec4 frag;

    float visibility(float cosine) {
      vec3 uv = .5 * shadowPos + .5;
      uv.z -= max(.00036, .0013 * (1. - cosine));
      float result = 0.;
      for (int x=-1; x<=1; ++x) for (int y=-1; y<=1; ++y) {
        result += texture(shadow, vec3(uv.xy + vec2(x,y) / 1536., uv.z));
      }
      return result / 9.;
    }

    // Two broad studio lights keep the metal edges visible against the sky.
    vec3 reflection(vec3 r, float rough) {
      vec3 ambient = mix(vec3(.18,.2,.22),vec3(.034,.038,.045),smoothstep(-.8,.35,r.y));
      ambient += vec3(.93,.96,1.)*smoothstep(.5, .88, -r.x);
      ambient += vec3(1.,.97,.89)*2.4*smoothstep(.53,1.,r.y)*smoothstep(-.8,.85,r.x);
      return ambient + .55*exp(-abs(r.y+.26*r.x+.4)*(26.-rough*16.));
    }

    void main() {
      vec3 V = normalize(vec3(0., 0., 570.) - p);
      vec3 N = normalize(n);
      if (dot(N,V)<0.) N = -N;
      vec3 L = normalize(vec3(-.64, .82, .42));
      int m = material;
      vec3 albedo = vec3(.54,.56,.59);
      float metal = .8;
      float rough = .34;
      if (m == 0) {
        // A narrow insulated band leaves the caps of each cell exposed.
        bool cap = abs(local.y) > 22. || local.z < -29.;
        albedo = cap ? vec3(.57,.61,.66) : vec3(.065,.09,.14);
        if (!cap && local.y > 14.) albedo = vec3(.76,.29,.065);
        metal = cap ? .92 : .55;
      } else if (m == 1 || m == 3 || m == 16 || m == 18) {
        albedo = m == 1 ? vec3(.024,.029,.037) : vec3(.006,.008,.012);
        metal = .22;
        rough = .55;
      } else if (m == 11) {
        albedo = vec3(.105,.115,.13);
        metal = .18;
        rough = .59;
      } else if (m == 9) {
        albedo = vec3(.005,.125,.08);
        metal = .15;
        rough = .39;
      } else if (m == 5 || m == 7 || m == 13 || m == 15 || m == 17) {
        albedo = vec3(1.,.52,.105);
        rough = .27;
      } else if (m == 10 || m == 8) {
        albedo = vec3(.014,.021,.03);
        metal = .1;
      }
      float grain = fract(sin(dot(floor(local * 10.),vec3(16.13,57.3,31.7)))*16384.);
      if (m == 11) {
        float lines = smoothstep(.4,1.6,fwidth(local.y)*7.);
        float ridge = mix(sin(local.y*39.26),0.,lines);
        albedo *= 1. + .17*ridge + .09*grain;
      }
      float NdotL = max(0.,dot(N,L));
      float sun = visibility(NdotL);
      float rim = pow(1. - max(dot(N,V),0.), 4.);
      vec3 R = reflect(-V,N);
      vec3 ambient = mix(vec3(.15,.17,.2),vec3(.13,.13,.125),N.y*.5+.5);
      vec3 direct = vec3(1.,.98,.93) * (1.6*NdotL*sun);
      vec3 diffuse = (ambient+direct)*albedo*(1.-metal*.75);
      vec3 fresnel = mix(mix(vec3(.022),albedo,metal),vec3(1.),rim);
      float specular = pow(max(0., dot(R,L)), 8. / rough) * 4. * sun;
      vec3 color = diffuse + fresnel * (reflection(R,rough) + specular);
      color += vec3(.65,.73,.83) * pow(max(0.,dot(N,normalize(vec3(.83,-.16,-.42)))),5.) * .42;
      color += vec3(.8,.87,1.)*rim*.075;
      color *= .965 + .07*grain;
      color = color * (2.51*color+.03) / (color * (2.43*color+.59) + .14);
      if (selected >= 0 && selected != layer) {
        color = mix(color,vec3(dot(color,vec3(.21,.72,.07))),.88)*.38;
      }
      frag = vec4(pow(max(color, vec3(0.)), vec3(.48)),1.);
    }`;

  function program(frag) {
    const result = gl.createProgram();
    for (const [type, text] of [
      [gl.VERTEX_SHADER, vertex],
      [gl.FRAGMENT_SHADER, frag]
    ]) {
      const shader = gl.createShader(type);
      gl.shaderSource(shader, text);
      gl.compileShader(shader);
      if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(shader));
      gl.attachShader(result, shader);
      gl.deleteShader(shader);
    }
    gl.linkProgram(result);
    if (!gl.getProgramParameter(result, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(result));
    const loc = (name) => gl.getUniformLocation(result, name);
    return {
      result,
      orientation: loc('orientation'),
      scale: loc('scale'),
      separation: loc('separation'),
      selected: loc('selected'),
      depthPass: loc('depthPass')
    };
  }

  function buffer(target, data) {
    gl.bindBuffer(target, gl.createBuffer());
    gl.bufferData(target, data, gl.STATIC_DRAW);
  }

  async function mesh() {
    const response = await fetch('payload.bin');
    if (!response.ok) throw new Error('Payload geometry unavailable');
    const data = await response.arrayBuffer();
    const [vertexCount, indexCount, vertexBytes] = new Uint32Array(data, 0, 3);
    await MeshoptDecoder.ready;
    const vertices = new Uint8Array(vertexCount * 12);
    const indices = new Uint8Array(indexCount * 4);
    MeshoptDecoder.decodeVertexBuffer(vertices, vertexCount, 12, new Uint8Array(data, 12, vertexBytes));
    MeshoptDecoder.decodeIndexBuffer(indices, indexCount, 4, new Uint8Array(data, 12 + vertexBytes));
    buffer(gl.ARRAY_BUFFER, vertices);
    buffer(gl.ELEMENT_ARRAY_BUFFER, indices);
    for (const i of [0, 1, 2]) gl.enableVertexAttribArray(i);
    gl.vertexAttribPointer(0, 3, gl.UNSIGNED_SHORT, false, 12, 0);
    gl.vertexAttribPointer(1, 2, gl.UNSIGNED_BYTE, false, 12, 6);
    gl.vertexAttribPointer(2, 3, gl.BYTE, true, 12, 8);
    return indexCount;
  }

  function shadowMap() {
    const fbo = gl.createFramebuffer();
    const texture = gl.createTexture();
    gl.bindFramebuffer(gl.FRAMEBUFFER, fbo);
    gl.bindTexture(gl.TEXTURE_2D, texture);
    gl.texStorage2D(gl.TEXTURE_2D, 1, gl.DEPTH_COMPONENT24, 1536, 1536);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_COMPARE_MODE, gl.COMPARE_REF_TO_TEXTURE);
    gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.TEXTURE_2D, texture, 0);
    gl.drawBuffers([gl.NONE]);
    gl.readBuffer(gl.NONE);
    if (gl.checkFramebufferStatus(gl.FRAMEBUFFER) !== gl.FRAMEBUFFER_COMPLETE)
      throw new Error('Shadow map failed');
    gl.bindFramebuffer(gl.FRAMEBUFFER, null);
    return fbo;
  }

  let count, depth, lit, shadows;
  try {
    count = await mesh();
    depth = program('#version 300 es\nvoid main(){}');
    lit = program(fragment);
    shadows = shadowMap();
  } catch (error) {
    console.warn('Showing payload still.', error);
    return;
  }

  gl.enable(gl.DEPTH_TEST);
  const home = { yaw: -0.87, pitch: -0.52, roll: 0.19 };
  const parts = [...stage.querySelectorAll('[data-part]')];
  const lines = stage.querySelector('.payload__lines');
  const caption = stage.querySelector('figcaption');
  const instructions = caption.textContent;
  const svg = 'http://www.w3.org/2000/svg';
  // Pick a point on each layer in the original CAD coordinate system (mm).
  // The same rotation, perspective divide and offset used by the vertex shader
  // project each point to the end of its leader line.
  const anchors = [
    [25, -21, -23],
    [11, 13, -9],
    [2, -22, 12],
    [-7, 11, 29]
  ];
  const labels = parts.map((button) => {
    const group = document.createElementNS(svg, 'g');
    const dot = document.createElementNS(svg, 'circle');
    const line = document.createElementNS(svg, 'path');
    dot.setAttribute('r', 3);
    group.append(line, dot);
    lines.append(group);
    return { group, dot, line, button, layer: +button.dataset.part };
  });
  let selected = -1;
  let yaw = home.yaw,
    pitch = home.pitch,
    spacing = +slider.value,
    roll = home.roll;
  let targetYaw = yaw,
    targetPitch = pitch;
  let width,
    height,
    visible = false,
    frame = 0,
    time = 0,
    dragging = null;

  function resize() {
    width = canvas.clientWidth;
    height = canvas.clientHeight;
    const ratio = Math.min(devicePixelRatio, 2, 2200 / width);
    canvas.width = Math.round(width * ratio);
    canvas.height = Math.round(height * ratio);
    measureLabels();
    wake();
  }

  function measureLabels() {
    for (const label of labels) {
      const button = label.button;
      label.x = button.offsetLeft + button.offsetWidth * 0.5;
      label.y = button.offsetTop + button.offsetHeight * 0.5;
      label.start = label.x + (label.x < width / 2 ? 1 : -1) * (button.offsetWidth * 0.5 + 8);
    }
  }

  function labelParts(rot, zoom) {
    for (const { layer, dot, line, group, start, y } of labels) {
      const [px, py, pz] = anchors[layer];
      const z = pz + (layer - 1.5) * spacing;
      const axis = (i) => rot[i] * px + rot[i + 3] * py + rot[i + 6] * z;
      const scale = zoom / (1 - axis(2) / 570);
      const dx = width * 0.5 + axis(0) * scale;
      const dy = height * 0.5 - axis(1) * scale;
      const forward = start < width / 2 ? 1 : -1;
      const elbow = start + forward * Math.max(12, forward * (dx - start) * 0.48);
      line.setAttribute('d', `M${start} ${y} H${elbow} L${dx} ${dy}`);
      dot.setAttribute('cx', dx);
      dot.setAttribute('cy', dy);
      group.style.opacity = selected === -1 || selected === layer ? 1 : 0.25;
      group.classList.toggle('chosen', selected === layer);
    }
  }

  function inspect(button) {
    selected = button ? +button.dataset.part : -1;
    for (const part of parts) part.setAttribute('aria-pressed', part === button);
    caption.textContent = button?.dataset.note || instructions;
    wake();
  }

  function position(explode, button = null) {
    targetYaw = home.yaw;
    targetPitch = home.pitch;
    yaw -= Math.round(yaw / (2 * Math.PI)) * 2 * Math.PI;
    slider.value = explode ? slider.max : slider.min;
    inspect(button);
  }

  for (const button of parts) {
    button.addEventListener('click', () => {
      if (+button.dataset.part === selected) return inspect(null);
      position(true, button);
    });
  }
  for (const button of stage.querySelectorAll('[data-end]')) {
    button.addEventListener('click', () => position(button.dataset.end === 'max'));
  }

  // Rotate about the model's axes, then roll the camera to frame the stack.
  function orientation(a, b, c) {
    const A = Math.sin(a),
      B = Math.sin(b),
      C = Math.sin(c);
    const x = Math.cos(a),
      y = Math.cos(b),
      z = Math.cos(c);
    return [
      z * x - C * B * A,
      C * x + z * B * A,
      -y * A,
      -C * y,
      z * y,
      B,
      z * A + C * B * x,
      C * A - z * B * x,
      y * x
    ];
  }

  function render(t) {
    frame = 0;
    const dt = time ? Math.min(65, t - time) : 16;
    time = t;
    const ease = motion.matches ? 1 : 1 - Math.exp(-dt / 95);
    yaw += (targetYaw - yaw) * ease;
    pitch += (targetPitch - pitch) * ease;
    spacing += (+slider.value - spacing) * ease;
    const open = spacing / +slider.max;
    roll = home.roll + 0.01 * open;
    const rot = orientation(yaw - 0.22 * open, pitch + 0.12 * open, roll);
    const zoom = Math.min(
      width / (132 + 3 * spacing * Math.abs(rot[6])),
      (height - 66) / (125 + 3 * spacing * Math.abs(rot[7]))
    );
    if (!stage.classList.contains('ready')) {
      stage.classList.add('ready');
      canvas.tabIndex = 0;
      measureLabels();
    }
    lines.style.opacity = Math.abs(yaw - home.yaw) + Math.abs(pitch - home.pitch) < 0.35 ? 1 : 0;
    labelParts(rot, zoom);
    for (const pass of [depth, lit]) {
      const shadow = pass === depth;
      gl.bindFramebuffer(gl.FRAMEBUFFER, shadow ? shadows : null);
      gl.viewport(0, 0, shadow ? 1536 : canvas.width, shadow ? 1536 : canvas.height);
      gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
      gl.useProgram(pass.result);
      gl.uniform1i(pass.depthPass, shadow);
      gl.uniform1i(pass.selected, selected);
      gl.uniformMatrix3fv(pass.orientation, false, rot);
      gl.uniform1f(pass.separation, spacing);
      gl.uniform2f(pass.scale, (2 * zoom) / width, (2 * zoom) / height);
      gl.drawElements(gl.TRIANGLES, count, gl.UNSIGNED_INT, 0);
    }
    const settling =
      Math.abs(yaw - targetYaw) + Math.abs(pitch - targetPitch) + Math.abs(spacing - slider.value) > 0.0001;
    if (settling) wake();
  }

  function wake() {
    if (visible && !document.hidden && !frame) frame = requestAnimationFrame(render);
  }

  canvas.addEventListener('pointerdown', (e) => {
    if (dragging || !e.isPrimary || e.button !== 0) return;
    dragging = { id: e.pointerId, x: e.clientX, y: e.clientY, yaw, pitch };
    canvas.setPointerCapture(e.pointerId);
  });
  canvas.addEventListener('pointermove', (e) => {
    if (!dragging || e.pointerId !== dragging.id) return;
    const dx = (e.clientX - dragging.x) * 0.009;
    const dy = (e.clientY - dragging.y) * 0.009;
    targetYaw = dragging.yaw + dx * Math.cos(roll) - dy * Math.sin(roll);
    targetPitch = Math.max(-1.55, Math.min(1.55, dragging.pitch + dy * Math.cos(roll) + dx * Math.sin(roll)));
    wake();
  });
  canvas.addEventListener('lostpointercapture', () => {
    dragging = false;
  });
  canvas.addEventListener('keydown', (e) => {
    if (!['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown'].includes(e.key)) return;
    e.preventDefault();
    e.stopPropagation();
    targetYaw += e.key === 'ArrowLeft' ? -0.18 : e.key === 'ArrowRight' ? 0.18 : 0;
    targetPitch = Math.max(
      -1.55,
      Math.min(1.55, targetPitch + (e.key === 'ArrowUp' ? -0.18 : e.key === 'ArrowDown' ? 0.18 : 0))
    );
    wake();
  });
  slider.addEventListener('input', () => inspect(null));
  reset.addEventListener('click', () => position(false));
  motion.addEventListener('change', wake);
  document.addEventListener('visibilitychange', wake);
  canvas.addEventListener('webglcontextlost', () => {
    visible = false;
    cancelAnimationFrame(frame);
    stage.classList.remove('ready');
    canvas.removeAttribute('tabindex');
  });
  new ResizeObserver(resize).observe(canvas);
  document.fonts.ready.then(resize);
  new IntersectionObserver((entries) => {
    visible = entries[0].isIntersecting;
    if (!visible) {
      cancelAnimationFrame(frame);
      frame = 0;
    }
    wake();
  }).observe(stage);
  resize();
})();
