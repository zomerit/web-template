import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { useState } from 'react'
import { describe, expect, it, vi } from 'vitest'
import { Tree } from './Tree'

type Node = { id: string; children?: Node[] }

const NODES: Node[] = [{ id: 'src', children: [{ id: 'main.ts' }, { id: 'app.ts' }] }, { id: 'README.md' }]

function Harness({ onPick = () => {} }: { onPick?: (id: string) => void }) {
  const [open, setOpen] = useState(new Set<string>())
  const [selected, setSelected] = useState<string | null>(null)
  const toggle = (id: string) =>
    setOpen((prev) => {
      const next = new Set(prev)
      if (next.has(id)) next.delete(id)
      else next.add(id)
      return next
    })
  return (
    <Tree
      aria-label="Files"
      nodes={NODES}
      getId={(n) => n.id}
      getLabel={(n) => n.id}
      getChildren={(n) => n.children}
      isExpanded={(n) => open.has(n.id)}
      isSelected={(n) => n.id === selected}
      onNodeClick={(n) => {
        if (n.children) return toggle(n.id)
        setSelected(n.id)
        onPick(n.id)
      }}
    />
  )
}

describe('Tree', () => {
  it('renders a labelled tree with one tab stop', () => {
    render(<Harness />)
    expect(screen.getByRole('tree', { name: 'Files' })).toBeInTheDocument()
    const items = screen.getAllByRole('treeitem')
    expect(items.map((i) => i.textContent)).toEqual(['src', 'README.md'])
    expect(items.filter((i) => i.tabIndex === 0)).toHaveLength(1)
    expect(items[0]).toHaveAttribute('aria-expanded', 'false')
    expect(items[1]).not.toHaveAttribute('aria-expanded')
  })

  it('opens a branch on click and shows its children one level deeper', async () => {
    const user = userEvent.setup()
    render(<Harness />)
    await user.click(screen.getByRole('treeitem', { name: 'src' }))
    expect(screen.getByRole('treeitem', { name: 'src' })).toHaveAttribute('aria-expanded', 'true')
    expect(screen.getByRole('treeitem', { name: 'main.ts' })).toHaveAttribute('aria-level', '2')
  })

  it('walks and opens rows with the arrow keys, and picks with Enter', async () => {
    const user = userEvent.setup()
    const onPick = vi.fn()
    render(<Harness onPick={onPick} />)
    await user.tab()
    expect(screen.getByRole('treeitem', { name: 'src' })).toHaveFocus()

    await user.keyboard('{ArrowRight}') // opens src
    expect(screen.getByRole('treeitem', { name: 'src' })).toHaveAttribute('aria-expanded', 'true')
    await user.keyboard('{ArrowRight}') // into its first child
    expect(screen.getByRole('treeitem', { name: 'main.ts' })).toHaveFocus()
    await user.keyboard('{ArrowDown}{Enter}')
    expect(onPick).toHaveBeenCalledWith('app.ts')
    expect(screen.getByRole('treeitem', { name: 'app.ts' })).toHaveAttribute('aria-selected', 'true')

    await user.keyboard('{ArrowLeft}') // a leaf goes up to its parent
    expect(screen.getByRole('treeitem', { name: 'src' })).toHaveFocus()
    await user.keyboard('{ArrowLeft}') // an open branch closes
    expect(screen.queryByRole('treeitem', { name: 'main.ts' })).not.toBeInTheDocument()
    await user.keyboard('{End}')
    expect(screen.getByRole('treeitem', { name: 'README.md' })).toHaveFocus()
  })
})

describe('Tree — Quick help anchors (RFC 0126 §8.2)', () => {
  it('names each row by its id', () => {
    render(<Harness />)
    expect(screen.getByRole('treeitem', { name: /README\.md/ })).toHaveAttribute('data-tour', 'tree:README.md')
  })
})
