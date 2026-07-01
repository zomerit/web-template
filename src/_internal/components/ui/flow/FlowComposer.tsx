import { type AiModel } from '@internal/types'
import { ChatComposer, IconButton, TierPicker } from '../index'
import { Add } from '@internal/ui/icons'
const s = {
  root: 'shrink-0 bg-muted border-t border-border',
  inner: 'mx-auto w-full max-w-[760px] flex items-center gap-2 px-4 py-3',
  input: 'min-w-0 flex-1',
  actions: 'flex items-center gap-2 shrink-0',
}

/** Free-form input with optional model selector at the bottom. */
export function FlowComposer({
  onSend,
  placeholder = 'Message the agent…',
  model,
  onModelChange,
  value,
  onChange,
}: {
  onSend: (text: string) => void
  placeholder?: string
  model?: AiModel
  onModelChange?: (model: AiModel) => void
  value?: string
  onChange?: (value: string) => void
}) {
  return (
    <div className={s.root}>
      <div className={s.inner}>
        {model && onModelChange && <IconButton icon={Add} size="sm" aria-label="Add" />}
        <div className={s.input}>
          <ChatComposer
            onSend={onSend}
            showEmoji={false}
            placeholder={placeholder}
            singleRow
            value={value}
            onChange={onChange}
          />
        </div>
        {model && onModelChange && (
          <div className={s.actions}>
            <TierPicker value={model} onChange={onModelChange} />
          </div>
        )}
      </div>
    </div>
  )
}
