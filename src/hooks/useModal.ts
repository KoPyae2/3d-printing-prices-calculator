import { useEffect, useEffectEvent, useRef } from 'react'

export function useModal(open: boolean, close: () => void) {
  const panel = useRef<HTMLDivElement>(null)
  const dismiss = useEffectEvent(close)
  useEffect(() => {
    const element = panel.current
    if (!open || !element) return
    const restore = document.activeElement
    const overflow = document.body.style.overflow
    document.body.style.overflow = 'hidden'
    const buttons = () =>
      Array.from(
        element.querySelectorAll<HTMLElement>(
          'button:enabled, input:enabled, select:enabled, textarea:enabled, a[href]',
        ),
      )
    // Begin on the close / cancel button so Enter cannot confirm a deletion by accident.
    buttons()[0]?.focus()
    const handle = (event: KeyboardEvent) => {
      if (!element.contains(document.activeElement)) return
      if (event.key === 'Escape') {
        event.preventDefault()
        dismiss()
      } else if (event.key === 'Tab') {
        const fields = buttons()
        const last = fields.at(-1)
        if (document.activeElement === (event.shiftKey ? fields[0] : last)) {
          event.preventDefault()
          ;(event.shiftKey ? last : fields[0])?.focus()
        }
      }
    }
    document.addEventListener('keydown', handle)
    return () => {
      document.removeEventListener('keydown', handle)
      document.body.style.overflow = overflow
      if (restore instanceof HTMLElement) restore.focus({ preventScroll: true })
    }
  }, [open])
  return panel
}
