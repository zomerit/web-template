import { kitMessages } from '@internal/lib'

const s = {
  root: 'flex flex-col gap-4 h-full px-4 md:px-6 pt-4',
  title: 'h-7 w-48 rounded-md bg-muted motion-safe:animate-pulse',
  line: 'h-4 rounded-md bg-muted motion-safe:animate-pulse',
}

const LINE_WIDTHS = ['80%', '65%', '72%']

/** What a page shows while its code loads (`lazyPage`): a title bar and a few lines, in the page's padding. */
export function PageSkeleton() {
  return (
    <div className={s.root} data-component="PageSkeleton" aria-busy="true" role="status">
      <span className="sr-only">{kitMessages().common.loading}</span>
      <div className={s.title} />
      {LINE_WIDTHS.map((width) => (
        <div key={width} className={s.line} style={{ width }} />
      ))}
    </div>
  )
}
