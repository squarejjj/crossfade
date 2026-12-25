// What the app measures and draws while a film plays: the light in the picture, and the sound on the timeline.

import { program } from './stage.js'

// ---- The waveform scope ----------------------------------------------------------------

/** Takes the picture apart into points. Bright ones go up and dark ones down, each under its own column. */
const POINTS = `#version 300 es
precision highp float;
uniform sampler2D tex; uniform vec2 view; uniform vec4 box; uniform ivec2 grid; uniform float px;
out vec3 c;
void main() {
  ivec2 at = ivec2(gl_VertexID % grid.x, gl_VertexID / grid.x);
  // Every other row is moved by half a step, so that no stripes appear.
  vec2 q = (vec2(at) + vec2(0.25 + 0.5 * float(at.y % 2), 0.5)) / vec2(grid);
  vec3 p = textureLod(tex, q, 0.0).rgb;
  float y = dot(p, vec3(0.2126, 0.7152, 0.0722));
  vec2 s = (box.xy + vec2(q.x, 1.0 - y) * box.zw) / view;
  gl_Position = vec4(s.x * 2.0 - 1.0, 1.0 - s.y * 2.0, 0.0, 1.0);
  gl_PointSize = px;
  c = vec3(0.86, 0.95, 1.0);
}`
const DOTS = `#version 300 es
precision highp float;
in vec3 c; uniform float alpha; out vec4 o;
void main() { o = vec4(c * alpha, 0.0); }`

export class Scope {
  constructor(stage) {
    this.stage = stage
    this.points = program(stage.gl, POINTS, DOTS, 'The scope')
    this.none = stage.gl.createVertexArray()
  }

  draw(tex, box, alpha = 1) {
    if (!tex || alpha <= 0.002) return
    const { stage, stage: { gl } } = this
    stage.back()
    const at = stage.put(box)
    const grid = at[2] > 150 ? [256, 144] : [160, 90]
    const px = Math.max(1, stage.dpr * at[2] / 190)
    gl.bindVertexArray(this.none)
    gl.blendFunc(gl.ONE, gl.ONE)
    this.points.use().set({ tex: { tex }, view: [stage.w, stage.h], box: at, px, alpha: alpha * 0.34 })
    gl.uniform2i(this.points.place('grid'), ...grid)
    gl.drawArrays(gl.POINTS, 0, grid[0] * grid[1])
    gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA)
    gl.bindVertexArray(stage.quad)
  }
}

// ---- The song on its clip --------------------------------------------------------------

/** The names of the four shapes, in the order the shader has them. */
export const SHAPES = ['crescendo', 'decrescendo', 'swell', 'dip']
export const DEPTH = 18

const slow = (x) => (x < 0.5 ? 4 * x * x * x : 1 - (-2 * x + 2) ** 3 / 2)
/** How many decibels a shape takes away at this point of the clip, 0 to 1. The app works it out the same way. */
export function taken(shape, x) {
  const k = shape === 'crescendo' ? slow(x) : shape === 'decrescendo' ? slow(1 - x) : shape === 'swell' ? slow(1 - Math.abs(x * 2 - 1)) : shape === 'dip' ? 1 - slow(1 - Math.abs(x * 2 - 1)) : 1
  return (k - 1) * DEPTH
}

const SPREAD = `#version 300 es
layout(location = 0) in vec2 a;
uniform vec2 view; uniform vec4 box;
out vec2 p;
void main() {
  p = a * box.zw;
  vec2 s = (box.xy + p) / view;
  gl_Position = vec4(s.x * 2.0 - 1.0, 1.0 - s.y * 2.0, 0.0, 1.0);
}`
const WAVE = `#version 300 es
precision highp float;
in vec2 p; out vec4 o;
uniform vec4 box, shape; uniform float px, one, alpha, count; uniform sampler2D song;
float slow(float x) { return x < 0.5 ? 4.0 * x * x * x : 1.0 - pow(-2.0 * x + 2.0, 3.0) / 2.0; }
float level(float x) {
  float hill = slow(1.0 - abs(x * 2.0 - 1.0));
  return ${DEPTH.toFixed(1)} * dot(shape, vec4(slow(x), slow(1.0 - x), hill, 1.0 - hill) - 1.0);
}
float lineAt(float x) { return box.w * (1.0 - (clamp(level(x), -36.0, 12.0) + 36.0) / 48.0); }
void main() {
  float x = p.x / box.z, wide = count / box.z * px;
  int from = int(x * count), last = int(count) - 1;
  float peak = 0.0, body = 0.0, n = 0.0;
  for (int i = 0; i < 6; i++) {
    if (i > 0 && float(i) >= wide) break;
    vec2 s = texelFetch(song, ivec2(min(from + i, last), 0), 0).rg;
    peak = max(peak, s.r); body += s.g; n += 1.0;
  }
  float gain = pow(10.0, level(x) / 20.0), size = box.w * 0.5 - one;
  float up = abs(p.y - box.w * 0.5);
  float a = clamp((pow(min(1.0, peak * gain), 0.72) * size - up) / px + 0.5, 0.0, 1.0) * 0.5;
  float b = clamp((pow(min(1.0, body / n * gain), 0.72) * size - up) / px + 0.5, 0.0, 1.0) * 0.78;
  float c = a + b * (1.0 - a);
  // The volume line, as wide where it is steep as where it is flat.
  float y = lineAt(x), slope = (lineAt(min(1.0, x + 0.002)) - lineAt(max(0.0, x - 0.002))) / (0.004 * box.z);
  float d = abs(p.y - y) / sqrt(1.0 + slope * slope);
  c = max(c, clamp((0.625 * one - d) / px + 0.5, 0.0, 1.0));
  o = vec4(vec3(c), c) * alpha;
}`

export class Wave {
  constructor(stage, song) {
    this.stage = stage
    const { gl } = stage
    this.draws = program(gl, SPREAD, WAVE, 'The sound')
    const read = (s) => Uint8Array.from(atob(s), (c) => c.charCodeAt(0))
    const [peak, rms] = [read(song.peak), read(song.rms)]
    this.count = Math.min(peak.length, 2048)
    const both = new Uint8Array(this.count * 2)
    for (let i = 0; i < this.count; i++) both.set([peak[i], rms[i]], i * 2)
    this.loud = rms
    this.per = song.per
    this.tex = gl.createTexture()
    gl.bindTexture(gl.TEXTURE_2D, this.tex)
    gl.pixelStorei(gl.UNPACK_ALIGNMENT, 1)
    gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, false)
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RG8, this.count, 1, 0, gl.RG, gl.UNSIGNED_BYTE, both)
    gl.pixelStorei(gl.UNPACK_ALIGNMENT, 4)
    for (const [k, v] of [[gl.TEXTURE_MIN_FILTER, gl.NEAREST], [gl.TEXTURE_MAG_FILTER, gl.NEAREST], [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE]]) gl.texParameteri(gl.TEXTURE_2D, k, v)
  }

  /** `shape` says how much there is of each of the four shapes, so that one can turn into another. */
  draw(box, shape, alpha = 1) {
    if (alpha <= 0.002) return
    const { stage, stage: { gl } } = this
    stage.back()
    this.draws.use().set({ view: [stage.w, stage.h], box: stage.put(box), shape, one: stage.cam.s, px: 1 / stage.dpr, alpha, count: this.count, song: { tex: this.tex } })
    gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4)
  }

  /** How loud the song is at a moment, 0 to 1. */
  at(t) {
    return (this.loud[Math.floor(t * this.per) % this.loud.length] ?? 0) / 255
  }
}
