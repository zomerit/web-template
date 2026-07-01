import { cn } from '@internal/lib'

export const s = {
  root: 'flex h-full',

  // ── Left sidebar ──────────────────────────────────────────────────────────
  sidebar: {
    root: 'w-72 shrink-0 flex flex-col pt-12 pb-8 px-8 gap-0.5',
    row: 'flex items-center gap-3 px-2 py-2.5',
    icon: {
      done: 'w-5 h-5 rounded-full bg-zinc-700 dark:bg-zinc-300 flex items-center justify-center shrink-0',
      active:
        'w-5 h-5 rounded-full bg-blue-500 flex items-center justify-center shrink-0 shadow-[0_0_0_4px_rgb(59_130_246_/_0.15)]',
      upcoming: 'w-5 h-5 rounded-full border-2 border-zinc-300 dark:border-zinc-600 shrink-0',
    },
    label: (active: boolean, done: boolean) =>
      cn(
        'text-sm leading-tight transition-colors',
        done
          ? 'text-zinc-400 dark:text-zinc-500'
          : active
            ? 'font-semibold text-zinc-900 dark:text-zinc-50'
            : 'text-zinc-400 dark:text-zinc-600'
      ),
  },

  // ── Right content ─────────────────────────────────────────────────────────
  content: {
    root: 'flex-1 min-w-0 overflow-y-auto',
    body: 'px-10 pt-12 pb-16',
    header: {
      root: 'mb-8',
      title: 'text-2xl font-bold text-zinc-900 dark:text-zinc-50 tracking-tight mb-2',
      desc: 'text-sm text-zinc-500 dark:text-zinc-400',
    },
  },

  fields: 'flex flex-col gap-5',

  field: {
    root: 'flex flex-col gap-1.5',
    label: 'text-[13px] font-medium text-zinc-700 dark:text-zinc-300',
    required: 'ml-0.5 text-red-400',
    inputBase:
      'h-9 rounded-lg border border-zinc-200 dark:border-zinc-700 bg-white dark:bg-zinc-900 px-3 text-sm text-zinc-900 dark:text-zinc-100 placeholder:text-zinc-400 outline-none focus:ring-2 focus:ring-blue-500/30 focus:border-blue-500 transition',
    inputText: 'w-full max-w-[500px]',
    inputNumber: 'w-[100px]',
    textarea:
      'w-full rounded-lg border border-zinc-200 dark:border-zinc-700 bg-white dark:bg-zinc-900 px-3 py-2 text-sm text-zinc-900 dark:text-zinc-100 placeholder:text-zinc-400 outline-none focus:ring-2 focus:ring-blue-500/30 focus:border-blue-500 transition resize-none',
    select:
      'h-9 w-full max-w-[500px] rounded-lg border border-zinc-200 dark:border-zinc-700 bg-white dark:bg-zinc-900 px-3 text-sm text-zinc-900 dark:text-zinc-100 outline-none focus:ring-2 focus:ring-blue-500/30 focus:border-blue-500 transition cursor-pointer appearance-none',
    fileZone: (hasFiles: boolean) =>
      cn(
        'relative flex flex-col items-center justify-center gap-2 rounded-lg border-2 border-dashed px-6 py-8 text-center transition cursor-pointer',
        hasFiles
          ? 'border-blue-400 bg-blue-50/50 dark:bg-blue-500/5'
          : 'border-zinc-200 dark:border-zinc-700 hover:border-blue-400 hover:bg-zinc-50 dark:hover:bg-zinc-800/50'
      ),
    fileInput: 'absolute inset-0 opacity-0 cursor-pointer',
    fileIcon: 'text-zinc-400 dark:text-zinc-500',
    filePlaceholder: 'text-sm text-zinc-400 dark:text-zinc-500',
    fileAccept: 'text-xs text-zinc-300 dark:text-zinc-600',
    fileList: 'mt-3 flex flex-col gap-1.5 w-full',
    fileItem:
      'flex items-center gap-2 rounded-md bg-zinc-50 dark:bg-zinc-800 px-3 py-1.5 text-xs text-zinc-600 dark:text-zinc-400',
    fileSize: 'ml-auto text-zinc-400',
  },

  nav: {
    root: 'flex items-center gap-3 mt-10',
    back: 'px-4 py-2 text-sm font-medium rounded-lg border border-zinc-200 dark:border-zinc-700 text-zinc-700 dark:text-zinc-300 hover:bg-zinc-50 dark:hover:bg-zinc-800 transition',
    cancel: 'text-sm text-zinc-400 dark:text-zinc-500 hover:text-zinc-600 dark:hover:text-zinc-300 transition',
    next: 'px-20 py-4 text-sm font-semibold rounded-lg bg-blue-500 hover:bg-blue-600 text-white transition disabled:opacity-50 disabled:cursor-not-allowed',
  },

  done: {
    root: 'flex flex-col items-center justify-center h-full gap-4 px-8 text-center',
    icon: 'w-14 h-14 rounded-full bg-emerald-100 dark:bg-emerald-500/10 flex items-center justify-center text-2xl',
    title: 'text-xl font-bold text-zinc-900 dark:text-zinc-50',
    desc: 'text-sm text-zinc-500 dark:text-zinc-400',
  },
}
