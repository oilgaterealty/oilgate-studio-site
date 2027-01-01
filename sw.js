// Oilgate Universal Native Web Push Service Worker (VAPID, $0 cost)
self.addEventListener('install', () => {
  self.skipWaiting();
});

self.addEventListener('activate', (event) => {
  event.waitUntil(self.clients.claim());
});

function resolveSafeNotificationUrl(raw, origin, fallback) {
  const safeFallback = typeof fallback === 'string' ? fallback : origin + '/';
  if (typeof raw !== 'string') {
    return safeFallback;
  }
  const trimmed = raw.trim();
  if (!trimmed) {
    return safeFallback;
  }
  try {
    const parsed = new URL(trimmed, origin);
    const isAllowedProtocol =
      parsed.protocol === 'https:' ||
      (parsed.protocol === 'http:' &&
        (parsed.hostname === 'localhost' || parsed.hostname === '127.0.0.1'));
    if (parsed.origin === origin && isAllowedProtocol) {
      return parsed.href;
    }
  } catch {
    // Fall through to safeFallback
  }
  return safeFallback;
}

self.addEventListener('push', (event) => {
  let data = {};
  try {
    data = event.data ? event.data.json() : {};
  } catch {
    data = { title: 'Oilgate Notification', body: event.data ? event.data.text() : '' };
  }

  const origin = self.location.origin;
  const title = typeof data.title === 'string' && data.title.trim() ? data.title.trim() : 'Oilgate';
  const body = typeof data.body === 'string' ? data.body : '';
  const url = resolveSafeNotificationUrl(data.url, origin, origin + '/');
  const icon = resolveSafeNotificationUrl(data.icon, origin, '/favicon.png');
  const badge = resolveSafeNotificationUrl(data.badge, origin, '/favicon.png');
  const tag = typeof data.tag === 'string' && data.tag.trim() ? data.tag.trim() : 'oilgate-push';

  event.waitUntil(
    self.registration.showNotification(title, {
      body,
      tag,
      icon,
      badge,
      data: {
        url,
        appId: data.appId || 'oilgate',
        category: data.category || 'agent_updates',
      },
    })
  );
});

self.addEventListener('notificationclick', (event) => {
  event.notification.close();
  const targetUrl = (event.notification && event.notification.data && event.notification.data.url) || '/';

  event.waitUntil(
    self.clients.matchAll({ type: 'window', includeUncontrolled: true }).then((windowClients) => {
      const origin = self.location.origin;
      const resolved = resolveSafeNotificationUrl(targetUrl, origin, origin + '/');
      for (const client of windowClients) {
        if (client.url === resolved && 'focus' in client) {
          return client.focus();
        }
      }
      for (const client of windowClients) {
        if (client.url.startsWith(origin) && 'focus' in client) {
          if ('navigate' in client) {
            return client.navigate(resolved).then(() => client.focus()).catch(() => client.focus());
          }
          return client.focus();
        }
      }
      if (self.clients.openWindow) {
        return self.clients.openWindow(resolved);
      }
      return undefined;
    })
  );
});