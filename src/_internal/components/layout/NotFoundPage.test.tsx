import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter, Route, Routes } from 'react-router-dom'
import { describe, expect, it } from 'vitest'
import { LayoutProvider } from './LayoutContext'
import { NotFoundPage } from './NotFoundPage'

function renderAt(path: string, ui: React.ReactElement) {
  return render(
    <MemoryRouter initialEntries={[path]}>
      <LayoutProvider>
        <Routes>
          <Route path="/home" element={<p>Home content</p>} />
          <Route path="*" element={ui} />
        </Routes>
      </LayoutProvider>
    </MemoryRouter>
  )
}

describe('NotFoundPage', () => {
  it('says the page does not exist on an unknown address', () => {
    renderAt('/nowhere', <NotFoundPage />)
    expect(screen.getAllByText('Page not found').length).toBeGreaterThan(0)
    expect(screen.getByText("This page doesn't exist")).toBeInTheDocument()
  })

  it('leads back to the page it names', async () => {
    renderAt('/nowhere', <NotFoundPage homeTo="/home" homeLabel="Go to Home" />)
    await userEvent.click(screen.getByRole('button', { name: 'Go to Home' }))
    expect(screen.getByText('Home content')).toBeInTheDocument()
  })
})
