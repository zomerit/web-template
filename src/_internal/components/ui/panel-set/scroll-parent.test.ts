import { afterEach, describe, expect, it } from 'vitest'
import { getScrollParent } from './scroll-parent'

afterEach(() => {
  document.body.innerHTML = ''
})

describe('getScrollParent', () => {
  it('returns the nearest ancestor with a scrolling overflow-y', () => {
    document.body.innerHTML = `
      <div id="outer" style="overflow-y: auto">
        <div id="inner" style="overflow-y: scroll">
          <div style="overflow-y: visible"><span id="target"></span></div>
        </div>
      </div>`
    expect(getScrollParent(document.getElementById('target')!)?.id).toBe('inner')
  })

  it('returns null when only the document scrolls', () => {
    document.body.innerHTML = '<div><span id="target"></span></div>'
    expect(getScrollParent(document.getElementById('target')!)).toBeNull()
  })
})
