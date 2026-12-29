// main.js: boot, tab routing, event delegation, keyboard shortcuts, theme, service worker.
DC.TABS = [['today','Today'],['study','Study'],['taste','Taste'],['notebook','Notebook']];

DC.render = function(){
  var app = document.getElementById('app');
  var nav = DC.TABS.map(function(t){return '<button data-tab="'+t[0]+'"'+(DC.tab===t[0]?' aria-current="page"':'')+'>'+t[1]+'</button>'}).join('');
  document.getElementById('tabs').innerHTML = nav;
  document.getElementById('toptabs').innerHTML = nav;
  var d = DC.gameDay();
  document.getElementById('dateline').textContent = DC.DOW[DC.weekday(d)]+' '+DC.fmtDay(d);
  DC.ui.notice();
  if(DC.tab!=='today'){ app.removeAttribute('data-painted'); DC.phaseTick(); }
  try{
    if(DC.tab==='today'){DC.renderToday(app); DC.checkOffline()}
    else if(DC.tab==='study') DC.renderStudy(app);
    else if(DC.tab==='taste') DC.renderTaste(app);
    else if(DC.tab==='notebook') DC.renderNotebook(app);
    else if(DC.tab==='settings') DC.renderSettings(app);
  }catch(e){
    // Never leave a blank screen: say what happened and keep the way to a backup open.
    app.removeAttribute('data-painted');
    app.innerHTML = '<div class="pad"><p class="label">Something went wrong</p><p>This screen couldn’t be drawn. Your answers are still saved.</p>'+
      '<p class="small mute err">'+DC.esc(String(e&&e.message||e))+'</p><div class="row"><button class="btn ghost" data-act="export">Export a backup</button><button class="btn ghost" data-tab="today">Back to today</button></div></div>';
    try{console.error(e)}catch(x){}
  }
};

DC.ensureSession = function(){
  var day = DC.gameDay(), saved = DC.loadSession();
  var valid = function(S){
    if(!S || S.v!==4 || S.day!==day) return false;
    if(S.mode==='sort') return S.items.every(function(it){return DC.lib.view[it.view]});
    var p = S.plan; if(!p) return false;
    return [p.read&&p.read.view, p.flash&&p.flash.view, p.thennow&&p.thennow.view, p.pair&&p.pair.a, p.pair&&p.pair.b]
      .every(function(v){return !v || DC.lib.view[v]});
  };
  if(valid(saved)){DC.S = saved; return}
  // A daily session begun on an earlier game day (e.g. started at 03:50, or left halfway and opened
  // the next morning) is resumed, not dropped: its blind Pulse is already logged, and dropping it
  // would leave a building seen blind but never revealed.
  if(DC.resumable(saved)){DC.S = saved; return}
  DC.S = DC.newSession(day);
  var done = DC.ev('day').filter(function(e){return e.day===day&&e.complete})[0];
  if(done){
    DC.S.i = DC.S.steps.length-1; DC.S.closed = true;
    DC.S.insight = {id:done.insight, text:done.insightText||'Today’s session is done.', refs:[]};
    DC.S.tomorrow = DC.tomorrowLine(day, DC.store.events, DC.lib);
  }
  DC.saveSession(DC.S);
};

DC.resumable = function(S){
  if(!S || S.v!==4 || S.mode!=='daily' || S.closed || !(S.i>0) || S.day===DC.gameDay()) return false;
  if(!S.steps || S.i>=S.steps.length) return false;
  if(!(S.ids && S.ids.some(function(id){return DC.ix.byId[id]}))) return false; // nothing logged yet: start fresh
  var p = S.plan; if(!p || !p.read || !DC.lib.byId[p.read.pid]) return false;
  return [p.read.view, p.flash&&p.flash.view, p.thennow&&p.thennow.view, p.pair&&p.pair.a, p.pair&&p.pair.b]
    .every(function(v){return !v || DC.lib.view[v]});
};

DC.applyTheme = function(){
  var t = DC.store.settings.theme, root = document.documentElement;
  if(t==='light'||t==='dark') root.setAttribute('data-theme', t); else root.removeAttribute('data-theme');
  var dark = t==='dark' || (t!=='light' && window.matchMedia && matchMedia('(prefers-color-scheme: dark)').matches);
  var meta = document.querySelector('meta[name=theme-color]'); if(meta) meta.setAttribute('content', dark?'#121211':'#F6F4EF');
};

DC.toast = function(msg){
  var t = document.getElementById('toast');
  if(!t){t=document.createElement('div');t.id='toast';t.setAttribute('role','status');t.style.cssText='position:fixed;left:50%;bottom:calc(var(--tabh) + 16px + env(safe-area-inset-bottom,0px));transform:translateX(-50%);background:var(--ink);color:var(--bg);padding:10px 16px;font-size:14px;z-index:60;border-radius:2px;max-width:90vw';document.body.appendChild(t)}
  t.textContent = msg; t.style.display='block'; clearTimeout(DC.tmp.toast); DC.tmp.toast = setTimeout(function(){t.style.display='none'}, 2600);
};

// --- input fields write into the session or tab state without re-rendering
DC.onInput = function(el){
  var k = el.getAttribute('data-in'), v = el.value, S = DC.S;
  if(k.indexOf('principle-')===0 && DC.T.notebook.draft){
    DC.T.notebook.draft[k.slice(10)]=v;return;
  }
  if(k==='critAnswer'||k==='critIdea'||k==='critTest')return DC.dialogueInput(el);
  if(k.indexOf('dw-')===0)return DC.drawInput(el);
  if(k==='tsNote')return DC.tasteInput(el);
  var sessionFields = {counter:1,studio:1,revision:1,text:1, dq:1, subtext:1, ess:1, tntext:1, flag:1};
  if(sessionFields[k] && S){
    S.cur[k] = v;
    clearTimeout(DC.tmp.ss); DC.tmp.ss = setTimeout(function(){DC.saveSession(DC.S)}, 400);
    var nx = document.getElementById('next');
    if(k==='text' && nx) nx.disabled = !DC.hasWhy(S.cur);
    if(k==='revision' && nx)nx.disabled=!v.trim();
    if(k==='ess'){var n=DC.words(v), wc=document.getElementById('wc'); if(wc){wc.textContent=n+' of 6';wc.style.color=n>6?'var(--warn)':'var(--mute)'} if(nx) nx.disabled = n===0}
  }
  if(k==='feeltext' && S){
    S.cur.feelText = v; if(v.trim()) S.cur.feelNone = false;
    clearTimeout(DC.tmp.ss); DC.tmp.ss = setTimeout(function(){DC.saveSession(DC.S)}, 400);
    var fx = document.getElementById('next'); if(fx) fx.disabled = !((S.cur.feels||[]).length || v.trim());
  }
  if(k==='sfeeltext'){DC.T.study.feelText = v; var sb=document.querySelector('[data-act=sfeelsave]'); if(sb) sb.disabled = !((DC.T.study.feels||[]).length || v.trim())}
  var m = /^tq(\d+)$/.exec(k); if(m){DC.T.study.ans = DC.T.study.ans||{}; DC.T.study.ans[m[1]] = v}
  if(k==='stmt') DC.T.taste.text = v;
  var fm = /^ff-(\w+)$/.exec(k); if(fm){DC.T.study.ff = DC.T.study.ff||{}; DC.T.study.ff[fm[1]] = v}
};

DC.bind = function(){
  document.addEventListener('click', function(ev){
    var t = ev.target.closest ? ev.target.closest('[data-tab],[data-act]') : null;
    if(!t) return;
    if(t.hasAttribute('data-tab')){
      var tab = t.getAttribute('data-tab');
      if(tab==='today' && DC.tab==='today' && DC.S && DC.S.mode==='sort' && DC.S.phase==='done'){DC.act.sortdone();return}
      DC.tab = tab; if(tab==='study') DC.T.study = {};
      if(tab==='today') DC.rollover();
      DC.render(); window.scrollTo(0,0); return;
    }
    var a = t.getAttribute('data-act'), f = DC.act[a];
    if(f && !t.disabled){ev.preventDefault(); f(t.getAttribute('data-v'), t, ev)}
  });
  document.addEventListener('input', function(ev){
    if(!ev.target.hasAttribute) return;
    if(ev.target.hasAttribute('data-in')) DC.onInput(ev.target);
    else if(ev.target.hasAttribute('data-range')) DC.onRange(ev.target);
  });
  document.addEventListener('keydown', function(ev){
    var tag = (ev.target.tagName||'').toLowerCase();
    var V = DC.tmp.viewer;
    if(V){
      if(ev.key==='Escape'){ev.preventDefault();DC.ui.viewerClose()}
      else if(ev.key==='ArrowRight'||ev.key==='ArrowLeft'){ev.preventDefault();V.step(ev.key==='ArrowRight'?1:-1)}
      return;
    }
    if(tag==='button' && ev.key==='Enter')return;
    if((ev.key==='Enter'||ev.key===' ') && ev.target.getAttribute && ev.target.getAttribute('data-act')==='galopen'){ev.preventDefault();ev.target.click();return}
    if(ev.key==='Enter' && tag==='input' && ev.target.hasAttribute('data-in')){ev.target.blur();return}
    if(tag==='input'||tag==='textarea'||tag==='select'||ev.metaKey||ev.ctrlKey||ev.altKey) return;
    var q = function(s){return document.querySelector(s)};
    if(q('.quiet') && (ev.key===' '||ev.key==='Escape'||ev.key==='Enter')){ev.preventDefault();DC.act.quietskip();return}
    var five = q('.five'), pulse = q('.pulse');
    if(five){
      var map = {'1':-2,'2':-1,'3':0,'4':1,'5':2,'a':-1,'b':1,'t':0};
      if(map[ev.key]!=null){var b=five.querySelector('[data-v="'+map[ev.key]+'"]');if(b){b.click();return}}
    } else if(pulse && /^[1-7]$/.test(ev.key)){
      var bt = pulse.querySelectorAll('button')[+ev.key-1]; if(bt){bt.click();return}
    }
    if(ev.key==='ArrowRight'||ev.key==='ArrowLeft'){var g=q('#app .gal');if(g){ev.preventDefault();DC.ui.galStep(g, ev.key==='ArrowRight'?1:-1);return}}
    if(ev.key==='k'){var kc=q('[data-act=known]');if(kc){kc.click();return}}
    if(ev.key==='Enter'){var nx=document.getElementById('next');if(nx&&!nx.disabled){ev.preventDefault();nx.click()}}
  });
  // Filter twist: press and hold shows the original(s). The short delay lets a swipe through the
  // gallery (which cancels the pointer) go by without flashing the originals.
  var holdOn = function(h){Array.prototype.forEach.call(h.querySelectorAll('img'), function(im){
      if(im.hasAttribute('data-style')) return;
      im.setAttribute('data-style', im.getAttribute('style')||''); im.setAttribute('data-cls', im.className); im.removeAttribute('style'); im.className=''})};
  var holdOff = function(){clearTimeout(DC.tmp.holdT); Array.prototype.forEach.call(document.querySelectorAll('[data-hold] img[data-style]'), function(im){
      im.setAttribute('style', im.getAttribute('data-style')); im.className=im.getAttribute('data-cls'); im.removeAttribute('data-style')})};
  document.addEventListener('pointerdown', function(ev){var h=ev.target.closest&&ev.target.closest('[data-hold]');if(!h)return;
    clearTimeout(DC.tmp.holdT); DC.tmp.holdT = setTimeout(function(){holdOn(h)}, 180)});
  ['pointerup','pointercancel','pointerleave'].forEach(function(n){document.addEventListener(n, holdOff, true)});
  // Gallery swipes (scroll events don't bubble, so listen in the capture phase).
  document.addEventListener('scroll', DC.ui.galScroll, true);
  window.addEventListener('resize', function(){clearTimeout(DC.tmp.rz); DC.tmp.rz = setTimeout(function(){DC.ui.galInit(document.getElementById('app'))}, 150)});
  document.addEventListener('contextmenu', function(ev){if(ev.target.closest&&ev.target.closest('.stage,.quiet,.pair,.gal,.viewer'))ev.preventDefault()});
  document.addEventListener('visibilitychange', function(){
    DC.phaseTick();   // pause (or resume) the step timer
    if(document.hidden){ if(DC.S && DC.S.mode==='daily') DC.saveSession(DC.S); return; }
    if(DC.rollover()) DC.render();
  });
  window.addEventListener('pagehide', function(){DC.phaseTick(); if(DC.S && DC.S.mode==='daily') DC.saveSession(DC.S)});
  if(window.matchMedia) try{matchMedia('(prefers-color-scheme: dark)').addEventListener('change', DC.applyTheme)}catch(e){}
};
// A new game day (04:00) replaces a finished or unstarted session.
DC.rollover = function(){
  if(!DC.S || DC.S.day===DC.gameDay()) return false;
  if(DC.S.mode==='daily' && DC.S.i>0 && !DC.S.closed) return false; // let him finish yesterday's session
  DC.ensureSession(); return true;
};

DC.boot = function(){
  DC.load();
  DC.indexLibrary(LIB, IMG, DC.gameDay().slice(0,7));
  DC.elevIndex(typeof ELEV!=='undefined' ? ELEV : null);
  // Finds are registered from their events before the model, the plan and the session.
  DC.findPhotosLoad();
  DC.findsRegister();
  DC.M = DC.model(DC.store.events, DC.lib);
  DC.applyTheme();
  DC.onSaveError = function(){DC.ui.notice()};
  if(!DC.storageOK || !DC.store.events.length) {} else DC.save();
  DC.ensureSession();
  if(DC.S){ DC.S.pk = null; DC.S.pt = null; }  // time while the page was closed doesn't count
  DC.bind();
  DC.render();
  DC.persist();
  DC.findsLoad();
  if(!BUILD.phone && 'serviceWorker' in navigator && /^https?:/.test(location.protocol)){
    try{navigator.serviceWorker.register('./sw.js').catch(function(){})}catch(e){}
  }
};
if(typeof document!=='undefined' && typeof LIB!=='undefined') DC.boot();
