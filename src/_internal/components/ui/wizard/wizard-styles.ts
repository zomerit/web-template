import { cn } from '@internal/lib'

export const s = {
  root: 'flex h-full',

  // ── Left sidebar ──────────────────────────────────────────────────────────
  sidebar: {
    root: 'w-72 shrink-0 flex flex-col pt-12 pb-8 px-8 gap-0.5',
    row: 'flex items-center gap-3 px-2 py-2.5',
    icon: {
      done: 'w-5 h-5 rounded-full bg-foreground flex items-center justify-center shrink-0',
      active: 'w-5 h-5 rounded-full bg-primary flex items-center justify-center shrink-0 ring-4 ring-primary/15',
      upcoming: 'w-5 h-5 rounded-full border-2 border-border-strong shrink-0',
    },
    label: (active: boolean, done: boolean) =>
      cn(
        'text-sm leading-tight transition-colors',
        done ? 'text-subtle-foreground' : active ? 'font-semibold text-foreground' : 'text-subtle-foreground'
      ),
  },

  // ── Right content ─────────────────────────────────────────────────────────
  content: {
    root: 'flex-1 min-w-0 overflow-y-auto',
    body: 'px-10 pt-12 pb-16',
    header: {
      root: 'mb-8',
      title: 'text-2xl font-bold text-foreground tracking-tight mb-2',
      desc: 'text-sm text-muted-foreground',
    },
  },

  fields: 'flex flex-col gap-5',

  field: {
    root: 'flex flex-col gap-1.5',
    label: 'text-[13px] font-medium text-foreground',
    required: 'ml-0.5 text-destructive',
    inputBase:
      'h-9 rounded-lg border border-border dark:border-border-strong bg-surface px-3 text-sm text-foreground placeholder:text-subtle-foreground outline-none focus:ring-2 focus:ring-ring/30 focus:border-ring transition',
    inputText: 'w-full max-w-[500px]',
    inputNumber: 'w-[100px]',
    textarea:
      'w-full rounded-lg border border-border dark:border-border-strong bg-surface px-3 py-2 text-sm text-foreground placeholder:text-subtle-foreground outline-none focus:ring-2 focus:ring-ring/30 focus:border-ring transition resize-none',
    select:
      'h-9 w-full max-w-[500px] rounded-lg border border-border dark:border-border-strong bg-surface px-3 text-sm text-foreground outline-none focus:ring-2 focus:ring-ring/30 focus:border-ring transition cursor-pointer appearance-none',
    fileZone: (hasFiles: boolean) =>
      cn(
        'relative flex flex-col items-center justify-center gap-2 rounded-lg border-2 border-dashed px-6 py-8 text-center transition cursor-pointer',
        hasFiles
          ? 'border-primary-border bg-primary-subtle'
          : 'border-border dark:border-border-strong hover:border-primary-border hover:bg-muted'
      ),
    fileInput: 'absolute inset-0 opacity-0 cursor-pointer',
    fileIcon: 'text-subtle-foreground',
    filePlaceholder: 'text-sm text-subtle-foreground',
    fileAccept: 'text-xs text-subtle-foreground',
    fileList: 'mt-3 flex flex-col gap-1.5 w-full',
    fileItem: 'flex items-center gap-2 rounded-md bg-muted px-3 py-1.5 text-xs text-muted-foreground',
    fileSize: 'ml-auto text-subtle-foreground',
  },

  nav: {
    root: 'flex items-center gap-3 mt-10',
    back: 'px-4 py-2 text-sm font-medium rounded-lg border border-border dark:border-border-strong text-foreground hover:bg-muted transition',
    cancel: 'text-sm text-subtle-foreground hover:text-foreground transition',
    next: 'px-20 py-4 text-sm font-semibold rounded-lg bg-primary hover:bg-primary-hover text-primary-foreground transition disabled:opacity-50 disabled:cursor-not-allowed',
  },

  done: {
    root: 'flex flex-col items-center justify-center h-full gap-4 px-8 text-center',
    icon: 'w-14 h-14 rounded-full bg-success-subtle flex items-center justify-center text-2xl',
    title: 'text-xl font-bold text-foreground',
    desc: 'text-sm text-muted-foreground',
  },
}
