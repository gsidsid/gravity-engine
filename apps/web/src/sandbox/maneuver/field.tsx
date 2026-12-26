import { useEffect, useRef } from 'react'
import { clamp } from '../simulation/frames'

// Numeric entry stays live under a changing observation clock. Keep the
// pilot's draft until commit or Escape, never turn a blank into a zero.
export function Field({
  label,
  value,
  min,
  max,
  save,
  digits = 2,
}: {
  label: string
  value: number
  min: number
  max: number
  save: (n: number) => void
  digits?: number
}) {
  const ref = useRef<HTMLInputElement>(null)
  const display = String(+value.toFixed(digits))
  useEffect(() => {
    if (ref.current && document.activeElement !== ref.current) ref.current.value = display
  }, [display])
  return (
    <input
      ref={ref}
      type="number"
      min={min}
      max={max}
      step={10 ** -digits}
      aria-label={label}
      title={label}
      defaultValue={display}
      onFocus={(e) => e.currentTarget.select()}
      onKeyDown={(e) => {
        e.stopPropagation()
        if (e.key === 'Escape') {
          e.currentTarget.value = display
          e.currentTarget.blur()
        }
        if (e.key === 'Enter') e.currentTarget.blur()
      }}
      onBlur={(e) => {
        const n = e.currentTarget.valueAsNumber
        const next = Number.isFinite(n) ? String(+clamp(n, min, max).toFixed(digits)) : display
        e.currentTarget.value = next
        if (next !== display) save(Number(next))
      }}
    />
  )
}
