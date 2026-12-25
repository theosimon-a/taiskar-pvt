/* Fumaça do VJ. Os bocais da máquina fornecem a pose em coordenadas do mundo. */
(function (root) {
  'use strict';

  const caps = [10, 18, 28, 40];
  const screenRadius = [.16, .20, .24, .27];
  const maxParticles = caps.at(-1), tile = 64, atlasSide = tile * 2, stride = 10;
  const tau = 2 * Math.PI;
  const particles = Array.from({length: maxParticles}, () => ({}));
  const stillPuffs = Array.from({length: 8}, () => ({}));
  const jets = Array.from({length: 4}, () => ({jet: true, tile: 3}));
  const visible = [];
  const light = new Float32Array(3);
  const graphics = new WeakMap(), listened = new WeakSet();
  const media = root.matchMedia?.('(prefers-reduced-motion: reduce)');
  const clamp = x => Number.isFinite(x) ? Math.max(0, Math.min(1, x)) : 0;
  const ease = x => { const u = clamp(x); return u * u * (3 - 2 * u); };
  const disabledOutlets = Object.freeze([]);
  let source = null, outlets = disabledOutlets, getFloor = null;
  let amount = 0, spread = .48, speed = .42, count = 0, haze = false;
  let clock = null, seed = 0x19832e15;
  let cap = caps[2], quiet = false, settled = 0, jetCount = 0, drawn = 0, drawCalls = 0, error = '';
  let atlas;

  function reset() {
    count = 0;
    clock = null;
    for (const f of outlets) {
      f.remainder = 0;
      f.still = 0;
      f.jet = 0;
    }
    haze = false;
    settled = 0;
    jetCount = 0;
    drawn = 0;
    drawCalls = 0;
    seed = 0x19832e15;
  }

  function clear() {
    reset();
    source = null;
    outlets = disabledOutlets;
    getFloor = null;
    amount = 0;
  }

  function setStage(rows, floor, controls) {
    if (!Array.isArray(rows) || !rows.length) { clear(); return; }
    if (rows !== source) {
      reset();
      source = rows;
      outlets = [];
      for (const f of rows.slice(0, 4)) {
        if (!f || ![f.x, f.y, f.z, f.dx, f.dy, f.dz].every(Number.isFinite)) continue;
        const n = Math.hypot(f.dx, f.dy, f.dz);
        if (n < .001) continue;
        outlets.push({id: f.id, x: f.x, y: f.y, z: f.z, dx: f.dx / n, dy: f.dy / n, dz: f.dz / n, amount: 0, remainder: 0, still: 0, jet: 0});
      }
    }
    if (!outlets.length) { clear(); return; }
    getFloor = typeof floor === 'function' ? floor : null;
    amount = 0;
    for (const [i, f] of outlets.entries()) {
      f.amount = clamp(controls.outputs?.[i] ?? controls.amount);
      amount = Math.max(amount, f.amount);
    }
    spread = clamp(controls.spread);
    speed = clamp(controls.speed);
  }

  function snapshot() {
    return {
      emitting: amount > 0,
      outlets: outlets.map(f => ({...f})),
      particles: count + settled + jetCount,
      jets: jetCount,
      visible: drawn,
      drawCalls,
      cap,
      reducedMotion: quiet,
      time: clock,
      error
    };
  }

  function random() {
    seed = (Math.imul(1664525, seed) + 1013904223) >>> 0;
    return seed / 4294967296;
  }

  function spawn(nozzle, age) {
    if (count >= cap - jetCount) return;
    const p = particles[count++];
    p.nozzle = nozzle;
    p.age = age;
    p.life = 3.45 + random() * 1.50;
    p.size = .83 + random() * .34;
    p.velocity = .84 + random() * .32;
    p.drift = (random() * 2 - 1) * (.11 + .41 * spread);
    p.phase = random() * tau;
    p.spin = (random() * 2 - 1) * .22;
    p.tile = Math.floor(random() * 3);
    p.gain = .21 + nozzle.amount * .49;
    p.spread = spread;
    p.speed = speed;
  }

  function advance(time, nextQuiet) {
    const first = clock === null || time < clock;
    const dt = first ? 0 : Math.min(time - clock, .12);
    if (first || nextQuiet !== quiet) reset();
    clock = time;
    quiet = nextQuiet;
    jetCount = 0;
    haze = false;
    for (const f of outlets) {
      const a = f.amount, pressure = first ? 1 : 1 - Math.exp(-dt * (a > f.jet ? 12 : 8));
      f.jet += (a - f.jet) * pressure;
      if (!a && f.jet < .004) f.jet = 0;
      if (quiet) {
        const fade = first ? .20 : 1 - Math.exp(-dt * 3.5);
        f.still += (a - f.still) * fade;
        if (!a && f.still < .003) f.still = 0;
      }
      if (f.jet > .004) jetCount++;
      if (f.jet || f.still) haze = true;
    }
    if (quiet) return;

    for (let i = count - 1; i >= 0; i--) {
      const p = particles[i];
      p.age += dt;
      if (p.age >= p.life) {
        particles[i] = particles[--count];
        particles[count] = p;
      }
    }
    count = Math.min(count, cap - jetCount);
    for (const f of outlets) {
      if (!f.amount) { f.remainder = 0; continue; }
      if (first) spawn(f, .19);
      const rate = Math.min((cap - outlets.length) / (4.35 * outlets.length), 1.45 + f.amount * 2.65);
      f.remainder += rate * dt;
      while (f.remainder >= 1) {
        f.remainder -= 1;
        spawn(f, f.remainder / rate);
      }
    }
  }

  function animated(p) {
    const f = p.nozzle, age = p.age, u = age / p.life;
    const d = p.velocity * (1.85 + 2.72 * p.speed) * age / (1 + age * .62) + age * (.24 + .25 * p.speed);
    const drift = p.drift * age + .34 * p.spread * u * Math.sin(p.phase + age * 1.56);
    p.x = f.x + f.dx * d + f.dz * drift;
    p.z = f.z + f.dz * d - f.dx * drift;
    p.y = f.y + f.dy * d + age * (.085 + .043 * age) + .19 * u * Math.sin(p.phase + age * 1.27);
    p.radius = p.size * (.16 + age * (.30 + .44 * p.spread) * (1 - .039 * age));
    p.alpha = p.gain * ease(age / .23) * (1 - ease((u - .25) / .75));
    p.angle = .34 * Math.sin(p.phase) + p.spin * age;
    p.stretch = 1.37 - .28 * u;
  }

  function stationary(p, f, i) {
    const near = i === 0, d = near ? 1.39 : 3.10;
    p.x = f.x + f.dx * d;
    p.z = f.z + f.dz * d;
    p.y = f.y + f.dy * d + (near ? .20 : .64);
    p.radius = (near ? .71 : 1.28) * (.64 + spread * .75);
    p.alpha = f.still * (near ? .43 : .32);
    p.angle = near ? .08 : -.12;
    p.stretch = 1.23;
    p.tile = i % 3;
  }

  function coreJet(p, f, i, time) {
    const length = .86 + speed * .90 + spread * .29;
    const sway = quiet ? 0 : Math.sin(time * 3.4 + i * 1.9) * .068 * (1 + spread);
    p.startX = f.x + f.dx * .014;
    p.startY = f.y + f.dy * .014;
    p.startZ = f.z + f.dz * .014;
    p.endX = f.x + f.dx * length + f.dz * sway;
    p.endY = f.y + f.dy * length + .11;
    p.endZ = f.z + f.dz * length - f.dx * sway;
    p.x = (p.startX + p.endX) * .5;
    p.y = (p.startY + p.endY) * .5;
    p.z = (p.startZ + p.endZ) * .5;
    p.startRadius = .045 + f.amount * .023;
    p.endRadius = .20 + .23 * spread;
    p.radius = length * .59;
    p.alpha = f.jet * (quiet ? .67 : .95);
  }

  function hash(x, y, s) {
    let n = Math.imul(x + 113, 374761393) ^ Math.imul(y + 29, 668265263) ^ Math.imul(s + 1, 1597334677);
    n = Math.imul(n ^ n >>> 13, 1274126177);
    return ((n ^ n >>> 16) >>> 0) / 4294967296;
  }

  function noise(x, y, s) {
    const i = Math.floor(x), j = Math.floor(y), a = ease(x - i), b = ease(y - j);
    const v0 = hash(i, j, s), v1 = hash(i, j + 1, s);
    return (v0 + (hash(i + 1, j, s) - v0) * a) * (1 - b) +
      (v1 + (hash(i + 1, j + 1, s) - v1) * a) * b;
  }

  function densityAtlas() {
    // Luminância guarda o relevo aparente e alfa guarda a densidade.
    const pixels = new Uint8Array(atlasSide * atlasSide * 2);
    const density = new Float32Array(tile * tile);
    for (let s = 0; s < 4; s++) {
      const ox = (s % 2) * tile, oy = Math.floor(s / 2) * tile;
      const lobeX = (hash(s, 7, 44) - .5) * 1.26;
      const lobeY = (hash(s, 2, 44) - .5) * .96;
      for (let j = 1; j < tile - 1; j++) for (let i = 1; i < tile - 1; i++) {
        const x = (i + .5) * 2 / tile - 1, y = (j + .5) * 2 / tile - 1;
        const w = noise(2.9 * x + 3, 3.4 * y - 7, s);
        const detail = noise(6.6 * x, 6.5 * y, s + 9);
        const grain = .50 * w + .34 * detail + .16 * noise(12.1 * x, 12.7 * y, s + 51);
        const m = Math.max(Math.abs(x), Math.abs(y));
        const margin = 1 - ease((m - .80) / .19);
        if (s === 3) {
          const t = (x + 1) * .5;
          const edge = Math.abs(y + (detail - .5) * (.16 + t * .45));
          const tube = 1 - ease((edge - .11) / .79);
          density[j * tile + i] = tube * ease(t / .064) *
            (1 - ease((t - .48) / .51)) * (.72 + .27 * grain);
        } else {
          const px = x + (w - .5) * .39, py = y + (detail - .5) * .24;
          const core = 1 - ease((Math.hypot(px, py * 1.12) - .03) / .77);
          const curl = 1 - ease((Math.hypot(px - lobeX, (py - lobeY) * 1.24) - .06) / .68);
          const edge = Math.max(core, curl * .78);
          density[j * tile + i] = edge * margin * (.28 + .72 * ease((grain - .14) / .59));
        }
      }
      for (let j = 1; j < tile - 1; j++) for (let i = 1; i < tile - 1; i++) {
        const k = j * tile + i, a = density[k];
        const slope = density[k + tile] - density[k - tile] + .33 * (density[k - 1] - density[k + 1]);
        const shading = clamp(.77 + .17 * a - .81 * slope);
        const offset = 2 * ((oy + j) * atlasSide + ox + i);
        pixels[offset] = Math.round(shading * 255);
        pixels[offset + 1] = Math.round(a * 255);
      }
    }
    return pixels;
  }

  const vertex = [
    'attribute vec4 point; attribute vec2 uv; attribute vec4 tint;',
    'uniform mat4 vp; varying mediump vec2 vUV; varying mediump vec4 vTint; varying mediump float above;',
    'void main(){ vUV=uv; vTint=tint; above=point.w; gl_Position=vp*vec4(point.xyz,1.0); }'
  ].join('\n');
  const fragment = [
    'precision mediump float; uniform sampler2D art; varying vec2 vUV; varying vec4 vTint; varying float above;',
    'void main(){ vec2 shape=texture2D(art,vUV).ra; float a=shape.y*vTint.a*smoothstep(0.01,0.21,above);',
    'gl_FragColor=vec4(vTint.rgb*shape.x*a,a); }'
  ].join('\n');

  function bindAttributes(gl) {
    gl.vertexAttribPointer(0, 4, gl.FLOAT, false, stride * 4, 0);
    gl.vertexAttribPointer(1, 2, gl.FLOAT, false, stride * 4, 4 * 4);
    gl.vertexAttribPointer(2, 4, gl.FLOAT, false, stride * 4, 6 * 4);
    gl.enableVertexAttribArray(0);
    gl.enableVertexAttribArray(1);
    gl.enableVertexAttribArray(2);
  }

  function prepare(gl) {
    if (graphics.has(gl)) return graphics.get(gl);
    if (gl.canvas && !listened.has(gl.canvas)) {
      listened.add(gl.canvas);
      gl.canvas.addEventListener?.('webglcontextrestored', () => graphics.delete(gl));
    }
    const state = {};
    const shaders = [];
    const priorActive = gl.getParameter(gl.ACTIVE_TEXTURE);
    gl.activeTexture(gl.TEXTURE0);
    const priorTexture = gl.getParameter(gl.TEXTURE_BINDING_2D);
    const priorBuffer = gl.getParameter(gl.ARRAY_BUFFER_BINDING);
    const priorIndices = gl.getParameter(gl.ELEMENT_ARRAY_BUFFER_BINDING);
    state.vaoExt = gl.getExtension('OES_vertex_array_object');
    const priorVao = state.vaoExt ? gl.getParameter(state.vaoExt.VERTEX_ARRAY_BINDING_OES) : null;
    try {
      const program = state.program = gl.createProgram();
      for (const [kind, code] of [[gl.VERTEX_SHADER, vertex], [gl.FRAGMENT_SHADER, fragment]]) {
        const shader = gl.createShader(kind);
        shaders.push(shader);
        gl.shaderSource(shader, code);
        gl.compileShader(shader);
        if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS)) throw Error(gl.getShaderInfoLog(shader));
        gl.attachShader(program, shader);
      }
      gl.bindAttribLocation(program, 0, 'point');
      gl.bindAttribLocation(program, 1, 'uv');
      gl.bindAttribLocation(program, 2, 'tint');
      gl.linkProgram(program);
      if (!gl.getProgramParameter(program, gl.LINK_STATUS)) throw Error(gl.getProgramInfoLog(program));
      state.vp = gl.getUniformLocation(program, 'vp');
      state.art = gl.getUniformLocation(program, 'art');
      state.texture = gl.createTexture();
      state.buffer = gl.createBuffer();
      state.index = gl.createBuffer();
      if (!state.texture || !state.buffer || !state.index) throw Error('Recursos WebGL da fumaça indisponíveis.');
      state.data = new Float32Array(maxParticles * 4 * stride);
      gl.bindTexture(gl.TEXTURE_2D, state.texture);
      atlas ??= densityAtlas();
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.LUMINANCE_ALPHA, atlasSide, atlasSide, 0, gl.LUMINANCE_ALPHA, gl.UNSIGNED_BYTE, atlas);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);

      const indices = new Uint16Array(maxParticles * 6);
      for (let n = 0; n < maxParticles; n++) {
        const a = n * 4;
        indices.set([a, a + 1, a + 2, a, a + 2, a + 3], n * 6);
      }
      if (state.vaoExt) {
        state.vao = state.vaoExt.createVertexArrayOES();
        if (!state.vao) throw Error('Estado de vértices da fumaça indisponível.');
        state.vaoExt.bindVertexArrayOES(state.vao);
      }
      gl.bindBuffer(gl.ARRAY_BUFFER, state.buffer);
      gl.bufferData(gl.ARRAY_BUFFER, state.data.byteLength, gl.DYNAMIC_DRAW);
      gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, state.index);
      gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, indices, gl.STATIC_DRAW);
      if (state.vao) bindAttributes(gl);
      graphics.set(gl, state);
      error = '';
      return state;
    } catch (cause) {
      error = cause.message || 'A fumaça não iniciou no WebGL.';
      if (state.vao) state.vaoExt.deleteVertexArrayOES(state.vao);
      if (state.buffer) gl.deleteBuffer(state.buffer);
      if (state.index) gl.deleteBuffer(state.index);
      if (state.texture) gl.deleteTexture(state.texture);
      if (state.program) gl.deleteProgram(state.program);
      graphics.set(gl, null);
      return null;
    } finally {
      for (const shader of shaders) gl.deleteShader(shader);
      if (state.vaoExt) state.vaoExt.bindVertexArrayOES(priorVao);
      else gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, priorIndices);
      gl.bindBuffer(gl.ARRAY_BUFFER, priorBuffer);
      gl.bindTexture(gl.TEXTURE_2D, priorTexture);
      gl.activeTexture(priorActive);
    }
  }

  function attributeState(gl, a) {
    return {
      on: gl.getVertexAttrib(a, gl.VERTEX_ATTRIB_ARRAY_ENABLED),
      buffer: gl.getVertexAttrib(a, gl.VERTEX_ATTRIB_ARRAY_BUFFER_BINDING),
      size: gl.getVertexAttrib(a, gl.VERTEX_ATTRIB_ARRAY_SIZE),
      type: gl.getVertexAttrib(a, gl.VERTEX_ATTRIB_ARRAY_TYPE),
      normalized: gl.getVertexAttrib(a, gl.VERTEX_ATTRIB_ARRAY_NORMALIZED),
      stride: gl.getVertexAttrib(a, gl.VERTEX_ATTRIB_ARRAY_STRIDE),
      offset: gl.getVertexAttribOffset(a, gl.VERTEX_ATTRIB_ARRAY_POINTER)
    };
  }

  function pass(gl, state, vp, size) {
    const vaoExt = state.vaoExt;
    const oldVao = vaoExt ? gl.getParameter(vaoExt.VERTEX_ARRAY_BINDING_OES) : null;
    const oldIndex = vaoExt ? null : gl.getParameter(gl.ELEMENT_ARRAY_BUFFER_BINDING);
    const oldAttributes = vaoExt ? null : [attributeState(gl, 0), attributeState(gl, 1), attributeState(gl, 2)];
    const program = gl.getParameter(gl.CURRENT_PROGRAM), buffer = gl.getParameter(gl.ARRAY_BUFFER_BINDING);
    const enabled = gl.isEnabled(gl.BLEND), cull = gl.isEnabled(gl.CULL_FACE), test = gl.isEnabled(gl.DEPTH_TEST);
    const depthMask = gl.getParameter(gl.DEPTH_WRITEMASK);
    const sr = gl.getParameter(gl.BLEND_SRC_RGB), dr = gl.getParameter(gl.BLEND_DST_RGB);
    const sa = gl.getParameter(gl.BLEND_SRC_ALPHA), da = gl.getParameter(gl.BLEND_DST_ALPHA);
    const er = gl.getParameter(gl.BLEND_EQUATION_RGB), ea = gl.getParameter(gl.BLEND_EQUATION_ALPHA);
    const oldActive = gl.getParameter(gl.ACTIVE_TEXTURE);
    gl.activeTexture(gl.TEXTURE0);
    const oldTexture = gl.getParameter(gl.TEXTURE_BINDING_2D);
    try {
      gl.useProgram(state.program);
      gl.uniformMatrix4fv(state.vp, false, vp);
      gl.uniform1i(state.art, 0);
      gl.bindTexture(gl.TEXTURE_2D, state.texture);
      if (vaoExt) vaoExt.bindVertexArrayOES(state.vao);
      gl.bindBuffer(gl.ARRAY_BUFFER, state.buffer);
      gl.bufferSubData(gl.ARRAY_BUFFER, 0, state.data.subarray(0, size * 4 * stride));
      if (!vaoExt) {
        gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, state.index);
        bindAttributes(gl);
      }
      if (!enabled) gl.enable(gl.BLEND);
      if (cull) gl.disable(gl.CULL_FACE);
      if (!test) gl.enable(gl.DEPTH_TEST);
      gl.depthMask(false);
      gl.blendEquation(gl.FUNC_ADD);
      gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
      gl.drawElements(gl.TRIANGLES, size * 6, gl.UNSIGNED_SHORT, 0);
    } finally {
      if (!enabled) gl.disable(gl.BLEND);
      if (cull) gl.enable(gl.CULL_FACE);
      if (!test) gl.disable(gl.DEPTH_TEST);
      gl.depthMask(depthMask);
      gl.blendEquationSeparate(er, ea);
      gl.blendFuncSeparate(sr, dr, sa, da);
      gl.bindTexture(gl.TEXTURE_2D, oldTexture);
      gl.activeTexture(oldActive);
      if (vaoExt) vaoExt.bindVertexArrayOES(oldVao);
      else {
        for (let a = 0; a < oldAttributes.length; a++) {
          const old = oldAttributes[a];
          if (old.buffer) {
            gl.bindBuffer(gl.ARRAY_BUFFER, old.buffer);
            gl.vertexAttribPointer(a, old.size, old.type, old.normalized, old.stride, old.offset);
          }
          if (!old.on) gl.disableVertexAttribArray(a);
        }
        gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, oldIndex);
      }
      gl.bindBuffer(gl.ARRAY_BUFFER, buffer);
      gl.useProgram(program);
    }
  }

  function tint(p, context, day) {
    // The ground/props and suspended particles use the same source terms when available.
    const ambient = .046 + day * .60;
    light[0] = ambient * .94;
    light[1] = ambient * 1.03;
    light[2] = ambient * 1.13 + .012;
    if (context?.active) context.sample(p.x, p.y, p.z, light);
    const scatter = q => {
      const x = Math.max(.016, Number.isFinite(q) ? q : ambient);
      return Math.min(.90, .91 * Math.sqrt(x / (1 + .37 * x)));
    };
    p.red = scatter(light[0]);
    p.green = scatter(light[1]);
    p.blue = scatter(light[2]);
  }

  function retain(p, vp, eye, rank, projectY) {
    const {x, y, z} = p;
    const d = Math.hypot(x - eye[0], y - eye[1], z - eye[2]);
    const depth = vp[3] * x + vp[7] * y + vp[11] * z + vp[15];
    if (d > 45 || depth < .16) return;
    p.depth = depth;
    p.radius = Math.min(p.radius, depth * screenRadius[rank] / projectY);
    p.alpha *= ease((d - .46) / 1.23) * ease((45 - d) / 13);
    if (p.alpha < .004) return;
    const clipX = vp[0] * x + vp[4] * y + vp[8] * z + vp[12];
    const clipY = vp[1] * x + vp[5] * y + vp[9] * z + vp[13];
    if (Math.abs(clipX) > depth * 1.42 || Math.abs(clipY) > depth * 1.42) return;
    const h = getFloor?.(x, z);
    p.floor = Number.isFinite(h) ? h : y - p.radius * 3;
    visible.push(p);
  }

  function drawGL(gl, opt) {
    drawn = 0;
    drawCalls = 0;
    if ((!amount && !count && !haze) || !opt?.vp || !opt.eye || !Number.isFinite(opt.time) ||
        root.document?.hidden || gl.isContextLost()) return;
    const vp = opt.vp, eye = opt.eye;
    const level = root.PVT_GRAPHICS?.profile?.()?.rank;
    const rank = Number.isInteger(level) && level >= 0 && level < caps.length ? level : 2;
    cap = caps[rank];
    const calm = !!media?.matches || root.PVT_RAVE_GRAPHICS?.settings?.()?.motion === 'still';
    advance(opt.time, calm);
    const projectX = Math.hypot(vp[0], vp[4], vp[8]), projectY = Math.hypot(vp[1], vp[5], vp[9]);
    if (!projectX || !projectY) return;
    visible.length = 0;
    let jet = 0;
    for (const f of outlets) {
      if (f.jet <= .004) continue;
      const p = jets[jet];
      coreJet(p, f, jet++, opt.time);
      retain(p, vp, eye, rank, projectY);
    }
    settled = 0;
    if (quiet) {
      for (const f of outlets) {
        if (f.still <= .003) continue;
        for (let j = 0; j < 2 && settled < cap - jetCount; j++) {
          const p = stillPuffs[settled++];
          stationary(p, f, j);
          retain(p, vp, eye, rank, projectY);
        }
      }
    } else {
      for (let i = 0; i < count; i++) {
        const p = particles[i];
        animated(p);
        retain(p, vp, eye, rank, projectY);
      }
    }
    if (!visible.length) {
      if (!amount && !count && !haze) clock = null;
      return;
    }

    const state = prepare(gl);
    if (!state) return;
    visible.sort((a, b) => b.depth - a.depth);
    const context = root.PVT_RAVE_IRRADIANCE?.context?.(gl);
    const day = ease(opt.daylight);
    const rx = vp[0] / projectX, ry = vp[4] / projectX, rz = vp[8] / projectX;
    const ux = vp[1] / projectY, uy = vp[5] / projectY, uz = vp[9] / projectY;
    const data = state.data;
    let i = 0;
    for (const p of visible) {
      tint(p, context, day);
      const u0 = ((p.tile % 2) * tile + .5) / atlasSide;
      const v0 = (Math.floor(p.tile / 2) * tile + .5) / atlasSide;
      const step = (tile - 1) / atlasSide;
      let c, s, sideX, sideY, sideZ;
      if (p.jet) {
        const dx = p.endX - p.startX, dy = p.endY - p.startY, dz = p.endZ - p.startZ;
        const across = dx * rx + dy * ry + dz * rz;
        const above = dx * ux + dy * uy + dz * uz;
        const n = Math.hypot(across, above);
        const a = n > .001 ? -above / n : 1, b = n > .001 ? across / n : 0;
        sideX = rx * a + ux * b; sideY = ry * a + uy * b; sideZ = rz * a + uz * b;
      } else {
        c = Math.cos(p.angle);
        s = Math.sin(p.angle);
      }
      for (let corner = 0; corner < 4; corner++) {
        const right = corner === 1 || corner === 2, high = corner >= 2;
        let x, y, z;
        if (p.jet) {
          const edge = (right ? p.endRadius : p.startRadius) * (high ? 1 : -1);
          x = (right ? p.endX : p.startX) + sideX * edge;
          y = (right ? p.endY : p.startY) + sideY * edge;
          z = (right ? p.endZ : p.startZ) + sideZ * edge;
        } else {
          const a = (right ? 1 : -1) * p.radius * p.stretch, b = (high ? 1 : -1) * p.radius;
          const lateral = a * c - b * s, vertical = a * s + b * c;
          x = p.x + rx * lateral + ux * vertical;
          y = p.y + ry * lateral + uy * vertical;
          z = p.z + rz * lateral + uz * vertical;
        }
        data[i++] = x;
        data[i++] = y;
        data[i++] = z;
        data[i++] = y - p.floor;
        data[i++] = u0 + (right ? step : 0);
        data[i++] = v0 + (high ? step : 0);
        data[i++] = p.red;
        data[i++] = p.green;
        data[i++] = p.blue;
        data[i++] = p.alpha;
      }
    }
    pass(gl, state, vp, visible.length);
    drawn = visible.length;
    drawCalls = 1;
  }

  root.PVT_RAVE_FOG = Object.freeze({setStage, clear, drawGL, snapshot});
})(globalThis);
