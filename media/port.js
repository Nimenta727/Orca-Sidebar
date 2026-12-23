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
    // Opens on the project that VS Code has open. The server is told too; the page reads this copy first.
    if (query.get('worktree')) {
      const key = 'orca.web.ui.v1'
      const ui = JSON.parse(localStorage.getItem(key) || '{}')
      localStorage.setItem(key, JSON.stringify({ ...ui, lastActiveRepoId: query.get('repo'), lastActiveWorktreeId: query.get('worktree') }))
      // A page that was closed while loading leaves records with nothing open, one per server.
      for (const name of Object.keys(localStorage).filter((k) => k.startsWith('orca.web.workspaceSession.v1'))) {
        const session = JSON.parse(localStorage.getItem(name))
        localStorage.setItem(name, JSON.stringify({ ...session, activeRepoId: query.get('repo'), activeWorktreeId: query.get('worktree') }))
      }
    }
  } catch {}

  const tell = (type, extra) => window.parent.postMessage({ orcaPort: type, ...extra }, '*')

  // A panel may not open windows, so links go to VS Code, which opens the real browser.
  const outside = (url) => {
    const link = new URL(String(url), location.href)
    if (!/^(https?|mailto):$/.test(link.protocol) || link.origin === location.origin) return false
    tell('open', { url: link.href })
    return true
  }
  const openWindow = window.open.bind(window)
  window.open = (url, ...rest) => {
    try {
      if (url && outside(url)) return null
    } catch {}
    return openWindow(url, ...rest)
  }
  document.addEventListener('click', (event) => {
    const link = event.target instanceof Element && event.target.closest('a[href]')
    if (link && !event.defaultPrevented && outside(link.href)) event.preventDefault()
  })

  // Orca sometimes starts on its empty first page all the same; then its own project list is used.
  const until = async (find, ms) => {
    for (const end = Date.now() + ms; Date.now() < end; await new Promise((r) => setTimeout(r, 100))) {
      const found = find()
      if (found) return found
    }
    return null
  }
  const openProject = async () => {
    const id = query.get('worktree')
    if (!id) return
    // A slow computer can take many seconds to reach the first page, so this keeps looking for a while.
    // It has to stay for a moment, because it also shows briefly while a project is still loading,
    // and anything the person clicks themselves ends the wait.
    let busy = false
    const stop = (event) => event.isTrusted && (busy = true)
    for (const type of ['pointerdown', 'keydown']) window.addEventListener(type, stop, { capture: true, once: true })
    await new Promise((r) => setTimeout(r, 2000))
    let since = 0
    const landed = await until(() => {
      if (busy) return 'busy'
      if (!document.querySelector('[data-landing]')) return void (since = 0)
      since = since || Date.now()
      return Date.now() - since >= 500 && 'landed'
    }, 45000)
    if (landed !== 'landed') return
    const row = () => document.querySelector(`[data-worktree-id="${CSS.escape(id)}"]`)
    const toggle = () => document.querySelector('button.sidebar-toggle:not(.sidebar-toggle-compact)')
    const opened = !row() && Boolean(toggle())
    if (opened) toggle().click()
    const found = await until(row, 15000)
    // The row's own content handles the click, so it starts from inside.
    let inside = found
    while (inside && inside.firstElementChild instanceof HTMLElement) inside = inside.firstElementChild
    if (inside) inside.click()
    if (opened) {
      await until(() => !document.querySelector('[data-landing]'), 2000)
      await new Promise((r) => setTimeout(r, 300))
      toggle().click()
    }
  }
  const watch = new MutationObserver(() => {
    const root = document.getElementById('root')
    if (root && root.textContent.trim()) {
      watch.disconnect()
      tell('shown')
      openProject()
    }
  })
  watch.observe(document, { childList: true, subtree: true })
})()
