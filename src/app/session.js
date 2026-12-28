// session.js: the daily session and the first-run taste sort.
// Order (PLAN decision 1): Begin -> first-sight Pulse (+ "I know this") -> quiet look ->
// "Still there?" -> Feel ("How does this make you feel?") -> Why -> one twist -> Place it -> Reveal (unset re-Pulse) -> Then & now (when due)
// -> Flash (when due) -> Pair -> Close. State lives in DC.S and is written to its own key
// at every step boundary, so a reload resumes where it was.
DC.S = null;
DC.tmp = {};

DC.newSession = function(day){
  var m = DC.M, plan = DC.plan(day, DC.store.events, DC.lib, m, DC.store.settings.studio);
  return {v:4, mode:'daily', day:day, salt:DC.randId(8), plan:plan, steps:DC.sessionSteps(plan), i:0, phase:null, cur:{}, t0:null, phases:{}};
};
DC.sessionSteps = function(plan){
  var steps = ['begin'];
  if(plan.read) steps.push('read');
  if(plan.read && plan.drill) steps.push('drill');
  if(plan.thennow) steps.push('thennow');
  if(plan.flash) steps.push('flash');
  if(plan.pair) steps.push('pair');
  if(plan.look && plan.look.length) steps.push('look');
  steps.push('close');
  return steps;
};
DC.newSort = function(){
  var sp = DC.sortPlan(DC.store.device, DC.lib);
  return {v:4, mode:'sort', day:DC.gameDay(), salt:DC.randId(8), items:sp.items, pairs:sp.pairs, i:0, phase:'pulse', cur:{}, t0:Date.now()};
};
DC.step = function(){var S=DC.S;return S.mode==='daily'?S.steps[S.i]:'sort'};
// Log once per session step: a resumed step never writes the same event twice.
DC.logOnce = function(tag, k, payload){
  var id = DC.S.salt+'-'+tag;
  if(DC.ix.byId[id]) return DC.ix.byId[id];
  var e = Object.assign({id:id, sid:DC.S.salt, t:DC.now().toISOString(), day:DC.S.day, k:k}, payload||{});
  DC.store.events.push(e); DC.indexEvent(e);
  (DC.S.ids = DC.S.ids || []).push(id);
  return e;
};
DC.commit = function(){DC.save(); DC.saveSession(DC.S); DC.M = DC.model(DC.store.events, DC.lib)};
DC.go = function(phase){DC.S.phase = phase; DC.commit(); DC.render(); window.scrollTo(0,0)};
DC.nextStep = function(){
  var S = DC.S; S.i++; S.cur = {}; S.phase = null; DC.commit(); DC.render(); window.scrollTo(0,0);
};

// ------------------------------------------------------------------ render
DC.renderToday = function(app){
  var S = DC.S;
  if(S.mode==='sort') return DC.renderSort(app);
  if(DC.step()==='pair' && S.plan.pair && !DC.ix.byId[S.salt+'-seen']){
    DC.logOnce('seen','exposure',{a:S.plan.pair.a,b:S.plan.pair.b});
    DC.commit();
  }
  var st = DC.step();
  var f = DC.renderStep[st];
  DC.phaseTick();
  DC.paint(app, f ? f(S) : '');
  DC.ui.galInit(app);
  DC.ui.pinsDraw(app, DC.pinsShown(S));
  if(DC.after) {var a = DC.after; DC.after = null; a(app);}
};
// Put new HTML into #app. If everything outside the .sheet panels is unchanged (same image, same
// stage), only the sheets are replaced, so a chip tap never re-creates or re-decodes the photo
// (in the phone file each photo is a large data URI). Otherwise the whole screen is replaced.
DC.paint = function(app, html){
  var key = null, tpl = null;
  try{
    tpl = document.createElement('template'); tpl.innerHTML = html;
    var shell = tpl.content.cloneNode(true);
    Array.prototype.forEach.call(shell.querySelectorAll('.sheet'), function(x){x.innerHTML=''});
    var d = document.createElement('div'); d.appendChild(shell); key = d.innerHTML.replace(/src="data:[^"]{64,}"/g, function(m){return 'src="#'+m.length+m.slice(-24)+'"'});
  }catch(e){key = null}
  var olds = app.querySelectorAll('.sheet');
  if(key!==null && key===DC.tmp.paintKey && app.getAttribute('data-painted')==='1' && tpl){
    var news = tpl.content.querySelectorAll('.sheet');
    if(news.length && news.length===olds.length){
      // keep the horizontal position of scrolling chip rows (the decade dial) across the update
      var keep = Array.prototype.map.call(app.querySelectorAll('.scroller'), function(x){return x.scrollLeft});
      for(var i=0;i<news.length;i++){ if(olds[i].innerHTML!==news[i].innerHTML) olds[i].innerHTML = news[i].innerHTML; }
      Array.prototype.forEach.call(app.querySelectorAll('.scroller'), function(x, j){if(keep[j]!=null) x.scrollLeft = keep[j]});
      return 'sheet';
    }
  }
  app.innerHTML = html; app.setAttribute('data-painted','1'); DC.tmp.paintKey = key;
  DC.centerScrollers(app);
  return 'full';
};
// A freshly drawn chip scroller opens on its selected chip, or on the chip marked data-start.
DC.centerScrollers = function(app){
  Array.prototype.forEach.call(app.querySelectorAll('.scroller'), function(x){
    var c = x.querySelector('.chip.on') || x.querySelector('[data-start]');
    if(c && x.scrollWidth > x.clientWidth) x.scrollLeft = Math.max(0, c.offsetLeft - x.offsetLeft - (x.clientWidth - c.offsetWidth)/2);
  });
};
DC.renderStep = {};

DC.renderStep.begin = function(S){
  var m = DC.M, first = !DC.store.events.length && !DC.store.meta.sortOffered;
  var d = S.day, wd = DC.weekday(d);
  var look = S.plan.look && S.plan.look.length;
  var line = (S.plan.kind==='drawing' ? 'A drawing, read blind. Then one pair' : S.plan.kind==='find' ? 'One of your finds comes back, blind. Then one pair' : 'One look, one pair')+(look ? ', and a look back at your week.' : '.');
  var hint = DC.offlineLabel()+'<div><button class="link" data-act="justlook">Just look · no questions</button></div>';
  if(!first && !m.n.sort)hint+='<button class="link" data-act="startsort">Try the optional taste sort</button>';
  if(S.plan.kind==='find')hint=DC.offlineLabel();
  if(S.cur.justLook)return '<div class="pad">'+DC.ui.stage(DC.ui.img(S.plan.read.view,{blind:true}),{fit:450})+
    '<button class="link" data-act="justlook">Back to today</button></div>';
  if(!DC.standalone() && location.protocol!=='file:' && !DC.store.meta.installHintSeen)
    hint += '<p class="small mute">Tip: add this page to your Home Screen (Share → Add to Home Screen). Wait for offline readiness before disconnecting. Pick one place to play on each device; you can merge them with Export and Import.</p>';
  if(first){
    return '<div class="pad"><p class="label">'+DC.DOW[wd].toUpperCase()+' '+esc(DC.fmtDay(d)).toUpperCase()+'</p>'+
      '<h1 class="display">Welcome to the crit.</h1>'+
      '<div class="prose"><p>Each day: one building, seen blind. You say where you are on it before you know what it is, look a little longer, say why, then find out. Type or dictate your thoughts. Take a quick look or spend about 15 minutes exploring.</p>'+
      '<p>There are no right answers about what you like. The only scored question is when and where you think it was built.</p></div>'+
      '<button class="btn" data-act="skipsort">Start today’s critique</button>'+hint+
      '<div class="hr"></div><p class="label">Optional, about 3 minutes</p><h2 class="sec">A first taste sort</h2>'+
      '<p class="mute">'+DC.sortPlan(DC.store.device, DC.lib).items.length+' quick looks and 10 pairs, no names, so day one already has a first sketch of your taste.</p>'+
      '<div class="row end"><button class="btn ghost" data-act="startsort">Start the sort</button></div>'+'</div>';
  }
  return '<div class="pad"><p class="label">DAY '+(Object.keys(m.days).filter(function(k){return k.slice(0,7)===d.slice(0,7)}).length+1)+' THIS MONTH</p>'+
    '<h1 class="display">'+esc(line)+'</h1>'+
    '<p class="mute">Say where you are before you know what it is.</p>'+
    '<div class="row end"><span></span>'+DC.ui.next('Begin', true, 'begin')+'</div>'+hint+'</div>';
};

DC.readView = function(){var S=DC.S;return S.plan.read.view};
DC.readP = function(){return DC.lib.byId[DC.S.plan.read.pid]};

DC.renderStep.read = function(S){
  var c = S.cur, vid = DC.readView(), p = DC.readP(), ph = S.phase || 'first';
  var blindImg = function(o){return DC.ui.stage(DC.ui.img(vid,{blind:true, cls:o&&o.cls, style:o&&o.style}), o)};
  var wrap = function(stage, sheet){return '<div class="split">'+stage+'<div class="sheet">'+sheet+'</div></div>'};
  var isDrawing = S.plan.kind==='drawing', isFind = S.plan.kind==='find';
  if(!p) return '<div class="pad"><p class="mute">Today’s read is no longer here.</p><div class="row"><button class="btn" data-act="newday">Start again</button></div></div>';
  // A find's photo comes from IndexedDB after boot: never Pulse on the placeholder.
  if(isFind && !DC.findImgs[p.fid] && (ph==='first'||ph==='quiet'||ph==='still'))
    return '<div class="pad"><p class="label">One of your finds</p><p class="mute">Loading your photo…</p></div>';
  // After the gut check (first sight, quiet look, "Still there?" stay on the one photo), the deeper
  // steps show all of the building's views, blind. A Saturday drawing stays on the drawing until
  // the reveal, so the photos don't answer its question.
  var gal = function(h, o){
    if(isDrawing) return blindImg(h==='shorter'?{short:true, cls2:'shorter'}:{short:true});
    return DC.ui.gallery(DC.ui.galViews(p, vid), Object.assign({key:'read', blind:true, h:h}, o||{}));
  };
  if(ph==='first'){
    // Latency runs from the moment the image is first on screen; re-renders (e.g. tapping
    // "I know this") don't restart it.
    var key = S.salt+'|'+vid;
    if(DC.tmp.shownKey!==key){
      DC.tmp.shownKey = key; DC.tmp.shown = null;
      DC.after = function(app){var im=app.querySelector('.stage img');DC.tmp.shown=Date.now();if(im&&!im.complete)im.onload=function(){DC.tmp.shown=Date.now()}};
    }
    return wrap(blindImg({fit:345}), '<p class="label">'+(isDrawing?'A drawing · first sight':isFind?'One of your finds · first sight':'First sight')+'</p><p class="q">Where are you?</p>'+DC.ui.pulse('pulse', c.blind)+DC.ui.pulseHelp()+
      '<div class="row" style="margin-top:12px">'+(isFind?'':DC.ui.chips('known',[['1','I know this']], c.known?'1':null,{sm:true}))+'<span class="spacer"></span><span class="small mute">Tap as soon as you feel it.</span></div>');
  }
  if(ph==='quiet'){
    var secs = DC.quietSecs();
    DC.after = function(app){DC.startQuiet(secs)};
    DC.tmp.shownKey = null;
    return wrap(blindImg({fit:300}), '<p class="label">Quiet look</p>')+
      '<div class="quiet" data-act="quietskip" role="dialog" aria-label="Quiet look">'+DC.ui.img(vid,{blind:true})+'<div class="hair" style="animation:grow '+secs+'s linear forwards"></div><div class="hint">'+(DC.reducedMotion()?secs+' s · ':'')+'tap to go on</div></div>';
  }
  if(ph==='still'){
    return wrap(blindImg({fit:300}), '<p class="label">Still there?</p><p class="q">Move it if the longer look changed anything.</p>'+DC.ui.pulse('pulse', c.still!=null?c.still:c.blind)+
      (isFind?'':'<div class="row" style="margin-top:10px">'+DC.ui.chips('known',[['1','I know this']], c.known?'1':null,{sm:true})+'</div>')+
      '<div class="row end"><span></span>'+DC.ui.next('Next', true, 'still')+'</div>');
  }
  if(ph==='feel'){
    // Still the one photo: the feeling is part of the gut check, before any reasons or other views.
    return wrap(blindImg({fit:390}), DC.ui.feel({feels:c.feels, text:c.feelText}));
  }
  if(ph==='why'){
    var lenses = c.lenses||[], first = lenses[0], oppRow = '';
    if(first){
      var pr = DC.oppFor(first);
      if(pr){var pick=(c.opp||{})[pr.id];
        oppRow = '<div class="lens-h label">'+esc(DC.LENSES[first])+'</div><div class="opp">'+
          '<button type="button" class="chip'+(pick==='a'?' on':'')+'" data-act="opp" data-v="'+pr.id+':a" title="'+esc(pr.a.def)+'">'+esc(pr.a.term)+'</button><span class="mid">◂ ▸</span>'+
          '<button type="button" class="chip'+(pick==='b'?' on':'')+'" data-act="opp" data-v="'+pr.id+':b" title="'+esc(pr.b.def)+'">'+esc(pr.b.term)+'</button></div>'+
          '<p class="small mute" style="margin:6px 0 0">'+esc((pick?pr[pick]:pr.a).def)+(pick?'':' · or: '+esc(pr.b.def))+'</p>';}
    }
    return wrap(gal('short', {pin:true}), '<p class="q">'+esc(DC.whyPrompt(c.still!=null?c.still:c.blind, c))+'</p>'+
      '<textarea rows="3" class="field" data-in="text" aria-label="First observation" placeholder="What keeps drawing your attention?">'+esc(c.text||'')+'</textarea>'+
      '<p class="small mute">Type or use keyboard dictation.'+(isDrawing?'':' Tap the photo to pin a detail.')+'</p>'+
      ((c.pins||[]).length?'<button class="link" data-act="clearpins">Clear pins</button>':'')+
      '<button class="link" aria-expanded="'+!!c.help+'" data-act="wordhelp">'+(c.help?'Hide vocabulary':'Help me find the words')+'</button>'+
      (c.help?'<p class="small mute">Choose up to three lenses.</p>'+DC.ui.chips('lens',Object.keys(DC.LENSES).map(function(k){return [k,DC.LENSES[k]]}),lenses)+'<button class="link" aria-expanded="'+!!c.lensHelp+'" data-act="lenshelp">'+(c.lensHelp?'Hide meanings':'What do these mean?')+'</button>'+(c.lensHelp?DC.ui.lensHelp():'')+(isDrawing?'':DC.pinRow(c))+oppRow:'')+
      '<div><button class="link" data-act="reflect">Ask me a follow-up</button></div>'+
      '<div class="row end"><button class="link" data-act="cantsay">I can’t say yet</button>'+DC.ui.next('Next',DC.hasWhy(c),'why')+'</div>');
  }
  if(ph==='revision'){
    return wrap(gal('short'),'<p class="label">Another look</p><p class="prose">'+esc(c.text)+'</p>'+
      '<p class="q">'+esc(c.question)+'</p><textarea class="field" data-in="revision" aria-label="Second observation" placeholder="What would you add or change?">'+esc(c.revision||'')+'</textarea>'+
      '<div class="row end"><button class="link" data-act="skiprevision">Keep first answer</button>'+DC.ui.next('Save both',!!(c.revision||'').trim(),'revision')+'</div>');
  }
  if(ph==='twist') return DC.renderTwist(S, vid, p, wrap, blindImg, gal);
  if(ph==='place'){
    var target=p.phases && p.phases[S.plan.read.phaseIndex];
    return wrap(gal('shorter'), '<p class="label">Place it · the one scored question</p><p class="q">'+(target?'When and where was the '+esc(target.label)+' built?':'When and where?')+'</p>'+
      DC.ui.chips('dec', DC.DECADES.map(function(d){return [String(d[0]), d[1]]}), c.dec!=null?String(c.dec):null, {scroll:true, sm:true, label:'Decade'}).replace('data-v="1950"', 'data-v="1950" data-start="1"')+
      '<div style="height:6px"></div>'+DC.ui.chips('reg', DC.REGIONS, c.reg, {sm:true, grid:true, label:'Region'})+
      '<div class="row end"><span class="small mute">'+(c.known?'You said you know it, so this won’t count.':'')+'</span>'+DC.ui.next('Reveal', c.dec!=null&&!!c.reg, 'place')+'</div>');
  }
  if(ph==='reveal') return isFind ? DC.renderFindReveal(S, vid, p) : DC.renderReveal(S, vid, p);
  return '';
};

// Why quotes his feeling back (and the Pulse): "You leaned in and felt calm and curiosity. What in
// the building does that?" Without a feeling it falls back to the Pulse alone.
DC.whyPrompt = function(p, c){
  var f = c.feelNone ? null : DC.feelWords({feels:c.feels, text:c.feelText});
  if(!f) return DC.ui.leanPhrase(p)+' What did it?';
  var lean = p==null ? 'You' : p>=1 ? 'You leaned in and' : p<=-1 ? 'You leaned back and' : 'You stayed flat and';
  return lean+' felt '+f+'. What in the building does that?';
};

DC.act = DC.act || {};
// ---- evidence pins ("What do you see that makes you say that?"): once a lens is chosen, a tap on a
// photo drops that lens's pin there (one pin per lens; tapping again moves it).
DC.hasWhy=function(c){return !!((c.pins||[]).length || (c.lenses||[]).length || (c.text||'').trim())};
DC.act.wordhelp=function(){DC.S.cur.help=!DC.S.cur.help;DC.saveSession(DC.S);DC.render()};
DC.act.lenshelp=function(){DC.S.cur.lensHelp=!DC.S.cur.lensHelp;DC.saveSession(DC.S);DC.render()};
DC.act.clearpins=function(){DC.S.cur.pins=[];DC.saveSession(DC.S);DC.render()};
DC.act.reflect=function(){
  var c=DC.S.cur;
  if(!(c.text||'').trim()){document.querySelector('[data-in=text]').focus(); DC.toast('Start with one observation.');return}
  var prompts=[
    [/light|glow|sun|shadow/i,'Trace the light back to its source. What shaped its path?'],
    [/entrance|threshold|canopy|arrival/i,'If the entrance were as tall as the hall, what would change?'],
    [/wood|timber|concrete|stone|brick/i,'If the material changed but the joints stayed, what would survive?'],
    [/simple|quiet|calm/i,'Which detail could you remove without losing that quality?'],
    [/busy|chaos|loud/i,'Is it the number of elements or the way they relate?'],
    [/.*/,'Which decision created that effect? What might it cost someone using the space?']
  ];
  c.promptId=prompts.findIndex(function(p){return p[0].test(c.text)});
  c.question=prompts[c.promptId][1];
  DC.act.why(true);
};
DC.act.skiprevision=function(){DC.go('twist')};
DC.act.revision=function(){
  var S=DC.S,c=S.cur;
  if(!(c.revision||'').trim())return;
  DC.logOnce('revision','revision',{pid:S.plan.read.pid,whyId:S.salt+'-why',promptId:c.promptId,question:c.question,text:c.revision.trim()});
  DC.go('twist');
};
DC.pinActive = function(c){
  var l = c.lenses||[], pins = c.pins||[];
  if(c.pinLens && l.indexOf(c.pinLens)>=0) return c.pinLens;
  var free = l.filter(function(x){return !pins.some(function(q){return q.lens===x})});
  return free[0] || l[0] || null;
};
DC.pinRow = function(c){
  var l = c.lenses||[]; if(!l.length) return '';
  var act = DC.pinActive(c), pins = c.pins||[];
  return '<div class="pinrow"><p class="small" style="margin:10px 0 6px"><b>What do you see that makes you say that?</b> <span class="mute">Tap the photo to pin it (optional).</span></p>'+
    '<div class="chips" role="group" aria-label="Pin for which lens">'+l.map(function(x){
      var has = pins.some(function(q){return q.lens===x}), on = x===act;
      return '<button type="button" class="chip sm pinlens'+(on?' on':'')+'" data-act="pinlens" data-v="'+esc(x)+'" aria-pressed="'+on+'">'+(has?'<i class="pindot" aria-hidden="true"></i>':'')+esc(DC.LENSES[x])+(has?'<span class="sr"> (pinned)</span>':'')+'</button>'}).join('')+'</div></div>';
};
DC.act.pinlens = function(v){DC.S.cur.pinLens = v; DC.render(); window.scrollTo(0,0)};
DC.act.pin = function(v, el, ev){
  var S = DC.S, c = S.cur; if(!ev || !c) return;
  var lens = DC.pinActive(c);
  if(!lens) lens='Detail';
  var tr = el.closest('.gal-track');
  // ignore taps while the strip is still settling after a swipe, and taps on a slide not in view
  if(tr && Date.now()-(tr.__scrollT||0) < 300) return;
  var g = el.closest('.gal'), slide = el.closest('.gal-slide');
  if(g && tr && tr.children[DC.ui.galIndex(g)]!==slide) return;
  var img = el.querySelector('img'); if(!img) return;
  var b = img.getBoundingClientRect(); if(!b.width || !b.height) return;
  var x = (ev.clientX-b.left)/b.width, y = (ev.clientY-b.top)/b.height;
  if(x<0 || x>1 || y<0 || y>1) return;  // the letterbox around the photo
  var r3 = function(n){return Math.round(n*1000)/1000};
  c.pins = (c.pins||[]).filter(function(q){return q.lens!==lens}).concat([{lens:lens, vid:v, x:r3(x), y:r3(y)}]);
  c.pinLens = null;
  DC.ui.galSet('read', v);
  DC.saveSession(S);
  DC.render();
};
// Pins drawn on the current screen: Why and the reveal of today's read.
DC.pinsShown = function(S){
  if(!S || S.mode!=='daily' || DC.step()!=='read') return [];
  return (S.phase==='why' || S.phase==='reveal') ? (S.cur.pins||[]) : [];
};

// ---- phase timing: visible time per step, paused while hidden or on another tab, each capped at
// 10 minutes, kept in the session as it goes and logged on the day event.
DC.PHASE_CAP = 600;
DC.phaseKey = function(){
  var S = DC.S; if(!S || S.mode!=='daily' || S.closed) return null;
  var st = S.steps[S.i];
  if(st==='begin' || st==='close' || !st) return null;
  if(st==='read') return S.phase || 'first';
  if(st==='drill') return S.plan.drill==='edit' ? 'edit' : 'move';
  return st;
};
DC.phaseTick = function(){
  var S = DC.S; if(!S) return;
  var now = Date.now();
  if(S.pk && S.pt){
    S.phases = S.phases || {};
    S.phases[S.pk] = Math.min(DC.PHASE_CAP, (S.phases[S.pk]||0) + Math.max(0, Math.min(DC.PHASE_CAP, (now-S.pt)/1000)));
  }
  var vis = typeof document==='undefined' || !document.hidden;
  var k = (vis && DC.tab==='today') ? DC.phaseKey() : null;
  S.pk = k; S.pt = k ? now : null;
};

DC.quietSecs = function(){var q=+DC.store.settings.quiet||15;return (typeof window!=='undefined'&&window.__DC_FAST)?1:q};
DC.reducedMotion = function(){try{return matchMedia('(prefers-reduced-motion: reduce)').matches}catch(e){return false}};
DC.startQuiet = function(secs){
  clearTimeout(DC.tmp.qt); clearTimeout(DC.tmp.qh);
  DC.tmp.qStart = Date.now();
  var skipAfter = Math.min(8, secs);
  DC.tmp.qh = setTimeout(function(){var h=document.querySelector('.quiet .hint');if(h)h.className='hint on'}, skipAfter*1000);
  DC.tmp.qt = setTimeout(function(){if(DC.S&&DC.S.phase==='quiet')DC.go('still')}, secs*1000);
};

// One opposites row for a lens: the pair he has used least, rotating by day.
DC.oppFor = function(lens){
  var g = DC.glossary(), ps = g.pairs.filter(function(p){return p.lens===lens});
  if(!ps.length) return null;
  var used = DC.M.termCount;
  var r = DC.rng(DC.S.day+'|opp|'+lens);
  var sorted = DC.shuffle(ps, r).sort(function(a,b){return ((used[a.a.id]||0)+(used[a.b.id]||0))-((used[b.a.id]||0)+(used[b.b.id]||0))});
  var cur = DC.S.cur.opp && Object.keys(DC.S.cur.opp)[0];
  if(cur){var keep = ps.filter(function(p){return p.id===cur})[0]; if(keep) return keep;}
  return sorted[0];
};

DC.renderTwist = function(S, vid, p, wrap, blindImg, gal){
  var c = S.cur, t = S.plan.twist;
  if(DC.STUDIO_PROMPTS[t]){
    var prompt=DC.STUDIO_PROMPTS[t], prior=S.plan.evidence;
    var evidence=prior?prior.map(function(id){return DC.ix.byId[id]}).filter(Boolean).map(function(e){
      return '<p class="small">'+esc(e.day)+' · '+esc(e.text)+'</p>';
    }).join(''):'';
    return wrap(gal('short'),'<p class="label">'+esc(DC.TWISTS[t])+'</p>'+evidence+
      '<p class="q">'+esc(prompt)+'</p><textarea class="field" aria-label="Studio response" data-in="studio">'+esc(c.studio||'')+'</textarea>'+
      '<div class="row end"><button class="link" data-act="twistskip">Skip</button>'+DC.ui.next('Next',true,'twist')+'</div>');
  }
  if(t==='drawing'){
    var dq = DC.drawingQA(p, vid);
    return wrap(blindImg({fit:330}), '<p class="label">Read the drawing</p><p class="q">'+esc(dq.q||'How would you move through this, and where does the light come from?')+'</p>'+
      '<input class="field" data-in="dq" enterkeyhint="done" autocomplete="off" placeholder="A line is plenty" value="'+esc(c.dq||'')+'">'+
      '<div class="row end"><span class="small mute">Not scored.</span>'+DC.ui.next('Next', true, 'twist')+'</div>');
  }
  if(t==='subtract'){
    var moves = DC.subMoves(p);
    if(moves){
      // The building's own design moves. "Nothing" and the ring on the photo are only the fallback
      // for a precedent without moves.
      // Each chip carries the view that shows the move; choosing it turns the gallery to that view.
      return wrap(gal('short'), '<p class="label">Subtract</p><p class="q">If you had to take away one of these moves, which?</p>'+
        DC.ui.chips('submove', moves.map(function(x,i){return [String(i), x]}), c.subMove!=null?String(c.subMove):null)+
        '<div class="row end"><button class="link" data-act="twistskip">Skip</button>'+DC.ui.next('Next', c.subMove!=null, 'twist')+'</div>');
    }
    var ring = c.sub ? '<span class="ring" style="left:'+(c.sub.x*100)+'%;top:'+(c.sub.y*100)+'%"></span>' : '';
    return '<div class="split">'+DC.ui.stage('<div style="position:relative;line-height:0" class="pressable" data-act="ring">'+DC.ui.img(vid,{blind:true})+ring+'</div>', {fit:380})+'<div class="sheet">'+
      '<p class="label">Subtract</p><p class="q">If you could remove one thing, what? Tap it.</p>'+
      DC.ui.chips('subnone',[['1','Nothing — it’s essential']], c.subNone?'1':null)+
      '<input class="field" style="margin-top:10px" data-in="subtext" enterkeyhint="done" autocomplete="off" placeholder="What would go, in a few words (optional)" value="'+esc(c.subtext||'')+'">'+
      '<div class="row end"><span></span>'+DC.ui.next('Next', !!(c.sub||c.subNone), 'twist')+'</div></div></div>';
  }
  if(t==='essence'){
    var n = DC.words(c.ess);
    return wrap(gal('short'), '<p class="label">Essence in six</p><p class="q">The idea of this building in six words.</p>'+
      '<input class="field" data-in="ess" enterkeyhint="done" autocomplete="off" placeholder="Six words" value="'+esc(c.ess||'')+'">'+
      '<p class="small" id="wc" style="color:'+(n>6?'var(--warn)':'var(--mute)')+'">'+n+' of 6</p>'+
      '<div class="row end"><button class="link" data-act="twistskip">Skip</button>'+DC.ui.next('Next', n>0, 'twist')+'</div>');
  }
  if(t==='filter'){
    var f = c.filter || DC.pickFilter(S, vid), F = DC.FILTERS[f], v2 = DC.lib.view[vid];
    c.filter = f;
    // The filter applies to every view in the gallery; press and hold shows the originals.
    var fstyle = function(fv){
      var vv = DC.lib.view[fv] || v2;
      if(f==='fragment'){var fr=vv.fragment||[0.5,0.5];return {style:'transform:scale(2.5);transform-origin:'+(fr[0]*100)+'% '+(fr[1]*100)+'%'}}
      if(f==='flip') return {cls:'f-flip'};
      return {style:'filter:'+F.css+';-webkit-filter:'+F.css};
    };
    var fstage = S.plan.kind==='drawing'
      ? DC.ui.stage(DC.ui.img(vid,{blind:true, cls:fstyle(vid).cls, style:fstyle(vid).style}), {fit:340, cls2:'pressable', attrs:' data-hold="1"'})
      : DC.ui.gallery(DC.ui.galViews(p, vid), {key:'read', blind:true, h:'short', imgStyle:fstyle, noopen:true, attrs:' data-hold="1"'});
    return '<div class="split">'+fstage+'<div class="sheet">'+
      '<p class="label">Filter</p><p class="q">'+esc(F.line)+' Does your lean hold?</p>'+
      DC.ui.chips('fresp',[['grows','grows'],['holds','holds'],['weakens','weakens']], c.fresp)+
      '<p class="small mute">Press and hold a photo to see the original. Swipe for other views.</p>'+
      '<div class="row end"><span></span>'+DC.ui.next('Next', !!c.fresp, 'twist')+'</div></div></div>';
  }
  if(t==='imagine'){
    var im = c.im || {};
    var row = function(k, label){return '<p class="label" style="margin:12px 0 6px">'+label+'</p>'+DC.ui.chips('im', DC.IMAGINE[k].map(function(x){return [k+':'+x, x]}), im[k]?k+':'+im[k]:null, {sm:true})};
    return wrap(gal('short'), '<p class="label">Imagine being there</p><p class="q">Step inside the photo. What do you notice?</p>'+
      row('sound','Sound')+row('temp','Temperature')+row('touch','Touch')+
      '<div class="row end"><button class="link" data-act="twistskip">Skip</button>'+DC.ui.next('Next', Object.keys(im).length>0, 'twist')+'</div>');
  }
  return '';
};
DC.pickFilter = function(S, vid){
  var keys = Object.keys(DC.FILTERS);
  return keys[Math.floor(DC.rng(S.day+'|filter')()*keys.length)];
};

DC.renderReveal = function(S, vid, p){
  var c = S.cur, v = DC.lib.view[vid], m = DC.M;
  var mine = c.lenses||[];
  // "In this photo" follows the view the gallery shows: its own notes if it has any, otherwise the
  // first photo's, labelled as such.
  var gv = (c.gv && DC.lib.view[c.gv] && DC.lib.pidOf[c.gv]===p.id) ? c.gv : vid, gvv = DC.lib.view[gv];
  var own = !!(gvv.ph && gvv.ph.length);
  var notes = (own ? gvv.ph : (v.ph && v.ph.length ? v.ph : p.hero.ph||[])).slice();
  var where = (own || gv===vid) ? '' : ' · first photo';
  notes.sort(function(a,b){return (mine.indexOf(b[0])>=0)-(mine.indexOf(a[0])>=0)});
  var blocks = notes.map(function(n){return {label:(DC.LENS_LONG[n[0]]||n[0])+where, text:n[1], mine:mine.indexOf(n[0])>=0}});
  var dqa = S.plan.kind==='drawing' ? DC.drawingQA(p, vid) : {};
  if(dqa.a) blocks.unshift({label:'The drawing', text:dqa.a});
  if(S.plan.twist==='essence' && c.ess) blocks.push({label:'Your six', text:c.ess, mine:true});
  DC.consequences(p).forEach(function(x){blocks.push({label:x.label, text:x.text})});
  if(p.intent) blocks.push({label:'Another reading: the intent', text:p.intent});
  var sub = p.subtract && (p.subtract.text || (typeof p.subtract==='string'?p.subtract:null));
  var subMv = S.plan.twist==='subtract' && c.subMove!=null && c.subMove!=='none' && (DC.subMoves(p)||[])[c.subMove];
  if(subMv) blocks.push({label:'You’d take away', text:subMv, mine:true});
  if(S.plan.twist==='subtract' && sub) blocks.push({label:'What was left out', text:sub});
  (p.bf||[]).forEach(function(n){blocks.push({label:'Beyond the frame · '+(DC.LENS_LONG[n[0]]||n[0]), text:n[1]})});
  if(p.cv && p.cv[0]) blocks.push({label:'In conversation with', text:p.cv[0]+(p.cv[1]?': '+p.cv[1]:'')});
  var pl = c.placeRes, placeLine = '';
  if(pl){
    placeLine = '<p class="placeline">'+(pl.label?esc(pl.label)+' · ':'')+(pl.year||p.year)+' — you said '+esc(DC.decadeLabel(c.dec))+' · '+(pl.errYears===0?'right decade':'off by '+pl.errYears+' years')+' · region '+(pl.regionHit?'✓':'✗ ('+esc(DC.REGION_NAME[p.region])+')')+(c.known?' · <span class="mute">recognised, not counted</span>':'')+'</p>';
  }
  var blindP = c.still!=null?c.still:c.blind;
  var fw = c.feelNone ? '' : DC.feelWords({feels:c.feels, text:c.feelText});
  // "My take" appears only once he has given his own re-Pulse, so Claude's opinion never steers his
  // answers. Its visible lead is reserved from the 90-word budget up front (the rest sits behind
  // "more"), so the notes don't reflow when it appears.
  var TAKE_LEAD = 40, tk = p.take ? DC.takeSplit(p.take, TAKE_LEAD) : null;
  var budgetN = tk ? Math.max(50, 90 - DC.words(tk.lead)) : 90;
  return '<div class="split">'+DC.ui.gallery(DC.ui.galViews(p, vid), {key:'read', blind:false, h:'tall', cap:true})+'<div class="sheet">'+
    '<h1 class="display">'+esc(p.name)+'</h1>'+
    '<p class="label who">'+esc(p.arch)+' · '+p.year+' · '+esc(p.place)+'</p>'+placeLine+
    (p.yearNote?'<p class="small mute yearnote">'+esc(p.yearNote)+'</p>':'')+
    (c.text?'<p class="prose" style="margin:0 0 8px">You: “'+esc(c.text)+'”</p>':'')+
    DC.ui.budget(blocks, budgetN)+
    '<div class="hr"></div><p class="label">Final rating · required</p><p class="q" style="font-size:18px">Now that you know, how do you feel?</p>'+DC.ui.pulse('pulse', c.re, blindP)+
    '<p class="small mute">Your earlier rating was ('+DC.fmtPulse(blindP)+')'+
      (fw?', feeling <span class="you">'+esc(fw)+'</span>':'')+'.'+(tk&&c.re==null?' Rate again to see Claude’s take.':'')+'</p>'+
    (tk&&c.re!=null?DC.ui.take(p.take, TAKE_LEAD):'')+
    (c.re!=null?DC.wallOffer(p.id):'')+
    (c.flagOpen?'<label class="small">Note or correction (optional)<textarea class="field" data-in="flag" placeholder="What’s wrong or missing?">'+esc(c.flag||'')+'</textarea></label>':'<button class="link" data-act="flag">Flag a fact / disagree</button>')+
    DC.ui.finalActions(c,blindP)+
    (c.re!=null?'<button class="link" data-act="earlyfinish">Finish today without extra drills</button>':'')+
    '<p class="drafted">Reading drafted by Claude'+(p.sources&&p.sources.length?'; sources in Study':'')+'.</p></div></div>';
};

DC.renderStep.thennow = function(S){
  var t = S.plan.thennow, p = DC.lib.byId[t.pid], rec = DC.M.byPid[t.pid], c = S.cur, ph = S.phase||'pulse';
  var why = DC.M.whys.filter(function(e){return (e.pid||DC.lib.pidOf[e.view])===t.pid})[0];
  var head = '<p class="label">Then &amp; now · first seen '+esc(DC.fmtDay(rec.blind.day))+'</p><h1 class="display" style="font-size:28px;line-height:32px">'+esc(p.name)+'</h1>';
  var thenF = DC.feelsFor(t.pid).filter(function(e){return e.day!==S.day})[0];
  if(ph==='pulse'){
    return '<div class="split">'+DC.ui.stage(DC.ui.img(t.view,{}), {fit:330})+'<div class="sheet">'+head+'<p class="q">Where are you on it now?</p>'+DC.ui.pulse('pulse', c.p)+'</div></div>';
  }
  if(ph==='feel'){
    return '<div class="split">'+DC.ui.stage(DC.ui.img(t.view,{}), {short:true, cls2:'shorter'})+'<div class="sheet">'+head+
      DC.ui.feel({feels:c.feels, text:c.feelText, q:'And how does it make you feel now?', next:'tnfeel',
        lead:thenF?'<p class="small mute" style="margin:-6px 0 10px">Then you felt <span class="you">'+esc(DC.feelWords(thenF))+'</span>.</p>':''})+'</div></div>';
  }
  var nowF = c.feelNone ? 'nothing much' : DC.feelWords({feels:c.feels, text:c.feelText});
  return '<div class="split"><div class="stage short">'+DC.ui.img(t.view,{})+'</div><div class="sheet">'+head+
    '<p class="placeline">Then: '+DC.fmtPulse(rec.blind.p)+(rec.reveal?' (after the reveal '+DC.fmtPulse(rec.reveal.p)+')':'')+' · now: '+DC.fmtPulse(c.p)+'</p>'+
    (thenF||nowF?'<p class="small" style="margin:-8px 0 12px">Felt then: <span class="you">'+esc(thenF?DC.feelWords(thenF):'not asked')+'</span> · now: <span class="you">'+esc(nowF||'—')+'</span></p>':'')+
    (why&&(why.text||why.lenses&&why.lenses.length)?'<p class="prose">Then you said: '+(why.lenses||[]).map(function(l){return DC.LENSES[l]}).join(', ')+(why.text?' — “'+esc(why.text)+'”':'')+(why.cantSay?' (you couldn’t say yet)':'')+'</p>':'')+
    '<p class="q" style="font-size:18px">Did the building change, or did you?</p>'+
    DC.ui.chips('change',[['more','I see more'],['differently','I see differently'],['same','same'],['lost','lost interest']], c.change)+
    '<input class="field" style="margin-top:10px" data-in="tntext" enterkeyhint="done" autocomplete="off" placeholder="What’s different now? (optional)" value="'+esc(c.tntext||'')+'">'+
    '<div class="row end"><span></span>'+DC.ui.next('Next', !!c.change, 'thennow')+'</div></div></div>';
};

DC.renderStep.flash = function(S){
  var f = S.plan.flash, c = S.cur, ph = S.phase||'pulse', p = DC.lib.byId[f.pid];
  if(ph==='pulse'){
    return '<div class="split">'+DC.ui.stage(DC.ui.img(f.view,{blind:true}), {fit:270})+'<div class="sheet"><p class="label">Flash</p><p class="q">Quick: where are you on this one?</p>'+DC.ui.pulse('pulse', c.p)+'</div></div>';
  }
  var rec = DC.M.byPid[f.pid], held = Math.abs(c.p - f.orig) <= 1;
  return '<div class="split"><div>'+DC.ui.stage(DC.ui.img(f.view,{blind:!DC.M.revealed[f.pid]}), {short:true})+(DC.M.revealed[f.pid]?DC.ui.credit(f.view):'')+'</div><div class="sheet">'+
    '<p class="label">You’ve seen this before</p><h1 class="display" style="font-size:28px;line-height:32px">'+esc(DC.ui.pname(f.pid))+'</h1>'+
    '<p class="placeline num">'+esc(DC.fmtDay(rec.blind.day))+': '+DC.fmtPulse(f.orig)+' · today: '+DC.fmtPulse(c.p)+'</p>'+
    '<p class="mute">'+(f.alt?'A different photo of the same building. ':'')+(held?'Within one step of last time.':'More than one step from last time.')+'</p>'+
    '<div class="row end"><span></span>'+DC.ui.next('Next', true, 'flashnext')+'</div></div></div>';
};

DC.PICKS = [[-2,'A, clearly'],[-1,'A'],[0,'toss-up'],[1,'B'],[2,'B, clearly']];
DC.renderStep.pair = function(S){
  var pr = S.plan.pair, c = S.cur, ph = S.phase||'pick';
  var pa = DC.lib.pidOf[pr.a], pb = DC.lib.pidOf[pr.b];
  if(ph==='pick'){
    return '<div class="pad" style="padding-top:14px"><p class="label">Pair</p><p class="q serif" style="font-size:21px;margin:4px 0 12px">Which moves you more?</p></div>'+
      '<div class="pair"><figure>'+DC.ui.img(pr.a,{blind:true})+'<figcaption>A</figcaption></figure><figure>'+DC.ui.img(pr.b,{blind:true})+'<figcaption>B</figcaption></figure></div>'+
      '<div class="sheet"><div class="five" role="group" aria-label="Which moves you more?">'+DC.PICKS.map(function(x){return '<button type="button" data-act="pick" data-v="'+x[0]+'" class="'+(c.pick===x[0]?'on':'')+'" aria-pressed="'+(c.pick===x[0])+'">'+x[1]+'</button>'}).join('')+'</div>'+
      (pr.tip&&c.pick!=null&&c.pick!==0?'<p class="label" style="margin:16px 0 6px">What tipped it?</p>'+DC.ui.chips('tip', Object.keys(DC.LENSES).map(function(k){return [k, DC.LENSES[k]]}), c.tip, {sm:true}):'')+
      '<div class="row end"><span></span>'+DC.ui.next('Reveal', c.pick!=null, 'pair')+'</div></div>';
  }
  var note = function(vid, pid){
    var p = DC.lib.byId[pid], v = DC.lib.view[vid], ph2 = (v.ph&&v.ph.length?v.ph:p.hero.ph)||[];
    var n = (c.tip && ph2.filter(function(x){return x[0]===c.tip})[0]) || ph2[0];
    if(!n) return '';
    var w = n[1].split(/\s+/); var txt = w.length>24 ? w.slice(0,24).join(' ')+'…' : n[1];
    return '<p class="small" style="margin:4px 0 0"><span class="label">'+esc(DC.LENSES[n[0]]||n[0])+'</span> '+esc(txt)+'</p>';
  };
  var side = function(vid, pid, lab, won){
    var known = DC.M.revealed[pid], p = DC.lib.byId[pid];
    return '<div class="'+(won?'won':'')+'"><p class="label">'+lab+(won?' · your pick':'')+'</p>'+
      (known?'<p class="nm">'+esc(p.name)+'</p><p class="small mute">'+esc(p.arch)+' · '+p.year+'</p>'+note(vid,pid)
        :'<p class="nm">Not named yet</p><p class="small mute">You’ll meet this one properly on another day.</p>')+'</div>';
  };
  return '<div class="pair"><figure>'+DC.ui.img(pr.a,{blind:!DC.M.revealed[pa]})+'<figcaption>A</figcaption></figure><figure>'+DC.ui.img(pr.b,{blind:!DC.M.revealed[pb]})+'<figcaption>B</figcaption></figure></div>'+
    '<div class="sheet"><div class="pairrev">'+side(pr.a,pa,'A',c.pick<0)+side(pr.b,pb,'B',c.pick>0)+'</div>'+
    (c.pick===0?'<p class="mute small" style="margin-top:12px">A toss-up: these two sit close in your taste.</p>':'')+
    '<div class="row end"><span></span>'+DC.ui.next('Next', true, 'pairnext')+'</div></div>';
};

// Sunday: a look back at three of the week's whys, after the pair, so it never interrupts the blind read.
DC.renderStep.look = function(S){
  var c = S.cur, ids = S.plan.look||[], lk = c.look||{};
  var principles=DC.activePrinciples(), principle=principles.length?principles[Math.floor(DC.dayNum(S.day)/7)%principles.length]:null;
  var items = ids.map(function(id){var e=DC.ix.byId[id];if(!e)return '';var pid=e.pid||DC.lib.pidOf[e.view];
    var th = e.view && DC.lib.view[e.view] && DC.M.revealed[pid] ? DC.ui.img(e.view,{lazy:true}) : '';
    return '<li><div class="th">'+th+'</div><div><p class="label">'+esc(DC.fmtDay(e.day))+' · '+esc(DC.ui.pname(pid))+'</p>'+
      (e.lenses&&e.lenses.length?'<p class="small mute" style="margin:2px 0">'+e.lenses.map(function(l){return esc(DC.LENSES[l]||l)}).join(', ')+'</p>':'')+
      (e.text?'<p class="t">“'+esc(e.text)+'”</p>':'')+'</div>'+
      DC.ui.chips('look', [['still','still true'],['changed','changed'],['unsure','not sure']].map(function(x){return [id+':'+x[0], x[1]]}), lk[id]?id+':'+lk[id]:null, {sm:true})+'</li>'}).join('');
  return '<div class="pad sheet"><p class="label">Sunday · your week</p>'+(principle?'<p class="prose">'+esc(principle.application)+'</p><p class="small">Where might this principle fail?</p><textarea class="field" data-in="counter" aria-label="Counterexample">'+esc(c.counter||'')+'</textarea>':'')+'<p class="q">This week’s observations. Still true?</p><ul class="journal lookback">'+items+'</ul>'+
    '<div class="row end"><button class="link" data-act="lookskip">Skip</button>'+DC.ui.next('Next', true, 'lookdone')+'</div></div>';
};

DC.renderStep.close = function(S){
  if(!S.closed) DC.finishDay();
  var ins = S.insight, refs = (ins.refs||[]).map(function(id){return DC.ix.byId[id]}).filter(Boolean);
  var refHtml = refs.length ? '<ul class="journal small">'+refs.map(DC.describeEvent).join('')+'</ul>' : '<p class="small mute">This one comes from the overall counts on the Taste tab rather than particular answers.</p>';
  return '<div class="pad done-hero"><p class="label">'+esc(DC.DOW[DC.weekday(S.day)])+' '+esc(DC.fmtDay(S.day))+' · done'+(ins.early?' · early read':'')+'</p>'+
    '<p class="insight">'+esc(ins.text)+'</p>'+
    '<details class="more"><summary>Why does the app think this?</summary>'+refHtml+'</details>'+
    DC.dialogueButton(null,S.salt)+DC.studioButton((DC.ix.byId[S.salt+'-reveal']||{}).pid)+DC.ui.monthDots(S.day)+
    DC.obsidianPrompt(DC.ix.byId[S.salt+'-reveal']||DC.ev('reveal').find(function(e){return e.day===S.day}))+
    DC.drawNudgeHtml(S.day)+
    '<p class="serif" style="font-size:17px;margin:14px 0 6px">'+esc(S.tomorrow||'')+'</p>'+
    (S.day!==DC.gameDay()
      ? '<p class="small mute">That was '+esc(DC.DOW[DC.weekday(S.day)])+'’s session, finished after the day turned over.</p><div class="row"><button class="btn" data-act="newday">Start today’s</button></div>'
      : '<p class="small mute">That’s today. <button class="link" data-tab="study">Study</button> is open if you want more.</p>')+'</div>';
};
DC.describeEvent = function(e){
  var pid = e.pid || (e.view && DC.lib.pidOf[e.view]);
  var what = {pulse:'Pulse'+(e.ctx?' ('+e.ctx+')':''), why:'Why', pair:'Pair', place:'Place it', revisit:'Then & now', feel:'Felt'}[e.k] || e.k;
  var val = e.k==='pulse' ? ' '+DC.fmtPulse(e.p)+(e.known?' · recognised':'') :
    e.k==='why' ? ' '+(e.lenses||[]).map(function(l){return DC.LENSES[l]}).join(', ')+(e.text?' “'+e.text+'”':'') :
    e.k==='place' ? ' '+DC.decadeLabel(e.decade)+', '+(DC.REGION_NAME[e.region]||'')+' · off '+e.errYears+' yrs' :
    e.k==='feel' ? ' '+DC.feelWords(e) :
    e.k==='pair' ? ' '+(e.pick===0?'toss-up':(e.pick<0?'A':'B')+(Math.abs(e.pick)===2?', clearly':'')) : '';
  return '<li><span class="label">'+esc(DC.fmtDay(e.day))+' · '+esc(what)+'</span> '+esc(pid?DC.ui.pname(pid):'')+esc(val)+'</li>';
};

DC.finishDay = function(){
  var S = DC.S, m = DC.M;
  var today = DC.todayCtx();
  S.insight = DC.pickInsight(S.day, m, today);
  DC.phaseTick();
  var ph = {}, tot = 0; Object.keys(S.phases||{}).forEach(function(k){ph[k] = Math.round(S.phases[k]*10)/10; tot += S.phases[k]});
  DC.logOnce('day', 'day', {complete:true, secs:S.t0?Math.round((Date.now()-S.t0)/1000):null, insight:S.insight.id, insightText:S.insight.text,
    phases:ph, active:Math.round(tot), reason:S.plan.reason,kind:S.plan.kind});
  S.closed = true;
  DC.commit();
  var tomorrow=DC.plan(DC.addDays(S.day,1), DC.store.events, DC.lib, DC.M, DC.store.settings.studio);
  S.tomorrow = DC.tomorrowLine(S.day, DC.store.events, DC.lib, tomorrow);
  DC.saveSession(S);
  DC.prepareImages(tomorrow).catch(function(){});
};
DC.todayCtx = function(){
  var S = DC.S, ids = S.ids||[], t = {ids:ids, day:S.day};
  ids.forEach(function(id){var e=DC.ix.byId[id];if(!e)return;
    if(DC.isFind(e.pid)||DC.isFind(e.view)) return; // finds stay out of the insights
    if(e.k==='pulse'){
      if(e.ctx==='blind'||e.ctx==='drawing'){t.blind=e.p;t.latency=e.lat;t.known=!!e.known;t.pid=e.pid;t.view=e.view}
      if(e.ctx==='still'||e.ctx==='drawing-still')t.still=e.p;
      if(e.ctx==='reveal'||e.ctx==='drawing-reveal')t.reveal=e.p;
      if(e.ctx==='flash')t.flash={p:e.p, orig:e.orig, interval:e.elapsed||e.interval, alt:e.alt, pid:e.pid, ids:[e.id]};
      if(e.ctx==='revisit')t.revisit={p:e.p, pid:e.pid};
    }
    if(e.k==='why'){t.lenses=e.lenses;t.text=e.text;t.cantSay=!!e.cantSay}
    if(e.k==='feel'&&e.ctx!=='revisit'){t.feel=e}
    if(e.k==='place')t.place=e;
    if(e.k==='pair')t.pair=e;
    if(e.k==='twist')t.twist=e.twist;
  });
  return t;
};
// After a session, ask the service worker to cache the next 3 days' images.
// Daily images are prepared by offline.js. Sort and Study are independent.
DC.act = DC.act || {};
DC.act.justlook=function(){DC.S.cur.justLook=!DC.S.cur.justLook;DC.render()};
DC.act.begin = function(){var S=DC.S;S.t0=Date.now();DC.store.meta.installHintSeen=true;DC.nextStep()};
DC.act.startsort = function(){DC.store.meta.sortOffered=true;DC.save();DC.S=DC.newSort();DC.saveSession(DC.S);DC.render()};
DC.act.skipsort = function(){DC.store.meta.sortOffered=true;DC.store.meta.installHintSeen=true;DC.save();DC.S.t0=Date.now();DC.nextStep()};
DC.act.known = function(){DC.S.cur.known=!DC.S.cur.known;DC.saveSession(DC.S);DC.render()};
DC.act.pulse = function(v){
  var S = DC.S, c = S.cur, p = +v, st = DC.step(), ph = S.phase;
  if(S.mode==='sort') return DC.sortPulse(p);
  if(st==='read'){
    if(!ph || ph==='first'){
      if(c.blind!=null) return;
      c.blind = p; c.lat = DC.tmp.shown ? Math.round((Date.now()-DC.tmp.shown)/100)/10 : null;
      DC.render();
      setTimeout(function(){
        var r = DC.S.plan.read;
        DC.logOnce('blind','pulse',{view:r.view, pid:r.pid, p:c.blind, ctx:DC.readCtx('blind'), lat:c.lat, known:!!c.known, kind:DC.S.plan.kind});
        DC.go('quiet');
      }, 300);
      return;
    }
    if(ph==='still'){c.still=p;DC.render();return}
    if(ph==='reveal'){c.re=p;DC.render();return}
  }
  if(st==='thennow' && (ph||'pulse')==='pulse'){c.p=p;DC.render();setTimeout(function(){DC.go('feel')},250);return}
  if(st==='flash' && (ph||'pulse')==='pulse'){
    c.p=p; var f=S.plan.flash;
    DC.logOnce('flash','pulse',{view:f.view, pid:f.pid, p:p, ctx:'flash', orig:f.orig, interval:f.interval, alt:f.alt, originalView:f.originalView, elapsed:f.elapsed});
    DC.render(); setTimeout(function(){DC.go('shown')},250); return;
  }
};
// Saturday's drawing is a re-read of a building already met by name: its Pulses are kept apart
// ('drawing', 'drawing-still', 'drawing-reveal') so they don't count as the building's first sight,
// its canon score or its reveal shift.
DC.readCtx = function(base){
  if(DC.S.plan.kind==='find') return base==='blind' ? 'find' : 'find-'+base;
  if(DC.S.plan.kind!=='drawing') return base;
  return base==='blind' ? 'drawing' : 'drawing-'+base;
};
DC.act.quietskip = function(){
  if(Date.now()-(DC.tmp.qStart||0) < Math.min(8, DC.quietSecs())*1000) return;
  clearTimeout(DC.tmp.qt); DC.go('still');
};
DC.act.still = function(){
  var S=DC.S, c=S.cur, r=S.plan.read;
  if(c.still==null) c.still=c.blind;
  DC.logOnce('still','pulse',{view:r.view, pid:r.pid, p:c.still, ctx:DC.readCtx('still')});
  if(c.known){var b=DC.ix.byId[S.salt+'-blind'];if(b)b.known=true}
  DC.go('feel');
};
// Feel: chips toggle (max 3); "Nothing much" answers and moves on in one tap.
DC.act.feel = function(v){var c=DC.S.cur;c.feels=DC.feelToggle(c.feels,v);c.feelNone=false;DC.render()};
DC.feelPayload = function(c, base, ctx){
  var f = {feels:(c.feels||[]).slice(), text:(c.feelText||'').trim()};
  if(c.feelNone || (!f.feels.length && !f.text)) f = {feels:[], text:'', none:true};
  return Object.assign({}, base, f, {ctx:ctx});
};
DC.act.feelnone = function(){
  var c=DC.S.cur; c.feels=[]; c.feelText=''; c.feelNone=true;
  if(DC.step()==='thennow') return DC.act.tnfeel();
  DC.act.feelnext();
};
DC.act.feelnext = function(){
  var S=DC.S, c=S.cur, r=S.plan.read;
  DC.logOnce('feel','feel',DC.feelPayload(c, {view:r.view, pid:r.pid}, S.plan.kind==='drawing'?'drawing':S.plan.kind==='find'?'find':'read'));
  DC.go('why');
};
DC.act.lens = function(v){
  var c=DC.S.cur, l=c.lenses=c.lenses||[], i=l.indexOf(v);
  if(i>=0){l.splice(i,1); if(i===0) c.opp={};}
  else{ if(l.length>=3) l.shift(); l.push(v); }
  // a pin belongs to a lens: unchoosing the lens takes its pin away
  c.pins = (c.pins||[]).map(function(q){return q.lens==='Detail' && i<0 ? Object.assign({},q,{lens:v}):q}).filter(function(q){return q.lens==='Detail'||l.indexOf(q.lens)>=0});
  if(c.pinLens && l.indexOf(c.pinLens)<0) c.pinLens = null;
  DC.saveSession(DC.S);
  if(i<0) window.scrollTo(0,0);
  DC.render();
};
DC.act.opp = function(v){
  var c=DC.S.cur, s=v.split(':'); c.opp=c.opp||{};
  c.opp = (c.opp[s[0]]===s[1]) ? {} : (function(){var o={};o[s[0]]=s[1];return o})();
  DC.render();
};
DC.act.cantsay = function(){DC.S.cur.cantSay=true;DC.act.why()};
DC.act.why = function(reflect){
  var S=DC.S, c=S.cur, r=S.plan.read, g=DC.glossary(), terms=[];
  Object.keys(c.opp||{}).forEach(function(pid){var pr=g.pairs.filter(function(p){return p.id===pid})[0];if(pr)terms.push(pr[c.opp[pid]].id)});
  var pins = (c.pins||[]).filter(function(q){return q.lens==='Detail'||(c.lenses||[]).indexOf(q.lens)>=0});
  DC.logOnce('why','why',{view:r.view, pid:r.pid, lenses:c.lenses||[], terms:terms, text:(c.text||'').trim(), textTerms:DC.matchTerms(c.text), cantSay:!!c.cantSay, pins:pins});
  DC.go(reflect===true?'revision':'twist');
};
DC.act.ring = function(v, el, ev){
  var img = el.querySelector('img'); if(!img) return;
  var b = img.getBoundingClientRect();
  var x = Math.max(0,Math.min(1,(ev.clientX-b.left)/b.width)), y = Math.max(0,Math.min(1,(ev.clientY-b.top)/b.height));
  DC.S.cur.sub={x:Math.round(x*1000)/1000, y:Math.round(y*1000)/1000}; DC.S.cur.subNone=false; DC.render();
};
DC.act.subnone = function(){var c=DC.S.cur;c.subNone=!c.subNone;if(c.subNone)c.sub=null;DC.render()};
DC.act.submove = function(v){
  var c = DC.S.cur; c.subMove = v==='none'?'none':+v; DC.render();
  var d = DC.subMoveData(DC.readP()), it = d && d[c.subMove];
  if(it && it.vid) DC.ui.galGo('read', it.vid);
};
DC.act.keepRating = function(){
  var c=DC.S.cur;
  DC.act.pulse(c.still!=null?c.still:c.blind);
};
DC.act.photoStep = function(v,el){
  if(DC.tmp.viewer){DC.tmp.viewer.step(+v);return}
  var g=el.closest('.gal');
  if(g) DC.ui.galStep(g,+v);
};
DC.act.galopen = function(v, el){var g = el.closest('.gal'); if(g) DC.ui.viewerOpen(g, +v||0)};
// A swipe that settles on another view: the reveal's notes follow it.
DC.onGalChange = function(key){
  if(key==='read' && DC.tab==='today' && DC.S && DC.S.mode==='daily' && DC.step()==='read'){
    DC.saveSession(DC.S);
    if(DC.S.phase==='reveal') DC.render();
  }
};
DC.act.fresp = function(v){DC.S.cur.fresp=v;DC.render()};
DC.act.im = function(v){var c=DC.S.cur,s=v.split(':');c.im=c.im||{};c.im[s[0]]=c.im[s[0]]===s[1]?undefined:s[1];if(!c.im[s[0]])delete c.im[s[0]];DC.render()};
DC.act.look = function(v){var c=DC.S.cur,s=v.split(':');c.look=c.look||{};c.look[s[0]]=s[1];DC.render()};
DC.act.twistskip = function(){DC.S.cur.skipped=true;DC.act.twist()};
DC.act.lookskip = function(){DC.logOnce('look','look',{week:DC.S.day, items:[], skipped:true});DC.nextStep()};
DC.act.lookdone = function(){var c=DC.S.cur;
  var ps=DC.activePrinciples();
  if(ps.length && (c.counter||'').trim())DC.logOnce('counter','counter',{ref:ps[Math.floor(DC.dayNum(DC.S.day)/7)%ps.length].id,text:c.counter.trim()});
  DC.logOnce('look','look',{week:DC.S.day, items:Object.keys(c.look||{}).map(function(id){return {ref:id, verdict:c.look[id]}})});DC.nextStep()};
DC.act.twist = function(){
  var S=DC.S, c=S.cur, r=S.plan.read, t=S.plan.twist, p=DC.lib.byId[r.pid], base={view:r.view, pid:r.pid};
  if(!c.skipped){
    if(t==='subtract'){
      var moves=DC.subMoves(p);
      if(moves) DC.logOnce('subtract','subtract',Object.assign({}, base, {move:c.subMove==='none'?null:moves[c.subMove], none:c.subMove==='none'}));
      else DC.logOnce('subtract','subtract',Object.assign({}, base, c.subNone?{none:true}:{x:c.sub.x, y:c.sub.y}, {text:(c.subtext||'').trim()}));
    }
    if(DC.STUDIO_PROMPTS[t] && (c.studio||'').trim())
      DC.logOnce('studio','studio',Object.assign({},base,{exercise:t,text:c.studio.trim(),refs:S.plan.evidence||[]}));
    if(t==='essence') DC.logOnce('essence','essence',Object.assign({}, base, {text:(c.ess||'').trim()}));
    if(t==='filter') DC.logOnce('filter','filter',Object.assign({}, base, {f:c.filter, resp:c.fresp}));
    if(t==='imagine') DC.logOnce('imagine','imagine',Object.assign({}, base, c.im||{}));
    if(t==='drawing' && (c.dq||'').trim()) DC.logOnce('dq','study',Object.assign({}, base, {mode:'drawing', answer:c.dq.trim()}));
  }
  DC.logOnce('twist','twist',{twist:t, skipped:!!c.skipped});
  if(S.plan.kind==='find'){ DC.logOnce('reveal','reveal',{pid:r.pid, view:r.view}); DC.go('reveal'); return; }  // a find has no Place it
  DC.go('place');
};
DC.act.dec = function(v){DC.S.cur.dec=+v;DC.render()};
DC.act.reg = function(v){DC.S.cur.reg=v;DC.render()};
DC.act.place = function(){
  var S=DC.S, c=S.cur, r=S.plan.read, p=DC.lib.byId[r.pid];
  var target=p.phases && p.phases[r.phaseIndex], year=target?target.year:p.year;
  var err = DC.placeErr(year, c.dec), hit = c.reg===p.region;
  c.placeRes = {year:year,label:target&&target.label,errYears:err, regionHit:hit};
  DC.logOnce('place','place',{view:r.view, pid:r.pid, targetYear:year, decade:c.dec, region:c.reg, errYears:err, regionHit:hit, known:!!c.known});
  DC.logOnce('reveal','reveal',{pid:r.pid, view:r.view});
  DC.go('reveal');
};
DC.act.flag = function(){var c=DC.S.cur;c.flagOpen=true;DC.render();var t=document.querySelector('[data-in=flag]');if(t)t.focus()};
DC.act.earlyfinish = function(){
  var S=DC.S;
  if(S.cur.re==null)return;
  DC.logOnce('short','short',{skipped:S.steps.slice(S.i+1,-1)});
  S.steps=S.steps.slice(0,S.i+1).concat(['close']);
  DC.act.reveal();
};
DC.act.reveal = function(){
  var S=DC.S, c=S.cur, r=S.plan.read;
  DC.logOnce('re','pulse',{view:r.view, pid:r.pid, p:c.re, ctx:DC.readCtx('reveal')});
  if((c.flag||'').trim() && S.plan.kind!=='find') DC.logOnce('flag','correct',{pid:r.pid, view:r.view, text:c.flag.trim()});
  if(S.plan.kind==='find' && c.keep) DC.logOnce('keep','findkeep',{fid:DC.lib.byId[r.pid].fid, pid:r.pid, verdict:c.keep});
  DC.nextStep();
};
DC.act.change = function(v){DC.S.cur.change=v;DC.render()};
DC.act.thennow = function(){
  var S=DC.S, c=S.cur, t=S.plan.thennow;
  DC.logOnce('tnp','pulse',{view:t.view, pid:t.pid, p:c.p, ctx:'revisit'});
  DC.logOnce('tn','revisit',{view:t.view, pid:t.pid, interval:t.interval, change:c.change, text:(c.tntext||'').trim()});
  DC.nextStep();
};
DC.act.tnfeel = function(){
  var S=DC.S, t=S.plan.thennow;
  DC.logOnce('tnfeel','feel',DC.feelPayload(S.cur, {view:t.view, pid:t.pid}, 'revisit'));
  DC.go('ask');
};
// Feel events for a building, oldest first.
DC.feelsFor = function(pid){return DC.ev('feel').filter(function(e){return (e.pid||DC.lib.pidOf[e.view])===pid})};
DC.act.flashnext = function(){DC.nextStep()};
DC.act.pick = function(v){
  var c=DC.S.cur; c.pick=+v; if(c.pick===0) c.tip=null;
  if(DC.S.mode==='sort') return DC.sortPick(+v);
  DC.render();
};
DC.act.tip = function(v){var c=DC.S.cur;c.tip=c.tip===v?null:v;DC.render()};
DC.act.pair = function(){
  var S=DC.S, c=S.cur, pr=S.plan.pair;
  DC.logOnce('pair','pair',{a:pr.a, b:pr.b, pick:c.pick, win:c.pick<0?pr.a:c.pick>0?pr.b:null, margin:Math.abs(c.pick), q:'moves', lens:c.tip||null, cls:pr.cls});
  DC.go('rev');
};
DC.act.pairnext = function(){DC.nextStep()};
DC.act.next = function(){};
DC.act.newday = function(){DC.ensureSession();DC.render();window.scrollTo(0,0)};

// ------------------------------------------------------------------ first-run sort
DC.renderSort = function(app){
  var S = DC.S, n = S.items.length, c = S.cur;
  if(S.phase==='pulse'){
    var it = S.items[S.i];
    DC.paint(app, '<div class="split">'+DC.ui.stage(DC.ui.img(it.view,{blind:true}), {fit:345})+'<div class="sheet">'+
      '<p class="label">Taste sort · '+(S.i+1)+' of '+n+'</p><p class="q">Where are you?</p>'+DC.ui.pulse('pulse', null)+DC.ui.pulseHelp()+
      '<div class="row" style="margin-top:12px">'+DC.ui.chips('known',[['1','I know this']], c.known?'1':null,{sm:true})+'<span class="spacer"></span><button class="link" data-act="sortend">Stop here</button></div></div></div>');
    return;
  }
  if(S.phase==='pair'){
    var pr = S.pairs[S.i];
    app.removeAttribute('data-painted');
    app.innerHTML = '<div class="pad" style="padding-top:14px"><p class="label">Taste sort · pair '+(S.i+1)+' of '+S.pairs.length+'</p><p class="q serif" style="font-size:21px;margin:4px 0 12px">Which moves you more?</p></div>'+
      '<div class="pair"><figure>'+DC.ui.img(pr.a,{blind:true})+'<figcaption>A</figcaption></figure><figure>'+DC.ui.img(pr.b,{blind:true})+'<figcaption>B</figcaption></figure></div>'+
      '<div class="sheet"><div class="five">'+DC.PICKS.map(function(x){return '<button type="button" data-act="pick" data-v="'+x[0]+'">'+x[1]+'</button>'}).join('')+'</div>'+
      '<div class="row end"><span></span><button class="link" data-act="sortend">Stop here</button></div></div>';
    return;
  }
  var m = DC.M, a = m.lean.claimed[0];
  app.removeAttribute('data-painted');
  app.innerHTML = '<div class="pad"><p class="label">Taste sort · done</p><h1 class="display">A first sketch.</h1>'+
    '<div class="prose"><p>'+m.n.sort+' looks and '+m.pairs.length+' pairs, all blind.'+'</p>'+
    (a?'<p>So far you lean <b>'+esc(a.pole.toLowerCase())+'</b> over '+esc(a.other.toLowerCase())+': '+esc(DC.leanEvidence(a))+'. Expect it to shift as you meet more.</p>'+DC.ui.leanPhotos(m, a)
      :'<p>'+esc(DC.leanNone(m.lean))+' That is normal after one sitting.</p>')+
    '<p>The names stay hidden: you’ll meet these buildings properly, one a day. The Taste tab shows the sketch and how it changes.</p></div>'+
    '<div class="row end"><button class="btn ghost" data-act="sketch">See the sketch</button><button class="btn" data-act="sortdone">Start today</button></div></div>';
};
DC.sortPulse = function(p){
  var S=DC.S, it=S.items[S.i];
  DC.logOnce('s'+S.i,'pulse',{view:it.view, pid:it.pid, p:p, ctx:'sort', known:!!S.cur.known});
  S.cur={}; S.i++;
  if(S.i>=S.items.length){S.i=0; S.phase=S.pairs.length?'pair':'done'}
  DC.commit(); DC.render();
};
DC.sortPick = function(v){
  var S=DC.S, pr=S.pairs[S.i];
  DC.logOnce('sp'+S.i,'pair',{a:pr.a, b:pr.b, pick:v, win:v<0?pr.a:v>0?pr.b:null, margin:Math.abs(v), q:'moves', cls:'sort'});
  S.cur={}; S.i++;
  if(S.i>=S.pairs.length) S.phase='done';
  DC.commit(); DC.render();
};
DC.act.sortend = function(){DC.S.phase='done';DC.commit();DC.render()};
DC.act.sortdone = function(){DC.S=DC.newSession(DC.gameDay());DC.S.i=1;DC.S.t0=Date.now();DC.commit();DC.render()};
// "See the sketch": end the sort first, so coming back to Today shows today's session, not the sort.
DC.act.sketch = function(){DC.S=DC.newSession(DC.gameDay());DC.S.i=1;DC.commit();DC.tab='taste';DC.render();window.scrollTo(0,0)};
