import test from 'node:test'
import assert from 'node:assert/strict'
import { createDefaultState } from '../src/lib/defaults.ts'
import { parseStoredState, parseBackup, buildBackup } from '../src/lib/validate.ts'
import { parsePath } from '../src/router/routes.ts'

const legacy = {
  version: 2,
  profile: { studioName: 'My Shop', phone: 'private', currencySymbol: 'Ks' },
  rates: {
    electricityPerKWh: 200,
    printerWatts: 500,
    machinePerHour: 800,
    laborPerHour: 3000,
    setupMinutes: 30,
    roundingStep: 1000,
  },
  filaments: [
    {
      id: 'a',
      name: 'PLA',
      brand: 'Generic',
      pricePerGram: 175,
      costPerKg: 45000,
      swatch: '#111111',
      stockG: 222,
    },
    { id: 'b', name: 'PETG', spoolWeightG: 500, spoolPrice: 24000 },
  ],
  draft: { customerName: 'Legacy', filamentId: 'a', weightG: 50 },
  preferences: { theme: 'dark' },
  orders: [{ customerName: 'Legacy' }],
}

test('Migrating legacy prices never copies private records, color or inventory', () => {
  const s = parseStoredState(JSON.stringify(legacy), true)
  assert.equal(s.unit, 'Ks')
  assert.equal(s.theme, 'dark')
  assert.equal(s.rates.electricityPerHour, 100)
  assert.equal(s.rates.machinePerHour, 800)
  assert.equal(s.rates.setupFee, 1500)
  assert.equal(s.filaments[0].costPerKg, 45000)
  assert.equal(s.filaments[0].pricePerGram, 175)
  assert.equal(s.draft.weightG, 0)
  assert.doesNotMatch(JSON.stringify(buildBackup(s)), /Legacy|customer|orders|swatch|stockG|phone/)
})
test('Legacy partial spools become kg prices without guessing the selling price', () => {
  const s = parseStoredState(JSON.stringify(legacy), true)
  assert.equal(s.filaments[1].costPerKg, 48000)
  assert.equal(s.filaments[1].pricePerGram, 0)
  assert.equal(s.filaments[1].needsReview, true)
})
test('Old full backups and settings import only calculator preferences and pricing', () => {
  const app = 'polycrafy-calculator'
  const full = parseBackup(JSON.stringify({ app, kind: 'full-backup', state: legacy }))
  const config = parseBackup(JSON.stringify({ app, schemaVersion: 3, ...legacy }))
  assert.deepEqual(config, full)
  assert.equal(config.filaments[0].pricePerGram, 175)
})
test('Previous printer settings become the hourly running cost', () => {
  const s = parseStoredState(
    JSON.stringify({
      ...legacy,
      draft: { printerId: 'p' },
      rates: {
        ...legacy.rates,
        printers: [
          { id: 'p', purchase: 1500000, maintenance: 0, lifetimeHours: 3000, watts: 150, perKWh: 500 },
        ],
      },
    }),
    true,
  )
  assert.equal(s.rates.operatingCostPerHour, 575)
})
test('Full calculator backup preserves prices, custom expenses, zero fees and draft', () => {
  const s = createDefaultState()
  Object.assign(s.draft, {
    weightG: 41,
    mode: 'plate',
    quantity: 3,
    printHoursPerUnit: 2.5,
    deliveryCost: 0,
    deliveryFee: 2000,
    otherCost: 500,
    extraFee: 1000,
  })
  s.rates.operatingCostPerHour = 0
  const restored = parseBackup(JSON.stringify(buildBackup(s)))
  assert.deepEqual(restored.draft, s.draft)
  assert.deepEqual(restored.rates, s.rates)
  assert.equal(restored.filaments[0].costPerKg, 40000)
})
test('Corrupt, duplicate and future data cannot replace saved rates', () => {
  const s = createDefaultState()
  assert.throws(() => parseBackup('{broken'))
  assert.throws(() => parseBackup('{}'))
  assert.throws(() => parseStoredState(JSON.stringify({ ...s, version: 999 })))
  assert.throws(() => parseStoredState(JSON.stringify({ ...s, filaments: [...s.filaments, s.filaments[0]] })))
})
test('Deleted screen links return to the calculator', () => {
  assert.equal(parsePath('#/orders').name, 'calculate')
  for (const hash of ['#/invoice', '#/voucher']) assert.equal(parsePath(hash).name, 'invoice')
  assert.equal(parsePath('#/settings/filaments').param, 'filaments')
})
