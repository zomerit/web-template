import { cn } from '../../../lib'

export const s = {
  root: 'flex flex-col gap-6',
  grid: (cols: 1 | 2) => cn('grid gap-x-4 gap-y-5', cols === 2 ? 'grid-cols-1 sm:grid-cols-2' : 'grid-cols-1'),
  cell: (span: 1 | 2, cols: 1 | 2) => cn('min-w-0', span === 2 && cols === 2 && 'sm:col-span-2'),

  field: {
    wrap: 'flex flex-col gap-1.5',
    labelRow: 'flex items-center gap-1',
    label: 'text-[13px] font-medium text-foreground',
    required: 'text-destructive',
    control: 'w-full',
    comment: 'text-[12px] text-muted-foreground [&_p]:m-0 [&_*]:text-[12px]',
    error: 'text-[12px] text-destructive',
  },

  view: {
    label: 'text-[12px] font-medium uppercase tracking-wide text-subtle-foreground',
    value: 'text-sm text-foreground break-words',
    empty: 'text-sm text-muted-foreground italic',
    /**
     * A read-only `Form` keeps the question wording as written (no uppercasing), so it
     * separates question from answer by weight and tone instead: muted label, emphasized value.
     */
    fieldLabel: 'text-[13px] font-normal text-muted-foreground',
    fieldValue: 'text-sm font-medium text-foreground break-words',
  },

  footer: {
    wrap: 'flex items-center gap-3 pt-1',
    error: 'text-sm text-destructive',
    saved: 'text-sm text-success',
  },
}
