import { useState } from 'react'
import { clampAndRound, formatLocaleNumber, parseLocaleNumber } from './number-utils'

type UseNumberFieldArgs = {
  value?: number | null
  defaultValue?: number | null
  onValueChange?: (value: number | null) => void
  min?: number
  max?: number
  float: boolean
  precision: number
}

export function useNumberField({ value, defaultValue, onValueChange, min, max, float, precision }: UseNumberFieldArgs) {
  const [internalValue, setInternalValue] = useState<number | null>(defaultValue ?? null)
  const current = value !== undefined ? value : internalValue
  const [text, setText] = useState(current !== null ? formatLocaleNumber(current, float, precision) : '')
  const [invalid, setInvalid] = useState(false)

  function commit(next: number | null) {
    if (value === undefined) setInternalValue(next)
    onValueChange?.(next)
    setText(next !== null ? formatLocaleNumber(next, float, precision) : '')
    setInvalid(false)
  }

  function handleTextChange(next: string) {
    setText(next)
  }

  function handleCommitFromText() {
    if (text.trim() === '') {
      if (current !== null) commit(null)
      return
    }
    const parsed = parseLocaleNumber(text, float)
    if (parsed === null) {
      setInvalid(true)
      return
    }
    commit(clampAndRound(parsed, min, max, float, precision))
  }

  function stepBy(delta: number) {
    const base = current ?? 0
    commit(clampAndRound(base + delta, min, max, float, precision))
  }

  function clear() {
    commit(null)
  }

  return { current, text, invalid, handleTextChange, handleCommitFromText, stepBy, clear }
}
