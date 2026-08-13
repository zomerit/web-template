/**
 * Direct browser upload helper for the File service (RFC 0073 §5.4) — the
 * client half of the api's `_internal/features/files` plugin. Compose it with
 * your app's own upload endpoints instead of hand-rolling `fetch` upload code:
 *
 *   const ref = await uploadFile(file, {
 *     createUpload: (args) => apiCreateAttachmentUpload({ body: args }),
 *     completeUpload: (fileId) => apiCompleteAttachmentUpload({ path: { fileId } }),
 *     onProgress: (fraction) => setProgress(fraction),
 *   })
 *
 * The app's api endpoints wrap the plugin's createUpload/completeUpload; this
 * helper PUTs the blob straight to storage (presigned URL — the bytes never
 * pass through the app api), retries once on network failure, then finalizes.
 */

export type CreateUploadResponse = {
  fileId: string
  uploadUrl: string
  /** Headers pinned into the presign policy — must be sent verbatim with the PUT. */
  headers?: Record<string, string>
}

export type UploadFileOptions<TComplete = unknown> = {
  /** Calls the app api endpoint wrapping the files plugin's `createUpload`. */
  createUpload: (args: { filename: string; contentType: string; sizeBytes: number }) => Promise<CreateUploadResponse>
  /** Calls the app api endpoint wrapping the files plugin's `completeUpload`. */
  completeUpload: (fileId: string) => Promise<TComplete>
  /** Upload progress, 0..1. */
  onProgress?: (fraction: number) => void
  /**
   * Client-side pre-checks mirroring the server config, so users get instant
   * feedback instead of a round-trip rejection. The server (and the storage
   * presign policy) still enforce both — these are UX, not security.
   */
  maxSizeMb?: number
  /** Comma-separated allowlist; `*` wildcard, `image/*` prefix, `!type` denies. */
  allowedContentTypes?: string
}

export class UploadError extends Error {}

export async function uploadFile<TComplete = unknown>(
  file: File,
  options: UploadFileOptions<TComplete>
): Promise<TComplete> {
  const contentType = file.type || 'application/octet-stream'

  if (options.maxSizeMb != null && file.size > options.maxSizeMb * 1024 * 1024) {
    throw new UploadError(`This file is too large — the maximum file size is ${options.maxSizeMb} MB.`)
  }
  if (options.allowedContentTypes != null && !isContentTypeAllowed(contentType, options.allowedContentTypes)) {
    throw new UploadError(`Files of type "${contentType}" are not allowed.`)
  }

  const upload = await options.createUpload({ filename: file.name, contentType, sizeBytes: file.size })

  try {
    await putBlob(upload, file, contentType, options.onProgress)
  } catch (error) {
    if (!(error instanceof UploadError)) throw error
    // Network hiccup mid-PUT — retry once before giving up (RFC 0073 §5.4).
    await putBlob(upload, file, contentType, options.onProgress)
  }

  return options.completeUpload(upload.fileId)
}

/** XHR rather than fetch: upload progress events don't exist on fetch. */
function putBlob(
  upload: CreateUploadResponse,
  file: File,
  contentType: string,
  onProgress?: (fraction: number) => void
): Promise<void> {
  return new Promise((resolve, reject) => {
    const xhr = new XMLHttpRequest()
    xhr.open('PUT', upload.uploadUrl)

    const headers = { 'Content-Type': contentType, ...upload.headers }
    for (const [name, value] of Object.entries(headers)) xhr.setRequestHeader(name, value)

    xhr.upload.onprogress = (event) => {
      if (event.lengthComputable && onProgress) onProgress(event.total ? event.loaded / event.total : 0)
    }
    xhr.onload = () => {
      if (xhr.status >= 200 && xhr.status < 300) {
        onProgress?.(1)
        resolve()
      } else {
        reject(new UploadError(`Upload failed (${xhr.status}).`))
      }
    }
    xhr.onerror = () => reject(new UploadError('Upload failed — check your connection and try again.'))
    xhr.onabort = () => reject(new UploadError('Upload was cancelled.'))

    xhr.send(file)
  })
}

/** Mirror of the api plugin's matcher: positives allow, `!` entries deny and win. */
export function isContentTypeAllowed(contentType: string, expression: string): boolean {
  const normalized = contentType.toLowerCase().split(';')[0].trim()
  const entries = expression
    .split(',')
    .map((e) => e.trim().toLowerCase())
    .filter(Boolean)

  const denies = entries.filter((e) => e.startsWith('!')).map((e) => e.slice(1))
  const allows = entries.filter((e) => !e.startsWith('!'))

  if (denies.some((pattern) => matches(normalized, pattern))) return false
  return allows.some((pattern) => matches(normalized, pattern))
}

function matches(contentType: string, pattern: string): boolean {
  if (pattern === '*') return true
  if (pattern.endsWith('/*')) return contentType.startsWith(pattern.slice(0, -1))
  return contentType === pattern
}
