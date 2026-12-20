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
DC.ui.pulseWord = function(p){return ({'-3':'lean back, strongly','-2':'lean back','-1':'lean back a little','0':'flat','1':'lean in a little','2':'lean in','3':'lean in, strongly'})[String(p)]};
DC.ui.leanPhrase = function(p){if(p==null)return '';if(p>=1)return 'You leaned in ('+DC.fmtPulse(p)+').';if(p<=-1)return 'You leaned back ('+DC.fmtPulse(p)+').';return 'You stayed flat (0).'};
DC.ui.chips = function(act, items, sel, o){
  o = o || {};
  return '<div class="chips'+(o.scroll?' scroller':'')+(o.grid?' grid':'')+'"'+(o.label?' role="group" aria-label="'+esc(o.label)+'"':'')+'>'+items.map(function(it){
    var k = it[0], on = Array.isArray(sel) ? sel.indexOf(k)>=0 : sel===k;
    return '<button type="button" class="chip'+(o.sm?' sm':'')+(on?' on':'')+'" data-act="'+act+'" data-v="'+esc(k)+'" aria-pressed="'+on+'">'+esc(it[1])+'</button>';
  }).join('')+'</div>';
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
DC.ui.monthDots = function(day){
  var y=+day.slice(0,4), mo=+day.slice(5,7), n=new Date(Date.UTC(y,mo,0)).getUTCDate(), done={}, out='';
  DC.ev('day').forEach(function(e){if(e.complete)done[e.day]=1});
  for(var d=1; d<=n; d++){var k=day.slice(0,8)+DC.pad(d);out+='<i class="'+(done[k]?'on ':'')+(k===day?'now':'')+'" title="'+k+'"></i>'}
  return '<div class="month" aria-label="Days played this month">'+out+'</div>';
};
DC.ui.pname = function(pid, m){
  var p = DC.lib.byId[pid]; if(!p) return 'a building';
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
