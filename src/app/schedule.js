// schedule.js: the deterministic, date-seeded, soft-weighted scheduler. A pure function of
// (day, events, library), so the same day always gives the same plan, and tools/ can
// simulate a year in node. No hard quotas: everything is a weight.
DC.FLASH = [7, 60];      // hidden repeats (consistency); 60 uses an alternate view when one exists
DC.THEN_NOW = 21;        // announced revisit; "I can't say yet" brings it back at ~7
DC.TWIST_W = {subtract:1, essence:1, filter:1, imagine:1};
DC.DRAWING_TYPES = {plan:1, section:1, drawing:1};
DC.PAIR_TYPES = {exterior:1, interior:1, detail:1, context:1};

DC.plan = function(day, events, L, m){
  L = L || DC.lib; m = m || DC.model(events, L);
  var r = function(tag){return DC.rng(day+'|'+tag)};
  var today = DC.dayNum(day), wd = DC.weekday(day), month = day.slice(0,7);
  var plan = {day:day, kind:'read', read:null, twist:null, flash:null, thennow:null, pair:null, look:null};
  var live = L.all.filter(function(p){return !p.drop || p.drop<=month});
  // recent reads, newest last
  var reads = m.pulses.filter(function(e){return e.ctx==='blind'&&e.day<day}).map(function(e){return {pid:e.pid||L.pidOf[e.view], day:e.day, view:e.view}})
    .filter(function(x){return L.byId[x.pid]});

  // --- Saturday: a drawing, if one hasn't been shown yet
  if(wd===6){
    var shownViews={}; m.pulses.forEach(function(e){shownViews[e.view]=1});
    var dv=[]; live.forEach(function(p){p.views.forEach(function(v){if(DC.DRAWING_TYPES[v.type]&&!shownViews[v.vid])dv.push(v)})});
    if(dv.length){var v=DC.shuffle(dv, r('drawing'))[0];plan.kind='drawing';plan.read={pid:L.pidOf[v.vid], view:v.vid}}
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
  var readPid = plan.read && plan.read.pid;

  // --- twist (never the same as the last day's twist)
  var prevT = m.twists.filter(function(e){return e.day<day});
  var lastTwist = prevT.length ? DC.last(prevT).twist : null;
  var weekWhys = m.whys.filter(function(e){return e.day<day && today-DC.dayNum(e.day)<=7 && ((e.lenses&&e.lenses.length)||e.text)});
  if(plan.kind==='drawing') plan.twist = 'drawing';
  else if(wd===0 && weekWhys.length && lastTwist!=='look'){
    plan.twist = 'look';
    plan.look = DC.shuffle(weekWhys, r('look')).slice(0,3).map(function(e){return e.id});
  } else {
    var bag = Object.keys(DC.TWIST_W).filter(function(t){return t!==lastTwist});
    plan.twist = DC.pickWeighted(bag, bag.map(function(t){return DC.TWIST_W[t]}), r('twist'));
  }

  // --- flash: hidden repeat at ~7 and ~60 days (at most one a day)
  var used = {}; if(readPid) used[readPid]=1;
  var cand = [];
  Object.keys(m.byPid).forEach(function(pid){
    var rec=m.byPid[pid]; if(!rec.blind||used[pid]||!L.byId[pid]) return;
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
    if(f.interval===60){
      var alt=p.views.filter(function(v){return v.vid!==f.view&&!DC.DRAWING_TYPES[v.type]&&v.type!=='model'});
      if(alt.length) view = DC.shuffle(alt, r('flashalt'))[0].vid;
    }
    if(!L.view[view]) view = p.hero.vid;
    plan.flash = {pid:f.pid, view:view, interval:f.interval, orig:f.orig, alt:view!==f.view};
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
      var avs = DC.shuffle(A.views.filter(function(v){return DC.PAIR_TYPES[v.type]}), r);
      for(var vi=0; vi<avs.length; vi++){
        var va = avs[vi], best = [];
        pool.forEach(function(B){
          if(B.id===A.id) return;
          B.views.forEach(function(vb){
            if(vb.type!==va.type || Math.abs((vb.photoQ||2)-(va.photoQ||2))>1) return;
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
  var n = Math.max(0, Math.min(30, live.length-10));
  var ps = DC.shuffle(live, r).slice(0, n);
  var items = ps.map(function(p){
    var alts = p.views.filter(function(v){return !v.hero && DC.PAIR_TYPES[v.type] && (v.photoQ||2)>=2});
    var v = alts.length ? DC.shuffle(alts, r)[0] : p.hero;
    return {pid:p.id, view:v.vid};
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

DC.tomorrowLine = function(day, events, L){
  var t = DC.addDays(day, 1), p = DC.plan(t, events, L);
  var line = 'Tomorrow: ' + (p.kind==='drawing' ? 'a drawing to read' : 'a new building');
  if(p.twist==='look') line += ', and a look back at your week';
  else if(p.twist && p.twist!=='drawing') line += ', with ' + DC.TWISTS[p.twist];
  if(p.flash||p.thennow) line += ', plus one you’ve seen before';
  return line + '.';
};
