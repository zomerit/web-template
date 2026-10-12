import { describe, expect, it } from 'vitest'
import { createVad } from './vad'

describe('createVad', () => {
  it('reports speech after the attack time and silence after the hang time, once each', () => {
    let t = 0
    const vad = createVad({ threshold: 0.1, attackMs: 300, hangMs: 1000, now: () => t })
    const at = (ms: number, level: number) => {
      t = ms
      return vad.push(level)
    }
    expect(at(0, 0.5)).toBeNull()
    expect(at(200, 0.5)).toBeNull()
    expect(at(300, 0.5)).toBe('speech')
    expect(at(400, 0.5)).toBeNull()
    expect(at(500, 0.01)).toBeNull()
    expect(at(1400, 0.01)).toBeNull()
    expect(at(1500, 0.01)).toBe('silence')
    expect(at(2000, 0.01)).toBeNull()
  })

  it('ignores a blip shorter than the attack time', () => {
    let t = 0
    const vad = createVad({ threshold: 0.1, attackMs: 300, now: () => t })
    vad.push(0.5)
    t = 100
    vad.push(0.01)
    t = 350
    expect(vad.push(0.5)).toBeNull()
    expect(vad.speaking).toBe(false)
  })
})
