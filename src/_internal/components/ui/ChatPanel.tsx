import type { ChatMessage } from '@internal/types'
import type { ReactNode } from 'react'
import { useEffect, useRef } from 'react'
import { ChatComposer } from './ChatComposer'
import { MessageBubble } from './MessageBubble'
import { ScrollArea } from './ScrollArea'

interface Props {
  messages: ChatMessage[]
  onSend: (text: string) => void
  emptyText?: string
  placeholder?: string
  toolbar?: ReactNode
  showEmoji?: boolean
  onCreateTask?: (message: ChatMessage) => void
}

const s = {
  root: 'flex flex-col h-full',
  messages: 'flex-1 min-h-0 px-4',
  messageList: 'flex flex-col gap-2 py-3',
  empty: 'flex items-center justify-center h-full text-sm text-zinc-400 dark:text-zinc-500 px-6 text-center',
}

export function ChatPanel({
  messages,
  onSend,
  emptyText = 'No messages yet',
  placeholder,
  toolbar,
  showEmoji,
  onCreateTask,
}: Props) {
  const bottomRef = useRef<HTMLDivElement>(null)

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: 'smooth' })
  }, [messages.length])

  return (
    <div className={s.root}>
      <ScrollArea className={s.messages}>
        {messages.length === 0 ? (
          <div className={s.empty}>{emptyText}</div>
        ) : (
          <div className={s.messageList}>
            {messages.map((msg) => (
              <MessageBubble key={msg.id} message={msg} isOwn={msg.sender === 'user'} onCreateTask={onCreateTask} />
            ))}
            <div ref={bottomRef} />
          </div>
        )}
      </ScrollArea>

      <ChatComposer onSend={onSend} showEmoji={showEmoji} placeholder={placeholder} toolbar={toolbar} />
    </div>
  )
}
