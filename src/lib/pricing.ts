import type { AppState, Filament, QuoteInput, Rates } from './types.ts'
import { applyRounding, cents } from './money.ts'

export type PricingConfig = Pick<AppState, 'filaments' | 'rates'>

function nonnegative(value?: number): number {
  return value !== undefined && Number.isFinite(value) && value > 0 ? value : 0
}

export function sanitizeQuantity(value: number): number {
  return Math.max(1, Math.floor(nonnegative(value)))
}

/** Legacy public name. This is the customer selling rate. */
export function costPerGram(filament?: Filament): number {
  return nonnegative(filament?.pricePerGram)
}

export function electricityPerHour(rates: Rates): number {
  return nonnegative(rates.electricityPerHour)
}

export function calculateQuote(input: QuoteInput, config: PricingConfig) {
  const { rates } = config
  const quantity = input.designOnly ? 1 : sanitizeQuantity(input.quantity)
  const multiplier = input.designOnly ? 0 : input.mode === 'plate' ? 1 : quantity
  const totalGrams = Number((nonnegative(input.weightG) * multiplier).toFixed(6))
  const machineHours = nonnegative(input.printHoursPerUnit) * multiplier
  const filament = config.filaments.find((item) => item.id === input.filamentId)
  const perGram = costPerGram(filament)
  const materialCost = cents(totalGrams * perGram)
  const wasteRate = nonnegative(rates.wastePct) / 100
  const wasteCost = cents(materialCost * wasteRate)
  const electricRate = electricityPerHour(rates)
  const electricityCost = cents(electricRate * machineHours)
  const wearCost = cents(nonnegative(rates.machinePerHour) * machineHours)
  const machineCost = cents(electricityCost + wearCost)
  const hasPrintWork = totalGrams > 0 || machineHours > 0
  const setupCost = hasPrintWork ? cents(nonnegative(rates.setupFee)) : 0
  const operationCost = cents(machineCost + wasteCost + setupCost)

  const extraFee = cents(nonnegative(input.extraFee))
  // CAD is per job. Each add-on has its own quantity, independent of print copies.
  const cadFee = cents(nonnegative(input.cad?.price))
  const cadCost = cents(nonnegative(input.cad?.cost))
  const addons = (input.addons ?? []).map((item) => {
    const qty = sanitizeQuantity(item.qty)
    return {
      name: item.name.trim() || 'Add-on',
      qty,
      fee: cents(nonnegative(item.price) * qty),
      cost: cents(nonnegative(item.cost) * qty),
    }
  })
  const addonFee = cents(addons.reduce((sum, item) => sum + item.fee, 0))
  const addonCost = cents(addons.reduce((sum, item) => sum + item.cost, 0))
  const subtotal = cents(materialCost + operationCost + extraFee + cadFee + addonFee)
  const floor = subtotal > 0 ? cents(nonnegative(rates.minimumCharge)) : 0
  const rawTotal = Math.max(subtotal, floor)
  const minimumChargeDelta = cents(rawTotal - subtotal)
  const rounded = applyRounding(rawTotal, nonnegative(rates.roundingStep), rates.roundingMode)
  const service = cents(Math.max(floor, rounded || rawTotal))
  const roundingDelta = cents(service - rawTotal)
  const deliveryFee = cents(nonnegative(input.deliveryFee))
  const total = cents(service + deliveryFee)

  // The landed price already includes all inbound shipping and payment fees.
  const buy = nonnegative(filament?.costPerKg)
  const material = input.designOnly ? 0 : buy ? cents((totalGrams * buy) / 1000) : null
  const waste = material === null ? null : cents(material * wasteRate)
  const machine =
    rates.operatingCostPerHour === undefined
      ? machineCost
      : cents(nonnegative(rates.operatingCostPerHour) * machineHours)
  const delivery = cents(nonnegative(input.deliveryCost ?? deliveryFee))
  const other = cents(nonnegative(input.otherCost))
  const cost =
    material === null
      ? null
      : cents(material + (waste ?? 0) + machine + delivery + other + cadCost + addonCost)
  const profit = cost === null ? null : cents(total - cost)
  const margin = profit === null || !total ? null : cents((profit * 100) / total)

  return {
    costPerGram: perGram,
    totalGrams,
    materialCost,
    machineHours,
    electricityCost,
    wearCost,
    machineCost,
    wasteCost,
    setupCost,
    operationCost,
    cadFee,
    addons,
    addonFee,
    extraFee,
    subtotal,
    minimumApplied: minimumChargeDelta > 0,
    minimumChargeDelta,
    rawTotal,
    roundingDelta,
    deliveryFee,
    total,
    perUnit: total / quantity,
    pricePerGram: totalGrams > 0 ? total / totalGrams : 0,
    shop: { cadCost, addonCost, material, waste, machine, delivery, other, cost, profit, margin },
  }
}

export function validateQuoteInput(input: QuoteInput, filaments: Filament[]): string | null {
  if (input.designOnly) return input.cad && input.cad.price > 0 ? null : 'Enter a CAD design fee.'
  const filament = filaments.find((item) => item.id === input.filamentId)
  if (!filament) return 'Choose a filament first.'
  if (filament.needsReview || !(filament.pricePerGram > 0))
    return 'Confirm the selling rate in Filaments before quoting.'
  if (!Number.isFinite(input.weightG) || !(input.weightG > 0)) return 'Enter the part weight in grams.'
  if (!Number.isInteger(input.quantity) || input.quantity < 1) return 'Quantity must be at least 1.'
  if (!Number.isFinite(input.printHoursPerUnit) || input.printHoursPerUnit <= 0)
    return 'Enter print time to include machine and power charges.'
  return null
}

export function quoteError(state: AppState, quote: ReturnType<typeof calculateQuote>) {
  if ([quote.total, quote.shop.cost].some((v) => v !== null && !Number.isSafeInteger(Math.round(v * 100))))
    return 'Check the entered amounts.'
  return (
    validateQuoteInput(state.draft, state.filaments) || (quote.total > 0 ? null : 'Check the selling price.')
  )
}
