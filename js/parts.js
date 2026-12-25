// The page is a little film of its own. These are its clips, in order, how many seconds each one lasts, and the
// second at which someone who comes straight to it should arrive.

export const PARTS = [
  { id: 'start', name: 'Start', long: 5, rest: 0, kind: 'video' },
  { id: 'window', name: 'Window', long: 5, rest: 8.3, kind: 'video' },
  { id: 'cutting', name: 'Cutting', long: 8, rest: 12.4, kind: 'video' },
  { id: 'co-editor', name: 'Co-editor', long: 8, rest: 20.2, kind: 'text' },
  { id: 'transitions', name: 'Transitions', long: 9, rest: 28.8, kind: 'video' },
  { id: 'graphics', name: 'Graphics', long: 8, rest: 36.9, kind: 'graphic' },
  { id: 'colour', name: 'Colour', long: 7, rest: 45, kind: 'effect' },
  { id: 'sound', name: 'Sound', long: 8, rest: 52, kind: 'audio' },
  { id: 'script', name: 'Script', long: 6, rest: 60.4, kind: 'text' },
  { id: 'youtube', name: 'YouTube', long: 5, rest: 65.6, kind: 'video' },
  { id: 'yours', name: 'Layouts', long: 9, rest: 71, kind: 'image' },
  { id: 'seasons', name: 'Seasons', long: 8, rest: 79.9, kind: 'graphic' },
  { id: 'download', name: 'Download', long: 6, rest: 88, kind: 'accent' }
]

let end = 0
for (const p of PARTS) {
  p.at = end
  end += p.long
}
export const LONG = end

/** When each part begins. */
export const AT = Object.fromEntries(PARTS.map((p) => [p.id, p.at]))
export const partAt = (t) => PARTS.findLast((p) => t >= p.at) ?? PARTS[0]

// ---- Small sums that everything here needs ---------------------------------------------

export const clamp = (v, lo = 0, hi = 1) => (v < lo ? lo : v > hi ? hi : v)
export const mix = (a, b, k) => a + (b - a) * k
export const mixBox = (a, b, k) => [mix(a[0], b[0], k), mix(a[1], b[1], k), mix(a[2], b[2], k), mix(a[3], b[3], k)]
/** How far `t` is from `a` to `b`, 0 to 1. */
export const ramp = (t, a, b) => clamp((t - a) / (b - a))
export const smooth = (k) => k * k * (3 - 2 * k)
export const ease = (k) => (k < 0.5 ? 4 * k * k * k : 1 - (-2 * k + 2) ** 3 / 2)
export const out = (k) => 1 - (1 - k) ** 3
export const go = (t, a, b) => ease(ramp(t, a, b))
/** Up between `a` and `b`, and down again between `c` and `d`. */
export const between = (t, a, b, c, d) => smooth(ramp(t, a, b)) * (1 - smooth(ramp(t, c, d)))
