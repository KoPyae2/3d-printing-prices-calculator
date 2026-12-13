import type { ReactNode } from 'react'
import { useModal } from '../../hooks/useModal.ts'
import { createPortal } from 'react-dom'
import { Button } from './Button.tsx'

interface ConfirmDialogProps {
  children?: ReactNode
  open: boolean
  title: string
  message: string
  confirmLabel?: string
  cancelLabel?: string
  destructive?: boolean
  onConfirm: () => void
  onCancel: () => void
}

export function ConfirmDialog({
  children,
  open,
  title,
  message,
  confirmLabel = 'Confirm',
  cancelLabel = 'Cancel',
  destructive = false,
  onConfirm,
  onCancel,
}: ConfirmDialogProps) {
  const panel = useModal(open, onCancel)

  if (!open) return null

  return createPortal(
    <div
      className="overlay overlay-center"
      onMouseDown={(event) => {
        if (event.target === event.currentTarget) onCancel()
      }}
    >
      <div ref={panel} className="dialog" role="alertdialog" aria-modal="true" aria-label={title}>
        <h2 className="sheet-title">{title}</h2>
        <p className="dialog-body">{message}</p>
        {children}
        <div className="dialog-foot">
          <Button variant="secondary" onClick={onCancel}>
            {cancelLabel}
          </Button>
          <Button variant={destructive ? 'danger' : 'accent'} onClick={onConfirm}>
            {confirmLabel}
          </Button>
        </div>
      </div>
    </div>,
    document.body,
  )
}
