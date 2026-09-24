import { Badge } from '../Badge'
import { Icon } from '../Icon'
import { StatusGlyph } from './StatusGlyph'
import type { PanelDef, PanelSetLabels } from './types'

const s = {
  root: 'inline-flex min-w-0 items-center gap-2',
  text: 'min-w-0 truncate',
  icon: 'shrink-0',
}

/** A panel's caption where a trigger, row or header draws one: icon, caption/title, status, badge. */
export function PanelCaption({ panel, labels }: { panel: PanelDef; labels: PanelSetLabels }) {
  const badge =
    typeof panel.badge === 'number' || typeof panel.badge === 'string' ? (
      <Badge variant="soft" size="1">
        {panel.badge}
      </Badge>
    ) : (
      panel.badge
    )
  return (
    <span className={s.root}>
      {panel.icon && (
        <span className={s.icon}>
          <Icon icon={panel.icon} size="sm" aria-hidden />
        </span>
      )}
      <span className={s.text}>{panel.caption ?? panel.title}</span>
      {panel.status && <StatusGlyph status={panel.status} label={labels.status[panel.status]} />}
      {badge}
    </span>
  )
}
