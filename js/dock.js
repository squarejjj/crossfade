// The timeline at the bottom of the page. It has a clip for every part, and it is the only way around.

import { clamp, LONG, partAt, PARTS } from './parts.js'

const FPS = 24
const two = (n) => String(n).padStart(2, '0')
export const timecode = (t) => {
  const f = Math.floor(clamp(t, 0, LONG) * FPS)
  return `${two(Math.floor(f / FPS / 60))}:${two(Math.floor(f / FPS) % 60)}:${two(f % FPS)}`
}

const PLAY = '<svg viewBox="0 0 16 16" aria-hidden="true"><path d="M4.2 2.3v11.4c0 .5.5.8.9.5l8.7-5.7c.4-.2.4-.8 0-1L5.1 1.8c-.4-.3-.9 0-.9.5Z"/></svg>'
const PAUSE = '<svg viewBox="0 0 16 16" aria-hidden="true"><path d="M4 2h2.6v12H4zM9.4 2H12v12H9.4z"/></svg>'

export class Dock {
  /** `scrub` follows the hand, and `play` starts and stops. The clips are ordinary links. */
  constructor(el, { scrub, play }) {
    this.el = el
    el.innerHTML = `
      <button type="button" class="dock-play" aria-label="Play the page">${PLAY}</button>
      <output class="dock-time" aria-hidden="true">00:00:00</output>
      <div class="dock-lane">
        <div class="dock-ruler" aria-hidden="true"></div>
        <ol class="dock-clips">${PARTS.map((p, i) => `<li style="--long:${p.long}"><a href="#${p.id}" class="is-${p.kind}" data-part="${p.id}"><span>${p.name}</span><i style="--n:${i}"></i></a></li>`).join('')}</ol>
        <div class="dock-ghost" aria-hidden="true"><figure><i></i></figure></div>
        <div class="dock-head" aria-hidden="true"><b></b></div>
      </div>`
    const $ = (s) => el.querySelector(s)
    this.button = $('.dock-play')
    this.time = $('.dock-time')
    this.lane = $('.dock-lane')
    this.head = $('.dock-head')
    this.ghost = $('.dock-ghost')
    this.peek = $('.dock-ghost i')
    this.links = [...el.querySelectorAll('.dock-clips a')]
    this.button.addEventListener('click', () => play())
    this.follow(scrub)
  }

  size() {
    const r = this.lane.getBoundingClientRect()
    this.left = r.left
    this.wide = r.width
  }

  /** The second pointer goes along with the mouse, and the ruler or the playhead can be dragged. */
  follow(scrub) {
    const { lane, ghost } = this
    const at = (e) => clamp((e.clientX - this.left) / this.wide) * LONG
    let held = false
    let from = null
    let dragged = false
    const hold = (e) => {
      held = true
      lane.setPointerCapture(e.pointerId)
      lane.classList.add('is-held')
      scrub(at(e))
    }
    lane.addEventListener('pointerdown', (e) => {
      if (e.button) return
      from = e.clientX
      dragged = false
      if (e.target.closest('a')) return
      hold(e)
      e.preventDefault()
    })
    lane.addEventListener('pointermove', (e) => {
      // A clip is a link until it is dragged.
      if (from !== null && !held && Math.abs(e.clientX - from) > 6) {
        dragged = true
        hold(e)
      }
      if (held) scrub(at(e))
      if (e.pointerType !== 'mouse') return
      const t = at(e)
      const p = partAt(t)
      ghost.style.transform = `translateX(${(t / LONG) * this.wide}px)`
      // The preview stays on the screen at both ends.
      const x = this.left + (t / LONG) * this.wide
      ghost.style.setProperty('--push', `${clamp(x, 112, innerWidth - 112) - x}px`)
      this.peek.style.setProperty('--n', PARTS.indexOf(p))
      lane.classList.add('is-over')
    })
    lane.addEventListener('dragstart', (e) => e.preventDefault())
    lane.addEventListener('click', (e) => {
      if (!dragged) return
      dragged = false
      e.preventDefault()
      e.stopPropagation()
    }, true)
    const leave = () => {
      held = false
      from = null
      lane.classList.remove('is-held')
    }
    lane.addEventListener('pointerup', leave)
    lane.addEventListener('pointercancel', leave)
    lane.addEventListener('pointerleave', () => lane.classList.remove('is-over'))
  }

  update(t, playing) {
    this.head.style.transform = `translateX(${(t / LONG) * this.wide}px)`
    const text = timecode(t)
    if (text !== this.said) this.time.textContent = this.said = text
    const now = partAt(t).id
    if (now !== this.now) {
      this.now = now
      for (const a of this.links) a.dataset.part === now ? a.setAttribute('aria-current', 'true') : a.removeAttribute('aria-current')
    }
    if (playing !== this.playing) {
      this.playing = playing
      this.button.innerHTML = playing ? PAUSE : PLAY
      this.button.setAttribute('aria-label', playing ? 'Pause' : 'Play the page')
    }
  }
}
