// Brings the page to life: turns scrolling into seconds, and runs the stage and the words under it.
// Without this file, or for people who prefer less motion, the page shows its pictures instead.

import { Dock } from './dock.js'
import { Film, FILTERS, TRANSITIONS } from './film.js'
import { AT, clamp, ease, mix, PARTS, ramp, smooth } from './parts.js'
import { Room } from './room.js'
import { SEASONS } from './seasons.js'
import { Listener } from './sound.js'
import { Stage } from './stage.js'
import { SEASON_LIST, Tour } from './tour.js'

const root = document.documentElement
const $ = (s, el = document) => el.querySelector(s)
const all = (s, el = document) => [...el.querySelectorAll(s)]

function live() {
  const stage = new Stage($('#stage'))
  const film = new Film(stage)
  const tour = new Tour(stage, film)
  const parts = PARTS.map((p) => ({ ...p, el: $(`#${p.id}`), copy: $(`#${p.id} .copy`) }))
  const [first, last] = [parts[0], parts.at(-1)]
  const bar = $('.bar')
  const dock = new Dock($('#dock'), { scrub: (t) => jump(t), play: () => play(!playing) })

  // ---- Sizes ---------------------------------------------------------------------------

  let w, h, dpr, tall, short, unit, covered
  let slow = 0
  function measure() {
    w = root.clientWidth
    // The height that stays the same when a phone hides its address bar.
    h = $('.ruler').offsetHeight
    tall = w / innerHeight < 1.02 || (w < 640 && innerHeight > 560)
    short = !tall && innerHeight <= 560
    root.classList.toggle('is-tall', tall)
    dpr = Math.min(devicePixelRatio || 1, [2, 1.5, 1.2, 1][slow])
    unit = first.el.getBoundingClientRect().height / first.long
    // From here on the last part covers the screen.
    covered = timeAt(last.el.offsetTop)
    // Above this line there is room for pictures.
    const low = parts[1].copy.getBoundingClientRect().top - (tall ? 14 : 10)
    stage.size(w, h, dpr)
    stage.spell(...lettersOf($('h1')))
    tour.size({ w, h, low, tall })
    dock.size()
    rooms.floor = tour.areas.low[1]
    dress()
  }

  /** Where the browser has put every letter of a title, and its font. */
  function lettersOf(title) {
    const { fontWeight, fontSize, fontFamily } = getComputedStyle(title)
    const letters = []
    const range = document.createRange()
    const texts = document.createTreeWalker(title, NodeFilter.SHOW_TEXT)
    while (texts.nextNode()) {
      const { currentNode: node } = texts
      for (let i = 0; i < node.length; i++) {
        range.setStart(node, i)
        range.setEnd(node, i + 1)
        const { left, top, right, bottom } = range.getBoundingClientRect()
        if (right > left) letters.push({ text: node.data[i], left, top, right, bottom })
      }
    }
    return [letters, `${fontWeight} ${fontSize} ${fontFamily}`]
  }

  // ---- Scrolling and seconds ------------------------------------------------------------

  const end = () => root.scrollHeight - innerHeight
  /** Which second it is when the page is this far down. The last part is as long as its text. */
  function timeAt(y) {
    const from = last.at * unit
    return y < from ? Math.max(0, y / unit) : last.at + last.long * clamp((y - from) / Math.max(1, end() - from))
  }
  function placeOf(t) {
    const from = last.at * unit
    return t < last.at ? t * unit : from + ((t - last.at) / last.long) * (end() - from)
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
    // Like in a film: going to another chapter doesn’t stop it.
    const on = playing && t < last.at
    playing = false
    history.replaceState(null, '', `#${id}`)
    const y = id === 'download' ? last.el.offsetTop : placeOf(t)
    if (Math.abs(t - seconds) < 9) {
      ride = { from: scrollY, to: y, since: performance.now(), long: 700 + 45 * Math.abs(t - seconds), on }
      return
    }
    ride = null
    const cut = () => {
      window.scrollTo(0, y)
      seconds = timeAt(y)
      settle = true
      draw(performance.now(), true)
      if (on) play(true)
    }
    if (document.startViewTransition) document.startViewTransition(cut)
    else cut()
  }
  for (const type of ['wheel', 'touchstart', 'pointerdown']) addEventListener(type, (e) => !e.target.closest?.('#dock') && stop(), { passive: true })
  addEventListener('keydown', (e) => ['ArrowUp', 'ArrowDown', 'PageUp', 'PageDown', 'Home', 'End', ' ', 'Tab'].includes(e.key) && !e.target.closest?.('#dock') && stop())
  for (const a of all('a[href^="#"]')) a.addEventListener('click', (e) => {
    const p = PARTS.find((x) => `#${x.id}` === a.getAttribute('href'))
    if (!p || e.metaKey || e.ctrlKey || e.shiftKey) return
    e.preventDefault()
    go(p.rest, p.id)
    // Someone who came by the keyboard goes on from there.
    if (e.detail) return
    const title = $(`#${p.id} :is(h1, h2)`)
    title.tabIndex = -1
    title.focus({ preventScroll: true })
  })
  // What to do with the download is at the end of the page.
  addEventListener('downloading', () => seconds < last.at && go(last.rest, last.id))
  addEventListener('focusin', (e) => {
    const p = parts.find((x) => x.copy?.contains(e.target))
    if (p && p !== last && p.near < 0.9 && !e.target.matches('h1, h2')) requestAnimationFrame(() => jump(p.rest))
  })

  // ---- The room behind it ---------------------------------------------------------------

  const canvases = all('.room')
  const rooms = { list: [new Room(canvases[0])], on: 0, fade: null, worn: null, floor: 300 }
  /** What would hang into the cards on a low window goes up by this much, in the app’s own size. */
  const RAISED = { christmas: 46, lunar: 62, harvest: 24 }
  // What hangs there is made for a window of the app’s own size, and grows and shrinks with this one.
  const wear = (room, season) => {
    const k = (rooms.scale = tall ? 1 : clamp(Math.min(w / 1480, h / 860), 0.42, 1.7))
    room.dress(season, { w: w / k, h: h / k, dpr: Math.min(dpr, 1.5) * k, floor: rooms.floor / k })
  }
  function dress() {
    rooms.fade = null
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
    if (rooms.fade || t < AT.yours + 1 || t > AT.download - 1) return
    const next = SEASON_LIST[SEASON_LIST.indexOf(rooms.worn) + 1]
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
  }
  const slides = { transition: TRANSITIONS, filter: FILTERS }
  for (const [kind, list] of Object.entries(slides)) {
    const input = $(`#${kind}`)
    input.max = list.length - 1
    input.addEventListener('input', () => choose(kind, list[+input.value].id))
  }
  addEventListener('pointermove', (e) => {
    hand.mouse = e.pointerType === 'mouse' && !e.target.closest?.('.bar') ? { x: e.clientX, y: e.clientY } : null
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
    const shape = tour.now.shape ?? 'crescendo'
    choose('shape', shape)
    const start = listener.play(shape)
    say()
    try {
      await start
      film.reel('film').video.currentTime = 0
    } catch {
      listener.stop()
      listen.textContent = 'Try again'
    }
  })

  // ---- The words ------------------------------------------------------------------------------

  const shown = {}
  /** The handle of a slider goes along with what is on the screen. */
  function follow(kind, id) {
    if (shown[kind] === id) return
    shown[kind] = id
    const i = slides[kind].findIndex((x) => x.id === id)
    const name = slides[kind][i]?.name ?? ''
    const input = $(`#${kind}`)
    input.value = Math.max(0, i)
    input.setAttribute('aria-valuetext', name || 'None')
    $(`#${kind}-name`).textContent = name
  }
  const keys = all('[data-key]')
  const hello = $('#hello')
  function words(t) {
    for (const p of parts) {
      if (p === last) continue
      const near = p === first ? 1 - smooth(ramp(t, 0.15, 0.8)) : smooth(ramp(t, p.at + 0.02, p.at + 0.36)) * (1 - smooth(ramp(t, p.end - 0.34, p.end)))
      if (near === p.near) continue
      p.near = near
      p.copy.style.opacity = near.toFixed(3)
      // Out of sight, but still there for a screen reader and for the Tab key.
      p.copy.classList.toggle('is-away', near < 0.05)
    }
    const { now } = tour
    if (now.transition) follow('transition', now.transition)
    if (now.filter !== undefined) follow('filter', now.filter)
    if (now.key !== shown.key) {
      shown.key = now.key
      for (const k of keys) k.classList.toggle('is-down', k.dataset.key === now.key)
    }
    const text = SEASONS.find((s) => s.id === rooms.worn)?.hello
    if (text && hello.textContent !== text) {
      hello.textContent = text
      hello.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 420, easing: 'ease-out' })
    }
    // The first and the last screen have a large button of their own.
    bar.classList.toggle('is-bare', t < 0.9 || t > last.at + 0.1)
  }

  // ---- Every frame ---------------------------------------------------------------------------

  let before = performance.now()
  let clock = 0
  let lively = 0
  let odd = false
  let wanted = 0
  let opened = 0
  const pace = []

  function draw(now, once = false) {
    const dt = once ? 1 / 60 : Math.min(0.05, (now - before) / 1000)
    if (playing) {
      at += unit * dt
      if (at >= end()) stop()
      window.scrollTo(0, at)
    } else if (ride) {
      const k = clamp((now - ride.since) / ride.long)
      const { on } = ride
      window.scrollTo(0, mix(ride.from, ride.to, ease(k)))
      if (k >= 1) play(on)
    }
    const target = timeAt(scrollY)
    const still = Math.abs(target - seconds) < 0.002
    // Nobody is moving anything, so half the frames will do.
    if (!once && still && !playing && !ride && !rooms.fade && now - lively > 900 && (odd = !odd)) return
    before = now
    clock += dt
    seconds = still || settle ? target : seconds + (target - seconds) * (1 - Math.exp(-dt * 9))
    settle = false
    const t = seconds

    if (chosen !== null && !listener.on && Math.abs(t - chosen) > 0.8) {
      Object.assign(hand, { transition: null, filter: null, shape: null })
      chosen = null
    }
    if (listener.on && (t < AT.sound - 0.4 || t > AT.script + 0.2)) listener.stop()
    tour.sung = listener.time
    // The clips light up in the letters once both of them are there.
    if (!opened && film.ready('harbour') && film.ready('city')) opened = now
    tour.lit = opened ? ease(clamp((now - opened) / 1200)) : 0

    const over = t >= covered - 0.005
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
    if (tour.bare(t)) {
      change(tour.season(t), now)
      ahead(t)
      const up = (tour.lifted(t) * Math.max(rooms.floor, 260) * 1.25) / rooms.scale
      const paint = (room) => room.draw(dt, up + (short ? RAISED[room.season] ?? 0 : 0))
      paint(rooms.list[rooms.on])
      if (rooms.fade) paint(rooms.list[1 - rooms.on])
    }
    words(t)
    dock.update(t, playing)
    root.classList.add('is-lit')
    if (!once && !still) judge(now)
  }

  /** On a slow computer the picture gets a little coarser instead of jerky. */
  let judged = 0
  function judge(now) {
    const gap = now - judged
    judged = now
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
  film.reel('city')
  const rest = () => (ready = true)
  addEventListener('load', () => setTimeout(rest, 300))
  if (document.readyState === 'complete') setTimeout(rest, 300)
  addEventListener('scroll', rest, { once: true, passive: true })

  measure()
  // An address with a part in it leads to where that part has something to show.
  const wish = parts.find((p) => `#${p.id}` === location.hash)
  if (wish && performance.getEntriesByType('navigation')[0]?.type !== 'reload') {
    const arrive = () => window.scrollTo(0, wish === last ? last.el.offsetTop : placeOf(wish.rest))
    arrive()
    // The browser goes to the very beginning of the part by itself, once everything has come.
    addEventListener('load', () => setTimeout(() => Math.abs(scrollY - wish.el.offsetTop) < 2 && arrive()))
  }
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
  $('#stage').addEventListener('webglcontextlost', () => root.classList.remove('live', 'is-tall'))
  requestAnimationFrame(loop)
  window.page = { tour, stage, film, go, jump, measure, get seconds() { return seconds }, set seconds(t) { jump(t); settle = true } }
}

if (root.classList.contains('live')) {
  try {
    live()
  } catch (e) {
    console.warn('The page shows its pictures instead.', e)
    root.classList.remove('live', 'is-tall')
  }
}
