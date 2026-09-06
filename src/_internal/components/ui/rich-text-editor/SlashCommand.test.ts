import { describe, expect, it } from 'vitest'
import { slashItems } from './SlashCommand'

const uploadKinds = (kinds: Parameters<typeof slashItems>[0]) => slashItems(kinds).flatMap((item) => item.upload ?? [])

describe('slash menu items', () => {
  it('offers no way to embed an image by URL', () => {
    // The only image item is a device upload; without opting in there is no image item at all.
    expect(slashItems([]).some((item) => /image/i.test(item.title))).toBe(false)
    const items = slashItems(['image', 'file'])
    expect(items.filter((item) => /image/i.test(item.title)).every((item) => item.upload === 'image')).toBe(true)
    expect(items.some((item) => item.title !== 'Link' && item.desc.includes('URL'))).toBe(false)
  })

  it('offers no upload item by default', () => {
    expect(uploadKinds([])).toEqual([])
  })

  it('offers only the kinds the field opted into', () => {
    expect(uploadKinds(['image'])).toEqual(['image'])
    expect(uploadKinds(['file'])).toEqual(['file'])
    expect(uploadKinds(['image', 'file'])).toEqual(['image', 'file'])
  })
})
