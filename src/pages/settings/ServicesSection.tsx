import { useState } from 'react'
import { newId } from '../../lib/id.ts'
import { formatMoney } from '../../lib/money.ts'
import type { Service } from '../../lib/types.ts'
import { persistNow, setState, useAppStore } from '../../store/store.ts'
import { SettingsSectionLayout } from './SettingsSectionLayout.tsx'
import { ServicePrices } from '../../components/calc/Services.tsx'
import { Icon } from '../../components/icons/Icons.tsx'
import { Button } from '../../components/ui/Button.tsx'
import { ConfirmDialog } from '../../components/ui/ConfirmDialog.tsx'
import { TextField } from '../../components/ui/TextField.tsx'

function Presets({ group }: { group: 'cadTiers' | 'addons' }) {
  const items = useAppStore((s) => s[group])
  const unit = useAppStore((s) => s.unit)
  const [draft, setDraft] = useState<Service | null>(null)
  const [remove, setRemove] = useState('')
  const cad = group === 'cadTiers'
  function save(item: Service) {
    const next = { ...item, id: item.id || newId(group), name: item.name.trim() }
    setState((s) => ({
      ...s,
      [group]: item.id ? s[group].map((t) => (t.id === item.id ? next : t)) : [...s[group], next],
    }))
    persistNow()
    setDraft(null)
  }
  const form = draft && (
    <div className="editor stack">
      <TextField
        label="Preset name"
        maxLength={80}
        value={draft.name}
        onChange={(name) => setDraft({ ...draft, name })}
      />
      <ServicePrices cad={cad} item={draft} update={(patch) => setDraft({ ...draft, ...patch })} />
      <div className="editor-foot">
        <Button onClick={() => setDraft(null)}>Cancel</Button>
        <Button disabled={!draft.name.trim()} variant="accent" onClick={() => save(draft)}>
          Save preset
        </Button>
      </div>
    </div>
  )
  return (
    <div className="group">
      <div className="group-head">
        <h2>{cad ? 'CAD design' : 'Add-ons'}</h2>
        <Button
          size="sm"
          onClick={() => setDraft({ id: '', name: '', price: 0, cost: 0 })}
          icon={<Icon name="plus" size={16} />}
        >
          Add preset
        </Button>
      </div>
      {draft?.id === '' && form}
      {items.map((t) => (
        <div key={t.id}>
          <div className="list-row">
            <button className="list-main" onClick={() => setDraft(t)}>
              <span className="list-title">{t.name}</span>
              <span className="list-sub">
                Client {formatMoney(t.price, unit)} · My cost {formatMoney(t.cost, unit)}
              </span>
            </button>
            <div className="list-actions">
              <button className="icon-btn" aria-label={'Edit ' + t.name} onClick={() => setDraft(t)}>
                <Icon name="edit" size={16} />
              </button>
              <button className="icon-btn" aria-label={'Delete ' + t.name} onClick={() => setRemove(t.id)}>
                <Icon name="trash" size={16} />
              </button>
            </div>
          </div>
          {draft?.id === t.id && form}
        </div>
      ))}
      <ConfirmDialog
        open={!!remove}
        title="Delete preset?"
        message="This removes the preset from future selections. The current calculation will stay unchanged."
        confirmLabel="Delete"
        destructive
        onCancel={() => setRemove('')}
        onConfirm={() => {
          setState((s) => ({ ...s, [group]: s[group].filter((t) => t.id !== remove) }))
          persistNow()
          setDraft(null)
          setRemove('')
        }}
      />
    </div>
  )
}

export function ServicesSection() {
  return (
    <SettingsSectionLayout
      title="CAD & add-ons"
      subtitle="Preset changes apply the next time you select a service."
    >
      <Presets group="cadTiers" />
      <Presets group="addons" />
    </SettingsSectionLayout>
  )
}
