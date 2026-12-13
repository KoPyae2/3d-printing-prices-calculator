import { useAppStore } from '../../store/store.ts'
import { updateRates } from '../../store/actions.ts'
import { SettingsSectionLayout } from './SettingsSectionLayout.tsx'
import { NumberField } from '../../components/ui/NumberField.tsx'
import { SegmentedControl } from '../../components/ui/SegmentedControl.tsx'
import { formatAmount } from '../../lib/money.ts'
import { ROUNDING_MODE_LABEL, ROUNDING_MODES, type RoundingMode } from '../../lib/types.ts'

const ROUND_SEGMENTS = ROUNDING_MODES.map((value) => ({ value, label: ROUNDING_MODE_LABEL[value] }))

export function RatesSection() {
  const rates = useAppStore((s) => s.rates)
  const symbol = useAppStore((s) => s.unit)
  const hourlyCombined = rates.electricityPerHour + rates.machinePerHour
  return (
    <SettingsSectionLayout title="Pricing" subtitle="Selling rates and your running costs.">
      <section className="group">
        <header className="group-head">
          <h2 className="group-title">Customer hourly rates</h2>
        </header>
        <div className="group-body">
          <div className="grid-2">
            <NumberField
              label="Electricity per hour"
              value={rates.electricityPerHour}
              onChange={(value) => updateRates({ electricityPerHour: value })}
              suffix={`${symbol}/hr`}
              min={0}
              max={1_000_000}
              step={100}
              integer
            />
            <NumberField
              label="Machine per hour"
              value={rates.machinePerHour}
              onChange={(value) => updateRates({ machinePerHour: value })}
              suffix={`${symbol}/hr`}
              min={0}
              max={1_000_000}
              step={100}
              integer
            />
          </div>
          <div className="split">
            <p className="field-hint">
              Combined selling rate · {formatAmount(hourlyCombined)} {symbol}/h
            </p>
          </div>
          <NumberField
            label="Your running cost per hour"
            suffix={symbol}
            value={rates.operatingCostPerHour ?? hourlyCombined}
            max={1e10}
            onChange={(operatingCostPerHour) => updateRates({ operatingCostPerHour })}
            hint="Actual machine wear and electricity combined. Used only for profit."
          />
          {rates.operatingCostPerHour !== undefined && (
            <button className="text-link" onClick={() => updateRates({ operatingCostPerHour: undefined })}>
              Use combined selling rate
            </button>
          )}
        </div>
      </section>

      <section className="group">
        <header className="group-head">
          <h2 className="group-title">Waste & setup</h2>
        </header>
        <div className="group-body">
          <div className="grid-2">
            <NumberField
              label="Waste allowance"
              value={rates.wastePct}
              onChange={(value) => updateRates({ wastePct: value })}
              suffix="%"
              min={0}
              max={100}
              step={1}
              integer
              hint="Applied to filament only."
            />
            <NumberField
              label="Setup & handling fee"
              value={rates.setupFee}
              onChange={(value) => updateRates({ setupFee: value })}
              suffix={symbol}
              min={0}
              max={10_000_000}
              step={500}
              integer
              hint="Once per print job."
            />
          </div>
        </div>
      </section>

      <section className="group">
        <header className="group-head">
          <h2 className="group-title">Minimum charge & rounding</h2>
        </header>
        <div className="group-body" style={{ display: 'flex', flexDirection: 'column', gap: 'var(--s-3)' }}>
          <NumberField
            label="Minimum charge"
            value={rates.minimumCharge}
            onChange={(value) => updateRates({ minimumCharge: value })}
            suffix={symbol}
            min={0}
            max={10_000_000}
            step={500}
            integer
            hint="Applies before delivery. Use 0 to disable."
          />
          <NumberField
            label="Rounding increment"
            value={rates.roundingStep}
            onChange={(value) => updateRates({ roundingStep: value })}
            suffix={symbol}
            min={0}
            max={1_000_000}
            step={100}
            integer
            hint="Common in Myanmar: 500 or 1,000. Set 0 for exact figures."
          />
          <SegmentedControl
            value={rates.roundingMode}
            segments={ROUND_SEGMENTS}
            onChange={(value) => updateRates({ roundingMode: value as RoundingMode })}
            label="Rounding rule"
          />
        </div>
      </section>
    </SettingsSectionLayout>
  )
}
