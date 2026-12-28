import { decode, encode, starter, type Town } from './town'

const draft = 'kumomachi.draft',
  list = 'kumomachi.saved'
export function read(key: string) {
  try {
    return localStorage.getItem(key) ?? ''
  } catch {
    return ''
  }
}
export function write(key: string, s: string) {
  try {
    localStorage.setItem(key, s)
    return true
  } catch {
    return false
  }
}
export function initial() {
  return decode(location.hash.slice(1)) ?? decode(read(draft)) ?? starter()
}
export function persist(t: Town) {
  if (location.hash) history.replaceState(null, '', location.pathname + location.search)
  return write(draft, encode(t))
}
interface Slot {
  code: string
  date: number
}
export function saved(): Slot[] {
  try {
    return JSON.parse(read(list)).filter(
      (s: Slot) => Number.isSafeInteger(s.date) && typeof s.code === 'string' && decode(s.code),
    )
  } catch {
    return []
  }
}
export function save(t: Town) {
  const slots = saved()
  slots.unshift({ code: encode(t), date: Date.now() })
  return write(list, JSON.stringify(slots))
}
export function removeSlot(index: number) {
  const slots = saved()
  slots.splice(index, 1)
  return write(list, JSON.stringify(slots))
}
export const liffId = import.meta.env.VITE_LIFF_ID
export function shareUrl(t: Town) {
  return document.querySelector<HTMLLinkElement>('link[rel="canonical"]')!.href + '#' + encode(t)
}
export async function send(t: Town, line: boolean) {
  const url = shareUrl(t)
  if (line && liffId) {
    const { default: liff } = await import('@line/liff')
    await liff.init({ liffId, withLoginOnExternalBrowser: false })
    if (liff.isInClient() && liff.isApiAvailable('shareTargetPicker')) {
      return liff.shareTargetPicker([{ type: 'text', text: '雲のまち\n' + url }])
    }
  }
  if (navigator.share) return navigator.share({ title: '雲のまち', url })
  await navigator.clipboard.writeText(url)
  return 'copied'
}
