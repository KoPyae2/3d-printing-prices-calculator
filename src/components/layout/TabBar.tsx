import { useRouter } from '../../router/useRouter.ts'
import { Icon } from '../icons/Icons.tsx'

export function TabBar() {
  const { route, navigate } = useRouter()
  const home = route.name === 'calculate'
  return (
    <nav className="masthead" aria-label="Primary">
      <button className="brand" aria-label="PolyCrafy calculator" onClick={() => navigate('#/calculate')}>
        <svg
          aria-hidden="true"
          viewBox="0 0 36 38"
          width="33"
          height="36"
          fill="none"
          stroke="currentColor"
          strokeWidth="2.15"
          strokeLinejoin="round"
        >
          <path d="M3 11 18 3l15 8-15 8z M3 11v16l10 5.5v-16M3 16.5l10 5.5M3 22l10 5.5M18 19v16l5-2.7v-5.5l10-5.4V11M18 24.3l15-8.1" />
        </svg>
        PolyCrafy
      </button>
      <button className="nav-action" onClick={() => navigate(home ? '#/settings' : '#/calculate')}>
        <Icon name={home ? 'settings' : 'chevronLeft'} size={17} />
        {home ? 'Settings' : 'Calculator'}
      </button>
    </nav>
  )
}
