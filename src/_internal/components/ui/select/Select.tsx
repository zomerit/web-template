import { SelectSingle } from './SelectSingle'
import { SelectMulti } from './SelectMulti'
import type { MultiSelectProps, SelectProps } from './types'

function isMultiSelectProps(props: SelectProps): props is MultiSelectProps {
  return props.multiple === true
}

export function Select(props: SelectProps) {
  if (isMultiSelectProps(props)) return <SelectMulti {...props} />
  return <SelectSingle {...props} />
}
