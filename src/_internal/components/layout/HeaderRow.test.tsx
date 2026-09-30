import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter } from 'react-router-dom'
import { describe, expect, it, vi } from 'vitest'
import { Add, Edit } from '../ui/icons'
import { TooltipProvider } from '../ui/Tooltip'
import { HeaderRow, type HeaderRegion } from './HeaderRow'
import { LayoutProvider } from './LayoutContext'
import type { HeaderAction } from './types'

function renderRow(region: HeaderRegion, actions: HeaderAction[], labels = false) {
  return render(
    <MemoryRouter>
      <LayoutProvider>
        <TooltipProvider>
          <HeaderRow region={region} title="Title" actions={actions} labels={labels} />
        </TooltipProvider>
      </LayoutProvider>
    </MemoryRouter>
  )
}

const ACTIONS: HeaderAction[] = [
  { name: 'add', label: 'Add', icon: Add, placement: 'primary', handler: vi.fn() },
  { name: 'rename', label: 'Rename', icon: Edit, placement: 'overflow', handler: vi.fn() },
]

/**
 * One anatomy for the sidebar's, the page's and the aside's header: the same action declared the
 * same way lands in the same place in all three. The aside used to ignore `placement` and draw
 * every action as a bare button.
 */
describe('HeaderRow', () => {
  it.each<HeaderRegion>(['sidebar', 'page', 'aside'])(
    'puts overflow actions in the ⋯ menu in the %s',
    async (region) => {
      renderRow(region, ACTIONS)
      expect(screen.getByRole('button', { name: 'Add' })).toBeInTheDocument()
      expect(screen.queryByRole('button', { name: 'Rename' })).not.toBeInTheDocument()

      await userEvent.click(screen.getByRole('button', { name: 'More actions' }))
      expect(await screen.findByRole('menuitem', { name: 'Rename' })).toBeInTheDocument()
    }
  )

  it('shows an action label as text only where labels are on (the page)', () => {
    const { unmount } = renderRow('page', ACTIONS, true)
    expect(screen.getByRole('button', { name: 'Add' })).toHaveTextContent('Add')
    unmount()

    renderRow('aside', ACTIONS)
    expect(screen.getByRole('button', { name: 'Add' })).toHaveTextContent('')
  })

  it('makes the page title the document heading, and the columns’ titles plain text', () => {
    const { unmount } = render(
      <MemoryRouter>
        <LayoutProvider>
          <HeaderRow region="page" title="Tasks" titleAs="h1" />
        </LayoutProvider>
      </MemoryRouter>
    )
    expect(screen.getByRole('heading', { level: 1, name: 'Tasks' })).toBeInTheDocument()
    unmount()

    render(
      <MemoryRouter>
        <LayoutProvider>
          <HeaderRow region="aside" title="Detail" />
        </LayoutProvider>
      </MemoryRouter>
    )
    expect(screen.queryByRole('heading')).not.toBeInTheDocument()
  })
})
