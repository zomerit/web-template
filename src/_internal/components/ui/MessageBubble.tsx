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

function toolVerb(name: string): string {
  switch (name) {
    case 'list_files':
    case 'LS':
      return 'Listed'
    case 'read_file':
    case 'Read':
      return 'Read'
    case 'write_file':
    case 'Write':
      return 'Wrote'
    case 'edit_file':
    case 'Edit':
    case 'MultiEdit':
      return 'Edited'
    case 'move_file':
      return 'Moved'
    case 'delete_file':
    case 'delete_dir':
      return 'Deleted'
    case 'create_dir':
      return 'Created'
    case 'Glob':
    case 'Grep':
      return 'Searched'
    case 'bash':
      return 'Ran'
    case 'run_sql':
      return 'Queried'
    default:
      return name
  }
}

function toolPath(tc: ToolCall): string {
  if (tc.name === 'list_files') return String(tc.input.dir || '/')
  if (['read_file', 'write_file', 'edit_file', 'delete_file', 'create_dir', 'delete_dir'].includes(tc.name))
    return String(tc.input.path ?? '')
  if (tc.name === 'move_file') return `${String(tc.input.path ?? '')} → ${String(tc.input.new_path ?? '')}`
  if (['Read', 'Write', 'Edit', 'MultiEdit'].includes(tc.name)) return String(tc.input.file_path ?? tc.input.path ?? '')
  if (tc.name === 'LS') return String(tc.input.path ?? '/')
  if (tc.name === 'Glob') return String(tc.input.pattern ?? '')
  if (tc.name === 'Grep') return String(tc.input.pattern ?? tc.input.query ?? '')
  if (tc.name === 'bash') {
    // The chat log is the technical view — show the command; the Flow shows the friendly description.
    const cmd = String(tc.input.command ?? '')
    return cmd.length > 80 ? `${cmd.slice(0, 80)}…` : cmd
  }
  if (tc.name === 'run_sql') {
    // Same split as bash: raw SQL in the chat log, friendly description in the Flow.
    const sql = String(tc.input.sql ?? '').replace(/\s+/g, ' ')
    return sql.length > 80 ? `${sql.slice(0, 80)}…` : sql
  }
  return tc.name
}

const s = {
  row: (own: boolean) => cn('group flex flex-col', own ? 'items-start' : 'items-start'),
  bubble: (own: boolean) =>
    cn(
      'text-base leading-relaxed break-words select-text',
      own
        ? 'font-mono text-[12px] text-success py-0.5 max-w-[95%] whitespace-pre-wrap'
        : 'text-zinc-900 dark:text-zinc-100 w-full'
    ),
  footer: (own: boolean) =>
    cn(
      'flex items-center gap-1 mt-0.5 px-1 opacity-0 group-hover:opacity-100 transition-opacity duration-150',
      own ? 'justify-start' : 'justify-start'
    ),
  time: 'text-[10px] text-zinc-400 dark:text-zinc-500',
  copyBtn: 'rounded p-0.5 cursor-pointer text-zinc-400 hover:text-zinc-600 dark:text-zinc-500 dark:hover:text-zinc-300',
  cursor: 'inline-block w-1.5 h-3.5 ml-0.5 align-middle bg-zinc-400 dark:bg-zinc-500 animate-pulse',
  dots: 'flex items-center gap-0.5 mt-2',
  dot: (delay: string) => cn('w-1.5 h-1.5 rounded-full bg-zinc-400 dark:bg-zinc-500 animate-bounce', delay),
  tools: {
    block:
      'mb-3 rounded-lg border border-zinc-200 dark:border-zinc-700 bg-zinc-50 dark:bg-zinc-800/60 text-xs overflow-hidden',
    trigger:
      'flex w-full items-center gap-1.5 px-3 py-2 text-left text-zinc-400 dark:text-zinc-500 hover:text-zinc-600 dark:hover:text-zinc-300 transition-colors',
    summary: 'flex-1 font-medium',
    liveDot: 'w-1.5 h-1.5 rounded-full bg-blue-500 animate-pulse shrink-0',
    listBordered: 'border-t border-zinc-200 dark:border-zinc-700 divide-y divide-zinc-100 dark:divide-zinc-700/60',
    item: 'flex items-center gap-2 px-3 py-1.5 text-zinc-500 dark:text-zinc-400',
    itemVerb: 'w-12 shrink-0 font-medium text-zinc-600 dark:text-zinc-300',
    itemPath: 'font-mono text-[11px] truncate text-zinc-500 dark:text-zinc-400',
  },
  preview: {
    box: (status: PreviewBoxStatus) =>
      cn(
        'flex flex-col items-center justify-center gap-1.5 w-[100px] h-[100px] rounded-2xl mb-3 text-center transition-colors duration-500',
        status === 'ready'
          ? 'bg-green-100 dark:bg-green-950/40 text-green-700 dark:text-green-400'
          : status === 'failed'
            ? 'bg-red-100 dark:bg-red-950/40 text-red-700 dark:text-red-400'
            : 'bg-orange-100 dark:bg-orange-950/40 text-orange-700 dark:text-orange-400'
      ),
    icon: (building: boolean) => cn(building && 'animate-spin'),
    label: 'text-[10px] font-medium leading-tight px-1.5',
  },
  blocked: {
    card: 'mb-3 rounded-lg border border-amber-200 dark:border-amber-800/60 bg-amber-50 dark:bg-amber-950/30 p-3 flex flex-col gap-2',
    header: 'flex items-center gap-1.5 text-amber-700 dark:text-amber-400 font-medium text-xs',
    reason: 'text-xs text-zinc-600 dark:text-zinc-400',
    domain:
      'text-[10px] font-mono bg-amber-100 dark:bg-amber-900/40 text-amber-800 dark:text-amber-300 px-1.5 py-0.5 rounded',
    actions: 'flex items-center gap-2 flex-wrap',
    btn: 'text-[11px] font-medium px-2.5 py-1 rounded-md border border-zinc-300 dark:border-zinc-600 bg-white dark:bg-zinc-800 text-zinc-700 dark:text-zinc-200 hover:bg-zinc-50 dark:hover:bg-zinc-700 transition-colors cursor-pointer',
    expertBtn:
      'text-[11px] font-medium px-2.5 py-1 rounded-md bg-primary text-primary-foreground hover:opacity-90 transition-opacity cursor-pointer',
  },
  hint: {
    pill: 'inline-flex items-center gap-1 text-[11px] px-2 py-0.5 rounded-full bg-blue-50 dark:bg-blue-950/40 text-blue-700 dark:text-blue-400 border border-blue-200 dark:border-blue-800/60 mb-2',
  },
  attachments: 'mb-2',
  notice:
    'inline-flex items-center text-[11px] px-2 py-0.5 rounded-full bg-zinc-100 dark:bg-zinc-800 text-zinc-500 dark:text-zinc-400 border border-zinc-200 dark:border-zinc-700 my-2',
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

type PreviewBoxStatus = 'building' | 'ready' | 'failed'

function ToolCallBlock({ toolCalls }: { toolCalls: ToolCall[] }) {
  // Render each tool call as a simple one-line log entry (no collapsible block).
  // Reads and edits show as brief status lines, keeping the chat clean.
  const lines = toolCalls
    // Skip search/verify operations, suggest_ui_action (its own tip card), and
    // request_expert (its own Flow box carrying the handoff offer).
    .filter(
      (tc) =>
        !['Glob', 'Grep', 'glob_files', 'grep_files', 'run_command', 'suggest_ui_action', 'request_expert'].includes(
          tc.name
        )
    )
    .map((tc, i) => {
      const verb = toolVerb(tc.name)
      const path = toolPath(tc)
      return (
        <div key={i} className="font-mono text-[12px] text-muted-foreground py-0.5">
          {verb} {path}
        </div>
      )
    })

  if (lines.length === 0) return null
  return <div className="flex flex-col gap-0 mb-2">{lines}</div>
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
}: {
  parts: MessagePart[]
  streaming?: boolean
  onNavigate?: (href: string) => void
}) {
  // Only the trailing text part is still growing — fade its words in while the
  // turn streams; every earlier part is settled and renders as full markdown.
  const lastTextIdx = parts.reduce((idx, p, i) => (p.type === 'text' && p.content ? i : idx), -1)
  return (
    <>
      {parts.map((part, i) =>
        part.type === 'tools' ? (
          <ToolCallBlock key={i} toolCalls={part.toolCalls} />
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

type ForwardTarget = { kind: 'member' } | { kind: 'expert' }

interface Props {
  message: ChatMessage & {
    loading?: boolean
    toolCalls?: ToolCall[]
    parts?: MessagePart[]
    previewStatus?: PreviewBoxStatus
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
}

export function MessageBubble({ message, isOwn, onCreateTask, onForwardTask, onNavigate, showTime = true }: Props) {
  const own = isOwn ?? message.sender === 'user'
  const streaming = message.sender === 'ai' && message.loading
  const hasTools = (message.toolCalls?.length ?? 0) > 0
  const hasBlocked = (message.blocked?.length ?? 0) > 0
  const hasHints = (message.hints?.length ?? 0) > 0
  const attachments = message.attachments ?? []
  const canCreateTask = Boolean(!own && onCreateTask && !streaming && message.content)

  return (
    <div className={s.row(own)}>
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
                    Action blocked — expert needed
                    <span className={s.blocked.domain}>{b.requiredDomain}</span>
                  </div>
                  <div className={s.blocked.reason}>{b.reason}</div>
                  {onForwardTask && (
                    <div className={s.blocked.actions}>
                      <button className={s.blocked.btn} onClick={() => onForwardTask(b.taskId, { kind: 'member' })}>
                        Forward to colleague
                      </button>
                      <button
                        className={s.blocked.expertBtn}
                        onClick={() => onForwardTask(b.taskId, { kind: 'expert' })}
                      >
                        Contact Sapilon expert
                      </button>
                    </div>
                  )}
                </div>
              ))}
            {message.parts && message.parts.length > 0 ? (
              <MessageParts parts={message.parts} streaming={streaming} onNavigate={onNavigate} />
            ) : (
              <>
                {hasTools && <ToolCallBlock toolCalls={message.toolCalls!} />}
                {message.content ? <Markdown content={message.content} animate={streaming} /> : null}
              </>
            )}
          </>
        )}
      </div>
      {(showTime || canCreateTask) && (
        <TooltipProvider>
          <div className={s.footer(own)}>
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
