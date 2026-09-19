import { useFileInput } from '@internal/lib'
import { type ComposerAttachment } from '@internal/types'
import { Add } from '@internal/ui/icons'
import { useState } from 'react'
import { AttachmentChips, ChatComposer, FileInput, IconButton, Tooltip, TooltipProvider } from '../index'

const s = {
  // The composer is the bottom chrome of a full-bleed surface, so it owns the bottom inset the
  // way NavRibbon's flat bar does: the fill runs on into the home-indicator band (it is the same
  // `bg-muted` as the canvas above, so the band reads as more canvas, not a strip) while the
  // controls are pushed clear of the gesture strip. `--content-bottom-inset`, not `--safe-bottom`:
  // in an app whose nav is a compact bottom bar the composer has to clear that too.
  root: 'shrink-0 bg-muted border-t border-border [padding-bottom:var(--content-bottom-inset)]',
  // Three columns: the message box owns the centre one, so it sits in the middle
  // of the page whatever the side controls measure; those hug it from either side.
  inner: 'grid grid-cols-[1fr_minmax(0,640px)_1fr] items-center gap-x-2 gap-y-2 px-4 py-3',
  center: 'col-start-2 min-w-0',
  start: 'col-start-1 justify-self-end',
  input: (dragging: boolean) =>
    dragging
      ? 'col-start-2 min-w-0 rounded-lg ring-2 ring-primary ring-offset-2 ring-offset-muted'
      : 'col-start-2 min-w-0',
  actions: 'col-start-3 justify-self-start flex items-center gap-2',
  chips: 'col-start-2 min-w-0 px-1',
  attachOff: 'opacity-50 hover:bg-transparent hover:text-subtle-foreground',
  note: 'col-start-2 px-1 text-xs text-muted-foreground',
}

/**
 * The input that drives a flow: free-form text, optional attachments, and an
 * `actions` slot for whatever controls the host app puts beside the box (a model
 * picker, a mode toggle, …) — the kit takes no view on what those are.
 */
export function FlowComposer({
  onSend,
  placeholder = 'Send a message…',
  value,
  onChange,
  attachments = [],
  onFiles,
  onRemoveAttachment,
  allowAttachments = true,
  attachmentsDisabledReason,
  allowEmpty = false,
  banner,
  actions,
}: {
  onSend: (text: string) => void
  placeholder?: string
  value?: string
  onChange?: (value: string) => void
  /** Files staged for the next message (EDD 0075) — rendered as removable chips. */
  attachments?: ComposerAttachment[]
  /**
   * Called with files picked from the attach button or dropped on the message box.
   * Without it there is no attach affordance at all.
   */
  onFiles?: (files: File[]) => void
  onRemoveAttachment?: (key: string) => void
  /**
   * Lets the host app withdraw the attach affordance for the current mode without
   * unwiring `onFiles` (e.g. a mode that has no use for attachments).
   */
  allowAttachments?: boolean
  /**
   * Why attachments are off in the current mode. Given one, the attach button stays
   * on screen but explains itself instead of disappearing — a control that vanishes
   * reads as a bug, not as a mode.
   */
  attachmentsDisabledReason?: string
  /** Lets an empty box be sent — for when the turn carries something the host staged instead of text. */
  allowEmpty?: boolean
  /** Rendered above the chips, for whatever the host has staged for this turn (e.g. a task card). */
  banner?: React.ReactNode
  /** Controls rendered to the right of the message box. */
  actions?: React.ReactNode
}) {
  const { ref, open: browse } = useFileInput()
  const [dragging, setDragging] = useState(false)
  const [noteShown, setNoteShown] = useState(false)

  const canAttach = Boolean(onFiles) && allowAttachments
  // Attachments are wired but off for this mode: keep the button, say why.
  const showsWhyNoAttach = Boolean(onFiles) && !allowAttachments && Boolean(attachmentsDisabledReason)

  // An upload still in flight has no file id yet, so the message can't reference
  // it — hold the send until every chip has settled.
  const uploading = attachments.some((a) => a.status === 'uploading')

  const drop = (files: File[]) => {
    if (!canAttach || files.length === 0) return
    onFiles?.(files)
  }

  const refuse = () => {
    if (showsWhyNoAttach) setNoteShown(true)
  }

  return (
    <div className={s.root} data-component="FlowComposer">
      <div className={s.inner}>
        {banner && <div className={s.center}>{banner}</div>}
        {attachments.length > 0 && (
          <AttachmentChips
            className={s.chips}
            attachments={attachments.map((a) => ({
              key: a.key,
              name: a.name,
              size: a.size,
              status: a.status,
              error: a.error,
              previewUrl: a.previewUrl,
            }))}
            onRemove={onRemoveAttachment}
          />
        )}
        {canAttach && (
          <div className={s.start}>
            <IconButton icon={Add} size="sm" aria-label="Attach files" onClick={browse} />
            <FileInput ref={ref} multiple onFiles={drop} />
          </div>
        )}
        {showsWhyNoAttach && (
          <div className={s.start}>
            <TooltipProvider>
              <Tooltip content={attachmentsDisabledReason}>
                <IconButton
                  icon={Add}
                  size="sm"
                  aria-label="Attach files"
                  aria-disabled
                  className={s.attachOff}
                  onClick={refuse}
                />
              </Tooltip>
            </TooltipProvider>
          </div>
        )}
        <div
          className={s.input(dragging)}
          onDragOver={(e) => {
            if (!canAttach) return
            e.preventDefault()
            setDragging(true)
          }}
          onDragLeave={() => setDragging(false)}
          onDrop={(e) => {
            if (!canAttach) return refuse()
            e.preventDefault()
            setDragging(false)
            drop(Array.from(e.dataTransfer.files))
          }}
        >
          <ChatComposer
            onSend={onSend}
            showEmoji={false}
            placeholder={placeholder}
            singleRow
            value={value}
            onChange={onChange}
            sendDisabled={uploading}
            allowEmpty={allowEmpty}
          />
        </div>
        {actions && <div className={s.actions}>{actions}</div>}
        {showsWhyNoAttach && noteShown && (
          <p className={s.note} role="status">
            {attachmentsDisabledReason}
          </p>
        )}
      </div>
    </div>
  )
}
