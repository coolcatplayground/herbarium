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
