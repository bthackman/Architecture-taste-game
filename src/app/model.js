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
  // Where he leans on the five axes. Worked out only when something asks for it (Taste, the sort's last
  // screen, an insight, a studio pick), never on every render. See DC.leanFit.
  var axOver={}; events.forEach(function(e){if(e.k==='axis'&&L.byId[e.pid]){(axOver[e.pid]=axOver[e.pid]||{})[e.axis]=e.v}});
  var lean=null;
  Object.defineProperty(m, 'lean', {enumerable:false, get:function(){return lean||(lean=DC.leanFit(DC.leanRows(m, L), L, axOver))}});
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

// ---- the five axes -------------------------------------------------------------------------------
// A lean is claimed only when it would rarely turn up in someone whose taste has nothing to do with
// the axes. tools/sim_taste.js measures how rarely, with the real library and scheduler.
//
// Step 1, one row per building. Every blind rating is read against the ratings around it (the whole
// sort, or the nearest daily ones), so a generous scale or a good mood is not a lean. Repeat looks and
// pairs of the same buildings are folded into one score per building, pulled toward zero when there is
// little to go on. Low ratings count exactly as much as high ones.
DC.LEAN = {min:20, side:5, alpha:0.02, perms:999, gap:0.35, window:15, prior:2, pair:0.5};
DC.leanRows = function(m, L){
  var ix={}, pids=[], n=[], b=[], A, i, j, k;
  var at=function(pid){if(ix[pid]==null){ix[pid]=pids.length;pids.push(pid);n.push(0);b.push(0)}return ix[pid]};
  var sorts={}, daily=[];
  m.pulses.forEach(function(e){
    if(!DC.CANON_CTX[e.ctx]) return;
    var pid=e.pid||L.pidOf[e.view];
    if(e.ctx==='sort'){var s=e.sid||e.day;(sorts[s]=sorts[s]||[]).push([pid,e.p])}
    else daily.push([pid,e.p]);
  });
  var add=function(pid,v){var q=at(pid);n[q]++;b[q]+=v};
  Object.keys(sorts).forEach(function(s){
    var mean=DC.mean(sorts[s].map(function(x){return x[1]}));
    sorts[s].forEach(function(x){add(x[0],x[1]-mean)});
  });
  daily.forEach(function(x,q){
    var near=daily.slice(Math.max(0,q-DC.LEAN.window),q+DC.LEAN.window+1);
    add(x[0],x[1]-DC.mean(near.map(function(y){return y[1]})));
  });
  var pairs=[];
  m.pairs.forEach(function(e){
    var p=L.pidOf[e.a]||(L.byId[e.a]&&e.a), q=L.pidOf[e.b]||(L.byId[e.b]&&e.b);
    if(!p||!q||p===q||!L.byId[p]||!L.byId[q]) return;
    if(!e.win&&e.pick!==0) return;
    pairs.push([at(p),at(q),e.win?(e.win===e.a?1:-1)*(e.margin===2?2:1):0,DC.LEAN.pair*(e.w||1)]);
  });
  var N=pids.length; if(!N) return [];
  A=pids.map(function(_,q){var r=new Array(N).fill(0);r[q]=n[q]+DC.LEAN.prior;return r});
  pairs.forEach(function(p){
    var a=p[0], c=p[1], w=p[3];
    A[a][a]+=w;A[c][c]+=w;A[a][c]-=w;A[c][a]-=w;b[a]+=w*p[2];b[c]-=w*p[2];
  });
  // Symmetric and positive definite, so plain elimination is safe.
  for(k=0;k<N;k++) for(i=k+1;i<N;i++){
    if(!A[i][k]) continue;
    var f=A[i][k]/A[k][k]; for(j=k;j<N;j++) A[i][j]-=f*A[k][j]; b[i]-=f*b[k];
  }
  for(k=N-1;k>=0;k--){for(j=k+1;j<N;j++) b[k]-=A[k][j]*b[j]; b[k]/=A[k][k]}
  return pids.map(function(pid,q){return {pid:pid, y:b[q], n:n[q]}});
};
// Things a building's axes tend to travel with in this library. They are held level, so a taste for
// houses or for old buildings is not reported as a taste for the intimate or the handmade.
DC.leanAlso = function(p){return [p.region==='canada'?1:0, /hous/.test(p.type||'')?1:0, p.type==='sacred'?1:0, p.year<1945?1:0, p.year>=2000?1:0]};
// Step 2, the test. All five axes are fitted together, then the scores are shuffled across the
// buildings many times. A lean must beat the strongest of the five in all but a few shuffles, which
// pays for looking at five axes at once. Seeded, so the same answers always give the same result.
// rows: [{pid, y}]. Returns {n, enough, axes:[{i, claimed, p, dir, pole, other, sides:[{n,mean,with,ex}]}], claimed:[...]}.
DC.leanFit = function(rows, L, over){
  L=L||DC.lib; var C=DC.LEAN;
  rows=rows.filter(function(r){return L.byId[r.pid]&&L.byId[r.pid].ax}).sort(function(a,b){return a.pid<b.pid?-1:a.pid>b.pid?1:0});
  var n=rows.length, key=JSON.stringify([rows.map(function(r){return [r.pid,Math.round(r.y*1e6)]}),over||0]);
  if(DC.leanFit.key===key&&DC.leanFit.L===L.all) return DC.leanFit.val;
  var ax=rows.map(function(r){var o=(over||{})[r.pid]||{};return L.byId[r.pid].ax.map(function(a,i){return o[i]!=null?o[i]:a})});
  var mean=DC.mean(rows.map(function(r){return r.y}));
  var out={n:n, need:C.min, enough:n>=C.min, claimed:[], axes:DC.AXES.map(function(names,i){
    // sides[0] is the first-named end, sides[1] the second.
    var sides=[-1,1].map(function(s){
      var w=rows.map(function(r,q){return {pid:r.pid, y:r.y-mean, a:ax[q][i]*s}}).filter(function(x){return x.a>=1});
      return {n:w.length, mean:DC.mean(w.map(function(x){return x.y})), rows:w};
    });
    return {i:i, claimed:false, p:1, dir:0, sides:sides, names:names};
  })};
  if(out.enough) DC.leanTest(rows, ax, L, out, C);
  out.axes.forEach(function(a){
    var gap=a.sides[1].mean-a.sides[0].mean;
    a.claimed=a.p<=C.alpha&&a.sides[0].n>=C.side&&a.sides[1].n>=C.side&&gap*a.dir>=C.gap;
    if(!a.claimed) return;
    var hi=a.dir>0?1:0;
    a.pole=a.names[hi]; a.other=a.names[1-hi];
    a.liked=a.sides[hi]; a.less=a.sides[1-hi];
    a.liked.agree=a.liked.rows.filter(function(x){return x.y>0}).length;
    a.less.agree=a.less.rows.filter(function(x){return x.y<0}).length;
    a.liked.rows.sort(function(x,y){return y.y-x.y}); a.less.rows.sort(function(x,y){return x.y-y.y});
    out.claimed.push(a);
  });
  out.claimed.sort(function(a,b){return a.p-b.p||Math.abs(b.t)-Math.abs(a.t)});
  DC.leanFit.key=key; DC.leanFit.L=L.all; DC.leanFit.val=out;
  return out;
};
// The evidence for one claimed lean, in words. No building names: some may still be unmet.
DC.leanEvidence = function(a){
  return a.liked.agree+' of the '+a.liked.n+' more '+a.pole.toLowerCase()+' buildings sit above your own average, and '+
    a.less.agree+' of the '+a.less.n+' more '+a.other.toLowerCase()+' ones sit below it';
};
// Why there is nothing to say yet, and what that is based on.
DC.leanNone = function(f){
  return f.enough ? 'No reliable lean yet, from '+f.n+' buildings. Any tilt so far is small enough to be chance.'
    : 'No reliable lean yet: '+f.n+' building'+(f.n===1?'':'s')+' rated, and it takes at least '+f.need+' to start telling a lean from chance.';
};
DC.leanTest = function(rows, ax, L, out, C){
  var n=rows.length, i, j, q, k;
  var dot=function(a,b){var s=0;for(var z=0;z<n;z++)s+=a[z]*b[z];return s};
  var also=rows.map(function(r){return DC.leanAlso(L.byId[r.pid])});
  // Orthonormal columns: the intercept and the held-level traits first, then the axes.
  var Q=[], strip=function(v){for(var pass=0;pass<2;pass++)Q.forEach(function(u){var d=dot(u,v);for(var z=0;z<n;z++)v[z]-=d*u[z]});return v};
  var push=function(v){strip(v);var s=Math.sqrt(dot(v,v));if(s<1e-6*Math.sqrt(n))return false;Q.push(v.map(function(x){return x/s}));return true};
  push(rows.map(function(){return 1}));
  for(j=0;j<also[0].length;j++) push(also.map(function(a){return a[j]}));
  var y=strip(rows.map(function(r){return r.y}));
  // For each axis: the part of it that nothing else explains. t is the pull of the scores along it.
  var cols=DC.AXES.map(function(_,i){return ax.map(function(a){return a[i]})});
  var uniq=cols.map(function(c,i){
    var keep=Q; Q=keep.slice();
    cols.forEach(function(o,j){if(j!==i)push(o.slice())});
    var v=strip(c.slice()), s=Math.sqrt(dot(v,v)); Q=keep;
    return s<1e-6*Math.sqrt(n)?null:v.map(function(x){return x/s});
  });
  cols.forEach(function(c){push(c.slice())});
  var df=n-Q.length; if(df<8||!(dot(y,y)>1e-9)) return;
  var flat=function(vs){var o=new Float64Array(vs.length*n);vs.forEach(function(u,g){if(u)for(var z=0;z<n;z++)o[g*n+z]=u[z]});return o};
  var qs=flat(Q), us=flat(uniq), nq=Q.length, yy=dot(y,y), s=new Float64Array(5);
  var stat=function(v){
    var rss=yy, g, z, d;
    for(g=0;g<nq;g++){for(d=0,z=0;z<n;z++)d+=qs[g*n+z]*v[z];rss-=d*d}
    rss=Math.sqrt(Math.max(rss,1e-9)/df);
    for(g=0;g<5;g++){for(d=0,z=0;z<n;z++)d+=us[g*n+z]*v[z];s[g]=d/rss}
    return s;
  };
  var t=Array.from(stat(y)), over=[0,0,0,0,0], r=DC.rng('lean|'+n), v=Float64Array.from(y), most=C.alpha*(C.perms+1);
  for(k=0;k<C.perms;k++){
    for(i=n-1;i>0;i--){j=Math.floor(r()*(i+1));q=v[i];v[i]=v[j];v[j]=q}
    stat(v); var top=0; for(i=0;i<5;i++) top=Math.max(top,Math.abs(s[i]));
    var hope=false; for(i=0;i<5;i++){if(top>=Math.abs(t[i])-1e-9)over[i]++; if(over[i]<most)hope=true}
    if(!hope){k++;break}   // no axis can pass any more, so stop shuffling
  }
  out.axes.forEach(function(a,i){a.t=t[i];a.dir=t[i]>0?1:-1;a.p=(over[i]+1)/(k+1)});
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
  var lines=[], lean=m.lean.claimed.slice(0,2);
  if(lean.length)lines.push('I lean '+lean.map(function(a){return a.pole.toLowerCase()+' over '+a.other.toLowerCase()}).join(', and ')+' (from '+m.lean.n+' buildings).');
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
