import {
  STATE_VERSION,
  type Service,
  type AppState,
  type Filament,
  type QuoteInput,
  type Rates,
} from './types.ts'

export const DEFAULT_RATES: Rates = {
  electricityPerHour: 1000,
  machinePerHour: 1000,
  setupFee: 0,
  wastePct: 5,
  minimumCharge: 3000,
  roundingStep: 500,
  roundingMode: 'up',
}

export const DEFAULT_FILAMENTS: Filament[] = [
  { id: 'fil-pla', name: 'PLA', brand: 'Generic', pricePerGram: 150, costPerKg: 40000 },
  { id: 'fil-pla-plus', name: 'PLA+', brand: 'eSun', pricePerGram: 200 },
  { id: 'fil-petg', name: 'PETG', brand: 'eSun', pricePerGram: 200 },
  { id: 'fil-abs', name: 'ABS', brand: 'Generic', pricePerGram: 180 },
  { id: 'fil-tpu', name: 'TPU 95A', brand: 'Generic', pricePerGram: 250 },
  { id: 'fil-silk', name: 'PLA Silk', brand: 'Generic', pricePerGram: 220 },
]

export const DEFAULT_CAD_TIERS: Service[] = [
  { id: 'cad-free', name: 'Free STL', price: 0, cost: 0 },
  { id: 'cad-repair', name: 'STL repair', price: 5000, cost: 0 },
  {
    id: 'cad-simple',
    name: 'Simple design',
    price: 15000,
    cost: 0,
  },
  {
    id: 'cad-complex',
    name: 'Complex design',
    price: 40000,
    cost: 0,
  },
]

export const DEFAULT_ADDONS: Service[] = [
  { id: 'add-box', name: 'Cardboard box', price: 1500, cost: 0 },
  { id: 'add-bubble', name: 'Bubble wrap', price: 1000, cost: 0 },
  { id: 'add-gift', name: 'Gift bag & ribbon', price: 2500, cost: 0 },
  { id: 'add-sanding', name: 'Sanding & primer', price: 4000, cost: 0 },
  { id: 'add-acetone', name: 'Acetone smoothing', price: 5000, cost: 0 },
  { id: 'add-inserts', name: 'Brass inserts (4 pcs)', price: 4000, cost: 0 },
  { id: 'add-m3', name: 'M3 screw set', price: 3000, cost: 0 },
]

export const DEFAULT_STUDIO = { name: 'PolyCrafy', contact: '', footer: 'Thank you for choosing PolyCrafy.' }

export function createDraft(filamentId: string): QuoteInput {
  return { filamentId, weightG: 0, printHoursPerUnit: 0, quantity: 1, mode: 'piece' }
}

export function createDefaultState(): AppState {
  return {
    version: STATE_VERSION,
    cadTiers: DEFAULT_CAD_TIERS.map((item) => ({ ...item })),
    addons: DEFAULT_ADDONS.map((item) => ({ ...item })),
    studio: { ...DEFAULT_STUDIO },
    theme: 'light',
    unit: 'MMK',
    rates: { ...DEFAULT_RATES },
    filaments: DEFAULT_FILAMENTS.map((item) => ({ ...item })),
    draft: createDraft(DEFAULT_FILAMENTS[0].id),
  }
}
