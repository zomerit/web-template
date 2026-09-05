import { FILE_REF_PREFIX } from '@internal/constants'

/**
 * Matches a canonical file reference (RFC 0086 §4.1) anywhere in a string. Global, so
 * {@link fileRefsIn} can walk every match in a document in one pass.
 */
export const FILE_REF_PATTERN = /\/files\/([0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12})/gi

const FILE_REF_EXACT = new RegExp(`^${FILE_REF_PATTERN.source}$`, 'i')

export function fileRefFor(fileId: string): string {
  return `${FILE_REF_PREFIX}${fileId}`
}

/**
 * The file id a reference points to, or `null` if the string is not *exactly* one of ours.
 * Anchored on purpose — a URL that merely contains `/files/<uuid>` (an external host's path,
 * say) is not one of ours and must be left untouched.
 */
export function fileIdFrom(ref: string): string | null {
  const match = FILE_REF_EXACT.exec(ref)
  return match ? match[1] : null
}

/** Every file id referenced in a markdown document, deduped, in document order. */
export function fileRefsIn(markdown: string): string[] {
  const seen = new Set<string>()
  for (const match of markdown.matchAll(FILE_REF_PATTERN)) seen.add(match[1])
  return [...seen]
}
