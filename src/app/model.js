// model.js: everything derived from the event log. Pure functions of (events, library);
// no DOM, so tools/ can run it in node.
DC.CANON_CTX = {blind:1, sort:1, flash:1, revisit:1};

DC.model = function(events, L){
  L = L || DC.lib;
  var m = {pulses:[], byPid:{}, revealed:{}, read:{}, seen:{}, whys:[], pairs:[], places:[], flashes:[], revisits:[],
    days:{}, twists:[], feels:[], feelCount:{}, lensCount:{}, termCount:{}, textTerms:{}, n:{},
    finds:{}, moves:[], edits:[], pins:[]};
  // His finds ('f_' pids) are kept apart: they never feed canon, consistency, blindness, slow burn,
  // independence, exposure, flash, Then & now, lens counts or insights.
  var F = function(pid){return m.finds[pid]||(m.finds[pid]={pid:pid, blind:null, still:null, reveal:null, revealed:false, why:null, feel:null})};
  var P = function(pid){return m.byPid[pid]||(m.byPid[pid]={pid:pid, blind:null, still:null, reveal:null, sort:[], flash:[], revisit:[], all:[]})};
  events.forEach(function(e){
    var pid = e.pid || (e.view && (L.pidOf[e.view] || (L.byId[e.view] && e.view)));
    if(DC.isFind(pid)){
      var f = F(pid);
      if(e.k==='pulse'){ if(e.ctx==='find'){if(!f.blind)f.blind=e} else if(e.ctx==='find-still'){if(!f.still)f.still=e} else if(e.ctx==='find-reveal')f.reveal=e; }
      else if(e.k==='reveal') f.revealed = true;
      else if(e.k==='why') f.why = e;
      else if(e.k==='feel' && !f.feel) f.feel = e;
      return;
    }
    switch(e.k){
      case 'pulse':
        if(!pid||!L.byId[pid])return;
        m.pulses.push(e); var r=P(pid); r.all.push(e);
        if(e.ctx==='blind'){if(!r.blind)r.blind=e;m.seen[pid]=1}
        else if(e.ctx==='still'){if(!r.still)r.still=e}
        else if(e.ctx==='reveal'){r.reveal=e;m.revealed[pid]=1}
        else if(e.ctx==='sort'){r.sort.push(e);m.seen[pid]=1}
        else if(e.ctx==='flash')r.flash.push(e);
        else if(e.ctx==='revisit')r.revisit.push(e);
        break;
      case 'reveal': if(pid&&L.byId[pid]){m.revealed[pid]=1;m.seen[pid]=1} break;
      case 'move': if(pid&&L.byId[pid]) m.moves.push(e); break;
      case 'edit': if(pid&&L.byId[pid]) m.edits.push(e); break;
      case 'why': m.whys.push(e);(e.pins||[]).forEach(function(q){var v=L.view[q.vid];m.pins.push({lens:q.lens, vid:q.vid, type:v?v.type:null, day:e.day, id:e.id})});(e.lenses||[]).forEach(function(l){m.lensCount[l]=(m.lensCount[l]||0)+1});
        (e.terms||[]).forEach(function(t){m.termCount[t]=(m.termCount[t]||0)+1}); break;
      case 'exposure':
      case 'pair':
        [e.a,e.b].forEach(function(v){var id=L.pidOf[v]; if(id && !DC.isFind(id)) m.seen[id]=1});
        if(e.k==='exposure')break;
        m.pairs.push(e); if(e.lens)m.lensCount[e.lens]=(m.lensCount[e.lens]||0)+1; break;
      case 'place': m.places.push(e); break;
      case 'revisit': m.revisits.push(e); break;
      case 'day': if(e.complete)m.days[e.day]=e; break;
      case 'twist': m.twists.push(e); break;
      case 'feel': m.feels.push(e); (e.feels||[]).forEach(function(f){m.feelCount[f]=(m.feelCount[f]||0)+1}); break;
    }
  });
  // A building counts as read once its blind Pulse has been followed by the reveal. A blind Pulse
  // whose session was never finished (an orphan) leaves the building in the unread pool.
  Object.keys(m.byPid).forEach(function(pid){if(m.byPid[pid].blind&&m.revealed[pid])m.read[pid]=1});
  // Canon: shrunk mean of blind, sort, flash and revisit Pulses: mean × n/(n+2).
  m.canon = Object.keys(m.byPid).map(function(pid){
    var r=m.byPid[pid], ps=r.all.filter(function(e){return DC.CANON_CTX[e.ctx]}).map(function(e){return e.p});
    var n=ps.length, mean=DC.mean(ps);
    return {pid:pid, n:n, mean:mean, score:n?mean*n/(n+2):0};
  }).filter(function(c){return c.n}).sort(function(a,b){return b.score-a.score||b.n-a.n});
  var score={}; m.canon.forEach(function(c){score[c.pid]=c.score});
  m.score = score;
  // Axes: precedent axes weighted by his canon score, plus pairs; his own axis placements override.
  var axOver={}; events.forEach(function(e){if(e.k==='axis'&&L.byId[e.pid]){(axOver[e.pid]=axOver[e.pid]||{})[e.axis]=e.v}});
  var axOf=function(pid){var p=L.byId[pid];return p.ax.map(function(a,i){var o=axOver[pid];return o&&o[i]!=null?o[i]:a})};
  var sum=[0,0,0,0,0], w=0;
  m.canon.forEach(function(c){if(c.mean<=0)return;axOf(c.pid).forEach(function(a,i){sum[i]+=a*c.mean});w+=Math.abs(c.mean)});
  m.pairs.forEach(function(e){
    var wv=e.win, lv=wv===e.a?e.b:e.a; if(!wv)return;
    var wp=L.pidOf[wv]||(L.byId[wv]&&wv), lp=L.pidOf[lv]||(L.byId[lv]&&lv); if(!wp||!lp)return;
    var k=(e.margin===2?1.5:1)*(e.w||1), a=axOf(wp), b=axOf(lp);
    a.forEach(function(x,i){sum[i]+=k*(x-b[i])/2}); w+=k;
  });
  m.axes = sum.map(function(s){return w?Math.max(-1,Math.min(1,s/(w*2))):0});
  m.axesN = m.canon.filter(function(c){return c.mean>0}).length + m.pairs.filter(function(p){return p.win}).length;
  // Placement (scored), unrecognised items only.
  var pl=m.places.filter(function(e){return !e.known&&e.errYears!=null});
  var last=pl.slice(-20);
  var lastP=last.map(function(e){var p=L.byId[e.pid||L.pidOf[e.view]];return p&&Number.isInteger(e.targetYear)?Object.assign({},p,{year:e.targetYear}):p}).filter(Boolean);
  m.placement = {n:pl.length, need:5, medianErr:DC.median(last.map(function(e){return e.errYears})),
    regionHits:last.filter(function(e){return e.regionHit}).length, of:last.length,
    base:DC.placeBaseline(L.live&&L.live.length?L.live:L.all, lastP)};
  // Consistency: flash Pulses within one step of the original blind Pulse, vs chance from his own Pulses.
  var repeats=m.pulses.filter(function(e){return e.ctx==='flash'&&e.orig!=null});
  var fl=repeats.filter(function(e){return e.alt===false});
  var changed=repeats.filter(function(e){return e.alt===true});
  var held=fl.filter(function(e){return Math.abs(e.p-e.orig)<=1}).length;
  var bl=fl.map(function(e){return e.orig});
  var hist={}; bl.forEach(function(p){var k=Math.round(p);hist[k]=(hist[k]||0)+1});
  var tot=bl.length, chance=0;
  if(tot>1){Object.keys(hist).forEach(function(a){Object.keys(hist).forEach(function(b){if(Math.abs(a-b)<=1)chance+=hist[a]*(hist[b]-(a===b?1:0))})});chance/=tot*(tot-1)}
  else chance=19/49;
  m.consistency = {changedView:changed.length, unknown:repeats.length-fl.length-changed.length, n:fl.length, need:10, held:held, chance:chance};
  // Blindness: share of first-sight Pulses he didn't recognise.
  var blinds=m.pulses.filter(function(e){return e.ctx==='blind'});
  m.blindness = {n:blinds.length, unknown:blinds.filter(function(e){return !e.known}).length};
  // Only compare ordered answers from one encounter. Old imports without session
  // identifiers are eligible only when the day and building identify a unique read.
  var groups=new Map(), shift={1:[],2:[],3:[]};
  m.slow=[];
  m.encounters=[];
  m.pulses.forEach(function(e){
    if(!['blind','still','reveal'].includes(e.ctx)) return;
    var id=e.pid||L.pidOf[e.view]||e.view, legacy=/^([a-z0-9]{8})-(blind|still|re)$/i.exec(e.id||'');
    var key=JSON.stringify([id,e.day,e.sid || (legacy && legacy[1])]);
    if(!groups.has(key)) groups.set(key,{pid:id, order:[]});
    var g=groups.get(key);
    g.order.push(e.ctx);
    g[e.ctx]=e;
  });
  groups.forEach(function(r){
    var order=r.order.join(',');
    if(order!=='blind,still' && order!=='blind,still,reveal') return;
    if(!L.byId[r.pid])return;
    m.encounters.push(r);
    m.slow.push({pid:r.pid,d:r.still.p-r.blind.p,blind:r.blind.p,still:r.still.p,day:r.blind.day});
    var fame=L.byId[r.pid].fame;
    if(r.reveal && !r.blind.known && shift[fame]) shift[fame].push(r.reveal.p-r.still.p);
  });
  var deltas=shift[1].concat(shift[2],shift[3]);
  m.independence={need:8,n3:shift[3].length,n1:shift[1].length,n2:shift[2].length,
    gap:DC.mean(shift[3])-DC.mean(shift[1]),all:DC.mean(deltas),nAll:deltas.length};
  // Exposure: what the game has shown him.
  var ex={region:{}, era:{}, type:{}, n:0, ca:0};
  Object.keys(m.seen).forEach(function(pid){var p=L.byId[pid];if(!p)return;ex.n++;if(p.region==='canada')ex.ca++;
    ex.region[p.region]=(ex.region[p.region]||0)+1;var b=DC.eraBand(p.year);ex.era[b]=(ex.era[b]||0)+1;ex.type[p.type||'?']=(ex.type[p.type||'?']||0)+1});
  m.exposure = ex;
  // Articulation: chips and own words, counted separately.
  var own={}, withText=0;
  m.whys.forEach(function(e){if(e.text){withText++;(e.textTerms||[]).forEach(function(t){own[t]=1})}});
  m.articulation = {chips:Object.keys(m.termCount).length, own:Object.keys(own).length, withText:withText, whys:m.whys.length,
    cantSay:m.whys.filter(function(e){return e.cantSay}).length};
  // Feelings: each first-time feeling (daily read or drawing, not Study or revisits) joined with the
  // settled Pulse of that look (the "Still there?" value, else first sight) and that read's lenses.
  m.feelReads = DC.feelReads(m, L);
  m.n = {feels:m.feelReads.filter(function(r){return r.feels.length}).length, blind:blinds.length, pulses:m.pulses.length, pairs:m.pairs.length, whys:m.whys.length, days:Object.keys(m.days).length,
    revealed:Object.keys(m.revealed).length, seen:Object.keys(m.seen).length, flashes:fl.length, sort:m.pulses.filter(function(e){return e.ctx==='sort'}).length};
  return m;
};

DC.feelReads = function(m, L){
  var whyBy = {};
  m.whys.forEach(function(e){var pid=e.pid||L.pidOf[e.view]; whyBy[e.day+'|'+pid] = e});
  return m.feels.filter(function(e){return e.ctx!=='study'&&e.ctx!=='revisit'}).map(function(e){
    var pid = e.pid || L.pidOf[e.view], r = m.byPid[pid];
    if(!pid || !L.byId[pid]) return null;
    var same = r ? r.all.filter(function(x){return x.day===e.day}) : [];
    var st = same.filter(function(x){return x.ctx==='still'||x.ctx==='drawing-still'})[0] || same.filter(function(x){return x.ctx==='blind'||x.ctx==='drawing'})[0];
    var w = whyBy[e.day+'|'+pid];
    return {e:e, pid:pid, day:e.day, feels:e.feels||[], none:!!e.none, p:st?st.p:null, lenses:w?(w.lenses||[]):[], why:w||null, pulse:st||null};
  }).filter(Boolean);
};

// Five-line statement draft from data (only offered once there is enough data).
DC.statementDraft = function(m, L){
  L=L||DC.lib; if(m.n.blind+m.n.sort<15)return null;
  var lines=[], ax=m.axes;
  var lean=ax.map(function(v,i){return {v:v,i:i}}).filter(function(x){return Math.abs(x.v)>=0.15}).sort(function(a,b){return Math.abs(b.v)-Math.abs(a.v)}).slice(0,2);
  if(lean.length && m.canon.some(function(c){return c.mean>0}))lines.push('I lean '+lean.map(function(x){return DC.AXES[x.i][x.v>0?1:0].toLowerCase()}).join(' and ')+' over '+lean.map(function(x){return DC.AXES[x.i][x.v>0?0:1].toLowerCase()}).join(' and ')+'.');
  var lens=Object.keys(m.lensCount).sort(function(a,b){return m.lensCount[b]-m.lensCount[a]}).slice(0,2);
  if(lens.length)lines.push('What reaches me first is '+lens.map(function(l){return DC.LENS_LONG[l].toLowerCase()}).join(', then ')+'.');
  var top=m.canon.filter(function(c){return m.revealed[c.pid] && c.score>0}).slice(0,3);
  if(top.length)lines.push('Positive responses: '+top.map(function(c){
    return L.byId[c.pid].name+(c.n===1?' (one look)':'');
  }).join(', ')+'.');
  var grow=m.slow.filter(function(s){return s.d>0}).length, fade=m.slow.filter(function(s){return s.d<0}).length;
  if(m.slow.length)lines.push('After a quiet look, '+(m.slow.length-grow-fade)+' held, '+grow+' rose and '+fade+' fell.');
  var context=m.independence;
  if(context.nAll>=5) lines.push('Across '+context.nAll+' unfamiliar reads, my average change from quiet look to reveal was '+context.all.toFixed(1)+' steps.');
  if(!lines.length)return null;
  return lines.slice(0,5).join('\n');
};

// Chance baselines for Place it, from the real library rather than a uniform guess. The library is
// about half Canadian, so "always say Canada" is the bar to beat, not 1 in 8. Two references are
// computed: the whole live library and the buildings he actually placed; the higher bar is shown.
//   region: share of the most common region (the best constant guess), and which region it is;
//   decade: median miss (years) of always guessing the single best decade.
DC.placeBaseline = function(lib, placed){
  var one = function(ps){
    if(!ps||!ps.length) return null;
    var c={}; ps.forEach(function(p){c[p.region]=(c[p.region]||0)+1});
    var top=Object.keys(c).sort(function(a,b){return c[b]-c[a]})[0];
    var best=null;
    DC.DECADES.forEach(function(d){
      var med=DC.median(ps.map(function(p){return DC.placeErr(p.year,d[0])}));
      if(best==null||med<best.err) best={err:med, decade:d[0]};
    });
    return {n:ps.length, region:top, regionShare:c[top]/ps.length, decadeErr:best.err, decade:best.decade};
  };
  var a=one(lib.map(function(p){return p.phases?Object.assign({},p,{year:p.phases[0].year}):p})), b=one(placed);
  if(!a) return b; if(!b||b.n<5) return a;
  return {n:b.n, region:b.regionShare>=a.regionShare?b.region:a.region, regionShare:Math.max(a.regionShare,b.regionShare),
    decadeErr:Math.min(a.decadeErr,b.decadeErr), decade:a.decadeErr<=b.decadeErr?a.decade:b.decade};
};
