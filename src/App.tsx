import { Building2, CalendarCheck, ListTodo, Plus, Settings as SettingsIcon, UserRound, Users } from 'lucide-react'
import { useEffect } from 'react'
import { BrowserRouter, NavLink, Route, Routes, useLocation, useNavigate } from 'react-router-dom'
import { useSync } from '@/data/google/sync'
import { useStarted } from '@/data/store'
import { SyncBanner } from '@/components/SyncPanel'
import { Button } from '@/components/ui/button'
import { cn } from '@/lib/utils'
import { FollowUps } from '@/screens/FollowUps'
import { Home } from '@/screens/Home'
import { LeadDetail } from '@/screens/LeadDetail'
import { Leads } from '@/screens/Leads'
import { Profile } from '@/screens/Profile'
import { Properties } from '@/screens/Properties'
import { PropertyDetail } from '@/screens/PropertyDetail'
import { Settings } from '@/screens/Settings'
import { Welcome } from '@/screens/Welcome'

const nav = [
  ['/', 'Today', ListTodo],
  ['/leads', 'Leads', Users],
  ['/properties', 'Properties', Building2],
  ['/follow-ups', 'Follow-ups', CalendarCheck],
  ['/profile', 'Profile', UserRound],
  ['/settings', 'Settings', SettingsIcon],
] as const

function Shell() {
  const { pathname } = useLocation()
  const navigate = useNavigate()
  useEffect(() => {
    window.scrollTo(0, 0)
  }, [pathname])
  const started = useStarted()
  const { email } = useSync()
  // Profile stays reachable, to show what happened if signing in failed.
  if (!started && !email && pathname !== '/profile') return <Welcome />

  return (
    <div className="min-h-dvh md:pl-56">
      <nav className="fixed inset-x-0 bottom-0 z-40 flex border-t bg-card pb-[env(safe-area-inset-bottom)] md:inset-y-0 md:right-auto md:w-56 md:flex-col md:gap-1 md:border-t-0 md:border-r md:p-3">
        <p className="hidden px-3 py-2 text-lg font-bold text-primary md:block">Broker CRM</p>
        {nav.map(([to, label, Icon]) => (
          <NavLink key={to} to={to} end={to === '/'}
            className={({ isActive }) =>
              cn('press group flex min-h-16 min-w-0 flex-1 flex-col items-center justify-center gap-0.5 whitespace-nowrap text-[10px] font-semibold transition-colors md:min-h-11 md:flex-none md:flex-row md:justify-start md:gap-3 md:rounded-2xl md:px-3 md:text-sm',
                isActive ? 'active text-primary md:bg-secondary' : 'text-muted-foreground')}>
            <span className="rounded-full px-3 py-1 transition-colors duration-300 group-[.active]:bg-secondary md:p-0">
              <Icon className="size-5" aria-hidden />
            </span>
            {label}
          </NavLink>
        ))}
      </nav>
      <main className="mx-auto max-w-5xl p-4 pb-36 md:p-6">
        {pathname !== '/profile' && <SyncBanner />}
        <Routes>
          <Route path="/" element={<Home />} />
          <Route path="/leads" element={<Leads />} />
          <Route path="/leads/:id" element={<LeadDetail key={pathname} />} />
          <Route path="/properties" element={<Properties />} />
          <Route path="/properties/:id" element={<PropertyDetail key={pathname} />} />
          <Route path="/follow-ups" element={<FollowUps />} />
          <Route path="/profile" element={<Profile />} />
          <Route path="/settings" element={<Settings />} />
          <Route path="*" element={<Home />} />
        </Routes>
      </main>
      {['/leads', '/properties'].includes(pathname) && (
        <Button
          aria-label="Add"
          className="fixed right-4 bottom-20 z-30 size-14 rounded-full shadow-lg md:hidden"
          onClick={() => navigate(`${pathname}?add=1`)}
        >
          <Plus className="size-6" />
        </Button>
      )}
    </div>
  )
}

export default function App() {
  return (
    <BrowserRouter>
      <Shell />
    </BrowserRouter>
  )
}
