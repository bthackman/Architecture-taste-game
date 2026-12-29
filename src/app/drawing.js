// drawing.js: the weekly drawing (one decision, one small brief, three answers on paper), its blind
// return four weeks later, the six-week check, and the log of real decisions the game changed.
//   events: drawing, drawing-back, drawing-del, check, checkmark, checkstop, decision (validated in store.js);
//   drafts: store.meta.drawDraft / checkDraft / backDraft, so a half-done drawing survives a reload;
//   photos: the finds' IndexedDB store under "draw:<did>:<n>" keys. Nothing here leaves the device
//   except by "Back up with photos" or the pair he saves himself.
// None of it reaches the taste model, the pairs, the insights or exposure: model.js ignores these kinds.
DC.BRIEFS = (typeof BRIEFS!=='undefined' && BRIEFS && BRIEFS.items) || [];
DC.DRAW_DUE = 28;      // days before a drawing comes back
DC.CHECK_DAYS = 42;    // six weeks
DC.STUDY_URL = 'https://bthackman.github.io/Architecture-taste-game/study.html';
(function(){
var meta = function(){return DC.store.meta};
var btn = function(act, label, v, cls){return '<button type="button" class="'+(cls||'btn')+'" data-act="'+act+'" data-v="'+esc(v==null?'':v)+'">'+esc(label)+'</button>'};
var redraw = function(){DC.render(); window.scrollTo(0,0)};
var area = function(key, label, val, ph, rows){
  return '<label>'+esc(label)+'<textarea class="field" maxlength="6000" data-in="dw-'+key+'"'+(rows?' style="min-height:'+rows+'px"':'')+(ph?' placeholder="'+esc(ph)+'"':'')+'>'+esc(val||'')+'</textarea></label>';
};
var goto = function(v){DC.tab='study'; DC.T.study={draw:v||'home'}; redraw()};
var name = function(pid){var p=DC.lib.byId[pid]; return p && DC.M.revealed[pid] ? p.name : ''};
var trim = function(s){return String(s||'').trim()};

// ------------------------------------------------------------------ what has been drawn
DC.drawings = function(){
  var gone = {}, seen = {};
  DC.ev('drawing-del').forEach(function(e){gone[e.did]=1});
  return DC.ev('drawing').filter(function(e){if(gone[e.did]||seen[e.did])return false; seen[e.did]=1; return true});
};
DC.drawBack = function(did){return DC.ev('drawing-back').filter(function(e){return e.did===did}).pop()};
DC.drawDueDay = function(e){return DC.addDays(e.day, DC.DRAW_DUE)};
DC.drawsDue = function(day){return DC.drawings().filter(function(e){return !DC.drawBack(e.did) && DC.drawDueDay(e)<=day})};
var find = function(did){return DC.drawings().filter(function(e){return e.did===did})[0]};

// ------------------------------------------------------------------ the week, and one gentle line
DC.weekStart = function(day){return DC.addDays(day, -((DC.weekday(day)+6)%7))};   // Monday
// On the close card: something that is ready, else, from the third session of a week with no drawing,
// the invitation. "Not this week" silences it until Monday.
DC.drawNudge = function(day){
  var wk = DC.weekStart(day), m = meta(), inWeek = function(e){return e.day>=wk && e.day<=day};
  if(m.drawSkip===wk) return null;
  var due = DC.drawsDue(day);
  if(due.length) return {type:'back', did:due[0].did};
  var c = DC.checkState(day);
  if(c.phase==='after' && !c.p.after.critique && !c.p.after.sketch) return {type:'check'};
  var drew = DC.drawings().filter(inWeek).length || DC.ev('check').some(function(e){return e.piece==='sketch' && inWeek(e)});
  if(drew) return null;
  var played = {}; DC.ev('day').forEach(function(e){if(e.complete && inWeek(e)) played[e.day]=1});
  return Object.keys(played).length>=3 ? {type:m.drawDraft?'draft':'draw'} : null;
};
DC.drawNudgeHtml = function(day){
  var n = DC.drawNudge(day); if(!n) return '';
  var t = {back:['A drawing from four weeks ago is ready for a fresh look.','See it','back:'+n.did], check:['Six weeks are up. The second half of your check is ready.','Open it','check'],
    draft:['Your drawing is where you left it.','Pick it up','new'], draw:['Half an hour free this week? Draw your own answer to something you met.','Set it up','home']}[n.type];
  return '<div class="dw-nudge"><span>'+t[0]+'</span>'+btn('drawopen', t[1], t[2], 'link')+btn('drawskip', 'Not this week', DC.weekStart(day), 'link')+'</div>';
};
DC.act.drawskip = function(v){meta().drawSkip=v; DC.save(); DC.render()};
DC.act.drawopen = function(v){
  if(v==='new' && !meta().drawDraft){newDraft(); DC.save()}
  goto(v);
};

// ------------------------------------------------------------------ one decision
var LENS_WORDS = {
  light:/light|sun|shad|glare|glow|window|skylight|lantern|dark|glass|glaz/i, tectonics:/timber|wood|brick|concrete|steel|stone|joint|clad|column|beam|material|truss|vault|copper|panel/i,
  site:/site|street|sidewalk|wind|snow|hill|slope|land|ground|courtyard|neighbour|water|approach|winter|plaza/i, space:/stair|ramp|threshold|sequence|room|hall|atrium|void|corridor|height|section|low|compress/i,
  order:/grid|axis|symmet|repeat|rhythm|bay|proportion|align|module|plan/i, use:/seat|bench|people|door|entr|visitor|reader|kitchen|wheelchair|public|gather/i,
  atmos:/quiet|calm|warm|mood|still|sound|silence|memory|ritual/i, form:/roof|curve|mass|canopy|silhouette|tower|shape|cantilever|volume|wall/i};
DC.lensesIn = function(text){return Object.keys(LENS_WORDS).filter(function(l){return LENS_WORDS[l].test(text||'')})};
// Every decision on offer, best first: his own words and pins from the last seven days, then his
// principles, then a move and a consequence from each building. With nothing met this week, the
// latest buildings stand in. Decisions already drawn go to the back.
DC.drawDecisions = function(day){
  var met = {}, order = [], used = {}, from = DC.addDays(day, -6);
  DC.drawings().forEach(function(e){used[e.decision.from+'|'+e.decision.text]=1});
  DC.ev('reveal').forEach(function(e){var p=DC.lib.byId[e.pid]; if(p && !DC.isFind(e.pid) && DC.M.revealed[e.pid]) met[e.pid]=e.day});
  order = Object.keys(met).sort(function(a,b){return met[a]<met[b]?1:met[a]>met[b]?-1:0});
  var week = order.filter(function(p){return met[p]>=from}), pool = week.length ? week : order.slice(0,3);
  var own = [], moves = [], cons = [], ideas;
  pool.forEach(function(pid){
    var p = DC.lib.byId[pid];
    var whys = DC.ev('why').filter(function(e){return (e.pid||DC.lib.pidOf[e.view])===pid && (trim(e.text)||(e.pins||[]).length)}), w = whys[whys.length-1];
    if(w){
      var pins = (w.pins||[]).map(function(q){return q.lens}).filter(function(l){return DC.LENSES[l]});
      var said = trim(w.text) || (pins.length ? DC.andList(pins.map(function(l){return DC.LENSES[l]})) : 'The detail you pinned');
      own.push({from:trim(w.text)?'why':'pin', text:said, pid:pid, ref:w.id, lenses:(w.lenses||[]).concat(pins, DC.lensesIn(w.text))});
    }
    (DC.subMoves(p)||[]).forEach(function(t,i){(moves[i]=moves[i]||[]).push({from:'move', text:t, pid:pid, lenses:DC.lensesIn(t)})});
    DC.consequences(p).forEach(function(x){cons.push({from:'consequence', text:x.text, pid:pid, lenses:DC.lensesIn(x.text)})});
  });
  ideas = DC.activePrinciples().slice().reverse().filter(function(e){return trim(e.application)}).map(function(e){
    var w = DC.ix.byId[e.whyId];
    return {from:'principle', text:e.application, pid:name(e.pid)?e.pid:'', ref:e.id, lenses:((w&&w.lenses)||[]).concat(DC.lensesIn(e.application))};
  });
  var all = own.concat(ideas); moves.forEach(function(row){all = all.concat(row); if(cons.length) all.push(cons.shift())}); all = all.concat(cons);
  var fresh = function(c){return !used[c.from+'|'+c.text]};
  return all.filter(fresh).concat(all.filter(function(c){return !fresh(c)}));
};
var FROM = {why:'You wrote about', pin:'You pinned on', move:'A move at', consequence:'What followed at'};
var ASK = {why:'Which decision in the building caused that? Bring that decision to the brief.', pin:'Which decision made you stop there? Bring that decision to the brief.',
  principle:'Put it to work in the brief, or find out where it fails.', move:'What job does it do there? Give the brief something that does the same job.',
  consequence:'Which decision led to this? Bring it to the brief, or design against it.', own:''};
function decisionLabel(d){
  if(d.from==='principle') return 'One of your principles';
  if(d.from==='own') return 'Your own words';
  return (FROM[d.from]||'From')+' '+(name(d.pid)||'a building you met');
}
// The photo for a decision: the one he pinned, else the one that shows the move, else the opening photo.
DC.decisionView = function(d, pins){
  var p = DC.lib.byId[d.pid], mv = d.from==='move' && (DC.subMoveData(p)||[]).filter(function(x){return x.text===d.text})[0];
  var vid = pins && pins.length ? pins[0].vid : mv && mv.vid;
  return vid && DC.lib.pidOf[vid]===d.pid ? vid : p.hero.vid;
};
function decisionHtml(d, ask){
  var said = d.from==='why', pic = '', w = d.ref && DC.ix.byId[d.ref];
  if(d.pid && name(d.pid)){
    var pins = (w && w.k==='why' && w.pins) || [], vid = DC.decisionView(d, pins);
    pic = '<span class="dw-pic">'+DC.ui.img(vid,{})+pins.filter(function(q){return q.vid===vid}).map(function(q){return '<span class="pin" style="left:'+(q.x*100)+'%;top:'+(q.y*100)+'%"><i></i></span>'}).join('')+'</span>';
  }
  return '<div class="dw-src"><p class="label">'+esc(decisionLabel(d))+'</p><p class="dw-quote">'+(said?'“':'')+esc(d.text)+(said?'”':'')+'</p>'+pic+(ask&&ASK[d.from]?'<p class="small">'+esc(ASK[d.from])+'</p>':'')+'</div>';
}

// ------------------------------------------------------------------ one brief
// Unused briefs first (then the longest unused), and among those the ones sharing most lenses.
DC.matchBriefs = function(lenses, seed, o){
  o = o || {}; var last = {}, n = 0;
  DC.store.events.forEach(function(e){if((e.k==='drawing'||e.k==='check') && e.brief) last[e.brief.id]=++n});
  var items = DC.BRIEFS.filter(function(b){return (o.level==null||b.level===o.level) && b.id!==o.not});
  var hit = function(b){return b.lenses.reduce(function(s,l,i){return s+(lenses.indexOf(l)>=0?3-i*0.5:0)},0)};
  return DC.shuffle(items, DC.rng('brief'+seed)).sort(function(a,b){return (last[a.id]||0)-(last[b.id]||0) || hit(b)-hit(a)});
};
var snap = function(b){var o={}; ['id','title','site','need','constraint','size','draw'].forEach(function(k){o[k]=b[k]}); return o};
function briefHtml(b, short){
  var rows = [['site','Site'],['need','What it needs'],['constraint','The constraint'],['size','Size'],['draw','Draw']];
  return '<section class="dw-brief"><p class="label">The brief</p><h2>'+esc(b.title)+'</h2>'+
    (short?'<details class="more"><summary>Read the brief again</summary>':'')+'<dl>'+rows.map(function(r){return '<dt>'+r[1]+'</dt><dd>'+esc(b[r[0]])+'</dd>'}).join('')+'</dl>'+(short?'</details>':'')+'</section>';
}

// ------------------------------------------------------------------ photos
var IMGS = {};   // key -> data URL, once read
DC.drawForget = function(){IMGS = {}};
var SAFE = /^data:image\/(jpeg|png|webp);base64,[A-Za-z0-9+\/=]+$/;
function photosOf(keys, cls){
  return keys.length ? '<div class="dw-photos'+(cls?' '+cls:'')+'">'+keys.map(function(k,i){return '<figure class="dw-photo" data-dkey="'+esc(k)+'"><img alt="Your sheet'+(keys.length>1?', photo '+(i+1):'')+'"></figure>'}).join('')+'</div>' : '';
}
function readPhoto(k){
  if(IMGS[k]) return Promise.resolve(IMGS[k]);
  if(DC.findsOK===false) return Promise.resolve(null);
  return DC.idbGet(k).then(function(u){if(typeof u==='string' && SAFE.test(u)) IMGS[k]=u; return IMGS[k]||null}, function(){return null});
}
function fill(root){
  Array.prototype.forEach.call(root.querySelectorAll('[data-dkey]'), function(f){
    var k = f.getAttribute('data-dkey'), im = f.querySelector('img');
    var put = function(u){
      if(u){im.src=u; return}
      f.className = 'dw-photo none'; f.innerHTML = '<p class="small">This photo isn’t on this device. Use the paper sheet, or restore a backup with photos.</p>';
    };
    if(IMGS[k]) put(IMGS[k]); else readPhoto(k).then(put);
  });
}
var drop = function(keys){(keys||[]).forEach(function(k){delete IMGS[k]; DC.idbDel(k).catch(function(){})})};
var owner = function(){return DC.T.study.draw==='check' ? meta().checkDraft : meta().drawDraft};
function photoForm(d){
  if(DC.findsOK===false) return '<p class="small">Photos can’t be kept in this copy of the game. Carry on without one and keep the sheet where you’ll find it.</p>';
  var st = DC.T.study;
  return (d.photos.length?'<div class="dw-photos sm">'+d.photos.map(function(k,i){return '<figure class="dw-photo" data-dkey="'+esc(k)+'"><img alt="Photo '+(i+1)+' of your sheet"><button type="button" class="chip sm" data-act="dwunphoto" data-v="'+esc(k)+'">Remove</button></figure>'}).join('')+'</div>':'')+
    '<input type="file" id="dwfile" accept="image/*" multiple class="sr" aria-hidden="true" tabindex="-1">'+
    (d.photos.length<3?'<button type="button" class="btn ghost" data-act="dwpick"'+(st.busy?' disabled':'')+'>'+(st.busy?'Reading the photo…':d.photos.length?'Add another photo':'Add a photo of the sheet')+'</button>':'')+
    (st.err?'<p class="small" role="status" style="color:var(--warn)">'+esc(st.err)+'</p>':'')+
    '<p class="small mute">Optional, up to three. Photos stay on this device and in your own backups.</p>';
}
DC.act.dwpick = function(){var f=document.getElementById('dwfile'); if(f) f.click()};
DC.act.dwunphoto = function(k){var d=owner(); if(!d)return; d.photos=d.photos.filter(function(x){return x!==k}); drop([k]); DC.save(); DC.render()};
DC.drawFiles = function(files){
  var d = owner(), st = DC.T.study; if(!d || !files || !files.length || st.busy) return Promise.resolve();
  var list = Array.prototype.slice.call(files, 0, 3-d.photos.length), extra = files.length>list.length; st.err = null; st.busy = true; DC.render();
  return list.reduce(function(pr, file){
    return pr.then(function(){return DC.downscale(file, 1600, 0.8)}).then(function(r){
      var k = 'draw:'+d.did+':'+DC.randId(6);
      return DC.idbPut(k, r.url).then(function(){
        DC.findsOK = true;
        if(meta().drawDraft!==d && meta().checkDraft!==d){drop([k]); return}
        IMGS[k]=r.url; d.photos.push(k); DC.save();
      }, function(){st.err = 'The photo couldn’t be kept here. Carry on without it and keep the sheet.'});
    }, function(e){st.err = e.message||String(e)});
  }, Promise.resolve()).then(function(){st.busy=false; if(extra && !st.err) st.err='Three photos at most, so the rest were left out.'; if(DC.tab==='study') DC.render()});
};
// Backups: every photo a saved drawing or check still points to.
DC.drawPhotoKeys = function(){
  var out = [], stop = {}; DC.ev('checkstop').forEach(function(e){stop[e.cid]=1});
  DC.drawings().forEach(function(e){out=out.concat(e.photos)});
  DC.ev('check').forEach(function(e){if(!stop[e.cid]) out=out.concat(e.photos||[])});
  return out;
};
DC.drawExport = function(out){
  return DC.drawPhotoKeys().reduce(function(pr, k){
    return pr.then(function(){return readPhoto(k)}).then(function(u){
      if(u) return DC.downscale(u, 1400, 0.7).then(function(r){out[k]=r.url.length<u.length?r.url:u}, function(){out[k]=u});
    });
  }, Promise.resolve()).then(function(){return out}, function(){return out});
};
DC.drawRestore = function(files){
  var live = DC.drawPhotoKeys();   // a photo whose drawing was deleted here stays deleted
  var keys = Object.keys(files||{}).filter(function(k){return live.indexOf(k)>=0 && DC.DRAW_KEY.test(k) && typeof files[k]==='string' && SAFE.test(files[k])}), n = 0;
  return keys.reduce(function(pr, k){
    return pr.then(function(){return DC.idbGet(k)}).then(function(had){
      if(had) return;   // the copy already here is the larger one
      return DC.idbPut(k, files[k]).then(function(){IMGS[k]=files[k]; DC.findsOK=true; n++});
    });
  }, Promise.resolve()).then(function(){return n}, function(){return n});
};

// ------------------------------------------------------------------ setting up and saving a drawing
function newDraft(prev){
  var id = DC.randId(10), d = {did:id, step:'set', photos:[], strongest:null, cost:'', di:0, bi:0};
  if(prev){ d.prev=prev.did; d.decision=prev.decision; d.brief=prev.brief; }
  else {
    var c = DC.drawDecisions(DC.gameDay())[0];
    d.decision = c ? take(c) : {from:'own', text:'', pid:'', ref:''};
    pickBrief(d, c?c.lenses:[]);
  }
  meta().drawDraft = d; return d;
}
var take = function(c){return {from:c.from, text:c.text, pid:c.pid||'', ref:c.ref||''}};
function pickBrief(d, lenses){d.lenses=lenses; var m=DC.matchBriefs(lenses, d.did); d.brief = m.length ? snap(m[d.bi%m.length]) : null}
DC.act.dwdecision = function(){
  var d=meta().drawDraft, all=DC.drawDecisions(DC.gameDay()); if(!d||!all.length)return;
  if(d.decision.from==='own') d.own=d.decision.text;   // kept, so Write my own brings it back
  d.di = d.decision.from==='own' ? 0 : (d.di+1)%all.length; d.decision=take(all[d.di]);
  if(!d.briefSet) pickBrief(d, all[d.di].lenses);
  DC.save(); DC.render();
};
DC.act.dwown = function(){var d=meta().drawDraft; d.decision={from:'own', text:d.own||'', pid:'', ref:''}; DC.save(); DC.render(); var t=document.querySelector('[data-in=dw-own]'); if(t)t.focus()};
DC.act.dwbrief = function(){var d=meta().drawDraft; if(!d)return; d.bi++; d.briefSet=true; pickBrief(d, d.lenses||[]); DC.save(); DC.render()};
DC.act.dwstep = function(v){
  var d=meta().drawDraft; if(!d)return;
  if(v!=='set' && !trim(d.decision.text)) return DC.toast('Write the decision you want to try.');
  d.step=v; DC.save(); redraw();
};
DC.act.dwbest = function(v){meta().drawDraft.strongest=+v; DC.save(); DC.render()};
DC.act.dwdiscard = function(){DC.T.study.sure=true; DC.render()};
DC.act.dwdiscardno = function(){DC.T.study.sure=false; DC.render()};
DC.act.dwdiscardyes = function(){var d=meta().drawDraft; if(d) drop(d.photos); delete meta().drawDraft; DC.save(); goto('home')};
DC.act.dwsave = function(){
  var d=meta().drawDraft; if(!d || DC.T.study.busy) return;
  if(!d.strongest) return DC.toast('Mark the strongest: 1, 2 or 3.');
  if(!trim(d.cost)) return DC.toast('Write one line on what it costs.');
  var p={did:d.did, decision:Object.assign({}, d.decision, {text:trim(d.decision.text)}), brief:d.brief, photos:d.photos, strongest:d.strongest, cost:trim(d.cost)}; if(d.prev) p.prev=d.prev;
  var n=DC.store.events.length; DC.log('drawing', p); delete meta().drawDraft;
  if(!DC.save()){DC.store.events.splice(n); DC.reindex(); meta().drawDraft=d; return}
  DC.T.study={draw:'home', saved:true}; redraw();
};
function newHtml(d, st){
  var s = d.step, quit = '<div class="noprint">'+(st.sure?'<p class="small">Discard this drawing and its photos?</p><div class="row">'+btn('dwdiscardno','Keep it','','btn ghost')+btn('dwdiscardyes','Discard','','btn ghost')+'</div>':btn('dwdiscard','Discard this drawing','','link'))+'</div>';
  if(!d.brief) return '<p>No briefs in this build.</p>'+quit;
  if(s==='set') return '<h1 class="display">'+(d.prev?'Draw it again':'One decision, one brief')+'</h1>'+
    (d.prev?'<p class="mute">Same decision, same brief, three new answers.</p>':'')+
    (d.decision.from==='own'&&!d.prev?'<div class="dw-src">'+area('own','A decision you want to try', d.decision.text, 'Keep the entrance low and let the room open up after it.')+'</div>':decisionHtml(d.decision, true))+
    (d.prev?'':'<div class="row">'+(DC.drawDecisions(DC.gameDay()).length>(d.decision.from==='own'?0:1)?btn('dwdecision',d.decision.from==='own'?'Offer me one':'A different decision','','btn ghost'):'')+(d.decision.from==='own'?'':btn('dwown','Write my own','','link'))+'</div>')+
    '<div style="height:14px"></div>'+briefHtml(d.brief)+
    '<div class="row">'+(d.prev?'':btn('dwbrief','A different brief','','btn ghost'))+'</div>'+
    '<div class="row" style="margin-top:20px">'+btn('dwstep','Start drawing','draw')+'<span class="small mute">30 to 45 minutes, on paper. You can stop anytime.</span></div>'+quit;
  if(s==='draw') return '<h1 class="display">Three answers, no judging yet</h1>'+
    '<ol class="dw-steps"><li>Number them 1, 2 and 3 on the sheet.</li><li>Make them differ in idea, not in detail: another section, another way in, another person first.</li><li>Finish all three before you decide which is good.</li></ol>'+
    decisionHtml(d.decision)+briefHtml(d.brief)+
    '<div class="row" style="margin-top:20px">'+btn('dwstep','I have three','mark')+btn('dwstep','Back','set','link')+'</div><p class="small mute">Put the phone away. This page will be here when you come back.</p>'+quit;
  return '<h1 class="display">Now judge</h1>'+briefHtml(d.brief, true)+
    '<h2 class="sec" style="margin-top:20px">Photograph the sheet</h2>'+photoForm(d)+
    '<h2 class="sec" style="margin-top:20px">Which is strongest?</h2><div class="dw-num" role="group" aria-label="The strongest">'+[1,2,3].map(function(n){return '<button type="button" class="chip'+(d.strongest===n?' on':'')+'" data-act="dwbest" data-v="'+n+'" aria-pressed="'+(d.strongest===n)+'">'+n+'</button>'}).join('')+'</div>'+
    area('cost','What does it cost? One line: money, space, light, upkeep, or something you gave up.', d.cost)+
    '<div class="row">'+btn('dwsave','Put it away')+btn('dwstep','Back','draw','link')+'</div><p class="small mute">It comes back in about four weeks without your notes, so you can see it fresh.</p>'+quit;
}

// ------------------------------------------------------------------ it comes back
var BACK = [['works','What still works?'],['cost','What does it cost?'],['redraw','What would you redraw?']];
function backDraft(did){var m=meta(); if(!m.backDraft||m.backDraft.did!==did) m.backDraft={did:did, works:'', cost:'', redraw:''}; return m.backDraft}
function backHtml(e){
  var b = backDraft(e.did);
  return '<h1 class="display">A drawing of yours is back</h1>'+
    (e.photos.length?photosOf(e.photos):'<div class="dw-src"><p>This one stayed on paper. Find the sheet from '+esc(DC.fmtDay(e.day))+' and put it in front of you first.</p></div>')+
    briefHtml(e.brief, true)+BACK.map(function(q){return area('b-'+q[0], q[1], b[q[0]])}).join('')+
    '<div class="row">'+btn('dwcompare','Compare with the day you drew it',e.did)+btn('drawopen','Later','home','link')+'</div>';
}
DC.act.dwcompare = function(did){
  var b=backDraft(did), e=find(did); if(!e) return;
  if(DC.drawBack(did)) return goto('see:'+did);
  if(!BACK.some(function(q){return trim(b[q[0]])})) return DC.toast('Answer at least one of the three first.');
  var n=DC.store.events.length; DC.log('drawing-back', {did:did, works:trim(b.works), cost:trim(b.cost), redraw:trim(b.redraw)}); delete meta().backDraft;
  if(!DC.save()){DC.store.events.splice(n); DC.reindex(); meta().backDraft=b; return}
  goto('see:'+did);
};
function latestPrinciple(id){
  var e = DC.ix.byId[id], seen = {}, nx; if(!e||e.k!=='principle') return null;
  while(!seen[e.id] && (nx=DC.ev('principle').filter(function(x){return x.previous===e.id}).pop())){seen[e.id]=1; e=nx}
  return e;
}
function seeHtml(e, st){
  var b = DC.drawBack(e.did), dec = e.decision, pr = dec.from==='principle' && latestPrinciple(dec.ref);
  var made = DC.ev('principle').filter(function(x){return x.drawing===e.did}).pop();
  var line = function(l,t){return t?'<p class="label">'+l+'</p><p class="prose">'+esc(t)+'</p>':''};
  var form = st.pr ? '<div class="dw-src">'+area('p-application', pr?'Your principle, as you’d put it now':'The principle, in a sentence', st.pr.application)+area('p-limit','When might it fail?', st.pr.limit)+area('p-test','What would you draw or test next?', st.pr.test)+
      '<div class="row">'+btn('dwprinsave','Save to Principles',e.did)+btn('dwprin','Cancel','','link')+'</div></div>'
    : made ? '<p class="small">Saved in Notebook → Principles: “'+esc((latestPrinciple(made.id)||made).application)+'”</p>'
    : '<div class="row">'+btn('dwprin', pr?'Revise the principle':'Turn it into a principle', e.did, 'btn ghost')+'</div>';
  var again = DC.drawings().filter(function(x){return x.prev===e.did})[0], was = e.prev && find(e.prev);
  return '<h1 class="display">Then and now</h1>'+(e.photos.length?photosOf(e.photos):'<p class="mute">Kept on paper, '+esc(DC.fmtDay(e.day))+'.</p>')+
    '<div class="dw-two"><section><h2 class="sec">'+esc(DC.fmtDay(e.day))+'</h2>'+line('Strongest','Number '+e.strongest)+line('What it costs', e.cost)+'</section>'+
    '<section><h2 class="sec">'+(b?esc(DC.fmtDay(b.day)):'Now')+'</h2>'+(b?line('Still works', b.works)+line('What it costs', b.cost)+line('To redraw', b.redraw):'')+'</section></div>'+
    '<h2 class="sec">Where it started</h2>'+decisionHtml(dec)+(pr&&pr.application!==dec.text?line('That principle today', pr.application):'')+
    briefHtml(e.brief, true)+'<div style="height:12px"></div>'+form+
    '<div class="row" style="margin-top:12px">'+(again?'<span class="small">You drew this again on '+esc(DC.fmtDay(again.day))+'.</span>':btn('dwredraw','Draw it again',e.did,'btn ghost'))+
      (was&&DC.drawBack(was.did)?btn('drawopen','See the earlier one','see:'+was.did,'link'):'')+'</div>'+delHtml(e, st);
}
var delHtml = function(e, st){return '<div style="margin-top:18px">'+(st.del===e.did?'<p class="small">Delete this drawing, its notes and photos?</p><div class="row">'+btn('dwdel','Keep it','','btn ghost')+btn('dwdelyes','Delete',e.did,'btn ghost')+'</div>':btn('dwdel','Delete this drawing',e.did,'link'))+'</div>'};
DC.act.dwdel = function(v){DC.T.study.del=v||null; DC.render()};
DC.act.dwdelyes = function(did){var e=find(did); if(e){drop(e.photos); DC.log('drawing-del',{did:did}); DC.save()} goto('home')};
DC.act.dwredraw = function(did){
  if(meta().drawDraft){DC.toast('You have a drawing in progress. Finish or discard it first.'); return}
  var e=find(did); if(!e)return; newDraft(e); DC.save(); goto('new');
};
DC.act.dwprin = function(did){
  var st=DC.T.study, e=did&&find(did); if(!e){st.pr=null; DC.render(); return}
  var b=DC.drawBack(did)||{}, pr=e.decision.from==='principle'&&latestPrinciple(e.decision.ref);
  st.pr={application:pr?pr.application:'', limit:(pr&&pr.limit)||b.cost||e.cost, test:b.redraw||''}; DC.render();
};
DC.act.dwprinsave = function(did){
  var st=DC.T.study, e=find(did), f=st.pr; if(!e||!f)return;
  if(!trim(f.application)) return DC.toast('Write the principle in a sentence.');
  var pr=e.decision.from==='principle'&&latestPrinciple(e.decision.ref), w=DC.ix.byId[e.decision.ref];
  var p={pid:(pr&&pr.pid)||e.decision.pid||'', application:trim(f.application), limit:trim(f.limit), test:trim(f.test), observation:pr?pr.observation||'':e.decision.text, mechanism:pr?pr.mechanism||'':'', drawing:did};
  if(pr) {p.previous=pr.id; if(pr.whyId)p.whyId=pr.whyId; if(pr.view)p.view=pr.view} else if(w&&w.k==='why') p.whyId=w.id;
  DC.log('principle', p); if(!DC.save()) return; st.pr=null; DC.toast('Saved to Principles.'); DC.render();
};

// ------------------------------------------------------------------ a real decision changed
// From a principle in the Notebook, or from the drawing page.
var evidence0 = DC.evidenceHtml;
DC.evidenceHtml = function(e){
  var ids = {}, x = e; while(x && !ids[x.id]){ids[x.id]=1; x=x.previous&&DC.ix.byId[x.previous]}
  var n = DC.ev('decision').filter(function(d){return ids[d.ref]}).length;
  return evidence0(e)+(n?'<p class="small">Changed '+n+' real decision'+(n===1?'':'s')+' in your work.</p>':'')+btn('drawopen','It changed a decision at work','decide:'+e.id,'link')+' ';
};
function decideHtml(st, pre){
  if(st.src==null) st.src = pre?'p:'+pre:'';
  var opt=function(v,t){return '<option value="'+esc(v)+'"'+(st.src===v?' selected':'')+'>'+esc(t.length>70?t.slice(0,68)+'…':t)+'</option>'};
  var ps=DC.activePrinciples().slice().reverse(), met=DC.lib.live.filter(function(p){return DC.M.revealed[p.id]}).sort(function(a,b){return a.name<b.name?-1:1});
  return '<h1 class="display">Something changed at work</h1><p class="mute">One line about a real design decision you made differently, and where the idea came from. Leave clients and addresses out.</p>'+
    area('dec','What did you change?', st.dec, 'Moved the entry to the side so the queue is out of the wind.')+
    '<label>Where it came from<select class="field" data-in="dw-src">'+opt('','Not sure')+(ps.length?'<optgroup label="Your principles">'+ps.map(function(e){return opt('p:'+e.id, e.application)}).join('')+'</optgroup>':'')+
      (met.length?'<optgroup label="Buildings you’ve met">'+met.map(function(p){return opt('b:'+p.id, p.name)}).join('')+'</optgroup>':'')+'</select></label>'+
    '<div class="row">'+btn('dwdecide','Save')+'</div>'+decisionList(DC.ev('decision'));
}
var origin = function(e){var p=e.ref&&DC.ix.byId[e.ref]; return p?p.application:name(e.pid)};
var decisionList = function(list){return list.length?'<h2 class="sec" style="margin-top:24px">Changed so far</h2><ul class="journal">'+list.slice().reverse().map(function(e){var o=origin(e); return '<li><p class="label">'+esc(DC.fmtDay(e.day))+'</p><p class="t">'+esc(e.text)+'</p>'+(o?'<p class="small mute">From: '+esc(o)+'</p>':'')+'</li>'}).join('')+'</ul>':''};
DC.act.dwdecide = function(){
  var st=DC.T.study, s=st.src||''; if(!trim(st.dec)) return DC.toast('Write one line first.');
  var id=s.slice(2), e=s[0]==='p'?DC.ix.byId[id]:null;
  DC.log('decision', {text:trim(st.dec), ref:e?e.id:'', pid:s[0]==='b'?id:(e&&e.pid)||''}); if(!DC.save()) return;
  DC.toast('Saved.'); goto('decide');
};

// ------------------------------------------------------------------ the six-week check
DC.checkState = function(day){
  var stop={}, cd=meta().checkDraft, evs, cid; DC.ev('checkstop').forEach(function(e){stop[e.cid]=1});
  evs=DC.ev('check').filter(function(e){return !stop[e.cid]});
  cid=cd ? cd.cid : evs.length ? evs[evs.length-1].cid : null;
  var s={cid:cid, phase:'none', p:{before:{},after:{}}}; if(!cid) return s;
  evs.forEach(function(e){if(e.cid===cid && !s.p[e.side][e.piece]) s.p[e.side][e.piece]=e});
  var a=s.p.before, z=s.p.after; s.mark=DC.ev('checkmark').filter(function(e){return e.cid===cid}).pop();
  if(!(a.critique&&a.sketch)){s.phase='before'; return s}
  s.start=a.critique.day>a.sketch.day?a.critique.day:a.sketch.day; s.due=DC.addDays(s.start, DC.CHECK_DAYS);
  s.phase = s.mark ? 'done' : z.critique&&z.sketch ? 'compare' : day>=s.due||z.critique||z.sketch ? 'after' : 'during';
  s.decisions=DC.ev('decision').filter(function(e){return e.day>=s.start && (!s.mark||e.t<=s.mark.t)});
  s.traced=s.decisions.filter(function(e){return e.ref||e.pid}).length;
  return s;
};
// The plain reading agreed before starting.
DC.checkReading = function(traced, mark){
  var later=['critique','sketch'].reduce(function(n,p){return n+(mark[p]==='after'?1:mark[p]==='before'?-1:0)},0);
  if(traced<=1) return 'draw';
  return traced>=3 && later>0 ? 'keep' : 'adjust';
};
// Which piece is X: fixed for each check, shuffled for each pair.
DC.pairOrder = function(cid, piece){return DC.rng(cid+piece)()<0.5 ? ['before','after'] : ['after','before']};
// A photo of a building he hasn't met or been shown, never its opening photo (that one is kept for the daily look).
DC.checkPhotos = function(seed){
  var used={}, plan=DC.S&&DC.S.plan&&DC.S.plan.read; DC.ev('check').forEach(function(e){if(e.pid)used[e.pid]=1});
  var views=function(p){return p.views.filter(function(v){return !v.hero && (v.type==='exterior'||v.type==='interior') && (v.photoQ||2)>=2})};
  var pool=DC.shuffle(DC.lib.live.filter(function(p){return !used[p.id] && !(plan&&plan.pid===p.id) && views(p).length}), DC.rng('check'+seed));
  var rank=function(p){return DC.M.revealed[p.id]?2:DC.M.seen[p.id]?1:0};
  return pool.sort(function(a,b){return rank(a)-rank(b)}).map(function(p){return {pid:p.id, view:DC.shuffle(views(p), DC.rng(seed+p.id))[0].vid, met:!!DC.M.revealed[p.id]}});
};
function openPiece(side, piece){
  var s=DC.checkState(DC.gameDay()), d={cid:s.phase==='none'||s.phase==='done'?DC.randId(10):s.cid, did:DC.randId(10), side:side, piece:piece, text:'', photos:[], i:0};
  if(piece==='critique'){setPhoto(d); if(!d.view) return DC.toast('No photo is free for this right now.')}
  else {
    var first=side==='after'&&s.p.before.sketch.brief, b0=first&&DC.BRIEFS.filter(function(b){return b.id===first.id})[0];
    var m=DC.matchBriefs(b0?b0.lenses:[], d.did, {level:b0?b0.level:2, not:first&&first.id});
    if(!m.length) return DC.toast('No brief is free for this right now.');
    d.brief=snap(m[0]);
  }
  meta().checkDraft=d; DC.save(); redraw();
}
function setPhoto(d){var c=DC.checkPhotos(d.did), x=c[d.i%Math.max(1,c.length)]; if(x){d.pid=x.pid; d.view=x.view; d.met=x.met}}
DC.act.ckopen = function(v){var a=v.split(':'); openPiece(a[0], a[1])};
DC.act.ckknow = function(){var d=meta().checkDraft; d.i++; setPhoto(d); DC.save(); DC.render()};
DC.act.cksave = function(){
  var d=meta().checkDraft; if(!d||DC.T.study.busy)return;
  if(d.piece==='critique'&&!trim(d.text)) return DC.toast('Write your critique first.');
  var p={cid:d.cid, did:d.did, side:d.side, piece:d.piece, text:trim(d.text)};
  if(d.piece==='critique'){p.pid=d.pid; p.view=d.view} else {p.brief=d.brief; p.photos=d.photos}
  var n=DC.store.events.length; DC.log('check', p); delete meta().checkDraft;
  if(!DC.save()){DC.store.events.splice(n); DC.reindex(); meta().checkDraft=d; return}
  redraw();
};
DC.act.ckstop = function(v){DC.T.study.stop=v==='1'; DC.render()};
DC.act.ckstopyes = function(){
  var s=DC.checkState(DC.gameDay()), d=meta().checkDraft; if(d) drop(d.photos); delete meta().checkDraft;
  if(s.cid && DC.ev('check').some(function(e){return e.cid===s.cid})){
    DC.ev('check').forEach(function(e){if(e.cid===s.cid) drop(e.photos)}); DC.log('checkstop',{cid:s.cid}); }
  DC.save(); goto('check');
};
var stopHtml = function(st){return '<div class="noprint" style="margin-top:22px">'+(st.stop?'<p class="small">Stop this check and delete what it holds?</p><div class="row">'+btn('ckstop','Keep going','0','btn ghost')+btn('ckstopyes','Stop it','','btn ghost')+'</div>':btn('ckstop','Stop this check','1','link'))+'</div>'};
function pieceForm(d){
  if(d.piece==='critique') return '<p class="label">Six-week check · critique</p><h1 class="display">Ten minutes on a building you don’t know</h1>'+
    '<div class="dw-photos"><figure class="dw-photo">'+DC.ui.img(d.view,{blind:true})+'</figure></div>'+
    (d.met?'<p class="small">You’ve met every building here by now, so this is one you know in another photo.</p>':btn('ckknow','I know this one, show me another','','link'))+
    area('ck','What is it doing, which decisions make it do that, and what do they cost?', d.text, '', 220)+
    '<p class="small mute">Set a timer for 10 minutes and stop when it rings. Nobody grades this.</p><div class="row">'+btn('cksave','Put it away')+btn('drawopen','Pause','home','link')+'</div>';
  return '<p class="label">Six-week check · sketch</p><h1 class="display">Forty-five minutes, one brief</h1><p class="mute">On paper. One answer this time, taken as far as 45 minutes allows.</p>'+briefHtml(d.brief)+
    '<h2 class="sec" style="margin-top:20px">Photograph the sheet</h2>'+photoForm(d)+area('ck','A line to go with it (optional)', d.text)+
    (d.photos.length?'':'<p class="small">Without a photo, write the brief’s title on the back of the sheet, with no date, and put it somewhere safe.</p>')+
    '<div class="row">'+btn('cksave','Put it away')+btn('drawopen','Pause','home','link')+'</div>';
}
var LET = ['X','Y'];
function pieceHtml(e){
  if(e.piece==='critique') return (DC.lib.view[e.view]?'<div class="dw-photos sm"><figure class="dw-photo">'+DC.ui.img(e.view,{blind:true})+'</figure></div>':'')+'<p class="prose">'+esc(e.text)+'</p>';
  return '<p class="label">Brief</p><p class="q serif" style="margin:2px 0 8px">'+esc(e.brief.title)+'</p>'+(e.photos.length?photosOf(e.photos):'<p class="small">On paper: the sheet for this brief.</p>')+(e.text?'<p class="prose">'+esc(e.text)+'</p>':'')+
    '<details class="more noprint"><summary>The brief in full</summary><p class="small">'+esc([e.brief.site,e.brief.need,e.brief.constraint,e.brief.size].join(' '))+'</p></details>';
}
function compareHtml(s, st){
  var f=meta().checkMark&&meta().checkMark.cid===s.cid?meta().checkMark:(meta().checkMark={cid:s.cid});
  var pair=function(piece, title){
    var o=DC.pairOrder(s.cid, piece);
    return '<h2 class="sec" style="margin-top:26px">'+title+'</h2><div class="dw-two">'+o.map(function(side,i){return '<section><p class="dw-quote">'+LET[i]+'</p>'+pieceHtml(s.p[side][piece])+'</section>'}).join('')+'</div>'+
      '<p class="printonly">Stronger: X &nbsp; / &nbsp; Y &nbsp; / &nbsp; about the same. &nbsp; Why?<br><br><br><br></p>'+
      '<div class="noprint"><p>Which did they find stronger?</p><div class="dw-num words" role="group" aria-label="'+title+': stronger">'+[['X','X'],['same','About the same'],['Y','Y']].map(function(x){var on=f[piece]===x[0]; return '<button type="button" class="chip'+(on?' on':'')+'" data-act="ckpick" data-v="'+piece+':'+x[0]+'" aria-pressed="'+on+'">'+x[1]+'</button>'}).join('')+'</div>'+
      area('ckw-'+piece,'Why, in their words', f[piece+'Why'])+'</div>';
  };
  if(!st.pairFile && !st.pairWait){st.pairWait=true; DC.pairFile(s).then(function(t){st.pairFile=t; st.pairWait=false; var b=document.querySelector('[data-act=ckfile]'); if(b) b.disabled=false})}
  return '<h1 class="display">Two pairs, no dates</h1><p class="mute noprint">Show these to an experienced architect. Don’t say which is newer. Ask which is stronger in each pair, and why. The order is shuffled.</p>'+
    '<div class="row noprint"><button type="button" class="btn" data-act="ckfile"'+(st.pairFile?'':' disabled')+'>Save as a file</button>'+btn('ckprint','Print','','btn ghost')+'</div>'+
    pair('critique','Critiques')+pair('sketch','Sketches')+'<div class="row noprint">'+btn('ckmark','Read the result')+'</div>';
}
DC.act.ckpick = function(v){var a=v.split(':'); meta().checkMark[a[0]]=a[1]; DC.save(); DC.render()};
DC.act.ckprint = function(){window.print()};
DC.act.ckmark = function(){
  var s=DC.checkState(DC.gameDay()), f=meta().checkMark; if(s.phase!=='compare'||!f)return;
  if(!f.critique||!f.sketch) return DC.toast('Choose an answer for both pairs.');
  var p={cid:s.cid}; ['critique','sketch'].forEach(function(k){p[k]=f[k]==='same'?'same':DC.pairOrder(s.cid,k)[LET.indexOf(f[k])]; p[k+'Why']=trim(f[k+'Why'])});
  DC.log('checkmark', p); delete meta().checkMark; if(DC.save()) redraw();
};
// One self-contained page: no dates, names or scripts, and nothing that says which piece came first.
DC.pairFile = function(s){
  var pic=function(u){return u&&SAFE.test(u)?'<img src="'+u+'" alt="">':''};
  var one=function(e){
    if(e.piece==='critique') return (DC.lib.view[e.view]?DC.downscale(IMG[e.view], 1100, 0.75).then(function(r){return pic(r.url)}, function(){return '<p><i>The photo couldn’t be included.</i></p>'}):Promise.resolve('')).then(function(h){return h+'<p class="t">'+esc(e.text)+'</p>'});
    return Promise.all(e.photos.map(readPhoto)).then(function(us){return '<h3>'+esc(e.brief.title)+'</h3><p class="b">'+esc([e.brief.site,e.brief.need,e.brief.constraint,e.brief.size,'Asked for: '+e.brief.draw].join(' '))+'</p>'+(us.map(pic).join('')||'<p><i>See the paper sheet.</i></p>')+(e.text?'<p class="t">'+esc(e.text)+'</p>':'')});
  };
  return Promise.all(['critique','sketch'].map(function(k){
    return Promise.all(DC.pairOrder(s.cid,k).map(function(side){return one(s.p[side][k])})).then(function(h){
      return '<section><h2>'+(k==='critique'?'Ten-minute critiques of a photo':'Forty-five-minute sketches')+'</h2><div class="two">'+h.map(function(x,i){return '<div><p class="l">'+LET[i]+'</p>'+x+'</div>'}).join('')+'</div><p class="a">Stronger: X / Y / about the same.<br>Why?</p></section>'});
  })).then(function(h){
    return '<!DOCTYPE html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Two pairs</title><style>'+
      'body{font:17px/1.5 Charter,Georgia,serif;color:#161614;background:#fff;max-width:1000px;margin:0 auto;padding:24px 16px}h1,h2,h3{font-weight:500;line-height:1.2}.two{display:grid;grid-template-columns:1fr 1fr;gap:28px}.two>div{min-width:0}img{display:block;max-width:100%;max-height:80vh;margin:0 0 12px}.l{font-size:30px;margin:0 0 8px}.b{font-size:14px;color:#555}.t{white-space:pre-line;overflow-wrap:anywhere}.a{border-top:1px solid #bbb;padding:12px 0 70px}@media(max-width:640px){.two{grid-template-columns:1fr}}@media print{section{break-before:page}section:first-of-type{break-before:auto}img{break-inside:avoid}}'+
      '</style></head><body><h1>Two pairs of work by one person</h1><p>In each pair, which is stronger, X or Y, and why? Please go by the work alone.</p>'+h.join('')+'</body></html>';
  });
};
DC.act.ckfile = function(){
  var t=DC.T.study.pairFile; if(!t)return;
  var save=function(){
    if(DC.standalone()) return DC.toast('Saving isn’t available here. Use Print instead.');
    var a=document.createElement('a'); a.href=URL.createObjectURL(new Blob([t],{type:'text/html'})); a.download='two-pairs.html'; document.body.appendChild(a); a.click(); setTimeout(function(){URL.revokeObjectURL(a.href); a.remove()},2000);
  };
  try{
    var f=new File([t],'two-pairs.html',{type:'text/html'});
    if(navigator.canShare&&navigator.canShare({files:[f]})) return navigator.share({files:[f],title:'Two pairs'}).catch(function(e){if(!e||e.name!=='AbortError') save()});
  }catch(e){}
  save();
};
var RESULT = {keep:['Keep going','Three or more real decisions trace back to the game, and the later work was preferred.'],
  draw:['Cut to once a week, and draw instead','Fewer than two real decisions trace back to the game. Give the time to drawing.'],
  adjust:['Adjust','A mixed result. Keep the parts you used, drop one you didn’t, and check again.']};
var said = function(v){return {after:'the later one',before:'the earlier one',same:'about the same'}[v]};
function doneHtml(s){
  var m=s.mark, r=RESULT[DC.checkReading(s.traced, m)];
  var row=function(k,l){var o=DC.pairOrder(s.cid,k); return '<div class="sig"><p class="label">'+l+'</p><p class="v">Stronger: '+said(m[k])+'</p>'+(m[k+'Why']?'<p class="prose">'+esc(m[k+'Why'])+'</p>':'')+'<p class="small mute">'+(o[0]==='before'?'X was the earlier one, Y the later one.':'X was the later one, Y the earlier one.')+'</p></div>'};
  return '<h1 class="display">'+r[0]+'</h1><p class="prose">'+r[1]+'</p><p class="small mute">A personal check, not proof. One person, two pairs, and six weeks of everything else you did.</p>'+
    row('critique','Critiques')+row('sketch','Sketches')+'<div class="sig"><p class="label">Decisions</p><p class="v">'+s.traced+' traced to something in the game</p>'+(s.decisions.length>s.traced?'<p class="small mute">'+(s.decisions.length-s.traced)+' more with no clear source.</p>':'')+'</div>'+
    decisionList(s.decisions)+'<div class="row" style="margin-top:16px">'+btn('ckopen','Start another check','before:critique','btn ghost')+'</div>';
}
function checkHtml(st){
  var s=DC.checkState(DC.gameDay()), d=meta().checkDraft, intro='<h1 class="display">Is it changing your work?</h1>';
  if(d) return pieceForm(d)+stopHtml(st);
  if(s.phase==='none') return intro+'<p class="prose">Write one critique and make one sketch now. Put both away. In six weeks, do it again and ask an experienced architect which is stronger, without saying which is which.</p>'+
    '<ol class="dw-steps"><li>Ten minutes: a written critique of a building you haven’t met here.</li><li>Forty-five minutes: a sketch for a small brief. Another day is fine.</li><li>For six weeks: play as usual, draw once a week, and note any real decision that changed.</li></ol>'+
    '<p class="small mute">A personal check, not proof. The buildings stay unnamed, so the daily game isn’t spoiled.</p><div class="row">'+btn('ckopen','Start with the critique','before:critique')+'</div>';
  if(s.phase==='before'||s.phase==='after'){
    var got=s.p[s.phase], next=got.critique?'sketch':'critique', any=got.critique||got.sketch;
    return (s.phase==='after'&&!any?'<h1 class="display">Six weeks are up</h1><p class="prose">Do both again: a new building, and a brief about as hard as the first. The earlier pair stays hidden until you’re done.</p>':intro+'<p class="prose">The '+(got.critique?'critique':'sketch')+' is put away. The other half can wait for another day.</p>')+
      '<div class="row">'+btn('ckopen', next==='critique'?'Write the critique (10 min)':'Start the sketch (45 min)', s.phase+':'+next)+(any||s.phase==='before'?'':btn('ckopen','Sketch first','after:sketch','btn ghost'))+'</div>'+stopHtml(st);
  }
  if(s.phase==='during') return '<h1 class="display">Put away until '+esc(DC.fmtDay(s.due))+'</h1><p class="prose">Your critique and sketch are hidden until then. Play as usual, and note it when something here changes a real decision.</p>'+
    '<div class="row">'+btn('drawopen','A decision changed','decide')+'</div>'+decisionList(s.decisions)+stopHtml(st);
  return s.phase==='compare' ? compareHtml(s, st) : doneHtml(s);
}
function checkCard(){
  var s=DC.checkState(DC.gameDay()), d=meta().checkDraft;
  var t={none:['Is the game changing your work? Compare a critique and a sketch, six weeks apart.','See how it works'], before:['The first half is under way.','Carry on'], during:['Put away until '+DC.fmtDay(s.due||'')+'.','Open'],
    after:['Six weeks are up. Do both again, then compare.','Carry on'], compare:['Both pairs are ready to show an experienced architect.','Open the pairs'], done:['Finished. Read the result, or start again.','Open']}[s.phase];
  return '<div class="sig"><p class="label">Six-week check</p><p>'+esc(d?'A '+d.piece+' is waiting where you left it.':t[0])+'</p>'+btn('drawopen', d?'Carry on':t[1], 'check', 'btn ghost')+'</div>';
}

// ------------------------------------------------------------------ the page, its entry card and the study link
function homeHtml(st){
  var day=DC.gameDay(), all=DC.drawings().slice().reverse(), due=DC.drawsDue(day), seen=all.filter(function(e){return DC.drawBack(e.did)}), away=all.filter(function(e){return !DC.drawBack(e.did)&&due.indexOf(e)<0}), n=DC.ev('decision').length;
  return '<h1 class="display">Draw an answer</h1>'+(st.saved?'<p class="notice" role="status" style="border:0;margin:8px 0 12px">Put away. It comes back around '+esc(DC.fmtDay(DC.addDays(day,DC.DRAW_DUE)))+'.</p>':'')+
    due.map(function(e){return '<div class="dw-card"><p class="label">Back after four weeks</p><h2 class="sec">'+esc(e.brief.title)+'</h2><p>Look at it fresh, then compare with what you thought.</p>'+btn('drawopen','Look again','back:'+e.did)+'</div>'}).join('')+
    '<div class="dw-card"><p>Take one decision from a building you met and one small brief. Draw three answers on paper before you judge any.</p>'+
      btn('drawopen', meta().drawDraft?'Resume your drawing':'Set up a drawing', 'new', due.length?'btn ghost':'btn')+'</div>'+
    (away.length?'<h2 class="sec" style="margin-top:22px">Put away</h2><ul class="dw-list">'+away.map(function(e){return '<li><span>'+esc(e.brief.title)+'<br><span class="small mute">Back around '+esc(DC.fmtDay(DC.drawDueDay(e)))+'</span></span>'+(st.del===e.did?btn('dwdel','Keep','','link')+btn('dwdelyes','Delete',e.did,'link'):btn('dwdel','Delete',e.did,'link'))+'</li>'}).join('')+'</ul>':'')+
    (seen.length?'<h2 class="sec" style="margin-top:22px">Looked at again</h2><ul class="dw-list">'+seen.map(function(e){return '<li><span>'+esc(e.brief.title)+'<br><span class="small mute">Drawn '+esc(DC.fmtDay(e.day))+'</span></span>'+btn('drawopen','Open','see:'+e.did,'link')+'</li>'}).join('')+'</ul>':'')+
    '<div style="height:20px"></div>'+checkCard()+
    '<div class="sig"><p class="label">At work</p><p>'+(n?n+' real decision'+(n===1?'':'s')+' noted.':'Did something you saved here change a real decision?')+'</p>'+btn('drawopen','Note a decision','decide','btn ghost')+'</div>';
}
DC.renderDraw = function(app, st){
  var v=st.draw, i=v.indexOf(':'), id=i>0?v.slice(i+1):'', kind=i>0?v.slice(0,i):v, e=id&&find(id), h;
  if(kind==='new' && meta().drawDraft) h=newHtml(meta().drawDraft, st);
  else if(kind==='back' && e && DC.drawDueDay(e)<=DC.gameDay()) h=DC.drawBack(id)?seeHtml(e, st):backHtml(e);
  else if(kind==='see' && e && DC.drawBack(id)) h=seeHtml(e, st);
  else if(kind==='decide') h=decideHtml(st, id);
  else if(kind==='check') h=checkHtml(st);
  else {kind='home'; h=homeHtml(st)}
  app.innerHTML='<div class="pad dw"><button type="button" class="link noprint" data-act="'+(kind==='home'?'studyback':'drawopen')+'" data-v="home">← '+(kind==='home'?'Study':'Draw')+'</button>'+h+'</div>';
  fill(app);
  var f=document.getElementById('dwfile'); if(f) f.onchange=function(){DC.drawFiles(f.files)};
};
DC.drawInput = function(el){
  var k=el.getAttribute('data-in').slice(3), v=el.value, st=DC.T.study, m=meta();
  if(k==='dec'){st.dec=v; return}
  if(k==='src'){st.src=v; return}
  if(k.indexOf('p-')===0){if(st.pr) st.pr[k.slice(2)]=v; return}
  if(k==='own' && m.drawDraft) m.drawDraft.decision.text=v;
  else if(k==='cost' && m.drawDraft) m.drawDraft.cost=v;
  else if(k==='ck' && m.checkDraft) m.checkDraft.text=v;
  else if(k.indexOf('b-')===0 && m.backDraft) m.backDraft[k.slice(2)]=v;
  else if(k.indexOf('ckw-')===0 && m.checkMark) m.checkMark[k.slice(4)+'Why']=v;
  else return;
  DC.save();
};
DC.drawCard = function(){
  var due=DC.drawsDue(DC.gameDay()), d=meta().drawDraft;
  return '<section class="dw-card"><p class="label">Draw</p><h2 class="sec">'+(due.length?'A drawing of yours is back':d?'Your drawing is waiting':'Your answer, on paper')+'</h2>'+
    '<p>'+(due.length?'Four weeks on, see what still works.':'One decision from a building you met, one small brief, three sketches. 30 to 45 minutes.')+'</p>'+
    '<div class="row">'+(due.length?btn('drawopen','Look again','back:'+due[0].did):btn('drawopen',d?'Resume your drawing':'Set up a drawing','new'))+btn('drawopen','Drawings and six-week check','home','link')+'</div></section>';
};
DC.studyLink = function(){
  return '<div class="sig"><p class="label">Does it work?</p><p class="small"><a href="'+(BUILD.phone?DC.STUDY_URL:'./study.html')+'"'+(BUILD.phone?' target="_blank" rel="noopener"':'')+' style="display:inline-block;padding:12px 0">Does this game make you a better architect?</a></p></div>';
};
})();
