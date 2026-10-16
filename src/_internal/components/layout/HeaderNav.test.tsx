import { render, screen } from '@testing-library/react'
import { MemoryRouter } from 'react-router-dom'
import { describe, expect, it } from 'vitest'
import { Storage } from '../ui/icons'
import { TooltipProvider } from '../ui/Tooltip'
import { HeaderNav } from './HeaderNav'

describe('HeaderNav — Quick help anchors (RFC 0126 §8.2)', () => {
  it('names each nav item by its href, as the rail and the panel do', () => {
    render(
      <MemoryRouter>
        <TooltipProvider>
          <HeaderNav navItems={[{ icon: Storage, label: 'Agent', href: '/agent' }]} />
        </TooltipProvider>
      </MemoryRouter>
    )
    expect(screen.getByRole('link', { name: 'Agent' })).toHaveAttribute('data-tour', 'nav:/agent')
  })
})

describe('HeaderNav — labels', () => {
  const items = [
    { icon: Storage, label: 'Agent', href: '/agent' },
    { icon: Storage, label: 'Explorer', href: '/explorer' },
  ]
  const renderAt = (labels?: 'active' | 'all') =>
    render(
      <MemoryRouter initialEntries={['/agent']}>
        <TooltipProvider>
          <HeaderNav navItems={items} labels={labels} />
        </TooltipProvider>
      </MemoryRouter>
    )

  it('shows only the active item’s label by default', () => {
    renderAt()
    expect(screen.getByRole('link', { name: 'Agent' })).toHaveTextContent('Agent')
    expect(screen.getByRole('link', { name: 'Explorer' })).not.toHaveTextContent('Explorer')
  })

  it('shows every label with labels="all"', () => {
    renderAt('all')
    expect(screen.getByRole('link', { name: 'Agent' })).toHaveTextContent('Agent')
    expect(screen.getByRole('link', { name: 'Explorer' })).toHaveTextContent('Explorer')
  })
})
