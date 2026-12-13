import { useState } from 'react'
import { version } from '../../package.json'
import { useRouter } from '../router/useRouter.ts'
import { useAppStore, useRecoveryData, commitState } from '../store/store.ts'
import { updateTheme } from '../store/actions.ts'
import { Icon } from '../components/icons/Icons.tsx'
import { Button } from '../components/ui/Button.tsx'
import { ConfirmDialog } from '../components/ui/ConfirmDialog.tsx'
import { SegmentedControl } from '../components/ui/SegmentedControl.tsx'
import { downloadJson, downloadJsonText, pickJsonFile, readTextFile, todayStamp } from '../lib/files.ts'
import { buildBackup, parseBackup, MAX_IMPORT_BYTES } from '../lib/validate.ts'
import { formatAmount } from '../lib/money.ts'
import { useToast } from '../hooks/useToast.ts'
import type { AppState } from '../lib/types.ts'

export function SettingsPage() {
  const state = useAppStore((s) => s)
  const { rates, filaments, unit, theme } = state
  const { navigate } = useRouter()
  const recovery = useRecoveryData()
  const { show } = useToast()
  const [pending, setPending] = useState<AppState | null>(null)

  async function restore() {
    try {
      const file = await pickJsonFile()
      if (file) setPending(parseBackup(await readTextFile(file, MAX_IMPORT_BYTES)))
    } catch (e) {
      show(
        e instanceof Error && !(e instanceof SyntaxError) ? e.message : 'Choose a valid calculator backup.',
        'danger',
      )
    }
  }
  return (
    <div className="studio-page settings-hub">
      <h1 className="page-title">Settings</h1>
      <div className="group">
        <button className="nav-row" onClick={() => navigate('#/settings/filaments')}>
          <Icon name="layers" />
          <span className="list-main">
            <span className="list-title">Filaments</span>
            <span className="list-sub">Cost per kg and selling price per gram</span>
          </span>
          <span className="nav-badge">{filaments.length}</span>
          <Icon name="chevronRight" size={16} />
        </button>
        <button className="nav-row" onClick={() => navigate('#/settings/services')}>
          <Icon name="box" />
          <span className="list-main">
            <span className="list-title">CAD &amp; add-ons</span>
            <span className="list-sub">Preset prices and private costs</span>
          </span>
          <Icon name="chevronRight" size={16} />
        </button>
        <button className="nav-row" onClick={() => navigate('#/settings/rates')}>
          <Icon name="clock" />
          <span className="list-main">
            <span className="list-title">Pricing</span>
            <span className="list-sub">Machine, power, waste and rounding</span>
          </span>
          <span className="nav-badge">
            {formatAmount(rates.machinePerHour + rates.electricityPerHour)} {unit}/h
          </span>
          <Icon name="chevronRight" size={16} />
        </button>
      </div>
      <div className="group group-body stack">
        <h2>Appearance</h2>
        <SegmentedControl
          label="Appearance"
          value={theme}
          onChange={updateTheme}
          segments={[
            { label: 'Light', value: 'light' },
            { label: 'Dark', value: 'dark' },
            { label: 'System', value: 'system' },
          ]}
        />
      </div>
      <details className="group" open={recovery !== null}>
        <summary>
          Backup <Icon name="chevronDown" size={16} />
        </summary>
        <div className="group-body stack">
          <p className="field-hint">
            Prices and the current calculation are stored in this browser. Back them up before clearing site
            data or switching devices.
          </p>
          {recovery !== null && (
            <Button onClick={() => downloadJsonText('polycrafy-recovery.json', recovery)}>
              Download original data
            </Button>
          )}
          <div className="btn-row">
            <Button
              disabled={recovery !== null}
              onClick={() => downloadJson('polycrafy-' + todayStamp() + '.json', buildBackup(state))}
            >
              Back up
            </Button>
            <Button onClick={restore}>Restore file</Button>
          </div>
        </div>
      </details>
      <p className="version">PolyCrafy · {version}</p>
      <ConfirmDialog
        open={!!pending}
        title="Restore calculator?"
        message={
          'Replace your current calculation, rates, presets, studio details and filaments with the selected backup (' +
          (pending?.filaments.length ?? 0) +
          ' materials). Older backups import prices only.'
        }
        destructive
        confirmLabel="Restore"
        onCancel={() => setPending(null)}
        onConfirm={() => {
          if (pending && commitState(pending, true)) show('Calculator restored', 'success')
          setPending(null)
        }}
      />
    </div>
  )
}
