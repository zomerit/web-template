import { act, render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { toast, useToastStore } from '../../lib/use-toast'
import { ToastProvider, ToastViewport } from './Toast'
import { Toaster } from './Toaster'

function setup() {
  render(
    <ToastProvider>
      <Toaster />
      <ToastViewport />
    </ToastProvider>
  )
}

beforeEach(() => useToastStore.setState({ toasts: [] }))

describe('Toaster', () => {
  it('draws actions as buttons that call their handlers', async () => {
    const handler = vi.fn()
    setup()
    act(() => {
      toast({ type: 'info', title: 'Deleted', actions: [{ label: 'Undo', handler }] })
    })
    await userEvent.click(await screen.findByRole('button', { name: 'Undo' }))
    expect(handler).toHaveBeenCalledOnce()
  })

  it('leaves up to three unstacked and tucks older ones', () => {
    setup()
    act(() => {
      for (const n of [1, 2, 3, 4, 5]) toast({ type: 'info', title: `toast ${n}`, duration: Infinity })
    })
    const items = Array.from(document.querySelectorAll('[data-state="open"]'))
    expect(items.filter((el) => el.hasAttribute('data-stacked'))).toHaveLength(2)
    expect(items.filter((el) => !el.hasAttribute('data-stacked'))).toHaveLength(3)
  })
})
