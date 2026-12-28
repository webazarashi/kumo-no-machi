export function fullscreen(doc: Document, launchedFullscreen: boolean) {
  const root = doc.documentElement
  if (
    launchedFullscreen ||
    !doc.fullscreenEnabled ||
    typeof root.requestFullscreen !== 'function' ||
    typeof doc.exitFullscreen !== 'function'
  )
    return

  let attempted = !!doc.fullscreenElement
  async function toggle() {
    attempted = true
    try {
      if (doc.fullscreenElement) await doc.exitFullscreen()
      else await root.requestFullscreen({ navigationUI: 'hide' })
    } catch {
      // Embedded browsers can expose the API but deny requests.
    }
  }
  return {
    get active() {
      return !!doc.fullscreenElement
    },
    first() {
      if (attempted) return
      if (doc.fullscreenElement) attempted = true
      else return toggle()
    },
    toggle,
  }
}
