// Lets the visitor hear what the volume line does to the song. Nothing sounds before they ask for it.

import { SHAPES, taken } from './marks.js'

const STEPS = 200

export class Listener {
  constructor(url) {
    this.url = url
    this.on = false
    this.bass = 0
  }

  async play(shape) {
    this.on = true
    const mine = (this.turn = (this.turn ?? 0) + 1)
    this.ctx ??= new AudioContext()
    await this.ctx.resume()
    this.song ??= fetch(this.url).then((r) => r.arrayBuffer()).then((b) => this.ctx.decodeAudioData(b))
    let song
    try {
      song = await this.song
    } catch (e) {
      this.song = null
      throw e
    }
    // Stopped, or started again, while the song was still coming.
    if (!this.on || mine !== this.turn) return
    const { ctx } = this
    const from = (this.from = ctx.createBufferSource())
    from.buffer = song
    this.low ??= new BiquadFilterNode(ctx, { type: 'lowshelf', frequency: 160 })
    this.level = ctx.createGain()
    this.end ??= new GainNode(ctx, { gain: 0.9 })
    this.low.disconnect()
    from.connect(this.low).connect(this.level).connect(this.end).connect(ctx.destination)
    this.low.gain.value = this.bass
    this.long = song.duration
    this.began = ctx.currentTime + 0.03
    this.shape = shape
    this.level.gain.setValueCurveAtTime(this.curve(shape, 0), this.began, this.long)
    from.start(this.began)
    from.onended = () => from === this.from && this.stop()
  }

  /** The volume from this point to the end, as the line on the clip has it. */
  curve(shape, at) {
    return Float32Array.from({ length: STEPS }, (_, i) => 10 ** (taken(shape, at + ((1 - at) * i) / (STEPS - 1)) / 20))
  }

  /** Another shape while it plays goes on from the same place in the song. */
  change(shape) {
    if (!this.on || !this.level || shape === this.shape) return
    this.shape = shape
    const now = this.ctx.currentTime
    const at = Math.min(0.99, Math.max(0, (now - this.began) / this.long))
    const curve = this.curve(shape, at)
    curve[0] = this.level.gain.value
    this.level.gain.cancelScheduledValues(0)
    this.level.gain.setValueCurveAtTime(curve, now + 0.01, Math.max(0.1, this.long * (1 - at) - 0.02))
  }

  setBass(db) {
    this.bass = db
    if (this.low && this.ctx) this.low.gain.setTargetAtTime(db, this.ctx.currentTime, 0.03)
  }

  /** Where the song is, in seconds, or null when it is quiet. */
  get time() {
    return this.on && this.level ? Math.min(this.long, Math.max(0, this.ctx.currentTime - this.began)) : null
  }

  stop() {
    if (!this.on) return
    this.on = false
    const { from, end, ctx } = this
    this.from = null
    this.level = null
    if (from) {
      // It fades within a blink, so it doesn’t click.
      end.gain.setTargetAtTime(0, ctx.currentTime, 0.03)
      setTimeout(() => {
        from.onended = null
        from.stop()
        from.disconnect()
        end.gain.cancelScheduledValues(0)
        end.gain.value = 0.9
      }, 160)
    }
    this.onstop?.()
  }
}

export { SHAPES }
