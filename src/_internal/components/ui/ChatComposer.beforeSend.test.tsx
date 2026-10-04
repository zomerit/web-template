import { render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it, vi } from 'vitest'
import { ChatComposer } from './ChatComposer'

describe('ChatComposer beforeSend', () => {
  it('keeps the message in the box when the host says no, and sends it when it says yes', async () => {
    const onSend = vi.fn()
    const beforeSend = vi.fn().mockResolvedValueOnce(false).mockResolvedValueOnce(true)
    render(<ChatComposer onSend={onSend} beforeSend={beforeSend} singleRow />)
    const box = screen.getByRole('textbox') as HTMLTextAreaElement
    await userEvent.type(box, 'hello{Enter}')
    await waitFor(() => expect(beforeSend).toHaveBeenCalledWith('hello'))
    expect(onSend).not.toHaveBeenCalled()
    expect(box.value).toBe('hello')

    await userEvent.type(box, '{Enter}')
    await waitFor(() => expect(onSend).toHaveBeenCalledWith('hello'))
    expect(box.value).toBe('')
  })

  it('sends at once without it', async () => {
    const onSend = vi.fn()
    render(<ChatComposer onSend={onSend} singleRow />)
    await userEvent.type(screen.getByRole('textbox'), 'hi{Enter}')
    expect(onSend).toHaveBeenCalledWith('hi')
  })
})
