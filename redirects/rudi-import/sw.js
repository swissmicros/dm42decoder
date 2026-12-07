// The preview at /rudi-import/ (December 2026) registered a service worker here. This one replaces it, removes
// itself and reloads its pages, which then reach the redirects to the site's root. The caches are left to the
// root's service worker, which deletes old ones.
// Copyright (C) 2026 SwissMicros GmbH. SPDX-License-Identifier: GPL-2.0-only
self.addEventListener('install', () => self.skipWaiting());
self.addEventListener('activate', ev => ev.waitUntil((async () => {
  await self.registration.unregister();
  for (const c of await self.clients.matchAll({ type: 'window' })) c.navigate(c.url);
})()));
