// A stage made of plain paintings: one fills the picture, others stand in it, and
// what has to move is moved by the page. Nothing here knows what they show.
//
// Every place is given in the pixels of the painting that fills the picture
// (1536 by 1024). A camera is { x, y, zoom }: what it looks at, and 1 when the whole
// height of the painting is just in sight. Left and right of the painting its own
// edge goes on, out of focus, so a wide stage can show all of its height.

import { FULL, HEAD, NOISE } from "./glsl";
import { clamp, createEasel, mix } from "./easel";

export const SIZE = [1536, 1024];
const smooth = (x) => clamp(x) ** 2 * (3 - 2 * clamp(x));
// Above and below, the painting ends, and past its edge there would only be stripes. So no
// camera looks further than that, whatever its scene asks for, nor where water moves it.
export function within(y, zoom, wave = 0) {
  const half = Math.min(SIZE[1] / 2, SIZE[1] / 2 / zoom + 4.2 * wave);
  return clamp(y, half, SIZE[1] - half);
}

const GROUND = `${HEAD}${NOISE}
in vec2 vUv; out vec4 o;
uniform sampler2D uPic;
uniform vec3 uView;                 // what we look at, and stage heights in a pixel
uniform vec2 uSize;
uniform float uAspect, uTime, uWave, uLight;
void main() {
  vec2 q = uView.xy + (vUv - .5) * vec2(uAspect, -1.) / uView.z;
  // what is under water moves a little
  q += uWave * vec2(sin(q.y * .013 + uTime * .8) + .6 * sin(q.y * .031 - uTime * .5), cos(q.x * .010 - uTime * .7) + .6 * cos(q.x * .027 + uTime * .6)) * 2.6;
  // past its edge the painting goes on, folded back and soft
  float past = max(-q.x, q.x - uSize.x), side = step(uSize.x, q.x);
  float x = past > 0. ? 260. * (1. - exp(-past / 260.)) : 0.;
  if (past > 0.) q.x = mix(x, uSize.x - x, side);
  o = vec4(texture(uPic, q / uSize, past > 0. ? 5.5 * smoothstep(0., 150., past) : 0.).rgb * uLight, 0.);
}`;

const SPRITE_V = `${HEAD}
layout(location = 0) in vec4 aPlace;  // middle, width and height
layout(location = 1) in vec4 aLook;   // turned by, how clear, how bright, how grey
layout(location = 2) in vec4 aCrop;   // from where to where on its sheet
uniform vec3 uView;
uniform float uAspect;
out vec2 vUv; out vec3 vLook;
void main() {
  vec2 q = vec2(gl_VertexID & 1, gl_VertexID >> 1), p = (q - .5) * aPlace.zw;
  float c = cos(aLook.x), s = sin(aLook.x);
  p = aPlace.xy + vec2(p.x * c - p.y * s, p.x * s + p.y * c);
  vUv = mix(aCrop.xy, aCrop.zw, q);
  vLook = aLook.yzw;
  gl_Position = vec4((p - uView.xy) * uView.z * vec2(2. / uAspect, -2.), 0, 1);
}`;
const SPRITE_F = `${HEAD}
in vec2 vUv; in vec3 vLook; out vec4 o;
uniform sampler2D uPic;
void main() {
  vec4 s = texture(uPic, vUv);
  vec3 c = s.rgb / max(s.a, .01);
  c = mix(c, vec3(dot(c, vec3(.3, .59, .11))) * vec3(.98, .98, 1.02), vLook.z) * vLook.y;
  float a = s.a * vLook.x;
  if (a < .004) discard;
  o = vec4(c * a, a);
}`;
// a round window of paper with a thin frame, and the soft shadow it throws
const DISC_F = `${HEAD}
in vec2 vUv; in vec3 vLook; out vec4 o;
uniform vec3 uPaper, uFrame;
void main() {
  vec2 p = (vUv - .5) * 2.3;
  float r = length(p), w = fwidth(r), a = smoothstep(1. + w, 1. - w, r), edge = smoothstep(.93 - w, .93 + w, r);
  float shadow = .34 * smoothstep(1.15, .82, length(p - vec2(0., .07)));
  vec3 c = mix(uPaper * (1.02 - .05 * p.y), uFrame, edge);
  o = vec4(c * a, a + shadow * (1. - a)) * vLook.x;
}`;

// Three ways of looking, as sums only: each view is [x, y, stage heights in a pixel of the
// painting], and c a spot of the stage, from 0 to 1 and counted from below.
// - the same through a lens held at c, so many times closer;
export const magnify = ([x, y, k], [cx, cy], times, aspect) => [x + ((cx - 0.5) * aspect * (1 - 1 / times)) / k, y - ((cy - 0.5) * (1 - 1 / times)) / k, k * times];
// - such that the spot q of the painting lies at c;
export const holding = ([x, y], [cx, cy], k, aspect) => [x - ((cx - 0.5) * aspect) / k, y + (cy - 0.5) / k, k];
// - from one of them to another in one straight move, closer and to the side at once.
export function between(a, b, t) {
  const k = Math.exp(mix(Math.log(a[2]), Math.log(b[2]), t)), s = Math.abs(a[2] / b[2] - 1) < 1e-4 ? t : (1 / a[2] - 1 / k) / (1 / a[2] - 1 / b[2]);
  return [mix(a[0], b[0], s), mix(a[1], b[1], s), k];
}

// scenes: { name: { ground, light, wave, far, camera({ tall }), paint(add, st, time, under) } }
//   `under` is true for what is seen through the lens: it shows what the skin hides
//   `far` is for a painting out of focus behind everything: it fills the stage whatever
//   the camera does, and moves only so much along with it (0 to 1)
//   `add` puts something into the picture: add.sprite(sheet, crop, { x, y, w, turn,
//   clear, bright, grey, flip }), add.disc(x, y, radius, clear) and add.beside(x, draw),
//   a second picture up to an upright line; add.sides is where the picture ends
// doors: where one scene is entered from another: { "bee>cell": [x, y] }
// lens: whether any of it is looked at through a lens
export function createPictures(canvas, first, { tall = false, onLost = () => {}, scenes, doors = {}, lens = false, paper = [0.99, 0.98, 0.945], frame = [0.725, 0.56, 0.27] }) {
  const easel = createEasel(canvas, { ground: [FULL, GROUND], sprite: [SPRITE_V, SPRITE_F], disc: [SPRITE_V, DISC_F] }, { onLost, lens });
  if (!easel) return null;
  const { gl, P, use, texture, full, shape, send, begin, end, over, prepared } = easel;
  const pics = {}, waiting = [];
  const hang = (name, img) => { pics[name] = Object.assign(texture(img), { size: [img.naturalWidth ?? img.width, img.naturalHeight ?? img.height] }); };
  const { later, ...now } = first;
  for (const name in now) hang(name, now[name]);
  const [always] = Object.values(pics);
  // What comes later is hung one picture at a time (in `step`), so that nothing stands
  // still for it.
  let all = false, came = false, since = 0;
  later.then((art) => {
    waiting.push(...Object.entries(art));
    came = true;
  }, () => !easel.gone && onLost("art"));

  const MOST = 400, data = new Float32Array(MOST * 12), batch = shape([{ at: 0, sizes: [4, 4, 4], each: 1, live: MOST }]);
  let aspect = 1, H = 1, css = [1, 1], time = 0, shown = null, warmed = 0;

  function resize(w, h, dpr) {
    easel.resize(w, h, dpr);
    ({ aspect, H, css } = easel.size);
  }

  // ---- cameras
  // `near` leans in towards a door, 0 to 1; `come` is how much closer we still are
  // than we will be, having come from outside
  function view(name, st, { near = 0, door = null, come = 0 } = {}) {
    const c = { x: SIZE[0] / 2, y: SIZE[1] / 2, zoom: 1, ...scenes[name].camera?.({ tall, aspect, st, time }) }, z = c.zoom * Math.exp(Math.log(5) * smooth(near)) * (1 + 1.1 * come * come), aim = door ? 1 - (c.zoom / z) ** 1.7 : 0;
    const x = mix(c.x, door?.[0] ?? c.x, aim) + 2.2 * Math.sin(time * 0.23), y = mix(c.y, door?.[1] ?? c.y, aim) + 1.6 * Math.cos(time * 0.19);
    // what is far behind everything has its own way of filling the stage
    return [x, scenes[name].far ? y : within(y, z, scenes[name].wave), z / SIZE[1]];
  }
  function behind([x, y, k], { far }, rest) {
    const cover = Math.max(1, (aspect * SIZE[1]) / SIZE[0]) * 1.04, near = (k * SIZE[1]) / rest.zoom, zoom = cover * near ** far, room = [SIZE[0] / 2 - (512 * aspect) / zoom, SIZE[1] / 2 - 512 / zoom];
    return [SIZE[0] / 2 + Math.max(-room[0], Math.min(room[0], ((x - rest.x) * far) / cover)), SIZE[1] / 2 + Math.max(-room[1], Math.min(room[1], ((y - rest.y) * far) / cover)), zoom / SIZE[1]];
  }
  let views = {};

  // how: { near, door, come } for the way in; { lens: [c, times] } for what the lens shows
  // of it, and { in: { spot, c, k, grown } } for what lies behind that: from `spot` in the
  // middle of the lens to the scene as it is; { at: [c, k, spot] } for one of several
  function paint(name, how) {
    return (s, st) => {
      begin(s);
      draws(name, how, st);
      end(s);
    };
  }
  function draws(name, how, st) {
    const scene = scenes[name], plain = view(name, st, how), list = [];
    let uView = plain, uGround = scene.far ? behind(plain, scene, { x: SIZE[0] / 2, y: SIZE[1] / 2, zoom: 1, ...scene.camera?.({ tall, aspect, st: { room: st.room }, time }) }) : plain;
    if (how.lens) [uView, uGround] = [uView, uGround].map((v) => magnify(v, how.lens[0], how.lens[1], aspect));
    else if (how.in) uView = uGround = between(holding(how.in.spot, how.in.c, how.in.k, aspect), plain, how.in.grown);
    else if (how.at) uView = uGround = holding(how.at[2], how.at[0], how.at[1], aspect);
    // labels hang on what one sees without the lens
    if (!how.lens) views[name] = uView;
    const base = { uView, uAspect: aspect };
    const ground = () => {
      gl.disable(gl.BLEND);
      full(P.ground, { ...base, uView: uGround, uPic: pics[scene.ground] ?? always, uSize: SIZE, uTime: time, uWave: scene.wave ?? 0, uLight: scene.light ?? 1 });
      over();
    };
    ground();
    // things on one sheet that follow each other are drawn together
    const flush = () => {
      if (!list.length) return;
      const { sheet } = list[0];
      list.forEach((it, i) => data.set(it.row, i * 12));
      send(batch, data, list.length * 12);
      use(sheet === "disc" ? P.disc : P.sprite, sheet === "disc" ? { ...base, uPaper: paper, uFrame: frame } : { ...base, uPic: pics[sheet] });
      gl.bindVertexArray(batch);
      gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, list.length);
      list.length = 0;
    };
    const put = (sheet, row) => {
      if (list.length && (list[0].sheet !== sheet || list.length >= MOST)) flush();
      list.push({ sheet, row });
    };
    scene.paint?.({
      sprite(sheet, [x0, y0, x1, y1], { x, y, w, h = (w * (y1 - y0)) / (x1 - x0), turn = 0, clear = 1, bright = 1, grey = 0, flip = false, over: upside = false }) {
        if (clear < 0.004 || !pics[sheet]) return;
        const [W, Hh] = pics[sheet].size;
        put(sheet, [x, y, w, h, turn, Math.min(1, clear), bright, grey, (flip ? x1 : x0) / W, (upside ? y1 : y0) / Hh, (flip ? x0 : x1) / W, (upside ? y0 : y1) / Hh]);
      },
      disc(x, y, r, clear = 1) {
        if (clear > 0.004) put("disc", [x, y, r * 2.3, r * 2.3, 0, clear, 1, 0, 0, 0, 1, 1]);
      },
      // The same ground once more, laid over all this from the left up to the upright
      // line at x, with what `draw` adds. A bar parts the two, framed like the discs.
      beside(x, draw) {
        flush();
        const { W } = easel.size, at = Math.round((0.5 + ((x - uView[0]) * uView[2]) / aspect) * W);
        gl.enable(gl.SCISSOR_TEST);
        gl.scissor(0, 0, Math.max(0, at), H);
        ground();
        draw();
        flush();
        for (const [wide, [r, g, b]] of [[4.5, frame], [3, paper]]) {
          const half = Math.max(1, Math.round((wide * W) / css[0]));
          gl.scissor(at - half, 0, half * 2, H);
          gl.clearColor(r, g, b, 0);
          gl.clear(gl.COLOR_BUFFER_BIT);
        }
        gl.disable(gl.SCISSOR_TEST);
      },
      sides: [-0.5, 0.5].map((k) => uView[0] + (k * aspect) / uView[2]),
    }, st, time, Boolean(how.lens));
    flush();
  }

  // Several scenes side by side (one above the other on a phone), like windows in a wall:
  // { name, from, to, spot, zoom, mid }, where from and to go from 0 to 1, and `mid` is where the
  // spot lies if that is not halfway. Behind them, as long as they leave anything open, is
  // the scene we were in.
  function paintPanes(panes, back) {
    return (s, st) => {
      const { W } = easel.size, long = tall ? H : W, bar = (wide) => Math.max(1, Math.round((wide * W) / css[0]));
      const cut = (a, b) => (tall ? gl.scissor(0, long - b, W, b - a) : gl.scissor(a, 0, b - a, H));
      begin(s);
      if (there(back) && panes.some(({ from, to }, i) => from > (panes[i - 1]?.to ?? 0) + 1e-4 || (i === panes.length - 1 && to < 1 - 1e-4))) draws(back, {}, st);
      for (const { name, from, to, spot, zoom, mid: c = (from + to) / 2 } of panes) {
        const [a, b] = [Math.round(from * long), Math.round(to * long)];
        if (b - a < 1 || !there(name)) continue;
        gl.enable(gl.SCISSOR_TEST);
        cut(a, b);
        draws(name, { at: [tall ? [0.5, 1 - c] : [c, 0.5], zoom / SIZE[1], spot] }, st);
        gl.disable(gl.SCISSOR_TEST);
      }
      gl.enable(gl.SCISSOR_TEST);
      const edges = panes.filter(({ from, to }) => (to - from) * long > 1).flatMap(({ from, to }) => [from, to]).filter((x) => x > 1e-4 && x < 1 - 1e-4);
      for (const [wide, [r, g, b]] of [[4.5, frame], [3, paper]]) for (const x of edges) {
        const at = Math.round(x * long), half = bar(wide);
        cut(at - half, at + half);
        gl.clearColor(r, g, b, 0);
        gl.clear(gl.COLOR_BUFFER_BIT);
      }
      gl.disable(gl.SCISSOR_TEST);
      end(s);
    };
  }

  // ---- one frame. `st.place` says where we are: [scene], or [from, to, how far, way],
  // where the way is "in" (into something), "out" (back from it) or "over" (across)
  const missing = (name) => [scenes[name].ground, ...(scenes[name].needs ?? [])].filter((n) => !pics[n]), there = (name) => !missing(name).length;
  // Until a scene has all its paintings, the last one that had them stands in for it.
  let good = Object.keys(scenes)[0];
  function draw(st, to = null) {
    shown = st;
    views = {};
    let [a, b, k = 0, way = "over"] = st.place;
    if (st.panes) return easel.show([[paintPanes(st.panes, a), 0, 0]], 0, st, time, to);
    if (there(a)) good = a;
    if (st.glass && there(a)) {
      // the lens: { at: its middle on the stage, radius: both in the page's pixels, times: how
      // much closer, scene: what lies behind, spot: which place of that, zoom: how close to it,
      // into: how far it has cleared, grown: how far we have gone through it, thick, rim, dim, soft }
      const { at, radius, times = 1.9, scene, spot, zoom = 1, into = 0, grown = 0, thick = 1, rim = 0, dim = 0, soft = 0 } = st.glass, c = [at[0] / css[0], 1 - at[1] / css[1]], deep = into > 0 && scene && there(scene);
      return easel.through([[paint(a, {}), soft], into < 1 || !deep ? [paint(a, { lens: [c, times] }), 0.35 * smooth(into)] : null, deep ? [paint(scene, { in: { spot, c, k: zoom / SIZE[1], grown } })] : null], { at: c, radius: radius / css[1], into: smooth(into), thick, rim: rim / radius, dim }, st, time, to);
    }
    if (!b || k <= 0 || !there(b)) return easel.show([[paint(there(a) ? a : good, {}), st.soft ?? 0, 0]], 0, st, time, to);
    good = b;
    if (k >= 1 || !there(a)) return easel.show([[paint(b, {}), 0, 0]], 0, st, time, to);
    if (way === "over") return easel.show([[paint(a, {}), Math.max(st.soft ?? 0, 0.8 * smooth(k * 2)), 0], [paint(b, {}), 0.8 * smooth((1 - k) * 2), 0]], smooth((k - 0.22) / 0.56), st, time, to);
    // going out is going in, backwards
    if (way === "out") [a, b, k] = [b, a, 1 - k];
    const list = [];
    if (k < 0.62) list.push([paint(a, { near: k / 0.62, door: doors[`${a}>${b}`] }), 0.9 * smooth((k - 0.2) / 0.3), 0]);
    if (k > 0.4) list.push([paint(b, { come: 1 - smooth((k - 0.4) / 0.6) }), 0.9 * (1 - smooth((k - 0.45) / 0.35)), 0]);
    easel.show(list, list.length < 2 ? 0 : smooth((k - 0.42) / 0.18), st, time, to);
  }

  return {
    prepared, resize, draw,
    get inside() { return all; },
    // whether a scene has all its paintings
    has: (name) => there(name),
    // whether the place that was asked for is really the one in sight
    get arrived() { return !shown || there(shown.place[0]); },
    step(dt) {
      time += dt;
      since += dt;
      if (came && !all && since > 0.06) {
        since = 0;
        if (waiting.length) {
          const [name, img] = waiting.shift(), wanted = shown?.place.find((x) => scenes[x] && !there(x));
          // the scene somebody waits for comes up through the one that stood in for it
          if (wanted && missing(wanted).join() === name) easel.keep((to) => draw(shown, to));
          hang(name, img);
        }
        all = !waiting.length;
      }
      easel.fade(dt);
    },
    // A graphics card takes a moment over a painting it draws for the first time.
    // Better now, out of sight, than in the middle of the story.
    warm(st) {
      const names = Object.keys(scenes);
      if (!all || warmed >= names.length || H < 2) return;
      const was = views;
      paint(names[warmed++], {})(easel.scenes[1], st);
      views = was;
    },
    cut(st) { easel.keep((to) => draw(st, to)); },
    get fading() { return easel.fading; },
    fade: easel.fade,
    restart() {},
    // where a spot of the painting is on the stage, in its own pixels
    where(x, y, name) {
      const v = views[name] ?? views[shown?.place[2] >= 1 ? shown.place[1] : shown?.place[0]] ?? Object.values(views)[0] ?? [SIZE[0] / 2, SIZE[1] / 2, 1 / SIZE[1]];
      return [css[0] / 2 + (x - v[0]) * v[2] * css[1], css[1] / 2 + (y - v[1]) * v[2] * css[1]];
    },
    stir() {},
    get time() { return time; },
    destroy: easel.destroy,
  };
}
