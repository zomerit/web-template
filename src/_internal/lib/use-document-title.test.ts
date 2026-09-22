import { renderHook } from '@testing-library/react'
import { beforeEach, describe, expect, it } from 'vitest'
import { useDocumentTitle } from './use-document-title'

describe('useDocumentTitle', () => {
  beforeEach(() => {
    document.title = ':: Acme'
  })

  it('puts the page in front of the app title and takes it off again', () => {
    const { unmount } = renderHook(() => useDocumentTitle('Tasks'))
    expect(document.title).toBe('Tasks · :: Acme')
    unmount()
    expect(document.title).toBe(':: Acme')
  })

  it('follows a title change without stacking prefixes', () => {
    const { rerender } = renderHook(({ title }) => useDocumentTitle(title), { initialProps: { title: 'Tasks' } })
    rerender({ title: 'Plan' })
    expect(document.title).toBe('Plan · :: Acme')
  })

  it('keeps an app title set while the page is open, instead of restoring a stale one', () => {
    const { unmount } = renderHook(() => useDocumentTitle('Tasks'))
    document.title = ':: Renamed'
    unmount()
    expect(document.title).toBe(':: Renamed')
  })
})
