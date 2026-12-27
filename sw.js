'use strict';
const CACHE='mf-5.16.292-lembranca';
const ROOT=self.registration.scope;
const local=u=>u.origin===self.location.origin&&u.href.startsWith(ROOT);
self.addEventListener('install',event=>{
  event.waitUntil((async()=>{
    const cache=await caches.open(CACHE);
    const start=new URL('./',ROOT).href;
    const response=await fetch(start,{cache:'reload'});
    if(!response.ok)throw new Error('Página inicial indisponível');
    const html=await response.clone().text();
    const assets=[...html.matchAll(/(?:src|href)="(\.\/[^"]+)"/g)].map(m=>new URL(m[1],ROOT)).filter(u=>local(u)&&/\.(js|css|svg|png|json|webmanifest)$/i.test(u.pathname)).map(u=>u.href);
    assets.push(new URL('app-icon.svg?v=5',ROOT).href,new URL('icon-512.png?v=5',ROOT).href,new URL('icon-192.png?v=5',ROOT).href,new URL('assets/album-medalha.webp',ROOT).href);
    await cache.addAll([...new Set(assets)].map(url=>new Request(url,{cache:'reload'})));
    await cache.put(start,response.clone());
    await cache.put(new URL('index.html',ROOT).href,response);
    // Não força a troca de versão no meio de uma partida.
  })());
});
self.addEventListener('activate',event=>event.waitUntil((async()=>{
  for(const key of await caches.keys())if((key.startsWith('meu-formigueiro-pwa-')||key.startsWith('mf-5.'))&&key!==CACHE)await caches.delete(key);
  await self.clients.claim();
})()));
self.addEventListener('fetch',event=>{
  const request=event.request,url=new URL(request.url);
  if(request.method!=='GET'||!local(url)||request.headers.has('authorization'))return;
  const navigation=request.mode==='navigate';
  const entry=navigation&&(url.pathname===new URL(ROOT).pathname||url.pathname===new URL('index.html',ROOT).pathname);
  if(navigation&&!entry)return;
  if(!entry&&!['script','style','image','font','manifest'].includes(request.destination))return;
  event.respondWith((async()=>{
    const cache=await caches.open(CACHE);
    try{
      const response=await fetch(request,{cache:'no-cache'});
      if(response.ok&&response.type==='basic'&&!(entry&&url.search))try{await cache.put(request,response.clone());}catch{}
      return response;
    }catch(error){
      const saved=await cache.match(request)||(entry?await cache.match(ROOT):undefined);
      if(saved)return saved;
      throw error;
    }
  })());
});
