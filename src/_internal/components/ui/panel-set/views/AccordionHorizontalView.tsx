import * as RadixAccordion from '@radix-ui/react-accordion'
import { cn } from '@internal/lib'
import { Icon } from '../../Icon'
import { PanelCaption } from '../PanelCaption'
import { keepMountedProps } from './view-props'
import type { BuiltInViewProps } from './view-props'
import { tourAnchor } from '../../../tour/anchors'

const s = {
  root: 'flex min-h-64 min-w-0 items-stretch gap-2',
  item: (open: boolean) =>
    cn('flex min-w-0 motion-safe:transition-[flex-grow] motion-safe:duration-base', open ? 'flex-1' : 'shrink-0'),
  strip: {
    sm: 'w-11',
    md: 'w-14',
  },
  trigger:
    'flex h-full flex-col items-center gap-3 rounded-lg border border-border bg-surface py-3 text-sm font-medium text-foreground cursor-pointer outline-none transition-colors duration-fast hover:bg-muted focus-visible:ring-2 focus-visible:ring-ring disabled:cursor-default disabled:opacity-50',
  stripLabel: 'min-h-0 truncate rotate-180 [writing-mode:vertical-rl]',
  open: 'flex min-w-0 flex-1 flex-col gap-3 rounded-lg border border-border bg-surface p-4',
  header: 'text-base font-medium text-foreground',
  content: 'min-w-0 outline-none',
}

/**
 * `accordion-horizontal` — panels in a row; closed ones are narrow strips with the title rotated,
 * the open one takes the rest. Always exactly one open. Compact renders `AccordionView` instead.
 */
export function AccordionHorizontalView({ model, labels, keepMounted, options }: BuiltInViewProps) {
  const strip = options['accordion-horizontal']?.stripWidth ?? 'md'
  return (
    <RadixAccordion.Root
      type="single"
      orientation="horizontal"
      value={model.active ?? ''}
      onValueChange={(id) => id && model.setActive(id)}
      className={s.root}
    >
      {model.panels.map((panel) => {
        const open = panel.id === model.active
        return (
          <RadixAccordion.Item key={panel.id} value={panel.id} disabled={panel.disabled} className={s.item(open)}>
            <RadixAccordion.Header className={open ? 'sr-only' : 'flex'}>
              <RadixAccordion.Trigger
                className={cn(s.trigger, s.strip[strip])}
                aria-label={panel.title}
                {...tourAnchor.panel(panel.id)}
              >
                {panel.icon && <Icon icon={panel.icon} size="sm" aria-hidden />}
                <span className={s.stripLabel} aria-hidden>
                  {panel.title}
                </span>
              </RadixAccordion.Trigger>
            </RadixAccordion.Header>
            <RadixAccordion.Content className={s.content} {...keepMountedProps(keepMounted, !open)}>
              <div className={s.open}>
                <span className={s.header}>
                  <PanelCaption panel={panel} labels={labels} />
                </span>
                {panel.body}
              </div>
            </RadixAccordion.Content>
          </RadixAccordion.Item>
        )
      })}
    </RadixAccordion.Root>
  )
}
