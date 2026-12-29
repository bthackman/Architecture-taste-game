// Daily crit service worker (built from src/sw.js; the build fills in the version).
// Network-first for the page with a 3 s timeout, cache-first for images.
var VERSION = '__BUILD_VERSION__';
var PAGES = 'dc-pages-' + VERSION, IMGS = 'dc-img-v1';
var CURRENT = '__IMG_LIST__'; // hashed image names in this build (filled in by build.py)
var SHELL = ['./', './index.html', './manifest.webmanifest', './icon-192.png', './icon-180.png', './study.html'];

self.addEventListener('install', function(e){
  e.waitUntil(caches.open(PAGES).then(function(c){return c.addAll(SHELL)}).then(function(){return self.skipWaiting()}));
});
self.addEventListener('activate', function(e){
  e.waitUntil(caches.keys().then(function(keys){
    return Promise.all(keys.filter(function(k){return k.indexOf('dc-pages-')===0&&k!==PAGES}).map(function(k){return caches.delete(k)}));
  }).then(function(){
    // prune images that are no longer part of the library (replaced photos keep old hashes)
    if(!Array.isArray(CURRENT)) return;
    var keep = {}; CURRENT.forEach(function(f){keep[f]=1});
    return caches.open(IMGS).then(function(c){return c.keys().then(function(reqs){
      return Promise.all(reqs.filter(function(r){var f=new URL(r.url).pathname.split('/').pop();return !keep[f]}).map(function(r){return c.delete(r)}));
    })}).catch(function(){});
  }).then(function(){return self.clients.claim()}));
});
function timeout(ms, p){return new Promise(function(res, rej){var t=setTimeout(function(){rej(new Error('timeout'))}, ms);p.then(function(v){clearTimeout(t);res(v)}, function(e){clearTimeout(t);rej(e)})})}
self.addEventListener('fetch', function(e){
  var req = e.request, url = new URL(req.url);
  if(req.method!=='GET' || url.origin!==location.origin) return;
  if(/\/img\/[0-9a-f]{12}\.jpg$/.test(url.pathname)){
    // hashed names never change content, so cache-first forever
    e.respondWith(caches.open(IMGS).then(function(c){return c.match(req).then(function(hit){
      return hit || fetch(req).then(function(r){if(!r.ok)return r;return c.put(req,r.clone()).catch(function(){}).then(function(){return r})});
    })}));
    return;
  }
  if(req.mode==='navigate' || /\/(index\.html)?$/.test(url.pathname)){
    e.respondWith(timeout(3000, fetch(req)).then(function(r){
      // only the game itself: another page on the site must never replace the offline copy
      if(r.ok && /\/(index\.html)?$/.test(url.pathname)){var copy=r.clone();caches.open(PAGES).then(function(c){c.put('./index.html', copy)})}
      return r;
    }).catch(function(){return caches.match(/\/study\.html$/.test(url.pathname)?'./study.html':'./index.html').then(function(hit){return hit||caches.match(req)})}));
    return;
  }
  e.respondWith(caches.match(req).then(function(hit){return hit||fetch(req)}));
});
// Only accept this build's image paths. Acknowledge after all writes finish.
self.addEventListener('message', function(e){
  var data=e.data||{}, port=e.ports[0];
  if(data.type!=='prefetch'||!Array.isArray(data.urls)) return;
  var allowed=new Set(CURRENT.map(function(name){return new URL('img/'+name,self.registration.scope).href}));
  e.waitUntil((async function(){
    try {
      var cache=await caches.open(IMGS);
      for(var url of data.urls){
        if(!allowed.has(url)) throw Error('Unknown image');
        var response=await cache.match(url);
        if(!response){
          response=await fetch(url);
          if(!response.ok || !/^image\//.test(response.headers.get('content-type')||'')) throw Error('Image unavailable');
          await cache.put(url,response);
        }
      }
      var pages=await caches.open(PAGES);
      if(!await pages.match('./index.html')) throw Error('Missing page');
      for(var asset of data.urls) if(!await cache.match(asset)) throw Error('Missing image');
      if(port) port.postMessage(true);
    } catch(err){if(port) port.postMessage(false)}
  })());
});
