import { act, render } from '@testing-library/react'
import { useState } from 'react'
import { describe, expect, it, vi } from 'vitest'
import { CommandProvider, useAllCommands, useCommands } from './CommandProvider'
import type { Command } from './types'

describe('useCommands', () => {
  // The registration only follows what the palette shows; the action must still see current state.
  it('runs the latest action even when the visible command did not change', () => {
    const seen = vi.fn()
    let bump: () => void = () => {}
    let registered: Command[] = []

    function Feature() {
      const [count, setCount] = useState(0)
      bump = () => setCount((c) => c + 1)
      useCommands([{ id: 'tasks.log', label: 'Log count', action: () => seen(count) }])
      return null
    }
    function Probe() {
      registered = useAllCommands()
      return null
    }

    render(
      <CommandProvider>
        <Feature />
        <Probe />
      </CommandProvider>
    )
    act(() => bump())
    act(() => bump())

    registered.find((c) => c.id === 'tasks.log')!.action()
    expect(seen).toHaveBeenCalledWith(2)
  })
})
