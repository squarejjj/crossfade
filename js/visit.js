// Small things for whoever is here: someone who comes from the app, and someone who is not on a Mac.

// The newest version is the one on the download button.
const NEWEST = document.querySelector('#download [data-download]').textContent.match(/\d+(\.\d+)+/)[0]

// The app sends people here to look for a newer version, and says which one they have.
const have = new URLSearchParams(location.search).get('have')
if (have && /^\d+(\.\d+){1,3}$/.test(have)) {
  const order = have.localeCompare(NEWEST, undefined, { numeric: true })
  const line = document.querySelector('#have')
  line.hidden = false
  line.textContent = order < 0 ? `You have version ${have}. ${NEWEST} is newer.` : `You have version ${have}, which is the newest there is.`
}

// Crossfade needs a Mac. On anything else the page offers to send itself there.
const mac = /Mac/.test(navigator.platform) && navigator.maxTouchPoints < 2
if (!mac) {
  document.documentElement.classList.add('no-mac')
  const address = 'https://squarejjj.github.io/crossfade/'
  for (const a of document.querySelectorAll('[data-download]')) {
    const small = a.classList.contains('is-small')
    const label = small ? 'Send to Mac' : 'Send this page to your Mac'
    a.textContent = label
    a.href = address
    a.addEventListener('click', async (e) => {
      e.preventDefault()
      try {
        if (navigator.share) return await navigator.share({ title: 'Crossfade', text: 'A video editor for the Mac', url: address })
        await navigator.clipboard.writeText(address)
        a.textContent = 'Link copied'
        setTimeout(() => (a.textContent = label), 2400)
      } catch (err) {
        // Closing the sheet without sending is fine too.
        if (err.name !== 'AbortError') location.href = `mailto:?subject=Crossfade&body=${encodeURIComponent(address)}`
      }
    })
  }
  for (const p of document.querySelectorAll('[data-needs]')) p.textContent = `Crossfade runs on Macs with Apple silicon and macOS 15 or later. It’s free.`
}
