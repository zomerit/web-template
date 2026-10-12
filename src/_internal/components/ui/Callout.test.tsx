import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it, vi } from 'vitest'
import { Callout } from './Callout'

describe('Callout', () => {
  it('is an alert for error and warning, a status for info and success', () => {
    render(
      <>
        <Callout type="error">e</Callout>
        <Callout type="warning">w</Callout>
        <Callout type="info">i</Callout>
        <Callout type="success">s</Callout>
      </>
    )
    expect(screen.getAllByRole('alert').map((el) => el.textContent)).toEqual(['e', 'w'])
    expect(screen.getAllByRole('status').map((el) => el.textContent)).toEqual(['i', 's'])
  })

  it('shows the type glyph and the title', () => {
    const { container } = render(
      <Callout type="info" title="Heads up">
        Details
      </Callout>
    )
    expect(container.querySelector('svg')).not.toBeNull()
    expect(screen.getByText('Heads up')).toBeInTheDocument()
  })

  it('calls an action handler', async () => {
    const handler = vi.fn()
    render(
      <Callout type="warning" actions={[{ label: 'Fix it', handler }]}>
        Broken
      </Callout>
    )
    await userEvent.click(screen.getByRole('button', { name: 'Fix it' }))
    expect(handler).toHaveBeenCalledOnce()
  })

  it('still renders the compound form, as a status unless told otherwise', () => {
    render(
      <>
        <Callout.Root>
          <Callout.Text>hint</Callout.Text>
        </Callout.Root>
        <Callout.Root role="alert" color="destructive">
          <Callout.Text>failed</Callout.Text>
        </Callout.Root>
      </>
    )
    expect(screen.getByRole('status')).toHaveTextContent('hint')
    expect(screen.getByRole('alert')).toHaveTextContent('failed')
  })
})
