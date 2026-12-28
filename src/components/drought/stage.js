// Case 02's animation, drawn live: a cactus on a dry plain, its water tissue, and
// one pore in its skin. The page tells it what to show in every frame and it draws
// exactly that. How the tissue folds is in tissue.js, what passes through the pore
// in pore.js, and how everything looks in shaders.js. Loaded only when somebody
// gets this far.
//
// `depth` says where we are: 0 outside, -1 in the tissue, 1 at the pore. From one
// inside to the other the way leads out again and past the whole plant.

import * as S from "./shaders";
import BODIES from "./bodies.json";
import { FULL } from "../stage/glsl";
import { clamp, createEasel, fetchPicture, mix } from "../stage/easel";
import { Tissue, smooth } from "./tissue";
import { PORE, PoreLife } from "./pore";

const sure = (base, name) => fetchPicture(`${base}drought/${name}`);

// The plain and the cactus are enough to begin with.
export async function loadArt(base) {
  const [cacti, land, parts] = await Promise.all(["cacti", "land", "parts"].map((n) => sure(base, n)));
  const later = Promise.all(["cells", "skin"].map((n) => sure(base, n)));
  later.catch(() => {});
  return { cacti, land, parts, later };
}

const TURN = Math.PI * 2;
// The sky at any moment of the drought: how high the sun stands, and what that means.
export function hour(clock, lapse = 0) {
  const f = clock - Math.floor(clock), high = Math.sin((f - 0.25) * TURN), way = (f - 0.235) / 0.53, late = ((f + 0.5) % 1 - 0.235) / 0.53;
  return {
    high, way, late,
    day: mix(smooth((high + 0.07) / 0.36), 0.8, lapse),
    dusk: mix(Math.exp(-((high / 0.18) ** 2)), 0.12, lapse),
  };
}

export function createStage(canvas, art, { tall = false, light = false, onLost = () => {} }) {
  const easel = createEasel(canvas, {
    heaven: [FULL, S.HEAVEN], land: [FULL, S.LAND], rain: [FULL, S.RAIN], body: [S.BODY_V, S.BODY_F], dust: [S.DUST_V, S.DUST_F], part: [S.PART_V, S.PART_F],
    back: [FULL, S.BACK], flesh: [S.FLESH_V, S.FLESH_F], wall: [S.WALL_V, S.WALL_F], knot: [S.KNOT_V, S.KNOT_F], orb: [S.ORB_V, S.ORB_F],
    air: [FULL, S.AIR], skin: [FULL, S.SKIN],
  }, { onLost });
  if (!easel) return null;
  const { gl, P, use, texture, full, shape, net, send, none, begin, end, over, prepared } = easel;

  const pics = { cacti: texture(art.cacti), land: texture(art.land), parts: texture(art.parts), cells: null, skin: null };
  art.later.then(([cells, skin]) => {
    if (easel.gone) return;
    pics.cells = texture(cells);
    pics.skin = texture(skin);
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
  const dustCount = light ? 6000 : 14000;
  const dustShape = (() => {
    const w = 556, h = Math.round((w * BODIES.height) / BODIES.width), c = document.createElement("canvas");
    c.width = w;
    c.height = h;
    const x = c.getContext("2d", { willReadFrequently: true });
    x.drawImage(art.cacti, 0, 0, w, h);
    const m = x.getImageData(0, 0, w, h).data, out = new Float32Array(dustCount * 10);
    for (let i = 0; i < dustCount; i++) {
      let q, tries = 0, s = 0, t = 0;
      do {
        s = chance() * 2.3 - 1.15;
        t = chance() * 1.16 - 0.15;
        q = on("whole", s, t);
      } while (m[(Math.min(h - 1, Math.floor(q.uv[1] * h)) * w + Math.min(w - 1, Math.floor(q.uv[0] * w))) * 4 + 3] < 130 && ++tries < 60);
      out.set([...on("full", s, t).at, ...q.uv, ...on("full", s, t).uv, chance(), chance(), chance(), chance()], i * 10);
    }
    return shape([{ at: 0, data: out, sizes: [4, 2, 4] }]);
  })();

  // ---- the tissue and the pore
  const tissue = new Tissue({ reach: tall ? [1.95, 0.78] : [4.6, 0.86] });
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
  let life = null, pore = { x: 768, y: 0.2, k: 0.0014 };

  // ---- the size of it all, and where things stand in it
  let W = 0, H = 0, css = [1, 1], aspect = 1;
  const ground = { foot: [0, -0.36], k: 0.00116, land: [0, 0.15, 0.0014], horizon: 0 };
  function resize(w, h, dpr) {
    const other = easel.resize(w, h, dpr);
    ({ W, H, css, aspect } = easel.size);
    if (!other && life) return;
    const k = tall ? 0.00126 : Math.max((aspect * 1.03) / 1536, 0.00126), free = (1536 * k - aspect) / 2;
    ground.k = tall ? Math.min((0.94 * aspect) / 622, 0.75 / 690) : 0.8 / 690;
    ground.foot = tall ? [0, -0.345] : [0.175 * aspect, -0.36];
    ground.land = [clamp(ground.foot[0] - 0.12 * 1536 * k, -free, free), 464 * k - 0.502, k];
    ground.horizon = ground.land[1] - 130 * k;
    const p = tall ? 0.00165 : Math.max((aspect * 1.03) / 1536, 0.00136);
    pore = { x: tall ? PORE.x : 768, y: (tall ? 0.13 : 0.14) + PORE.top * p, k: p };
    life = new PoreLife({ light, reach: [pore.x - aspect / 2 / p, pore.x + aspect / 2 / p] });
    awake = 0;
  }

  // ---- what it shows right now. A story says everything; when the plant is the
  // visitor's own, it only says what day it is, and the rest follows by itself.
  const now = { clock: 0.36, lapse: 0, full: 1, stiff: 0, tear: 0, husk: 0, rain: 0, open: 0, drain: 0, cut: 1, gather: 1, reveal: 1, lean: 1, acid: 0, out: 0, take: 0, use: 0 };
  let time = 0, awake = 0, grains = [], hand = null, shown = null;
  const SAME = ["cut", "gather", "reveal", "lean"];

  function follow(dt, st) {
    if (!st.live) {
      const went = st.clock - now.clock, speed = Math.abs(went) > 0.6 ? 0 : Math.abs(went) / Math.max(dt, 1e-3);
      now.lapse += (smooth((speed - 0.4) / 0.9) - now.lapse) * (1 - Math.exp(-dt * 3.4));
      const lost = now.full - st.full;
      now.drain += ((st.drain ?? clamp((lost / Math.max(dt, 1e-3)) * 5)) - now.drain) * (1 - Math.exp(-dt * 4));
      for (const key of ["clock", "full", "stiff", "tear", "husk", "rain", "open", "acid", "out", "take", "use", ...SAME]) now[key] = st[key] ?? { lean: 1, cut: 1, gather: 1, reveal: 1 }[key] ?? 0;
      return;
    }
    // the days: one at a time they pass so slowly that a night can be seen
    const ahead = st.clock - now.clock, speed = ahead < -0.01 || ahead > 6 ? 0 : clamp(0.16 + ahead * 1.15, 0, 3.6) * (ahead > 0.001 ? 1 : 0);
    if (ahead < -0.01 || ahead > 6) now.clock = st.clock;
    else now.clock = Math.min(st.clock, now.clock + speed * dt);
    now.lapse += (smooth((speed - 1.5) / 1.1) - now.lapse) * (1 - Math.exp(-dt * 3));
    const near = 1 - Math.exp(-dt * 4.5), slow = 1 - Math.exp(-dt * 1.6), lost = now.full - st.full;
    now.drain += (clamp(lost * 26) - now.drain) * near;
    now.full += (st.full - now.full) * near;
    for (const key of ["stiff", "tear", "husk", "rain"]) now[key] += (st[key] - now[key]) * slow;
    for (const key of SAME) now[key] = 1;
    // the pore keeps the plant's own hours
    const { day } = hour(now.clock, 0), night = 1 - day, f = now.clock - Math.floor(now.clock);
    const open = st.breathes === "day" ? day : st.breathes === "night" ? night : 0;
    now.open += (mix(open, st.breathes === "none" ? 0 : 0.6, now.lapse) - now.open) * near;
    now.acid = st.breathes === "night" ? 0.86 * (f > 0.75 ? (f - 0.75) / 0.5 : f < 0.25 ? (f + 0.25) / 0.5 : 1 - smooth((f - 0.29) / 0.36)) : 0;
    now.out = mix(0.2, 1, day) * (1 - 0.8 * now.rain);
    now.take = st.breathes === "none" ? 0 : 1;
    now.use = st.breathes === "day" ? 1 : day;
  }

  // ---- cameras
  // straight at the pale tissue in the opening, or at a green rib
  const AIM = { "-1": [-0.4, 0.5], 1: [0.52, 0.31] };
  function bodyAt(s, t) {
    const f = now.full, a = on("full", s, t).at, b = on("half", s, t).at, c = on("empty", s, t).at, up = clamp((f - 0.5) / 0.5), low = clamp((f - 0.08) / 0.42);
    const p = f > 0.5 ? [0, 1].map((i) => mix(b[i], a[i], up)) : [0, 1].map((i) => mix(c[i], b[i], low));
    return [ground.foot[0] + p[0] * ground.k, ground.foot[1] + p[1] * ground.k];
  }
  function plainCam(depth) {
    const d = Math.abs(depth), z = Math.exp(Math.log(15) * smooth(d / 0.5)) * now.lean, aim = d > 0.001 ? bodyAt(...AIM[Math.sign(depth)]) : [ground.foot[0] * 0.6, 0.02], k = 1 - z ** -1.7;
    return [aim[0] * k, aim[1] * k, z];
  }
  const cam = { x: 0, y: 0, z: 1 };
  function insideCam(focus, depth) {
    const come = 1 - smooth((Math.abs(depth) - 0.46) / 0.54);
    cam.z = (focus?.zoom ?? 1) * (1 + 0.006 * Math.sin(time * 0.31)) * (1 + 1.7 * come * come);
    const roomX = (aspect / 2) * (1 - 1 / cam.z), roomY = 0.5 * (1 - 1 / cam.z);
    cam.x = clamp((focus?.x ?? 0) + 0.004 * Math.sin(time * 0.23), -roomX, roomX);
    cam.y = clamp((focus?.y ?? 0) + 0.004 * Math.cos(time * 0.19), -roomY, roomY);
    return [cam.x, cam.y, cam.z];
  }

  const weather = () => {
    const h = hour(now.clock, now.lapse), at = (w, high) => [mix(-0.62, 0.62, w) * aspect, ground.horizon + high * Math.sin(Math.PI * clamp(w)) - 0.015, smooth(w / 0.02) * smooth((1 - w) / 0.02)];
    return { ...h, uDay: h.day, uDusk: h.dusk * (1 - now.rain), uRain: now.rain, uSun: at(h.way, 0.47), uMoon: at(h.late, 0.44), uTurn: now.clock * TURN, uLapse: now.lapse, uHorizon: ground.horizon, uAspect: aspect, uTime: time };
  };
  const px = () => H / (tall ? 420 : 500);
  const part = (u, box, crop, { turn = 0, clear = 1, sand = 0 } = {}) => {
    use(P.part, { ...u, uBox: box, uCrop: crop, uTurnBy: turn, uClear: clear, uSand: sand, uPic: pics.parts });
    gl.bindVertexArray(none);
    gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
  };

  // ---- the three places
  function plain(s, st) {
    begin(s);
    const w = weather(), uCam = plainCam(st.depth), [fx, fy] = ground.foot, side = clamp(((w.uSun[0] - fx) / aspect) * 2.2, -1, 1) * (1 - now.lapse), base = { ...w, uCam };
    full(P.heaven, base);
    over();
    const wide = 300 * ground.k * mix(0.62, 1, now.full), long = -side * (0.10 + 0.5 * (1 - clamp(w.high)));
    full(P.land, { ...base, uPic: pics.land, uLand: ground.land, uShade: [fx, fy + 0.012, Math.abs(long) < 0.02 ? 0.02 : long, wide * 1.12], uThere: smooth(now.gather * 0.35 + now.reveal * 0.65) });
    const body = { ...base, uAt: [fx, fy, ground.k], uFull: now.full, uHusk: now.husk, uPic: pics.cacti, uCut: now.cut, uReveal: now.reveal, uGather: now.gather, uSide: side, uPx: px() };
    if (now.reveal > 0) {
      use(P.body, body);
      gl.bindVertexArray(bodyShape);
      gl.drawElements(gl.TRIANGLES, bodyShape.n, gl.UNSIGNED_SHORT, 0);
    }
    if (now.gather < 1 || now.reveal < 1 || (now.cut > 0 && now.cut < 1)) {
      use(P.dust, body);
      gl.bindVertexArray(dustShape);
      gl.drawArrays(gl.POINTS, 0, dustCount);
    }
    // a little sand has blown up against its foot
    const h = 0.30 * (tall ? 0.86 : 1);
    part(base, [fx + 0.012, fy + 0.012, h * 3.05, h * 0.52], [185 / 1024, 322 / 512, 838 / 1024, 505 / 512], { clear: smooth((now.reveal - 0.1) / 0.6), sand: 1 });
    if (now.rain > 0.01) full(P.rain, base);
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
  function cells(s, st) {
    begin(s);
    const uCam = insideCam(st.focus, st.depth), base = { uCam, uAspect: aspect, uTime: time, uFull: now.full, uStiff: now.stiff, uHigh: H }, n = tissue.count;
    tissue.shape({ full: now.full, stiff: now.stiff, tear: now.tear, time, aspect, tall, light });
    full(P.back, base);
    gl.disable(gl.BLEND);
    use(P.flesh, { ...base, uPic: pics.cells, uTall: tall ? 1 : 0 });
    send(fleshShape, tissue.body, n.body * 13);
    words(fleshShape, tissue.bodyIndex, n.bodyIndex);
    over();
    use(P.wall, base);
    send(wallShape, tissue.wall, n.wall * 8);
    words(wallShape, tissue.wallIndex, n.wallIndex);
    use(P.knot, base);
    send(knotShape, tissue.knots, n.knot * 4);
    gl.bindVertexArray(knotShape);
    gl.drawArrays(gl.POINTS, 0, n.knot);
    let m = 0;
    for (const g of grains) if (m < 1490) small.set([g.x, -g.y, 0.0165 * g.size * (tall ? 1.25 : 1), 0, clamp(g.age * 2) * clamp((g.life - g.age) * 1.4) * 0.95, g.w], m++ * 6);
    orbs(small, m, { uCam, uMap: [0, 0, 1], uDark: 0.55 });
    end(s);
  }

  function breath(s, st) {
    begin(s);
    const w = weather(), uCam = insideCam(st.focus, st.depth), base = { ...w, uCam, uMap: [pore.x, pore.y, pore.k] };
    full(P.air, { ...base, uHorizon: -0.32 });
    over();
    full(P.skin, { ...base, uPic: pics.skin, uFull: now.full });
    // the two cells that open the pore and shut it
    const o = smooth(now.open), size = [88 * pore.k, 119 * pore.k * (1 + 0.03 * o)], y = pore.y - (187 - 4 * o) * pore.k, crop = [4 / 1024, 38 / 512, 184 / 1024, 282 / 512], milder = { ...base, uDay: Math.max(w.uDay, 0.35), uRain: 0 };
    for (const k of [-1, 1]) part(milder, [(PORE.x + k * (42.5 + 21 * o) - pore.x) * pore.k, y, ...size], k < 0 ? crop : [crop[2], crop[1], crop[0], crop[3]], { turn: -k * 0.13 * o });
    orbs(life.data, life.n, { uCam, uMap: base.uMap, uDark: 1 - w.uDay, uLight: mix(0.74, 1.04, w.uDay) });
    end(s);
  }

  // ---- one frame
  const canGoIn = () => Boolean(pics.skin);
  // before the view first enters, what lives there has already begun
  function step(dt, st) {
    time += dt;
    easel.fade(dt);
    follow(dt, st);
    tissue.press(dt);
    if (hand) {
      if (st.depth < -0.9) Object.assign(tissue.poke, { x: hand[0] / cam.z + cam.x, y: hand[1] / cam.z + cam.y, want: Math.min(1, tissue.poke.want + 0.45) });
      hand = null;
    }
    if (st.depth > 0.4) {
      const go = { open: now.open, out: now.out, take: now.take, use: now.use };
      if (awake !== 1) {
        awake = 1;
        life.reset(now.acid);
        for (let i = 0; i < 70; i++) life.step(1 / 20, go);
      }
      life.step(dt, { ...go, take: life.stock < now.acid || now.use > 0.5 ? go.take : go.take * 0.25, use: life.stock > now.acid ? go.use : 0 });
    } else if (awake === 1) awake = 0;
    if (st.depth < -0.4) {
      // water on its way from the tank to the green cells
      const deep = tall ? 0.5 : aspect / 2, wide = tall ? aspect / 2 : 0.5;
      for (let due = now.drain * dt * (light ? 30 : 60) + chance(); due > 1; due--) {
        const p = deep - 0.32 - chance() * (tall ? 0.7 : 1.7), q = (chance() * 2 - 1) * wide;
        grains.push({ x: tall ? q : p, y: tall ? p : q, u: 0, v: 0, age: 0, life: 2.4 + chance() * 1.4, size: 0.7 + chance() * 0.7, w: chance() });
      }
      for (const g of grains) {
        g.age += dt;
        const go = 0.15 + 0.06 * g.w, a = 0.05 * Math.sin(g.y * 17 + time + g.w * 40), b = 0.05 * Math.cos(g.x * 15 - time + g.w * 30), k = 1 - Math.exp(-dt * 3);
        g.u += ((tall ? a : go) - g.u) * k;
        g.v += ((tall ? go : b) - g.v) * k;
        g.x += g.u * dt;
        g.y += g.v * dt;
      }
      grains = grains.filter((g) => g.age < g.life);
    } else if (grains.length) grains = [];
  }

  function draw(st, to = null) {
    shown = st;
    const d = canGoIn() ? st.depth : clamp(st.depth, -0.4, 0.4), far = Math.abs(d), s = { ...st, depth: d }, list = [];
    if (far < 0.53) list.push([plain, 0.9 * smooth((far - 0.2) / 0.24), 0]);
    if (far > 0.42) list.push([d < 0 ? cells : breath, 0.9 * (1 - smooth((far - 0.5) / 0.3)), 0]);
    easel.show(list, list.length < 2 ? 0 : smooth((far - 0.42) / 0.11), s, time, to);
  }

  // A graphics card prepares a scene the first time it is drawn, and takes a
  // moment over it. Better now, out of sight, than in the middle of the story.
  let warmed = 0;
  function warm(st) {
    if (!W || warmed > 1 || !canGoIn()) return;
    const was = { ...cam };
    if (warmed === 0) cells(easel.scenes[1], { ...st, depth: -1 });
    else breath(easel.scenes[1], { ...st, depth: 1 });
    Object.assign(cam, was);
    warmed++;
  }

  return {
    prepared, resize, step, warm,
    draw(st) { draw(st); },
    get inside() { return canGoIn(); },
    // what the day and the tank look like in the picture at this moment
    get now() { return now; },
    cut(st) { easel.keep((to) => draw(st, to)); },
    get fading() { return easel.fading; },
    fade: easel.fade,
    // start what lives inside over, already going
    restart() { awake = 0; },
    // Where a spot is on the stage, in its own pixels. Outside it is given on the
    // body of the cactus, at the pore in the painting, in the tissue on the stage.
    where(u, v) {
      const d = shown?.depth ?? 0, [x, y, z] = d > 0.5 ? [cam.x, cam.y, cam.z] : d < -0.5 ? [cam.x, cam.y, cam.z] : plainCam(d);
      const [p, q] = d > 0.5 ? [(u - pore.x) * pore.k, pore.y - v * pore.k] : d < -0.5 ? [u * (aspect / 2), v * 0.5] : bodyAt(u, v);
      return [css[0] / 2 + (p - x) * z * css[1], css[1] / 2 - (q - y) * z * css[1]];
    },
    // a hand on the picture
    stir(x, y) { hand = [(x - css[0] / 2) / css[1], (css[1] / 2 - y) / css[1]]; },
    get life() { return life; },
    destroy: easel.destroy,
  };
}
