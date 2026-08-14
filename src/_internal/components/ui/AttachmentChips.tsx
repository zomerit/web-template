import { cn } from '../../lib'
import { Icon } from './Icon'
import { Spinner } from './Spinner'
import { AttachFile, Close } from '@internal/ui/icons'

const s = {
  row: 'flex flex-wrap items-center gap-1.5',
  chip: (failed: boolean) =>
    cn(
      'inline-flex items-center gap-1.5 max-w-[220px] pl-2 pr-1 py-1 rounded-lg border text-xs',
      failed ? 'border-destructive/40 bg-destructive/10 text-destructive' : 'border-border bg-muted text-foreground'
    ),
  name: 'truncate',
  meta: 'text-muted-foreground shrink-0',
  remove: 'shrink-0 rounded p-0.5 text-muted-foreground hover:text-foreground transition-colors cursor-pointer',
  lead: 'shrink-0 text-muted-foreground',
  thumb: {
    root: 'relative size-14 shrink-0 rounded-lg border border-border bg-muted overflow-hidden',
    img: (uploading: boolean) =>
      cn('size-full object-cover transition-opacity', uploading ? 'opacity-40' : 'opacity-100'),
    spinner: 'absolute inset-0 flex items-center justify-center text-foreground',
    remove:
      'absolute top-0.5 right-0.5 rounded-full bg-black/55 p-0.5 text-white hover:bg-black/75 transition-colors cursor-pointer',
  },
}

export type AttachmentChipItem = {
  /** Stable identity for the chip — the pending key before upload, the file id after. */
  key: string
  name: string
  size: number
  status?: 'uploading' | 'ready' | 'failed'
  error?: string
  /** When set (and the file is an image), the attachment renders as a thumbnail instead of a name chip. */
  previewUrl?: string
}

function formatSize(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`
  if (bytes < 1024 * 1024) return `${Math.round(bytes / 1024)} KB`
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`
}

const IMAGE_EXTENSIONS = ['png', 'jpg', 'jpeg', 'gif', 'webp', 'avif', 'bmp', 'svg']

/** Whether a file name looks like an image — the only signal a persisted attachment ref carries. */
export function isImageFileName(name: string): boolean {
  const ext = name.split('.').pop()?.toLowerCase()
  return !!ext && IMAGE_EXTENSIONS.includes(ext)
}

/**
 * Attached-file chips (EDD 0075). Shared by the composer (pending, removable)
 * and the sent-message bubble (settled, static) so both read as the same thing.
 * Images with a preview render as a thumbnail tile; everything else as a chip.
 */
export function AttachmentChips({
  attachments,
  onRemove,
  className,
}: {
  attachments: AttachmentChipItem[]
  /** Omit to render read-only chips (a sent message). */
  onRemove?: (key: string) => void
  className?: string
}) {
  if (attachments.length === 0) return null

  return (
    <div className={cn(s.row, className)}>
      {attachments.map((a) => {
        const failed = a.status === 'failed'
        // A failed upload stays a chip — the error text is what the user needs, not the picture.
        if (!failed && a.previewUrl && isImageFileName(a.name)) {
          const uploading = a.status === 'uploading'
          return (
            <span key={a.key} className={s.thumb.root} title={a.name}>
              <img src={a.previewUrl} alt={a.name} className={s.thumb.img(uploading)} />
              {uploading && (
                <span className={s.thumb.spinner}>
                  <Spinner size="sm" />
                </span>
              )}
              {onRemove && (
                <button
                  type="button"
                  className={s.thumb.remove}
                  aria-label={`Remove ${a.name}`}
                  onClick={() => onRemove(a.key)}
                >
                  <Icon icon={Close} size="xs" />
                </button>
              )}
            </span>
          )
        }

        return (
          <span key={a.key} className={s.chip(failed)} title={a.error ?? a.name}>
            {a.status === 'uploading' ? (
              <Spinner size="sm" className={s.lead} />
            ) : (
              <Icon icon={AttachFile} size="xs" className={s.lead} />
            )}
            <span className={s.name}>{a.name}</span>
            <span className={s.meta}>{failed ? (a.error ?? 'Failed') : formatSize(a.size)}</span>
            {onRemove && (
              <button
                type="button"
                className={s.remove}
                aria-label={`Remove ${a.name}`}
                onClick={() => onRemove(a.key)}
              >
                <Icon icon={Close} size="xs" />
              </button>
            )}
          </span>
        )
      })}
    </div>
  )
}
