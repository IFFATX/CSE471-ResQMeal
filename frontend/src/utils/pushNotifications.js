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

export async function subscribeBrowserToPush({ token, userName, userRole } = {}) {
  if (!isPushSupported()) {
    throw new Error('Web Push notifications are not supported in this browser.')
  }

  const permission = await window.Notification.requestPermission()
  if (permission !== 'granted') {
    throw new Error(
      permission === 'denied'
        ? 'Notification permission is blocked in your browser settings.'
        : 'Notification permission was dismissed.'
    )
  }

  const registration = await registerServiceWorker()
  let subscription = await registration.pushManager.getSubscription()

  if (!subscription) {
    const keyRes = await fetch(`${API_BASE}/api/notifications/vapid-public-key`)
    const keyData = await keyRes.json()
    if (!keyRes.ok || !keyData.publicKey) {
      throw new Error('Could not retrieve VAPID public key from server.')
    }

    try {
      subscription = await registration.pushManager.subscribe({
        userVisibleOnly: true,
        applicationServerKey: urlBase64ToUint8Array(keyData.publicKey),
      })
    } catch (subErr) {
      const msg = String(subErr?.message || '').toLowerCase()
      if (msg.includes('push service not available') || subErr?.name === 'AbortError') {
        localStorage.setItem(FALLBACK_KEY, 'true')
        dispatchNotificationsUpdated()
        return { mode: 'fallback', subscription: null }
      }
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
