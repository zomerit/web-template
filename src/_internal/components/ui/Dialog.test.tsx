import { render, screen } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import { Dialog, DialogContent, DialogHeader, DialogNotification, DialogTitle } from './Dialog'

describe('DialogContent notifications (RFC 0125)', () => {
  it('pins the notifications prop above the body', () => {
    render(
      <Dialog open>
        <DialogContent notifications={[{ type: 'error', title: 'Save failed' }, false]} aria-describedby={undefined}>
          <DialogHeader>
            <DialogTitle>Edit</DialogTitle>
          </DialogHeader>
          <p>form</p>
        </DialogContent>
      </Dialog>
    )
    const area = screen.getByRole('region', { name: 'Dialog notifications' })
    expect(area).toHaveTextContent('Save failed')
    expect(area.compareDocumentPosition(screen.getByText('form')) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy()
  })

  it('moves a DialogNotification into the area', () => {
    render(
      <Dialog open>
        <DialogContent aria-describedby={undefined}>
          <DialogTitle>Edit</DialogTitle>
          <DialogNotification type="warning">Careful now</DialogNotification>
        </DialogContent>
      </Dialog>
    )
    expect(screen.getByRole('region', { name: 'Dialog notifications' })).toHaveTextContent('Careful now')
  })
})
