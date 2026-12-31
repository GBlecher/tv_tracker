// Shows episode notifications while the app is closed. It doesn't cache anything.
self.addEventListener('install', () => self.skipWaiting());
self.addEventListener('activate', (event) => event.waitUntil(self.clients.claim()));

self.addEventListener('push', (event) => {
  let message = {};
  try {
    message = event.data ? event.data.json() : {};
  } catch {
    // Fall through to the general text; browsers require something to be shown.
  }
  event.waitUntil(
    self.registration.showNotification(message.title || 'TV Tracker', {
      body: message.body || 'You have new episodes out.',
      icon: '/icon-192.png',
      // A newer notification replaces the last one instead of piling up.
      tag: 'tvtracker-episodes',
      renotify: true,
      data: { path: message.path || '/' },
    })
  );
});

self.addEventListener('notificationclick', (event) => {
  event.notification.close();
  const path = (event.notification.data && event.notification.data.path) || '/';
  event.waitUntil(
    self.clients.matchAll({ type: 'window', includeUncontrolled: true }).then((windows) => {
      const open = windows[0];
      if (!open) return self.clients.openWindow(path);
      open.postMessage({ type: 'tvtracker-open', path });
      return open.focus();
    })
  );
});
