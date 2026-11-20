import { useRef } from 'react'
import { Select } from '../select/Select'
import { useBackdropColor } from './use-backdrop-color'
import type { PanelSetLabels, PanelSetModel } from './types'

const s = {
  bar: 'sticky top-0 z-raised py-2',
}

/** The compact "Jump to" picker for views that show every panel at once (`document`, `columns`). */
export function JumpSelect({ model, labels }: { model: PanelSetModel; labels: PanelSetLabels }) {
  const barRef = useRef<HTMLDivElement>(null)
  const backdrop = useBackdropColor(barRef)
  return (
    <div ref={barRef} className={s.bar} style={{ backgroundColor: backdrop }} data-part="jump">
      <Select
        items={model.panels.map((p) => ({ value: p.id, label: p.title, disabled: p.disabled }))}
        value={model.active ?? undefined}
        onValueChange={(id: string | undefined) => id && model.setActive(id)}
        aria-label={labels.jumpTo}
        placeholder={labels.jumpTo}
        size="md"
      />
    </div>
  )
}
