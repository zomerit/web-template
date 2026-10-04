import { render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it, vi } from 'vitest'
import { TooltipProvider } from '@internal/ui'
import { AccessEditor } from './AccessEditor'
import { catalogFixture, role } from './fixtures'
import type { AccessEditorProps } from './types'

const base = { catalog: catalogFixture, mode: 'declare' as const }
const renderEditor = (props: Partial<AccessEditorProps> & Pick<AccessEditorProps, 'roles'>, onChange = vi.fn()) =>
  render(
    <TooltipProvider>
      <AccessEditor {...base} onChange={onChange} {...props} />
    </TooltipProvider>
  )
const setup = (props: Partial<AccessEditorProps> & Pick<AccessEditorProps, 'roles'>) => {
  const onChange = vi.fn()
  renderEditor(props, onChange)
  return onChange
}
const lastChange = (onChange: ReturnType<typeof vi.fn>) => onChange.mock.calls.at(-1)![0]

describe('level 1 — Admin & User', () => {
  const roles = [role('admin'), role('user')]

  it('opens at level 1 for a built-ins-only policy and shows both roles', () => {
    setup({ roles })
    expect(screen.getByText('Admin & User')).toBeInTheDocument()
    expect(screen.getByRole('heading', { name: 'Admin' })).toBeInTheDocument()
    expect(screen.getByRole('heading', { name: 'User' })).toBeInTheDocument()
    expect(screen.getByText('Can do everything.')).toBeInTheDocument()
  })

  it('ticks a permission for the User role', async () => {
    const onChange = setup({ roles })
    await userEvent.click(screen.getByRole('checkbox', { name: 'Admin panel' }))
    const user = lastChange(onChange).roles.find((r: { key: string }) => r.key === 'user')
    expect(user.statements).toEqual([{ effect: 'allow', permission: 'admin-panel' }])
  })

  it('says so when the app declared no permissions', () => {
    setup({ roles, catalog: { ...catalogFixture, permissions: [] } })
    expect(screen.getByText(/hasn.t declared any areas yet/)).toBeInTheDocument()
  })

  it('locks the User checklist in the running app when the role is declared', () => {
    setup({ roles, mode: 'app' })
    expect(screen.getByRole('checkbox', { name: 'Admin panel' })).toBeDisabled()
    expect(screen.getByText("Set by the app's builder")).toBeInTheDocument()
  })
})

describe('level 2 — Roles', () => {
  const roles = [role('admin'), role('user'), role('finance', { name: 'Finance' })]

  it('opens at level 2 when the app has its own role', () => {
    setup({ roles })
    expect(screen.getByText('Roles')).toBeInTheDocument()
    expect(screen.getByRole('heading', { name: 'Finance' })).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Fewer options' })).toBeDisabled()
  })

  it('adds a role from a preset', async () => {
    const onChange = setup({ roles })
    await userEvent.type(screen.getByLabelText('New role name'), 'Super user')
    await userEvent.click(screen.getByRole('button', { name: 'Add role' }))
    const added = lastChange(onChange).roles.at(-1)
    expect(added).toMatchObject({ key: 'super-user', name: 'Super user', source: 'declared' })
    expect(added.statements).toEqual([{ effect: 'allow', action: 'view', resource: '*' }]) // Viewer, the default preset
  })

  it('does not add an unnamed role', () => {
    setup({ roles })
    expect(screen.getByRole('button', { name: 'Add role' })).toBeDisabled()
  })

  it('deletes a role and drops it from what others include', async () => {
    const onChange = setup({ roles: [...roles, role('ops', { includes: ['finance'] })] })
    await userEvent.click(screen.getByRole('button', { name: 'Delete Finance' }))
    const next = lastChange(onChange).roles
    expect(next.map((r: { key: string }) => r.key)).toEqual(['admin', 'user', 'ops'])
    expect(next.find((r: { key: string }) => r.key === 'ops').includes).toEqual([])
  })

  it('never offers to delete a built-in role', () => {
    setup({ roles })
    expect(screen.queryByRole('button', { name: 'Delete Admin' })).not.toBeInTheDocument()
    expect(screen.queryByRole('button', { name: 'Delete User' })).not.toBeInTheDocument()
  })

  it('creates app roles with no declared source in the running app', async () => {
    const onChange = setup({ roles, mode: 'app' })
    await userEvent.type(screen.getByLabelText('New role name'), 'Ops')
    await userEvent.click(screen.getByRole('button', { name: 'Add role' }))
    expect(lastChange(onChange).roles.at(-1).source).toBe('app')
  })
})

describe('level 3 — Permissions', () => {
  const roles = [
    role('admin'),
    role('user'),
    role('finance', { statements: [{ effect: 'allow', permission: 'approve-invoices' }] }),
  ]

  it('shows a checklist per role, checked as stored', () => {
    setup({ roles })
    expect(screen.getByText('Permissions')).toBeInTheDocument()
    const checks = screen.getAllByRole('checkbox', { name: 'Approve invoices' })
    expect(checks.map((c) => c.getAttribute('data-state'))).toEqual(['unchecked', 'checked'])
  })

  it('unticks a permission', async () => {
    const onChange = setup({ roles })
    await userEvent.click(screen.getAllByRole('checkbox', { name: 'Approve invoices' })[1])
    const finance = lastChange(onChange).roles.find((r: { key: string }) => r.key === 'finance')
    expect(finance.statements).toEqual([])
  })
})

describe('level 4 — Resources', () => {
  const roles = [
    role('admin'),
    role('finance', { statements: [{ effect: 'allow', action: 'edit', resource: 'report' }] }),
  ]

  it('renders a grid with a cell per listed action only', () => {
    setup({ roles })
    expect(screen.getByText('Resources')).toBeInTheDocument()
    const grid = screen.getByRole('grid', { name: 'Finance access' })
    expect(within(grid).getByRole('button', { name: 'Edit Reports: allowed' })).toBeInTheDocument()
    expect(within(grid).queryByRole('button', { name: /Approve Reports/ })).not.toBeInTheDocument()
  })

  it('shows implied cells as followed from another setting, and does not toggle them', async () => {
    const onChange = setup({ roles })
    const view = screen.getByRole('button', { name: 'View Reports: allowed (follows from another setting)' })
    await userEvent.click(view)
    expect(onChange).not.toHaveBeenCalled()
  })

  it('ticks an empty cell', async () => {
    const onChange = setup({ roles })
    await userEvent.click(screen.getByRole('button', { name: 'Approve Invoices: not granted' }))
    const finance = lastChange(onChange).roles.find((r: { key: string }) => r.key === 'finance')
    expect(finance.statements).toContainEqual({ effect: 'allow', action: 'approve', resource: 'invoice' })
  })

  it('unticks a ticked cell (no deny below level 5)', async () => {
    const onChange = setup({ roles })
    await userEvent.click(screen.getByRole('button', { name: 'Edit Reports: allowed' }))
    expect(lastChange(onChange).roles.find((r: { key: string }) => r.key === 'finance').statements).toEqual([])
  })

  it('moves between cells with the arrow keys', async () => {
    setup({ roles })
    const first = screen.getByRole('button', { name: /^View Reports/ })
    first.focus()
    await userEvent.keyboard('{ArrowRight}')
    expect(screen.getByRole('button', { name: /^Edit Reports/ })).toHaveFocus()
    await userEvent.keyboard('{ArrowDown}')
    expect(screen.getByRole('button', { name: /^Edit Invoices/ })).toHaveFocus()
    await userEvent.keyboard('{ArrowLeft}{ArrowLeft}{ArrowLeft}')
    expect(screen.getByRole('button', { name: /^View Invoices/ })).toHaveFocus()
  })

  it('toggles the focused cell with Space', async () => {
    const onChange = setup({ roles })
    screen.getByRole('button', { name: 'Approve Invoices: not granted' }).focus()
    await userEvent.keyboard(' ')
    expect(onChange).toHaveBeenCalledTimes(1)
  })

  it('keeps one cell in the tab order (roving tabindex)', () => {
    setup({ roles })
    const cells = within(screen.getByRole('grid')).getAllByRole('button')
    expect(cells.filter((c) => c.getAttribute('tabindex') === '0')).toHaveLength(1)
  })

  it('adds a specific record', async () => {
    const onChange = setup({ roles })
    await userEvent.click(screen.getByRole('button', { name: 'Specific reports' }))
    await userEvent.type(screen.getByLabelText('Reports id'), '42')
    await userEvent.click(screen.getByRole('button', { name: 'Add' }))
    expect(lastChange(onChange).roles.find((r: { key: string }) => r.key === 'finance').statements).toContainEqual({
      effect: 'allow',
      action: 'view',
      resource: 'report/42',
    })
  })

  it('locks the grid for a declared role in the running app', () => {
    setup({ roles, mode: 'app' })
    expect(screen.getByRole('button', { name: 'Approve Invoices: not granted' })).toHaveAttribute(
      'aria-disabled',
      'true'
    )
  })
})

describe('level 5 — Allow & Deny', () => {
  const roles = [
    role('admin'),
    role('contractor', { statements: [{ effect: 'deny', action: 'edit', resource: 'invoice' }] }),
  ]
  const people = [{ accountId: 'a1', label: 'Sam', statements: [] }]

  it('opens at level 5 when a role has a deny, and cannot step down', () => {
    setup({ roles, people })
    expect(screen.getByText('Allow & Deny')).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Fewer options' })).toBeDisabled()
    expect(screen.getByText('Stays at this level: Contractor has a Deny.')).toBeInTheDocument()
  })

  it('shows a deny by a cross and cycles allow → deny → clear', async () => {
    const onChange = setup({ roles, people })
    expect(screen.getByRole('button', { name: 'Edit Invoices: denied' })).toBeInTheDocument()
    await userEvent.click(screen.getByRole('button', { name: 'Approve Invoices: not granted' }))
    expect(lastChange(onChange).roles[1].statements).toContainEqual({
      effect: 'allow',
      action: 'approve',
      resource: 'invoice',
    })
  })

  it('turns an allowed cell into a deny on the next click', async () => {
    const onChange = setup({
      roles: [
        role('admin'),
        role('contractor', {
          statements: [
            { effect: 'allow', action: 'edit', resource: 'invoice' },
            { effect: 'deny', action: 'edit', resource: 'report' },
          ],
        }),
      ],
      people,
    })
    await userEvent.click(screen.getByRole('button', { name: 'Edit Invoices: allowed' }))
    expect(lastChange(onChange).roles[1].statements).toContainEqual({
      effect: 'deny',
      action: 'edit',
      resource: 'invoice',
    })
  })

  it('adds an exception for one person', async () => {
    const onChange = setup({ roles, people })
    await userEvent.click(screen.getByRole('tab', { name: /People/ }))
    await userEvent.type(screen.getByLabelText('Resource for Sam'), 'invoice/42')
    await userEvent.click(screen.getByRole('button', { name: 'Add exception' }))
    expect(lastChange(onChange).people).toEqual([
      { accountId: 'a1', label: 'Sam', statements: [{ effect: 'deny', action: 'view', resource: 'invoice/42' }] },
    ])
  })

  it('checks access and names the deciding statement', async () => {
    const check = vi
      .fn()
      .mockResolvedValue({ decision: false, by: { effect: 'deny', action: 'edit', resource: 'invoice' } })
    setup({ roles, people, check })
    await userEvent.type(screen.getByLabelText('Resource'), 'invoice/42')
    await userEvent.click(screen.getByRole('button', { name: 'Check' }))
    expect(check).toHaveBeenCalledWith({ accountId: 'a1', action: 'view', resource: 'invoice/42' })
    expect(await screen.findByText('Not allowed — denied by: Deny edit on invoice.')).toBeInTheDocument()
  })

  it('has no Check access panel without a check function', () => {
    setup({ roles, people })
    expect(screen.queryByText('Check access')).not.toBeInTheDocument()
  })
})

describe('stepping', () => {
  it('steps up with More options and back down when nothing would be hidden', async () => {
    setup({ roles: [role('admin'), role('user')] })
    await userEvent.click(screen.getByRole('button', { name: 'More options' }))
    expect(screen.getByText('Roles')).toBeInTheDocument()
    await userEvent.click(screen.getByRole('button', { name: 'Fewer options' }))
    expect(screen.getByText('Admin & User')).toBeInTheDocument()
  })

  it('has no Fewer options at level 1 and no More options at level 5', () => {
    const { unmount } = renderEditor({ roles: [role('admin')] })
    expect(screen.queryByRole('button', { name: 'Fewer options' })).not.toBeInTheDocument()
    unmount()
    renderEditor({ roles: [role('x', { statements: [{ effect: 'deny', action: 'view', resource: 'report' }] })] })
    expect(screen.queryByRole('button', { name: 'More options' })).not.toBeInTheDocument()
  })
})
