import { render, screen } from '@testing-library/react'
import { describe, expect, it, vi } from 'vitest'
import { clearChunkReloadFlag, isChunkLoadError, reloadOnceForChunkError } from './chunk-reload'
import { lazyPage } from './lazy-page'

function memoryStorage() {
  const data = new Map<string, string>()
  return {
    getItem: (key: string) => data.get(key) ?? null,
    setItem: (key: string, value: string) => void data.set(key, value),
    removeItem: (key: string) => void data.delete(key),
  }
}

const STALE = new TypeError('Failed to fetch dynamically imported module: https://app/assets/Invoices-abc.js')

describe('isChunkLoadError', () => {
  it('knows each browser’s wording', () => {
    expect(isChunkLoadError(STALE)).toBe(true)
    expect(isChunkLoadError(new TypeError('error loading dynamically imported module'))).toBe(true)
    expect(isChunkLoadError(new TypeError('Importing a module script failed.'))).toBe(true)
  })

  it('leaves other errors alone', () => {
    expect(isChunkLoadError(new Error('Cannot read properties of undefined'))).toBe(false)
    expect(isChunkLoadError('nope')).toBe(false)
  })
})

describe('reloadOnceForChunkError', () => {
  it('reloads once, then lets the error through', () => {
    const storage = memoryStorage()
    const reload = vi.fn()
    expect(reloadOnceForChunkError(STALE, { storage, reload })).toBe(true)
    expect(reloadOnceForChunkError(STALE, { storage, reload })).toBe(false)
    expect(reload).toHaveBeenCalledTimes(1)
  })

  it('reloads again after a page loaded and cleared the flag', () => {
    const storage = memoryStorage()
    const reload = vi.fn()
    reloadOnceForChunkError(STALE, { storage, reload })
    clearChunkReloadFlag(storage)
    expect(reloadOnceForChunkError(STALE, { storage, reload })).toBe(true)
    expect(reload).toHaveBeenCalledTimes(2)
  })

  it('never reloads for a bug in the page', () => {
    const reload = vi.fn()
    expect(reloadOnceForChunkError(new Error('boom'), { storage: memoryStorage(), reload })).toBe(false)
    expect(reload).not.toHaveBeenCalled()
  })

  it('never reloads without storage, since nothing would stop a loop', () => {
    const reload = vi.fn()
    expect(reloadOnceForChunkError(STALE, { storage: null, reload })).toBe(false)
    const throwing = {
      getItem: () => {
        throw new Error('blocked')
      },
      setItem: () => {},
    }
    expect(reloadOnceForChunkError(STALE, { storage: throwing, reload })).toBe(false)
    expect(reload).not.toHaveBeenCalled()
  })
})

describe('lazyPage', () => {
  it('shows the skeleton, then the named export', async () => {
    const Invoices = ({ heading }: { heading: string }) => <h1>{heading}</h1>
    const InvoicesPage = lazyPage(() => Promise.resolve({ InvoicesPage: Invoices }), 'InvoicesPage')
    render(<InvoicesPage heading="Invoices" />)
    expect(screen.getByRole('status')).toBeTruthy()
    expect(await screen.findByRole('heading', { name: 'Invoices' })).toBeTruthy()
  })
})
