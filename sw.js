// Daily crit service worker (built from src/sw.js; the build fills in the version).
// Network-first for the page with a 3 s timeout, cache-first for images.
var VERSION = 'e9b1aafac9';
var PAGES = 'dc-pages-' + VERSION, IMGS = 'dc-img-v1';
var CURRENT = ["005cb1ba7c49.jpg", "00a49f0c3b9e.jpg", "00f4e63a069f.jpg", "015c56854afc.jpg", "015d56ff3eb4.jpg", "01742c150f87.jpg", "019ad01aacbd.jpg", "021d6007b946.jpg", "02db64a64b13.jpg", "030e4d7580ac.jpg", "0346e3dd2e39.jpg", "04f2cbbf0561.jpg", "05271debe6f5.jpg", "0539650015dc.jpg", "05a012e2114b.jpg", "06c6948a69f7.jpg", "0727b1ad69eb.jpg", "07c50e2af7bc.jpg", "083511494c1c.jpg", "0858dcced26d.jpg", "0b4efcf469ba.jpg", "0beb254d39a6.jpg", "0ca4cd7d4c04.jpg", "0d449fe56784.jpg", "0d74edc31c20.jpg", "0df69e272607.jpg", "0e3c77bdc43d.jpg", "0e9087681888.jpg", "0f7d078006a8.jpg", "0faca1ec31f8.jpg", "0fb3124bea62.jpg", "1136646704eb.jpg", "1255b9b6748d.jpg", "1276a5738b1f.jpg", "12878b7d0313.jpg", "12f134c58794.jpg", "13f0e755ae5b.jpg", "141c875f076d.jpg", "146b7cc69964.jpg", "15be59aebf2c.jpg", "161817fe38dc.jpg", "1695bd9dbc57.jpg", "172206a481fc.jpg", "190975afb93c.jpg", "1982cb46faa7.jpg", "19f6383fed04.jpg", "1a0df8bffedd.jpg", "1a24c98b402e.jpg", "1bc348cd6a63.jpg", "1cfd0f8c608f.jpg", "1d174a214963.jpg", "1d18f75c56e3.jpg", "1d7a4a4f03c9.jpg", "1d9149a3cd72.jpg", "1dd1daaaffc9.jpg", "1ddb98fcb59e.jpg", "1e250df07b80.jpg", "1e297bfc6e89.jpg", "1ec703b8f0d5.jpg", "202c28d3f7f7.jpg", "20b2f47df903.jpg", "20ca5b0afe2f.jpg", "20e0177b607f.jpg", "218c3643f4bc.jpg", "22712de742aa.jpg", "228bc797cbf8.jpg", "2299ef45ead7.jpg", "22a2ccbb403c.jpg", "22bad3d45bda.jpg", "23d1d04fc74f.jpg", "252b81e7a45d.jpg", "255bff7e0358.jpg", "25efa222b6cb.jpg", "26dc8b1c09a8.jpg", "27ea446e2c03.jpg", "2805c87e893c.jpg", "282120e15569.jpg", "283c6edc5869.jpg", "29d9d5f90750.jpg", "2adc5cac26b3.jpg", "2b90165eb374.jpg", "2be8f08706a7.jpg", "2c01ddecd3cd.jpg", "2c52349e3434.jpg", "2c75cdce7a4f.jpg", "2c93d0c3738a.jpg", "2c97b38bae5e.jpg", "2d893e7a72b5.jpg", "2e052e17e337.jpg", "2ee1e57ff6e8.jpg", "2f90a6c8fb31.jpg", "2f9e55abf402.jpg", "303f98adbb5c.jpg", "30d6af0d25a6.jpg", "320fb4b81625.jpg", "3222b205eb3b.jpg", "33ec5acc7324.jpg", "33f21af9b92d.jpg", "3458d0b24cf1.jpg", "354f0dd2bc79.jpg", "3559a298c0d1.jpg", "356542201c80.jpg", "358c27d7d5ef.jpg", "3595f686e49b.jpg", "375ce08c4827.jpg", "38409a9371c8.jpg", "385b0fcec25f.jpg", "386b88c99f76.jpg", "39e62ab15d88.jpg", "3a62788448c6.jpg", "3b353623f5de.jpg", "3b80b7026f8f.jpg", "3b82c45addb7.jpg", "3b9489a712de.jpg", "3bc97fa68c37.jpg", "3cb16dd8b9db.jpg", "3d3315ecdd2a.jpg", "3dc96ea76153.jpg", "3e68008fa911.jpg", "3f39a192a94c.jpg", "405169f5eec1.jpg", "4083a2f4703d.jpg", "40df4d8d250b.jpg", "40f71fabcd89.jpg", "41893abddc70.jpg", "41ec5a8937c5.jpg", "42b8b887f2d4.jpg", "43305e23fc04.jpg", "43b008324c6c.jpg", "441bc3adc980.jpg", "44b343d3c241.jpg", "451f15704af3.jpg", "451f161344f3.jpg", "454d0c770063.jpg", "461d08441889.jpg", "4877ec9d3fcf.jpg", "49121e58d817.jpg", "4ab1c08920e6.jpg", "4ba05fce77bf.jpg", "4c126235e78b.jpg", "4c33b5c22063.jpg", "4c6c479c7b13.jpg", "4f08d4e3aa30.jpg", "4f347ee3acdd.jpg", "502d6e2571cc.jpg", "51a863bf0875.jpg", "524802ee8648.jpg", "5266f70dfc86.jpg", "52760339346a.jpg", "53691e768e40.jpg", "54535bf83880.jpg", "54c1cbe0472f.jpg", "553113664c15.jpg", "5582a78b7c9f.jpg", "55e0792db69d.jpg", "55ede12243cd.jpg", "56561e047a0a.jpg", "57d270879b1e.jpg", "594e125a8080.jpg", "597131659caa.jpg", "59d69a64fddc.jpg", "59f647226053.jpg", "5ac90a7e2ded.jpg", "5bac248dded2.jpg", "5c2b6e025e16.jpg", "5c57bee2a92d.jpg", "5c733d444336.jpg", "5cea80dbd923.jpg", "5de0e3af2c42.jpg", "5e3aafc6aca6.jpg", "5e8a7e06e582.jpg", "5f209df5441a.jpg", "5f4f57570c8c.jpg", "60e935f53a76.jpg", "6282548e0404.jpg", "639afb9ef9ea.jpg", "63c5c62e7e00.jpg", "63fd5df189b2.jpg", "6402d09e0323.jpg", "64c0280194db.jpg", "64f04bbb57d7.jpg", "6554bd9477a1.jpg", "65a84435a063.jpg", "66981d106925.jpg", "66f237ceac14.jpg", "676f9a894ebc.jpg", "685ccfe762fd.jpg", "68a1c32d2116.jpg", "68e5497302e2.jpg", "68edd0715f9e.jpg", "69105947caf0.jpg", "691a7477a066.jpg", "69aa1ee7a7b0.jpg", "6a0d15acd116.jpg", "6c1b02cbb7ba.jpg", "6c68e7f27932.jpg", "6c7b720c05c4.jpg", "6c842c68893a.jpg", "6cbd49f70cbf.jpg", "6ccead62ac26.jpg", "6d95275cc677.jpg", "6da1a9b2eda7.jpg", "6ddaff0cf5b8.jpg", "6eb3b50de31f.jpg", "6eb6bee6200a.jpg", "6f3b2dcb75d9.jpg", "6fc56a00209b.jpg", "70659c53a830.jpg", "706821c95cfc.jpg", "70811ac84cd3.jpg", "712e30a419d8.jpg", "725e2b4e2c16.jpg", "725e86633658.jpg", "74667f56607f.jpg", "748ca874c9e2.jpg", "74c04432c0b3.jpg", "7564a3531d29.jpg", "7629888b57f8.jpg", "76ad19778dba.jpg", "789bc77d1772.jpg", "789f95deaa03.jpg", "78a30efaa6ef.jpg", "78b8e4c6cb20.jpg", "7ac10e45abb6.jpg", "7bd2d6394f65.jpg", "7d1de7b9152c.jpg", "7d253e5dbb7b.jpg", "7d4bef9e47e2.jpg", "7d738bc6b8b5.jpg", "7d77829989de.jpg", "7f78e8ea230a.jpg", "801c1bf1874f.jpg", "804c69d3da43.jpg", "807ee036a157.jpg", "80d916d959e5.jpg", "81171b3804a0.jpg", "8185cf08329f.jpg", "8251ca14433a.jpg", "82d74e3d1c4e.jpg", "837f950434b0.jpg", "839518978940.jpg", "83f90c08e648.jpg", "842badd8e01d.jpg", "84845cab10b8.jpg", "85d286e351ec.jpg", "86eb302abc91.jpg", "878341b8a40e.jpg", "87f12da5b180.jpg", "88151cd76baf.jpg", "882956dde62a.jpg", "88658e94a31e.jpg", "8887fb3c14f7.jpg", "8920f99d883b.jpg", "89b22b08a839.jpg", "89e8aadefd33.jpg", "8b32f5b8445c.jpg", "8cbf7061efa2.jpg", "8d684a4d64fb.jpg", "8e3161a78eb8.jpg", "8f8660fda8d5.jpg", "90366f45c2f9.jpg", "90fd3c96deb9.jpg", "9144e301c3a7.jpg", "9160cc633ff2.jpg", "923f6dbeacfb.jpg", "92ae41eda14c.jpg", "946918182492.jpg", "94d1c131f450.jpg", "94d49a0282b0.jpg", "94f1aa0dd93f.jpg", "94f8e8f82557.jpg", "954e4fa9cb5a.jpg", "959f4f856b1e.jpg", "9638413bb388.jpg", "96bd6bcadbc1.jpg", "97aaea10b007.jpg", "97ea3b3bf550.jpg", "985cbb9da30b.jpg", "986abf28dd15.jpg", "98ecfcb0bde6.jpg", "99a68009e03b.jpg", "9ae976b50e0d.jpg", "9b3ecf9aca4e.jpg", "9ba428698921.jpg", "9baa223b8aab.jpg", "9bcb9de8948b.jpg", "9bea667cfe8d.jpg", "9beaf20cfc51.jpg", "9cde0f40cbac.jpg", "9df6a0c99ee5.jpg", "9e968b796e65.jpg", "9ec66cd1bf1f.jpg", "9ece0420f7d7.jpg", "9f22945c9c39.jpg", "9f9a4d14e8dd.jpg", "9fbf6801dacb.jpg", "9fc4b8db633b.jpg", "a022ec32fcc7.jpg", "a21d0e4d513a.jpg", "a2c7c5221a5a.jpg", "a2da15cb3432.jpg", "a2e0e2467572.jpg", "a35e25165b02.jpg", "a3d4cbabce9d.jpg", "a457c0ad8bc5.jpg", "a5221f2aafa8.jpg", "a70438a8e754.jpg", "a741aee7a208.jpg", "a81718fb0f3e.jpg", "a840cede5f69.jpg", "a8ef5e929676.jpg", "a9599f448b98.jpg", "a9f9048465e8.jpg", "ab1a60a1c633.jpg", "ab35313e0b80.jpg", "ac5937205c4d.jpg", "acb5af49a04f.jpg", "accdbc5c510e.jpg", "ad2a0aac8afa.jpg", "ad3ab30eb7ac.jpg", "ad796923761b.jpg", "addf759f41a2.jpg", "ae219fddfa9c.jpg", "ae545bc0a33d.jpg", "ae775d656a89.jpg", "af770d5daf8f.jpg", "b02c796a783e.jpg", "b06bdd08f0b2.jpg", "b2ff2d7e2682.jpg", "b3c70e84c51c.jpg", "b43eb7e06954.jpg", "b441b05b8ea3.jpg", "b490e0843c14.jpg", "b4a49bc4b905.jpg", "b4dc643d4b8a.jpg", "b4fc5f68f7e7.jpg", "b5b9bc77318c.jpg", "b6aafedc0954.jpg", "b713d05955a3.jpg", "b88554404b2e.jpg", "b89fd2262ed3.jpg", "b8eda094e3ff.jpg", "b90752557c32.jpg", "b9d54033b2d1.jpg", "b9dd0205a0de.jpg", "b9f461170bb3.jpg", "ba9cfd32a9fc.jpg", "badae7a1ea16.jpg", "bbe8918ca08e.jpg", "bbf5199b1e5f.jpg", "bd008c9e97f9.jpg", "bd149fb80d3c.jpg", "bdff11c1d919.jpg", "be1c67899aac.jpg", "be625632c1fa.jpg", "bec79f51fcef.jpg", "beed3986ed94.jpg", "c04c343ca69f.jpg", "c0e26f79ca15.jpg", "c25f208beef1.jpg", "c263d27215c4.jpg", "c3373eddc953.jpg", "c33a38dd9618.jpg", "c33b5babf1ee.jpg", "c3d38eb45d18.jpg", "c403accbac68.jpg", "c45f6cffa587.jpg", "c47fe14d8ca2.jpg", "c4ab4f685aa3.jpg", "c57cf6b39a48.jpg", "c617c1a91f57.jpg", "c63ce75c6b7c.jpg", "c63e7f871b66.jpg", "c68409cf3fca.jpg", "c6d3a53d73ee.jpg", "c769b6e0f7c8.jpg", "c779a7fbe937.jpg", "c7c3da643a1c.jpg", "c9b602e3c459.jpg", "cb89e4b780bb.jpg", "ccbc4ba03c7e.jpg", "cda833523511.jpg", "cfbb96a5e41f.jpg", "d09bcb4a8518.jpg", "d0df783969ec.jpg", "d0eca80ccdc7.jpg", "d204b865a8bd.jpg", "d24ffdd4403f.jpg", "d2db005bcec9.jpg", "d2e3bb00785e.jpg", "d304c712580e.jpg", "d323dce3bb53.jpg", "d32a3b71e3c5.jpg", "d3b43072c0eb.jpg", "d3ed9d4c8589.jpg", "d4054f13605f.jpg", "d4cd42e375a3.jpg", "d4eb22307b21.jpg", "d54f155fc895.jpg", "d5c2e7feccd9.jpg", "d666dff0a0e9.jpg", "d80940f1ebd1.jpg", "d84f0fa46f48.jpg", "d8569b491ca2.jpg", "d8d65bd0e312.jpg", "d9a85c70d180.jpg", "d9fc5741fce1.jpg", "da0977f9dd24.jpg", "db7782d9d486.jpg", "dbdf43281ff2.jpg", "dd49fb978c4f.jpg", "dd5dc29f82c3.jpg", "dd7fe1f14825.jpg", "de77bb1db94e.jpg", "deeadae928d6.jpg", "df1588a5e612.jpg", "df4f5751ad16.jpg", "e13fdc2608e1.jpg", "e2073f3b1a8f.jpg", "e28177d03b2b.jpg", "e2efc6600871.jpg", "e339a980a5c8.jpg", "e3c4eeff7ef6.jpg", "e3e3b65925d2.jpg", "e3f1998abe46.jpg", "e47e339f748c.jpg", "e4f2885fb110.jpg", "e67423ae4b39.jpg", "e6754ca1b343.jpg", "e6ca3f1f806a.jpg", "e71ab3f37bf1.jpg", "e7a75ea4ef68.jpg", "e8735654d24f.jpg", "e90206e5f187.jpg", "ea2410fb3723.jpg", "ea54e8d87425.jpg", "eb231f913edd.jpg", "eb50385d1cdd.jpg", "eb9e414f4c53.jpg", "ebe1b90f776e.jpg", "ec502a6f1b7a.jpg", "ec94f6845988.jpg", "ede7d11765bb.jpg", "edf07a985d65.jpg", "ee66d4b3312a.jpg", "eeef92e2af3c.jpg", "ef3c4c88d668.jpg", "f18485c10f21.jpg", "f1b2b072c4b4.jpg", "f1ce9c2b54dc.jpg", "f1f29069327d.jpg", "f1fa27324ee5.jpg", "f246c3c0b17a.jpg", "f28b22c796f8.jpg", "f2ab34a9ea3f.jpg", "f426fc86e440.jpg", "f4701ee1056a.jpg", "f4f78c238329.jpg", "f5568bb98674.jpg", "f7be19af96d9.jpg", "f83545d7ea91.jpg", "f999fe64c36f.jpg", "fb91ef69884a.jpg", "fb9a501675af.jpg", "fc45a300bdd3.jpg", "fc5d2d5cc082.jpg", "fc616f9cda89.jpg", "fdb1b36f830f.jpg", "fe530c4a1459.jpg", "fed6bec51c37.jpg", "ffccc298c2ab.jpg"]; // hashed image names in this build (filled in by build.py)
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
