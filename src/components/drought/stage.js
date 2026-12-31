// Case 02's animation, drawn live: a cactus on a dry plain, its water tissue, and
// one pore in its skin. The page tells it what to show in every frame and it draws
// exactly that. What time it is there is reckoned in hours.js, how the tissue folds
// in tissue.js, what passes through the pore in pore.js, and how everything looks is
// in shaders.js. Loaded only when somebody gets this far.
//
// `depth` says where we are: 0 outside, -1 in the tissue, 1 at the pore. From one
// inside to the other the way leads out again and past the whole plant.
//
// The same stage shows the story as it is told, and the room in which the visitor looks for
// themself (`st.room`). There the plant is whole from outside and cut open where one looks
// through the lens; three moments of the drought hang side by side as windows (`st.windows`);
// the cactus's own cells and pore stand beside the usual ones (`st.halves`); and nine plants
// stand on one plain (`st.field`). Every such part of the stage is drawn as if it were one.

import * as S from "./shaders";
import BODIES from "./bodies.json";
import { FULL } from "../stage/glsl";
import { clamp, createEasel, fetchPicture, mix } from "../stage/easel";
import { between, holding, magnify } from "../stage/views";
import { MORNING, follow, hour, isSet } from "./hours";
import { Tissue, smooth } from "./tissue";
import { PORE, PoreLife } from "./pore";

const sure = (base, name) => fetchPicture(`${base}drought/${name}`);
const FRAME = [0.725, 0.56, 0.27], PAPER = [0.99, 0.98, 0.945];

// The plain and the cactus are enough to begin with.
export async function loadArt(base, tall, room = false) {
  const [cacti, land, parts] = await Promise.all(["cacti", "land", "parts"].map((n) => sure(base, n)));
  const later = Promise.all(["cells", "skin", ...(room ? ["leaf"] : [])].map((n) => sure(base, n)));
  later.catch(() => {});
  return { cacti, land, parts, later };
}
export const loadRoom = (base, tall) => loadArt(base, tall, true);

export function createStage(canvas, art, { tall = false, light = false, lens = false, onLost = () => {} }) {
  const easel = createEasel(canvas, {
    heaven: [FULL, S.HEAVEN], land: [FULL, S.LAND], rain: [FULL, S.RAIN], body: [S.BODY_V, S.BODY_F], part: [S.PART_V, S.PART_F], shade: [S.PART_V, S.SHADE_F],
    back: [FULL, S.BACK], flesh: [S.FLESH_V, S.FLESH_F], wall: [S.WALL_V, S.WALL_F], knot: [S.KNOT_V, S.KNOT_F], orb: [S.ORB_V, S.ORB_F],
    air: [FULL, S.AIR], skin: [FULL, S.SKIN],
  }, { onLost, lens });
  if (!easel) return null;
  const { gl, P, use, texture, full, shape, net, send, none, begin, boxOf, end, over, prepared } = easel;

  const pics = { cacti: texture(art.cacti), land: texture(art.land), parts: texture(art.parts), cells: null, skin: null, leaf: null };
  art.later.then(([cells, skin, leaf]) => {
    if (easel.gone) return;
    pics.cells = texture(cells);
    pics.skin = texture(skin);
    if (leaf) pics.leaf = texture(leaf);
  }, () => !easel.gone && onLost("art"));

  let roll = 5;
  const chance = () => {
    roll = (roll * 16807) % 2147483647;
    return roll / 2147483647;
  };

  // ---- the cactus: a net of points that knows all four paintings
  // `s` goes from one side of the body to the other, -1 to 1, `t` from its top to its foot
  function on(name, s, t) {
    const b = BODIES[name], k = clamp(t) * (b.lines.length - 1), i = Math.min(b.lines.length - 2, Math.floor(k)), [m, h] = [0, 1].map((c) => mix(b.lines[i][c], b.lines[i + 1][c], k - i));
    const x = m + s * h, y = b.top + t * (b.foot - b.top);
    return { at: [x - b.lines.at(-1)[0], b.foot - y], uv: [clamp(x, b.left + 1, b.left + b.wide - 1) / BODIES.width, y / BODIES.height] };
  }
  const GRID = [24, 34], [bodyNet, bodyIndex] = net(...GRID, (i, j) => {
    const s = (i - 0.5) * 2.5, t = -0.26 + j * 1.38, spot = (n) => { const q = on(n, s, t); return [...q.at, ...q.uv]; };
    return [s, t, ...spot("full"), ...spot("half"), ...spot("empty"), ...on("whole", s, t).uv];
  });
  const bodyShape = shape([{ at: 0, data: bodyNet, sizes: [2, 4, 4, 4, 2] }], bodyIndex);
  // ---- the tissue and the pore
  // in the room it always lies with the skin at the right, whatever the shape of the stage
  const upright = tall && !lens, tissue = new Tissue({ reach: upright ? [1.95, 0.78] : [4.6, 0.86] });
  const live = (sizes, n, words = 0) => {
    const vao = shape([{ at: 0, sizes, live: n }]);
    if (words) {
      gl.bindVertexArray(vao);
      vao.words = gl.createBuffer();
      gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, vao.words);
      gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, words * 2, gl.DYNAMIC_DRAW);
      gl.bindVertexArray(null);
    }
    return vao;
  };
  const fleshShape = live([2, 3, 4, 4], tissue.most.body, tissue.most.body * 3), wallShape = live([2, 4, 2], tissue.most.wall, tissue.most.wall * 3), knotShape = live([4], tissue.most.knot), orbShape = live([4, 2], 1500);
  // the usual beside the cactus's own: other cells, and a leaf that puts nothing away
  const usual = lens ? { tissue: new Tissue({ reach: [2.9, 0.86], seed: 9 }), life: new PoreLife({ light, reach: [380, 1420], seed: 21, banks: false }), awake: false } : null;
  let life = null, pore = { x: 768, y: 0.2, k: 0.0014 };

  // ---- the size of it all, and where things stand in it
  let W = 0, H = 0, css = [1, 1], aspect = 1;
  let ground = { foot: [0, -0.36], k: 0.00116, land: [0, 0.15, 0.0014], horizon: 0, heap: 1 };
  // `foot` is where the cactus stands, `k` how large it is, both in stage heights
  function groundAt(foot, k, heap, a = aspect, wide = Math.max((a * 1.03) / 1536, 0.00126)) {
    const free = Math.max(0, (1536 * wide - a) / 2), land = [clamp(foot[0] - 0.12 * 1536 * wide, -free, free), 464 * wide - 0.502, wide];
    return { foot, k, heap, land, horizon: land[1] - 130 * wide };
  }
  // In the room it stands nearly in the middle, on every shape of picture; `aside` is how far it makes
  // room for words at the left, and `k` follows the width of a narrow window.
  const roomGround = (aside = 0, lift = 0, a = aspect) => {
    const k = Math.min((0.93 * a) / 622, 0.8 / 690) * (1 + 0.035 * lift), wide = smooth((a - 0.9) / 0.9);
    return groundAt([a * mix(0.05, 0.19, aside) * wide, mix(-0.345, -0.37, wide) + 0.008 * lift], k, k / 0.00116, a);
  };
  // In a window among others it stands higher and is smaller, for its name hangs below it; `near`
  // is how far the window has opened to the whole stage.
  function windowGround(near, lift) {
    const a = roomGround(0, lift), k = Math.min(((tall ? 0.82 : 0.64) * aspect) / 622, 0.42 / 598) * (1 + 0.05 * lift), y = tall ? -0.12 : -0.055, m = (p, q) => mix(p, q, near);
    return groundAt([m(0, a.foot[0]), m(y + 0.012 * lift, a.foot[1])], m(k, a.k), m(k / 0.00116, a.heap), aspect, m(Math.max((aspect * 1.03) / 1536, (0.58 + y) / 334), a.land[2]));
  }
  // The pore in the middle of a narrow picture, and a little to the right in a wide one. It
  // lies high enough for its cells to be seen over the slip of paper.
  const roomPore = (a = aspect) => {
    const wide = smooth((a - 0.9) / 0.9), k = Math.max((a * 1.03) / 1536, mix(tall ? 0.0015 : 0.00136, 0.00136, wide));
    return { x: mix(PORE.x, 768, wide), y: 0.2 + PORE.top * k, k };
  };
  function resize(w, h, dpr) {
    const other = easel.resize(w, h, dpr);
    ({ W, H, css, aspect } = easel.size);
    if (!other && life) return;
    if (lens) {
      ground = roomGround();
      pore = roomPore();
    } else {
      ground = groundAt(tall ? [0, -0.345] : [0.175 * aspect, -0.36], tall ? Math.min((0.94 * aspect) / 622, 0.75 / 690) : 0.8 / 690, tall ? 0.86 : 1);
      const p = tall ? 0.00165 : Math.max((aspect * 1.03) / 1536, 0.00136);
      pore = { x: tall ? PORE.x : 768, y: (tall ? 0.13 : 0.14) + PORE.top * p, k: p };
    }
    life = new PoreLife({ light, reach: [pore.x - aspect / 2 / pore.k, pore.x + aspect / 2 / pore.k] });
    awake = 0;
  }
  // A part of the stage ([left, foot, width, height], from 0 to 1) is drawn like a stage of its own.
  function within([l, f, w, h], draw) {
    const kept = { W, H, aspect, ground, pore }, x = Math.round(l * W), y = Math.round(f * H), box = [x, y, Math.round((l + w) * W) - x, Math.round((f + h) * H) - y];
    if (box[2] > 1 && box[3] > 1) {
      [W, H] = [box[2], box[3]];
      aspect = W / H;
      gl.viewport(...box);
      gl.enable(gl.SCISSOR_TEST);
      gl.scissor(...box);
      draw();
    }
    ({ W, H, aspect, ground, pore } = kept);
    gl.viewport(0, 0, W, H);
    gl.disable(gl.SCISSOR_TEST);
  }
  // a bar parts two of them, framed like the windows of the other cases
  function bars(places, across = false) {
    gl.enable(gl.SCISSOR_TEST);
    for (const [wide, [r, g, b]] of [[4.5, FRAME], [3, PAPER]]) for (const p of places) {
      const half = Math.max(1, Math.round((wide * W) / css[0])), at = Math.round(p * (across ? H : W));
      if (across) gl.scissor(0, at - half, W, half * 2);
      else gl.scissor(at - half, 0, half * 2, H);
      gl.clearColor(r, g, b, 0);
      gl.clear(gl.COLOR_BUFFER_BIT);
    }
    gl.disable(gl.SCISSOR_TEST);
  }

  // ---- what it shows right now (hours.js)
  const now = { ...MORNING };
  let time = 0, awake = 0, grains = [], hand = null, shown = null;

  // ---- cameras
  // straight at the pale tissue in the opening, or at a green rib
  const AIM = { "-1": [-0.4, 0.5], 1: [0.52, 0.31] };
  function bodyAt(s, t, f = now.outside, { foot, k } = ground) {
    const a = on("full", s, t).at, b = on("half", s, t).at, c = on("empty", s, t).at, up = clamp((f - 0.5) / 0.5), low = clamp((f - 0.08) / 0.42);
    const p = f > 0.5 ? [0, 1].map((i) => mix(b[i], a[i], up)) : [0, 1].map((i) => mix(c[i], b[i], low));
    return [foot[0] + p[0] * k, foot[1] + p[1] * k];
  }
  function plainCam(depth, lean = now.lean) {
    const d = Math.abs(depth), z = Math.exp(Math.log(15) * smooth(d / 0.5)) * lean, aim = d > 0.001 ? bodyAt(...AIM[Math.sign(depth)]) : [ground.foot[0] * 0.6, 0.02], k = 1 - z ** -1.7;
    return [aim[0] * k, aim[1] * k, z];
  }
  let cam = [0, 0, 1];
  function insideCam(focus, depth) {
    const come = 1 - smooth((Math.abs(depth) - 0.46) / 0.54), z = (focus?.zoom ?? 1) * (1 + 0.006 * Math.sin(time * 0.31)) * (1 + 1.7 * come * come);
    const roomX = (aspect / 2) * (1 - 1 / z), roomY = 0.5 * (1 - 1 / z);
    return [clamp((focus?.x ?? 0) + 0.004 * Math.sin(time * 0.23), -roomX, roomX), clamp((focus?.y ?? 0) + 0.004 * Math.cos(time * 0.19), -roomY, roomY), z];
  }

  const weather = (n = now) => {
    const h = hour(n.clock, n.lapse), at = (w, high) => [mix(-0.62, 0.62, w) * aspect, ground.horizon + high * Math.sin(Math.PI * clamp(w)) - 0.015, smooth(w / 0.02) * smooth((1 - w) / 0.02)];
    return { ...h, uDay: h.day, uDusk: h.dusk * (1 - n.rain), uRain: n.rain, uSun: at(h.way, 0.47), uMoon: at(h.late, 0.44), uTurn: n.turn % (Math.PI * 2), uLapse: n.lapse, uHorizon: ground.horizon, uAspect: aspect, uTime: time };
  };
  const part = (u, box, crop, { turn = 0, clear = 1, sand = 0 } = {}) => {
    use(P.part, { ...u, uBox: box, uCrop: crop, uTurnBy: turn, uClear: clear, uSand: sand, uPic: pics.parts });
    gl.bindVertexArray(none);
    gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
  };

  // ---- the plain, with one plant on it or with many
  const HEAP = [185 / 1024, 322 / 512, 838 / 1024, 505 / 512];
  function scenery(uCam, n, plants) {
    const w = weather(n), base = { ...w, uCam }, one = plants.length === 1, [fx, fy] = plants[0].foot, side = clamp(((w.uSun[0] - fx) / aspect) * 2.2, -1, 1) * (1 - n.lapse);
    full(P.heaven, base);
    over();
    const wide = 300 * plants[0].k * mix(0.62, 1, plants[0].full), long = -side * (0.10 + 0.5 * (1 - clamp(w.high)));
    full(P.land, { ...base, uPic: pics.land, uLand: ground.land, uShade: one ? [fx, fy + 0.012, Math.abs(long) < 0.02 ? 0.02 : long, wide * 1.12] : [99, 99, 0.02, 0.001] });
    for (const p of plants) {
      const [x, y] = p.foot, h = 0.30 * p.heap;
      if (!one) {
        use(P.shade, { ...base, uBox: [x - side * 0.1 * p.heap, y + 0.008 * p.heap, h * 1.9, h * 0.34], uCrop: [0, 0, 1, 1], uTurnBy: 0, uDark: 0.5 * mix(0.45, 1, w.day) * (1 - 0.6 * n.rain) });
        gl.bindVertexArray(none);
        gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
      }
      use(P.body, { ...base, uAt: [x, y, p.k], uFull: p.full, uHusk: p.husk, uPic: pics.cacti, uCut: p.cut, uSide: one ? side : clamp(((w.uSun[0] - x) / aspect) * 2.2, -1, 1) * (1 - n.lapse) });
      gl.bindVertexArray(bodyShape);
      gl.drawElements(gl.TRIANGLES, bodyShape.n, gl.UNSIGNED_SHORT, 0);
      // a little sand has blown up against its foot
      part(base, [x + 0.012 * p.heap, y + 0.012 * p.heap, h * 3.05, h * 0.52], HEAP, { sand: 1 });
    }
    if (n.rain > 0.01) full(P.rain, base);
  }
  const plantNow = (cut = now.cut) => ({ foot: ground.foot, k: ground.k, heap: ground.heap, full: now.outside, husk: now.husk, cut });
  function plain(s, st, uCam, box, cut) {
    begin(s, box);
    if (st.room) ground = roomGround(st.aside);
    scenery(uCam ?? plainCam(st.depth), now, [plantNow(cut)]);
    end(s);
  }

  // Three moments of the drought, side by side: { from, to, clock, full, lift, near }, each a window
  // with a sky of its own. Behind them, as long as they leave anything open, is the plain we were on.
  function skies(s, st) {
    begin(s);
    const { windows } = st;
    if (windows.some(({ from }, i) => from > (windows[i - 1]?.to ?? 0) + 1e-3) || windows.at(-1).to < 1 - 1e-3) {
      ground = roomGround(st.aside);
      scenery(plainCam(0), now, [plantNow()]);
    }
    for (const w of windows) {
      within([w.from, 0, w.to - w.from, 1], () => {
        ground = windowGround(w.near ?? 0, w.lift);
        scenery([0, 0, 1], { clock: w.clock, lapse: 0, rain: 0, turn: w.clock * Math.PI * 2 }, [{ foot: ground.foot, k: ground.k, heap: ground.heap, full: w.full, husk: 0, cut: 0 }]);
      });
    }
    bars(windows.flatMap(({ from, to }) => (to - from > 0.004 ? [from, to] : [])).filter((x) => x > 1e-3 && x < 1 - 1e-3));
    end(s);
  }

  // ---- nine plants on one plain: where each stands ([x, y] in stage heights) and how large
  // it is. On an upright stage they stand in three rows, and the ground goes up higher.
  function fieldOf(a = aspect) {
    if (tall && css[1] < 330) {
      // the smallest phones: hardly room for three rows with a name over each
      const gap = Math.min(0.36, (a * 0.9) / 3), k = 0.138 / 622;
      return { ground: groundAt([0, 0], k, 1, a, Math.max(0.00218, (a * 1.03) / 1536)), spots: [0.125, -0.132, -0.388].flatMap((y) => [-1, 0, 1].map((i) => ({ foot: [i * gap + 0.03, y], k }))) };
    }
    if (tall) {
      const gap = Math.min(0.34, (a * 0.94) / 3), rows = [[0.13, 0.92], [-0.15, 0.96], [-0.432, 1]], k = Math.min(gap * 0.76, 0.215) / 622;
      return { ground: groundAt([0, 0], k, 1, a, Math.max(0.00218, (a * 1.03) / 1536)), spots: rows.flatMap(([y, size]) => [-1, 0, 1].map((i) => ({ foot: [i * gap, y], k: k * size }))) };
    }
    // on a phone on its side they stand higher, for the words take a third of the picture
    const flat = css[1] < 480, group = (a * 0.95) / 3, gap = Math.min(0.27, group * 0.32), k = (gap * (flat ? 0.8 : 0.92)) / 622, up = flat ? 0.18 : 0;
    return { ground: groundAt([0, 0], k, 1, a, Math.max((a * 1.03) / 1536, flat ? 0.00168 : 0.00126)), spots: [0.84, 0.92, 1].flatMap((size, g) => [-1, 0, 1].map((i) => ({ foot: [(g - 1) * group + i * gap, (i ? -0.175 : -0.135) + up], k: k * size * (i ? 1 : 0.94) }))) };
  }
  // from far away, or closer to one of them (7.5 is between the last two)
  const fieldCam = (near = 0, i = 8, a = aspect) => {
    const flat = !tall && css[1] < 480, { spots } = fieldOf(a), z = 1 + (tall ? 0.42 : flat ? 0.88 : 1.05) * near, room = [(a / 2) * (1 - 1 / z), 0.5 * (1 - 1 / z)], [x, y] = [0, 1].map((c) => (spots[Math.floor(i)].foot[c] + spots[Math.ceil(i)].foot[c]) / 2);
    return [clamp(x * near, -room[0], room[0]), clamp((y + (flat ? 0.015 : 0.07)) * near, -room[1], room[1]), z];
  };
  let fieldView = [0, 0, 1];
  function field(s, st) {
    begin(s);
    const f = fieldOf(), { plants, near = 0, at = 8 } = st.field;
    ground = f.ground;
    fieldView = fieldCam(near, at);
    // whoever stands further back is drawn first
    const list = plants.map((p, i) => ({ ...p, cut: 0, heap: (f.spots[i].k / 0.00116) * 1.02, foot: [f.spots[i].foot[0], f.spots[i].foot[1] + 0.012 * (p.lift ?? 0)], k: f.spots[i].k * (1 + 0.06 * (p.lift ?? 0)) })).sort((a, b) => b.foot[1] - a.foot[1]);
    scenery(fieldView, now, list);
    end(s);
  }

  // what is drawn as small round things, from a list of numbers
  function orbs(data, n, values) {
    if (!n) return;
    send(orbShape, data, n * 6);
    use(P.orb, { uAspect: aspect, uHigh: H, uLight: 1, uDark: 0, ...values });
    gl.bindVertexArray(orbShape);
    gl.drawArrays(gl.POINTS, 0, n);
  }
  const words = (vao, data, n) => {
    gl.bindVertexArray(vao);
    gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, vao.words);
    gl.bufferSubData(gl.ELEMENT_ARRAY_BUFFER, 0, data, 0, n);
    gl.drawElements(gl.TRIANGLES, n, gl.UNSIGNED_SHORT, 0);
  };
  const small = new Float32Array(1500 * 6);
  // the water cells, as they are with this much water behind walls of this kind. They are laid
  // out for `shapeOf`, which is wider than the stage where one looks from further away.
  function flesh(uCam, { full: water, stiff = 0, tear = 0 }, tissue_ = tissue, stream = grains, shapeOf = aspect) {
    const base = { uCam, uAspect: aspect, uTime: time, uFull: water, uStiff: stiff, uHigh: H }, n = tissue_.count;
    tissue_.shape({ full: water, stiff, tear, time, aspect: shapeOf, tall: upright, light });
    full(P.back, base);
    gl.disable(gl.BLEND);
    use(P.flesh, { ...base, uPic: pics.cells, uTall: upright ? 1 : 0 });
    send(fleshShape, tissue_.body, n.body * 13);
    words(fleshShape, tissue_.bodyIndex, n.bodyIndex);
    over();
    use(P.wall, base);
    send(wallShape, tissue_.wall, n.wall * 8);
    words(wallShape, tissue_.wallIndex, n.wallIndex);
    use(P.knot, base);
    send(knotShape, tissue_.knots, n.knot * 4);
    gl.bindVertexArray(knotShape);
    gl.drawArrays(gl.POINTS, 0, n.knot);
    let m = 0;
    for (const g of stream) if (m < 1490) small.set([g.x, -g.y, 0.0165 * g.size * (upright ? 1.25 : 1), 0, clamp(g.age * 2) * clamp((g.life - g.age) * 1.4) * 0.95, g.w], m++ * 6);
    orbs(small, m, { uCam, uMap: [0, 0, 1], uDark: 0.55 });
  }
  function cells(s, st) {
    begin(s);
    cam = insideCam(st.focus, st.depth);
    flesh(cam, now);
    end(s);
  }

  // a pore in this skin, open so far, with whatever passes through it
  function opening(uCam, { open, full: water }, life_ = life, pic = pics.skin) {
    const w = weather(), base = { ...w, uCam, uMap: [pore.x, pore.y, pore.k] };
    full(P.air, { ...base, uHorizon: -0.32 });
    over();
    full(P.skin, { ...base, uPic: pic, uFull: water });
    // the two cells that open the pore and shut it
    const o = smooth(open), size = [88 * pore.k, 119 * pore.k * (1 + 0.03 * o)], y = pore.y - (187 - 4 * o) * pore.k, crop = [4 / 1024, 38 / 512, 184 / 1024, 282 / 512], milder = { ...base, uDay: Math.max(w.uDay, 0.35), uRain: 0 };
    for (const k of [-1, 1]) part(milder, [(PORE.x + k * (42.5 + 21 * o) - pore.x) * pore.k, y, ...size], k < 0 ? crop : [crop[2], crop[1], crop[0], crop[3]], { turn: -k * 0.13 * o });
    orbs(life_.data, life_.n, { uCam, uMap: base.uMap, uDark: 1 - w.uDay, uLight: mix(0.74, 1.04, w.uDay) });
  }
  function breath(s, st) {
    begin(s);
    cam = insideCam(st.focus, st.depth);
    opening(cam, now);
    end(s);
  }

  // ---- in the room: the cactus's own cells or its own pore, alone or beside the usual ones.
  // `own` is how much of the stage they have, from a half to all of it. `g` is for whoever
  // comes in through the lens, or leaves into a slide: { spot, c, k, grown, radius }.
  const partsOf = (own) => (tall ? [[0, own, 1, 1 - own], [0, 0, 1, own]] : [[0, 0, 1 - own, 1], [1 - own, 0, own, 1]]);
  // a narrow picture shows the cells from a little further away
  const fleshCam = (a = aspect) => {
    return [0, 0, mix(0.8, 1, smooth((a - 0.85) / 0.55))];
  };
  const spotIn = (kind, [x, y]) => (kind === "cells" ? [x, y] : [(x - pore.x) * pore.k, pore.y - y * pore.k]);
  let halves = null;
  function inside(s, { kind, own = 1, usual: other, mine }, g, box) {
    begin(s, box);
    const [a, b] = partsOf(own);
    if (own < 0.999) {
      within(a, () => {
        pore = roomPore();
        if (kind === "cells") flesh(fleshCam(), other, usual.tissue, [], aspect / fleshCam()[2]);
        else opening([0, 0, 1], other, usual.life, pics.leaf ?? pics.skin);
      });
    }
    within(b, () => {
      pore = roomPore();
      const whole = kind === "cells" ? fleshCam() : [0, 0, 1], unit = kind === "cells" ? 1 : pore.k;
      let view = whole;
      if (g) {
        const c = [(g.c[0] - b[0]) / b[2], (g.c[1] - b[1]) / b[3]];
        view = between(holding(spotIn(kind, g.spot), c, g.k / unit / b[3], aspect, 1), whole, g.grown);
        // there are only so many cells above and below: never so far away that they end in the glass
        const near = Math.min(g.radius / b[3], 0.62) / 0.7;
        if (kind === "cells" && view[2] < near) view = holding([view[0] + ((c[0] - 0.5) * aspect) / view[2], view[1] + (c[1] - 0.5) / view[2]], c, near, aspect, 1);
      }
      if (kind === "cells") flesh(view, mine, tissue, grains, aspect / whole[2]);
      else opening(view, mine);
    });
    if (own < 0.999) bars([tall ? own : 1 - own], tall);
    end(s);
  }

  // ---- one frame
  const canGoIn = () => Boolean(pics.skin);
  // whatever lives at a pore, for this long
  function breathe(life_, dt, { open, out, take, use: spend, acid = 0 }) {
    life_.step(dt, { open, out, take: life_.stock < acid || spend > 0.5 ? take : take * 0.25, use: life_.stock > acid ? spend : 0 });
  }
  // before the view first enters, what lives there has already begun
  function step(dt, st) {
    time += dt;
    if (shown && isSet(now, st)) easel.keep((to) => draw(shown, to));
    easel.fade(dt);
    follow(now, dt, st);
    tissue.press(dt);
    if (hand) {
      if (st.depth < -0.9) Object.assign(tissue.poke, { x: hand[0] / cam[2] + cam[0], y: hand[1] / cam[2] + cam[1], want: Math.min(1, tissue.poke.want + 0.45) });
      hand = null;
    }
    if (st.room) {
      const at = st.inside ?? st.glass?.behind;
      if (at?.kind !== "pore") {
        awake = 0;
        return;
      }
      if (awake !== 1) {
        awake = 1;
        life.reset(at.mine.acid);
        usual.life.reset(0);
        for (let i = 0; i < 70; i++) {
          breathe(life, 1 / 20, at.mine);
          if (at.usual) usual.life.step(1 / 20, at.usual);
        }
      }
      breathe(life, dt * (st.haste ?? 1), at.mine);
      if (at.usual) usual.life.step(dt * (st.haste ?? 1), at.usual);
      return;
    }
    if (st.depth > 0.4) {
      const go = { open: now.open, out: now.out, take: now.take, use: now.use };
      if (awake !== 1) {
        awake = 1;
        life.reset(now.acid);
        for (let i = 0; i < 70; i++) life.step(1 / 20, go);
      }
      // while a story runs, more passes through the pore in the same time
      breathe(life, dt * (st.haste ?? 1), { ...go, acid: now.acid });
    } else if (awake === 1) awake = 0;
    if (st.depth < -0.4) {
      // water on its way from the tank to the green cells
      const deep = upright ? 0.5 : aspect / 2, wide = upright ? aspect / 2 : 0.5;
      for (let due = now.drain * dt * (light ? 30 : 60) + chance(); due > 1; due--) {
        const p = deep - 0.32 - chance() * (upright ? 0.7 : 1.7), q = (chance() * 2 - 1) * wide;
        grains.push({ x: upright ? q : p, y: upright ? p : q, u: 0, v: 0, age: 0, life: 2.4 + chance() * 1.4, size: 0.7 + chance() * 0.7, w: chance() });
      }
      for (const g of grains) {
        g.age += dt;
        const go = 0.15 + 0.06 * g.w, a = 0.05 * Math.sin(g.y * 17 + time + g.w * 40), b = 0.05 * Math.cos(g.x * 15 - time + g.w * 30), k = 1 - Math.exp(-dt * 3);
        g.u += ((upright ? a : go) - g.u) * k;
        g.v += ((upright ? go : b) - g.v) * k;
        g.x += g.u * dt;
        g.y += g.v * dt;
      }
      grains = grains.filter((g) => g.age < g.life);
    } else if (grains.length) grains = [];
  }

  // In the room one is outside, before three windows, before nine plants, or inside; and
  // through the lens one sees the same plant cut open, and behind that what is in it.
  // st.glass: as in stage/pictures.js, with `kind` for what lies behind: { kind, own, mine, usual }
  function drawRoom(st, to) {
    const { glass: g } = st, soft = st.soft ?? 0;
    halves = st.inside ?? null;
    const outside = st.windows ? skies : st.field ? field : (s, q) => plain(s, q);
    if (!g) return easel.show([[st.inside && canGoIn() ? (s) => inside(s, st.inside) : outside, soft, 0]], 0, st, time, to);
    const { into = 0, grown = 0, times = 1.9, thick = 1, rim = 0, dim = 0, behind, spot, k } = g, c = [g.at[0] / css[0], 1 - g.at[1] / css[1]], box = boxOf(g), deep = into > 0 && behind && canGoIn();
    if (!st.windows) ground = roomGround(st.aside);
    easel.through([
      [outside, g.soft ?? 0],
      into < 1 || !deep ? [(s, q) => plain(s, q, magnify(plainCam(0), c, times, aspect, 1), box, 1), 0.35 * smooth(into)] : null,
      deep ? [(s) => inside(s, behind, { spot, c, k, grown, radius: g.radius / css[1] }, box)] : null,
    ], { at: c, radius: g.radius / css[1], into: smooth(into), thick, rim: rim / g.radius, dim }, st, time, to);
  }

  function draw(st, to = null) {
    shown = st;
    if (st.room) return drawRoom(st, to);
    const d = canGoIn() ? st.depth : clamp(st.depth, -0.4, 0.4), far = Math.abs(d), s = { ...st, depth: d }, list = [];
    if (far < 0.53) list.push([(a, q) => plain(a, q), 0.9 * smooth((far - 0.2) / 0.24), 0]);
    if (far > 0.42) list.push([d < 0 ? cells : breath, 0.9 * (1 - smooth((far - 0.5) / 0.3)), 0]);
    easel.show(list, list.length < 2 ? 0 : smooth((far - 0.42) / 0.11), s, time, to);
  }

  // A graphics card prepares a scene the first time it is drawn, and takes a
  // moment over it. Better now, out of sight, than in the middle of the story.
  let warmed = 0;
  function warm(st) {
    if (!W || warmed > 1 || !canGoIn()) return;
    const was = cam;
    if (warmed === 0) cells(easel.scenes[1], { ...st, depth: -1 });
    else breath(easel.scenes[1], { ...st, depth: 1 });
    cam = was;
    warmed++;
  }

  return {
    prepared, resize, step, warm,
    draw(st) { draw(st); },
    get inside() { return canGoIn(); },
    has: (scene) => scene !== "inside" || canGoIn(),
    get arrived() { return !shown?.inside || canGoIn(); },
    // what the day and the tank look like in the picture at this moment
    get now() { return now; },
    cut(st) { easel.keep((to) => draw(st, to)); },
    get fading() { return easel.fading; },
    fade: easel.fade,
    // start what lives inside over, already going
    restart() { awake = 0; },
    // Where a spot is on the stage, in its own pixels. Outside it is given on the
    // body of the cactus, at the pore in the painting, in the tissue on the stage. In the room
    // the scene says which it is: "plain", "field", or one of two pictures: "usual" and "mine".
    where(u, v, scene) {
      const px = (p, q) => [css[0] / 2 + p * css[1], css[1] / 2 - q * css[1]];
      if (scene === "field") return px((u - fieldView[0]) * fieldView[2], (v - fieldView[1]) * fieldView[2]);
      if (scene === "plain") return px(...bodyAt(u, v, now.outside, roomGround(shown?.aside)).map((x, i) => (x - plainCam(0)[i]) * plainCam(0)[2]));
      if (scene === "usual" || scene === "mine") {
        const [l, f, w, h] = partsOf(halves?.own ?? 1)[scene === "mine" ? 1 : 0], a = (aspect * w) / h;
        let [p, q] = [u * (a / 2), v * 0.5];
        if (halves?.kind === "pore") {
          const at = roomPore(a);
          [p, q] = [(u - at.x) * at.k, at.y - v * at.k];
        }
        return [(l + (p / a + 0.5) * w) * css[0], (1 - f - (q + 0.5) * h) * css[1]];
      }
      const d = shown?.depth ?? 0, [x, y, z] = Math.abs(d) > 0.5 ? cam : plainCam(d);
      const [p, q] = d > 0.5 ? [(u - pore.x) * pore.k, pore.y - v * pore.k] : d < -0.5 ? [u * (aspect / 2), v * 0.5] : bodyAt(u, v);
      return px((p - x) * z, (q - y) * z);
    },
    // where the nine stand, for the page
    spots: () => fieldOf().spots.map(({ foot, k }) => ({ foot, high: 598 * k, wide: 622 * k })),
    // a hand on the picture
    stir(x, y) { hand = [(x - css[0] / 2) / css[1], (css[1] / 2 - y) / css[1]]; },
    get life() { return life; },
    destroy: easel.destroy,
  };
}
