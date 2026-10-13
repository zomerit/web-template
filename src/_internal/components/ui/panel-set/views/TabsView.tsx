import { cn } from '@internal/lib'
import { PanelCaption } from '../PanelCaption'
import { TabsContent, TabsList, TabsRoot, TabsTrigger } from '../TabStrip'
import { keepMountedProps } from './view-props'
import type { BuiltInViewProps } from './view-props'
import { tourAnchor } from '../../../tour/anchors'

const s = {
  root: (fill: boolean) => cn('flex min-w-0 flex-col', fill && 'h-full min-h-0'),
  bar: (fill: boolean) => cn('flex min-w-0 items-center justify-between gap-4', fill && 'shrink-0'),
  // Keeps the strip's own gap above the body (the tab part's `mt-4`); a flush layout passes
  // `classNames.content: 'mt-0'`.
  content: (fill: boolean) => cn(fill && 'flex min-h-0 flex-1 flex-col'),
}

/**
 * `tabs` — a tab strip over the active panel. Compact is the same markup: the strip scrolls
 * sideways. `fill` makes the body take the container's remaining height; `actions` sits at the
 * end of the strip's row.
 */
export function TabsView({ model, keepMounted, labels, options, ariaLabel }: BuiltInViewProps) {
  const { fill = false, actions, classNames = {} } = options.tabs ?? {}
  return (
    <TabsRoot
      value={model.active ?? undefined}
      onValueChange={(id) => model.setActive(id)}
      className={s.root(fill)}
      data-part="tabs"
    >
      <div className={cn(s.bar(fill), classNames.bar)} data-part="tab-bar">
        <TabsList className={classNames.list} aria-label={ariaLabel}>
          {model.panels.map((panel) => (
            <TabsTrigger
              key={panel.id}
              value={panel.id}
              disabled={panel.disabled}
              className={classNames.trigger}
              {...tourAnchor.panel(panel.id)}
            >
              <PanelCaption panel={panel} labels={labels} />
            </TabsTrigger>
          ))}
        </TabsList>
        {actions}
      </div>
      {model.panels.map((panel) => (
        <TabsContent
          key={panel.id}
          value={panel.id}
          className={cn(s.content(fill), classNames.content)}
          {...keepMountedProps(keepMounted, panel.id !== model.active)}
        >
          {panel.body}
        </TabsContent>
      ))}
    </TabsRoot>
  )
}
