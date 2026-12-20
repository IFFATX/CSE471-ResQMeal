import { useCallback, useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import {
  Bell,
  BellRing,
  BellOff,
  CheckCheck,
  CheckCircle2,
  XCircle,
  Ban,
  Sparkles,
  Send,
  PackagePlus,
  ExternalLink,
  RefreshCw,
} from 'lucide-react'
import {
  dispatchNotificationsUpdated,
  getExistingPushSubscription,
  isFallbackPushEnabled,
  isPushSupported,
  showServiceWorkerNotification,
  subscribeBrowserToPush,
  unsubscribeBrowserFromPush,
} from '../../utils/pushNotifications'

const API_BASE = import.meta.env.VITE_API_URL || ''

const TYPE_META = {
  claim_new: {
    label: 'New Claim',
    icon: PackagePlus,
    badge: 'bg-amber-100 text-amber-800 dark:bg-amber-950/60 dark:text-amber-300',
  },
  claim_confirmed: {
    label: 'Confirmed',
    icon: CheckCircle2,
    badge: 'bg-[#E8F0E8] text-[#237A45] dark:bg-[#35483A] dark:text-[#A5D6A7]',
  },
  claim_rejected: {
    label: 'Rejected',
    icon: XCircle,
    badge: 'bg-red-100 text-red-700 dark:bg-red-950/60 dark:text-red-300',
  },
  claim_cancelled: {
    label: 'Cancelled',
    icon: Ban,
    badge: 'bg-[#ECEAE6] text-[#5F5A52] dark:bg-[#293A30] dark:text-[#A8B5A9]',
  },
  smart_match: {
    label: 'Smart Match',
    icon: Sparkles,
    badge: 'bg-emerald-100 text-emerald-800 dark:bg-emerald-950/60 dark:text-emerald-300',
  },
  system_test: {
    label: 'Push Test',
    icon: BellRing,
    badge: 'bg-blue-100 text-blue-700 dark:bg-blue-950/60 dark:text-blue-300',
  },
}

const FILTER_TABS = [
  { id: 'all', label: 'All' },
  { id: 'unread', label: 'Unread' },
  { id: 'claim_new', label: 'New Claims' },
  { id: 'claim_confirmed', label: 'Confirmed' },
  { id: 'claim_rejected', label: 'Rejected' },
  { id: 'claim_cancelled', label: 'Cancelled' },
  { id: 'smart_match', label: 'Smart Matches' },
]

function formatRelativeTime(iso) {
  const diffSec = Math.max(0, Math.floor((Date.now() - new Date(iso).getTime()) / 1000))
  if (diffSec < 60) return 'Just now'
  if (diffSec < 3600) return `${Math.floor(diffSec / 60)}m ago`
  if (diffSec < 86400) return `${Math.floor(diffSec / 3600)}h ago`
  return new Date(iso).toLocaleString('en-GB', {
    day: 'numeric',
    month: 'short',
    hour: 'numeric',
    minute: '2-digit',
  })
}

export default function NotificationsPage() {
  const token = sessionStorage.getItem('token')
  const user = (() => {
    try {
      return JSON.parse(sessionStorage.getItem('user') || 'null')
    } catch {
      return null
    }
  })()

  const [notifications, setNotifications] = useState([])
  const [unreadCount, setUnreadCount] = useState(0)
  const [loading, setLoading] = useState(true)
  const [filter, setFilter] = useState('all')

  const [pushSupported] = useState(() => isPushSupported())
  const [pushSubscribed, setPushSubscribed] = useState(false)
  const [pushMode, setPushMode] = useState('none') // 'fcm' | 'fallback' | 'none'
  const [permissionState, setPermissionState] = useState(() =>
    typeof window !== 'undefined' && 'Notification' in window
      ? window.Notification.permission
      : 'default'
  )
  const [pushBusy, setPushBusy] = useState(false)
  const [statusMessage, setStatusMessage] = useState({ text: '', type: '' })

  const loadNotifications = useCallback(async () => {
    try {
      const headers = {}
      if (token) headers.Authorization = `Bearer ${token}`

      const params = new URLSearchParams()
      if (filter === 'unread') {
        params.set('unreadOnly', 'true')
      } else if (filter !== 'all') {
        params.set('type', filter)
      }

      const res = await fetch(`${API_BASE}/api/notifications?${params.toString()}`, {
        headers,
      })
      const json = await res.json()
      if (res.ok && json.success) {
        setNotifications(json.data || [])
        setUnreadCount(json.unreadCount || 0)
      }
    } catch {
      // Keep UI responsive
    } finally {
      setLoading(false)
    }
  }, [filter, token])

  const checkPushStatus = useCallback(async () => {
    if (!pushSupported) return
    try {
      setPermissionState(window.Notification.permission)
      const sub = await getExistingPushSubscription()
      if (sub) {
        setPushSubscribed(true)
        setPushMode('fcm')
      } else if (isFallbackPushEnabled()) {
        setPushSubscribed(true)
        setPushMode('fallback')
      } else {
        setPushSubscribed(false)
        setPushMode('none')
      }
    } catch {
      setPushSubscribed(false)
      setPushMode('none')
    }
  }, [pushSupported])

  useEffect(() => {
    loadNotifications()
    checkPushStatus()
  }, [loadNotifications, checkPushStatus])

  // Poll so an NGO tab sees donor confirmations without a manual refresh.
  useEffect(() => {
    const timer = setInterval(() => {
      loadNotifications()
    }, 5000)
    const onUpdated = () => loadNotifications()
    window.addEventListener('resqmeal-notifications-updated', onUpdated)
    return () => {
      clearInterval(timer)
      window.removeEventListener('resqmeal-notifications-updated', onUpdated)
    }
  }, [loadNotifications])

  const handleEnablePush = async () => {
    setPushBusy(true)
    setStatusMessage({ text: '', type: '' })
    try {
      const result = await subscribeBrowserToPush({
        token,
        userName: user?.name || '',
        userRole: user?.role || 'guest',
      })
      await checkPushStatus()
      if (result?.mode === 'fallback') {
        await showServiceWorkerNotification(
          'ResQMeal Notifications Enabled',
          'In-app alerts are now active for your account.'
        )
        setStatusMessage({
          text: 'In-app alerts are on. This browser blocked background push registration, so alerts arrive while ResQMeal is open. For alerts when the tab is closed, use a normal (non-Incognito) window, set Notifications to Allow via the tune/lock icon left of the address bar, and on Brave enable "Use Google services for push messaging" in brave://settings/privacy — then reload and enable push again.',
          type: 'warning',
        })
      } else {
        setStatusMessage({
          text: 'Web Push enabled! You will receive claim updates on this device even when the site is closed.',
          type: 'success',
        })
      }
    } catch (err) {
      setPermissionState(
        typeof window !== 'undefined' && 'Notification' in window
          ? window.Notification.permission
          : 'default'
      )
      setStatusMessage({ text: err.message, type: 'error' })
    } finally {
      setPushBusy(false)
    }
  }

  const handleDisablePush = async () => {
    setPushBusy(true)
    setStatusMessage({ text: '', type: '' })
    try {
      await unsubscribeBrowserFromPush()
      await checkPushStatus()
      setStatusMessage({
        text: 'Push notifications disabled for this browser.',
        type: 'success',
      })
    } catch (err) {
      setStatusMessage({ text: err.message, type: 'error' })
    } finally {
      setPushBusy(false)
    }
  }

  const handleSendTestPush = async () => {
    setPushBusy(true)
    setStatusMessage({ text: '', type: '' })
    try {
      const headers = { 'Content-Type': 'application/json' }
      if (token) headers.Authorization = `Bearer ${token}`

      const res = await fetch(`${API_BASE}/api/notifications/test-push`, {
        method: 'POST',
        headers,
      })
      const json = await res.json()
      if (!res.ok) throw new Error(json.message || 'Test push failed.')

      if (pushMode === 'fallback' && json.notification) {
        await showServiceWorkerNotification(
          json.notification.title,
          json.notification.message
        )
      }

      setStatusMessage({
        text:
          pushMode === 'fallback'
            ? 'Test alert sent and saved to notification history!'
            : json.message,
        type: 'success',
      })
      dispatchNotificationsUpdated()
      await loadNotifications()
    } catch (err) {
      setStatusMessage({ text: err.message, type: 'error' })
    } finally {
      setPushBusy(false)
    }
  }

  const handleMarkRead = async (id) => {
    try {
      const headers = {}
      if (token) headers.Authorization = `Bearer ${token}`
      const res = await fetch(`${API_BASE}/api/notifications/${id}/read`, {
        method: 'PATCH',
        headers,
      })
      if (res.ok) {
        setNotifications((prev) =>
          prev.map((n) => (n._id === id ? { ...n, isRead: true } : n))
        )
        setUnreadCount((c) => Math.max(0, c - 1))
        dispatchNotificationsUpdated()
      }
    } catch {
      // ignore
    }
  }

  const handleMarkAllRead = async () => {
    try {
      const headers = {}
      if (token) headers.Authorization = `Bearer ${token}`
      const res = await fetch(`${API_BASE}/api/notifications/read-all`, {
        method: 'PATCH',
        headers,
      })
      if (res.ok) {
        setNotifications((prev) => prev.map((n) => ({ ...n, isRead: true })))
        setUnreadCount(0)
        dispatchNotificationsUpdated()
      }
    } catch {
      // ignore
    }
  }

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-2xl sm:text-3xl font-extrabold tracking-tight text-[#237A45] dark:text-[#A5D6A7]">
            Push &amp; Notification History
          </h1>
          <p className="text-sm text-[#7A756A] dark:text-[#A8B5A9] mt-1">
            Receive real-time alerts on your phone or browser (even when the tab is closed) for new claims, confirmations, rejections, and cancellations.
          </p>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={loadNotifications}
            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl text-sm font-medium border border-[#E8DDC9] dark:border-[#3D4A40] bg-[#FFFCF5] dark:bg-[#202923] text-[#625E54] dark:text-[#E0E6DF] hover:border-[#237A45] transition cursor-pointer"
          >
            <RefreshCw size={15} />
            Refresh
          </button>
          {unreadCount > 0 && (
            <button
              type="button"
              onClick={handleMarkAllRead}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-sm font-semibold bg-[#237A45] text-white hover:bg-[#195D34] transition cursor-pointer"
            >
              <CheckCheck size={16} />
              Mark All Read ({unreadCount})
            </button>
          )}
        </div>
      </div>

      {/* Web Push Device Setup Card */}
      <div className="bg-[#FFFCF5] dark:bg-[#202923] border border-[#E8DDC9] dark:border-[#3D4A40] rounded-2xl p-5 sm:p-6 shadow-sm">
        <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4">
          <div className="flex items-start gap-4">
            <div
              className={`w-12 h-12 rounded-2xl flex items-center justify-center shrink-0 ${
                pushSubscribed
                  ? 'bg-[#E8F0E8] text-[#237A45] dark:bg-[#35483A] dark:text-[#A5D6A7]'
                  : 'bg-[#F3EBDD] text-[#7A756A] dark:bg-[#293A30] dark:text-[#A8B5A9]'
              }`}
            >
              {pushSubscribed ? <BellRing size={24} /> : <Bell size={24} />}
            </div>

            <div>
              <div className="flex flex-wrap items-center gap-2">
                <h2 className="text-lg font-bold text-[#1A3C2E] dark:text-[#E0E6DF]">
                  Background Browser &amp; Mobile Push
                </h2>
                <span
                  className={`text-xs font-semibold px-2.5 py-0.5 rounded-full ${
                    pushSubscribed
                      ? 'bg-[#E8F0E8] text-[#237A45] dark:bg-[#35483A] dark:text-[#A5D6A7]'
                      : permissionState === 'denied'
                      ? 'bg-red-100 text-red-700 dark:bg-red-950/60 dark:text-red-300'
                      : 'bg-amber-100 text-amber-800 dark:bg-amber-950/60 dark:text-amber-300'
                  }`}
                >
                  {pushSubscribed
                    ? pushMode === 'fallback'
                      ? 'In-app alerts active'
                      : 'Active (Works when closed)'
                    : permissionState === 'denied'
                    ? 'Blocked in browser'
                    : 'Not enabled on this device'}
                </span>
              </div>
              <p className="text-sm text-[#7A756A] dark:text-[#A8B5A9] mt-1">
                Subscribed as{' '}
                <strong className="text-[#1A3C2E] dark:text-[#E0E6DF]">
                  {user?.name || 'Guest'}
                </strong>{' '}
                ({user?.role || 'demo'}).
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            {!pushSubscribed ? (
              <button
                type="button"
                disabled={!pushSupported || pushBusy}
                onClick={handleEnablePush}
                className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl text-sm font-semibold bg-[#237A45] text-white hover:bg-[#195D34] disabled:opacity-50 transition cursor-pointer"
              >
                <BellRing size={16} />
                {pushBusy ? 'Enabling...' : 'Enable Push Notifications'}
              </button>
            ) : (
              <>
                <button
                  type="button"
                  disabled={pushBusy}
                  onClick={handleSendTestPush}
                  className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl text-sm font-semibold bg-[#237A45] text-white hover:bg-[#195D34] disabled:opacity-50 transition cursor-pointer"
                >
                  <Send size={15} />
                  Send Test Push
                </button>
                <button
                  type="button"
                  disabled={pushBusy}
                  onClick={handleDisablePush}
                  className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl text-sm font-medium border border-[#E8DDC9] dark:border-[#3D4A40] text-[#625E54] dark:text-[#A8B5A9] hover:bg-[#F3EBDD] dark:hover:bg-[#293A30] transition cursor-pointer"
                >
                  <BellOff size={15} />
                  Disable
                </button>
              </>
            )}

            {!pushSubscribed && (
              <button
                type="button"
                disabled={pushBusy}
                onClick={handleSendTestPush}
                className="inline-flex items-center gap-2 px-3.5 py-2.5 rounded-xl text-sm font-medium border border-[#E8DDC9] dark:border-[#3D4A40] text-[#625E54] dark:text-[#E0E6DF] hover:border-[#237A45] transition cursor-pointer"
              >
                <Send size={15} />
                Test In-App Alert
              </button>
            )}
          </div>
        </div>

        {statusMessage.text && (
          <div
            className={`mt-4 px-4 py-2.5 rounded-xl text-sm font-medium ${
              statusMessage.type === 'error'
                ? 'bg-red-50 text-red-700 border border-red-200 dark:bg-red-950/50 dark:text-red-300 dark:border-red-800'
                : statusMessage.type === 'warning'
                ? 'bg-amber-50 text-amber-800 border border-amber-200 dark:bg-amber-950/50 dark:text-amber-300 dark:border-amber-800'
                : 'bg-[#E8F0E8] text-[#237A45] border border-[#C6DEC8] dark:bg-[#283B2E] dark:text-[#A5D6A7] dark:border-[#3D5A44]'
            }`}
          >
            {statusMessage.text}
          </div>
        )}
      </div>

      {/* Filter Tabs */}
      <div className="flex flex-wrap gap-2">
        {FILTER_TABS.map((tab) => (
          <button
            key={tab.id}
            type="button"
            onClick={() => setFilter(tab.id)}
            className={`px-3.5 py-2 rounded-xl text-xs sm:text-sm font-semibold transition cursor-pointer ${
              filter === tab.id
                ? 'bg-[#237A45] text-white shadow-sm'
                : 'bg-[#FFFCF5] dark:bg-[#202923] border border-[#E8DDC9] dark:border-[#3D4A40] text-[#625E54] dark:text-[#A8B5A9] hover:border-[#237A45]'
            }`}
          >
            {tab.label}
          </button>
        ))}
      </div>

      {/* Notification History List */}
      <div className="bg-[#FFFCF5] dark:bg-[#202923] border border-[#E8DDC9] dark:border-[#3D4A40] rounded-2xl shadow-sm overflow-hidden">
        {loading ? (
          <div className="p-10 text-center text-sm text-[#7A756A] dark:text-[#A8B5A9]">
            Loading notification history...
          </div>
        ) : notifications.length === 0 ? (
          <div className="p-10 text-center space-y-2">
            <Bell size={34} className="mx-auto text-[#A49A87] dark:text-[#758579]" />
            <p className="font-semibold text-[#1A3C2E] dark:text-[#E0E6DF]">
              No notifications yet
            </p>
            <p className="text-sm text-[#7A756A] dark:text-[#A8B5A9]">
              New claims, confirmations, rejections, cancellations, and smart match alerts will appear here.
            </p>
          </div>
        ) : (
          <div className="divide-y divide-[#E8DDC9] dark:divide-[#3D4A40]">
            {notifications.map((n) => {
              const meta = TYPE_META[n.type] || TYPE_META.claim_new
              const Icon = meta.icon
              return (
                <div
                  key={n._id}
                  className={`p-4 sm:p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4 transition ${
                    n.isRead
                      ? 'opacity-85'
                      : 'bg-[#F5FAF6] dark:bg-[#25352A]'
                  }`}
                >
                  <div className="flex items-start gap-3.5 min-w-0">
                    <div
                      className={`w-10 h-10 rounded-xl flex items-center justify-center shrink-0 ${meta.badge}`}
                    >
                      <Icon size={19} />
                    </div>
                    <div className="min-w-0 space-y-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className={`text-[11px] font-bold px-2 py-0.5 rounded-full ${meta.badge}`}>
                          {meta.label}
                        </span>
                        {!n.isRead && (
                          <span className="w-2 h-2 rounded-full bg-[#237A45] dark:bg-[#A5D6A7]" />
                        )}
                        <span className="text-xs text-[#7A756A] dark:text-[#A8B5A9]">
                          {formatRelativeTime(n.createdAt)}
                        </span>
                        {n.pushSentCount > 0 && (
                          <span className="text-[11px] text-[#237A45] dark:text-[#A5D6A7] font-medium">
                            • Push sent ({n.pushSentCount})
                          </span>
                        )}
                      </div>
                      <h3 className="font-bold text-sm sm:text-base text-[#1A3C2E] dark:text-[#E0E6DF]">
                        {n.title}
                      </h3>
                      <p className="text-sm text-[#625E54] dark:text-[#A8B5A9]">
                        {n.message}
                      </p>
                    </div>
                  </div>

                  <div className="flex items-center gap-2 shrink-0 self-end sm:self-center">
                    <Link
                      to="/dashboard/food"
                      className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg text-xs font-semibold border border-[#E8DDC9] dark:border-[#3D4A40] text-[#237A45] dark:text-[#A5D6A7] hover:bg-[#F3EBDD] dark:hover:bg-[#293A30] transition"
                    >
                      Open
                      <ExternalLink size={12} />
                    </Link>
                    {!n.isRead && (
                      <button
                        type="button"
                        onClick={() => handleMarkRead(n._id)}
                        className="px-3 py-1.5 rounded-lg text-xs font-semibold bg-[#E8F0E8] text-[#237A45] dark:bg-[#35483A] dark:text-[#A5D6A7] hover:opacity-85 transition cursor-pointer"
                      >
                        Mark Read
                      </button>
                    )}
                  </div>
                </div>
              )
            })}
          </div>
        )}
      </div>
    </div>
  )
}
