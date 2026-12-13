import { type ComponentType, useEffect } from 'react'
import { useAppStore, useStorageWarning } from './store/store.ts'
import { useTheme } from './hooks/useTheme.ts'
import { RouterProvider } from './router/RouterProvider.tsx'
import { useRouter } from './router/useRouter.ts'
import { ToastProvider } from './components/ui/ToastProvider.tsx'
import { TabBar } from './components/layout/TabBar.tsx'
import { PWABadge } from './pwa/PWABadge.tsx'
import { CalculatePage } from './pages/CalculatePage.tsx'
import { SettingsPage } from './pages/SettingsPage.tsx'
import { InvoicePage } from './pages/InvoicePage.tsx'
import { ServicesSection } from './pages/settings/ServicesSection.tsx'
import { RatesSection } from './pages/settings/RatesSection.tsx'
import { FilamentsSection } from './pages/settings/FilamentsSection.tsx'
import type { SettingsSection } from './router/routes.ts'

const SectionModules: Record<SettingsSection, ComponentType> = {
  services: ServicesSection,
  rates: RatesSection,
  filaments: FilamentsSection,
}

function SettingsRoute({ section }: { section: SettingsSection | null }) {
  if (!section) return <SettingsPage />
  const Component = SectionModules[section]
  return <Component />
}

function Screen() {
  const { route } = useRouter()

  useEffect(() => {
    window.scrollTo(0, 0)
  }, [route.path])
  if (route.name === 'invoice') return <InvoicePage />
  if (route.name === 'calculate') return <CalculatePage />
  return <SettingsRoute section={route.param as SettingsSection | null} />
}

function AppShell() {
  const theme = useAppStore((s) => s.theme)
  useTheme(theme)
  const warning = useStorageWarning()

  return (
    <div className="app-shell">
      <a
        className="skip-link"
        href="#main"
        onClick={(e) => {
          e.preventDefault()
          document.getElementById('main')?.focus()
        }}
      >
        Skip to content
      </a>
      <TabBar />
      <main className="app-body" id="main" tabIndex={-1}>
        {warning && (
          <p role="alert" className="warning">
            {warning}
          </p>
        )}
        <Screen />
      </main>
      <PWABadge />
    </div>
  )
}

export default function App() {
  return (
    <ToastProvider>
      <RouterProvider>
        <AppShell />
      </RouterProvider>
    </ToastProvider>
  )
}
