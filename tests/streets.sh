#!/bin/bash
# Compare two production builds via "pnpm run preview". The game runs at 390 × 844, Q2.
set -euo pipefail
session="$(agent-browser session id --scope worktree --prefix kumo-streets)-$$"
browser() { agent-browser --session "$session" "$@"; }
dir="$PWD/shots/${1:-after}"
mkdir -p "$dir"
trap 'browser close' EXIT
browser --args "--use-angle=metal,--enable-gpu,--ignore-gpu-blocklist" open http://localhost:5331/
browser snapshot -i
browser set viewport 390 844
browser wait --fn '!!window.__game?.ready' --timeout 8000
browser eval --stdin <<'JS'
window.scene = async (shape, place, time) => {
  const g=__game, mask=new Set()
  for(let y=-10; y<=10; y++) for(let x=-7; x<=7; x++) {
    const r=Math.hypot(x*1.2,y)
    if ((shape==="small" && r<2.3) || (shape==="medium" && r<4.7) ||
        (shape==="large" && x>=-5 && x<=4 && y>=-7 && y<=6) ||
        (shape==="ring" && r>3.7 && r<5.5) ||
        (shape==="line" && Math.abs(y)<8 && Math.abs(x-Math.sin(y/3)*1.7)<=0.93) ||
        (shape==="max" && x>=-6 && x<6 && y>=-6 && y<6))
      mask.add((y+24)*32+x+16)
  }
  g.hint=false
  g.change({mask,place,time,seed:7853},true,true)
  g.growth.advance(true, 10000)
  g.refresh()
  await new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve)))
  return [shape,place,time,mask.size,g.stats.parts]
}
JS
for shape in ${2:-small medium large ring line}; do
  for place in 0 1 2; do
    for time in ${3:-1 3}; do
      browser eval --json "scene('$shape',$place,$time)" | jq -c '.data.result'
      browser screenshot "$dir/$shape-$place-$time.png" > /dev/null
    done
  done
done
if [[ $# == 1 ]]; then
browser eval --json --stdin <<'JS' | jq '.data.result' | tee "$dir/bench.json"
(async()=>{
  await scene('max',0,1)
  const g=__game, times=[]
  for(let i=0;i<36;i++){
    const gen=new g.growth.constructor()
    const start=performance.now()
    gen.plan(g.town,0,true)
    gen.advance(true,1e4)
    if(i>=5) times.push(performance.now()-start)
  }
  const proto=WebGL2RenderingContext.prototype
  let calls=0
  for(const key of ['drawArrays','drawArraysInstanced']){
    const draw=proto[key]
    proto[key]=function(...args){calls++; return draw.apply(this,args)}
  }
  g.play=true
  await g.bench(1000)
  calls=0
  const result=await g.bench(4000)
  return {...result, drawCalls:calls/result.frames, generationMs:times.sort((a,b)=>a-b)[15],
      mask:g.town.mask.size, url:localStorage.getItem('kumomachi.draft')}
})()
JS
fi
browser errors --json | jq -e '.data.errors==[]'
browser console --json | jq -e 'all(.data.messages[]; .type!="error")'
