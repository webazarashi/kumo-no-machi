#!/bin/bash
# Check real pointer edits, local slots and links in isolated Chrome sessions.
set -euo pipefail
base="$(agent-browser session id --scope worktree --prefix kumo-links)-$$"
url="${1:-http://localhost:5331/}"
browser() { agent-browser --session "$session" "$@"; }
start() {
  session="$base-$1"
  trap 'browser close' EXIT
  browser --args "--use-angle=metal,--enable-gpu,--ignore-gpu-blocklist" open "${url%/}/$2"
  browser snapshot -i >/dev/null
  browser set viewport 390 844
  browser wait --fn '!!window.__game?.ready' --timeout 8000
}
end() {
  browser errors --json | jq -e '.data.errors == []'
  browser console --json | jq -e 'all(.data.messages[]; .type!="error")'
  browser close
  trap - EXIT
}
fingerprint() {
  browser eval --stdin --json <<'JS' | jq -c '.data.result'
(async()=>{
  const g=__game,t=g.town
  const data=[t.seed,t.place,t.time,t.style,t.age,t.light,t.green,[...t.mask].sort((a,b)=>a-b),
    ...[...g.growth.blocks.values()].sort((a,b)=>a.room.key-b.room.key).map(b=>b.parts)]
  const bytes=new TextEncoder().encode(JSON.stringify(data))
  const hash=await crypto.subtle.digest("SHA-256",bytes)
  return [t.version,t.mask.size,g.stats.parts,btoa(String.fromCharCode(...new Uint8Array(hash)))]
})()
JS
}
action() { browser click "[data-action=$1]"; }
check() { browser eval --json "$1" | jq -e '.data.result == true'; }

start default ''
check '__game.town.version===2 && innerWidth===sky.clientWidth && innerHeight===sky.clientHeight'
end
for v in 1 2; do
  if [[ "$v" == 1 ]]; then
    code=EQRXAAAerYlTAV4CXQJdAl0EWwZaBlsEXQIf
  else
    code=IQRXAAAerYlLC1ULVQtVC1ULVQtVC1ULVQtVC1ULVQs
  fi
  start "edit-$v" "#$code"
  check "__game.town.version===$v"
  if [[ "$v" == 1 ]]; then
    check '__game.town.mask.size===39 && __game.stats.parts===5877'
    browser mouse move 110 238
    browser mouse down left
    browser mouse move 257 165 --steps 15 --duration 210
    browser mouse up left
    browser wait --fn '__game.ready && !!document.fullscreenElement'
    check '__game.town.mask.size>39 && __game.town.version===1'
  else
    check '__game.town.mask.size===144'
    action erase
    browser mouse move 195 350
    browser mouse down left
    browser mouse up left
    browser wait --fn '__game.ready && !!document.fullscreenElement'
    check '__game.town.mask.size<144 && __game.town.version===2'
  fi
  draft=$(browser eval --json 'localStorage.getItem("kumomachi.draft")' | jq -er '.data.result')
  expected=$(fingerprint)
  action menu
  action save
  action shuffle
  check '__game.town.version===2'
  action menu
  action load
  action load-0
  browser wait --fn '__game.ready'
  [[ "$(fingerprint)" == "$expected" ]]
  action menu
  action clear
  action empty
  check '__game.town.version===2 && __game.town.mask.size===0'
  action undo
  browser wait --fn '__game.ready'
  [[ "$(fingerprint)" == "$expected" ]]
  end
  start "read-$v" "#$draft"
  result=$(fingerprint)
  echo "$expected -> $result"
  [[ "$result" == "$expected" ]]
  end
done
