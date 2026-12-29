/* generated values: VERSION and FILES come from tools/pocket.py */
const VERSION='98f0e1178a7e',FILES=["cards.bin", "fonts.css", "fonts/archivo-latin-ext-standard-normal.woff2", "fonts/archivo-latin-standard-normal.woff2", "fonts/fraunces-latin-ext-opsz-normal.woff2", "fonts/fraunces-latin-opsz-normal.woff2", "fonts/source-sans-3-greek-wght-normal.woff2", "fonts/source-sans-3-latin-ext-wght-normal.woff2", "fonts/source-sans-3-latin-wght-normal.woff2", "icon-180.png", "icon-192.png", "icon-512.png", "icon-mask.png", "index.html", "library.js", "lock.json", "manifest.webmanifest", "pocket.js", "ref.js", "style.css"],NAME='pocket-'+VERSION;
self.addEventListener('install',e=>e.waitUntil(caches.open(NAME).then(c=>c.addAll(FILES.map(f=>new Request(f,{cache:'reload'}))))));
self.addEventListener('activate',e=>e.waitUntil(caches.keys().then(K=>Promise.all(K.filter(k=>k.startsWith('pocket-')&&k!==NAME).map(k=>caches.delete(k)))).then(()=>self.clients.claim())));
self.addEventListener('message',e=>{if(e.data==='use')self.skipWaiting()});
self.addEventListener('fetch',e=>{const u=new URL(e.request.url);if(e.request.method!=='GET'||u.origin!==location.origin)return;
  e.respondWith(caches.open(NAME).then(c=>c.match(e.request.mode==='navigate'?'index.html':e.request,{ignoreSearch:true})).then(r=>r||fetch(e.request)))});
