import { act, fireEvent, render, screen } from '@testing-library/react'
import type { ComponentType, ReactNode } from 'react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import {
  ContextMenu,
  ContextMenuContent,
  ContextMenuItem,
  ContextMenuSub,
  ContextMenuSubContent,
  ContextMenuSubTrigger,
  ContextMenuTrigger,
} from './ContextMenu'
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSub,
  DropdownMenuSubContent,
  DropdownMenuSubTrigger,
  DropdownMenuTrigger,
} from './DropdownMenu'
import { Popover, PopoverContent, PopoverTrigger } from './Popover'
import { useSafeAreaPadding } from './safe-area-padding'
import { Select, SelectContent, SelectItem, SelectTrigger } from './select/SelectPrimitive'
import { SelectSingle } from './select/SelectSingle'
import { Tooltip, TooltipProvider } from './Tooltip'

// What the kit gives Radix's floating panels, whichever package they come from.
const radix = vi.hoisted(() => {
  const given = { padding: undefined as unknown }
  type Panel = ComponentType<{ collisionPadding?: unknown }>
  function recording<M extends object>(actual: M): M {
    const panels = actual as unknown as { Content: Panel; SubContent?: Panel }
    const record =
      (Actual: Panel): Panel =>
      (props) => {
        given.padding = props.collisionPadding
        return <Actual {...props} />
      }
    return {
      ...actual,
      Content: record(panels.Content),
      ...(panels.SubContent && { SubContent: record(panels.SubContent) }),
    }
  }
  return { given, recording }
})
vi.mock('@radix-ui/react-dropdown-menu', async (original) => radix.recording(await original<object>()))
vi.mock('@radix-ui/react-popover', async (original) => radix.recording(await original<object>()))
vi.mock('@radix-ui/react-context-menu', async (original) => radix.recording(await original<object>()))
vi.mock('@radix-ui/react-select', async (original) => radix.recording(await original<object>()))
vi.mock('@radix-ui/react-tooltip', async (original) => radix.recording(await original<object>()))

const PORTRAIT = { top: 62, right: 0, bottom: 34, left: 0 }
const ON_ITS_SIDE = { top: 0, right: 62, bottom: 21, left: 62 }
const NONE = { top: 0, right: 0, bottom: 0, left: 0 }

const originalGetComputedStyle = window.getComputedStyle
const OriginalResizeObserver = globalThis.ResizeObserver
let device = NONE
let resized: (() => void)[] = []

const probes = () => document.querySelectorAll('[data-safe-area-probe]')

function rotateTo(insets: typeof NONE) {
  device = insets
  act(() => resized.forEach((callback) => callback()))
}

// jsdom knows no `env()`: the device's insets are given as the probe's computed padding.
beforeEach(() => {
  resized = []
  radix.given.padding = undefined
  window.getComputedStyle = ((el: Element, pseudo?: string | null) =>
    el.hasAttribute('data-safe-area-probe')
      ? {
          paddingTop: `${device.top}px`,
          paddingRight: `${device.right}px`,
          paddingBottom: `${device.bottom}px`,
          paddingLeft: `${device.left}px`,
        }
      : originalGetComputedStyle(el, pseudo)) as typeof window.getComputedStyle
  globalThis.ResizeObserver = class {
    callback: () => void
    constructor(callback: () => void) {
      this.callback = callback
    }
    observe(el: Element) {
      if (el.hasAttribute('data-safe-area-probe')) resized.push(this.callback)
    }
    unobserve() {}
    disconnect() {}
  } as unknown as typeof ResizeObserver
})

afterEach(() => {
  window.getComputedStyle = originalGetComputedStyle
  globalThis.ResizeObserver = OriginalResizeObserver
})

type Padding = Parameters<typeof useSafeAreaPadding>[0]

function Shown({ padding }: { padding: Padding }) {
  return <output>{JSON.stringify(useSafeAreaPadding(padding))}</output>
}
const shown = () => JSON.parse(screen.getByRole('status').textContent!)

describe('useSafeAreaPadding', () => {
  it('is the padding itself where nothing lies over the page', () => {
    device = NONE
    render(<Shown padding={8} />)
    expect(shown()).toEqual({ top: 8, right: 8, bottom: 8, left: 8 })
  })

  it('adds the insets, for a number and for one per side', () => {
    device = PORTRAIT
    const { rerender } = render(<Shown padding={8} />)
    expect(shown()).toEqual({ top: 70, right: 8, bottom: 42, left: 8 })

    rerender(<Shown padding={{ top: 20, left: 4 }} />)
    expect(shown()).toEqual({ top: 82, right: 0, bottom: 34, left: 4 })
  })

  it('follows the phone when it is turned', () => {
    device = PORTRAIT
    render(<Shown padding={8} />)
    rotateTo(ON_ITS_SIDE)
    expect(shown()).toEqual({ top: 8, right: 70, bottom: 29, left: 70 })
  })

  it('shares one probe, gone with the last panel', () => {
    const first = render(<Shown padding={8} />)
    const second = render(<Shown padding={8} />)
    expect(probes()).toHaveLength(1)
    first.unmount()
    expect(probes()).toHaveLength(1)
    second.unmount()
    expect(probes()).toHaveLength(0)
  })
})

describe('the panels that float', () => {
  const eight = { top: 70, right: 8, bottom: 42, left: 8 }
  const ten = { top: 72, right: 10, bottom: 44, left: 10 }
  const sixteen = { top: 78, right: 16, bottom: 50, left: 16 }

  const dropdown = (collisionPadding?: Padding) => (
    <DropdownMenu open>
      <DropdownMenuTrigger>Open</DropdownMenuTrigger>
      <DropdownMenuContent collisionPadding={collisionPadding}>
        <DropdownMenuItem>Item</DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  )
  const popover = (collisionPadding?: Padding) => (
    <Popover open>
      <PopoverTrigger>Open</PopoverTrigger>
      <PopoverContent collisionPadding={collisionPadding}>Text</PopoverContent>
    </Popover>
  )
  const contextMenu = (collisionPadding?: Padding) => (
    <ContextMenu>
      <ContextMenuTrigger>Open</ContextMenuTrigger>
      <ContextMenuContent collisionPadding={collisionPadding}>
        <ContextMenuItem>Item</ContextMenuItem>
      </ContextMenuContent>
    </ContextMenu>
  )
  const select = (collisionPadding?: Padding) => (
    <Select open>
      <SelectTrigger />
      <SelectContent collisionPadding={collisionPadding}>
        <SelectItem value="a">A</SelectItem>
      </SelectContent>
    </Select>
  )
  const selectSingle = () => <SelectSingle aria-label="Letter" items={[{ value: 'a', label: 'A' }]} />
  const tooltip = () => (
    <TooltipProvider delayDuration={0}>
      <Tooltip content="Help">
        <button>Open</button>
      </Tooltip>
    </TooltipProvider>
  )

  beforeEach(() => {
    device = PORTRAIT
  })

  it('a submenu beside its menu keeps it too', () => {
    // The test setup's `matchMedia` matches nothing, a phone, where submenus open in place.
    const matchMedia = vi
      .spyOn(window, 'matchMedia')
      .mockImplementation(
        () =>
          ({ matches: true, addEventListener: () => {}, removeEventListener: () => {} }) as unknown as MediaQueryList
      )
    const { unmount } = render(
      <DropdownMenu open>
        <DropdownMenuTrigger>Open</DropdownMenuTrigger>
        <DropdownMenuContent collisionPadding={16}>
          <DropdownMenuSub open>
            <DropdownMenuSubTrigger>More</DropdownMenuSubTrigger>
            <DropdownMenuSubContent>Choices</DropdownMenuSubContent>
          </DropdownMenuSub>
        </DropdownMenuContent>
      </DropdownMenu>
    )
    expect(radix.given.padding).toEqual(eight)
    unmount()

    render(
      <ContextMenu>
        <ContextMenuTrigger>Open</ContextMenuTrigger>
        <ContextMenuContent collisionPadding={16}>
          <ContextMenuSub open>
            <ContextMenuSubTrigger>More</ContextMenuSubTrigger>
            <ContextMenuSubContent>Choices</ContextMenuSubContent>
          </ContextMenuSub>
        </ContextMenuContent>
      </ContextMenu>
    )
    fireEvent.contextMenu(screen.getByText('Open'))
    expect(screen.getByText('Choices')).toBeInTheDocument()
    expect(radix.given.padding).toEqual(eight)
    matchMedia.mockRestore()
  })

  it.each<[string, () => ReactNode, (() => void) | undefined, object]>([
    ['DropdownMenu', dropdown, undefined, eight],
    ['DropdownMenu, its own padding', () => dropdown(16), undefined, sixteen],
    ['Popover', popover, undefined, eight],
    ['Popover, its own padding', () => popover(16), undefined, sixteen],
    ['ContextMenu', contextMenu, () => fireEvent.contextMenu(screen.getByText('Open')), eight],
    [
      'ContextMenu, its own padding',
      () => contextMenu(16),
      () => fireEvent.contextMenu(screen.getByText('Open')),
      sixteen,
    ],
    ['Select', select, undefined, ten],
    ['Select, its own padding', () => select(16), undefined, sixteen],
    ['SelectSingle', selectSingle, () => fireEvent.keyDown(screen.getByRole('combobox'), { key: 'Enter' }), ten],
    ['Tooltip', tooltip, () => fireEvent.focus(screen.getByText('Open')), PORTRAIT],
  ])('%s keeps its gap from the safe area', (_, panel, open, padding) => {
    render(panel())
    open?.()
    expect(radix.given.padding).toEqual(padding)
  })
})
