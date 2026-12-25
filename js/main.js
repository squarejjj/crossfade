// Brings the page to life: turns scrolling into seconds, runs the stage, and connects the words with it.
// Without this file, or for people who prefer less motion, the page shows its pictures instead.

import { Dock } from './dock.js'
import { Film, FILTERS, TRANSITIONS } from './film.js'
import { AT, clamp, ease, LONG, mix, partAt, PARTS } from './parts.js'
import { Room } from './room.js'
import { SEASONS, seasonNow } from './seasons.js'
import { Listener } from './sound.js'
import { Stage } from './stage.js'
import { SEASON_LIST, Tour } from './tour.js'

const root = document.documentElement
const $ = (s, el = document) => el.querySelector(s)
const all = (s, el = document) => [...el.querySelectorAll(s)]
/** How far one second is, in parts of the window's height. */
const PACE = 0.26

function live() {
  const stage = new Stage($('#stage'))
  const film = new Film(stage)
  const tour = new Tour(stage, film)
  const shade = all('.shade')
  const parts = PARTS.map((p) => ({ ...p, el: $(`#${p.id}`), copy: $(`#${p.id} .copy`) }))
  const dock = new Dock($('#dock'), { scrub: (t) => jump(t), play: () => play(!playing) })

  // ---- Sizes ---------------------------------------------------------------------------

  let w, h, free, dpr, tall, short
  let slow = 0
  function measure() {
    w = root.clientWidth
    // The height that stays the same when a phone hides its address bar.
    h = $('.ruler').offsetHeight
    tall = w / innerHeight < 1.02 || (w < 900 && innerHeight > 560)
    short = !tall && innerHeight <= 560
    root.classList.toggle('is-tall', tall)
    root.classList.toggle('is-short', short)
    const fit = (tight) => {
      root.classList.toggle('is-tight', tight > 0)
      root.classList.toggle('is-tighter', tight > 1)
      free = $('.ruler.is-small').offsetHeight - $('#dock').getBoundingClientRect().height - (tall ? 8 : 10)
      if (tight < 2 && !tall && parts.slice(0, -1).some((p) => p.copy.offsetHeight > free - (tight ? 24 : 72))) fit(tight + 1)
    }
    fit(0)
    dpr = Math.min(devicePixelRatio || 1, [2, 1.5, 1.2, 1][slow])
    for (const p of parts) {
      p.top = p.el.offsetTop
      p.high = p.el.offsetHeight
      p.words = p.copy.offsetHeight
      const css = getComputedStyle(p.el)
      p.before = parseFloat(css.paddingTop)
      p.after = parseFloat(css.paddingBottom)
      if (p.id === 'download') continue
      // Where the words come to rest: in the middle, or low down on a narrow screen.
      const rest = p.id === 'seasons' && !tall ? free * 0.19 : tall ? free - p.words - 10 : (free - p.words) / 2
      p.stick = Math.max(tall ? 90 : 14, rest)
      // They rest at the same seconds everywhere. Words that stand lower would come and go too early.
      const late = p.stick + p.words / 2 - free / 2
      if (p.id !== 'start') p.before += late
      p.after -= late
      p.copy.style.cssText = `top: ${p.stick}px; margin-top: ${p.id === 'start' ? 0 : late}px; margin-bottom: ${-late}px`
      p.near = null
    }
    const box = parts[1].copy.getBoundingClientRect()
    const title = document.createRange()
    title.selectNodeContents($('h1'))
    const words = parts.at(-2)
    // Above this line there is room for pictures, and on a wide screen the cards stand below it.
    const low = Math.round(tall ? Math.min(...parts.slice(0, -1).map((p) => p.stick)) - 14 : words.stick + words.words + 26)
    shade[2].style.top = `${low - 64}px`
    stage.size(w, h, dpr)
    tour.size({ w, h, dock: h - free, copy: [box.left, box.right], title: title.getBoundingClientRect().right, top: parts[0].stick, tall, low })
    dock.size()
    // On a phone on its side everything hangs above the second line of words.
    rooms.floor = tall ? tour.areas.shelf[1] : short ? words.stick + words.copy.querySelector('p').offsetTop + 12 : low
    dress()
  }

  // ---- Scrolling and seconds ------------------------------------------------------------

  const end = () => root.scrollHeight - innerHeight
  /** Which second it is when the page is this far down. The middle of the window counts. */
  function timeAt(y) {
    const half = innerHeight / 2
    const first = parts[0]
    if (y < first.high - half) return (first.long * y) / (first.high - half)
    const mid = y + half
    const p = parts.findLast((x) => mid >= x.top)
    const long = p.id === 'download' ? end() + half - p.top : p.high
    return p.at + p.long * clamp((mid - p.top) / long)
  }
  function placeOf(t) {
    const half = innerHeight / 2
    const p = parts.find((x) => x.id === partAt(t).id)
    const k = (t - p.at) / p.long
    if (p.id === 'start') return k * (p.high - half)
    return p.top - half + k * (p.id === 'download' ? end() + half - p.top : p.high)
  }

  let playing = false
  let ride = null
  let seconds = 0
  let settle = false
  const jump = (t) => {
    stop()
    window.scrollTo(0, placeOf(t))
  }
  function stop() {
    playing = false
    ride = null
  }
  function play(on) {
    ride = null
    playing = on
    if (on && end() - scrollY < 4) window.scrollTo(0, 0)
    at = scrollY
  }
  let at = 0
  /** A short way is travelled. A long one is a crossfade, what else. */
  function go(t, id) {
    playing = false
    if (id) history.replaceState(null, '', `#${id}`)
    const y = id === 'download' ? parts.at(-1).top : placeOf(t)
    if (Math.abs(t - seconds) < 13) {
      ride = { from: scrollY, to: y, since: performance.now(), long: 700 + 45 * Math.abs(t - seconds) }
      return
    }
    ride = null
    const cut = () => {
      window.scrollTo(0, y)
      seconds = timeAt(y)
      settle = true
      draw(performance.now(), true)
    }
    if (document.startViewTransition) document.startViewTransition(cut)
    else cut()
  }
  for (const type of ['wheel', 'touchstart', 'pointerdown']) addEventListener(type, (e) => !e.target.closest?.('#dock') && stop(), { passive: true })
  addEventListener('keydown', (e) => ['ArrowUp', 'ArrowDown', 'PageUp', 'PageDown', 'Home', 'End', ' ', 'Tab'].includes(e.key) && !e.target.closest?.('#dock') && stop())
  for (const a of all('a[href^="#"]')) a.addEventListener('click', (e) => {
    const id = a.getAttribute('href').slice(1)
    const p = PARTS.find((x) => x.id === id)
    if (!p || e.metaKey || e.ctrlKey || e.shiftKey) return
    e.preventDefault()
    go(id === 'start' && !a.dataset.part ? 0 : p.rest, id)
    // Someone who came by the keyboard goes on from there.
    if (e.detail) return
    const title = $(`#${id} :is(h1, h2)`)
    title.tabIndex = -1
    title.focus({ preventScroll: true })
  })
  addEventListener('focusin', (e) => {
    const p = parts.find((x) => x.copy.contains(e.target))
    if (p && p.id !== 'download' && p.near < 0.9 && !e.target.matches('h1, h2')) requestAnimationFrame(() => jump(p.rest))
  })

  // ---- The room behind it ---------------------------------------------------------------

  const canvases = all('.room')
  const rooms = { list: [new Room(canvases[0])], on: 0, fade: null, worn: undefined, floor: 300 }
  /** What would hang into the title on a low window goes up by this much, in the app’s own size. */
  const RAISED = { christmas: 46, lunar: 62, harvest: 24 }
  const today = seasonNow('auto')
  // What hangs there is made for a window of the app’s own size, and grows and shrinks with this one.
  const wear = (room, season) => {
    const k = (rooms.scale = tall ? 1 : clamp(Math.min(w / 1480, h / 860), 0.42, 1.7))
    room.dress(season, { w: w / k, h: h / k, dpr: Math.min(dpr, 1.5) * k, floor: rooms.floor / k })
  }
  function dress() {
    rooms.fade = null
    rooms.worn = rooms.worn === undefined ? today : rooms.worn
    const room = rooms.list[rooms.on]
    wear(room, rooms.worn)
    room.settle()
    canvases[1].style.opacity = rooms.on
  }
  /** Paints the next season on the other canvas while nobody is waiting for it. */
  const idle = window.requestIdleCallback ?? ((f) => setTimeout(f, 80))
  const prepare = (room, season) => {
    wear(room, season)
    room.settle(season === 'newyear' ? 2.4 : 7)
  }
  function ahead(t) {
    if (rooms.fade || t < AT.yours + 2 || t > AT.download - 1) return
    const i = tour.season(t) === undefined ? -1 : SEASON_LIST.indexOf(rooms.worn)
    const next = SEASON_LIST.slice(i + 1).find((s) => s !== rooms.worn)
    if (!next || next === rooms.next) return
    rooms.next = next
    idle(() => {
      if (rooms.fade || rooms.next !== next) return
      rooms.list[1 - rooms.on] ??= new Room(canvases[1 - rooms.on])
      prepare(rooms.list[1 - rooms.on], next)
    })
  }
  function change(season, now) {
    if (rooms.fade) {
      const k = clamp((now - rooms.fade) / 450)
      canvases[1].style.opacity = rooms.on ? k : 1 - k
      if (k >= 1) rooms.fade = null
      return
    }
    if (season === rooms.worn) return
    rooms.worn = season
    rooms.on = 1 - rooms.on
    rooms.list[rooms.on] ??= new Room(canvases[rooms.on])
    if (rooms.next !== season || rooms.list[rooms.on].season !== season) prepare(rooms.list[rooms.on], season)
    rooms.next = null
    rooms.fade = now
  }

  // ---- What the visitor can touch ----------------------------------------------------------

  const { hand } = tour
  const listener = new Listener(new URL('../media/sound/good-morning.m4a', import.meta.url))
  /** Where the page was when something was chosen. Going on lets go of it. */
  let chosen = null
  const choose = (kind, id) => {
    tour.pick(kind, id)
    chosen = seconds
    if (kind === 'shape') listener.change(id)
  }
  const kinds = { transition: 'transition', filter: 'filter', shape: 'shape', look: 'look', season: 'season' }
  for (const [name, kind] of Object.entries(kinds)) {
    const buttons = all(`[data-${name}]`)
    const box = buttons[0]?.parentElement?.closest('[data-list]')
    for (const b of buttons) {
      const id = b.dataset[name]
      b.addEventListener('click', () => choose(kind, id))
      if (kind !== 'transition' && kind !== 'filter') continue
      // The page moves under a mouse that rests, which doesn’t count as pointing.
      b.addEventListener('pointermove', (e) => e.pointerType === 'mouse' && hand[kind]?.id !== id && (e.movementX || e.movementY) && choose(kind, id))
      b.addEventListener('focus', () => b.matches(':focus-visible') && choose(kind, id))
    }
    box?.addEventListener('pointerleave', (e) => e.pointerType === 'mouse' && (kind === 'transition' || kind === 'filter') && (hand[kind] = null))
  }
  // A list is one stop for the Tab key, and the arrow keys go through it.
  for (const box of all('[data-list]')) {
    const list = all('button', box)
    const only = (one) => list.forEach((b) => (b.tabIndex = b === one ? 0 : -1))
    for (const type of ['pointerdown', 'touchmove']) box.addEventListener(type, () => (box.touched = performance.now()), { passive: true })
    only(list[0])
    box.addEventListener('focusin', (e) => only(e.target))
    box.addEventListener('keydown', (e) => {
      const step = { ArrowRight: 1, ArrowDown: 1, ArrowLeft: -1, ArrowUp: -1, Home: -list.length, End: list.length }[e.key]
      if (!step) return
      e.preventDefault()
      e.stopPropagation()
      list[clamp(list.indexOf(e.target) + step, 0, list.length - 1)].focus({ preventScroll: !tall })
    })
  }
  addEventListener('pointermove', (e) => {
    hand.mouse = e.pointerType === 'mouse' && !e.target.closest?.('.copy, #dock') ? { x: e.clientX, y: e.clientY } : null
    lively = performance.now()
  })
  document.addEventListener('pointerleave', () => (hand.mouse = null))
  const listen = $('#listen')
  const say = () => {
    listen.textContent = listener.on ? 'Stop' : 'Listen'
    listen.setAttribute('aria-pressed', listener.on)
  }
  listener.onstop = say
  listen.addEventListener('click', async () => {
    if (listener.on) return listener.stop()
    const start = listener.play(tour.now.shape ?? hand.shape?.id ?? 'crescendo')
    if (!hand.shape) choose('shape', tour.now.shape ?? 'crescendo')
    chosen = seconds
    say()
    try {
      await start
      const v = film.reel('film').video
      v.currentTime = 0
    } catch {
      listener.stop()
      listen.textContent = 'The song didn’t load. Try again'
    }
  })
  $('#bass').addEventListener('input', (e) => {
    listener.setBass(+e.target.value)
    $('#bass-now').textContent = `${e.target.value > 0 ? '+' : ''}${e.target.value} dB`
  })

  // ---- The words beside it ------------------------------------------------------------------

  const marks = Object.fromEntries(Object.keys(kinds).map((k) => [k, all(`[data-${k}]`)]))
  const shown = {}
  /** On a narrow screen a list goes along with what is playing, but never under the finger of someone who uses it. */
  function follow(b) {
    const box = b.closest('[data-list]')
    if (box.scrollWidth <= box.clientWidth + 1 || performance.now() - (box.touched ?? -1e5) < 6000) return
    const [at, room] = [b.getBoundingClientRect(), box.getBoundingClientRect()]
    if (at.left < room.left + 16 || at.right > room.right - 16) box.scrollTo({ left: box.scrollLeft + at.left - room.left - 56, behavior: 'smooth' })
  }
  function mark(kind, id) {
    if (shown[kind] === id) return
    shown[kind] = id
    for (const b of marks[kind] ?? []) {
      const on = b.dataset[kind] === id
      b.classList.toggle('is-on', on)
      if (b.hasAttribute('aria-pressed')) b.setAttribute('aria-pressed', on)
      if (on) follow(b)
    }
  }
  const keys = all('[data-key]')
  const hello = $('#hello')
  function words(t, y) {
    for (const p of parts) {
      // How far the words are from where they rest.
      const from = p.top + p.before - y - p.stick
      const away = from > 0 ? from : Math.min(0, p.top + p.high - p.after - p.words - y - p.stick)
      const reach = p.id === 'seasons' && away > 0 ? 0.16 : 0.36
      let near = p.id === 'download' ? 1 : p.id === 'start' ? 1 - clamp(-away / (free * 0.55)) : 1 - clamp((Math.abs(away) - free * 0.05) / (free * reach))
      // Its words are up while there is a start screen, and not while the window is still on its way there.
      if (p.id === 'seasons') near = Math.min(near, clamp((t - p.at - 0.6) / 0.4), clamp((AT.download - 0.3 - t) / 0.6))
      if (near !== p.near) {
        p.near = near
        p.copy.style.opacity = near < 1 ? (near * near * (3 - 2 * near)).toFixed(3) : ''
        // Out of sight, but still there for a screen reader and for the Tab key.
        p.copy.classList.toggle('is-away', near < 0.05)
      }
    }
    const { now } = tour
    mark('transition', now.transition ?? null)
    mark('filter', now.filter ?? null)
    mark('shape', now.shape ?? null)
    mark('look', now.look ?? null)
    const season = rooms.worn
    mark('season', season)
    if (now.key !== shown.key) {
      shown.key = now.key
      for (const k of keys) k.classList.toggle('is-down', k.dataset.key === now.key)
    }
    const text = SEASONS.find((s) => s.id === season)?.hello ?? 'Projects'
    if (hello.textContent !== text) hello.textContent = text
    const [left, right] = tour.shade(t)
    shade[0].style.opacity = tall ? 0 : left
    shade[1].style.opacity = tall ? 0 : right
    shade[2].style.opacity = tall ? Math.max(left, right) : 0
  }

  // ---- Every frame ---------------------------------------------------------------------------

  let last = performance.now()
  let clock = 0
  let lively = 0
  let odd = false
  let wanted = 0
  const pace = []
  const opened = performance.now()

  function draw(now, once = false) {
    const dt = once ? 1 / 60 : Math.min(0.05, (now - last) / 1000)
    if (playing) {
      at += PACE * innerHeight * dt
      if (at >= end()) stop()
      window.scrollTo(0, at)
    } else if (ride) {
      const k = clamp((now - ride.since) / ride.long)
      window.scrollTo(0, mix(ride.from, ride.to, ease(k)))
      if (k >= 1) ride = null
    }
    const y = scrollY
    const target = timeAt(y)
    const still = Math.abs(target - seconds) < 0.002
    // Nobody is moving anything, so half the frames will do.
    if (!once && still && !playing && !ride && !rooms.fade && now - lively > 900 && (odd = !odd)) return
    last = now
    clock += dt
    seconds = still || settle ? target : seconds + (target - seconds) * (1 - Math.exp(-dt * 9))
    settle = false
    const t = seconds

    if (chosen !== null && Math.abs(t - chosen) > (hand.look || hand.season || hand.shape ? 1.6 : 0.8)) {
      Object.assign(hand, { transition: null, filter: null, shape: null, look: null, season: null })
      chosen = null
    }
    if (listener.on && (t < AT.sound - 0.4 || t > AT.script + 0.2)) listener.stop()
    tour.sung = listener.time
    // The light on the wall comes up like a projector that is switched on.
    tour.lit = ease(clamp((now - opened - 150) / 1500))

    const over = t > AT.download + 0.8
    if (over) film.awake && film.sleep()
    else if (!film.awake) film.wake()
    if (now - wanted > 250 || once) {
      wanted = now
      const files = tour.files(t)
      if (ready) {
        stage.want(files)
        stage.drop(files)
        for (const r of tour.reels(t)) film.reel(r)
      }
    }
    film.tick()
    stage.age(now)
    stage.begin()
    if (!over) tour.draw(t, clock, dt)
    if (tall || tour.bare(t)) {
      const season = tour.season(t)
      change(season === undefined ? today : season, now)
      ahead(t)
      const up = (tour.lifted(t) * Math.max(rooms.floor, 260) * 1.25) / rooms.scale
      const paint = (room) => room.draw(dt, up + (short ? RAISED[room.season] ?? 0 : 0))
      paint(rooms.list[rooms.on])
      if (rooms.fade) paint(rooms.list[1 - rooms.on])
    }
    words(t, y)
    dock.update(t, playing)
    if (!once && !still) judge(now)
  }

  /** On a slow computer the picture gets a little coarser instead of jerky. */
  let before = 0
  function judge(now) {
    const gap = now - before
    before = now
    if (gap > 200) return
    pace.push(gap)
    if (pace.length < 50) return
    const mean = pace.reduce((a, b) => a + b, 0) / pace.length
    pace.length = 0
    if (mean > 27 && slow < 3) {
      slow++
      tour.light = true
      measure()
    }
  }

  const loop = (now) => {
    requestAnimationFrame(loop)
    if (stage.gl.isContextLost()) return
    draw(now)
  }

  // The first picture comes first. The rest is fetched once that is on screen.
  let ready = scrollY > 10
  film.reel('harbour')
  const rest = () => (ready = true)
  addEventListener('load', () => setTimeout(rest, 300))
  if (document.readyState === 'complete') setTimeout(rest, 300)
  addEventListener('scroll', rest, { once: true, passive: true })

  measure()
  seconds = timeAt(scrollY)
  document.fonts?.ready.then(measure)
  let size = `${w}x${innerHeight}`
  addEventListener('resize', () => {
    // A phone that only hides its address bar hasn’t changed its size.
    const was = size.split('x').map(Number)
    size = `${root.clientWidth}x${innerHeight}`
    if (tall && was[0] === root.clientWidth && Math.abs(was[1] - innerHeight) < 130) return
    const t = seconds
    measure()
    window.scrollTo(0, placeOf(t))
    seconds = t
  })
  $('#stage').addEventListener('webglcontextlost', () => root.classList.remove('live'))
  requestAnimationFrame(loop)
  window.page = { tour, stage, film, go, jump, measure, get seconds() { return seconds }, set seconds(t) { jump(t); settle = true } }
}

// ---- Lists, which the app’s own catalogue fills ------------------------------------------------

function fill() {
  const put = (list, items, name) => {
    if (list) list.innerHTML = items.map((x) => `<li><button type="button" data-${name}="${x.id}">${x.name}</button></li>`).join('')
  }
  put($('#transition-names'), TRANSITIONS, 'transition')
  put($('#filter-names'), FILTERS, 'filter')
}

if (root.classList.contains('live')) {
  try {
    fill()
    live()
  } catch (e) {
    console.warn('The page shows its pictures instead.', e)
    root.classList.remove('live')
  }
}
