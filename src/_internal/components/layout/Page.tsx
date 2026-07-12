import { Children, isValidElement, type ReactNode } from 'react'
import { Aside } from './Aside'
import { Main } from './Main'
import { PageHeader } from './PageHeader'
import { Sidebar } from './Sidebar'
import type { Breadcrumb, HeaderAction } from './types'

const s = {
  root: 'flex flex-col gap-5 h-full',
  header: 'shrink-0',
  body: 'flex gap-5 flex-1 min-h-0',
}

interface PageProps {
  title: string
  breadcrumbs?: Breadcrumb[]
  actions?: HeaderAction[]
  /** Remove the default horizontal padding for edge-to-edge / full-width content. */
  flush?: boolean
  /** Skip ScrollArea and stretch to full height — for panels that manage their own layout (e.g. canvas/diagram views). */
  fill?: boolean
  children: ReactNode
}

const LAYOUT_SLOTS = [Aside, Sidebar]

export function Page({ title, breadcrumbs, actions, flush = false, fill = false, children }: PageProps) {
  const childArray = Children.toArray(children)
  const slots = childArray.filter((child) => isValidElement(child) && LAYOUT_SLOTS.some((T) => child.type === T))
  const mainContent = childArray.filter(
    (child) => !isValidElement(child) || !LAYOUT_SLOTS.some((T) => child.type === T)
  )

  return (
    <div className={s.root}>
      <div className={s.header}>
        <PageHeader title={title} breadcrumbs={breadcrumbs} actions={actions} />
      </div>
      <div className={s.body}>
        <Main flush={flush} fill={fill}>
          {mainContent}
        </Main>
        {slots}
      </div>
    </div>
  )
}
