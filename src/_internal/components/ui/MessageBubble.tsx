import {
  type BlockedRecord,
  type ChatMessage,
  type HintRecord,
  type MessagePart,
  type ToolCall,
  type UiTip,
} from '@internal/types'
import { cn } from '../../lib'
import { AttachmentChips } from './AttachmentChips'
import { Icon } from './Icon'
import { IconButton } from './IconButton'
import { Markdown } from './Markdown'
import { Tooltip, TooltipProvider } from './Tooltip'
import { AddTask, OpenInNew } from '@internal/ui/icons'

function formatTime(ts: number): string {
  const d = new Date(ts)
  return `${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`
}

/**
 * How one tool call reads in the log: a verb and what it acted on (`Read` `src/app.ts`).
 * Tool names are the host app's vocabulary, so it supplies the wording; return `null` for a call
 * the log should skip (one shown elsewhere, or not worth a line).
 */
export type ToolCallDescription = { verb: string; target?: string }
export type DescribeToolCall = (toolCall: ToolCall) => ToolCallDescription | null

/** Without a describer, every call is listed by its raw tool name. */
const describeByName: DescribeToolCall = (toolCall) => ({ verb: toolCall.name })

/** Copy for the card shown when a message carries `blocked` records. */
export type BlockedLabels = {
  title?: string
  forwardToMember?: string
  forwardToExpert?: string
}

const DEFAULT_BLOCKED_LABELS: Required<BlockedLabels> = {
  title: 'Action blocked',
  forwardToMember: 'Forward to colleague',
  forwardToExpert: 'Contact an expert',
}

export type ForwardTarget = { kind: 'member' } | { kind: 'expert' }

const s = {
  row: 'group flex flex-col items-start',
  bubble: (own: boolean) =>
    cn(
      'text-base leading-relaxed break-words select-text',
      own ? 'font-mono text-[12px] text-success py-0.5 max-w-[95%] whitespace-pre-wrap' : 'text-foreground w-full'
    ),
  footer:
    'flex items-center justify-start gap-1 mt-0.5 px-1 opacity-0 group-hover:opacity-100 transition-opacity duration-150',
  time: 'text-[10px] text-subtle-foreground',
  copyBtn: 'rounded p-0.5 cursor-pointer text-subtle-foreground hover:text-foreground',
  toolLog: {
    root: 'flex flex-col gap-0 mb-2',
    line: 'font-mono text-[12px] text-muted-foreground py-0.5',
  },
  blocked: {
    card: 'mb-3 rounded-lg border border-warning-border bg-warning-subtle p-3 flex flex-col gap-2',
    header: 'flex items-center gap-1.5 text-warning-subtle-foreground font-medium text-xs',
    reason: 'text-xs text-muted-foreground',
    domain: 'text-[10px] font-mono bg-warning/15 text-warning-subtle-foreground px-1.5 py-0.5 rounded',
    actions: 'flex items-center gap-2 flex-wrap',
    btn: 'text-[11px] font-medium px-2.5 py-1 rounded-md border border-border-strong bg-surface-raised text-foreground hover:bg-muted transition-colors cursor-pointer',
    expertBtn:
      'text-[11px] font-medium px-2.5 py-1 rounded-md bg-primary text-primary-foreground hover:opacity-90 transition-opacity cursor-pointer',
  },
  hint: {
    pill: 'inline-flex items-center gap-1 text-[11px] px-2 py-0.5 rounded-full bg-primary-subtle text-primary-subtle-foreground border border-primary-border mb-2',
  },
  attachments: 'mb-2',
  notice:
    'inline-flex items-center text-[11px] px-2 py-0.5 rounded-full bg-muted text-muted-foreground border border-border dark:border-border-strong my-2',
  tip: {
    card: 'my-3 rounded-lg border border-border bg-surface-sunken p-3 flex flex-col gap-2',
    title: 'text-xs font-semibold text-foreground',
    body: 'text-xs text-muted-foreground',
    btn: 'self-start inline-flex items-center gap-1.5 text-[11px] font-medium px-2.5 py-1 rounded-md bg-primary text-primary-foreground hover:opacity-90 transition-opacity cursor-pointer',
  },
}

/** Copy for inline `notice` parts — same register as the preview-status chips (RFC 0059 §3.5). */
const NOTICE_TEXT: Record<'compaction', string> = {
  compaction: 'Summarized earlier work to keep going',
}

function ToolCallBlock({ toolCalls, describe }: { toolCalls: ToolCall[]; describe: DescribeToolCall }) {
  // Render each tool call as a simple one-line log entry (no collapsible block),
  // keeping the chat clean.
  const lines = toolCalls.flatMap((tc, i) => {
    const description = describe(tc)
    if (!description) return []
    return (
      <div key={i} className={s.toolLog.line}>
        {description.target ? `${description.verb} ${description.target}` : description.verb}
      </div>
    )
  })

  if (lines.length === 0) return null
  return <div className={s.toolLog.root}>{lines}</div>
}

/**
 * A "do this over there" card. Routing is the app's job — without `onNavigate`
 * the card still renders (and still explains the step), just without a button.
 */
function TipCard({ tip, onNavigate }: { tip: UiTip; onNavigate?: (href: string) => void }) {
  return (
    <div className={s.tip.card}>
      <div className={s.tip.title}>{tip.title}</div>
      <div className={s.tip.body}>{tip.body}</div>
      {onNavigate && (
        <button className={s.tip.btn} onClick={() => onNavigate(tip.href)}>
          <Icon icon={OpenInNew} size="xs" />
          {tip.actionLabel}
        </button>
      )}
    </div>
  )
}

/** Renders the turn's text/tool-call log in arrival order (true incremental log). */
function MessageParts({
  parts,
  streaming,
  onNavigate,
  describeToolCall,
}: {
  parts: MessagePart[]
  streaming?: boolean
  onNavigate?: (href: string) => void
  describeToolCall: DescribeToolCall
}) {
  // Only the trailing text part is still growing — fade its words in while the
  // turn streams; every earlier part is settled and renders as full markdown.
  const lastTextIdx = parts.reduce((idx, p, i) => (p.type === 'text' && p.content ? i : idx), -1)
  return (
    <>
      {parts.map((part, i) =>
        part.type === 'tools' ? (
          <ToolCallBlock key={i} toolCalls={part.toolCalls} describe={describeToolCall} />
        ) : part.type === 'notice' ? (
          <div key={i} className={s.notice}>
            {NOTICE_TEXT[part.notice]}
          </div>
        ) : part.type === 'tip' ? (
          <TipCard key={i} tip={part.tip} onNavigate={onNavigate} />
        ) : part.content ? (
          <Markdown key={i} content={part.content} animate={streaming && i === lastTextIdx} />
        ) : null
      )}
    </>
  )
}

interface Props {
  message: ChatMessage & {
    loading?: boolean
    toolCalls?: ToolCall[]
    parts?: MessagePart[]
    blocked?: BlockedRecord[]
    hints?: HintRecord[]
  }
  isOwn?: boolean
  onCreateTask?: (message: ChatMessage) => void
  onForwardTask?: (taskId: string, target: ForwardTarget) => void
  /** Routes a tip card's action. Omit and tip cards render without their button. */
  onNavigate?: (href: string) => void
  /** Show the message's send time under the bubble. Off for logs read as one stream. */
  showTime?: boolean
  /** Wording for each tool-call log line. Default: the raw tool name. */
  describeToolCall?: DescribeToolCall
  /** Copy for the blocked-action card; each label falls back to a neutral default. */
  blockedLabels?: BlockedLabels
}

export function MessageBubble({
  message,
  isOwn,
  onCreateTask,
  onForwardTask,
  onNavigate,
  showTime = true,
  describeToolCall = describeByName,
  blockedLabels,
}: Props) {
  const own = isOwn ?? message.sender === 'user'
  const streaming = message.sender === 'ai' && message.loading
  const hasTools = (message.toolCalls?.length ?? 0) > 0
  const hasBlocked = (message.blocked?.length ?? 0) > 0
  const hasHints = (message.hints?.length ?? 0) > 0
  const attachments = message.attachments ?? []
  const canCreateTask = Boolean(!own && onCreateTask && !streaming && message.content)
  const labels = { ...DEFAULT_BLOCKED_LABELS, ...blockedLabels }

  return (
    <div className={s.row}>
      <div className={s.bubble(own)}>
        {attachments.length > 0 && (
          <AttachmentChips
            className={s.attachments}
            attachments={attachments.map((a) => ({
              key: a.id,
              name: a.name,
              size: a.size,
              previewUrl: a.previewUrl,
            }))}
          />
        )}
        {own ? (
          message.content
        ) : (
          <>
            {hasHints &&
              message.hints!.map((h, i) => (
                <div key={i} className={s.hint.pill}>
                  <span className="font-semibold">{h.capability}</span>
                  {' — '}
                  {h.message}
                </div>
              ))}
            {hasBlocked &&
              message.blocked!.map((b, i) => (
                <div key={i} className={s.blocked.card}>
                  <div className={s.blocked.header}>
                    {labels.title}
                    <span className={s.blocked.domain}>{b.requiredDomain}</span>
                  </div>
                  <div className={s.blocked.reason}>{b.reason}</div>
                  {onForwardTask && (
                    <div className={s.blocked.actions}>
                      <button className={s.blocked.btn} onClick={() => onForwardTask(b.taskId, { kind: 'member' })}>
                        {labels.forwardToMember}
                      </button>
                      <button
                        className={s.blocked.expertBtn}
                        onClick={() => onForwardTask(b.taskId, { kind: 'expert' })}
                      >
                        {labels.forwardToExpert}
                      </button>
                    </div>
                  )}
                </div>
              ))}
            {message.parts && message.parts.length > 0 ? (
              <MessageParts
                parts={message.parts}
                streaming={streaming}
                onNavigate={onNavigate}
                describeToolCall={describeToolCall}
              />
            ) : (
              <>
                {hasTools && <ToolCallBlock toolCalls={message.toolCalls!} describe={describeToolCall} />}
                {message.content ? <Markdown content={message.content} animate={streaming} /> : null}
              </>
            )}
          </>
        )}
      </div>
      {(showTime || canCreateTask) && (
        <TooltipProvider>
          <div className={s.footer}>
            {showTime && <span className={s.time}>{formatTime(message.createdAt)}</span>}
            {canCreateTask && (
              <Tooltip content="Create task" side="top">
                <IconButton
                  className={s.copyBtn}
                  onClick={() => onCreateTask!(message)}
                  aria-label="Create task from message"
                  icon={AddTask}
                  iconSize="xs"
                />
              </Tooltip>
            )}
          </div>
        </TooltipProvider>
      )}
    </div>
  )
}
