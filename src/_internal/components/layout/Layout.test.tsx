import { act, fireEvent, render, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { useEffect, useState } from 'react'
import { BrowserRouter, Link, MemoryRouter, Route, Routes, useLocation, useNavigate } from 'react-router-dom'
import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import { Popover, PopoverContent, PopoverTrigger } from '../ui'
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

  it('names the account menu in the bottom bar, without a visible label', () => {
    renderShell()
    const bar = screen.getByRole('navigation', { name: 'Primary (compact)', hidden: true })
    expect(within(bar).getByRole('button', { name: 'Account', hidden: true })).toBeTruthy()
    expect(bar).not.toHaveTextContent('Account')
  })
})

describe('NavRibbon overflow at compact width', () => {
  const SIX: NavItem[] = ['One', 'Two', 'Three', 'Four', 'Five', 'Six'].map((label) => ({
    icon: Storage,
    label,
    href: `/${label.toLowerCase()}`,
  }))

  // A plain <UserMenu> node, not the render-prop form: the overflow must still reach it.
  async function renderWith(navItems: NavItem[]) {
    render(
      <MemoryRouter>
        <Layout
          navItems={navItems}
          userSlot={
            <UserMenu
              identity={{ name: 'Ada', fallback: 'A' }}
              items={[
                { label: 'Profile', onSelect: () => {} },
                { label: 'Log off', onSelect: () => {}, destructive: true },
              ]}
            />
          }
        >
          <p>page</p>
        </Layout>
      </MemoryRouter>
    )
    const bar = screen.getByRole('navigation', { name: 'Primary (compact)', hidden: true })
    await userEvent.click(within(bar).getByLabelText('Account'))
    return bar
  }

  it('keeps four items beside Account and moves the rest into its menu, after Profile', async () => {
    const bar = await renderWith(SIX)
    expect(within(bar).queryByText('Five')).toBeNull()
    const labels = (await screen.findAllByRole('menuitem')).map((el) => el.textContent)
    expect(labels.slice(0, 3)).toEqual(['Profile', 'Five', 'Six'])
  })

  it('leaves the menu alone when every item fits beside Account', async () => {
    await renderWith(SIX.slice(0, 4))
    const labels = (await screen.findAllByRole('menuitem')).map((el) => el.textContent)
    expect(labels).not.toContain('Four')
    expect(labels[0]).toBe('Profile')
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

function LocationLabel() {
  const { pathname, hash } = useLocation()
  return <output aria-label="location">{`${pathname}${hash}`}</output>
}

function ScreenListPage({ compact }: { compact?: 'drawer' | 'screen' } = {}) {
  return (
    <>
      <PageHeader title="List" />
      <DrawerState />
      <LocationLabel />
      <Sidebar title="List" compact={compact}>
        <Link to="/list/item">Item</Link>
      </Sidebar>
    </>
  )
}

describe('Sidebar in screen mode', () => {
  afterEach(() => document.documentElement.style.removeProperty('--nav-sidebar-compact'))

  const useToken = () => document.documentElement.style.setProperty('--nav-sidebar-compact', 'screen')

  it('takes the whole content region, hiding the page behind it from the a11y tree', async () => {
    useToken()
    renderArrival('/list', <ScreenListPage />)
    await waitFor(() => expect(screen.getByLabelText('drawer')).toHaveTextContent('open'))
    // The page underneath is inert + aria-hidden, so its own title is gone from the tree.
    expect(screen.queryByRole('heading', { name: 'List' })).not.toBeInTheDocument()
  })

  it('carries no close button — a screen is left by picking an item, which gives the page back', async () => {
    useToken()
    renderArrival('/list', <ScreenListPage />)
    await waitFor(() => expect(screen.getByLabelText('drawer')).toHaveTextContent('open'))
    // A screen is a destination, not an overlay: it has a Back and a pick, and a ✕ in the corner
    // would be a third way out that the list/detail stack does not have on any native phone.
    expect(screen.queryByRole('button', { name: 'Close sidebar' })).not.toBeInTheDocument()

    fireEvent.click(await screen.findByRole('link', { name: 'Item' }))
    await waitFor(() => expect(screen.getByLabelText('drawer')).toHaveTextContent('closed'))
    expect(screen.getByRole('heading', { name: 'List' })).toBeInTheDocument()
  })

  it('names the reveal button after the Sidebar rather than the app nav', async () => {
    useToken()
    renderArrival('/list', <ScreenListPage />)
    fireEvent.click(await screen.findByRole('link', { name: 'Item' }))
    expect(await screen.findByRole('button', { name: 'Show sidebar' })).toBeInTheDocument()
  })

  // MemoryRouter keeps its own stack, so Back has to be tested against jsdom's real history.
  it('owns a history entry, so Back closes a screen the user opened', async () => {
    useToken()
    window.history.replaceState(null, '', '/list')
    render(
      <BrowserRouter>
        <Layout navItems={NAV_ITEMS}>
          <Routes>
            <Route path="/list" element={<ScreenListPage />} />
            <Route path="/list/item" element={<ScreenListPage />} />
          </Routes>
        </Layout>
      </BrowserRouter>
    )

    // Leave the screen the way the user does — by picking — then ask for it back, which is the
    // open that pushes an entry of its own.
    fireEvent.click(await screen.findByRole('link', { name: 'Item' }))
    fireEvent.click(await screen.findByRole('button', { name: 'Show sidebar' }))
    await waitFor(() => expect(screen.getByLabelText('location')).toHaveTextContent('/list/item#sidebar'))

    window.history.back()
    await waitFor(() => expect(screen.getByLabelText('drawer')).toHaveTextContent('closed'))
    expect(window.location.hash).toBe('')
  })

  it('lets a pick through instead of popping the navigation it just made', async () => {
    useToken()
    renderArrival('/list', <ScreenListPage />)
    await waitFor(() => expect(screen.getByLabelText('drawer')).toHaveTextContent('open'))
    fireEvent.click(await screen.findByRole('link', { name: 'Item' }))
    await waitFor(() => expect(screen.getByLabelText('location')).toHaveTextContent('/list/item'))
    expect(screen.getByLabelText('drawer')).toHaveTextContent('closed')
  })

  it('takes a page-level override over the app token', async () => {
    // Token unset — the app is a drawer app, this one page asks for a screen. The tell is the
    // reveal button's name: a screen hides the section's list, a drawer hides the app nav.
    renderArrival('/list', <ScreenListPage compact="screen" />)
    fireEvent.click(await screen.findByRole('link', { name: 'Item' }))
    expect(await screen.findByRole('button', { name: 'Show sidebar' })).toBeInTheDocument()
  })

  it('brings the screen back when the user taps the tab they are already on', async () => {
    useToken()
    // A pick that stays put (selection in state, not the URL): the tab is still the current one,
    // so tapping it navigates nowhere — and without this it would do nothing at all.
    function InPlacePicker() {
      const [picked, setPicked] = useState(false)
      return (
        <>
          <PageHeader title="List" />
          <DrawerState />
          <output aria-label="picked">{picked ? 'yes' : 'no'}</output>
          <Sidebar title="List">
            <div role="button" onClick={() => setPicked(true)}>
              Item
            </div>
          </Sidebar>
        </>
      )
    }

    render(
      <MemoryRouter initialEntries={['/list']}>
        <Layout navItems={[{ icon: Storage, label: 'List', href: '/list' }]}>
          <Routes>
            <Route path="/list" element={<InPlacePicker />} />
          </Routes>
        </Layout>
      </MemoryRouter>
    )

    await waitFor(() => expect(screen.getByLabelText('drawer')).toHaveTextContent('open'))
    fireEvent.click(await screen.findByRole('button', { name: 'Item' }))
    await waitFor(() => expect(screen.getByLabelText('drawer')).toHaveTextContent('closed'))
    expect(screen.getByLabelText('picked')).toHaveTextContent('yes')

    // Both NavRibbon presentations are in the DOM (one is hidden by CSS jsdom does not apply),
    // so the tap has to be aimed at the compact bar.
    const bar = screen.getByRole('navigation', { name: 'Primary (compact)' })
    fireEvent.click(within(bar).getByRole('link', { name: 'List' }))
    await waitFor(() => expect(screen.getByLabelText('drawer')).toHaveTextContent('open'))
  })

  it('leaves a drawer page alone', async () => {
    useToken()
    renderArrival('/list', <ScreenListPage compact="drawer" />)
    await waitFor(() => expect(screen.getByLabelText('drawer')).toHaveTextContent('open'))
    // A drawer is a sheet over the page, with a scrim to tap; screen mode renders none.
    expect(screen.getByLabelText('Navigation')).toBeInTheDocument()
  })
})

/**
 * The status-bar band is the one strip `Layout` paints itself — and painting is all it can do.
 * Under a translucent header that reads as a solid plate the blur has nothing to pick up from, so
 * the header stops dead at it the moment anything coloured scrolls past. No fill colour closes
 * that seam: the header's colour *is* whatever is passing under it. On a phone the chrome below
 * the band spans the full width, so it takes the inset instead and the page runs through.
 */
describe('status-bar band at compact width', () => {
  afterEach(() => document.documentElement.style.removeProperty('--nav-sidebar-compact'))

  const shellReservesBand = () =>
    document.querySelector('[data-component="Layout"]')!.classList.contains('pt-[var(--safe-top)]')

  it('hands the band to the page header when nothing is above it', async () => {
    renderArrival('/plain')
    const header = await waitFor(() => document.querySelector('[data-component="PageHeader"]')!)

    expect(header.className).toContain('pt-[var(--safe-top)]')
    // The shell steps back on a phone only — at regular width the band spans the nav rail and the
    // sidebar column too, and no one header covers it.
    expect(shellReservesBand()).toBe(false)
    expect(document.querySelector('[data-component="Layout"]')!.className).toContain('md:pt-[var(--safe-top)]')
  })

  it('leaves the band to the shell when the app mounts a HeaderBar', async () => {
    render(
      <MemoryRouter initialEntries={['/plain']}>
        <Layout navItems={NAV_ITEMS} headerSlot={<div>app bar</div>}>
          <Routes>
            <Route path="/plain" element={<PageHeader title="Plain" />} />
          </Routes>
        </Layout>
      </MemoryRouter>
    )
    const header = await waitFor(() => document.querySelector('[data-component="PageHeader"]')!)

    // The HeaderBar is above the page header, so a page header that took the inset would push the
    // bar itself under the clock. `--safe-top-fill` is what colours the band in those shells.
    expect(header.className).not.toContain('var(--safe-top)')
    expect(shellReservesBand()).toBe(true)
  })

  it('gives a sidebar screen the band so its rows fade up into it', async () => {
    document.documentElement.style.setProperty('--nav-sidebar-compact', 'screen')
    renderArrival('/list', <ScreenListPage />)
    await waitFor(() => expect(screen.getByLabelText('drawer')).toHaveTextContent('open'))

    const header = document.querySelector('[data-component="SidebarHeader"]')!
    expect(header.className).toContain('pt-[var(--safe-top)]')
    expect(shellReservesBand()).toBe(false)
  })
})

describe('PageHeader compact action bar', () => {
  afterEach(() => document.documentElement.style.removeProperty('--bottom-action-bar-height'))

  const read = () => document.documentElement.style.getPropertyValue('--bottom-action-bar-height')

  function renderPage(actions: Parameters<typeof PageHeader>[0]['actions']) {
    return render(
      <MemoryRouter>
        <Layout navItems={NAV_ITEMS}>
          <PageHeader title="Tasks" actions={actions} />
        </Layout>
      </MemoryRouter>
    )
  }

  it('publishes its height while on screen, so Main can clear it', () => {
    // Main reserves `--bottom-action-bar-height` on top of the nav bar's inset. It is the bar's
    // own report, not a guess Main makes for every page.
    const { unmount } = renderPage([{ name: 'new', label: 'New', placement: 'primary', handler: () => {} }])
    expect(
      screen.getByText('New', { selector: '[data-component="PageHeader"] [data-part="bottom-bar"] *' })
    ).toBeInTheDocument()
    expect(read()).toBe('4.25rem')
    unmount()
    expect(read()).toBe('0px')
  })

  it('reserves nothing on a page with no primary action', () => {
    renderPage([{ name: 'refresh', label: 'Refresh', handler: () => {} }])
    expect(document.querySelector('[data-component="PageHeader"] [data-part="bottom-bar"]')).toBeNull()
    expect(read()).toBe('')
  })
})

describe('Sidebar toggle at regular width', () => {
  // A tablet: wide enough for the Sidebar column, but driven by a finger that can't drag its edge.
  const realMatchMedia = window.matchMedia
  function setRegularWidth() {
    window.matchMedia = ((query: string) => ({
      ...realMatchMedia(query),
      matches: query.includes('min-width: 768px'),
      media: query,
    })) as typeof window.matchMedia
  }
  afterEach(() => {
    window.matchMedia = realMatchMedia
  })

  const column = () => document.querySelector<HTMLElement>('[data-part="sidebar-column"]')

  it('hides the Sidebar column and brings it back', async () => {
    setRegularWidth()
    renderArrival('/list')
    const hide = await screen.findByRole('button', { name: 'Hide sidebar' })
    expect(column()?.style.width).toBe('300px')

    fireEvent.click(hide)
    expect(column()?.style.width).toBe('16px')
    // Slid out of sight, so its own button goes with it: one toggle at a time.
    expect(screen.queryByRole('button', { name: 'Hide sidebar' })).not.toBeInTheDocument()

    fireEvent.click(screen.getByRole('button', { name: 'Show sidebar' }))
    expect(column()?.style.width).toBe('300px')
    expect(screen.getByRole('button', { name: 'Hide sidebar' })).toBeInTheDocument()
  })

  it('stays out of a page with no Sidebar', () => {
    setRegularWidth()
    renderArrival('/plain')
    expect(screen.queryByRole('button', { name: 'Hide sidebar' })).not.toBeInTheDocument()
  })

  it('leaves the phone to its menu button', async () => {
    renderArrival('/list', <ListPage openOnCompact={false} />)
    expect(await screen.findByRole('button', { name: 'Open navigation' })).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: 'Hide sidebar' })).not.toBeInTheDocument()
  })
})

// A sidebar shell keeps its account rows at the foot of the NavPanel, which a phone doesn't show:
// there they are at the foot of the drawer.
describe('account rows of a sidebar shell at compact width', () => {
  beforeEach(() => localStorage.clear())

  /** What the rows did, in order: `in` when a copy mounts, `out` when one goes. */
  let log: string[] = []

  /** An app's own slot, as web-home has it: it reads the rail's state, and runs an effect. */
  function AccountRows() {
    const { isNavPanelCollapsed } = useLayout()
    const [profileOpen, setProfileOpen] = useState(false)
    useEffect(() => {
      log.push('in')
      return () => void log.push('out')
    }, [])
    return (
      <>
        <Popover>
          <PopoverTrigger>Notifications</PopoverTrigger>
          <PopoverContent side="right">You're all caught up.</PopoverContent>
        </Popover>
        <Link to="/requests">All requests</Link>
        <button onClick={() => setProfileOpen(true)}>Edit profile</button>
        {profileOpen && <p>Profile form</p>}
        <UserMenu
          identity={{ name: 'Ada Lovelace', fallback: 'AL' }}
          showName={!isNavPanelCollapsed}
          items={[
            { label: 'Account', href: '/account' },
            { label: 'Report a bug', href: '/requests?type=Bug' },
            { label: 'Log off', onSelect: () => log.push('logged off'), destructive: true },
          ]}
        />
      </>
    )
  }

  /** A page that tidies its own address once its data is in. */
  function Requests() {
    const navigate = useNavigate()
    return <button onClick={() => navigate('/requests?tab=open', { replace: true })}>Data arrives</button>
  }

  function Address() {
    const { pathname, search } = useLocation()
    return <output aria-label="address">{pathname + search}</output>
  }

  function renderSidebarShell(props: Partial<Parameters<typeof Layout>[0]> = {}) {
    log = []
    render(
      <MemoryRouter initialEntries={['/requests']}>
        <Layout navMode="sidebar" navItems={NAV_ITEMS} userSlot={<AccountRows />} {...props}>
          <DrawerState />
          <Address />
          <Routes>
            <Route path="/requests" element={<Requests />} />
            <Route path="*" element={null} />
          </Routes>
        </Layout>
      </MemoryRouter>
    )
  }

  async function openDrawer() {
    fireEvent.click(screen.getByRole('button', { name: 'Open navigation' }))
    return screen.findByRole('dialog', { name: 'Navigation' })
  }

  // The keyboard's way in, as a press would start vaul's drag (see the note at the top).
  async function pickFromMenu(drawer: HTMLElement, item: string) {
    fireEvent.keyDown(within(drawer).getByRole('button', { name: /Ada Lovelace/ }), { key: 'Enter' })
    fireEvent.click(await screen.findByRole('menuitem', { name: item }))
  }

  const drawerState = () => screen.getByLabelText('drawer')

  it('puts them at the foot of the drawer, outside the nav list that scrolls', async () => {
    renderSidebarShell()
    const drawer = await openDrawer()
    const nav = within(drawer).getByRole('navigation')
    const account = within(drawer).getByRole('button', { name: /Ada Lovelace/ })

    expect(within(nav).getByRole('link', { name: 'Todo' })).toBeInTheDocument()
    expect(nav).not.toContainElement(account)
    expect(nav.compareDocumentPosition(account) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy()

    await pickFromMenu(drawer, 'Log off')
    expect(log).toContain('logged off')
  })

  it('keeps their labels when the panel is collapsed to a rail on a computer', async () => {
    localStorage.setItem('layout:nav-panel-collapsed', 'true')
    renderSidebarShell()
    expect(within(await openDrawer()).getByRole('button', { name: /Ada Lovelace/ })).toBeInTheDocument()
  })

  it('mounts them once: they leave the hidden panel for the drawer, and go back when it closes', async () => {
    renderSidebarShell()
    expect(log).toEqual(['in'])

    const drawer = await openDrawer()
    // `out` before `in`: what the old copy undoes as it goes must not undo what the new one did.
    expect(log).toEqual(['in', 'out', 'in'])
    expect(screen.getAllByText('Notifications')).toHaveLength(1)
    expect(drawer).toContainElement(screen.getByText('Notifications'))

    fireEvent.click(within(drawer).getByRole('link', { name: 'Todo' }))
    await waitFor(() => expect(drawer).toHaveAttribute('data-state', 'closed'))
    // Still in the drawer while it slides away. jsdom runs no animations, so end this one by hand.
    expect(drawer).toContainElement(screen.getByText('Notifications'))
    act(() => void drawer.dispatchEvent(Object.assign(new Event('animationend'), { animationName: 'slideToLeft' })))

    expect(drawer).not.toBeInTheDocument()
    expect(log).toEqual(['in', 'out', 'in', 'out', 'in'])
    expect(document.querySelector('[data-component="NavPanel"]')).toContainElement(screen.getByText('Notifications'))
  })

  it.each([
    ['another page', 'Account', '/account'],
    ['the page already open', 'Report a bug', '/requests?type=Bug'],
  ])('closes the drawer when a menu item leads to %s', async (_, item, address) => {
    renderSidebarShell()
    await pickFromMenu(await openDrawer(), item)
    await waitFor(() => expect(drawerState()).toHaveTextContent('closed'))
    expect(screen.getByLabelText('address')).toHaveTextContent(address)
  })

  it('closes for a link to the address already open, as the nav list does', async () => {
    renderSidebarShell()
    fireEvent.click(within(await openDrawer()).getByRole('link', { name: 'All requests' }))
    await waitFor(() => expect(drawerState()).toHaveTextContent('closed'))
  })

  it('stays open for a dialog a row opens, and for a page tidying its own address', async () => {
    renderSidebarShell()
    const drawer = await openDrawer()
    fireEvent.click(within(drawer).getByRole('button', { name: 'Edit profile' }))
    expect(within(drawer).getByText('Profile form')).toBeInTheDocument()

    fireEvent.click(screen.getByText('Data arrives'))
    expect(screen.getByLabelText('address')).toHaveTextContent('/requests?tab=open')
    expect(drawerState()).toHaveTextContent('open')
    expect(within(drawer).getByText('Profile form')).toBeInTheDocument()
  })

  it('opens a menu above its row when it asks for the side, where a phone has no room', async () => {
    renderSidebarShell()
    fireEvent.click(within(await openDrawer()).getByRole('button', { name: 'Notifications' }))
    const panel = await screen.findByText("You're all caught up.")
    await waitFor(() => expect(panel).toHaveAttribute('data-side', 'top'))
  })

  it('offers the drawer for them alone, in an app with no nav items', async () => {
    renderSidebarShell({ navItems: [] })
    expect(within(await openDrawer()).getByRole('button', { name: /Ada Lovelace/ })).toBeInTheDocument()
  })

  it('leaves them in the bottom bar of a ribbon shell', async () => {
    renderShell()
    const drawer = await screen.findByRole('dialog', { name: 'Navigation' })
    expect(within(drawer).getByText('Alpha')).toBeInTheDocument()
    expect(within(drawer).queryByRole('button', { name: 'Account' })).not.toBeInTheDocument()
  })
})
