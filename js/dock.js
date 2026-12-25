// The bar at the bottom. It has a piece for every part of the page, like the chapters of a film.

import { clamp, LONG, partAt, PARTS } from './parts.js'

const PLAY = '<svg viewBox="0 0 16 16" aria-hidden="true"><path d="M4.2 2.3v11.4c0 .5.5.8.9.5l8.7-5.7c.4-.2.4-.8 0-1L5.1 1.8c-.4-.3-.9 0-.9.5Z"/></svg>'
const PAUSE = '<svg viewBox="0 0 16 16" aria-hidden="true"><path d="M4 2h2.6v12H4zM9.4 2H12v12H9.4z"/></svg>'

export class Dock {
  /** `scrub` follows the hand, and `play` starts and stops. The pieces are ordinary links. */
  constructor(el, { scrub, play }) {
    this.el = el
    el.innerHTML = `
      <button type="button" class="dock-play" aria-label="Play">${PLAY}</button>
      <ol class="dock-lane">${PARTS.map((p) => `<li style="--long:${p.long}"><a href="#${p.id}" data-part="${p.id}"><span>${p.name}</span></a></li>`).join('')}</ol>
      <div class="dock-peek" aria-hidden="true"><i></i><b></b></div>`
    const $ = (s) => el.querySelector(s)
    this.button = $('.dock-play')
    this.lane = $('.dock-lane')
    this.peek = $('.dock-peek')
    this.links = [...el.querySelectorAll('.dock-lane a')]
    this.button.addEventListener('click', () => play())
    this.follow(scrub)
  }

  size() {
    const r = this.lane.getBoundingClientRect()
    this.left = r.left
    this.wide = r.width
    this.from = this.el.getBoundingClientRect().left
  }

  /** Shows what is there while the mouse is over it, and lets it be dragged. */
  follow(scrub) {
    const { lane, peek } = this
    const at = (e) => clamp((e.clientX - this.left) / this.wide) * LONG
    let held = false
    let from = null
    let dragged = false
    lane.addEventListener('pointerdown', (e) => {
      if (e.button) return
      from = e.clientX
      dragged = false
    })
    lane.addEventListener('pointermove', (e) => {
      // A piece is a link until it is dragged.
      if (from !== null && !held && Math.abs(e.clientX - from) > 6) {
        held = dragged = true
        lane.setPointerCapture(e.pointerId)
      }
      if (held) scrub(at(e))
      if (e.pointerType === 'mouse') this.look(e.clientX, partAt(at(e)))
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
    }
    lane.addEventListener('pointerup', leave)
    lane.addEventListener('pointercancel', leave)
    lane.addEventListener('pointerleave', () => peek.classList.remove('is-up'))
    lane.addEventListener('focusin', (e) => {
      if (!e.target.matches(':focus-visible')) return
      const r = e.target.getBoundingClientRect()
      this.look(r.left + r.width / 2, PARTS.find((p) => p.id === e.target.dataset.part))
    })
    lane.addEventListener('focusout', () => peek.classList.remove('is-up'))
  }

  look(x, part) {
    const { peek } = this
    // It stays on the screen at both ends.
    peek.style.transform = `translateX(${clamp(x, 104, innerWidth - 104) - this.from}px)`
    peek.firstElementChild.style.setProperty('--n', PARTS.indexOf(part))
    peek.lastElementChild.textContent = part.name
    peek.classList.add('is-up')
  }

  update(t, playing) {
    for (const [i, a] of this.links.entries()) {
      const p = PARTS[i]
      const k = clamp((t - p.at) / p.long).toFixed(3)
      if (a.k !== k) a.style.setProperty('--k', (a.k = k))
    }
    const now = partAt(t).id
    if (now !== this.now) {
      this.now = now
      for (const a of this.links) a.dataset.part === now ? a.setAttribute('aria-current', 'true') : a.removeAttribute('aria-current')
    }
    if (playing !== this.playing) {
      this.playing = playing
      this.button.innerHTML = playing ? PAUSE : PLAY
      this.button.setAttribute('aria-label', playing ? 'Pause' : 'Play')
    }
  }
}
