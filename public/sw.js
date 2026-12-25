// 작곡 노트 서비스 워커 — 오프라인에서도 열리게
const VERSION='0.24.0';
const CACHE='jakgok-'+VERSION;
const CORE=['./','manifest.webmanifest','icon.svg','icon-192.png','icon-512.png',
"samples/choir-40.mp3", "samples/choir-44.mp3", "samples/choir-48.mp3", "samples/choir-52.mp3", "samples/choir-56.mp3", "samples/choir-60.mp3", "samples/choir-64.mp3", "samples/choir-68.mp3", "samples/choir-72.mp3", "samples/choir-76.mp3", "samples/choir-80.mp3", "samples/choir-84.mp3", "samples/drum-clap-1.mp3", "samples/drum-clap-2.mp3", "samples/drum-crash-1.mp3", "samples/drum-hat-1.mp3", "samples/drum-hat-2.mp3", "samples/drum-hat-3.mp3", "samples/drum-hat-4.mp3", "samples/drum-ohat-1.mp3", "samples/drum-ride-1.mp3", "samples/drum-rim-1.mp3", "samples/drum-shaker-1.mp3", "samples/drum-snare-1.mp3", "samples/drum-snare-2.mp3", "samples/drum-snare-3.mp3", "samples/drum-snare-4.mp3", "samples/drum-tom-1.mp3", "samples/drum-tom-2.mp3", "samples/piano-36-v1.mp3", "samples/piano-36-v2.mp3", "samples/piano-36-v3.mp3", "samples/piano-40-v1.mp3", "samples/piano-40-v2.mp3", "samples/piano-40-v3.mp3", "samples/piano-44-v1.mp3", "samples/piano-44-v2.mp3", "samples/piano-44-v3.mp3", "samples/piano-48-v1.mp3", "samples/piano-48-v2.mp3", "samples/piano-48-v3.mp3", "samples/piano-52-v1.mp3", "samples/piano-52-v2.mp3", "samples/piano-52-v3.mp3", "samples/piano-56-v1.mp3", "samples/piano-56-v2.mp3", "samples/piano-56-v3.mp3", "samples/piano-60-v1.mp3", "samples/piano-60-v2.mp3", "samples/piano-60-v3.mp3", "samples/piano-64-v1.mp3", "samples/piano-64-v2.mp3", "samples/piano-64-v3.mp3", "samples/piano-68-v1.mp3", "samples/piano-68-v2.mp3", "samples/piano-68-v3.mp3", "samples/piano-72-v1.mp3", "samples/piano-72-v2.mp3", "samples/piano-72-v3.mp3", "samples/piano-76-v1.mp3", "samples/piano-76-v2.mp3", "samples/piano-76-v3.mp3", "samples/piano-80-v1.mp3", "samples/piano-80-v2.mp3", "samples/piano-80-v3.mp3", "samples/piano-84-v1.mp3", "samples/piano-84-v2.mp3", "samples/piano-84-v3.mp3", "samples/piano-88-v1.mp3", "samples/piano-88-v2.mp3", "samples/piano-88-v3.mp3", "samples/piano-92-v1.mp3", "samples/piano-92-v2.mp3", "samples/piano-92-v3.mp3", "samples/piano-96-v1.mp3", "samples/piano-96-v2.mp3", "samples/piano-96-v3.mp3", "samples/strings-36.mp3", "samples/strings-40.mp3", "samples/strings-44.mp3", "samples/strings-48.mp3", "samples/strings-52.mp3", "samples/strings-56.mp3", "samples/strings-60.mp3", "samples/strings-64.mp3", "samples/strings-68.mp3", "samples/strings-72.mp3", "samples/strings-76.mp3", "samples/strings-80.mp3", "samples/strings-84.mp3"];
const FONT_HOSTS=['fonts.googleapis.com','fonts.gstatic.com'];

// Cloudflare Pages는 /index.html → / 로 돌려보내요. 돌려받은(redirected) 응답은 화면 이동에 쓸 수 없어서 새로 감싸 저장해요.
const clean=r=>r&&r.redirected?r.blob().then(b=>new Response(b,{status:r.status,statusText:r.statusText,headers:r.headers})):Promise.resolve(r);
self.addEventListener('install',e=>{
  e.waitUntil(caches.open(CACHE).then(c=>Promise.all(CORE.map(u=>fetch(u,{cache:'reload'}).then(clean).then(r=>{ if(!r.ok) throw new Error(u); return c.put(u,r); })))).then(()=>self.skipWaiting()));
});
self.addEventListener('activate',e=>{
  e.waitUntil(caches.keys().then(ks=>Promise.all(ks.filter(k=>k.startsWith('jakgok-')&&k!==CACHE).map(k=>caches.delete(k)))).then(()=>self.clients.claim()));
});
self.addEventListener('fetch',e=>{
  const req=e.request; if(req.method!=='GET') return;
  const url=new URL(req.url);
  if(url.origin===location.origin){
    if(url.pathname.includes('/api/')) return;
    if(url.pathname.startsWith('/hapju/')) return; // 합주노트는 자기 서비스 워커(/hapju/sw.js)가 맡음
    // 화면(HTML)은 네트워크 먼저 → 새 버전이 바로 반영, 끊기면 저장본
    if(req.mode==='navigate'||url.pathname.endsWith('/')||url.pathname.endsWith('.html')){
      e.respondWith(fetch(req).then(r=>{ if(r.ok&&!r.redirected){ const c=r.clone(); caches.open(CACHE).then(ca=>ca.put('./',c)); } return r; })
        .catch(()=>caches.match('./')));
      return;
    }
    // 샘플·아이콘 등은 저장본 먼저
    e.respondWith(caches.match(req).then(r=>r||fetch(req).then(res=>{ if(res.ok){ const c=res.clone(); caches.open(CACHE).then(ca=>ca.put(req,c)); } return res; })));
    return;
  }
  if(FONT_HOSTS.includes(url.hostname)){
    e.respondWith(caches.match(req).then(hit=>{
      const net=fetch(req).then(res=>{ if(res.ok||res.type==='opaque'){ const c=res.clone(); caches.open(CACHE).then(ca=>ca.put(req,c)); } return res; }).catch(()=>hit);
      return hit||net;
    }));
  }
});
