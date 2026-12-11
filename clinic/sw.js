/* Keeps the app itself available without a connection. Patient data is not stored here;
   it lives in the browser's database (IndexedDB) and in your Supabase project. */
const CACHE = 'va-opd-v5';
const SHELL = ['./','index.html','style.css','config.js','install.js','store.js','sync.js','app.js','visit.js','extra.js','more.js','views.js','vendor/supabase.js','manifest.webmanifest',
  'assets/logo-96.png','assets/icon-192.png','assets/icon-512.png','assets/header.webp','fonts/baloo2.woff','fonts/devanagari.woff'];
self.addEventListener('install',e=>e.waitUntil(caches.open(CACHE).then(c=>c.addAll(SHELL)).then(()=>self.skipWaiting())));
self.addEventListener('activate',e=>e.waitUntil(caches.keys().then(ks=>Promise.all(ks.filter(k=>k.startsWith('va-opd-')&&k!==CACHE).map(k=>caches.delete(k)))).then(()=>self.clients.claim())));
self.addEventListener('fetch',e=>{
  const u = new URL(e.request.url);
  if(e.request.method!=='GET' || u.origin!==self.location.origin) return;      // cloud calls go straight to the network
  e.respondWith(fetch(e.request).then(r=>{ if(r.ok){ const copy = r.clone(); caches.open(CACHE).then(c=>c.put(e.request,copy)); } return r; })
    .catch(()=>caches.match(e.request,{ignoreSearch:true}).then(r=>r||caches.match('index.html'))));
});
