// Case 01's animation, drawn live: from a rose, down to the cells of one petal,
// and into one of them. The page tells it what to show in every frame (how deep
// we are, how far each stage of the case is turned up, which colours the blooms
// have) and it draws exactly that. What happens by itself is in cellLife.js; how
// everything looks is in shaders.js. Loaded only when somebody gets this far.

import * as S from "./shaders";
import { CellLife, skinAt, smooth } from "./cellLife";

const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x));
const mix = (a, b, t) => a + (b - a) * t;
const rgb = (hex) => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255);

const open = (url) =>
  new Promise((ok, no) => {
    const img = new Image();
    img.onload = () => ok(img);
    img.onerror = () => no(new Error(`could not load ${url}`));
    img.src = url;
  });
// AVIF first, and the ordinary picture where that is not understood
const picture = (base, name) => open(`${base}petal/${name}.avif`).catch(() => open(`${base}petal/${name}.webp`));

// a connection may stumble once
const sure = (base, name) => picture(base, name).catch(() => new Promise((r) => setTimeout(r, 1500)).then(() => picture(base, name)));

// The rose itself is enough to begin with; the inside of the cell comes after.
export async function loadArt(base, tall) {
  const [spray, mask, bench] = await Promise.all(["spray", "spray-mask", "bench"].map((n) => sure(base, n)));
  const later = Promise.all([tall ? "cell-tall" : "cell-wide", "helpers"].map((n) => sure(base, n)));
  later.catch(() => {});
  return { spray, mask, bench, later };
}

const WATER = [192, 128];
const SAP = [480, 320];
const HAZE = [120, 80];
const USED = 0.3; // how much of the pigment is used up, and made good, in a second
const SEEN = [0.52, 0.28]; // the share of it that comes in where we can watch: while it fills, and later
const POUR = 0.3; // seconds in which a gate lets go of one guest's colour
const LAKE = 0.7; // how large the vacuole is on the painting, in its own units

export function createStage(canvas, art, { tall = false, light = false, pale, deep, onLost = () => {} }) {
  const gl = canvas.getContext("webgl2", { alpha: false, antialias: false, depth: false, stencil: false, powerPreference: "high-performance", failIfMajorPerformanceCaveat: true });
  if (!gl) return null;
  // A phone may take the graphics card back at any time. Our own goodbye at the end is no loss.
  canvas.addEventListener("webglcontextlost", () => !gone && onLost("card"));
  const fine = gl.getExtension("EXT_color_buffer_float") || gl.getExtension("EXT_color_buffer_half_float");
  const PALE = rgb(pale), DEEP = rgb(deep);
  // The colours a story asks for: the hand's own, and the same pigment packed
  // twice as close. Part one never gets there, it only shades off a little.
  const inks = (st) => {
    const d = st.deep ? rgb(st.deep) : DEEP;
    return { uPale: PALE, uDeep: d, uDense: st.dense ? rgb(st.dense) : [d[0] * 0.8, d[1] * 0.52, d[2] * 0.64] };
  };
  const inkAt = ({ uPale, uDeep, uDense }, level) => uPale.map((p, i) => (level <= 1 ? mix(p, uDeep[i], level) : mix(uDeep[i], uDense[i], clamp(level - 1))));
  // On a phone the same painting is half as large, so what moves in it is drawn larger.
  const scale = tall ? 1.55 : 1;

  // ---- programs, all handed over at once so the browser can prepare them side by side
  const make = (vs, fs) => {
    const p = gl.createProgram();
    for (const [kind, text] of [[gl.VERTEX_SHADER, vs], [gl.FRAGMENT_SHADER, fs]]) {
      const s = gl.createShader(kind);
      gl.shaderSource(s, text);
      gl.compileShader(s);
      gl.attachShader(p, s);
    }
    gl.linkProgram(p);
    return { p, u: null };
  };
  const P = {
    room: make(S.FULL, S.ROOM), spray: make(S.SPRAY_V, S.SPRAY_F), dust: make(S.DUST_V, S.DUST_F), star: make(S.STAR_V, S.STAR_F),
    sky: make(S.FULL, S.SKY), dome: make(S.DOME_V, S.DOME_F), mote: make(S.MOTE_V, S.MOTE_F),
    cell: make(S.FULL, S.CELL), helper: make(S.HELPER_V, S.HELPER_F), ring: make(S.RING_V, S.RING_F), grain: make(S.GRAIN_V, S.GRAIN_F), speck: make(S.SPECK_V, S.MOTE_F),
    flow: make(S.FULL, S.FLOW), spread: make(S.FULL, S.SPREAD), press: make(S.FULL, S.PRESS), settle: make(S.FULL, S.SETTLE), ink: make(S.FULL, S.INK), mist: make(S.FULL, S.MIST),
    final: make(S.FULL, S.FINAL),
  };
  const many = gl.getExtension("KHR_parallel_shader_compile");
  const prepared = async () => {
    if (many) while (!Object.values(P).every(({ p }) => gl.getProgramParameter(p, many.COMPLETION_STATUS_KHR))) await new Promise((r) => setTimeout(r, 16));
    for (const [name, { p }] of Object.entries(P)) {
      if (gl.getProgramParameter(p, gl.LINK_STATUS)) continue;
      const why = gl.getAttachedShaders(p).map((s) => gl.getShaderInfoLog(s)).join("\n");
      throw new Error(`${name}: ${gl.getProgramInfoLog(p)}\n${why}`);
    }
  };
  function use(prog, values) {
    gl.useProgram(prog.p);
    if (!prog.u) {
      prog.u = {};
      for (let i = gl.getProgramParameter(prog.p, gl.ACTIVE_UNIFORMS) - 1; i >= 0; i--) {
        const { name, type } = gl.getActiveUniform(prog.p, i), plain = name.replace("[0]", "");
        prog.u[plain] = { type, at: gl.getUniformLocation(prog.p, name) };
      }
    }
    let unit = 0;
    for (const name in prog.u) {
      const { type, at } = prog.u[name], v = values[name];
      if (v === undefined) throw new Error(`nothing given for ${name}`);
      if (type === gl.SAMPLER_2D) {
        gl.activeTexture(gl.TEXTURE0 + unit);
        gl.bindTexture(gl.TEXTURE_2D, v);
        gl.uniform1i(at, unit++);
      } else if (type === gl.FLOAT) gl.uniform1f(at, v);
      else if (type === gl.INT) gl.uniform1i(at, v);
      else if (type === gl.FLOAT_VEC2) gl.uniform2fv(at, v);
      else if (type === gl.FLOAT_VEC3) gl.uniform3fv(at, v);
      else if (type === gl.FLOAT_VEC4) gl.uniform4fv(at, v);
      else gl.uniformMatrix4fv(at, false, v);
    }
  }

  // ---- pictures and surfaces to draw on
  function texture(img, mip = true) {
    const t = gl.createTexture();
    gl.bindTexture(gl.TEXTURE_2D, t);
    gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, true);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, img);
    if (mip) gl.generateMipmap(gl.TEXTURE_2D);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, mip ? gl.LINEAR_MIPMAP_LINEAR : gl.LINEAR);
    for (const k of [gl.TEXTURE_WRAP_S, gl.TEXTURE_WRAP_T]) gl.texParameteri(gl.TEXTURE_2D, k, gl.CLAMP_TO_EDGE);
    return t;
  }
  function sheet(w, h, kind, levels = 1) {
    const t = gl.createTexture(), f = gl.createFramebuffer();
    gl.bindTexture(gl.TEXTURE_2D, t);
    gl.texStorage2D(gl.TEXTURE_2D, levels, kind, w, h);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, levels > 1 ? gl.LINEAR_MIPMAP_NEAREST : gl.LINEAR);
    for (const k of [gl.TEXTURE_WRAP_S, gl.TEXTURE_WRAP_T]) gl.texParameteri(gl.TEXTURE_2D, k, gl.CLAMP_TO_EDGE);
    gl.bindFramebuffer(gl.FRAMEBUFFER, f);
    gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, t, 0);
    return { t, f, w, h, ok: gl.checkFramebufferStatus(gl.FRAMEBUFFER) === gl.FRAMEBUFFER_COMPLETE };
  }
  const pair = (w, h) => {
    let a = sheet(w, h, gl.RGBA16F), b = sheet(w, h, gl.RGBA16F);
    return { get now() { return a; }, get next() { return b; }, turn() { [a, b] = [b, a]; }, ok: a.ok && b.ok };
  };
  const full = (prog, values, to) => {
    if (to) {
      gl.bindFramebuffer(gl.FRAMEBUFFER, to.f);
      gl.viewport(0, 0, to.w, to.h);
    }
    use(prog, values);
    gl.bindVertexArray(null);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
  };

  const pics = { spray: texture(art.spray), mask: texture(art.mask), bench: texture(art.bench), cell: null, helpers: null };
  art.later.then(([cell, helpers]) => {
    if (gone) return;
    pics.cell = texture(cell, false);
    pics.helpers = texture(helpers);
  }, () => !gone && onLost("art"));

  // ---- shapes
  function shape(attributes, index) {
    const vao = gl.createVertexArray();
    gl.bindVertexArray(vao);
    for (const { at, data, sizes, each = 0, live = 0 } of attributes) {
      const b = gl.createBuffer(), stride = sizes.reduce((x, y) => x + y) * 4;
      gl.bindBuffer(gl.ARRAY_BUFFER, b);
      if (live) gl.bufferData(gl.ARRAY_BUFFER, live * stride, gl.DYNAMIC_DRAW);
      else gl.bufferData(gl.ARRAY_BUFFER, data, gl.STATIC_DRAW);
      let from = 0;
      sizes.forEach((n, i) => {
        gl.enableVertexAttribArray(at + i);
        gl.vertexAttribPointer(at + i, n, gl.FLOAT, false, stride, from);
        gl.vertexAttribDivisor(at + i, each);
        from += n * 4;
      });
      if (live) vao.live = b;
    }
    if (index) {
      gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, gl.createBuffer());
      gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, index, gl.STATIC_DRAW);
      vao.n = index.length;
    }
    gl.bindVertexArray(null);
    return vao;
  }
  // a sheet of squares, each vertex made by `at(i / nx, j / ny)`
  function net(nx, ny, at) {
    const points = [], index = [];
    for (let j = 0; j <= ny; j++) for (let i = 0; i <= nx; i++) points.push(...at(i / nx, j / ny));
    for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) {
      const a = j * (nx + 1) + i, b = a + nx + 1;
      index.push(a, b, a + 1, a + 1, b, b + 1);
    }
    return [new Float32Array(points), new Uint16Array(index)];
  }
  let roll = 5;
  const chance = () => {
    roll = (roll * 16807) % 2147483647;
    return roll / 2147483647;
  };

  const [sprayNet, sprayIndex] = net(26, 20, (x, y) => [x, y]);
  const sprayShape = shape([{ at: 0, data: sprayNet, sizes: [2] }], sprayIndex);

  // the grains that gather into the rose, each with a place on a petal to go to
  const dustCount = light ? 6500 : 15000;
  const dustShape = (() => {
    const w = 256, h = 198, c = document.createElement("canvas");
    c.width = w;
    c.height = h;
    const x = c.getContext("2d", { willReadFrequently: true });
    x.drawImage(art.mask, 0, 0, w, h);
    const m = x.getImageData(0, 0, w, h).data, out = new Float32Array(dustCount * 6);
    for (let i = 0; i < dustCount; i++) {
      let u = 0, v = 0, tries = 0;
      do {
        u = chance();
        v = chance() * 0.5;
        const o = (Math.floor(v * h) * w + Math.floor(u * w)) * 4;
        if (Math.max(m[o], m[o + 1]) > 120) break;
      } while (++tries < 60);
      out.set([u, v, chance(), chance(), chance(), chance()], i * 6);
    }
    return shape([{ at: 0, data: out, sizes: [2, 4] }]);
  })();

  // the carpet: cells side by side like a honeycomb, finer ones only close by
  const carpet = [[], []];
  const reach = tall ? 13 : 27;
  for (let j = -44; j <= 18; j++) {
    for (let i = -40; i <= 40; i++) {
      const x = i + (j & 1 ? 0.5 : 0), z = j * 0.866, wide = Math.max(reach, 3 + Math.max(0, 7 - z) * (tall ? 0.62 : 1.05));
      if (Math.abs(x) > wide || Math.hypot(x, Math.min(z, 0)) > 40) continue;
      const mid = x === 0 && j === 0, close = Math.hypot(x, z - 3) < 6.5;
      carpet[close ? 0 : 1].push(x + (mid ? 0 : (chance() - 0.5) * 0.2), z + (mid ? 0 : (chance() - 0.5) * 0.2), mid ? 0.62 : 0.46 + 0.26 * chance(), mid ? 0.5 : chance());
    }
  }
  const domes = [[light ? 20 : 26, light ? 9 : 13], [light ? 9 : 12, light ? 4 : 5]].map(([round, up], k) => {
    const [points, index] = net(round, up, (x, y) => [y, x * Math.PI * 2]);
    return { vao: shape([{ at: 0, data: points, sizes: [2] }, { at: 1, data: new Float32Array(carpet[k]), sizes: [4], each: 1 }], index), n: carpet[k].length / 4 };
  });

  const none = gl.createVertexArray();
  const MOST_HELPERS = 40, MOST_RINGS = 1400, MOST_GRAINS = 900;
  const helperShape = shape([{ at: 0, sizes: [4, 4], each: 1, live: MOST_HELPERS }]);
  const ringShape = shape([{ at: 0, sizes: [4, 4, 4, 2], each: 1, live: MOST_RINGS }]);
  const grainShape = shape([{ at: 0, sizes: [4, 4, 2], live: MOST_GRAINS }]);
  const helperData = new Float32Array(MOST_HELPERS * 8), ringData = new Float32Array(MOST_RINGS * 14);
  const send = (vao, data, n) => {
    gl.bindBuffer(gl.ARRAY_BUFFER, vao.live);
    gl.bufferSubData(gl.ARRAY_BUFFER, 0, data, 0, n);
  };

  // ---- the size of it all
  let W = 0, H = 0, css = [1, 1], aspect = 1, scenes = null, last = null, spare = null, gone = false;
  function scene() {
    const samples = Math.min(4, gl.getParameter(gl.MAX_SAMPLES)), f = gl.createFramebuffer(), rb = [gl.createRenderbuffer(), gl.createRenderbuffer()];
    gl.bindFramebuffer(gl.FRAMEBUFFER, f);
    [[gl.RGBA8, gl.COLOR_ATTACHMENT0], [gl.DEPTH_COMPONENT24, gl.DEPTH_ATTACHMENT]].forEach(([kind, at], i) => {
      gl.bindRenderbuffer(gl.RENDERBUFFER, rb[i]);
      gl.renderbufferStorageMultisample(gl.RENDERBUFFER, samples, kind, W, H);
      gl.framebufferRenderbuffer(gl.FRAMEBUFFER, at, gl.RENDERBUFFER, rb[i]);
    });
    return { f, rb, out: sheet(W, H, gl.RGBA8, Math.floor(Math.log2(Math.max(W, H))) + 1) };
  }
  const drop = (s) => {
    gl.deleteFramebuffer(s.f);
    s.rb.forEach((r) => gl.deleteRenderbuffer(r));
    gl.deleteTexture(s.out.t);
    gl.deleteFramebuffer(s.out.f);
  };
  function resize(w, h, dpr) {
    const nw = Math.max(2, Math.round(w * dpr)), nh = Math.max(2, Math.round(h * dpr));
    css = [w, h];
    if (nw === W && nh === H) return;
    W = canvas.width = nw;
    H = canvas.height = nh;
    aspect = W / H;
    if (scenes) scenes.forEach(drop);
    for (const s of [last, spare]) {
      if (!s) continue;
      gl.deleteTexture(s.t);
      gl.deleteFramebuffer(s.f);
    }
    scenes = [scene(), scene()];
    last = sheet(W, H, gl.RGBA8);
    spare = sheet(W, H, gl.RGBA8);
    cut = 0;
  }

  // ---- the water in the vacuole
  const water = fine ? pair(...WATER) : { ok: false }, press = fine ? pair(...WATER) : { ok: false }, spread = fine ? sheet(...WATER, gl.RGBA16F) : null;
  const sap = fine ? pair(...SAP) : { ok: false };
  // the same colour far out of focus, for the water further back
  const haze = fine ? sheet(...HAZE, gl.RGBA16F) : null;
  const wet = water.ok && press.ok && sap.ok;
  // where nothing finer can be drawn on, the lake is one even colour
  const plain = wet ? null : gl.createTexture();
  if (plain) {
    gl.bindTexture(gl.TEXTURE_2D, plain);
    for (const k of [gl.TEXTURE_MIN_FILTER, gl.TEXTURE_MAG_FILTER]) gl.texParameteri(gl.TEXTURE_2D, k, gl.LINEAR);
  }
  const life = new CellLife({ plate: tall ? "tall" : "wide", scale, grains: MOST_GRAINS });
  const skinLine = life.plate.skin;
  let time = 0, mean = 0, awake = false, hand = null, pours = [];

  const cam = { u: 0.75, v: 0.5, k: 1 };
  const place = () => ({ uCam: [cam.u, cam.v, cam.k, aspect], uTall: tall ? 1 : 0, uTime: time, uSkin: skinLine });

  function calm(level) {
    mean = level;
    pours = [];
    if (!wet) return;
    for (const [p, v] of [[water, 0], [press, 0], [sap, level], [{ now: haze, next: haze }, level]]) for (const s of [p.now, p.next]) {
      gl.bindFramebuffer(gl.FRAMEBUFFER, s.f);
      gl.clearColor(v, 0, 0, 1);
      gl.clear(gl.COLOR_BUFFER_BIT);
    }
  }

  function flow(dt, want, move, haste = 1) {
    const used = USED * haste;
    const at = new Float32Array(32), push = new Float32Array(32), wide = (0.032 + 0.03 * want) * Math.sqrt(scale), rate = Math.max(life.let, 0.7);
    // Part of what the colour needs comes in at the gates before our eyes, and
    // the rest everywhere, as it does from the gates we don't see. A gate that is
    // nearly shut lets in less than its part. (Half of that part is counted twice:
    // what lies in a dense cloud colours less than the same amount spread out.)
    const part = SEEN[0] + (SEEN[1] - SEEN[0]) * smooth((mean / Math.max(want, 0.05) - 0.62) / 0.36);
    const need = (part * used * want * LAKE) / rate, load = Math.min(need, (0.16 + 1.5 * want * want + 0.5 * want) * Math.PI * wide * wide);
    let n = 0;
    for (const e of life.ink) pours.push({ ...e, left: 1 });
    for (const e of pours) {
      if (n > 6) break;
      const now = Math.min(e.left, dt / POUR);
      e.left -= now;
      at.set([e.u, e.v, 0.036 * scale, wide], n * 4);
      push.set([e.du * (0.8 + 0.4 * move) * now, e.dv * now, (load / (Math.PI * wide * wide)) * now, 0], n * 4);
      n++;
    }
    pours = pours.filter((e) => e.left > 0.001);
    if (hand) {
      at.set([hand.u, hand.v, 0.08, 0.01], n * 4);
      push.set([hand.du, hand.dv, 0, 0], n * 4);
      n++;
      hand = null;
    }
    const stays = Math.exp(-used * dt), seep = want * (1 - 0.5 * part * (need ? load / need : 0)) * (1 - stays);
    mean = want + (mean - want) * stays;
    if (!wet) return;
    gl.disable(gl.BLEND);
    const step = [1 / WATER[0], 1 / WATER[1]], here = place(), events = { uAt: at, uPush: push, uN: n };
    full(P.flow, { ...here, ...events, uVel: water.now.t, uDt: dt, uDrive: 0.03 + 0.09 * move }, water.next);
    water.turn();
    full(P.spread, { ...here, uVel: water.now.t, uStep: step }, spread);
    for (let i = light ? 10 : 16; i > 0; i--) {
      full(P.press, { uP: press.now.t, uDiv: spread.t, uStep: step }, press.next);
      press.turn();
    }
    full(P.settle, { ...here, uVel: water.now.t, uP: press.now.t, uStep: step }, water.next);
    water.turn();
    full(P.ink, { ...here, ...events, uVel: water.now.t, uDye: sap.now.t, uDt: dt, uKeep: stays, uFill: seep, uStep: [1 / SAP[0], 1 / SAP[1]] }, sap.next);
    sap.turn();
    full(P.mist, { uDye: sap.now.t, uStep: [1 / HAZE[0], 1 / HAZE[1]] }, haze);
  }

  // ---- cameras
  const spray = () => {
    // both blooms in the frame: on a wide stage the stems run out at the bottom
    const w = tall ? aspect * 0.99 : Math.min(1.3 * 1.294, aspect * 0.86), h = w / 1.294;
    return [0, tall ? 0.03 : 0.47 - h / 2, w, h];
  };
  // straight at a petal in the front of the bloom we are going into
  const FRONT = { left: [0.213, 0.31], right: [0.735, 0.29] };
  function roseCam(depth, lean, hand = "left") {
    const s = spray(), z = Math.exp(Math.log(13) * smooth(depth / 0.5)) * lean, [x, y] = FRONT[hand], aim = [s[0] + (x - 0.5) * s[2], s[1] - (y - 0.5) * s[3]], k = 1 - z ** -1.7;
    return [aim[0] * k, aim[1] * k, z];
  }
  function carpetCam(depth) {
    const a = smooth((depth - 0.5) / 0.5), b = smooth((depth - 1) / 0.5), t = time;
    const x = mix(1.5 * a * a + 0.45 * Math.sin(t * 0.13), 0, b), y = mix(38 * (2.35 / 38) ** a + 0.1 * a * Math.sin(t * 0.21), 0.74, b), z = mix(7 * a ** 2.4 - 0.7 * a * Math.sin(t * 0.1), 0.16, b);
    const pitch = mix(mix(Math.PI / 2 - 0.0001, 0.335, smooth((a - 0.2) / 0.8)), 1.25, b), yaw = mix(-0.16 * a + 0.03 * Math.sin(t * 0.17), 0, b);
    const F = [Math.sin(yaw) * Math.cos(pitch), -Math.sin(pitch), -Math.cos(yaw) * Math.cos(pitch)], R = [Math.cos(yaw), 0, Math.sin(yaw)];
    const U = [R[1] * F[2] - R[2] * F[1], R[2] * F[0] - R[0] * F[2], R[0] * F[1] - R[1] * F[0]];
    const tan = Math.tan((tall ? 27 : 19) * (Math.PI / 180)), near = 0.04, far = 90, eye = [x, y, z], dot = (q) => -(q[0] * x + q[1] * y + q[2] * z);
    const f = 1 / tan, c = -(far + near) / (far - near), d = (-2 * far * near) / (far - near), k = f / aspect;
    // one matrix: turn the world to face the camera, then flatten it
    const see = [];
    for (let i = 0; i < 3; i++) see.push(R[i] * k, U[i] * f, -F[i] * c, F[i]);
    see.push(dot(R) * k, dot(U) * f, -dot(F) * c + d, dot(F));
    const focus = mix(y / Math.max(Math.sin(pitch), 0.2), mix(6.2, 0.6, b), a);
    return { eye, F, R, U, see: new Float32Array(see), tan: [tan * aspect, tan], focus: [focus, mix(1.2, 2.7, a)] };
  }
  function cellCam(focus, depth) {
    const over = tall ? Math.max(aspect * 1.05, 1.05 / 1.5) : Math.max((aspect * 1.05) / 1.5, 1.05), come = 1 - smooth((depth - 1.48) / 0.52);
    const k = over * focus.zoom * (1 + 0.008 * Math.sin(time * 0.31)) * (1 + 2.2 * come * come);
    const half = tall ? [1 / (2 * k), aspect / (2 * k)] : [aspect / (2 * k), 1 / (2 * k)];
    cam.k = k;
    cam.u = clamp(mix(focus.u + 0.006 * Math.sin(time * 0.23), 1.06, come), half[0], 1.5 - half[0]);
    cam.v = clamp(mix(focus.v + 0.006 * Math.cos(time * 0.19), 0.52, come), half[1], 1 - half[1]);
  }

  // ---- the three scenes
  const SUN = [-0.62, 0.4, -0.675];
  function begin(s) {
    gl.bindFramebuffer(gl.FRAMEBUFFER, s.f);
    gl.viewport(0, 0, W, H);
    gl.clearColor(0, 0, 0, 0);
    gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
    gl.disable(gl.BLEND);
    gl.disable(gl.DEPTH_TEST);
  }
  function end(s) {
    gl.bindFramebuffer(gl.READ_FRAMEBUFFER, s.f);
    gl.bindFramebuffer(gl.DRAW_FRAMEBUFFER, s.out.f);
    gl.blitFramebuffer(0, 0, W, H, 0, 0, W, H, gl.COLOR_BUFFER_BIT, gl.NEAREST);
    gl.invalidateFramebuffer(gl.READ_FRAMEBUFFER, [gl.COLOR_ATTACHMENT0, gl.DEPTH_ATTACHMENT]);
    gl.bindTexture(gl.TEXTURE_2D, s.out.t);
    gl.generateMipmap(gl.TEXTURE_2D);
  }
  // Colours are laid over each other; how far away a thing is (kept in the
  // fourth number, for the lens) is left as it was.
  const over = () => {
    gl.enable(gl.BLEND);
    gl.blendFuncSeparate(gl.ONE, gl.ONE_MINUS_SRC_ALPHA, gl.ZERO, gl.ONE);
  };
  const px = () => H / (tall ? 420 : 500);

  function rose(s, st) {
    begin(s);
    const uCam = roseCam(st.depth, st.lean ?? 1, st.hand), uSpray = spray(), base = { uCam, uAspect: aspect, uTime: time };
    full(P.room, { ...base, uPic: pics.bench, uTall: tall ? 1 : 0, uDawn: st.dawn });
    over();
    const blooms = { ...base, uSpray, uPic: pics.spray, uMask: pics.mask, uTint: st.tints.flatMap(rgb), uFront: st.front, uReveal: st.reveal, uGather: st.gather, uPx: px(), uShine: st.shine, uDawn: st.dawn };
    if (st.reveal > 0) {
      use(P.spray, blooms);
      gl.bindVertexArray(sprayShape);
      gl.drawElements(gl.TRIANGLES, sprayShape.n, gl.UNSIGNED_SHORT, 0);
    }
    if (st.reveal < 1 || st.front.some((f) => f > 0 && f < 1)) {
      use(P.dust, blooms);
      gl.bindVertexArray(dustShape);
      gl.drawArrays(gl.POINTS, 0, dustCount);
    }
    if (st.shine > 0 && st.shine < 1) {
      use(P.star, blooms);
      gl.bindVertexArray(none);
      gl.drawArrays(gl.POINTS, 0, 22);
    }
    end(s);
  }

  function petal(s, st) {
    begin(s);
    const c = carpetCam(st.depth), level = mix(st.wave[0], st.wave[1], smooth(st.wave[2] / 12)), ink = inks(st), mist = inkAt(ink, level), haze = [0, 1, 2].map((i) => mix([0.99, 0.905, 0.84][i], mist[i], 0.10 + 0.12 * Math.min(level, 1.4)));
    full(P.sky, { uF: c.F, uR: c.R, uU: c.U, uSun: SUN, uHaze: haze, uTan: c.tan });
    gl.enable(gl.DEPTH_TEST);
    use(P.dome, { uSee: c.see, uEye: c.eye, uTime: time, uWave: st.wave, ...ink, uSun: SUN, uHaze: haze, uFocus: c.focus, uInto: smooth((st.depth - 1.22) / 0.24) * 0.9, uCool: st.blue ?? 0 });
    for (const d of domes) {
      gl.bindVertexArray(d.vao);
      gl.drawElementsInstanced(gl.TRIANGLES, d.vao.n, gl.UNSIGNED_SHORT, 0, d.n);
    }
    gl.disable(gl.DEPTH_TEST);
    over();
    use(P.mote, { uSee: c.see, uTime: time, uPx: px() });
    gl.bindVertexArray(none);
    gl.drawArrays(gl.POINTS, 0, light ? 34 : 60);
    end(s);
  }

  // each helper: place, size, turn, which of the six pictures, how clear, how bright
  function helpers(st) {
    let n = 0;
    const add = (u, v, w, h, turn, pic, clear, bright) => helperData.set([u, v, w, h, turn, pic, clear, bright], n++ * 8);
    const big = life.plate.helper;
    // The rivals, as pale as what they make. Shut, they are hardly there.
    if (st.fork) {
      for (const r of life.rivals) {
        const size = (0.066 + 0.007 * r.work) * big * (0.86 + 0.14 * r.awake);
        add(r.u, r.v + 0.003 * Math.sin(time * 0.9 + r.seed * 30), size, size, -0.5 + 0.12 * Math.sin(time * 0.5 + r.seed * 20), 6 + r.kind, 0.24 + 0.76 * r.awake, r.work);
      }
    }
    for (const m of life.makers) {
      const size = (0.072 + 0.007 * m.work) * big;
      add(m.u - 0.012 * big, m.v + 0.004 + 0.003 * Math.sin(time * 1.1 + m.seed * 30), size, size, m.turn + 0.1 * Math.sin(time * 0.6 + m.seed * 20), m.kind, 1, m.work);
    }
    for (const f of life.fixers) {
      const size = (0.096 + 0.009 * f.work) * big;
      add(f.u, f.v, size, size, 0.16 * Math.sin(time * 0.5 + f.seed * 20), 3, 1, f.work);
    }
    for (const g of life.gates) {
      const size = 0.112 * big, turn = 0.25 * g.swing, slope = (skinAt(skinLine, g.v + 0.01, time) - skinAt(skinLine, g.v - 0.01, time)) / 0.02, lie = -Math.atan(slope);
      // two halves that rock against each other, each half's flat side toward the way through
      for (const side of [1, -1]) {
        // shut, they touch; open to one side, they still touch at the other
        const a = lie + side * turn, off = (0.155 * 0.112 + 0.0022 + 0.053 * Math.abs(Math.sin(turn))) * big * side;
        add(g.u - Math.sin(a) * off, g.v + Math.cos(a) * off, size, size * side, a, 4, 1, g.work * 0.8);
      }
    }
    send(helperShape, helperData, n * 8);
    return n;
  }

  const GLASS = [0.965, 0.975, 0.90], RUBY = [0, 1, 2].map((i) => mix(DEEP[i], [0.98, 0.22, 0.42][i], 0.62)), SAPPHIRE = [0.25, 0.43, 0.90], AMBER = [1, 0.70, 0.20], PLAIN = [0.87, 0.88, 0.97];
  const pigment = (st) => RUBY.map((x, i) => mix(x, SAPPHIRE[i], st.blue ?? 0));
  // the molecule, ring by ring: where each sits, seen from the middle one
  const RINGS = [[2.2, 1.27], [-1.732, 0], [0, 0], [2.2, -1.27]];
  function rings(st) {
    let n = 0;
    const own = pigment(st);
    const add = (...v) => n < MOST_RINGS && ringData.set(v, n++ * 14);
    for (const p of life.pieces) {
      if (p.alpha < 0.01) continue;
      const ax = 0.62 * Math.sin(time * 0.9 + p.tip[0]), ay = 0.62 * Math.sin(time * 0.73 + p.tip[1]), [ca, sa, cb, sb, cc, sc] = [Math.cos(p.turn), Math.sin(p.turn), Math.cos(ax), Math.sin(ax), Math.cos(ay), Math.sin(ay)];
      // Rz · Rx · Ry, as far as we see it
      const A = [ca * cc - sa * sb * sc, sa * cc + ca * sb * sc], B = [-sa * cb, ca * cb], N = [ca * sc + sa * sb * cc, sa * sc - ca * sb * cc];
      const small = p.state === "ink" ? 1 - 0.45 * smooth(p.p) : 1, size = 0.0106 * scale * (1 + 0.15 * p.z) * small;
      const glint = Math.max(0, 1 - Math.hypot(N[0] + 0.34, N[1] - 0.42) * 2.6) ** 2, turned = -0.5 * N[0] + 0.6 * N[1];
      const all = p.rings[2], ox = -0.35 * all, whole = 1 - p.broken;
      const at = (i) => {
        const [x, y] = RINGS[i], out = 1 + p.broken * 1.9, wob = p.broken * (i - 1.5) * 0.9;
        return [(x + ox) * out + wob, y * out + p.broken * Math.sin(p.seed * 40 + i * 2.4) * 2];
      };
      const put = (i, col, a) => {
        const [x, y] = at(i);
        add(p.u + size * (x * A[0] + y * B[0]), p.v + size * (x * A[1] + y * B[1]), size * (1 - 0.35 * p.broken) * (0.4 + 0.6 * a), 0, ...A, ...B, ...col, a * p.alpha, glint, turned);
      };
      const mid = p.u + size * ox * A[0], midV = p.v + size * ox * A[1];
      if (all > 0.5 && whole > 0.5) add(mid, midV, size, 1, ...A, ...B, 1, 1, 1, p.alpha * (whole * 2 - 1), 0, 0);
      if (p.sugar > 0.5 && whole > 0.5) add(mid, midV, size, 2, ...A, ...B, 1, 1, 1, p.alpha * (whole * 2 - 1), 0, 0);
      const col = GLASS.map((g, i) => mix(mix(g, own[i], p.lit), PLAIN[i], p.plain));
      put(0, col, p.rings[0]);
      if (p.rings[1] > 0.01) put(1, col, p.rings[1]);
      if (all > 0.01) put(2, col, all);
      if (p.sugar > 0.01) put(3, AMBER, p.sugar);
    }
    send(ringShape, ringData, n * 14);
    return n;
  }

  function inside(s, st) {
    begin(s);
    if (!wet) {
      gl.bindTexture(gl.TEXTURE_2D, plain);
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, 1, 1, 0, gl.RGBA, gl.UNSIGNED_BYTE, new Uint8Array([(mean / 3) * 255, 0, 0, 255]));
    }
    cellCam(st.focus, st.depth);
    const here = place(), zoom = cam.k / (tall ? Math.max(aspect * 1.05, 0.7) : Math.max((aspect * 1.05) / 1.5, 1.05)), uPx = px() * Math.min(zoom, 2.4);
    full(P.cell, { ...here, uPic: pics.cell, uDye: wet ? sap.now.t : plain, uFar: wet ? haze.t : plain, uSap: mean, uLight: tall ? 1 / 0.871 : 1 / 0.902, uPacked: st.packed ?? -1, uInk: wet ? 1 : 3, uCool: st.blue ?? 0, ...inks(st) });
    over();
    use(P.speck, { ...here, uPx });
    gl.bindVertexArray(none);
    gl.drawArrays(gl.POINTS, 0, light ? 40 : 80);
    use(P.helper, { ...here, uPic: pics.helpers });
    gl.bindVertexArray(helperShape);
    gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, helpers(st));
    use(P.ring, here);
    gl.bindVertexArray(ringShape);
    gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, rings(st));
    send(grainShape, life.grains.data, life.grains.n * 10);
    use(P.grain, { ...here, uPx: uPx * (tall ? 1.2 : 1), uPigment: pigment(st) });
    gl.bindVertexArray(grainShape);
    gl.drawArrays(gl.POINTS, 0, life.grains.n);
    end(s);
  }

  // ---- one frame
  let cut = 0;
  const canGoIn = () => Boolean(pics.cell && pics.helpers);

  // What moves by itself. Before the view first enters the cell, its life is run
  // ahead a little, so nobody walks in on an empty room.
  function step(dt, st) {
    time += dt;
    cut = Math.max(0, cut - dt / 0.55);
    if (st.depth < 1.2) {
      awake = false;
      return;
    }
    if (!awake) {
      awake = true;
      life.reset();
      for (let i = 0; i < 150; i++) life.step(1 / 20, st);
      life.time = time;
      calm(st.sap);
    }
    life.time = time - dt;
    life.step(dt, st);
    flow(dt, st.sap, st.move, st.haste);
  }

  function draw(st, to = null) {
    const d = canGoIn() ? st.depth : Math.min(st.depth, 1.4), S0 = smooth;
    const seenA = d < 0.52, seenB = d > 0.42 && d < 1.54, seenC = d > 1.44;
    const shown = [];
    const s = { ...st, depth: d };
    if (seenA) shown.push([rose, 0.9 * S0((d - 0.19) / 0.25), 0]);
    if (seenB) shown.push([petal, Math.max(0.86 * (1 - S0((d - 0.5) / 0.24)), 0.9 * S0((d - 1.34) / 0.14)), 0.62]);
    if (seenC) shown.push([inside, 0.9 * (1 - S0((d - 1.5) / 0.3)), 0]);
    shown.forEach(([paint], i) => paint(scenes[i], s));
    const across = shown.length < 2 ? 0 : seenA ? S0((d - 0.42) / 0.1) : S0((d - 1.44) / 0.1), [a, b = a] = shown;
    gl.disable(gl.BLEND);
    gl.bindFramebuffer(gl.FRAMEBUFFER, to && to.f);
    gl.viewport(0, 0, W, H);
    full(P.final, { uA: scenes[0].out.t, uB: scenes[shown.length - 1].out.t, uLast: last.t, uMix: across, uCut: S0(cut), uTime: time, uAspect: aspect, uBlur: [a[1], b[1]], uDof: [a[2], b[2]] });
  }

  // A graphics card prepares a scene the first time it is drawn, and takes a
  // moment over it. Better now, out of sight, than in the middle of the story.
  let warmed = 0;
  function warm(st) {
    if (!W || warmed > 1) return;
    if (warmed === 0) {
      petal(scenes[1], { ...st, depth: 1 });
      warmed = 1;
    } else if (canGoIn()) {
      const was = { ...cam };
      inside(scenes[1], { ...st, depth: 2 });
      if (wet) {
        flow(1 / 60, st.sap, st.move);
        calm(st.sap);
      }
      Object.assign(cam, was);
      warmed = 2;
    }
  }

  return {
    prepared, resize, step, warm,
    draw(st) { draw(st); },
    get inside() { return canGoIn(); },
    get mean() { return mean; },
    // hold on to this picture and let the next one come up through it
    cut(st) {
      if (!W) return;
      draw(st, spare);
      [last, spare] = [spare, last];
      cut = 1;
    },
    // while everything else is held, the last picture may still give way to this one
    get fading() { return cut > 0; },
    fade(dt) { cut = Math.max(0, cut - dt / 0.55); },
    // start the life of the cell over, already going
    restart() { awake = false; },
    // where a spot in the cell is on the stage, in its own pixels
    where(u, v) {
      let d = [u - cam.u, v - cam.v];
      if (tall) d = [d[1], d[0]];
      return [css[0] / 2 + d[0] * cam.k * css[1], css[1] / 2 - d[1] * cam.k * css[1]];
    },
    // a hand through the water: from here, this far
    stir(x, y, dx, dy) {
      let p = [(x - css[0] / 2) / (cam.k * css[1]), (css[1] / 2 - y) / (cam.k * css[1])], m = [dx / (cam.k * css[1]), -dy / (cam.k * css[1])];
      if (tall) {
        p = [p[1], p[0]];
        m = [m[1], m[0]];
      }
      hand = { u: cam.u + p[0], v: cam.v + p[1], du: clamp(m[0] * 9, -0.7, 0.7), dv: clamp(m[1] * 9, -0.7, 0.7) };
    },
    get life() { return life; },
    destroy() {
      gone = true;
      gl.getExtension("WEBGL_lose_context")?.loseContext();
    },
  };
}
