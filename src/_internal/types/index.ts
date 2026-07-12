export type MessageType = 'text' | 'file'
export type MessageSender = 'user' | 'contact' | 'ai'
export type ChatMessage = {
  id: string
  content: string
  type: MessageType
  sender: MessageSender
  senderName?: string
  createdAt: number
}
export type AiModel = 'quick' | 'standard' | 'deep'

export type ToolCall = {
  name: string
  input: Record<string, unknown>
}

/**
 * One ordered entry in an AI turn's log: a run of plain text, or a group of
 * adjacent tool calls. Rendered in arrival order so the turn reads as an
 * incremental, append-only log rather than "all tools, then all text".
 */
export type MessagePart =
  | { type: 'text'; content: string }
  | { type: 'tools'; toolCalls: ToolCall[] }
  /** Inline status marker, e.g. earlier work was summarized to free context (RFC 0059). */
  | { type: 'notice'; notice: 'compaction' }

export type BlockedRecord = {
  capability: string
  requiredDomain: string
  reason: string
  taskId: string
}

export type HintRecord = {
  capability: string
  message: string
}

export type DeepReadonly<T> = {
  readonly [K in keyof T]: T[K] extends object ? DeepReadonly<T[K]> : T[K]
}

// Widens leaf values to string/function, preserves structure
export type DeepShape<T> = {
  readonly [K in keyof T]: T[K] extends (...args: infer A) => string
    ? (...args: A) => string
    : T[K] extends object
      ? DeepShape<T[K]>
      : string
}
