import { cn } from '../../../lib'
import type { SectionVariant } from './types'

export const s = {
  root: 'flex flex-col gap-6',
  // TimePicker's own trigger sits inside InputDate; as a field of its own it takes an input's shape.
  timeTrigger:
    'flex w-full items-center justify-start h-9 pointer-coarse:min-h-11 px-3 text-sm rounded-lg border border-input bg-surface hover:bg-surface hover:border-border-strong',
  grid: (cols: 1 | 2) => cn('grid gap-x-4 gap-y-5', cols === 2 ? 'grid-cols-1 md:grid-cols-2' : 'grid-cols-1'),
  cell: (span: 1 | 2, cols: 1 | 2) => cn('min-w-0', span === 2 && cols === 2 && 'md:col-span-2'),

  sections: (variant: SectionVariant) => cn('flex flex-col', variant === 'card' ? 'gap-5' : 'gap-6'),
  section: {
    wrap: (variant: SectionVariant, first: boolean) =>
      cn(
        'flex flex-col gap-4 min-w-0',
        variant === 'card'
          ? 'bg-surface border border-border rounded-xl p-6'
          : // Divided: the first group carries no rule — it sits at the form's own top edge.
            !first && 'border-t border-border pt-6'
      ),
    title: (variant: SectionVariant) =>
      variant === 'card'
        ? 'text-sm font-semibold text-foreground'
        : 'text-[12px] font-semibold uppercase tracking-wide text-subtle-foreground',
  },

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
