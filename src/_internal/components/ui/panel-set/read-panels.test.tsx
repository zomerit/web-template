import { afterEach, describe, expect, it, vi } from 'vitest'
import { Panel } from './Panel'
import { readPanels } from './read-panels'

afterEach(() => vi.restoreAllMocks())

function Other() {
  return null
}

describe('readPanels', () => {
  it('reads panels in order, flattening arrays and nested fragments and skipping false', () => {
    const off = [false][0]
    const extra = ['c', 'd'].map((id) => <Panel key={id} id={id} title={id.toUpperCase()} />)
    const panels = readPanels(
      <>
        <Panel id="a" title="A">
          body a
        </Panel>
        {off && <Panel id="x" title="X" />}
        <>
          <Panel id="b" title="B" />
        </>
        {extra}
      </>
    )
    expect(panels.map((p) => p.id)).toEqual(['a', 'b', 'c', 'd'])
    expect(panels.map((p) => p.index)).toEqual([0, 1, 2, 3])
    expect(panels[0].body).toBe('body a')
  })

  it('drops hidden panels and counts index over visible ones', () => {
    const panels = readPanels([<Panel key="a" id="a" title="A" hidden />, <Panel key="b" id="b" title="B" />])
    expect(panels).toHaveLength(1)
    expect(panels[0]).toMatchObject({ id: 'b', index: 0 })
  })

  it('keeps the first of duplicate ids — even when the first is hidden — and warns', () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {})
    const panels = readPanels([<Panel key="1" id="a" title="First" hidden />, <Panel key="2" id="a" title="Second" />])
    expect(panels).toHaveLength(0)
    expect(warn).toHaveBeenCalledWith(expect.stringContaining('duplicate panel id "a"'))
  })

  it('skips foreign elements with a warning', () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {})
    const panels = readPanels([<Other key="o" />, <Panel key="a" id="a" title="A" />])
    expect(panels.map((p) => p.id)).toEqual(['a'])
    expect(warn).toHaveBeenCalledWith(expect.stringContaining('<Other> is not a <Panel>'))
  })
})
