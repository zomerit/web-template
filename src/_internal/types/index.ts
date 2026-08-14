export type MessageType = 'text' | 'file'
export type MessageSender = 'user' | 'contact' | 'ai'
export type ChatMessage = {
  id: string
  content: string
  type: MessageType
  sender: MessageSender
  senderName?: string
  createdAt: number
  /** Files the user attached to this message (EDD 0075). */
  attachments?: MessageAttachment[]
}
export type AiModel = 'quick' | 'standard' | 'deep'

/** A file attached to a sent message — a stored reference, not the bytes. */
export type MessageAttachment = {
  id: string
  name: string
  size: number
  /** Image source for the thumbnail — a local object URL while the tab lives, a presigned view URL after a reload. */
  previewUrl?: string
}

/**
 * A file attached in the composer but not sent yet. `id` exists only once the
 * upload is registered; `key` identifies the chip for the whole of its life.
 */
export type ComposerAttachment = {
  key: string
  id?: string
  name: string
  size: number
  status: 'uploading' | 'ready' | 'failed'
  error?: string
  /** Local object URL for image files, shown as a thumbnail while the file is staged. */
  previewUrl?: string
}

export type ToolCall = {
  name: string
  input: Record<string, unknown>
}

/**
 * An inline card pointing the user at the app screen built for a step the AI
 * deliberately did not do in code — picking an icon, choosing colors. The app
 * resolves `href`/`actionLabel` from its own routes; the kit only renders.
 */
export type UiTip = {
  title: string
  body: string
  actionLabel: string
  href: string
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
  /** A "do this over there" card with a button that routes to the right screen. */
  | { type: 'tip'; tip: UiTip }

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
