import { clamp } from './money.ts'
import {
  CONFIG_APP_ID,
  ROUNDING_MODES,
  STATE_VERSION,
  THEME_OPTIONS,
  type Service,
  type AppState,
  type Filament,
  type Rates,
  type RoundingMode,
  type ThemePreference,
} from './types.ts'
import { createDraft, DEFAULT_ADDONS, DEFAULT_CAD_TIERS, DEFAULT_STUDIO } from './defaults.ts'

export class ValidationError extends Error {
  constructor(message: string) {
    super(message)
    this.name = 'ValidationError'
  }
}

/** Rejects input before parsing so a huge file cannot lock the tab. */
export const MAX_IMPORT_BYTES = 16_000_000

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value)
}

function str(value: unknown, field: string, max = 200): string {
  if (typeof value !== 'string') throw new ValidationError(`${field} must be text.`)
  return value.trim().slice(0, max)
}

function optionalStr(value: unknown, max = 500): string {
  return typeof value === 'string' ? value.trim().slice(0, max) : ''
}

function num(value: unknown, field: string, min: number, max: number): number {
  if (typeof value !== 'number' || !Number.isFinite(value)) {
    throw new ValidationError(`${field} must be a number.`)
  }
  return clamp(value, min, max)
}

function list<T>(value: unknown, field: string, parse: (item: unknown, index: number) => T): T[] {
  if (!Array.isArray(value)) throw new ValidationError(`${field} must be a list.`)
  return value.map((item, index) => parse(item, index))
}

function optionalNum(value: unknown, max = 100_000_000): number | undefined {
  return typeof value === 'number' && Number.isFinite(value) ? clamp(value, 0, max) : undefined
}

function parseFilament(item: unknown, index: number): Filament {
  if (!isRecord(item)) throw new ValidationError(`Filament ${index + 1} is not valid.`)
  let pricePerGram: number
  let costPerKg = optionalNum(item.costPerKg)
  let needsReview = item.needsReview === true
  if (typeof item.pricePerGram === 'number') {
    pricePerGram = num(item.pricePerGram, `Filament ${index + 1} price per gram`, 0, 1_000_000)
  } else {
    const spoolWeightG = num(item.spoolWeightG ?? 1000, `Filament ${index + 1} spool weight`, 1, 100_000)
    const spoolPrice = num(item.spoolPrice ?? 0, `Filament ${index + 1} spool price`, 0, 100_000_000)
    costPerKg = clamp((spoolPrice * 1000) / spoolWeightG, 0, 1e8)
    pricePerGram = 0
    needsReview = true
  }
  return {
    id: str(item.id, `Filament ${index + 1} id`, 80),
    name: str(item.name, `Filament ${index + 1} name`, 120),
    brand: optionalStr(item.brand, 80),
    pricePerGram,
    costPerKg,
    needsReview,
  }
}

function parseRates(value: unknown): Rates {
  if (!isRecord(value)) throw new ValidationError('Rates are missing.')
  const mode = ROUNDING_MODES.includes(value.roundingMode as RoundingMode)
    ? (value.roundingMode as RoundingMode)
    : 'up'

  let electricityPerHour: number
  if (typeof value.electricityPerHour === 'number') {
    electricityPerHour = num(value.electricityPerHour, 'Electricity per hour', 0, 1_000_000)
  } else {
    const kwh = typeof value.electricityPerKWh === 'number' ? value.electricityPerKWh : 0
    const watts = typeof value.printerWatts === 'number' ? value.printerWatts : 0
    electricityPerHour = num(Math.round((kwh * watts) / 1000), 'Electricity per hour', 0, 1_000_000)
  }

  let setupFee: number
  if (typeof value.setupFee === 'number') {
    setupFee = num(value.setupFee, 'Setup fee', 0, 10_000_000)
  } else {
    const laborPerHour = typeof value.laborPerHour === 'number' ? value.laborPerHour : 0
    const setupMinutes = typeof value.setupMinutes === 'number' ? value.setupMinutes : 0
    setupFee = num(Math.round((laborPerHour * setupMinutes) / 60), 'Setup fee', 0, 10_000_000)
  }

  return {
    operatingCostPerHour: optionalNum(value.operatingCostPerHour, 1e10),
    electricityPerHour,
    machinePerHour: num(value.machinePerHour ?? 0, 'Machine hourly', 0, 1_000_000),
    setupFee,
    wastePct: num(value.wastePct ?? 0, 'Waste', 0, 100),
    minimumCharge: num(value.minimumCharge ?? 0, 'Minimum charge', 0, 10_000_000),
    roundingStep: num(value.roundingStep ?? 0, 'Rounding step', 0, 1_000_000),
    roundingMode: mode,
  }
}

function assertUniqueIds(items: { id: string }[], label: string): void {
  const seen = new Set<string>()
  for (const item of items) {
    if (!item.id) throw new ValidationError('A catalog ID is missing.')
    if (seen.has(item.id)) throw new ValidationError(`Two ${label} share the same id (${item.id}).`)
    seen.add(item.id)
  }
}

function parseService(item: unknown): Service {
  if (!isRecord(item)) throw new ValidationError('Invalid service.')
  const id = str(item.id, 'Service ID', 80)
  if (!id) throw new ValidationError('Missing service ID.')
  return {
    id,
    name: str(item.name, 'Service name', 80),
    price: num(item.price, 'Service price', 0, 1e8),
    cost: num(item.cost ?? 0, 'Service cost', 0, 1e8),
  }
}

function catalog(value: unknown, defaults: Service[]) {
  const result = list(value ?? defaults, 'Services', parseService)
  assertUniqueIds(result, 'services')
  return result
}

function parseAddons(value: unknown) {
  const result = list(value, 'Add-ons', (item) => {
    if (!isRecord(item)) throw new ValidationError('Invalid add-on.')
    return { ...parseService(item), qty: Math.floor(num(item.qty, 'Add-on quantity', 1, 10000)) }
  })
  assertUniqueIds(result, 'add-ons')
  return result
}

// Only pricing settings cross over from the former app. Its storage remains untouched.
export function parseStoredState(raw: string, legacy = false, previous?: string | null): AppState {
  const data: unknown = JSON.parse(raw)
  if (!isRecord(data) || (!legacy && data.version !== STATE_VERSION))
    throw new ValidationError('Unknown calculator version.')
  if (!legacy) {
    if (
      !isRecord(data.draft) ||
      !isRecord(data.rates) ||
      !Array.isArray(data.filaments) ||
      !ROUNDING_MODES.includes(data.rates.roundingMode as RoundingMode)
    )
      throw new ValidationError('Incomplete calculator backup.')
    const r = data.rates
    for (const k of [
      'machinePerHour',
      'electricityPerHour',
      'setupFee',
      'wastePct',
      'minimumCharge',
      'roundingStep',
    ]) {
      if (!Number.isFinite(r[k]) || Number(r[k]) < 0) throw new ValidationError('Invalid calculator rate.')
    }
    for (const item of data.filaments) {
      if (
        !isRecord(item) ||
        !Number.isFinite(item.pricePerGram) ||
        Number(item.pricePerGram) < 0 ||
        (item.costPerKg !== undefined && (!Number.isFinite(item.costPerKg) || Number(item.costPerKg) < 0))
      )
        throw new ValidationError('Invalid filament price.')
    }
  }
  const rates = parseRates(data.rates)
  const filaments = list(data.filaments, 'Filaments', parseFilament)
  assertUniqueIds(filaments, 'filaments')
  const prefs = isRecord(data.preferences) ? data.preferences : {}
  const profile = isRecord(data.profile) ? data.profile : {}
  const d = isRecord(data.draft) ? data.draft : {}
  const preferred = d.filamentId || prefs.lastFilamentId
  const id = filaments.find((f) => f.id === preferred)?.id ?? filaments[0]?.id ?? ''
  const studio = isRecord(data.studio) ? data.studio : {}
  let cadTiers = catalog(data.cadTiers, DEFAULT_CAD_TIERS)
  let addons = catalog(data.addons, DEFAULT_ADDONS)
  if (previous && data.cadTiers === undefined && data.addons === undefined) {
    try {
      const old: unknown = JSON.parse(previous)
      if (isRecord(old)) {
        cadTiers = catalog(old.cadTiers, DEFAULT_CAD_TIERS)
        addons = catalog(old.addons, DEFAULT_ADDONS)
      }
    } catch {
      /* A broken older catalog must not block the current calculator. */
    }
  }
  const theme = data.theme ?? prefs.theme
  if (legacy && d.printerId && isRecord(data.rates) && Array.isArray(data.rates.printers)) {
    const printer = data.rates.printers.find((p) => isRecord(p) && p.id === d.printerId)
    if (isRecord(printer) && Number(printer.lifetimeHours) > 0) {
      rates.operatingCostPerHour = optionalNum(
        (Number(printer.purchase) + Number(printer.maintenance)) / Number(printer.lifetimeHours) +
          (Number(printer.watts) * Number(printer.perKWh)) / 1000,
        1e10,
      )
    }
  }
  return {
    version: STATE_VERSION,
    cadTiers,
    addons,
    studio: {
      name: optionalStr(studio.name, 80) || DEFAULT_STUDIO.name,
      contact: optionalStr(studio.contact, 150),
      footer: optionalStr(studio.footer ?? DEFAULT_STUDIO.footer, 160),
    },
    rates,
    filaments,
    theme: THEME_OPTIONS.includes(theme as ThemePreference) ? (theme as ThemePreference) : 'light',
    unit: optionalStr(data.unit ?? profile.currencySymbol, 8) || 'MMK',
    draft: legacy
      ? createDraft(id)
      : {
          ...(d.cad !== undefined ? { cad: parseService(d.cad) } : {}),
          ...(d.addons !== undefined ? { addons: parseAddons(d.addons) } : {}),
          ...(typeof d.designOnly === 'boolean' ? { designOnly: d.designOnly } : {}),
          filamentId: id,
          weightG: optionalNum(d.weightG, 1e6) ?? 0,
          quantity: Math.max(1, Math.floor(optionalNum(d.quantity, 1e4) ?? 1)),
          printHoursPerUnit: optionalNum(d.printHoursPerUnit, 60059 / 60) ?? 0,
          mode: d.mode === 'plate' ? 'plate' : 'piece',
          deliveryFee: optionalNum(d.deliveryFee),
          deliveryCost: optionalNum(d.deliveryCost),
          extraFee: optionalNum(d.extraFee),
          otherCost: optionalNum(d.otherCost),
        },
  }
}

export function buildBackup(state: AppState) {
  return { app: CONFIG_APP_ID, kind: 'calculator', state }
}

export function parseBackup(raw: string): AppState {
  const file: unknown = JSON.parse(raw)
  if (!isRecord(file) || file.app !== CONFIG_APP_ID) throw new ValidationError('Choose a PolyCrafy backup.')
  if (file.kind === 'calculator') return parseStoredState(JSON.stringify(file.state))
  if (file.kind === 'full-backup') return parseStoredState(JSON.stringify(file.state), true)
  if (typeof file.schemaVersion === 'number' && file.schemaVersion <= 3) return parseStoredState(raw, true)
  throw new ValidationError('Unsupported calculator backup.')
}
