import React, { Suspense } from 'react'
import { BrowserRouter, Routes, Route } from 'react-router-dom'
import { AuthProvider, useAuth } from './context/AuthContext.jsx'
import { AppProvider } from './context/AppContext.jsx'
import { ThemeProvider } from './context/ThemeContext.jsx'
import { useApp } from './context/AppContext.jsx'
import Sidebar from './components/layout/Sidebar.jsx'
import Header from './components/layout/Header.jsx'
import MobileNav from './components/layout/MobileNav.jsx'
import AuthPage from './pages/AuthPage.jsx'
import {
  usePrayerReminders,
  useWaterReminder,
  requestNotificationPermission,
  useStudyReminderScheduler,
  useLoanReminder,
  useCalendarReminder,
  enableBackgroundNotifications,
} from './hooks/usePrayerReminders.js'

// Pages
import Dashboard from './pages/Dashboard.jsx'
import Habits from './pages/Habits.jsx'
import Prayer from './pages/Prayer.jsx'
import Study from './pages/Study.jsx'
import Fitness from './pages/Fitness.jsx'
import Water from './pages/Water.jsx'
import Finance from './pages/Finance.jsx'
import Budget from './pages/Budget.jsx'
import Growth from './pages/Growth.jsx'
import Calendar from './pages/Calendar.jsx'
import Profile from './pages/Profile.jsx'

// ── Notification permission banner ───────────────────────────────
function NotifBanner() {
  const [show, setShow] = React.useState(false)

  React.useEffect(() => {
    if (!('Notification' in window)) return
    if (Notification.permission === 'default') {
      const t = setTimeout(() => setShow(true), 2000)
      return () => clearTimeout(t)
    }
  }, [])

  if (!show) return null

  const allow = async () => {
    await requestNotificationPermission()
    setShow(false)
  }

  return (
    <div className="fixed bottom-20 md:bottom-4 left-1/2 -translate-x-1/2 z-50 w-[calc(100%-2rem)] max-w-md
      bg-slate-800 border border-violet-500/40 rounded-2xl p-4 shadow-2xl shadow-black/40
      flex items-center gap-3 animate-slideUp">
      <img src="/icons/icon-48.png" alt="Adn Tracker" className="h-10 w-10 flex-shrink-0 rounded-xl object-cover" />
      <div className="flex-1 min-w-0">
        <p className="text-sm font-semibold text-white">Enable Prayer Reminders</p>
        <p className="text-xs text-slate-400 mt-0.5">Get notified at each prayer time</p>
      </div>
      <div className="flex gap-2 flex-shrink-0">
        <button onClick={() => setShow(false)}
          className="px-3 py-1.5 rounded-xl text-xs text-slate-400 hover:text-white hover:bg-slate-700 transition-colors">
          Later
        </button>
        <button id="enable-prayer-notif" onClick={allow}
          className="px-3 py-1.5 rounded-xl text-xs font-semibold bg-violet-600 text-white hover:bg-violet-500 transition-colors">
          Allow
        </button>
      </div>
    </div>
  )
}

// ── Loading Spinner ───────────────────────────────────────────────
function FullPageSpinner() {
  return (
    <div className="flex h-screen items-center justify-center"
      style={{ background: 'linear-gradient(180deg, #050505 0%, #08070A 100%)' }}>
      <div className="flex flex-col items-center gap-4">
        <div className="w-10 h-10 border-2 border-[#5C2D91] border-t-[#EDBB00] rounded-full animate-spin" />
        <p className="text-xs text-slate-600">Loading your data…</p>
      </div>
    </div>
  )
}

// ── App Shell — needs to be inside AppProvider to read state ─────
function AppShell() {
  const { state, dispatch } = useApp()

  usePrayerReminders(
    state.settings?.prayerTimes,
    state.settings?.notifications?.prayer ?? true
  )
  useWaterReminder(state.settings)
  useStudyReminderScheduler(state.studyScheduled || [], dispatch)
  useLoanReminder(state.loans || [])
  useCalendarReminder(state.calendarEvents || [])

  React.useEffect(() => {
    if (typeof window === 'undefined' || !('Notification' in window)) return
    if (Notification.permission !== 'granted') return
    enableBackgroundNotifications().catch(() => {})
  }, [])

  return (
    <div className="app-shell flex h-screen overflow-hidden">
      <Sidebar />
      <div className="flex-1 flex flex-col min-w-0 overflow-hidden">
        <Header />
        <main className="flex-1 overflow-y-auto">
          <div className="max-w-5xl mx-auto px-4 md:px-6 py-5">
            <Suspense fallback={
              <div className="flex items-center justify-center h-64">
                <div className="w-8 h-8 border-2 border-[#5C2D91] border-t-[#EDBB00] rounded-full animate-spin" />
              </div>
            }>
              <Routes>
                <Route path="/" element={<Dashboard />} />
                <Route path="/habits" element={<Habits />} />
                <Route path="/prayer" element={<Prayer />} />
                <Route path="/study" element={<Study />} />
                <Route path="/fitness" element={<Fitness />} />
                <Route path="/water" element={<Water />} />
                <Route path="/finance" element={<Finance />} />
                <Route path="/budget" element={<Budget />} />
                <Route path="/growth" element={<Growth />} />
                <Route path="/calendar" element={<Calendar />} />
                <Route path="/profile" element={<Profile />} />
              </Routes>
            </Suspense>
          </div>
        </main>
      </div>
      <MobileNav />
      <NotifBanner />
    </div>
  )
}

// ── Auth Gate — decides what to render ───────────────────────────
function AuthGate() {
  const { isAuthenticated, authLoading } = useAuth()

  if (authLoading) return <FullPageSpinner />
  if (!isAuthenticated) return <AuthPage />

  return (
    <AppProvider isAuthenticated={isAuthenticated}>
      <AppShell />
    </AppProvider>
  )
}

export default function App() {
  return (
    <BrowserRouter>
      <ThemeProvider>
        <AuthProvider>
          <AuthGate />
        </AuthProvider>
      </ThemeProvider>
    </BrowserRouter>
  )
}
