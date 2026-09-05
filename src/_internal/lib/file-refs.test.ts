import { describe, expect, it } from 'vitest'
import { fileIdFrom, fileRefFor, fileRefsIn } from './file-refs'

const ID_A = '018f2a1c-4e7b-7a52-9c31-6d2e5b8a9f04'
const ID_B = '018f2a1c-4e7b-7a52-9c31-6d2e5b8a9f05'

describe('fileRefFor', () => {
  it('builds the canonical reference', () => {
    expect(fileRefFor(ID_A)).toBe(`/files/${ID_A}`)
  })
})

describe('fileIdFrom', () => {
  it('extracts the id from an exact reference', () => {
    expect(fileIdFrom(`/files/${ID_A}`)).toBe(ID_A)
  })

  it('is case-insensitive on the uuid', () => {
    expect(fileIdFrom(`/files/${ID_A.toUpperCase()}`)).toBe(ID_A.toUpperCase())
  })

  it('returns null for a URL that merely contains the pattern', () => {
    expect(fileIdFrom(`https://cdn.example.com/files/${ID_A}`)).toBeNull()
    expect(fileIdFrom(`/files/${ID_A}/extra`)).toBeNull()
  })

  it('returns null for an external URL', () => {
    expect(fileIdFrom('https://example.com/x.png')).toBeNull()
  })

  it('returns null for a malformed id', () => {
    expect(fileIdFrom('/files/not-a-uuid')).toBeNull()
  })
})

describe('fileRefsIn', () => {
  it('finds every reference in document order, deduped', () => {
    const markdown = `![a](/files/${ID_A})\n\nSee [report](/files/${ID_B}) and again ![a](/files/${ID_A}).`
    expect(fileRefsIn(markdown)).toEqual([ID_A, ID_B])
  })

  it('returns an empty array when there are none', () => {
    expect(fileRefsIn('# Just text\n\n![external](https://example.com/x.png)')).toEqual([])
  })
})
