import { fireEvent, render, screen } from '@testing-library/react'
import { beforeAll, describe, expect, it, vi } from 'vitest'
import { Tree } from './Tree'

// RFC 0151 §4.2 — past 200 lines only the rows near the viewport are drawn; the keys and the
// ARIA counts still cover every row.

// jsdom has no layout, so the tree scrolls the window; jsdom does not implement that either.
beforeAll(() => {
  window.scrollTo = vi.fn() as unknown as typeof window.scrollTo
})

type Node = { id: string; label: string; children?: Node[] }

const LEAVES: Node[] = Array.from({ length: 5000 }, (_, i) => ({ id: `f${i}`, label: `File ${i}` }))

function renderTree(nodes: Node[], onNodeClick = vi.fn()) {
  return render(
    <Tree<Node>
      aria-label="Files"
      nodes={nodes}
      getId={(n) => n.id}
      getLabel={(n) => n.label}
      getChildren={(n) => n.children}
      isExpanded={() => true}
      onNodeClick={onNodeClick}
    />
  )
}

describe('Tree — windowed', () => {
  it('draws a window of a 5,000-row tree, with the full count on each row', () => {
    renderTree(LEAVES)
    const rows = screen.getAllByRole('treeitem')
    expect(rows.length).toBeGreaterThan(10)
    expect(rows.length).toBeLessThan(200)
    expect(rows[0].getAttribute('aria-setsize')).toBe('5000')
    expect(rows[0].getAttribute('aria-posinset')).toBe('1')
  })

  it('End and Home reach rows outside the window, drawn before they are focused', () => {
    renderTree(LEAVES)
    const first = screen.getByRole('treeitem', { name: 'File 0' })
    first.focus()
    fireEvent.keyDown(first, { key: 'End' })
    const last = screen.getByRole('treeitem', { name: 'File 4999' })
    expect(document.activeElement).toBe(last)
    expect(last.getAttribute('aria-posinset')).toBe('5000')
    fireEvent.keyDown(last, { key: 'Home' })
    expect(document.activeElement).toBe(screen.getByRole('treeitem', { name: 'File 0' }))
  })

  it('arrows move one row at a time', () => {
    renderTree(LEAVES)
    const first = screen.getByRole('treeitem', { name: 'File 0' })
    first.focus()
    fireEvent.keyDown(first, { key: 'ArrowDown' })
    expect(document.activeElement).toBe(screen.getByRole('treeitem', { name: 'File 1' }))
  })

  it('keeps the levels flat but named: ArrowLeft goes to the parent', () => {
    const nodes: Node[] = [
      { id: 'root', label: 'Root', children: LEAVES.slice(0, 300) },
      { id: 'other', label: 'Other' },
    ]
    renderTree(nodes)
    const child = screen.getByRole('treeitem', { name: 'File 0' })
    expect(child.getAttribute('aria-level')).toBe('2')
    expect(child.getAttribute('aria-setsize')).toBe('300')
    child.focus()
    fireEvent.keyDown(child, { key: 'ArrowLeft' })
    expect(document.activeElement).toBe(screen.getByRole('treeitem', { name: 'Root' }))
  })

  it('a short tree is drawn whole, nested as before', () => {
    renderTree(LEAVES.slice(0, 20))
    expect(screen.getAllByRole('treeitem')).toHaveLength(20)
  })
})
