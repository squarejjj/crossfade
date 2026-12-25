// The room behind everything: a wall with a lamp on it, and whatever hangs there on the day. It is the start
// screen of the app, painted by the same code.

import { paintScene } from './scenes.js'
import { program } from './stage.js'

const FULL = `#version 300 es
layout(location = 0) in vec2 pos; out vec2 v;
void main() { v = vec2(pos.x, 1.0 - pos.y); gl_Position = vec4(pos * 2.0 - 1.0, 0.0, 1.0); }`

const WALL = `#version 300 es
precision highp float;
in vec2 v;
uniform vec2 size; uniform bool day; uniform float time, water;
uniform vec3 top, foot, lamp, sun; uniform vec4 reach;
out vec4 o;

float hash(vec2 p) { p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); }
float noise(vec2 p) {
  vec2 i = floor(p), f = fract(p);
  f = f * f * (3.0 - 2.0 * f);
  return mix(mix(hash(i), hash(i + vec2(1, 0)), f.x), mix(hash(i + vec2(0, 1)), hash(i + vec2(1, 1)), f.x), f.y);
}
float pane(vec2 p, vec2 c, vec2 b, float s) { vec2 q = abs(p - c) - b; return smoothstep(s, -s, max(q.x, q.y)); }

// Light that came through moving water: the bright lines where two sheets of ripples meet.
float cells(vec2 p, float t) {
  vec2 i = floor(p), f = fract(p);
  float a = 9.0, b = 9.0;
  for (int x = -1; x <= 1; x++) for (int y = -1; y <= 1; y++) {
    vec2 g = vec2(float(x), float(y));
    vec2 h = vec2(hash(i + g), hash(i + g + 17.3));
    vec2 d = g + 0.5 + 0.42 * sin(t + 6.2831 * h) - f;
    float l = dot(d, d);
    if (l < a) { b = a; a = l; } else if (l < b) b = l;
  }
  return sqrt(b) - sqrt(a);
}
float ripples(vec2 p, float t) {
  p += 0.35 * vec2(noise(p * 1.3 + t * 0.21), noise(p * 1.3 - t * 0.17 + 9.0));
  float a = 1.0 - smoothstep(0.0, 0.30, cells(p, t * 0.7));
  float b = 1.0 - smoothstep(0.0, 0.24, cells(p * 1.37 + 4.7, -t * 0.55));
  return a * a * 0.55 + b * b * 0.4 + a * b * 0.7;
}

void main() {
  vec2 p = v * size;
  vec3 wall = mix(top, foot, smoothstep(0.0, 1.0, v.y));
  wall *= 1.0 + (noise(p / 210.0) - 0.5) * 0.045 + (noise(p / 38.0) - 0.5) * 0.012;
  vec2 q = (v - reach.xy) / reach.zw;
  wall += exp(-dot(q, q) * 1.9) * lamp;
  if (day) {
    // Daylight through a window, falling across the wall at a slant.
    vec2 s = p - vec2(size.x * 0.60, size.y * 0.42);
    s.x += s.y * 0.46;
    s.y += s.x * 0.10;
    float blur = 18.0 + 16.0 * v.y, w = size.x * 0.30, h = size.y * 0.38, lit = 0.0;
    for (int i = -1; i < 2; i += 2) for (int j = -1; j < 2; j += 2) lit += pane(s, vec2(float(i) * w * 0.52, float(j) * h * 0.52), vec2(w * 0.485, h * 0.485), blur);
    wall += min(lit, 1.0) * sun;
  }
  if (water > 0.0) {
    vec2 w = p / 128.0;
    w.y *= 1.35;
    float far = mix(1.0, 0.35, smoothstep(0.35, 1.0, v.y));
    wall += ripples(w, time * 0.55) * far * water * (day ? vec3(0.15, 0.155, 0.13) : vec3(0.07, 0.20, 0.23));
  }
  o = vec4(wall, 1.0);
}`

/** What hangs in front of the wall goes up and out of sight. A little grain keeps the wall free of bands. */
const JOIN = `#version 300 es
precision highp float;
in vec2 v; uniform sampler2D wall, art; uniform float up;
out vec4 o;
float hash(vec2 p) { return fract(sin(dot(p, vec2(12.9898, 78.233))) * 43758.5453); }
void main() {
  vec3 c = texture(wall, vec2(v.x, 1.0 - v.y)).rgb;
  vec4 a = v.y + up < 1.0 ? texture(art, vec2(v.x, v.y + up)) : vec4(0.0);
  c = c * (1.0 - a.a) + a.rgb;
  o = vec4(c + (hash(gl_FragCoord.xy) - 0.5) / 120.0, 1.0);
}`

const SPRITE = `#version 300 es
layout(location = 0) in vec2 pos; layout(location = 1) in vec4 place; layout(location = 2) in vec2 turn;
layout(location = 3) in vec4 uv; layout(location = 4) in vec4 tint; layout(location = 5) in float hung;
uniform vec2 size; uniform float up;
out vec2 t; out vec4 c; out float add;
void main() {
  vec2 q = (pos - 0.5) * place.zw;
  float s = sin(turn.x), k = cos(turn.x);
  q = vec2(q.x * k - q.y * s, q.x * s + q.y * k) + place.xy - vec2(0.0, up * hung);
  gl_Position = vec4(q.x / size.x * 2.0 - 1.0, 1.0 - q.y / size.y * 2.0, 0.0, 1.0);
  t = mix(uv.xy, uv.zw, pos);
  c = tint;
  add = turn.y;
}`
const SHOW = `#version 300 es
precision highp float;
in vec2 t; in vec4 c; in float add; uniform sampler2D atlas;
out vec4 o;
void main() { vec4 k = texture(atlas, t) * c.a; o = vec4(k.rgb * c.rgb, k.a * (1.0 - add)); }`

const FLOATS = 15
const MOST = 2400
const WHITE = [1, 1, 1]

/** Collects the small things that move, for one drawing. */
class Pen {
  data = new Float32Array(FLOATS * MOST)
  count = 0
  /** 1 for what hangs in the room and goes up with it. */
  hung = 0

  clear() {
    this.count = 0
    this.hung = 0
  }
  put(s, x, y, w, h, turn = 0, alpha = 1, add = 0, tint = WHITE) {
    if (this.count >= MOST || alpha <= 0.002) return
    this.data.set([x, y, w, h, turn, add, s.u0, s.v0, s.u1, s.v1, tint[0], tint[1], tint[2], alpha, this.hung], this.count++ * FLOATS)
  }
}

export class Room {
  constructor(canvas) {
    this.canvas = canvas
    const gl = (this.gl = canvas.getContext('webgl2', { alpha: false, antialias: false, depth: false, powerPreference: 'low-power' }))
    if (!gl) throw new Error('This browser has no WebGL 2.')
    this.pen = new Pen()
    this.wall = program(gl, FULL, WALL, 'The wall')
    this.join = program(gl, FULL, JOIN, 'The room')
    this.show = program(gl, SPRITE, SHOW, 'The small things')
    const corners = gl.createBuffer()
    gl.bindBuffer(gl.ARRAY_BUFFER, corners)
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([0, 0, 1, 0, 0, 1, 1, 1]), gl.STATIC_DRAW)
    const reads = () => {
      const a = gl.createVertexArray()
      gl.bindVertexArray(a)
      gl.bindBuffer(gl.ARRAY_BUFFER, corners)
      gl.enableVertexAttribArray(0)
      gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0)
      return a
    }
    this.quad = reads()
    this.many = reads()
    this.buffer = gl.createBuffer()
    gl.bindBuffer(gl.ARRAY_BUFFER, this.buffer)
    gl.bufferData(gl.ARRAY_BUFFER, this.pen.data.byteLength, gl.DYNAMIC_DRAW)
    for (const [i, [n, from]] of [[4, 0], [2, 4], [4, 6], [4, 10], [1, 14]].entries()) {
      gl.enableVertexAttribArray(i + 1)
      gl.vertexAttribPointer(i + 1, n, gl.FLOAT, false, FLOATS * 4, from * 4)
      gl.vertexAttribDivisor(i + 1, 1)
    }
    const texture = () => {
      const t = gl.createTexture()
      gl.bindTexture(gl.TEXTURE_2D, t)
      for (const [k, v] of [[gl.TEXTURE_MIN_FILTER, gl.LINEAR], [gl.TEXTURE_MAG_FILTER, gl.LINEAR], [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE]]) gl.texParameteri(gl.TEXTURE_2D, k, v)
      return t
    }
    this.wallTex = texture()
    this.artTex = texture()
    this.atlasTex = texture()
    this.wallBox = gl.createFramebuffer()
    this.key = ''
    this.time = 0
  }

  /** Paints the room for a season, or for an ordinary day. `floor` is where things that hang should end. */
  dress(season, { w, h, dpr, floor, day = false }) {
    const key = [season, w, h, dpr, floor, day].join()
    if (key === this.key) return
    this.key = key
    Object.assign(this, { season, w, h, time: 0 })
    this.canvas.width = Math.round(w * dpr)
    this.canvas.height = Math.round(h * dpr)
    const scene = (this.scene = paintScene(season, { day, w, h, floor, dpr, date: new Date() }))
    const { gl } = this
    gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, true)
    const send = (tex, picture) => {
      gl.bindTexture(gl.TEXTURE_2D, tex)
      if (picture) gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, picture)
      else gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, 1, 1, 0, gl.RGBA, gl.UNSIGNED_BYTE, new Uint8Array(4))
    }
    send(this.artTex, scene.art)
    send(this.atlasTex, scene.atlas?.canvas)
    gl.generateMipmap(gl.TEXTURE_2D)
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR)
    gl.bindTexture(gl.TEXTURE_2D, this.wallTex)
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, Math.round(w), Math.round(h), 0, gl.RGBA, gl.UNSIGNED_BYTE, null)
    gl.bindFramebuffer(gl.FRAMEBUFFER, this.wallBox)
    gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, this.wallTex, 0)
    gl.bindFramebuffer(gl.FRAMEBUFFER, null)
    this.fresh = true
  }

  /** Lets the snow fall for a while, so that a picture that stands still has some in it. */
  settle(seconds = 8) {
    if (!this.scene?.step) return
    for (let i = 0; i < seconds * 60; i++) {
      this.pen.clear()
      this.scene.step(this.pen, (this.time += 1 / 60), 1 / 60)
    }
  }

  /** `up` lifts what hangs in the room, in points. */
  draw(dt, up = 0) {
    const { gl, scene, w, h } = this
    if (!scene || gl.isContextLost()) return
    this.time += dt
    gl.disable(gl.BLEND)
    gl.bindVertexArray(this.quad)
    // The wall itself only changes when there is water in front of it.
    if (this.fresh || scene.water) {
      this.fresh = false
      gl.bindFramebuffer(gl.FRAMEBUFFER, this.wallBox)
      gl.viewport(0, 0, Math.round(w), Math.round(h))
      this.wall.use().set({ size: [w, h], day: scene.day, time: this.time, water: scene.water ?? 0, top: scene.wall[0], foot: scene.wall[1], lamp: scene.lamp, sun: scene.sun, reach: scene.reach })
      gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4)
      gl.bindFramebuffer(gl.FRAMEBUFFER, null)
    }
    gl.viewport(0, 0, this.canvas.width, this.canvas.height)
    this.join.use().set({ wall: { tex: this.wallTex }, art: { tex: this.artTex }, up: up / h })
    gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4)
    if (!scene.step) return
    if (dt) {
      this.pen.clear()
      scene.step(this.pen, this.time, dt)
    }
    const { count, data } = this.pen
    if (!count) return
    gl.enable(gl.BLEND)
    gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA)
    gl.bindVertexArray(this.many)
    gl.bindBuffer(gl.ARRAY_BUFFER, this.buffer)
    gl.bufferSubData(gl.ARRAY_BUFFER, 0, data, 0, count * FLOATS)
    this.show.use().set({ size: [w, h], up, atlas: { tex: this.atlasTex } })
    gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, count)
  }
}
