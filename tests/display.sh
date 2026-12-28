#!/bin/bash
# Run against the built preview or the deployed site. Requires agent-browser and jq.
set -euo pipefail
session="$(agent-browser session id --scope worktree --prefix kumo-fs)-$$"
browser() { agent-browser --session "$session" "$@"; }
check() { browser eval --json "$1" | jq -e '.success and (.data.result == true)'; }
url="${1:-http://localhost:5331/}"
trap 'browser close' EXIT
browser --args "--use-angle=metal,--enable-gpu,--ignore-gpu-blocklist" open "${url%/}/#EQRXAAAerYlTAV4CXQJdAl0EWwZaBlsEXQIf"
browser snapshot -i
browser set viewport 390 844
browser wait --fn '!!window.__game?.ready' --timeout 10000
check '__game.stats.parts === 5877 && __game.town.mask.size === 39 && __game.town.seed === 7853'

browser eval --stdin <<'JS'
(async () => {
  async function get(url) {
    const response = await fetch(url)
    if (response.status !== 200) throw Error(url + ' ' + response.status)
    return response
  }
  const manifest = await (await get(document.querySelector('link[rel=manifest]').href)).json()
  if (manifest.display !== 'fullscreen' || manifest.orientation !== 'portrait' ||
      manifest.display_override.join() !== 'fullscreen,standalone' ||
      manifest.icons.map(i => i.sizes).join() !== '192x192,512x512') throw Error('manifest')
  for (const {src, sizes} of [...manifest.icons,
      {src: document.querySelector('link[rel=apple-touch-icon]').href, sizes:'180x180'},
      {src: document.querySelector('link[rel=icon]').href, sizes:'32x32'}]) {
    await get(src)
    const img = new Image()
    img.src = src
    await img.decode()
    if (img.width + 'x' + img.height !== sizes) throw Error(src)
  }
  return manifest.name + ' manifest and icons OK'
})()
JS

dimensions() {
  browser set viewport "$1" "$2"
  browser wait --fn "visualViewport.width===$1 && visualViewport.height===$2 && air.width===$1*2 && air.height===$2*2" --timeout 5000
  browser eval --stdin <<'JS'
(() => {
  const {width:w, height:h} = visualViewport
  const elements = document.querySelectorAll('button,input,#debug,.hint')
  if (elements.length < 10) throw Error('missing controls')
  for (const canvas of document.querySelectorAll('canvas')) {
    const r = canvas.getBoundingClientRect()
    if (r.left || r.top || r.width !== w || r.height !== h ||
        Math.abs(canvas.width / w - canvas.height / h) > .004) throw Error(canvas.id)
  }
  for (const node of [document.body, document.documentElement]) {
    if (scrollX || scrollY || node.scrollWidth > w || node.scrollHeight > h) throw Error('page scroll')
  }
  for (const e of elements) {
    const r = e.getBoundingClientRect()
    if (r.left < 16 || r.top < 16 || r.right > w-16 || r.bottom > h-34 ||
        (e.matches('button,input') && Math.min(r.width, r.height) < 44)) throw Error(e.outerHTML.slice(0,100))
  }
  return [w, h, sky.width, sky.height, elements.length]
})()
JS
}

dimensions 390 844
# Simulate inset values without masking or shrinking either drawing surface.
check '(() => {
  const style = document.documentElement.style
  const insets = { top: 59, right: 24, bottom: 42, left: 28 }
  for (const [side, size] of Object.entries(insets)) style.setProperty("--"+side, size+"px")
  const ok = [sky, air].every(c => c.clientWidth===390 && c.clientHeight===844) &&
    [...document.querySelectorAll("button,#debug,.hint")].every(e => {
      const r = e.getBoundingClientRect()
      return r.x>=28 && r.y>=59 && r.right<=366 && r.bottom<=802
    })
  for (const side in insets) style.removeProperty("--"+side)
  return ok
})()'
browser mouse move 110 238
browser mouse down left
browser mouse move 257 165 --steps 15 --duration 210
browser mouse up left
browser wait --fn '!!document.fullscreenElement && __game.ready' --timeout 6000
check '__game.town.mask.size > 39 && __game.stats.parts > 5877 && __game.past.length === 1'
browser eval 'document.exitFullscreen()'
browser find role button click --name メニュー
browser find role button click --name 設定
dimensions 360 640
check '!document.fullscreenElement && document.querySelector("[data-action=fullscreen]").ariaPressed==="false"'
browser click '[data-action=fullscreen]'
browser wait --fn '!!document.fullscreenElement'
browser click '[data-action=fullscreen]'
browser wait --fn '!document.fullscreenElement'
browser click '[data-action=draw]'
dimensions 360 640
dimensions 430 932
dimensions 844 390
dimensions 1280 800
dimensions 390 844
check '!document.fullscreenElement && !__game.town.mask.has(780)'
# Cell (-4,0) on the original camera after returning to portrait.
browser mouse move 28 301
browser mouse down left
browser set viewport 390 760
browser wait --fn 'air.height===1520'
browser mouse up left
check '__game.town.mask.has(780) && __game.past.length === 2 && !document.fullscreenElement'
browser errors --json | jq -e '.success and (.data.errors == [])'
browser console --json | jq -e '.success and all(.data.messages[]; .type != "error")'
browser network requests --json | jq -e '
  [.data.requests[] | select(.resourceType == "Document" or .resourceType == "Script" or .resourceType == "Stylesheet" or .resourceType == "Font") |
    [.resourceType, (.url | split("?")[0]), .status, .responseHeaders["content-length"]]] |
  if (map(.[0]) | unique) == ["Document","Font","Script","Stylesheet"] and all(.[]; .[2] == 200)
  then . else error("asset status") end'
