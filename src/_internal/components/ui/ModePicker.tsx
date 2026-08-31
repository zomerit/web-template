import { type AiModel } from '@internal/types'
import type { AppIcon } from '@internal/ui/icons'
import { Memory, Waves, Bolt } from '@internal/ui/icons'
import { cn } from '../../lib'
import { IconButton } from './IconButton'
import { Tooltip } from './Tooltip'

const MODES: { value: AiModel; icon: AppIcon; label: string }[] = [
  { value: 'quick', icon: Bolt, label: 'Quick' },
  { value: 'standard', icon: Memory, label: 'Standard' },
  { value: 'deep', icon: Waves, label: 'Deep' },
]

const s = {
  root: 'flex items-center gap-1 rounded-full bg-zinc-100 p-1 dark:bg-zinc-800',
  option: (active: boolean, mode?: 'quick' | 'standard' | 'deep') =>
    cn(
      'size-10 flex items-center justify-center rounded-full transition-all duration-150 cursor-pointer',
      active
        ? mode === 'quick'
          ? 'bg-blue-500 text-white shadow-sm'
          : mode === 'deep'
            ? 'bg-green-600 text-white shadow-sm'
            : 'bg-white dark:bg-zinc-600 text-zinc-900 dark:text-zinc-100 shadow-sm'
        : 'text-zinc-400 dark:text-zinc-500 hover:text-zinc-600 dark:hover:text-zinc-300'
    ),
}

interface Props {
  value: AiModel
  onChange: (mode: AiModel) => void
}

export function ModePicker({ value, onChange }: Props) {
  return (
    <div className={s.root}>
      {MODES.map(({ value: v, icon: Icon, label }) => (
        <Tooltip key={v} content={label} side="top">
          <IconButton
            icon={Icon}
            iconSize="lg"
            className={s.option(value === v, v)}
            onClick={() => onChange(v)}
            aria-label={label}
          />
        </Tooltip>
      ))}
    </div>
  )
}
