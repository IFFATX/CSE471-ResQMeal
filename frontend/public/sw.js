/* ResQMeal Web Push Service Worker — delivers claim & match alerts even when tabs are closed */

self.addEventListener('install', () => {
  self.skipWaiting()
})

self.addEventListener('activate', (event) => {
  event.waitUntil(self.clients.claim())
})

self.addEventListener('push', (event) => {
  let data = {
    title: 'ResQMeal Update',
    body: 'You have a new surplus food update.',
    url: '/dashboard/notifications',
    tag: 'resqmeal-notification',
  }

  try {
    if (event.data) {
      const parsed = event.data.json()
      data = { ...data, ...parsed }
    }
  } catch {
    const text = event.data?.text()
    if (text) data.body = text
  }

  const options = {
    body: data.body,
    icon: '/assets/figma/sprout.svg',
    badge: '/assets/figma/sprout.svg',
    tag: data.tag || 'resqmeal-notification',
    renotify: true,
    vibrate: [150, 75, 150],
    data: {
      url: data.url || '/dashboard/notifications',
      notificationId: data.notificationId || null,
    },
  }

  event.waitUntil(self.registration.showNotification(data.title, options))
})

self.addEventListener('notificationclick', (event) => {
  event.notification.close()
  const targetPath = event.notification.data?.url || '/dashboard/notifications'
  const targetUrl = new URL(targetPath, self.location.origin).href

  event.waitUntil(
    self.clients
      .matchAll({ type: 'window', includeUncontrolled: true })
      .then((clientList) => {
        for (const client of clientList) {
          if (client.url.startsWith(self.location.origin) && 'focus' in client) {
            return client.focus().then((focused) => {
              if (focused && 'navigate' in focused) {
                return focused.navigate(targetUrl)
              }
              return focused
            })
          }
        }
        if (self.clients.openWindow) {
          return self.clients.openWindow(targetUrl)
        }
        return null
      })
  )
})
