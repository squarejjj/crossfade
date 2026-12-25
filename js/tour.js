// What the stage shows at every moment of the page. Scrolling moves one number, `t`, through the seconds in
// parts.js, and everything here follows from it, so it runs backwards just as well.

import { Scope, SHAPES, taken, Wave } from './marks.js'
import { AT, between, clamp, ease, go, mix, mixBox, out, ramp, smooth } from './parts.js'
import { PANES, PLACES, WINDOW } from './shots.js'
import { colour } from './stage.js'

const BASE = colour('#0e0f11')
const PANEL = colour('#1a1b1f')
const WELL = colour('#111215')
const FIELD = colour('#27292e')
const ACCENT = colour('#5999d9')
const WHITE = [1, 1, 1, 1]
const LIGHT = colour('#f1f2f4')
const BOOTH = colour('#0b0c0e')
const GREEN = colour('#84bf92')

const WHOLE = [0, 0, ...WINDOW]
const FPS = 24
const ui = (name) => `ui/${name}.webp`

// ---- Where the camera looks --------------------------------------------------------------

const START = AT.start, OPEN = AT.window, CUT = AT.cutting, ASK = AT['co-editor'], TRANS = AT.transitions, WALL = AT.graphics
const COLOUR = AT.colour, SOUND = AT.sound, SCRIPT = AT.script, TUBE = AT.youtube, YOURS = AT.yours, SEASONS = AT.seasons, GET = AT.download

const BIG = PANES.trans.picture
const GAP = 26
/** This many tiles side by side, and a view that starts this far above the sign. Up and down there is always another one. */
const wallOf = (cols, rows, from, above) => [BIG[0] - from * (BIG[2] + GAP) - GAP, BIG[1] - above * (BIG[3] + GAP), cols * (BIG[2] + GAP) + GAP, rows * (BIG[3] + GAP)]

/** A part of the window, and the part of the screen it should fill. On a narrow screen both are different. */
const POSES = {
  all: { wide: [WHOLE, 'right'], tall: [WHOLE, 'top'] },
  timeline: { wide: [[146, 172, 1020, 660], 'right'], tall: [[300, 158, 560, 700], 'top'] },
  typing: { wide: [[640, 430, 872, 515], 'right'], tall: [[1156, 690, 356, 262], 'top'] },
  steps: { wide: [[326, 84, 1186, 861], 'right'], tall: [[1156, 80, 356, 330], 'top'] },
  result: { wide: [[326, 84, 1186, 861], 'right'], tall: [[196, 150, 660, 790], 'top'] },
  full: { wide: [BIG, 'cover'], tall: [BIG, 'topcover'] },
  sign: { wide: [BIG, 'leftcover'], tall: [[BIG[0] + BIG[2] * 0.19, BIG[1] + BIG[3] * 0.18, BIG[2] * 0.62, BIG[3] * 0.62], 'topfit'] },
  wall: { wide: [wallOf(3, 3, 1, 1), 'free'], tall: [wallOf(2, 3, 0, 1), 'topfit'] },
  graded: { wide: [PANES.colour.picture, 'cover'], tall: [PANES.colour.picture, 'topcover'] },
  grading: { wide: [[6, 82, 1206, 700], 'left'], tall: [[320, 120, 892, 420], 'top'] },
  level: { wide: [WHOLE, 'whole'], tall: [[150, 640, 760, 290], 'top'] },
  mix: { wide: [[836, 372, 676, 573], 'right'], tall: [[1112, 505, 400, 440], 'top'] },
  page: { wide: [[6, 82, 1206, 700], 'right'], tall: [[0, 80, 700, 860], 'top'] },
  booth: { wide: [[176, 120, 1110, 700], 'right'], tall: [[176, 160, 1090, 660], 'top'] },
  tube: { wide: [[0, 84, 1212, 861], 'left'], tall: [[0, 84, 570, 520], 'top'] },
  drop: { wide: [[0, 84, 1212, 861], 'left'], tall: [[700, 500, 800, 445], 'top'] },
  home: { wide: [[56, 400, 1392, 506], 'low'], tall: [[402, 398, 698, 516], 'shelf'] }
}

/** The camera rests at each of these from the first second to the second one, and travels in between. */
const SHOTS = [
  [START, OPEN + 5.2, 'all'],
  [CUT + 1.3, ASK - 0.1, 'timeline'],
  [ASK + 0.9, ASK + 3.2, 'typing'],
  [ASK + 4, ASK + 5.4, 'steps'],
  [ASK + 6.2, TRANS + 0.1, 'result'],
  [TRANS + 1.7, WALL - 0.6, 'full'],
  [WALL + 0.7, WALL + 2.7, 'sign'],
  [WALL + 4.3, WALL + 6.7, 'wall'],
  [COLOUR + 0.3, COLOUR + 0.3, 'full'],
  [COLOUR + 0.3, COLOUR + 0.35, 'graded'],
  [COLOUR + 1.5, SOUND - 0.3, 'grading'],
  [SOUND + 1.1, SOUND + 5.5, 'level'],
  [SOUND + 6.5, SCRIPT - 0.3, 'mix'],
  [SCRIPT + 0.9, SCRIPT + 1.3, 'page'],
  [SCRIPT + 2.1, TUBE - 0.4, 'booth'],
  [TUBE + 0.7, TUBE + 2.1, 'tube'],
  [TUBE + 3, YOURS - 0.3, 'drop'],
  [YOURS + 0.9, Infinity, 'all']
]

/** Looks of the window. Each one has turned into the next between these two seconds. */
const LOOKS = [
  ['cut', TRANS + 0.05, TRANS + 1.3, 'trans'],
  ['trans', COLOUR, COLOUR, 'colour'],
  ['colour', SOUND - 0.2, SOUND + 1.05, 'level'],
  ['level', SOUND + 5.7, SOUND + 6.3, 'mix'],
  ['mix', SCRIPT - 0.2, SCRIPT + 0.9, 'script'],
  ['script', SCRIPT + 3, SCRIPT + 3, 'yt0'],
  ['yt0', TUBE + 3, TUBE + 3.45, 'yt1'],
  ['yt1', YOURS - 0.2, YOURS + 0.95, 'classic'],
  ['classic', YOURS + 1.5, YOURS + 2.1, 'columns'],
  ['columns', YOURS + 2.5, YOURS + 3.1, 'bench'],
  ['bench', YOURS + 3.5, YOURS + 4.1, 'upright'],
  ['upright', YOURS + 4.5, YOURS + 5.1, 'mirror'],
  ['mirror', YOURS + 5.5, YOURS + 6.1, 'list'],
  ['list', YOURS + 6.6, YOURS + 7.3, 'begin']
]
const LAYOUTS = ['classic', 'columns', 'bench', 'upright', 'mirror', 'list', 'begin']

// ---- The film being edited ---------------------------------------------------------------

const REEL = { Harbour: 'harbour', Nora: 'nora', Desk: 'desk', DeskLeft: 'desk', DeskRight: 'desk', Dance: 'dance', City: 'city' }
const MAIN = ['Harbour', 'Nora', 'Desk', 'Dance', 'City'].map((name) => ({ name, ...PLACES.clips[name] }))
const SPLIT = 11.5
const REST = MAIN[2].at[0] + MAIN[2].at[1] - SPLIT
const FULL = MAIN.at(-1).at[0] + MAIN.at(-1).at[1]
const { second: SECOND, zero: ZERO } = PLACES
/** Which frame of which clip is on screen at a time of the timeline. */
function frameAt(t, closed = false) {
  const at = clamp(t, 0, FULL - 0.01)
  const real = closed && at >= SPLIT ? at + REST : at
  const clip = MAIN.findLast((c) => real >= c.at[0]) ?? MAIN[0]
  return { reel: REEL[clip.name], at: clip.in + real - clip.at[0] }
}

/** The ways from one shot to the next that the page shows by itself. */
const SHOW = [
  ['page', 'harbour', 'nora'], ['cube', 'nora', 'desk'], ['ink', 'desk', 'dance'], ['light-leak', 'dance', 'city'], ['hexagons', 'city', 'harbour'], ['swirl', 'harbour', 'nora']
]
const SHOW_FROM = TRANS + 1.9
const SHOW_EACH = (WALL - 0.3 - SHOW_FROM) / SHOW.length

/** Sixteen tiles: a moving background each, and what stands on it. The neon sign has the second place in the second row. */
const TILES = [
  ['synthwave', 0], ['grid', 1], ['evening-sky', 2], ['wood', 3],
  ['paper-cut', 4], ['bricks', 'neon'], ['night-city', 6], ['corner-glow', 7],
  ['gingham', 8], ['light-tunnel', 9], ['curtain', 10], ['topo', 11],
  ['sea-dusk', 12], ['retro-stripes', 13], ['mountains', 14], ['snow-night', 15]
]

const LOOKS_SHOWN = [null, 'golden-hour', 'teal-orange', 'film-portrait', 'noir', 'neon-night']
const LOOK_FROM = COLOUR + 1.5
const LOOK_EACH = (SOUND - 0.5 - LOOK_FROM) / (LOOKS_SHOWN.length - 1)

const SEASON_LIST = ['christmas', 'newyear', 'lunar', 'valentine', 'blossom', 'summer', 'harvest', 'halloween']
const SEASON_FROM = SEASONS + 1.3
const SEASON_EACH = (GET - 0.8 - SEASON_FROM) / SEASON_LIST.length

// ---- How the window comes apart -----------------------------------------------------------

// The film comes last, so that it glides over the others when a layout changes.
const ORDER = ['library', 'inspector', 'agent', 'timeline', 'rail', 'title', 'viewer']
/** Where each pane comes from, and when it sets off. */
const FROM = { title: [0, -90, 0.3], rail: [0, -140, 0.24], library: [-30, 170, 0.12], inspector: [240, 60, 0.2], agent: [360, 0, 0.3], timeline: [0, 320, 0.06], viewer: [0, 0, 0] }
const shift = (b, [x, y], k) => [b[0] + x * k, b[1] + y * k, b[2], b[3]]

export class Tour {
  constructor(stage, film) {
    this.stage = stage
    this.film = film
    this.scope = new Scope(stage)
    this.wave = new Wave(stage, PLACES.song)
    /** What the visitor points at or has chosen. It goes before what the page would show. */
    this.hand = { transition: null, filter: null, shape: null, look: null, season: null, mouse: null }
    /** What is on show, for the words beside the stage. */
    this.now = {}
    this.wall = null
    this.turn = 0
    stage.paint('head', 13, 21, 4, (c) => {
      c.fillStyle = '#5999d9'
      c.beginPath()
      for (const [x, y] of [[0, 0], [13, 0], [13, 13.02], [6.5, 21], [0, 13.02]]) c.lineTo(x, y)
      c.fill()
    })
  }

  // ---- The screen -----------------------------------------------------------------------

  /** `copy` is where the column of words starts and ends when it stands on the left. */
  size({ w, h, dock, copy, title, top, tall, low }) {
    const free = h - dock
    Object.assign(this, { w, h, tall })
    const right = [copy[1] + 32, 24, w - copy[1] - 32 - 28, free - 24 - 20]
    this.areas = {
      right,
      left: [w - right[0] - right[2], right[1], right[2], right[3]],
      cover: [0, 0, w, h],
      // As large as the screen, but around the middle of the part that has no words over it.
      leftcover: [(copy[0] - 20 - copy[1]) / 2, 0, w, h],
      whole: [0, 8, w - 20, free - 20],
      // Beside words on the right.
      free: [0, 0, w - copy[1] - 16, free],
      low: [copy[0], low, w - copy[0] * 2, free - low - 16],
      top: [10, 20, w - 20, Math.max(160, low - 76)],
      topcover: [0, 0, w, low + 8],
      topfit: [0, 0, w, low + 8],
      // On a narrow screen the cards leave some of the wall above them to the season.
      shelf: [14, Math.min(190, low * 0.42), w - 28, low - Math.min(190, low * 0.42) - 8]
    }
    // The light on the wall, before there is a window around it.
    const side = Math.round(w * 0.036)
    const wide = tall ? w - 32 : Math.min(w - side - title - 44, (free - (free < 440 ? 110 : 190)) * 1.62)
    const high = (wide * 9) / 16
    this.beam = tall ? [16, Math.max(12, (top - high) * 0.62), wide, high] : [w - wide - side, (free - high) * 0.53, wide, high]
    this.cams = Object.fromEntries(Object.entries(POSES).map(([name, p]) => [name, this.aim(...(tall ? p.tall : p.wide))]))
    // A small phone has room for one row of cards.
    this.few = tall ? this.areas.shelf[3] < 210 : free < 440
    if (this.few) this.cams.home = tall ? this.aim([402, 398, 698, 258], 'shelf') : this.aim([56, 400, 1392, 250], 'low')
  }

  aim([x, y, w, h], area) {
    const [ax, ay, aw, ah] = this.areas[area]
    const s = (area.endsWith('cover') ? Math.max : Math.min)(aw / w, ah / h)
    // The whole window stands to the right, so that the words lie over the library.
    const side = area === 'whole' ? 1 : area === 'low' ? 0 : 0.5
    return { s, x: ax + (aw - w * s) * side - x * s, y: ay + (ah - h * s) * 0.5 - y * s }
  }

  /** From one view to another, around the one point that stays where it is on the screen. */
  travel(a, b, k) {
    const s = a.s * (b.s / a.s) ** k
    if (Math.abs(b.s / a.s - 1) < 0.002) return { s, x: mix(a.x, b.x, k), y: mix(a.y, b.y, k) }
    const [px, py] = [(a.x - b.x) / (b.s - a.s), (a.y - b.y) / (b.s - a.s)]
    return { s, x: a.x + px * a.s - px * s, y: a.y + py * a.s - py * s }
  }

  camera(t) {
    const i = SHOTS.findLastIndex(([from]) => t >= from)
    const [, until, pose] = SHOTS[Math.max(0, i)]
    const next = SHOTS[i + 1]
    const a = this.cams[pose]
    if (!next || t <= until) return a
    return this.travel(a, this.cams[next[2]], ease(ramp(t, until, next[0])))
  }

  /** The view in which this part of the window lies exactly on its card on the start screen. */
  onCard([x, y, w]) {
    const { box } = PLACES.cards.find((c) => c.name === 'A day with Nora')
    const home = this.cams.home
    const s = (home.s * box[2]) / w
    return { s, x: home.x + box[0] * home.s - x * s, y: home.y + box[1] * home.s - y * s }
  }

  /** From the screen to the window's own points. */
  inside(x, y) {
    const { s, x: cx, y: cy } = this.stage.cam
    return [(x - cx) / s, (y - cy) / s]
  }

  // ---- What it needs ---------------------------------------------------------------------

  /** Pictures for a moment, so that they can be fetched before it and let go after it. */
  files(t) {
    const names = new Set()
    const look = (l) => Object.values(PANES[l].panes).forEach((p) => names.add(ui(p[4])))
    if (t < TRANS + 2) {
      look('cut')
      names.add(ui('clips')).add(ui('digits'))
    }
    if (t > OPEN + 2 && t < TRANS + 2) {
      look('ask')
      for (const n of ['talk-1', 'talk-2', 'talk-3', 'talk-4', 'typed-1', 'typed-2']) names.add(ui(n))
    }
    for (const [i, [name, from, , next]] of LOOKS.entries()) {
      const since = i ? LOOKS[i - 1][1] : 0
      if (i && t > since - 7 && t < from + 3) look(name)
      if (t > from - 7 && t < (LOOKS[i + 1]?.[1] ?? SEASONS + 2) + 3) look(next)
    }
    if (t > COLOUR + 1 && t < SCRIPT + 2) for (const s of SHAPES) names.add(ui(`shape-${s}`))
    if (t > SOUND + 4 && t < YOURS) for (const n of ['booth', 'words-0', 'words-1']) names.add(ui(n))
    if (t > YOURS - 3 && t < SEASONS + 2) names.add(ui('keys'))
    if (t > YOURS + 2) names.add(ui('cards'))
    names.add(ui('digits'))
    return names
  }

  /** Clips that should be ready around a moment. */
  reels(t) {
    if (t < OPEN) return ['harbour', 'nora', 'desk', 'dance', 'city']
    if (t < ASK + 2) return ['harbour', 'nora', 'desk', 'dance', 'city', 'asked']
    if (t < WALL - 1) return ['harbour', 'nora', 'desk', 'dance', 'city', 'asked', 'neon', 'graphics']
    if (t < SOUND - 3) return ['nora', 'neon', 'graphics', 'film']
    return ['film']
  }

  // ---- Drawing ---------------------------------------------------------------------------

  /** `clock` runs in real seconds, whether anyone scrolls or not. */
  draw(t, clock, dt) {
    const { stage } = this
    this.t = t
    this.clock = clock
    this.dt = dt
    this.now = {}
    this.running = new Set()
    this.held = null
    stage.cam = this.camera(t)
    if (t < TRANS + 1.75) this.editing(t)
    else if (t < COLOUR + 0.3) this.showing(t)
    else if (t < SEASONS + 1.6) this.windowed(t)
    if (t > SEASONS - 0.4 && t < GET + 0.6) this.home(t)
    this.film.play([...this.running])
    if (this.held) this.film.hold(...this.held)
  }

  /** Lets a clip run from now on, and gives its newest frame. */
  run(name) {
    this.running.add(name)
    return this.film.tex(name)
  }

  /** A pane that changes from one picture to the other while it moves. */
  pane(a, b, box, k, alpha, ground = PANEL) {
    const { stage } = this
    if (alpha <= 0.002) return
    const [first, second] = [a ?? b, b ?? a]
    stage.within(box, 10, () => {
      stage.fill(box, ground, { alpha })
      if (k < 1 || first[4] === second[4]) stage.picture(ui(first[4]), [box[0], box[1], first[2], first[3]], { alpha })
      if (k > 0 && first[4] !== second[4]) stage.picture(ui(second[4]), [box[0], box[1], second[2], second[3]], { alpha: alpha * k })
    })
  }

  /** One look of the window on its way to another. `own` draws the panes that need more than a picture. */
  look(a, b, k, { built = 1, alpha = 1, own = {}, change = {} } = {}) {
    const { stage } = this
    const [A, B] = [PANES[a].panes, PANES[b].panes]
    const there = smooth(ramp(built, 0.05, 0.6)) * alpha
    stage.shadow(WHOLE, { radius: 12, soft: 60, down: 34, alpha: 0.62 * there })
    stage.fill(WHOLE, BASE, { alpha: there, radius: 11 })
    for (const name of ORDER) {
      const [pa, pb] = [A[name], B[name]]
      if (!pa && !pb) continue
      const [dx, dy, late] = FROM[name]
      const e = built < 1 ? out(ramp(built, late, late + 0.62)) : 1
      if (pa && pb && pa[2] > pa[3] !== pb[2] > pb[3] && name === 'rail') {
        // A strip that stands goes, and one that lies comes. Nothing in between would look like either.
        this.pane(pa, null, pa.slice(0, 4), 0, alpha * (1 - smooth(ramp(k, 0, 0.35))))
        this.pane(null, pb, pb.slice(0, 4), 1, alpha * smooth(ramp(k, 0.65, 1)))
        continue
      }
      let box = pa && pb ? mixBox(pa, pb, k) : (pa ?? pb).slice(0, 4)
      let x = alpha * (built < 1 ? smooth(ramp(built, late, late + 0.3)) : 1)
      if (!pa || !pb) {
        // It leaves by the side it is on, and comes back the same way.
        const here = pa ? 1 - ease(ramp(k, 0, 0.75)) : ease(ramp(k, 0.25, 1))
        box = shift(box, [dx * 1.2, dy], 1 - here)
        x *= smooth(here)
      }
      box = shift(box, [dx, dy], 1 - e)
      const kk = change[name] ?? k
      if (own[name]) own[name](box, x, kk, pa, pb)
      else this.pane(pa, pb, box, kk, x)
    }
    // The three buttons that macOS puts there.
    const [lx, ly] = shift([0, 0, 0, 0], FROM.title, built < 1 ? 1 - out(ramp(built, FROM.title[2], FROM.title[2] + 0.62)) : 0)
    for (const [i, c] of LAMPS.entries()) stage.fill([16 + i * 20 + lx, 16 + ly, 12, 12], c, { radius: 6, alpha: alpha * smooth(ramp(built, 0.4, 0.8)) })
  }

  /** The film in the viewer. */
  picture(tex, box, alpha = 1, uv) {
    if (tex) this.stage.screen(tex, box, { alpha, uv })
  }

  /** Time on the clock of the viewer: minutes, seconds and frames. */
  time(view, seconds, alpha = 1) {
    const { stage } = this
    const d = PLACES.digits
    const frame = Math.floor(seconds * FPS + 0.001)
    const text = [Math.floor(frame / FPS / 60), Math.floor(frame / FPS) % 60, frame % FPS].map((n) => String(n).padStart(2, '0')).join(':')
    let x = view[0] + d.at[0]
    const high = d.tall / d.k
    const y = view[1] + view[3] - d.at[1] - high / 2
    stage.fill([x - 3, y + 2, 58, high - 4], BASE, { alpha })
    for (const ch of text) {
      const wide = ch === ':' ? d.colon : d.wide
      stage.picture(ui('digits'), [x, y, wide, high], { from: [d.from[ch === ':' ? 1 : 0] + (ch === ':' ? 0 : +ch * d.wide * d.k), 0, wide * d.k, d.tall], alpha })
      x += wide
    }
  }

  /** The playhead: where, from how far up, and how long. */
  head(x, y, long, alpha = 1) {
    this.stage.fill([x, y, 2, long], ACCENT, { alpha })
    this.stage.picture('head', [x - 5.5, y, 13, 21], { alpha })
  }
  /** On a look whose timeline has a scale of its own. */
  headAt(look, seconds, box, home, alpha = 1) {
    const [zero, second, y, long] = PANES[look].time
    this.head(zero + seconds * second - 0.5 + box[0] - home[0], y + box[1] - home[1], long, alpha)
  }

  // ---- 1 to 4: the window, cutting, asking ------------------------------------------------

  editing(t) {
    const { stage, film, clock } = this
    const u = t - CUT
    const a = t - ASK
    const built = ramp(t, OPEN + 0.35, OPEN + 3.6)

    // What is on screen, and where the two pointers are.
    let head, ghost = null, tex, uv, seen
    const closed = u >= 5.6
    if (u < 1.1) {
      // The film plays by itself, from the first clip to the last.
      head = clock % FULL
      const at = frameAt(head)
      seen = head
      this.run(at.reel)
      // The next clip sets off a little early, so that nothing stands still at the cut.
      this.run(frameAt((head + 0.7) % FULL).reel)
      this.last = film.ready(at.reel) ? at.reel : this.last ?? 'harbour'
      tex = film.tex(this.last)
    } else if (a < 3.3) {
      // By hand: a look along the clips, a cut, and the rest moves up.
      head = u < 3.4 ? 2.6 : u < 5.6 ? mix(2.6, SPLIT, go(u, 3.4, 4.3)) : SPLIT + ramp(u, 6.7, 8) * 2.6 + ramp(a, 0, 3.3) * 1.2
      if (u < 3.4) ghost = mix(3, 21.4, smooth(ramp(u, 1.1, 3.3)))
      const over = this.over(t)
      if (over !== null) ghost = over
      seen = ghost ?? head
      const at = frameAt(seen, closed)
      this.held = [at.reel, at.at]
      this.last = film.ready(at.reel) ? at.reel : this.last ?? 'harbour'
      tex = film.tex(this.last)
    } else {
      tex = this.run('asked')
      head = 4.25 + film.time('asked')
      seen = head
      const row = a < 4.1 ? 0 : a < 5 ? 1 : 2
      // Three rows, each with a line at its edge that belongs to nobody.
      uv = [0, 1 - (row * 544) / 1632, 1, 1 - (row * 544 + 540) / 1632]
      if (!tex) {
        tex = film.tex('nora')
        uv = undefined
      }
    }
    this.now.key = u > 4.15 && u < 5.1 ? 'split' : u > 5.5 && u < 6.7 ? 'delete' : null

    const toTrans = go(t, TRANS + 0.05, TRANS + 1.3)
    // Before the co-editor has done anything the two looks differ only in small things.
    const done = { title: ramp(a, 4, 4.2), library: ramp(a, 5.2, 5.5), viewer: 0, inspector: ramp(a, 5.2, 5.5) }
    const box = mixBox(PANES.cut.picture, PANES.trans.picture, toTrans)

    if (t > OPEN + 0.3) this.look(t < TRANS ? 'cut' : 'ask', t < TRANS ? 'ask' : 'trans', toTrans, {
      built,
      change: t < TRANS ? done : {},
      own: {
        viewer: (b, x, k, pa, pb) => {
          this.pane(pa, pb, b, t < TRANS ? 0 : k, x, BASE)
          if (built >= 1) this.picture(tex, box, x, uv)
          if (t > TRANS + 0.9) this.picture(this.run('harbour'), box, x * smooth(ramp(t, TRANS + 1, TRANS + 1.6)))
          this.time(b, seen, x)
        },
        agent: (b, x) => this.talk(b, x, a),
        timeline: (b, x) => this.lanes(b, x, { t, u, a, built, head, ghost, toTrans })
      }
    })

    // The light on the wall sharpens into the picture in the viewer.
    if (built < 1) {
      const on = this.lit ?? 1
      const near = ease(ramp(t, 1.6, OPEN + 2.4))
      const place = mixBox(this.beam, stage.put(PANES.cut.picture), near)
      if (tex) {
        // What spills over onto the wall around it.
        const spill = on * (1 - smooth(ramp(t, 1.4, OPEN + 1.2)))
        const [px, py, pw, ph] = place
        if (spill) stage.glow(tex, [px - pw * 0.3, py - ph * 0.5, pw * 1.6, ph * 2], { flat: true, focus: 0, power: 0.5 * spill, far: 6 })
        stage.glow(tex, place, { flat: true, focus: on, power: on, far: 5 })
      }
    }
    this.now.head = head
  }

  /** Where the visitor's mouse is on the clips, in seconds. */
  over(t) {
    const { mouse } = this.hand
    if (!mouse || t < CUT + 1.1 || t > ASK - 0.2) return null
    const [x, y] = this.inside(mouse.x, mouse.y)
    const s = (x - ZERO) / SECOND
    const long = FULL - (t > CUT + 6 ? REST : 0)
    return y > 627 && y < 850 && s >= 0 && s <= long ? s : null
  }

  /** The timeline of the first four parts, where every clip is a piece of its own. */
  lanes(b, x, { u, a, built, head, ghost, toTrans }) {
    const { stage } = this
    const [bare, busy] = [PANES.cut.panes.timeline, PANES.ask.panes.timeline]
    const asked = go(a, 3.9, 4.4)
    const move = (r) => [r[0] + b[0] - bare[0], r[1] + b[1] - bare[1], r[2], r[3]]
    stage.within(b, 10, () => {
      stage.fill(b, PANEL, { alpha: x })
      stage.picture(ui(bare[4]), move(bare), { alpha: x })
      stage.picture(ui(busy[4]), move(busy), { alpha: x * asked })
      const piece = (name, box, alpha = 1, part = 1) => {
        const from = PLACES.clips[name].from
        stage.picture(ui('clips'), move([box[0], box[1], box[2] * part, box[3]]), { from: [from[0], from[1], from[2] * part, from[3]], alpha: x * alpha, radius: 4 })
      }
      const parted = u >= 4.45
      const gone = go(u, 5.6, 5.95)
      const closed = go(u, 5.75, 6.6)
      const place = (name) => {
        const p = PLACES.clips[name]
        const from = p.cut0 ?? p.cut1
        return mixBox(p.cut2 ? mixBox(from, p.cut2, name === 'DeskLeft' ? 0 : closed) : from, p.ask ?? from, asked)
      }
      const row = parted ? ['Harbour', 'Nora', 'DeskLeft', 'DeskRight', 'Dance', 'City'] : ['Harbour', 'Nora', 'Desk', 'Dance', 'City']
      const boxes = {}
      for (const [i, name] of row.entries()) {
        const box = (boxes[name] = place(name))
        // They fall into place one by one while the window comes together.
        const e = built < 1 ? out(ramp(built, 0.42 + i * 0.075, 0.66 + i * 0.075)) : 1
        const alpha = (name === 'DeskRight' ? 1 - gone : 1) * smooth(Math.min(1, e * 2))
        piece(name, [box[0], box[1] - (1 - e) * 130, box[2], box[3]], alpha)
      }
      const e = built < 1 ? out(ramp(built, 0.72, 1)) : 1
      const voice = place('Voice')
      piece('Voice', [voice[0], voice[1] + (1 - e) * 90, voice[2], voice[3]], smooth(e))
      // A mark wherever two clips meet. It opens the transitions.
      const y = boxes.Harbour[1] + 21
      for (const [i, name] of row.slice(0, -1).entries()) {
        const end = boxes[name][0] + boxes[name][2]
        const near = Math.abs(boxes[row[i + 1]][0] - end) < 3 ? 1 : 0
        const right = name === 'DeskLeft' && gone > 0 ? smooth(ramp(closed, 0.92, 1)) : name === 'DeskRight' ? 1 - gone : near
        stage.picture(ui('clips'), move([end - 8, y, 18, 18]), { from: PLACES.join, alpha: x * right * ramp(built, 0.92, 1) })
      }
      if (parted) {
        // The part on the right has been picked, and then it goes.
        const flash = 1 - ramp(u, 4.45, 4.95)
        const cut = boxes.DeskRight[0]
        stage.fill(move([cut - 1, boxes.DeskRight[1] - 10 * flash, 2, 60 + 20 * flash]), WHITE, { alpha: x * flash })
        stage.fill(move(boxes.DeskRight), WHITE, { line: 2, radius: 5, alpha: x * smooth(ramp(u, 5, 5.15)) * (1 - gone) })
      }
      // What the co-editor adds arrives as clips like all the others.
      const pop = (name, from, long = 0.28) => {
        const k = out(ramp(a, from, from + long))
        const box = PLACES.clips[name].ask
        piece(name, [box[0], box[1] + (1 - k) * 10, box[2], box[3]], k)
      }
      pop('Name tag', 4.05)
      const said = Object.keys(PLACES.clips).filter((n) => PLACES.clips[n].kind === 'text')
      for (const [i, name] of said.entries()) pop(name, 4.5 + i * 0.1)
      const song = PLACES.clips['Good morning'].ask
      piece('Good morning', song, ramp(a, 5, 5.1), smooth(ramp(a, 5, 5.7)))

      const last = PANES.trans.panes.timeline
      if (toTrans > 0) stage.picture(ui(last[4]), [b[0], b[1], last[2], last[3]], { alpha: x * smooth(ramp(toTrans, 0.15, 0.8)) })
      else {
        const shown = x * smooth(ramp(built, 0.8, 1))
        this.head(move([ZERO + head * SECOND - 0.5, 0, 0, 0])[0], move([0, 627, 0, 0])[1], 311, shown)
        if (ghost !== null) this.pointer(ZERO + ghost * SECOND, 627, 311, ghost, shown)
      }
    })
  }

  /** The second pointer: a white line with the time of the frame under it. */
  pointer(x, y, long, seconds, alpha) {
    const { stage } = this
    stage.fill([x - 0.5, y, 2, long], PANEL, { alpha: 0.45 * alpha })
    stage.fill([x, y, 1, long], LIGHT, { alpha })
    const frame = Math.floor(seconds * FPS)
    const text = `${Math.floor(frame / FPS / 60)}:${String(Math.floor(frame / FPS) % 60).padStart(2, '0')}:${String(frame % FPS).padStart(2, '0')}`
    stage.fill([x, y + 3, text.length * 5.9 + 7, 15], LIGHT, { alpha, radius: 3 })
    stage.write(text, [x + 5, y + 14], { size: 10, weight: 600, ink: '#1a1b1f', alpha })
  }

  /** The co-editor: the request being typed, sent, and answered step by step. */
  talk(b, x, a) {
    const { stage } = this
    const [idle, done] = [PANES.cut.panes.agent, PANES.ask.panes.agent]
    const move = (r) => [r[0] + b[0] - idle[0], r[1] + b[1] - idle[1], r[2], r[3]]
    const { box, letters } = PLACES.typed
    const sent = a > 3.3
    this.now.talking = a > 1 && a < 6
    stage.within(b, 10, () => {
      stage.fill(b, PANEL, { alpha: x })
      stage.picture(ui((sent ? done : idle)[4]), move(idle), { alpha: x })
      if (!sent) {
        const n = Math.round(ramp(a, 1, 3) * letters.length)
        if (!n) return
        const [end, top] = letters[n - 1]
        const first = letters.findIndex((l) => l[1] > letters[0][1] + 4)
        const [px, py] = [(v) => (v - box[0]) * 3, (v) => (v - box[1]) * 3]
        if (n <= first) {
          // One line so far, so the field is still low and the line stands where the second one will be.
          stage.picture(ui('typed-1'), move(box), { alpha: x })
          stage.fill(move([1186, 868, 302, 20]), FIELD, { alpha: x })
          stage.picture(ui('typed-2'), move([1186, 868, end - 1185.5, 19.5]), { from: [px(1186), py(848.8), (end - 1185.5) * 3, 58.5], alpha: x })
          if (this.clock % 1 < 0.6) stage.fill(move([end + 0.5, 870, 1, 15]), LIGHT, { alpha: x })
        } else {
          stage.picture(ui('typed-2'), move(box), { alpha: x })
          stage.fill(move([end + 0.5, 868.4, Math.max(0, 1489 - end), 19.6]), FIELD, { alpha: x })
          if (this.clock % 1 < 0.6) stage.fill(move([end + 0.5, top - 1, 1, 15]), LIGHT, { alpha: x })
        }
        return
      }
      const steps = [3.3, 4.2, 5.05, 5.85]
      const i = steps.findLastIndex((s) => a >= s)
      const came = smooth(ramp(a, steps[i], steps[i] + 0.14))
      const place = move(PLACES.talk)
      // The request rises from the field it was written in.
      const rise = i === 0 ? (1 - out(ramp(a, 3.3, 3.7))) * 60 : 0
      if (i < 3 || came < 1) {
        stage.fill(place, PANEL, { alpha: x })
        if (i > 0) stage.picture(ui(`talk-${i}`), place, { alpha: x })
        stage.within(place, 0, () => stage.picture(ui(`talk-${i + 1}`), [place[0], place[1] + rise, place[2], place[3]], { alpha: x * came }))
      }
    })
  }

  // ---- 5 and 6: the picture fills the screen, and becomes one of many ----------------------

  showing(t) {
    const { stage, film, clock } = this
    const { hand } = this
    let tex
    const wall = t > WALL + 2.7
    stage.fill([0, 0, this.w, this.h], BASE, { flat: true })
    const nora = t > COLOUR - 0.35
    if (t < WALL + 0.12) {
      const at = (t - SHOW_FROM) / SHOW_EACH
      const i = clamp(Math.floor(at), 0, SHOW.length - 1)
      let [id, from, to] = SHOW[i]
      let k = clamp((at - i - 0.16) / 0.66)
      if (hand.transition) {
        id = hand.transition.id
        // Over and over while it is being looked at, with a rest at either end.
        const loop = ((clock - hand.transition.since) % 2.1) / 1.25
        k = clamp(loop - 0.06)
        if ((Math.floor((clock - hand.transition.since) / 2.1) & 1) === 1) [from, to] = [to, from]
      } else this.now.transition = k > 0 && k < 1 ? id : null
      if (hand.transition) this.now.transition = id
      const next = SHOW[Math.min(SHOW.length - 1, i + 1)]
      this.run(from)
      this.run(to)
      film.warm('transition', SHOW[i][0])
      film.warm('transition', next[0])
      tex = k <= 0 ? film.tex(from) : k >= 1 ? film.tex(to) : film.transition(id, from, to, ease(k) * 0.5 + k * 0.5, clock)
      if (tex === film.out.tex) film.shrink()
    }
    // The last picture gives way to a wall of bricks with a neon sign.
    const bricks = ramp(t, WALL - 0.55, WALL + 0.1)
    if (bricks > 0 && !nora) {
      this.run('neon')
      if (t > WALL + 2) this.run('graphics')
      this.sign ??= film.target(1280, 720)
      film.background('bricks', clock, this.sign)
      film.graphic('neon', [0, 0, 1, 1], 1, this.sign)
      film.shrink(this.sign)
    }
    if (t > WALL - 2 && t < COLOUR) this.warmTiles()
    if (wall) {
      const seen = smooth(ramp(t, WALL + 2.7, WALL + 3.3)) * (1 - smooth(ramp(t, COLOUR - 0.3, COLOUR + 0.2)))
      this.tiles(seen)
    }
    if (bricks < 1 && tex) this.picture(tex, BIG)
    if (bricks > 0 && !nora) {
      this.picture(this.sign?.tex, BIG, smooth(bricks))
      // The bricks go on under the words, for as long as this is a wall and not a tile.
      const on = smooth(bricks) * (1 - smooth(ramp(t, WALL + 2.6, WALL + 3)))
      if (this.sign && on) {
        const [x, y, w, h] = BIG
        stage.screen(this.sign.tex, [x + w - 0.5, y, w * 0.18, h], { uv: [0.999, 1, 0.82, 0], alpha: on })
        if (this.tall) {
          stage.screen(this.sign.tex, [x, y - h * 0.18 + 0.5, w, h * 0.18], { uv: [0, 0.82, 1, 0.999], alpha: on })
          stage.screen(this.sign.tex, [x, y + h - 0.5, w, h * 0.18], { uv: [0, 0.001, 1, 0.18], alpha: on })
        }
      }
    }
    if (nora) {
      this.picture(this.sign?.tex, BIG)
      this.picture(this.run('nora'), BIG, smooth(ramp(t, COLOUR - 0.35, COLOUR + 0.05)))
    }
    if (t > WALL + 0.3 && t < COLOUR - 0.2) this.now.graphics = true
  }

  /** Lets the browser get the sixteen backgrounds ready, one with every frame. */
  warmTiles() {
    this.warmed ??= 0
    if (this.warmed < TILES.length) this.film.warm('background', TILES[this.warmed++][0])
  }

  tiles(alpha) {
    const { stage, film, clock } = this
    this.wall ??= film.target(...(this.light ? [1920, 1080] : [2560, 1440]))
    const some = this.light ? 5 : 8
    for (let n = 0; n < some; n++) {
      const i = this.turn++ % TILES.length
      const [background, graphic] = TILES[i]
      if (graphic === 'neon') continue
      const [c, r] = [i % 4, Math.floor(i / 4)]
      film.tile(this.wall, background, clock + i * 3.7, c, r)
      const [gc, gr] = [graphic % 4, Math.floor(graphic / 4)]
      film.graphicOn(this.wall, 'graphics', [gc / 4 + 0.0006, 1 - (gr + 1) / 4 + 0.001, (gc + 1) / 4 - 0.0006, 1 - gr / 4 - 0.001], c, r)
    }
    film.shrink(this.wall)
    // As many as the screen holds. After the fourth one it starts over.
    const [across, down] = [BIG[2] + GAP, BIG[3] + GAP]
    const [x0, y0] = this.inside(0, 0)
    const [x1, y1] = this.inside(this.w, this.h)
    for (let y = Math.floor((y0 - BIG[1]) / down); y * down + BIG[1] < y1; y++) {
      for (let x = Math.floor((x0 - BIG[0]) / across); x * across + BIG[0] < x1; x++) {
        if (!x && !y) continue
        const box = [BIG[0] + x * across, BIG[1] + y * down, BIG[2], BIG[3]]
        const [c, r] = [(x + 1) & 3, (y + 1) & 3]
        if (c === 1 && r === 1) stage.screen(this.sign?.tex ?? this.wall.tex, box, { alpha, radius: 10 })
        else stage.screen(this.wall.tex, box, { alpha, radius: 10, uv: [c / 4 + 0.0004, 1 - r / 4 - 0.0007, (c + 1) / 4 - 0.0004, 1 - (r + 1) / 4 + 0.0007] })
      }
    }
  }

  // ---- 7 to 11: the window again ------------------------------------------------------------

  windowed(t) {
    const { film, hand } = this
    // Which two looks it is between.
    let i = LOOKS.findLastIndex(([, from]) => t >= from)
    let [a, b, k] = i < 0 ? ['trans', 'trans', 0] : [LOOKS[i][0], LOOKS[i][3], go(t, LOOKS[i][1], LOOKS[i][2] + 1e-6)]
    if (hand.look && t > YOURS + 0.9 && t < SEASONS - 0.3) {
      ;[a, b] = [hand.look.from, hand.look.id]
      k = ease(ramp(this.clock - hand.look.since, 0, 0.75))
    }
    this.now.look = LAYOUTS.includes(b) ? (k > 0.4 ? b : a) : null

    const close = go(t, SEASONS - 0.1, SEASONS + 1.1)
    const alpha = 1 - smooth(ramp(close, 0.25, 0.8))
    const picture = PANES[a].picture && PANES[b].picture ? mixBox(PANES[a].picture, PANES[b].picture, k) : (PANES[b].picture ?? PANES[a].picture)

    // The finished film takes over from the shot of Nora when the sound comes.
    let tex, seen, over
    if (t < SOUND + 0.5) {
      this.run('nora')
      tex = this.graded(t)
      seen = 4.4 + film.time('nora')
      if (t > SOUND - 1) over = this.run('film')
      if (t <= SOUND) over = null
    }
    if (t > SOUND + 0.25) seen = this.sung ?? film.time('film')
    if (t >= SOUND + 0.5) tex = this.run('film')

    // The window goes back to being one card among the others.
    if (close > 0) this.stage.cam = this.travel(this.cams.all, this.onCard(picture), close)
    const none = (l) => l === 'yt0' || l === 'yt1'
    const film1 = none(a) ? (none(b) ? 0 : k) : none(b) ? 1 - k : 1
    this.look(a, b, k, {
      alpha,
      own: {
        viewer: (box, x, kk, pa, pb) => {
          this.pane(pa, pb, box, kk, x, BASE)
          this.picture(tex, picture, x * film1)
          if (over) this.picture(over, picture, x * smooth(ramp(t, SOUND, SOUND + 0.5)))
          if (film1 > 0.5) this.time(box, seen, x * film1)
          if (a === 'colour' || b === 'colour') this.measure(box, x * (b === 'colour' ? k : 1 - ramp(k, 0, 0.3)))
        },
        inspector: (box, x, kk, pa, pb) => {
          this.pane(pa, pb, box, kk, x)
          if (b === 'level' || a === 'level') this.sliders(box, x, b === 'level' ? kk : 1 - kk)
        },
        timeline: (box, x, kk, pa, pb) => {
          this.pane(pa, pb, box, kk, x)
          this.stage.within(box, 10, () => {
            if (b === 'level') this.sound(box, x * kk, t, seen)
            else if (a === 'level') this.sound(box, x * (1 - kk), t, seen)
            if (b === 'mix') this.meters(box, x * kk, t, seen)
            else if (a === 'mix') this.meters(box, x * (1 - kk), t, seen)
            for (const [l, f] of a === b ? [[a, 1]] : [[a, 1 - kk], [b, kk]]) if (PANES[l].time && l !== 'level') this.headAt(l, seen, box, PANES[l].panes.timeline, x * smooth(ramp(f, 0.5, 1)))
          })
        }
      }
    })
    if (close > 0 && tex) this.stage.screen(tex, picture, { alpha: 1 - smooth(ramp(t, SEASONS + 1.1, SEASONS + 1.5)), radius: 14 * close })
    if (t > SCRIPT + 0.8 && t < TUBE + 0.8) this.prompter(t)
    if (t > TUBE + 0.8 && t < YOURS) this.carry(t)
    if (t > YOURS + 7) this.keys(t)
  }

  /** Filters, one after the other, each pushed over the last. */
  graded(t) {
    const { film, hand, clock } = this
    if (hand.filter) {
      this.now.filter = hand.filter.id
      const tex = film.filtered('nora', hand.filter.last, hand.filter.id, 1, { fade: smooth(ramp(clock - hand.filter.since, 0, 0.22)) })
      this.cut = 1
      film.shrink()
      return tex
    }
    const at = clamp((t - LOOK_FROM) / LOOK_EACH, 0, LOOKS_SHOWN.length - 1.0001)
    const i = Math.floor(at)
    this.cut = smooth(clamp((at - i - 0.1) / 0.62))
    this.now.filter = LOOKS_SHOWN[this.cut > 0.5 ? i + 1 : i]
    const tex = film.filtered('nora', LOOKS_SHOWN[i], LOOKS_SHOWN[i + 1], this.cut)
    film.shrink()
    return tex
  }

  /** The waveform beside the picture, and the edge of the filter that is being pushed in. */
  measure(box, alpha) {
    const [dx, dy] = [box[0] - PANES.colour.panes.viewer[0], box[1] - PANES.colour.panes.viewer[1]]
    this.scope.draw(this.film.out.tex, [1010 + dx, 133.5 + dy, 190, 372], alpha)
    const p = PANES.colour.picture
    if (this.cut > 0.001 && this.cut < 0.999) this.stage.fill([p[0] + dx + p[2] * this.cut - 0.75, p[1] + dy, 1.5, p[3]], WHITE, { alpha: alpha * 0.85 })
  }

  /** How much there is of each shape right now. */
  shape(t) {
    const { hand, clock } = this
    if (hand.shape) {
      const k = ease(ramp(clock - hand.shape.since, 0, 0.6))
      this.now.shape = hand.shape.id
      return SHAPES.map((s, i) => mix(hand.shape.last[i], s === hand.shape.id ? 1 : 0, k))
    }
    const u = t - SOUND
    const steps = [1.4, 2.5, 3.5, 4.5]
    const i = steps.findLastIndex((s) => u >= s)
    this.now.shape = i < 0 ? null : SHAPES[i]
    if (i < 0) return [0, 0, 0, 0]
    const k = go(u, steps[i], steps[i] + 0.55)
    return SHAPES.map((_, n) => (n === i ? k : n === i - 1 ? 1 - k : 0))
  }

  sliders(box, x, k) {
    const mixed = (this.mixed = this.shape(this.t))
    for (const [i, s] of SHAPES.entries()) this.stage.picture(ui(PLACES.shapes[s]), [box[0], box[1], 288, 415], { alpha: x * k * smooth(clamp(mixed[i])), radius: 10 })
  }

  sound(box, alpha, t, seen) {
    if (alpha <= 0.002) return
    const { stage } = this
    const [hx, hy] = PANES.level.panes.timeline
    const at = PLACES.song.box
    const place = [at[0] + box[0] - hx, at[1] + box[1] - hy, at[2], at[3]]
    this.wave.draw(place, this.mixed ?? [0, 0, 0, 0], alpha)
    for (const x of [15, at[2] - 15]) {
      stage.fill([place[0] + x - 5, place[1] - 1.5, 10, 10], BASE, { radius: 5, alpha: alpha * 0.8 })
      stage.fill([place[0] + x - 4.5, place[1] - 1, 9, 9], LIGHT, { radius: 4.5, alpha })
    }
    this.headAt('level', seen, box, PANES.level.panes.timeline, alpha)
  }

  /** The level of each channel, following the film. */
  meters(box, alpha, t, seen) {
    if (alpha <= 0.002) return
    const { stage, clock } = this
    const [hx, hy] = PANES.mix.panes.timeline
    // Someone speaks while there are captions, and the song is there all the time.
    const said = Object.values(PLACES.clips).some((c) => c.kind === 'text' && seen > c.at[0] && seen < c.at[0] + c.at[1])
    const voice = said ? 0.34 + 0.3 * Math.abs(Math.sin(seen * 13.1) * Math.sin(seen * 5.3 + 1)) + 0.08 * Math.sin(seen * 29) : 0
    const song = this.wave.at(seen)
    const levels = [voice, song * 0.75, Math.max(voice, song * 0.75) * 1.05]
    this.needles ??= [0, 0, 0]
    this.peaks ??= [0, 0, 0]
    for (const [i, x] of [147.33, 343.33, 1271.33].entries()) {
      const want = clamp(levels[i]) ** 0.55
      this.needles[i] = Math.max(want, this.needles[i] - this.dt * 0.9)
      this.peaks[i] = Math.max(this.needles[i], this.peaks[i] - this.dt * 0.12)
      for (const [n, side] of [0, 9.33].entries()) {
        const v = this.needles[i] * (n ? 0.985 : 1)
        const [left, high] = [x + side + box[0] - hx, 212.3 * v]
        stage.fill([left, 902.6 - high + box[1] - hy, 7, high], GREEN, { alpha })
        stage.fill([left, 902.6 - 212.3 * this.peaks[i] + box[1] - hy, 7, 1.2], LIGHT, { alpha: alpha * 0.8 })
      }
    }
  }

  /** The script in large letters. The words light up as they are said, and the page moves along. */
  prompter(t) {
    const { stage } = this
    const { words, heads, area, page, back } = PLACES.booth
    const alpha = smooth(ramp(t, SCRIPT + 1.35, SCRIPT + 1.8)) * (1 - smooth(ramp(t, TUBE - 0.3, TUBE + 0.35)))
    if (alpha <= 0.002) return
    const said = ramp(t, SCRIPT + 2.1, TUBE - 0.35) * (words.length + 0.6)
    // The line being read stays where it is, and the page glides on a few words ahead of its end.
    const line = (n) => [-3, -2, -1, 0, 1, 2, 3].reduce((sum, i) => sum + words[clamp(n + i, 0, words.length - 1)][2], 0) / 7
    const n = Math.floor(said)
    const glide = mix(line(n), line(n + 1), said - n) - words[0][2]
    stage.fill(WHOLE, BOOTH, { alpha, radius: 11 })
    stage.picture(ui(back), WHOLE, { alpha, radius: 11 })
    stage.within(page, 0, () => {
      for (const [i, [, x, y, w, h]] of [...words, ...heads].entries()) {
        const box = [x - 2, y - glide, w + 4, h]
        if (box[1] > page[1] + page[3] || box[1] + h < page[1]) continue
        const from = [(x - 2 - area[0]) * 2.5, (y - area[1]) * 2.5, (w + 4) * 2.5, h * 2.5]
        const k = i < words.length ? clamp((said - i) * 1.6) : 0
        if (k < 1) stage.picture(ui(PLACES.booth.unsaid), box, { from, alpha })
        if (k > 0) stage.picture(ui(PLACES.booth.said), box, { from, alpha: alpha * k })
      }
      const [px, py, pw, ph] = page
      stage.fill([px, py, pw, ph * 0.26], BOOTH, { alpha, fall: [1, 0] })
      stage.fill([px, py + ph * 0.62, pw, ph * 0.36], BOOTH, { alpha, fall: [0, 1] })
      stage.fill([px, py + ph * 0.98, pw, ph * 0.02], BOOTH, { alpha })
    })
  }

  /** A clip on its way from the YouTube panel to the timeline. */
  carry(t) {
    const { stage } = this
    const u = t - TUBE
    const [button, screen, goal] = [[425, 565, 129, 26], [6, 130, 560, 315], [1070, 765, 365, 60]]
    const press = between(u, 1.9, 2.05, 2.15, 2.4)
    if (press) stage.fill(button, WHITE, { radius: 6, alpha: press * 0.35 })
    const k = ease(ramp(u, 2.15, 3.2))
    if (k <= 0 || k >= 1) return
    const box = mixBox(screen, goal, k)
    box[1] -= Math.sin(k * Math.PI) * 60
    const [, , w, h] = box
    const from = PANES.yt0.panes.library
    stage.shadow(box, { radius: 6, soft: 24, down: 12, alpha: 0.5 })
    stage.within(box, 6, () => {
      const s = Math.max(w / screen[2], h / screen[3])
      const [fw, fh] = [screen[2] * s, screen[3] * s]
      stage.picture(ui(from[4]), [box[0] + (w - fw) / 2, box[1] + (h - fh) / 2, fw, fh], { from: [0, (screen[1] - from[1]) * 2, screen[2] * 2, screen[3] * 2] })
    })
  }

  keys(t) {
    const { stage } = this
    const alpha = between(t, YOURS + 7.4, YOURS + 7.8, SEASONS - 0.35, SEASONS - 0.05)
    if (alpha <= 0.002 || this.hand.look) return
    this.now.keys = true
    const [x, y, w, h] = PLACES.keys.box
    const k = mix(0.97, 1, alpha)
    stage.fill(WHOLE, [0, 0, 0, 1], { alpha: alpha * 0.55, radius: 11 })
    const box = [x + (w * (1 - k)) / 2, y + (h * (1 - k)) / 2, w * k, h * k]
    stage.shadow(box, { radius: 12, soft: 40, down: 20, alpha: 0.6 * alpha })
    stage.picture(ui(PLACES.keys.file), box, { alpha, radius: 12 })
  }

  // ---- 12: the start screen ------------------------------------------------------------------

  home(t) {
    const { stage } = this
    const leave = 1 - smooth(ramp(t, GET - 0.95, GET - 0.25))
    stage.cam = this.cams.home
    const at = go(t, SEASONS - 0.1, SEASONS + 1)
    for (const [i, card] of PLACES.cards.entries()) {
      if (this.few && card.box[1] > 500) continue
      const own = card.name === 'A day with Nora'
      const e = own ? smooth(ramp(at, 0.86, 1)) : out(ramp(t, SEASONS + 0.95 + i * 0.07, SEASONS + 1.65 + i * 0.07))
      const alpha = e * leave
      if (alpha <= 0.002) continue
      const b = card.box
      const box = [b[0], b[1] + (own ? 0 : (1 - e) * 40), b[2], b[3]]
      stage.shadow(box, { radius: 8, soft: 22, down: 12, alpha: 0.5 * alpha })
      stage.picture(ui('cards'), box, { from: card.from, alpha, radius: 6 })
      const size = Math.max(15, 13 / stage.cam.s)
      const face = 'Arial, Helvetica, sans-serif'
      stage.write(card.name, [box[0] + 1, box[1] + box[3] + 12 + size], { size, weight: 700, face, ink: '#f7f8fa', alpha })
      stage.write(card.note, [box[0] + 1, box[1] + box[3] + 14 + size * 2.2], { size: size * 0.84, weight: 700, face, ink: '#d3d7de', alpha })
    }
  }

  /** The season the room should wear, or undefined for today's. */
  season(t) {
    if (this.hand.season && t > SEASONS + 0.5 && t < GET - 0.4) return this.hand.season.id
    if (t < SEASON_FROM - 0.3 || t > GET - 0.6) return undefined
    return SEASON_LIST[clamp(Math.floor((t - SEASON_FROM) / SEASON_EACH), 0, SEASON_LIST.length - 1)]
  }

  /** How dark it has to be behind the words on either side, 0 to 1. */
  shade(t) {
    const left = Math.max(
      between(t, CUT + 0.2, CUT + 1.1, WALL + 0.1, WALL + 1),
      between(t, SOUND + 0.2, SOUND + 1.1, YOURS - 0.1, YOURS + 0.8)
    )
    const right = Math.max(between(t, WALL - 0.5, WALL + 0.4, SOUND - 0.2, SOUND + 0.5), between(t, TUBE - 0.4, TUBE + 0.4, YOURS - 0.4, YOURS + 0.4))
    const cut = between(t, TUBE - 0.4, TUBE + 0.4, YOURS - 0.4, YOURS + 0.4)
    return [left * (1 - cut), right]
  }

  /** Whether any of the wall is to be seen. */
  bare(t) {
    return t < TRANS + 1.75 || t > COLOUR + 0.3
  }

  /** 0 while everything hangs in the room, and 1 when it has gone up. */
  lifted(t) {
    return Math.max(Math.min(ease(ramp(t, 2.2, OPEN + 1.6)), 1 - ease(ramp(t, SEASONS + 0.1, SEASONS + 1.4))), ease(ramp(t, GET + 0.5, GET + 2)))
  }

  /** Where a choice by hand starts from. */
  pick(kind, id) {
    const { hand, clock, t } = this
    if (kind === 'shape') hand.shape = { id, since: clock, last: this.shape(t) }
    else if (kind === 'look') {
      const from = hand.look?.id ?? this.now.look ?? 'classic'
      if (from !== id) hand.look = { id, from, since: clock }
    } else if (kind === 'filter') hand.filter = { id, since: clock, last: hand.filter?.id ?? this.now.filter }
    else hand[kind] = { id, since: clock }
  }
}

const LAMPS = ['#ff5f57', '#febc2e', '#28c840'].map((c) => colour(c))

export { LAYOUTS, SEASON_LIST, SHAPES, taken }
