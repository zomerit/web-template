import { type ReactNode } from 'react'
import { cn } from '../../lib'
import { IconButton } from './IconButton'
import { useEffect, useLayoutEffect, useRef, useState } from 'react'
import { ArrowUpward, Emoticon } from '@internal/ui/icons'
interface Props {
  onSend: (text: string) => void
  showEmoji?: boolean
  placeholder?: string
  toolbar?: ReactNode
  singleRow?: boolean
  value?: string
  onChange?: (value: string) => void
  /** Blocks sending while something the message depends on isn't ready (e.g. an upload in flight). */
  sendDisabled?: boolean
  /**
   * Lets an empty box be sent, for when the message carries something other
   * than text (a staged task, a form) and typing is optional.
   */
  allowEmpty?: boolean
}

const s = {
  root: (singleRow: boolean) => cn('shrink-0', singleRow ? 'w-full' : 'px-4 pb-4 pt-2'),
  box: (singleRow: boolean) =>
    cn(
      'rounded-2xl border border-zinc-200 dark:border-zinc-700 bg-white dark:bg-zinc-900 focus-within:border-zinc-300 dark:focus-within:border-zinc-600 transition-colors duration-150',
      singleRow ? 'min-h-12 flex items-end gap-2 pl-4 pr-2 py-2' : 'flex flex-col'
    ),
  input: (singleRow: boolean) =>
    cn(
      'resize-none text-sm bg-transparent text-zinc-900 dark:text-zinc-100 placeholder:text-zinc-400 dark:placeholder:text-zinc-500 outline-none leading-5 w-full',
      singleRow ? 'h-8 max-h-28 py-1.5 overflow-y-auto' : 'px-4 pt-3 pb-3 max-h-40 overflow-y-auto'
    ),
  divider: 'h-px mx-4 bg-zinc-100 dark:bg-zinc-800 shrink-0',
  bar: 'flex items-center gap-1 px-2.5 pb-2.5 pt-2',
  leftActions: 'flex items-center gap-0.5',
  spacer: 'flex-1',
  send: (hasText: boolean) =>
    cn(
      'flex items-center justify-center w-7 h-7 rounded-full transition-colors shrink-0 cursor-pointer',
      hasText
        ? 'bg-blue-500 hover:bg-blue-600 text-white'
        : 'bg-zinc-100 dark:bg-zinc-800 text-zinc-300 dark:text-zinc-600 pointer-events-none'
    ),
}

export function ChatComposer({
  onSend,
  showEmoji = true,
  placeholder = 'Message…',
  toolbar,
  singleRow = false,
  value: externalValue,
  onChange: externalOnChange,
  sendDisabled = false,
  allowEmpty = false,
}: Props) {
  const isControlled = externalValue !== undefined
  const [localText, setLocalText] = useState('')
  const text = isControlled ? externalValue : localText
  const ref = useRef<HTMLTextAreaElement>(null)

  const setText = (v: string) => {
    if (isControlled) externalOnChange?.(v)
    else setLocalText(v)
  }

  // Autosize off the current value rather than off the input event, so the box
  // also grows for text that never went through the keyboard: a paste, or a
  // value the host app pushed in (e.g. a task description sent to the agent).
  // Shrinking back after send is the same code path.
  const maxHeight = singleRow ? 112 : 160
  const resize = () => {
    const el = ref.current
    if (!el) return
    // An empty box is sized by its class. Measuring it instead would be wrong
    // whenever this runs before the stylesheet has applied — with the flex
    // parent still stretching, a bare `height: auto` reports the container's
    // height and locks the empty composer open at max height.
    if (!el.value) {
      el.style.height = ''
      return
    }
    el.style.height = 'auto'
    el.style.height = `${Math.min(el.scrollHeight, maxHeight)}px`
  }
  useLayoutEffect(resize, [text, maxHeight])
  // Text metrics change when the web font swaps in, after the first layout
  // pass — re-measure so a box that mounted with content isn't left mis-sized.
  useEffect(() => {
    void document.fonts?.ready.then(resize)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  const canSend = (allowEmpty || text.trim().length > 0) && !sendDisabled

  const submit = () => {
    const value = text.trim()
    if (!canSend) return
    onSend(value)
    setText('')
  }

  const handleKeyDown = (e: React.KeyboardEvent<HTMLTextAreaElement>) => {
    if (e.key === 'Enter' && !e.shiftKey && !e.ctrlKey && !e.metaKey) {
      e.preventDefault()
      submit()
    }
  }

  return (
    <div className={s.root(singleRow)}>
      <div className={s.box(singleRow)}>
        <textarea
          ref={ref}
          rows={1}
          value={text}
          onChange={(e) => setText(e.target.value)}
          onKeyDown={handleKeyDown}
          placeholder={placeholder}
          className={s.input(singleRow)}
        />
        {singleRow ? (
          <IconButton className={s.send(canSend)} onClick={submit} icon={ArrowUpward} iconSize="xs" aria-label="Send" />
        ) : (
          <>
            <div className={s.divider} />
            <div className={s.bar}>
              <div className={s.leftActions}>
                {showEmoji && <IconButton icon={Emoticon} size="sm" aria-label="Emoji" />}
              </div>
              <div className={s.spacer} />
              {toolbar}
              <IconButton className={s.send(canSend)} onClick={submit} icon={ArrowUpward} iconSize="xs" />
            </div>
          </>
        )}
      </div>
    </div>
  )
}
