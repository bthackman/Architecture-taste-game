// Daily crit service worker (built from src/sw.js; the build fills in the version).
// Network-first for the page with a 3 s timeout, cache-first for images.
var VERSION = 'e78309ff0a';
var PAGES = 'dc-pages-' + VERSION, IMGS = 'dc-img-v1';
var CURRENT = ["015c56854afc.jpg", "01742c150f87.jpg", "030e4d7580ac.jpg", "0346e3dd2e39.jpg", "0beb254d39a6.jpg", "0ca4cd7d4c04.jpg", "0d74edc31c20.jpg", "0e3c77bdc43d.jpg", "0e9087681888.jpg", "0f7d078006a8.jpg", "1255b9b6748d.jpg", "12878b7d0313.jpg", "190975afb93c.jpg", "1982cb46faa7.jpg", "1a24c98b402e.jpg", "1bc348cd6a63.jpg", "1d174a214963.jpg", "1ddb98fcb59e.jpg", "1e250df07b80.jpg", "1e297bfc6e89.jpg", "202c28d3f7f7.jpg", "22712de742aa.jpg", "228bc797cbf8.jpg", "252b81e7a45d.jpg", "25efa222b6cb.jpg", "26dc8b1c09a8.jpg", "282120e15569.jpg", "29d9d5f90750.jpg", "2b90165eb374.jpg", "2be8f08706a7.jpg", "2c93d0c3738a.jpg", "2c97b38bae5e.jpg", "2e052e17e337.jpg", "303f98adbb5c.jpg", "30d6af0d25a6.jpg", "3222b205eb3b.jpg", "33ec5acc7324.jpg", "356542201c80.jpg", "358c27d7d5ef.jpg", "375ce08c4827.jpg", "385b0fcec25f.jpg", "3b80b7026f8f.jpg", "3b82c45addb7.jpg", "3b9489a712de.jpg", "3bc97fa68c37.jpg", "4083a2f4703d.jpg", "41893abddc70.jpg", "43b008324c6c.jpg", "454d0c770063.jpg", "48eb1bf54b5b.jpg", "4ab1c08920e6.jpg", "4c126235e78b.jpg", "54c1cbe0472f.jpg", "56561e047a0a.jpg", "57d270879b1e.jpg", "597131659caa.jpg", "5c57bee2a92d.jpg", "5e3aafc6aca6.jpg", "5e8a7e06e582.jpg", "5f4f57570c8c.jpg", "6282548e0404.jpg", "63fd5df189b2.jpg", "66981d106925.jpg", "66f237ceac14.jpg", "676f9a894ebc.jpg", "68e5497302e2.jpg", "68edd0715f9e.jpg", "691a7477a066.jpg", "6c842c68893a.jpg", "6cbd49f70cbf.jpg", "6da1a9b2eda7.jpg", "6fc56a00209b.jpg", "706821c95cfc.jpg", "748ca874c9e2.jpg", "74c04432c0b3.jpg", "7ac10e45abb6.jpg", "7d738bc6b8b5.jpg", "807ee036a157.jpg", "81171b3804a0.jpg", "85d286e351ec.jpg", "88658e94a31e.jpg", "8920f99d883b.jpg", "8f8660fda8d5.jpg", "90366f45c2f9.jpg", "9144e301c3a7.jpg", "923f6dbeacfb.jpg", "94d49a0282b0.jpg", "94f8e8f82557.jpg", "9638413bb388.jpg", "96bd6bcadbc1.jpg", "9b3ecf9aca4e.jpg", "9ba428698921.jpg", "9cde0f40cbac.jpg", "9ece0420f7d7.jpg", "9f22945c9c39.jpg", "9f9a4d14e8dd.jpg", "9fbf6801dacb.jpg", "a21d0e4d513a.jpg", "a2e0e2467572.jpg", "a35e25165b02.jpg", "a3d4cbabce9d.jpg", "a70438a8e754.jpg", "a81718fb0f3e.jpg", "a9599f448b98.jpg", "a9f9048465e8.jpg", "ab35313e0b80.jpg", "acb5af49a04f.jpg", "accdbc5c510e.jpg", "ad3ab30eb7ac.jpg", "addf759f41a2.jpg", "b02c796a783e.jpg", "b43eb7e06954.jpg", "b490e0843c14.jpg", "b713d05955a3.jpg", "b89fd2262ed3.jpg", "ba9cfd32a9fc.jpg", "badae7a1ea16.jpg", "bbf5199b1e5f.jpg", "bd008c9e97f9.jpg", "bd149fb80d3c.jpg", "c04c343ca69f.jpg", "c0e26f79ca15.jpg", "c3373eddc953.jpg", "c403accbac68.jpg", "c617c1a91f57.jpg", "c63ce75c6b7c.jpg", "c68409cf3fca.jpg", "c6d3a53d73ee.jpg", "c779a7fbe937.jpg", "d4054f13605f.jpg", "d54f155fc895.jpg", "d9a85c70d180.jpg", "de77bb1db94e.jpg", "df1588a5e612.jpg", "e13fdc2608e1.jpg", "e2073f3b1a8f.jpg", "e2efc6600871.jpg", "e3c4eeff7ef6.jpg", "e6ca3f1f806a.jpg", "e71ab3f37bf1.jpg", "e7a75ea4ef68.jpg", "e8735654d24f.jpg", "ea54e8d87425.jpg", "eb231f913edd.jpg", "ede7d11765bb.jpg", "edf07a985d65.jpg", "f18485c10f21.jpg", "f426fc86e440.jpg", "f83545d7ea91.jpg", "fed6bec51c37.jpg"]; // hashed image names in this build (filled in by build.py)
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
      if(r.ok){var copy=r.clone();caches.open(PAGES).then(function(c){c.put('./index.html', copy)})}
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
