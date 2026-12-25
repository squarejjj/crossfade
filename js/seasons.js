// What the start screen dresses up for, and when. Dates are the ones people celebrate on, with a few days around them.

export const SEASONS = [
  { id: 'christmas', name: 'Christmas', hello: 'Merry Christmas' },
  { id: 'newyear', name: 'New Year', hello: 'Happy New Year' },
  { id: 'lunar', name: 'Lunar New Year', hello: 'Happy Lunar New Year' },
  { id: 'valentine', name: 'Valentine’s Day', hello: 'Happy Valentine’s Day' },
  { id: 'blossom', name: 'Spring blossom', hello: 'Spring is here' },
  { id: 'summer', name: 'Midsummer', hello: 'Happy summer' },
  { id: 'harvest', name: 'Harvest moon', hello: 'Happy harvest moon' },
  { id: 'halloween', name: 'Halloween', hello: 'Happy Halloween' }
]
export const seasonById = new Map(SEASONS.map((s) => [s.id, s]))

const DAY = 86_400_000

/** The month and day in the traditional calendar that both Lunar New Year and the harvest festival go by. */
const lunar = new Intl.DateTimeFormat('en-u-ca-dangi', { month: 'numeric', day: 'numeric' })
export function lunarDay(d) {
  const parts = lunar.formatToParts(d)
  const read = (type) => parseInt(parts.find((p) => p.type === type)?.value ?? '0', 10)
  return { month: read('month'), day: read('day') }
}
/** Whether a day of that calendar falls between so many days before and after this date. */
function nearLunar(d, month, day, before, after) {
  for (let i = -after; i <= before; i++) {
    const x = lunarDay(new Date(d.getTime() + i * DAY))
    if (x.month === month && x.day === day) return true
  }
  return false
}

/** The season on this date, or null for an ordinary day. */
export function seasonOn(d) {
  const m = d.getMonth() + 1
  const day = d.getDate()
  const between = (a, b) => m * 100 + day >= a && m * 100 + day <= b
  if (between(1201, 1226)) return 'christmas'
  if (between(1227, 1231) || between(101, 107)) return 'newyear'
  if (between(210, 214)) return 'valentine'
  if (between(1020, 1101)) return 'halloween'
  if (between(115, 228) && nearLunar(d, 1, 1, 3, 3)) return 'lunar'
  if (between(901, 1012) && nearLunar(d, 8, 15, 4, 2)) return 'harvest'
  if (between(325, 420)) return 'blossom'
  if (between(618, 831)) return 'summer'
  return null
}

/** `pick` is the setting: by the date, never, or always the same one. */
export const seasonNow = (pick, d = new Date()) =>
  pick === 'off' ? null : seasonById.has(pick) ? (pick) : seasonOn(d)
