const CACHE='meu-formigueiro-pwa-v1';
self.addEventListener('install',()=>self.skipWaiting());
self.addEventListener('activate',e=>e.waitUntil((async()=>{for(const k of await caches.keys())if(k.startsWith('meu-formigueiro-pwa-')&&k!==CACHE)await caches.delete(k);await self.clients.claim();})()));
self.addEventListener('fetch',e=>{
 const r=e.request,u=new URL(r.url);
 if(r.method!=='GET'||u.origin!==self.location.origin||!u.href.startsWith(self.registration.scope))return;
 if(r.mode!=='navigate'&&!['script','style','image','font','manifest'].includes(r.destination))return;
 e.respondWith((async()=>{const c=await caches.open(CACHE);try{const res=await fetch(r);if(res.ok&&res.type==='basic')await c.put(r,res.clone());return res;}catch(err){const saved=await c.match(r);if(saved)return saved;throw err;}})());
});