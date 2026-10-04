import { render, screen, waitFor } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { rehearsalTitle } from '../../lib/rehearsal-build'
import { RehearsalMarker } from './RehearsalMarker'

describe('RehearsalMarker', () => {
  afterEach(() => {
    vi.unstubAllEnvs()
    document.title = ''
  })

  it('renders nothing, and leaves the title alone, on any build not published to Rehearsal', () => {
    document.title = 'Acme'
    const { container } = render(<RehearsalMarker />)
    expect(container).toBeEmptyDOMElement()
    expect(document.title).toBe('Acme')
  })

  it('marks a Rehearsal build and prefixes the title, including one the app sets later', async () => {
    vi.stubEnv('VITE_SERVER', 'rehearsal')
    document.title = 'Acme'
    render(<RehearsalMarker />)
    expect(screen.getByText('Rehearsal')).toBeInTheDocument()
    expect(document.title).toBe('Rehearsal · Acme')

    document.title = 'Orders'
    await waitFor(() => expect(document.title).toBe('Rehearsal · Orders'))
  })

  it('prefixes a title once', () => {
    expect(rehearsalTitle(rehearsalTitle('Acme'))).toBe('Rehearsal · Acme')
  })
})
