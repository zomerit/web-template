import { beforeEach, describe, expect, it, vi } from 'vitest'
import { isContentTypeAllowed, uploadFile, UploadError } from './upload-file'

type XhrScript = { status?: number; fail?: 'network' | 'timeout' | 'abort'; progress?: [number, number][] }

const attempts: { url: string; headers: Record<string, string>; body: unknown }[] = []
let script: XhrScript[] = []

class FakeXhr {
  status = 0
  upload = {
    onprogress: null as ((event: { lengthComputable: boolean; loaded: number; total: number }) => void) | null,
  }
  onload: (() => void) | null = null
  onerror: (() => void) | null = null
  ontimeout: (() => void) | null = null
  onabort: (() => void) | null = null
  private url = ''
  private headers: Record<string, string> = {}

  open(_method: string, url: string) {
    this.url = url
  }
  setRequestHeader(name: string, value: string) {
    this.headers[name] = value
  }
  abort() {
    this.onabort?.()
  }
  send(body: unknown) {
    const step = script.shift() ?? { status: 200 }
    attempts.push({ url: this.url, headers: this.headers, body })

    for (const [loaded, total] of step.progress ?? []) {
      this.upload.onprogress?.({ lengthComputable: true, loaded, total })
    }
    if (step.fail === 'network') return this.onerror?.()
    if (step.fail === 'timeout') return this.ontimeout?.()
    if (step.fail === 'abort') return this.onabort?.()
    this.status = step.status ?? 200
    this.onload?.()
  }
}

vi.stubGlobal('XMLHttpRequest', FakeXhr)

const file = (name = 'receipt.pdf', type = 'application/pdf', size = 1024) => ({ name, type, size }) as unknown as File

const options = (overrides: Record<string, unknown> = {}) => ({
  createUpload: vi.fn(async () => ({ fileId: 'file-1', uploadUrl: '/api/_files/local/k?token=abc' })),
  completeUpload: vi.fn(async (fileId: string) => ({ id: fileId, status: 'ready' })),
  ...overrides,
})

beforeEach(() => {
  attempts.length = 0
  script = []
})

describe('uploadFile', () => {
  it('presigns, PUTs the blob, then finalizes', async () => {
    const opts = options()
    const result = await uploadFile(file(), opts)

    expect(opts.createUpload).toHaveBeenCalledWith({
      filename: 'receipt.pdf',
      contentType: 'application/pdf',
      sizeBytes: 1024,
    })
    expect(attempts).toHaveLength(1)
    expect(attempts[0].url).toBe('/api/_files/local/k?token=abc')
    expect(opts.completeUpload).toHaveBeenCalledWith('file-1')
    expect(result).toEqual({ id: 'file-1', status: 'ready' })
  })

  it('sends the headers the upload policy pinned, verbatim', async () => {
    await uploadFile(
      file(),
      options({
        createUpload: async () => ({
          fileId: 'file-1',
          uploadUrl: 'https://storage.example.com/k',
          headers: { 'Content-Type': 'application/pdf', 'x-amz-meta-app': 'otopic' },
        }),
      })
    )

    expect(attempts[0].headers).toEqual({ 'Content-Type': 'application/pdf', 'x-amz-meta-app': 'otopic' })
  })

  it('reports progress and finishes at 1', async () => {
    const onProgress = vi.fn()
    script = [{ status: 200, progress: [[512, 1024]] }]

    await uploadFile(file(), options({ onProgress }))

    expect(onProgress.mock.calls.map(([fraction]) => fraction)).toEqual([0.5, 1])
  })

  it('retries once when the connection drops mid-upload', async () => {
    script = [{ fail: 'network' }, { status: 200 }]

    await expect(uploadFile(file(), options())).resolves.toMatchObject({ status: 'ready' })
    expect(attempts).toHaveLength(2)
  })

  it('does not retry a refusal from storage — the second PUT would fail identically', async () => {
    script = [{ status: 403 }]
    const opts = options()

    await expect(uploadFile(file(), opts)).rejects.toThrow('The upload was refused (403). Please try again.')
    expect(attempts).toHaveLength(1)
    expect(opts.completeUpload).not.toHaveBeenCalled()
  })

  it('gives up after a second network failure', async () => {
    script = [{ fail: 'network' }, { fail: 'network' }]

    await expect(uploadFile(file(), options())).rejects.toThrow(/check your connection/)
    expect(attempts).toHaveLength(2)
  })

  it('rejects an oversized file before spending an upload', async () => {
    const opts = options()

    await expect(
      uploadFile(file('big.pdf', 'application/pdf', 30 * 1024 * 1024), { ...opts, maxSizeMb: 25 })
    ).rejects.toThrow('This file is too large — the maximum file size is 25 MB.')
    expect(opts.createUpload).not.toHaveBeenCalled()
  })

  it('rejects a disallowed content type before spending an upload', async () => {
    const opts = options()

    await expect(
      uploadFile(file('run.sh', 'application/x-sh'), { ...opts, allowedContentTypes: '*,!application/x-sh' })
    ).rejects.toThrow('Files of type "application/x-sh" are not allowed.')
    expect(opts.createUpload).not.toHaveBeenCalled()
  })

  it('falls back to a generic content type when the browser reports none', async () => {
    await uploadFile(file('data', ''), options())
    expect(attempts[0].headers['Content-Type']).toBe('application/octet-stream')
  })

  it('surfaces a cancelled upload as an UploadError', async () => {
    script = [{ fail: 'abort' }]
    await expect(uploadFile(file(), options())).rejects.toBeInstanceOf(UploadError)
  })
})

describe('isContentTypeAllowed', () => {
  it('agrees with the api plugin on families, wildcards and denies', () => {
    expect(isContentTypeAllowed('image/png', 'image/*')).toBe(true)
    expect(isContentTypeAllowed('image/png', '*')).toBe(true)
    expect(isContentTypeAllowed('text/csv; charset=utf-8', 'text/csv')).toBe(true)
    expect(isContentTypeAllowed('application/x-sh', '*,!application/x-sh')).toBe(false)
    expect(isContentTypeAllowed('application/pdf', 'image/*')).toBe(false)
    expect(isContentTypeAllowed('image/png', '')).toBe(false)
  })
})
