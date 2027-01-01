// العمل دون إنترنت. غيّر رقم الإصدار بعد أي تعديل على الملفات.
const CACHE = 'dq-v17';
const FILES = ['./', 'index.html', 'style.css', 'app.js', 'planner.js', 'extras.js', 'chat.js', 'search.js', 'mushaf.js', 'tafsir.js', 'ui.js', 'hadith.js', 'library.js', 'quran-pages.js', 'quran-simple.js', 'quran-full.js', 'lib.js', 'adhkar.js', 'quran.js', 'declination.js', 'manifest.webmanifest',
  'amiri-arabic-400-normal.woff2', 'amiri-arabic-700-normal.woff2', 'tajawal-arabic-400-normal.woff2', 'tajawal-arabic-700-normal.woff2',
  'icon-180.png', 'icon-192.png', 'icon-512.png',
  'fiqh.json', 'seerah.json', 'salah_guide.json', 'tahawiyyah.json', 'names_allah.json'];
self.addEventListener('install', e => e.waitUntil(caches.open(CACHE).then(c => c.addAll(FILES)).then(() => self.skipWaiting())));
self.addEventListener('activate', e => e.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k => k === 'riwayat' || (k.startsWith('dq-') && k !== CACHE)).map(k => caches.delete(k)))).then(() => self.clients.claim())));
self.addEventListener('fetch', e => new URL(e.request.url).origin === location.origin && e.respondWith(caches.match(e.request, { ignoreSearch: true }).then(r => r || fetch(e.request))));
self.addEventListener('notificationclick', e => { e.notification.close();
  e.waitUntil(self.clients.matchAll({ type: 'window' }).then(w => w[0] ? w[0].focus() : self.clients.openWindow('./'))); });
