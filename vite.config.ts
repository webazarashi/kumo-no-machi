import { defineConfig } from 'vite'
import { readFileSync } from 'node:fs'

interface Icon {
  tag: string
  attr: Record<string, string>
  child: Icon[]
}
function markup(node: Icon): string {
  const attrs = Object.entries(node.attr)
    .map(([k, v]) => ' ' + k + '="' + v + '"')
    .join('')
  return '<' + node.tag + attrs + '>' + node.child.map(markup).join('') + '</' + node.tag + '>'
}
const symbols = {
  draw: 'MdBrush',
  erase: 'MdCleaningServices',
  turn: 'Md360',
  place: 'MdHolidayVillage',
  shuffle: 'MdCasino',
  undo: 'MdUndo',
  redo: 'MdRedo',
  morning: 'MdLightMode',
  noon: 'MdWbSunny',
  sunset: 'MdWbTwilight',
  night: 'MdDarkMode',
  play: 'MdPlayArrow',
  pause: 'MdPause',
  share: 'MdShare',
  menu: 'MdMenu',
  sound: 'MdVolumeUp',
  mute: 'MdVolumeOff',
  photo: 'MdCameraAlt',
  copy: 'MdContentCopy',
  save: 'MdSave',
  load: 'MdFolderOpen',
  clear: 'MdDeleteOutline',
  down: 'MdExpandMore',
  home: 'MdCenterFocusStrong',
  touch: 'MdTouchApp',
  tune: 'MdTune',
  move: 'MdOpenWith',
  back: 'MdArrowBack',
}

const uiSource = ['src/ui.ts', 'src/main.ts', 'src/game.ts', 'index.html']
  .map((path) => readFileSync(path, 'utf8'))
  .join('')
const glyphs = [...new Set(uiSource.match(/[^\x00-\x7f]/g))].join('') + '0123456789:/.- fpsQmLINEWbG'

export default defineConfig({
  define: { __GLYPHS__: JSON.stringify(glyphs) },
  base: './',
  build: { target: 'es2020' },
  plugins: [
    {
      name: 'material-symbols-static',
      resolveId(id) {
        if (id === 'virtual:icons') return '\0' + id
      },
      load(id) {
        if (id !== '\0virtual:icons') return
        const src = readFileSync(new URL(import.meta.resolve('react-icons/md')), 'utf8')
        const icons = Object.fromEntries(
          Object.entries(symbols).map(([key, name]) => {
            const at = src.indexOf('export function ' + name + ' ')
            if (at < 0) throw Error('Missing Material icon ' + name)
            const start = src.indexOf('GenIcon(', at) + 8
            const icon: Icon = JSON.parse(src.slice(start, src.indexOf(')(props)', start)))
            icon.attr['aria-hidden'] = 'true'
            return [key, markup(icon)]
          }),
        )
        return 'export default ' + JSON.stringify(icons)
      },
    },
  ],
})
