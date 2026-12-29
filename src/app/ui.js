// ui.js: small rendering helpers shared by the session and the tabs.
DC.ui = {};
var esc = DC.esc;

// An image. Blind images carry only alt_blind and a hashed src: nothing names the building.
DC.ui.img = function(vid, o){
  o = o || {}; var v = DC.lib.view[vid]; if(!v || !IMG[vid]) return '';
  var alt = o.blind ? v.alt_blind : (v.alt || v.alt_blind);
  var wh = v.w&&v.h ? ' width="'+v.w+'" height="'+v.h+'"' : '';
  return '<img src="'+esc(IMG[vid])+'" alt="'+esc(alt)+'"'+wh+(o.lazy?' loading="lazy"':'')+(o.cls?' class="'+o.cls+'"':'')+(o.style?' style="'+o.style+'"':'')+' draggable="false">';
};
DC.ui.credit = function(vid){
  var v = DC.lib.view[vid]; if(!v || !v.credit) return '';
  var c = v.credit, commons = /commons\.wikimedia/.test(c.page||'');
  return '<div class="credit">Photo: '+esc(c.author||'unknown')+', '+(c.page?'<a href="'+esc(c.page)+'" target="_blank" rel="noopener">'+esc(c.lic)+'</a>':esc(c.lic))+(commons?', via Wikimedia Commons':'')+'</div>';
};
// 7-step Pulse row, values -3..3. `val` selected; `tick` a faint marker (e.g. the blind value).
DC.ui.pulse = function(name, val, tick){
  var b = '';
  for(var p=-3;p<=3;p++){
    var cls = (val===p?'on ':'')+(tick!=null&&Math.round(tick)===p&&val!==p?'tick ':'')+(p===0?'mid':'');
    b += '<button type="button" class="'+cls+'" data-act="'+name+'" data-v="'+p+'" aria-pressed="'+(val===p)+'" aria-label="'+DC.ui.pulseWord(p)+'">'+'</button>';
  }
  return '<div class="pulse" role="group" aria-label="Where are you?">'+b+'</div><div class="pulse-ends"><span>◂ lean back</span><span>flat</span><span>lean in ▸</span></div>';
};
// What the Pulse means: said outright for the first few, then kept behind a small "What's this?".
DC.ui.PULSE_HELP = '<b>Lean back</b>: it pushes you away. <b>Flat</b>: not much happens. <b>Lean in</b>: it draws you closer. Gut reaction, no right answer.';
DC.ui.pulseHelp = function(before){
  if(before==null) before = DC.ev('pulse').filter(function(e){return e.ctx==='sort'||e.ctx==='blind'}).length;
  return before<3 ? '<p class="small mute" style="margin:6px 0 0">'+DC.ui.PULSE_HELP+'</p>'
    : '<details class="more small"><summary>What’s this?</summary><p class="mute" style="margin:0 0 6px">'+DC.ui.PULSE_HELP+'</p></details>';
};
// The five axes in plain words: [first end, second end], each {def, ex: a building in the library, named only once met}.
DC.AXIS_HELP = [
  [{def:'Looks thin and open: glass, slender frames, little visible weight. About weight, not daylight.', ex:'farnsworth'},
   {def:'Looks heavy and solid: thick walls, deep openings, weight you can feel.', ex:'pantheon'}],
  [{def:'Few moves, quietly made. The building holds back.', ex:'seagram'},
   {def:'Bold shapes and strong gestures. The building performs.', ex:'sydney'}],
  [{def:'Ruled by straight lines, grids and pure shapes.', ex:'savoye'},
   {def:'Curved, bent or grown-looking; it follows land, body or flow more than a grid.', ex:'cmh'}],
  [{def:'Sized and detailed for one person or a few; the body sets the measure.', ex:'barragan'},
   {def:'Sized for a crowd, a city or the ages; it can make you feel small.', ex:'pantheon'}],
  [{def:'Precise, factory-made parts: steel, glass, panels, repeated joints.', ex:'bio'},
   {def:'Shows the hand: stone, brick, timber or rough concrete, with the marks of making.', ex:'thoronet'}]
];
DC.ui.axisHelp = function(i){
  return DC.AXIS_HELP[i].map(function(h,j){var p=DC.M.revealed[h.ex]&&DC.lib.byId[h.ex];
    return '<p class="small" style="margin:0 0 6px"><b>'+esc(DC.AXES[i][j])+'</b>: '+esc(h.def)+(p?' <span class="mute">Example: '+esc(p.name)+'.</span>':'')+'</p>'}).join('');
};
// Two photos each way behind a lean, still blind: the views he rated.
DC.ui.leanPhotos = function(m, a){
  var side=function(s, sign){return s.rows.filter(function(x){return x.y*sign>0&&m.byPid[x.pid]&&m.byPid[x.pid].all.length}).slice(0,2).map(function(x){
    var e=m.byPid[x.pid].all[0];
    return '<figure>'+DC.ui.img(e.view,{blind:true})+'<figcaption class="small">'+(sign>0?a.pole:a.other)+', '+DC.fmtPulse(e.p)+'</figcaption></figure>'}).join('')};
  return '<div class="ts-strip" style="grid-template-columns:repeat(4,minmax(0,1fr))">'+side(a.liked,1)+side(a.less,-1)+'</div>';
};
// The eight lenses in plain words, for the Why step.
DC.LENS_HELP = {form:'the overall shape and bulk, and how the volumes sit together', order:'what lines up, repeats or dominates, and how the parts are sized to each other',
  space:'the rooms and voids, and how you would move from one to the next', light:'where daylight comes in and what it does to surfaces and mood',
  tectonics:'what it is made of and how the pieces are put together, so you can read how it stands up', site:'how it meets the ground, the climate and its neighbours',
  use:'who it is for, and what a day in it would be like', atmos:'the mood, and what it seems to stand for'};
DC.ui.lensHelp = function(){
  return '<ul class="notes small">'+Object.keys(DC.LENSES).map(function(k){return '<li><b>'+esc(DC.LENS_LONG[k])+'</b>: '+esc(DC.LENS_HELP[k])+'.</li>'}).join('')+'</ul>';
};
DC.ui.pulseWord = function(p){return ({'-3':'lean back, strongly','-2':'lean back','-1':'lean back a little','0':'flat','1':'lean in a little','2':'lean in','3':'lean in, strongly'})[String(p)]};
DC.ui.leanPhrase = function(p){if(p==null)return '';if(p>=1)return 'You leaned in ('+DC.fmtPulse(p)+').';if(p<=-1)return 'You leaned back ('+DC.fmtPulse(p)+').';return 'You stayed flat (0).'};
DC.ui.chips = function(act, items, sel, o){
  o = o || {};
  return '<div class="chips'+(o.scroll?' scroller':'')+(o.grid?' grid':'')+'"'+(o.label?' role="group" aria-label="'+esc(o.label)+'"':'')+'>'+items.map(function(it){
    var k = it[0], on = Array.isArray(sel) ? sel.indexOf(k)>=0 : sel===k;
    return '<button type="button" class="chip'+(o.sm?' sm':'')+(on?' on':'')+'" data-act="'+act+'" data-v="'+esc(k)+'" aria-pressed="'+on+'">'+esc(it[1])+'</button>';
  }).join('')+'</div>';
};
// "How does this make you feel?": up to three feeling chips (a 4 x 4 grid, one loose group per row),
// an optional line in his own words, and "Nothing much", which answers and moves on in one tap.
// o: {feels:[], text, act ('feel'), input ('feeltext'), none ('feelnone'), next ('feelnext'),
//     nextLabel, label, q, lead (html above the chips), noNext}
DC.ui.feel = function(o){
  var sel = o.feels||[], can = !!(sel.length || (o.text||'').trim());
  return (o.label?'<p class="label">'+esc(o.label)+'</p>':'')+'<p class="q">'+esc(o.q||'How does this make you feel?')+'</p>'+(o.lead||'')+
    DC.ui.chips(o.act||'feel', DC.FEELS.map(function(f){return [f[0], f[0]]}), sel, {sm:true, grid:true, label:'Feelings, up to three'})+
    '<input class="field" style="margin-top:8px" data-in="'+(o.input||'feeltext')+'" enterkeyhint="done" autocomplete="off" placeholder="In your words… (optional)" value="'+esc(o.text||'')+'">'+
    (o.noNext ? '' : '<div class="row end"><button class="link" data-act="'+(o.none||'feelnone')+'">Nothing much</button>'+DC.ui.next(o.nextLabel||'Next', can, o.next||'feelnext')+'</div>');
};
// Toggle a feeling in a list, at most DC.FEEL_MAX (a fourth replaces the oldest).
DC.feelToggle = function(list, v){
  list = (list||[]).slice(); var i = list.indexOf(v);
  if(i>=0) list.splice(i,1); else { if(list.length>=DC.FEEL_MAX) list.shift(); list.push(v); }
  return list;
};
// The image area of a step. o.fit: px the sheet below needs, so the image shrinks to leave the
// controls on screen; o.short / o.cls2 ('shorter', 'pressable'): fixed caps; o.attrs: extra attributes.
DC.ui.stage = function(inner, o){
  o = o || {};
  var cls = 'stage'+(o.fit?' fit':'')+(o.short?' short':'')+(o.cls2?' '+o.cls2:'');
  return '<div class="'+cls+'"'+(o.fit?' style="--fit:'+(+o.fit)+'px"':'')+(o.attrs||'')+'>'+inner+'</div>';
};
DC.ui.next = function(label, enabled, act){
  return '<button type="button" class="btn" id="next" data-act="'+(act||'next')+'"'+(enabled===false?' disabled':'')+'>'+esc(label||'Next')+'</button>';
};
// Show at most `max` words; the rest goes behind "more".
DC.ui.budget = function(blocks, max){
  var used = 0, vis = [], rest = [];
  blocks.forEach(function(b){
    var n = DC.words(b.text);
    if(!rest.length && (used + n <= max || !vis.length)) { vis.push(b); used += n; }
    else rest.push(b);
  });
  var li = function(b){return '<li class="'+(b.mine?'mine':'')+'"><span class="label">'+esc(b.label)+(b.mine?' · you named this':'')+'</span>'+esc(b.text)+'</li>'};
  return '<ul class="notes prose">'+vis.map(li).join('')+'</ul>'+(rest.length?'<details class="more"><summary>more</summary><ul class="notes prose">'+rest.map(li).join('')+'</ul></details>':'');
};
// "My take": Claude's short opinion on a precedent (`take`). Split into a lead of whole sentences
// (at most `max` words, but always the first sentence) and the rest, which goes behind "more".
DC.takeSplit = function(text, max){
  var parts = (text||'').trim().replace(/([.!?])\s+(?=[A-Z“"‘'(])/g, '$1\u0001').split('\u0001'), s = [];
  parts.forEach(function(x){ if(s.length && /\b(St|Dr|Mr|Mrs|Ms|Mt)\.$/.test(s[s.length-1])) s[s.length-1] += ' '+x; else s.push(x); });
  var lead = [], n = 0;
  s.forEach(function(x, i){ var w = DC.words(x); if(i===0 || (lead.length===i && n+w<=max)){lead.push(x); n+=w} });
  return {lead:lead.join(' '), rest:s.slice(lead.length).join(' ')};
};
// What a building cost, what went wrong and how it handles winter. Only sourced facts are stored,
// so a missing line means unknown.
DC.CONSEQUENCE = [['cost','What it cost'],['trouble','What went wrong'],['winter','In winter']];
DC.consequences = function(p){
  var c = p.consequence || {};
  return DC.CONSEQUENCE.filter(function(x){return c[x[0]]}).map(function(x){return {label:x[1], text:c[x[0]].text, src:c[x[0]].src}});
};
DC.ui.take = function(text, max){
  var t = max ? DC.takeSplit(text, max) : {lead:text, rest:''};
  return '<div class="take"><p class="label">My take</p><p class="small mute takenote">Claude’s opinion: one reading, not the answer.</p>'+
    '<p class="prose">'+esc(t.lead)+'</p>'+(t.rest?'<details class="more"><summary>more</summary><p class="prose">'+esc(t.rest)+'</p></details>':'')+'</div>';
};
DC.ui.monthDots = function(day){
  var y=+day.slice(0,4), mo=+day.slice(5,7), n=new Date(Date.UTC(y,mo,0)).getUTCDate(), done={}, out='';
  DC.ev('day').forEach(function(e){if(e.complete)done[e.day]=1});
  for(var d=1; d<=n; d++){var k=day.slice(0,8)+DC.pad(d);out+='<i class="'+(done[k]?'on ':'')+(k===day?'now':'')+'" title="'+k+'"></i>'}
  return '<div class="month" aria-label="Days played this month">'+out+'</div>';
};
DC.ui.pname = function(pid, m){
  var p = DC.lib.byId[pid]; if(!p) return DC.isFind(pid) ? 'one of your finds' : 'a building';
  if(p.find){ var r = (m||DC.M).finds[pid]; return r && r.revealed && p.name ? 'your find, '+p.name : 'one of your finds'; }
  return (m||DC.M).revealed[pid] ? p.name : 'a building you haven’t met by name yet';
};
DC.ui.notice = function(){
  var n = [];
  if(!DC.storageOK) n.push('<p class="notice warn">This browser isn’t letting the game save progress here. You can still play, but nothing will be kept.</p>');
  else if(DC.saveError) n.push('<p class="notice warn">Couldn’t save. <button class="link" data-act="export">Export now</button> so nothing is lost.</p>');
  document.getElementById('notices').innerHTML = n.join('');
};

// Glossary: normalised to [{id, lens, a:{id,term,def}, b:{id,term,def}, note, src, aliases:{a,b}}].
DC.glossary = function(){
  if(DC._gloss) return DC._gloss;
  var g = (typeof GLOSS!=='undefined' && GLOSS) || null, pairs = [];
  try{
    var arr = Array.isArray(g) ? g : (g && Array.isArray(g.pairs) ? g.pairs : null);
    if(arr && arr.length && arr[0].a && arr[0].b){
      pairs = arr.filter(function(p){return p&&p.a&&p.b&&DC.LENSES[p.lens]});
    } else if(arr && arr.length && arr[0].term){
      var byId = {}; arr.forEach(function(t){byId[t.id]=t});
      var done = {};
      arr.forEach(function(t){
        if(done[t.id]) return;
        var c = byId[t.contrast] || arr.filter(function(x){return x.term===t.contrast})[0];
        if(!c || !DC.LENSES[t.lens]) return;
        done[t.id]=done[c.id]=1;
        pairs.push({id:t.id+'-'+c.id, lens:t.lens, a:{id:t.id,term:t.term,def:t.def}, b:{id:c.id,term:c.term,def:c.def}, src:t.src, aliases:{a:t.aliases||[], b:c.aliases||[]}});
      });
    }
  }catch(e){pairs = []}
  DC._gloss = {pairs: pairs.length ? pairs : DC.FALLBACK_PAIRS.map(function(p){return {id:p.id, lens:p.lens, a:{id:p.id+'-a',term:p.a.term,def:p.a.def}, b:{id:p.id+'-b',term:p.b.term,def:p.b.def}, aliases:{a:[],b:[]}, src:'built-in'}}), builtIn: !pairs.length};
  DC._gloss.term = {};
  DC._gloss.pairs.forEach(function(p){
    p.aliases = p.aliases || {a:[],b:[]};
    DC._gloss.term[p.a.id] = {pair:p, side:'a', t:p.a}; DC._gloss.term[p.b.id] = {pair:p, side:'b', t:p.b};
  });
  return DC._gloss;
};
// Words from the glossary (terms and aliases) found in free text, as term ids.
DC.matchTerms = function(text){
  if(!text) return [];
  var g = DC.glossary(), low = ' '+text.toLowerCase().replace(/[^a-z0-9\u00c0-\u024f\s-]/g,' ').replace(/\s+/g,' ')+' ', out = {};
  g.pairs.forEach(function(p){['a','b'].forEach(function(s){
    var words = [p[s].term].concat(p.aliases[s]||[]);
    words.forEach(function(w){w=(w||'').toLowerCase().trim(); if(w && low.indexOf(' '+w+' ')>=0) out[p[s].id]=1});
  })});
  return Object.keys(out);
};
// Anchor views for a term: views of buildings he has met whose reading mentions the term.
DC.anchors = function(termId, m){
  var t = DC.glossary().term[termId]; if(!t) return [];
  var words = [t.t.term].concat(t.pair.aliases[t.side]||[]).map(function(w){return (w||'').toLowerCase()}).filter(Boolean);
  var out = [];
  DC.lib.all.forEach(function(p){
    if(!m.revealed[p.id] || out.length>=3) return;
    var txt = [].concat(p.hero.ph||[], p.bf||[], p.notes||[]).map(function(x){return x[1]}).join(' ').toLowerCase();
    if(words.some(function(w){return txt.indexOf(w)>=0})) out.push(p.hero.vid);
  });
  return out;
};

// ------------------------------------------------------------------ view gallery
// A swipeable strip of a precedent's views (hero or read view first), used after the gut check
// (Why, the twist, Place it, the Reveal) and in Study. Before the reveal it is blind: hashed image
// names and alt_blind only, no captions and no credits (credits often name the architect, and their
// links name the building). The HTML depends only on (key, vids, blind, options), never on which
// slide is showing, so DC.paint keeps it (and its scroll position) across chip taps; the current
// slide is restored after a full repaint by DC.ui.galInit, from DC.ui.galGet(key).
DC.ui.galViews = function(p, first){
  var out = [first].filter(function(v){return v && DC.lib.view[v]});
  (p.views||[]).forEach(function(v){if(out.indexOf(v.vid)<0 && DC.lib.view[v.vid]) out.push(v.vid)});
  return out;
};
// o: {key, blind, h ('short' | 'shorter' | 'tall'), cap (captions + credits, only when not blind),
//     imgStyle(vid) -> {cls, style}, noopen, attrs}
DC.ui.photoNav = function(n, full){
  if(n<2) return '';
  var button = function(d, label){
    return '<button type="button" data-act="photoStep" data-v="'+d+'" aria-label="'+(d<0?'Previous':'Next')+' photo">'+label+'</button>';
  };
  return '<div class="photo-nav" role="group" aria-label="Photos">'+button(-1,'‹ Previous')+
    '<span class="'+(full?'vw-n':'gal-n')+'" aria-live="polite" aria-atomic="true">1/'+n+'</span>'+button(1,'Next photo ›')+'</div>';
};
DC.ui.photoCount = function(root,i,n){
  var nav=root.querySelector('.photo-nav'); if(!nav)return;
  var label=nav.querySelector('span'), value=(i+1)+'/'+n;
  if(label.textContent!==value) label.textContent=value;
  nav.firstElementChild.disabled=i===0;
  nav.lastElementChild.disabled=i===n-1;
};
DC.ui.finalActions = function(c, previous){
  var prompt=c.re==null?'<span class="rate-hint">Choose a final rating or</span><button type="button" class="keep-rating" data-act="keepRating">Keep '+DC.fmtPulse(previous)+'</button>':
    '<span class="small">Final rating <b>'+DC.fmtPulse(c.re)+'</b></span>';
  return '<div class="row end">'+prompt+DC.ui.next('Next', c.re!=null, 'reveal')+'</div>';
};
DC.ui.gallery = function(vids, o){
  o = o || {};
  var blind = !!o.blind, n = vids.length;
  var slides = vids.map(function(vid, i){
    var v = DC.lib.view[vid] || {}, st = o.imgStyle ? o.imgStyle(vid) || {} : {};
    var cap = (!blind && o.cap) ? '<figcaption>'+(v.caption?'<b>'+esc(v.caption)+'</b> ':'')+DC.ui.credit(vid).replace(/^<div class="credit">|<\/div>$/g,'')+'</figcaption>' : '';
    var acts = o.pin ? ' data-act="pin" data-v="'+esc(vid)+'"' : o.noopen ? '' : ' data-act="galopen" data-v="'+i+'" role="button" tabindex="0" aria-label="Photo '+(i+1)+' of '+n+', open full screen"';
    return '<figure class="gal-slide" data-vid="'+esc(vid)+'"><div class="gal-img'+(o.pin?' pinnable':o.noopen?'':' pressable')+'"'+acts+'>'+
      DC.ui.img(vid, {blind:blind, cls:st.cls, style:st.style, lazy:o.lazy&&i>0})+'</div>'+cap+'</figure>';
  }).join('');
  return '<div class="gal gal-'+(o.h||'short')+'" data-gal="'+esc(o.key||'g')+'" data-blind="'+(blind?1:0)+'"'+(o.attrs||'')+'>'+
    DC.ui.photoNav(n,false)+'<div class="gal-track" aria-label="'+(n>1?n+' photos, swipe for more':'Photo')+'">'+slides+'</div></div>';
};
// Evidence pins over gallery photos, drawn after a paint so the gallery's HTML (and its scroll
// position) never changes when a pin moves. Positions are fractions of the photo itself, placed
// from the <img> box (the photo is letterboxed inside .gal-img).
DC.ui.pinsDraw = function(root, pins){
  root = root || document;
  Array.prototype.forEach.call(root.querySelectorAll('.gal .pin'), function(x){x.parentNode.removeChild(x)});
  (pins||[]).forEach(function(q){
    var box = null;
    Array.prototype.forEach.call(root.querySelectorAll('.gal-slide'), function(s){if(!box && s.getAttribute('data-vid')===q.vid) box = s.querySelector('.gal-img')});
    if(!box) return;
    var sp = document.createElement('span'); sp.className = 'pin'; sp.setAttribute('data-x', q.x); sp.setAttribute('data-y', q.y);
    sp.innerHTML = '<i></i><b>'+esc(DC.LENSES[q.lens]||q.lens)+'</b>';
    box.appendChild(sp);
  });
  DC.ui.pinsLayout(root);
};
DC.ui.pinsLayout = function(root){
  Array.prototype.forEach.call((root||document).querySelectorAll('.gal .pin'), function(sp){
    var box = sp.parentNode, im = box.querySelector('img'); if(!im) return;
    var place = function(){
      sp.style.left = (im.offsetLeft + (+sp.getAttribute('data-x'))*im.offsetWidth)+'px';
      sp.style.top = (im.offsetTop + (+sp.getAttribute('data-y'))*im.offsetHeight)+'px';
      sp.classList.toggle('flip', (+sp.getAttribute('data-x')) > 0.7);
    };
    if(im.complete && im.offsetWidth) place(); else im.addEventListener('load', place, {once:true});
  });
};
// Which view a gallery shows: the daily read keeps it in the session, Study in its tab state.
DC.ui.galGet = function(key){
  if(key==='read') return DC.S && DC.S.cur && DC.S.cur.gv;
  if(key==='study') return DC.T && DC.T.study && DC.T.study.gv;
  return (DC.tmp.gal||{})[key];
};
DC.ui.galSet = function(key, vid){
  if(key==='read'){ if(DC.S && DC.S.cur) DC.S.cur.gv = vid; }
  else if(key==='study'){ if(DC.T && DC.T.study) DC.T.study.gv = vid; }
  else (DC.tmp.gal = DC.tmp.gal || {})[key] = vid;
};
DC.ui.galIndex = function(g){
  var t = g.querySelector('.gal-track'); if(!t || !t.clientWidth) return 0;
  return Math.max(0, Math.min(t.children.length-1, Math.round(t.scrollLeft / t.clientWidth)));
};
DC.ui.galPill = function(g, i){
  DC.ui.photoCount(g,i,g.querySelector('.gal-track').children.length);
};
// After a paint: show the remembered slide (instantly) and sync the counter.
DC.ui.galInit = function(root){
  Array.prototype.forEach.call((root||document).querySelectorAll('.gal'), function(g){
    var t = g.querySelector('.gal-track'), vid = DC.ui.galGet(g.getAttribute('data-gal')), i = 0;
    Array.prototype.forEach.call(t.children, function(s, j){if(s.getAttribute('data-vid')===vid) i = j});
    if(DC.ui.galIndex(g)!==i) t.scrollLeft = i * t.clientWidth;
    DC.ui.galPill(g, i);
  });
  DC.ui.pinsLayout(root);
};
// Jump a gallery to a view (e.g. the Subtract move just chosen).
DC.ui.galGo = function(key, vid){
  if(!vid) return;
  DC.ui.galSet(key, vid);
  var g = document.querySelector('.gal[data-gal="'+key+'"]'); if(!g) return;
  var t = g.querySelector('.gal-track'), i = -1;
  Array.prototype.forEach.call(t.children, function(s, j){if(s.getAttribute('data-vid')===vid) i = j});
  if(i<0) return;
  try{ t.scrollTo({left:i*t.clientWidth, behavior:DC.reducedMotion&&DC.reducedMotion()?'auto':'smooth'}) }catch(e){ t.scrollLeft = i*t.clientWidth }
  DC.ui.galPill(g, i);
};
DC.ui.galStep = function(g, d){
  var t = g.querySelector('.gal-track'), i = Math.max(0, Math.min(t.children.length-1, DC.ui.galIndex(g)+d));
  var key=g.getAttribute('data-gal'), vid=t.children[i].getAttribute('data-vid');
  t.scrollLeft=i*t.clientWidth;
  DC.ui.galPill(g,i);
  if(DC.ui.galGet(key)!==vid){
    DC.ui.galSet(key,vid);
    if(DC.onGalChange) DC.onGalChange(key,vid);
  }
};
// Scroll handler (bound once in main.js, capture phase): counter now, state when the swipe settles.
DC.ui.galScroll = function(ev){
  var t = ev.target; if(!t || !t.classList || !t.classList.contains('gal-track')) return;
  var g = t.parentNode, i = DC.ui.galIndex(g);
  t.__scrollT = Date.now();
  DC.ui.galPill(g, i);
  clearTimeout(t.__settle);
  t.__settle = setTimeout(function(){
    var key = g.getAttribute('data-gal'), vid = t.children[DC.ui.galIndex(g)].getAttribute('data-vid');
    if(DC.ui.galGet(key)===vid) return;
    DC.ui.galSet(key, vid);
    if(DC.onGalChange) DC.onGalChange(key, vid);
  }, 140);
};

// Full-screen viewer: the gallery's own slides, with swipe, pinch and pan (double-tap toggles a
// 2.5x zoom). It sits outside #app, so painting the screen never touches it.
DC.ui.viewerOpen = function(g, start){
  DC.ui.viewerClose(true);
  var blind = g.getAttribute('data-blind')==='1', key = g.getAttribute('data-gal');
  var slides = Array.prototype.map.call(g.querySelectorAll('.gal-slide'), function(s){
    var im = s.querySelector('img'), c = im.cloneNode(false), fc = s.querySelector('figcaption');
    c.removeAttribute('style'); c.className = '';
    var d = document.createElement('div'); d.className = 'vw-slide'; d.setAttribute('data-vid', s.getAttribute('data-vid'));
    d.appendChild(c);
    if(!blind && fc){var cap = document.createElement('div'); cap.className = 'vw-cap'; cap.innerHTML = fc.innerHTML; d.appendChild(cap)}
    return d;
  });
  var v = document.createElement('div');
  v.className = 'viewer'; v.setAttribute('role','dialog'); v.setAttribute('aria-modal','true'); v.setAttribute('aria-label','Photos, full screen');
  v.innerHTML = '<div class="vw-track"></div><div class="vw-top">'+DC.ui.photoNav(slides.length,true)+'<button type="button" class="vw-x" aria-label="Close">&#x2715;&#xFE0E;</button></div>';
  var tr = v.querySelector('.vw-track');
  slides.forEach(function(s){tr.appendChild(s)});
  document.body.appendChild(v);
  document.documentElement.classList.add('vw-open');
  var W = function(){return tr.clientWidth||1};
  var idx = function(){return Math.max(0, Math.min(slides.length-1, Math.round(tr.scrollLeft/W())))};
  var z = {s:1, x:0, y:0};
  var cur = function(){return slides[idx()].querySelector('img')};
  var apply = function(){
    var im = cur(); if(!im) return;
    if(z.s<=1.01){z.s=1; z.x=0; z.y=0}
    var mx = Math.max(0, (im.offsetWidth*z.s - W())/2), my = Math.max(0, (im.offsetHeight*z.s - tr.clientHeight)/2);
    z.x = Math.max(-mx, Math.min(mx, z.x)); z.y = Math.max(-my, Math.min(my, z.y));
    im.style.transform = z.s===1 ? '' : 'translate('+z.x+'px,'+z.y+'px) scale('+z.s+')';
    v.classList.toggle('zoomed', z.s>1);
  };
  var reset = function(){var im=cur(); if(im) im.style.transform=''; z={s:1,x:0,y:0}; v.classList.remove('zoomed')};
  var count = function(){DC.ui.photoCount(v,idx(),slides.length)};
  tr.scrollLeft = start*W(); count();
  var last = start;
  tr.addEventListener('scroll', function(){var i=idx(); if(i!==last){Array.prototype.forEach.call(tr.querySelectorAll('img'), function(im){im.style.transform=''}); z={s:1,x:0,y:0}; v.classList.remove('zoomed'); last=i} count()});
  var zoomAt = function(s, px, py){
    var r = slides[idx()].getBoundingClientRect(), cx = r.left + r.width/2, cy = r.top + r.height/2;
    var k = s / z.s; z.x = (px - cx) - k*(px - cx - z.x); z.y = (py - cy) - k*(py - cy - z.y); z.s = s; apply();
  };
  // touch: pinch to zoom, one finger pans when zoomed, double-tap toggles
  var P = null, lastTap = 0;
  var dist = function(t){return Math.hypot(t[0].clientX-t[1].clientX, t[0].clientY-t[1].clientY)};
  var mid = function(t){return {x:(t[0].clientX+t[1].clientX)/2, y:(t[0].clientY+t[1].clientY)/2}};
  tr.addEventListener('touchstart', function(e){
    if(e.touches.length===2){P = {pinch:true, d0:dist(e.touches), s0:z.s, m0:mid(e.touches), x0:z.x, y0:z.y}; e.preventDefault()}
    else if(e.touches.length===1 && z.s>1){P = {pan:true, sx:e.touches[0].clientX, sy:e.touches[0].clientY, x0:z.x, y0:z.y}}
  }, {passive:false});
  tr.addEventListener('touchmove', function(e){
    if(!P) return;
    if(P.pinch && e.touches.length===2){
      e.preventDefault();
      var s = Math.max(1, Math.min(5, P.s0 * dist(e.touches)/P.d0)), m = mid(e.touches);
      var r = slides[idx()].getBoundingClientRect(), cx = r.left + r.width/2, cy = r.top + r.height/2, k = s/P.s0;
      z.s = s; z.x = (m.x - cx) - k*(P.m0.x - cx - P.x0); z.y = (m.y - cy) - k*(P.m0.y - cy - P.y0); apply();
    } else if(P.pan && e.touches.length===1){
      e.preventDefault(); z.x = P.x0 + e.touches[0].clientX - P.sx; z.y = P.y0 + e.touches[0].clientY - P.sy; apply();
    }
  }, {passive:false});
  tr.addEventListener('touchend', function(e){
    if(e.touches.length===0){
      if(P && P.pinch && z.s<1.1) reset();
      var t = e.changedTouches[0], now = Date.now();
      if(!P || !P.pinch){
        if(now-lastTap<300){ if(z.s>1) reset(); else zoomAt(2.5, t.clientX, t.clientY); lastTap = 0; e.preventDefault(); }
        else lastTap = now;
      }
      P = null;
    } else if(e.touches.length===1 && z.s>1) P = {pan:true, sx:e.touches[0].clientX, sy:e.touches[0].clientY, x0:z.x, y0:z.y};
  });
  v.addEventListener('gesturestart', function(e){e.preventDefault()});
  // mouse / trackpad: double-click toggles, ctrl+wheel (trackpad pinch) zooms, drag pans
  var touched = function(){return Date.now()-lastTap<600};
  tr.addEventListener('dblclick', function(e){if(touched())return; if(z.s>1) reset(); else zoomAt(2.5, e.clientX, e.clientY)});
  tr.addEventListener('wheel', function(e){if(!e.ctrlKey)return; e.preventDefault(); zoomAt(Math.max(1, Math.min(5, z.s*Math.exp(-e.deltaY/100))), e.clientX, e.clientY)}, {passive:false});
  var drag = null;
  tr.addEventListener('mousedown', function(e){if(z.s>1){drag={sx:e.clientX, sy:e.clientY, x0:z.x, y0:z.y}; e.preventDefault()}});
  window.addEventListener('mousemove', DC.tmp.vwMove = function(e){if(drag){z.x=drag.x0+e.clientX-drag.sx; z.y=drag.y0+e.clientY-drag.sy; apply()}});
  window.addEventListener('mouseup', DC.tmp.vwUp = function(){drag=null});
  v.querySelector('.vw-x').addEventListener('click', function(){DC.ui.viewerClose()});
  DC.tmp.viewer = {el:v, key:key, idx:idx, step:function(d){reset(); tr.scrollLeft = Math.max(0, Math.min(slides.length-1, idx()+d))*W(); count()}};
  try{v.querySelector('.vw-x').focus({preventScroll:true})}catch(e){}
};
// Closing hands the slide being looked at back to the gallery.
DC.ui.viewerClose = function(quiet){
  var V = DC.tmp.viewer; if(!V) return;
  var vid = null; try{ vid = V.el.querySelectorAll('.vw-slide')[V.idx()].getAttribute('data-vid') }catch(e){}
  V.el.parentNode && V.el.parentNode.removeChild(V.el);
  document.documentElement.classList.remove('vw-open');
  window.removeEventListener('mousemove', DC.tmp.vwMove); window.removeEventListener('mouseup', DC.tmp.vwUp);
  DC.tmp.viewer = null;
  if(quiet || !vid) return;
  var prev = DC.ui.galGet(V.key);
  DC.ui.galGo(V.key, vid);
  var g = document.querySelector('.gal[data-gal="'+V.key+'"]');
  if(g){var t=g.querySelector('.gal-track'); t.scrollLeft = DC.ui.galIndex(g)*t.clientWidth; Array.prototype.forEach.call(t.children, function(s,j){if(s.getAttribute('data-vid')===vid) t.scrollLeft = j*t.clientWidth})}
  if(prev!==vid && DC.onGalChange) DC.onGalChange(V.key, vid);
};
