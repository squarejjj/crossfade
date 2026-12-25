// Everything on the start screen that is painted by hand: garlands, blossom, lanterns, the moon and the rest.

export const TAU = Math.PI * 2

/** Repeatable chance, so that a branch grows the same way every time the window is measured. */
export function dice(seed) {
  let s = seed >>> 0
  return () => {
    s = (s + 0x6d2b79f5) >>> 0
    let t = Math.imul(s ^ (s >>> 15), 1 | s)
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

const zoom = (c) => c.getTransform().a

/** Paints on a sheet of its own, which then lies over the rest with one soft shadow. */
export function layer(c, shadow, draw, blur = 0) {
  const k = zoom(c)
  const sheet = new OffscreenCanvas(c.canvas.width, c.canvas.height)
  const x = sheet.getContext('2d')
  x.setTransform(c.getTransform())
  draw(x)
  c.save()
  c.resetTransform()
  if (blur) c.filter = `blur(${blur * k}px)`
  if (shadow) {
    c.shadowColor = `rgb(14 18 30 / ${shadow})`
    c.shadowBlur = 16 * k
    c.shadowOffsetX = 9 * k
    c.shadowOffsetY = 17 * k
  }
  c.drawImage(sheet, 0, 0)
  c.restore()
}

/** A round light that fades out softly. `core` is how much of it is solid. */
export function glow(c, x, y, r, core = 0) {
  const g = c.createRadialGradient(x, y, 0, x, y, r)
  for (let i = 0; i <= 12; i++) {
    const u = Math.max(0, (i / 12 - core) / (1 - core))
    g.addColorStop(i / 12, `rgb(255 255 255 / ${Math.max(0, (Math.exp(-u * u * 4.6) - 0.01) / 0.99)})`)
  }
  c.fillStyle = g
  c.fillRect(x - r, y - r, r * 2, r * 2)
}

// ---- Christmas ------------------------------------------------------------------

/** A twig of fir. Its needles lie dark below and catch the light above, `shine` being the light. */
function sprig(c, x, y, a, long, ink, shine, rnd) {
  const [ca, sa] = [Math.cos(a), Math.sin(a)]
  const needles = Array.from({ length: Math.round(long / 1.7) }, (_, i) => {
    const s = (i + 0.5) / Math.round(long / 1.7)
    const side = i % 2 ? 1 : -1
    return { s, b: a + side * (0.95 - s * 0.5) + (rnd() - 0.5) * 0.36, l: 11.5 * (1 - s * 0.42) * (0.78 + rnd() * 0.44) }
  })
  for (const [shade, wide, up] of [[ink, 1.7, 0], [shine, 0.62, 0.7]]) {
    c.strokeStyle = shade
    c.lineWidth = wide
    c.beginPath()
    for (const { s, b, l } of needles) {
      const [px, py] = [x + ca * long * s, y + sa * long * s - up]
      c.moveTo(px, py)
      c.lineTo(px + Math.cos(b) * l, py + Math.sin(b) * l)
    }
    c.stroke()
  }
  c.strokeStyle = '#4a3a2a'
  c.lineWidth = 1
  c.beginPath()
  c.moveTo(x, y)
  c.lineTo(x + ca * long * 0.9, y + sa * long * 0.9)
  c.stroke()
}

/** A garland of fir in loops along the top. Tells where its lights sit, and its lowest and highest points. */
export function garland(c, w, day, rnd) {
  const n = Math.max(2, Math.round(w / 480))
  const span = w / n
  const hang = (x) => {
    const f = ((((x / span) % 1) + 1) % 1) * 2 - 1
    return 54 + 62 * (1 - f * f)
  }
  const slope = (x) => Math.atan((hang(x + 2) - hang(x - 2)) / 4)
  // Each layer is a dark green and the light on it, from the ones at the back to those in front.
  const greens = day ? [['#17382b', '#2f5f49'], ['#1c4634', '#3b7356'], ['#225540', '#4f8c69'], ['#2a6249', '#74ab84']] : [['#07160f', '#163a2b'], ['#0b2018', '#1e4a37'], ['#0f2b20', '#2c6148'], ['#143629', '#4a8064']]
  layer(c, day ? 0.3 : 0.55, (g) => {
    g.lineCap = 'round'
    for (const [pass, [ink, shine]] of greens.entries()) {
      const step = [4.2, 5, 6.4, 11][pass]
      for (let x = -30; x < w + 30; x += step) {
        const at = x + (rnd() - 0.5) * 9
        const along = slope(at) + (rnd() < 0.5 ? 0 : Math.PI)
        const out = (rnd() < 0.5 ? -1 : 1) * (0.28 + rnd() * (pass < 2 ? 1 : 0.75))
        const thick = 9 - pass
        sprig(g, at, hang(at) + (rnd() - 0.5) * thick, along + out, (pass < 2 ? 26 : 20) + rnd() * 12, ink, shine, rnd)
      }
    }
    // Red berries, in twos and threes.
    for (let x = 22; x < w; x += 58 + rnd() * 52) for (let i = 0; i < 3; i++) {
      const [bx, by, r] = [x + (rnd() - 0.5) * 13, hang(x) + (rnd() - 0.5) * 15, 2.6 + rnd() * 1.1]
      const shine = g.createRadialGradient(bx - r * 0.4, by - r * 0.4, 0, bx, by, r)
      shine.addColorStop(0, day ? '#ff8d86' : '#e4716c')
      shine.addColorStop(0.45, day ? '#cf3038' : '#a3262e')
      shine.addColorStop(1, '#6d141c')
      g.fillStyle = shine
      g.beginPath()
      g.arc(bx, by, r, 0, TAU)
      g.fill()
    }
  })
  const lights = []
  for (let x = 15; x < w; x += 37) lights.push({ x, y: hang(x) + (lights.length % 2 ? 9 : -5) })
  return { lights, low: Array.from({ length: n }, (_, i) => ({ x: (i + 0.5) * span, y: hang((i + 0.5) * span) })), high: Array.from({ length: n - 1 }, (_, i) => ({ x: (i + 1) * span, y: 54 })) }
}

export function bauble(c, x, y, drop, r, ink, day) {
  const cy = y + drop
  c.save()
  c.strokeStyle = day ? 'rgb(120 104 60 / 0.8)' : 'rgb(190 164 104 / 0.55)'
  c.lineWidth = 0.9
  c.beginPath()
  c.moveTo(x, y)
  c.lineTo(x, cy - r - 3)
  c.stroke()
  c.shadowColor = `rgb(10 14 26 / ${day ? 0.3 : 0.5})`
  c.shadowBlur = 20
  c.shadowOffsetX = 12
  c.shadowOffsetY = 22
  c.fillStyle = ink
  c.beginPath()
  c.arc(x, cy, r, 0, TAU)
  c.fill()
  c.shadowColor = 'transparent'
  // Dark at the edge, light where the window is, and a little light back from the wall below.
  const body = c.createRadialGradient(x - r * 0.38, cy - r * 0.44, r * 0.05, x, cy, r * 1.02)
  body.addColorStop(0, 'rgb(255 255 255 / 0.62)')
  body.addColorStop(0.3, 'rgb(255 255 255 / 0.1)')
  body.addColorStop(0.62, 'rgb(0 0 0 / 0.04)')
  body.addColorStop(1, `rgb(4 8 20 / ${day ? 0.5 : 0.66})`)
  c.fillStyle = body
  c.fill()
  const back = c.createRadialGradient(x + r * 0.3, cy + r * 0.62, 0, x + r * 0.3, cy + r * 0.62, r * 0.7)
  back.addColorStop(0, 'rgb(255 255 255 / 0.24)')
  back.addColorStop(1, 'rgb(255 255 255 / 0)')
  c.fillStyle = back
  c.fill()
  c.fillStyle = 'rgb(255 255 255 / 0.86)'
  c.beginPath()
  c.ellipse(x - r * 0.4, cy - r * 0.46, r * 0.17, r * 0.1, -0.7, 0, TAU)
  c.fill()
  const cap = c.createLinearGradient(x - 4, 0, x + 4, 0)
  cap.addColorStop(0, '#8a6a2a')
  cap.addColorStop(0.4, '#f1d692')
  cap.addColorStop(1, '#8a6a2a')
  c.fillStyle = cap
  c.beginPath()
  c.roundRect(x - r * 0.24, cy - r - 3, r * 0.48, 4.6, 1)
  c.fill()
  c.restore()
}

export function bow(c, x, y, s, day) {
  const [deep, mid, light] = day ? ['#8e1b24', '#c8303a', '#ea7a77'] : ['#5c1019', '#9c2029', '#cd5553']
  layer(c, day ? 0.28 : 0.5, (g) => {
    g.translate(x, y)
    g.scale(s, s)
    const satin = (x0, y0, x1, y1) => {
      const k = g.createLinearGradient(x0, y0, x1, y1)
      for (const [at, ink] of [[0, deep], [0.3, mid], [0.52, light], [0.72, mid], [1, deep]]) k.addColorStop(at, ink)
      return k
    }
    for (const m of [-1, 1]) {
      g.save()
      g.scale(m, 1)
      // A tail with a notch, then the loop, then the dark inside of the loop.
      g.fillStyle = satin(2, 6, 24, 30)
      g.beginPath()
      g.moveTo(1, 2)
      g.bezierCurveTo(8, 14, 9, 30, 21, 52)
      g.lineTo(24, 44)
      g.lineTo(33, 47)
      g.bezierCurveTo(23, 30, 20, 12, 7, 0)
      g.closePath()
      g.fill()
      g.fillStyle = satin(4, -20, 26, 12)
      g.beginPath()
      g.moveTo(2, 0)
      g.bezierCurveTo(12, -20, 34, -26, 39, -13)
      g.bezierCurveTo(44, 2, 28, 15, 2, 3)
      g.closePath()
      g.fill()
      g.fillStyle = day ? 'rgb(84 10 20 / 0.62)' : 'rgb(38 4 10 / 0.7)'
      g.beginPath()
      g.moveTo(9, -1)
      g.bezierCurveTo(18, -13, 31, -16, 34, -9)
      g.bezierCurveTo(35, -1, 23, 5, 9, 1)
      g.closePath()
      g.fill()
      g.restore()
    }
    g.fillStyle = satin(-6, -7, 7, 8)
    g.beginPath()
    g.roundRect(-6.5, -7, 13, 15, 5)
    g.fill()
  })
}

// ---- New Year -------------------------------------------------------------------

/** Each figure as one stroke of the hand, in a box of 100 by 160. */
const FIGURES = [
  'M50,6 C6,6 4,154 50,154 C96,154 96,6 50,6',
  'M24,38 C40,28 50,18 57,6 L57,154',
  'M10,48 C8,-8 92,-8 88,46 C85,88 28,112 10,152 C36,146 64,146 94,152',
  'M12,26 C30,-6 90,0 84,40 C81,68 58,76 40,76 C64,76 94,84 90,114 C86,164 20,162 8,122',
  'M72,154 L72,8 C54,46 32,78 8,108 L96,108',
  'M86,8 L28,8 C24,30 22,50 18,72 C42,50 94,58 90,106 C87,162 22,162 8,126',
  'M80,12 C40,20 10,70 10,108 C10,168 92,166 92,108 C92,58 22,56 11,102',
  'M8,10 C36,6 64,6 94,8 C66,50 46,100 40,154',
  'M50,74 C8,62 14,6 50,6 C86,6 92,62 50,74 C-2,88 2,154 50,154 C98,154 102,88 50,74',
  'M20,148 C60,140 90,90 90,52 C90,-8 8,-6 8,52 C8,102 78,104 89,58'
]

/** The points of a year written by hand, figure by figure. */
function figures(year, { x, y, h }, gap = 3) {
  const k = h / 160
  return [...year].map((d, i) => {
    const path = document.createElementNS('http://www.w3.org/2000/svg', 'path')
    path.setAttribute('d', FIGURES[+d])
    const long = path.getTotalLength()
    const n = Math.max(2, Math.round((long * k) / gap))
    return Array.from({ length: n + 1 }, (_, j) => {
      const p = path.getPointAtLength((j / n) * long)
      return [x + i * h * 0.735 + p.x * k, y + p.y * k]
    })
  })
}

function trace(c, points, shift) {
  c.beginPath()
  points.forEach(([x, y], i) => {
    const [dx, dy] = shift?.(i) ?? [0, 0]
    if (i) c.lineTo(x + dx, y + dy)
    else c.moveTo(x + dx, y + dy)
  })
}

/** The year written in the air with a sparkler, as a camera left open would see it. */
export function writeYear(c, year, box, rnd) {
  const all = figures(year, box, 2)
  const k = zoom(c)
  c.save()
  c.globalCompositeOperation = 'lighter'
  c.lineCap = c.lineJoin = 'round'
  for (const [wide, blur, ink] of [[30, 16, 'rgb(255 140 50 / 0.13)'], [11, 6, 'rgb(255 170 84 / 0.3)'], [4, 2, 'rgb(255 206 140 / 0.42)']]) {
    c.filter = `blur(${blur * k}px)`
    c.lineWidth = wide
    c.strokeStyle = ink
    for (const f of all) {
      trace(c, f)
      c.stroke()
    }
  }
  c.filter = 'none'
  // The hand shakes, and each spark on the stick draws a line of its own.
  for (const f of all) for (let n = 0; n < 9; n++) {
    const [p, q, r, s] = [rnd() * TAU, rnd() * TAU, 0.04 + rnd() * 0.07, 0.8 + rnd() * 3.4]
    c.lineWidth = 0.7 + rnd() * 0.8
    c.strokeStyle = `rgb(255 ${Math.round(222 + rnd() * 30)} ${Math.round(172 + rnd() * 60)} / ${0.34 + rnd() * 0.4})`
    trace(c, f, (i) => [Math.sin(i * r + p) * s, Math.cos(i * r * 1.3 + q) * s])
    c.stroke()
  }
  for (const f of all) for (const [x, y] of f) for (let n = 0; n < 3; n++) {
    const a = rnd() * TAU
    const long = 3 + 26 * rnd() ** 3.4
    const from = rnd() * 4
    c.lineWidth = 0.5 + rnd() * 0.6
    c.strokeStyle = `rgb(255 ${Math.round(200 + rnd() * 50)} ${Math.round(120 + rnd() * 90)} / ${0.2 + rnd() * 0.55})`
    c.beginPath()
    c.moveTo(x + Math.cos(a) * from, y + Math.sin(a) * from)
    c.lineTo(x + Math.cos(a) * (from + long), y + Math.sin(a) * (from + long) + long * 0.12)
    c.stroke()
  }
  c.restore()
  return all.flat()
}

/** By day the sun writes it, through a stencil in the window. */
export function sunYear(c, year, box) {
  const all = figures(year, box, 3)
  const k = zoom(c)
  c.save()
  // Slanted the way daylight falls across the wall.
  c.transform(1, 0, -0.2, 1, (box.y + box.h / 2) * 0.2, 0)
  c.lineCap = 'butt'
  c.lineJoin = 'round'
  for (const [wide, blur, ink] of [[box.h * 0.2, 13, 'rgb(255 255 255 / 0.5)'], [box.h * 0.17, 3.2, 'rgb(255 254 250 / 0.92)']]) {
    c.filter = `blur(${blur * k}px)`
    c.lineWidth = wide
    c.strokeStyle = ink
    for (const f of all) {
      trace(c, f)
      c.stroke()
    }
  }
  c.restore()
}

// ---- Lanterns -------------------------------------------------------------------

export function lantern(c, w, h, day, ink, inner) {
  const [x, y, rx, ry] = [w / 2, h * 0.43, w * 0.44, h * 0.3]
  const gold = (y0, half, tall) => {
    const g = c.createLinearGradient(x - half, 0, x + half, 0)
    for (const [at, k] of [[0, '#7c561c'], [0.28, '#f0cf86'], [0.5, '#c9973d'], [0.75, '#efd08a'], [1, '#7c561c']]) g.addColorStop(at, k)
    c.fillStyle = g
    c.beginPath()
    c.roundRect(x - half, y0, half * 2, tall, 2)
    c.fill()
  }
  c.save()
  c.beginPath()
  c.ellipse(x, y, rx, ry, 0, 0, TAU)
  c.fillStyle = ink
  c.fill()
  c.clip()
  if (!day) {
    // Lit from inside, a little below the middle.
    const g = c.createRadialGradient(x, y + ry * 0.18, 0, x, y, rx * 1.05)
    g.addColorStop(0, '#fff3cf')
    g.addColorStop(0.24, inner)
    g.addColorStop(0.66, `${ink}00`)
    c.fillStyle = g
    c.fillRect(0, 0, w, h)
  }
  const edge = c.createRadialGradient(x - (day ? rx * 0.3 : 0), y - (day ? ry * 0.4 : 0), rx * 0.3, x, y, rx * 1.06)
  if (day) edge.addColorStop(0, 'rgb(255 255 255 / 0.34)')
  edge.addColorStop(day ? 0.4 : 0.5, 'rgb(0 0 0 / 0)')
  edge.addColorStop(1, `rgb(24 0 6 / ${day ? 0.46 : 0.58})`)
  c.fillStyle = edge
  c.fillRect(0, 0, w, h)
  // Bamboo ribs under the paper.
  for (const k of [0.16, 0.4, 0.62, 0.8, 0.93]) {
    c.lineWidth = 1.5
    c.strokeStyle = 'rgb(40 4 8 / 0.26)'
    c.beginPath()
    c.ellipse(x, y, rx * k, ry, 0, 0, TAU)
    c.stroke()
    c.lineWidth = 0.8
    c.strokeStyle = 'rgb(255 236 200 / 0.2)'
    c.beginPath()
    c.ellipse(x - 1.2, y, rx * k, ry, 0, 0, TAU)
    c.stroke()
  }
  c.restore()
  gold(y - ry - 5, w * 0.17, 11)
  gold(y + ry - 5, w * 0.17, 10)
  gold(y - ry - 9, w * 0.05, 6)
  const foot = y + ry + 5
  c.strokeStyle = day ? '#b03a2e' : '#8e2a22'
  c.lineWidth = 1.6
  c.beginPath()
  c.moveTo(x, foot)
  c.lineTo(x, foot + 14)
  c.stroke()
  gold(foot + 11, 4.4, 6)
  for (let i = -8; i <= 8; i++) {
    c.strokeStyle = i % 3 ? (day ? '#c1413a' : '#a5302b') : day ? '#dd6a5b' : '#c74a3f'
    c.lineWidth = 0.9
    c.beginPath()
    c.moveTo(x + i * 0.45, foot + 16)
    c.quadraticCurveTo(x + i * 0.75, foot + 28, x + i * 0.85, h - 2 - Math.abs(i) * 0.4)
    c.stroke()
  }
}

// ---- Branches, flowers and leaves -----------------------------------------------

export function branch(c, g, depth = 0) {
  const { rnd } = g
  const steps = Math.max(4, Math.round(g.long / (depth ? 20 : 34)))
  let { x, y, a } = g
  let side = rnd() < 0.5 ? 1 : -1
  c.lineCap = 'round'
  for (let i = 0; i < steps; i++) {
    const k = i / steps
    a += (rnd() - 0.5) * (depth ? 0.42 : 0.3) + g.droop
    const step = g.long / steps
    const [nx, ny] = [x + Math.cos(a) * step, y + Math.sin(a) * step]
    const wide = Math.max(0.9, g.wide * (1 - k * 0.78))
    c.strokeStyle = g.ink
    c.lineWidth = wide
    c.beginPath()
    c.moveTo(x, y)
    c.lineTo(nx, ny)
    c.stroke()
    // A thin light along the upper side.
    if (wide > 2) {
      c.strokeStyle = g.edge
      c.lineWidth = Math.max(0.6, wide * 0.16)
      c.beginPath()
      c.moveTo(x, y - wide * 0.3)
      c.lineTo(nx, ny - wide * 0.27)
      c.stroke()
    }
    if (depth < 3 && i > 0 && rnd() < (depth ? 0.5 : 0.8)) {
      side = -side
      branch(c, { ...g, x: nx, y: ny, a: a + side * (0.42 + rnd() * 0.55), long: g.long * (depth ? 0.42 : 0.3) * (1.15 - k * 0.6) * (0.7 + rnd() * 0.6), wide: wide * 0.6 }, depth + 1)
    }
    if (depth && (wide < 4.5 || depth > 1)) g.out.push({ x: nx, y: ny, a })
    x = nx
    y = ny
  }
}

/** `notch` gives the petals of cherry, without it they are the round ones of plum. */
export function blossom(c, x, y, r, turn, [pale, deep], notch, rnd) {
  c.save()
  c.translate(x, y)
  c.rotate(turn)
  c.scale(1, 0.72 + rnd() * 0.28)
  const g = c.createRadialGradient(0, 0, 0, 0, 0, r)
  g.addColorStop(0, deep)
  g.addColorStop(0.36, pale)
  g.addColorStop(1, pale)
  for (let i = 0; i < 5; i++) {
    c.save()
    c.rotate((i / 5) * TAU + (rnd() - 0.5) * 0.12)
    c.beginPath()
    c.moveTo(0, 0)
    c.bezierCurveTo(r * 0.66, -r * 0.2, r * 0.66, -r * 0.94, r * (notch ? 0.13 : 0.02), -r)
    if (notch) c.lineTo(0, -r * 0.86)
    c.bezierCurveTo(notch ? -r * 0.13 : -r * 0.02, -r, -r * 0.66, -r * 0.94, 0, 0)
    c.fillStyle = g
    c.fill()
    c.lineWidth = 0.5
    c.strokeStyle = `${deep}3a`
    c.stroke()
    c.restore()
  }
  c.strokeStyle = `${deep}cc`
  c.lineWidth = 0.55
  c.fillStyle = '#f3cf74'
  for (let i = 0; i < 7; i++) {
    const a = (i / 7) * TAU + 0.3
    const l = r * (0.26 + rnd() * 0.14)
    c.beginPath()
    c.moveTo(0, 0)
    c.lineTo(Math.cos(a) * l, Math.sin(a) * l)
    c.stroke()
    c.beginPath()
    c.arc(Math.cos(a) * l, Math.sin(a) * l, Math.max(0.5, r * 0.07), 0, TAU)
    c.fill()
  }
  c.restore()
}

/** A maple leaf held by its stem at x, y. */
export function leaf(c, x, y, s, a, ink, day) {
  c.save()
  c.translate(x, y)
  c.rotate(a)
  c.strokeStyle = ink
  c.lineWidth = Math.max(0.7, s * 0.05)
  c.beginPath()
  c.moveTo(-s * 0.5, s * 0.05)
  c.quadraticCurveTo(-s * 0.2, 0, 0, 0)
  c.stroke()
  const lobes = [[0, 1], [0.64, 0.92], [-0.64, 0.92], [1.24, 0.72], [-1.24, 0.72], [1.92, 0.4], [-1.92, 0.4]]
  const g = c.createRadialGradient(0, 0, 0, 0, 0, s)
  g.addColorStop(0, day ? '#ffd48a' : '#e0a45a')
  g.addColorStop(0.5, ink)
  g.addColorStop(1, ink)
  c.fillStyle = g
  c.beginPath()
  for (const [turn, k] of lobes) {
    const l = s * k
    const at = (u, v) => [Math.cos(turn) * u * l - Math.sin(turn) * v * l, Math.sin(turn) * u * l + Math.cos(turn) * v * l]
    c.moveTo(0, 0)
    c.bezierCurveTo(...at(0.3, 0.2), ...at(0.58, 0.19), ...at(1, 0))
    c.bezierCurveTo(...at(0.58, -0.19), ...at(0.3, -0.2), 0, 0)
  }
  c.fill()
  c.strokeStyle = day ? 'rgb(255 236 196 / 0.55)' : 'rgb(255 214 150 / 0.3)'
  c.lineWidth = Math.max(0.4, s * 0.022)
  c.beginPath()
  for (const [turn, k] of lobes) {
    c.moveTo(0, 0)
    c.lineTo(Math.cos(turn) * s * k * 0.86, Math.sin(turn) * s * k * 0.86)
  }
  c.stroke()
  c.restore()
}

// ---- Hearts, the moon and a pumpkin ---------------------------------------------

function heartPath(c, x, y, s) {
  c.beginPath()
  c.moveTo(x, y + s * 0.94)
  c.bezierCurveTo(x - s * 1.34, y + s * 0.06, x - s * 0.98, y - s * 0.92, x - s * 0.44, y - s * 0.9)
  c.bezierCurveTo(x - s * 0.18, y - s * 0.89, x - s * 0.02, y - s * 0.7, x, y - s * 0.46)
  c.bezierCurveTo(x + s * 0.02, y - s * 0.7, x + s * 0.18, y - s * 0.89, x + s * 0.44, y - s * 0.9)
  c.bezierCurveTo(x + s * 0.98, y - s * 0.92, x + s * 1.34, y + s * 0.06, x, y + s * 0.94)
  c.closePath()
}

/** A light out of focus. Its edge is brighter than its middle, as in a real lens. */
export function heart(c, x, y, s, blur) {
  c.save()
  c.filter = `blur(${blur * zoom(c)}px)`
  c.lineJoin = 'round'
  heartPath(c, x, y, s)
  c.fillStyle = 'rgb(255 255 255 / 0.6)'
  c.fill()
  c.lineWidth = 3.4
  c.strokeStyle = 'rgb(255 255 255 / 0.75)'
  c.stroke()
  c.restore()
}

function noise(seed) {
  const at = (x, y) => {
    const s = Math.sin(x * 127.1 + y * 311.7 + seed) * 43758.5453
    return s - Math.floor(s)
  }
  return (x, y) => {
    const [i, j] = [Math.floor(x), Math.floor(y)]
    let [u, v] = [x - i, y - j]
    u = u * u * (3 - 2 * u)
    v = v * v * (3 - 2 * v)
    const a = at(i, j) * (1 - u) + at(i + 1, j) * u
    const b = at(i, j + 1) * (1 - u) + at(i + 1, j + 1) * u
    return a * (1 - v) + b * v
  }
}

/** A full moon. By day its seas are the colour of the sky behind it. */
export function moon(c, x, y, r, day) {
  if (!day) {
    const halo = c.createRadialGradient(x, y, r * 0.9, x, y, r * 2.3)
    halo.addColorStop(0, 'rgb(255 214 150 / 0.3)')
    halo.addColorStop(0.35, 'rgb(236 176 130 / 0.11)')
    halo.addColorStop(1, 'rgb(200 150 130 / 0)')
    c.fillStyle = halo
    c.fillRect(x - r * 2.3, y - r * 2.3, r * 4.6, r * 4.6)
  }
  // Every point of it is a sum of its own, so there are only as many as it takes.
  const n = Math.min(320, Math.round(r * 2 * zoom(c)))
  const sheet = new OffscreenCanvas(n, n)
  const p = sheet.getContext('2d')
  const img = p.createImageData(n, n)
  const f = noise(4)
  const rnd = dice(12)
  const craters = Array.from({ length: 26 }, () => ({ x: rnd() * 1.8 - 0.9, y: rnd() * 1.8 - 0.9, r: 0.015 + rnd() ** 3 * 0.09 }))
  // The bright one with rays, low on the disc.
  craters.push({ x: -0.12, y: 0.68, r: 0.055 })
  for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) {
    const [u, v] = [((i + 0.5) / n) * 2 - 1, ((j + 0.5) / n) * 2 - 1]
    const d = Math.hypot(u, v)
    if (d > 1) continue
    // Wrapped round a ball, so marks crowd together near the edge.
    const k = 1 + 0.55 * d * d
    const [a, b] = [u * k * 2.1 + 3.1, v * k * 2.1 + 7.7]
    const fine = f(a * 9, b * 9)
    const seas = f(a, b) * 0.56 + f(a * 2.1, b * 2.1) * 0.27 + f(a * 4.4, b * 4.4) * 0.12 + fine * 0.05
    const dark = Math.min(1, Math.max(0, (seas - 0.46) / 0.13))
    let lit = 0.98 - dark * 0.27 + (fine - 0.5) * 0.06 + (f(a * 23, b * 23) - 0.5) * 0.03
    for (const q of craters) {
      if (Math.abs(u - q.x) > q.r * 1.5 || Math.abs(v - q.y) > q.r * 1.5) continue
      const e = Math.hypot(u - q.x, v - q.y) / q.r
      if (e < 1.5) lit += e < 0.9 ? -0.025 : 0.05 * Math.max(0, 1 - Math.abs(e - 1.05) * 2.4)
    }
    const ray = Math.hypot(u + 0.12, v - 0.68)
    lit += 0.12 * Math.exp(-ray * 3.2) * (0.55 + 0.45 * Math.sin(Math.atan2(v - 0.68, u + 0.12) * 13))
    lit *= 1 - 0.32 * d ** 5
    const edge = Math.min(1, ((1 - d) * n) / 2.5)
    const at = (j * n + i) * 4
    const shade = Math.min(1, Math.max(0, lit))
    img.data[at] = day ? 255 : 255 * shade
    img.data[at + 1] = day ? 253 : 238 * shade
    img.data[at + 2] = day ? 248 : 206 * shade
    img.data[at + 3] = 255 * edge * (day ? 0.16 + 0.8 * Math.max(0, shade - 0.5) * 2 : 1)
  }
  p.putImageData(img, 0, 0)
  c.drawImage(sheet, x - r, y - r, r * 2, r * 2)
}

/** The light of a carved pumpkin, thrown on the wall by the candle inside. */
export function face(c, w, h, day) {
  const k = zoom(c)
  const [x, y] = [w / 2, h / 2]
  const carve = () => {
    c.beginPath()
    for (const m of [-1, 1]) {
      c.moveTo(x + m * 40, y - 22)
      c.quadraticCurveTo(x + m * 104, y - 116, x + m * 184, y - 128)
      c.quadraticCurveTo(x + m * 186, y - 54, x + m * 134, y - 26)
      c.quadraticCurveTo(x + m * 88, y - 6, x + m * 40, y - 22)
      c.closePath()
    }
    c.moveTo(x, y - 18)
    c.lineTo(x + 24, y + 26)
    c.quadraticCurveTo(x, y + 34, x - 24, y + 26)
    c.closePath()
    // A grin with teeth above and below.
    c.moveTo(x - 226, y + 24)
    c.quadraticCurveTo(x - 176, y + 62, x - 118, y + 68)
    c.lineTo(x - 112, y + 98)
    c.lineTo(x - 72, y + 102)
    c.lineTo(x - 70, y + 74)
    c.quadraticCurveTo(x, y + 82, x + 58, y + 75)
    c.lineTo(x + 64, y + 103)
    c.lineTo(x + 106, y + 98)
    c.lineTo(x + 110, y + 69)
    c.quadraticCurveTo(x + 176, y + 62, x + 226, y + 24)
    c.quadraticCurveTo(x + 188, y + 128, x + 96, y + 158)
    c.lineTo(x + 90, y + 130)
    c.lineTo(x + 46, y + 136)
    c.lineTo(x + 44, y + 170)
    c.quadraticCurveTo(x - 22, y + 176, x - 58, y + 168)
    c.lineTo(x - 60, y + 138)
    c.lineTo(x - 104, y + 128)
    c.lineTo(x - 112, y + 152)
    c.quadraticCurveTo(x - 192, y + 120, x - 226, y + 24)
    c.closePath()
  }
  const fire = c.createRadialGradient(x, y + 40, 10, x, y + 20, 270)
  const inks = day ? ['#fff0c4', '#ffb35c', '#f58a3c'] : ['#fff2b0', '#ff9c2e', '#f0540e']
  inks.forEach((ink, i) => fire.addColorStop([0, 0.42, 1][i], ink))
  c.save()
  c.translate(x, y)
  c.scale(0.94, 0.94)
  c.translate(-x, -y)
  c.fillStyle = fire
  for (const [blur, alpha] of [[24, 0.55], [9, 0.6], [3.2, 0.95]]) {
    c.filter = `blur(${blur * k}px)`
    c.globalAlpha = alpha
    carve()
    c.fill()
  }
  c.restore()
}

// ---- Small moving things --------------------------------------------------------

export const strokes = {
  /** A streak of light with soft ends. */
  streak(c, w, h) {
    c.save()
    c.scale(w / 2, h / 2)
    c.translate(1, 1)
    const g = c.createRadialGradient(0, 0, 0, 0, 0, 1)
    for (const [at, a] of [[0, 1], [0.35, 0.85], [0.7, 0.28], [1, 0]]) g.addColorStop(at, `rgb(255 255 255 / ${a})`)
    c.fillStyle = g
    c.fillRect(-1, -1, 2, 2)
    c.restore()
  },
  /** A snow crystal, in three kinds. */
  flake(c, x, y, r, kind) {
    c.save()
    c.translate(x, y)
    c.strokeStyle = '#fff'
    c.lineCap = 'round'
    c.lineWidth = r * 0.13
    for (let i = 0; i < 6; i++) {
      c.rotate(TAU / 6)
      c.beginPath()
      c.moveTo(0, 0)
      c.lineTo(0, -r)
      for (const [at, l] of [[[0.45, 0.3], [0.72, 0.24]], [[0.62, 0.36]], [[0.32, 0.24], [0.56, 0.34], [0.8, 0.18]]][kind]) for (const m of [-1, 1]) {
        c.moveTo(0, -r * at)
        c.lineTo(m * r * l * 0.8, -r * (at + l * 0.62))
      }
      c.stroke()
    }
    c.restore()
  }
}

export const sprite = {
  bulb(c, x, y) {
    const g = c.createRadialGradient(x - 0.8, y, 0, x, y + 1, 5.6)
    g.addColorStop(0, '#fffdf2')
    g.addColorStop(0.5, '#ffe2a6')
    g.addColorStop(1, '#f0a849')
    c.fillStyle = g
    c.beginPath()
    c.moveTo(x, y + 6.8)
    c.bezierCurveTo(x - 5.6, y + 2.6, x - 4, y - 3.6, x - 1.9, y - 4)
    c.lineTo(x + 1.9, y - 4)
    c.bezierCurveTo(x + 4, y - 3.6, x + 5.6, y + 2.6, x, y + 6.8)
    c.fill()
    c.fillStyle = '#2c4a3a'
    c.fillRect(x - 1.9, y - 6.8, 3.8, 3.2)
  },
  paper(c, w, h) {
    const g = c.createLinearGradient(0, 0, w, h)
    g.addColorStop(0, '#ffffff')
    g.addColorStop(1, '#d9d9d9')
    c.fillStyle = g
    c.fillRect(0.5, 0.5, w - 1, h - 1)
  },
  dot(c, w) {
    c.fillStyle = '#fff'
    c.beginPath()
    c.arc(w / 2, w / 2, w / 2 - 0.7, 0, TAU)
    c.fill()
  },
  curl(c, w) {
    c.strokeStyle = '#fff'
    c.lineWidth = 2.5
    c.lineCap = 'round'
    c.beginPath()
    for (let i = 0; i <= 40; i++) {
      const k = i / 40
      c[i ? 'lineTo' : 'moveTo'](w * (0.12 + 0.76 * k), w * (0.5 + 0.26 * Math.sin(k * TAU * 1.5)))
    }
    c.stroke()
  },
  petal(c, w, h, [pale, deep]) {
    const g = c.createLinearGradient(0, h, 0, 0)
    g.addColorStop(0, deep)
    g.addColorStop(0.55, pale)
    c.fillStyle = g
    c.beginPath()
    c.moveTo(w / 2, h - 1)
    c.bezierCurveTo(w * 1.12, h * 0.66, w * 0.98, h * 0.04, w * 0.6, h * 0.05)
    c.lineTo(w / 2, h * 0.17)
    c.lineTo(w * 0.4, h * 0.05)
    c.bezierCurveTo(w * 0.02, h * 0.04, -w * 0.12, h * 0.66, w / 2, h - 1)
    c.fill()
  },
  /** One long palm leaf, its stalk at the right edge. */
  frond(c, w, h) {
    c.save()
    c.filter = `blur(${2.6 * zoom(c)}px)`
    c.fillStyle = c.strokeStyle = '#fff'
    const spine = (k) => [w * (0.985 - 0.93 * k), h * (0.5 + 0.15 * k * k - 0.05 * Math.sin(k * 3.1))]
    c.lineWidth = 4.5
    c.beginPath()
    for (let i = 0; i <= 30; i++) c[i ? 'lineTo' : 'moveTo'](...spine(i / 30))
    c.stroke()
    const rnd = dice(17)
    for (let i = 2; i < 25; i++) {
      const k = i / 25
      const [x, y] = spine(k)
      const long = h * 0.47 * Math.sin(Math.PI * Math.min(1, 0.16 + k * 0.86)) ** 0.7 * (0.88 + rnd() * 0.2)
      for (const m of [-1, 1]) {
        const a = Math.PI + m * (1.16 - k * 0.72 + (rnd() - 0.5) * 0.12)
        const [ca, sa] = [Math.cos(a), -Math.sin(a)]
        const [tx, ty] = [x + ca * long, y + sa * long + long * 0.1]
        const half = 8.4 * (1 - k * 0.4)
        c.beginPath()
        c.moveTo(x - sa * 2, y + ca * 2)
        c.quadraticCurveTo(x + ca * long * 0.45 - sa * half, y + sa * long * 0.45 + ca * half, tx, ty)
        c.quadraticCurveTo(x + ca * long * 0.45 + sa * half, y + sa * long * 0.45 - ca * half, x + sa * 2, y - ca * 2)
        c.fill()
      }
    }
    c.restore()
  },
  cloud(c, w, h, rnd) {
    // Three long wisps, each made of many soft puffs that thin out towards the ends.
    for (const [left, right, base, n] of [[0.1, 0.72, 0.4, 34], [0.34, 0.92, 0.56, 34], [0.18, 0.6, 0.7, 18]]) for (let i = 0; i < n; i++) {
      const k = (i + rnd()) / n
      const thin = Math.sin(Math.PI * k) ** 0.8
      const x = w * (left + (right - left) * k)
      const y = h * (base + Math.sin(k * 5 + left * 9) * 0.05 + (rnd() - 0.5) * 0.14 * thin)
      const r = h * (0.05 + (0.1 + rnd() * 0.13) * thin)
      c.save()
      c.globalAlpha = 0.1 + 0.16 * thin * rnd()
      c.translate(x, y)
      c.scale(3.2, 1)
      glow(c, 0, 0, Math.min(r, y, h - y, x / 3.2, (w - x) / 3.2))
      c.restore()
    }
  },
  /** `lift` is how high the wings are, −1 to 1. */
  bat(c, w, h, lift) {
    const [x, y] = [w / 2, h * 0.52]
    c.fillStyle = '#fff'
    for (const m of [-1, 1]) {
      const at = (u, v) => [x + m * u, y + v]
      const tip = -lift * 17
      c.beginPath()
      c.moveTo(...at(1, -5))
      c.quadraticCurveTo(...at(11, -10 + tip * 0.5), ...at(18, -8 + tip * 0.72))
      c.quadraticCurveTo(...at(30, -10 + tip), ...at(40.5, 5 + tip))
      c.quadraticCurveTo(...at(33, 1 + tip * 0.8), ...at(28, 8 + tip * 0.6))
      c.quadraticCurveTo(...at(22, 2 + tip * 0.5), ...at(15, 10 + tip * 0.3))
      c.quadraticCurveTo(...at(10, 4), ...at(1, 9))
      c.closePath()
      c.fill()
      c.beginPath()
      c.moveTo(...at(0.4, -8))
      c.lineTo(...at(3.6, -13.5))
      c.lineTo(...at(4.2, -7))
      c.fill()
    }
    c.beginPath()
    c.ellipse(x, y, 4.4, 9.5, 0, 0, TAU)
    c.fill()
  }
}
