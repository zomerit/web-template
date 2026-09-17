import { describe, expect, it, vi } from 'vitest'
import { notifyRenderCrash, notifyRenderRecovered, onRenderError } from './render-errors'

describe('render-errors', () => {
  it('passes a crash and a recovery to every listener', () => {
    const a = { crashed: vi.fn(), recovered: vi.fn() }
    const b = { crashed: vi.fn() }
    const offA = onRenderError(a)
    const offB = onRenderError(b)
    const error = new Error('boom')

    notifyRenderCrash(error, 'at Page')
    notifyRenderRecovered()

    expect(a.crashed).toHaveBeenCalledWith(error, 'at Page')
    expect(b.crashed).toHaveBeenCalledWith(error, 'at Page')
    expect(a.recovered).toHaveBeenCalledOnce()
    offA()
    offB()
  })

  it('keeps going when one listener throws', () => {
    vi.spyOn(console, 'error').mockImplementation(() => {})
    const after = vi.fn()
    const offBad = onRenderError({
      crashed: () => {
        throw new Error('listener broke')
      },
    })
    const offAfter = onRenderError({ crashed: after })

    notifyRenderCrash(new Error('boom'))

    expect(after).toHaveBeenCalledOnce()
    offBad()
    offAfter()
  })

  it('stops calling a listener once unsubscribed', () => {
    const crashed = vi.fn()
    const off = onRenderError({ crashed })
    off()

    notifyRenderCrash(new Error('boom'))

    expect(crashed).not.toHaveBeenCalled()
  })
})
