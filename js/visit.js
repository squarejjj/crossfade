// Small things for whoever is here: someone who comes from the app, someone who downloads it, and someone who is
// not on a Mac.

const all = (s) => document.querySelectorAll(s)
const newest = document.querySelector('[data-version]').dataset.version

// The app sends people here to look for a newer version, and says which one they have.
const have = new URLSearchParams(location.search).get('have')
if (have && /^\d+(\.\d+){1,3}$/.test(have)) {
  const old = have.localeCompare(newest, undefined, { numeric: true }) < 0
  const line = document.querySelector('#have')
  line.hidden = false
  line.textContent = old ? `${have} → ${newest}` : `${have} is the newest`
}

// The film in the letters at the end runs while they are on the screen.
const film = document.querySelector('#download video')
if (!matchMedia('(prefers-reduced-motion: reduce)').matches) new IntersectionObserver(([e]) => (e.isIntersecting ? film.play().catch(() => {}) : film.pause())).observe(film)

// Crossfade needs a Mac. On anything else the page offers to send itself there.
const mac = /Mac/.test(navigator.platform) && navigator.maxTouchPoints < 2
if (mac) {
  // What to do with the file is shown at the end of the page.
  for (const a of all('[data-download]')) a.addEventListener('click', () => {
    if (document.documentElement.classList.contains('live')) dispatchEvent(new Event('downloading'))
    else document.querySelector('.first')?.scrollIntoView()
  })
} else {
  document.documentElement.classList.add('no-mac')
  const address = 'https://squarejjj.github.io/crossfade/'
  for (const a of all('[data-download]')) {
    a.textContent = 'Send to Mac'
    a.href = address
    a.addEventListener('click', async (e) => {
      e.preventDefault()
      try {
        if (navigator.share) return await navigator.share({ title: 'Crossfade', text: 'A video editor for the Mac', url: address })
        await navigator.clipboard.writeText(address)
        a.textContent = 'Link copied'
        setTimeout(() => (a.textContent = 'Send to Mac'), 2400)
      } catch (err) {
        // Closing the sheet without sending is fine too.
        if (err.name !== 'AbortError') location.href = `mailto:?subject=Crossfade&body=${encodeURIComponent(address)}`
      }
    })
  }
}
