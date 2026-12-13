import { test } from 'node:test'
import assert from 'node:assert/strict'
import { createDefaultState } from '../src/lib/defaults.ts'
import { cents, parseNumber, readNumber } from '../src/lib/money.ts'
import { calculateQuote, validateQuoteInput } from '../src/lib/pricing.ts'
import type { QuoteInput } from '../src/lib/types.ts'

function print(draft: Partial<QuoteInput> = {}) {
  const s = createDefaultState()
  return calculateQuote({ ...s.draft, weightG: 100, printHoursPerUnit: 5, ...draft }, s)
}

test('All-in cost uses inbound fees once and never changes the selected selling rate', () => {
  const b = print()
  assert.equal(b.total, 26000)
  assert.equal(b.shop.material, 4000)
  assert.equal(b.shop.waste, 200)
  assert.equal(b.shop.cost, 14200)
  assert.equal(b.shop.profit, 11800)
  assert.equal(b.shop.margin, 45.38)
  const s = createDefaultState()
  s.filaments[0].costPerKg = 50000
  const revised = calculateQuote({ ...s.draft, weightG: 100, printHoursPerUnit: 5 }, s)
  assert.equal(revised.total, b.total)
  assert.equal(revised.shop.cost, 15250)
})

test('Plate time and material are used once. Quantity only divides the price', () => {
  const plate = print({ mode: 'plate', quantity: 5 })
  assert.equal(plate.total, 26000)
  assert.equal(plate.perUnit, 5200)
  assert.equal(plate.machineHours, 5)
  assert.equal(plate.totalGrams, 100)
  const piece = print({ quantity: 5 })
  assert.equal(piece.machineHours, 25)
  assert.equal(piece.totalGrams, 500)
  assert.equal(piece.total, 129000)
})

test('Outbound delivery and actual courier cost are separate and applied once', () => {
  assert.equal(print({ deliveryFee: 3000 }).shop.profit, 11800)
  assert.equal(print({ deliveryFee: 3000, deliveryCost: 0 }).shop.profit, 14800)
  assert.equal(print({ deliveryCost: 1000 }).shop.profit, 10800)
  const extra = print({ extraFee: 1000, otherCost: 400, deliveryFee: 3000, deliveryCost: 2000 })
  assert.equal(extra.total, 30000)
  assert.equal(extra.shop.cost, 16600)
  assert.equal(extra.shop.profit, 13400)
})

test('Unknown kg cost does not fabricate profit or margin', () => {
  const b = print({ filamentId: 'fil-petg' })
  assert.ok(b.total > 0)
  assert.equal(b.shop.material, null)
  assert.equal(b.shop.cost, null)
  assert.equal(b.shop.profit, null)
  assert.equal(b.shop.margin, null)
})

test('An operating cost override can reveal a loss without repricing the print', () => {
  const s = createDefaultState()
  const d = { ...s.draft, weightG: 100, printHoursPerUnit: 5 }
  s.rates.operatingCostPerHour = 5000
  const b = calculateQuote(d, s)
  assert.equal(b.total, 26000)
  assert.equal(b.shop.cost, 29200)
  assert.equal(b.shop.profit, -3200)
  s.rates.operatingCostPerHour = 0
  assert.equal(calculateQuote(d, s).shop.cost, 4200)
})

test('Myanmar digits and invalid mixed strings', () => {
  assert.equal(parseNumber('၄၀,၀၀၀'), 40000)
  assert.equal(parseNumber('၁၂.၅'), 12.5)
  assert.equal(readNumber('၁2.၅'), 12.5)
  for (const text of ['40,00', '1e3', 'wrong', '1..5']) assert.equal(readNumber(text), null)
})

test('No quote with a stale selection or unconfirmed selling price', () => {
  const s = createDefaultState()
  const d = { ...s.draft, weightG: 20, printHoursPerUnit: 1 }
  assert.ok(validateQuoteInput(d, []))
  s.filaments[0].needsReview = true
  assert.ok(validateQuoteInput(d, s.filaments))
})

test('Minimum and both cost and price components reconcile across 24,192 scenarios', () => {
  const s = createDefaultState()
  let count = 0
  for (const roundingMode of ['up', 'nearest', 'exact'] as const)
    for (const mode of ['piece', 'plate'] as const)
      for (const weightG of [1, 5, 10, 12.5, 20, 100, 152.5])
        for (const minutes of [1, 15, 30, 39, 60, 150, 300, 721])
          for (const quantity of [1, 2, 5, 10])
            for (const extraFee of [0, 1500, 4000])
              for (const deliveryFee of [0, 1000, 1500])
                for (const minimumCharge of [0, 3200]) {
                  Object.assign(s.rates, { roundingMode, minimumCharge })
                  const b = calculateQuote(
                    {
                      ...s.draft,
                      weightG,
                      mode,
                      quantity,
                      extraFee,
                      deliveryFee,
                      printHoursPerUnit: minutes / 60,
                    },
                    s,
                  )
                  assert.ok(b.total >= minimumCharge + deliveryFee)
                  assert.equal(
                    cents(
                      b.materialCost +
                        b.wasteCost +
                        b.machineCost +
                        b.setupCost +
                        extraFee +
                        deliveryFee +
                        b.roundingDelta +
                        b.minimumChargeDelta,
                    ),
                    b.total,
                  )
                  assert.equal(
                    cents(b.shop.material! + b.shop.waste! + b.shop.machine + deliveryFee),
                    b.shop.cost,
                  )
                  assert.equal(cents(b.total - b.shop.cost!), b.shop.profit)
                  count++
                }
  assert.equal(count, 24192)
})
