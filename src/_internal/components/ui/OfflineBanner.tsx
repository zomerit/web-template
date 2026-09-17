const s = {
  root: 'fixed inset-0 z-50 flex flex-col items-center justify-center gap-4 bg-background',
  icon: 'text-4xl text-subtle-foreground',
  title: 'text-lg font-semibold text-foreground',
  body: 'text-sm text-subtle-foreground',
}

export function OfflineBanner() {
  return (
    <div className={s.root}>
      <span className={s.icon}>⚡</span>
      <p className={s.title}>No internet connection</p>
      <p className={s.body}>Check your network and try again.</p>
    </div>
  )
}
