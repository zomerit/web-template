import { type AiModel } from '@internal/types'
import type { AppIcon } from '@internal/ui/icons'
import { CheckCircle, Waves, Bolt } from '@internal/ui/icons'
import { cn } from '../../lib'
import { IconButton } from './IconButton'
import { Tooltip } from './Tooltip'

const TIERS: { value: AiModel; icon: AppIcon; label: string }[] = [
  { value: 'quick', icon: Bolt, label: 'Quick' },
  { value: 'standard', icon: CheckCircle, label: 'Standard' },
  { value: 'deep', icon: Waves, label: 'Deep' },
]

const s = {
  root: 'flex items-center gap-0.5 p-0.5 rounded-full bg-zinc-100 dark:bg-zinc-800 border border-zinc-200 dark:border-zinc-700',
  option: (active: boolean, tier?: 'quick' | 'standard' | 'deep') =>
    cn(
      'w-7 h-7 flex items-center justify-center rounded-full transition-all duration-150 cursor-pointer',
      active
        ? tier === 'quick'
          ? 'bg-blue-500 text-white shadow-sm'
          : tier === 'deep'
            ? 'bg-green-600 text-white shadow-sm'
            : 'bg-white dark:bg-zinc-600 text-zinc-900 dark:text-zinc-100 shadow-sm'
        : 'text-zinc-400 dark:text-zinc-500 hover:text-zinc-600 dark:hover:text-zinc-300'
    ),
}

interface Props {
  value: AiModel
  onChange: (tier: AiModel) => void
}

export function TierPicker({ value, onChange }: Props) {
  return (
    <div className={s.root}>
      {TIERS.map(({ value: v, icon: Icon, label }) => (
        <Tooltip key={v} content={label} side="top">
          <IconButton icon={Icon} className={s.option(value === v, v)} onClick={() => onChange(v)} aria-label={label} />
        </Tooltip>
      ))}
    </div>
  )
}
