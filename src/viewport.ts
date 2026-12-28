export function measureViewport() {
  const style = document.getElementById('app')!.style
  const vv = window.visualViewport
  const width = vv?.width || innerWidth
  const height = vv?.height || innerHeight
  const x = vv?.offsetLeft ?? 0
  const y = vv?.offsetTop ?? 0
  style.left = x + 'px'
  style.top = y + 'px'
  style.width = width + 'px'
  style.setProperty('--height', height + 'px')
  return { x, y, size: [Math.round(width), Math.round(height)] as const }
}

export function watchViewport(sync: () => void) {
  window.addEventListener('resize', sync)
  window.addEventListener('orientationchange', sync)
  window.addEventListener('pageshow', sync)
  window.visualViewport?.addEventListener('resize', sync)
  window.visualViewport?.addEventListener('scroll', sync)
  document.addEventListener('fullscreenchange', sync)
  document.addEventListener('visibilitychange', sync)
  document.addEventListener(
    'touchmove',
    (event) => {
      if (event.cancelable && !(event.target as Element).closest('.panel')) event.preventDefault()
    },
    { passive: false },
  )
}
