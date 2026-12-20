// finds.js: "Bring your own". Benjamin saves buildings he meets in life or online (a photo, an
// optional name and what caught him). Each one comes back blind in a daily session three weeks
// later, once the moment's enthusiasm has faded: Pulse, what does it now, then his own note from
// the day he saved it. Finds live in the event log ('find', 'findback'), so they travel with
// Export/Import like everything else. The photo is stored small (800 px JPEG) to keep the log light.

DC.FIND_BACK = 21;      // days before a find comes back
DC.FIND_PX = 800;
DC.FIND_Q = 0.62;

// Saved finds, oldest first, and their returns by find id.
DC.findList = function(events){
  return (events||DC.store.events).filter(function(e){return e.k==='find' && e.fid && e.img});
};
DC.findBacks = function(events){
  var b = {}; (events||DC.store.events).forEach(function(e){if(e.k==='findback' && e.fid) b[e.fid] = e}); return b;
};
// The find due on a day: the oldest one at least FIND_BACK days old that hasn't come back.
// A find that came back today (in this day's session) still counts as due, so a resumed or
// re-planned session keeps its step.
DC.dueFind = function(day, events){
  var back = DC.findBacks(events), today = DC.dayNum(day);
  var due = DC.findList(events).filter(function(f){
    var b = back[f.fid];
    return (!b || b.day===day) && today - DC.dayNum(f.day) >= DC.FIND_BACK;
  });
  return due.length ? {fid:due[0].fid} : null;
};
DC.findById = function(fid){return DC.findList().filter(function(f){return f.fid===fid})[0] || null};

// ------------------------------------------------------------------ daily step
DC.renderStep.find = function(S){
  var c = S.cur, f = DC.findById(S.plan.find.fid), ph = S.phase || 'pulse';
  if(!f) return '<div class="pad"><p class="mute">That find is no longer here.</p><div class="row end"><span></span>'+DC.ui.next('Next', true, 'findnext')+'</div></div>';
  var weeks = Math.max(3, Math.round((DC.dayNum(S.day) - DC.dayNum(f.day))/7));
  var img = function(o){return DC.ui.stage('<img class="findimg" src="'+f.img+'" alt="One of your finds">', o)};
  if(ph==='pulse'){
    return '<div class="split">'+img({fit:300})+'<div class="sheet"><p class="label">One of yours · saved about '+weeks+' weeks ago</p>'+
      '<p class="q">Where are you on it now?</p>'+DC.ui.pulse('pulse', c.p)+'</div></div>';
  }
  if(ph==='why'){
    var l = c.lenses || [];
    return '<div class="split">'+img({short:true})+'<div class="sheet"><p class="label">One of yours</p>'+
      '<p class="q">'+esc(DC.ui.leanPhrase(c.p))+' What does it now?</p>'+
      DC.ui.chips('flens', Object.keys(DC.LENSES).map(function(k){return [k, DC.LENSES[k]]}), l)+
      '<input class="field" style="margin-top:10px" data-in="ftext" enterkeyhint="done" autocomplete="off" placeholder="In a few words (optional)" value="'+esc(c.ftext||'')+'">'+
      '<div class="row end"><button class="link" data-act="findwhy">Skip</button>'+DC.ui.next('Next', !!(l.length||(c.ftext||'').trim()), 'findwhy')+'</div></div></div>';
  }
  var then = [];
  if(f.p!=null) then.push('then '+DC.fmtPulse(f.p));
  then.push('now '+DC.fmtPulse(c.p));
  return '<div class="split">'+img({short:true})+'<div class="sheet">'+
    '<p class="label">Saved '+esc(DC.fmtDay(f.day))+'</p><h1 class="display" style="font-size:28px;line-height:32px">'+esc(f.name||'Untitled find')+'</h1>'+
    '<p class="placeline">'+then.join(' · ')+'</p>'+
    (f.note?'<p class="prose">Then you wrote: <span class="you">“'+esc(f.note)+'”</span></p>':'<p class="small mute">You didn’t write anything when you saved it.</p>')+
    ((c.lenses||[]).length||c.ftext?'<p class="prose">Now: '+(c.lenses||[]).map(function(k){return esc(DC.LENSES[k])}).join(', ')+(c.ftext?' — “'+esc(c.ftext)+'”':'')+'</p>':'')+
    '<p class="q" style="font-size:18px">Still a keeper?</p>'+
    DC.ui.chips('fverdict', [['keep','still a keeper'],['changed','for other reasons now'],['faded','it’s faded']], c.verdict)+
    '<div class="row end"><span></span>'+DC.ui.next('Next', !!c.verdict, 'findnext')+'</div></div></div>';
};

(function(){
  var pulse = DC.act.pulse;
  DC.act.pulse = function(v){
    var S = DC.S;
    if(S && S.mode==='daily' && DC.step()==='find' && (S.phase||'pulse')==='pulse'){
      S.cur.p = +v; DC.render(); setTimeout(function(){DC.go('why')}, 250); return;
    }
    return pulse.apply(this, arguments);
  };
})();
// Called first by DC.onInput (main.js); true when the field was one of these.
DC.findInput = function(el){
  var k = el.getAttribute('data-in'), S = DC.S;
  if(k==='ftext' && S){
    S.cur.ftext = el.value;
    clearTimeout(DC.tmp.ss); DC.tmp.ss = setTimeout(function(){DC.saveSession(DC.S)}, 400);
    var nx = document.getElementById('next'); if(nx) nx.disabled = !((S.cur.lenses||[]).length || el.value.trim());
    return true;
  }
  if((k==='fname' || k==='fnote' || k==='furl') && DC.T.find){DC.T.find[k] = el.value; return true}
  return false;
};
DC.act.flens = function(v){
  var c = DC.S.cur, l = c.lenses = c.lenses || [], i = l.indexOf(v);
  if(i>=0) l.splice(i,1); else { if(l.length>=3) l.shift(); l.push(v); }
  DC.render();
};
DC.act.findwhy = function(){DC.go('rev')};
DC.act.fverdict = function(v){DC.S.cur.verdict = v; DC.render()};
DC.act.findnext = function(){
  var S = DC.S, c = S.cur, fid = S.plan.find.fid;
  if(DC.findById(fid)) DC.logOnce('findback', 'findback', {fid:fid, p:c.p, lenses:c.lenses||[], text:(c.ftext||'').trim(), verdict:c.verdict||null});
  DC.nextStep();
};

// ------------------------------------------------------------------ capture (Study tab)
DC.T.find = null;
DC.act.findadd = function(){DC.T.find = {}; DC.render(); window.scrollTo(0,0)};
DC.act.findcancel = function(){DC.T.find = null; DC.render()};
DC.act.fpick = function(){var i = document.getElementById('findfile'); if(i) i.click()};
DC.act.fpulse = function(v){var F = DC.T.find; F.p = F.p===+v ? null : +v; DC.render()};
DC.findFile = function(input){
  var file = input.files && input.files[0]; if(!file) return;
  var F = DC.T.find; F.busy = true; DC.render();
  var url = URL.createObjectURL(file), im = new Image();
  im.onload = function(){
    var s = Math.min(1, DC.FIND_PX / Math.max(im.naturalWidth, im.naturalHeight));
    var cv = document.createElement('canvas');
    cv.width = Math.round(im.naturalWidth*s); cv.height = Math.round(im.naturalHeight*s);
    cv.getContext('2d').drawImage(im, 0, 0, cv.width, cv.height);
    F.img = cv.toDataURL('image/jpeg', DC.FIND_Q); F.busy = false; F.err = null;
    URL.revokeObjectURL(url); DC.render();
  };
  im.onerror = function(){F.busy = false; F.err = 'That file didn’t open as a photo. Try a JPEG or PNG.'; URL.revokeObjectURL(url); DC.render()};
  im.src = url;
};
DC.act.findsave = function(){
  var F = DC.T.find; if(!F || !F.img) return;
  var e = DC.log('find', {fid:DC.randId(8), img:F.img, name:(F.fname||'').trim(), note:(F.fnote||'').trim(), url:(F.furl||'').trim(), p:F.p!=null?F.p:null});
  if(!DC.save()){
    // Out of room: take it back out rather than leave a log that can't be saved.
    DC.store.events = DC.store.events.filter(function(x){return x!==e}); DC.reindex();
    F.err = 'Couldn’t save: this browser’s storage is full. Export a backup, then try a smaller photo.'; DC.render(); return;
  }
  DC.T.find = {saved:true}; DC.render(); window.scrollTo(0,0);
};
DC.renderFindForm = function(app){
  var F = DC.T.find;
  if(F.saved){
    app.innerHTML = '<div class="pad"><p class="label">Saved</p><h1 class="display">See you in three weeks.</h1>'+
      '<p class="mute">It will come back in a daily session, blind, once you’ve had time to forget why you saved it.</p>'+
      '<div class="row end"><button class="btn ghost" data-act="findadd">Add another</button><button class="btn" data-act="findcancel">Done</button></div></div>';
    return;
  }
  var pulse = DC.ui.pulse('fpulse', F.p);
  app.innerHTML = '<div class="pad"><p class="label">Bring a building</p><h1 class="display">Something that caught you.</h1>'+
    '<p class="mute">A photo you took, a screenshot, anything. It comes back blind in about three weeks.</p>'+
    '<input type="file" id="findfile" accept="image/*" style="display:none">'+
    (F.img ? '<div class="stage short" style="margin:12px 0"><img class="findimg" src="'+F.img+'" alt="Your find"></div><button class="link" data-act="fpick">Choose a different photo</button>'
           : '<div class="row" style="margin:16px 0"><button class="btn" data-act="fpick">'+(F.busy?'Reading the photo…':'Choose a photo')+'</button></div>')+
    (F.err?'<p class="small" style="color:var(--warn)">'+esc(F.err)+'</p>':'')+
    '<p class="label" style="margin:16px 0 6px">What is it? <span class="mute">(hidden until it comes back)</span></p>'+
    '<input class="field" data-in="fname" autocomplete="off" placeholder="Building, architect, place" value="'+esc(F.fname||'')+'">'+
    '<p class="label" style="margin:14px 0 6px">What caught you?</p>'+
    '<input class="field" data-in="fnote" autocomplete="off" placeholder="A line is plenty" value="'+esc(F.fnote||'')+'">'+
    '<p class="label" style="margin:14px 0 6px">Link <span class="mute">(optional)</span></p>'+
    '<input class="field" data-in="furl" type="url" autocomplete="off" placeholder="https://" value="'+esc(F.furl||'')+'">'+
    '<p class="label" style="margin:14px 0 6px">Where are you on it right now? <span class="mute">(optional)</span></p>'+pulse+
    '<div class="row end"><button class="link" data-act="findcancel">Cancel</button><button class="btn" data-act="findsave"'+(F.img?'':' disabled')+'>Save</button></div></div>';
  var inp = document.getElementById('findfile'); if(inp) inp.addEventListener('change', function(){DC.findFile(inp)});
};
// The Study list gets a "Your finds" block: a button to add one, how many are waiting (never which),
// and the ones that have come back.
DC.findsBlock = function(){
  var all = DC.findList(), back = DC.findBacks(), done = all.filter(function(f){return back[f.fid]}), waiting = all.length - done.length;
  var V = {keep:'still a keeper', changed:'for other reasons now', faded:'faded'};
  return '<div class="hr"></div><p class="label">Your finds</p>'+
    '<p class="mute small">Save buildings you come across. Each comes back blind in a daily session after three weeks.'+(waiting?' '+waiting+' waiting.':'')+'</p>'+
    '<div class="row"><button class="btn ghost" data-act="findadd">Bring a building</button></div>'+
    (done.length?'<ul class="journal small">'+done.slice().reverse().map(function(f){var b = back[f.fid];
      return '<li><div class="th"><img src="'+f.img+'" alt="" loading="lazy"></div><div><p class="label">'+esc(DC.fmtDay(f.day))+' → '+esc(DC.fmtDay(b.day))+'</p>'+
        '<p class="t">'+esc(f.name||'Untitled find')+'</p><p class="small mute">'+(f.p!=null?DC.fmtPulse(f.p)+' → ':'')+DC.fmtPulse(b.p)+(b.verdict?' · '+esc(V[b.verdict]||b.verdict):'')+'</p></div></li>'}).join('')+'</ul>':'');
};
(function(){
  var study = DC.renderStudy;
  DC.renderStudy = function(app){
    if(DC.T.find) return DC.renderFindForm(app);
    var r = study.apply(this, arguments);
    if(!DC.T.study.id){var pad = app.querySelector('.pad'); if(pad) pad.insertAdjacentHTML('beforeend', DC.findsBlock())}
    return r;
  };
})();
