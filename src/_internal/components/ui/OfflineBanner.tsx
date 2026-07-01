const s = {
  root: 'fixed inset-0 z-50 flex flex-col items-center justify-center gap-4 bg-white dark:bg-zinc-950',
  icon: 'text-4xl text-zinc-300 dark:text-zinc-600',
  title: 'text-lg font-semibold text-zinc-800 dark:text-zinc-100',
  body: 'text-sm text-zinc-400 dark:text-zinc-500',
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
