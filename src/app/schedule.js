// schedule.js: the deterministic, date-seeded, soft-weighted scheduler. A pure function of
// (day, events, library), so the same day always gives the same plan, and tools/ can
// simulate a year in node. No hard quotas: everything is a weight.
DC.FLASH = [7, 60];      // hidden repeats (consistency); 60 uses an alternate view when one exists
DC.THEN_NOW = 21;        // announced revisit; "I can't say yet" brings it back at ~7
DC.TWIST_W = {subtract:1, essence:1, filter:1, imagine:1};
DC.DRAWING_TYPES = {plan:1, section:1, drawing:1};
DC.PAIR_TYPES = {exterior:1, interior:1, detail:1, context:1};

// Eligible observations for a comparison must be written, named and associated
// with a different building. Retain IDs so a player can inspect the evidence.
DC.exceptionPair = function(m){
  var byLens=new Map();
  for(var i=m.whys.length-1;i>=0;i--){
    var e=m.whys[i], score=m.score[e.pid];
    if(!e.text || !m.revealed[e.pid] || !score)continue;
    for(var lens of e.lenses||[]){
      var other=byLens.get(lens);
      if(other && m.score[other.pid]*score<0)return [e,other];
      byLens.set(lens,e);
    }
  }
  return null;
};
DC.plan = function(day, events, L, m, studio){
  L = L || DC.lib; m = m || DC.model(events, L);
  var r = function(tag){return DC.rng(day+'|'+tag)};
  var today = DC.dayNum(day), wd = DC.weekday(day), month = day.slice(0,7);
  var plan = {day:day, kind:'read', read:null, twist:null, flash:null, thennow:null, pair:null, look:null};
  var live = L.all.filter(function(p){return !p.drop || p.drop<=month});
  // recent reads, newest last
  var reads = m.pulses.filter(function(e){return e.ctx==='blind'&&e.day<day}).map(function(e){return {pid:e.pid||L.pidOf[e.view], day:e.day, view:e.view}})
    .filter(function(x){return L.byId[x.pid]});

  // --- Saturday: a drawing, if one hasn't been shown yet. Only drawings of buildings he has already
  // met by name, so a drawing never uses up a building's first-sight read of its photo; and only
  // drawings whose question has an answer to show at the reveal.
  if(wd===6){
    var shownViews={}; m.pulses.forEach(function(e){shownViews[e.view]=1});
    var dv=[]; live.forEach(function(p){if(!m.revealed[p.id])return;p.views.forEach(function(v){
      if(DC.DRAWING_TYPES[v.type]&&!shownViews[v.vid]&&DC.drawingAnswer(p, v.vid))dv.push(v)})});
    if(dv.length){var v=DC.shuffle(dv, r('drawing'))[0];plan.kind='drawing';plan.read={pid:L.pidOf[v.vid], view:v.vid, reread:true}}
  }
  // --- one of his finds, back blind: due 21 days after he saved it, never on a Saturday, at most one
  // every 3 days, oldest first, and only when its photo is on this device.
  if(!plan.read && wd!==6){
    var fd = DC.findDue(day, events, m);
    if(fd){ plan.kind = 'find'; plan.read = {pid:fd.pid, view:fd.pid, find:true}; }
  }
  // --- the day's read
  if(!plan.read){
    var unread = live.filter(function(p){return !m.read[p.id]});
    var pool = unread.length ? unread : live.slice();
    var last = DC.last(reads), lastP = last && L.byId[last.pid];
    var recent7 = reads.slice(-7).map(function(x){return DC.eraBand(L.byId[x.pid].year)});
    var last6 = reads.slice(-6), caRecent = last6.filter(function(x){return L.byId[x.pid].region==='canada'}).length;
    var prairieRecent = reads.some(function(x){return today-DC.dayNum(x.day)<=14&&L.byId[x.pid].subregion==='prairies'});
    var lastRead = {}; reads.forEach(function(x){lastRead[x.pid]=DC.dayNum(x.day)});
    if(studio){
      var slot=r('curriculum')(), reason=slot<0.35?'discovery':slot<0.55?'affinity':slot<0.75?'challenge':slot<0.90?'exception':'revisit';
      var eligible=live.filter(function(p){return m.read[p.id] && lastRead[p.id] && today-lastRead[p.id]>=21});
      var evidence=DC.exceptionPair(m);
      var candidates=[];
      if(reason==='exception' && evidence){
        candidates=eligible.filter(function(p){return evidence.some(function(e){return e.pid===p.id})});
        if(candidates.length)plan.evidence=evidence.map(function(e){return e.id});
      }
      if(reason==='revisit')candidates=eligible;
      // Only a lean that passes its test can steer a pick. Without one, the day stays a discovery.
      if((reason==='affinity'||reason==='challenge') && m.canon.length>=DC.LEAN.min && m.lean.claimed.length){
        candidates=pool.filter(function(p){
          var fit=m.lean.claimed.reduce(function(total,a){return total+a.dir*p.ax[a.i]},0);
          return reason==='affinity'?fit>=1:fit<=-1;
        });
      }
      if(candidates.length){pool=candidates;plan.reason=reason}
      else plan.reason=unread.length?'discovery':'revisit';
    }
    var dom = +day.slice(8,10);
    var w = pool.map(function(p){
      var k = 1;
      if(lastP && p.region===lastP.region) k *= 0.3;
      if(recent7.indexOf(DC.eraBand(p.year))>=0) k *= 0.6;
      if(p.region==='canada' && caRecent<2) k *= 3;
      if(p.subregion==='prairies' && !prairieRecent) k *= 2;
      if(m.seen[p.id]) k *= 0.3;          // seen in the first-run sort or a pair
      if(m.revealed[p.id]) k *= 0.2;
      if(p.fame===3) k *= 0.7;            // favour work he's less likely to recognise
      if(p.drop && p.drop===month && dom<=14) k *= 3;
      if(!unread.length) k *= 1 + (today-(lastRead[p.id]||0))/30; // re-reads: oldest first
      return k;
    });
    var pick = DC.pickWeighted(pool, w, r('read'));
    if(pick) plan.read = {pid:pick.id, view:pick.hero.vid};
  }
  if(plan.kind==='read' && plan.read){
    var building=L.byId[plan.read.pid];
    if(building.phases) plan.read.phaseIndex=reads.filter(function(x){return x.pid===building.id}).length % building.phases.length;
  }
  var readPid = plan.read && plan.read.pid;

  // --- twist (never the same as the last day's twist)
  var prevT = m.twists.filter(function(e){return e.day<day});
  var lastTwist = prevT.length ? DC.last(prevT).twist : null;
  var weekWhys = m.whys.filter(function(e){return e.day<day && today-DC.dayNum(e.day)<=7 && ((e.lenses&&e.lenses.length)||e.text)});
  if(plan.kind==='drawing') plan.twist = 'drawing';
  else if(plan.kind==='find'){
    // A find has no design moves to subtract: essence, imagine or filter.
    var fbag = ['essence','imagine','filter'].filter(function(t){return t!==lastTwist});
    plan.twist = DC.pickWeighted(fbag, fbag.map(function(){return 1}), r('twist'));
  }
  else {
    var bag = Object.keys(DC.TWIST_W).filter(function(t){return t!==lastTwist});
    var readP = readPid && L.byId[readPid];
    if(studio){
      var options=['defend','draw','inhabit'];
      if(readP.views.filter(function(v){return DC.PAIR_TYPES[v.type]}).length>1)options.push('photo');
      bag=bag.concat(options.filter(function(t){return t!==lastTwist}));
      if(plan.evidence && lastTwist!=='exception')bag=['exception'];
    }
    // Subtract without design-move chips falls back to a ring on the photo; make that rarer.
    var tw = function(t){return t==='subtract' && !(readP && DC.subMoves(readP)) ? DC.TWIST_W.subtract*0.3 : (DC.TWIST_W[t]||1)};
    plan.twist = DC.pickWeighted(bag, bag.map(tw), r('twist'));
  }
  // After the reveal (never before it): an optional elevation drill when the read building has one,
  // either "Your move" or "Spot the edit", never both on one day.
  if(plan.kind==='read' && DC.elevFor(readPid)) plan.drill = r('drill')() < 0.6 ? 'move' : 'edit';
  // Sunday: a look back at three of the week's whys, as its own step after the pair (never mid-read).
  if(wd===0 && weekWhys.length) plan.look = DC.shuffle(weekWhys, r('look')).slice(0,3).map(function(e){return e.id});

  // --- flash: hidden repeat at ~7 and ~60 days (at most one a day)
  var used = {}; if(readPid) used[readPid]=1;
  var cand = [];
  Object.keys(m.byPid).forEach(function(pid){
    var rec=m.byPid[pid]; if(!rec.blind||used[pid]||!L.byId[pid]||!m.revealed[pid]) return;
    var age = today-DC.dayNum(rec.blind.day), done = {};
    rec.flash.forEach(function(e){done[e.interval]=1});
    for(var i=0;i<DC.FLASH.length;i++){
      var iv=DC.FLASH[i]; if(done[iv]) continue;
      if(i>0 && !done[DC.FLASH[i-1]]) break;
      if(age >= Math.round(iv*0.8)) cand.push({pid:pid, interval:iv, over:age-iv, orig:rec.blind.p, view:rec.blind.view});
      break;
    }
  });
  if(cand.length){
    var rf=r('flash'); cand.forEach(function(c){c.tie=rf()});
    cand.sort(function(a,b){return b.over-a.over||a.tie-b.tie});
    var f=cand[0], p=L.byId[f.pid], view=f.view;
    // Short repeats control for photography. Later repeats explore a different view.
    var prevFlash = {}; m.byPid[f.pid].flash.forEach(function(e){prevFlash[e.view]=1});
    var alt=p.views.filter(function(v){return v.vid!==f.view&&!DC.DRAWING_TYPES[v.type]&&v.type!=='model'});
    var good=alt.filter(function(v){return (v.type==='exterior'||v.type==='interior')&&!prevFlash[v.vid]});
    var pickFrom = good.length ? good : (f.interval===60 ? alt : []);
    if(f.interval===60 && pickFrom.length) view = DC.shuffle(pickFrom, r('flashalt'))[0].vid;
    if(!L.view[view]) view = p.hero.vid;
    plan.flash = {pid:f.pid, view:view, interval:f.interval, orig:f.orig, alt:view!==f.view, originalView:f.view, elapsed:f.over+f.interval};
    used[f.pid]=1;
  }

  // --- Then & now: announced revisit at ~21 days (or ~7 after "I can't say yet"); at most one a day
  var tn = [];
  var cantSay = {}; m.whys.forEach(function(e){if(e.cantSay){var pid=e.pid||L.pidOf[e.view];if(pid)cantSay[pid]=1}});
  var revisited = {}; m.revisits.forEach(function(e){var pid=e.pid||L.pidOf[e.view];if(pid)revisited[pid]=1});
  Object.keys(m.byPid).forEach(function(pid){
    var rec=m.byPid[pid]; if(!rec.blind||used[pid]||revisited[pid]||!m.revealed[pid]||!L.byId[pid]) return;
    var age=today-DC.dayNum(rec.blind.day), due=cantSay[pid]?7:DC.THEN_NOW;
    if(age>=due) tn.push({pid:pid, over:age-due});
  });
  if(tn.length){
    var rt=r('tn'); tn.forEach(function(c){c.tie=rt()});
    tn.sort(function(a,b){return b.over-a.over||a.tie-b.tie});
    plan.thennow = {pid:tn[0].pid, view:m.byPid[tn[0].pid].blind.view, interval:cantSay[tn[0].pid]?7:DC.THEN_NOW};
    used[tn[0].pid]=1;
  }

  // --- pair: same view type, photo quality within 1; prefer buildings he has already met
  plan.pair = DC.pickPair(day, live, m, L, used, readPid);
  return plan;
};

// The find that comes back blind today, if any: {pid, fid, saved}. Pure function of the events and
// DC.findPhotos (the synchronous "photo present" set), so the plan stays deterministic.
DC.findDue = function(day, events, m){
  var today = DC.dayNum(day), del = {}, finds = [];
  events.forEach(function(e){
    if(e.k==='find-del' && e.fid) del[e.fid] = 1;
    else if(e.k==='find' && e.fid) finds.push(e);
  });
  if(!finds.length) return null;
  var lastRead = null;
  Object.keys(m.finds||{}).forEach(function(pid){var b = m.finds[pid].blind; if(b && b.day<day && (!lastRead || b.day>lastRead)) lastRead = b.day});
  if(lastRead && today-DC.dayNum(lastRead) < DC.FIND_GAP) return null;
  var c = finds.filter(function(e){
    var pid = 'f_'+e.fid, r = (m.finds||{})[pid];
    return !del[e.fid] && DC.findPhotos[e.fid] && !(r && r.revealed) && today-DC.dayNum(e.day) >= (e.project?90:DC.FIND_DUE);
  }).sort(function(a,b){return a.t<b.t?-1:a.t>b.t?1:(a.fid<b.fid?-1:1)});
  return c.length ? {pid:'f_'+c[0].fid, fid:c[0].fid, saved:c[0].day} : null;
};

// A view may go in a pair if it is a photo type, and, for a building he hasn't met by name, if it
// isn't the hero (the hero is kept for that building's first-sight read).
DC.pairView = function(p, v, m, readPid){
  if(!DC.PAIR_TYPES[v.type]) return false;
  var met = m.revealed[p.id] || p.id===readPid;
  return met || !v.hero;
};
DC.pickPair = function(day, live, m, L, used, readPid){
  var r = DC.rng(day+'|pair');
  var free = live.filter(function(p){return !(used[p.id]&&p.id!==readPid)});
  var met = free.filter(function(p){return m.revealed[p.id]||p.id===readPid});
  // [first-side pool, second-side pool]: both met; then one met (today's building first); then any
  var pools = [[met, met], [met, free], [free, free]];
  var prev = {}; m.pairs.forEach(function(e){prev[[e.a,e.b].sort().join('|')]=1});
  var cls = r()<0.55 ? 'near' : 'contrast';
  var tip = r() < 1/3;
  for(var pi=0; pi<pools.length; pi++){
    var poolA = pools[pi][0], pool = pools[pi][1]; if(!poolA.length || pool.length<2) continue;
    var order = DC.shuffle(poolA, r);
    if(readPid && (pi===1 || r()<0.5)){ order.sort(function(a,b){return (b.id===readPid)-(a.id===readPid)}) } // today's building first
    for(var t=0; t<Math.min(order.length,25); t++){
      var A = order[t];
      var avs = DC.shuffle(A.views.filter(function(v){return DC.pairView(A, v, m, readPid)}), r);
      for(var vi=0; vi<avs.length; vi++){
        var va = avs[vi], best = [];
        pool.forEach(function(B){
          if(B.id===A.id) return;
          B.views.forEach(function(vb){
            if(!DC.pairView(B, vb, m, readPid)) return;
            if(vb.type!==va.type || Math.abs((vb.photoQ||2)-(va.photoQ||2))>1) return;
            if(va.type==='detail' && !((va.photoQ||2)===3&&(vb.photoQ||2)===3)) return;
            if(prev[[va.vid,vb.vid].sort().join('|')]) return;
            var near = (A.type===B.type) || DC.eraBand(A.year)===DC.eraBand(B.year);
            var contrast = A.ax.some(function(x,i){return Math.abs(x-B.ax[i])>=3});
            var k = cls==='near' ? (near?3:1) : (contrast?3:1);
            best.push({vb:vb, B:B, k:k, ok:cls==='near'?near:contrast});
          });
        });
        if(!best.length) continue;
        var good = best.filter(function(x){return x.ok}), use = good.length ? good : best;
        var c = DC.pickWeighted(use, use.map(function(x){return x.k}), r);
        var swap = r()<0.5;
        return {a:swap?c.vb.vid:va.vid, b:swap?va.vid:c.vb.vid, cls:good.length?cls:'any', tip:tip};
      }
    }
  }
  return null;
};

// First-run taste sort: about 30 quick Pulses and 10 pairs, from alternate views where possible.
DC.sortPlan = function(seed, L){
  L = L || DC.lib; var r = DC.rng('sort|'+seed);
  var live = L.live.length ? L.live : L.all;
  // Only alternate photos: a hero is kept for that building's first-sight read. Buildings with no
  // alternate photo sit the sort out. Detail crops are left out (they compare materials, not buildings).
  var altsOf = function(p){return p.views.filter(function(v){return !v.hero && DC.PAIR_TYPES[v.type] && v.type!=='detail' && (v.photoQ||2)>=2})};
  var withAlt = live.filter(function(p){return altsOf(p).length});
  var n = Math.max(0, Math.min(30, withAlt.length, live.length-10));
  var ps = DC.shuffle(withAlt, r).slice(0, n);
  var items = ps.map(function(p){
    return {pid:p.id, view:DC.shuffle(altsOf(p), r)[0].vid};
  });
  var pairs = [], usedP = {};
  for(var i=0;i<items.length&&pairs.length<10;i++){
    var a = items[i]; if(usedP[a.pid]) continue;
    var va = L.view[a.view];
    for(var j=i+1;j<items.length;j++){
      var b = items[j]; if(usedP[b.pid]) continue;
      var vb = L.view[b.view];
      if(vb.type===va.type && Math.abs((vb.photoQ||2)-(va.photoQ||2))<=1){pairs.push({a:a.view, b:b.view});usedP[a.pid]=usedP[b.pid]=1;break}
    }
  }
  return {items:items, pairs:pairs};
};

DC.tomorrowLine = function(day, events, L, predicted){
  var p = predicted || DC.plan(DC.addDays(day, 1), events, L);
  var line = 'Tomorrow: ' + (p.kind==='drawing' ? 'a drawing to read' : p.kind==='find' ? 'one of your finds, back blind' : 'a new building');
  if(p.twist && p.twist!=='drawing') line += ', with ' + DC.TWISTS[p.twist];
  if(p.look) line += ', and a look back at your week';
  if(p.flash||p.thennow) line += ', plus one you’ve seen before';
  return line + '.';
};

// Helpers shared with the session (defined here so the node simulation can use them).
// The Subtract chips: the precedent's design moves (at most 4), each with the view that shows it
// (subtract.moveViews, parallel to moves; a vid or null). When at least 2 moves have a view on
// hand, only those are offered, so every chip can show what it names; otherwise all moves are.
DC.subMoveData = function(p){
  var s = p && p.subtract; if(!s) return null;
  var a = Array.isArray(s) ? s : (s.moves || s.chips || null);
  var mv = (!Array.isArray(s) && Array.isArray(s.moveViews)) ? s.moveViews : [];
  var L = DC.lib || {};
  var items = (a||[]).map(function(x, i){
    var txt = typeof x==='string' ? x : (x && (x.label||x.text));
    var vid = mv[i] || (x && typeof x==='object' && x.view) || null;
    if(vid && !(L.view && L.view[vid] && (!L.pidOf || L.pidOf[vid]===p.id))) vid = null;
    return txt ? {text:txt, vid:vid} : null;
  }).filter(Boolean);
  var shown = items.filter(function(x){return x.vid});
  if(shown.length>=2) items = shown;
  items = items.slice(0,4);
  return items.length ? items : null;
};
DC.subMoves = function(p){var d = DC.subMoveData(p); return d ? d.map(function(x){return x.text}) : null};
// A drawing's question and answer: on the view itself (q/a), or in the precedent's tech list.
DC.drawingQA = function(p, vid){
  var v = (DC.lib.view&&DC.lib.view[vid]) || (p.views||[]).filter(function(x){return x.vid===vid})[0] || {};
  var t = (p.tech||[]).filter(function(x){return x.vid===vid})[0] || {};
  return {q:v.q||t.q, a:v.a||t.a};
};
DC.drawingAnswer = function(p, vid){return !!DC.drawingQA(p, vid).a};
