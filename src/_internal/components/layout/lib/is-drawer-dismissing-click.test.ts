import { beforeEach, describe, expect, it } from 'vitest'
import { isDrawerDismissingClick } from './is-drawer-dismissing-click'

function mount(html: string) {
  document.body.innerHTML = `<div id="body">${html}</div>`
  const boundary = document.getElementById('body')!
  const pick = (selector: string) => boundary.querySelector(selector)!
  return { boundary, pick }
}

describe('isDrawerDismissingClick', () => {
  beforeEach(() => {
    document.body.innerHTML = ''
  })

  it('closes for a row with an item role, clicked anywhere inside it', () => {
    const { boundary, pick } = mount('<div role="button"><span id="label">Topic</span></div>')
    expect(isDrawerDismissingClick(pick('#label'), boundary)).toBe(true)
  })

  it('closes for links and plain buttons', () => {
    const { boundary, pick } = mount('<a href="/x" id="a">x</a><button id="b">y</button>')
    expect(isDrawerDismissingClick(pick('#a'), boundary)).toBe(true)
    expect(isDrawerDismissingClick(pick('#b'), boundary)).toBe(true)
  })

  it('stays open for editing controls and clicks on no item', () => {
    const { boundary, pick } = mount('<input id="search" /><p id="text">hint</p>')
    expect(isDrawerDismissingClick(pick('#search'), boundary)).toBe(false)
    expect(isDrawerDismissingClick(pick('#text'), boundary)).toBe(false)
  })

  it('stays open for a menu trigger or expander inside a row', () => {
    const { boundary, pick } = mount(
      '<div role="treeitem"><button id="chevron" aria-expanded="false">›</button><button id="menu" aria-haspopup="menu">⋯</button></div>'
    )
    expect(isDrawerDismissingClick(pick('#chevron'), boundary)).toBe(false)
    expect(isDrawerDismissingClick(pick('#menu'), boundary)).toBe(false)
  })

  it('honours the data-drawer-keep-open opt-out on an ancestor', () => {
    const { boundary, pick } = mount('<div data-drawer-keep-open><button id="b">filter</button></div>')
    expect(isDrawerDismissingClick(pick('#b'), boundary)).toBe(false)
  })
})
