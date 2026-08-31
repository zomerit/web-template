import { render, screen } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import { Button } from './Button'

describe('Button variant/size resolution', () => {
  it('defaults to solid/md with no props', () => {
    render(<Button>Save</Button>)
    const btn = screen.getByRole('button', { name: 'Save' })
    expect(btn).toHaveClass('bg-primary', 'h-9', 'px-4')
  })

  it('keeps kit sizing when only a className is passed', () => {
    render(<Button className="w-full">Disable</Button>)
    const btn = screen.getByRole('button', { name: 'Disable' })
    expect(btn).toHaveClass('h-9', 'px-4', 'w-full')
  })

  it('keeps kit sizing when a variant is passed without a size', () => {
    render(
      <Button variant="outline" className="gap-2">
        Add another file
      </Button>
    )
    const btn = screen.getByRole('button', { name: 'Add another file' })
    expect(btn).toHaveClass('border', 'h-9', 'px-4')
    expect(btn).not.toHaveClass('bg-primary')
  })

  it('strips variant and size styling only when asked', () => {
    render(
      <Button unstyled className="p-1">
        Bare
      </Button>
    )
    const btn = screen.getByRole('button', { name: 'Bare' })
    expect(btn).toHaveClass('p-1', 'inline-flex')
    expect(btn).not.toHaveClass('h-9', 'px-4', 'bg-primary')
  })

  it('lets an explicit variant/size win over unstyled', () => {
    render(
      <Button unstyled variant="ghost" size="sm">
        Mixed
      </Button>
    )
    const btn = screen.getByRole('button', { name: 'Mixed' })
    expect(btn).toHaveClass('h-8', 'px-3', 'hover:bg-muted')
  })

  it('does not leak the unstyled flag onto the DOM node', () => {
    render(<Button unstyled>Bare</Button>)
    expect(screen.getByRole('button', { name: 'Bare' })).not.toHaveAttribute('unstyled')
  })
})
