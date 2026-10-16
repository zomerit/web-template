import * as Radix from '@radix-ui/react-radio-group'
import { cn, haptic } from '@internal/lib'
import { Radio } from './Radio'
import type { RadioGroupProps } from './types'

export function RadioGroup({
  items,
  size = 'md',
  orientation = 'vertical',
  className,
  onValueChange,
  ...props
}: RadioGroupProps) {
  return (
    <Radix.Root
      orientation={orientation}
      className={cn('flex', orientation === 'vertical' ? 'flex-col gap-2' : 'flex-row gap-4', className)}
      {...props}
      onValueChange={(value) => {
        haptic('selection') // RFC 0135 §6.2
        onValueChange?.(value)
      }}
    >
      {items.map((item) => (
        <Radio key={item.value} value={item.value} label={item.label} disabled={item.disabled} size={size} />
      ))}
    </Radix.Root>
  )
}
