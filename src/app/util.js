// util.js: shared constants and helpers. Plain ES2019-ish JS for older iOS Safari
// (no .at(), no ??=, no structuredClone, no class fields).
'use strict';
var DC = typeof DC !== 'undefined' ? DC : {};

DC.LENSES = {form:'Form', order:'Order', space:'Space', light:'Light', tectonics:'Tectonics', site:'Site', use:'Use', atmos:'Atmosphere'};
DC.LENS_LONG = {form:'Form and massing', order:'Order, hierarchy, proportion', space:'Space and sequence', light:'Light',
  tectonics:'Material and tectonics', site:'Site and context', use:'Use and life', atmos:'Atmosphere and meaning',
  context:'Site and context', moment:'Moment', idea:'Idea'};
DC.AXES = [['Light','Massive'],['Restrained','Expressive'],['Geometric','Organic'],['Intimate','Monumental'],['Machined','Handmade']];
DC.REGIONS = [['canada','Canada'],['usa','USA'],['latam','Latin America'],['europe','Europe'],['africa','Africa'],['mideast','Middle East'],['asia','Asia'],['oceania','Oceania']];
DC.REGION_NAME = {}; DC.REGIONS.forEach(function(r){DC.REGION_NAME[r[0]]=r[1]});
// Decade dial: value is the first year of the bucket; -1 = before 1750, 1750 = 1750-1899.
DC.DECADES = [[-1,'pre-1750'],[1750,'1750–1899']].concat([1900,1910,1920,1930,1940,1950,1960,1970,1980,1990,2000,2010,2020].map(function(d){return [d,d+'s']}));
DC.ERA_BANDS = [[1750,'before 1750'],[1900,'1750–1899'],[1945,'1900–1944'],[1976,'1945–1975'],[2000,'1976–1999'],[2020,'2000–2019'],[99999,'2020 on']];
DC.STUDIO_PROMPTS={
  defend:'Defend the decision you question most. Who benefits from it?',
  photo:'Swipe to another photograph. Which part of your response survives the change of view?',
  exception:'These earlier observations share a lens but your reactions differed. What explains the difference? You can reject the comparison.',
  draw:'Look away and sketch the section from memory. Which relationship was hardest to reconstruct?',
  inhabit:'Would you admire this space, spend a day here, or design it yourself? Where do those answers differ?'
};
DC.TWISTS = {defend:'Defend the building',photo:'Change the photograph',exception:'Find the exception',draw:'Draw from memory',inhabit:'Admire or inhabit',subtract:'Subtract', essence:'Essence in six', filter:'Filter', imagine:'Imagine being there'};
DC.FILTERS = {
  squint:{css:'blur(7px) contrast(1.15)', line:'Squint: detail gone, only mass and figure left.'},
  mono:{css:'grayscale(1) contrast(1.1)', line:'Mono: colour gone, only light, shadow and value.'},
  fragment:{css:'', line:'Fragment: one piece, close up. Material and joint.'},
  flip:{css:'', line:'Upside down: composition without meaning.'}
};
// Built-in opposites, one row per lens, used when src/glossary.json is absent.
DC.FALLBACK_PAIRS = [
  {id:'fb-form', lens:'form', a:{term:'closed form', def:'A compact, bounded mass you can read as one object.'}, b:{term:'open form', def:'A mass that breaks up, extends or lets space through it.'}},
  {id:'fb-order', lens:'order', a:{term:'symmetrical', def:'Balanced about an axis.'}, b:{term:'asymmetrical', def:'Balanced by unequal parts rather than mirroring.'}},
  {id:'fb-space', lens:'space', a:{term:'compression', def:'A low or narrow space that holds you in.'}, b:{term:'release', def:'The opening out that follows a compressed space.'}},
  {id:'fb-light', lens:'light', a:{term:'diffuse', def:'Soft, even light without hard shadows.'}, b:{term:'raking', def:'Low-angle light that skims a surface and shows its texture.'}},
  {id:'fb-tect', lens:'tectonics', a:{term:'stereotomic', def:'Built from mass: carved, cast or stacked heavy material.'}, b:{term:'tectonic', def:'Built from a frame: light members joined together.'}},
  {id:'fb-site', lens:'site', a:{term:'grounded', def:'Sits into or onto the land, heavy at the base.'}, b:{term:'lifted', def:'Held off the ground, touching it lightly.'}},
  {id:'fb-use', lens:'use', a:{term:'intimate', def:'Scaled to one person or a few.'}, b:{term:'public', def:'Scaled to a crowd, a city or an institution.'}},
  {id:'fb-atmos', lens:'atmos', a:{term:'serene', def:'Calm and still; asks little of you.'}, b:{term:'dramatic', def:'Charged and theatrical; asks for a reaction.'}}
];
DC.IMAGINE = {
  sound:['hushed','echoing','lively','wind or water'],
  temp:['cool','neutral','warm'],
  touch:['smooth','rough','soft','hard']
};

// "How does this make you feel?" (Rubin: the body speaks first). Sixteen plain words, in four loose
// rows of four: lift, settle, pull, push. `v` is a rough valence (+1 / 0 / -1), used only by the
// insights to spot mixed reactions; it is never shown as good or bad.
DC.FEELS = [
  ['awe',1],['joy',1],['lightness',1],['warmth',1],
  ['calm',1],['stillness',1],['intimacy',1],['reverence',1],
  ['curiosity',1],['nostalgia',0],['tension',0],['exposure',-1],
  ['unease',-1],['coldness',-1],['heaviness',-1],['boredom',-1]
];
DC.FEEL_V = {}; DC.FEELS.forEach(function(f){DC.FEEL_V[f[0]]=f[1]});
DC.FEEL_MAX = 3;
// "calm, curiosity and unease"
DC.andList = function(a){a=(a||[]).filter(Boolean);return a.length<=1?(a[0]||''):a.slice(0,-1).join(', ')+' and '+a[a.length-1]};
// A feel event (or session state) as words: chips first, then his own words in quotes.
DC.feelWords = function(f){
  if(!f) return '';
  if(f.none) return 'nothing much';
  var w = DC.andList(f.feels||[]), t = (f.text||'').trim();
  return w + (t ? (w?', ':'')+'“'+t+'”' : '');
};

DC.esc = function(s){return String(s==null?'':s).replace(/[&<>"']/g,function(c){return {'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]})};
DC.rng = function(seed){
  var h=1779033703^seed.length;
  for(var i=0;i<seed.length;i++){h=Math.imul(h^seed.charCodeAt(i),3432918353);h=h<<13|h>>>19}
  return function(){h=Math.imul(h^h>>>16,2246822507);h=Math.imul(h^h>>>13,3266489909);return((h^=h>>>16)>>>0)/4294967296};
};
DC.shuffle = function(a,r){a=a.slice();for(var i=a.length-1;i>0;i--){var j=Math.floor(r()*(i+1));var t=a[i];a[i]=a[j];a[j]=t}return a};
DC.pickWeighted = function(items, weights, r){
  var tot=0,i;for(i=0;i<weights.length;i++)tot+=Math.max(0,weights[i]);
  if(!(tot>0))return items[Math.floor(r()*items.length)];
  var x=r()*tot;for(i=0;i<items.length;i++){x-=Math.max(0,weights[i]);if(x<=0)return items[i]}
  return items[items.length-1];
};
DC.last = function(a){return a.length?a[a.length-1]:undefined};
DC.words = function(s){s=(s||'').trim();return s?s.split(/\s+/).length:0};
DC.mean = function(a){return a.length?a.reduce(function(s,x){return s+x},0)/a.length:0};
DC.median = function(a){if(!a.length)return 0;a=a.slice().sort(function(x,y){return x-y});var m=a.length>>1;return a.length%2?a[m]:(a[m-1]+a[m])/2};
DC.pad = function(n){return (n<10?'0':'')+n};

// Clock. Tests may set window.__DC_NOW (ms or ISO) to move time.
DC.now = function(){
  var o=(typeof window!=='undefined'&&window.__DC_NOW)||(typeof globalThis!=='undefined'&&globalThis.__DC_NOW);
  return o?new Date(o):new Date();
};
DC.ROLL_HOUR = 4;
// The game day rolls over at 04:00 local time.
DC.gameDay = function(d){d=new Date((d||DC.now()).getTime()-DC.ROLL_HOUR*3600e3);return d.getFullYear()+'-'+DC.pad(d.getMonth()+1)+'-'+DC.pad(d.getDate())};
DC.dayNum = function(day){var p=day.split('-');return Math.round(Date.UTC(+p[0],+p[1]-1,+p[2])/864e5)};
DC.addDays = function(day,n){var d=new Date((DC.dayNum(day)+n)*864e5);return d.getUTCFullYear()+'-'+DC.pad(d.getUTCMonth()+1)+'-'+DC.pad(d.getUTCDate())};
DC.weekday = function(day){return new Date(DC.dayNum(day)*864e5).getUTCDay()}; // 0 Sun .. 6 Sat
DC.MONTHS = ['Jan','Feb','Mar','Apr','May','Jun','Jul','Aug','Sep','Oct','Nov','Dec'];
DC.DOW = ['Sun','Mon','Tue','Wed','Thu','Fri','Sat'];
DC.fmtDay = function(day){if(typeof day!=='string')return '';var p=day.split('-');if(p.length!==3||!DC.MONTHS[+p[1]-1])return '';return (+p[2])+' '+DC.MONTHS[+p[1]-1]};
DC.fmtPulse = function(p){if(p==null)return '–';p=Math.round(p*10)/10;return (p>0?'+':p<0?'−':'')+Math.abs(p)};

DC.randId = function(n){
  n=n||10;var a='abcdefghijkmnopqrstuvwxyz23456789',s='',buf;
  try{buf=new Uint8Array(n);(typeof crypto!=='undefined'?crypto:require('crypto').webcrypto).getRandomValues(buf)}catch(e){buf=null}
  for(var i=0;i<n;i++)s+=a[(buf?buf[i]:Math.floor(Math.random()*256))%a.length];
  return s;
};
// Stable short hash, for deterministic ids of imported v2 data.
DC.hash = function(s){var h1=0xdeadbeef,h2=0x41c6ce57;for(var i=0;i<s.length;i++){var c=s.charCodeAt(i);h1=Math.imul(h1^c,2654435761);h2=Math.imul(h2^c,1597334677)}
  h1=Math.imul(h1^(h1>>>16),2246822507)^Math.imul(h2^(h2>>>13),3266489909);h2=Math.imul(h2^(h2>>>16),2246822507)^Math.imul(h1^(h1>>>13),3266489909);
  return (h2>>>0).toString(36)+(h1>>>0).toString(36)};

// Library indexes.
DC.lib = {};
DC.indexLibrary = function(LIB, IMG, month){
  var L = DC.lib; L.all=[]; L.byId={}; L.view={}; L.pidOf={};
  LIB.forEach(function(p){
    var views=(p.views||[]).filter(function(v){return IMG[v.vid]});
    if(!views.length)return;
    var hero=views.filter(function(v){return v.hero})[0];
    if(!hero)return; // phone build: hero missing means skip
    var q=Object.assign({},p,{views:views,hero:hero});
    q.released = !q.drop || !month || q.drop<=month;
    L.all.push(q);L.byId[q.id]=q;
    views.forEach(function(v){L.view[v.vid]=v;L.pidOf[v.vid]=q.id});
  });
  L.live = L.all.filter(function(p){return p.released});
  return L;
};
DC.eraBand = function(y){for(var i=0;i<DC.ERA_BANDS.length;i++)if(y<DC.ERA_BANDS[i][0])return DC.ERA_BANDS[i][1];return '?'};
DC.decadeOf = function(y){return y<1750?-1:y<1900?1750:Math.min(2020,Math.floor(y/10)*10)};
DC.decadeLabel = function(d){for(var i=0;i<DC.DECADES.length;i++)if(DC.DECADES[i][0]===d)return DC.DECADES[i][1];return String(d)};
// Placement error in years: 0 inside the bucket; else distance from the bucket's centre (as the spec's example).
DC.placeErr = function(year, d){
  if(d===-1)return year<1750?0:year-1750;
  if(d===1750)return (year>=1750&&year<1900)?0:(year<1750?1825-year:year-1825);
  if(year>=d&&year<d+10)return 0;
  return Math.abs(year-(d+5));
};

// ---- v4.2: finds and elevation drills (pure helpers, shared with tools/sim_schedule.js)
// A find (a photo he brought himself) is registered under the pid/vid 'f_<fid>'. Finds live in
// DC.lib.byId / view / pidOf (so the session can show them) but never in L.all or L.live, so pairs,
// the sort and the library scheduler can't pick them, and the model keeps them apart (m.finds).
DC.isFind = function(pid){return typeof pid==='string' && pid.slice(0,2)==='f_'};
DC.FIND_DUE = 21;      // days after saving before a find comes back blind
DC.FIND_GAP = 3;       // at most one find read every 3 days
// Which finds have a photo on this device: a small synchronous set ({fid:1}) kept in localStorage,
// so the plan (and so the schedule) is a pure function of the events plus this set.
DC.findPhotos = {};
// Elevation drills ("Your move", "Spot the edit"): src/elevations.json, inlined by the build as ELEV.
DC.ELEV = {};
DC.elevIndex = function(data){
  DC.ELEV = {};
  ((data && data.items) || []).forEach(function(it){ if(it && it.pid && it.move && it.els) DC.ELEV[it.pid] = it; });
  return DC.ELEV;
};
DC.elevFor = function(pid){return (pid && !DC.isFind(pid) && DC.ELEV[pid]) || null};
// Spot the edit: the other drawing moves the built value by edit.delta, up if that stays within max.
DC.elevEdited = function(it){
  var mv = it.move, d = (it.edit && it.edit.delta) || (mv.max-mv.min)/4;
  return mv.actual + d <= mv.max + 1e-9 ? mv.actual + d : mv.actual - d;
};
