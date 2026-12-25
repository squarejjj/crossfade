// The picture in the viewer. Plays the clips and draws the app's own transitions, moving backgrounds and
// filters over them, with the same small programs that the app uses.

import { BACKGROUNDS, FILTERS, HELP, TRANSITIONS } from './looks.js'
import { program } from './stage.js'

const FULL = `#version 300 es
layout(location = 0) in vec2 a;
out vec2 vUV;
void main() { vUV = a; gl_Position = vec4(a * 2.0 - 1.0, 0.0, 1.0); }`

const HEAD = `#version 300 es
precision highp float;
precision highp sampler3D;
in vec2 vUV;
out vec4 frag;
`
const LOOK = `${HEAD}
uniform sampler2D tex; uniform sampler3D one, two; uniform bool hasOne, hasTwo; uniform float cut, fade; uniform vec4 uv;
vec3 through(sampler3D t, vec3 c) { return texture(t, clamp(c, 0.0, 1.0) * (32.0 / 33.0) + 0.5 / 33.0).rgb; }
void main() {
  vec3 c = texture(tex, mix(uv.xy, uv.zw, vUV)).rgb;
  vec3 a = hasOne ? through(one, c) : c;
  vec3 b = hasTwo ? through(two, c) : c;
  frag = vec4(mix(a, mix(a, b, fade), step(vUV.x, cut)), 1.0);
}`
/** Colour in the upper half of the video and how solid it is in the lower half, put on whatever is there already. */
const OVER = `${HEAD}
uniform sampler2D tex; uniform float alpha; uniform vec4 uv;
void main() {
  vec2 q = mix(uv.xy, uv.zw, vUV);
  vec3 c = texture(tex, vec2(q.x, 0.5 + q.y * 0.5)).rgb;
  float a = texture(tex, vec2(q.x, q.y * 0.5)).r;
  a = smoothstep(0.02, 0.98, a) * alpha;
  frag = vec4(min(c, 1.0) * a, a);
}`

const uniforms = (settings) => Object.entries(settings).map(([k, v]) => `uniform ${Array.isArray(v) ? 'vec3' : typeof v === 'boolean' ? 'bool' : 'float'} ${k};`).join('\n')
const asTransition = (x) => `${HEAD}${HELP}
uniform sampler2D uFrom, uTo;
vec4 getFromColor(vec2 uv) { return textureLod(uFrom, uv, 0.0); }
vec4 getToColor(vec2 uv) { return textureLod(uTo, uv, 0.0); }
vec4 getFromBlur(vec2 uv, float amount) { return softly(uFrom, uv, amount); }
vec4 getToBlur(vec2 uv, float amount) { return softly(uTo, uv, amount); }
${uniforms(x.settings)}
${x.code}
void main() { frag = clamp(transition(vUV), 0.0, 1.0); }`
const asBackground = (x) => `${HEAD}${HELP}
${uniforms(x.settings)}
${x.code}
void main() { vec4 c = clamp(generate(vUV), 0.0, 1.0); frag = vec4(c.rgb * c.a, c.a); }`

const byId = (list) => new Map(list.map((x) => [x.id, x]))
const transitions = byId(TRANSITIONS)
const backgrounds = byId(BACKGROUNDS)
const filters = byId(FILTERS)

// ---- Filters: a recipe becomes a cube of colours ---------------------------------------

const clamp01 = (v) => (v < 0 ? 0 : v > 1 ? 1 : v)
const smooth = (a, b, v) => {
  const t = clamp01((v - a) / (b - a))
  return t * t * (3 - 2 * t)
}
function hueOf(r, g, b) {
  const max = Math.max(r, g, b)
  const d = max - Math.min(r, g, b)
  if (d < 1e-6) return [0, 0, max]
  const h = max === r ? ((g - b) / d + 6) % 6 : max === g ? (b - r) / d + 2 : (r - g) / d + 4
  return [h * 60, d / max, max]
}
function fromHue(h, s, v) {
  const c = (n) => {
    const k = (n + h / 60) % 6
    return v - v * s * Math.max(0, Math.min(k, 4 - k, 1))
  }
  return [c(5), c(3), c(1)]
}
function cook(recipe, r0, g0, b0) {
  let c = [r0, g0, b0]
  if (recipe.hues) {
    let [h, s, v] = hueOf(...c)
    for (const [center, width, shift, scale, light] of recipe.hues) {
      const d = Math.abs(((h - center + 540) % 360) - 180)
      const k = (1 - smooth(width * 0.4, width, d)) * smooth(0.02, 0.55, s)
      h = (h + shift * k + 360) % 360
      s = clamp01(s * (1 + (scale - 1) * k))
      v = clamp01(v * (1 + light * k * 2))
    }
    c = fromHue(h, s, v)
  }
  const gain = recipe.gain ?? [1, 1, 1]
  const lift = recipe.lift ?? [0, 0, 0]
  const gamma = recipe.gamma ?? [1, 1, 1]
  c = c.map((v, i) => Math.pow(clamp01(v * gain[i] + lift[i] * (1 - v)), 1 / gamma[i]))
  if (recipe.contrast) {
    const k = recipe.contrast
    c = c.map((v) => (k > 0 ? v + (smooth(0, 1, v) - v) * k * 1.25 : 0.5 + (v - 0.5) * (1 + k)))
  }
  let y = 0.2126 * c[0] + 0.7152 * c[1] + 0.0722 * c[2]
  if (recipe.mono) {
    y = clamp01(c[0] * recipe.mono[0] + c[1] * recipe.mono[1] + c[2] * recipe.mono[2])
    c = (recipe.tone ?? [1, 1, 1]).map((t) => clamp01(Math.pow(y, 1 / t)))
  } else if (recipe.sat !== undefined) c = c.map((v) => clamp01(y + (v - y) * recipe.sat))
  const push = (tint, k) => {
    // Colour goes in at the same brightness, so a tint never lightens or darkens the shot.
    const ty = 0.2126 * tint[0] + 0.7152 * tint[1] + 0.0722 * tint[2]
    c = c.map((v, i) => clamp01(v + (tint[i] - ty) * k * tint[3] * 1.3))
  }
  if (recipe.shadows) push(recipe.shadows, Math.pow(1 - y, 1.7) * smooth(-0.05, 0.18, y))
  if (recipe.highlights) push(recipe.highlights, Math.pow(y, 1.3) * (1 - smooth(0.93, 1.02, y) * 0.6))
  if (recipe.fade) c = c.map((v) => recipe.fade + v * (1 - recipe.fade * 1.25))
  return c
}
function cubeOf(recipe) {
  const n = 33
  const data = new Uint8Array(n ** 3 * 4)
  let o = 0
  for (let b = 0; b < n; b++) for (let g = 0; g < n; g++) for (let r = 0; r < n; r++) {
    for (const v of cook(recipe, r / (n - 1), g / (n - 1), b / (n - 1))) data[o++] = Math.round(clamp01(v) * 255)
    data[o++] = 255
  }
  return data
}

// ---- The film --------------------------------------------------------------------------

export class Film {
  constructor(stage, w = 1280, h = 720) {
    this.stage = stage
    const gl = (this.gl = stage.gl)
    this.reels = new Map()
    this.programs = new Map()
    this.cubes = new Map()
    this.out = this.target(w, h)
    this.look = program(gl, FULL, LOOK, 'The filter')
    this.top = program(gl, FULL, OVER, 'The graphic')
    this.parallel = gl.getExtension('KHR_parallel_shader_compile')
    this.awake = true
  }

  texture() {
    const { gl } = this
    const t = gl.createTexture()
    gl.bindTexture(gl.TEXTURE_2D, t)
    for (const [k, v] of [[gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR], [gl.TEXTURE_MAG_FILTER, gl.LINEAR], [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE]]) gl.texParameteri(gl.TEXTURE_2D, k, v)
    return t
  }

  target(w, h) {
    const { gl } = this
    const tex = this.texture()
    gl.texStorage2D(gl.TEXTURE_2D, Math.floor(Math.log2(Math.max(w, h))) + 1, gl.RGBA8, w, h)
    const box = gl.createFramebuffer()
    gl.bindFramebuffer(gl.FRAMEBUFFER, box)
    gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, tex, 0)
    gl.bindFramebuffer(gl.FRAMEBUFFER, null)
    return { tex, box, w, h }
  }

  // ---- Clips -------------------------------------------------------------------------

  /** Gets a clip ready. Its first frame comes as a picture, so there is something to see at once. */
  reel(name) {
    let r = this.reels.get(name)
    if (r) return r
    r = { name, tex: null, video: null, fresh: false, live: false, w: 16, h: 9, at: -1 }
    this.reels.set(name, r)
    const file = (end) => new URL(`../media/film/${name}.${end}`, import.meta.url).href
    fetch(file('webp')).then((x) => (x.ok ? x.blob() : Promise.reject(new Error(`${x.status}`)))).then((b) => createImageBitmap(b, { imageOrientation: 'flipY', colorSpaceConversion: 'none' })).then((image) => {
      if (!r.moving) this.send(r, image, false)
      image.close()
    }).catch((e) => console.warn(name, e))
    const v = document.createElement('video')
    Object.assign(v, { muted: true, loop: true, playsInline: true, preload: 'auto', disableRemotePlayback: true })
    v.setAttribute('muted', '')
    v.setAttribute('playsinline', '')
    v.src = file('mp4')
    r.video = v
    if ('requestVideoFrameCallback' in v) {
      const next = () => {
        r.fresh = true
        v.requestVideoFrameCallback(next)
      }
      v.requestVideoFrameCallback(next)
    } else r.watch = true
    v.addEventListener('seeked', () => (r.fresh = true))
    return r
  }

  send(r, source, flip = true) {
    const { gl } = this
    r.tex ??= this.texture()
    gl.bindTexture(gl.TEXTURE_2D, r.tex)
    gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, flip)
    gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false)
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, gl.RGBA, gl.UNSIGNED_BYTE, source)
    gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, false)
    gl.generateMipmap(gl.TEXTURE_2D)
    r.w = source.videoWidth || source.width
    r.h = source.videoHeight || source.height
  }

  /** These clips play, and all others rest. */
  play(names) {
    if (this.awake) for (const n of names) {
      const r = this.reel(n)
      if (!r.live || r.video.paused) {
        r.live = true
        r.video.play().catch(() => {})
      }
    }
    for (const r of this.reels.values()) if (r.live && (!this.awake || !names.includes(r.name))) {
      r.live = false
      r.video.pause()
    }
  }

  /** Holds a clip still at a moment. Asks for the next one only when the last has arrived. */
  hold(name, t) {
    const r = this.reel(name)
    if (r.live) {
      r.live = false
      r.video.pause()
    }
    const v = r.video
    if (v.readyState < 1 || v.seeking || !v.duration) return
    const at = ((t % v.duration) + v.duration) % v.duration
    if (Math.abs(at - r.at) < 1 / 60) return
    r.at = at
    v.currentTime = at
  }

  /** Takes over the newest frame of every clip that has one. Call once before drawing. */
  tick() {
    for (const r of this.reels.values()) {
      const v = r.video
      if (r.watch && v.readyState > 1 && v.currentTime !== r.seen) {
        r.seen = v.currentTime
        r.fresh = true
      }
      if (!r.fresh || v.readyState < 2) continue
      r.fresh = false
      r.moving = true
      this.send(r, v)
    }
  }

  tex(name) {
    return this.reel(name).tex
  }

  /** How far a clip has got, in seconds. */
  time(name) {
    return this.reel(name).video.currentTime || 0
  }

  ready(name) {
    return !!this.reel(name).tex
  }

  // ---- What the app can do to them -----------------------------------------------------

  /** Starts to compile without waiting for it. */
  warm(kind, id) {
    const key = `${kind}:${id}`
    if (this.programs.has(key)) return this.programs.get(key)
    const x = (kind === 'transition' ? transitions : backgrounds).get(id)
    if (!x) return null
    const p = program(this.gl, FULL, kind === 'transition' ? asTransition(x) : asBackground(x), x.name)
    p.settings = x.settings
    this.programs.set(key, p)
    return p
  }

  into(t) {
    const { gl } = this
    this.stage.away = true
    gl.bindFramebuffer(gl.FRAMEBUFFER, t.box)
    gl.viewport(0, 0, t.w, t.h)
    gl.bindVertexArray(this.stage.quad)
    gl.disable(gl.BLEND)
  }

  common(t, progress, time) {
    return { time, progress, ratio: t.w / t.h, resolution: [t.w, t.h], seed: 0.37, uLodBias: Math.log2(Math.min(t.w, t.h) / 1080) }
  }

  transition(id, from, to, progress, time, t = this.out) {
    const p = this.warm('transition', id)
    const [a, b] = [this.tex(from), this.tex(to)]
    if (!p || !a || !b) return a ?? b
    this.into(t)
    p.use().set({ uFrom: { tex: a }, uTo: { tex: b }, ...this.common(t, progress, time), ...p.settings })
    this.gl.drawArrays(this.gl.TRIANGLE_STRIP, 0, 4)
    return t.tex
  }

  background(id, time, t = this.out) {
    const p = this.warm('background', id)
    if (!p) return null
    this.into(t)
    p.use().set({ ...this.common(t, (time / 10) % 1, time), ...p.settings })
    this.gl.drawArrays(this.gl.TRIANGLE_STRIP, 0, 4)
    return t.tex
  }

  /** The same on one of the sixteen fields of a wall. */
  tile(t, id, time, column, row) {
    const p = this.warm('background', id)
    if (!p) return
    this.field(t, column, row)
    p.use().set({ ...this.common({ w: t.w / 4, h: t.h / 4 }, (time / 10) % 1, time), ...p.settings })
    this.gl.drawArrays(this.gl.TRIANGLE_STRIP, 0, 4)
  }
  graphicOn(t, name, uv, column, row) {
    if (!this.tex(name)) return
    this.field(t, column, row)
    this.lay(name, uv, 1)
  }
  field(t, column, row) {
    this.into(t)
    this.gl.viewport((column * t.w) / 4, ((3 - row) * t.h) / 4, t.w / 4, t.h / 4)
  }

  /** A graphic on top of what was drawn last. */
  graphic(name, uv = [0, 0, 1, 1], alpha = 1, t = this.out) {
    if (!this.tex(name)) return
    this.into(t)
    this.lay(name, uv, alpha)
  }
  lay(name, uv, alpha) {
    const { gl } = this
    gl.enable(gl.BLEND)
    gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA)
    this.top.use().set({ tex: { tex: this.tex(name) }, uv, alpha })
    gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4)
  }

  cube(id) {
    if (!id || !filters.has(id)) return null
    if (!this.cubes.has(id)) {
      const { gl } = this
      const t = gl.createTexture()
      gl.bindTexture(gl.TEXTURE_3D, t)
      gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false)
      gl.texImage3D(gl.TEXTURE_3D, 0, gl.RGBA8, 33, 33, 33, 0, gl.RGBA, gl.UNSIGNED_BYTE, cubeOf(filters.get(id).recipe))
      for (const [k, v] of [[gl.TEXTURE_MIN_FILTER, gl.LINEAR], [gl.TEXTURE_MAG_FILTER, gl.LINEAR], [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_R, gl.CLAMP_TO_EDGE]]) gl.texParameteri(gl.TEXTURE_3D, k, v)
      this.cubes.set(id, t)
    }
    return this.cubes.get(id)
  }

  /** One filter up to `cut`, seen from the left, and another behind it. */
  filtered(name, one, two, cut, { fade = 1, uv = [0, 0, 1, 1], t = this.out } = {}) {
    const tex = this.tex(name)
    if (!tex) return null
    const [a, b] = [this.cube(one), this.cube(two)]
    this.none ??= this.cube(FILTERS[0].id)
    this.into(t)
    this.look.use().set({ tex: { tex }, one: { cube: a ?? this.none }, two: { cube: b ?? this.none }, hasOne: !!a, hasTwo: !!b, cut, fade, uv })
    this.gl.drawArrays(this.gl.TRIANGLE_STRIP, 0, 4)
    return t.tex
  }

  /** Makes the small copies that blurs and faraway pictures need. */
  shrink(t = this.out) {
    this.gl.bindTexture(this.gl.TEXTURE_2D, t.tex)
    this.gl.generateMipmap(this.gl.TEXTURE_2D)
  }

  sleep() {
    this.awake = false
    this.play([])
  }
  wake() {
    this.awake = true
  }
}

export { BACKGROUNDS, FILTERS, TRANSITIONS }
