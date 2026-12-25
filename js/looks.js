// Transitions, moving backgrounds and filters, exactly as they are in the app.
// Each transition and background is a small GLSL function; film.js wraps it and lets the browser draw it.

/** What every one of them may use. */
export const HELP = `
uniform float time;
uniform float progress;
uniform float ratio;
uniform vec2 resolution;
uniform float seed;
#define PI 3.14159265359
#define TAU 6.28318530718
float rand(vec2 p) { vec3 p3 = fract(vec3(p.xyx) * 0.1031); p3 += dot(p3, p3.yzx + 33.33); return fract((p3.x + p3.y) * p3.z); }
vec2 rand2(vec2 p) { return vec2(rand(p), rand(p + 17.17)); }
float noise(vec2 p) {
  vec2 i = floor(p), f = fract(p);
  vec2 u = f * f * (3.0 - 2.0 * f);
  return mix(mix(rand(i), rand(i + vec2(1, 0)), u.x), mix(rand(i + vec2(0, 1)), rand(i + vec2(1, 1)), u.x), u.y);
}
float fbm(vec2 p) { float v = 0.0, a = 0.5; for (int i = 0; i < 5; i++) { v += a * noise(p); p = p * 2.03 + 11.7; a *= 0.5; } return v; }
float lum(vec3 c) { return dot(c, vec3(0.2126, 0.7152, 0.0722)); }
vec3 hsv(float h, float s, float v) { vec3 p = abs(fract(vec3(h) + vec3(1.0, 2.0 / 3.0, 1.0 / 3.0)) * 6.0 - 3.0); return v * mix(vec3(1.0), clamp(p - 1.0, 0.0, 1.0), s); }
mat2 rot(float a) { float c = cos(a), s = sin(a); return mat2(c, -s, s, c); }
float easeInOut(float t) { return t < 0.5 ? 4.0 * t * t * t : 1.0 - pow(-2.0 * t + 2.0, 3.0) / 2.0; }
float easeOut(float t) { return 1.0 - pow(1.0 - t, 3.0); }
float easeIn(float t) { return t * t * t; }
vec2 mirrorUV(vec2 uv) { vec2 m = mod(uv, 2.0); return mix(m, 2.0 - m, step(1.0, m)); }
bool inside(vec2 uv) { return uv.x >= 0.0 && uv.x <= 1.0 && uv.y >= 0.0 && uv.y <= 1.0; }
vec4 over(vec4 top, vec4 under) { return top + under * (1.0 - top.a); }
uniform float uLodBias;
vec4 softly(sampler2D tex, vec2 uv, float amount) {
  float lod = amount * 7.0 + uLodBias;
  if (amount <= 0.0 || lod <= 0.0) return textureLod(tex, uv, 0.0);
  vec2 h = 0.5 * exp2(lod) / vec2(textureSize(tex, 0));
  return 0.25 * (textureLod(tex, uv + h, lod) + textureLod(tex, uv - h, lod) + textureLod(tex, uv + vec2(h.x, -h.y), lod) + textureLod(tex, uv + vec2(-h.x, h.y), lod));
}
`

export const TRANSITIONS = [
  {
    id: 'dissolve', name: 'Dissolve', settings: {},
    code: `vec4 transition(vec2 uv) { return mix(getFromColor(uv), getToColor(uv), progress); }`
  },
  {
    id: 'dip', name: 'Dip to colour', settings: {tone: [0, 0, 0]},
    code: `vec4 transition(vec2 uv) {
  vec4 c = vec4(tone, 1.0);
  return progress < 0.5 ? mix(getFromColor(uv), c, smoothstep(0.0, 0.48, progress)) : mix(c, getToColor(uv), smoothstep(0.52, 1.0, progress));
}`
  },
  {
    id: 'dip-white', name: 'Dip to white', settings: {},
    code: `vec4 transition(vec2 uv) {
  float a = 1.0 - abs(progress * 2.0 - 1.0);
  vec4 c = progress < 0.5 ? getFromColor(uv) : getToColor(uv);
  return mix(c, vec4(1.0), smoothstep(0.0, 1.0, a));
}`
  },
  {
    id: 'blur-dissolve', name: 'Blur dissolve', settings: {strength: 0.55},
    code: `vec4 transition(vec2 uv) {
  float b = sin(progress * PI) * strength;
  return mix(getFromBlur(uv, b), getToBlur(uv, b), smoothstep(0.2, 0.8, progress));
}`
  },
  {
    id: 'luma-fade', name: 'Luminance fade', settings: {},
    code: `vec4 transition(vec2 uv) {
  vec4 a = getFromColor(uv), b = getToColor(uv);
  float k = smoothstep(0.0, 0.35, progress * 1.35 - lum(b.rgb) * 0.9 - 0.05);
  return mix(a, b, progress >= 0.999 ? 1.0 : k);
}`
  },
  {
    id: 'gray-fade', name: 'Fade through grey', settings: {},
    code: `vec4 transition(vec2 uv) {
  vec4 a = getFromColor(uv), b = getToColor(uv);
  vec4 ga = vec4(vec3(lum(a.rgb)), a.a), gb = vec4(vec3(lum(b.rgb)), b.a);
  return mix(mix(a, ga, smoothstep(0.0, 0.4, progress)), mix(gb, b, smoothstep(0.6, 1.0, progress)), smoothstep(0.35, 0.65, progress));
}`
  },
  {
    id: 'push-left', name: 'Push left', settings: {},
    code: `vec4 transition(vec2 uv) {
  vec2 d = vec2(1.0, 0.0);
  vec2 p = uv + d * easeInOut(progress);
  return inside(p) ? getFromColor(p) : getToColor(fract(p));
}`
  },
  {
    id: 'push-right', name: 'Push right', settings: {},
    code: `vec4 transition(vec2 uv) {
  vec2 d = vec2(-1.0, 0.0);
  vec2 p = uv + d * easeInOut(progress);
  return inside(p) ? getFromColor(p) : getToColor(fract(p));
}`
  },
  {
    id: 'push-up', name: 'Push up', settings: {},
    code: `vec4 transition(vec2 uv) {
  vec2 d = vec2(0.0, -1.0);
  vec2 p = uv + d * easeInOut(progress);
  return inside(p) ? getFromColor(p) : getToColor(fract(p));
}`
  },
  {
    id: 'push-down', name: 'Push down', settings: {},
    code: `vec4 transition(vec2 uv) {
  vec2 d = vec2(0.0, 1.0);
  vec2 p = uv + d * easeInOut(progress);
  return inside(p) ? getFromColor(p) : getToColor(fract(p));
}`
  },
  {
    id: 'cover-left', name: 'Cover left', settings: {},
    code: `vec4 transition(vec2 uv) {
  vec2 d = vec2(1.0, 0.0);
  float e = easeOut(progress);
  vec2 p = uv - d * (1.0 - e);
  vec4 under = getFromColor(uv + d * e * 0.25) * (1.0 - 0.45 * e);
  under.a = getFromColor(uv).a;
  return inside(p) ? getToColor(p) : under;
}`
  },
  {
    id: 'cover-right', name: 'Cover right', settings: {},
    code: `vec4 transition(vec2 uv) {
  vec2 d = vec2(-1.0, 0.0);
  float e = easeOut(progress);
  vec2 p = uv - d * (1.0 - e);
  vec4 under = getFromColor(uv + d * e * 0.25) * (1.0 - 0.45 * e);
  under.a = getFromColor(uv).a;
  return inside(p) ? getToColor(p) : under;
}`
  },
  {
    id: 'cover-up', name: 'Cover up', settings: {},
    code: `vec4 transition(vec2 uv) {
  vec2 d = vec2(0.0, -1.0);
  float e = easeOut(progress);
  vec2 p = uv - d * (1.0 - e);
  vec4 under = getFromColor(uv + d * e * 0.25) * (1.0 - 0.45 * e);
  under.a = getFromColor(uv).a;
  return inside(p) ? getToColor(p) : under;
}`
  },
  {
    id: 'cover-down', name: 'Cover down', settings: {},
    code: `vec4 transition(vec2 uv) {
  vec2 d = vec2(0.0, 1.0);
  float e = easeOut(progress);
  vec2 p = uv - d * (1.0 - e);
  vec4 under = getFromColor(uv + d * e * 0.25) * (1.0 - 0.45 * e);
  under.a = getFromColor(uv).a;
  return inside(p) ? getToColor(p) : under;
}`
  },
  {
    id: 'whip-left', name: 'Whip left', settings: {blur: 0.75},
    code: `vec4 transition(vec2 uv) {
  vec2 d = vec2(1.0, 0.0);
  float e = easeInOut(progress);
  float speed = sin(progress * PI) * blur * 0.32;
  vec4 sum = vec4(0.0);
  for (int i = 0; i < 18; i++) {
    vec2 p = uv + d * (e + (float(i) / 17.0 - 0.5) * speed);
    sum += p.x >= 0.0 && p.x <= 1.0 && p.y >= 0.0 && p.y <= 1.0 ? getFromColor(p) : getToColor(mirrorUV(p - d));
  }
  return sum / 18.0;
}`
  },
  {
    id: 'whip-right', name: 'Whip right', settings: {blur: 0.75},
    code: `vec4 transition(vec2 uv) {
  vec2 d = vec2(-1.0, 0.0);
  float e = easeInOut(progress);
  float speed = sin(progress * PI) * blur * 0.32;
  vec4 sum = vec4(0.0);
  for (int i = 0; i < 18; i++) {
    vec2 p = uv + d * (e + (float(i) / 17.0 - 0.5) * speed);
    sum += p.x >= 0.0 && p.x <= 1.0 && p.y >= 0.0 && p.y <= 1.0 ? getFromColor(p) : getToColor(mirrorUV(p - d));
  }
  return sum / 18.0;
}`
  },
  {
    id: 'whip-up', name: 'Whip up', settings: {blur: 0.75},
    code: `vec4 transition(vec2 uv) {
  vec2 d = vec2(0.0, -1.0);
  float e = easeInOut(progress);
  float speed = sin(progress * PI) * blur * 0.32;
  vec4 sum = vec4(0.0);
  for (int i = 0; i < 18; i++) {
    vec2 p = uv + d * (e + (float(i) / 17.0 - 0.5) * speed);
    sum += p.x >= 0.0 && p.x <= 1.0 && p.y >= 0.0 && p.y <= 1.0 ? getFromColor(p) : getToColor(mirrorUV(p - d));
  }
  return sum / 18.0;
}`
  },
  {
    id: 'whip-down', name: 'Whip down', settings: {blur: 0.75},
    code: `vec4 transition(vec2 uv) {
  vec2 d = vec2(0.0, 1.0);
  float e = easeInOut(progress);
  float speed = sin(progress * PI) * blur * 0.32;
  vec4 sum = vec4(0.0);
  for (int i = 0; i < 18; i++) {
    vec2 p = uv + d * (e + (float(i) / 17.0 - 0.5) * speed);
    sum += p.x >= 0.0 && p.x <= 1.0 && p.y >= 0.0 && p.y <= 1.0 ? getFromColor(p) : getToColor(mirrorUV(p - d));
  }
  return sum / 18.0;
}`
  },
  {
    id: 'split-h', name: 'Split apart', settings: {},
    code: `vec4 transition(vec2 uv) {
  float e = easeInOut(progress) * 0.5;
  float side = uv.x < 0.5 ? 1.0 : -1.0;
  vec2 p = uv + vec2(side * e, 0.0);
  bool on = uv.x < 0.5 ? p.x < 0.5 : p.x > 0.5;
  return on ? getFromColor(p) : getToColor(uv);
}`
  },
  {
    id: 'split-v', name: 'Split open', settings: {},
    code: `vec4 transition(vec2 uv) {
  float e = easeInOut(progress) * 0.5;
  float side = uv.y < 0.5 ? 1.0 : -1.0;
  vec2 p = uv + vec2(0.0, side * e);
  bool on = uv.y < 0.5 ? p.y < 0.5 : p.y > 0.5;
  return on ? getFromColor(p) : getToColor(uv);
}`
  },
  {
    id: 'strips', name: 'Strips', settings: {count: 6},
    code: `vec4 transition(vec2 uv) {
  float n = floor(count);
  float i = floor(uv.x * n);
  float e = easeInOut(clamp(progress * 1.6 - i / n * 0.6, 0.0, 1.0));
  float d = mod(i, 2.0) < 1.0 ? 1.0 : -1.0;
  vec2 p = uv + vec2(0.0, d * e);
  return p.y >= 0.0 && p.y <= 1.0 ? getFromColor(p) : getToColor(vec2(p.x, fract(p.y)));
}`
  },
  {
    id: 'zoom-in', name: 'Zoom in', settings: {blur: 0.7},
    code: `vec4 zoomed(vec2 uv, float s, bool from) { vec2 p = (uv - 0.5) / s + 0.5; return from ? getFromColor(mirrorUV(p)) : getToColor(mirrorUV(p)); }
vec4 transition(vec2 uv) {
  float e = easeInOut(progress);
  vec4 a = vec4(0.0), b = vec4(0.0);
  float spread = sin(progress * PI) * blur * 0.35;
  for (int i = 0; i < 14; i++) {
    float k = float(i) / 13.0 * spread;
    a += zoomed(uv, 1.0 + e * 1.6 + k, true);
    b += zoomed(uv, 0.45 + e * 0.55 + k * 0.5, false);
  }
  return mix(a, b, smoothstep(0.38, 0.62, progress)) / 14.0;
}`
  },
  {
    id: 'zoom-out', name: 'Zoom out', settings: {blur: 0.7},
    code: `vec4 zoomed(vec2 uv, float s, bool from) { vec2 p = (uv - 0.5) / s + 0.5; return from ? getFromColor(mirrorUV(p)) : getToColor(mirrorUV(p)); }
vec4 transition(vec2 uv) {
  float e = easeInOut(progress);
  vec4 a = vec4(0.0), b = vec4(0.0);
  float spread = sin(progress * PI) * blur * 0.35;
  for (int i = 0; i < 14; i++) {
    float k = float(i) / 13.0 * spread;
    a += zoomed(uv, 1.0 - e * 0.55 + k * 0.4, true);
    b += zoomed(uv, 2.6 - e * 1.6 + k, false);
  }
  return mix(a, b, smoothstep(0.38, 0.62, progress)) / 14.0;
}`
  },
  {
    id: 'zoom-through', name: 'Fly through', settings: {},
    code: `vec4 transition(vec2 uv) {
  float e = easeIn(progress);
  vec2 p = (uv - 0.5) / (1.0 + e * 7.0) + 0.5;
  vec2 q = (uv - 0.5) / (0.82 + 0.18 * easeOut(progress)) + 0.5;
  vec4 b = inside(q) ? getToColor(q) : getToColor(mirrorUV(q)) * 0.6;
  return mix(b, getFromColor(p), 1.0 - smoothstep(0.35, 0.85, progress));
}`
  },
  {
    id: 'spin-zoom', name: 'Spin zoom', settings: {turns: 0.5},
    code: `vec4 grab(vec2 uv, float s, float a, bool from) {
  vec2 p = (uv - 0.5) * vec2(ratio, 1.0);
  p = rot(a) * p / s;
  p = mirrorUV(p / vec2(ratio, 1.0) + 0.5);
  return from ? getFromColor(p) : getToColor(p);
}
vec4 transition(vec2 uv) {
  float e = easeInOut(progress);
  float spread = sin(progress * PI) * 0.35;
  vec4 a = vec4(0.0), b = vec4(0.0);
  for (int i = 0; i < 16; i++) {
    float k = (float(i) / 15.0 - 0.5) * spread;
    a += grab(uv, 1.0 + e * 1.4, e * PI * turns + k, true);
    b += grab(uv, 2.4 - e * 1.4, (e - 1.0) * PI * turns + k, false);
  }
  return mix(a, b, smoothstep(0.42, 0.58, progress)) / 16.0;
}`
  },
  {
    id: 'spin', name: 'Spin', settings: {},
    code: `vec4 transition(vec2 uv) {
  float e = easeInOut(progress);
  vec4 sum = vec4(0.0);
  float spread = sin(progress * PI) * 0.5;
  for (int i = 0; i < 16; i++) {
    float a = e * PI + (float(i) / 15.0 - 0.5) * spread;
    vec2 p = rot(a) * ((uv - 0.5) * vec2(ratio, 1.0)) / vec2(ratio, 1.0) + 0.5;
    vec2 q = rot(a - PI) * ((uv - 0.5) * vec2(ratio, 1.0)) / vec2(ratio, 1.0) + 0.5;
    sum += progress < 0.5 ? getFromColor(mirrorUV(p)) : getToColor(mirrorUV(q));
  }
  return sum / 16.0;
}`
  },
  {
    id: 'bounce-in', name: 'Bounce in', settings: {},
    code: `vec4 transition(vec2 uv) {
  float p1 = progress;
  float s = p1 <= 0.0 ? 0.0 : 1.0 - pow(2.0, -9.0 * p1) * cos(p1 * 13.0);
  vec2 p = (uv - 0.5) / max(0.001, s) + 0.5;
  vec4 a = getFromBlur(uv, p1 * 0.5) * vec4(vec3(1.0 - p1 * 0.5), 1.0);
  return inside(p) ? getToColor(p) : a;
}`
  },
  {
    id: 'mosaic-zoom', name: 'Pixel zoom', settings: {},
    code: `vec4 transition(vec2 uv) {
  float k = sin(progress * PI);
  float n = mix(220.0, 14.0, k);
  vec2 g = vec2(n, n / ratio);
  vec2 p = (floor(uv * g) + 0.5) / g;
  p = mix(uv, p, step(0.02, k));
  p = (p - 0.5) / (1.0 + k * 0.35) + 0.5;
  return progress < 0.5 ? getFromColor(p) : getToColor(p);
}`
  },
  {
    id: 'wipe-left', name: 'Wipe left', settings: {softness: 0.12},
    code: `vec4 transition(vec2 uv) {
  vec2 d = vec2(1.0, 0.0);
  float along = dot(uv - 0.5, d) + 0.5;
  float s = max(0.002, softness * 0.5);
  float k = smoothstep(-s, s, along - (1.0 - easeInOut(progress)) * (1.0 + 2.0 * s) + s);
  return mix(getFromColor(uv), getToColor(uv), k);
}`
  },
  {
    id: 'wipe-right', name: 'Wipe right', settings: {softness: 0.12},
    code: `vec4 transition(vec2 uv) {
  vec2 d = vec2(-1.0, 0.0);
  float along = dot(uv - 0.5, d) + 0.5;
  float s = max(0.002, softness * 0.5);
  float k = smoothstep(-s, s, along - (1.0 - easeInOut(progress)) * (1.0 + 2.0 * s) + s);
  return mix(getFromColor(uv), getToColor(uv), k);
}`
  },
  {
    id: 'wipe-up', name: 'Wipe up', settings: {softness: 0.12},
    code: `vec4 transition(vec2 uv) {
  vec2 d = vec2(0.0, -1.0);
  float along = dot(uv - 0.5, d) + 0.5;
  float s = max(0.002, softness * 0.5);
  float k = smoothstep(-s, s, along - (1.0 - easeInOut(progress)) * (1.0 + 2.0 * s) + s);
  return mix(getFromColor(uv), getToColor(uv), k);
}`
  },
  {
    id: 'wipe-down', name: 'Wipe down', settings: {softness: 0.12},
    code: `vec4 transition(vec2 uv) {
  vec2 d = vec2(0.0, 1.0);
  float along = dot(uv - 0.5, d) + 0.5;
  float s = max(0.002, softness * 0.5);
  float k = smoothstep(-s, s, along - (1.0 - easeInOut(progress)) * (1.0 + 2.0 * s) + s);
  return mix(getFromColor(uv), getToColor(uv), k);
}`
  },
  {
    id: 'wipe-diagonal', name: 'Diagonal wipe', settings: {softness: 0.06},
    code: `vec4 transition(vec2 uv) {
  float along = (uv.x + 1.0 - uv.y) * 0.5;
  float s = max(0.002, softness * 0.5);
  float k = 1.0 - smoothstep(-s, s, along - easeInOut(progress) * (1.0 + 2.0 * s) + s);
  return mix(getFromColor(uv), getToColor(uv), k);
}`
  },
  {
    id: 'circle-open', name: 'Circle open', settings: {softness: 0.02},
    code: `vec4 transition(vec2 uv) {
  vec2 p = (uv - 0.5) * vec2(ratio, 1.0);
  float r = easeInOut(progress) * (length(vec2(ratio, 1.0)) * 0.5 + softness);
  float s = max(0.003, softness);
  return mix(getToColor(uv), getFromColor(uv), smoothstep(r - s, r, length(p)));
}`
  },
  {
    id: 'circle-close', name: 'Circle close', settings: {softness: 0.02},
    code: `vec4 transition(vec2 uv) {
  vec2 p = (uv - 0.5) * vec2(ratio, 1.0);
  float r = (1.0 - easeInOut(progress)) * (length(vec2(ratio, 1.0)) * 0.5 + softness);
  float s = max(0.003, softness);
  return mix(getFromColor(uv), getToColor(uv), smoothstep(r - s, r, length(p)));
}`
  },
  {
    id: 'shutter', name: 'Shutter', settings: {},
    code: `vec4 transition(vec2 uv) {
  float open = progress < 0.5 ? 1.0 - smoothstep(0.0, 0.47, progress) : smoothstep(0.53, 1.0, progress);
  vec4 c = progress < 0.5 ? getFromColor(uv) : getToColor(uv);
  float reach = length(vec2(ratio, 1.0)) * 0.5 + 0.01;
  vec2 p = rot((1.0 - open) * 1.3) * ((uv - 0.5) * vec2(ratio, 1.0));
  // How far the point lies under each of seven blades. Every blade rests on the next one.
  float d[7];
  for (int i = 0; i < 7; i++) {
    float a = float(i) * 2.0 * PI / 7.0;
    d[i] = dot(p, vec2(cos(a), sin(a))) - open * reach;
  }
  float depth = -1.0, before = -1.0;
  for (int i = 0; i < 7; i++) {
    float last = d[(i + 6) % 7];
    if (d[i] > 0.0 && last <= 0.0) { depth = d[i]; before = last; }
  }
  if (depth < 0.0) return c;
  float shade = 0.07 + 0.10 * exp(-depth * 5.0);
  shade *= 1.0 - 0.55 * smoothstep(-0.12, 0.0, before);
  shade += 0.30 * (1.0 - smoothstep(0.0, 0.007, depth));
  return mix(c, vec4(vec3(shade), 1.0) * c.a, smoothstep(0.0, 0.003, depth));
}`
  },
  {
    id: 'diamond', name: 'Diamond', settings: {},
    code: `vec4 transition(vec2 uv) {
  vec2 p = abs((uv - 0.5) * vec2(ratio, 1.0));
  float r = easeInOut(progress) * (ratio + 1.0) * 0.5 + 0.004;
  return mix(getToColor(uv), getFromColor(uv), smoothstep(r - 0.004, r, p.x + p.y));
}`
  },
  {
    id: 'heart', name: 'Heart', settings: {},
    code: `vec4 transition(vec2 uv) {
  vec2 p = (uv - vec2(0.5, 0.49)) * vec2(ratio, 1.0) / max(0.0001, pow(progress, 1.9) * 5.8);
  float a = p.x * p.x + p.y * p.y - 0.09;
  float h = a * a * a - p.x * p.x * p.y * p.y * p.y;
  return mix(getToColor(uv), getFromColor(uv), smoothstep(0.0, 0.00002, h));
}`
  },
  {
    id: 'star', name: 'Star', settings: {},
    code: `float star5(vec2 p, float r) {
  const vec2 k1 = vec2(0.809017, -0.587785), k2 = vec2(-0.809017, -0.587785);
  p.x = abs(p.x);
  p -= 2.0 * max(dot(k1, p), 0.0) * k1;
  p -= 2.0 * max(dot(k2, p), 0.0) * k2;
  p.x = abs(p.x);
  p.y -= r;
  vec2 ba = 0.45 * vec2(0.587785, 0.809017) - vec2(0.0, 1.0);
  float h = clamp(dot(p, ba) / dot(ba, ba), 0.0, r);
  return length(p - ba * h) * sign(p.y * ba.x - p.x * ba.y);
}
vec4 transition(vec2 uv) {
  vec2 p = rot(progress * 0.9) * ((uv - 0.5) * vec2(ratio, 1.0));
  float size = pow(progress, 1.8) * (length(vec2(ratio, 1.0)) * 0.5 / 0.45 + 0.03);
  return mix(getToColor(uv), getFromColor(uv), smoothstep(-0.003, 0.003, star5(p, size)));
}`
  },
  {
    id: 'clock', name: 'Clock', settings: {},
    code: `vec4 transition(vec2 uv) {
  vec2 p = (uv - 0.5) * vec2(ratio, 1.0);
  float a = fract(atan(p.x, p.y) / TAU + 1.0);
  return mix(getToColor(uv), getFromColor(uv), smoothstep(-0.003, 0.003, a - progress * 1.006));
}`
  },
  {
    id: 'blinds', name: 'Blinds', settings: {count: 10, tilt: 0.4},
    code: `vec4 transition(vec2 uv) {
  float n = floor(count);
  float k = fract((uv.x * 0.94 + (1.0 - uv.y) * tilt * 0.3) * n);
  return mix(getFromColor(uv), getToColor(uv), smoothstep(-0.02, 0.02, easeInOut(progress) * 1.04 - k));
}`
  },
  {
    id: 'checker', name: 'Checkerboard', settings: {count: 6},
    code: `vec4 transition(vec2 uv) {
  vec2 g = vec2(floor(count * ratio), floor(count));
  vec2 c = floor(uv * g);
  float delay = mod(c.x + c.y, 2.0) * 0.4 + c.x / g.x * 0.3;
  float e = smoothstep(delay, delay + 0.3, progress);
  vec2 f = abs(fract(uv * g) - 0.5) * 2.0;
  return max(f.x, f.y) <= e * 1.001 && e > 0.0 ? getToColor(uv) : getFromColor(uv);
}`
  },
  {
    id: 'hexagons', name: 'Hexagons', settings: {count: 7},
    code: `vec4 transition(vec2 uv) {
  vec2 p = uv * vec2(ratio, 1.0) * count;
  vec2 s = vec2(1.0, 1.7320508);
  vec2 a = mod(p, s) - s * 0.5, b = mod(p - s * 0.5, s) - s * 0.5;
  vec2 g = dot(a, a) < dot(b, b) ? a : b;
  vec2 id = p - g;
  vec2 q = abs(g);
  float d = max(q.x, dot(q, normalize(s)));
  float delay = length(id / count - vec2(ratio, 1.0) * 0.5) * 0.45;
  float e = clamp((progress - delay) / 0.45, 0.0, 1.0);
  return mix(getFromColor(uv), getToColor(uv), progress >= 0.999 ? 1.0 : smoothstep(0.0, 0.03, e * 0.56 - d));
}`
  },
  {
    id: 'zigzag', name: 'Zigzag', settings: {},
    code: `vec4 transition(vec2 uv) {
  float z = abs(fract(uv.y * 6.0) - 0.5) * 0.16;
  float x = uv.x + z;
  return mix(getToColor(uv), getFromColor(uv), smoothstep(-0.003, 0.003, x - easeInOut(progress) * 1.09));
}`
  },
  {
    id: 'dots', name: 'Halftone dots', settings: {count: 14},
    code: `vec4 transition(vec2 uv) {
  vec2 g = vec2(count * ratio, count);
  vec2 f = fract(uv * g) - 0.5;
  float delay = (floor(uv.x * g.x) / g.x) * 0.5;
  float e = clamp((progress - delay) / 0.5, 0.0, 1.0);
  return mix(getFromColor(uv), getToColor(uv), smoothstep(0.0, 0.05, e * 0.8 - length(f)));
}`
  },
  {
    id: 'flash', name: 'Flash', settings: {tone: [1, 1, 1]},
    code: `vec4 transition(vec2 uv) {
  float k = pow(1.0 - abs(progress * 2.0 - 1.0), 2.0);
  vec4 c = progress < 0.5 ? getFromBlur(uv, k * 0.25) : getToBlur(uv, k * 0.25);
  vec3 lit = c.rgb * (1.0 + k * 5.0) + k * k * tone;
  return vec4(lit, max(c.a, k));
}`
  },
  {
    id: 'light-leak', name: 'Light leak', settings: {tone: [1, 0.3529, 0.1216]},
    code: `vec4 transition(vec2 uv) {
  vec4 c = mix(getFromColor(uv), getToColor(uv), smoothstep(0.3, 0.7, progress));
  float x = uv.x * 0.9 + fbm(uv * vec2(1.4, 2.6) + progress) * 0.55;
  float band = exp(-pow((x - progress * 1.7 + 0.1) * 2.4, 2.0));
  float core = exp(-pow((x - progress * 1.7 + 0.1) * 6.5, 2.0));
  vec3 warm = tone * band * 1.25 + vec3(1.0, 0.82, 0.5) * core * 0.9;
  float env = sin(progress * PI);
  return vec4(1.0 - (1.0 - c.rgb) * (1.0 - clamp(warm * env, 0.0, 1.0)), c.a);
}`
  },
  {
    id: 'film-burn', name: 'Film burn', settings: {},
    code: `vec4 transition(vec2 uv) {
  float n = fbm(uv * vec2(3.0 * ratio, 3.0) + vec2(0.0, progress * 0.6));
  float k = progress * 1.55 - 0.25;
  float edge = k - n * 0.85 - (1.0 - uv.x) * 0.15;
  vec4 a = getFromColor(uv), b = getToColor(uv);
  float hot = smoothstep(-0.16, 0.0, edge) * (1.0 - smoothstep(0.0, 0.2, edge));
  vec4 c = mix(a, b, smoothstep(-0.01, 0.05, edge));
  c.rgb += vec3(1.0, 0.42, 0.08) * hot * 1.6 + vec3(1.0, 0.9, 0.6) * pow(hot, 4.0);
  return c;
}`
  },
  {
    id: 'glow-dissolve', name: 'Glow dissolve', settings: {},
    code: `vec4 transition(vec2 uv) {
  float k = sin(progress * PI);
  vec4 a = getFromColor(uv), b = getToColor(uv);
  vec4 c = mix(a, b, smoothstep(0.25, 0.75, progress));
  vec3 g = mix(getFromBlur(uv, 0.62).rgb, getToBlur(uv, 0.62).rgb, progress);
  c.rgb = 1.0 - (1.0 - c.rgb) * (1.0 - g * k * 0.95);
  return c;
}`
  },
  {
    id: 'prism', name: 'Prism', settings: {},
    code: `vec4 transition(vec2 uv) {
  float k = sin(progress * PI) * 0.09;
  vec2 d = (uv - 0.5);
  float m = smoothstep(0.35, 0.65, progress);
  vec4 r = mix(getFromColor(uv + d * k * 2.0), getToColor(uv + d * k * 2.0), m);
  vec4 g = mix(getFromColor(uv), getToColor(uv), m);
  vec4 b = mix(getFromColor(uv - d * k * 2.0), getToColor(uv - d * k * 2.0), m);
  return vec4(r.r, g.g, b.b, g.a);
}`
  },
  {
    id: 'glitch', name: 'Glitch', settings: {},
    code: `vec4 pickAt(vec2 uv) { return progress + (rand(vec2(floor(uv.y * 16.0), floor(progress * 14.0))) - 0.5) * 0.45 * sin(progress * PI) < 0.5 ? getFromColor(uv) : getToColor(uv); }
vec4 transition(vec2 uv) {
  float k = sin(progress * PI);
  float tick = floor(progress * 18.0);
  float row = floor(uv.y * mix(6.0, 34.0, rand(vec2(tick, 3.0))));
  float jump = (rand(vec2(row, tick)) - 0.5) * step(0.62, rand(vec2(row * 1.7, tick + 9.0))) * 0.34 * k;
  vec2 p = vec2(fract(uv.x + jump + 1.0), uv.y);
  float s = 0.022 * k * (0.4 + rand(vec2(tick, 1.0)));
  vec4 g = pickAt(p);
  return vec4(pickAt(p + vec2(s, 0.0)).r, g.g, pickAt(p - vec2(s, 0.0)).b, g.a);
}`
  },
  {
    id: 'rgb-slide', name: 'RGB slide', settings: {},
    code: `vec4 transition(vec2 uv) {
  vec4 outc = vec4(0.0);
  for (int i = 0; i < 3; i++) {
    float e = easeInOut(clamp(progress * 1.3 - float(i) * 0.12, 0.0, 1.0));
    vec2 p = uv + vec2(e, 0.0);
    vec4 c = p.x <= 1.0 ? getFromColor(p) : getToColor(vec2(p.x - 1.0, p.y));
    if (i == 0) outc.r = c.r; else if (i == 1) { outc.g = c.g; outc.a = c.a; } else outc.b = c.b;
  }
  return outc;
}`
  },
  {
    id: 'pixelate', name: 'Pixelate', settings: {},
    code: `vec4 transition(vec2 uv) {
  float k = 1.0 - abs(progress * 2.0 - 1.0);
  float n = exp2(mix(9.0, 3.4, k));
  vec2 g = vec2(n, n / ratio);
  vec2 p = k < 0.02 ? uv : (floor(uv * g) + 0.5) / g;
  return mix(getFromColor(p), getToColor(p), smoothstep(0.42, 0.58, progress));
}`
  },
  {
    id: 'melt', name: 'Pixel melt', settings: {},
    code: `vec4 transition(vec2 uv) {
  float col = floor(uv.x * 90.0);
  float delay = rand(vec2(col, 1.0)) * 0.35 + noise(vec2(col * 0.08, 0.0)) * 0.2;
  float e = easeIn(clamp((progress - delay) / 0.45, 0.0, 1.0));
  vec2 p = uv + vec2(0.0, e * 1.05);
  return p.y <= 1.0 ? getFromColor(p) : getToColor(uv);
}`
  },
  {
    id: 'static', name: 'TV static', settings: {},
    code: `vec4 transition(vec2 uv) {
  float k = smoothstep(0.0, 0.35, progress) * (1.0 - smoothstep(0.65, 1.0, progress));
  float n = rand(floor(uv * vec2(320.0 * ratio, 320.0)) + floor(progress * 40.0));
  vec4 c = progress < 0.5 ? getFromColor(uv) : getToColor(uv);
  float roll = smoothstep(0.02, 0.0, abs(fract(uv.y + progress * 3.0) - 0.5) - 0.06) * 0.25;
  return vec4(mix(c.rgb, vec3(n) * (0.75 + roll), k), max(c.a, k));
}`
  },
  {
    id: 'vhs-cut', name: 'Tape skip', settings: {},
    code: `vec4 transition(vec2 uv) {
  float k = sin(progress * PI);
  float w = noise(vec2(uv.y * 9.0, progress * 22.0)) - 0.5;
  vec2 p = uv + vec2(w * 0.16 * k * k, 0.0);
  p.y = fract(p.y + smoothstep(0.35, 0.65, progress) * k * 0.4);
  float s = 0.012 * k;
  vec4 a = vec4(getFromColor(p + vec2(s, 0.0)).r, getFromColor(p).g, getFromColor(p - vec2(s, 0.0)).b, getFromColor(p).a);
  vec4 b = vec4(getToColor(p + vec2(s, 0.0)).r, getToColor(p).g, getToColor(p - vec2(s, 0.0)).b, getToColor(p).a);
  vec4 c = progress < 0.5 ? a : b;
  float line = step(0.93, noise(vec2(uv.y * 160.0, floor(progress * 26.0)))) * k;
  c.rgb += line * 0.55;
  return c;
}`
  },
  {
    id: 'ink', name: 'Ink', settings: {},
    code: `vec4 transition(vec2 uv) {
  vec2 p = (uv - 0.5) * vec2(ratio, 1.0);
  float n = fbm(p * 4.0 + 3.0) * 0.55 + fbm(p * 11.0) * 0.18;
  float r = progress * (length(vec2(ratio, 1.0)) * 0.5 + 0.75);
  float k = smoothstep(-0.02, 0.05, r - length(p) - n);
  return mix(getFromColor(uv), getToColor(uv), progress >= 0.999 ? 1.0 : k);
}`
  },
  {
    id: 'smoke', name: 'Smoke', settings: {},
    code: `vec4 transition(vec2 uv) {
  vec2 p = uv * vec2(ratio, 1.0) * 2.6;
  float n = fbm(p + fbm(p + progress * 0.8) * 1.4);
  float k = smoothstep(n - 0.18, n + 0.18, progress * 1.4 - 0.2);
  vec2 push1 = vec2(n - 0.5) * 0.12;
  return mix(getFromColor(uv + push1 * progress), getToColor(uv - push1 * (1.0 - progress)), k);
}`
  },
  {
    id: 'tear', name: 'Paper tear', settings: {},
    code: `vec4 transition(vec2 uv) {
  float e = easeInOut(progress);
  float line = 0.5 + (fbm(vec2(uv.y * 7.0, 2.0)) - 0.5) * 0.12 + (noise(vec2(uv.y * 70.0, 5.0)) - 0.5) * 0.012;
  float gap = e * 0.68;
  float l = line - gap, r = line + gap;
  float rim = 0.013 + 0.012 * noise(vec2(uv.y * 34.0, 9.0));
  if (uv.x < l) return getFromColor(uv + vec2(gap, 0.0));
  if (uv.x > r) return getFromColor(uv - vec2(gap, 0.0));
  if (progress > 0.0 && (uv.x < l + rim || uv.x > r - rim)) return vec4(vec3(0.95, 0.94, 0.91) - 0.08 * rand(floor(uv * 500.0)), 1.0);
  vec4 b = getToColor(uv);
  float sh = max(smoothstep(l + 0.09, l, uv.x), smoothstep(r - 0.09, r, uv.x));
  b.rgb *= 1.0 - sh * 0.45 * (1.0 - e);
  return b;
}`
  },
  {
    id: 'ripple', name: 'Ripple', settings: {},
    code: `vec4 transition(vec2 uv) {
  vec2 d = (uv - 0.5) * vec2(ratio, 1.0);
  float r = length(d), k = sin(progress * PI);
  vec2 o = normalize(d + 1e-5) * sin(r * 42.0 - progress * 26.0) * 0.028 * k;
  return mix(getFromColor(uv + o), getToColor(uv + o), smoothstep(0.25, 0.75, progress));
}`
  },
  {
    id: 'swirl', name: 'Swirl', settings: {},
    code: `vec4 transition(vec2 uv) {
  vec2 p = (uv - 0.5) * vec2(ratio, 1.0);
  float r = length(p), k = sin(progress * PI);
  p = rot(k * k * 7.0 * smoothstep(0.9, 0.0, r)) * p;
  vec2 q = mirrorUV(p / vec2(ratio, 1.0) + 0.5);
  return mix(getFromColor(q), getToColor(q), smoothstep(0.4, 0.6, progress));
}`
  },
  {
    id: 'displace', name: 'Liquid', settings: {},
    code: `vec4 transition(vec2 uv) {
  vec2 a = uv + (getToColor(uv).rg - 0.5) * progress * 0.42;
  vec2 b = uv - (getFromColor(uv).rg - 0.5) * (1.0 - progress) * 0.42;
  return mix(getFromColor(a), getToColor(b), smoothstep(0.1, 0.9, progress));
}`
  },
  {
    id: 'brush', name: 'Brush strokes', settings: {},
    code: `vec4 transition(vec2 uv) {
  float n = 5.0, i = floor((1.0 - uv.y) * n);
  float local = clamp(progress * 1.7 - i * 0.14, 0.0, 1.0);
  float x = mod(i, 2.0) < 1.0 ? uv.x : 1.0 - uv.x;
  float rough = (fbm(vec2(uv.y * 60.0, i * 9.0)) - 0.5) * 0.3 + (noise(vec2(uv.x * 9.0, uv.y * 170.0)) - 0.5) * 0.1;
  float k = smoothstep(0.0, 0.02, local * 1.35 - 0.12 - x + rough);
  return mix(getFromColor(uv), getToColor(uv), progress >= 0.999 ? 1.0 : k);
}`
  },
  {
    id: 'kaleido', name: 'Kaleidoscope', settings: {},
    code: `vec4 transition(vec2 uv) {
  float k = sin(progress * PI);
  vec2 p = (uv - 0.5) * vec2(ratio, 1.0);
  float a = atan(p.y, p.x) + k * 1.4, r = length(p), seg = TAU / 6.0;
  a = abs(mod(a, seg) - seg * 0.5);
  vec2 q = mix(uv, mirrorUV(vec2(cos(a), sin(a)) * r / vec2(ratio, 1.0) + 0.5), smoothstep(0.0, 0.45, k));
  return mix(getFromColor(q), getToColor(q), smoothstep(0.4, 0.6, progress));
}`
  },
  {
    id: 'cube', name: 'Cube', settings: {},
    code: `vec4 transition(vec2 uv) {
  float a = easeInOut(progress) * PI * 0.5;
  vec3 ro = vec3(0.0, 0.0, 2.35 + sin(progress * PI) * 0.5), rd = normalize(vec3((uv - 0.5) * vec2(1.0, 1.0), -1.85));
  vec4 best = vec4(0.0, 0.0, 0.0, 1.0);
  float bestT = 1e9;
  for (int i = 0; i < 2; i++) {
    float b = -a + float(i) * PI * 0.5;
    vec3 n = vec3(sin(b), 0.0, cos(b)), c = n * 0.5, u = vec3(cos(b), 0.0, -sin(b));
    float d = dot(rd, n);
    if (d > -1e-4) continue;
    float tt = dot(c - ro, n) / d;
    vec3 h = ro + rd * tt - c;
    vec2 q = vec2(dot(h, u), h.y) + 0.5;
    if (inside(q) && tt < bestT) {
      bestT = tt;
      best = i == 0 ? getFromColor(q) : getToColor(q);
      best.rgb *= 0.45 + 0.55 * max(0.0, n.z);
    }
  }
  return best;
}`
  },
  {
    id: 'flip', name: 'Card flip', settings: {},
    code: `vec4 transition(vec2 uv) {
  float a = easeInOut(progress) * PI;
  float c = cos(a), s = sin(a);
  vec2 p = uv - 0.5;
  float z = 2.2;
  float x = p.x * z / (z * c - p.x * s);
  float depth = 1.0 + x * s / z;
  vec2 q = vec2(x, p.y * depth) + 0.5;
  bool front = c > 0.0;
  if (!inside(q)) return vec4(0.0, 0.0, 0.0, 1.0);
  if (!front) q.x = 1.0 - q.x;
  vec4 col = front ? getFromColor(q) : getToColor(q);
  col.rgb *= 0.55 + 0.45 * abs(c);
  return col;
}`
  },
  {
    id: 'doors', name: 'Doors', settings: {},
    code: `vec4 transition(vec2 uv) {
  float e = easeInOut(progress);
  float side = uv.x < 0.5 ? 1.0 : -1.0;
  float x = abs(uv.x - 0.5) * 2.0;
  float open = 1.0 - e;
  vec4 under = getToColor((uv - 0.5) / (0.8 + 0.2 * e) + 0.5) * vec4(vec3(0.35 + 0.65 * e), 1.0);
  if (!inside((uv - 0.5) / (0.8 + 0.2 * e) + 0.5)) under = vec4(0.0, 0.0, 0.0, 1.0);
  float hinge = 1.0 - x;
  if (open <= 0.001 || hinge > open) return under;
  float k = hinge / open;
  float persp = 1.0 + (1.0 - k) * 0.0 + k * e * 0.35;
  vec2 q = vec2(0.5 - side * (1.0 - k) * 0.5, (uv.y - 0.5) / persp + 0.5);
  if (q.y < 0.0 || q.y > 1.0) return under;
  vec4 c = getFromColor(q);
  c.rgb *= 1.0 - e * 0.5;
  return c;
}`
  },
  {
    id: 'page', name: 'Page turn', settings: {},
    code: `vec4 transition(vec2 uv) {
  float r = 0.13;
  float pos = mix(1.0 + r, -r * PI - 0.05, easeInOut(progress));
  float x = uv.x + (0.5 - uv.y) * 0.18;
  float d = x - pos;
  vec4 b = getToColor(uv);
  if (d > r) {
    b.rgb *= 1.0 - 0.5 * smoothstep(0.22, 0.0, d - r);
    return b;
  }
  if (d > 0.0) {
    float th = asin(clamp(d / r, 0.0, 1.0));
    vec2 back = uv + vec2(-d + (PI - th) * r, 0.0);
    if (back.x <= 1.0) {
      vec4 c = getFromColor(back);
      return vec4(mix(c.rgb, vec3(0.94), 0.72) * (0.62 + 0.38 * cos(th * 0.8)), 1.0);
    }
    vec2 front = uv + vec2(-d + th * r, 0.0);
    if (front.x <= 1.0) return vec4(getFromColor(front).rgb * (0.72 + 0.28 * cos(th)), 1.0);
    b.rgb *= 0.55;
    return b;
  }
  vec2 back = uv + vec2(-d + PI * r - d * 0.0, 0.0) ;
  back.x = pos + PI * r + (pos - x) + (uv.x - x);
  if (back.x <= 1.0 && d > -1.0 && back.x >= 0.0 && (pos - x) < 1.0 - pos - PI * r) {
    vec4 c = getFromColor(back);
    return vec4(mix(c.rgb, vec3(0.94), 0.72), 1.0);
  }
  return getFromColor(uv);
}`
  },
  {
    id: 'swing-in', name: 'Swing', settings: {},
    code: `vec4 transition(vec2 uv) {
  float e = easeOut(progress);
  float a = (1.0 - e) * 1.45;
  float c = cos(a), s = sin(a), z = 1.7;
  float x = uv.x * z / max(0.0001, z * c + uv.x * s);
  float depth = 1.0 - x * s / z * -1.0;
  vec2 q = vec2(x, (uv.y - 0.5) * depth + 0.5);
  vec4 under = getFromColor(uv);
  under.rgb *= 1.0 - 0.6 * e;
  if (!inside(q) || progress <= 0.0) return under;
  vec4 col = getToColor(q);
  col.rgb *= 0.6 + 0.4 * e;
  return col;
}`
  },
  {
    id: 'tiles', name: 'Tile flip', settings: {count: 4},
    code: `vec4 transition(vec2 uv) {
  vec2 g = vec2(floor(count * ratio), floor(count));
  vec2 id = floor(uv * g);
  float delay = (id.x / g.x + (1.0 - id.y / g.y)) * 0.3;
  float a = easeInOut(clamp((progress - delay) / 0.4, 0.0, 1.0)) * PI;
  float c = cos(a);
  vec2 f = fract(uv * g) - 0.5;
  float x = f.x / max(0.001, abs(c));
  if (abs(x) > 0.5) return vec4(0.03, 0.03, 0.03, 1.0);
  vec2 q = (id + vec2(x + 0.5, f.y + 0.5)) / g;
  vec4 col = c > 0.0 ? getFromColor(q) : getToColor(q);
  col.rgb *= 0.55 + 0.45 * abs(c);
  return col;
}`
  }
]

export const BACKGROUNDS = [
  {
    id: 'bricks', name: 'Brick wall', settings: {tone: [0.6392, 0.2941, 0.2353], mortar: [0.7882, 0.7765, 0.7569], count: 11},
    code: `vec4 generate(vec2 uv) {
  vec2 p = uv * vec2(ratio, 1.0) * floor(count) * vec2(0.46, 1.0);
  p += 0.012 * vec2(noise(uv * 90.0), noise(uv * 90.0 + 5.0));
  p.x += mod(floor(p.y), 2.0) * 0.5;
  vec2 id = floor(p), f = fract(p), d = min(f, 1.0 - f) * vec2(1.0 / 0.46, 1.0); float w = fwidth(p.y) + 0.012;
  float k = smoothstep(0.045, 0.045 + w * 2.0, min(d.x, d.y));
  float n = rand(id), rough = fbm(uv * vec2(ratio, 1.0) * 34.0 + n * 9.0);
  vec3 brick = tone * (0.68 + 0.42 * n) * (0.8 + 0.42 * rough);
  brick *= 1.0 + 0.16 * smoothstep(0.16, 0.05, 1.0 - f.y) - 0.2 * smoothstep(0.2, 0.05, f.y);
  vec3 c = mix(mortar * (0.62 + 0.4 * noise(uv * resolution * 0.2)), brick, k);
  return vec4(c * (0.86 + 0.26 * smoothstep(1.0, 0.1, length((uv - vec2(0.4, 0.62)) * vec2(1.1, 1.0)))), 1.0);
}`
  },
  {
    id: 'aurora', name: 'Aurora', settings: {one: [0.1765, 0.9608, 0.6392], two: [0.5412, 0.3569, 1], speed: 1},
    code: `vec4 generate(vec2 uv) {
  float t1 = time * speed * 0.25;
  vec3 c = mix(vec3(0.01, 0.02, 0.06), vec3(0.02, 0.06, 0.12), uv.y);
  for (int i = 0; i < 5; i++) {
    float f = float(i);
    float x = uv.x * ratio * (0.8 + f * 0.2) + t1 * (0.4 + f * 0.13) + f * 4.0;
    float base = 0.3 + 0.24 * fbm(vec2(x * 0.8, t1 * 0.6 + f)) + f * 0.05;
    float ray = 0.55 + 0.45 * noise(vec2(x * 13.0, t1 * 1.6));
    float k = smoothstep(base - 0.03, base + 0.04, uv.y) * exp(-(uv.y - base) * (5.0 - f * 0.4)) * ray;
    c += mix(one, two, smoothstep(base, base + 0.4, uv.y)) * k * 0.42;
  }
  float st = step(0.9975, rand(floor(uv * resolution * 0.5))) * smoothstep(0.35, 0.9, uv.y);
  return vec4(c + st * 0.6, 1.0);
}`
  },
  {
    id: 'synthwave', name: 'Synthwave', settings: {speed: 1},
    code: `vec4 generate(vec2 uv) {
  float h = 0.42;
  vec3 c = mix(vec3(0.98, 0.32, 0.45), vec3(0.09, 0.03, 0.22), smoothstep(h, 1.0, uv.y));
  vec2 s = (uv - vec2(0.5, h + 0.2)) * vec2(ratio, 1.0);
  float sun = smoothstep(0.202, 0.198, length(s));
  float cut = step(0.0, s.y) + step(0.4, fract(s.y * 24.0 + 0.3) + (s.y + 0.2) * 1.6);
  c = mix(c, mix(vec3(1.0, 0.25, 0.55), vec3(1.0, 0.86, 0.3), smoothstep(-0.2, 0.2, s.y)), sun * clamp(cut, 0.0, 1.0));
  if (uv.y < h) {
    float d = (h - uv.y) + 0.002;
    vec2 q = vec2((uv.x - 0.5) * ratio / d, 0.22 / d + time * speed * 0.8);
    vec2 gr = abs(fract(q * vec2(1.4, 2.4)) - 0.5);
    float l = smoothstep(0.5 - 0.035 / (d * 4.0 + 0.2), 0.5, max(gr.x, gr.y));
    c = mix(vec3(0.05, 0.01, 0.12), vec3(0.25, 0.9, 1.0), l * smoothstep(0.0, 0.12, d)) + vec3(1.0, 0.25, 0.6) * exp(-d * 24.0) * 0.8;
  }
  return vec4(c, 1.0);
}`
  },
  {
    id: 'lava', name: 'Lava lamp', settings: {base: [0.1686, 0.0588, 0.2706], one: [1, 0.2902, 0.2392], two: [1, 0.7608, 0.2353], speed: 1},
    code: `vec4 generate(vec2 uv) {
  vec2 p = uv * vec2(ratio, 1.0);
  float t1 = time * speed * 0.35, f = 0.0;
  for (int i = 0; i < 12; i++) {
    float k = float(i), n = rand(vec2(k, 9.0));
    float r = (0.07 + 0.1 * rand(vec2(k, 3.0))) * min(1.0, sqrt(ratio * 0.5625));
    vec2 at = vec2(ratio * (k + 0.5 + 0.7 * (rand(vec2(k, 1.0)) - 0.5)) / 12.0 + 0.05 * sin(t1 * 1.3 + k * 1.7), 0.5 + 0.6 * sin(t1 * (0.35 + 0.4 * n) + k * 2.4));
    vec2 q = (p - at) * vec2(1.0, 0.84);
    f += r * r / (dot(q, q) + 0.0008);
  }
  f += 0.02 / (uv.y + 0.03) + 0.016 / (1.03 - uv.y);
  float w = fwidth(f) + 0.001;
  vec3 wax = mix(one, two, clamp(uv.y * 0.85 + 0.1 * (f - 1.0), 0.0, 1.0)) * (0.9 + 0.2 * smoothstep(1.0, 3.2, f));
  vec3 back = mix(base * 1.7, base * 0.75, uv.y) + one * 0.2 * smoothstep(0.35, 1.0, f);
  return vec4(mix(back, wax, smoothstep(1.0 - w, 1.0 + w, f)), 1.0);
}`
  },
  {
    id: 'corner-glow', name: 'Corner glow', settings: {base: [0.0471, 0.0627, 0.0863], one: [0.1843, 0.4902, 0.9647], two: [1, 0.3098, 0.4824], speed: 1},
    code: `vec4 generate(vec2 uv) {
  vec2 p = uv * vec2(ratio, 1.0);
  float t1 = time * speed * 0.4;
  float a = length(p - vec2(ratio * (0.02 + 0.06 * sin(t1)), 1.04)), b = length(p - vec2(ratio * (0.98 + 0.06 * cos(t1 * 0.8)), -0.06));
  vec3 c = base + one * exp(-a * a * 1.7) * (0.8 + 0.08 * sin(t1 * 1.3)) + two * exp(-b * b * 1.9) * (0.75 + 0.08 * cos(t1));
  return vec4(c + (rand(uv * resolution) - 0.5) * 0.014, 1.0);
}`
  },
  {
    id: 'grid', name: 'Blueprint grid', settings: {paper: [0.1216, 0.2353, 0.3608], ink: [0.8118, 0.902, 1], speed: 1},
    code: `float ln(vec2 p, float w) { vec2 f = abs(fract(p - 0.5) - 0.5) / (fwidth(p) * w); return 1.0 - clamp(min(f.x, f.y), 0.0, 1.0); }
vec4 generate(vec2 uv) {
  vec2 p = uv * vec2(ratio, 1.0) * 5.0 + time * speed * 0.05;
  return vec4(paper + ink * (ln(p * 5.0, 1.0) * 0.16 + ln(p, 1.8) * 0.36), 1.0);
}`
  },
  {
    id: 'sea-dusk', name: 'Sea at dusk', settings: {low: [1, 0.5686, 0.4], high: [0.2078, 0.2706, 0.498], light: [1, 0.9059, 0.6902], speed: 1},
    code: `vec4 generate(vec2 uv) {
  float hz = 0.46, t1 = time * speed;
  vec2 s = vec2((uv.x - 0.5) * ratio, uv.y - hz);
  float sun = length(s - vec2(0.0, 0.11));
  vec3 c = mix(low, high, smoothstep(0.0, 0.52, s.y)) + light * exp(-sun * 5.0) * 0.5;
  float cloud = fbm(vec2(uv.x * ratio * 1.3 + t1 * 0.012, uv.y * 7.0));
  c = mix(c, mix(low, high, 0.6) * 0.8, smoothstep(0.52, 0.74, cloud) * smoothstep(0.04, 0.2, s.y) * 0.5);
  c = mix(c, light * 1.08, smoothstep(0.066, 0.063, sun) * step(0.0, s.y));
  if (s.y < 0.0) {
    float d = -s.y + 0.003;
    vec2 q = vec2(s.x / (d + 0.05), 1.0 / (d + 0.05)) * 2.3;
    float wave = noise(q * vec2(1.3, 2.2) + vec2(t1 * 0.2, t1 * 0.7)) * 0.6 + noise(q * vec2(3.1, 5.1) + vec2(-t1 * 0.3, t1 * 1.1)) * 0.4;
    wave = mix(0.5, wave, smoothstep(0.0, 0.045, d));
    c = mix(low * 0.62, high * 0.36, smoothstep(0.0, 0.34, d));
    c += mix(low, high, 0.4) * smoothstep(0.5, 0.8, wave) * 0.35 * exp(-d * 2.4);
    c += light * exp(-pow(s.x / (0.06 + d * 0.5), 2.0)) * smoothstep(0.46, 0.72, wave) * (1.0 - d * 1.1);
  }
  return vec4(c, 1.0);
}`
  },
  {
    id: 'wood', name: 'Wooden planks', settings: {tone: [0.6471, 0.4431, 0.2902], count: 6},
    code: `vec4 generate(vec2 uv) {
  vec2 p = uv * vec2(ratio, 1.0); float row = p.y * floor(count), id = floor(row), f = fract(row), n = rand(vec2(id, 4.0));
  float x = p.x + n * 9.0, joint = x * 0.62, plank = floor(joint);
  float o = rand(vec2(id, plank));
  vec2 q = vec2(x * 0.9 + o * 20.0, (f + o * 5.0) * 1.5);
  float grain = noise(vec2(q.x * 1.1, q.y * 3.0 + 2.4 * noise(q * vec2(0.7, 1.0)))), ring = 0.5 + 0.5 * sin(grain * 34.0);
  float fine = noise(vec2(q.x * 7.0, q.y * 60.0));
  vec3 c = tone * (0.8 + 0.26 * o) * (0.86 + 0.16 * ring + 0.14 * fine);
  float w = fwidth(row), gap = smoothstep(0.02 + w, 0.0, min(f, 1.0 - f)) + smoothstep(0.004, 0.0, min(fract(joint), 1.0 - fract(joint)) / 0.62);
  c *= 1.0 - 0.72 * clamp(gap, 0.0, 1.0);
  return vec4(c + tone * 0.12 * smoothstep(0.1, 0.03, 1.0 - f) * (1.0 - clamp(gap, 0.0, 1.0)), 1.0);
}`
  },
  {
    id: 'snow-night', name: 'Snowy night', settings: {high: [0.0392, 0.0902, 0.2039], low: [0.3294, 0.4745, 0.6588], amount: 0.75, speed: 1},
    code: `vec4 generate(vec2 uv) {
  float t1 = time * speed, x = uv.x * ratio;
  vec3 c = mix(low, high, smoothstep(0.05, 0.95, uv.y));
  for (int i = 0; i < 3; i++) {
    float f = float(i);
    float y = 0.3 - f * 0.09 + 0.05 * sin(x * (1.3 + f * 0.5) + f * 2.4) + 0.02 * sin(x * 3.7 + f * 5.0);
    float cell = floor(x * (9.0 - f * 2.0) + f * 3.0), at = fract(x * (9.0 - f * 2.0) + f * 3.0) - 0.5;
    float tall = (0.06 + 0.09 * rand(vec2(cell, f))) * (1.0 + f * 0.5) * step(0.35, rand(vec2(cell, f + 4.0)));
    float up = (uv.y - y) / max(tall, 0.001);
    float tree = step(0.0, up + 0.3) * step(abs(at), (1.0 - up) * 0.42 * (1.0 - 0.42 * fract(up * 3.0 + 0.6))) * step(up, 1.0) * step(0.001, tall);
    c = mix(c, mix(low, high, 0.65) * (0.62 - f * 0.14), tree);
    c = mix(c, mix(low, vec3(0.92, 0.96, 1.0), 0.32 + f * 0.22) * (0.9 + 0.07 * fbm(vec2(x * 5.0, uv.y * 14.0) + f) + 0.03 * noise(uv * resolution * 0.4)), smoothstep(0.003, -0.003, uv.y - y));
  }
  for (int i = 0; i < 8; i++) {
    float f = float(i), k = 3.0 + f * 2.2;
    vec2 p = vec2(x, uv.y) * k;
    p += vec2(f * 3.7 + 0.35 * sin(t1 * 0.6 + f * 1.3 + p.y * 0.5), t1 * (0.75 + 0.12 * f));
    vec2 id = floor(p), o = rand2(id + f * 17.0);
    float r = 0.05 + 0.08 * o.x;
    c += smoothstep(r, r * 0.2, length(fract(p) - 0.2 - o * 0.6)) * (0.95 - f * 0.09) * step(1.0 - amount * 0.8, rand(id + 4.0));
  }
  return vec4(c, 1.0);
}`
  },
  {
    id: 'mountains', name: 'Misty mountains', settings: {sky: [0.8745, 0.9137, 0.9373], far: [0.6157, 0.7137, 0.7765], near: [0.0902, 0.1882, 0.2353], speed: 1},
    code: `float ridge(float x, float s) {
  return noise(vec2(x * 1.2 + s * 13.0, s)) * 0.6 + noise(vec2(x * 3.1 + s * 7.0, s + 2.0)) * 0.26 + noise(vec2(x * 8.0, s + 5.0)) * 0.1 + noise(vec2(x * 22.0, s + 9.0)) * 0.035;
}
vec4 generate(vec2 uv) {
  float x = uv.x * ratio, t1 = time * speed * 0.03;
  vec3 c = mix(sky, sky * vec3(0.82, 0.9, 1.0), uv.y);
  float sun = length(vec2(x - ratio * 0.68, uv.y - 0.8));
  c = mix(c, vec3(1.0, 0.98, 0.93), smoothstep(0.075, 0.07, sun) * 0.9 + exp(-sun * 6.0) * 0.35);
  for (int i = 0; i < 6; i++) {
    float f = float(i) / 5.0;
    float y = 0.72 - f * 0.64 + (ridge(x * (0.8 + f * 0.5) + t1 * (0.4 + f * 2.2), f * 5.0) - 0.45) * (0.5 - f * 0.1);
    float w = fwidth(y) + 0.0012;
    vec3 tone = mix(far, near, f);
    c = mix(c, mix(tone, mix(sky, tone, 0.3 + f * 0.4), smoothstep(0.02, 0.3, y - uv.y)), smoothstep(w, -w, uv.y - y));
  }
  float fog = fbm(vec2(x * 1.4 + t1 * 6.0, uv.y * 3.4));
  return vec4(mix(c, sky, smoothstep(0.46, 0.78, fog) * 0.4 * smoothstep(0.85, 0.2, uv.y)), 1.0);
}`
  },
  {
    id: 'night-city', name: 'City at night', settings: {sky: [0.0784, 0.1137, 0.2588], glow: [0.8784, 0.3765, 0.4784], lamp: [1, 0.851, 0.5412], speed: 1},
    code: `vec4 generate(vec2 uv) {
  float t1 = time * speed; vec2 p = vec2(uv.x * ratio, uv.y);
  vec3 c = mix(glow, sky, smoothstep(0.05, 0.75, uv.y));
  vec2 st = p * 70.0, sid = floor(st);
  c += step(0.985, rand(sid)) * smoothstep(0.35, 0.0, length(fract(st) - 0.5)) * smoothstep(0.5, 0.9, uv.y) * (0.6 + 0.4 * sin(t1 * 1.5 + rand(sid + 3.0) * 20.0));
  float moon = length(p - vec2(ratio * 0.8, 0.8));
  c = mix(c, vec3(1.0, 0.96, 0.86), smoothstep(0.066, 0.062, moon)) + vec3(0.9, 0.85, 0.8) * exp(-moon * 9.0) * 0.18;
  for (int i = 0; i < 3; i++) {
    float f = float(i), x = p.x * (9.0 - f * 2.4) + t1 * 0.04 * (1.0 + f) + f * 7.3, id = floor(x), fx = fract(x);
    float n = rand(vec2(id, f + 1.0)), h = (0.68 - f * 0.15) * (0.42 + 0.58 * n);
    float step1 = n > 0.62 ? 0.05 * step(abs(fx - 0.5), 0.26) : 0.0;
    h += step1 + (n > 0.84 ? 0.07 * step(abs(fx - 0.5), 0.03) : 0.0);
    float in1 = step(uv.y, h);
    c = mix(c, mix(mix(glow, sky, 0.6) * 0.62, sky * 0.34, f / 2.0), in1);
    vec2 w = vec2(fx * (5.0 + floor(3.0 * n)), uv.y * (58.0 - f * 16.0)), wid = floor(w), wf = fract(w);
    float pane = step(0.2, wf.x) * step(wf.x, 0.8) * step(0.28, wf.y) * step(wf.y, 0.78) * step(w.y / (58.0 - f * 16.0), h - step1 - 0.03);
    float home = rand(wid + id * 13.0 + f * 91.0), lit = step(0.6, fract(home * 7.0 + floor(t1 * 0.12 + home * 10.0) * 0.37));
    c += lamp * pane * lit * in1 * (0.28 + 0.24 * f) * (0.6 + 0.4 * rand(wid + 2.0));
  }
  return vec4(c, 1.0);
}`
  },
  {
    id: 'gingham', name: 'Gingham', settings: {paper: [1, 1, 1], ink: [0.8863, 0.2118, 0.2902], count: 9, speed: 0.3},
    code: `vec4 generate(vec2 uv) {
  vec2 p = uv * vec2(ratio, 1.0) * floor(count) + time * speed * 0.12, w = fwidth(p);
  vec2 k = smoothstep(0.25 + w, 0.25 - w, abs(fract(p) - 0.5));
  float weave = 0.9 + 0.1 * sin((uv.x * resolution.x + uv.y * resolution.y) * 0.9);
  return vec4(mix(paper, ink, (k.x + k.y) * 0.5 * (0.86 + 0.14 * weave)) * (0.98 + 0.02 * weave), 1.0);
}`
  },
  {
    id: 'light-rings', name: 'Glowing rings', settings: {back: [0.0314, 0.0431, 0.0745], one: [0.2745, 0.7059, 1], two: [1, 0.3725, 0.6902], speed: 1},
    code: `vec4 generate(vec2 uv) {
  vec2 p = (uv - 0.5) * vec2(ratio, 1.0); float t1 = time * speed, r = length(p), a = atan(p.y, p.x);
  vec3 c = back;
  for (int i = 0; i < 7; i++) {
    float f = float(i), at = 0.1 + f * 0.105 + 0.012 * sin(t1 * 0.9 + f);
    float turn = a + t1 * (0.35 - 0.09 * f) * (mod(f, 2.0) < 0.5 ? 1.0 : -1.0) + f * 1.7;
    float arc = smoothstep(-0.35, 0.75, sin(turn)) * 0.95 + 0.05;
    float d = abs(r - at);
    c += mix(one, two, f / 6.0) * arc * (0.0026 / (d + 0.0018) * 0.62 + 0.09 * exp(-d * 34.0));
  }
  return vec4(c, 1.0);
}`
  },
  {
    id: 'retro-stripes', name: 'Retro stripes', settings: {paper: [0.0902, 0.2471, 0.3098], one: [0.9373, 0.2784, 0.4353], two: [1, 0.7843, 0.3412], three: [0.2314, 0.8078, 0.6745], speed: 1},
    code: `vec4 generate(vec2 uv) {
  vec2 p = uv * vec2(ratio, 1.0) - vec2(ratio * 0.16, -0.12);
  float bend = 0.035 * sin(p.x * 3.0 + time * speed * 0.8), d = p.x < 0.0 ? abs(p.y - bend) : length(p - vec2(0.0, bend));
  float k = (d - 0.34) / 0.105, w = fwidth(k), i = floor(k), m = smoothstep(1.0 - w * 1.4, 1.0, fract(k));
  vec3 c = paper;
  for (int j = 0; j < 2; j++) {
    float at = i + float(j);
    vec3 band = at < 0.0 || at > 4.0 ? paper : at < 1.0 ? one : at < 2.0 ? mix(one, two, 0.5) : at < 3.0 ? two : at < 4.0 ? mix(two, three, 0.5) : three;
    c = j == 0 ? band : mix(c, band, m);
  }
  return vec4(c * (0.985 + 0.03 * noise(uv * resolution * 0.35)), 1.0);
}`
  },
  {
    id: 'light-tunnel', name: 'Light tunnel', settings: {back: [0.0196, 0.0275, 0.0588], one: [0.2471, 0.6275, 1], two: [1, 0.3098, 0.6392], speed: 1},
    code: `vec4 generate(vec2 uv) {
  vec2 p = (uv - 0.5) * vec2(ratio, 1.0); float t1 = time * speed;
  p += 0.05 * vec2(sin(t1 * 0.5), cos(t1 * 0.4));
  float r = length(p), a = atan(p.y, p.x) / TAU;
  vec3 c = vec3(0.0);
  for (int i = 0; i < 3; i++) {
    float f = float(i), n = 40.0 + f * 26.0, cell = floor((a + 0.5) * n), at = abs(fract((a + 0.5) * n) - 0.5);
    float o = rand(vec2(cell, f)), z = fract(0.16 / (r + 0.02) * (0.35 + 0.3 * o) + t1 * (0.35 + 0.35 * o) + o * 9.0);
    float dash = smoothstep(0.0, 0.5, z) * smoothstep(1.0, 0.94, z) * smoothstep(0.42, 0.1, at);
    c += mix(one, two, rand(vec2(cell, f + 5.0))) * dash * step(0.42, o) * smoothstep(0.02, 0.5, r) * 1.25;
  }
  c += mix(one, two, 0.4) * exp(-r * 9.0) * 0.9 + vec3(1.0) * exp(-r * 26.0) * 0.8;
  return vec4(c + back, 1.0);
}`
  },
  {
    id: 'evening-sky', name: 'Evening sky', settings: {low: [1, 0.498, 0.3686], high: [0.2353, 0.2275, 0.5255], speed: 1},
    code: `vec4 generate(vec2 uv) {
  float t1 = time * speed * 0.03; vec2 p = vec2(uv.x * ratio, uv.y);
  vec3 warm = vec3(1.0, 0.88, 0.64);
  vec3 c = mix(low, high, smoothstep(0.0, 0.95, uv.y));
  c = mix(c, warm, exp(-length((p - vec2(ratio * 0.5, 0.04)) * vec2(0.7, 1.5)) * 3.2) * 0.9);
  for (int i = 0; i < 3; i++) {
    float f = float(i);
    vec2 q = vec2(p.x * (0.9 + f * 0.35) + t1 * (1.0 + f * 0.8), p.y * (3.0 + f * 1.4)) + f * 9.0, e = vec2(0.0, -0.2);
    float n = fbm(q + 0.6 * fbm(q * 1.7)), u = fbm(q + e + 0.6 * fbm((q + e) * 1.7));
    float k = smoothstep(0.52, 0.8, n) * smoothstep(0.1, 0.4, uv.y);
    c = mix(c, mix(high * 0.75, mix(low, warm, 0.4), clamp((n - u) * 3.6 + 0.55 - uv.y * 0.35, 0.0, 1.0)), k * (0.85 - f * 0.18));
  }
  return vec4(c, 1.0);
}`
  },
  {
    id: 'curtain', name: 'Stage curtain', settings: {tone: [0.702, 0.0706, 0.1647], light: 0.7, speed: 1},
    code: `vec4 generate(vec2 uv) {
  float x = uv.x * ratio, t1 = time * speed;
  float k = x * 11.0 + 0.7 * noise(vec2(x * 2.4, uv.y * 0.8 + t1 * 0.12)) + 0.1 * sin(uv.y * 3.0 + t1 * 0.6 + x * 2.0) * (1.0 - uv.y);
  float fold = 0.5 + 0.5 * sin(k * TAU * 0.5), deep = fold * fold * (1.4 - 0.4 * fold);
  vec3 c = tone * (0.24 + 0.8 * smoothstep(0.0, 1.0, fold)) + vec3(1.0, 0.7, 0.6) * pow(fold, 10.0) * 0.1;
  vec2 q = (uv - vec2(0.5 + 0.06 * sin(t1 * 0.35), 0.42)) * vec2(ratio, 1.15);
  c *= 0.5 + light * 1.0 * smoothstep(0.85, 0.1, length(q));
  float hem = smoothstep(0.075, 0.07, uv.y - 0.01 * sin(k * PI));
  c = mix(c, vec3(0.86, 0.64, 0.24) * (0.3 + 0.8 * deep) * (0.6 + light), hem * step(0.02, uv.y));
  return vec4(c * smoothstep(-0.02, 0.04, uv.y), 1.0);
}`
  },
  {
    id: 'topo', name: 'Contour lines', settings: {paper: [0.1333, 0.1412, 0.1216], ink: [0.5608, 0.6078, 0.4471], speed: 1},
    code: `vec4 generate(vec2 uv) {
  float h = fbm(uv * vec2(ratio, 1.0) * 2.0 + time * speed * 0.03) * 13.0;
  float l = abs(fract(h) - 0.5) / fwidth(h);
  return vec4(mix(ink, paper, smoothstep(0.6, 1.7, l)), 1.0);
}`
  },
  {
    id: 'comic-burst', name: 'Comic burst', settings: {one: [1, 0.8706, 0.2314], two: [1, 0.702, 0], ink: [0.9412, 0.3137, 0.2353], rays: 18, speed: 1},
    code: `vec4 generate(vec2 uv) {
  vec2 p = (uv - 0.5) * vec2(ratio, 1.0); float r = length(p), a0 = atan(p.y, p.x) / TAU, a = a0 + time * speed * 0.012;
  float n = floor(rays), w = n / (TAU * max(r, 0.02) * resolution.y) * 1.4;
  float k = smoothstep(0.25 - w, 0.25 + w, abs(fract(a * n) - 0.5));
  vec3 c = mix(one, two, k);
  vec2 q = rot(0.6) * p * 44.0; float size = 0.62 * smoothstep(0.24, 1.05, r), e = fwidth(q.x);
  c = mix(c, ink, smoothstep(size + e, size - e, length(fract(q) - 0.5)) * step(0.03, size));
  return vec4(mix(c, vec3(1.0), exp(-r * 6.5) * 0.85), 1.0);
}`
  },
  {
    id: 'ink', name: 'Ink in water', settings: {water: [0.9529, 0.9647, 0.9725], one: [0.0706, 0.2275, 0.4196], two: [0.8784, 0.2078, 0.3725], speed: 1},
    code: `vec4 generate(vec2 uv) {
  vec2 p = uv * vec2(ratio, 1.0) * 1.4; float t1 = time * speed * 0.09;
  vec2 q = vec2(fbm(p + vec2(0.0, t1 * 2.0)), fbm(p + vec2(5.2, 1.3 - t1)));
  vec2 r = vec2(fbm(p + 3.2 * q + vec2(1.7, 9.2 + t1 * 1.6)), fbm(p + 3.2 * q + vec2(8.3, 2.8 - t1)));
  float f = fbm(p + 3.0 * r);
  float k = smoothstep(0.36, 0.74, f + 0.3 * (r.y - 0.5));
  vec3 stain = mix(one, two, smoothstep(0.38, 0.62, q.x + 0.35 * (r.x - 0.5)));
  return vec4(mix(water, stain, k * (0.62 + 0.38 * smoothstep(0.35, 0.7, r.x))), 1.0);
}`
  },
  {
    id: 'paper-cut', name: 'Paper cut', settings: {deep: [0.0431, 0.1843, 0.2902], top: [0.5608, 0.8392, 0.7882], speed: 1},
    code: `float field(vec2 p) { return noise(p) * 0.66 + noise(p * 2.1 + 5.0) * 0.34; }
vec4 generate(vec2 uv) {
  vec2 p = uv * vec2(ratio, 1.0) * 1.7 + time * speed * vec2(0.05, 0.03);
  float h = field(p), s = field(p + vec2(-0.045, 0.075)), w = fwidth(h);
  vec3 c = deep;
  for (int i = 0; i < 7; i++) {
    float f = float(i) / 6.0, cut = mix(0.76, 0.28, f);
    c *= 1.0 - 0.4 * smoothstep(cut + 0.06, cut - 0.03, s);
    c = mix(c, mix(deep, top, (f * 6.0 + 1.0) / 7.0), smoothstep(cut + w, cut - w, h));
  }
  return vec4(c + (noise(uv * resolution * 0.4) - 0.5) * 0.02, 1.0);
}`
  },
  {
    id: 'terrazzo', name: 'Terrazzo', settings: {paper: [0.9451, 0.949, 0.949], one: [0.9373, 0.3882, 0.3176], two: [0.1647, 0.6157, 0.5608], three: [0.1686, 0.2549, 0.3843], count: 4, speed: 1},
    code: `vec4 generate(vec2 uv) {
  vec2 p = uv * vec2(ratio, 1.0) * floor(count);
  vec3 c = paper * (0.985 + 0.03 * noise(uv * resolution * 0.3));
  for (int k = 0; k < 3; k++) {
    float f = float(2 - k); vec2 q = p * (1.0 + f * 1.1) + f * 13.7, id0 = floor(q);
    for (int j = -1; j <= 1; j++) for (int i = -1; i <= 1; i++) {
      vec2 id = id0 + vec2(i, j), o = rand2(id + f * 5.0);
      vec2 d = rot(o.x * 6.0 + time * speed * 0.12 * (o.y - 0.5)) * (q - id - 0.25 - o * 0.5);
      float n = rand(id + 8.0), r = 0.14 + 0.2 * n, s = -1.0;
      for (int m = 0; m < 5; m++) { float a = (float(m) + 0.75 * rand(id + float(m) * 3.0)) * TAU / 5.0; s = max(s, dot(d, vec2(cos(a), sin(a))) - r * (0.62 + 0.6 * rand(id + float(m) * 7.0 + 1.0))); }
      float w = fwidth(q.x) * 0.8, pick = rand(id + 21.0);
      vec3 chip = pick < 0.34 ? one : pick < 0.67 ? two : three;
      c = mix(c, chip * (0.93 + 0.14 * noise(q * 7.0)), smoothstep(w, -w, s) * step(0.28, rand(id + 2.0)));
    }
  }
  return vec4(c, 1.0);
}`
  },
  {
    id: 'hexagons', name: 'Honeycomb', settings: {one: [0.051, 0.2314, 0.2745], two: [0.1804, 0.7686, 0.7137], count: 9, speed: 1},
    code: `vec4 generate(vec2 uv) {
  vec2 p = uv * vec2(ratio, 1.0) * floor(count), s = vec2(1.0, 1.7320508);
  vec2 a = mod(p, s) - s * 0.5, b = mod(p - s * 0.5, s) - s * 0.5, q = dot(a, a) < dot(b, b) ? a : b, id = p - q;
  float d = max(abs(q.x), dot(abs(q), vec2(0.5, 0.8660254)));
  float n = rand(floor(id * 2.0 + 0.5)), k = 0.5 + 0.5 * sin(time * speed * (0.5 + n) + n * 20.0);
  k = mix(k, smoothstep(-0.3, 0.7, sin(id.x * 0.45 + id.y * 0.3 - time * speed * 0.9)), 0.55);
  float w = fwidth(p.y);
  vec3 c = mix(one, two, k * 0.9) * (1.0 + 0.16 * (0.5 - d));
  return vec4(mix(c, one * 0.55, smoothstep(0.47 - w, 0.47 + w, d)), 1.0);
}`
  },
  {
    id: 'nebula', name: 'Nebula', settings: {one: [0.8863, 0.2745, 0.498], two: [0.1686, 0.5137, 0.8784], speed: 1},
    code: `vec4 generate(vec2 uv) {
  vec2 p = uv * vec2(ratio, 1.0) * 1.5; float t1 = time * speed * 0.03;
  vec2 q = vec2(fbm(p + t1), fbm(p + vec2(3.7, 8.1) - t1));
  float f = fbm(p + 2.8 * q + t1), h = fbm(p * 1.8 + 1.7 * q + 9.0);
  vec3 c = vec3(0.012, 0.012, 0.035);
  c += one * pow(smoothstep(0.34, 0.86, f), 1.6) * 1.05 + two * pow(smoothstep(0.3, 0.85, h), 1.8) * 0.9;
  c += vec3(1.0, 0.85, 0.8) * pow(smoothstep(0.55, 0.95, f * 0.6 + h * 0.5), 3.0) * 0.8;
  c *= 0.55 + 0.75 * smoothstep(0.2, 0.75, q.y);
  for (int i = 0; i < 3; i++) {
    float k = 22.0 + float(i) * 26.0;
    vec2 s = uv * vec2(ratio, 1.0) * k + float(i) * 4.3, id = floor(s), o = rand2(id);
    float d = length(fract(s) - 0.2 - o * 0.6), on = step(0.86, rand(id + 7.0));
    c += on * smoothstep(0.1, 0.0, d) * (0.6 + 0.4 * sin(time * speed * (0.8 + o.x * 1.6) + o.y * 6.0)) * mix(vec3(0.75, 0.85, 1.0), vec3(1.0, 0.9, 0.75), o.x);
  }
  return vec4(c, 1.0);
}`
  },
  {
    id: 'underwater', name: 'Underwater', settings: {deep: [0.0157, 0.1373, 0.2392], light: [0.2235, 0.749, 0.8235], speed: 1},
    code: `vec4 generate(vec2 uv) {
  float t1 = time * speed; vec2 p = vec2(uv.x * ratio, uv.y);
  vec3 c = mix(deep, light * 0.7, pow(uv.y, 1.7));
  vec2 d = p - vec2(ratio * 0.42, 1.55);
  float a = atan(d.x, -d.y);
  float ray = noise(vec2(a * 8.0 + t1 * 0.14, t1 * 0.12)) * 0.6 + noise(vec2(a * 19.0 - t1 * 0.2, t1 * 0.17 + 4.0)) * 0.4;
  c += light * pow(ray, 2.4) * smoothstep(-0.1, 1.0, uv.y) * 0.95;
  float top = smoothstep(0.76, 1.0, uv.y);
  c += top * pow(noise(vec2(p.x * 4.0 + t1 * 0.4, (1.04 - uv.y) * 26.0 + t1 * 0.6)), 2.0) * 0.55 * (light + 0.3);
  for (int i = 0; i < 4; i++) {
    float f = float(i), k = 3.0 + f * 2.6;
    vec2 q = p * k + vec2(0.3 * sin(t1 * 0.5 + f + p.y * 3.0), -t1 * (0.35 + f * 0.1)) + f * 6.1;
    vec2 id = floor(q), o = rand2(id + f);
    float r = 0.03 + 0.06 * o.x, l = length(fract(q) - 0.25 - o * 0.5);
    c += (light + 0.25) * (smoothstep(r * 0.35, 0.0, abs(l - r)) * 0.4 + smoothstep(r, 0.0, l) * 0.12) * step(0.66, rand(id + 3.0));
  }
  return vec4(c, 1.0);
}`
  },
  {
    id: 'flames', name: 'Flames', settings: {one: [1, 0.3255, 0.1255], two: [1, 0.8078, 0.3098], speed: 1},
    code: `vec4 generate(vec2 uv) {
  float t1 = time * speed; vec2 p = vec2(uv.x * ratio * 2.4, uv.y * 1.3);
  float n = fbm(p * vec2(1.0, 0.75) - vec2(0.0, t1 * 0.9));
  float m = fbm(p * vec2(1.9, 1.3) + vec2(n * 1.5 - 0.7, -t1 * 1.7));
  float k = smoothstep(0.1, 0.72, 1.5 * (m * 0.62 + n * 0.5) - uv.y * 1.12 - 0.04);
  vec3 c = mix(vec3(0.03, 0.012, 0.02), one * 0.55, smoothstep(0.0, 0.3, k));
  c = mix(c, one, smoothstep(0.2, 0.55, k));
  c = mix(c, two, smoothstep(0.5, 0.9, k));
  c = mix(c, vec3(1.0, 0.97, 0.86), smoothstep(0.88, 1.0, k) * 0.7);
  for (int i = 0; i < 3; i++) {
    float f = float(i);
    vec2 q = vec2(uv.x * ratio + 0.05 * sin(uv.y * 9.0 + t1 * 2.0 + f), uv.y - t1 * (0.24 + f * 0.09)) * (6.0 + f * 3.0) + f * 4.0;
    vec2 id = floor(q), o = rand2(id);
    c += two * smoothstep(0.07, 0.0, length(fract(q) - 0.2 - o * 0.6)) * step(0.8, rand(id + 5.0)) * smoothstep(1.0, 0.3, uv.y);
  }
  return vec4(c, 1.0);
}`
  },
  {
    id: 'spiral', name: 'Spiral', settings: {one: [0.1137, 0.1647, 0.4196], two: [1, 0.4353, 0.5686], arms: 4, twist: 1.6, speed: 1},
    code: `vec4 generate(vec2 uv) {
  vec2 p = (uv - 0.5) * vec2(ratio, 1.0); float r = length(p), a = atan(p.y, p.x) / TAU;
  float base = a * floor(arms) + log(r + 0.0001) * twist - time * speed * 0.35;
  float w = (floor(arms) / (TAU * r + 0.0001) + twist / (r + 0.0001)) / resolution.y;
  float k = smoothstep(0.25 - w, 0.25 + w, abs(fract(base) - 0.5));
  return vec4(mix(mix(one, two, k), mix(one, two, 0.5), smoothstep(0.25, 0.7, w)) * (0.8 + 0.3 * smoothstep(0.0, 0.7, r)), 1.0);
}`
  },
  {
    id: 'mosaic', name: 'Moving mosaic', settings: {one: [0.1255, 0.098, 0.4196], two: [0.898, 0.251, 0.5412], three: [1, 0.7569, 0.2706], count: 14, speed: 1},
    code: `vec4 generate(vec2 uv) {
  vec2 p = uv * vec2(ratio, 1.0) * floor(count), id = floor(p), f = abs(fract(p) - 0.5); float t1 = time * speed;
  float k = noise(id * 0.16 + vec2(t1 * 0.22, t1 * 0.1)) * 0.75 + 0.25 * (0.5 + 0.5 * sin(t1 * (0.6 + rand(id)) + rand(id + 3.0) * 20.0));
  vec3 c = k < 0.5 ? mix(one, two, k * 2.0) : mix(two, three, k * 2.0 - 1.0);
  float w = fwidth(p.x);
  return vec4(mix(c, c * 0.72, smoothstep(0.47 - w, 0.47 + w, max(f.x, f.y))), 1.0);
}`
  },
  {
    id: 'falling-code', name: 'Falling code', settings: {base: [0.0118, 0.0627, 0.0431], ink: [0.1765, 0.9608, 0.5412], count: 26, speed: 1},
    code: `vec4 generate(vec2 uv) {
  vec2 p = uv * vec2(ratio, 1.0) * floor(count) * vec2(1.35, 1.0), id = floor(p), f = fract(p); float t1 = time * speed;
  float n = rand(vec2(id.x, 3.0)), run = 14.0 + 16.0 * rand(vec2(id.x, 8.0));
  float at = mod(id.y + t1 * (5.0 + 8.0 * n) + n * 60.0, run) / run;
  float k = pow(1.0 - at, 2.2);
  vec2 g1 = floor(f * vec2(7.0, 9.0)), cell = vec2(min(g1.x, 6.0 - g1.x), g1.y);
  float glyph = rand(id * 7.3 + floor(t1 * 1.7 + rand(id) * 9.0)), on = step(0.46, rand(cell + glyph * 91.0));
  on *= step(0.5, g1.x) * step(g1.x, 5.5) * step(0.5, g1.y) * step(g1.y, 7.5);
  vec3 c = base + ink * on * k * 0.95 + vec3(0.8, 1.0, 0.9) * on * step(at, 1.0 / run) * 0.7;
  return vec4(c + ink * k * 0.05, 1.0);
}`
  },
  {
    id: 'hills', name: 'Rolling hills', settings: {sky: [0.4745, 0.7686, 0.9255], far: [0.6627, 0.8392, 0.4353], near: [0.1725, 0.5059, 0.3137], speed: 1},
    code: `vec4 generate(vec2 uv) {
  float x = uv.x * ratio, t1 = time * speed * 0.05;
  vec3 c = mix(mix(sky, vec3(1.0), 0.6), sky, smoothstep(0.35, 1.0, uv.y));
  float sun = length(vec2(x - ratio * 0.78, uv.y - 0.78));
  c = mix(c, vec3(1.0, 0.95, 0.72), smoothstep(0.085, 0.08, sun) + 0.35 * exp(-sun * 7.0));
  for (int i = 0; i < 4; i++) {
    float f = float(i);
    vec2 q = vec2(mod(x + t1 * (0.5 + f * 0.25) + f * 0.71, ratio + 0.7) - 0.35, uv.y - 0.9 + f * 0.085);
    float at = ratio * (0.2 + 0.22 * f), size = 1.0 + 0.35 * sin(f * 2.3), k = 0.0;
    for (int j = 0; j < 5; j++) {
      float n = float(j);
      vec2 o = vec2(at + (n - 2.0) * 0.062 * size, 0.018 * size * (2.0 - abs(n - 2.0)));
      k = max(k, smoothstep(0.0, -0.004, length((q - o) * vec2(1.0, 1.15)) - 0.05 * size * (1.0 - 0.15 * abs(n - 2.0))));
    }
    c = mix(c, vec3(1.0), k * 0.94 * smoothstep(-0.032, -0.022, q.y));
  }
  for (int i = 0; i < 5; i++) {
    float f = float(i) / 4.0;
    float y = 0.44 - f * 0.4 + 0.06 * sin(x * (1.5 + f) + f * 9.0 + t1 * (0.6 + f * 2.0)) + 0.025 * sin(x * 3.7 + f * 4.0 + t1 * f * 3.0);
    vec3 grass = mix(far, near, f) * (1.0 + 0.16 * smoothstep(0.1, 0.0, y - uv.y));
    c = mix(c, grass, smoothstep(0.0022, -0.0022, uv.y - y));
  }
  return vec4(c, 1.0);
}`
  },
  {
    id: 'window-light', name: 'Window light', settings: {tone: [0.6157, 0.7216, 0.6824], light: [1, 0.9255, 0.7961], speed: 1},
    code: `float leaf(vec2 p) {
  float w = 0.13 * sin(clamp(p.y, 0.0, 1.0) * PI) * (1.25 - 0.6 * p.y);
  return smoothstep(w + 0.035, w - 0.035, abs(p.x + 0.09 * p.y * p.y)) * step(0.0, p.y) * step(p.y, 1.0);
}
vec4 generate(vec2 uv) {
  vec2 p = (uv - 0.5) * vec2(ratio, 1.0); float t1 = time * speed * 0.7;
  vec2 q = vec2(p.x + p.y * 0.42 - 0.02, p.y + p.x * 0.1) / vec2(0.62, 0.44);
  float win = smoothstep(1.05, 0.95, abs(q.x)) * smoothstep(1.05, 0.95, abs(q.y));
  win *= smoothstep(0.015, 0.06, abs(q.x)) * smoothstep(0.02, 0.08, abs(q.y - 0.24));
  float shade = 0.0;
  for (int i = 0; i < 13; i++) {
    float f = float(i), sway = 0.05 * sin(t1 + f * 0.5) + 0.03 * sin(t1 * 1.7 + f);
    vec2 stem = vec2(0.78 - f * 0.075, -0.5 + f * 0.058 - f * f * 0.0016);
    float s = mod(f, 2.0) < 0.5 ? 1.0 : -1.0;
    shade = max(shade, leaf(rot(0.75 - s * 0.95 + sway) * (p - stem) / (0.42 - f * 0.012)));
  }
  vec3 wall = tone * (0.6 + 0.05 * fbm(p * 6.0));
  return vec4(wall + mix(tone, vec3(1.0), 0.45) * light * win * (1.0 - shade * 0.86) * 0.5 + (rand(uv * resolution) - 0.5) * 0.012, 1.0);
}`
  }
]

/** A filter is a recipe for what happens to a colour. */
export const FILTERS = [
  { id: 'clean', name: 'Clean', recipe: {contrast: 0.2, sat: 1.14, gain: [1.03, 1.03, 1.04]} },
  { id: 'daylight', name: 'Daylight', recipe: {gamma: [1.13, 1.1, 1.04], sat: 1.16, contrast: 0.1, highlights: [1, 0.95, 0.82, 0.2]} },
  { id: 'soft-skin', name: 'Soft skin', recipe: {gamma: [1.1, 1.04, 1.02], contrast: -0.06, hues: [[22, 28, -2, 0.88, 0.04]], highlights: [1, 0.94, 0.9, 0.14]} },
  { id: 'crisp', name: 'Crisp', recipe: {contrast: 0.42, sat: 1.1, lift: [-0.02, -0.02, -0.015]} },
  { id: 'forest', name: 'Forest', recipe: {hues: [[110, 55, 14, 0.82, -0.04], [55, 30, 10, 0.9, 0]], shadows: [0.05, 0.16, 0.12, 0.22], contrast: 0.12} },
  { id: 'meadow', name: 'Meadow', recipe: {hues: [[95, 50, -14, 1.32, 0.07]], gamma: [1.08, 1.1, 0.95], sat: 1.1} },
  { id: 'teal-orange', name: 'Teal and amber', recipe: {shadows: [0, 0.32, 0.4, 0.34], highlights: [1, 0.76, 0.48, 0.26], contrast: 0.18, sat: 1.05} },
  { id: 'blockbuster', name: 'Blockbuster', recipe: {shadows: [0, 0.2, 0.36, 0.42], highlights: [1, 0.82, 0.55, 0.3], contrast: 0.32, sat: 0.94, lift: [-0.01, 0, 0.01]} },
  { id: 'nocturne', name: 'Nocturne', recipe: {shadows: [0.04, 0.1, 0.3, 0.46], gamma: [0.9, 0.95, 1.06], gain: [0.94, 0.97, 1.04], sat: 0.82, contrast: 0.16} },
  { id: 'desert', name: 'Desert', recipe: {highlights: [1, 0.78, 0.5, 0.34], shadows: [0.3, 0.16, 0.08, 0.24], sat: 0.9, contrast: 0.16, gamma: [1.06, 1, 0.92]} },
  { id: 'silver', name: 'Silver print', recipe: {sat: 0.46, contrast: 0.36, gain: [1.02, 1.01, 0.99]} },
  { id: 'emerald', name: 'Emerald city', recipe: {shadows: [0.02, 0.24, 0.16, 0.42], highlights: [0.86, 1, 0.82, 0.18], sat: 0.84, contrast: 0.2} },
  { id: 'noir-blue', name: 'Cold case', recipe: {sat: 0.55, shadows: [0.05, 0.16, 0.28, 0.42], gain: [0.95, 1, 1.05], contrast: 0.24} },
  { id: 'gold-room', name: 'Gold room', recipe: {gain: [1.05, 0.98, 0.8], shadows: [0.2, 0.1, 0.02, 0.34], sat: 0.92, contrast: 0.14} },
  { id: 'golden-hour', name: 'Golden hour', recipe: {gain: [1.08, 1, 0.82], highlights: [1, 0.82, 0.52, 0.24], gamma: [1.07, 1.02, 0.95], sat: 1.1} },
  { id: 'honey', name: 'Honey', recipe: {gain: [1.04, 1, 0.86], fade: 0.05, sat: 0.98, gamma: [1.06, 1.03, 0.96]} },
  { id: 'terracotta', name: 'Terracotta', recipe: {hues: [[20, 40, -4, 1.1, 0]], highlights: [1, 0.86, 0.74, 0.22], shadows: [0.28, 0.12, 0.1, 0.24], sat: 0.94} },
  { id: 'cafe', name: 'Café', recipe: {gain: [1.02, 0.97, 0.88], sat: 0.86, contrast: 0.1, shadows: [0.2, 0.13, 0.08, 0.26], fade: 0.03} },
  { id: 'peach', name: 'Peach', recipe: {highlights: [1, 0.84, 0.78, 0.3], gamma: [1.1, 1.03, 1.02], contrast: -0.05, sat: 0.96} },
  { id: 'arctic', name: 'Arctic', recipe: {gain: [0.93, 1, 1.08], gamma: [0.99, 1.03, 1.08], sat: 0.88, contrast: 0.08} },
  { id: 'ocean', name: 'Ocean', recipe: {hues: [[205, 50, -12, 1.22, 0]], shadows: [0, 0.2, 0.32, 0.28], sat: 1.02, gain: [0.96, 1, 1.03]} },
  { id: 'mint', name: 'Mint', recipe: {highlights: [0.86, 1, 0.94, 0.26], gamma: [1.02, 1.07, 1.05], fade: 0.05, sat: 0.9} },
  { id: 'blue-hour', name: 'Blue hour', recipe: {shadows: [0.1, 0.14, 0.38, 0.4], highlights: [1, 0.88, 0.86, 0.16], gain: [0.96, 0.97, 1.05], sat: 0.95} },
  { id: 'overcast', name: 'Overcast', recipe: {sat: 0.74, gain: [0.97, 1, 1.02], contrast: -0.08, fade: 0.04} },
  { id: 'film-gold', name: 'Gold film', recipe: {gain: [1.05, 1, 0.9], shadows: [0.1, 0.16, 0.12, 0.24], highlights: [1, 0.92, 0.7, 0.2], contrast: 0.1, sat: 1.06, fade: 0.03, hues: [[25, 30, 3, 1.05, 0.02]]} },
  { id: 'film-portrait', name: 'Portrait film', recipe: {gamma: [1.09, 1.04, 1.03], contrast: 0.02, sat: 0.92, highlights: [1, 0.95, 0.87, 0.2], shadows: [0.1, 0.13, 0.16, 0.16], fade: 0.03} },
  { id: 'film-chrome', name: 'Slide film', recipe: {contrast: 0.36, sat: 1.22, lift: [-0.015, -0.015, -0.005], hues: [[215, 40, -6, 1.12, -0.05]]} },
  { id: 'film-green', name: 'Expired film', recipe: {shadows: [0.1, 0.26, 0.16, 0.38], highlights: [1, 0.92, 0.84, 0.2], fade: 0.08, sat: 0.84} },
  { id: 'instant', name: 'Instant', recipe: {fade: 0.12, highlights: [1, 0.96, 0.8, 0.3], shadows: [0.14, 0.18, 0.3, 0.32], contrast: -0.04, sat: 0.9} },
  { id: 'seventies', name: 'Seventies', recipe: {gain: [1.06, 0.96, 0.78], fade: 0.1, sat: 0.86, shadows: [0.26, 0.14, 0.1, 0.32], gamma: [1.08, 1.02, 0.94]} },
  { id: 'eighties', name: 'Eighties tape', recipe: {sat: 1.18, fade: 0.08, shadows: [0.24, 0.08, 0.32, 0.3], highlights: [0.9, 1, 0.98, 0.16]} },
  { id: 'nineties', name: 'Disposable', recipe: {contrast: 0.18, fade: 0.05, gain: [1.03, 1.01, 0.93], shadows: [0.06, 0.14, 0.2, 0.26], sat: 1.08} },
  { id: 'mono', name: 'Black and white', recipe: {mono: [0.3, 0.59, 0.11], contrast: 0.1} },
  { id: 'noir', name: 'Noir', recipe: {mono: [0.45, 0.45, 0.1], contrast: 0.58, lift: [-0.03, -0.03, -0.03]} },
  { id: 'silver-gelatin', name: 'Gelatin', recipe: {mono: [0.4, 0.45, 0.15], contrast: 0.2, tone: [1.02, 1, 0.95], fade: 0.04} },
  { id: 'sepia', name: 'Sepia', recipe: {mono: [0.34, 0.54, 0.12], tone: [1.12, 0.96, 0.74], fade: 0.05} },
  { id: 'cyanotype', name: 'Cyanotype', recipe: {mono: [0.3, 0.5, 0.2], tone: [0.72, 0.95, 1.18], shadows: [0.02, 0.1, 0.34, 0.4]} },
  { id: 'mist', name: 'Mist', recipe: {mono: [0.3, 0.55, 0.15], contrast: -0.24, fade: 0.14} },
  { id: 'vivid', name: 'Vivid', recipe: {sat: 1.42, contrast: 0.16} },
  { id: 'candy', name: 'Candy', recipe: {sat: 1.24, gamma: [1.14, 1.06, 1.12], highlights: [1, 0.86, 0.96, 0.22], fade: 0.04} },
  { id: 'neon-night', name: 'Neon night', recipe: {shadows: [0.2, 0, 0.42, 0.46], highlights: [0.5, 1, 0.98, 0.18], sat: 1.28, contrast: 0.2} },
  { id: 'acid', name: 'Acid', recipe: {hues: [[60, 40, 30, 1.4, 0], [210, 60, 30, 1.4, 0]], sat: 1.25, contrast: 0.2} },
  { id: 'sunset-pop', name: 'Sunset pop', recipe: {highlights: [1, 0.7, 0.46, 0.34], shadows: [0.34, 0.06, 0.36, 0.38], sat: 1.14} }
]
