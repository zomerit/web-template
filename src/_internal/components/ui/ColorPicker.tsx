import { useMemo, useState } from 'react'
import { cn, kitMessages } from '@internal/lib'
import { Check } from '@internal/ui/icons'
import { Icon } from './Icon'
import { Popover, PopoverContent, PopoverTrigger } from './Popover'

type TailwindColor = {
  name: string
  label: string
  shades: Record<string, string>
}

export type ColorPickerProps = {
  value?: string
  onValueChange?: (value: string) => void
  placeholder?: string
  disabled?: boolean
  invalid?: boolean
  className?: string
  onBlur?: () => void
  /** Wire a `<label htmlFor>` and a hint/error to the field (Form does both — WCAG 1.3.1, 3.3.1). */
  id?: string
  'aria-describedby'?: string
}

const SHADE_STEPS = ['50', '100', '200', '300', '400', '500', '600', '700', '800', '900', '950'] as const

const TAILWIND_COLORS: TailwindColor[] = [
  {
    name: 'slate',
    label: 'Slate',
    shades: {
      '50': '#f8fafc',
      '100': '#f1f5f9',
      '200': '#e2e8f0',
      '300': '#cbd5e1',
      '400': '#94a3b8',
      '500': '#64748b',
      '600': '#475569',
      '700': '#334155',
      '800': '#1e293b',
      '900': '#0f172a',
      '950': '#020617',
    },
  },
  {
    name: 'gray',
    label: 'Gray',
    shades: {
      '50': '#f9fafb',
      '100': '#f3f4f6',
      '200': '#e5e7eb',
      '300': '#d1d5db',
      '400': '#9ca3af',
      '500': '#6b7280',
      '600': '#4b5563',
      '700': '#374151',
      '800': '#1f2937',
      '900': '#111827',
      '950': '#030712',
    },
  },
  {
    name: 'zinc',
    label: 'Zinc',
    shades: {
      '50': '#fafafa',
      '100': '#f4f4f5',
      '200': '#e4e4e7',
      '300': '#d4d4d8',
      '400': '#a1a1aa',
      '500': '#71717a',
      '600': '#52525b',
      '700': '#3f3f46',
      '800': '#27272a',
      '900': '#18181b',
      '950': '#09090b',
    },
  },
  {
    name: 'neutral',
    label: 'Neutral',
    shades: {
      '50': '#fafafa',
      '100': '#f5f5f5',
      '200': '#e5e5e5',
      '300': '#d4d4d4',
      '400': '#a3a3a3',
      '500': '#737373',
      '600': '#525252',
      '700': '#404040',
      '800': '#262626',
      '900': '#171717',
      '950': '#0a0a0a',
    },
  },
  {
    name: 'stone',
    label: 'Stone',
    shades: {
      '50': '#fafaf9',
      '100': '#f5f5f4',
      '200': '#e7e5e4',
      '300': '#d6d3d1',
      '400': '#a8a29e',
      '500': '#78716c',
      '600': '#57534e',
      '700': '#44403c',
      '800': '#292524',
      '900': '#1c1917',
      '950': '#0c0a09',
    },
  },
  {
    name: 'red',
    label: 'Red',
    shades: {
      '50': '#fef2f2',
      '100': '#fee2e2',
      '200': '#fecaca',
      '300': '#fca5a5',
      '400': '#f87171',
      '500': '#ef4444',
      '600': '#dc2626',
      '700': '#b91c1c',
      '800': '#991b1b',
      '900': '#7f1d1d',
      '950': '#450a0a',
    },
  },
  {
    name: 'orange',
    label: 'Orange',
    shades: {
      '50': '#fff7ed',
      '100': '#ffedd5',
      '200': '#fed7aa',
      '300': '#fdba74',
      '400': '#fb923c',
      '500': '#f97316',
      '600': '#ea580c',
      '700': '#c2410c',
      '800': '#9a3412',
      '900': '#7c2d12',
      '950': '#431407',
    },
  },
  {
    name: 'amber',
    label: 'Amber',
    shades: {
      '50': '#fffbeb',
      '100': '#fef3c7',
      '200': '#fde68a',
      '300': '#fcd34d',
      '400': '#fbbf24',
      '500': '#f59e0b',
      '600': '#d97706',
      '700': '#b45309',
      '800': '#92400e',
      '900': '#78350f',
      '950': '#451a03',
    },
  },
  {
    name: 'yellow',
    label: 'Yellow',
    shades: {
      '50': '#fefce8',
      '100': '#fef9c3',
      '200': '#fef08a',
      '300': '#fde047',
      '400': '#facc15',
      '500': '#eab308',
      '600': '#ca8a04',
      '700': '#a16207',
      '800': '#854d0e',
      '900': '#713f12',
      '950': '#422006',
    },
  },
  {
    name: 'lime',
    label: 'Lime',
    shades: {
      '50': '#f7fee7',
      '100': '#ecfccb',
      '200': '#d9f99d',
      '300': '#bef264',
      '400': '#a3e635',
      '500': '#84cc16',
      '600': '#65a30d',
      '700': '#4d7c0f',
      '800': '#3f6212',
      '900': '#365314',
      '950': '#1a2e05',
    },
  },
  {
    name: 'green',
    label: 'Green',
    shades: {
      '50': '#f0fdf4',
      '100': '#dcfce7',
      '200': '#bbf7d0',
      '300': '#86efac',
      '400': '#4ade80',
      '500': '#22c55e',
      '600': '#16a34a',
      '700': '#15803d',
      '800': '#166534',
      '900': '#14532d',
      '950': '#052e16',
    },
  },
  {
    name: 'emerald',
    label: 'Emerald',
    shades: {
      '50': '#ecfdf5',
      '100': '#d1fae5',
      '200': '#a7f3d0',
      '300': '#6ee7b7',
      '400': '#34d399',
      '500': '#10b981',
      '600': '#059669',
      '700': '#047857',
      '800': '#065f46',
      '900': '#064e3b',
      '950': '#022c22',
    },
  },
  {
    name: 'teal',
    label: 'Teal',
    shades: {
      '50': '#f0fdfa',
      '100': '#ccfbf1',
      '200': '#99f6e4',
      '300': '#5eead4',
      '400': '#2dd4bf',
      '500': '#14b8a6',
      '600': '#0d9488',
      '700': '#0f766e',
      '800': '#115e59',
      '900': '#134e4a',
      '950': '#042f2e',
    },
  },
  {
    name: 'cyan',
    label: 'Cyan',
    shades: {
      '50': '#ecfeff',
      '100': '#cffafe',
      '200': '#a5f3fc',
      '300': '#67e8f9',
      '400': '#22d3ee',
      '500': '#06b6d4',
      '600': '#0891b2',
      '700': '#0e7490',
      '800': '#155e75',
      '900': '#164e63',
      '950': '#083344',
    },
  },
  {
    name: 'sky',
    label: 'Sky',
    shades: {
      '50': '#f0f9ff',
      '100': '#e0f2fe',
      '200': '#bae6fd',
      '300': '#7dd3fc',
      '400': '#38bdf8',
      '500': '#0ea5e9',
      '600': '#0284c7',
      '700': '#0369a1',
      '800': '#075985',
      '900': '#0c4a6e',
      '950': '#082f49',
    },
  },
  {
    name: 'blue',
    label: 'Blue',
    shades: {
      '50': '#eff6ff',
      '100': '#dbeafe',
      '200': '#bfdbfe',
      '300': '#93c5fd',
      '400': '#60a5fa',
      '500': '#3b82f6',
      '600': '#2563eb',
      '700': '#1d4ed8',
      '800': '#1e40af',
      '900': '#1e3a8a',
      '950': '#172554',
    },
  },
  {
    name: 'indigo',
    label: 'Indigo',
    shades: {
      '50': '#eef2ff',
      '100': '#e0e7ff',
      '200': '#c7d2fe',
      '300': '#a5b4fc',
      '400': '#818cf8',
      '500': '#6366f1',
      '600': '#4f46e5',
      '700': '#4338ca',
      '800': '#3730a3',
      '900': '#312e81',
      '950': '#1e1b4b',
    },
  },
  {
    name: 'violet',
    label: 'Violet',
    shades: {
      '50': '#f5f3ff',
      '100': '#ede9fe',
      '200': '#ddd6fe',
      '300': '#c4b5fd',
      '400': '#a78bfa',
      '500': '#8b5cf6',
      '600': '#7c3aed',
      '700': '#6d28d9',
      '800': '#5b21b6',
      '900': '#4c1d95',
      '950': '#2e1065',
    },
  },
  {
    name: 'purple',
    label: 'Purple',
    shades: {
      '50': '#faf5ff',
      '100': '#f3e8ff',
      '200': '#e9d5ff',
      '300': '#d8b4fe',
      '400': '#c084fc',
      '500': '#a855f7',
      '600': '#9333ea',
      '700': '#7e22ce',
      '800': '#6b21a8',
      '900': '#581c87',
      '950': '#3b0764',
    },
  },
  {
    name: 'fuchsia',
    label: 'Fuchsia',
    shades: {
      '50': '#fdf4ff',
      '100': '#fae8ff',
      '200': '#f5d0fe',
      '300': '#f0abfc',
      '400': '#e879f9',
      '500': '#d946ef',
      '600': '#c026d3',
      '700': '#a21caf',
      '800': '#86198f',
      '900': '#701a75',
      '950': '#4a044e',
    },
  },
  {
    name: 'pink',
    label: 'Pink',
    shades: {
      '50': '#fdf2f8',
      '100': '#fce7f3',
      '200': '#fbcfe8',
      '300': '#f9a8d4',
      '400': '#f472b6',
      '500': '#ec4899',
      '600': '#db2777',
      '700': '#be185d',
      '800': '#9d174d',
      '900': '#831843',
      '950': '#500724',
    },
  },
  {
    name: 'rose',
    label: 'Rose',
    shades: {
      '50': '#fff1f2',
      '100': '#ffe4e6',
      '200': '#fecdd3',
      '300': '#fda4af',
      '400': '#fb7185',
      '500': '#f43f5e',
      '600': '#e11d48',
      '700': '#be123c',
      '800': '#9f1239',
      '900': '#881337',
      '950': '#4c0519',
    },
  },
]

const s = {
  root: (invalid: boolean, disabled: boolean | undefined) =>
    cn(
      'flex h-9 pointer-coarse:min-h-11 min-w-0 items-center gap-2 rounded-lg border border-input bg-surface px-2 transition-colors duration-fast',
      'focus-within:border-primary focus-within:ring-2 focus-within:ring-ring',
      invalid && 'border-destructive',
      disabled && 'opacity-50 pointer-events-none'
    ),
  trigger:
    'hit-area h-6 w-6 shrink-0 rounded-full border border-black/10 outline-none transition-transform hover:scale-105 focus-visible:ring-2 focus-visible:ring-ring',
  // The 11-shade grid is wider than a phone: it scrolls sideways rather than spilling off screen.
  // The swatches stay small — the hex field beside the trigger is the equivalent control (2.5.5).
  content: 'w-[min(calc(100vw-2rem),44rem)] overflow-x-auto p-3',
  header:
    'mb-3 grid grid-cols-[4.75rem_repeat(11,minmax(1.5rem,1fr))] gap-1.5 text-[11px] font-medium text-muted-foreground',
  body: 'grid grid-cols-[4.75rem_repeat(11,minmax(1.5rem,1fr))] gap-1.5',
  rowLabel: 'flex h-6 items-center text-xs font-medium text-muted-foreground',
  shadeLabel: 'flex h-6 items-center justify-center tabular-nums',
  swatch:
    'relative h-6 min-w-0 rounded border border-black/10 outline-none transition-transform hover:scale-110 focus-visible:ring-2 focus-visible:ring-ring',
  selected: 'absolute inset-0 flex items-center justify-center drop-shadow-sm',
  input:
    'min-w-0 flex-1 bg-transparent font-mono text-sm text-foreground outline-none placeholder:text-subtle-foreground',
}

function normalizeColor(value: string | undefined): string {
  return (value || '').trim().toLowerCase()
}

function formatColorCode(value: string | undefined): string {
  return (value || '').toUpperCase()
}

function swatchTextClass(hex: string): string {
  const value = hex.replace('#', '')
  const red = parseInt(value.slice(0, 2), 16)
  const green = parseInt(value.slice(2, 4), 16)
  const blue = parseInt(value.slice(4, 6), 16)
  const luminance = (0.299 * red + 0.587 * green + 0.114 * blue) / 255
  return luminance > 0.62 ? 'text-zinc-950' : 'text-white'
}

function selectedColorLabel(value: string): string | null {
  for (const color of TAILWIND_COLORS) {
    for (const shade of SHADE_STEPS) {
      if (normalizeColor(color.shades[shade]) === value) return `${color.label} ${shade}`
    }
  }
  return null
}

function isHexColor(value: string): boolean {
  return /^#[0-9a-f]{6}$/.test(value)
}

export function ColorPicker({
  value = '',
  onValueChange,
  placeholder = '#ffffff',
  disabled,
  invalid = false,
  className,
  onBlur,
  id,
  'aria-describedby': ariaDescribedBy,
}: ColorPickerProps) {
  const [open, setOpen] = useState(false)
  const normalized = normalizeColor(value)
  const selectedLabel = useMemo(() => selectedColorLabel(normalized), [normalized])
  const swatchValue = isHexColor(normalized) ? normalized : placeholder

  const selectColor = (next: string) => {
    onValueChange?.(formatColorCode(next))
    setOpen(false)
  }

  const updateColor = (next: string) => {
    onValueChange?.(formatColorCode(next))
  }

  return (
    <div className={cn(s.root(invalid, disabled), className)}>
      <Popover open={open} onOpenChange={setOpen}>
        <PopoverTrigger asChild>
          <button
            type="button"
            className={s.trigger}
            style={{ backgroundColor: swatchValue }}
            disabled={disabled}
            aria-label={
              selectedLabel ? kitMessages().input.selectedColor(selectedLabel) : kitMessages().input.chooseColor
            }
          />
        </PopoverTrigger>
        <PopoverContent align="start" className={s.content}>
          <div className={s.header} aria-hidden="true">
            <span />
            {SHADE_STEPS.map((shade) => (
              <span key={shade} className={s.shadeLabel}>
                {shade}
              </span>
            ))}
          </div>
          <div className={s.body}>
            {TAILWIND_COLORS.map((color) => (
              <div key={color.name} className="contents">
                <span className={s.rowLabel}>{color.label}</span>
                {SHADE_STEPS.map((shade) => {
                  const hex = color.shades[shade]
                  const selected = normalizeColor(hex) === normalized
                  return (
                    <button
                      key={`${color.name}-${shade}`}
                      type="button"
                      className={s.swatch}
                      style={{ backgroundColor: hex }}
                      title={`${color.label} ${shade} (${hex})`}
                      aria-label={`${color.label} ${shade} ${hex}`}
                      aria-pressed={selected}
                      onClick={() => selectColor(hex)}
                    >
                      {selected && (
                        <span className={cn(s.selected, swatchTextClass(hex))}>
                          <Icon icon={Check} size="xs" />
                        </span>
                      )}
                    </button>
                  )
                })}
              </div>
            ))}
          </div>
        </PopoverContent>
      </Popover>
      <input
        id={id}
        aria-describedby={ariaDescribedBy}
        aria-invalid={invalid || undefined}
        value={formatColorCode(value)}
        onChange={(event) => updateColor(event.target.value)}
        onBlur={onBlur}
        placeholder={placeholder}
        disabled={disabled}
        className={s.input}
      />
    </div>
  )
}
