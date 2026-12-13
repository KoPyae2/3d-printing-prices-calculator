import test from 'node:test'
import assert from 'node:assert/strict'
import { createDefaultState } from '../src/lib/defaults.ts'
import { calculateQuote } from '../src/lib/pricing.ts'
import { buildInvoice, type InvoiceFields } from '../src/lib/voucher.ts'
import { buildBackup, parseBackup, parseStoredState } from '../src/lib/validate.ts'
import { cents } from '../src/lib/money.ts'

const fields: InvoiceFields = {
  invoiceNo: 'PC-001',
  createdAt: '2026-12-14T07:00:00.000Z',
  kind: 'INVOICE',
  customerName: 'မသီတာ',
  customerPhone: '',
  productName: 'Desk organizer',
  notes: '',
  paid: 0,
  showSpecs: true,
}
function sample() {
  const s = createDefaultState()
  s.draft = {
    ...s.draft,
    weightG: 100,
    printHoursPerUnit: 5,
    quantity: 5,
    mode: 'plate',
    cad: { id: 'model', name: 'Simple design', price: 15000, cost: 5000 },
    addons: [{ id: 'box', name: 'Box', price: 1500, cost: 500, qty: 2 }],
    deliveryFee: 3000,
    deliveryCost: 2000,
  }
  return s
}

test('Print, CAD, independent add-on quantities and outgoing delivery reconcile on both sides', () => {
  const s = sample()
  const b = calculateQuote(s.draft, s)
  assert.equal(b.total, 47000)
  assert.equal(b.shop.cost, 22200)
  assert.equal(b.shop.profit, 24800)
  const doc = buildInvoice(s, { ...fields, paid: 10000 })
  assert.deepEqual(
    doc.lines.map((l) => [l.qty, l.amount]),
    [
      ['5', 25750],
      ['1', 15000],
      ['2', 3000],
      ['', 250],
      ['', 3000],
    ],
  )
  assert.equal(doc.total, b.total)
  assert.equal(doc.balance, 37000)
  s.draft.mode = 'piece'
  const piece = calculateQuote(s.draft, s)
  assert.equal(piece.total, 150000)
  assert.equal(piece.shop.cost, 79000)
  assert.equal(piece.shop.profit, 71000)
})
test('Private costs cannot change the public invoice or expose shop rates', () => {
  const s = sample()
  const doc = buildInvoice(s, fields)
  s.filaments[0].costPerKg = 12345
  s.rates.operatingCostPerHour = 1234
  s.draft.cad!.cost = 1111
  s.draft.addons![0].cost = 222
  s.draft.deliveryCost = 3333
  s.draft.otherCost = 444
  assert.deepEqual(buildInvoice(s, fields), doc)
  assert.doesNotMatch(JSON.stringify(doc), /cost|profit|margin|shop|rates|pricePerGram/i)
  s.filaments[0].costPerKg = undefined
  assert.equal(calculateQuote(s.draft, s).shop.cost, null)
  assert.deepEqual(buildInvoice(s, fields), doc)
  assert.equal(buildInvoice(s, { ...fields, showSpecs: false }).lines[0].sub, '')
})
test('Design-only skips print charges, setup and unknown spool cost', () => {
  const s = sample()
  s.filaments = []
  s.rates.setupFee = 5000
  s.draft.designOnly = true
  const b = calculateQuote(s.draft, s)
  assert.equal(b.total, 21000)
  assert.equal(b.shop.cost, 8000)
  assert.equal(b.shop.profit, 13000)
  assert.equal(b.perUnit, b.total)
  const doc = buildInvoice(s, { ...fields, paid: b.total, kind: 'VOUCHER' })
  assert.equal(doc.balance, 0)
  assert.equal(doc.lines.length, 3)
  s.draft.cad = undefined
  assert.throws(() => buildInvoice(s, fields), /CAD/)
})
test('Invoice rejects missing print input, invalid payments and missing number', () => {
  assert.throws(() => buildInvoice(createDefaultState(), fields), /weight/)
  for (const paid of [-1, NaN, Infinity, 47001])
    assert.throws(() => buildInvoice(sample(), { ...fields, paid }))
  assert.throws(() => buildInvoice(sample(), { ...fields, invoiceNo: '   ' }))
})
test('Public lines reconcile for minimum charges, signed rounding, service quantities and delivery', () => {
  const s = sample()
  s.draft.extraFee = 175
  s.draft.addons!.push({ id: 'paint', name: 'Painting', price: 153.47, cost: 90, qty: 3 })
  for (const roundingMode of ['exact', 'up', 'nearest'] as const) {
    for (const minimumCharge of [0, 46000]) {
      for (const weightG of [0.05, 1, 14.5, 100, 1000]) {
        Object.assign(s.rates, { roundingMode, minimumCharge, setupFee: 123 })
        s.draft.weightG = weightG
        const doc = buildInvoice(s, fields)
        assert.equal(cents(doc.lines.reduce((sum, item) => sum + item.amount, 0)), doc.total)
        assert.equal(doc.lines.at(-1)?.amount, 3000)
      }
    }
  }
})
test('Backup preserves presets, active services and shop details, and calculator upgrades import only old catalogs', () => {
  const s = sample()
  s.studio.contact = 'Studio contact'
  s.addons = [{ id: 'custom', name: 'Seal', price: 400, cost: 200 }]
  const restored = parseBackup(JSON.stringify(buildBackup(s)))
  assert.deepEqual(restored.draft.cad, s.draft.cad)
  assert.deepEqual(restored.draft.addons, s.draft.addons)
  assert.deepEqual(restored.addons, s.addons)
  assert.deepEqual(restored.studio, s.studio)
  const older = JSON.stringify({ ...s, addons: undefined, cadTiers: undefined, studio: undefined })
  const migrated = parseStoredState(
    older,
    false,
    JSON.stringify({ addons: s.addons, cadTiers: [{ id: 'a', name: 'CAD', price: 4500 }], orders: [fields] }),
  )
  assert.deepEqual(migrated.addons, s.addons)
  assert.equal(migrated.cadTiers[0].cost, 0)
  assert.doesNotMatch(JSON.stringify(migrated), /customer|orders|မသီတာ/)
  assert.deepEqual(parseStoredState(older, false, '{bad').addons, createDefaultState().addons)
  assert.throws(() => parseStoredState(JSON.stringify({ ...s, addons: [...s.addons, ...s.addons] })))
})
