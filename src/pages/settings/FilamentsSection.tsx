import { useState } from 'react'
import { persistNow, useAppStore } from '../../store/store.ts'
import { addFilament, removeFilament, updateFilament } from '../../store/actions.ts'
import { useToast } from '../../hooks/useToast.ts'
import { SettingsSectionLayout } from './SettingsSectionLayout.tsx'
import { Button } from '../../components/ui/Button.tsx'
import { NumberField } from '../../components/ui/NumberField.tsx'
import { TextField } from '../../components/ui/TextField.tsx'
import { ConfirmDialog } from '../../components/ui/ConfirmDialog.tsx'
import { Icon } from '../../components/icons/Icons.tsx'
import { formatAmount } from '../../lib/money.ts'
import type { Filament } from '../../lib/types.ts'

export function FilamentsSection() {
  const { filaments, unit } = useAppStore((s) => s)
  const { show } = useToast()
  const [draft, setDraft] = useState<Filament | null>(null)
  const [remove, setRemove] = useState('')
  const edit = (change: Partial<Filament>) => setDraft((d) => (d ? { ...d, ...change } : null))
  function save() {
    if (!draft) return
    if (!draft.name.trim() || !draft.pricePerGram)
      return show('Enter a material name and selling rate.', 'danger')
    const item = { ...draft, name: draft.name.trim(), brand: draft.brand.trim(), needsReview: false }
    if (item.id) updateFilament(item.id, item)
    else addFilament({ ...item, id: undefined })
    setDraft(null)
    if (persistNow()) show('Filament saved', 'success')
    else show('Changes only in memory. Export a backup.', 'danger')
  }
  const form = draft && (
    <div className="editor stack">
      <div className="grid-2">
        <TextField
          label="Material name"
          value={draft.name}
          maxLength={120}
          onChange={(name) => edit({ name })}
        />
        <TextField label="Brand" value={draft.brand} maxLength={80} onChange={(brand) => edit({ brand })} />
      </div>
      <NumberField
        label="All-in cost for 1 kg"
        grouped
        value={draft.costPerKg ?? 0}
        onChange={(n) => edit({ costPerKg: n || undefined })}
        max={1e8}
        suffix={unit}
        placeholder="e.g. 40,000"
        hint="Include shipping and transaction fees once."
      />
      {draft.costPerKg ? (
        <div className="notice">
          Your cost · {formatAmount(draft.costPerKg / 1000)} {unit}/g
        </div>
      ) : null}
      <NumberField
        label="Selling price per gram"
        value={draft.pricePerGram}
        onChange={(pricePerGram) => edit({ pricePerGram })}
        suffix={unit + '/g'}
        max={1e6}
        hint="Set your customer rate separately."
      />
      <div className="editor-foot">
        <Button onClick={() => setDraft(null)}>Cancel</Button>
        <Button variant="accent" onClick={save}>
          Save filament
        </Button>
      </div>
    </div>
  )
  return (
    <SettingsSectionLayout
      title="Filaments"
      subtitle="Purchase and selling prices"
      actions={
        <Button
          variant="accent"
          size="sm"
          onClick={() => setDraft({ id: '', name: '', brand: '', pricePerGram: 0 })}
          icon={<Icon name="plus" size={16} />}
        >
          Add filament
        </Button>
      }
    >
      {draft?.id === '' && <div className="panel">{form}</div>}
      <div className="group">
        {filaments.map((f) => (
          <div key={f.id}>
            <div className="list-row">
              <button className="list-main" onClick={() => setDraft(f)}>
                <span className="list-title">
                  {f.name}
                  {f.brand && f.brand !== 'Generic' ? ' · ' + f.brand : ''}
                </span>
                <span className="list-sub">
                  {f.costPerKg
                    ? formatAmount(f.costPerKg) + ' /kg · ' + formatAmount(f.costPerKg / 1000) + ' /g'
                    : 'Cost not set'}
                </span>
              </button>
              <span className="nav-badge">
                {f.needsReview ? 'Review price' : formatAmount(f.pricePerGram) + ' ' + unit + '/g'}
              </span>
              <div className="list-actions">
                <button className="icon-btn" aria-label={'Edit ' + f.name} onClick={() => setDraft(f)}>
                  <Icon name="edit" size={16} />
                </button>
                <button className="icon-btn" aria-label={'Delete ' + f.name} onClick={() => setRemove(f.id)}>
                  <Icon name="trash" size={16} />
                </button>
              </div>
            </div>
            {draft?.id === f.id && form}
          </div>
        ))}
      </div>
      <ConfirmDialog
        open={!!remove}
        title="Delete filament?"
        message="This removes the material and its prices from this device."
        confirmLabel="Delete"
        destructive
        onCancel={() => setRemove('')}
        onConfirm={() => {
          removeFilament(remove)
          setRemove('')
          setDraft(null)
        }}
      />
    </SettingsSectionLayout>
  )
}
