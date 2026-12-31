// Case 01's animation, drawn live: from a rose, down to the cells of one petal,
// and into one of them. The page tells it what to show in every frame (how deep
// we are, how far each stage of the case is turned up, which colours the blooms
// have) and it draws exactly that. What happens by itself is in cellLife.js; how
// everything looks is in shaders.js. Loaded only when somebody gets this far.
//
// The same stage shows the story as it is told, and the room in which the visitor looks for
// themself. There one sees the rose, or the cell, and through a lens (`st.glass`) the petal of
// the one and the helpers of the other from close by; and a round window in the cell shows
// what the rose looks like from outside.

import * as S from "./shaders";
import { FULL } from "../stage/glsl";
import { clamp, createEasel, fetchPicture, mix, rgb } from "../stage/easel";
import { between, holding, magnify } from "../stage/views";
import { DEEP_RED, PALE as PALE_ROSE } from "../../data/pigmentModel";
import { CellLife, skinAt, smooth } from "./cellLife";

const sure = (base, name) => fetchPicture(`${base}petal/${name}`);

// The rose itself is enough to begin with; the inside of the cell comes after.
export async function loadArt(base, tall) {
  const [spray, mask, bench] = await Promise.all(["spray", "spray-mask", "bench"].map((n) => sure(base, n)));
  const later = Promise.all([tall ? "cell-tall" : "cell-wide", "helpers"].map((n) => sure(base, n)));
  later.catch(() => {});
  return { spray, mask, bench, later };
}
export const loadRoom = loadArt;

const WATER = [192, 128];
const SAP = [480, 320];
const HAZE = [120, 80];
const USED = 0.3; // how much of the pigment is used up, and made good, in a second
const SEEN = [0.52, 0.28]; // the share of it that comes in where we can watch: while it fills, and later
const POUR = 0.3; // seconds in which a gate lets go of one guest's colour
const LAKE = 0.7; // how large the vacuole is on the painting, in its own units

export function createStage(canvas, art, { tall = false, light = false, lens = false, pale = PALE_ROSE, deep = DEEP_RED, onLost = () => {} }) {
  const easel = createEasel(canvas, {
    room: [FULL, S.ROOM], spray: [S.SPRAY_V, S.SPRAY_F], star: [S.STAR_V, S.STAR_F],
    sky: [FULL, S.SKY], dome: [S.DOME_V, S.DOME_F],
    cell: [FULL, S.CELL], helper: [S.HELPER_V, S.HELPER_F], ring: [S.RING_V, S.RING_F], grain: [S.GRAIN_V, S.GRAIN_F], speck: [S.SPECK_V, S.SPECK_F],
    flow: [FULL, S.FLOW], spread: [FULL, S.SPREAD], press: [FULL, S.PRESS], settle: [FULL, S.SETTLE], ink: [FULL, S.INK], mist: [FULL, S.MIST],
  }, { onLost, lens });
  if (!easel) return null;
  const { gl, P, fine, use, texture, sheet, full, shape, net, send, none, begin, boxOf, end, over, prepared } = easel;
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

  const pair = (w, h) => {
    let a = sheet(w, h, gl.RGBA16F), b = sheet(w, h, gl.RGBA16F);
    return { get now() { return a; }, get next() { return b; }, turn() { [a, b] = [b, a]; }, ok: a.ok && b.ok };
  };
  const pics = { spray: texture(art.spray), mask: texture(art.mask), bench: texture(art.bench), cell: null, helpers: null };
  art.later.then(([cell, helpers]) => {
    if (easel.gone) return;
    pics.cell = texture(cell, false);
    pics.helpers = texture(helpers);
  }, () => !easel.gone && onLost("art"));

  // ---- shapes
  let roll = 5;
  const chance = () => {
    roll = (roll * 16807) % 2147483647;
    return roll / 2147483647;
  };

  const [sprayNet, sprayIndex] = net(26, 20, (x, y) => [x, y]);
  const sprayShape = shape([{ at: 0, data: sprayNet, sizes: [2] }], sprayIndex);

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

  const MOST_HELPERS = 40, MOST_RINGS = 1400, MOST_GRAINS = 900;
  const helperShape = shape([{ at: 0, sizes: [4, 4], each: 1, live: MOST_HELPERS }]);
  const ringShape = shape([{ at: 0, sizes: [4, 4, 4, 2], each: 1, live: MOST_RINGS }]);
  const grainShape = shape([{ at: 0, sizes: [4, 4, 2], live: MOST_GRAINS }]);
  const helperData = new Float32Array(MOST_HELPERS * 8), ringData = new Float32Array(MOST_RINGS * 14);
  // ---- the size of it all
  let W = 0, H = 0, css = [1, 1], aspect = 1;
  function resize(w, h, dpr) {
    easel.resize(w, h, dpr);
    ({ W, H, css, aspect } = easel.size);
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

  // how one looks at the cell; `cam` is what the whole stage shows of it, and labels hang on that
  let cam = { u: 0.75, v: 0.5, k: 1 };
  const place = (c = cam) => ({ uCam: [c.u, c.v, c.k, aspect], uTall: tall ? 1 : 0, uTime: time, uSkin: skinLine });
  // the same as a view, to the right and upwards (stage/views.js), and back
  const flat = ({ u, v, k }) => (tall ? [v, u, k] : [u, v, k]), round = ([x, y, k]) => (tall ? { u: y, v: x, k } : { u: x, v: y, k });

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
  // `aside` is how far they make room for the words at the left, 0 to 1
  const spray = (aside = 0) => {
    // both blooms in the frame: on a wide stage the stems run out at the bottom, and in the room
    // there is something along the top
    const wide = tall ? aspect * 0.99 : Math.min(lens ? 1.5 : 1.3 * 1.294, aspect * 0.86), w = tall ? wide : mix(wide, Math.min(1.2, aspect * 0.55), aside), h = w / 1.294;
    return [tall ? 0 : aspect * 0.205 * aside, tall ? (lens ? -0.05 : 0.03) : mix(lens ? 0.385 : 0.47, 0.36, aside) - h / 2, w, h];
  };
  // a spot of the two blooms, given in their painting, and how large one bloom is in it
  const onSpray = ([x, y], s = spray()) => [s[0] + (x - 0.5) * s[2], s[1] - (y - 0.5) * s[3]], BLOOM = { at: [[0.265, 0.25], [0.77, 0.25]], wide: 0.5 };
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
  const whole = () => (tall ? Math.max(aspect * 1.05, 1.05 / 1.5) : Math.max((aspect * 1.05) / 1.5, 1.05));
  // never past the edge of its painting
  function kept({ u, v, k }) {
    const half = tall ? [1 / (2 * k), aspect / (2 * k)] : [aspect / (2 * k), 1 / (2 * k)];
    return { k, u: clamp(u, half[0], 1.5 - half[0]), v: clamp(v, half[1], 1 - half[1]) };
  }
  function cellCam(focus, depth) {
    const come = 1 - smooth((depth - 1.48) / 0.52), k = whole() * focus.zoom * (1 + 0.008 * Math.sin(time * 0.31)) * (1 + 2.2 * come * come);
    return kept({ k, u: mix(focus.u + 0.006 * Math.sin(time * 0.23), 1.06, come), v: mix(focus.v + 0.006 * Math.cos(time * 0.19), 0.52, come) });
  }

  // ---- the three scenes
  const SUN = [-0.62, 0.4, -0.675];
  const px = () => H / (tall ? 420 : 500);

  function rose(s, st, uCam = roseCam(st.depth, st.lean ?? 1, st.hand), box) {
    begin(s, box);
    const uSpray = spray(st.aside), base = { uCam, uAspect: aspect, uTime: time };
    full(P.room, { ...base, uPic: pics.bench, uTall: tall ? 1 : 0, uDawn: st.dawn });
    over();
    const blooms = { ...base, uSpray, uPic: pics.spray, uMask: pics.mask, uTint: st.tints.flatMap(rgb), uFront: st.front, uPx: px(), uShine: st.shine, uDawn: st.dawn };
    use(P.spray, blooms);
    gl.bindVertexArray(sprayShape);
    gl.drawElements(gl.TRIANGLES, sprayShape.n, gl.UNSIGNED_SHORT, 0);
    if (st.shine > 0 && st.shine < 1) {
      use(P.star, blooms);
      gl.bindVertexArray(none);
      gl.drawArrays(gl.POINTS, 0, 22);
    }
    end(s);
  }

  function petal(s, st, box) {
    begin(s, box);
    const c = carpetCam(st.depth), level = mix(st.wave[0], st.wave[1], smooth(st.wave[2] / 12)), ink = inks(st), mist = inkAt(ink, level), haze = [0, 1, 2].map((i) => mix([0.99, 0.905, 0.84][i], mist[i], 0.10 + 0.12 * Math.min(level, 1.4)));
    full(P.sky, { uF: c.F, uR: c.R, uU: c.U, uSun: SUN, uHaze: haze, uTan: c.tan });
    gl.enable(gl.DEPTH_TEST);
    use(P.dome, { uSee: c.see, uEye: c.eye, uTime: time, uWave: st.wave, ...ink, uSun: SUN, uHaze: haze, uFocus: c.focus, uInto: smooth((st.depth - 1.22) / 0.24) * 0.9, uCool: st.blue ?? 0 });
    for (const d of domes) {
      gl.bindVertexArray(d.vao);
      gl.drawElementsInstanced(gl.TRIANGLES, d.vao.n, gl.UNSIGNED_SHORT, 0, d.n);
    }
    gl.disable(gl.DEPTH_TEST);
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
        add(r.u, r.v + 0.003 * Math.sin(time * 0.9 + r.seed * 30), size, size, -0.5 + 0.12 * Math.sin(time * 0.5 + r.seed * 20), 6 + r.kind, (0.24 + 0.76 * r.awake) * Number(st.fork), r.work);
      }
    }
    for (const m of life.makers) {
      const { awake } = life.lines[m.track], size = (0.072 + 0.007 * m.work) * big * (0.9 + 0.1 * awake);
      add(m.u - 0.012 * big, m.v + 0.004 + 0.003 * Math.sin(time * 1.1 + m.seed * 30), size, size, m.turn + 0.1 * Math.sin(time * 0.6 + m.seed * 20) * awake, m.kind, 0.3 + 0.7 * awake, m.work);
    }
    for (const f of life.fixers) {
      const size = (0.096 + 0.009 * f.work) * big * (0.9 + 0.1 * f.awake);
      add(f.u, f.v, size, size, 0.16 * Math.sin(time * 0.5 + f.seed * 20), 3, 0.3 + 0.7 * f.awake, f.work);
    }
    for (const g of life.gates) {
      const size = 0.112 * big, turn = 0.25 * g.swing, slope = (skinAt(skinLine, g.v + 0.01, time) - skinAt(skinLine, g.v - 0.01, time)) / 0.02, lie = -Math.atan(slope);
      // two halves that rock against each other, each half's flat side toward the way through
      for (const side of [1, -1]) {
        // shut, they touch; open to one side, they still touch at the other
        const a = lie + side * turn, off = (0.155 * 0.112 + 0.0022 + 0.053 * Math.abs(Math.sin(turn))) * big * side;
        add(g.u - Math.sin(a) * off, g.v + Math.cos(a) * off, size, size * side, a, 4, 0.45 + 0.55 * g.awake, g.work * 0.8);
      }
    }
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
    return n;
  }
  // Whoever is in the cell is reckoned once for a frame, however often one looks at it in it.
  const crowd = { at: -1, helpers: 0, rings: 0 };
  function gather(st) {
    if (crowd.at === time) return;
    Object.assign(crowd, { at: time, helpers: helpers(st), rings: rings(st) });
    send(helperShape, helperData, crowd.helpers * 8);
    send(ringShape, ringData, crowd.rings * 14);
    send(grainShape, life.grains.data, life.grains.n * 10);
  }

  function inside(s, st, c, box) {
    gather(st);
    begin(s, box);
    if (!wet) {
      gl.bindTexture(gl.TEXTURE_2D, plain);
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, 1, 1, 0, gl.RGBA, gl.UNSIGNED_BYTE, new Uint8Array([(mean / 3) * 255, 0, 0, 255]));
    }
    const here = place(c), uPx = px() * Math.min(c.k / whole(), 2.4);
    full(P.cell, { ...here, uPic: pics.cell, uDye: wet ? sap.now.t : plain, uFar: wet ? haze.t : plain, uSap: mean, uLight: tall ? 1 / 0.871 : 1 / 0.902, uPacked: st.packed ?? -1, uInk: wet ? 1 : 3, uCool: st.blue ?? 0, ...inks(st) });
    over();
    use(P.speck, { ...here, uPx });
    gl.bindVertexArray(none);
    gl.drawArrays(gl.POINTS, 0, light ? 40 : 80);
    use(P.helper, { ...here, uPic: pics.helpers });
    gl.bindVertexArray(helperShape);
    gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, crowd.helpers);
    use(P.ring, here);
    gl.bindVertexArray(ringShape);
    gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, crowd.rings);
    use(P.grain, { ...here, uPx: uPx * (tall ? 1.2 : 1), uPigment: pigment(st) });
    gl.bindVertexArray(grainShape);
    gl.drawArrays(gl.POINTS, 0, life.grains.n);
    end(s);
  }

  // ---- one frame
  const canGoIn = () => Boolean(pics.cell && pics.helpers);

  // What moves by itself. Before the view first enters the cell, its life is run
  // ahead a little, so nobody walks in on an empty room.
  function step(dt, st) {
    time += dt;
    easel.fade(dt);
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

  // The cell as the whole stage shows it: labels hang on that.
  const cell = (s, st) => inside(s, st, (cam = cellCam(st.focus, st.depth)));

  // Through a lens, or a round window: what lies there closer by, and behind that what one goes
  // into. st.glass: { at: its middle on the stage, radius: both in the page's pixels, times: how
  // much closer, scene: what lies behind ("carpet", "cell" or "rose"), spot: which place of that,
  // k: how close to it, into: how far it has cleared, grown: how far one has gone through it,
  // thick, rim, dim }, and for the cell `focus`, for the rose `hand`, from 0 (left) to 1
  function drawGlass(st, to) {
    const g = st.glass, { scene, spot, k = 1, into = 0, grown = 0, times = 1.9, thick = 1, rim = 0, dim = 0, soft = 0 } = g, c = [g.at[0] / css[0], 1 - g.at[1] / css[1]], box = boxOf(g);
    const deep = into > 0 && scene && (scene !== "cell" || canGoIn()), living = st.depth > 1.44 && canGoIn();
    if (living) cam = cellCam(st.focus, st.depth);
    const here = living ? flat(cam) : roseCam(st.depth, st.lean ?? 1, st.hand), look = (s, q, v, part) => (living ? inside(s, q, round(v), part) : rose(s, q, v, part));
    const behind = {
      carpet: (s, q) => petal(s, { ...q, depth: mix(0.66, 0.8, grown) }, box),
      cell: (s, q) => inside(s, q, kept(round(between(holding(tall ? [spot[1], spot[0]] : spot, c, k, aspect, 1), flat(cellCam(g.focus, 2)), grown))), box),
      rose(s, q) {
        const own = spray(), [a, b] = BLOOM.at.map((x) => onSpray(x, own)), at = [0, 1].map((i) => mix(a[i], b[i], g.hand ?? 0)), near = (2 * g.radius) / css[1] / (BLOOM.wide * own[2]);
        rose(s, { ...q, depth: 0 }, between(holding(at, c, near, aspect, 1), roseCam(0, 1), grown), box);
      },
    };
    easel.through([
      [(s, q) => look(s, q, here), soft],
      into < 1 || !deep ? [(s, q) => look(s, q, living ? flat(kept(round(magnify(here, c, times, aspect, 1)))) : magnify(here, c, times, aspect, 1), box), 0.35 * smooth(into)] : null,
      deep ? [behind[scene]] : null,
    ], { at: c, radius: g.radius / css[1], into: smooth(into), thick, rim: rim / g.radius, dim }, st, time, to);
  }

  function draw(st, to = null) {
    if (st.glass) return drawGlass(st, to);
    const d = canGoIn() ? st.depth : Math.min(st.depth, 1.4), S0 = smooth;
    const seenA = d < 0.52, seenB = d > 0.42 && d < 1.54, seenC = d > 1.44;
    const shown = [];
    const s = { ...st, depth: d };
    if (seenA) shown.push([(a, q) => rose(a, q), Math.max(0.9 * S0((d - 0.19) / 0.25), st.soft ?? 0), 0]);
    if (seenB) shown.push([(a, q) => petal(a, q), Math.max(0.86 * (1 - S0((d - 0.5) / 0.24)), 0.9 * S0((d - 1.34) / 0.14)), 0.62]);
    if (seenC) shown.push([cell, 0.9 * (1 - S0((d - 1.5) / 0.3)), 0]);
    easel.show(shown, shown.length < 2 ? 0 : seenA ? S0((d - 0.42) / 0.1) : S0((d - 1.44) / 0.1), s, time, to);
  }

  // A graphics card prepares a scene the first time it is drawn, and takes a
  // moment over it. Better now, out of sight, than in the middle of the story.
  let warmed = 0;
  function warm(st) {
    if (!W || warmed > 1) return;
    if (warmed === 0) {
      petal(easel.scenes[1], { ...st, depth: 1 });
      warmed = 1;
    } else if (canGoIn()) {
      const was = cam;
      cell(easel.scenes[1], { ...st, depth: 2 });
      crowd.at = -1;
      if (wet) {
        flow(1 / 60, st.sap, st.move);
        calm(st.sap);
      }
      cam = was;
      warmed = 2;
    }
  }

  return {
    prepared, resize, step, warm,
    draw(st) { draw(st); },
    get inside() { return canGoIn(); },
    has: (scene) => scene !== "cell" || canGoIn(),
    get arrived() { return true; },
    get mean() { return mean; },
    // hold on to this picture and let the next one come up through it
    cut(st) { easel.keep((to) => draw(st, to)); },
    // while everything else is held, the last picture may still give way to this one
    get fading() { return easel.fading; },
    fade: easel.fade,
    // start the life of the cell over, already going
    restart() { awake = false; },
    // where a spot in the cell is on the stage, in its own pixels; or one on the two blooms, given
    // in their painting
    where(u, v, scene) {
      if (scene === "rose") {
        const [x, y] = onSpray([u, v]), [cx, cy, k] = roseCam(0, 1);
        return [css[0] / 2 + (x - cx) * k * css[1], css[1] / 2 - (y - cy) * k * css[1]];
      }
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
    destroy: easel.destroy,
  };
}
