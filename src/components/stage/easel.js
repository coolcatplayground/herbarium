// What every live stage needs from the graphics card, whatever it shows: a way to
// prepare drawing rules, pictures and surfaces to draw on, simple shapes, two
// scenes that can lie over each other, and the picture before a cut.

import { FINAL, FULL, GLASS } from "./glsl";

export const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x));
export const mix = (a, b, t) => a + (b - a) * t;
export const rgb = (hex) => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255);

const open = (url) =>
  new Promise((ok, no) => {
    const img = new Image();
    img.onload = () => ok(img);
    img.onerror = () => no(new Error(`could not load ${url}`));
    img.src = url;
  });
// AVIF first, and the ordinary picture where that is not understood
const picture = (path) => open(`${path}.avif`).catch(() => open(`${path}.webp`));
// a connection may stumble once
export const fetchPicture = (path) => picture(path).catch(() => new Promise((r) => setTimeout(r, 1500)).then(() => picture(path)));

// lens: whether one of its scenes is ever looked at through a lens (see `through`)
export function createEasel(canvas, rules, { onLost = () => {}, lens = false }) {
  const gl = canvas.getContext("webgl2", { alpha: false, antialias: false, depth: false, stencil: false, powerPreference: "high-performance", failIfMajorPerformanceCaveat: true });
  if (!gl) return null;
  // A phone may take the graphics card back at any time. Our own goodbye at the end is no loss.
  let gone = false;
  canvas.addEventListener("webglcontextlost", () => !gone && onLost("card"));
  const fine = gl.getExtension("EXT_color_buffer_float") || gl.getExtension("EXT_color_buffer_half_float");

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
  const P = Object.fromEntries(Object.entries({ ...rules, final: [FULL, FINAL], ...(lens && { glass: [FULL, GLASS] }) }).map(([name, [vs, fs]]) => [name, make(vs, fs)]));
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
  const full = (prog, values, to) => {
    if (to) {
      gl.bindFramebuffer(gl.FRAMEBUFFER, to.f);
      gl.viewport(0, 0, to.w, to.h);
    }
    use(prog, values);
    gl.bindVertexArray(null);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
  };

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
  const send = (vao, data, n) => {
    gl.bindBuffer(gl.ARRAY_BUFFER, vao.live);
    gl.bufferSubData(gl.ARRAY_BUFFER, 0, data, 0, n);
  };

  // ---- the size of it all
  const size = { W: 0, H: 0, css: [1, 1], aspect: 1 };
  let scenes = null, last = null, spare = null, cut = 0;
  function scene() {
    const { W, H } = size, samples = Math.min(4, gl.getParameter(gl.MAX_SAMPLES)), f = gl.createFramebuffer(), rb = [gl.createRenderbuffer(), gl.createRenderbuffer()];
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
  // true if the picture has another size than before
  function resize(w, h, dpr) {
    const W = Math.max(2, Math.round(w * dpr)), H = Math.max(2, Math.round(h * dpr));
    size.css = [w, h];
    if (W === size.W && H === size.H) return false;
    canvas.width = W;
    canvas.height = H;
    Object.assign(size, { W, H, aspect: W / H });
    if (scenes) scenes.forEach(drop);
    for (const s of [last, spare]) {
      if (!s) continue;
      gl.deleteTexture(s.t);
      gl.deleteFramebuffer(s.f);
    }
    scenes = Array.from({ length: lens ? 3 : 2 }, scene);
    last = sheet(W, H, gl.RGBA8);
    spare = sheet(W, H, gl.RGBA8);
    cut = 0;
    return true;
  }

  // ---- drawing one scene, or only the part of it that lies in `box` (left, foot, width and
  // height in points of the stage): of what is seen through a lens the rest would be for nothing
  function begin(s, box) {
    gl.bindFramebuffer(gl.FRAMEBUFFER, s.f);
    gl.viewport(0, 0, size.W, size.H);
    gl.clearColor(0, 0, 0, 0);
    gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
    gl.disable(gl.BLEND);
    gl.disable(gl.DEPTH_TEST);
    if (!box) return;
    gl.enable(gl.SCISSOR_TEST);
    gl.scissor(...box);
  }
  // the box round a lens, with some air for the light that spills over its rim
  function boxOf({ at: [x, y], radius }) {
    const { W, H, css } = size, k = W / css[0], r = (radius * 1.12 + 40) * k, l = Math.max(0, Math.floor(x * k - r)), f = Math.max(0, Math.floor(H - y * k - r));
    return [l, f, Math.max(0, Math.min(W, Math.ceil(x * k + r)) - l), Math.max(0, Math.min(H, Math.ceil(H - y * k + r)) - f)];
  }
  function end(s) {
    const { W, H } = size;
    gl.disable(gl.SCISSOR_TEST);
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

  // ---- one frame: one scene, or two with `across` saying how far we are from the
  // first to the second. Each comes as [paint, how blurred, how blurred by distance].
  function show(shown, across, st, time, to = null) {
    shown.forEach(([paint], i) => paint(scenes[i], st));
    const [a, b = a] = shown;
    gl.disable(gl.BLEND);
    gl.bindFramebuffer(gl.FRAMEBUFFER, to && to.f);
    gl.viewport(0, 0, size.W, size.H);
    full(P.final, { uA: scenes[0].out.t, uB: scenes[shown.length - 1].out.t, uLast: last.t, uMix: across, uCut: clamp(cut) ** 2 * (3 - 2 * clamp(cut)), uTime: time, uAspect: size.aspect, uBlur: [a[1], b[1]], uDof: [a[2], b[2]] });
  }

  // Several scenes at once: what one sees, what one sees through the lens, and what is
  // behind that. Each comes as [paint, how blurred]; the last two may be missing.
  // glass: { at: [x, y] from 0 to 1, from below, radius (in heights), into, thick, rim, dim }
  function through([a, b, c], glass, st, time, to = null) {
    [a, b, c].forEach((it, i) => it?.[0](scenes[i], st));
    gl.disable(gl.BLEND);
    gl.bindFramebuffer(gl.FRAMEBUFFER, to && to.f);
    gl.viewport(0, 0, size.W, size.H);
    full(P.glass, { uA: scenes[0].out.t, uB: scenes[b ? 1 : 0].out.t, uC: scenes[c ? 2 : 0].out.t, uLast: last.t, uGlass: [...glass.at, glass.radius], uBlur: [a[1], b?.[1] ?? 0], uInto: c ? glass.into : 0, uThick: glass.thick ?? 1, uRim: glass.rim ?? 0, uDim: glass.dim ?? 0, uCut: clamp(cut) ** 2 * (3 - 2 * clamp(cut)), uTime: time, uAspect: size.aspect });
  }

  return {
    gl, P, fine, size, prepared, use, texture, sheet, full, shape, net, send, resize, begin, boxOf, end, over, show, through,
    none: gl.createVertexArray(),
    get scenes() { return scenes; },
    get gone() { return gone; },
    // hold on to this picture and let the next one come up through it
    keep(draw) {
      if (!size.W) return;
      draw(spare);
      [last, spare] = [spare, last];
      cut = 1;
    },
    // while everything else is held, the last picture may still give way to this one
    get fading() { return cut > 0; },
    fade(dt) { cut = Math.max(0, cut - dt / 0.55); },
    destroy() {
      gone = true;
      gl.getExtension("WEBGL_lose_context")?.loseContext();
    },
  };
}
