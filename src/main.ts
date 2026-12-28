import './style.css'
import { Game, DEBUG } from './game'
import { controls } from './ui'

try {
  const game = new Game()
  controls(game)
  if (DEBUG) Object.assign(window, { __game: game })
} catch (error) {
  console.error(error)
  document.querySelector('#ui')!.innerHTML =
    '<p class="card error">まちを描けませんでした。WebGL 2 が使えるブラウザで開いてください。</p>'
}
