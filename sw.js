// Keeps a copy of the app on the tablet so it opens with no internet.
// stamped by tools/build.py
const V='fd685133';
const FILES=["./", "style.css", "symbols.js", "log.js", "find.js", "facts.js", "sorter.js", "app.js", "manifest.webmanifest", "art/bloom-blossom.webp", "art/bloom-meadow.webp", "art/bloom-moon.webp", "art/bloom-pond.webp", "art/bloom-sunflower.webp", "art/fringe-blossom.webp", "art/fringe-meadow.webp", "art/fringe-moon.webp", "art/fringe-pond.webp", "art/fringe-sunflower.webp", "art/posy-cherry.webp", "art/posy-cornflower.webp", "art/posy-daisy.webp", "art/posy-fern.webp", "art/posy-lily.webp", "art/posy-moon.webp", "art/posy-poppy.webp", "art/posy-rose.webp", "art/posy-sunflower.webp", "art/pressed.webp", "art/scene-blossom.webp", "art/scene-meadow.webp", "art/scene-moon.webp", "art/scene-pond.webp", "art/scene-sunflower.webp", "fonts/caprasimo.woff2", "fonts/mana.woff2", "fonts/nunito.woff2", "fonts/sets.woff2", "icons/icon-192.png", "icons/icon-512.png", "icons/icon-mask-512.png"];
const NAME='card-shop-'+V,HOME=new URL('./',location).href;
// Saves every file of this version. If the website is still halfway through publishing, nothing is saved and it is tried again later.
self.addEventListener('install',e=>e.waitUntil((async()=>{
  const c=await caches.open(NAME);
  try{
    await Promise.all(FILES.map(async f=>{const r=await fetch(f+'?v='+V,{cache:'reload'});if(!r.ok)throw new Error(f+' '+r.status);await c.put(f,r)}));
    if(!(await(await c.match('./')).text()).includes(`data-ver="${V}"`))throw new Error('old page');
  }catch(x){await caches.delete(NAME);throw x}
})()));
self.addEventListener('activate',e=>e.waitUntil((async()=>{
  for(const k of await caches.keys())if(k.startsWith('card-shop-')&&k!==NAME)await caches.delete(k);
  await clients.claim();
})()));
// The app asks for this when the seller taps "Update now".
self.addEventListener('message',e=>{if(e.data==='go')self.skipWaiting()});
self.addEventListener('fetch',e=>{
  const r=e.request,u=new URL(r.url);
  if(r.method!=='GET'||!u.href.startsWith(HOME)||u.href.startsWith(HOME+'catalog/'))return;
  e.respondWith((async()=>{
    const c=await caches.open(NAME),hit=await c.match(r.mode==='navigate'?HOME:r,{ignoreSearch:true});
    return hit||fetch(r);
  })());
});
