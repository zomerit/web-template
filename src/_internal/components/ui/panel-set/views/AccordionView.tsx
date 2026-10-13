import { useEffect, useEffectEvent } from 'react'
import { Accordion, AccordionContent, AccordionItem, AccordionTrigger } from '../../Accordion'
import { Text } from '../../typography/Text'
import { PanelCaption } from '../PanelCaption'
import { keepMountedProps } from './view-props'
import type { BuiltInViewProps } from './view-props'
import { tourAnchor } from '../../../tour/anchors'

const s = {
  root: {
    plain: 'flex min-w-0 flex-col',
    cards: 'flex min-w-0 flex-col gap-3',
  },
  item: {
    plain: '',
    cards: 'rounded-lg border border-border bg-surface px-4',
  },
  header: 'flex min-w-0 flex-col items-start gap-0.5',
  /** Bigger than the kit trigger's `text-sm`: here the header titles a whole section. */
  trigger: 'text-lg font-semibold',
}

/** `accordion` — the kit's Accordion; also the compact form of `accordion-horizontal`. */
export function AccordionView({ model, keepMounted, labels, options }: BuiltInViewProps) {
  const multiple = options.accordion?.multiple === true
  const variant = options.accordion?.variant ?? 'plain'

  // A change of `active` from outside (URL, TOC, controlled value) opens that panel. Collapsing
  // never changes `active`, so this never reopens what the user just closed.
  const openActive = useEffectEvent(() => {
    if (model.explicit && model.active && !model.open.includes(model.active)) {
      model.setOpen(multiple ? [...model.open, model.active] : [model.active])
    }
  })
  useEffect(() => {
    openActive()
  }, [model.active])

  const items = model.panels.map((panel) => (
    <AccordionItem key={panel.id} value={panel.id} disabled={panel.disabled} className={s.item[variant]}>
      <AccordionTrigger className={s.trigger} {...tourAnchor.panel(panel.id)}>
        <span className={s.header}>
          <PanelCaption panel={panel} labels={labels} />
          {panel.description && (
            <Text role="caption" color="muted">
              {panel.description}
            </Text>
          )}
        </span>
      </AccordionTrigger>
      <AccordionContent {...keepMountedProps(keepMounted, !model.open.includes(panel.id))}>
        {panel.body}
      </AccordionContent>
    </AccordionItem>
  ))

  return multiple ? (
    <Accordion type="multiple" value={model.open} onValueChange={model.setOpen} className={s.root[variant]}>
      {items}
    </Accordion>
  ) : (
    <Accordion
      type="single"
      collapsible
      value={model.open[0] ?? ''}
      onValueChange={(id) => model.setOpen(id ? [id] : [])}
      className={s.root[variant]}
    >
      {items}
    </Accordion>
  )
}
