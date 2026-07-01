import { Icon } from '../Icon'
import { s } from './wizard-styles'
import { cn } from '@internal/lib'
import { type WizardProgress } from '@internal/lib'
import { Check } from '@internal/ui/icons'
export function StepSidebar({ stepNames, progress }: { stepNames: string[]; progress: WizardProgress }) {
  return (
    <div className={s.sidebar.root}>
      {stepNames.map((name, i) => {
        const n = i + 1
        const done = n < progress.current
        const active = n === progress.current
        return (
          <div key={i} className={s.sidebar.row}>
            {done ? (
              <span className={cn(s.sidebar.icon.done, 'text-white dark:text-zinc-800')}>
                <Icon icon={Check} size="sm" />
              </span>
            ) : active ? (
              <span className={s.sidebar.icon.active} />
            ) : (
              <span className={s.sidebar.icon.upcoming} />
            )}
            <span className={s.sidebar.label(active, done)}>{name}</span>
          </div>
        )
      })}
    </div>
  )
}
