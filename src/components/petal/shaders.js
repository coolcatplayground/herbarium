// The drawing rules of Case 01's animation (see stage.js, which uses them).
//
// Three scenes, each at its own size: the rose, the carpet of cells on one of
// its petals, and the inside of one of those cells. Sizes are in stage heights
// for the rose, in cells for the petal, and in the painting's own (u, v) for the
// inside of the cell (see cellLife.js).

const HEAD = `#version 300 es
precision highp float;
precision highp int;
precision highp sampler2D;
`;

const NOISE = `
float hash(vec2 p) { vec3 q = fract(vec3(p.xyx) * .1031); q += dot(q, q.yzx + 33.33); return fract((q.x + q.y) * q.z); }
float noise(vec2 p) {
  vec2 i = floor(p), f = fract(p);
  f = f * f * (3. - 2. * f);
  return mix(mix(hash(i), hash(i + vec2(1, 0)), f.x), mix(hash(i + vec2(0, 1)), hash(i + vec2(1, 1)), f.x), f.y);
}
float fbm(vec2 p) { float s = 0., a = .5; for (int i = 0; i < 4; i++) { s += a * noise(p); p = p * 2.03 + vec2(17.1, 9.2); a *= .5; } return s; }
`;

// The case's own two colours, and what the deep one becomes when the same pigment
// is packed up to twice as close (levels from 1 to 2). `d` is how much of the sap
// the light has come through: more of it, and the same pigment looks deeper.
const PIGMENT = `
uniform vec3 uPale, uDeep, uDense;
vec3 stain(float level, float d) {
  vec3 c = mix(mix(uPale, uDeep, min(level, 1.)), uDense, clamp(level - 1., 0., 1.));
  return pow(c, vec3(d));
}
`;

export const FULL = `${HEAD}
out vec2 vUv;
void main() {
  vec2 p = vec2((gl_VertexID << 1) & 2, gl_VertexID & 2);
  vUv = p;
  gl_Position = vec4(p * 2. - 1., 0, 1);
}`;

// ---------------------------------------------------------------- the rose

export const ROOM = `${HEAD}${NOISE}
in vec2 vUv; out vec4 o;
uniform sampler2D uPic;
uniform float uAspect, uTime, uTall, uDawn;
uniform vec3 uCam;
void main() {
  vec2 p = (vUv - .5) * vec2(uAspect, 1.);
  // the shed is far behind the rose, so it hardly grows as we lean in
  vec2 q = p / (1. + .22 * log(uCam.z)) + uCam.xy * .10;
  float k = max(uAspect / 1.778, 1.) * 1.06;
  vec2 r = q / vec2(1.778 * k, k) + vec2(mix(.5, .52, uTall), .5);
  vec3 c = texture(uPic, vec2(r.x, 1. - r.y)).rgb;
  // light through the window, with dust in it
  float beam = smoothstep(.34, .0, abs((p.x * .82 + p.y) - .34)) * (.6 + .4 * noise(vec2(p.x * 3. + p.y * 3.6, uTime * .11)));
  c = mix(c, vec3(1., .945, .86), .20);
  c += vec3(1., .88, .66) * beam * .12;
  // before sunrise the same place is dark and blue-green
  c = mix(c * c * vec3(.21, .25, .28), c, uDawn);
  o = vec4(c, 0.);
}`;

const SPRAY = `
uniform vec4 uSpray;               // centre, width and height, in stage heights
uniform vec3 uCam;                 // where we look, and how close
uniform float uAspect, uTime;
// It bends from the foot of its stem, and the two blooms do not nod together.
vec2 sway(vec2 uv) {
  float h = 1. - uv.y, side = uv.x - .47;
  vec2 p = uSpray.xy + (uv - .5) * vec2(1, -1) * uSpray.zw;
  p.x += (sin(uTime * .55) * .009 + sin(uTime * .91 + side * 4.) * .005) * h * h * uSpray.w;
  p.y += sin(uTime * .7 + side * 7.) * .0035 * h * uSpray.w;
  return p;
}
vec2 seen(vec2 p) { return (p - uCam.xy) * uCam.z * vec2(2. / uAspect, 2.); }
`;

const PETAL = `
uniform vec3 uTint[4];             // left bloom now and next, right bloom now and next
uniform vec2 uFront;               // how far the next colour has climbed in each
const vec2 FOOT_L = vec2(.276, .31), FOOT_R = vec2(.951, .30);
float climb(vec2 uv) { return distance(uv * vec2(1.294, 1.), uv.x < .49 ? FOOT_L : FOOT_R); }
vec3 tintAt(vec2 uv, float n) {
  bool left = uv.x < .49;
  float f = (left ? uFront.x : uFront.y) * .66, d = climb(uv);
  float k = smoothstep(d - .05, d + .10, f + (n - .5) * .07 - .03);
  return left ? mix(uTint[0], uTint[1], k) : mix(uTint[2], uTint[3], k);
}
// Where petals lie deep, light has come through several of them: the colour gets
// fuller there, not greyer.
vec3 petal(float l, vec3 tint) {
  vec3 c = pow(tint, vec3(mix(1.75, .84, smoothstep(.34, .97, l)))) * (.38 + .72 * l);
  c = mix(vec3(dot(c, vec3(.3, .59, .11))), c, 1.10) * vec3(1.03, 1., .975);
  return c + tint * .16 * smoothstep(.84, 1., l);
}
`;

export const SPRAY_V = `${HEAD}${SPRAY}
layout(location = 0) in vec2 aUv;
out vec2 vUv;
void main() { vUv = aUv; gl_Position = vec4(seen(sway(aUv)), 0, 1); }`;

export const SPRAY_F = `${HEAD}${NOISE}${PETAL}
in vec2 vUv; out vec4 o;
uniform sampler2D uPic, uMask;
uniform float uReveal, uDawn;
void main() {
  vec4 s = texture(uPic, vUv);
  if (s.a < .004) discard;
  vec2 m = texture(uMask, vUv).rg;
  float n = fbm(vUv * vec2(24., 19.));
  vec3 g = s.rgb / max(s.a, .01);
  vec3 c = mix(g * vec3(1.02, 1., .95), petal(dot(g, vec3(.333)), tintAt(vUv, n)), max(m.r, m.g));
  // the stem is let go softly, so it is not sliced off in the air
  float a = s.a * smoothstep(n * .7, n * .7 + .3, uReveal) * smoothstep(1., .84, vUv.y);
  c *= mix(vec3(.74, .78, .84), vec3(1), uDawn);
  o = vec4(c * a, a);
}`;

// The grains the rose gathers from, and the ones that lift off its petals while
// a new colour comes through.
export const DUST_V = `${HEAD}${NOISE}${SPRAY}${PETAL}
layout(location = 0) in vec2 aUv;
layout(location = 1) in vec4 aSeed;
uniform sampler2D uPic;
uniform float uGather, uReveal, uPx, uDawn;
out vec4 vCol;
void main() {
  vec4 s = textureLod(uPic, aUv, 1.);
  float l = dot(s.rgb, vec3(.333)) / max(s.a, .3), side = aUv.x < .49 ? -1. : 1.;
  vec2 home = sway(aUv), heart = sway(vec2(side < 0. ? .26 : .77, .23));
  float g = clamp(uGather * 1.75 - aSeed.x * .75, 0., 1.);
  g = 1. - pow(1. - g, 3.);
  float far = 1. - g, a = far * side * (2.6 + 1.5 * aSeed.y);
  vec2 d = (home - heart) * (1. + far * (.7 + 2.6 * aSeed.z * aSeed.z));
  d = mat2(cos(a), sin(a), -sin(a), cos(a)) * d;
  // two long veils of it, turning as they come in
  vec2 p = heart + d + far * far * vec2(side * -.16 + .22 * sin(aSeed.w * 6.28), .20 * cos(aSeed.w * 6.28 + 1.));
  p += far * .06 * vec2(sin(p.y * 9. + uTime * .9 + aSeed.w * 2.), cos(p.x * 8. - uTime * .8 + aSeed.y * 2.));
  float alpha = smoothstep(0., .22, uGather) * (.55 + .45 * g) * (1. - smoothstep(.55, 1., uReveal));
  // the front of a new colour carries its own dust
  float f = (side < 0. ? uFront.x : uFront.y) * .66 - .05, band = exp(-pow((f - climb(aUv)) / .045, 2.)) * step(.001, f) * step(f, .62);
  p += band * vec2(aSeed.y - .5, aSeed.z * .8) * .035;
  alpha = max(alpha, band * .8 * step(aSeed.x, .4));
  vec3 tint = tintAt(aUv, .5);
  tint = mix(tint, tint * tint * vec3(.97, .80, .86), aSeed.w * aSeed.w * (1. - .45 * g));
  vCol = vec4(petal(l, tint) * (1.04 + .25 * far * aSeed.x + .35 * band) * mix(1.35, 1., uDawn), alpha);
  gl_Position = vec4(seen(p), 0, 1);
  gl_PointSize = uPx * (1.7 + 2.3 * aSeed.y * aSeed.y + far * 1.6) * sqrt(uCam.z);
}`;

export const DUST_F = `${HEAD}
in vec4 vCol; out vec4 o;
void main() {
  float r = length(gl_PointCoord - .5) * 2., a = vCol.a * smoothstep(1., .45, r);
  if (a < .01) discard;
  o = vec4(vCol.rgb * a, a);
}`;

// A shiny Pokémon arrives in a ring of stars, and so does this one.
export const STAR_V = `${HEAD}${SPRAY}
uniform float uShine, uPx;
out float vA;
float r(float n) { return fract(sin(n * 78.233) * 43758.5453); }
void main() {
  float i = float(gl_VertexID), side = mod(i, 2.) * 2. - 1., k = floor(i / 2.);
  vec2 heart = sway(vec2(side < 0. ? .26 : .77, .23));
  float late = r(i + 3.) * .22, t = clamp((uShine - late) / .7, 0., 1.), out1 = 1. - pow(1. - t, 3.);
  float a = k / 11. * 6.2832 + r(i) * .4 + t * .5;
  vec2 p = heart + vec2(cos(a), sin(a) * .8) * uSpray.w * (.12 + (.20 + .14 * r(i + 9.)) * out1);
  vA = sin(t * 3.1416) * step(.001, uShine);
  gl_Position = vec4(seen(p), 0, 1);
  gl_PointSize = uPx * (20. + 34. * r(i + 5.)) * (.5 + .5 * vA);
}`;

export const STAR_F = `${HEAD}
in float vA; out vec4 o;
void main() {
  vec2 p = abs(gl_PointCoord - .5) * 2.;
  float s = max(0., 1. - (p.x + p.y)) * .3 + max(0., 1. - p.x * 14. - p.y) + max(0., 1. - p.y * 14. - p.x);
  float a = clamp(s, 0., 1.) * vA;
  o = vec4(vec3(1., .97, .84) * a, a * .3);
}`;

// ------------------------------------------------------- the petal's surface

export const SKY = `${HEAD}
in vec2 vUv; out vec4 o;
uniform vec3 uF, uR, uU, uSun, uHaze;
uniform vec2 uTan;
void main() {
  vec2 p = (vUv * 2. - 1.) * uTan;
  vec3 d = normalize(uF + uR * p.x + uU * p.y);
  float s = max(dot(d, uSun), 0.);
  vec3 c = mix(uHaze, uHaze * vec3(.90, .93, 1.), smoothstep(.02, .5, d.y));
  c += vec3(1., .84, .6) * (pow(s, 5.) * .16 + pow(s, 48.) * .5);
  o = vec4(c, .85);
}`;

export const DOME_V = `${HEAD}
layout(location = 0) in vec2 aRing;     // how far from the tip, and round which way
layout(location = 1) in vec4 aCell;     // place, height and a number of its own
uniform mat4 uSee;
uniform vec3 uEye;
uniform float uTime;
uniform vec3 uWave;                     // colour before, colour after, how far it has come
out vec3 vN, vP;
out vec4 vK;                            // colour level, height up the dome, its number, round
out float vPop;
float hill(vec2 p) { float d = smoothstep(3., 16., length(p)); return d * (.95 * sin(p.x * .21 + .6) * cos(p.y * .17 + .4) + .55 * sin(p.x * .09 - p.y * .13 + 2.)); }
void main() {
  float rho = aRing.x, th = aRing.y, seed = aCell.w;
  vec2 dir = vec2(cos(th), sin(th));
  // round at the tip, six-sided at the foot, where neighbours press together
  float six = .5 / cos(mod(th + .5236, 1.0472) - .5236);
  float R = mix(.54, six * 1.17, smoothstep(.45, 1., rho)), away = length(aCell.xy) + (seed - .5) * 1.5;
  float k = smoothstep(away - .7, away + .7, uWave.z);
  vPop = k * (1. - k) * 4.;
  float H = aCell.z * (1. + .012 * sin(uTime * .9 + seed * 40.) + .16 * vPop);
  float y = H * (1.12 - 1.30 * pow(rho, 2.35));
  vec2 lean = (vec2(fract(seed * 17.3), fract(seed * 91.7)) - .5) * .22;
  vec3 p = vec3(aCell.x + dir.x * R * rho + lean.x * y, y, aCell.y + dir.y * R * rho + lean.y * y);
  p.y += hill(p.xz) - hill(vec2(0));
  float slope = H * 1.30 * 2.35 * pow(max(rho, .0001), 1.35) / R;
  vec2 roll = vec2(hill(aCell.xy + vec2(.5, 0)) - hill(aCell.xy - vec2(.5, 0)), hill(aCell.xy + vec2(0, .5)) - hill(aCell.xy - vec2(0, .5)));
  vN = normalize(vec3(dir.x * slope - roll.x, 1., dir.y * slope - roll.y));
  vP = p;
  vK = vec4(mix(uWave.x, uWave.y, k), y / H / 1.12, seed, th);
  gl_Position = uSee * vec4(p, 1);
}`;

export const DOME_F = `${HEAD}${NOISE}${PIGMENT}
in vec3 vN, vP; in vec4 vK; in float vPop;
out vec4 o;
uniform vec3 uEye, uSun, uHaze;
uniform vec2 uFocus;                    // how far away it is sharp, and how fast that goes
uniform float uInto;                    // about to go in: the cell lights up
uniform float uCool;                    // blue and black want no warm light on them
void main() {
  vec3 V = uEye - vP;
  float far = length(V);
  V /= far;
  // fine pleats run down from the tip of a real petal cell
  float near = smoothstep(9., 2., far), pl = sin(vK.w * 30. + noise(vec2(vK.w * 4., vK.y * 5. + vK.z * 31.)) * 5.);
  vec3 side = normalize(cross(vN, vec3(0, 1, .001)));
  vec3 N = normalize(vN + side * pl * .10 * near * smoothstep(.97, .6, vK.y));
  float nl = dot(N, uSun), nv = clamp(dot(N, V), 0., 1.);
  float lit = pow(nl * .5 + .5, 1.4), rim = pow(1. - nv, 2.4);
  // A drop of clear sap gathers the light that enters on the sunny side and
  // lets it out again low on the other: that is what makes a petal glow.
  float glow = pow(clamp(dot(N, normalize(vec3(-uSun.x, .30, -uSun.z))), 0., 1.), 2.2) * smoothstep(1.02, .35, vK.y);
  float level = vK.x * (.86 + .28 * vK.z);
  vec3 sap = stain(level, .56 + .58 * nv);
  vec3 c = sap * (.36 + .42 * lit + .40 * (N.y * .5 + .5)) + stain(level, .48) * glow * .50 * vec3(1.06, .97, .92);
  c = mix(c, mix(stain(level, .30), vec3(1., .975, .95), .55), rim * .58);
  c *= mix(stain(max(level, .30), .9) * .70, vec3(1), smoothstep(-.02, .46, vK.y));
  c = mix(vec3(dot(c, vec3(.3, .59, .11))), c, 1.16) * mix(vec3(1.03, 1., .97), vec3(.94, .98, 1.12), uCool);
  vec3 h = normalize(uSun + V);
  float spot = smoothstep(.978, .992, dot(vN, h));
  c += vec3(1., .97, .90) * (spot * .55 + pow(max(dot(N, h), 0.), 14.) * .13);
  c += vec3(1., .9, .8) * vPop * .22 * vK.y;
  // haze lies along the ground; from high above there is little of it to look through
  float fog = 1. - exp(-pow(max(0., far - uEye.y * 1.1) * .043, 1.8));
  c = mix(c, uHaze, fog);
  c = mix(c, stain(level, .62) * vec3(1.05, 1., .99), uInto);
  o = vec4(c, clamp(abs(1. / far - 1. / uFocus.x) * uFocus.y, 0., 1.));
}`;

// Pollen and dust in the air, large and soft where it is out of focus.
export const MOTE_V = `${HEAD}
uniform mat4 uSee;
uniform float uTime, uPx;
out float vA;
float r(float n) { return fract(sin(n * 12.9898) * 43758.5453); }
void main() {
  float i = float(gl_VertexID) + 1., t = uTime * (.02 + .03 * r(i));
  vec3 p = vec3((fract(r(i + .1) + t * .3) - .5) * 15., .9 + r(i + .2) * 3.6 + .16 * sin(uTime * .5 + i), 5. - fract(r(i + .3) + t * .2) * 15.);
  gl_Position = uSee * vec4(p, 1);
  float w = gl_Position.w;
  vA = smoothstep(.3, 1.6, w) * smoothstep(16., 7., w) * (.18 + .5 * r(i + .4));
  gl_PointSize = uPx * (2. + 26. * abs(1. / w - .2) + 9. * r(i + .5) / w);
}`;

export const MOTE_F = `${HEAD}
in float vA; out vec4 o;
void main() {
  float r = length(gl_PointCoord - .5) * 2., a = vA * smoothstep(1., .55, r) * (.7 + .3 * smoothstep(.4, .9, r));
  o = vec4(vec3(1., .95, .82) * a, a * .4);
}`;

// ----------------------------------------------------- the inside of the cell

const PLACE = `
uniform vec4 uCam;                 // middle (u, v), stage heights to one unit, the stage's shape
uniform float uTall, uTime;
uniform vec2 uSkin;
vec2 place(vec2 uv) {
  vec2 d = uv - uCam.xy;
  if (uTall > .5) d = d.yx;
  return d * uCam.z * vec2(2. / uCam.w, 2.);
}
// the skin of the vacuole: the same line as skinAt() in cellLife.js
float skin(float v) { return uSkin.x + uSkin.y * (v - .5) * (v - .5) * 4. + .006 * sin(v * 9. + uTime * .7) + .004 * sin(v * 17. - uTime * .9 + 1.3); }
`;

export const CELL = `${HEAD}${NOISE}${PIGMENT}${PLACE}
in vec2 vUv; out vec4 o;
uniform sampler2D uPic, uDye, uFar;
uniform float uSap, uLight, uPacked, uInk, uCool;
float dye(vec2 p) { return texture(uDye, vec2(p.x / 1.5, p.y)).r * uInk; }
void main() {
  vec2 d = (vUv - .5) * vec2(uCam.w, 1.) / uCam.z;
  if (uTall > .5) d = d.yx;
  vec2 p = uCam.xy + d;
  float s = skin(p.y), slope = (skin(p.y + .01) - skin(p.y - .01)) / .02, e = (p.x - s) / sqrt(1. + slope * slope);
  float lake = smoothstep(-.004, .004, e);

  // The painting, stirred: the water more than the living part, which only breathes.
  vec2 w = vec2(fbm(p * 4.6 + vec2(0, uTime * .10)), fbm(p * 4.6 + vec2(7.3, -uTime * .09))) - .5;
  float c = dye(p), e1 = .012;
  vec2 grad = vec2(dye(p + vec2(e1, 0)) - dye(p - vec2(e1, 0)), dye(p + vec2(0, e1)) - dye(p - vec2(0, e1)));
  vec2 q = p + lake * (w * .030 - clamp(grad, -1., 1.) * .016) + (1. - lake) * w * .006 * smoothstep(.30, .55, p.x);
  vec2 uv = uTall > .5 ? vec2(q.y, 1. - q.x / 1.5) : vec2(q.x / 1.5, 1. - q.y);
  vec3 pic = texture(uPic, uv).rgb;
  float l = dot(pic, vec3(.3, .59, .11)) * uLight;

  // the living side: morning light, warmed up to the skin and coloured a little by what lies behind it
  vec3 warm = mix(pic, vec3(l) * vec3(.965, .875, .725), smoothstep(.42, .66, p.x) * .92);
  warm *= mix(vec3(1), stain(uSap, .55), mix(.55, .20, uCool) * exp(min(e, 0.) * 5.5));

  // the water: neutral light, seen through the pigment
  // What is near is sharp; behind it the same colour lies out of focus, which is
  // how the eye knows that there is a depth to look into.
  float veil = texture(uFar, vec2(p.x / 1.5, p.y)).r * uInk, all = c * .62 + veil * .38, more = max(all - 1., 0.);
  // What is over the full colour only shades it off, until a story packs it closer.
  float level = min(all, 1.) + (uPacked < 0. ? 1.1 * (1. - exp(-more * .8)) : more * uPacked);
  float shaft = .94 + .12 * noise(vec2(p.x * 2.2 + p.y * 3.4, uTime * .13)), hot = smoothstep(1.015, 1.10, l), thin = smoothstep(.90, 1.07, l);
  vec3 water = stain(level, mix(1.32, .80, thin)) * (.24 + .72 * min(l, .97 + .4 * (l - .97))) * shaft;
  // the brightest ripples come through in the clear colour of the sap
  water += mix(vec3(.95), stain(level, .40) * 1.15, min(level * 1.6, .94)) * hot * mix(.07, .34, min(level, 1.));
  // and the light tires on its way across
  water *= 1.05 - .20 * smoothstep(.75, 1.5, p.x) * min(veil, 1.) - .10 * exp(-max(e, 0.) * 26.);
  water = mix(vec3(dot(water, vec3(.3, .59, .11))), water, 1.17) * mix(vec3(1.02, 1., .975), vec3(.95, .98, 1.10), uCool);

  vec3 col = mix(warm, water, lake);

  // The skin itself, seen edge on: two bright layers with a soft one between.
  float thick = .0068, sheen = .72 + .28 * sin(p.y * 24. - uTime * .55 + 3. * noise(vec2(p.y * 9., uTime * .15)));
  float a1 = exp(-pow((e + thick) / .0024, 2.)), a2 = exp(-pow((e - thick) / .0024, 2.)), mid = smoothstep(thick * 1.7, thick * .5, abs(e));
  vec3 pearl = mix(vec3(1., .95, .84), vec3(.96, .90, .93), .5 + .5 * sin(p.y * 13. + uTime * .3));
  col = mix(col, pearl * .93, mid * .55);
  col = mix(col, pearl * (1.02 + .06 * sheen), clamp((a1 + a2) * (.62 + .38 * sheen), 0., 1.));
  col += pearl * .10 * exp(-abs(e) * 42.);
  o = vec4(col, 0.);
}`;

// Makers, fixers and gates: painted, and laid in by hand.
export const HELPER_V = `${HEAD}${PLACE}
layout(location = 0) in vec4 aAt;       // u, v, width, height
layout(location = 1) in vec4 aHow;      // turn, which picture, how clear, how bright
out vec2 vUv; out vec2 vHow; out float vPearl;
void main() {
  vec2 q = vec2(float(gl_VertexID & 1), float(gl_VertexID >> 1)), l = (q - .5) * aAt.zw;
  float a = aHow.x;
  l = mat2(cos(a), sin(a), -sin(a), cos(a)) * l;
  // from 6 on the same six again, as pale as pearl
  float n = floor(aHow.y + .5);
  vPearl = step(5.5, n);
  n -= vPearl * 6.;
  vUv = (vec2(mod(n, 3.), floor(n / 3.)) + vec2(q.x, 1. - q.y)) / vec2(3, 2);
  vHow = aHow.zw;
  gl_Position = vec4(place(aAt.xy + l), 0, 1);
}`;

export const HELPER_F = `${HEAD}
in vec2 vUv, vHow; in float vPearl; out vec4 o;
uniform sampler2D uPic;
void main() {
  vec4 c = texture(uPic, vUv);
  float l = dot(c.rgb, vec3(.3, .59, .11));
  c.rgb = mix(c.rgb, (vec3(.86, .85, .95) * (.26 * c.a + .92 * l)), vPearl);
  o = vec4(c.rgb * (1. + vHow.y * .16) + c.a * vHow.y * vec3(.05, .04, .02), c.a) * vHow.x;
}`;

// Pigment: little panes of coloured glass in gold, one to a ring of the molecule.
export const RING_V = `${HEAD}${PLACE}
layout(location = 0) in vec4 aAt;       // u, v, size, which: 0 a ring, 1 or 2 the bar to a ring above or below
layout(location = 1) in vec4 aBase;     // the two directions of its plane, as we see them
layout(location = 2) in vec4 aCol;
layout(location = 3) in vec2 aLight;    // glint, and how much it is turned to the light
out vec2 vP; out vec4 vCol; out vec3 vL;
void main() {
  vec2 q = vec2(float(gl_VertexID & 1), float(gl_VertexID >> 1)) * 2. - 1., l = q * 1.08;
  if (aAt.w > .5) { vec2 e = vec2(.866, aAt.w < 1.5 ? .5 : -.5); l = e * (1.27 + q.x * .36) + vec2(-e.y, e.x) * q.y * .16; }
  vP = q * 1.08;
  vCol = aCol;
  vL = vec3(aLight, aAt.w);
  gl_Position = vec4(place(aAt.xy + aAt.z * (l.x * aBase.xy + l.y * aBase.zw)), 0, 1);
}`;

export const RING_F = `${HEAD}
in vec2 vP; in vec4 vCol; in vec3 vL; out vec4 o;
float hex(vec2 p, float r) {
  const vec3 k = vec3(-.8660254, .5, .5773503);
  p = abs(p);
  p -= 2. * min(dot(k.xy, p), 0.) * k.xy;
  p -= vec2(clamp(p.x, -k.z * r, k.z * r), r);
  return length(p) * sign(p.y);
}
void main() {
  vec3 dark = vec3(.56, .37, .13), bright = vec3(1., .89, .60);
  if (vL.z > .5) {
    float a = smoothstep(1.08, .6, abs(vP.y)) * smoothstep(1.08, .9, abs(vP.x)) * vCol.a;
    o = vec4(mix(dark, bright, .45 + .3 * vP.y) * a, a);
    return;
  }
  float d = hex(vP.yx, .80) - .06, w = fwidth(d) * .8 + .0005, in1 = smoothstep(w, -w, d);
  if (in1 < .004) discard;
  float rim = smoothstep(-.19 - w, -.19 + w, d), up = dot(vP, vec2(-.45, .62));
  vec3 glass = vCol.rgb * (.86 + .26 * up + .22 * vL.y);
  glass += vCol.rgb * .42 * smoothstep(.95, 0., length(vP - vec2(.26, -.34)));
  glass += pow(max(0., 1. - length(vP - vec2(-.30, .34)) * 2.1), 2.) * .6;
  glass = mix(glass, vec3(1., .985, .95), vL.x * .85);
  vec3 c = mix(glass, mix(dark, bright, clamp(.46 + .55 * up + .3 * vL.y + vL.x, 0., 1.)), rim * .92);
  float a = in1 * vCol.a * mix(.93, 1., rim);
  o = vec4(c * a, a);
}`;

export const GRAIN_V = `${HEAD}${PLACE}
layout(location = 0) in vec4 aAt;       // u, v, and which way it is going
layout(location = 1) in vec4 aHow;      // time left, time given, size, tone
layout(location = 2) in vec2 aKind;     // a glow or a grain, and a number of its own
uniform float uPx;
uniform vec3 uPigment;
out vec4 vCol; out float vGlow;
void main() {
  float k = aHow.x / aHow.y, a = min(1., k * 1.6) * min(1., (1. - k) * 12. + .3);
  vGlow = aKind.x * (aHow.w > .5 ? 1. : 2.);
  vCol = vec4(aHow.w > .5 ? vec3(1., .80, .38) : mix(uPigment, uPigment * 1.5 + .06, aKind.y), a);
  gl_Position = vec4(place(aAt.xy), 0, 1);
  gl_PointSize = uPx * (aKind.x > .5 ? aHow.z * 7. * (1.25 - .5 * k) : aHow.z * 2.6 * (.55 + .45 * k));
}`;

export const GRAIN_F = `${HEAD}
in vec4 vCol; in float vGlow; out vec4 o;
void main() {
  float r = length(gl_PointCoord - .5) * 2.;
  if (vGlow > 1.5) { float g = pow(max(0., 1. - r), 1.6) * vCol.a * .34; o = vec4(vCol.rgb * g, g); return; }
  if (vGlow > .5) { float g = pow(max(0., 1. - r), 2.2) * vCol.a; o = vec4(vCol.rgb * g * .62, g * .12); return; }
  float a = vCol.a * smoothstep(1., .5, r);
  o = vec4(vCol.rgb * a, a);
}`;

// Specks that drift through both halves of the cell, and give the eye a depth.
export const SPECK_V = `${HEAD}${PLACE}
uniform float uPx;
out float vA;
float r(float n) { return fract(sin(n * 12.9898) * 43758.5453); }
void main() {
  float i = float(gl_VertexID) + 1., z = r(i + .7), t = uTime * (.006 + .012 * z);
  vec2 p = vec2(fract(r(i) + t * .5) * 1.5, fract(r(i + .3) + .04 * sin(uTime * .16 + i)));
  gl_Position = vec4(place(p + (p - uCam.xy) * z * .25), 0, 1);
  vA = (.10 + .34 * r(i + .9)) * (.6 + .4 * sin(uTime * (.4 + z) + i * 3.));
  gl_PointSize = uPx * (1.4 + 9. * z * z);
}`;

// ---------------------------------------------------------------- the water

const LAKE = `${HEAD}${PLACE}
in vec2 vUv; out vec4 o;
float inside(vec2 p, float soft) {
  return smoothstep(0., soft, p.x - skin(p.y)) * smoothstep(0., soft, 1.5 - p.x) * smoothstep(0., soft, p.y + .01) * smoothstep(0., soft, 1.01 - p.y);
}
`;

export const FLOW = `${LAKE}${NOISE}
// the water carries itself along, is stirred a little, and takes the push of every gate and hand
uniform sampler2D uVel;
uniform float uDt, uDrive;
uniform vec4 uAt[8], uPush[8];
uniform int uN;
void main() {
  vec2 p = vUv * vec2(1.5, 1.), v = texture(uVel, vUv - uDt * texture(uVel, vUv).xy / vec2(1.5, 1.)).xy * exp(-uDt * .42);
  float e = .02, a = uTime * .10;
  vec2 q = p * 3.1;
  float n = fbm(q + a), nx = fbm(q + vec2(e, 0) + a), ny = fbm(q + vec2(0, e) + a);
  v += uDt * .055 * vec2(ny - n, n - nx) / e;
  v.x += uDt * uDrive * cos((p.y - .5 + .12 * sin(uTime * .21)) * 6.2832);
  vec2 s = p * 15. + vec2(0, uTime * .35);
  float m = noise(s), mx = noise(s + vec2(.2, 0)), my = noise(s + vec2(0, .2));
  v += uDt * min(length(v), .4) * 2.6 * vec2(my - m, m - mx) / .2;
  for (int i = 0; i < uN; i++) { vec2 d = p - uAt[i].xy; v += uPush[i].xy * exp(-dot(d, d) / (uAt[i].z * uAt[i].z)); }
  o = vec4(v, 0, 1);
}`;

export const SPREAD = `${LAKE}
uniform sampler2D uVel;
uniform vec2 uStep;
void main() {
  float l = texture(uVel, vUv - vec2(uStep.x, 0)).x, r = texture(uVel, vUv + vec2(uStep.x, 0)).x;
  float b = texture(uVel, vUv - vec2(0, uStep.y)).y, t = texture(uVel, vUv + vec2(0, uStep.y)).y;
  o = vec4(.5 * (r - l + t - b), 0, 0, 1);
}`;

export const PRESS = `${HEAD}
in vec2 vUv; out vec4 o;
uniform sampler2D uP, uDiv;
uniform vec2 uStep;
void main() {
  float l = texture(uP, vUv - vec2(uStep.x, 0)).x, r = texture(uP, vUv + vec2(uStep.x, 0)).x;
  float b = texture(uP, vUv - vec2(0, uStep.y)).x, t = texture(uP, vUv + vec2(0, uStep.y)).x;
  o = vec4((l + r + b + t - texture(uDiv, vUv).x) * .25, 0, 0, 1);
}`;

export const SETTLE = `${LAKE}
uniform sampler2D uVel, uP;
uniform vec2 uStep;
void main() {
  float l = texture(uP, vUv - vec2(uStep.x, 0)).x, r = texture(uP, vUv + vec2(uStep.x, 0)).x;
  float b = texture(uP, vUv - vec2(0, uStep.y)).x, t = texture(uP, vUv + vec2(0, uStep.y)).x;
  vec2 v = texture(uVel, vUv).xy - .5 * vec2(r - l, t - b);
  o = vec4(v * inside(vUv * vec2(1.5, 1.), .035), 0, 1);
}`;

export const INK = `${LAKE}
// the pigment: carried by the water, let in at the gates, and slowly used up
uniform sampler2D uVel, uDye;
uniform float uDt, uKeep, uFill;
uniform vec2 uStep;
uniform vec4 uAt[8], uPush[8];
uniform int uN;
void main() {
  vec2 p = vUv * vec2(1.5, 1.), v = texture(uVel, vUv).xy;
  // halfway back first: straighter lines, finer curls
  vec2 mid = vUv - .5 * uDt * v / vec2(1.5, 1.);
  vec2 from = vUv - uDt * texture(uVel, mid).xy / vec2(1.5, 1.);
  float c = texture(uDye, from).r;
  float near = texture(uDye, from + vec2(uStep.x, 0)).r + texture(uDye, from - vec2(uStep.x, 0)).r + texture(uDye, from + vec2(0, uStep.y)).r + texture(uDye, from - vec2(0, uStep.y)).r;
  c = mix(c, near * .25, .035) * uKeep + uFill;
  for (int i = 0; i < uN; i++) { vec2 d = p - uAt[i].xy; c += uPush[i].z * exp(-dot(d, d) / (uAt[i].w * uAt[i].w)); }
  // against the skin and the wall it takes the colour of the water beside it
  o = vec4(max(c, 0.), 0, 0, 1);
}`;

// the same colour, out of focus
export const MIST = `${HEAD}
in vec2 vUv; out vec4 o;
uniform sampler2D uDye;
uniform vec2 uStep;
void main() {
  float s = 0., w = 0.;
  for (int j = -3; j <= 3; j++) for (int i = -3; i <= 3; i++) {
    float k = exp(-float(i * i + j * j) * .16);
    s += k * texture(uDye, vUv + vec2(i, j) * uStep * 1.5).r;
    w += k;
  }
  o = vec4(s / w, 0, 0, 1);
}`;

// ------------------------------------------------------ what the visitor sees

export const FINAL = `${HEAD}${NOISE}
in vec2 vUv; out vec4 o;
uniform sampler2D uA, uB, uLast;
uniform float uMix, uCut, uTime, uAspect;
uniform vec2 uBlur, uDof;               // for each of the two: out of focus as a whole, and by distance
vec4 soft(sampler2D t, vec2 uv, float lod) {
  // four reads that add up to a smooth curve, so a small picture enlarges without squares
  vec2 size = vec2(textureSize(t, int(lod))), p = uv * size - .5, f = fract(p);
  p -= f;
  vec2 f2 = f * f, f3 = f2 * f;
  vec2 w0 = (1. - f) * (1. - f) * (1. - f) / 6., w1 = (4. - 6. * f2 + 3. * f3) / 6., w3 = f3 / 6., w2 = 1. - w0 - w1 - w3;
  vec2 s0 = w0 + w1, s1 = w2 + w3, a = (p - .5 + w1 / s0) / size, b = (p + 1.5 + w3 / s1) / size;
  return (textureLod(t, vec2(a.x, a.y), lod) * s0.x + textureLod(t, vec2(b.x, a.y), lod) * s1.x) * s0.y
       + (textureLod(t, vec2(a.x, b.y), lod) * s0.x + textureLod(t, vec2(b.x, b.y), lod) * s1.x) * s1.y;
}
vec3 look(sampler2D t, float blur, float dof) {
  vec4 s = textureLod(t, vUv, 0.);
  float b = max(blur, s.a * dof) * 6.;
  vec3 c = s.rgb;
  if (b > .04) {
    float lo = floor(b);
    vec3 x = lo < 1. ? s.rgb : soft(t, vUv, lo).rgb, y = soft(t, vUv, lo + 1.).rgb;
    c = mix(x, y, b - lo);
  }
  // light spills a little over the edges of bright places
  vec3 glow = soft(t, vUv, 5.).rgb;
  return c + glow * glow * glow * .07;
}
void main() {
  vec3 c = uMix <= 0. ? look(uA, uBlur.x, uDof.x) : uMix >= 1. ? look(uB, uBlur.y, uDof.y) : mix(look(uA, uBlur.x, uDof.x), look(uB, uBlur.y, uDof.y), uMix);
  if (uCut > 0.) c = mix(c, texture(uLast, vUv).rgb, uCut);
  vec2 p = (vUv - .5) * vec2(min(uAspect, 1.5), 1.);
  c *= 1. - .17 * smoothstep(.36, .95, length(p));
  c += (hash(vUv * 917. + fract(uTime) * 61.) - .5) * .016;
  o = vec4(c, 1);
}`;
