import { type AiModel, type ComposerAttachment } from '@internal/types'
import { AttachmentChips, ChatComposer, IconButton, TierPicker } from '../index'
import { Add } from '@internal/ui/icons'
const s = {
  root: 'shrink-0 bg-muted border-t border-border',
  inner: 'mx-auto w-full max-w-[760px] flex flex-col gap-2 px-4 py-3',
  row: 'flex items-center gap-2',
  input: 'min-w-0 flex-1',
  actions: 'flex items-center gap-2 shrink-0',
  chips: 'px-1',
}

/** Free-form input with optional model selector at the bottom. */
export function FlowComposer({
  onSend,
  placeholder = 'Message the agent…',
  model,
  onModelChange,
  value,
  onChange,
  attachments = [],
  onAttachClick,
  onRemoveAttachment,
}: {
  onSend: (text: string) => void
  placeholder?: string
  model?: AiModel
  onModelChange?: (model: AiModel) => void
  value?: string
  onChange?: (value: string) => void
  /** Files staged for the next message (EDD 0075) — rendered as removable chips. */
  attachments?: ComposerAttachment[]
  /** Called by the "+" button. Without it the button stays inert, as before. */
  onAttachClick?: () => void
  onRemoveAttachment?: (key: string) => void
}) {
  // An upload still in flight has no file id yet, so the turn can't reference
  // it — hold the send until every chip has settled (Claude Code does the same).
  const uploading = attachments.some((a) => a.status === 'uploading')

  return (
    <div className={s.root}>
      <div className={s.inner}>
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
        <div className={s.row}>
          {model && onModelChange && (
            <IconButton icon={Add} size="sm" aria-label="Attach files" onClick={onAttachClick} />
          )}
          <div className={s.input}>
            <ChatComposer
              onSend={onSend}
              showEmoji={false}
              placeholder={placeholder}
              singleRow
              value={value}
              onChange={onChange}
              sendDisabled={uploading}
            />
          </div>
          {model && onModelChange && (
            <div className={s.actions}>
              <TierPicker value={model} onChange={onModelChange} />
            </div>
          )}
        </div>
      </div>
    </div>
  )
}
