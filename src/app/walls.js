// walls.js: wall sections in Study. Generic teaching details (src/walls.json, inlined as WALLS), one
// open question each about load, water, air or heat. He traces a path over the drawing with a finger
// or types a line, then Compare draws the path and explains it. Nothing is graded, and nothing here
// reaches the taste model: the events have kind 'wall' and the model ignores them.
// Data in mm, x towards the inside, y up; flipped here. State lives in DC.T.study.wall.

DC.WALLS = {items:[], byId:{}};
DC.wallIndex = function(data){
  var W = DC.WALLS = {items:[], byId:{}};
  ((data && data.items) || []).forEach(function(s){ if(s && s.id && s.els && s.view){ W.items.push(s); W.byId[s.id] = s; } });
  return W;
};
DC.WALL_KINDS = {load:'Load', water:'Water', air:'Air', heat:'Heat'};
DC.WALL_MAX_STROKES = 6;
DC.WALL_MAX_PTS = 60;

// ------------------------------------------------------------------ the drawing
// Hatches are sized in screen terms: u is the mm that make about one pixel on a 343 px wide phone.
DC.wallDefs = function(k, u){
  var pat = function(id, w, h, body, rot){return '<pattern id="'+k+id+'" patternUnits="userSpaceOnUse" width="'+(w*u)+'" height="'+(h*u)+'"'+(rot?' patternTransform="rotate('+rot+')"':'')+'><g transform="scale('+u+')">'+body+'</g></pattern>'};
  return pat('br', 3.6, 3.6, '<path class="wh" d="M0 0V3.6"/>', 45)+
    pat('ri', 5, 5, '<path class="wh lt" d="M0 0H5M0 0V5"/>', 45)+
    pat('so', 9, 9, '<path class="wh" d="M0 0V6M3 0V6M6 0V6"/>', 60)+
    pat('co', 13, 13, '<circle class="wd" cx="2" cy="3" r=".6"/><circle class="wd" cx="8" cy="9.5" r=".7"/><circle class="wd" cx="11" cy="4" r=".5"/><path class="wh" d="M5 5l2.4 .6-1.6 1.8z"/>')+
    pat('gr', 9, 8, '<circle class="wh" cx="2.4" cy="2.4" r="1.9"/><circle class="wh" cx="6.8" cy="5.4" r="1.7"/>')+
    pat('eg', 4, 4, '<circle class="wd" cx="1" cy="1" r=".6"/><circle class="wd" cx="3" cy="3" r=".6"/>')+
    pat('gv', 3.4, 20, '<path class="wh lt" d="M1.7 0V20"/>')+
    pat('gh', 20, 3.4, '<path class="wh lt" d="M0 1.7H20"/>')+
    pat('sn', 11, 11, '<circle class="wd" cx="3" cy="3" r=".6"/><circle class="wd" cx="8.5" cy="8.5" r=".6"/>')+
    pat('bl', 8, 7, '<path class="wh lt" d="M0 2q2-3 4 0t4 0M-2 5.5q2-3 4 0t4 0t4 0"/>');
};
DC.WALL_HATCH = {brick:'br', rigid:'ri', rigid2:'ri', soil:'so', conc:'co', gravel:'gr', cltx:'eg', cltv:'gv', clth:'gh', snow:'sn', blown:'bl'};
DC.wallN = function(n){return Math.round(n*10)/10};
DC.wallPts = function(pts, Y){return pts.map(function(q){return DC.wallN(q[0])+','+DC.wallN(Y(q[1]))}).join(' ')};
// The looped line that stands for batt or mineral wool, filling a box; clipped to the shape by the caller.
DC.wallLoops = function(b, u, tight){
  var w = b[2]-b[0], h = b[3]-b[1], up = h>=w, L = up?h:w, D = up?w:h;
  var step = Math.max(3.2*u, Math.min(D*(tight?.28:.36), 9*u)), n = Math.max(2, Math.round(L/step)), s = L/n, lo = D*.1, hi = D*.9;
  var P = function(a, c){return up ? DC.wallN(b[0]+c)+' '+DC.wallN(b[1]+a) : DC.wallN(b[0]+a)+' '+DC.wallN(b[1]+c)};
  var d = 'M'+P(0, lo), at = lo;
  for(var i=0;i<n;i++){ var to = at===lo?hi:lo, y0 = i*s; d += tight ? 'L'+P(y0+s, to) : 'C'+P(y0+s*1.25, at)+' '+P(y0-s*.25, to)+' '+P(y0+s, to); at = to; }
  return d;
};
DC.wallShape = function(e, i, k, u, Y){
  var pts = e.t==='p' ? e.pts : [[e.x,e.y],[e.x+e.w,e.y],[e.x+e.w,e.y+e.h],[e.x,e.y+e.h]];
  var P = DC.wallPts(pts, Y), out = '<polygon class="w-'+e.m+'" points="'+P+'"/>', h = DC.WALL_HATCH[e.m];
  if(h) out += '<polygon class="w-hatch" points="'+P+'" fill="url(#'+k+h+')"/>';
  if(e.m==='batt'||e.m==='mineral'||e.m==='fire'||e.m==='rod'){
    if(e.m==='rod') return out;
    var xs = pts.map(function(q){return q[0]}), ys = pts.map(function(q){return Y(q[1])});
    var b = [Math.min.apply(0,xs), Math.min.apply(0,ys), Math.max.apply(0,xs), Math.max.apply(0,ys)], c = k+'c'+i;
    out += '<clipPath id="'+c+'"><polygon points="'+P+'"/></clipPath><path class="w-loop" clip-path="url(#'+c+')" d="'+DC.wallLoops(b, u, e.m!=='batt')+'"/>';
  }
  if(e.m==='wood' && e.t==='r' && Math.max(e.w,e.h) < 7*Math.min(e.w,e.h))   // framing cut across the grain: the usual X
    out += '<path class="w-x" d="M'+DC.wallN(e.x)+' '+DC.wallN(Y(e.y))+'L'+DC.wallN(e.x+e.w)+' '+DC.wallN(Y(e.y+e.h))+'M'+DC.wallN(e.x+e.w)+' '+DC.wallN(Y(e.y))+'L'+DC.wallN(e.x)+' '+DC.wallN(Y(e.y+e.h))+'"/>';
  return out;
};
// Smooth line through points (for answer paths), or straight where o.straight.
DC.wallPath = function(pts, Y, straight){
  var q = pts.map(function(a){return [a[0], Y(a[1])]}), f = DC.wallN;
  if(straight || q.length<3) return 'M'+q.map(function(a){return f(a[0])+' '+f(a[1])}).join('L');
  var d = 'M'+f(q[0][0])+' '+f(q[0][1]);
  for(var i=1;i<q.length-1;i++){      // round each corner by up to 14 mm
    var a = q[i-1], b = q[i], c = q[i+1];
    var r1 = Math.hypot(b[0]-a[0], b[1]-a[1]), r2 = Math.hypot(c[0]-b[0], c[1]-b[1]), r = Math.min(14, r1/2, r2/2);
    d += 'L'+f(b[0]-(b[0]-a[0])/r1*r)+' '+f(b[1]-(b[1]-a[1])/r1*r)+'Q'+f(b[0])+' '+f(b[1])+' '+f(b[0]+(c[0]-b[0])/r2*r)+' '+f(b[1]+(c[1]-b[1])/r2*r);
  }
  var z = q[q.length-1]; return d+'L'+f(z[0])+' '+f(z[1]);
};
DC.wallArrow = function(pts, u, Y, cls){
  var b = pts[pts.length-1], a = pts[pts.length-2], x = b[0], y = Y(b[1]), t = Math.atan2(y-Y(a[1]), x-a[0]), s = 9*u;
  var P = function(r, o){return DC.wallN(x+Math.cos(t+o)*r)+','+DC.wallN(y+Math.sin(t+o)*r)};
  return '<polygon class="'+cls+'" points="'+P(s*.6,0)+' '+P(s*.75,2.4)+' '+P(s*.75,-2.4)+'"/>';
};
// o: {answer, key, trace, thumb, uid}
DC.wallSvg = function(s, o){
  o = o || {};
  var v = s.view, u = v[2]/343*(v[3]>v[2] ? Math.max(1, v[3]/v[2]*.98) : 1), k = 'w'+(o.uid||'')+s.id+'-', Y = function(y){return v[1]*2+v[3]-y};
  var lines = '', shapes = '', words = '';
  s.els.forEach(function(e, i){
    if(e.t==='l') lines += '<polyline class="wl wl-'+e.m+'" points="'+DC.wallPts(e.pts, Y)+'"/>';
    else if(e.t==='x'){ if(!o.thumb) words += '<text class="w-text'+(e.big?' big':'')+'" x="'+e.x+'" y="'+Y(e.y)+'" font-size="'+DC.wallN((e.big?17:10.5)*u)+'">'+esc(e.s)+'</text>'; }
    else if(e.over) lines += DC.wallShape(e, i, k, u, Y);
    else shapes += DC.wallShape(e, i, k, u, Y);
  });
  var top = '';
  if(o.answer){
    if(s.zone) top += '<polygon class="w-zone" points="'+DC.wallPts(s.zone, Y)+'"/>';
    (s.fault||[]).forEach(function(q){ top += '<path class="w-fault" d="'+DC.wallPath(q, Y)+'"/>'+DC.wallArrow(q, u*.8, Y, 'w-faulthead') });
    s.answer.forEach(function(a){ var d = DC.wallPath(a.pts, Y, a.arrow===0);
      top += '<path class="w-halo" d="'+d+'"/><path class="w-ans" d="'+d+'"/>'+(a.arrow===0?'':DC.wallArrow(a.pts, u, Y, 'w-anshead')) });
  }
  if(o.key) s.key.forEach(function(q, i){
    var x = q[1], y = Y(q[2]), tx = q[3], ty = Y(q[4]), far = Math.hypot(tx-x, ty-y) > 9*u;
    top += (far?'<path class="w-lead" d="M'+x+' '+y+'L'+tx+' '+ty+'"/><circle class="w-dot" cx="'+tx+'" cy="'+ty+'" r="'+DC.wallN(1.9*u)+'"/>':'')+
      '<circle class="w-num" cx="'+x+'" cy="'+y+'" r="'+DC.wallN(8*u)+'"/><text class="w-numt" x="'+x+'" y="'+DC.wallN(y+3.7*u)+'" font-size="'+DC.wallN(10.5*u)+'">'+(i+1)+'</text>';
  });
  var cl = '<clipPath id="'+k+'v"><rect x="'+v[0]+'" y="'+v[1]+'" width="'+v[2]+'" height="'+v[3]+'"/></clipPath>';
  return '<svg class="wsec'+(o.thumb?' thumb':'')+'" viewBox="'+v[0]+' '+v[1]+' '+v[2]+' '+v[3]+'" preserveAspectRatio="xMidYMid meet" role="img" aria-label="'+esc('Section: '+s.title+'. '+s.assembly)+'">'+
    '<defs>'+DC.wallDefs(k, u)+cl+'</defs><g clip-path="url(#'+k+'v)">'+shapes+lines+words+'</g>'+(o.trace?DC.wallTraceSvg(s, o.trace):'')+top+(o.live?'<g id="wtrace"></g>':'')+'</svg>';
};
DC.wallTraceSvg = function(s, tr){
  var v = s.view;
  return (tr||[]).map(function(q){return '<polyline class="w-you" points="'+q.map(function(a){return DC.wallN(v[0]+a[0]*v[2])+','+DC.wallN(v[1]+a[1]*v[3])}).join(' ')+'"/>'}).join('');
};

// ------------------------------------------------------------------ tracing
// Points are stored 0..1 across the drawing (x to the right, y down), thinned as he draws.
DC.wallThin = function(pts){
  var out = [], min = .012;
  pts.forEach(function(p){ var a = out[out.length-1]; if(!a || Math.hypot(p[0]-a[0], p[1]-a[1])>=min) out.push(p) });
  while(out.length>DC.WALL_MAX_PTS){ min *= 1.3; out = out.filter(function(p, i){return i===0||i===out.length-1||i%2===0}) }
  return out;
};
DC.wallBind = function(svg, s, st){
  var g = svg.querySelector('#wtrace'), cur = null, id = null;
  var draw = function(){ g.innerHTML = DC.wallTraceSvg(s, st.tr.concat(cur?[cur]:[])) };
  var at = function(ev){
    var r = svg.getBoundingClientRect(), v = s.view, k = Math.min(r.width/v[2], r.height/v[3]);
    var x = (ev.clientX-r.left-(r.width-v[2]*k)/2)/(v[2]*k), y = (ev.clientY-r.top-(r.height-v[3]*k)/2)/(v[3]*k);
    var c = function(n){return Math.round(Math.max(0, Math.min(1, n))*1000)/1000}; return [c(x), c(y)];
  };
  svg.addEventListener('pointerdown', function(ev){
    if(cur || st.tr.length>=DC.WALL_MAX_STROKES || (ev.button!=null && ev.button>0)) return;
    ev.preventDefault(); id = ev.pointerId; cur = [at(ev)]; try{svg.setPointerCapture(id)}catch(e){}
  });
  svg.addEventListener('pointermove', function(ev){
    if(!cur || ev.pointerId!==id) return; ev.preventDefault();
    var p = at(ev), a = cur[cur.length-1]; if(Math.hypot(p[0]-a[0], p[1]-a[1])>=.006){ cur.push(p); draw(); }
  });
  var end = function(ev){ if(!cur || ev.pointerId!==id) return; var q = DC.wallThin(cur); cur = null; if(q.length>1) st.tr.push(q); draw(); DC.wallButtons(st); };
  svg.addEventListener('pointerup', end); svg.addEventListener('pointercancel', end);
  draw();
};
DC.wallHas = function(st){return !!(st.tr.length || (st.text||'').trim())};
DC.wallButtons = function(st){
  var b = document.getElementById('next'), c = document.getElementById('wclear');
  if(b) b.disabled = !DC.wallHas(st); if(c) c.hidden = !st.tr.length;
};

// ------------------------------------------------------------------ Study
DC.wallState = function(id){return {id:id, tr:[], text:'', shown:false, key:true}};
DC.wallPast = function(id){return DC.ev('wall').filter(function(e){return e.section===id})};
DC.wallsHtml = function(){
  var W = DC.WALLS.items; if(!W.length) return '';
  return '<div class="sig" id="walls" style="margin-top:18px"><p class="label">Wall sections</p>'+
    '<p class="small mute">One detail, one question: where does the load, water, air or heat go? Trace it with a finger. Typical cold-climate assemblies, not any real building.</p>'+
    '<div class="wcards">'+W.map(function(s){var done = DC.wallPast(s.id).length;
      return '<button type="button" class="wcard" data-act="wall" data-v="'+esc(s.id)+'">'+DC.wallSvg(s, {thumb:true, uid:'t'})+'<span class="nm">'+esc(s.title)+'</span><span class="small mute">'+DC.WALL_KINDS[s.kind]+(done?' · seen':'')+'</span></button>'}).join('')+'</div></div>';
};
DC.wallLinks = function(s){
  return (s.links||[]).filter(function(q){return DC.lib.byId[q[0]] && DC.M.revealed[q[0]]});
};
DC.renderWall = function(app, T){
  var st = T.wall, s = DC.WALLS.byId[st.id];
  if(!s){ T.wall = null; return DC.renderStudy(app) }
  var head = '<div class="pad drillhead"><button class="link" data-act="wallback">← '+(st.from==='today'?'Back to today':'Wall sections')+'</button><p class="label">'+esc(s.title)+' · '+DC.WALL_KINDS[s.kind]+'</p>'+
    '<p class="q">'+esc(s.q)+'</p></div>';
  if(!st.shown){
    var past = DC.wallPast(s.id);
    app.innerHTML = '<div class="drill wall">'+head+'<div class="wbox tracing">'+DC.wallSvg(s, {live:true})+'</div>'+
      '<div class="sheet"><p class="small mute">Trace it on the drawing, or say it in a line. <button class="link inl" id="wclear" data-act="wallclear"'+(st.tr.length?'':' hidden')+'>Clear my trace</button></p><p class="small mute">'+esc(s.assembly)+'</p>'+
      '<textarea class="field" id="walltext" rows="2" maxlength="600" aria-label="Your answer in a line" placeholder="Or type it (optional)">'+esc(st.text)+'</textarea>'+
      '<div class="row end"><button class="link" data-act="wallshow" data-v="skip">Just show me</button>'+DC.ui.next('Compare', DC.wallHas(st), 'wallshow')+'</div>'+
      (past.length?'<p class="small mute" style="margin-top:10px">Before: '+past.slice(-2).map(function(e){return esc(DC.fmtDay(e.day))+', '+((e.text||'').trim()?'“'+esc(e.text)+'”':'you traced it')}).join('; ')+'.</p>':'')+'</div></div>';
    DC.wallBind(app.querySelector('.wsec'), s, st);
    var ta = document.getElementById('walltext'); ta.oninput = function(){st.text = ta.value; DC.wallButtons(st)};
    return;
  }
  var links = DC.wallLinks(s), i = DC.WALLS.items.indexOf(s), nx = DC.WALLS.items[(i+1)%DC.WALLS.items.length];
  app.innerHTML = '<div class="drill wall">'+head+'<div class="wbox">'+DC.wallSvg(s, {answer:true, key:st.key, trace:st.tr})+'</div>'+
    '<div class="sheet"><p class="small wleg">'+(st.tr.length?'<span class="wl-y">Yours</span> ':'')+'<span class="wl-a">'+({load:'The load', water:'The water', air:s.id==='parapet'?'The air barrier':'The air, and the line that stops it', heat:'The heat'}[s.kind])+'</span>'+(s.fault&&s.fault.length?' <span class="wl-f">'+esc(s.faultLabel||'When it goes wrong')+'</span>':'')+(s.zoneLabel?' <span class="wl-z">'+esc(s.zoneLabel)+'</span>':'')+'</p>'+
    (st.text.trim()?'<p class="prose">You: “'+esc(st.text.trim())+'”</p>':'')+
    '<p class="prose">'+esc(s.why)+'</p>'+
    '<div class="wkeybox"><button class="link" aria-expanded="'+!!st.key+'" data-act="wallkey">'+(st.key?'Hide the labels':'Label the layers')+'</button>'+
    (st.key?'<ol class="wkey small">'+s.key.map(function(q){return '<li>'+esc(q[0])+'</li>'}).join('')+'</ol>':'')+'</div>'+
    '<ul class="notes prose"><li><span class="label">What usually goes wrong</span>'+esc(s.wrong)+'</li><li><span class="label">What it does to what you see</span>'+esc(s.design)+'</li></ul>'+
    (links.length?'<div class="sig"><p class="label">In your buildings</p>'+links.map(function(q){var vid = DC.lib.view[q[1]]?q[1]:DC.lib.byId[q[0]].hero.vid;
      return '<button type="button" class="wlink" data-act="wallstudy" data-v="'+esc(q[0])+'">'+DC.ui.img(vid,{lazy:true})+'<span><b>'+esc(DC.lib.byId[q[0]].name)+'</b><span class="small">'+esc(q[2])+'</span></span></button>'}).join('')+
      '<p class="small mute">For the edge you can see. Their real details may well differ.</p></div>':'')+
    '<p class="small mute">A generic teaching detail, drawn to scale except that membranes, flashings and fasteners are thickened. Not a real building’s detail and not for construction. Drafted by Claude.</p>'+
    '<div class="sig"><p class="label">Sources</p>'+s.sources.map(function(q){return '<p class="small"><a href="'+esc(q[1])+'" target="_blank" rel="noopener">'+esc(q[0])+'</a></p>'}).join('')+'</div>'+
    '<div class="row end wstatic"><button class="link" data-act="wall" data-v="'+esc(nx.id)+'">Next: '+esc(nx.title)+'</button>'+DC.ui.next('Done', true, 'wallback')+'</div></div></div>';
};
DC.act.wall = function(v, el){
  if(!DC.WALLS.byId[v]) return;
  var from = DC.tab==='today' ? 'today' : ((DC.T.study.wall||{}).from||null);
  DC.tab = 'study'; DC.T.study = {wall:Object.assign(DC.wallState(v), {from:from})};
  DC.render(); window.scrollTo(0,0);
};
DC.act.wallclear = function(){DC.T.study.wall.tr = []; DC.render()};
DC.act.wallkey = function(){var st = DC.T.study.wall; st.key = !st.key; DC.render()};
DC.act.wallshow = function(){
  var st = DC.T.study.wall; if(!st || st.shown) return;
  if(DC.wallHas(st)){ DC.log('wall', {section:st.id, trace:st.tr, text:st.text.trim()}); DC.save(); }
  st.shown = true; DC.render(); window.scrollTo(0,0);
};
DC.act.wallback = function(){
  var st = DC.T.study.wall; DC.T.study = {};
  if(st && st.from==='today'){ DC.tab = 'today'; DC.render(); window.scrollTo(0,0); return }
  DC.render(); var w = document.getElementById('walls'); if(w) w.scrollIntoView(); else window.scrollTo(0,0);
};
DC.act.wallstudy = function(pid){ if(DC.lib.byId[pid] && DC.M.revealed[pid]){ DC.T.study = {}; DC.act.study(pid) } };
// One quiet line on the reveal of a linked building, once he has given his final rating. Never required.
DC.wallOffer = function(pid){
  var s = DC.WALLS.items.filter(function(x){return (x.links||[]).some(function(q){return q[0]===pid}) && !DC.wallPast(x.id).length})[0];
  return s ? '<button class="link" data-act="wall" data-v="'+esc(s.id)+'">An extra: '+esc(s.title.charAt(0).toLowerCase()+s.title.slice(1))+', in section</button>' : '';
};
if(typeof WALLS!=='undefined') DC.wallIndex(WALLS);

// ------------------------------------------------------------------ import check (used by DC.cleanEvent)
DC.cleanWall = function(e){
  if(typeof e.section!=='string' || !/^[a-z0-9-]{2,30}$/.test(e.section)) return null;
  if(e.text!=null && (typeof e.text!=='string' || e.text.length>2000)) return null;
  var ok = function(p){return Array.isArray(p) && p.length===2 && p.every(function(n){return typeof n==='number' && n>=0 && n<=1})};
  var raw = Array.isArray(e.trace) ? e.trace : [];
  var tr = raw.filter(function(q){return Array.isArray(q) && q.length>1 && q.length<=DC.WALL_MAX_PTS && q.every(ok)}).slice(0, DC.WALL_MAX_STROKES);
  if(!tr.length && !(e.text||'').trim()) return null;
  return (Array.isArray(e.trace) && tr.length===raw.length) ? e : Object.assign({}, e, {trace:tr});
};
