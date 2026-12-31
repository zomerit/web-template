import { StrictMode, useEffect, useState } from 'react'
import { act, fireEvent, render, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter, Route, Routes, useLocation, useNavigate } from 'react-router-dom'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { memoryTourProgress, type TourProgress } from '@internal/lib'
import { Layout } from '../layout/Layout'
import { shellNotifications } from '../layout/notifications/shell-notifications'
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from '../ui/DropdownMenu'
import { TourHost, type TourHostProps } from './TourHost'
import { resetTourRegistry, startTour } from './tour-registry'
import type { Tour } from './tour-types'

// jsdom lays nothing out; give every element a box so anchors count as shown.
const originalRect = Element.prototype.getBoundingClientRect
const originalMatchMedia = window.matchMedia
/** A desktop with a mouse: regular width, fine pointer. */
function desktop() {
  window.matchMedia = (query: string) =>
    ({
      matches: /min-width|pointer: fine|hover: hover/.test(query),
      media: query,
      onchange: null,
      addListener: () => {},
      removeListener: () => {},
      addEventListener: () => {},
      removeEventListener: () => {},
      dispatchEvent: () => false,
    }) as unknown as MediaQueryList
}
beforeEach(() => {
  desktop()
  Element.prototype.getBoundingClientRect = function () {
    return { top: 10, left: 10, width: 40, height: 20, right: 50, bottom: 30, x: 10, y: 10 } as DOMRect
  }
  sessionStorage.clear()
  sessionStorage.setItem('tour:speed', 'instant')
  localStorage.clear()
  resetTourRegistry()
})
afterEach(() => {
  Element.prototype.getBoundingClientRect = originalRect
  window.matchMedia = originalMatchMedia
})

const twoSteps: Tour = {
  id: 'nav-tour',
  title: 'Find your way',
  trigger: 'link',
  desktop: [
    { id: 'tasks', title: 'Tasks live here', target: 'nav:/tasks', after: { navigate: '/tasks' } },
    { id: 'new', title: 'Make one', target: 'page-action:new' },
  ],
  mobile: false,
}

const firstRun: Tour = { ...twoSteps, id: 'welcome', title: 'Welcome', trigger: { firstRun: { since: '2026-01-01' } } }
const offered: Tour = {
  ...twoSteps,
  id: 'new-thing',
  title: 'A new thing',
  description: 'It does things.',
  trigger: { announce: { from: '2026-01-01', until: '2099-01-01' } },
}

const seen = { path: '', goTo: (to: string) => void to }
function Where() {
  const location = useLocation()
  const navigate = useNavigate()
  useEffect(() => {
    seen.path = location.pathname + location.search
    seen.goTo = (to) => navigate(to)
  })
  return null
}

function App({ initial = '/', ...props }: Partial<TourHostProps> & { initial?: string }) {
  return (
    <MemoryRouter initialEntries={[initial]}>
      <a data-tour="nav:/tasks" href="/tasks">
        Tasks
      </a>
      <Routes>
        <Route path="/tasks" element={<button data-tour="page-action:new">New task</button>} />
        <Route path="*" element={<p>Home</p>} />
      </Routes>
      <Where />
      <TourHost tours={[twoSteps, firstRun, offered]} progress={memoryTourProgress()} {...props} />
    </MemoryRouter>
  )
}

const card = (name: string | RegExp) => screen.findByRole('dialog', { name })

describe('TourHost — starting', () => {
  it('a ?tour= link opens the intro and the parameter is removed', async () => {
    render(<App initial="/?tour=nav-tour&tab=x" />)
    expect(await card('Find your way')).toBeInTheDocument()
    await waitFor(() => expect(seen.path).toBe('/?tab=x'))
  })

  it('an unknown id goes to onUnknownTour', async () => {
    const onUnknownTour = vi.fn()
    render(<App initial="/?tour=elsewhere" onUnknownTour={onUnknownTour} />)
    await waitFor(() => expect(onUnknownTour).toHaveBeenCalledWith('elsewhere'))
    expect(screen.queryByRole('dialog')).toBeNull()
  })

  it('startTour() plays a tour from anywhere', async () => {
    render(<App />)
    act(() => startTour('nav-tour'))
    expect(await card('Find your way')).toBeInTheDocument()
  })

  // An app that loads its tours lazily shows its buttons before the host has mounted. StrictMode (every
  // app, in development) runs the mount effects twice, so the host hears its first route twice.
  it.each([
    ['plain', undefined],
    ['StrictMode', StrictMode],
  ])('startTour() before the host has mounted opens the tour once it has (%s)', async (_mode, wrapper) => {
    startTour('nav-tour')
    render(<App />, { wrapper })
    expect(await card('Find your way')).toBeInTheDocument()
  })
})

describe('TourHost — a run', () => {
  it('Start walks the steps: the pretend click navigates, Done shows the close, progress is saved', async () => {
    const progress = memoryTourProgress()
    render(<App initial="/?tour=nav-tour" progress={progress} replayHint="Replay from Get help." />)
    await userEvent.click(await screen.findByRole('button', { name: 'Start' }))
    expect(await card('Tasks live here')).toBeInTheDocument()
    await waitFor(() => expect(seen.path).toBe('/tasks'))
    await userEvent.click(screen.getByRole('button', { name: 'Next' }))
    expect(await card('Make one')).toBeInTheDocument()
    await userEvent.click(screen.getByRole('button', { name: 'Done' }))
    expect(await screen.findByText('Replay from Get help.')).toBeInTheDocument()
    await userEvent.click(screen.getByRole('button', { name: 'Close' }))
    await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull())
    expect(progress.entries()).toEqual([
      expect.objectContaining({ tourId: 'nav-tour', status: 'completed', step: 'new' }),
    ])
  })

  it('a missing target shows the development notice', async () => {
    const broken: Tour = { ...twoSteps, id: 'broken', desktop: [{ id: 'gone', title: 'Gone', target: 'nowhere' }] }
    render(<App initial="/?tour=broken" tours={[broken]} />)
    await userEvent.click(await screen.findByRole('button', { name: 'Start' }))
    expect(await screen.findByText(/Target not found: nowhere/, {}, { timeout: 6000 })).toBeInTheDocument()
  }, 10_000)

  it('an optional step whose target is missing shows its text with no notice', async () => {
    const tour: Tour = {
      ...twoSteps,
      id: 'maybe',
      desktop: [{ id: 'gone', title: 'Maybe here', body: 'It appears later.', target: 'nowhere', optional: true }],
    }
    render(<App initial="/?tour=maybe" tours={[tour]} />)
    await userEvent.click(await screen.findByRole('button', { name: 'Start' }))
    const step = await card('Maybe here')
    await waitFor(() => expect(step).toHaveAttribute('aria-busy', 'false'), { timeout: 6000 })
    expect(within(step).getByText('It appears later.')).toBeInTheDocument()
    expect(screen.queryByText(/Step skipped|Target not found/)).toBeNull()
  }, 10_000)

  it('keys: Escape on the intro declines, ArrowRight and ArrowLeft move', async () => {
    const progress = memoryTourProgress()
    const { unmount } = render(<App initial="/?tour=nav-tour" progress={progress} />)
    await card('Find your way')
    await userEvent.keyboard('{Escape}')
    await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull())
    expect(progress.entries()[0]).toMatchObject({ status: 'declined' })
    unmount()

    render(<App initial="/?tour=nav-tour" />)
    await userEvent.click(await screen.findByRole('button', { name: 'Start' }))
    await card('Tasks live here')
    await userEvent.keyboard('{ArrowRight}')
    expect(await card('Make one')).toBeInTheDocument()
    await userEvent.keyboard('{ArrowLeft}')
    expect(await card('Tasks live here')).toBeInTheDocument()
  })

  it('a route change the tour did not make ends it as skipped', async () => {
    const progress = memoryTourProgress()
    render(<App initial="/?tour=nav-tour" progress={progress} />)
    await userEvent.click(await screen.findByRole('button', { name: 'Start' }))
    await card('Tasks live here')
    await new Promise((r) => setTimeout(r, 1600))
    act(() => seen.goTo('/elsewhere'))
    await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull())
    expect(progress.entries()[0]).toMatchObject({ status: 'skipped' })
  }, 10_000)

  it('restores focus where it was when the tour ends', async () => {
    render(
      <MemoryRouter>
        <button>Help</button>
        <TourHost tours={[twoSteps]} progress={memoryTourProgress()} />
      </MemoryRouter>
    )
    const help = screen.getByRole('button', { name: 'Help' })
    help.focus()
    act(() => startTour('nav-tour'))
    await userEvent.click(await screen.findByRole('button', { name: 'Not now' }))
    await waitFor(() => expect(help).toHaveFocus())
  })
})

describe('TourHost — the layer keeps an opened menu open (RFC 0126 §7.6)', () => {
  it('a real click opens a kit menu; Next leaves it open and points inside it', async () => {
    const menuTour: Tour = {
      id: 'menu-tour',
      title: 'Menu tour',
      trigger: 'link',
      desktop: [
        { id: 'open', title: 'Open the menu', target: 'more', after: 'click' },
        { id: 'item', title: 'Export is here', target: 'export' },
      ],
      mobile: false,
    }
    render(
      <MemoryRouter initialEntries={['/?tour=menu-tour']}>
        <DropdownMenu>
          <DropdownMenuTrigger data-tour="more">More</DropdownMenuTrigger>
          <DropdownMenuContent>
            <DropdownMenuItem data-tour="export">Export</DropdownMenuItem>
          </DropdownMenuContent>
        </DropdownMenu>
        <TourHost tours={[menuTour]} progress={memoryTourProgress()} />
      </MemoryRouter>
    )
    await userEvent.click(await screen.findByRole('button', { name: 'Start' }))
    expect(await screen.findByRole('menuitem', { name: 'Export', hidden: true })).toBeInTheDocument()
    await userEvent.click(await screen.findByRole('button', { name: 'Next', hidden: true }))
    expect(await card('Export is here')).toBeInTheDocument()
    expect(screen.getByRole('menuitem', { name: 'Export', hidden: true })).toBeInTheDocument()
  })
})

describe('TourHost — automatic starts', () => {
  const record = (tourId: string): TourProgress => ({
    tourId,
    version: 1,
    status: 'completed',
    step: null,
    variant: 'desktop',
    updatedAt: '2026-01-02',
  })

  it('a first run plays by itself on an idle screen, once per session', async () => {
    const { unmount } = render(<App userSince="2026-02-01" />)
    // It waits for 1.5 s of stillness first.
    expect(await screen.findByRole('dialog', { name: 'Welcome' }, { timeout: 4000 })).toBeInTheDocument()
    await userEvent.click(screen.getByRole('button', { name: 'Not now' }))
    unmount()
    render(<App userSince="2026-02-01" />)
    await new Promise((r) => setTimeout(r, 2200))
    expect(screen.queryByRole('dialog')).toBeNull()
  }, 10_000)

  it('paused and ?tour=none hold automatic starts, but not links', async () => {
    const { unmount } = render(<App userSince="2026-02-01" paused />)
    await new Promise((r) => setTimeout(r, 2200))
    expect(screen.queryByRole('dialog')).toBeNull()
    unmount()
    render(<App initial="/?tour=none" userSince="2026-02-01" />)
    await new Promise((r) => setTimeout(r, 2200))
    expect(screen.queryByRole('dialog')).toBeNull()
    act(() => startTour('nav-tour'))
    expect(await card('Find your way')).toBeInTheDocument()
  }, 10_000)

  it('an offer appears in the shell notification area; closing it records declined', async () => {
    const progress = memoryTourProgress([record('welcome')])
    render(<App userSince="2025-06-01" progress={progress} />)
    await waitFor(
      () => {
        const items = [...shellNotifications.getSnapshot().entries.values()].map((e) => e.item)
        expect(items).toContainEqual(expect.objectContaining({ id: 'tour-offer:new-thing', title: 'New: A new thing' }))
      },
      { timeout: 4000 }
    )
    const offerItem = [...shellNotifications.getSnapshot().entries.values()].find(
      (e) => e.item.id === 'tour-offer:new-thing'
    )!.item
    act(() => offerItem.onClose?.())
    await waitFor(() =>
      expect(progress.entries()).toContainEqual(expect.objectContaining({ tourId: 'new-thing', status: 'declined' }))
    )
  }, 10_000)
})

describe('TourHost — startTour(id, { once: true })', () => {
  it('plays an unseen tour; once declined, it never plays again that way, but a plain start still does', async () => {
    const progress = memoryTourProgress()
    render(<App progress={progress} />)
    act(() => startTour('nav-tour', { once: true }))
    await userEvent.click(within(await card('Find your way')).getByRole('button', { name: 'Not now' }))
    await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull())
    expect(progress.entries()).toContainEqual(expect.objectContaining({ tourId: 'nav-tour', status: 'declined' }))

    act(() => startTour('nav-tour', { once: true }))
    await new Promise((r) => setTimeout(r, 50))
    expect(screen.queryByRole('dialog')).toBeNull()

    act(() => startTour('nav-tour'))
    expect(await card('Find your way')).toBeInTheDocument()
  })

  it('waits for progress to load before deciding', async () => {
    const saved = memoryTourProgress([
      { tourId: 'nav-tour', version: 1, status: 'completed', step: null, variant: 'desktop', updatedAt: '2026-01-02' },
    ])
    let release = () => {}
    const slow = {
      ...saved,
      load: () => new Promise<TourProgress[]>((r) => (release = () => void saved.load().then(r))),
    }
    render(<App progress={slow} />)
    act(() => startTour('nav-tour', { once: true }))
    await act(async () => release())
    await new Promise((r) => setTimeout(r, 50))
    expect(screen.queryByRole('dialog')).toBeNull()
  })

  it('holds under ?tour=none', async () => {
    render(<App initial="/?tour=none" />)
    await waitFor(() => expect(seen.path).toBe('/'))
    act(() => startTour('nav-tour', { once: true }))
    await new Promise((r) => setTimeout(r, 50))
    expect(screen.queryByRole('dialog')).toBeNull()
  })
})

describe('TourHost — more than one host', () => {
  it('startTour goes to the host that has the tour; an unknown id to the first host', async () => {
    const onUnknownTour = vi.fn()
    const other: Tour = { ...twoSteps, id: 'other', title: 'Other tour' }
    render(
      <MemoryRouter>
        <TourHost tours={[twoSteps]} progress={memoryTourProgress()} onUnknownTour={onUnknownTour} />
        <TourHost tours={[other]} progress={memoryTourProgress()} />
      </MemoryRouter>
    )
    act(() => startTour('nav-tour'))
    expect(await card('Find your way')).toBeInTheDocument()
    expect(onUnknownTour).not.toHaveBeenCalled()
    await userEvent.click(screen.getByRole('button', { name: 'Not now' }))
    await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull())

    act(() => startTour('other'))
    expect(await card('Other tour')).toBeInTheDocument()
    await userEvent.click(screen.getByRole('button', { name: 'Not now' }))

    act(() => startTour('nobody-has-it'))
    expect(onUnknownTour).toHaveBeenCalledWith('nobody-has-it')
  })
})

describe('TourHost — leaving a menu the tour opened', () => {
  it('a step whose target is outside the open menu closes the menu first, and finds its target', async () => {
    const menuThenOutside: Tour = {
      id: 'menu-out',
      title: 'Menu then out',
      trigger: 'link',
      desktop: [
        { id: 'open', title: 'Open the menu', target: 'more', after: 'click' },
        { id: 'inside', title: 'Inside the menu', target: 'export' },
        { id: 'outside', title: 'Back on the page', target: 'elsewhere' },
      ],
      mobile: false,
    }
    render(
      <MemoryRouter initialEntries={['/?tour=menu-out']}>
        <DropdownMenu>
          <DropdownMenuTrigger data-tour="more">More</DropdownMenuTrigger>
          <DropdownMenuContent>
            <DropdownMenuItem data-tour="export">Export</DropdownMenuItem>
          </DropdownMenuContent>
        </DropdownMenu>
        <button data-tour="elsewhere">Elsewhere</button>
        <TourHost tours={[menuThenOutside]} progress={memoryTourProgress()} />
      </MemoryRouter>
    )
    await userEvent.click(await screen.findByRole('button', { name: 'Start' }))
    await userEvent.click(await screen.findByRole('button', { name: 'Next', hidden: true }))
    expect(await card('Inside the menu')).toBeInTheDocument()
    await userEvent.click(screen.getByRole('button', { name: 'Next', hidden: true }))
    expect(await card('Back on the page')).toBeInTheDocument()
    await waitFor(() => expect(screen.queryByRole('menuitem', { name: 'Export', hidden: true })).toBeNull())
    expect(screen.queryByText(/Target not found/)).toBeNull()
  })
})

// On a phone a sidebar app's account menu, and the "Take the tour" in it, is in the menu drawer: the
// tour starts with that drawer open over the page.
describe('TourHost — started from the phone menu drawer', () => {
  beforeEach(() => {
    window.matchMedia = originalMatchMedia
  })

  function LateRow() {
    const [loaded, setLoaded] = useState(false)
    useEffect(() => {
      const timer = setTimeout(() => setLoaded(true), 50)
      return () => clearTimeout(timer)
    }, [])
    return loaded ? <span data-tour="late-row">Late row</span> : null
  }

  async function startFromDrawer(target: string) {
    const tour: Tour = {
      id: 'from-drawer',
      title: 'From the drawer',
      trigger: 'link',
      desktop: [],
      mobile: [{ id: 'only', title: 'The only step', target }],
    }
    render(
      <MemoryRouter>
        <Layout
          navMode="sidebar"
          navItems={[]}
          userSlot={
            <>
              <button onClick={() => startTour('from-drawer')}>Take the tour</button>
              <LateRow />
            </>
          }
        >
          <button data-tour="new-project">New project</button>
        </Layout>
        <TourHost tours={[tour]} progress={memoryTourProgress()} />
      </MemoryRouter>
    )
    fireEvent.click(screen.getByRole('button', { name: 'Open navigation' }))
    const drawer = await screen.findByRole('dialog', { name: 'Navigation' })
    fireEvent.click(within(drawer).getByRole('button', { name: 'Take the tour' }))
    await userEvent.click(await screen.findByRole('button', { name: 'Start', hidden: true }))
    return drawer
  }

  it('closes the drawer when the step is about the page behind it', async () => {
    const drawer = await startFromDrawer('new-project')
    await waitFor(() => expect(drawer).toHaveAttribute('data-state', 'closed'))
    // jsdom runs no animations: end the drawer's slide by hand.
    act(() => void drawer.dispatchEvent(Object.assign(new Event('animationend'), { animationName: 'slideToLeft' })))

    expect(await screen.findByRole('button', { name: 'Done' })).toBeInTheDocument()
    expect(screen.queryByText(/Target not found/)).toBeNull()
  })

  it('leaves the drawer open for a target still loading inside it', async () => {
    const drawer = await startFromDrawer('late-row')
    expect(await within(drawer).findByText('Late row')).toBeInTheDocument()
    expect(await screen.findByRole('button', { name: 'Done', hidden: true })).toBeInTheDocument()
    expect(drawer).toHaveAttribute('data-state', 'open')
    expect(screen.queryByText(/Target not found/)).toBeNull()
  })
})
