import { useState } from 'react'
import { newId } from '../../lib/id.ts'
import { formatAmount } from '../../lib/money.ts'
import type { Addon, Service } from '../../lib/types.ts'
import { patchDraft } from '../../store/actions.ts'
import { useAppStore } from '../../store/store.ts'
import { useRouter } from '../../router/useRouter.ts'
import { Icon } from '../icons/Icons.tsx'
import { NumberField } from '../ui/NumberField.tsx'
import { SelectField } from '../ui/SelectField.tsx'
import { TextField } from '../ui/TextField.tsx'

export function ServicePrices({
  item,
  update,
  cad = false,
}: {
  item: Service
  update: (patch: Partial<Service>) => void
  cad?: boolean
}) {
  const unit = useAppStore((s) => s.unit)
  return (
    <div className="pair">
      <NumberField
        label={cad ? 'CAD design fee' : 'Client price each'}
        grouped
        suffix={unit}
        max={1e8}
        value={item.price}
        onChange={(price) => update({ price })}
      />
      <NumberField
        label={cad ? 'My design cost' : 'My cost each'}
        grouped
        suffix={unit}
        max={1e8}
        value={item.cost}
        onChange={(cost) => update({ cost })}
      />
    </div>
  )
}

export function Services({ addonFee }: { addonFee: number }) {
  const { draft: d, cadTiers, addons: catalog, unit } = useAppStore((s) => s)
  const { navigate } = useRouter()
  const [initialOpen] = useState(!!d.designOnly)
  const selected = d.addons ?? []
  const customCad = { id: 'custom-cad', name: 'Custom design', price: 0, cost: 0 }
  const cad = d.cad ?? customCad
  const usesPreset = cadTiers.some(
    (t) => t.id === cad.id && t.name === cad.name && t.price === cad.price && t.cost === cad.cost,
  )
  const option = (item: Service) => ({
    value: item.id,
    label: item.name + ' · ' + formatAmount(item.price) + ' ' + unit,
  })
  const edit = (id: string, patch: Partial<Addon>) =>
    patchDraft({ addons: selected.map((a) => (a.id === id ? { ...a, ...patch } : a)) })
  const add = (item: Service) => patchDraft({ addons: [...selected, { ...item, qty: 1 }] })
  const manage = (
    <button className="text-link" onClick={() => navigate('#/settings/services')}>
      Edit presets <Icon name="chevronRight" size={14} />
    </button>
  )
  return (
    <>
      <details className="service" open={initialOpen}>
        <summary>
          CAD design fee <small>{d.cad && formatAmount(cad.price) + ' ' + unit}</small>
          <Icon name="chevronDown" size={16} />
        </summary>
        <div className="stack">
          <SelectField
            label="Design preset"
            value={usesPreset ? cad.id : ''}
            options={[
              {
                value: '',
                label: cad.id === customCad.id || usesPreset ? 'Custom design' : cad.name + ' · Custom',
              },
              ...cadTiers.map(option),
            ]}
            onChange={(id) => patchDraft({ cad: cadTiers.find((t) => t.id === id) ?? customCad })}
          />
          <ServicePrices cad item={cad} update={(patch) => patchDraft({ cad: { ...cad, ...patch } })} />
          <p className="field-hint">Charged once per job. Include your design time in My design cost.</p>
          <div className="btn-row">
            <label className="check-line">
              <input
                type="checkbox"
                checked={!!d.designOnly}
                onChange={(e) => patchDraft({ designOnly: e.target.checked })}
              />{' '}
              Design only
            </label>
            {d.cad && (
              <button className="text-link" onClick={() => patchDraft({ cad: undefined, designOnly: false })}>
                Clear CAD
              </button>
            )}
            {manage}
          </div>
        </div>
      </details>
      <details className="service">
        <summary>
          Add-ons <small>{selected.length > 0 && formatAmount(addonFee) + ' ' + unit}</small>
          <Icon name="chevronDown" size={16} />
        </summary>
        <div className="stack">
          {selected.map((a) => (
            <div className="addon stack" key={a.id}>
              <div className="addon-row">
                <TextField
                  label="Add-on name"
                  maxLength={80}
                  placeholder="Add-on"
                  value={a.name}
                  onChange={(name) => edit(a.id, { name })}
                />
                <NumberField
                  label="Qty"
                  integer
                  min={1}
                  max={10000}
                  value={a.qty}
                  onChange={(qty) => edit(a.id, { qty })}
                />
                <button
                  className="icon-btn"
                  aria-label={'Remove ' + (a.name || 'add-on')}
                  onClick={() => patchDraft({ addons: selected.filter((x) => x.id !== a.id) })}
                >
                  <Icon name="trash" size={16} />
                </button>
              </div>
              <ServicePrices item={a} update={(patch) => edit(a.id, patch)} />
            </div>
          ))}
          <SelectField
            label="Add a service or item"
            value=""
            options={[
              { label: 'Choose an add-on', value: '' },
              ...catalog.filter((t) => !selected.some((a) => a.id === t.id)).map(option),
            ]}
            onChange={(id) => {
              const item = catalog.find((t) => t.id === id)
              if (item) add(item)
            }}
          />
          <div className="btn-row">
            <button
              className="text-link"
              onClick={() => add({ id: newId('custom'), name: '', price: 0, cost: 0 })}
            >
              <Icon name="plus" size={16} />
              Custom add-on
            </button>
            {manage}
          </div>
          <p className="field-hint">Use the total quantity for the job. Blank costs count as zero.</p>
        </div>
      </details>
    </>
  )
}
