import { useSyncExternalStore } from 'react'
import type { AppState } from '../lib/types.ts'
import { createDefaultState } from '../lib/defaults.ts'
import { parseStoredState } from '../lib/validate.ts'

const STORAGE_KEY = 'polycrafy.calculator.v1'
const LEGACY_KEY = 'polycrafy.state.v2'
const listeners = new Set<() => void>()
let unreadable = false
let recoveryRaw: string | null = null
let lastRaw: string | null = null
let dirty = false
let warning = ''
let state = loadInitial()
let writeTimer: ReturnType<typeof setTimeout> | undefined

function loadInitial(): AppState {
  try {
    const raw = localStorage.getItem(STORAGE_KEY)
    recoveryRaw = raw ?? localStorage.getItem(LEGACY_KEY)
    const loaded =
      recoveryRaw !== null
        ? parseStoredState(recoveryRaw, raw === null, raw && localStorage.getItem(LEGACY_KEY))
        : createDefaultState()
    recoveryRaw = null
    lastRaw = raw
    return loaded
  } catch {
    unreadable = true
    warning = 'Saved data unavailable. Existing storage is protected. Check storage or restore a backup.'
    return createDefaultState()
  }
}

export function getState() {
  return state
}

export function subscribe(listener: () => void) {
  listeners.add(listener)
  return () => {
    listeners.delete(listener)
  }
}

function notify() {
  for (const listener of listeners) listener()
}

export function setState(updater: (current: AppState) => AppState) {
  const next = updater(state)
  if (next === state) return
  state = next
  dirty = true
  clearTimeout(writeTimer)
  writeTimer = setTimeout(persistNow, 150)
  notify()
}

const conflict = 'Another tab changed this shop. Your edits are unsaved. Export a backup before reloading.'

// Replacement imports must be saved before updating the screen.
export function commitState(next: AppState, confirmedRestore = false): boolean {
  if (unreadable && !confirmedRestore) return false
  try {
    if (!confirmedRestore && localStorage.getItem(STORAGE_KEY) !== lastRaw) {
      warning = conflict
      notify()
      return false
    }
    const raw = JSON.stringify(next)
    localStorage.setItem(STORAGE_KEY, raw)
    clearTimeout(writeTimer)
    lastRaw = raw
    state = next
    dirty = false
    unreadable = false
    recoveryRaw = null
    warning = ''
    notify()
    return true
  } catch {
    warning = 'Could not save changes. Storage may be full or blocked. Back up your data before leaving.'
    notify()
    return false
  }
}

export function persistNow(): boolean {
  clearTimeout(writeTimer)
  return dirty ? commitState(state) : !warning
}

if (typeof window !== 'undefined') {
  window.addEventListener('storage', (e) => {
    if (e.key !== STORAGE_KEY && e.key !== null) return
    try {
      const raw = localStorage.getItem(STORAGE_KEY)
      if (raw === lastRaw) return
      if (dirty) warning = conflict
      else {
        recoveryRaw = raw
        state = raw !== null ? parseStoredState(raw) : createDefaultState()
        recoveryRaw = null
        lastRaw = raw
        unreadable = false
        warning = ''
      }
    } catch {
      unreadable = true
      warning = 'Storage changed. Reload before editing.'
    }
    notify()
  })
}

export function useStorageWarning() {
  return useSyncExternalStore(subscribe, () => warning)
}

export function useAppStore<T>(select: (snapshot: AppState) => T): T {
  return select(useSyncExternalStore(subscribe, getState, getState))
}

export function useRecoveryData() {
  return useSyncExternalStore(subscribe, () => recoveryRaw)
}
