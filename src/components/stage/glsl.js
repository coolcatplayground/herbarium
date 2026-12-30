// Drawing rules that every stage shares: noise, a triangle over the whole picture,
// and the last pass, which looks at one or two finished scenes through a lens.

export const HEAD = `#version 300 es
precision highp float;
precision highp int;
precision highp sampler2D;
`;

export const NOISE = `
float hash(vec2 p) { vec3 q = fract(vec3(p.xyx) * .1031); q += dot(q, q.yzx + 33.33); return fract((q.x + q.y) * q.z); }
float noise(vec2 p) {
  vec2 i = floor(p), f = fract(p);
  f = f * f * (3. - 2. * f);
  return mix(mix(hash(i), hash(i + vec2(1, 0)), f.x), mix(hash(i + vec2(0, 1)), hash(i + vec2(1, 1)), f.x), f.y);
}
float fbm(vec2 p) { float s = 0., a = .5; for (int i = 0; i < 4; i++) { s += a * noise(p); p = p * 2.03 + vec2(17.1, 9.2); a *= .5; } return s; }
`;

export const FULL = `${HEAD}
out vec2 vUv;
void main() {
  vec2 p = vec2((gl_VertexID << 1) & 2, gl_VertexID & 2);
  vUv = p;
  gl_Position = vec4(p * 2. - 1., 0, 1);
}`;

// how a finished scene is looked at: sharp, or out of focus as a whole or by distance
const LOOK = `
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
vec3 look(sampler2D t, vec2 uv, float blur, float dof) {
  vec4 s = textureLod(t, uv, 0.);
  float b = max(blur, s.a * dof) * 6.;
  vec3 c = s.rgb;
  if (b > .04) {
    float lo = floor(b);
    vec3 x = lo < 1. ? s.rgb : soft(t, uv, lo).rgb, y = soft(t, uv, lo + 1.).rgb;
    c = mix(x, y, b - lo);
  }
  // light spills a little over the edges of bright places
  vec3 glow = soft(t, uv, 5.).rgb;
  return c + glow * glow * glow * .07;
}
// a little darker towards the corners, and a breath of grain
vec3 finish(vec3 c, vec2 uv, float aspect, float time) {
  c *= 1. - .17 * smoothstep(.36, .95, length((uv - .5) * vec2(min(aspect, 1.5), 1.)));
  return c + (hash(uv * 917. + fract(time) * 61.) - .5) * .016;
}
`;

export const FINAL = `${HEAD}${NOISE}${LOOK}
in vec2 vUv; out vec4 o;
uniform sampler2D uA, uB, uLast;
uniform float uMix, uCut, uTime, uAspect;
uniform vec2 uBlur, uDof;               // for each of the two: out of focus as a whole, and by distance
void main() {
  vec3 c = uMix <= 0. ? look(uA, vUv, uBlur.x, uDof.x) : uMix >= 1. ? look(uB, vUv, uBlur.y, uDof.y) : mix(look(uA, vUv, uBlur.x, uDof.x), look(uB, vUv, uBlur.y, uDof.y), uMix);
  if (uCut > 0.) c = mix(c, texture(uLast, vUv).rgb, uCut);
  o = vec4(finish(c, vUv, uAspect, uTime), 1);
}`;

// The same with a lens in front of it. Through it one sees another picture (uB), and
// where that one clears, a third behind it (uC).
export const GLASS = `${HEAD}${NOISE}${LOOK}
in vec2 vUv; out vec4 o;
uniform sampler2D uA, uB, uC, uLast;
uniform vec3 uGlass;                    // its middle, and its radius in heights of the picture
uniform vec2 uBlur;                     // without the lens, and through it
uniform float uInto;                    // how far it has cleared
uniform float uThick;                   // 1 in the hand; 0 once one has gone through it
uniform float uRim;                     // how broad a rim of brass goes round it, where it is no lens
uniform float uDim, uCut, uTime, uAspect;
void main() {
  vec2 off = vUv - uGlass.xy, d = off * vec2(uAspect, 1.) / uGlass.z;
  float r = length(d), w = fwidth(r), seen = 1. - smoothstep(1. - w, 1. + w, r);
  vec3 c = vec3(0.);
  if (seen < 1.) c = look(uA, vUv, uBlur.x, 0.) * (1. - uDim);
  if (seen > 0.) {
    // towards its rim a lens bends what lies behind it
    vec2 uv = uGlass.xy + off * (1. - uThick * .11 * r * r * r * r);
    // it clears from the middle outwards, unevenly, as breath leaves a pane
    float edge = uInto * 1.62, clear_ = uInto >= 1. ? 1. : uInto <= 0. ? 0. : 1. - smoothstep(edge - .5, edge, r + (fbm(d * 2.4 + 7.) - .47) * .55);
    vec3 g = clear_ < 1. ? look(uB, uv, uBlur.y, 0.) : vec3(0.);
    if (clear_ > 0.) g = mix(g, look(uC, uv, 0., 0.), clear_);
    // its own shade under the rim, and the window it stands at, in the upper left
    g *= 1. - uThick * .42 * smoothstep(.74, 1.03, r);
    float arc = smoothstep(.075, 0., abs(length(d - vec2(.05, -.05)) - .86)) * smoothstep(.72, .97, dot(d / max(r, .001), vec2(-.777, .629)));
    g += uThick * vec3(1., .98, .92) * (.3 * arc + .05 * smoothstep(1.05, .1, length(d - vec2(-.5, .55))));
    if (uRim > 0.) g = mix(g, mix(vec3(.46, .32, .11), vec3(.98, .84, .5), .5 + .5 * dot(d / max(r, .001), vec2(-.6, .8))), smoothstep(1. - uRim - w, 1. - uRim + w, r));
    c = mix(c, g, seen);
  } else if (uRim > 0.) c *= 1. - .42 * (1. - smoothstep(1., 1. + uRim * 3.5, length(d + vec2(0., uRim))));
  if (uCut > 0.) c = mix(c, texture(uLast, vUv).rgb, uCut);
  o = vec4(finish(c, vUv, uAspect, uTime), 1);
}`;
