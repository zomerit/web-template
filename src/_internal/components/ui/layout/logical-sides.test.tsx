import { render } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import { Box } from './Box'
import { Flex } from './Flex'

describe('layout primitives — logical sides (RFC 0151 §4.1)', () => {
  it('ps / pe / ms / me give start and end classes, responsive too', () => {
    const { container } = render(
      <>
        <Box ps="2" pe={{ initial: '1', md: '4' }} />
        <Flex ms="3" me="7" />
      </>
    )
    const [box, flex] = Array.from(container.children)
    expect(box.className).toContain('ps-2')
    expect(box.className).toContain('pe-1')
    expect(box.className).toContain('md:pe-4')
    expect(flex.className).toContain('ms-3')
    expect(flex.className).toContain('me-8')
  })

  it('pl / pr keep meaning left and right', () => {
    const { container } = render(<Box pl="2" mr="1" />)
    expect(container.firstElementChild!.className).toContain('pl-2')
    expect(container.firstElementChild!.className).toContain('mr-1')
  })
})
