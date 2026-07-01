import { useState } from 'react'
import { cn } from '../../lib'
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from './AlertDialog'

type Props = {
  open: boolean
  onOpenChange: (open: boolean) => void
  /** Dialog title, e.g. "Delete project" */
  title: string
  /** Descriptive message shown below the title */
  description: string
  /** The exact string the user must type to unlock the delete button */
  confirmName: string
  /** Called when the user confirms deletion */
  onConfirm: () => void
  /** Show a loading state on the delete button */
  loading?: boolean
  /** Label for the destructive action button (default: "Delete") */
  confirmLabel?: string
}

const s = {
  field: 'flex flex-col gap-1.5 mt-4',
  label: 'text-sm text-muted-foreground',
  name: 'font-semibold text-foreground',
  input: (match: boolean) =>
    cn(
      'h-9 w-full rounded-lg border px-3 text-sm outline-none transition',
      'bg-white dark:bg-zinc-900 text-zinc-900 dark:text-zinc-100 placeholder:text-zinc-400',
      match
        ? 'border-red-400 dark:border-red-500 focus:ring-2 focus:ring-red-400/30'
        : 'border-zinc-200 dark:border-zinc-700 focus:ring-2 focus:ring-blue-500/30 focus:border-blue-500'
    ),
  action: (enabled: boolean) => cn('transition-opacity duration-150', !enabled && 'opacity-40'),
}

export function ConfirmDeleteDialog({
  open,
  onOpenChange,
  title,
  description,
  confirmName,
  onConfirm,
  loading = false,
  confirmLabel = 'Delete',
}: Props) {
  const [typed, setTyped] = useState('')
  const matches = typed === confirmName

  const handleOpenChange = (next: boolean) => {
    if (!next) setTyped('')
    onOpenChange(next)
  }

  return (
    <AlertDialog open={open} onOpenChange={handleOpenChange}>
      <AlertDialogContent>
        <AlertDialogHeader>
          <AlertDialogTitle>{title}</AlertDialogTitle>
          <AlertDialogDescription>{description}</AlertDialogDescription>
        </AlertDialogHeader>

        <div className={s.field}>
          <label className={s.label}>
            Type <span className={s.name}>{confirmName}</span> to confirm
          </label>
          <input
            className={s.input(matches)}
            value={typed}
            onChange={(e) => setTyped(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Enter' && matches && !loading) onConfirm()
            }}
            autoFocus
            autoComplete="off"
            spellCheck={false}
          />
        </div>

        <AlertDialogFooter>
          <AlertDialogCancel>Cancel</AlertDialogCancel>
          <AlertDialogAction className={s.action(matches)} onClick={onConfirm} disabled={!matches || loading}>
            {loading ? 'Deleting…' : confirmLabel}
          </AlertDialogAction>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  )
}
