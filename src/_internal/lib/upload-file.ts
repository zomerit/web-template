/**
 * Direct browser upload for the File service (RFC 0073 §5.4) — the client half of the api's
 * `_internal/features/files` plugin. Compose it with your app's own endpoints rather than
 * hand-rolling `fetch` upload code:
 *
 *     const attachment = await uploadFile(file, {
 *       createUpload: (args) => apiCreateAttachmentUpload({ body: args }),
 *       completeUpload: (fileId) => apiCompleteAttachmentUpload({ path: { fileId }, body: {} }),
 *       onProgress: setProgress,
 *       maxSizeMb: 25,
 *     })
 *
 * Those two endpoints are yours: they run your authorization check, then call the plugin's
 * `createUpload` / `completeUpload`. This helper does the rest — it PUTs the blob straight to
 * storage (the bytes never pass through your api), reports progress, retries once if the
 * network drops mid-upload, and finalizes the file.
 *
 * `maxSizeMb` and `allowedContentTypes` are UX, not security: mirror the service's settings so
 * the user is told before spending an upload. The api enforces both regardless.
 */

export type CreateUploadResponse = {
  fileId: string
  uploadUrl: string
  /** Headers pinned into the upload policy — sent verbatim, or storage rejects the PUT. */
  headers?: Record<string, string>
}

export type UploadFileOptions<TComplete = unknown> = {
  /** Your endpoint wrapping the plugin's `createUpload`. */
  createUpload: (args: { filename: string; contentType: string; sizeBytes: number }) => Promise<CreateUploadResponse>
  /**
   * Your endpoint wrapping the plugin's `completeUpload`. Always pass a `body` — `{}` when
   * there is nothing to send: the generated client drops the `Content-Type` header for an
   * undefined body, and the api answers 415 to a request that declares no media type.
   */
  completeUpload: (fileId: string) => Promise<TComplete>
  /** Upload progress as a fraction, 0 to 1. */
  onProgress?: (fraction: number) => void
  maxSizeMb?: number
  /** Comma-separated matcher: `*` wildcard, `image/*` family, `!type` denies and wins. */
  allowedContentTypes?: string
  /** Cancels an upload in flight — the reserved file is simply never completed. */
  signal?: AbortSignal
}

/** Carries a message written for the user; `retryable` marks the failures worth a second go. */
export class UploadError extends Error {
  readonly retryable: boolean

  constructor(message: string, retryable = false) {
    super(message)
    this.name = 'UploadError'
    this.retryable = retryable
  }
}

export async function uploadFile<TComplete = unknown>(
  file: File,
  options: UploadFileOptions<TComplete>
): Promise<TComplete> {
  const contentType = file.type || 'application/octet-stream'

  if (options.maxSizeMb != null && file.size > options.maxSizeMb * 1024 * 1024) {
    throw new UploadError(`This file is too large — the maximum file size is ${options.maxSizeMb} MB.`)
  }
  if (options.allowedContentTypes != null && !isContentTypeAllowed(contentType, options.allowedContentTypes)) {
    throw new UploadError(`Files of type "${normalizeContentType(contentType)}" are not allowed.`)
  }

  const upload = await options.createUpload({ filename: file.name, contentType, sizeBytes: file.size })

  try {
    await putBlob(upload, file, contentType, options)
  } catch (error) {
    // A dropped connection is worth one more attempt; a refusal from storage is not — the
    // second PUT would be rejected for exactly the same reason.
    if (!(error instanceof UploadError) || !error.retryable) throw error
    await putBlob(upload, file, contentType, options)
  }

  return options.completeUpload(upload.fileId)
}

/** XHR rather than fetch: upload progress events don't exist on fetch. */
function putBlob(
  upload: CreateUploadResponse,
  file: File,
  contentType: string,
  options: UploadFileOptions<unknown>
): Promise<void> {
  return new Promise((resolve, reject) => {
    if (options.signal?.aborted) return reject(new UploadError('Upload was cancelled.'))

    const xhr = new XMLHttpRequest()
    xhr.open('PUT', upload.uploadUrl)

    for (const [name, value] of Object.entries({ 'Content-Type': contentType, ...upload.headers })) {
      xhr.setRequestHeader(name, value)
    }

    const onAbort = () => xhr.abort()
    options.signal?.addEventListener('abort', onAbort, { once: true })
    const done = () => options.signal?.removeEventListener('abort', onAbort)

    xhr.upload.onprogress = (event) => {
      if (event.lengthComputable && event.total) options.onProgress?.(event.loaded / event.total)
    }
    xhr.onload = () => {
      done()
      if (xhr.status >= 200 && xhr.status < 300) {
        options.onProgress?.(1)
        resolve()
      } else {
        // Storage answered, so the upload is not coming back on a retry: the policy rejected
        // the size or type, or the URL has expired.
        reject(new UploadError(`The upload was refused (${xhr.status}). Please try again.`))
      }
    }
    xhr.onerror = () => {
      done()
      reject(new UploadError('Upload failed — check your connection and try again.', true))
    }
    xhr.ontimeout = () => {
      done()
      reject(new UploadError('The upload timed out — please try again.', true))
    }
    xhr.onabort = () => {
      done()
      reject(new UploadError('Upload was cancelled.'))
    }

    xhr.send(file)
  })
}

/** Mirrors the api plugin's matcher exactly, so the two never disagree about a file. */
export function isContentTypeAllowed(contentType: string, expression: string): boolean {
  const type = normalizeContentType(contentType)
  const entries = expression
    .split(',')
    .map((entry) => entry.trim().toLowerCase())
    .filter(Boolean)

  const denied = entries.filter((entry) => entry.startsWith('!')).map((entry) => entry.slice(1))
  if (denied.some((pattern) => matches(type, pattern))) return false

  const allowed = entries.filter((entry) => !entry.startsWith('!'))
  return allowed.some((pattern) => matches(type, pattern))
}

export function normalizeContentType(contentType: string): string {
  return (contentType || '').toLowerCase().split(';')[0].trim()
}

function matches(contentType: string, pattern: string): boolean {
  if (pattern === '*' || pattern === '*/*') return true
  if (pattern.endsWith('/*')) return contentType.startsWith(pattern.slice(0, -1))
  return contentType === pattern
}
