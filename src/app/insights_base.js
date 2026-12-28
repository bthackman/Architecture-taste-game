// insights_base.js: the built-in insight templates ("early read" and basics), so the app works
// without src/insights.js. Each template: {id, early?, weight?, guard(ctx) -> bool, text(ctx) -> string,
// refs?(ctx) -> [event ids]}. See README "Insight context" for what ctx holds.
DC.BASE_INSIGHTS = [
  {id:'b-first-fast', early:true, weight:2,
    guard:function(c){var t=c.today;return t.blind!=null&&t.latency!=null&&t.latency<2.5&&Math.abs(t.blind)>=2},
    text:function(c){var t=c.today;return 'You decided in '+t.latency.toFixed(1)+' seconds today ('+c.fmt(t.blind)+'). Fast, strong verdicts are worth watching: the hidden repeat in a week will show whether this one holds.'},
    refs:function(c){return c.today.ids}},
  {id:'b-slow-burn', early:true, weight:3,
    guard:function(c){var t=c.today;return t.blind!=null&&t.still!=null&&t.still-t.blind>=1},
    text:function(c){var t=c.today;return 'The quiet look moved you from '+c.fmt(t.blind)+' to '+c.fmt(t.still)+'. Something you couldn’t take in at first sight reached you in the next few seconds. That is the slow-burn signal; the Taste tab keeps a list.'},
    refs:function(c){return c.today.ids}},
  {id:'b-cooled', early:true, weight:2,
    guard:function(c){var t=c.today;return t.blind!=null&&t.still!=null&&t.blind-t.still>=1},
    text:function(c){var t=c.today;return 'Your first sight said '+c.fmt(t.blind)+'; after looking longer you settled at '+c.fmt(t.still)+'. First crushes that cool on a second look are worth noticing too.'},
    refs:function(c){return c.today.ids}},
  {id:'b-name-moved', early:true, weight:2,
    guard:function(c){var t=c.today;return t.still!=null&&t.reveal!=null&&Math.abs(t.reveal-t.still)>=1&&!t.known},
    text:function(c){var t=c.today;return 'You went from '+c.fmt(t.still)+' after the quiet look to '+c.fmt(t.reveal)+' at the reveal. Which detail changed your reading?'},
    refs:function(c){return c.today.ids}},
  {id:'b-known', early:true,
    guard:function(c){return c.m.blindness.n>=4&&c.m.blindness.unknown<c.m.blindness.n},
    text:function(c){var b=c.m.blindness;return 'You recognised '+(b.n-b.unknown)+' of '+b.n+' buildings at first sight. Placement and Independence only count the ones you didn’t, so the game favours less famous work.'},
    refs:function(c){return c.m.pulses.filter(function(e){return e.ctx==='blind'&&e.known}).map(function(e){return e.id})}},
  {id:'b-lens-first', early:true,
    guard:function(c){return c.m.whys.length>=3&&c.topLens()!=null},
    text:function(c){var l=c.topLens();return 'Early read: across '+c.m.whys.length+' whys, '+c.lensName(l[0]).toLowerCase()+' is what you name most ('+l[1]+' times). Not a verdict, just where your eye goes first so far.'},
    refs:function(c){var l=c.topLens()[0];return c.m.whys.filter(function(e){return (e.lenses||[]).indexOf(l)>=0}).map(function(e){return e.id})}},
  // Only a lean that passes the shuffle test in model.js (DC.leanFit) is ever stated.
  {id:'b-axis-lean', weight:2,
    guard:function(c){return !!c.topAxis()},
    text:function(c){var a=c.topAxis(), l=a.lean, nm=function(s){return s.rows.filter(function(x){return x.y*(s===l.liked?1:-1)>0&&c.revealed(x.pid)}).slice(0,2).map(function(x){return c.name(x.pid)})}, up=nm(l.liked), dn=nm(l.less);
      return 'You lean '+a.pole.toLowerCase()+' over '+a.other.toLowerCase()+'. Of '+c.m.lean.n+' buildings, '+DC.leanEvidence(l)+'.'+
        (up.length&&dn.length?' For example, '+DC.andList(up)+' on one side and '+DC.andList(dn)+' on the other.':'')+' Shuffling your ratings gives a tilt this strong at most 1 time in 50.'},
    refs:function(c){return DC.leanRefs(c.m)}},
  {id:'b-axis-none', early:true,
    guard:function(c){return c.m.canon.length>=DC.LEAN.min&&c.m.lean.enough&&!c.topAxis()},
    text:function(c){return DC.leanNone(c.m.lean)+' Your taste may be running on something the five axes don’t measure; your whys will show what.'},
    refs:function(c){return DC.leanRefs(c.m)}},
  {id:'b-placement', early:true,
    guard:function(c){return c.m.placement.n>=3},
    text:function(c){var p=c.m.placement, b=p.base;
      var t='Placing buildings: over your last '+p.of+' guesses on work you didn’t recognise, the median miss is '+Math.round(p.medianErr)+' years, and you named the region '+p.regionHits+' times.';
      if(b) t+=' For scale: always answering '+DC.REGION_NAME[b.region]+' would get about '+(Math.round(b.regionShare*p.of*10)/10)+' regions, and always guessing the '+DC.decadeLabel(b.decade)+' would miss by a median '+Math.round(b.decadeErr)+' years.';
      return t;},
    refs:function(c){return c.m.places.slice(-20).map(function(e){return e.id})}},
  {id:'b-cant-say', early:true,
    guard:function(c){return c.m.articulation.cantSay>=2},
    text:function(c){return 'You’ve said “I can’t say yet” '+c.m.articulation.cantSay+' times. That’s allowed; those buildings come back in about a week, and words often arrive later.'},
    refs:function(c){return c.m.whys.filter(function(e){return e.cantSay}).map(function(e){return e.id})}},
  {id:'b-flash', weight:3,
    guard:function(c){return c.today.flash!=null},
    text:function(c){var f=c.today.flash;if(f.alt)return 'A different view of the same building. What changed in the photograph?';var held=Math.abs(f.p-f.orig)<=1;return 'The quick one was a building you’d seen '+f.interval+' days ago at '+c.fmt(f.orig)+'; today you gave it '+c.fmt(f.p)+'. '+(held?'That is within one step of last time.':'A move of more than one step: did the building change, or did you?')},
    refs:function(c){return c.today.flash.ids}},
  {id:'b-toss-up',
    guard:function(c){return c.m.pairs.length>=5&&c.m.pairs.filter(function(e){return e.pick===0}).length>=2},
    text:function(c){var n=c.m.pairs.filter(function(e){return e.pick===0}).length;return n+' of your '+c.m.pairs.length+' pairs were toss-ups. A toss-up is information too: those two buildings sit close in your taste.'},
    refs:function(c){return c.m.pairs.filter(function(e){return e.pick===0}).map(function(e){return e.id})}},
  {id:'b-exposure',
    guard:function(c){return c.m.exposure.n>=10},
    text:function(c){var e=c.m.exposure;return 'So far the game has shown you '+e.n+' buildings, '+e.ca+' of them Canadian. What you see often, you tend to like more; the exposure map on the Taste tab keeps the game honest about that.'},
    refs:function(c){return []}},
  // ---- feelings ("How does this make you feel?"), joined to the settled Pulse of the same look
  {id:'f-high', weight:2,
    guard:function(c){var x=DC.feelSplit(c.m, function(p){return p>=2});return x&&x.n>=8&&x.k>=3&&x.top&&x.top.inK>=2&&x.top.inK/x.k>x.top.all/x.n+0.15},
    text:function(c){var x=DC.feelSplit(c.m, function(p){return p>=2}), t=x.top;
      return 'Your strongest lean-ins (+2 or more, '+x.k+' looks) came with '+t.f+' more than anything else: '+t.inK+' of '+x.k+'. Across all '+x.n+' looks you named '+t.f+' '+t.all+' times, so if it were spread evenly you’d expect about '+DC.round1(t.all*x.k/x.n)+' here. '+DC.cap(t.f)+' seems to travel with what you like most.'},
    refs:function(c){return DC.feelSplit(c.m, function(p){return p>=2}).ids}},
  {id:'f-low', weight:2,
    guard:function(c){var x=DC.feelSplit(c.m, function(p){return p<=-1});return x&&x.n>=8&&x.k>=3&&x.top&&x.top.inK>=2&&x.top.inK/x.k>x.top.all/x.n+0.15},
    text:function(c){var x=DC.feelSplit(c.m, function(p){return p<=-1}), t=x.top;
      return 'When you lean back, the feeling you name most is '+t.f+' ('+t.inK+' of '+x.k+' looks). Evenly spread, it would be about '+DC.round1(t.all*x.k/x.n)+'. Worth asking what, in a building, makes '+t.f+' for you.'},
    refs:function(c){return DC.feelSplit(c.m, function(p){return p<=-1}).ids}},
  {id:'f-lens',
    guard:function(c){return !!DC.feelLens(c.m)},
    text:function(c){var x=DC.feelLens(c.m);
      return 'When you feel '+x.f+', the lens you reach for next is usually '+DC.LENSES[x.l].toLowerCase()+' ('+x.k+' of '+x.n+' times). Across all your whys it’s '+x.all+' of '+x.whys+'. The feeling and the reason seem to go together.'},
    refs:function(c){return DC.feelLens(c.m).ids}},
  {id:'f-mixed',
    guard:function(c){var rs=DC.feelMixed(c.m);return c.m.feelReads.length>=6&&rs.length>=2},
    text:function(c){var rs=DC.feelMixed(c.m), names=rs.filter(function(r){return c.m.revealed[r.pid]}).map(function(r){return c.name(r.pid)}).filter(function(x,i,a){return a.indexOf(x)===i}).slice(0,3);
      var fs=[]; rs.forEach(function(r){r.feels.forEach(function(f){if(DC.FEEL_V[f]<0&&fs.indexOf(f)<0)fs.push(f)})});
      return 'On '+rs.length+' looks you leaned in while naming '+DC.andList(fs.slice(0,3))+(names.length?' ('+names.join(', ')+')':'')+'. Liking something that also unsettles you is a real reaction, not a contradiction; those buildings are often the ones worth a second visit.'},
    refs:function(c){return DC.feelMixed(c.m).map(function(r){return r.e.id})}},
  {id:'f-again', early:true, weight:2,
    guard:function(c){var x=DC.feelAgain(c);return !!x},
    text:function(c){var x=DC.feelAgain(c);
      return 'You felt '+x.f+' again today. That’s '+x.n+' looks now, with a mean settled Pulse of '+c.fmt(x.mean)+'. Over time the Taste tab shows which lenses and buildings go with it.'},
    refs:function(c){return DC.feelAgain(c).ids}},
  {id:'b-fallback', fallback:true,
    guard:function(){return true},
    text:function(c){return 'Day '+c.m.n.days+' of looking. Patterns need a week or two of data; until then, each day’s read is the point.'},
    refs:function(){return []}}
];

// Feeling helpers for the templates above (pure functions of the model).
DC.round1 = function(x){return String(Math.round(x*10)/10).replace(/\.0$/,'')};
DC.cap = function(t){return t ? t.charAt(0).toUpperCase()+t.slice(1) : t};
// Looks with a feeling and a Pulse, and the subset whose Pulse passes `inSet`; the feeling most
// over-represented in that subset (by count, ties to the larger lift).
DC.feelSplit = function(m, inSet){
  var rs = m.feelReads.filter(function(r){return r.feels.length && r.p!=null}), k = rs.filter(function(r){return inSet(r.p)});
  var all = {}, sub = {};
  rs.forEach(function(r){r.feels.forEach(function(f){all[f]=(all[f]||0)+1})});
  k.forEach(function(r){r.feels.forEach(function(f){sub[f]=(sub[f]||0)+1})});
  var top = Object.keys(sub).sort(function(a,b){return sub[b]-sub[a] || (sub[b]/all[b])-(sub[a]/all[a])})[0];
  return {n:rs.length, k:k.length, top:top?{f:top, inK:sub[top], all:all[top]}:null,
    ids:k.filter(function(r){return top&&r.feels.indexOf(top)>=0}).map(function(r){return r.e.id})};
};
// A feeling named at least 4 times whose following Why names one lens at least half the time, and
// clearly more often than that lens comes up overall.
DC.feelLens = function(m){
  var rs = m.feelReads.filter(function(r){return r.feels.length && r.lenses.length});
  var whys = m.whys.filter(function(w){return (w.lenses||[]).length}).length, best = null;
  if(rs.length < 6 || !whys) return null;
  DC.FEELS.forEach(function(F){
    var f = F[0], w = rs.filter(function(r){return r.feels.indexOf(f)>=0}); if(w.length<4) return;
    var lc = {}; w.forEach(function(r){r.lenses.forEach(function(l){lc[l]=(lc[l]||0)+1})});
    Object.keys(lc).forEach(function(l){
      var inAll = m.whys.filter(function(x){return (x.lenses||[]).indexOf(l)>=0}).length, share = lc[l]/w.length, base = inAll/whys;
      if(share>=0.5 && share>base+0.2 && (!best || share-base>best.lift))
        best = {f:f, l:l, k:lc[l], n:w.length, all:inAll, whys:whys, lift:share-base,
          ids:w.filter(function(r){return r.lenses.indexOf(l)>=0}).map(function(r){return r.e.id})};
    });
  });
  return best;
};
// Looks where he leaned in (+1 or more) while naming an uneasy feeling.
DC.feelMixed = function(m){
  return m.feelReads.filter(function(r){return r.p!=null && r.p>=1 && r.feels.some(function(f){return DC.FEEL_V[f]<0})});
};
// Today's feeling, when it has come up at least 3 times in all.
DC.feelAgain = function(c){
  var t = c.today && c.today.feel; if(!t || !(t.feels||[]).length) return null;
  var best = null;
  t.feels.forEach(function(f){
    var w = c.m.feelReads.filter(function(r){return r.feels.indexOf(f)>=0}); if(w.length<3) return;
    var ps = w.map(function(r){return r.p}).filter(function(p){return p!=null});
    if(!best || w.length>best.n) best = {f:f, n:w.length, mean:Math.round(DC.mean(ps)*10)/10, ids:w.map(function(r){return r.e.id})};
  });
  return best;
};

// The ratings the axes are read from.
DC.leanRefs = function(m){return m.pulses.filter(function(e){return DC.CANON_CTX[e.ctx]}).map(function(e){return e.id})};

// Build the context passed to every insight template.
DC.insightCtx = function(day, m, today){
  var c = {day:day, m:m, model:m, L:DC.lib, lib:DC.lib, events:DC.store?DC.store.events:[], today:today||{}, fmt:DC.fmtPulse,
    lensName:function(l){return DC.LENS_LONG[l]||l}, name:function(pid){var p=DC.lib.byId[pid];return p?p.name:pid},
    revealed:function(pid){return !!m.revealed[pid]}};
  c.topLens = function(){var k=Object.keys(m.lensCount).sort(function(a,b){return m.lensCount[b]-m.lensCount[a]});return k.length?[k[0],m.lensCount[k[0]]]:null};
  c.topAxis = function(){var a=m.lean.claimed[0];return a?{i:a.i,pole:a.pole,other:a.other,lean:a}:null};
  return c;
};

// src/insights.js brings its own ctx builder, which reads first-sight Pulses as ctx "first" and the
// settled ("Still there?") Pulse as ctx "blind", with `ms` and `knew`. Translate the log for it.
DC.extCtx = function(day){
  if(typeof INSIGHTS_EXT_CTX!=='function') return null;
  // External templates keep one read per view. Feed the first complete
  // encounter only, so a later reveal cannot complete an abandoned read.
  var known = {}, valid = new Set(), seen = new Set();
  DC.M.encounters.forEach(function(r){
    if(!r.reveal || seen.has(r.blind.view))return;
    seen.add(r.blind.view);
    [r.blind,r.still,r.reveal].forEach(function(e){valid.add(e.id)});
  });
  var ev = DC.store.events.filter(function(e){
    if(DC.isFind(e.pid)||DC.isFind(e.view))return false;
    if(e.k!=='pulse')return true;
    if(e.ctx==='flash')return e.alt===false;
    if(e.ctx==='sort')return !seen.has(e.view);
    return ['blind','still','reveal'].indexOf(e.ctx)<0 || valid.has(e.id);
  }).map(function(e){
    if(e.k!=='pulse') return e;
    var o = Object.assign({}, e);
    if(e.ctx==='blind'){o.ctx='first'; if(e.lat!=null)o.ms=Math.round(e.lat*1000); o.knew=!!e.known; known[e.view]=!!e.known}
    else if(e.ctx==='still'){o.ctx='blind'; o.knew=!!known[e.view] || !!(DC.ix.byId[e.id.replace(/-still$/,'-blind')]||{}).known}
    else if(e.ctx==='sort'){o.knew=!!e.known}
    return o;
  });
  var lib = {};
  DC.lib.all.forEach(function(p){p.views.forEach(function(v){
    lib[v.vid] = {id:p.id, name:p.name, vtype:v.type, type:p.type, year:p.year, era:p.era, region:p.region, ca:p.region==='canada'||!!p.ca, fame:p.fame, ax:p.ax};
  })});
  try{return INSIGHTS_EXT_CTX({events:ev, lib:lib, glossary:(typeof GLOSS!=='undefined'?GLOSS:null), today:day})}catch(e){return null}
};

// Every external observation whose guard passes (for the Taste tab).
DC.allInsights = function(day){
  var c = DC.extCtx(day), out = [];
  if(!c) return out;
  (typeof INSIGHTS_EXT!=='undefined'?INSIGHTS_EXT:[]).forEach(function(t){
    try{if(t.guard(c)){var x=t.text(c);if(x)out.push({id:t.id, text:x, kind:t.kind, refs:(t.why?t.why(c):[])||[]})}}catch(e){}
  });
  return out;
};

// Pick today's insight: deterministic, guard must pass, no template repeated within 7 days.
// Built-in templates use DC.insightCtx; external ones (src/insights.js) use their own ctx.
DC.pickInsight = function(day, m, today){
  var ctx = DC.insightCtx(day, m, today), ext = null, extTried = false;
  var getExt = function(){if(!extTried){extTried=true;ext=DC.extCtx(day)}return ext};
  var recent = {};
  DC.ev('day').forEach(function(e){if(e.insight&&DC.dayNum(day)-DC.dayNum(e.day)<7&&e.day!==day)recent[e.insight]=1});
  var cands = [];
  (typeof INSIGHTS_EXT!=='undefined'?INSIGHTS_EXT:[]).forEach(function(t){
    if(!t||!t.id||recent[t.id]||typeof t.text!=='function') return;
    var c = getExt(); if(!c) return;
    try{ if(t.guard(c)) cands.push({t:t, c:c, w:(t.kind==='early'&&m.n.days>=14)?0.3:1, early:t.kind==='early'}); }catch(e){}
  });
  DC.BASE_INSIGHTS.forEach(function(t){
    if(t.fallback||recent[t.id]) return;
    try{ if(!t.guard||t.guard(ctx)) cands.push({t:t, c:ctx, w:t.weight||1, early:!!t.early}); }catch(e){}
  });
  var r = DC.rng(day+'|insight'), pick = null, text = null;
  while(cands.length && text==null){
    pick = DC.pickWeighted(cands, cands.map(function(x){return x.w}), r);
    try{ text = pick.t.text(pick.c); if(typeof text!=='string'||!text.trim()) text=null; }catch(e){ text=null; }
    if(text==null) cands.splice(cands.indexOf(pick),1);
  }
  if(text==null){ var fb = DC.BASE_INSIGHTS[DC.BASE_INSIGHTS.length-1]; return {id:fb.id, text:fb.text(ctx), early:false, refs:[]}; }
  var refs = [];
  try{ refs = (pick.t.refs ? pick.t.refs(pick.c) : pick.t.why ? pick.t.why(pick.c) : []) || []; }catch(e){}
  return {id:pick.t.id, text:text, early:pick.early, refs:refs.slice(-12)};
};
