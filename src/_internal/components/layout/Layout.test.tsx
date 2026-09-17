import { fireEvent, render, screen, waitFor } from '@testing-library/react'
import { useEffect, useState } from 'react'
import { Link, MemoryRouter, Route, Routes } from 'react-router-dom'
import { describe, expect, it } from 'vitest'
import { Storage } from '../ui/icons'
import { Layout } from './Layout'
import { useLayout } from './LayoutContext'
import { Sidebar } from './Sidebar'
import { PageHeader } from './PageHeader'
import { UserMenu } from './UserMenu'
import type { NavItem } from './types'

// test-setup's matchMedia matches nothing, so the shell renders at compact width:
// bottom bar + the contextual sidebar inside the NavDrawer. Clicks use fireEvent: vaul's drag
// handlers can't read a transform from jsdom's pointer events.

const NAV_ITEMS: NavItem[] = [
  { icon: Storage, label: 'Topics', href: '/' },
  { icon: Storage, label: 'Todo', href: '/todo' },
]

function TopicsPage() {
  const { setNavDrawerOpen, isNavDrawerOpen } = useLayout()
  const [selected, setSelected] = useState<string | null>(null)
  useEffect(() => setNavDrawerOpen(true), [setNavDrawerOpen])

  return (
    <>
      <output aria-label="drawer">{isNavDrawerOpen ? 'open' : 'closed'}</output>
      <output aria-label="selected">{selected ?? ''}</output>
      <Sidebar title="Topics">
        <input aria-label="Search topics" />
        <div role="button" onClick={() => setSelected('Alpha')}>
          Alpha
          <button type="button" aria-label="Topic actions" onClick={(e) => e.stopPropagation()}>
            ⋯
          </button>
        </div>
      </Sidebar>
    </>
  )
}

function renderShell() {
  return render(
    <MemoryRouter>
      <Layout navItems={NAV_ITEMS} userSlot={<UserMenu identity={{ name: 'Ada', fallback: 'A' }} />}>
        <Routes>
          <Route path="/" element={<TopicsPage />} />
          <Route path="/todo" element={<p>todo page</p>} />
        </Routes>
      </Layout>
    </MemoryRouter>
  )
}

describe('Layout at compact width', () => {
  it('keeps the drawer open for sidebar controls and closes it when an item is picked', async () => {
    renderShell()
    const drawer = screen.getByLabelText('drawer')
    await waitFor(() => expect(drawer).toHaveTextContent('open'))

    fireEvent.click(await screen.findByLabelText('Search topics'))
    fireEvent.click(screen.getByLabelText('Topic actions'))
    expect(drawer).toHaveTextContent('open')

    fireEvent.click(screen.getByText('Alpha'))
    expect(screen.getByLabelText('selected')).toHaveTextContent('Alpha')
    await waitFor(() => expect(drawer).toHaveTextContent('closed'))
  })

  it('gives the account menu a label in the bottom bar, like the nav items', () => {
    renderShell()
    const bar = screen.getByRole('navigation', { name: 'Primary (compact)', hidden: true })
    expect(bar).toHaveTextContent('Account')
  })
})

function DrawerState() {
  const { isNavDrawerOpen } = useLayout()
  return <output aria-label="drawer">{isNavDrawerOpen ? 'open' : 'closed'}</output>
}

function ListPage({ openOnCompact }: { openOnCompact?: boolean }) {
  return (
    <>
      <PageHeader title="List" />
      <DrawerState />
      <Sidebar title="List" openOnCompact={openOnCompact}>
        <Link to="/list/item">Item</Link>
      </Sidebar>
    </>
  )
}

function renderArrival(initialPath: string, page = <ListPage />) {
  return render(
    <MemoryRouter initialEntries={[initialPath]}>
      <Layout navItems={NAV_ITEMS}>
        <Routes>
          <Route path="/list" element={page} />
          <Route path="/list/item" element={page} />
          <Route
            path="/plain"
            element={
              <>
                <PageHeader title="Plain" />
                <Link to="/list">To list</Link>
              </>
            }
          />
        </Routes>
      </Layout>
    </MemoryRouter>
  )
}

describe('Sidebar openOnCompact', () => {
  it('opens the drawer when the user arrives on a page with a sidebar', async () => {
    renderArrival('/list')
    await waitFor(() => expect(screen.getByLabelText('drawer')).toHaveTextContent('open'))
  })

  it('leaves Main in front when the page opts out', async () => {
    renderArrival('/list', <ListPage openOnCompact={false} />)
    // The hamburger still offers the sidebar.
    expect(await screen.findByRole('button', { name: 'Open navigation' })).toBeInTheDocument()
    expect(screen.getByLabelText('drawer')).toHaveTextContent('closed')
  })

  it('does not reopen the drawer on the page a pick in it leads to', async () => {
    renderArrival('/list')
    await waitFor(() => expect(screen.getByLabelText('drawer')).toHaveTextContent('open'))
    // Routes remount their page per pathname, so the Sidebar on /list/item mounts afresh.
    fireEvent.click(await screen.findByRole('link', { name: 'Item' }))
    await waitFor(() => expect(screen.getByLabelText('drawer')).toHaveTextContent('closed'))
    await new Promise((r) => setTimeout(r, 20))
    expect(screen.getByLabelText('drawer')).toHaveTextContent('closed')
  })

  it('opens again when the user navigates in from outside the drawer', async () => {
    renderArrival('/plain')
    fireEvent.click(screen.getByRole('link', { name: 'To list' }))
    await waitFor(() => expect(screen.getByLabelText('drawer')).toHaveTextContent('open'))
  })
})

describe('PageHeader hamburger', () => {
  it('is hidden on a ribbon-shell page without a sidebar', () => {
    renderArrival('/plain')
    expect(screen.queryByRole('button', { name: 'Open navigation' })).not.toBeInTheDocument()
  })
})
