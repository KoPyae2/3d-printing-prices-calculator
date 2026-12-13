import { useMemo, useState } from 'react'
import { useAppStore, setState } from '../store/store.ts'
import { useRouter } from '../router/useRouter.ts'
import { buildInvoice, downloadPng, renderVoucherDataUrl, type InvoiceFields } from '../lib/voucher.ts'
import { formatMoney } from '../lib/money.ts'
import { newId } from '../lib/id.ts'
import { todayStamp } from '../lib/files.ts'
import { Button } from '../components/ui/Button.tsx'
import { NumberField } from '../components/ui/NumberField.tsx'
import { TextField } from '../components/ui/TextField.tsx'
import { SegmentedControl } from '../components/ui/SegmentedControl.tsx'
import { Icon } from '../components/icons/Icons.tsx'

export function InvoicePage() {
  const state = useAppStore((s) => s)
  const { studio, unit } = state
  const { route } = useRouter()
  // Client information belongs only to this preview. No order or customer record is stored.
  const [fields, setFields] = useState<InvoiceFields>(() => ({
    createdAt: new Date().toISOString(),
    invoiceNo: 'PC-' + todayStamp().replaceAll('-', '') + '-' + newId().slice(-6).toUpperCase(),
    kind: route.param === 'voucher' ? 'VOUCHER' : 'INVOICE',
    customerName: '',
    customerPhone: '',
    notes: '',
    paid: 0,
    productName: '',
    showSpecs: true,
  }))
  const patch = (change: Partial<InvoiceFields>) => setFields((f) => ({ ...f, ...change }))
  const edit = (change: Partial<typeof studio>) =>
    setState((s) => ({ ...s, studio: { ...s.studio, ...change } }))
  const preview = useMemo(() => {
    try {
      const doc = buildInvoice(state, fields)
      return { url: renderVoucherDataUrl(doc), doc }
    } catch (e) {
      return { error: e instanceof Error ? e.message : 'Preview unavailable.' }
    }
  }, [state, fields])
  return (
    <div className="invoice-page">
      <header className="title-row">
        <h1>Invoice / Voucher</h1>
      </header>
      <div className="workspace">
        <div className="inputs">
          <section className="stack">
            <SegmentedControl
              label="Document type"
              value={fields.kind}
              onChange={(kind) => patch({ kind })}
              segments={[
                { label: 'Invoice', value: 'INVOICE' },
                { label: 'Voucher', value: 'VOUCHER' },
              ]}
            />
            <TextField
              label="Document number"
              value={fields.invoiceNo}
              maxLength={48}
              onChange={(invoiceNo) => patch({ invoiceNo })}
            />
            <TextField
              label="Item name"
              placeholder={state.draft.designOnly ? 'CAD design' : '3D printed part'}
              value={fields.productName}
              maxLength={120}
              onChange={(productName) => patch({ productName })}
            />
            <div className="pair">
              <TextField
                label="Customer"
                autoComplete="off"
                placeholder="Optional"
                value={fields.customerName}
                maxLength={80}
                onChange={(customerName) => patch({ customerName })}
              />
              <TextField
                label="Phone"
                autoComplete="off"
                inputMode="tel"
                placeholder="Optional"
                value={fields.customerPhone}
                maxLength={40}
                onChange={(customerPhone) => patch({ customerPhone })}
              />
            </div>
            <TextField
              label="Notes"
              maxLength={300}
              placeholder="Optional"
              value={fields.notes}
              onChange={(notes) => patch({ notes })}
            />
            <NumberField
              label="Amount paid"
              value={fields.paid}
              grouped
              max={Number.MAX_SAFE_INTEGER / 100}
              suffix={unit}
              onChange={(paid) => patch({ paid })}
            />
            {!state.draft.designOnly && (
              <label className="check-line">
                <input
                  type="checkbox"
                  checked={fields.showSpecs}
                  onChange={(e) => patch({ showSpecs: e.target.checked })}
                />
                Show material, weight and print time
              </label>
            )}
          </section>
          <details className="service">
            <summary>
              Shop details <Icon name="chevronDown" size={16} />
            </summary>
            <div className="stack">
              <TextField
                label="Shop name"
                placeholder="PolyCrafy"
                maxLength={80}
                value={studio.name}
                onChange={(name) => edit({ name })}
              />
              <TextField
                label="Shop contact"
                maxLength={150}
                value={studio.contact}
                onChange={(contact) => edit({ contact })}
              />
              <TextField
                label="Footer"
                maxLength={160}
                value={studio.footer}
                onChange={(footer) => edit({ footer })}
              />
              <p className="field-hint">Shop details are saved on this device.</p>
            </div>
          </details>
        </div>
        <aside className="receipt-preview stack" aria-label="Client preview">
          {preview.doc ? (
            <>
              <img
                src={preview.url}
                alt={
                  fields.kind +
                  ' for ' +
                  (fields.customerName || 'client') +
                  ' · Total ' +
                  formatMoney(preview.doc.total, unit) +
                  ' · Balance ' +
                  formatMoney(preview.doc.balance, unit)
                }
              />
              <Button
                variant="accent"
                icon={<Icon name="download" size={18} />}
                onClick={() => downloadPng(preview.url, fields.invoiceNo)}
              >
                Save PNG
              </Button>
              <p className="field-hint">
                Save before leaving. Customer and payment details clear when you leave this page. On mobile,
                you can also press and hold the image to save it.
              </p>
            </>
          ) : (
            <p role="alert" className="warning">
              {preview.error}
            </p>
          )}
        </aside>
      </div>
    </div>
  )
}
