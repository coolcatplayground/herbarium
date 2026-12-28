// The drawing rules of Case 02's animation (see stage.js, which uses them).
//
// Three places: the plain with the cactus on it, the water tissue inside it, and
// one pore in its skin. Sizes are in stage heights with the middle of the stage
// at (0, 0), except for the pore, which is reckoned in the pixels of its painting.

import { HEAD, NOISE } from "../stage/glsl";

// What the hour and the weather do to anything painted in plain daylight.
const GRADE = `
uniform float uDay, uDusk, uRain;
vec3 grade(vec3 c) {
  float l = dot(c, vec3(.3, .59, .11));
  vec3 night = mix(vec3(l), c, .50) * vec3(.35, .46, .69);
  vec3 g = mix(night, c * vec3(1.03, 1., .95), uDay);
  g = mix(g, c * vec3(1.04, .76, .60) * .84, uDusk * .8);
  vec3 wet = mix(vec3(l), c, .92) * vec3(.66, .73, .79) * mix(.42, 1., uDay);
  return mix(g, wet, uRain * .85);
}
`;

// ------------------------------------------------------------ sky and weather

const SKY = `
uniform float uAspect, uTime, uTurn, uLapse, uHorizon;
uniform vec3 uSun, uMoon;           // place, and how much of it is there
float ran(float n) { return fract(sin(n * 91.345) * 47453.5453); }
// Stars on circles around one still point. When the days fly past they draw lines,
// as they do on a photograph that was open all night.
float stars(vec2 p) {
  vec2 q = p - vec2(-.30 * uAspect, .30);
  float r = length(q), row = floor(r / .0125), across = (fract(r / .0125) - .5) * .0125, a = atan(q.y, q.x) + uTurn, sum = 0.;
  float wide = .0016 + .0007 * ran(row * 3.7), len = mix(0., .85, uLapse), dot_ = .0019 / max(r, .02);
  for (int i = 0; i < 6; i++) {
    float s = row * 7.13 + float(i) * 13.7, b = ran(s + .5);
    float d = mod(a - ran(s) * 6.2832, 6.2832);
    float along = d < 3.1416 ? smoothstep(len + dot_, len * .4, d) * step(d, len + dot_) : smoothstep(dot_, 0., 6.2832 - d);
    sum += along * b * b * (1. + .35 * sin(uTime * (1. + 3. * b) + s) * (1. - uLapse));
  }
  return sum * smoothstep(wide, wide * .25, abs(across)) * mix(1.25, .62, uLapse);
}
vec3 sky(vec2 p) {
  float h = clamp((p.y - uHorizon) / (.5 - uHorizon), 0., 1.);
  vec3 day = mix(vec3(.97, .905, .775), vec3(.53, .71, .80), pow(h, .62));
  vec3 dusk = mix(mix(vec3(1., .69, .42), vec3(.88, .50, .46), smoothstep(0., .42, h)), vec3(.33, .34, .53), smoothstep(.24, 1., h));
  vec3 night = mix(vec3(.17, .235, .36), vec3(.034, .058, .135), pow(h, .7));
  vec3 c = mix(night, day, uDay);
  c = mix(c, dusk, uDusk * .86);
  float dark = (1. - smoothstep(.0, .55, uDay)) * (1. - uDusk * .6);
  dark = max(dark, uLapse * .42);
  // the long pale band of the galaxy, and the stars before it
  vec2 g = mat2(.82, .57, -.57, .82) * p;
  float milk = exp(-pow((g.y - .10) / .13, 2.)) * fbm(g * vec2(3., 8.) + 4.);
  c += vec3(.34, .40, .55) * milk * dark * .55 * (1. - uLapse) * smoothstep(0., .3, h);
  c += vec3(.95, .96, 1.) * stars(p) * dark * smoothstep(.02, .3, h);

  vec3 warm = mix(vec3(1., .965, .86), vec3(1., .69, .40), uDusk);
  float d = distance(p, uSun.xy);
  c += warm * (exp(-d * 4.) * .26 + exp(-d * 16.) * .42) * uSun.z * (1. - uLapse * .7);
  c = mix(c, warm * 1.08, smoothstep(.034, .0285, d) * uSun.z * (1. - uLapse));
  // the moon, a little less than full
  vec2 m = p - uMoon.xy;
  float disc = smoothstep(.027, .0245, length(m)), shade = smoothstep(.017, .031, distance(m, vec2(.012, .006)));
  c = mix(c, vec3(.93, .95, .97) * (.80 + .20 * noise(m * 90.)), disc * uMoon.z * (.25 + .75 * shade) * (1. - uLapse));
  c += vec3(.55, .66, .85) * exp(-length(m) * 9.) * .20 * uMoon.z * (1. - uLapse);
  // many days at once: the way of the sun is one band of light
  if (uLapse > 0.) {
    float u = p.x / (uAspect * 1.24) + .5, top = uHorizon + .47 * sin(3.1416 * clamp(u, 0., 1.)) - .015, slope = .47 * 3.1416 * cos(3.1416 * u) / (uAspect * 1.24);
    float e = abs(p.y - top) / sqrt(1. + slope * slope);
    vec3 gold = mix(vec3(1., .72, .40), vec3(1., .93, .74), smoothstep(uHorizon, uHorizon + .42, p.y));
    c = mix(c, gold, exp(-pow(e / .0085, 2.)) * .80 * uLapse) + gold * (exp(-e * 26.) * .20 + exp(-e * 7.) * .10) * uLapse * (.84 + .16 * noise(vec2(p.x * 9. - uTime * 5., 1.)));
  }
  if (uRain > .001) {
    vec2 q = vec2(p.x * 1.05 + uTime * .013, p.y * 2.5);
    float n = fbm(q * 2.1 + fbm(q * 1.3 + 3.) * 1.3), f = fbm(q * 6. + 9.);
    vec3 cloud = mix(vec3(.31, .35, .40), vec3(.71, .735, .75), smoothstep(.28, .80, n * .82 + f * .30 - h * .10)) * mix(.34, 1., uDay);
    c = mix(c, cloud, smoothstep(1.06 - uRain * 1.1, 1.42 - uRain * 1.1, .5 * n + .5 * h + .32));
  }
  return c;
}
`;

export const HEAVEN = `${HEAD}${NOISE}${GRADE}${SKY}
in vec2 vUv; out vec4 o;
uniform vec3 uCam;
void main() {
  vec2 p = (vUv - .5) * vec2(uAspect, 1.);
  // it is far away: leaning in towards the cactus hardly moves it
  p = p / (1. + .10 * log(uCam.z)) + uCam.xy * .06;
  o = vec4(sky(p), 0.);
}`;

export const LAND = `${HEAD}${NOISE}${GRADE}
in vec2 vUv; out vec4 o;
uniform sampler2D uPic;
uniform vec3 uCam, uLand;           // where the painting lies: its middle, its upper edge, stage heights in a pixel
uniform vec4 uShade;                // the shadow of the cactus: foot, length to the side, half width
uniform float uAspect, uTime, uThere;
void main() {
  vec2 p = (vUv - .5) * vec2(uAspect, 1.) / uCam.z + uCam.xy;
  vec2 uv = vec2((p.x - uLand.x) / (1536. * uLand.z) + .5, (uLand.y - p.y) / (464. * uLand.z));
  if (uv.y < 0.) discard;
  // hot air over the ground lets the far things tremble
  float far = exp(-pow((uv.y - .29) / .10, 2.));
  uv.x += sin(uv.y * 420. + uTime * 5.) * .00042 * far * uDay * (1. - uRain);
  vec4 s = texture(uPic, vec2(uv.x, min(uv.y, .996)));
  vec3 c = s.rgb / max(s.a, .01);
  float ground = smoothstep(.30, .36, uv.y);
  // rain darkens the sand from the first drops on
  c *= 1. - .34 * uRain * ground * smoothstep(-.1, .5, uRain - noise(p * vec2(26., 60.)) * .6);
  vec2 d = p - uShade.xy;
  float way = clamp(d.x / uShade.z, 0., 1.), w = uShade.w * (1. - .35 * way);
  float shadow = smoothstep(1.15, .55, length(vec2((d.x - uShade.z * way) / w, d.y / (w * .24))));
  c *= 1. - .46 * shadow * ground * uThere * (1. - .75 * uRain) * mix(.45, 1., uDay);
  c = grade(c);
  // little pools that hold the grey sky
  float pool = smoothstep(.70, .80, noise(p * vec2(7., 38.) + 7.) * .75 + noise(p * vec2(19., 90.)) * .25) * ground * smoothstep(.5, 1., uRain);
  c = mix(c, vec3(.60, .65, .69) * mix(.4, 1., uDay) + .14 * noise(p * vec2(60., 190.) + uTime * 3.), pool * .62);
  o = vec4(c * s.a, s.a);
}`;

export const RAIN = `${HEAD}${NOISE}
in vec2 vUv; out vec4 o;
uniform float uAspect, uTime, uRain, uDay, uHorizon;
uniform vec3 uCam;
void main() {
  vec2 p = (vUv - .5) * vec2(uAspect, 1.);
  float a = 0.;
  for (int i = 0; i < 4; i++) {
    float k = float(i), size = 26. + k * 15., fall = 2.6 - k * .34;
    vec2 q = vec2(p.x + p.y * .10, p.y);
    float col = floor(q.x * size), r = hash(vec2(col, k * 7.));
    float y = q.y * (1.15 + .3 * k) + uTime * fall * (.85 + .3 * r) + r * 9.;
    float row = floor(y), f = fract(y), on = step(1. - uRain * (.62 - k * .06), hash(vec2(col, row + k * 31.)));
    float x = fract(q.x * size) - .3 - .4 * hash(vec2(col, row));
    a += on * smoothstep(.10, .0, abs(x)) * smoothstep(0., .22, f) * smoothstep(.34 + .2 * r, .22, f) * (.34 - k * .055);
  }
  // where drops hit the ground
  vec2 g = (p / uCam.z + uCam.xy);
  if (g.y < uHorizon - .05) {
    float depth = (uHorizon - g.y) / .45, sc = mix(46., 15., depth);
    vec2 c = vec2(g.x * sc, g.y * sc * 2.6), id = floor(c);
    float t = uTime * 1.9 + hash(id) * 7., n = floor(t), on = step(1. - uRain * .5, hash(id + n * 3.1));
    vec2 e = fract(c) - .5 - (vec2(hash(id + n), hash(id - n)) - .5) * .4;
    float ring = abs(length(e) - fract(t) * .34);
    a += on * smoothstep(.055, .0, ring) * (1. - fract(t)) * .40 * smoothstep(0., .25, depth);
  }
  a *= mix(.55, 1., uDay) * min(1., uRain * 2.);
  o = vec4(vec3(.80, .86, .92) * a, a);
}`;

// ------------------------------------------------------------------ the cactus

// One net of points for all four paintings of it: every point knows where it is
// in each, so one can be bent into the next.
const BODY = `
uniform vec3 uCam, uAt;             // where it stands: the foot, and stage heights in a pixel of the painting
uniform float uAspect, uFull, uHusk;
vec2 seen(vec2 p) { return (p - uCam.xy) * uCam.z * vec2(2. / uAspect, 2.); }
`;
export const BODY_V = `${HEAD}${BODY}
layout(location = 0) in vec2 aGrid;
layout(location = 1) in vec4 aFull;   // where it is when full: place, and where on the sheet of paintings
layout(location = 2) in vec4 aHalf;
layout(location = 3) in vec4 aEmpty;
layout(location = 4) in vec2 aWhole;
out vec2 vGrid, vWhole, vA, vB;
out float vK;
void main() {
  float up = clamp((uFull - .5) / .5, 0., 1.), low = clamp((uFull - .08) / .42, 0., 1.);
  vec2 p = uFull > .5 ? mix(aHalf.xy, aFull.xy, up) : mix(aEmpty.xy, aHalf.xy, low);
  p.x *= 1. - .10 * clamp((.08 - uFull) / .08, 0., 1.) - .10 * uHusk;
  p *= vec2(1., 1. - .08 * uHusk);
  p.x += .12 * uHusk * p.y * p.y / 600.;
  vA = uFull > .5 ? aHalf.zw : aEmpty.zw;
  vB = uFull > .5 ? aFull.zw : aHalf.zw;
  vK = smoothstep(.30, .70, uFull > .5 ? up : low);
  vWhole = aWhole;
  vGrid = aGrid;
  gl_Position = vec4(seen(uAt.xy + p * uAt.z), 0, 1);
}`;

export const BODY_F = `${HEAD}${NOISE}${GRADE}
in vec2 vGrid, vWhole, vA, vB;
in float vK;
out vec4 o;
uniform sampler2D uPic;
uniform float uCut, uReveal, uHusk, uSide, uTime;
void main() {
  float n = fbm(vGrid * vec2(8., 11.) + 2.);
  vec4 s = mix(texture(uPic, vA), texture(uPic, vB), vK);
  s = mix(texture(uPic, vWhole), s, smoothstep(n * .72, n * .72 + .2, uCut));
  // the foot stands in the sand
  float a = s.a * smoothstep(1.075, 1.01, vGrid.y + .02 * n) * smoothstep(n * .7, n * .7 + .3, uReveal);
  if (a < .004) discard;
  vec3 c = s.rgb / max(s.a, .01);
  // the light comes from where the sun is
  float round_ = clamp(vGrid.x, -1., 1.);
  c *= 1. + uSide * round_ * .22 - .10 * abs(uSide) * round_ * round_;
  float l = dot(c, vec3(.3, .59, .11));
  c = mix(c, vec3(l) * vec3(1.16, .95, .66) * .92, uHusk * .78);
  c = grade(c);
  c += vec3(.40, .52, .74) * pow(abs(round_), 5.) * .10 * (1. - uDay) * (1. - uRain);
  // wet skin shines
  c += vec3(.62, .70, .76) * uRain * .30 * smoothstep(.62, .80, noise(vec2(vGrid.x * 15., vGrid.y * 7. - uTime * .9))) * (1. - abs(round_)) * mix(.4, 1., uDay);
  o = vec4(c * a, a);
}`;

// The grains it gathers from, and the skin that turns to dust where it is opened.
export const DUST_V = `${HEAD}${NOISE}${GRADE}${BODY}
layout(location = 0) in vec4 aHome;   // place, and where on the sheet
layout(location = 1) in vec2 aOpen;   // the same spot on the painting that is cut open
layout(location = 2) in vec4 aSeed;
uniform sampler2D uPic;
uniform float uGather, uReveal, uCut, uPx, uTime;
out vec4 vCol;
void main() {
  vec4 s = textureLod(uPic, aHome.zw, 1.), t = textureLod(uPic, aOpen, 2.);
  vec3 c = s.rgb / max(s.a, .3), pale = t.rgb / max(t.a, .3);
  vec2 heart = vec2(0., 300.), home = aHome.xy;
  float g = clamp(uGather * 1.75 - aSeed.x * .75, 0., 1.);
  g = 1. - pow(1. - g, 3.);
  float far = 1. - g, a = far * (2.4 + 1.6 * aSeed.y);
  vec2 d = (home - heart) * (1. + far * (.8 + 2.7 * aSeed.z * aSeed.z));
  d = mat2(cos(a), sin(a), -sin(a), cos(a)) * d;
  vec2 p = heart + d + far * far * vec2(260. * sin(aSeed.w * 6.28) - 120., 150. * cos(aSeed.w * 6.28 + 1.));
  p += far * 46. * vec2(sin(p.y * .012 + uTime * .9 + aSeed.w * 2.), cos(p.x * .011 - uTime * .8 + aSeed.y * 2.));
  float alpha = smoothstep(0., .22, uGather) * (.55 + .45 * g) * (1. - smoothstep(.55, 1., uReveal));
  // where the pale tissue will show, the skin lifts off and is blown away
  float here = smoothstep(.30, .46, min(pale.r, pale.b)) * step(.001, uCut), n = fbm(vec2(aHome.x / 72., aHome.y / 55.) + 2.);
  float gone = clamp((uCut * 1.25 - n * .72 - aSeed.x * .12) / .42, 0., 1.);
  float dust = here * smoothstep(0., .06, gone) * (1. - gone) * step(aSeed.y, .7);
  p += here * gone * gone * vec2(170. + 260. * aSeed.z, 60. + 190. * (aSeed.w - .25)) + here * gone * 26. * vec2(sin(uTime * 2. + aSeed.w * 30.), cos(uTime * 1.7 + aSeed.z * 30.));
  alpha = max(alpha, dust * .9);
  vCol = vec4(grade(c * (1.05 + .35 * far * aSeed.x + .25 * dust)), alpha);
  gl_Position = vec4(seen(uAt.xy + p * uAt.z), 0, 1);
  gl_PointSize = uPx * (1.7 + 2.3 * aSeed.y * aSeed.y + far * 1.6 + dust * .8) * sqrt(uCam.z);
}`;
export const DUST_F = `${HEAD}
in vec4 vCol; out vec4 o;
void main() {
  float r = length(gl_PointCoord - .5) * 2., a = vCol.a * smoothstep(1., .45, r);
  if (a < .01) discard;
  o = vec4(vCol.rgb * a, a);
}`;

// a single picture off the sheet of small parts
export const PART_V = `${HEAD}
uniform vec4 uBox, uCrop;            // middle and size on the stage; from where to where on the sheet
uniform vec3 uCam;
uniform float uAspect, uTurnBy;
out vec2 vUv;
void main() {
  vec2 q = vec2(gl_VertexID & 1, gl_VertexID >> 1), p = (q - .5) * uBox.zw;
  p = mat2(cos(uTurnBy), sin(uTurnBy), -sin(uTurnBy), cos(uTurnBy)) * p;
  vUv = mix(uCrop.xy, uCrop.zw, vec2(q.x, 1. - q.y));
  gl_Position = vec4((uBox.xy + p - uCam.xy) * uCam.z * vec2(2. / uAspect, 2.), 0, 1);
}`;
export const PART_F = `${HEAD}${GRADE}
in vec2 vUv; out vec4 o;
uniform sampler2D uPic;
uniform float uClear, uSand;          // sand takes the colour of the plain it lies on, and gets wet
void main() {
  vec4 s = texture(uPic, vUv);
  if (s.a < .004) discard;
  float a = s.a * uClear * mix(1., smoothstep(0., .22, 1. - (vUv.y - .629) / .357), uSand);
  vec3 c = s.rgb / max(s.a, .01);
  c = mix(c, (mix(vec3(dot(c, vec3(.3, .59, .11))), c, .80) * vec3(1.03, .93, .93) - .015) * (1. - .34 * uRain), uSand);
  o = vec4(grade(c) * a, a);
}`;

// ------------------------------------------------------------- the water cells

export const BACK = `${HEAD}${NOISE}
in vec2 vUv; out vec4 o;
uniform float uAspect, uStiff, uTime;
void main() {
  vec2 p = (vUv - .5) * vec2(uAspect, 1.);
  float k = smoothstep(-.9, .9, p.x * .55 - p.y);
  vec3 c = mix(vec3(.78, .86, .58), vec3(.38, .54, .28), k);
  c = mix(c, mix(vec3(.50, .43, .31), vec3(.21, .175, .125), k), uStiff);
  o = vec4(c * (.96 + .08 * fbm(p * 5.)), 0.);
}`;

const CELLS = `
uniform vec3 uCam;
uniform float uAspect;
vec4 seen(vec2 p) { return vec4((p - uCam.xy) * uCam.z * vec2(2. / uAspect, 2.), 0, 1); }
`;
export const FLESH_V = `${HEAD}${CELLS}
layout(location = 0) in vec2 aAt;
layout(location = 1) in vec3 aRim;    // 1 at the wall and 0 in the middle; which way is out
layout(location = 2) in vec4 aCell;   // a number of its own, green or not, lost or not, how wide
layout(location = 3) in vec4 aMid;    // its middle, and half its size
out vec2 vAt;
out vec3 vRim;
flat out vec4 vCell, vMid;
void main() { vAt = aAt; vRim = aRim; vCell = aCell; vMid = aMid; gl_Position = seen(aAt); }`;

// Every cell wears the painting of a round one. How far out a point is, from the
// middle to the wall, says how far out it is in the painting, so the painted rim
// follows the wall into all its folds.
export const FLESH_F = `${HEAD}${NOISE}
in vec2 vAt; in vec3 vRim; flat in vec4 vCell, vMid;
out vec4 o;
uniform sampler2D uPic;
uniform float uFull, uStiff, uTime, uTall;
vec4 painted(float col, vec2 q) {
  // two paintings of each kind take turns, and none sits quite like the other
  float row = step(.5, fract(vCell.x * 7.3));
  return texture(uPic, vec2((col + .5) / 4. + q.x * (147. / 1280.), (row + .5) / 2. - q.y * (147. / 640.)));
}
vec3 over(vec3 under, vec4 s) { return under * (1. - s.a) + s.rgb; }
void main() {
  float rho = min(vRim.x, 1.), water = clamp(uFull * 1.03, 0., 1.);
  vec2 d = vAt - vMid.xy;
  if (vCell.y > .5) {
    // a green cell, straight out of the painting of the skin
    vec2 q = d / (vMid.zw * 2.04), t = uTall > .5 ? vec2(q.x, -q.y) : vec2(q.y, -q.x);
    float row = step(.5, fract(vCell.x * 7.3));
    vec3 c = texture(uPic, vec2((3.5 + t.x) / 4., (row + .5 + t.y) / 2.)).rgb;
    c *= .95 + .12 * vCell.x;
    c = mix(c, vec3(dot(c, vec3(.3, .59, .11))) * vec3(1.02, .92, .62), .30 * uStiff * (1. - water));
    o = vec4(c, 0.);
    return;
  }
  float a = atan(d.y, d.x) + (fract(vCell.x * 13.7) - .5) * .7;
  vec2 q = vec2(cos(a), sin(a)) * rho;
  // light runs together under moving water, and wanders
  vec2 drift = vec2(noise(q * 2.2 + vec2(uTime * .13, vCell.x * 40.)), noise(q * 2.2 + vec2(vCell.x * 17., uTime * .11))) - .5;
  vec2 deep = q + drift * .10 * (1. - rho * rho);
  vec3 under = mix(vec3(.74, .86, .70), vec3(.40, .60, .40), rho * rho);
  vec4 full = painted(0., deep), slack = painted(1., deep), dead = painted(2., q);
  vec3 wet = over(under, full) * mix(vec3(1), vec3(.93, 1., .95), rho);
  float web = pow(1. - clamp((abs(noise(q * 3.4 + vec2(uTime * .17, vCell.x * 9.)) - .5) + abs(noise(q * 5.6 - vec2(uTime * .12, uTime * .15) + vCell.x * 31.) - .5)) * 1.8, 0., 1.), 4.);
  wet += web * vec3(1., 1., .90) * .20 * (1. - rho * rho);
  vec3 loose = over(vec3(.66, .68, .42), slack);
  // the paintings change places cell by cell, while the colour slowly dulls in all of them
  float turn = smoothstep(.62, .22, water + (vCell.x - .5) * .16);
  vec3 c = mix(mix(wet, wet * vec3(.93, .95, .78), 1. - water), loose, turn);
  c = mix(c, over(vec3(.40, .30, .18), dead), smoothstep(.12, .75, vCell.z));
  c = mix(c, c * vec3(.90, .80, .58), uStiff * (1. - water) * .6 * (1. - vCell.z));
  // a soft shade where the cell curves down to its wall
  c *= mix(1., .80, smoothstep(.80, 1., rho));
  // the light of the opening falls in from the upper left
  c *= mix(1.13, .90, smoothstep(-.9, .9, vMid.x * .55 - vMid.y));
  o = vec4(c * (.96 + .09 * vCell.x), 0.);
}`;

export const WALL_V = `${HEAD}${CELLS}
layout(location = 0) in vec2 aAt;
layout(location = 1) in vec4 aAcross; // across and along, and which way across is
layout(location = 2) in vec2 aKind;   // torn or not, green or not
out vec4 vAcross;
out vec2 vKind, vAt;
void main() { vAcross = aAcross; vKind = aKind; vAt = aAt; gl_Position = seen(aAt); }`;
const WALL = `
uniform float uStiff, uFull;
vec4 wall(vec2 n, float d, float green, vec2 at) {
  // a thin, bright cord, lit from the upper left
  float a = smoothstep(1.5, .95, d), lit = dot(n, vec2(-.655, .755));
  // a pale core between two darker lines, as walls look in the painting of the skin
  vec3 soft = mix(vec3(.46, .60, .35), vec3(.92, .965, .80), smoothstep(1.35, .35, d) * (.72 + .28 * lit));
  soft = mix(soft, soft * vec3(1.02, .98, .78), .8 * (1. - uFull));
  vec3 hard = mix(vec3(.38, .27, .15), vec3(.86, .72, .48), clamp(.42 + lit * .55 - d * .14, 0., 1.)) * (.86 + .28 * noise(at * 130.));
  vec3 leaf = mix(vec3(.30, .52, .20), vec3(.84, .95, .60), clamp(.52 + lit * .5, 0., 1.));
  return vec4(mix(mix(soft, hard, uStiff * (1. - green)), leaf, green * .85), a);
}
`;
export const WALL_F = `${HEAD}${NOISE}${WALL}
in vec4 vAcross; in vec2 vKind, vAt;
out vec4 o;
void main() {
  // torn walls gape in the middle, with ragged ends
  float gap = vKind.x * .26, ragged = (noise(vAt * 210.) - .5) * .11;
  if (vKind.x > .01 && abs(vAcross.y - .5 + ragged) < gap) discard;
  vec4 w = wall(vAcross.zw * sign(vAcross.x) * min(abs(vAcross.x), 1.), abs(vAcross.x), vKind.y, vAt);
  o = vec4(w.rgb * w.a, w.a);
}`;
// where walls meet
export const KNOT_V = `${HEAD}${CELLS}
layout(location = 0) in vec4 aKnot;   // place, half as wide, green or not
uniform float uHigh;
out float vGreen;
out vec2 vAt;
void main() { vGreen = aKnot.w; vAt = aKnot.xy; gl_Position = seen(aKnot.xy); gl_PointSize = aKnot.z * 2. * uCam.z * uHigh * 1.5; }`;
export const KNOT_F = `${HEAD}${NOISE}${WALL}
in float vGreen; in vec2 vAt;
out vec4 o;
void main() {
  vec2 q = (gl_PointCoord - .5) * vec2(2, -2);
  float d = length(q) * 1.5;
  if (d > 1.5) discard;
  vec4 w = wall(q, d, vGreen * .6, vAt + q * .01);
  o = vec4(w.rgb * w.a, w.a);
}`;

// Round things that catch the light: the green grains along the walls, water on
// its way, beads of acid, sparks. Which one says the kind.
const ORB = `
vec4 orb(float kind, vec2 q, float seed, float dark) {
  float r = length(q);
  vec3 n = vec3(q, sqrt(max(0., 1. - r * r)));
  float lit = max(dot(n, vec3(-.50, .58, .643)), 0.), hot = pow(max(dot(reflect(-vec3(-.50, .58, .643), n), vec3(0, 0, 1)), 0.), 26.), a = smoothstep(1., .84, r);
  vec3 c;
  if (kind < .5) {
    // water in the air: bright at night, blue against a pale sky
    c = mix(mix(vec3(.16, .47, .70), vec3(.62, .86, .97), pow(n.z, 1.5)), mix(vec3(.44, .72, .95), vec3(.96, .99, 1.), n.z), dark);
    a = smoothstep(1., .35, r) * .92;
  } else if (kind < 1.5) {
    // carbon dioxide: three small balls in a row are what it looks like
    float t = seed * 6.28, s = 1e9;
    vec2 e = vec2(cos(t), sin(t));
    for (int i = -1; i < 2; i++) s = min(s, length(q - e * float(i) * .60) / (i == 0 ? .42 : .38));
    c = mix(mix(vec3(.52, .23, .15), vec3(.98, .62, .38), smoothstep(1., .1, s)), mix(vec3(.80, .45, .28), vec3(1., .86, .66), smoothstep(1., .1, s)), dark);
    a = smoothstep(1., .72, s);
  } else if (kind < 2.5) {
    // stored as acid
    c = mix(vec3(.58, .55, .06), vec3(.985, .93, .36), .25 + .75 * lit) + hot * .7 + vec3(.95, 1., .45) * smoothstep(.35, 1., r) * max(dot(q, vec2(.6, -.7)), 0.) * .35;
    c = mix(c, c * vec3(1.05, .96, .80), seed * .5);
  } else if (kind < 3.5) {
    c = mix(vec3(1., .74, .22), vec3(1., .98, .80), smoothstep(.8, 0., r));
    a = smoothstep(1., 0., r);
  } else {
    // a green grain
    c = mix(vec3(.13, .36, .09), vec3(.52, .78, .22), .2 + .8 * lit) + hot * .35;
  }
  return vec4(c, a);
}
`;
export const ORB_V = `${HEAD}
layout(location = 0) in vec4 aAt;     // place, size, kind
layout(location = 1) in vec2 aMore;   // how clear, a number of its own
uniform vec3 uCam, uMap;              // the painting's pixels on the stage: middle, upper edge, size
uniform float uAspect, uHigh;
out float vA, vSeed;
flat out float vKind;
void main() {
  vec2 p = vec2((aAt.x - uMap.x) * uMap.z, uMap.y - aAt.y * uMap.z);
  vA = aMore.x; vSeed = aMore.y; vKind = aAt.w;
  gl_Position = vec4((p - uCam.xy) * uCam.z * vec2(2. / uAspect, 2.), 0, 1);
  gl_PointSize = max(1.5, aAt.z * abs(uMap.z) * uCam.z * uHigh);
}`;
export const ORB_F = `${HEAD}${ORB}
in float vA, vSeed; flat in float vKind;
out vec4 o;
uniform float uDark, uLight;
void main() {
  vec4 c = orb(vKind, (gl_PointCoord - .5) * vec2(2, -2), vSeed, uDark);
  float a = c.a * vA;
  if (a < .01) discard;
  o = vec4(c.rgb * (vKind > 1.5 ? uLight : 1.) * a, a);
}`;

// ---------------------------------------------------------------- the pore

export const AIR = `${HEAD}${NOISE}${GRADE}${SKY}
in vec2 vUv; out vec4 o;
uniform vec3 uCam;
void main() {
  vec2 p = (vUv - .5) * vec2(uAspect, 1.);
  p = p / (1. + .10 * log(uCam.z)) + uCam.xy * .06;
  vec3 c = sky(p);
  // so close to the skin the air is a haze of light by day, and clear and deep by night
  float low = smoothstep(.34, .06, p.y);
  c = mix(c, mix(vec3(.985, .90, .74), c, .35), low * uDay * .8 * (1. - uRain));
  // hot air rises off the wax in threads
  float heat = fbm(vec2(p.x * 9., p.y * 3. - uTime * .55)) * fbm(vec2(p.x * 5. + 7., p.y * 2. - uTime * .3));
  c += vec3(1., .90, .70) * smoothstep(.20, .42, heat) * low * uDay * .16 * (1. - uRain);
  // and at night a cool damp breath lies on it
  float mist = fbm(vec2(p.x * 2.4 + uTime * .035, p.y * 6.)) * smoothstep(.30, .08, p.y);
  c += vec3(.42, .54, .70) * mist * (1. - uDay) * .28;
  o = vec4(c, 0.);
}`;

export const SKIN = `${HEAD}${NOISE}
in vec2 vUv; out vec4 o;
uniform sampler2D uPic;
uniform vec3 uCam, uMap;
uniform float uAspect, uDay, uDusk, uRain, uTime, uFull;
void main() {
  vec2 p = (vUv - .5) * vec2(uAspect, 1.) / uCam.z + uCam.xy, at = vec2(p.x / uMap.z + uMap.x, (uMap.y - p.y) / uMap.z);
  if (at.y < 0.) discard;
  vec4 s = texture(uPic, vec2(at.x / 1536., min(at.y, 598.) / 600.));
  // the air goes on into the chamber: no edge between them
  float mouth = smoothstep(62., 46., abs(at.x - 897.));
  float a = s.a * mix(1., smoothstep(126., 232., at.y), mouth * step(at.y, 240.) * step(112., at.y));
  if (a < .004) discard;
  vec3 c = s.rgb / max(s.a, .01);
  float l = dot(c, vec3(.3, .59, .11));
  // by day the sun stands in the wax; by night moonlight comes through it
  vec3 noon = c * vec3(1.05, 1.01, .92) + vec3(1., .82, .45) * .10 * smoothstep(120., 30., at.y);
  vec3 night = mix(vec3(l), c, .60) * vec3(.42, .54, .78) + vec3(.40, .52, .72) * .10 * smoothstep(110., 40., at.y);
  c = mix(night, noon, uDay);
  c = mix(c, c * vec3(1.06, .84, .70), uDusk * .5);
  // the sky lights the way down into the chamber
  c += mix(vec3(.10, .16, .26), vec3(.55, .46, .28), uDay) * .32 * exp(-pow((at.x - 897. - (at.y - 130.) * .25) / 46., 2.)) * smoothstep(400., 150., at.y) * step(at.y, 345.) * step(130., at.y);
  c = mix(c, c * vec3(1.02, .97, .82) + .02, (1. - uFull) * .5);
  o = vec4(c * a, a);
}`;
