import { kitMessages } from '@internal/lib'

const s = {
  root: 'fixed inset-0 z-toast flex flex-col items-center justify-center gap-4 bg-background',
  icon: 'text-4xl text-subtle-foreground',
  title: 'text-lg font-semibold text-foreground',
  body: 'text-sm text-subtle-foreground',
}

export function OfflineBanner() {
  return (
    <div className={s.root}>
      <span className={s.icon}>⚡</span>
      <p className={s.title}>{kitMessages().feedback.offlineTitle}</p>
      <p className={s.body}>{kitMessages().feedback.offlineMessage}</p>
    </div>
  )
}
