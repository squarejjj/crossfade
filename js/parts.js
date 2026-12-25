// The page is a little film of its own. These are its parts, in order, how many seconds each one lasts, and how far
// into it someone who comes straight to it should arrive.

export const PARTS = [
  { id: 'start', name: 'Start', long: 7.4, rest: 0 },
  { id: 'cutting', name: 'Cut', long: 7.4, rest: 1.5 },
  { id: 'co-editor', name: 'Ask', long: 7.7, rest: 1 },
  { id: 'transitions', name: 'Transitions', long: 8.6, rest: 2.3 },
  { id: 'graphics', name: 'Graphics', long: 7.4, rest: 1.2 },
  { id: 'colour', name: 'Filters', long: 6.8, rest: 1.8 },
  { id: 'sound', name: 'Sound', long: 7.6, rest: 1.9 },
  { id: 'script', name: 'Prompter', long: 6, rest: 2.3 },
  { id: 'youtube', name: 'YouTube', long: 4.8, rest: 0.8 },
  { id: 'yours', name: 'Layouts', long: 6.9, rest: 1 },
  { id: 'seasons', name: 'Seasons', long: 10, rest: 1.6 },
  { id: 'download', name: 'Download', long: 3, rest: 3 }
]

let end = 0
for (const p of PARTS) {
  p.at = end
  p.rest += end
  end += p.long
  p.end = end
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
