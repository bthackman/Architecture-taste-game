// drills.js: the elevation drills (v4.2), both after the reveal, never before it.
//   "Your move": a slider changes one dimension of a simple elevation (live redraw); "Set" shows the
//   built value as a dashed ghost, what they did and why, the plain direction of his move, and
//   "Yours or theirs?". No score and no tally of matches.
//   "Spot the edit": A and B, one as built and one with that dimension moved; a 5-point preference
//   like the pairs, then which is as built, then "Did knowing change it?".
// Daily: one optional step right after the read (plan.drill). Study: both, on any revealed building
// with an elevation. State lives in DC.S.cur (daily) or DC.T.study.dr (Study).

// ------------------------------------------------------------------ the drawing
DC.EXPR_RE = /^(?!.*\/\/)[0-9.+\-*\/() v]+$/;
DC.elevFns = {};
// A coordinate: a number, or a plain arithmetic expression in v (checked against DC.EXPR_RE first).
DC.elevNum = function(x, v){
  if(typeof x==='number') return x;
  if(typeof x!=='string' || !DC.EXPR_RE.test(x)) return 0;
  var f = DC.elevFns[x];
  if(!f){ try{ f = new Function('v', 'return ('+x+');'); }catch(e){ f = function(){return 0}; } DC.elevFns[x] = f; }
  var r; try{ r = +f(v); }catch(e){ r = 0; } return isFinite(r) ? r : 0;
};
DC.elevDyn = function(e){
  if(!e) return false;
  if(e.t==='rep') return DC.elevDyn(e.el) || typeof e.x==='string' || typeof e.dx==='string' || typeof e.dy==='string' || typeof e.n==='string';
  if(e.t==='poly') return (e.pts||[]).some(function(q){return typeof q[0]==='string'||typeof q[1]==='string'});
  return Object.keys(e).some(function(k){return k!=='t'&&k!=='c'&&typeof e[k]==='string'});
};
DC.elevGround = function(it, v){
  var g = (it.els||[]).filter(function(e){return e.t==='ground'})[0];
  return g && g.y!=null ? DC.elevNum(g.y, v) : 0;
};
// One element as SVG (y is up from 0 in the data; flipped here). ghost: dashed outline only.
DC.elevEl = function(e, v, H, W, ghost){
  var N = function(x){return DC.elevNum(x, v)}, Y = function(y){return H - y};
  var f = function(n){return Math.round(n*1000)/1000};
  var cls = 'e-'+(ghost ? 'ghost' : (e.c || (e.t==='line'?'thin':'solid')));
  var ve = ' vector-effect="non-scaling-stroke"';
  if(e.t==='ground'){ if(ghost) return ''; var gy = Y(e.y!=null?N(e.y):0); return '<line class="e-ground" x1="'+f(-W)+'" y1="'+f(gy)+'" x2="'+f(2*W)+'" y2="'+f(gy)+'"'+ve+'/>'; }
  if(e.t==='rect'){
    var x = N(e.x), y = N(e.y), w = N(e.w), h = N(e.h);
    if(w<0){x+=w;w=-w} if(h<0){y+=h;h=-h}
    return '<rect class="'+cls+'" x="'+f(x)+'" y="'+f(Y(y+h))+'" width="'+f(w)+'" height="'+f(h)+'"'+ve+'/>';
  }
  if(e.t==='line') return '<line class="'+(ghost?cls:'e-'+(e.c||'thin'))+(ghost?'':' e-ln')+'" x1="'+f(N(e.x1))+'" y1="'+f(Y(N(e.y1)))+'" x2="'+f(N(e.x2))+'" y2="'+f(Y(N(e.y2)))+'"'+ve+'/>';
  if(e.t==='poly') return '<polygon class="'+cls+'" points="'+(e.pts||[]).map(function(q){return f(N(q[0]))+','+f(Y(N(q[1])))}).join(' ')+'"'+ve+'/>';
  if(e.t==='arc'){
    var cx = N(e.cx), cy = N(e.cy), r = Math.abs(N(e.r)), a0 = N(e.a0), a1 = N(e.a1);
    if(Math.abs(a1-a0)>=360) return '<circle class="'+cls+'" cx="'+f(cx)+'" cy="'+f(Y(cy))+'" r="'+f(r)+'"'+ve+'/>';
    var P = function(a){a=a*Math.PI/180;return f(cx+r*Math.cos(a))+','+f(Y(cy+r*Math.sin(a)))};
    var big = Math.abs(a1-a0)>180 ? 1 : 0, sweep = a1>a0 ? 0 : 1;
    return '<path class="'+cls+'" d="M'+P(a0)+' A'+f(r)+','+f(r)+' 0 '+big+','+sweep+' '+P(a1)+'"'+ve+'/>';
  }
  if(e.t==='rep'){
    var n = Math.max(0, Math.min(400, Math.round(N(e.n)))), out = '';
    for(var i=0;i<n;i++){
      var tx = N(e.x)+i*N(e.dx), ty = e.dy!=null ? i*N(e.dy) : 0;
      out += '<g transform="translate('+f(tx)+','+f(-ty)+')">'+DC.elevEl(e.el, v, H, W, ghost)+'</g>';
    }
    return out;
  }
  return '';
};
// The whole elevation at value v. o: {ghost: built value to overlay dashed, label, cls}
DC.elevSvg = function(it, v, o){
  o = o || {};
  var W = it.w, H = it.h, px = W*0.03, py = H*0.04;
  var body = (it.els||[]).map(function(e){return DC.elevEl(e, v, H, W, false)}).join('');
  var ghost = '';
  if(o.ghost!=null){
    // Only the parts that move, dashed, and clipped to above the ground (an earth fill drawn after a
    // sphere hides its lower part; the ghost must not show it).
    var gy = H - DC.elevGround(it, o.ghost), cid = 'gc'+DC.hash(it.pid+'|'+o.ghost+'|'+(o.key||''));
    ghost = '<clipPath id="'+cid+'"><rect x="'+(-W)+'" y="'+(-H)+'" width="'+(3*W)+'" height="'+(gy+H)+'"/></clipPath>'+
      '<g clip-path="url(#'+cid+')">'+(it.els||[]).filter(function(e){return e.c!=='earth' && DC.elevDyn(e)}).map(function(e){return DC.elevEl(e, o.ghost, H, W, true)}).join('')+'</g>';
  }
  return '<svg class="elev'+(o.cls?' '+o.cls:'')+'" viewBox="'+(-px)+' '+(-py)+' '+(W+2*px)+' '+(H+2*py)+'" preserveAspectRatio="xMidYMid meet" role="img" aria-label="'+esc(o.label||'Elevation drawing')+'">'+body+ghost+'</svg>';
};
DC.elevDp = function(step){var s=String(step), i=s.indexOf('.');return i<0?0:Math.min(3, s.length-i-1)};
DC.elevFmt = function(it, v){var d=DC.elevDp(it.move.step);return (Math.round(v*Math.pow(10,d))/Math.pow(10,d)).toFixed(d)+' '+it.move.unit};
DC.elevApprox = function(it){return /approx/i.test(it.src||'') || !!it.move.approx};
// "you set the floor height 0.4 m lower than built" (or "the same as built").
DC.elevDir = function(it, v){
  var mv = it.move, d = v - mv.actual, tol = mv.step/2 + 1e-9;
  if(Math.abs(d)<=tol) return 'You set the '+mv.label+' at about what was built.';
  return 'You set the '+mv.label+' '+DC.elevFmt(it, Math.abs(d))+' '+(d<0?'lower':'higher')+' than built.';
};

// ------------------------------------------------------------------ state: daily or Study
DC.drillCtx = function(){
  if(DC.tab==='study' && DC.T.study && DC.T.study.dr) return {d:DC.T.study.dr, pid:DC.T.study.id, where:'study'};
  var S = DC.S; if(!S || S.mode!=='daily') return null;
  return {d:S.cur, pid:S.plan.read && S.plan.read.pid, where:'daily'};
};

// ------------------------------------------------------------------ Your move
DC.moveHtml = function(it, d, o){
  var mv = it.move, v = d.v!=null ? d.v : mv.v0, set = !!d.set;
  var head = '<p class="label">'+(o.where==='daily'?'Your move · optional':'Your move')+'</p><p class="q">'+esc(mv.q)+'</p>';
  var fig = '<div class="elevbox" id="elevbox">'+DC.elevSvg(it, v, {ghost:set?mv.actual:null, label:it.title+', '+mv.label+' '+DC.elevFmt(it, v), key:'move'})+'</div>';
  if(!set){
    return fig+'<div class="sheet">'+head+
      '<label class="sliderrow"><span class="small mute">'+esc(DC.cap(mv.label))+'</span> <b class="num" id="elevval">'+esc(DC.elevFmt(it, v))+'</b>'+
      '<input type="range" class="slider" data-range="move" min="'+mv.min+'" max="'+mv.max+'" step="'+mv.step+'" value="'+v+'" aria-label="'+esc(DC.cap(mv.label))+'" aria-valuetext="'+esc(DC.elevFmt(it, v))+'"></label>'+
      '<p class="small mute">Drag, or use the arrow keys. Set it where it feels right to you.</p>'+
      '<div class="row end">'+(o.skip?'<button class="link" data-act="drillskip">Skip</button>':'<span></span>')+DC.ui.next('Set', true, 'moveset')+'</div></div>';
  }
  var ap = DC.elevApprox(it);
  return fig+'<div class="sheet"><p class="label">Your move · what they did</p>'+
    '<p class="small"><span class="legend you-l">Yours: '+esc(DC.elevFmt(it, v))+'</span> <span class="legend built-l">Built: '+(ap?'about ':'')+esc(DC.elevFmt(it, mv.actual))+(ap?' (approx.)':'')+'</span></p>'+
    '<p class="prose" style="margin:6px 0 4px">'+esc(DC.elevDir(it, v))+'</p>'+
    '<p class="prose">'+esc(mv.why)+'</p>'+
    '<p class="q" style="font-size:18px;margin-top:8px">Yours or theirs?</p>'+
    DC.ui.chips('movechoice', [['mine','mine'],['theirs','theirs'],['cant','can’t choose']], d.choice||null)+
    '<p class="small mute">Neither is the answer. Which would you build?</p>'+
    '<div class="row end"><span></span>'+DC.ui.next(o.where==='daily'?'Next':'Done', true, 'movedone')+'</div></div>';
};
// Live redraw while dragging, without a full render.
DC.onRange = function(el){
  var X = DC.drillCtx(); if(!X) return;
  var it = DC.elevFor(X.pid); if(!it) return;
  var v = +el.value; X.d.v = v;
  var box = document.getElementById('elevbox'); if(box) box.innerHTML = DC.elevSvg(it, v, {label:it.title+', '+it.move.label+' '+DC.elevFmt(it, v)});
  var out = document.getElementById('elevval'); if(out) out.textContent = DC.elevFmt(it, v);
  el.setAttribute('aria-valuetext', DC.elevFmt(it, v));
  if(X.where==='daily'){clearTimeout(DC.tmp.ss); DC.tmp.ss = setTimeout(function(){DC.saveSession(DC.S)}, 400)}
};
DC.act.moveset = function(){
  var X = DC.drillCtx(), it = X && DC.elevFor(X.pid); if(!it) return;
  if(X.d.v==null) X.d.v = it.move.v0;
  X.d.set = true;
  if(X.where==='daily') DC.saveSession(DC.S);
  DC.render(); window.scrollTo(0,0);
};
DC.act.movechoice = function(v){var X=DC.drillCtx(); if(!X) return; X.d.choice = X.d.choice===v?null:v; DC.render()};
DC.movePayload = function(it, d, where){
  var mv = it.move;
  return {pid:it.pid, v:+d.v, v0:mv.v0, actual:mv.actual, unit:mv.unit, label:mv.label, diff:Math.round((d.v-mv.actual)*1000)/1000, choice:d.choice||null, ctx:where};
};
DC.act.movedone = function(){
  var X = DC.drillCtx(), it = X && DC.elevFor(X.pid); if(!it) return;
  if(X.where==='daily'){ DC.logOnce('move','move',DC.movePayload(it, X.d, 'daily')); DC.nextStep(); return; }
  DC.log('move', DC.movePayload(it, X.d, 'study')); DC.save(); DC.M = DC.model(DC.store.events, DC.lib);
  DC.T.study.dr = null; DC.T.study.drMsg = 'Saved your move.'; DC.render(); window.scrollTo(0,0);
};

// ------------------------------------------------------------------ Spot the edit
DC.editHtml = function(it, d, o){
  var mv = it.move, ed = DC.elevEdited(it), built = d.built || 'a';
  var va = built==='a' ? mv.actual : ed, vb = built==='a' ? ed : mv.actual;
  var tall = it.h/it.w > 0.55;
  var lab = function(x){return '<figure><figcaption class="label">'+x+'</figcaption>'+DC.elevSvg(it, x==='A'?va:vb, {label:'Drawing '+x, key:x})+'</figure>'};
  var figs = '<div class="elevpair'+(tall?' cols':'')+'">'+lab('A')+lab('B')+'</div>';
  if(!d.shown){
    return figs+'<div class="sheet"><p class="label">'+(o.where==='daily'?'Spot the edit · optional':'Spot the edit')+'</p><p class="q">One of these is as built; in the other, one thing has moved. Which do you prefer?</p>'+
      '<div class="five" role="group" aria-label="Which do you prefer?">'+DC.PICKS.map(function(x){return '<button type="button" data-act="editpick" data-v="'+x[0]+'" class="'+(d.pick===x[0]?'on':'')+'" aria-pressed="'+(d.pick===x[0])+'">'+x[1]+'</button>'}).join('')+'</div>'+
      '<div class="row end">'+(o.skip?'<button class="link" data-act="drillskip">Skip</button>':'<span></span>')+DC.ui.next('Which is built?', d.pick!=null, 'editshow')+'</div></div>';
  }
  var ap = DC.elevApprox(it), other = built==='a'?'B':'A';
  var pickTxt = d.pick===0 ? 'You called it a toss-up.' : 'You preferred '+(d.pick<0?'A':'B')+(Math.abs(d.pick)===2?', clearly':'')+'.';
  return figs+'<div class="sheet"><p class="label">Spot the edit · what they did</p>'+
    '<p class="prose" style="margin:0 0 6px"><b>'+built.toUpperCase()+'</b> is as built ('+esc(mv.label)+' '+(ap?'about ':'')+esc(DC.elevFmt(it, mv.actual))+(ap?', approx.':'')+'). In '+other+' it is '+esc(DC.elevFmt(it, ed))+'. '+esc(pickTxt)+'</p>'+
    '<p class="prose">'+esc(mv.why)+'</p>'+
    '<p class="q" style="font-size:18px;margin-top:8px">Did knowing change it?</p>'+
    DC.ui.chips('editchange', [['no','no'],['little','a little'],['yes','yes']], d.changed||null)+
    '<div class="row end"><span></span>'+DC.ui.next(o.where==='daily'?'Next':'Done', true, 'editdone')+'</div></div>';
};
DC.act.editpick = function(v){var X=DC.drillCtx(); if(!X) return; X.d.pick = +v; DC.render()};
DC.act.editshow = function(){var X=DC.drillCtx(); if(!X||X.d.pick==null) return; X.d.shown = true; if(X.where==='daily') DC.saveSession(DC.S); DC.render(); window.scrollTo(0,0)};
DC.act.editchange = function(v){var X=DC.drillCtx(); if(!X) return; X.d.changed = X.d.changed===v?null:v; DC.render()};
DC.editPayload = function(it, d, where){
  var builtSide = d.built||'a';
  return {pid:it.pid, built:builtSide, pick:d.pick, prefBuilt:d.pick===0?0:((d.pick<0)===(builtSide==='a')?1:-1), edited:DC.elevEdited(it), actual:it.move.actual, changed:d.changed||null, ctx:where};
};
DC.act.editdone = function(){
  var X = DC.drillCtx(), it = X && DC.elevFor(X.pid); if(!it) return;
  if(X.where==='daily'){ DC.logOnce('edit','edit',DC.editPayload(it, X.d, 'daily')); DC.nextStep(); return; }
  DC.log('edit', DC.editPayload(it, X.d, 'study')); DC.save(); DC.M = DC.model(DC.store.events, DC.lib);
  DC.T.study.dr = null; DC.T.study.drMsg = 'Saved.'; DC.render(); window.scrollTo(0,0);
};
DC.act.drillskip = function(){
  var S = DC.S; if(!S || S.mode!=='daily') return;
  DC.logOnce(S.plan.drill, S.plan.drill==='edit'?'edit':'move', {pid:S.plan.read.pid, skipped:true, ctx:'daily'});
  DC.nextStep();
};

// ------------------------------------------------------------------ daily step (after the read)
DC.renderStep.drill = function(S){
  var c = S.cur, pid = S.plan.read.pid, it = DC.elevFor(pid), p = DC.lib.byId[pid];
  if(!it){ var at = S.i; setTimeout(function(){ if(DC.S===S && S.i===at && DC.step()==='drill') DC.nextStep(); }, 0); return ''; }
  if(S.plan.drill==='edit' && !c.built) c.built = DC.rng(S.day+'|edit|'+pid)() < 0.5 ? 'a' : 'b';
  var top = '<div class="pad drillhead"><p class="label">'+esc(p.name)+' · '+esc(it.title)+'</p></div>';
  return '<div class="drill">'+top+(S.plan.drill==='edit' ? DC.editHtml(it, c, {where:'daily', skip:true}) : DC.moveHtml(it, c, {where:'daily', skip:true}))+'</div>';
};

// ------------------------------------------------------------------ Study
DC.studyDrillHtml = function(p, st){
  var it = DC.elevFor(p.id); if(!it) return '';
  var past = DC.ev('move').filter(function(e){return e.pid===p.id && !e.skipped}).map(function(e){
    return '<li><span class="label">'+esc(DC.fmtDay(e.day))+' · your move</span> '+esc(DC.elevFmt(it, e.v))+' (built '+esc(DC.elevFmt(it, e.actual))+')'+(e.choice?' · '+esc({mine:'mine', theirs:'theirs', cant:'can’t choose'}[e.choice]||''):'')+'</li>'}).join('')+
    DC.ev('edit').filter(function(e){return e.pid===p.id && !e.skipped}).map(function(e){
    return '<li><span class="label">'+esc(DC.fmtDay(e.day))+' · spot the edit</span> '+(e.prefBuilt>0?'preferred the built one':e.prefBuilt<0?'preferred the edit':'toss-up')+(e.changed?' · knowing changed it: '+esc(e.changed):'')+'</li>'}).join('');
  return '<div class="sig"><p class="label">Drills · '+esc(it.title)+'</p>'+(st.drMsg?'<p class="small">'+esc(st.drMsg)+'</p>':'')+
    (past?'<ul class="journal small">'+past+'</ul>':'')+
    '<div class="row"><button class="btn ghost" data-act="sdrill" data-v="move">Your move</button><button class="btn ghost" data-act="sdrill" data-v="edit">Spot the edit</button></div></div>';
};
DC.renderStudyDrill = function(app, p, st){
  var it = DC.elevFor(p.id), d = st.dr;
  app.innerHTML = '<div class="drill"><div class="pad drillhead"><button class="link" data-act="sdrillback">← '+esc(p.name)+'</button><p class="label">'+esc(it.title)+'</p></div>'+
    (d.kind==='edit' ? DC.editHtml(it, d, {where:'study'}) : DC.moveHtml(it, d, {where:'study'}))+'</div>';
};
DC.act.sdrill = function(v){
  var st = DC.T.study; st.drMsg = null;
  st.dr = {kind:v==='edit'?'edit':'move', built:Math.random()<0.5?'a':'b'};
  DC.render(); window.scrollTo(0,0);
};
DC.act.sdrillback = function(){DC.T.study.dr = null; DC.render(); window.scrollTo(0,0)};

// ------------------------------------------------------------------ Taste: the direction of his moves
DC.movesHtml = function(m){
  var mv = m.moves.filter(function(e){return !e.skipped && typeof e.v==='number'}), ed = m.edits.filter(function(e){return !e.skipped && e.pick!=null});
  if(!mv.length && !ed.length) return '<p class="mute">After a reveal, some buildings offer “Your move”: set one dimension yourself, then see what was built. Study has the drills too.</p>';
  var out = '';
  if(mv.length){
    var lo = 0, hi = 0, ch = {mine:0, theirs:0, cant:0};
    mv.forEach(function(e){var it = DC.elevFor(e.pid), tol = it ? it.move.step/2 : 0; if(e.v < e.actual - tol) lo++; else if(e.v > e.actual + tol) hi++; if(ch[e.choice]!=null) ch[e.choice]++});
    var lean = lo>hi && lo>=2 ? 'You tend to set things lower or smaller than built ('+lo+' of '+mv.length+').' :
      hi>lo && hi>=2 ? 'You tend to set things higher or bigger than built ('+hi+' of '+mv.length+').' : 'No clear direction yet.';
    out += '<p class="v">'+esc(lean)+'</p><p class="why">From '+mv.length+' move'+(mv.length===1?'':'s')+'. Asked “yours or theirs?”, you said mine '+ch.mine+', theirs '+ch.theirs+', can’t choose '+ch.cant+'. The built version is one answer, not the answer.</p>';
  }
  if(ed.length){
    var chg = ed.filter(function(e){return e.changed==='yes'||e.changed==='little'}).length, asked = ed.filter(function(e){return e.changed}).length;
    out += '<p class="small" style="margin-top:8px">Spot the edit: '+ed.length+' tr'+(ed.length===1?'y':'ies')+(asked?'; knowing which one was built changed your view '+chg+' of '+asked+' times':'')+'.</p>';
  }
  return out;
};
