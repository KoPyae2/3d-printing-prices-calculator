/** Customer charges and shop expenses are tracked separately, in the profile currency. */
export type Money = number

export const THEME_OPTIONS = ['dark', 'light', 'system'] as const
export type ThemePreference = (typeof THEME_OPTIONS)[number]

export const ROUNDING_MODES = ['up', 'nearest', 'exact'] as const
export type RoundingMode = (typeof ROUNDING_MODES)[number]

export const ROUNDING_MODE_LABEL: Record<RoundingMode, string> = {
  up: 'Round up',
  nearest: 'Nearest',
  exact: 'Exact',
}

/**
 * A filament with its direct selling price per gram (profit included).
 */
export interface Filament {
  id: string
  name: string
  brand: string
  /** Selling price per gram in MMK (includes filament profit, e.g. 200 MMK/g). */
  pricePerGram: Money
  /** Landed cost of 1 kg including inbound freight, transaction fees and taxes. */
  costPerKg?: Money
  needsReview?: boolean
}

export interface Rates {
  electricityPerHour: Money
  machinePerHour: Money
  operatingCostPerHour?: Money
  setupFee: Money
  wastePct: number
  minimumCharge: Money
  roundingStep: Money
  roundingMode: RoundingMode
}

export interface Service {
  id: string
  name: string
  price: Money
  cost: Money
}

export type Addon = Service & { qty: number }

export interface QuoteInput {
  cad?: Service
  addons?: Addon[]
  designOnly?: boolean
  filamentId: string
  weightG: number
  quantity: number
  mode: 'piece' | 'plate'
  printHoursPerUnit: number
  extraFee?: Money
  otherCost?: Money
  deliveryFee?: Money
  deliveryCost?: Money
}

export interface Settings {
  cadTiers: Service[]
  addons: Service[]
  studio: { name: string; contact: string; footer: string }
  filaments: Filament[]
  rates: Rates
  theme: ThemePreference
  unit: string
}

export interface AppState extends Settings {
  version: number
  draft: QuoteInput
}

export const CONFIG_APP_ID = 'polycrafy-calculator'
export const STATE_VERSION = 1
