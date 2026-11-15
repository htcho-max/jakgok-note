// 작곡 노트 서비스 워커 — 오프라인에서도 열리게
const VERSION='0.4.0';
const CACHE='jakgok-'+VERSION;
const CORE=['./','index.html','manifest.webmanifest','icon.svg','icon-192.png','icon-512.png',
"samples/choir-40.mp3", "samples/choir-44.mp3", "samples/choir-48.mp3", "samples/choir-52.mp3", "samples/choir-56.mp3", "samples/choir-60.mp3", "samples/choir-64.mp3", "samples/choir-68.mp3", "samples/choir-72.mp3", "samples/choir-76.mp3", "samples/choir-80.mp3", "samples/choir-84.mp3", "samples/piano-36.mp3", "samples/piano-39.mp3", "samples/piano-42.mp3", "samples/piano-45.mp3", "samples/piano-48.mp3", "samples/piano-51.mp3", "samples/piano-54.mp3", "samples/piano-57.mp3", "samples/piano-60.mp3", "samples/piano-63.mp3", "samples/piano-66.mp3", "samples/piano-69.mp3", "samples/piano-72.mp3", "samples/piano-75.mp3", "samples/piano-78.mp3", "samples/piano-81.mp3", "samples/piano-84.mp3", "samples/piano-87.mp3", "samples/piano-90.mp3", "samples/piano-93.mp3", "samples/piano-96.mp3", "samples/strings-36.mp3", "samples/strings-40.mp3", "samples/strings-44.mp3", "samples/strings-48.mp3", "samples/strings-52.mp3", "samples/strings-56.mp3", "samples/strings-60.mp3", "samples/strings-64.mp3", "samples/strings-68.mp3", "samples/strings-72.mp3", "samples/strings-76.mp3", "samples/strings-80.mp3", "samples/strings-84.mp3"];
const FONT_HOSTS=['fonts.googleapis.com','fonts.gstatic.com'];

self.addEventListener('install',e=>{
  e.waitUntil(caches.open(CACHE).then(c=>c.addAll(CORE)).then(()=>self.skipWaiting()));
});
self.addEventListener('activate',e=>{
  e.waitUntil(caches.keys().then(ks=>Promise.all(ks.filter(k=>k.startsWith('jakgok-')&&k!==CACHE).map(k=>caches.delete(k)))).then(()=>self.clients.claim()));
});
self.addEventListener('fetch',e=>{
  const req=e.request; if(req.method!=='GET') return;
  const url=new URL(req.url);
  if(url.origin===location.origin){
    // 화면(HTML)은 네트워크 먼저 → 새 버전이 바로 반영, 끊기면 저장본
    if(req.mode==='navigate'||url.pathname.endsWith('/')||url.pathname.endsWith('.html')){
      e.respondWith(fetch(req).then(r=>{ if(r.ok){ const c=r.clone(); caches.open(CACHE).then(ca=>ca.put('index.html',c)); } return r; })
        .catch(()=>caches.match('index.html').then(r=>r||caches.match('./'))));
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
