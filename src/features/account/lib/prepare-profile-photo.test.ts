import { afterEach, describe, expect, it, vi } from 'vitest'
import { prepareProfilePhoto } from './prepare-profile-photo'

// The node environment has no canvas, so the browser parts are stand-ins that record what the
// helper asked of them: the crop it drew, and the format it encoded.

type Drawn = { source: [number, number, number, number]; size: number }

function stubBrowser({ width, height, encodes = true }: { width: number; height: number; encodes?: boolean }) {
  const drawn: Drawn[] = []
  const close = vi.fn()
  const canvas = {
    width: 0,
    height: 0,
    getContext: () => ({
      drawImage: (_b: unknown, sx: number, sy: number, sw: number, sh: number, _dx: number, _dy: number, dw: number) =>
        drawn.push({ source: [sx, sy, sw, sh], size: dw }),
    }),
    toBlob: (done: (blob: Blob | null) => void, type: string) => done(encodes ? new Blob(['jpeg'], { type }) : null),
  }
  vi.stubGlobal('createImageBitmap', async () => ({ width, height, close }))
  vi.stubGlobal('document', { createElement: () => canvas })
  return { drawn, close, canvas }
}

const picked = new File(['raw'], 'IMG_0001.HEIC', { type: 'image/heic' })

afterEach(() => {
  vi.unstubAllGlobals()
})

describe('prepareProfilePhoto', () => {
  it('crops a landscape picture to its centred square, scaled down to 512px', async () => {
    const { drawn, canvas } = stubBrowser({ width: 4000, height: 3000 })

    await prepareProfilePhoto(picked)

    expect(drawn).toEqual([{ source: [500, 0, 3000, 3000], size: 512 }])
    expect([canvas.width, canvas.height]).toEqual([512, 512])
  })

  it('crops a portrait picture from its middle too', async () => {
    const { drawn } = stubBrowser({ width: 1000, height: 1600 })

    await prepareProfilePhoto(picked)

    expect(drawn[0].source).toEqual([0, 300, 1000, 1000])
  })

  it('never enlarges a picture smaller than 512px', async () => {
    const { canvas } = stubBrowser({ width: 300, height: 200 })

    await prepareProfilePhoto(picked)

    expect([canvas.width, canvas.height]).toEqual([200, 200])
  })

  it('returns a JPEG under a fixed name, whatever was picked', async () => {
    stubBrowser({ width: 800, height: 800 })

    const photo = await prepareProfilePhoto(picked)

    expect(photo.name).toBe('profile-photo.jpg')
    expect(photo.type).toBe('image/jpeg')
  })

  it('releases the decoded picture, also when encoding fails', async () => {
    const { close } = stubBrowser({ width: 800, height: 800, encodes: false })

    await expect(prepareProfilePhoto(picked)).rejects.toThrow('This browser cannot prepare the photo.')
    expect(close).toHaveBeenCalledTimes(1)
  })

  it('says so in words when the file is not a picture it can read', async () => {
    vi.stubGlobal('createImageBitmap', async () => {
      throw new DOMException('The source image could not be decoded.', 'InvalidStateError')
    })

    await expect(prepareProfilePhoto(new File(['%PDF'], 'cv.pdf'))).rejects.toThrow(
      'That picture could not be read. Try a JPEG or PNG image.'
    )
  })
})
