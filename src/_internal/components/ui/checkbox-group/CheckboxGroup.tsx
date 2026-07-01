import { useState } from 'react'
import { cn } from '@internal/lib'
import { Checkbox } from '../Checkbox'
import type { CheckboxSize } from '../Checkbox'

export type CheckboxGroupItem = { value: string; label: string; disabled?: boolean }

interface CheckboxGroupProps {
  items: CheckboxGroupItem[]
  value?: string[]
  defaultValue?: string[]
  onValueChange?: (value: string[]) => void
  size?: CheckboxSize
  orientation?: 'vertical' | 'horizontal'
  name?: string
  className?: string
}

export function CheckboxGroup({
  items,
  value,
  defaultValue,
  onValueChange,
  size = 'md',
  orientation = 'vertical',
  name,
  className,
}: CheckboxGroupProps) {
  const [uncontrolled, setUncontrolled] = useState(defaultValue ?? [])
  const checked = value ?? uncontrolled

  function toggle(itemValue: string) {
    const next = checked.includes(itemValue) ? checked.filter((v) => v !== itemValue) : [...checked, itemValue]
    if (value === undefined) setUncontrolled(next)
    onValueChange?.(next)
  }

  return (
    <div className={cn('flex', orientation === 'vertical' ? 'flex-col gap-2' : 'flex-row gap-4', className)}>
      {items.map((item) => (
        <Checkbox
          key={item.value}
          name={name}
          value={item.value}
          label={item.label}
          disabled={item.disabled}
          size={size}
          checked={checked.includes(item.value)}
          onCheckedChange={() => toggle(item.value)}
        />
      ))}
    </div>
  )
}
