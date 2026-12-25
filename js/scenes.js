// What the room looks like through the year. A scene is the colour of the wall and its light, things that hang
// still, painted once, and things that move, drawn from a sheet of small pictures.
import { bauble, blossom, bow, branch, dice, face, garland, glow, heart, lantern, layer, leaf, moon, sprite, strokes, sunYear, TAU, writeYear, } from './paint.js'

/** A sheet of small pictures, twice the size they are shown at. */
export class Atlas {
           canvas
          c
          x = 2
          y = 2
          tall = 0

  constructor(width = 1024, height = 512) {
    this.canvas = new OffscreenCanvas(width, height)
    this.c = this.canvas.getContext('2d')
  }

  add(w, h, draw) {
    const { width, height } = this.canvas
    const [pw, ph] = [Math.ceil(w * 2), Math.ceil(h * 2)]
    if (this.x + pw + 2 > width) {
      this.x = 2
      this.y += this.tall + 4
      this.tall = 0
    }
    if (this.y + ph + 2 > height) throw new Error('The sheet of pictures for this season is full.')
    const { c, x, y } = this
    c.save()
    c.beginPath()
    c.rect(x, y, pw, ph)
    c.clip()
    c.translate(x, y)
    c.scale(2, 2)
    draw(c)
    c.restore()
    this.x += pw + 4
    this.tall = Math.max(this.tall, ph)
    return { u0: x / width, v0: y / height, u1: (x + pw) / width, v1: (y + ph) / height }
  }
}

const hex = (s) => [1, 3, 5].map((i) => parseInt(s.slice(i, i + 2), 16) / 255)
const mix = (a, b, k) => [a[0] + (b[0] - a[0]) * k, a[1] + (b[1] - a[1]) * k, a[2] + (b[2] - a[2]) * k]

/** A plain wall. `tone` is its colour by night and by day. */
function room(day, night, light, lamp, sun, throws = day ? 0.5 : 0.62) {
  const [a, b] = day ? light : night
  return { day, wall: [hex(a), hex(b)], lamp, reach: [0.62, 0.3, 0.56, 0.62], sun, throws }
}

/** Things that hang still, painted at the full detail of the screen. */
function painted({ w, h, dpr }, draw) {
  const art = new OffscreenCanvas(Math.round(w * dpr), Math.round(h * dpr))
  const c = art.getContext('2d')
  c.scale(dpr, dpr)
  draw(c)
  return art
}

/** Things that come down slowly, or go up. They start spread over the whole window. */
function drifting({ w, h }, o, draw) {
  const rnd = dice(o.seed)
  const bits = Array.from({ length: Math.round((o.n * w * h) / (1512 * 945)) }, () => ({ x: rnd() * w, y: rnd() * h, near: rnd(), phase: rnd() * TAU, spin: rnd() * 2 - 1, kind: Math.floor(rnd() * o.kinds) })).sort((a, b) => a.near - b.near)
  const { edge } = o
  return (pen, t, dt) => {
    for (const b of bits) {
      const v = o.speed[0] + (o.speed[1] - o.speed[0]) * b.near
      b.y += v * dt
      b.x += (Math.sin(t * (0.5 + b.near * 0.5) + b.phase) * o.sway + (o.wind ?? 0) * (0.5 + b.near)) * dt
      if (v > 0 ? b.y > h + edge : b.y < -edge) {
        b.y = v > 0 ? -edge : h + edge
        b.x = rnd() * w
      }
      if (b.x > w + edge) b.x -= w + edge * 2
      if (b.x < -edge) b.x += w + edge * 2
      draw(pen, b, t)
    }
  }
}

// ---- Ordinary days --------------------------------------------------------------

/** The light follows the clock: blue at night, pale in the morning, rosy towards evening. */
function plain(p) {
  const hour = p.date.getHours()
  const part = hour < 6 || hour >= 21 ? 'night' : hour < 10 ? 'morning' : hour < 17 ? 'noon' : 'evening'
  const lamp = { night: [0.05, 0.078, 0.125], morning: [0.085, 0.105, 0.125], noon: [0.1, 0.108, 0.122], evening: [0.118, 0.085, 0.13] }[part]
  const sun = { night: [0.018, 0.026, 0.045], morning: [0.078, 0.07, 0.05], noon: [0.066, 0.067, 0.066], evening: [0.088, 0.05, 0.036] }[part]
  const base = room(p.day, ['#1a1d24', '#0b0c10'], part === 'night' ? ['#cfd6e0', '#b4bdca'] : part === 'evening' ? ['#dcdde6', '#c1c4d0'] : ['#e1e5ea', '#c5cbd3'], p.day ? [0, 0, 0] : lamp, p.day ? sun : [0, 0, 0])
  const atlas = new Atlas(128, 128)
  const speck = atlas.add(16, 16, (c) => glow(c, 8, 8, 8))
  // Dust in the light, hardly there.
  const dust = drifting(p, { n: 34, speed: [2, 7], sway: 7, wind: 3, edge: 6, kinds: 1, seed: 5 }, (pen, b, t) => {
    const lit = Math.exp(-(((b.x / p.w - 0.62) / 0.42) ** 2) - ((b.y / p.h - 0.34) / 0.4) ** 2)
    const a = lit * (0.16 + 0.3 * b.near) * (0.6 + 0.4 * Math.sin(t * 0.7 + b.phase))
    pen.put(speck, b.x, b.y, 2 + b.near * 3.4, 2 + b.near * 3.4, 0, a, p.day ? 0 : 1)
  })
  return { ...base, atlas, step: dust }
}

// ---- Holidays and seasons -------------------------------------------------------

function christmas(p) {
  const { w, day } = p
  const base = room(day, ['#15272a', '#0a1217'], ['#dfe7ec', '#c3d0d9'], day ? [0, 0, 0] : [0.1, 0.088, 0.06], day ? [0.055, 0.056, 0.05] : [0, 0, 0])
  base.reach = [0.55, 0.12, 0.75, 0.5]
  const rnd = dice(24)
  let bulbs = []
  const art = painted(p, (c) => {
    const { lights, low, high } = garland(c, w, day, rnd)
    bulbs = lights
    for (const [i, q] of low.entries()) {
      const set = [['#c5323a', '#5999d9', '#d8a43c'], ['#5999d9', '#d8a43c', '#c5323a'], ['#d8a43c', '#c5323a', '#dfe5ea']][i % 3]
      bauble(c, q.x - 27, q.y + 8, 25, 12, set[0], day)
      bauble(c, q.x + 25, q.y + 6, 17, 11, set[2], day)
      bauble(c, q.x, q.y + 10, 42, 15.5, set[1], day)
    }
    for (const q of high) bow(c, q.x, q.y, 1.08, day)
  })
  const atlas = new Atlas()
  const flake = atlas.add(16, 16, (c) => glow(c, 8, 8, 8, 0.42))
  const star = [0, 1, 2].map((i) => atlas.add(22, 22, (c) => strokes.flake(c, 11, 11, 10, i)))
  const halo = atlas.add(64, 64, (c) => glow(c, 32, 32, 32))
  const bulb = atlas.add(12, 16, (c) => sprite.bulb(c, 6, 8))
  const snow = drifting(p, { n: 170, speed: [16, 58], sway: 13, wind: 5, edge: 14, kinds: 14, seed: 12 }, (pen, b, t) => {
    const s = 2.2 + 6.2 * b.near ** 2
    if (b.near > 0.62 && b.kind < 3) pen.put(star[b.kind], b.x, b.y, s * 2.1, s * 2.1, b.phase + t * b.spin * 0.5, day ? 0.95 : 0.7)
    else pen.put(flake, b.x, b.y, s, s, 0, day ? 0.55 + 0.45 * b.near : 0.22 + 0.55 * b.near)
  })
  const warm = [[1, 0.8, 0.5], [1, 0.72, 0.4], [1, 0.86, 0.62]]
  return {
    ...base,
    art,
    atlas,
    step: (pen, t, dt) => {
      pen.hung = 1
      bulbs.forEach((b, i) => {
        const on = 0.8 + 0.2 * Math.sin(t * 1.4 + i * 2.39)
        const tint = warm[i % 3]
        pen.put(halo, b.x, b.y, day ? 40 : 84, day ? 40 : 84, 0, (day ? 0.34 : 0.27) * on, day ? 0.4 : 1, tint)
        pen.put(bulb, b.x, b.y, 8, 10.5, (i % 2 ? 1 : -1) * 0.5, 1, 0.15)
        if (!day) pen.put(halo, b.x, b.y, 15, 15, 0, 0.75 * on, 1, tint)
      })
      pen.hung = 0
      snow(pen, t, dt)
    }
  }
}

const FIRE = [[1, 0.76, 0.4], [0.42, 0.68, 1], [1, 0.42, 0.5], [1, 0.95, 0.86], [0.42, 0.92, 0.78], [0.74, 0.55, 1]]

/** Shells that climb, open and fade. Many at first, then only one now and then. */
function fireworks({ w, h, floor }, spark, halo) {
  const rnd = dice(2027)
  let shells = []
  let next = 0.2
  const launch = (t) => {
    const willow = rnd() < 0.24
    const n = willow ? 84 : 118
    const k = Math.floor(rnd() * FIRE.length)
    const tint = willow ? FIRE[0] : FIRE[k]
    const turn = rnd() * TAU
    shells.push({
      at: t,
      x: w * (0.1 + 0.84 * rnd()),
      y: floor * (0.16 + 0.4 * rnd()),
      reach: Math.min(280, floor * (willow ? 0.46 : 0.3 + 0.18 * rnd())),
      life: willow ? 3.3 : 2.1 + rnd() * 0.5,
      tint,
      heart: FIRE[(k + 1 + Math.floor(rnd() * 4)) % FIRE.length],
      willow,
      // Spread evenly over a ball, which is what makes the edge of a real one look brighter.
      sparks: Array.from({ length: n }, (_, i) => {
        const z = 1 - (2 * (i + 0.5)) / n
        const r = Math.sqrt(1 - z * z)
        const a = i * 2.39996 + turn
        const inner = !willow && i % 4 === 0
        return { dx: Math.cos(a) * r, dy: z, v: (inner ? 0.5 : 1) * (0.94 + rnd() * 0.1), inner, phase: rnd() * 40 }
      })
    })
  }
  const CLIMB = 0.95
  return (pen, t) => {
    if (t >= next) {
      launch(t)
      if (rnd() < 0.3) launch(t + 0.16)
      next = t + (t < 24 ? 0.9 + rnd() * 1.1 : 3.4 + rnd() * 3)
    }
    shells = shells.filter((s) => t - s.at < CLIMB + s.life)
    for (const s of shells) {
      const u = t - s.at
      if (u < 0) continue
      if (u < CLIMB) {
        const k = u / CLIMB
        const y = s.y + (h + 30 - s.y) * (1 - k) ** 2.1
        pen.put(spark, s.x + Math.sin(k * 9) * 1.5, y + 9, 26 + 22 * (1 - k), 3, Math.PI / 2, 0.5 * (1 - k * 0.7), 1, FIRE[0])
        continue
      }
      const e = u - CLIMB
      const f = e / s.life
      const drag = s.willow ? 1.5 : 2.5
      const fall = s.willow ? 40 : 26
      const where = (q, x) => {
        const d = s.reach * q.v * (1 - Math.exp(-drag * x))
        return [s.x + q.dx * d, s.y + q.dy * d + fall * x * x * 0.5]
      }
      if (e < 0.5) pen.put(halo, s.x, s.y, s.reach * 1.2, s.reach * 1.2, 0, 0.7 * (1 - e / 0.5) ** 2, 1)
      pen.put(halo, s.x, s.y, s.reach * 4.4, s.reach * 4.4, 0, 0.17 * (1 - f) ** 1.6, 1, s.tint)
      const tail = s.willow ? 0.34 : 0.11
      for (const q of s.sparks) {
        const [x, y] = where(q, e)
        const [a, b] = where(q, Math.max(0, e - tail))
        const long = Math.hypot(x - a, y - b)
        let lit = (1 - f ** 2.4) * 0.85
        // They crackle just before they go out.
        if (f > 0.55) lit *= 0.45 + 0.55 * Math.max(0, Math.sin(t * 31 + q.phase))
        const hot = Math.max(0, 1 - e * 3.2)
        const c = q.inner ? s.heart : s.tint
        pen.put(spark, (x + a) / 2, (y + b) / 2, long + 6, 4.4, Math.atan2(y - b, x - a), lit, 1, mix(c, [1, 1, 1], hot * 0.8))
      }
    }
  }
}

function newyear(p) {
  const { w, floor, day } = p
  const base = room(day, ['#141b31', '#090b13'], ['#dee4ee', '#c2cad8'], day ? [0, 0, 0] : [0.045, 0.055, 0.1], day ? [0.018, 0.018, 0.016] : [0, 0, 0], day ? 0.3 : 0.26)
  const year = String(p.date.getFullYear() + (p.date.getMonth() === 11 ? 1 : 0))
  const tall = Math.min(floor * 0.58, w * 0.19)
  const box = { x: w * 0.7 - tall * 1.42, y: floor * 0.44 - tall / 2, h: tall }
  let trail = []
  const art = painted(p, (c) => {
    if (day) sunYear(c, year, box)
    else trail = writeYear(c, year, box, dice(7))
  })
  const atlas = new Atlas()
  const spark = atlas.add(32, 6, (c) => strokes.streak(c, 32, 6))
  const halo = atlas.add(96, 96, (c) => glow(c, 48, 48, 48))
  if (!day) {
    const show = fireworks(p, spark, halo)
    return {
      ...base,
      art,
      atlas,
      step: (pen, t) => {
        pen.hung = 1
        show(pen, t)
        // The writing still throws off a spark here and there.
        for (let i = 0; i < 34; i++) {
          const life = (t * 1.7 + i * 0.137) % 1
          const [x, y] = trail[(Math.floor(t * 1.7 + i * 0.137) * 7919 + i * 104729) % trail.length]
          const a = i * 2.4 + Math.floor(t * 1.7) * 1.1
          const d = 4 + life * 22
          pen.put(spark, x + Math.cos(a) * d, y + Math.sin(a) * d + life * life * 12, 10 * (1 - life) + 3, 2.2, a, 0.9 * (1 - life), 1, [1, 0.86, 0.6])
        }
      }
    }
  }
  // By day there is paper in the air instead.
  const paper = [atlas.add(10, 14, (c) => sprite.paper(c, 10, 14)), atlas.add(12, 12, (c) => sprite.dot(c, 12)), atlas.add(16, 16, (c) => sprite.curl(c, 16))]
  const inks = ['#5999d9', '#e0b23f', '#e06a55', '#ffffff', '#27406b', '#e0b23f'].map(hex)
  const shade = [0.12, 0.16, 0.24]
  return {
    ...base,
    art,
    atlas,
    step: drifting(p, { n: 130, speed: [26, 74], sway: 26, edge: 16, kinds: 36, seed: 41 }, (pen, b, t) => {
      const s = 0.62 + b.near * 0.62
      const kind = b.kind % 12 < 8 ? 0 : b.kind % 12 < 10 ? 1 : 2
      const flip = Math.cos(t * (1.6 + Math.abs(b.spin) * 2.2) + b.phase)
      const [pw, ph] = [[10, 14], [10, 10], [16, 16]][kind]
      const turn = b.phase + t * b.spin * 0.9
      const wide = pw * s * (kind === 2 ? 1 : Math.max(0.14, Math.abs(flip)))
      pen.put(paper[kind], b.x + 5 + 7 * b.near, b.y + 9 + 11 * b.near, wide, ph * s, turn, 0.13, 0, shade)
      const ink = inks[b.kind % inks.length]
      pen.put(paper[kind], b.x, b.y, wide, ph * s, turn, 1, 0, flip < 0 ? mix(ink, [0, 0, 0], 0.16) : mix(ink, [1, 1, 1], 0.1 * flip))
    })
  }
}

function lunar(p) {
  const { w, floor, day } = p
  const base = room(day, ['#311419', '#13090c'], ['#eee5e4', '#d8cccd'], day ? [0, 0, 0] : [0.13, 0.05, 0.04], day ? [0.05, 0.04, 0.03] : [0, 0, 0], day ? 0.42 : 0.48)
  const rnd = dice(88)
  const art = painted(p, (c) => {
    const twigs = []
    layer(c, day ? 0.24 : 0, (g) => {
      branch(g, { x: -14, y: floor * 0.42, a: -0.34, long: w * 0.27, wide: 12, rnd, ink: day ? '#4c3a37' : '#20110f', edge: day ? '#7b625c' : '#4a2a22', out: twigs, droop: 0.022 })
      for (const q of twigs) if (rnd() < 0.52) {
        const inks = day ? [['#f8d3d4', '#cf4354'], ['#f1b2b8', '#c23a4e'], ['#fbe6e4', '#d8606a']] : [['#e79a9c', '#8d2231'], ['#c96a72', '#6d1826'], ['#f0bcb9', '#a43a45']]
        blossom(g, q.x + (rnd() - 0.5) * 7, q.y + (rnd() - 0.5) * 7, 3.6 + rnd() ** 1.5 * 7.5, rnd() * TAU, inks[Math.floor(rnd() * 3)], false, rnd)
      }
    })
  })
  const atlas = new Atlas(1024, 1024)
  const red = atlas.add(150, 196, (c) => lantern(c, 150, 196, day, '#d8322f', '#ffb45a'))
  const blue = atlas.add(150, 196, (c) => lantern(c, 150, 196, day, '#2f63a8', '#a8d4ff'))
  const halo = atlas.add(96, 96, (c) => glow(c, 48, 48, 48))
  const line = atlas.add(4, 16, (c) => {
    c.fillStyle = '#fff'
    c.fillRect(1.4, 0, 1.2, 16)
  })
  const speck = atlas.add(16, 16, (c) => glow(c, 8, 8, 8))
  // Where each hangs: across, how far down its foot is, how big, and which one.
  const row = [[0.46, 0.36, 0.44, 0], [0.555, 0.5, 0.58, 1], [0.645, 0.78, 0.86, 0], [0.735, 0.52, 0.64, 0], [0.815, 0.84, 1, 0], [0.9, 0.55, 0.7, 1], [0.965, 0.76, 0.78, 0]]
  const size = Math.min(1.15, Math.max(0.72, floor / 520))
  const string = day ? hex('#7a4b45') : hex('#5a2f26')
  const gold = drifting(p, { n: 46, speed: [-14, -5], sway: 9, edge: 6, kinds: 1, seed: 8 }, (pen, b, t) => {
    const s = 2 + 3.2 * b.near
    pen.put(speck, b.x, b.y, s, s, 0, (day ? 0.5 : 0.75) * (0.4 + 0.6 * Math.sin(t * 1.1 + b.phase) ** 2) * (0.3 + 0.7 * b.near), day ? 0 : 1, day ? [0.8, 0.58, 0.22] : [1, 0.76, 0.4])
  })
  return {
    ...base,
    art,
    atlas,
    step: (pen, t, dt) => {
      gold(pen, t, dt)
      pen.hung = 1
      row.forEach(([x, y, k, kind], i) => {
        const s = k * size
        const [lw, lh] = [150 * s, 196 * s]
        const long = Math.max(30, floor * y - lh)
        const turn = Math.sin(t * (0.62 + 0.09 * i) + i * 1.7) * 0.022 + Math.sin(t * 0.23 + i) * 0.01
        const at = (d) => [w * x - Math.sin(turn) * d, Math.cos(turn) * d - 8]
        const [sx, sy] = at(long / 2)
        pen.put(line, sx, sy, 3, long, turn, 0.9, 0, string)
        const [cx, cy] = at(long + lh / 2 - 4)
        const lit = 0.92 + 0.08 * Math.sin(t * 1.9 + i * 2.2)
        if (day) pen.put(halo, cx + 16 * s, cy + 24 * s, lw * 1.25, lh * 0.95, turn, 0.2, 0, [0.35, 0.18, 0.17])
        else pen.put(halo, cx, cy - lh * 0.1, lw * 3.3, lw * 3.3, 0, 0.36 * lit, 1, kind ? [0.35, 0.55, 1] : [1, 0.36, 0.2])
        pen.put(kind ? blue : red, cx, cy, lw, lh, turn, 1, 0, day ? [1, 1, 1] : [lit, lit, lit])
      })
    }
  }
}

function valentine(p) {
  const { day } = p
  const base = room(day, ['#2e1524', '#130a12'], ['#f0e3e7', '#dccbd2'], day ? [0, 0, 0] : [0.13, 0.05, 0.08], day ? [0.045, 0.034, 0.034] : [0, 0, 0], day ? 0.46 : 0.55)
  const atlas = new Atlas(1024, 512)
  // Lights out of focus, seen through a paper heart cut to fit over the lens.
  const hearts = [1.5, 4, 9].map((blur) => atlas.add(150, 150, (c) => heart(c, 75, 78, 52, blur)))
  const tints = day ? [[0.86, 0.36, 0.48], [0.93, 0.55, 0.58], [0.78, 0.36, 0.6], [1, 1, 1]] : [[1, 0.36, 0.5], [1, 0.62, 0.55], [0.86, 0.36, 0.72], [1, 0.82, 0.76]]
  return {
    ...base,
    atlas,
    step: drifting(p, { n: 46, speed: [-15, -5], sway: 5, wind: 3, edge: 110, kinds: 12, seed: 14 }, (pen, b, t) => {
      const s = 46 + 190 * b.near ** 1.8
      const breath = 0.78 + 0.22 * Math.sin(t * 0.55 + b.phase)
      const soft = b.near > 0.75 ? 2 : b.near > 0.35 ? 1 : 0
      pen.put(hearts[soft], b.x, b.y, s, s, b.spin * 0.24, (day ? 0.3 : 0.27) * (1.1 - b.near * 0.62) * breath, day ? 0 : 1, tints[b.kind % 4])
    })
  }
}

function spring(p) {
  const { w, floor, day } = p
  const base = room(day, ['#1d2136', '#0d0e17'], ['#e4ebf4', '#cbd6e4'], day ? [0, 0, 0] : [0.09, 0.07, 0.12], day ? [0.05, 0.05, 0.045] : [0, 0, 0])
  const rnd = dice(33)
  const pinks = day ? [['#fdf3f5', '#eba0b6'], ['#fae0e8', '#e288a4'], ['#fffafa', '#f0b4c4']] : [['#eccbd6', '#a95f7e'], ['#d9a6b9', '#8d4a6a'], ['#f4dfe5', '#bb7a94']]
  const art = painted(p, (c) => {
    const twigs = []
    const ink = { ink: day ? '#5c4a4a' : '#1b1519', edge: day ? '#8c7673' : '#4a3a41' }
    const long = Math.min(w * 0.5, floor * 1.35)
    layer(c, day ? 0.24 : 0, (g) => {
      branch(g, { x: w + 18, y: floor * 0.1, a: Math.PI - 0.2, long, wide: 16, rnd, ...ink, out: twigs, droop: -0.02 })
      branch(g, { x: w + 18, y: floor * 0.5, a: Math.PI + 0.16, long: long * 0.5, wide: 9, rnd, ...ink, out: twigs, droop: -0.03 })
      // Flowers grow in bunches. The ones behind are in shade, and out of focus.
      layer(g, 0, (b) => {
        for (const q of twigs) if (rnd() < 0.4) blossom(b, q.x + (rnd() - 0.5) * 34, q.y + (rnd() - 0.4) * 30, 6 + rnd() * 5, rnd() * TAU, day ? ['#efcbd6', '#d290a8'] : ['#75526a', '#4d3146'], true, rnd)
      }, 1.6)
      for (const q of twigs) {
        if (rnd() < 0.42) continue
        const n = 1 + Math.floor(rnd() * 2.2)
        for (let i = 0; i < n; i++) blossom(g, q.x + (rnd() - 0.5) * 24, q.y + (rnd() - 0.4) * 22, 4.6 + rnd() ** 1.6 * 7.6, rnd() * TAU, pinks[Math.floor(rnd() * 3)], true, rnd)
      }
    })
  })
  const atlas = new Atlas(256, 128)
  const petal = atlas.add(16, 20, (c) => sprite.petal(c, 16, 20, pinks[0]))
  return {
    ...base,
    art,
    atlas,
    step: drifting(p, { n: 54, speed: [17, 46], sway: 24, wind: -13, edge: 18, kinds: 4, seed: 6 }, (pen, b, t) => {
      const s = 0.42 + b.near * 0.5
      const flip = Math.max(0.2, Math.abs(Math.cos(t * (0.9 + Math.abs(b.spin)) + b.phase)))
      const turn = b.phase + Math.sin(t * 0.8 + b.phase) * 0.9 + t * b.spin * 0.4
      if (day) pen.put(petal, b.x + 7, b.y + 12, 16 * s * flip, 20 * s, turn, 0.14, 0, [0.1, 0.12, 0.2])
      pen.put(petal, b.x, b.y, 16 * s * flip, 20 * s, turn, 0.55 + 0.45 * b.near)
    })
  }
}

function summer(p) {
  const { w, floor, day } = p
  const base = room(day, ['#0b2f39', '#06151c'], ['#e4f0f1', '#c3dadd'], day ? [0, 0, 0] : [0.02, 0.09, 0.1], day ? [0.05, 0.048, 0.03] : [0, 0, 0])
  const atlas = new Atlas(1536, 1024)
  // Only the shadow of the palm outside reaches the wall.
  const frond = atlas.add(620, 420, (c) => sprite.frond(c, 620, 420))
  const dark = day ? [0.06, 0.2, 0.24] : [0, 0.03, 0.045]
  const k = Math.max(0.8, Math.min(1.4, floor / 460))
  // Across, down, how big, how far it hangs, and how dark.
  const fronds = [[1.03, 0.06, 1.24, 0.42, 0.3], [1.05, 0.5, 1.02, -0.06, 0.24]]
  return {
    ...base,
    water: day ? 0.8 : 0.9,
    atlas,
    step: (pen, t) => fronds.forEach(([x, y, s, a, alpha], i) => {
      pen.hung = 1
      const turn = a * -1 + Math.sin(t * 0.55 + i * 1.9) * 0.026 + Math.sin(t * 1.27 + i) * 0.009
      const [fw, fh] = [620 * s * k, 420 * s * k]
      // It hangs from its right end, which stays where it is.
      const [cx, cy] = [w * x - Math.cos(turn) * fw * 0.5, floor * y - Math.sin(turn) * fw * 0.5]
      pen.put(frond, cx, cy, fw, fh, turn, alpha * (day ? 1 : 2.2), 0, dark)
    })
  }
}

function harvest(p) {
  const { w, floor, day } = p
  const base = room(day, ['#1b2138', '#0e0d15'], ['#e6e8ec', '#cfd2da'], day ? [0, 0, 0] : [0.11, 0.09, 0.075], day ? [0.04, 0.035, 0.02] : [0, 0, 0], day ? 0.22 : 0.2)
  base.reach = [0.7, 0.3, 0.5, 0.6]
  const rnd = dice(15)
  const size = Math.min(floor * 0.8, w * 0.36)
  const inks = day ? ['#c8502e', '#d98a2b', '#b23a2c', '#dca63e'] : ['#b8432a', '#cf7a28', '#8f2b25', '#d39a3a']
  const art = painted(p, (c) => {
    moon(c, w * 0.71, floor * 0.5, size / 2, day)
    const twigs = []
    layer(c, day ? 0.24 : 0, (g) => {
      branch(g, { x: -16, y: floor * 0.16, a: 0.08, long: Math.min(w * 0.4, floor * 1.1), wide: 13, rnd, ink: day ? '#54443d' : '#16100f', edge: day ? '#836d62' : '#3d2c27', out: twigs, droop: 0.004 })
      for (const q of twigs) for (let i = 0; i < 2; i++) if (rnd() < 0.6) leaf(g, q.x + (rnd() - 0.5) * 22, q.y + 6 + rnd() * 16, 8 + rnd() * 9, Math.PI / 2 + (rnd() - 0.5) * 1.5, inks[Math.floor(rnd() * 4)], day)
    })
  })
  const atlas = new Atlas(1024, 512)
  const leaves = inks.map((ink) => atlas.add(44, 44, (c) => leaf(c, 22, 6, 17, Math.PI / 2, ink, day)))
  const cloud = atlas.add(320, 90, (c) => sprite.cloud(c, 320, 90, dice(4)))
  const fall = drifting(p, { n: 17, speed: [20, 46], sway: 34, wind: 11, edge: 26, kinds: 4, seed: 9 }, (pen, b, t) => {
    const s = 17 + 15 * b.near
    const flip = Math.max(0.25, Math.abs(Math.cos(t * (0.8 + Math.abs(b.spin) * 0.8) + b.phase)))
    const turn = Math.sin(t * 0.9 + b.phase) * 1.1 + b.phase
    if (day) pen.put(leaves[b.kind], b.x + 8, b.y + 14, s * flip, s, turn, 0.13, 0, [0.05, 0.05, 0.1])
    pen.put(leaves[b.kind], b.x, b.y, s * flip, s, turn, 0.95)
  })
  const mist = day ? [1, 1, 1] : [0.36, 0.38, 0.52]
  return {
    ...base,
    art,
    atlas,
    step: (pen, t, dt) => {
      pen.hung = 1
      for (const [i, [y, s, v]] of [[0.62, 1.5, 5], [0.34, 1.1, 8], [0.82, 1.9, 3.4]].entries()) {
        const span = w * 0.9 + 480 * s
        const x = w * 0.28 - 240 * s + ((t * v + i * span * 0.37 + 200) % span)
        const soft = Math.min(1, Math.min(x - (w * 0.28 - 240 * s), w * 0.28 - 240 * s + span - x) / 200)
        pen.put(cloud, x, floor * y, 520 * s, 120 * s, 0, (day ? 0.6 : 0.5) * soft, 0, mist)
      }
      pen.hung = 0
      fall(pen, t, dt)
    }
  }
}

function halloween(p) {
  const { w, h, floor, day } = p
  const base = room(day, ['#221730', '#0d0912'], ['#e6e0e6', '#cbc2ce'], day ? [0, 0, 0] : [0.035, 0.02, 0.05], day ? [0.02, 0.016, 0.02] : [0, 0, 0], day ? 0.24 : 0.2)
  const rnd = dice(31)
  const art = painted(p, (c) => layer(c, day ? 0.18 : 0, (g) => {
    const ink = { ink: day ? '#4b4152' : '#08060b', edge: day ? '#6d6176' : '#2a1f35' }
    const long = Math.min(w * 0.42, floor * 1.15)
    branch(g, { x: -16, y: floor * 0.24, a: -0.06, long, wide: 15, rnd, ...ink, out: [], droop: 0.004 })
    branch(g, { x: w + 14, y: floor * 0.05, a: Math.PI - 0.42, long: long * 0.46, wide: 9, rnd, ...ink, out: [], droop: -0.02 })
  }))
  const atlas = new Atlas(1536, 1024)
  const grin = atlas.add(600, 400, (c) => face(c, 600, 400, day))
  const bats = [1, 0.35, -0.5].map((lift) => atlas.add(84, 48, (c) => sprite.bat(c, 84, 48, lift)))
  const cloud = atlas.add(320, 90, (c) => sprite.cloud(c, 320, 90, dice(5)))
  const flock = Array.from({ length: 7 }, (_, i) => ({ lag: i * 0.42 + rnd() * 0.5, y: rnd(), s: 0.45 + rnd() * 0.75, beat: 8 + rnd() * 4 }))
  const tall = Math.min(floor * 0.8, w * 0.3)
  return {
    ...base,
    art,
    atlas,
    step: (pen, t) => {
      // A candle never burns quite evenly.
      const lit = 0.86 + 0.08 * Math.sin(t * 7.3) * Math.sin(t * 2.1) + 0.06 * Math.sin(t * 13.7 + 1)
      const sway = Math.sin(t * 5.1) * 1.6 + Math.sin(t * 2.3) * 2.2
      pen.hung = 1
      pen.put(grin, w * 0.7 + sway, floor * 0.5, tall * 1.5 * (1 + (lit - 0.86) * 0.1), tall, 0, (day ? 0.62 : 0.8) * lit, day ? 0 : 1)
      pen.hung = 0
      const mist = day ? [1, 1, 1] : [0.34, 0.27, 0.44]
      for (let i = 0; i < 6; i++) {
        const span = w + 1000
        const x = ((t * (7 + i * 2.2) * (i % 2 ? 1 : -1) + i * span * 0.31) % span + span) % span - 500
        pen.put(cloud, x, h * (0.72 + 0.05 * (i % 4)), 940, 250, 0, day ? 0.4 : 0.34, 0, mist)
      }
      // They cross once, and come back after a while.
      pen.hung = 1
      const u = t % 13
      for (const b of flock) {
        const k = (u - 0.6 - b.lag) / 5.2
        if (k < 0 || k > 1) continue
        const x = w * (1.06 - 1.16 * k)
        const y = floor * (0.2 + 0.5 * b.y + 0.18 * Math.sin(k * 5 + b.y * 6)) + Math.sin(t * b.beat) * 4
        const f = Math.floor(((t * b.beat) / TAU) * 4) % 4
        pen.put(bats[f === 3 ? 1 : f], x, y, 84 * b.s, 48 * b.s, Math.cos(k * 5 + b.y * 6) * -0.24, day ? 0.8 : 0.96, 0, day ? [0.2, 0.16, 0.25] : [0.02, 0.015, 0.03])
      }
    }
  }
}

const SCENES = { christmas, newyear, lunar, valentine, blossom: spring, summer, harvest, halloween }

export const paintScene = (season, p) => (season ? SCENES[season] : plain)(p)
