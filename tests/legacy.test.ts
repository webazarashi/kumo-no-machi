import { createHash } from 'node:crypto'
import { expect, test } from 'vitest'
import { build } from '../src/model'
import { rooms, decode, encode } from '../src/town'

// JSON of every part in room iteration order, recorded before the v2 change.
// town.ts and model.ts were identical in fb34be7 and 9a38895.
test.each([
  [
    'EQRXAAAerYpwAV4EWwZaBlsEXQIf',
    4411,
    '8a50486ae1204be531587a54f736fdd9881ee2bc56043a280d07f849a7cc5422',
  ],
  [
    'EQRXAAAerYlTAV4CXQJdAl0EWwZaBlsEXQIf',
    5877,
    'b608023d992c29650392b99d5b637bf4d4709c23d8d427986d80ac888e1cbeca',
  ],
  [
    'FwRaAAAE6IlwAlwGWgFEAVkBRgFYAUYBGAhYAUYBWAFGAVkBRAFaBlwC',
    7279,
    'dd0549b5eabacdf3279318cb71ebd5be3316e35a80b704ed42e414b97b389024',
  ],
  [
    'GgRVADD-9olLC1ULVQtVC1ULVQtVC1ULVQtVC1ULVQs',
    11008,
    '7728515b8241ba11325ff2bd67edd8cc5ccb7756f9c1883e520bf63ad944ccd8',
  ],
] as const)('fb34be7 の全ての部品を復元する %s', (url, count, digest) => {
  const t = decode(url)!
  const parts = [...rooms(t).values()].map((r) => build(t, r))
  expect(parts.flat()).toHaveLength(count)
  expect(createHash('sha256').update(JSON.stringify(parts)).digest('hex')).toBe(digest)
  expect(encode(t)).toBe(url)
})
