/* Orthographic view down -Z. The gas giant, ring plane and shadow rays use
   planet radii. The projected positions also drive the HTML navigation. */
(() => {
  const canvas = document.querySelector('[data-orbit]');
  function createRenderer() {
    const gl = canvas.getContext('webgl2', { alpha: false, antialias: false, depth: false });
    if (!gl) return;
    const vertex = `#version 300 es
    void main() {
      vec2 p = vec2(gl_VertexID == 1 ? 3. : -1., gl_VertexID == 2 ? 3. : -1.);
      gl_Position = vec4(p, 0., 1.);
    }`;
    const fragment = `#version 300 es
    precision highp float;
    uniform vec2 resolution;
    uniform vec3 giant, farMoon, nearMoon, skyView;
    uniform vec3 camera;
    uniform float flare;
    uniform vec3 glint;
    uniform sampler2D field;
    uniform sampler2D belt;
    const vec3 sunColor = vec3(1., .865, .656);
    out vec4 color;
    float noise(vec2 uv) {
      return textureLod(field, (uv+.5)/512., 0.).r-.5;
    }
    float clouds(vec2 p) {
      float f = 0., a = 1.;
      for(int i=0; i<5; i++){
        f += a * noise(p);
        p = mat2(1.65,1.24,-1.24,1.65) * p + 43.;
        a *= .51;
      }
      return f;
    }
    float grain(vec2 p) {
      return fract(52.982 * fract(dot(p, vec2(.06711056,.00583715))));
    }
    float stars(vec2 p, float scale, float rate) {
      vec2 grid = p * scale;
      vec2 cell = floor(grid);
      vec3 seed = texelFetch(field, ivec2(mod(cell,512.)),0).rgb;
      vec2 d = fract(grid) - .09 - .82 * seed.rg;
      float r = dot(d,d);
      return smoothstep(rate,1.,seed.b) * (exp(-r*230.)+.09*exp(-r*18.));
    }
    float rings(float r) {
      float lod = log2(max(1., 1800.*camera.z/sin(camera.y)));
      return textureLod(belt,vec2((r-1.12)/1.54, .5),lod).r;
    }
    // Impact depressions at several scales. The inside wall and the raised rim
    // face opposite ways, so the sign changes across the lip.
    float craters(vec2 p, vec2 sun) {
      vec2 cell = floor(p);
      vec3 seed = texelFetch(field,ivec2(mod(cell,512.)),0).rgb;
      float size = .055+.225*seed.b*seed.b;
      vec2 delta = (fract(p)-.5-(seed.rg-.5)*(.88-2.5*size))/size;
      float r = length(delta);
      float bowl = smoothstep(.32,.9,r)*(1.-smoothstep(.9,1.02,r));
      float rim = smoothstep(.91,1.06,r)*(1.-smoothstep(1.06,1.25,r));
      return dot(delta,sun)*(.43*rim-.76*bowl) - .06*(1.-smoothstep(.85,1.,r));
    }
    vec2 local(vec2 screen, vec3 body) {
      return (screen-body.xy) * vec2(1.,-1.) / body.z;
    }
    vec3 moon(vec3 bg,vec2 screen,vec3 body,vec3 light,vec3 tint) {
      vec2 pos = local(screen,body);
      float d = length(pos);
      if (d > 1.) return bg;
      vec3 n = vec3(pos,sqrt(max(0.,1.-d*d)));
      vec2 rock = n.xy/(1.+n.z) + .034*sin(camera.x);
      vec2 sun = light.xy-n.xy*dot(n,light);
      float hills = clouds(rock*7.);
      float rough = clouds(rock*46.) + .6*clouds(rock*205.);
      float albedo = .74 + .28*hills + .13*rough;
      float bump = rough*.26;
      if (tint.b > tint.r) {
        vec2 uv = rock + .002*rough;
        bump += craters(uv*5.,sun)+craters(uv*13.,sun)*.84+craters(uv*37.,sun)*.71;
      } else {
        // Long branching fractures in the warmer moon's crust.
        float fissure = clouds(rock*vec2(5.,9.) + .55*hills) + .025*rough;
        albedo -= .33*exp(-abs(fissure)*18.);
        bump += .38*sign(fissure)*exp(-abs(fissure)*16.);
      }
      float cosine = dot(n,light);
      float lit = max(0.,cosine + bump*smoothstep(-.2,.15,cosine));
      vec3 col = vec3(.021,.024,.034) + albedo*tint*pow(lit,.68);
      col += .064*albedo*tint*(1.-n.z);
      return mix(bg,col,smoothstep(0.,1.,(1.-d)*body.z));
    }
    void main() {
      float yaw = camera.x, pitch = camera.y;
      float tilt = .315 + sin(yaw)*.18;
      vec3 axis = vec3(-sin(tilt)*cos(pitch),cos(tilt)*cos(pitch),sin(pitch));
      vec3 L = normalize(vec3(-.74*cos(yaw)-.58*sin(yaw),.52,.74*sin(yaw)-.58*cos(yaw)));
      float pixel = camera.z;
      vec2 screen = vec2(gl_FragCoord.x,resolution.y-gl_FragCoord.y);
      vec2 p = local(screen,giant);
      vec2 sky = (gl_FragCoord.xy-.5*resolution)*skyView.z + skyView.xy;
      float d = length(p);
      float f = clouds(sky*vec2(1.5,3.)+64.);
      float dust = exp(-2.5*abs(sky.y - sky.x*.5 + f*.45 + .58));
      vec3 col = vec3(.012,.015,.021) + vec3(.057,.069,.09)*(f+.74)*dust;
      float points = stars(sky,31.,.85)*.48 + stars(sky,13.,.966)*.78 + stars(sky,5.,.982)*.68;
      col += vec3(.88,.91,1.) * points;
      float alignment = dot(p/max(d,.0001),normalize(L.xy));
      float proximity = length(p - normalize(L.xy));
      float outer = max(0.,d-1.);
      float glow = exp(-3.4*proximity) + pow(max(0.,alignment),3.) * exp(-7.*outer)*.38;
      col += sunColor * glow * .31;
      col += vec3(.28,.37,.5)*exp(-outer*3.)*.17;
      float z = sqrt(max(0.,1.-d*d));
      float sunHeight = dot(L,axis);
      if(d < 1.) {
        vec3 n = vec3(p,z);
        float lat = asin(clamp(dot(n,axis),-.9999,.9999));
        float lon = atan(dot(n,vec3(cos(tilt),sin(tilt),0.)),n.z) + sin(yaw);
        vec2 loc = vec2(lon,lat);
        // Narrow and broad bands at different latitudes. The smaller eddies
        // displace the bands rather than laying a flat texture over the globe.
        float storm = clouds(loc*vec2(5.,26.));
        float v = lat + .012*storm+.0016*clouds(loc*80.);
        float bands = .16*noise(vec2(9.,v*11.))+.12*noise(vec2(13.,v*33.))
                    + .095*noise(vec2(8.,v*113.))+.07*noise(vec2(3.,v*355.))
                    + .045*noise(vec2(17.,v*970.))+.035*storm;
        float sunlight = dot(n,L);
        float travel = abs(sunHeight)>.001 ? -dot(n,axis)/sunHeight : -1.;
        float ringShadow = travel>0. ? rings(length(n + travel*L)) : 0.;
        float lit = pow(max(0.,sunlight+.085),.63)*(1.-.88*ringShadow);
        vec3 tint = mix(vec3(.55,.64,.75),vec3(1.,.80,.56),smoothstep(-.09,.14,.12-bands-.3*abs(v)));
        float edge = pow(1.-z,2.);
        vec3 planet = vec3(.022,.025,.033) + vec3(.035,.052,.077)*edge;
        planet += (tint+bands) * lit * (1.08+bands);
        planet += vec3(.52,.55,.65)*edge*max(0.,alignment+.04)*.57;
        // Ring light reflected onto the night side.
        planet += vec3(.09,.08,.066)*(1.+bands*3.)*smoothstep(0.,.8,lat)*smoothstep(-.3,.95,n.x);
        col = mix(col,planet,smoothstep(0.,pixel,1.-d));
      } else {
        col += sunColor * exp(-150.*outer) * pow(max(0.,alignment),3.)*.83;
      }
      // Intersect the viewing ray with the ring plane and cast a second
      // ray toward the sun to find the planet's shadow across the ice.
      float ringZ = -dot(p,axis.xy)/axis.z;
      vec3 q = vec3(p,ringZ);
      float r = length(q);
      if(r>1.12 && r<2.66 && (d>=1. || ringZ>z)) {
        float density = rings(r);
        float ray = max(0.,-dot(q,L));
        float visibility = smoothstep(.94,1.035,length(q+ray*L));
        vec3 ice = mix(vec3(.58,.63,.7),vec3(1.,.87,.72),.7+.23*noise(vec2(r*14.,97.)));
        float phase = 1.04-.24*dot(normalize(q),L);
        vec3 lit = ice * density * phase * (.9+.1*noise(q.xy*80.)+.15*noise(q.zy*600.));
        vec3 shade = vec3(.05,.06,.081)*density;
        col = mix(col,mix(shade,lit,visibility),smoothstep(0.,.23,density)*.96);
      }
      // Sunlight peeking over the limb during the opening pullback.
      if(flare>0.) {
        vec2 offset = p-normalize(L.xy);
        float ray = exp(-abs(offset.y)*465. - 4.*abs(offset.x));
        float haze = .55*exp(-proximity*6.) + 1.7*exp(-proximity*46.);
        col += vec3(1.,.79,.48)*flare*(ray*.67+haze);
      }
      // The selected dot catches the light as we cross the ring plane.
      if(glint.z>0.) {
        vec2 delta = (p-glint.xy) / sqrt(pixel);
        float core = length(delta);
        float streak = abs(dot(delta,vec2(-sin(tilt),cos(tilt))));
        float ice = 3.*exp(-7.*core) + .52*exp(-.76*core) + .55*exp(-19.*streak-.18*core);
        col += sunColor * ice * glint.z;
      }
      col = moon(col,screen,farMoon,L,vec3(.83,.9,1.));
      col = moon(col,screen,nearMoon,L,sunColor);
      col += .026*(grain(gl_FragCoord.xy)-.5);
      color = vec4(col,1.);
    }`;
    const program = gl.createProgram();
    for (const [type, source] of [
      [gl.VERTEX_SHADER, vertex],
      [gl.FRAGMENT_SHADER, fragment]
    ]) {
      const shader = gl.createShader(type);
      gl.shaderSource(shader, source);
      gl.compileShader(shader);
      if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS)) {
        console.warn(gl.getShaderInfoLog(shader));
        return;
      }
      gl.attachShader(program, shader);
      gl.deleteShader(shader);
    }
    gl.linkProgram(program);
    if (!gl.getProgramParameter(program, gl.LINK_STATUS)) return;
    gl.useProgram(program);
    const camera = gl.getUniformLocation(program, 'camera');
    const resolution = gl.getUniformLocation(program, 'resolution');
    function texture(unit, name, w, h, data) {
      gl.activeTexture(gl.TEXTURE0 + unit);
      gl.bindTexture(gl.TEXTURE_2D, gl.createTexture());
      const format = h === 1 ? gl.RED : gl.RGBA;
      gl.texImage2D(gl.TEXTURE_2D, 0, h === 1 ? gl.R8 : gl.RGBA8, w, h, 0, format, gl.UNSIGNED_BYTE, data);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
      if (h === 1) {
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
        gl.generateMipmap(gl.TEXTURE_2D);
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
      }
      gl.uniform1i(gl.getUniformLocation(program, name), unit);
    }
    let seed = 1729;
    const random = () => (seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 4294967296;
    const field = new Uint8Array(512 * 512 * 4);
    for (let i = 0; i < field.length; i++) field[i] = random() * 256;
    texture(0, 'field', 512, 512, field);
    // Radial optical density: ice belts, gaps and fine divisions.
    const bins = new Uint8ClampedArray(4096);
    const bands = [
      [0.006, 0.15, 0.13],
      [0.15, 0.238, 0.31],
      [0.24, 0.285, 0.22],
      [0.287, 0.314, 0.47],
      [0.316, 0.48, 0.63],
      [0.482, 0.593, 0.87],
      [0.595, 0.628, 0.73],
      [0.631, 0.64, 0.94],
      [0.643, 0.678, 0.09],
      [0.686, 0.797, 0.6],
      [0.801, 0.821, 0.76],
      [0.824, 0.843, 0.45],
      [0.85, 0.854, 0.78],
      [0.88, 0.951, 0.06]
    ];
    for (const [a, b, density] of bands) {
      for (let i = Math.floor(a * bins.length); i < b * bins.length;) {
        const level = 255 * density * (0.71 + 0.42 * random());
        const width = 1 + Math.floor(random() ** 4 * 38);
        for (let j = 0; j < width && i < b * bins.length; j++, i++) bins[i] = level * (0.82 + 0.3 * random());
      }
    }
    texture(1, 'belt', bins.length, 1, new Uint8Array(bins.buffer));
    const bodies = ['giant', 'farMoon', 'nearMoon'].map((name) => gl.getUniformLocation(program, name));
    const flare = gl.getUniformLocation(program, 'flare');
    const glint = gl.getUniformLocation(program, 'glint');
    const skyView = gl.getUniformLocation(program, 'skyView');
    return function render(view, ratio, bloom) {
      const w = canvas.width,
        h = canvas.height;
      gl.viewport(0, 0, w, h);
      gl.uniform1f(flare, bloom);
      gl.uniform3fv(glint, arrival?.glint || [0, 0, 0]);
      gl.uniform2f(resolution, w, h);
      gl.uniform3f(camera, view.yaw, view.pitch, 1 / (view.giant[2] * ratio));
      gl.uniform3f(skyView, ...view.sky, 1 / Math.min(w * 0.42, h * 0.387));
      [view.giant, view.far, view.near].forEach(([x, y, r], i) => {
        gl.uniform3f(bodies[i], x * ratio, y * ratio, r * ratio);
      });
      gl.drawArrays(gl.TRIANGLES, 0, 3);
    };
  }

  const sky = canvas.parentElement;
  const sprite = new URL('worlds.webp', document.currentScript.src);
  // Flat renders of the same three bodies preserve the map and the ring
  // projection if the browser has no WebGL 2 context, or loses it later.
  function fallback() {
    const layer = document.createElement('canvas');
    const ctx = layer.getContext('2d');
    if (!ctx) return;
    layer.setAttribute('aria-hidden', 'true');
    layer.style.pointerEvents = 'none';
    canvas.after(layer);
    const image = new Image();
    image.onload = wake;
    image.src = sprite;
    const stars = Array.from({ length: 580 }, () => [Math.random(), Math.random(), Math.random()]);
    return (view, ratio) => {
      if (!image.naturalWidth) return;
      if (layer.width !== canvas.width || layer.height !== canvas.height) {
        layer.width = canvas.width;
        layer.height = canvas.height;
      }
      ctx.setTransform(ratio, 0, 0, ratio, 0, 0);
      ctx.fillStyle = '#040609';
      ctx.fillRect(0, 0, width, height);
      ctx.fillStyle = '#d2dfff';
      for (const [x, y, r] of stars) {
        ctx.globalAlpha = r * 0.68;
        ctx.fillRect(x * width, y * height, r + 1, r + 1);
      }
      ctx.globalAlpha = 1;
      const [x, y, r] = view.giant;
      ctx.save();
      ctx.translate(x, y);
      ctx.rotate(-tilt(view.yaw));
      ctx.scale(r / 332, r / 332);
      ctx.drawImage(image, 0, 0, 1800, 810, -900, -405, 1800, 810);
      ctx.restore();
      for (const [i, [x, y, r]] of [view.far, view.near].entries()) {
        ctx.drawImage(image, 14 + i * 540, 824, 512, 512, x - r, y - r, 2 * r, 2 * r);
      }
    };
  }
  let flat = false;
  let render = createRenderer();
  if (!render) {
    flat = true;
    render = fallback();
    if (!render) return;
  }
  const [backRing, frontRing] = document.querySelectorAll('[data-orbit-mark]');
  const compact = matchMedia('(max-width: 849px)');
  const reduce = matchMedia('(prefers-reduced-motion: reduce)');
  const clamp = (x, min = 0, max = 1) => Math.max(min, Math.min(max, x));
  const mix = (a, b, t) => a + (b - a) * t;
  const smooth = (t) => t * t * (3 - 2 * t);
  const tilt = (yaw) => 0.315 + 0.18 * Math.sin(yaw);
  const home = { yaw: 0, pitch: 0.265 };
  let width, height, ratio;
  let frame = 0,
    last = 0,
    start = null,
    flight = null;
  let view,
    drag,
    exploring = false;
  let intro = !reduce.matches && !location.hash;

  // Keep the normal documents and links. The only thing handed to a new
  // document is the camera that was visible when the last one left.
  const storageKey = 'jl-orbit';
  const article = document.body.classList.contains('project');
  const markerPositions = {};
  let arrival = null;
  function takeCamera() {
    try {
      const data = JSON.parse(sessionStorage.getItem(storageKey));
      sessionStorage.removeItem(storageKey);
      if (!data || data.path === location.pathname || Date.now() - data.time > 5000) return;
      if (Math.abs(data.width - innerWidth) > 80 || Math.abs(data.height - innerHeight) > 180) return;
      return data;
    } catch {
      /* Storage is optional. */
    }
  }
  window.addEventListener('pagehide', () => {
    if (!view || reduce.matches) return;
    try {
      sessionStorage.setItem(
        storageKey,
        JSON.stringify({
          time: Date.now(),
          path: location.pathname,
          width: innerWidth,
          height: innerHeight,
          markers: (article ? scrollY < 100 : view.work > 0.86) ? markerPositions : {},
          view
        })
      );
    } catch {
      /* An independent arrival works in private browsing too. */
    }
  });

  function arrive() {
    const state = takeCamera();
    if (reduce.matches || (!state && (!article || location.hash))) return;
    arrival = {
      from: state?.view,
      marker: state?.markers?.[article ? location.pathname : state.path],
      start: null,
      duration: state ? 1240 : 1490
    };
    const targets = article ? '.phero__copy, .phero__down' : 'main > .page';
    document.querySelectorAll(targets).forEach((el) => {
      el.animate(
        [
          { opacity: 0, translate: '0 16px' },
          { opacity: 1, translate: '0 0' }
        ],
        { duration: 720, delay: state ? 485 : 290, easing: 'cubic-bezier(.22,.68,.24,1)', fill: 'backwards' }
      );
    });
  }
  arrive();
  window.addEventListener('pageshow', (e) => {
    if (e.persisted) {
      arrive();
      wake();
    }
  });

  // Fly over the foreground band. The centre of the shot tracks the arc
  // nearest the chosen project, then backs away to reveal the new position.
  function passage(target, t, longitude = 0) {
    if (!arrival) return target;
    arrival.start ??= t;
    const p = clamp((t - arrival.start) / arrival.duration);
    if (p === 1) {
      arrival = null;
      return target;
    }
    const from = arrival.from;
    const camera = from ? between(from, target, smooth(p)) : { ...target };
    if (from) {
      const delta = target.yaw - from.yaw;
      camera.yaw = from.yaw + Math.atan2(Math.sin(delta), Math.cos(delta)) * smooth(p);
    }
    const energy = from ? Math.sin(Math.PI * (1 - (1 - p) ** 1.45)) ** 2 : (1 - p) ** 3;
    const r = Math.min(width * 0.85, height * 0.95);
    const angle = tilt(camera.yaw);
    const focus = clamp(longitude, -0.88, 0.88);
    camera.giant = [
      mix(camera.giant[0], width * 0.5 - r * (focus * Math.cos(angle) + 0.35 * Math.sin(angle)), energy),
      mix(camera.giant[1], height * 0.51 - r * (0.35 * Math.cos(angle) - focus * Math.sin(angle)), energy),
      mix(camera.giant[2], r, energy)
    ];
    camera.pitch = mix(camera.pitch, 0.18, energy);
    if (arrival.marker != null && (article || target.work > 0.85)) {
      const x = mix(mix(arrival.marker, longitude, smooth(p)), focus, energy);
      const [u, v] = ringAt(camera, x);
      arrival.glint = [u, -v, 1.35 * (1 - smooth(clamp((p - 0.42) / 0.45)))];
    }
    camera.sky = [camera.sky[0] + 0.22 * energy, camera.sky[1] - 0.16 * energy];
    camera.near = [
      camera.near[0] + energy * width * 0.42,
      camera.near[1] + energy * height * 0.54,
      camera.near[2] + energy * r * 0.34
    ];
    camera.far = [camera.far[0] - energy * width * 0.35, camera.far[1] - energy * height * 0.36, camera.far[2]];
    return camera;
  }

  function drawFrame(camera, bloom = 0) {
    view = camera;
    const angle = (-tilt(view.yaw) * 180) / Math.PI;
    const minor = Math.max(1.5, 21 * Math.sin(flat ? 0.38 : view.pitch));
    backRing.setAttribute('ry', minor);
    frontRing.setAttribute('d', `M-1 20 A21 ${minor} 0 0 0 41 20`);
    for (const ring of [frontRing, backRing]) ring.setAttribute('transform', `rotate(${angle} 20 20)`);
    render(view, ratio, bloom);
  }

  // Project a position on the near side of the ring into CSS pixels.
  function ringAt(camera, x) {
    const angle = tilt(camera.yaw);
    const y = Math.sqrt(2.12 ** 2 - x * x) * Math.sin(flat ? 0.38 : camera.pitch);
    return [x * Math.cos(angle) + y * Math.sin(angle), y * Math.cos(angle) - x * Math.sin(angle)];
  }

  function place(node, x, path) {
    const [cx, cy, r] = view.giant;
    const [u, v] = ringAt(view, x);
    node.style.left = cx + r * u + 'px';
    node.style.top = cy + r * v + 'px';
    if (path) markerPositions[path] = x;
  }

  function wake() {
    if (!document.hidden && !frame) frame = requestAnimationFrame(article ? updateArticle : update);
  }

  function resize() {
    const w = sky.clientWidth,
      h = sky.clientHeight;
    if (w === width && h === height) return;
    width = w;
    height = h;
    ratio = Math.min(1.75, devicePixelRatio, 2400 / width, Math.sqrt(3200000 / (width * height)));
    canvas.width = Math.round(width * ratio);
    canvas.height = Math.round(height * ratio);
    flight = null;
    wake();
  }

  canvas.addEventListener('webglcontextlost', () => {
    if (flat) return;
    flat = true;
    render = fallback() || render;
    wake();
  });
  reduce.addEventListener('change', () => {
    intro = false;
    flight = arrival = null;
    wake();
  });
  document.addEventListener('visibilitychange', wake);
  new ResizeObserver(resize).observe(sky);
  canvas.classList.add('ready');
  let updateArticle;
  if (article) {
    updateArticle = setupArticle();
    resize();
    return;
  }

  function setupArticle() {
    // Same order as the index and the previous/next links. Each project
    // faces the sun from a different point on the orbit.
    const entries = [
      [10, 'Signal processing engine', 0.12],
      [11, 'Neural signal denoiser', 0.58],
      [12, 'Terminal raycaster', 1.08],
      [14, 'Desktoad', 1.31],
      [8, 'Two-link robot arm', 1.53],
      [3, 'High-altitude RF payload', 1.95],
      [7, 'Arm kinematics calculator', 2.62],
      [1, 'Analog theremin', 3.12],
      [2, 'Wi-Fi field detector', 3.57],
      [5, 'Water game robot', 4.1],
      [4, 'Hypixel Bazaar tracker', 4.68],
      [13, 'Learning C++', 5.76]
    ];
    const current = entries.findIndex(([n]) => location.pathname.endsWith('/Project' + n + '.html'));
    const phase = entries[current][2];
    const longitude = (index) => (2 * index) / (entries.length - 1) - 1;
    const number = (i) => String(i + 1).padStart(2, '0');
    const hero = document.querySelector('.phero');
    const pager = document.querySelector('.pager');
    const map = document.createElement('nav');
    map.className = 'case-map';
    map.setAttribute('aria-label', 'Projects on the rings');
    map.innerHTML =
      '<div class="selector__track"></div><div class="case-map__links"><a>←</a><a></a><a>→</a></div>';
    hero.append(map);
    const track = map.firstElementChild;
    const [prev, label, next] = map.querySelectorAll('a');
    const links = entries.map(([n, title], i) => {
      const link = document.createElement('a');
      link.href = i === current ? '#article' : '../Project' + n + '/Project' + n + '.html';
      link.setAttribute('aria-label', title);
      if (i === current) {
        link.setAttribute('aria-current', 'page');
        link.textContent = number(i);
      }
      link.addEventListener('pointerenter', (e) => {
        if (e.pointerType === 'mouse') preview(i);
      });
      link.addEventListener('focus', () => preview(i));
      track.append(link);
      return link;
    });
    let focus = current;
    function preview(i) {
      links[focus].classList.remove('over');
      focus = i;
      links[i].classList.add('over');
      label.href = links[i].href;
      label.textContent = i === current ? number(i) + '  /  ' + entries.length : entries[i][1] + ' ↗';
      label.setAttribute('aria-label', i === current ? 'Read ' + entries[current][1] : entries[i][1]);
    }
    for (const [control, step] of [
      [prev, -1],
      [next, 1]
    ]) {
      const i = current + step;
      if (!links[i]) {
        control.href = '../index.html#work';
        control.setAttribute('aria-label', 'All projects');
        control.addEventListener('pointerenter', () => preview(current));
        continue;
      }
      control.href = links[i].href;
      control.setAttribute('aria-label', (step === -1 ? 'Previous' : 'Next') + ' project, ' + entries[i][1]);
      control.addEventListener('pointerenter', () => preview(i));
      control.addEventListener('focus', () => preview(i));
    }
    preview(current);
    map.addEventListener('focusout', (e) => {
      if (!map.contains(e.relatedTarget)) preview(current);
    });

    let turn = 0,
      lift = 0,
      dx = 0,
      dy = 0;
    map.addEventListener('pointerdown', (e) => {
      if (!e.isPrimary || e.button !== 0 || e.target.closest('.case-map__links')) return;
      drag = { x: e.clientX, y: e.clientY, turn, lift, id: e.pointerId };
    });
    map.addEventListener('pointermove', (e) => {
      if (drag && drag.id === e.pointerId) {
        const x = e.clientX - drag.x,
          y = e.clientY - drag.y;
        if (!drag.moved && Math.abs(x) + Math.abs(y) < 6) return;
        if (!drag.moved) map.setPointerCapture(e.pointerId);
        drag.moved = true;
        turn = drag.turn - (x * 4) / Math.min(width, 780);
        lift = clamp(drag.lift + y / height, -0.16, 0.12);
      } else if (e.pointerType === 'mouse' && !reduce.matches) {
        dx = (e.clientX / width - (compact.matches ? 0.5 : 0.75)) * 0.4;
        dy = (e.clientY / height - 0.5) * 0.085;
      }
      wake();
    });
    map.addEventListener('pointerleave', () => {
      preview(current);
      dx = dy = 0;
      wake();
    });
    window.addEventListener('pointerup', () => {
      drag = null;
    });
    window.addEventListener('pointercancel', () => {
      drag = null;
    });
    window.addEventListener('scroll', wake, { passive: true });
    new ResizeObserver(wake).observe(document.body);
    let a = phase,
      b = 0;
    return function tick(t) {
      frame = 0;
      const ease = reduce.matches ? 1 : 1 - Math.exp(-Math.min(70, t - last) / (drag ? 40 : 110));
      last = t;
      a += (phase + turn + dx - a) * ease;
      b += (lift + dy - b) * ease;
      const w = width,
        h = height;
      const small = compact.matches;
      const stage = map.offsetHeight;
      const r = small ? Math.min(w * 0.267, (stage - 100) * 0.39) : Math.min(w * 0.195, h * 0.338);
      const cx = small ? w * 0.5 : w * 0.755,
        cy = small ? (stage + 14) * 0.5 : h * 0.447;
      const pitch = clamp(0.303 + 0.055 * Math.sin(phase * 3) + b, 0.11, 0.48);
      const visible = {
        yaw: a,
        pitch,
        sky: [0.6 + 0.25 * Math.sin(a), -0.33 + 0.22 * Math.cos(a)],
        giant: [cx, cy, r],
        far: [cx - r * (1.06 + 0.2 * Math.sin(a)), cy - r * 0.78, r * 0.074],
        near: [cx + r * (0.92 + 0.11 * Math.cos(a)), cy + r * 0.85, r * 0.133],
        opening: 0,
        work: 0
      };
      const scroll = window.scrollY;
      const leave = clamp(scroll / (small ? stage : Math.min(h, hero.offsetHeight)));
      const progress = clamp(scroll / Math.max(1, document.documentElement.scrollHeight - h));
      const end = clamp((h - pager.getBoundingClientRect().top) / Math.min(350, h * 0.5));
      const reading = {
        yaw: phase + 1 + progress * 1.9,
        pitch: 0.23 + 0.18 * Math.sin(progress * 4),
        sky: [0.55 + progress * 0.38, -0.68 - progress * 1.55],
        giant: [-0.078 * w, h * (0.42 + 0.27 * Math.cos(progress * 5)), Math.min(w * 0.17, h * 0.39)],
        far: [w * (0.92 - 0.12 * progress), h * (0.6 - progress * 0.67), r * 0.13],
        near: [w * (1.06 - 0.1 * progress), h * (1.1 - progress * 0.77), r * 0.54],
        opening: 0,
        work: 0
      };
      const exit = {
        ...reading,
        yaw: phase + 0.46,
        pitch: 0.21,
        giant: [w * 0.52, h * 1.04, Math.min(w * 0.27, h * 0.43)],
        near: [w * 1.1, h * 0.65, r * 0.15]
      };
      const destination = reduce.matches
        ? leave > 0.48
          ? reading
          : visible
        : between(between(visible, reading, smooth(leave)), exit, smooth(end));
      const reach = Math.min(1.76, ((small ? 0.405 : 0.193) * w) / r);
      const shift = Math.min(2.06 - reach, Math.sin(flat ? 0.38 : pitch) * 2.04 * Math.tan(tilt(a)));
      const point = (i) => longitude(i) * reach - shift;
      drawFrame(passage(destination, t, point(current)));
      // Fade the map before the camera moves behind the text column.
      const opacity =
        clamp(1 - leave * 3.6) *
        (arrival ? smooth(clamp(((t - arrival.start) / arrival.duration - 0.7) / 0.3)) : 1);
      map.style.opacity = opacity;
      map.inert = opacity < 0.1;
      const entry = arrival?.from ? smooth(clamp((t - arrival.start - 340) / 340)) : 1;
      sky.style.setProperty(
        '--shade',
        entry * (1 - smooth(clamp((scroll - hero.offsetHeight + h * 0.25) / (h * 0.25))))
      );
      sky.style.setProperty('--veil', small ? clamp(leave * 4) : 0);
      if (opacity > 0) {
        links.forEach((link, i) => {
          place(link, point(i), link.pathname);
          link.style.width = Math.min(44, (2 * reach * r) / (links.length - 1)) + 'px';
        });
      }
      if (arrival || Math.abs(phase + turn + dx - a) + Math.abs(lift + dy - b) > 0.00015) wake();
    };
  }

  const scene = canvas.closest('.orbit');
  const welcome = sky.querySelector('.orbit__welcome');
  const orbitLabel = canvas.getAttribute('aria-label');
  const base = welcome.querySelector('.orbit__base');
  const shade = sky.querySelector('.sky__shade');
  const back = sky.querySelector('.return');
  const actions = sky.querySelector('.orbit__actions');
  const far = sky.querySelector('.destination--far');
  const near = sky.querySelector('.destination--near');
  const selector = sky.querySelector('.selector');
  const index = document.querySelector('[data-index]');
  const footer = document.querySelector('.site-footer');
  const sections = [...document.querySelectorAll('main > .page')];
  if (arrival) intro = false;
  let yaw = home.yaw,
    pitch = home.pitch,
    goal = { ...home };
  let active,
    choices,
    spin = 0,
    turn = 0;
  let lastScroll = window.scrollY;
  // Browser restoration and fragment jumps also dispatch scroll events.
  // Let those settle without treating them as someone reading the list.
  let returningTo = null;
  for (const event of ['wheel', 'touchmove', 'keydown', 'pointerdown']) {
    window.addEventListener(
      event,
      () => {
        returningTo = null;
      },
      { once: true, passive: true }
    );
  }

  // Both ways of browsing the work use the original links and descriptions.
  const preview = selector.querySelector('.selector__link');
  const track = selector.querySelector('.selector__track');
  const satellite = track.querySelector('.selector__satellite');
  const projects = [...index.children].map((row) => {
    const link = row.querySelector('a');
    const title = row.querySelector('.idx__title').textContent;
    const marker = document.createElement('button');
    marker.type = 'button';
    marker.textContent = row.querySelector('.idx__n').textContent;
    marker.setAttribute('aria-label', title);
    const item = { row, link, title, marker };
    track.append(marker);
    marker.addEventListener('click', () => browse(item));
    marker.addEventListener('focus', () => browse(item));
    link.addEventListener('focus', () => {
      // Keep keyboard focus below the fixed preview without moving a link mid-tap.
      if (compact.matches && !link.matches(':active')) {
        browse(item);
        lastScroll = window.scrollY;
      } else select(item);
    });
    link.addEventListener('pointermove', (e) => {
      if (e.pointerType === 'mouse' && !flight) select(item);
    });
    return item;
  });

  function select(item) {
    if (item === active) return;
    active = item;
    satellite.textContent = item.marker.textContent;
    for (const project of projects) {
      project.row.classList.toggle('selected', project === item);
      project.marker.setAttribute('aria-pressed', project === item);
      project.marker.tabIndex = project === item ? 0 : -1;
    }
    preview.href = item.link.href;
    preview.querySelector('.selector__title').textContent = item.title;
    preview.querySelector('.selector__desc').textContent = item.row.querySelector('.idx__sub').textContent;
    turn = (choices.indexOf(item) / (choices.length - 1 || 1) - 0.5) * 0.88;
    wake();
  }

  function browse(item) {
    select(item);
    const rect = item.row.getBoundingClientRect();
    const top = compact.matches ? height * 0.45 : 88;
    if (rect.top >= top && rect.bottom <= height) return;
    const work = sections[0].getBoundingClientRect();
    // Reposition the list only if the new choice is outside its reading area.
    const offset = clamp(rect.top - top, work.top, work.bottom - height);
    window.scrollBy({ top: offset, behavior: 'instant' });
    lastScroll = window.scrollY;
  }

  function step(direction) {
    browse(choices[(choices.indexOf(active) + direction + choices.length) % choices.length]);
  }

  function filter() {
    choices = projects.filter(({ row }) => !row.hidden);
    for (const { row, marker } of projects) marker.hidden = row.hidden;
    active = null;
    select(choices[0]);
  }

  index.addEventListener('filterchange', filter);
  // Store the selection in this one history entry. A new visit starts with
  // the complete index, while Back restores the filter and highlighted row.
  document.addEventListener('click', (e) => {
    const link = e.target.closest('.idx__link, .selector__link');
    if (!link) return;
    const tag = document.querySelector('[data-filter][aria-pressed=true]').dataset.filter;
    history.replaceState({ ...history.state, project: link.href, tag }, '');
  });

  function resume() {
    const saved = history.state;
    const buttons = [...document.querySelectorAll('[data-filter]')];
    const button = buttons.find((btn) => btn.dataset.filter === saved?.tag);
    if (button) button.click();
    else filter();
    const url = saved?.project || (location.hash === '#work' && document.referrer);
    const item = choices.find((choice) => choice.link.href === url);
    if (item) select(item);
    spin = turn;
    // Wait for the browser's initial hash jump or Back restoration. On a
    // fresh link from an article the matching row may be below the fold.
    if (location.hash === '#work' && item) {
      returningTo = item;
      window.addEventListener('pageshow', alignReturn, { once: true });
    }
  }

  function alignReturn() {
    requestAnimationFrame(() => {
      if (!returningTo || location.hash !== '#work') return;
      const work = sections[0].getBoundingClientRect();
      if (work.top <= 1 && work.bottom >= height - 1) browse(returningTo);
    });
  }
  selector.querySelectorAll('[data-step]').forEach((button) => {
    button.addEventListener('click', () => step(+button.dataset.step));
  });
  selector.addEventListener('keydown', (e) => {
    if (e.key === 'Enter' && track.contains(e.target)) {
      e.preventDefault();
      preview.click();
      return;
    }
    if (!['ArrowLeft', 'ArrowRight'].includes(e.key)) return;
    e.preventDefault();
    step(e.key === 'ArrowRight' ? 1 : -1);
    if (track.contains(e.target)) active.marker.focus();
  });

  // Coordinates are CSS pixels from the top left. Radii are projected sizes.
  // These stops are shared by native scrolling, deep links, and direct flights.
  function stops() {
    const w = width,
      h = height;
    const small = compact.matches;
    const short = small && h <= 520;
    const x = small ? (short ? 0.28 : 0.5) * w : 0.245 * w;
    const y = small ? (short ? 0.273 : 0.18) * h : 0.42 * h;
    const r = small
      ? Math.min((short ? 0.124 : 0.216) * w, (short ? 0.115 : 0.09) * h)
      : Math.min(0.121 * w, 0.218 * h);
    const a = yaw,
      b = pitch;
    const radius = Math.min(w * 0.42, h * 0.387);
    const portrait = 1 - smooth(clamp((w / h - 0.75) / 0.65));
    const mx = clamp(0.5 * w + radius * (-1.47 + 0.73 * portrait - 0.38 * Math.sin(a)), 0.1 * w, 0.31 * w);
    const nx = clamp(0.5 * w + radius * (1.44 - 0.78 * portrait + 0.68 * Math.sin(a)), 0.69 * w, 0.9 * w);
    const offset = small ? 0.085 * h : 0.22 * h;
    const moon = small ? Math.min(0.29 * w, 0.115 * h) : Math.min(0.194 * w, 0.355 * h);
    const distant = [x + r * 1.38, y - offset, 0.31 * r];
    return [
      {
        yaw: a,
        pitch: b,
        sky: [0.43 * Math.sin(a), 0.76 * b + 0.28 * (1 - Math.cos(a))],
        giant: [0.5 * w, 0.5 * h, radius],
        far: [mx, clamp(0.5 * h - radius * (0.85 - 0.4 * b + portrait * 0.55), 0.19 * h, 0.33 * h), 0.07 * radius],
        near: [
          nx,
          clamp(0.5 * h + radius * (0.76 - 0.65 * b + portrait * 0.78), 0.68 * h, 0.81 * h),
          0.152 * radius
        ],
        opening: 1,
        work: 0
      },
      {
        yaw: 0.84 + spin,
        pitch: 0.39 + 0.045 * Math.cos(spin * 6),
        sky: [0.43 + spin * 0.1, 0.055],
        giant: [x, y, r],
        far: [x - r * 1.46, y - r * 0.94, 0.066 * r],
        near: [x + r * 1.48, y + r * 0.74, 0.105 * r],
        opening: 0,
        work: 1
      },
      {
        yaw: 0.77,
        pitch: 0.2,
        sky: [-0.19, -0.44],
        giant: distant,
        far: [x - 0.11 * r, y + 0.35 * r, moon],
        near: [-0.4 * w, h, 0.12 * r],
        opening: 0,
        work: 0
      },
      {
        yaw: 2.73,
        pitch: 0.54,
        sky: [-0.45, -0.9],
        giant: small ? [w * 0.03, h * 0.27, r * 2.46] : [-0.13 * w, h * 0.66, Math.min(w * 0.51, h * 0.83)],
        far: [-0.45 * w, -0.6 * h, 0.16 * r],
        near: [x + r * 1.2, y - 0.44 * r, 0.23 * r],
        opening: 0,
        work: 0
      },
      {
        yaw: 3.9,
        pitch: 0.13,
        sky: [0.55, -1.14],
        giant: [x - 0.47 * r, y - 0.08 * r, r * 1.81],
        far: [-0.45 * w, -0.6 * h, 0.16 * r],
        near: [x + 1.1 * r, y + 0.86 * r, 0.47 * r],
        opening: 0,
        work: 0
      },
      {
        yaw: 3.63,
        pitch: 0.24,
        sky: [0.92, -0.56],
        giant: [x - 0.99 * r, y - 0.75 * r, r * 0.74],
        far: [x - 1.42 * r, y + r * 0.84, 0.07 * r],
        near: [x + 0.22 * r, y + 0.62 * r, moon * 0.85],
        opening: 0,
        work: 0
      }
    ];
  }

  function between(from, to, t) {
    const result = {};
    for (const key in from) {
      result[key] = Array.isArray(from[key])
        ? from[key].map((value, i) => mix(value, to[key][i], t))
        : mix(from[key], to[key], t);
    }
    return result;
  }

  function scrollView() {
    const views = stops();
    for (let i = 0; i < sections.length; i++) {
      const top = sections[i].getBoundingClientRect().top / height;
      const begin = i === 0 ? 0.98 : 0.77;
      if (top >= begin) return views[i];
      if (top > 0.1) {
        const t = (begin - top) / (begin - 0.1);
        if (reduce.matches) return t < (i === 0 ? 0.15 : 0.5) ? views[i] : views[i + 1];
        return between(views[i], views[i + 1], smooth(t));
      }
    }
    return views[views.length - 1];
  }

  function tether(link, [x, y, r]) {
    link.style.left = x + 'px';
    link.style.top = y + 'px';
    link.style.setProperty('--size', Math.max(44, 2 * r + 18) + 'px');
  }

  // Project points along the front arc of the ring into the same coordinate
  // system as the canvas. Keep spacing even along the major axis.
  function projectMarkers() {
    const r = view.giant[2];
    const count = choices.length;
    const half = compact.matches ? 1.86 : 1.69;
    const spacing = (2 * half * r) / Math.max(1, count - 1);
    choices.forEach(({ marker, link }, i) => {
      place(marker, count === 1 ? 0 : ((2 * i) / (count - 1) - 1) * half, link.pathname);
      marker.style.width = Math.min(44, spacing) + 'px';
    });
    // Follow the same arc as the buttons, including when skipping projects.
    place(satellite, count === 1 ? 0 : (half * spin) / 0.44);
  }

  function display(bloom) {
    const welcomeOpacity = clamp((view.opening - 0.6) * 2.5);
    welcome.style.opacity = welcomeOpacity;
    welcome.inert = welcomeOpacity < 0.1;
    base.style.opacity = clamp((view.opening - 0.96) * 25);
    base.inert = view.opening <= 0.96;
    if (welcomeOpacity) {
      tether(far, view.far);
      tether(near, view.near);
    }
    shade.style.opacity =
      clamp((1 - view.opening) * 2) * (arrival ? smooth(clamp((last - arrival.start) / 900)) : 1);
    const showProjects = view.work >= 0.86;
    if (selector.hidden === showProjects) {
      selector.hidden = !showProjects;
      canvas.setAttribute(
        'aria-label',
        showProjects
          ? 'Project rings. Drag or use left and right arrows to browse. Press Enter to open the project.'
          : orbitLabel
      );
    }
    canvas.tabIndex = welcome.inert && !showProjects ? -1 : 0;
    if (!selector.hidden) {
      selector.style.opacity = clamp((view.work - 0.86) / 0.14);
      projectMarkers();
    }
    back.hidden = view.opening > 0.05 || view.work > 0.92 || footer.getBoundingClientRect().top < height;
    if (compact.matches)
      sky.style.setProperty(
        '--edge',
        mix(
          height <= 520 ? 43 : 37,
          100,
          arrival ? Math.max(view.opening, 1 - smooth(clamp((last - arrival.start - 480) / 600))) : view.opening
        ) + '%'
      );
    drawFrame(view, bloom);
  }

  function update(t) {
    frame = 0;
    const dt = Math.min(65, t - last);
    last = t;
    if (start === null) start = t;
    const ease = reduce.matches ? 1 : 1 - Math.exp(-dt / (drag ? 48 : 108));
    yaw += (goal.yaw - yaw) * ease;
    pitch += (goal.pitch - pitch) * ease;
    spin += (turn - spin) * (reduce.matches ? 1 : 1 - Math.exp(-dt / 70));
    view = scrollView();
    let bloom = 0;
    if (intro) {
      const p = clamp((t - start) / 2350 + Math.max(0, window.scrollY) / height);
      if (p === 1 || reduce.matches) intro = false;
      else {
        const radius = Math.min(width * 1.18, height * 1.25);
        const close = {
          yaw: -0.58,
          pitch: 0.105,
          sky: [-0.68, -0.19],
          giant: [width * 0.46 + radius * 0.46, height * 0.15 + radius * 0.88, radius],
          far: [width * 0.12, -height * 0.12, radius * 0.055],
          near: [width * 1.26, height * 0.81, radius * 0.39],
          opening: 1,
          work: 0
        };
        const pull = 1 - (1 - p) ** 3.65;
        view = between(close, view, pull);
        bloom = (0.5 + 0.85 * Math.sin(Math.PI * clamp(p * 3))) * (1 - smooth(clamp(p * 1.9)));
      }
    }
    view = passage(view, t, (turn * (compact.matches ? 1.86 : 1.69)) / 0.44);
    if (flight) {
      const progress = clamp((t - flight.start) / 1050);
      if (progress === 1) flight = null;
      else {
        const arc = Math.sin(Math.PI * progress) ** 2;
        view = between(flight.from, view, smooth(progress));
        view.giant[2] *= 1 + 0.54 * arc;
        view.pitch *= 1 - 0.5 * arc;
        view.sky[1] -= 0.22 * arc;
      }
    }
    display(bloom);
    if (
      flight ||
      arrival ||
      intro ||
      Math.abs(yaw - goal.yaw) + Math.abs(pitch - goal.pitch) + Math.abs(spin - turn) > 0.00015
    )
      wake();
  }

  function restore() {
    if (drag) drag.velocity = 0;
    exploring = intro = false;
    arrival = null;
    scene.classList.remove('exploring');
    yaw -= Math.round(yaw / (2 * Math.PI)) * 2 * Math.PI;
    goal = { ...home };
    wake();
  }

  // Let the browser update focus, the URL and scroll history. A direct jump
  // flies between the two views without flashing all intermediate sections.
  document.querySelectorAll('a[href^="#"]').forEach((link) => {
    link.addEventListener('click', (e) => {
      if (e.metaKey || e.altKey || e.ctrlKey || e.shiftKey || e.defaultPrevented) return;
      restore();
      if (reduce.matches || !view) return;
      const target = document.querySelector(link.hash);
      if (!target || Math.abs(target.getBoundingClientRect().top) < 2) return;
      flight = { from: view, start: performance.now() };
      if (target.matches('.page')) {
        target.animate([{ opacity: 0 }, { opacity: 0, offset: 0.36 }, { opacity: 1 }], { duration: 980 });
      }
    });
  });

  function orbit(a, b) {
    exploring = true;
    intro = false;
    scene.classList.add('exploring');
    goal.yaw = a;
    goal.pitch = clamp(b, 0.055, 1.15);
    wake();
  }

  function destination(x, y) {
    const hit = ([cx, cy, r]) => Math.hypot(x - cx, y - cy) < Math.max(22, r);
    if (hit(view.near)) return near;
    if (hit(view.far)) return far;
    if (hit(view.giant)) return view.work > 0.95 ? preview : sky.querySelector('.destination--planet');
    return null;
  }

  sky.addEventListener('pointerdown', (e) => {
    if (!view || !e.isPrimary || e.button !== 0) return;
    const marker = choices.findIndex((p) => p.marker === e.target);
    if (e.target !== canvas && marker === -1) return;
    drag = {
      id: e.pointerId,
      x: e.clientX,
      y: e.clientY,
      yaw,
      pitch,
      previousX: e.clientX,
      time: e.timeStamp,
      velocity: 0,
      choice: marker === -1 ? choices.indexOf(active) : marker,
      moved: false
    };
    e.target.setPointerCapture(e.pointerId);
  });

  sky.addEventListener(
    'pointermove',
    (e) => {
      if (!view) return;
      const x = e.clientX,
        y = e.clientY;
      if (drag && e.pointerId === drag.id) {
        const dx = x - drag.x,
          dy = y - drag.y;
        if (!drag.moved && Math.abs(dx) + Math.abs(dy) < 5) return;
        if (!drag.moved) sky.setPointerCapture(e.pointerId);
        drag.moved = true;
        if (view.opening > 0.95) {
          const speed = 5 / Math.min(1100, width);
          const delta = Math.max(8, e.timeStamp - drag.time);
          drag.velocity = mix(drag.velocity, ((drag.previousX - x) * speed) / delta, 0.6);
          drag.previousX = x;
          drag.time = e.timeStamp;
          orbit(drag.yaw - dx * speed, drag.pitch + dy * speed * 0.55);
        } else if (view.work > 0.95) {
          const distance = (3.4 * view.giant[2]) / Math.max(1, choices.length - 1);
          const shift = Math.round((dx - 0.36 * dy) / distance);
          const item = choices[clamp(drag.choice + shift, 0, choices.length - 1)];
          if (active !== item) browse(item);
        }
      } else if (e.pointerType === 'mouse') {
        const link = destination(x, y);
        canvas.classList.toggle('pointing', !!link);
        canvas.title = view.opening > 0.6 ? '' : link === preview ? active.title : link?.textContent || '';
        if (view.opening > 0.95 && !exploring && !reduce.matches) {
          goal.yaw = (x / width - 0.5) * 0.18;
          goal.pitch = home.pitch + (y / height - 0.5) * 0.06;
          wake();
        }
      }
    },
    { passive: true }
  );

  canvas.addEventListener('pointerup', (e) => {
    if (drag && e.pointerId === drag.id && !drag.moved) destination(e.clientX, e.clientY)?.click();
  });
  sky.addEventListener('pointerup', (e) => {
    if (drag?.moved && exploring && !reduce.matches && e.timeStamp - drag.time < 80) {
      goal.yaw += clamp(drag.velocity * 92, -0.48, 0.48);
      wake();
    }
    drag = null;
  });
  sky.addEventListener('pointercancel', () => {
    drag = null;
  });
  sky.addEventListener('pointerleave', () => {
    if (exploring || drag) return;
    goal = { ...home };
    wake();
  });
  canvas.addEventListener('keydown', (e) => {
    if (view.work > 0.95 && e.key === 'Enter') {
      preview.click();
      return;
    }
    if (view.work > 0.95 && ['ArrowRight', 'ArrowLeft'].includes(e.key)) {
      e.preventDefault();
      step(e.key === 'ArrowRight' ? 1 : -1);
      return;
    }
    if (view.opening < 0.95) return;
    const delta = e.shiftKey ? 0.5 : 0.14;
    switch (e.key) {
      case 'ArrowLeft':
        orbit(goal.yaw + delta, goal.pitch);
        break;
      case 'ArrowRight':
        orbit(goal.yaw - delta, goal.pitch);
        break;
      case 'ArrowUp':
        orbit(goal.yaw, goal.pitch + delta / 2);
        break;
      case 'ArrowDown':
        orbit(goal.yaw, goal.pitch - delta / 2);
        break;
      case 'Home':
      case 'Escape':
        restore();
        break;
      default:
        return;
    }
    e.preventDefault();
  });
  sky.querySelector('[data-orbit-reset]').addEventListener('click', restore);
  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape' && !e.defaultPrevented && exploring) restore();
  });
  window.addEventListener(
    'scroll',
    () => {
      // On a phone the list and the ring live on separate parts of the screen.
      // Keep the marker on the project crossing the reading line during a swipe.
      const y = window.scrollY;
      if (returningTo) alignReturn();
      else if (compact.matches && !flight && !drag && y !== lastScroll && view?.work > 0.95) {
        const current = choices.find(({ row }) => row.getBoundingClientRect().bottom >= height * 0.53);
        if (current) select(current);
      }
      lastScroll = y;
      if (exploring && y > height) restore();
      wake();
    },
    { passive: true }
  );
  new ResizeObserver(() => {
    if (returningTo) alignReturn();
    wake();
  }).observe(document.body);
  canvas.tabIndex = 0;
  actions.hidden = far.hidden = near.hidden = false;
  sky.classList.add('live');
  if (intro) {
    const opening = { duration: 1050, delay: 350, fill: 'backwards', easing: 'cubic-bezier(.2,.66,.21,1)' };
    welcome.querySelector('h1').animate(
      [
        { opacity: 0, letterSpacing: '.82em', filter: 'blur(7px)' },
        { opacity: 1, letterSpacing: '.4em', filter: 'blur(0)' }
      ],
      opening
    );
    for (const link of welcome.querySelectorAll('.destination, .orbit__base')) {
      link.animate([{ opacity: 0 }, { opacity: 1 }], {
        ...opening,
        delay: link.matches('.destination--planet') ? 610 : 790,
        duration: 700
      });
    }
  }
  resume();
  resize();
})();
