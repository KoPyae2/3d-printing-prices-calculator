import { useId, useRef, useState } from 'react'
import { readNumber } from '../../lib/money.ts'
import { Field } from './Field.tsx'

interface NumberFieldProps {
  label?: string
  value: number
  onChange: (value: number) => void
  min?: number
  max?: number
  step?: number
  suffix?: string
  placeholder?: string
  hint?: string
  error?: string | null
  integer?: boolean
  autoFocus?: boolean
  grouped?: boolean
  inputMode?: 'decimal' | 'numeric'
}

function toRaw(value: number): string {
  if (!Number.isFinite(value) || value === 0) return ''
  return String(value)
}

/**
 * Numeric input that keeps exactly what the user typed while focused, so a
 * trailing "." or an empty field never snaps back mid-edit.
 */
export function NumberField({
  label,
  value,
  onChange,
  min = 0,
  max = 1_000_000_000,
  step = 1,
  suffix,
  placeholder = '0',
  hint,
  error,
  integer = false,
  autoFocus = false,
  grouped = false,
  inputMode = integer ? 'numeric' : 'decimal',
}: NumberFieldProps) {
  const id = useId()
  const formatted =
    grouped && value ? value.toLocaleString('en-US', { maximumFractionDigits: 6 }) : toRaw(value)
  const [raw, setRaw] = useState<string | null>(null)
  const beforeEdit = useRef(value)
  const [problem, setProblem] = useState('')
  const commit = (next: string) => {
    setRaw(next)
    const n =
      grouped && /^[0-9၀-၉]+([.][0-9၀-၉]+)?[kK]$/.test(next)
        ? (readNumber(next.slice(0, -1)) ?? 0) * 1000
        : readNumber(next)
    if (n === null || n > max || (next !== '' && n < min) || (integer && !Number.isInteger(n))) {
      setProblem(
        integer ? `Use a whole number from ${min} to ${max}.` : `Enter a number from ${min} to ${max}.`,
      )
      return
    }
    setProblem('')
    onChange(Math.max(min, n))
  }

  const blur = () => {
    setRaw(null)
    if (problem) {
      if (value !== beforeEdit.current) onChange(beforeEdit.current)
      setProblem('Invalid entry. Previous value restored.')
    }
  }

  return (
    <Field label={label} htmlFor={id} hint={hint} error={error || problem}>
      <div className="input-wrap" data-invalid={error || problem ? 'true' : undefined}>
        <input
          id={id}
          className="input"
          inputMode={inputMode}
          autoComplete="off"
          autoFocus={autoFocus}
          placeholder={placeholder}
          aria-invalid={!!(error || problem)}
          step={step}
          value={raw ?? formatted}
          onFocus={(event) => {
            beforeEdit.current = value
            if (grouped) event.currentTarget.select()
            setProblem('')
          }}
          onChange={(event) => commit(event.target.value)}
          onBlur={blur}
        />
        {suffix ? <span className="input-suffix">{suffix}</span> : null}
      </div>
    </Field>
  )
}
