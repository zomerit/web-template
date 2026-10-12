import { beforeEach, describe, expect, it } from 'vitest'
import { dismissToast, toast, useToastStore } from './use-toast'

const toasts = () => useToastStore.getState().toasts

beforeEach(() => useToastStore.setState({ toasts: [] }))

describe('toast()', () => {
  it('maps the legacy fields', () => {
    toast({ title: 'Saved', description: 'All good', variant: 'success' })
    toast({ title: 'Hi' })
    expect(toasts()[0]).toMatchObject({ type: 'success', title: 'Saved', message: 'All good' })
    expect(toasts()[1]).toMatchObject({ type: 'info', title: 'Hi' })
  })

  it('replaces a toast with the same id and restarts its timer', () => {
    toast({ id: 'copy', type: 'info', title: 'Copied' })
    toast({ id: 'copy', type: 'info', title: 'Copied again' })
    expect(toasts()).toHaveLength(1)
    expect(toasts()[0]).toMatchObject({ title: 'Copied again', generation: 1 })
  })

  it('picks a duration from the type, and from actions', () => {
    const action = { label: 'Undo', handler: () => {} }
    toast({ type: 'info', title: 'a' })
    toast({ type: 'warning', title: 'b' })
    toast({ type: 'error', title: 'c' })
    toast({ type: 'info', title: 'd', actions: [action] })
    toast({ type: 'info', title: 'e', actions: [action], duration: 1000 })
    expect(toasts().map((t) => t.duration)).toEqual([4000, 8000, Infinity, 8000, 1000])
  })

  it('returns the id, and dismissToast removes it', () => {
    const id = toast({ type: 'info', title: 'x' })
    expect(toasts().map((t) => t.id)).toEqual([id])
    dismissToast(id)
    expect(toasts()).toEqual([])
  })
})
