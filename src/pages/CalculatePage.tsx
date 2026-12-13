import { Services } from '../components/calc/Services.tsx'
import { useState } from 'react'
import { useAppStore } from '../store/store.ts'
import { patchDraft, resetDraft, updateFilament } from '../store/actions.ts'
import { calculateQuote, quoteError } from '../lib/pricing.ts'
import { formatAmount, formatHours, formatMoney, hoursFromParts, splitHours } from '../lib/money.ts'
import { useRouter } from '../router/useRouter.ts'
import { ConfirmDialog } from '../components/ui/ConfirmDialog.tsx'
import { NumberField } from '../components/ui/NumberField.tsx'
import { SelectField } from '../components/ui/SelectField.tsx'
import { Icon } from '../components/icons/Icons.tsx'
import { LayerStudy } from '../components/calc/LayerStudy.tsx'

export function CalculatePage() {
  const { navigate } = useRouter()
  const state = useAppStore((s) => s)
  const { draft: d, filaments, unit, rates } = state
  const [reset, setReset] = useState(false)
  const f = filaments.find((f) => f.id === d.filamentId)
  const plate = d.mode === 'plate'
  const { h, m } = splitHours(d.printHoursPerUnit)
  const b = calculateQuote(d, state)
  const shop = b.shop
  const error = quoteError(state, b)
  const ready = !error
  const money = (n: number | null) => (ready && n !== null ? formatAmount(n) : '—')
  const rows: [string, number | null, number | null][] = d.designOnly
    ? []
    : [
        ['Filament', b.materialCost, shop.material],
        ['Waste · ' + rates.wastePct + '%', b.wasteCost, shop.waste],
        ['Machine & power', b.machineCost, shop.machine],
      ]
  if (b.setupCost) rows.push(['Setup', b.setupCost, null])
  if (d.cad) rows.push(['CAD design', b.cadFee, shop.cadCost])
  for (const item of b.addons) rows.push([item.name + ' × ' + item.qty, item.fee, item.cost])
  if (b.extraFee || shop.other) rows.push(['Extras', b.extraFee, shop.other])
  if (b.minimumApplied) rows.push(['Minimum adjustment', b.minimumChargeDelta, null])
  if (b.roundingDelta) rows.push(['Rounding', b.roundingDelta, null])
  if (b.deliveryFee || shop.delivery) rows.push(['Delivery', b.deliveryFee, shop.delivery])
  const extras = !!(d.extraFee || d.deliveryFee || d.otherCost || d.deliveryCost !== undefined)
  const description =
    error ||
    (d.designOnly
      ? 'Design only'
      : [
          formatAmount(b.totalGrams) + ' g',
          formatHours(b.machineHours),
          d.quantity > 1 ? formatMoney(b.perUnit, unit) + ' each' : '',
        ]
          .filter(Boolean)
          .join(' · '))
  const totalText = money(b.total)
  return (
    <div className="calculator">
      <header className="title-row">
        <h1>Print calculator</h1>
        <button className="quiet" onClick={() => setReset(true)}>
          <Icon name="refresh" size={15} />
          Reset
        </button>
      </header>
      <div className="workspace">
        <div className="inputs">
          {!d.designOnly && (
            <>
              <section>
                <div className="section-line">
                  <h2>Material</h2>
                  <button className="text-link" onClick={() => navigate('#/settings/filaments')}>
                    Edit filaments
                    <Icon name="chevronRight" size={14} />
                  </button>
                </div>
                {f ? (
                  <>
                    <div className="pair material-inputs">
                      <SelectField
                        label="Filament"
                        value={f.id}
                        onChange={(filamentId) => patchDraft({ filamentId })}
                        options={filaments.map((item) => ({
                          value: item.id,
                          label: [item.name, item.brand === 'Generic' ? '' : item.brand]
                            .filter(Boolean)
                            .join(' · '),
                        }))}
                      />
                      <NumberField
                        key={f.id}
                        label="All-in cost for 1 kg"
                        grouped
                        max={1e8}
                        value={f.costPerKg ?? 0}
                        placeholder="Set cost"
                        suffix={unit}
                        onChange={(costPerKg) => updateFilament(f.id, { costPerKg: costPerKg || undefined })}
                      />
                    </div>
                    <div className="rates-line">
                      <span>
                        Buy <b>{f.costPerKg ? formatAmount(f.costPerKg / 1000) : '—'}</b> / g
                      </span>
                      <span>
                        Sell <b>{formatAmount(f.pricePerGram)}</b> / g
                      </span>
                    </div>
                    <p className="kg-help field-hint">Include shipping and payment fees once.</p>
                  </>
                ) : (
                  <button className="btn btn-accent" onClick={() => navigate('#/settings/filaments')}>
                    Add a filament
                  </button>
                )}
              </section>
              <section>
                <div className="section-line">
                  <h2>Print details</h2>
                  <div className="mode" role="group" aria-label="Slicer input">
                    <button aria-pressed={!plate} onClick={() => patchDraft({ mode: 'piece' })}>
                      Per piece
                    </button>
                    <button aria-pressed={plate} onClick={() => patchDraft({ mode: 'plate' })}>
                      Whole plate
                    </button>
                  </div>
                </div>
                <div className="pair print-fields">
                  <NumberField
                    label={plate ? 'Plate weight' : 'Weight'}
                    suffix="g"
                    max={1e6}
                    value={d.weightG}
                    onChange={(weightG) => patchDraft({ weightG })}
                  />
                  <NumberField
                    label="Quantity"
                    suffix="pcs"
                    min={1}
                    max={10000}
                    integer
                    value={d.quantity}
                    onChange={(quantity) => patchDraft({ quantity })}
                  />
                  <NumberField
                    label="Hours"
                    suffix="hr"
                    max={1000}
                    integer
                    value={Number(h)}
                    onChange={(n) => patchDraft({ printHoursPerUnit: hoursFromParts(String(n), m) })}
                  />
                  <NumberField
                    label="Minutes"
                    suffix="min"
                    max={59}
                    integer
                    value={Number(m)}
                    onChange={(n) => patchDraft({ printHoursPerUnit: hoursFromParts(h, String(n)) })}
                  />
                </div>
                {plate && <p className="field-hint">Use the weight and time for the entire plate.</p>}
              </section>
            </>
          )}
          <Services addonFee={b.addonFee} />
          <details className="extras">
            <summary>
              Extras &amp; delivery {extras && <small>Included</small>} <Icon name="chevronDown" size={16} />
            </summary>
            <div className="pair">
              <NumberField
                label="Extra charge"
                value={d.extraFee ?? 0}
                max={1e8}
                suffix={unit}
                onChange={(extraFee) => patchDraft({ extraFee })}
              />
              <NumberField
                label="Your extra costs"
                value={d.otherCost ?? 0}
                max={1e8}
                suffix={unit}
                onChange={(otherCost) => patchDraft({ otherCost })}
              />
              <NumberField
                label="Delivery charge"
                value={d.deliveryFee ?? 0}
                max={1e8}
                suffix={unit}
                onChange={(deliveryFee) => patchDraft({ deliveryFee })}
              />
              <NumberField
                label="Your delivery cost"
                value={d.deliveryCost ?? d.deliveryFee ?? 0}
                max={1e8}
                suffix={unit}
                onChange={(deliveryCost) => patchDraft({ deliveryCost })}
              />
            </div>
            <p className="field-hint">
              One-time fees for this print. Only include delivery to your customer here.
            </p>
            {d.deliveryCost !== undefined && (
              <button className="text-link" onClick={() => patchDraft({ deliveryCost: undefined })}>
                Match delivery charge
              </button>
            )}
          </details>
        </div>
        <aside className="result" aria-label="Estimate">
          <div className="headline">
            <LayerStudy />
            <p className="kicker">Client price</p>
            <div
              className="amount"
              data-size={totalText.length > 11 ? 'long' : totalText.length > 7 ? 'medium' : 'short'}
              aria-live="polite"
            >
              <span>{totalText}</span> <small>{unit}</small>
            </div>
            <p className="result-sub">{description}</p>
          </div>
          <div className="metrics">
            <div>
              <span>My cost</span>
              <strong>{money(shop.cost)}</strong>
            </div>
            <div>
              <span>
                Est. profit {ready && shop.margin !== null && <em>{formatAmount(shop.margin)}%</em>}
              </span>
              <strong className={ready && (shop.profit ?? 0) < 0 ? 'negative' : ''}>
                {money(shop.profit)}
              </strong>
            </div>
          </div>
          {ready && !d.designOnly && !f?.costPerKg && (
            <p className="result-sub">Enter your 1 kg cost to see profit.</p>
          )}
          {ready &&
            shop.cost !== null &&
            ((b.cadFee > 0 && !shop.cadCost) || b.addons.some((a) => a.fee > 0 && !a.cost)) && (
              <p className="result-sub cost-note">
                Some service costs are zero. Include labor and supplies for a more accurate profit.
              </p>
            )}
          <div className="breakdown">
            {ready ? (
              <table className="comparison" aria-label="Price and cost breakdown">
                <thead>
                  <tr>
                    <th scope="col">Breakdown</th>
                    <th scope="col">Client price</th>
                    <th scope="col">My cost</th>
                  </tr>
                </thead>
                <tbody>
                  {rows.map(([label, price, cost], i) => (
                    <tr key={i}>
                      <th scope="row">{label}</th>
                      <td>{money(price)}</td>
                      <td>{money(cost)}</td>
                    </tr>
                  ))}
                </tbody>
                <tfoot>
                  <tr>
                    <th scope="row">Total · {unit}</th>
                    <td>{money(b.total)}</td>
                    <td>{money(shop.cost)}</td>
                  </tr>
                </tfoot>
              </table>
            ) : (
              <>
                <h2>Current rates</h2>
                <dl>
                  <div>
                    <dt>Machine</dt>
                    <dd>{formatAmount(rates.machinePerHour)} / h</dd>
                  </div>
                  <div>
                    <dt>Electricity</dt>
                    <dd>{formatAmount(rates.electricityPerHour)} / h</dd>
                  </div>
                  <div>
                    <dt>Waste allowance</dt>
                    <dd>{formatAmount(rates.wastePct)}%</dd>
                  </div>
                  <div>
                    <dt>Minimum charge</dt>
                    <dd>{formatMoney(rates.minimumCharge, unit)}</dd>
                  </div>
                </dl>
              </>
            )}
            <button className="invoice-btn" disabled={!ready} onClick={() => navigate('#/invoice')}>
              <Icon name="receipt" size={18} />
              Invoice / Voucher
              <Icon name="arrowRight" size={17} />
            </button>
            <button className="rate-link" onClick={() => navigate('#/settings/rates')}>
              <Icon name="settings" size={16} />
              Edit rates
              <Icon name="chevronRight" size={14} />
            </button>
          </div>
        </aside>
      </div>
      <ConfirmDialog
        open={reset}
        title="Reset calculation?"
        message="Clear the print details and extras. Your material prices and rates will stay saved."
        confirmLabel="Reset"
        onCancel={() => setReset(false)}
        onConfirm={() => {
          resetDraft()
          setReset(false)
        }}
      />
    </div>
  )
}
