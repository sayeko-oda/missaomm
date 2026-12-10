// Service worker: recebe as notificações com o app fechado e guarda o app para abrir rápido
importScripts("config.js");
const HAS_FIREBASE = !!(self.CONFIG && self.CONFIG.FIREBASE && self.CONFIG.FIREBASE.apiKey);
if (HAS_FIREBASE) {
  importScripts("https://www.gstatic.com/firebasejs/10.12.2/firebase-app-compat.js");
  importScripts("https://www.gstatic.com/firebasejs/10.12.2/firebase-messaging-compat.js");
}

const CACHE = "missao-momo-v4";
const SHELL = ["./", "index.html", "style.css", "leaflet.js", "leaflet.css", "config.js", "core.js", "app.js", "manifest.json", "icon-192.png"];

self.addEventListener("install", e => { e.waitUntil(caches.open(CACHE).then(c => c.addAll(SHELL)).catch(() => {})); self.skipWaiting(); });
self.addEventListener("activate", e => {
  e.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k => k !== CACHE).map(k => caches.delete(k)))).then(() => self.clients.claim()));
});
// rede primeiro; se estiver sem internet, usa a cópia guardada
self.addEventListener("fetch", e => {
  const url = new URL(e.request.url);
  if (e.request.method !== "GET" || url.origin !== location.origin) return;
  e.respondWith(fetch(e.request).then(r => { const copy = r.clone(); caches.open(CACHE).then(c => c.put(e.request, copy)); return r; })
    .catch(() => caches.match(e.request)));
});

// Firebase Cloud Messaging
if (HAS_FIREBASE) {
  firebase.initializeApp(self.CONFIG.FIREBASE);
  const messaging = firebase.messaging();
  // mensagens só com "data" (sem notification) — mostramos nós mesmos
  messaging.onBackgroundMessage(p => {
    if (p.notification) return; // o Firebase já mostra sozinho
    const d = p.data || {};
    self.registration.showNotification(d.title || self.CONFIG.APP_NAME, {
      body: d.body || "", icon: "icon-192.png", badge: "badge-96.png",
      tag: d.missionId || undefined, data: { link: d.link || "./" }, vibrate: [120, 60, 120]
    });
  });
}

self.addEventListener("notificationclick", e => {
  e.notification.close();
  const link = (e.notification.data && (e.notification.data.link || (e.notification.data.FCM_MSG && e.notification.data.FCM_MSG.data && e.notification.data.FCM_MSG.data.link))) || "./";
  e.waitUntil(clients.matchAll({ type: "window", includeUncontrolled: true }).then(list => {
    for (const c of list) if ("focus" in c) { c.navigate(link).catch(() => {}); return c.focus(); }
    return clients.openWindow(link);
  }));
});
