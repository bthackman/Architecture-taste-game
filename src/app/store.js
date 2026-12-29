// store.js: append-only event log in localStorage `dailycrit.v4`, the session in its own
// small key, export (share sheet -> download -> clipboard), merge-import (v4 export,
// raw v4 store, or a raw v2 dump), and automatic migration from `dailycrit.v2`.
DC.KEY = 'dailycrit.v4';
DC.SKEY = 'dailycrit.v4.session';
DC.V2KEY = 'dailycrit.v2';

DC.storageOK = (function(){
  try{var k='__dc_test';localStorage.setItem(k,'1');var ok=localStorage.getItem(k)==='1';localStorage.removeItem(k);return ok}catch(e){return false}
})();

DC.emptyStore = function(){
  return {v:4, device:DC.randId(4), created:DC.now().toISOString(),
    settings:{theme:'auto', quiet:15}, meta:{}, events:[]};
};

DC.store = null;
DC.saveError = null;
DC.onSaveError = function(){};

DC.load = function(){
  var s=null;
  try{s=JSON.parse(localStorage.getItem(DC.KEY)||'null')}catch(e){s=null}
  if(!s||s.v!==4){
    s=DC.emptyStore();
    // Migrate from v2 in the same origin, once. v2 is never deleted.
    try{
      var v2=JSON.parse(localStorage.getItem(DC.V2KEY)||'null');
      if(v2&&(v2.ratings||v2.pairs)){var ev=DC.fromV2(v2);s.events=ev;s.meta.migratedFrom=DC.V2KEY;s.meta.migratedAt=DC.now().toISOString()}
    }catch(e){}
  }
  s.settings=Object.assign({theme:'auto',quiet:15},s.settings||{});
  s.meta=s.meta||{};
  s.events=(Array.isArray(s.events)?s.events:[]).map(DC.cleanEvent).filter(Boolean);
  DC.store=s;
  DC.reindex();
  return s;
};

DC.save = function(){
  if(!DC.store)return false;
  try{
    localStorage.setItem(DC.KEY, JSON.stringify(DC.store));
    DC.saveError=null;return true;
  }catch(e){
    DC.saveError=e;DC.onSaveError(e);return false;
  }
};

// Append an event. Persisted at the next DC.save() (called at step boundaries).
DC.log = function(k, payload, day){
  var e=Object.assign({id:DC.randId(10), t:DC.now().toISOString(), day:day||DC.gameDay(), k:k}, payload||{});
  DC.store.events.push(e);
  DC.indexEvent(e);
  return e;
};

// In-memory indexes over the log, rebuilt on load/import.
DC.ix = null;
DC.reindex = function(){
  DC.ix={byId:Object.create(null), byKind:Object.create(null)};   // no prototype: ids and kinds can come from an imported file
  DC.store.events.sort(function(a,b){return a.t<b.t?-1:a.t>b.t?1:0});
  DC.store.events.forEach(DC.indexEvent);
};
DC.indexEvent = function(e){
  DC.ix.byId[e.id]=e;
  (DC.ix.byKind[e.k]=DC.ix.byKind[e.k]||[]).push(e);
};
DC.ev = function(k){return (DC.ix&&DC.ix.byKind[k])||[]};

// --- session (small key, written at step boundaries)
DC.loadSession = function(){try{return JSON.parse(localStorage.getItem(DC.SKEY)||'null')}catch(e){return null}};
DC.saveSession = function(S){try{localStorage.setItem(DC.SKEY, JSON.stringify(S));return true}catch(e){DC.saveError=e;DC.onSaveError(e);return false}};
DC.clearSession = function(){try{localStorage.removeItem(DC.SKEY)}catch(e){}};

// --- persistence request
DC.persist = function(){
  try{if(navigator.storage&&navigator.storage.persist)return navigator.storage.persist().then(function(ok){DC.store.meta.persisted=!!ok;return ok})}catch(e){}
  return Promise.resolve(false);
};
DC.standalone = function(){
  try{return !!(navigator.standalone||(window.matchMedia&&window.matchMedia('(display-mode: standalone)').matches))}catch(e){return false}
};

// --- export
DC.exportObj = function(){
  var st={v:4, device:DC.store.device, created:DC.store.created, settings:DC.store.settings, meta:DC.store.meta, events:DC.store.events};
  return {format:'dailycrit-export', v:4, exported:DC.now().toISOString(), device:DC.store.device, store:st};
};
DC.exportText = function(){return JSON.stringify(DC.exportObj())};
// "Back up with photos": the same export plus finds:{fid: dataURL} (re-encoded at 1024 px, q0.7),
// plus the drawings' photos under their own "draw:" keys.
DC.exportFullText = function(){
  return (DC.findsExport ? DC.findsExport() : Promise.resolve({})).then(function(f){
    var o = DC.exportObj(); if(f && Object.keys(f).length) o.finds = f; return JSON.stringify(o);
  });
};
// Returns a promise resolving to 'shared' | 'downloaded' | 'copied' | 'shown'.
DC.exportData = function(withPhotos){
  if(withPhotos) return DC.exportFullText().then(function(t){return DC.exportSend(t, true)});
  return DC.exportSend(DC.exportText(), false);
};
DC.exportSend = function(txt, withPhotos){
  var name='dailycrit-'+DC.gameDay()+(withPhotos?'-photos':'')+'.json';
  var mark=function(how){DC.store.meta.lastExport=DC.now().toISOString();DC.store.meta.lastExportN=DC.store.events.length;DC.save();return how};
  var tryDownload=function(){
    try{
      var blob=new Blob([txt],{type:'application/json'});
      if(DC.standalone())throw new Error('standalone: avoid blob viewer');
      var a=document.createElement('a');a.href=URL.createObjectURL(blob);a.download=name;a.rel='noopener';
      document.body.appendChild(a);a.click();setTimeout(function(){URL.revokeObjectURL(a.href);a.remove()},2000);
      return Promise.resolve(mark('downloaded'));
    }catch(e){return tryCopy()}
  };
  var tryCopy=function(){
    if(navigator.clipboard&&navigator.clipboard.writeText)
      return navigator.clipboard.writeText(txt).then(function(){return mark('copied')},function(){return 'shown'});
    return Promise.resolve('shown');
  };
  try{
    var file=new File([txt],name,{type:'application/json'});
    if(navigator.canShare&&navigator.canShare({files:[file]}))
      return navigator.share({files:[file],title:'Daily crit backup'}).then(function(){return mark('shared')},function(err){
        if(err&&err.name==='AbortError')return 'cancelled';return tryDownload()});
  }catch(e){}
  return tryDownload();
};

// --- import: merge by event id. Accepts a v4 export, a raw v4 store, or a raw v2 dump.
DC.parseImport = function(text){
  var o=JSON.parse(text);
  if(o&&o.format==='dailycrit-export'&&o.store&&Array.isArray(o.store.events))return {events:o.store.events, from:o.device||o.store.device||'?', kind:o.finds?'v4 export with photos':'v4 export',
    finds:(o.finds&&typeof o.finds==='object'&&!Array.isArray(o.finds))?o.finds:null};
  if(o&&o.v===4&&Array.isArray(o.events))return {events:o.events, from:o.device||'?', kind:'v4 store'};
  if(o&&(o.ratings||o.pairs||o.days))return {events:DC.fromV2(o), from:'v2', kind:'v2 dump'};
  if(o&&o.store&&(o.store.ratings||o.store.pairs))return {events:DC.fromV2(o.store), from:'v2', kind:'v2 dump'};
  throw new Error('This file is not a Daily crit backup.');
};
// Validate (and where possible repair) one imported event. Returns the event, or null if unusable.
// Every event needs a string id and kind, a parseable time and a YYYY-MM-DD game day (derived from
// the time when missing); kinds the app computes with need their key fields.
DC.DAY_RE = /^\d{4}-\d\d-\d\d$/;
DC.cleanEvent = function(e){
  if(!e||typeof e!=='object'||Array.isArray(e)) return null;
  if(typeof e.id!=='string'||!e.id||typeof e.k!=='string'||!e.k) return null;
  if(typeof e.t!=='string'||isNaN(Date.parse(e.t))) return null;
  if(typeof e.day!=='string'||!DC.DAY_RE.test(e.day)){
    var d=DC.gameDay(new Date(e.t)); if(!DC.DAY_RE.test(d)) return null;
    e=Object.assign({},e,{day:d});
  }
  if(e.sid!=null && typeof e.sid!=='string') return null;
  var str=function(x){return x==null||typeof x==='string'};
  var arr=function(x){return x==null||Array.isArray(x)};
  switch(e.k){
    case 'tasteStudy':
      if(!Array.isArray(e.ratings)||!e.ratings.length||e.ratings.length>30||
        e.ratings.some(function(x){return !x||typeof x.view!=='string'||!Number.isInteger(x.p)||Math.abs(x.p)>3})||
        !Array.isArray(e.notes)||e.notes.length!==3||e.notes.some(function(x){return typeof x!=='string'})||
        !Array.isArray(e.pairs)||e.pairs.length>3||e.pairs.some(function(p){
          return !p||typeof p.a!=='string'||typeof p.b!=='string'||!Array.isArray(p.answers)||p.answers.length!==3||
            p.answers.some(function(v){return ['A','B','–'].indexOf(v)<0});
        }))return null;
      break;
    case 'pulse': if(typeof e.p!=='number'||!isFinite(e.p)||e.p<-3||e.p>3||!str(e.ctx)||!str(e.view)) return null; break;
    case 'why': if(!arr(e.lenses)||!arr(e.terms)||!arr(e.textTerms)||!str(e.text)) return null;
      // evidence pins: keep only well-formed ones ({lens, vid, x, y} with x, y in 0..1 and a known lens)
      if(e.pins!=null){
        var pins = (Array.isArray(e.pins)?e.pins:[]).filter(function(q){return q&&typeof q==='object'&&(q.lens==='Detail'||Object.prototype.hasOwnProperty.call(DC.LENSES,q.lens))&&typeof q.vid==='string'&&q.vid&&
          typeof q.x==='number'&&typeof q.y==='number'&&q.x>=0&&q.x<=1&&q.y>=0&&q.y<=1});
        if(pins.length!==(Array.isArray(e.pins)?e.pins.length:-1)) e=Object.assign({},e,{pins:pins});
      }
      break;
    case 'critique':
      if(typeof e.encounter!=='string'||typeof e.pid!=='string'||typeof e.ref!=='string'||
         !str(e.view)||!str(e.whyId)||!['supports','challenges','mixed','open'].includes(e.verdict)||
         !Array.isArray(e.turns)||e.turns.length>4||e.turns.some(function(t){
           return !t||typeof t.q!=='string'||typeof t.a!=='string';
         }))return null;
      break;
    case 'principle':
      if(typeof e.pid!=='string'||typeof e.application!=='string'||!str(e.previous)||!str(e.whyId)||!str(e.view)||
         !str(e.observation)||!str(e.mechanism)||!str(e.limit)||!str(e.test))return null;
      break;
    case 'studio': if(typeof e.exercise!=='string'||typeof e.text!=='string')return null;break;
    case 'revision': if(typeof e.whyId!=='string'||typeof e.question!=='string'||typeof e.text!=='string')return null; break;
    case 'find': if(typeof e.fid!=='string'||!/^[a-z0-9]{4,24}$/.test(e.fid)||!str(e.name)||!str(e.arch)||!str(e.place)||!str(e.year)||!str(e.caught)) return null; break;
    case 'wall': e=DC.cleanWall(e); if(!e) return null; break;
    case 'find-del': if(typeof e.fid!=='string'||!e.fid) return null; break;
    case 'drawing': case 'drawing-back': case 'drawing-del': case 'check': case 'checkmark': case 'checkstop': case 'decision':
      if(!DC.cleanDrawing(e)) return null; break;
    case 'move': if(typeof e.pid!=='string') return null; if(e.skipped) break; if(typeof e.v!=='number'||!isFinite(e.v)||typeof e.actual!=='number'||!str(e.choice)) return null; break;
    case 'edit': if(typeof e.pid!=='string') return null; if(e.skipped) break; if((e.built!=='a'&&e.built!=='b')||(e.pick!=null&&typeof e.pick!=='number')||!str(e.changed)) return null; break;
    case 'day': if(e.phases!=null&&(typeof e.phases!=='object'||Array.isArray(e.phases)||Object.keys(e.phases).some(function(k){return typeof e.phases[k]!=='number'||!isFinite(e.phases[k])})))
        e=Object.assign({},e,{phases:null}); break;
    case 'exposure':
    case 'pair': if(!str(e.a)||!str(e.b)||(e.pick!=null&&typeof e.pick!=='number')) return null; break;
    case 'place': if((e.errYears!=null&&typeof e.errYears!=='number')||(e.decade!=null&&typeof e.decade!=='number')) return null; break;
    case 'look': if(!arr(e.items)) return null; break;
    case 'feel': if(!arr(e.feels)||(e.feels||[]).some(function(f){return typeof f!=='string'})||!str(e.ctx)||!str(e.view)||!str(e.pid)) return null; break;
  }
  if(e.text!=null&&typeof e.text!=='string') return null;
  return e;
};
// The weekly drawing, its return, the six-week check and the log of real decisions (drawing.js).
DC.DRAW_ID = /^[a-z0-9]{4,24}$/;
DC.DRAW_KEY = /^draw:[a-z0-9]{4,24}:[a-z0-9]{1,8}$/;   // photo keys in the IndexedDB image store
DC.cleanDrawing = function(e){
  var S=function(x){return typeof x==='string'}, id=function(x){return S(x)&&DC.DRAW_ID.test(x)}, opt=function(x){return x==null||S(x)};
  var one=function(x,list){return list.indexOf(x)>=0};
  var brief=function(b){return !!b&&typeof b==='object'&&['id','title','site','need','constraint','size','draw'].every(function(k){return S(b[k])})};
  var photos=function(a){return Array.isArray(a)&&a.length<=3&&a.every(function(k){return S(k)&&DC.DRAW_KEY.test(k)})};
  switch(e.k){
    case 'drawing': var d=e.decision;
      return id(e.did)&&!!d&&typeof d==='object'&&S(d.text)&&S(d.from)&&opt(d.pid)&&opt(d.ref)&&brief(e.brief)&&photos(e.photos)&&one(e.strongest,[1,2,3])&&S(e.cost)&&(e.prev==null||id(e.prev));
    case 'drawing-back': return id(e.did)&&S(e.works)&&S(e.cost)&&S(e.redraw);
    case 'drawing-del': return id(e.did);
    case 'check': return id(e.cid)&&id(e.did)&&one(e.side,['before','after'])&&
      (e.piece==='critique'?S(e.pid)&&S(e.view)&&S(e.text):e.piece==='sketch'&&brief(e.brief)&&photos(e.photos)&&opt(e.text));
    case 'checkmark': return id(e.cid)&&['critique','sketch'].every(function(p){return one(e[p],['before','after','same'])&&opt(e[p+'Why'])});
    case 'checkstop': return id(e.cid);
    case 'decision': return S(e.text)&&!!e.text.trim()&&opt(e.ref)&&opt(e.pid);
  }
  return false;
};
DC.mergeEvents = function(events){
  var added=0,dup=0,bad=0;
  (Array.isArray(events)?events:[]).forEach(function(e){
    e=DC.cleanEvent(e);
    if(!e){bad++;return}
    if(DC.ix.byId[e.id]){dup++;return}
    DC.store.events.push(e);DC.ix.byId[e.id]=e;added++;
  });
  if(added){DC.reindex()}
  DC.store.meta.lastImport=DC.now().toISOString();
  DC.save();
  return {added:added, dup:dup, bad:bad};
};
// Photos in a "with photos" backup are restored asynchronously: m.photos is a promise of the count.
DC.importText = function(text){
  var r=DC.parseImport(text);var m=DC.mergeEvents(r.events);m.from=r.from;m.kind=r.kind;
  if(DC.findsRegister) DC.findsRegister();
  m.photos = (r.finds && DC.findsRestore) ? DC.findsRestore(r.finds) : null;
  return m;
};

// --- v2 -> v4 events. Ids are content hashes, so importing the same dump twice adds nothing.
DC.OLD_LENS = {principles:'order',hierarchy:'order',emotion:'atmos',technical:'tectonics',material:'tectonics',context:'site'};
DC.fromV2 = function(v2){
  var out=[],noon=function(day){return (day||'2026-01-01')+'T12:00:00.000Z'};
  var mk=function(k,day,payload,key){var e=Object.assign({id:'v2'+DC.hash(k+'|'+key),t:noon(day),day:day||'2026-01-01',k:k,src:'v2'},payload);out.push(e)};
  var lens=function(a){var s={};(a||[]).forEach(function(l){s[DC.OLD_LENS[l]||l]=1});return Object.keys(s)};
  var scale=function(r){return Math.max(-3,Math.min(3,(r-3)*1.5))}; // v2 ratings were 1..5
  Object.keys(v2.ratings||{}).forEach(function(id){
    var v=v2.ratings[id],day=v.date;
    if(typeof v.r==='number')mk('pulse',day,{view:id,p:scale(v.r),ctx:'blind'},id+'|b');
    mk('why',day,{view:id,lenses:lens(v.lenses),text:v.text||''},id+'|w');
    if(typeof v.r2==='number')mk('pulse',day,{view:id,p:scale(v.r2),ctx:'reveal'},id+'|r');
    mk('reveal',day,{pid:id,view:id},id+'|rv');
    if(v.ans)mk('study',day,{mode:'ask',pid:id,answer:v.ans},id+'|a');
    (v.revisits||[]).forEach(function(r,i){
      mk('pulse',r.date,{view:id,p:scale(r.r),ctx:'revisit'},id+'|rv'+i);
      mk('revisit',r.date,{view:id,interval:14,change:null,text:r.text||''},id+'|rt'+i);
    });
  });
  Object.keys(v2.notes||{}).forEach(function(id){if(v2.notes[id])mk('correct',null,{pid:id,text:v2.notes[id]},id+'|n')});
  (v2.pairs||[]).forEach(function(p,i){mk('pair',p.date,{a:p.win,b:p.lose,win:p.win,margin:null,pick:null,q:'hour',lens:DC.OLD_LENS[p.lens]||p.lens||null,text:p.text||'',cls:'contrast',w:0.75},'p'+i+'|'+p.win+'|'+p.lose)});
  Object.keys(v2.place||{}).forEach(function(id){var o=v2.place[id];Object.keys(o).forEach(function(ax){mk('axis',null,{pid:id,axis:+ax,v:o[ax]},id+'|ax'+ax)})});
  Object.keys(v2.deep||{}).forEach(function(id){var d=v2.deep[id];mk('study',d.date,{mode:'deep',pid:id,ladder:d.ladder},id+'|deep')});
  Object.keys(v2.tech||{}).forEach(function(id){var d=v2.tech[id];mk('study',d.date,{mode:'drawing',pid:id,answer:d.guess},id+'|tech')});
  (v2.defend||[]).forEach(function(d,i){mk('steal',d.date,{view:d.id,over:d.over,text:d.text},'d'+i+'|'+d.id)});
  Object.keys(v2.days||{}).forEach(function(day){if(v2.days[day])mk('day',day,{complete:true,secs:null},day)});
  return out;
};

DC.resetAll = function(){
  try{localStorage.removeItem(DC.KEY);localStorage.removeItem(DC.SKEY)}catch(e){}
  DC.store=DC.emptyStore();DC.store.meta.resetAt=DC.now().toISOString();DC.reindex();DC.save();
};
