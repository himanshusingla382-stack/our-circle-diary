const CACHE_NAME = 'our-circle-diary-v36';
const APP_SHELL = ['./', './index.html', './manifest.json', './icon-192.png', './icon-512.png', './badge-96.png'];

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches.open(CACHE_NAME).then((cache) => cache.addAll(APP_SHELL)).catch(() => {})
  );
  self.skipWaiting();
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys().then((keys) =>
      Promise.all(keys.filter((k) => k !== CACHE_NAME).map((k) => caches.delete(k)))
    )
  );
  self.clients.claim();
});

self.addEventListener('fetch', (event) => {
  if (event.request.method !== 'GET') return;
  event.respondWith(
    fetch(event.request)
      .then((res) => {
        if (res && res.status === 200 && event.request.url.startsWith(self.location.origin)) {
          const clone = res.clone();
          caches.open(CACHE_NAME).then((cache) => cache.put(event.request, clone));
        }
        return res;
      })
      .catch(() => caches.match(event.request))
  );
});

// Fires even when the app is completely closed!
self.addEventListener('push', (event) => {
  let payload = {};
  try {
    payload = event.data ? event.data.json() : {};
  } catch (e) {
    payload = { notification: { title: 'Our Circle', body: event.data ? event.data.text() : 'New diary activity!' } };
  }
  const notif = payload.notification || payload.data || {};
  const title = notif.title || 'Our Circle';
  const body = notif.body || 'New update in your shared diary';
  const url = (payload.data && payload.data.url) || './';

  event.waitUntil(
    self.clients.matchAll({ type: 'window', includeUncontrolled: true }).then((clientList) => {
      const isAppVisible = clientList.some((c) => c.visibilityState === 'visible');
      if (isAppVisible) return;
      return self.registration.showNotification(title, {
        body,
        icon: './icon-192.png',
        badge: './badge-96.png',
        vibrate: [80, 40, 80],
        tag: 'our-circle-' + Date.now(),
        renotify: true,
        actions: [{ action: 'open', title: 'Open Diary' }],
        data: { url }
      });
    })
  );
});

self.addEventListener('notificationclick', (event) => {
  event.notification.close();
  const targetUrl = (event.notification.data && event.notification.data.url) || './';
  event.waitUntil(
    Promise.all([
      self.registration.getNotifications().then((list) => list.forEach((n) => n.close())).catch(() => {}),
      self.clients.matchAll({ type: 'window', includeUncontrolled: true }).then((clientList) => {
        for (const client of clientList) {
          if ('focus' in client) return client.focus();
        }
        if (self.clients.openWindow) return self.clients.openWindow(targetUrl);
      })
    ])
  );
});
