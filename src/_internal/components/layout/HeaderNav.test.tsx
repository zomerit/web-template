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
