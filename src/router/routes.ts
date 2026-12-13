export type RouteName = 'calculate' | 'settings' | 'invoice'

export interface Route {
  name: RouteName
  /** Section under #/settings. */
  param: string | null
  path: string
}

export const SETTINGS_SECTIONS = ['rates', 'filaments', 'services'] as const

export type SettingsSection = (typeof SETTINGS_SECTIONS)[number]

const DEFAULT_ROUTE: Route = { name: 'calculate', param: null, path: '#/calculate' }

export function parsePath(hash: string): Route {
  const clean = (hash || '').replace(/^#/, '').replace(/\/+$/, '')
  const parts = clean
    .split('/')
    .filter(Boolean)
    .map((part) => {
      try {
        return decodeURIComponent(part)
      } catch {
        return ''
      }
    })

  if (parts.length === 0) return DEFAULT_ROUTE

  switch (parts[0]) {
    case 'calculate':
      return { name: 'calculate', param: null, path: '#/calculate' }
    case 'voucher':
    case 'invoice':
      return { name: 'invoice', param: parts[0], path: '#/' + parts[0] }
    case 'settings': {
      const section = parts[1] && isSettingsSection(parts[1]) ? parts[1] : null
      return {
        name: 'settings',
        param: section,
        path: section ? `#/settings/${section}` : '#/settings',
      }
    }
    default:
      return DEFAULT_ROUTE
  }
}

export function isSettingsSection(value: string): value is SettingsSection {
  return (SETTINGS_SECTIONS as readonly string[]).includes(value)
}

export function settingsPath(section: SettingsSection): string {
  return `#/settings/${section}`
}
