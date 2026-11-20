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
import { kitMessages } from '@internal/lib'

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
      'h-9 pointer-coarse:min-h-11 w-full rounded-lg border px-3 text-sm outline-none transition',
      'bg-surface text-foreground placeholder:text-subtle-foreground',
      match
        ? 'border-destructive focus:ring-2 focus:ring-destructive'
        : 'border-input focus:ring-2 focus:ring-ring focus:border-ring'
    ),
  action: (enabled: boolean) => cn('transition-opacity duration-fast', !enabled && 'opacity-40'),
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
            {kitMessages().dialog.typeToConfirmBefore} <span className={s.name}>{confirmName}</span>{' '}
            {kitMessages().dialog.typeToConfirmAfter}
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
          <AlertDialogCancel>{kitMessages().common.cancel}</AlertDialogCancel>
          <AlertDialogAction className={s.action(matches)} onClick={onConfirm} disabled={!matches || loading}>
            {loading ? kitMessages().dialog.deleting : (confirmLabel ?? kitMessages().dialog.delete)}
          </AlertDialogAction>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  )
}
