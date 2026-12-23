// Added in front of Orca's interface so it fits a VS Code panel. Loaded before Orca's own code.
;(() => {
  'use strict'
  const query = new URLSearchParams(location.search)
  if (!query.has('vscode')) return
  let dark = query.get('vscode') !== 'light'

  // Orca follows the system theme by default; in a panel "the system" is VS Code.
  const real = window.matchMedia.bind(window)
  const watched = new Set()
  window.matchMedia = (text) => {
    const scheme = /^\s*\(\s*prefers-color-scheme\s*:\s*(dark|light)\s*\)\s*$/.exec(text)
    if (!scheme) return real(text)
    const list = new EventTarget()
    const value = () => (scheme[1] === 'dark') === dark
    Object.defineProperties(list, { matches: { get: value }, media: { value: text } })
    list.onchange = null
    list.addListener = (f) => list.addEventListener('change', f)
    list.removeListener = (f) => list.removeEventListener('change', f)
    watched.add(list)
    return list
  }
  window.addEventListener('message', (event) => {
    if (event.source !== window.parent || !event.data || event.data.orcaPort !== 'theme') return
    const next = Boolean(event.data.dark)
    if (next === dark) return
    dark = next
    for (const list of watched) {
      const change = Object.assign(new Event('change'), { matches: list.matches, media: list.media })
      list.dispatchEvent(change)
      if (typeof list.onchange === 'function') list.onchange(change)
    }
  })

  try {
    // A narrow panel starts on the conversation; both side panels stay one click away.
    if (query.get('place') === 'side' && !localStorage.getItem('orca-sidebar.layout')) {
      const key = 'orca.web.ui.v1'
      const ui = JSON.parse(localStorage.getItem(key) || '{}')
      localStorage.setItem(key, JSON.stringify({ ...ui, sidebarOpen: false, rightSidebarOpen: false }))
      localStorage.setItem('orca-sidebar.layout', '1')
    }
  } catch {}

  const tell = (type) => window.parent.postMessage({ orcaPort: type }, '*')
  const watch = new MutationObserver(() => {
    const root = document.getElementById('root')
    if (root && root.textContent.trim()) {
      watch.disconnect()
      tell('shown')
    }
  })
  watch.observe(document, { childList: true, subtree: true })
})()
