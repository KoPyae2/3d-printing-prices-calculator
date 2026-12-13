import { createDraft } from '../lib/defaults.ts'
import { newId } from '../lib/id.ts'
import type { Filament, QuoteInput, Rates, ThemePreference } from '../lib/types.ts'
import { setState } from './store.ts'

export function updateTheme(theme: ThemePreference) {
  setState((s) => ({ ...s, theme }))
}

export function updateRates(patch: Partial<Rates>) {
  setState((s) => ({ ...s, rates: { ...s.rates, ...patch } }))
}

export function addFilament(input: Omit<Filament, 'id'> & { id?: string }): string {
  const id = input.id ?? newId('fil')
  setState((current) => ({
    ...current,
    filaments: [...current.filaments, { ...input, id }],
    draft: current.draft.filamentId ? current.draft : { ...current.draft, filamentId: id },
  }))
  return id
}

export function updateFilament(id: string, patch: Partial<Filament>): void {
  setState((current) => ({
    ...current,
    filaments: current.filaments.map((item) => (item.id === id ? { ...item, ...patch, id } : item)),
  }))
}

export function removeFilament(id: string): void {
  setState((current) => {
    const remaining = current.filaments.filter((item) => item.id !== id)
    const fallbackId = remaining[0]?.id ?? ''
    return {
      ...current,
      filaments: remaining,
      draft: current.draft.filamentId === id ? { ...current.draft, filamentId: fallbackId } : current.draft,
    }
  })
}
export function patchDraft(patch: Partial<QuoteInput>) {
  setState((s) => ({ ...s, draft: { ...s.draft, ...patch } }))
}
export function resetDraft() {
  setState((s) => ({ ...s, draft: createDraft(s.draft.filamentId) }))
}
