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
    guard:function(c){var t=c.today;return t.blind!=null&&t.reveal!=null&&Math.abs(t.reveal-t.blind)>=1&&!t.known},
    text:function(c){var t=c.today;return 'Knowing what it was moved you from '+c.fmt(t.blind)+' to '+c.fmt(t.reveal)+'. One day proves nothing; once there are 8 famous and 8 lesser-known buildings, the Taste tab compares how much names move you.'},
    refs:function(c){return c.today.ids}},
  {id:'b-known', early:true,
    guard:function(c){return c.m.blindness.n>=4&&c.m.blindness.unknown<c.m.blindness.n},
    text:function(c){var b=c.m.blindness;return 'You recognised '+(b.n-b.unknown)+' of '+b.n+' buildings at first sight. Placement and Independence only count the ones you didn’t, so the game favours less famous work.'},
    refs:function(c){return c.m.pulses.filter(function(e){return e.ctx==='blind'&&e.known}).map(function(e){return e.id})}},
  {id:'b-lens-first', early:true,
    guard:function(c){return c.m.whys.length>=3&&c.topLens()!=null},
    text:function(c){var l=c.topLens();return 'Early read: across '+c.m.whys.length+' whys, '+c.lensName(l[0]).toLowerCase()+' is what you name most ('+l[1]+' times). Not a verdict, just where your eye goes first so far.'},
    refs:function(c){var l=c.topLens()[0];return c.m.whys.filter(function(e){return (e.lenses||[]).indexOf(l)>=0}).map(function(e){return e.id})}},
  {id:'b-axis-lean', early:true,
    // A lean from a handful of buildings is a hint, not a finding: it needs a clearer tilt when n is small.
    guard:function(c){var a=c.topAxis(), n=c.m.canon.length;return n>=6&&a!=null&&Math.abs(a.v)>=(n<15?0.3:0.2)},
    text:function(c){var a=c.topAxis(), n=c.m.canon.length;return 'Early read from '+n+' buildings: so far you tilt '+(Math.abs(a.v)<0.45?'slightly ':'')+'toward '+a.pole.toLowerCase()+' over '+a.other.toLowerCase()+'. With this few, it can easily flip; expect it to wobble for a few weeks.'},
    refs:function(c){return c.m.pulses.filter(function(e){return e.ctx==='blind'||e.ctx==='sort'}).map(function(e){return e.id})}},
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
    text:function(c){var f=c.today.flash;var held=Math.abs(f.p-f.orig)<=1;return 'The quick one was a building you’d seen '+f.interval+' days ago at '+c.fmt(f.orig)+'; today you gave it '+c.fmt(f.p)+'. '+(held?'That is within one step of last time.':'A move of more than one step: did the building change, or did you?')},
    refs:function(c){return c.today.flash.ids}},
  {id:'b-toss-up',
    guard:function(c){return c.m.pairs.length>=5&&c.m.pairs.filter(function(e){return e.pick===0}).length>=2},
    text:function(c){var n=c.m.pairs.filter(function(e){return e.pick===0}).length;return n+' of your '+c.m.pairs.length+' pairs were toss-ups. A toss-up is information too: those two buildings sit close in your taste.'},
    refs:function(c){return c.m.pairs.filter(function(e){return e.pick===0}).map(function(e){return e.id})}},
  {id:'b-exposure',
    guard:function(c){return c.m.exposure.n>=10},
    text:function(c){var e=c.m.exposure;return 'So far the game has shown you '+e.n+' buildings, '+e.ca+' of them Canadian. What you see often, you tend to like more; the exposure map on the Taste tab keeps the game honest about that.'},
    refs:function(c){return []}},
  {id:'b-fallback', fallback:true,
    guard:function(){return true},
    text:function(c){return 'Day '+c.m.n.days+' of looking. Patterns need a week or two of data; until then, each day’s read is the point.'},
    refs:function(){return []}}
];

// Build the context passed to every insight template.
DC.insightCtx = function(day, m, today){
  var c = {day:day, m:m, model:m, L:DC.lib, lib:DC.lib, events:DC.store?DC.store.events:[], today:today||{}, fmt:DC.fmtPulse,
    lensName:function(l){return DC.LENS_LONG[l]||l}, name:function(pid){var p=DC.lib.byId[pid];return p?p.name:pid},
    revealed:function(pid){return !!m.revealed[pid]}};
  c.topLens = function(){var k=Object.keys(m.lensCount).sort(function(a,b){return m.lensCount[b]-m.lensCount[a]});return k.length?[k[0],m.lensCount[k[0]]]:null};
  c.topAxis = function(){var best=null;m.axes.forEach(function(v,i){if(Math.abs(v)>=0.15&&(!best||Math.abs(v)>Math.abs(best.v)))best={v:v,i:i,pole:DC.AXES[i][v>0?1:0],other:DC.AXES[i][v>0?0:1]}});return best};
  return c;
};

// src/insights.js brings its own ctx builder, which reads first-sight Pulses as ctx "first" and the
// settled ("Still there?") Pulse as ctx "blind", with `ms` and `knew`. Translate the log for it.
DC.extCtx = function(day){
  if(typeof INSIGHTS_EXT_CTX!=='function') return null;
  var known = {};
  var ev = DC.store.events.map(function(e){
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
