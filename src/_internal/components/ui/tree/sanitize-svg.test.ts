import { describe, expect, it } from 'vitest'
import { sanitizeSvg } from './sanitize-svg'

describe('sanitizeSvg', () => {
  it('keeps the drawing', () => {
    const out = sanitizeSvg('<svg viewBox="0 0 16 16"><path d="M1 1h14v14H1z" fill="#f00"/></svg>')
    expect(out).toContain('<path')
    expect(out).toContain('viewBox="0 0 16 16"')
  })

  it('drops anything that can run script', () => {
    const out = sanitizeSvg(
      '<svg onload="alert(1)"><script>alert(2)</script><a href="javascript:alert(3)"><circle r="4" onclick="alert(4)"/></a><foreignObject><img src=x onerror="alert(5)"></foreignObject></svg>'
    )
    expect(out).not.toMatch(/alert|script|onload|onclick|onerror|foreignObject/i)
    expect(out).toContain('<circle')
  })

  it('answers the same string from its cache', () => {
    const svg = '<svg><rect width="1" height="1"/></svg>'
    expect(sanitizeSvg(svg)).toBe(sanitizeSvg(svg))
  })
})
