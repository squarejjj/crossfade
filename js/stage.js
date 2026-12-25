// Draws the app's window on the wall: pieces of real pictures of it, the film in its viewer, and whatever
// moves on top. All places are in the window's own points and go through the camera on their way to the screen.

const QUAD = `#version 300 es
layout(location = 0) in vec2 a;
uniform vec2 view; uniform vec4 box; uniform float pad;
out vec2 p;
void main() {
  p = a * (box.zw + 2.0 * pad) - pad;
  vec2 s = (box.xy + p) / view;
  gl_Position = vec4(s.x * 2.0 - 1.0, 1.0 - s.y * 2.0, 0.0, 1.0);
}`

const ROUND = `
float rounded(vec2 q, vec2 b, float r) { vec2 d = abs(q) - b + r; return length(max(d, 0.0)) + min(max(d.x, d.y), 0.0) - r; }
`

/** A picture, a colour, an outline or a shadow, all with round corners and clean edges. */
const PIECE = `#version 300 es
precision highp float;
in vec2 p; out vec4 o;
uniform vec4 box, uv, clip, tint; uniform vec2 fall; uniform float radius, clipRadius, alpha, px, bias, soft, line; uniform int kind; uniform sampler2D tex;
${ROUND}
void main() {
  float d = rounded(p - box.zw * 0.5, box.zw * 0.5, radius);
  float a = kind == 2 ? pow(1.0 - smoothstep(-soft, soft, d), 1.6) : clamp(0.5 - d / px, 0.0, 1.0);
  if (kind == 3) a *= clamp(0.5 + (d + line) / px, 0.0, 1.0);
  if (clip.z > 0.0) a *= clamp(0.5 - rounded(box.xy + p - clip.xy - clip.zw * 0.5, clip.zw * 0.5, clipRadius) / px, 0.0, 1.0);
  a *= alpha * mix(fall.x, fall.y, smoothstep(0.0, 1.0, p.y / box.w));
  o = kind == 0 ? texture(tex, mix(uv.xy, uv.zw, p / box.zw), bias) * a : vec4(tint.rgb * tint.a, tint.a) * a;
}`

/** The name of the app over the whole screen: one clip in its letters, and another around them. */
const NAME = `#version 300 es
precision highp float;
in vec2 p; out vec4 o;
uniform vec4 box, area, uv; uniform float k, lit; uniform sampler2D inside, around, mask;
void main() {
  vec2 q = mix(uv.xy, uv.zw, p / box.zw), m = (p - area.xy) / area.zw;
  float a = m == clamp(m, 0.0, 1.0) ? textureLod(mask, m, 0.0).a : 0.0;
  vec3 film = texture(inside, q).rgb;
  // The one around is kept dark, so that the letters stand out.
  vec3 back = mix(texture(around, q).rgb * 0.34 * lit, film, k);
  o = vec4(mix(back, mix(vec3(0.945, 0.949, 0.957), film, lit), a), 1.0);
}`

const EVEN = [1, 1]
export const colour = (hex, a = 1) => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255).concat(a)

export function program(gl, vert, frag, label = 'A shader') {
  const p = gl.createProgram()
  for (const [type, text] of [[gl.VERTEX_SHADER, vert], [gl.FRAGMENT_SHADER, frag]]) {
    const s = gl.createShader(type)
    gl.shaderSource(s, text)
    gl.compileShader(s)
    gl.attachShader(p, s)
  }
  gl.linkProgram(p)
  let places = null
  /** Where each uniform is. Asked for late, so that the browser may compile in the background. */
  const at = (name) => {
    if (!places) {
      if (!gl.getProgramParameter(p, gl.LINK_STATUS)) throw new Error(`${label} didn’t compile. ${gl.getAttachedShaders(p).map((s) => gl.getShaderInfoLog(s)).join(' ')}`)
      places = {}
      for (let i = 0; i < gl.getProgramParameter(p, gl.ACTIVE_UNIFORMS); i++) {
        const u = gl.getActiveUniform(p, i)
        places[u.name] = { place: gl.getUniformLocation(p, u.name), type: u.type }
      }
    }
    return places[name]
  }
  let units = 0
  return {
    place: (name) => at(name)?.place,
    use() {
      at('')
      gl.useProgram(p)
      units = 0
      return this
    },
    /** Sets whatever the shader has under these names. A texture is `{ tex }`, or `{ cube }` for a 3D one. */
    set(values) {
      for (const name in values) {
        const u = at(name)
        if (!u) continue
        const v = values[name]
        if (v?.tex || v?.cube) {
          gl.activeTexture(gl.TEXTURE0 + units)
          gl.bindTexture(v.cube ? gl.TEXTURE_3D : gl.TEXTURE_2D, v.tex ?? v.cube)
          gl.uniform1i(u.place, units++)
        } else if (u.type === gl.FLOAT) gl.uniform1f(u.place, v)
        else if (u.type === gl.INT || u.type === gl.BOOL || u.type === gl.SAMPLER_2D) gl.uniform1i(u.place, v)
        else if (u.type === gl.FLOAT_VEC2) gl.uniform2fv(u.place, v)
        else if (u.type === gl.FLOAT_VEC3) gl.uniform3fv(u.place, v)
        else gl.uniform4fv(u.place, v)
      }
      return this
    }
  }
}

export class Stage {
  constructor(canvas) {
    this.canvas = canvas
    const gl = canvas.getContext('webgl2', { alpha: true, premultipliedAlpha: true, antialias: false, depth: false, powerPreference: 'high-performance' })
    if (!gl) throw new Error('This browser has no WebGL 2.')
    this.gl = gl
    this.quad = gl.createVertexArray()
    gl.bindVertexArray(this.quad)
    gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer())
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([0, 0, 1, 0, 0, 1, 1, 1]), gl.STATIC_DRAW)
    gl.enableVertexAttribArray(0)
    gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0)
    this.piece = program(gl, QUAD, PIECE, 'The window')
    this.sign = program(gl, QUAD, NAME, 'The name')
    this.sheets = new Map()
    this.cam = { s: 1, x: 0, y: 0 }
    this.clip = null
    this.size(1, 1, 1)
  }

  size(w, h, dpr) {
    if (this.w === w && this.h === h && this.dpr === dpr) return
    Object.assign(this, { w, h, dpr })
    this.canvas.width = Math.round(w * dpr)
    this.canvas.height = Math.round(h * dpr)
  }

  begin() {
    const { gl } = this
    this.away = true
    this.back()
    gl.clearColor(0, 0, 0, 0)
    gl.clear(gl.COLOR_BUFFER_BIT)
    this.clip = null
  }

  /** The film draws into pictures of its own in between. Whoever draws on the screen after it calls this. */
  back() {
    if (!this.away) return
    this.away = false
    const { gl } = this
    gl.bindFramebuffer(gl.FRAMEBUFFER, null)
    gl.viewport(0, 0, this.canvas.width, this.canvas.height)
    gl.bindVertexArray(this.quad)
    gl.enable(gl.BLEND)
    gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA)
  }

  /** From the window's points to the screen. */
  put([x, y, w, h]) {
    const { s, x: cx, y: cy } = this.cam
    return [cx + x * s, cy + y * s, w * s, h * s]
  }

  draw(prog, box, values, pad = 1) {
    const { gl } = this
    this.back()
    prog.use().set({ view: [this.w, this.h], box, pad, px: 1 / this.dpr, clip: this.clip?.box ?? [0, 0, 0, 0], clipRadius: this.clip?.radius ?? 0, fall: EVEN, ...values })
    gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4)
  }

  /** A part of a picture. `from` is in the picture's own pixels, and everything else in the window's points. */
  picture(name, box, { from, alpha = 1, radius = 0, flat = false } = {}) {
    const sheet = this.sheets.get(name)
    if (!sheet?.tex || alpha <= 0.002) return false
    const [w, h] = [sheet.w, sheet.h]
    const [x, y, fw, fh] = from ?? [0, 0, w, h]
    const at = flat ? box : this.put(box)
    if (at[0] > this.w || at[1] > this.h || at[0] + at[2] < 0 || at[1] + at[3] < 0) return true
    const s = flat ? 1 : this.cam.s
    // A touch sharper than the graphics chip would choose, which keeps small words readable.
    this.draw(this.piece, at, { kind: 0, tex: { tex: sheet.tex }, uv: [x / w, y / h, (x + fw) / w, (y + fh) / h], radius: radius * s, alpha: alpha * (sheet.fade ?? 1), bias: -0.7 })
    return true
  }

  /** Any texture that is drawn bottom up, as the film is. */
  screen(tex, box, { alpha = 1, radius = 0, uv = [0, 1, 1, 0], flat = false, bias = 0 } = {}) {
    if (alpha <= 0.002) return
    const s = flat ? 1 : this.cam.s
    this.draw(this.piece, flat ? box : this.put(box), { kind: 0, tex: { tex }, uv, radius: radius * s, alpha, bias })
  }

  /** One colour. `line` draws only an outline this wide, and `fall` lets it fade from the top to the bottom. */
  fill(box, tint, { alpha = 1, radius = 0, line = 0, fall = EVEN, flat = false } = {}) {
    if (alpha <= 0.002) return
    const s = flat ? 1 : this.cam.s
    this.draw(this.piece, flat ? box : this.put(box), { kind: line ? 3 : 1, tint, radius: radius * s, alpha, line: line * s, fall })
  }

  shadow(box, { radius = 0, soft = 40, down = 20, alpha = 0.5 } = {}) {
    if (alpha <= 0.002) return
    const { s } = this.cam
    const [x, y, w, h] = this.put(box)
    this.draw(this.piece, [x, y + down * s, w, h], { kind: 2, tint: [0.01, 0.012, 0.02, 1], radius: radius * s, soft: soft * s, alpha }, soft * s)
  }

  /** Takes a title over from the page, with every letter in the place where the browser has put it. */
  spell(letters, font) {
    const { dpr } = this
    const [left, top] = ['left', 'top'].map((side) => Math.floor((Math.min(...letters.map((l) => l[side])) - 12) * dpr) / dpr)
    const [right, bottom] = ['right', 'bottom'].map((side) => Math.max(...letters.map((l) => l[side])) + 12)
    const s = this.paint('name', right - left, bottom - top, dpr, (c) => {
      c.font = font
      const { fontBoundingBoxAscent: up, fontBoundingBoxDescent: down } = c.measureText('x')
      for (const l of letters) c.fillText(l.text, l.left - left, (l.top + l.bottom + up - down) / 2 - top)
    })
    s.area = [left, top, s.w / dpr, s.h / dpr]
  }

  /** `k` is how far the clip around the letters has turned into the one in them. */
  name(inside, around, { k, lit, uv }) {
    const { gl, w, h } = this
    const { tex: mask, area } = this.sheets.get('name')
    const there = inside && around
    this.back()
    this.sign.use().set({ view: [w, h], box: [0, 0, w, h], pad: 0, area, uv, mask: { tex: mask }, inside: { tex: inside ?? mask }, around: { tex: around ?? mask }, k: there ? k : 0, lit: there ? lit : 0 })
    gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4)
  }

  /** Nothing drawn inside `job` goes over the edges of this box. */
  within(box, radius, job) {
    const was = this.clip
    this.clip = { box: this.put(box), radius: radius * this.cam.s }
    job()
    this.clip = was
  }

  /** A small drawing of our own that is used like a picture. */
  paint(name, w, h, k, draw) {
    const sheet = new OffscreenCanvas(Math.ceil(w * k), Math.ceil(h * k))
    const c = sheet.getContext('2d')
    c.scale(k, k)
    draw(c)
    const s = { tex: null, own: true, fade: 1 }
    this.gl.deleteTexture(this.sheets.get(name)?.tex ?? null)
    this.keep(s, sheet)
    this.sheets.set(name, s)
    return s
  }

  /** Words. `y` is the line they stand on. */
  write(text, [x, y], { size = 13, weight = 400, face = '-apple-system, system-ui, sans-serif', ink = '#fff', alpha = 1 } = {}) {
    if (alpha <= 0.002) return
    // Drawn at the size it is needed at, so it is as sharp as the text around it.
    const k = Math.max(1, Math.ceil(this.dpr * this.cam.s * 2) / 2)
    const key = `words:${text}|${size}|${weight}|${face}|${ink}|${k}`
    let s = this.sheets.get(key)
    if (!s) {
      const font = `${weight} ${size}px ${face}`
      this.ruler ??= new OffscreenCanvas(1, 1).getContext('2d')
      this.ruler.font = font
      const wide = this.ruler.measureText(text).width + 4
      s = this.paint(key, wide, size * 1.5, k, (c) => {
        c.font = font
        c.fillStyle = ink
        c.fillText(text, 2, size * 1.1)
      })
      s.wide = wide
      s.high = size * 1.5
      // Only so many are kept.
      this.lines ??= []
      this.lines.push(key)
      if (this.lines.length > 90) {
        const old = this.lines.shift()
        this.gl.deleteTexture(this.sheets.get(old)?.tex)
        this.sheets.delete(old)
      }
    }
    this.picture(key, [x - 2, y - size * 1.1, Math.ceil(s.wide * k) / k, Math.ceil(s.high * k) / k], { alpha })
  }

  // ---- Pictures --------------------------------------------------------------------

  /** Fetches pictures ahead of time. They are drawn as soon as they are there. */
  want(names) {
    for (const name of names) if (!this.sheets.has(name)) this.fetch(name)
  }

  has(name) {
    return !!this.sheets.get(name)?.tex
  }

  async fetch(name) {
    const sheet = { tex: null, w: 1, h: 1, fade: 0 }
    this.sheets.set(name, sheet)
    try {
      const blob = await (await fetch(new URL(`../media/${name}`, import.meta.url))).blob()
      const image = await createImageBitmap(blob, { premultiplyAlpha: 'premultiply', colorSpaceConversion: 'none' })
      this.keep(sheet, image)
      image.close()
    } catch (e) {
      // Another try the next time it is needed, for example when the network is back.
      setTimeout(() => this.sheets.delete(name), 4000)
      console.warn(name, e)
    }
  }

  keep(sheet, image) {
    const { gl } = this
    sheet.tex = gl.createTexture()
    sheet.w = image.width
    sheet.h = image.height
    gl.bindTexture(gl.TEXTURE_2D, sheet.tex)
    gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, false)
    gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, true)
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, image)
    gl.generateMipmap(gl.TEXTURE_2D)
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR)
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR)
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE)
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE)
    sheet.born = performance.now()
  }

  /** Lets go of pictures that belong to other parts of the page. */
  drop(keep) {
    for (const [name, sheet] of this.sheets) if (sheet.tex && !sheet.own && !keep.has(name)) {
      this.gl.deleteTexture(sheet.tex)
      this.sheets.delete(name)
    }
  }

  /** Pictures that arrive late fade in. */
  age(now) {
    for (const s of this.sheets.values()) if (s.tex && s.fade < 1) s.fade = Math.min(1, (now - s.born) / 260)
  }
}
