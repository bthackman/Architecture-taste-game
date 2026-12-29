// finds.js: "Bring your own" (v4.2). He saves a photo of something that caught him, with optional
// name / architect / year / place and one line on what caught him. About three weeks later it comes
// back blind as the day's read (first sight, quiet look, Still there?, Feel, Why with pins, one twist;
// no Place it), and the reveal shows his own note, not a Claude take.
//   metadata: a `find` event in the log (so export/import carry it); delete = a `find-del` event;
//   image: a data-URL string in IndexedDB `dailycrit-finds` (reopened per transaction). No
//   localStorage fallback; without IndexedDB, Finds says photos can't be kept here.
//   DC.findPhotos: the synchronous "photo present" set ({fid:1}) in localStorage, read by the plan.
DC.FKEY = 'dailycrit.v4.findphotos';
DC.FDB = 'dailycrit-finds';
DC.findsOK = null;          // null: not checked yet; true / false once IndexedDB has been tried
DC.findImgs = {};           // fid -> data URL, once loaded

// ------------------------------------------------------------------ IndexedDB (one store, reopened per transaction)
DC.idb = function(mode, fn){
  return new Promise(function(res, rej){
    var req, tm = setTimeout(function(){ rej(new Error('IndexedDB did not answer')); }, 4000);
    var res0 = res, rej0 = rej; res = function(x){clearTimeout(tm); res0(x)}; rej = function(e){clearTimeout(tm); rej0(e)};
    try{ req = indexedDB.open(DC.FDB, 1); }catch(e){ rej(e); return; }
    req.onupgradeneeded = function(){ try{ req.result.createObjectStore('img'); }catch(e){} };
    req.onerror = function(){ rej(req.error || new Error('IndexedDB open failed')); };
    req.onblocked = function(){ rej(new Error('IndexedDB blocked')); };
    req.onsuccess = function(){
      var db = req.result, out;
      try{
        var tx = db.transaction('img', mode), st = tx.objectStore('img');
        out = fn(st);
        tx.oncomplete = function(){ db.close(); res((typeof IDBRequest!=='undefined' && out instanceof IDBRequest) ? out.result : out); };
        tx.onerror = tx.onabort = function(){ db.close(); rej(tx.error || new Error('IndexedDB transaction failed')); };
      }catch(e){ try{db.close()}catch(x){} rej(e); }
    };
  });
};
DC.idbPut = function(fid, url){return DC.idb('readwrite', function(st){st.put(url, fid)})};
DC.idbDel = function(fid){return DC.idb('readwrite', function(st){st.delete(fid)})};
DC.idbGet = function(fid){return DC.idb('readonly', function(st){return st.get(fid)})};
// Finds only: the drawings' photos (drawing.js) share this store under "draw:" keys and are read one at a time.
DC.idbAll = function(){
  return DC.idb('readonly', function(st){
    var out = {};
    var c = st.openCursor();
    c.onsuccess = function(){ var cur = c.result; if(cur){ if(String(cur.key).indexOf('draw:')!==0) out[cur.key] = cur.value; cur.continue(); } };
    return {box:out};
  }).then(function(r){return (r && r.box) || {}});
};
// "Delete everything": every photo, finds and drawings alike, with their names in memory and localStorage.
DC.photosClear = function(){
  DC.findImgs = {}; DC.findPhotos = {};
  try{localStorage.removeItem(DC.FKEY)}catch(e){}
  if(DC.drawForget) DC.drawForget();
  return DC.idb('readwrite', function(st){st.clear()}).then(function(){return true}, function(){return DC.findsOK===false});
};
DC.findsCheck = function(){
  if(typeof indexedDB==='undefined' || !indexedDB){ DC.findsOK = false; return Promise.resolve(false); }
  return DC.idb('readonly', function(){return true}).then(function(){DC.findsOK = true; return true}, function(){DC.findsOK = false; return false});
};

// ------------------------------------------------------------------ the photo-present set
DC.findPhotosLoad = function(){
  try{ DC.findPhotos = JSON.parse(localStorage.getItem(DC.FKEY)||'{}') || {}; }catch(e){ DC.findPhotos = {}; }
  return DC.findPhotos;
};
DC.findPhotosSave = function(){try{localStorage.setItem(DC.FKEY, JSON.stringify(DC.findPhotos))}catch(e){}};

// ------------------------------------------------------------------ registration (synchronous, at boot)
// Each live find becomes a one-view "precedent" in DC.lib.byId / view / pidOf (never L.all or L.live),
// with a neutral placeholder image until IndexedDB hands over the photo.
DC.findList = function(){
  var del = {}, out = [], seen = {};
  DC.ev('find-del').forEach(function(e){del[e.fid] = 1});
  DC.ev('find').forEach(function(e){ if(!del[e.fid] && !seen[e.fid]){ seen[e.fid] = 1; out.push(e); } });
  return out;
};
DC.findPlaceholder = function(fid){
  return 'data:image/svg+xml;charset=utf-8,'+encodeURIComponent('<svg xmlns="http://www.w3.org/2000/svg" width="400" height="300" data-f="'+fid+'"><rect width="400" height="300" fill="#2a2a28"/></svg>');
};
DC.findsRegister = function(){
  var L = DC.lib; if(!L || !L.byId) return;
  Object.keys(L.byId).forEach(function(pid){ if(DC.isFind(pid)){ delete L.byId[pid]; delete L.view[pid]; delete L.pidOf[pid]; } });
  DC.findList().forEach(function(e){
    var pid = 'f_'+e.fid, yr = parseInt(e.year, 10);
    var v = {vid:pid, type:'exterior', hero:true, alt_blind:'A photo you saved', alt:e.name?'Your find: '+e.name:'Your find', w:e.w||1200, h:e.h||900, ph:[], photoQ:2};
    var p = {id:pid, find:true, fid:e.fid, saved:e.day, savedT:e.t, name:e.name||'', arch:e.arch||'', year:isFinite(yr)?yr:null, yearText:e.year||'', place:e.place||'', caught:e.caught||'', savedP:typeof e.p==='number'?e.p:null,
      views:[v], hero:v, ax:null, region:null, released:true};
    L.byId[pid] = p; L.view[pid] = v; L.pidOf[pid] = pid;
    IMG[pid] = DC.findImgs[e.fid] || DC.findPlaceholder(e.fid);
  });
};
// After boot: load the photos, swap them in, and bring the photo-present set up to date.
DC.findsLoad = function(){
  return DC.findsCheck().then(function(ok){
    if(!ok){ DC.findsLoaded = true; DC.findSwapImages(); return; }
    return DC.idbAll().then(function(all){
      var changed = false, now = {};
      Object.keys(all).forEach(function(fid){ if(typeof all[fid]==='string'){ DC.findImgs[fid] = all[fid]; now[fid] = 1; } });
      Object.keys(now).forEach(function(fid){ if(!DC.findPhotos[fid]) changed = true; });
      Object.keys(DC.findPhotos).forEach(function(fid){ if(!now[fid]) changed = true; });
      if(changed){ DC.findPhotos = now; DC.findPhotosSave(); }
      DC.findSwapImages();
    });
  }).catch(function(){});
};
DC.findSwapImages = function(){
  DC.findList().forEach(function(e){
    var pid = 'f_'+e.fid, url = DC.findImgs[e.fid]; if(!url) return;
    var ph = DC.findPlaceholder(e.fid);
    IMG[pid] = url;
    Array.prototype.forEach.call(document.querySelectorAll('img'), function(im){ if(im.getAttribute('src')===ph) im.setAttribute('src', url); });
  });
  DC.tmp.paintKey = null;
  DC.findsLoaded = true;
  // Today's planned find has no photo on this device (lost or never synced): if nothing has been
  // answered yet, plan the day again (the plan only offers finds whose photo is present).
  var S = DC.S;
  if(S && S.mode==='daily' && S.plan && S.plan.kind==='find' && !DC.findImgs[(DC.lib.byId[S.plan.read.pid]||{}).fid] && !(S.ids&&S.ids.length)){
    DC.S = DC.newSession(S.day); DC.S.i = S.i>0 ? 1 : 0; if(S.t0) DC.S.t0 = S.t0; DC.saveSession(DC.S);
  }
  if(DC.tab==='study' || DC.tab==='today') DC.render();
};

// ------------------------------------------------------------------ images
// Downscale an image (File, Blob or URL) to a JPEG data URL at most `max` px on its long side.
DC.downscale = function(src, max, q){
  return new Promise(function(res, rej){
    var url = (typeof src==='string') ? src : URL.createObjectURL(src), im = new Image();
    im.onload = function(){
      try{
        var k = Math.min(1, max/Math.max(im.naturalWidth, im.naturalHeight)), w = Math.max(1, Math.round(im.naturalWidth*k)), h = Math.max(1, Math.round(im.naturalHeight*k));
        var c = document.createElement('canvas'); c.width = w; c.height = h;
        var g = c.getContext('2d'); g.fillStyle = '#fff'; g.fillRect(0,0,w,h); g.drawImage(im, 0, 0, w, h);
        var out = c.toDataURL('image/jpeg', q);
        if(typeof src!=='string') URL.revokeObjectURL(url);
        res({url:out, w:w, h:h});
      }catch(e){ rej(e); }
    };
    im.onerror = function(){ if(typeof src!=='string') URL.revokeObjectURL(url); rej(new Error('That file could not be read as an image.')); };
    im.src = url;
  });
};

// ------------------------------------------------------------------ add / delete / restore / export
// meta: {name, arch, year, place, caught}; img: {url, w, h} (already downscaled). Resolves to the event.
DC.addFind = function(meta, img){
  if(DC.findsOK===false) return Promise.reject(new Error('Photos can’t be kept here.'));
  var fid = DC.randId(10);
  var clean = function(s, n){return String(s||'').trim().slice(0, n||120)};
  return DC.idbPut(fid, img.url).then(function(){
    DC.findsOK = true;
    DC.findImgs[fid] = img.url; DC.findPhotos[fid] = 1; DC.findPhotosSave();
    var e = DC.log('find', Object.assign({fid:fid, project:meta.project==='yes', name:clean(meta.name), arch:clean(meta.arch), year:clean(meta.year, 20), place:clean(meta.place), caught:clean(meta.caught, 200), w:img.w, h:img.h}, (typeof meta.p==='number' && meta.p>=-3 && meta.p<=3) ? {p:meta.p} : {}));
    DC.save(); DC.findsRegister(); DC.M = DC.model(DC.store.events, DC.lib);
    return e;
  });
};
// Today's unfinished session is playing this find: it can't be deleted until the session closes.
DC.findInPlay = function(fid){
  var S = DC.S; return !!(S && S.mode==='daily' && !S.closed && S.plan && S.plan.read && S.plan.read.pid==='f_'+fid);
};
DC.deleteFind = function(fid){
  if(DC.findInPlay(fid)) return Promise.resolve();
  DC.log('find-del', {fid:fid}); DC.save();
  delete DC.findImgs[fid]; delete DC.findPhotos[fid]; DC.findPhotosSave();
  DC.findsRegister(); DC.M = DC.model(DC.store.events, DC.lib);
  return DC.idbDel(fid).catch(function(){});
};
// Restore photos from a "with photos" backup. Resolves to the number restored.
DC.findsRestore = function(finds){
  return DC.findsRestoreOwn(finds).then(function(n){return DC.drawRestore ? DC.drawRestore(finds).then(function(k){return n+k}) : n});
};
DC.findsRestoreOwn = function(finds){
  var fids = Object.keys(finds||{}).filter(function(fid){return /^[a-z0-9]{4,24}$/.test(fid) && typeof finds[fid]==='string' && /^data:image\//.test(finds[fid])});
  if(!fids.length) return Promise.resolve(0);
  var n = 0;
  return fids.reduce(function(pr, fid){
    return pr.then(function(){return DC.idbPut(fid, finds[fid]).then(function(){DC.findImgs[fid] = finds[fid]; DC.findPhotos[fid] = 1; n++})});
  }, Promise.resolve()).then(function(){
    DC.findsOK = true; DC.findPhotosSave(); DC.findsRegister(); DC.findSwapImages(); return n;
  }, function(){ DC.findPhotosSave(); DC.findsRegister(); return n; });
};
// finds:{fid: dataURL} for the live finds, re-encoded at 1024 px, q0.7, and the drawings' photos.
DC.findsExport = function(){
  return DC.findsExportOwn().then(function(out){return DC.drawExport ? DC.drawExport(out) : out});
};
DC.findsExportOwn = function(){
  var out = {};
  if(DC.findsOK===false) return Promise.resolve(out);
  return DC.idbAll().then(function(all){
    return DC.findList().reduce(function(pr, e){
      var u = all[e.fid]; if(typeof u!=='string') return pr;
      return pr.then(function(){return DC.downscale(u, 1024, 0.7).then(function(r){out[e.fid] = r.url}, function(){out[e.fid] = u})});
    }, Promise.resolve());
  }).then(function(){return out}, function(){return out});
};

// ------------------------------------------------------------------ the find's reveal (no Place it, no Claude take)
DC.renderFindReveal = function(S, vid, p){
  var c = S.cur, bits = [p.arch, p.yearText, p.place].filter(function(x){return x && String(x).trim()});
  var blindP = c.still!=null ? c.still : c.blind;
  var fw = c.feelNone ? '' : DC.feelWords({feels:c.feels, text:c.feelText});
  var blocks = [];
  if(p.caught) blocks.push({label:'When you saved it · '+DC.fmtDay(p.saved), text:p.caught, mine:true});
  var then = p.savedP!=null ? '<p class="placeline">When you saved it: '+DC.fmtPulse(p.savedP)+' · blind today: '+DC.fmtPulse(blindP)+'</p>' : '';
  if(S.plan.twist==='essence' && c.ess) blocks.push({label:'Your six', text:c.ess, mine:true});
  var notes = blocks.map(function(b){return '<li class="mine"><span class="label">'+esc(b.label)+'</span>'+esc(b.text)+'</li>'}).join('');
  return '<div class="split">'+DC.ui.gallery(DC.ui.galViews(p, vid), {key:'read', blind:false, h:'tall'})+'<div class="sheet">'+
    '<p class="label">One of your finds · saved '+esc(DC.fmtDay(p.saved))+'</p>'+
    '<h1 class="display">'+esc(p.name || 'Your find')+'</h1>'+
    (bits.length ? '<p class="label who">'+bits.map(esc).join(' · ')+'</p>' : '')+
    then+(c.text?'<p class="prose" style="margin:0 0 8px">Today you said: “'+esc(c.text)+'”</p>':'')+
    (notes?'<ul class="notes prose">'+notes+'</ul>':'<p class="small mute">You didn’t write a note when you saved it.</p>')+
    '<div class="hr"></div><p class="label">Final rating · required</p><p class="q" style="font-size:18px">Now that you know, how do you feel?</p>'+DC.ui.pulse('pulse', c.re, blindP)+
    '<p class="small mute">Your earlier rating was ('+DC.fmtPulse(blindP)+')'+(fw?', feeling <span class="you">'+esc(fw)+'</span>':'')+'. Your finds stay out of your taste profile; they are for you to compare.</p>'+
    '<p class="q" style="font-size:18px;margin-top:14px">Still a keeper?</p>'+DC.ui.chips('fkeep', DC.FIND_KEEP, c.keep||null, {sm:true})+
    DC.ui.finalActions(c,blindP)+'</div></div>';
};

// ------------------------------------------------------------------ Study: "Your finds"
DC.findsHtml = function(st){
  var m = DC.M, list = DC.findList(), today = DC.dayNum(DC.gameDay());
  var head = '<div class="sig finds"><p class="label">Your finds</p>';
  if(DC.findsOK===false){
    return head+'<p class="small">Photos can’t be kept in this copy of the game (a single file opened from Files has nowhere to store them). Use the Home Screen app to save finds.</p>'+
      (list.length?'<p class="small mute">'+list.length+' find'+(list.length===1?'':'s')+' saved elsewhere.</p>':'')+'</div>';
  }
  var waiting = list.filter(function(e){var r = m.finds['f_'+e.fid]; return !(r && r.revealed)});
  var back = list.filter(function(e){var r = m.finds['f_'+e.fid]; return r && r.revealed});
  var form = '';
  if(st.addFind){
    var ff = st.ff || {};
    form = '<div class="findform">'+
      (st.findImg ? '<div class="findprev"><img src="'+esc(st.findImg.url)+'" alt="The photo you chose"></div>' : '')+
      '<input type="file" id="findfile" accept="image/*" class="sr" aria-hidden="true" tabindex="-1">'+
      '<button class="btn ghost" data-act="findpick">'+(st.findImg?'Choose another photo':'Choose a photo')+'</button>'+
      (st.findErr?'<p class="small" style="color:var(--warn)">'+esc(st.findErr)+'</p>':'')+
      '<label class="small">Blind return<select class="field" data-in="ff-project"><option value="no">Find · 21 days</option><option value="yes"'+(ff.project==='yes'?' selected':'')+'>My own project · 90 days</option></select></label>'+
      '<input class="field" data-in="ff-caught" enterkeyhint="next" autocomplete="off" placeholder="What caught you? (one line)" value="'+esc(ff.caught||'')+'">'+
      '<div class="findgrid">'+
        '<input class="field" data-in="ff-name" autocomplete="off" placeholder="Name (optional)" value="'+esc(ff.name||'')+'">'+
        '<input class="field" data-in="ff-arch" autocomplete="off" placeholder="Architect (optional)" value="'+esc(ff.arch||'')+'">'+
        '<input class="field" data-in="ff-year" autocomplete="off" inputmode="numeric" placeholder="Year (optional)" value="'+esc(ff.year||'')+'">'+
        '<input class="field" data-in="ff-place" autocomplete="off" placeholder="Place (optional)" value="'+esc(ff.place||'')+'">'+
      '</div>'+
      '<p class="small" style="margin:12px 0 6px">Where are you on it right now? <span class="mute">(optional, so you can compare later)</span></p>'+DC.ui.pulse('ffpulse', ff.p)+
      '<p class="small mute">It comes back blind in about three weeks, as a day’s read: no name, just the photo.</p>'+
      '<div class="row end" style="position:static;box-shadow:none"><button class="link" data-act="findcancel">Cancel</button><button class="btn" data-act="findsave"'+(st.findImg&&!st.findBusy?'':' disabled')+'>'+(st.findBusy?'Saving…':'Save find')+'</button></div></div>';
  }
  var del = function(e){
    if(DC.findInPlay(e.fid)) return '<span class="small mute">today’s read</span>';
    return st.confirmDel===e.fid
      ? '<button class="link" data-act="finddelno">Keep</button><button class="btn ghost" data-act="finddelyes" data-v="'+esc(e.fid)+'">Delete it</button>'
      : '<button class="link" data-act="finddel" data-v="'+esc(e.fid)+'" aria-label="Delete this find">Delete</button>';
  };
  // Waiting finds show no photo and no name: they are meant to come back blind.
  var wait = waiting.length ? '<ul class="journal small findwait">'+waiting.map(function(e){
    var due = DC.addDays(e.day, e.project?90:DC.FIND_DUE), left = DC.dayNum(due) - today;
    return '<li><span>Saved '+esc(DC.fmtDay(e.day))+' · '+(left>0?'back from about '+esc(DC.fmtDay(due)):'due now')+(DC.findPhotos[e.fid]?'':' · photo not on this device')+'</span><span class="row">'+del(e)+'</span></li>'}).join('')+'</ul>' : '';
  var cards = back.length ? '<div class="cards" style="margin-top:12px">'+back.map(function(e){
    var pid = 'f_'+e.fid;
    return '<button class="card" data-act="findopen" data-v="'+esc(e.fid)+'">'+DC.ui.img(pid,{lazy:true})+'<div class="nm">'+esc(e.name||'Untitled find')+'</div><div class="small mute">saved '+esc(DC.fmtDay(e.day))+'</div></button>'}).join('')+'</div>' : '';
  return head+
    '<p class="small mute">Bring your own: a photo of something that caught you. It comes back blind, so you can see whether it still does.</p>'+
    (form || '<div class="row" style="margin-top:6px"><button class="btn ghost" data-act="findadd">Add a find</button></div>')+
    (waiting.length?'<p class="small" style="margin:12px 0 0">'+waiting.length+' waiting to come back</p>'+wait:'')+
    cards+'</div>';
};
DC.renderFind = function(app, st){
  var pid = 'f_'+st.find, p = DC.lib.byId[pid], r = DC.M.finds[pid] || {};
  if(!p){ st.find = null; return DC.renderStudy(app); }
  var bits = [p.arch, p.yearText, p.place].filter(function(x){return x && String(x).trim()});
  var line = function(l, t){return t ? '<li><span class="label">'+esc(l)+'</span>'+t+'</li>' : ''};
  var keep = DC.ev('findkeep').filter(function(e){return e.fid===st.find}).pop();
  var why = r.why, pulses = [p.savedP!=null&&'when you saved it '+DC.fmtPulse(p.savedP), r.blind&&'first sight '+DC.fmtPulse(r.blind.p), r.still&&'after the quiet look '+DC.fmtPulse(r.still.p), r.reveal&&'once you knew '+DC.fmtPulse(r.reveal.p)].filter(Boolean);
  app.innerHTML = '<div class="pad"><button class="link" data-act="findback">← Study</button>'+
    '<h1 class="display">'+esc(p.name||'Untitled find')+'</h1>'+(bits.length?'<p class="label who">'+bits.map(esc).join(' · ')+'</p>':'')+
    DC.ui.gallery([pid], {key:'study', blind:false, h:'study', noopen:true})+
    '<ul class="notes prose">'+line('When you saved it · '+DC.fmtDay(p.saved), p.caught?esc(p.caught):'')+
      line('When it came back', pulses.length?esc(pulses.join(' · ')):'')+
      line('Still a keeper?', keep&&keep.verdict?esc((DC.FIND_KEEP.filter(function(x){return x[0]===keep.verdict})[0]||[0,keep.verdict])[1]):'')+
      line('You felt', r.feel?'<span class="you">'+esc(DC.feelWords(r.feel))+'</span>':'')+
      line('You said', why?esc((why.lenses||[]).map(function(l){return DC.LENSES[l]}).join(', '))+(why.text?' — “'+esc(why.text)+'”':''):'')+'</ul>'+
    '<div class="sig"><p class="small mute">Your finds stay out of the taste profile, the pairs and the insights.</p>'+
      (DC.findInPlay(st.find)?'<p class="small mute">It’s today’s read; you can delete it once today is done.</p>':st.confirmDel===st.find?'<div class="row"><button class="link" data-act="finddelno">Keep</button><button class="btn ghost" data-act="finddelyes" data-v="'+esc(st.find)+'">Delete it</button></div>'
        :'<button class="link" data-act="finddel" data-v="'+esc(st.find)+'">Delete this find</button>')+'</div></div>';
  DC.ui.galInit(app);
  if(why && why.pins) DC.ui.pinsDraw(app, why.pins);
};
DC.act.findadd = function(){var st=DC.T.study; st.addFind=true; st.ff={}; st.findImg=null; st.findErr=null; DC.render()};
DC.act.findcancel = function(){var st=DC.T.study; st.addFind=false; st.findImg=null; st.ff={}; DC.render()};
DC.act.ffpulse = function(v){var st=DC.T.study; st.ff=st.ff||{}; st.ff.p = st.ff.p===+v ? null : +v; DC.render()};
// "Still a keeper?" on a find's reveal (from PR 1): logged with the reveal Pulse as a findkeep event.
DC.FIND_KEEP = [['keep','still a keeper'],['changed','for other reasons now'],['faded','it’s faded']];
DC.act.fkeep = function(v){var c=DC.S.cur; c.keep = c.keep===v ? null : v; DC.render()};
DC.act.findpick = function(){var f=document.getElementById('findfile'); if(f) f.click()};
DC.findFileChosen = function(file){
  var st = DC.T.study; if(!file) return;
  st.findErr = null;
  DC.downscale(file, 1280, 0.8).then(function(r){st.findImg = r; DC.render()}, function(e){st.findErr = e.message||String(e); DC.render()});
};
DC.act.findsave = function(){
  var st = DC.T.study; if(!st.findImg || st.findBusy) return;
  st.findBusy = true; DC.render();
  var own=st.ff && st.ff.project==='yes';
  DC.addFind(st.ff||{}, st.findImg).then(function(){
    st.findBusy = false; st.addFind = false; st.findImg = null; st.ff = {}; DC.toast(own?'Saved for a blind review in about 90 days.':'Saved. It comes back blind in about three weeks.'); DC.render();
  }, function(e){ st.findBusy = false; st.findErr = 'Couldn’t save the photo: '+(e&&e.message||e); DC.render(); });
};
DC.act.finddel = function(v){DC.T.study.confirmDel = v; DC.render()};
DC.act.finddelno = function(){DC.T.study.confirmDel = null; DC.render()};
DC.act.finddelyes = function(v){
  var st = DC.T.study; st.confirmDel = null;
  DC.deleteFind(v).then(function(){ if(st.find===v) st.find = null; DC.toast('Find deleted.'); DC.render(); });
};
DC.act.findopen = function(v){DC.T.study.find = v; DC.render(); window.scrollTo(0,0)};
DC.act.findback = function(){DC.T.study.find = null; DC.render(); window.scrollTo(0,0)};
