// Daily crit service worker (built from src/sw.js; the build fills in the version).
// Network-first for the page with a 3 s timeout, cache-first for images.
var VERSION = '__BUILD_VERSION__';
var PAGES = 'dc-pages-' + VERSION, IMGS = 'dc-img-v1';
var CURRENT = '__IMG_LIST__'; // hashed image names in this build (filled in by build.py)
var SHELL = ['./', './index.html', './manifest.webmanifest', './icon-192.png', './icon-180.png'];

self.addEventListener('install', function(e){
  e.waitUntil(caches.open(PAGES).then(function(c){return c.addAll(SHELL).catch(function(){})}).then(function(){return self.skipWaiting()}));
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
      return hit || fetch(req).then(function(r){if(r.ok)c.put(req, r.clone());return r});
    })}));
    return;
  }
  if(req.mode==='navigate' || /\/(index\.html)?$/.test(url.pathname)){
    e.respondWith(timeout(3000, fetch(req)).then(function(r){
      // only the game itself: another page on the site must never replace the offline copy
      if(r.ok && /\/(index\.html)?$/.test(url.pathname)){var copy=r.clone();caches.open(PAGES).then(function(c){c.put('./index.html', copy)})}
      return r;
    }).catch(function(){return caches.match('./index.html').then(function(hit){return hit||caches.match(req)})}));
    return;
  }
  e.respondWith(caches.match(req).then(function(hit){return hit||fetch(req)}));
});
// The page asks the worker to prefetch the next days' images after a session.
self.addEventListener('message', function(e){
  var d=e.data||{};
  if(d.type==='prefetch'&&Array.isArray(d.urls)){
    caches.open(IMGS).then(function(c){d.urls.forEach(function(u){c.match(u).then(function(hit){if(!hit)fetch(u).then(function(r){if(r.ok)c.put(u,r)}).catch(function(){})})})});
  }
});
