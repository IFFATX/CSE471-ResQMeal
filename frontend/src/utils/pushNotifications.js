const API_BASE = import.meta.env.VITE_API_URL || ''
const FALLBACK_KEY = 'resqmeal_sw_fallback_push'

export function isPushSupported() {
  return (
    typeof window !== 'undefined' &&
    'serviceWorker' in navigator &&
    'PushManager' in window &&
    'Notification' in window
  )
}

export function isFallbackPushEnabled() {
  try {
    return (
      typeof window !== 'undefined' &&
      localStorage.getItem(FALLBACK_KEY) === 'true' &&
      'Notification' in window &&
      window.Notification.permission === 'granted'
    )
  } catch {
    return false
  }
}

export async function showServiceWorkerNotification(title, body, url = '/dashboard/notifications') {
  try {
    if (!('Notification' in window) || window.Notification.permission !== 'granted') return false
    const reg = await registerServiceWorker()
    if (reg?.showNotification) {
      await reg.showNotification(title, {
        body,
        icon: '/assets/figma/sprout.svg',
        badge: '/assets/figma/sprout.svg',
        data: { url },
      })
      return true
    }
    new window.Notification(title, { body })
    return true
  } catch {
    return false
  }
}

function urlBase64ToUint8Array(base64String) {
  const padding = '='.repeat((4 - (base64String.length % 4)) % 4)
  const base64 = (base64String + padding).replace(/-/g, '+').replace(/_/g, '/')
  const rawData = window.atob(base64)
  const outputArray = new Uint8Array(rawData.length)
  for (let i = 0; i < rawData.length; i += 1) {
    outputArray[i] = rawData.charCodeAt(i)
  }
  return outputArray
}

export function dispatchNotificationsUpdated() {
  if (typeof window !== 'undefined') {
    window.dispatchEvent(new Event('resqmeal-notifications-updated'))
  }
}

export async function registerServiceWorker() {
  if (!('serviceWorker' in navigator)) return null
  const registration = await navigator.serviceWorker.register('/sw.js')
  await navigator.serviceWorker.ready
  return registration
}

export async function getExistingPushSubscription() {
  if (!isPushSupported()) return null
  const registration = await navigator.serviceWorker.getRegistration('/sw.js')
  if (!registration) return null
  return registration.pushManager.getSubscription()
}

// Browsers throw these from pushManager.subscribe() when background push
// cannot be registered even though notification permission was granted:
// Incognito/Private windows, Brave without "Use Google services for push
// messaging", or a site-level notification block. The raw messages
// (e.g. "Registration failed - permission denied") mean nothing to users,
// so callers fall back to in-app alerts instead of surfacing them.
function isPushRegistrationBlocked(err) {
  const msg = String(err?.message || '').toLowerCase()
  return (
    err?.name === 'NotAllowedError' ||
    err?.name === 'AbortError' ||
    msg.includes('registration failed') ||
    msg.includes('permission denied') ||
    msg.includes('push service not available') ||
    msg.includes('not allowed')
  )
}

function enableFallbackPush(reason) {
  try {
    localStorage.setItem(FALLBACK_KEY, 'true')
  } catch {
    // Storage may be unavailable in private windows; in-app alerts still work.
  }
  dispatchNotificationsUpdated()
  return { mode: 'fallback', reason, subscription: null }
}

function applicationServerKeyMatches(subscription, publicKey) {
  const existingKey = subscription?.options?.applicationServerKey
  if (!existingKey) return false
  const expected = urlBase64ToUint8Array(publicKey)
  const actual = new Uint8Array(existingKey)
  return (
    actual.length === expected.length &&
    actual.every((byte, index) => byte === expected[index])
  )
}

export async function subscribeBrowserToPush({ token, userName, userRole } = {}) {
  if (!isPushSupported()) {
    throw new Error('Web Push notifications are not supported in this browser.')
  }

  const permission = await window.Notification.requestPermission()
  if (permission !== 'granted') {
    throw new Error(
      permission === 'denied'
        ? 'Notification permission is blocked in your browser settings. Click the tune/lock icon left of the address bar, set Notifications to Allow, then reload.'
        : 'Notification permission was dismissed.'
    )
  }

  let registration
  try {
    registration = await registerServiceWorker()
  } catch (regErr) {
    if (isPushRegistrationBlocked(regErr)) return enableFallbackPush('blocked')
    throw regErr
  }

  const keyRes = await fetch(`${API_BASE}/api/notifications/vapid-public-key`)
  const keyData = await keyRes.json()
  if (!keyRes.ok || !keyData.publicKey) {
    throw new Error('Could not retrieve VAPID public key from server.')
  }

  let subscription = await registration.pushManager.getSubscription()

  // A subscription created with an older VAPID key (e.g. the server
  // restarted with temporary keys) can never receive pushes again and
  // makes subscribe() throw InvalidStateError, so replace it.
  if (subscription && !applicationServerKeyMatches(subscription, keyData.publicKey)) {
    await subscription.unsubscribe().catch(() => {})
    subscription = null
  }

  if (!subscription) {
    try {
      subscription = await registration.pushManager.subscribe({
        userVisibleOnly: true,
        applicationServerKey: urlBase64ToUint8Array(keyData.publicKey),
      })
    } catch (subErr) {
      if (isPushRegistrationBlocked(subErr)) return enableFallbackPush('blocked')
      throw subErr
    }
  }

  localStorage.removeItem(FALLBACK_KEY)
  const headers = { 'Content-Type': 'application/json' }
  if (token) {
    headers.Authorization = `Bearer ${token}`
  }

  const saveRes = await fetch(`${API_BASE}/api/notifications/subscribe`, {
    method: 'POST',
    headers,
    body: JSON.stringify({
      subscription: subscription.toJSON(),
      userName: userName || '',
      userRole: userRole || 'guest',
    }),
  })

  const saveData = await saveRes.json()
  if (!saveRes.ok) {
    throw new Error(saveData.message || 'Failed to save push subscription.')
  }

  dispatchNotificationsUpdated()
  return { mode: 'fcm', subscription }
}

export async function unsubscribeBrowserFromPush() {
  localStorage.removeItem(FALLBACK_KEY)
  const existing = await getExistingPushSubscription()
  if (!existing) {
    dispatchNotificationsUpdated()
    return true
  }

  const endpoint = existing.endpoint
  await existing.unsubscribe()

  await fetch(`${API_BASE}/api/notifications/unsubscribe`, {
    method: 'DELETE',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ endpoint }),
  })

  dispatchNotificationsUpdated()
  return true
}
