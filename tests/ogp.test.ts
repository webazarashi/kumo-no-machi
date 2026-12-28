import { readFileSync } from 'node:fs'
import { expect, test, vi } from 'vitest'
import { initial, shareUrl } from '../src/storage'

const site = 'https://kumo-no-machi.proto-jp.workers.dev/'
const head = readFileSync('index.html', 'utf8').split('</head>')[0]
const tags: Record<string, string>[] = [...head.matchAll(/<(meta|link)\s+([^>]+)>/g)].map(([, tag, attrs]) => ({
  tag,
  ...Object.fromEntries([...attrs.matchAll(/([\w-]+)="([^"]*)"/g)].map(([, k, v]) => [k, v])),
}))

function value(key: string): string {
  const link = key === 'canonical'
  const attr = link ? 'rel' : key.startsWith('og:') ? 'property' : 'name'
  const found = tags.filter((t) => t.tag === (link ? 'link' : 'meta') && t[attr] === key)
  expect(found, key).toHaveLength(1)
  const content = link ? found[0].href : found[0].content
  expect(content, key).toMatch(/\S/)
  return content
}

test('静的な共有カードの項目は重複せず、同じ公開先と説明を使う', () => {
  expect(value('canonical')).toBe(site)
  expect(value('og:url')).toBe(site)
  expect(value('og:type')).toBe('website')
  expect(value('og:locale')).toBe('ja_JP')
  expect(value('og:site_name')).toBe('雲のまち')
  expect(value('twitter:card')).toBe('summary_large_image')
  for (const prefix of ['og', 'twitter']) {
    expect(value(prefix + ':title')).toBe('雲のまち')
    expect(value(prefix + ':description')).toBe(value('description'))
  }
})

test('画像の絶対 URL と JPEG の寸法がカードの指定に一致する', () => {
  const url = new URL(value('og:image'))
  expect(url.origin).toBe(new URL(site).origin)
  expect(url.pathname).toMatch(/^\/ogp-v\d+\.jpg$/)
  expect(value('twitter:image')).toBe(url.href)
  expect(value('og:image:alt')).toContain('街')
  expect(value('og:image:type')).toBe('image/jpeg')
  const jpg = readFileSync('public' + url.pathname)
  expect(jpg.readUInt16BE(0)).toBe(0xffd8)
  expect(jpg.readUInt16BE(jpg.length - 2)).toBe(0xffd9)
  // JPEG のフレームヘッダーには高さ、幅の順で記録される。
  let offset = 2
  while (offset < jpg.length - 8) {
    const marker = jpg.readUInt16BE(offset)
    if (marker === 0xffc0 || marker === 0xffc2) break
    if (marker === 0xffda) throw Error('JPEG フレームがありません')
    offset += 2 + jpg.readUInt16BE(offset + 2)
  }
  const height = jpg.readUInt16BE(offset + 5)
  const width = jpg.readUInt16BE(offset + 7)
  expect([width, height]).toEqual([1200, 630])
  expect(value('og:image:width')).toBe(String(width))
  expect(value('og:image:height')).toBe(String(height))
})

test.each([
  'EQRXAAAerYlTAV4CXQJdAl0EWwZaBlsEXQIf',
  'IQRXAAAerYlLC1ULVQtVC1ULVQtVC1ULVQtVC1ULVQs',
])('共通の canonical で既存の街の共有 URL を往復する %s', (code) => {
  vi.stubGlobal('location', new URL(site + '#' + code))
  vi.stubGlobal('document', {
    querySelector: (selector: string) =>
      selector === 'link[rel="canonical"]' ? { href: value('canonical') } : null,
  })
  try {
    expect(shareUrl(initial())).toBe(site + '#' + code)
  } finally {
    vi.unstubAllGlobals()
  }
})
