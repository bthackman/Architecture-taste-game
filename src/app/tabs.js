// tabs.js: Study, Taste, Notebook and Settings.
DC.tab = 'today';
DC.T = {study:{}, notebook:{seg:'journal', lens:null}, taste:{}, settings:{}};

// ------------------------------------------------------------------ Study
// Buildings he has met, latest first; past 12 the rest fold away so Study stays short.
DC.metCards = function(met, card){
  var at = {}; DC.ev('reveal').concat(DC.ev('pulse').filter(function(e){return e.ctx==='reveal'})).forEach(function(e){if(!at[e.pid]||e.t>at[e.pid])at[e.pid]=e.t||''});
  var list = met.slice().sort(function(a,b){var x=at[a.id]||'',y=at[b.id]||'';return x<y?1:x>y?-1:0}).map(card);
  var grid = function(a){return '<div class="cards" style="margin-top:16px">'+a.join('')+'</div>'};
  return grid(list.slice(0,12))+(list.length>12?'<details class="more"><summary>'+(list.length-12)+' more</summary>'+grid(list.slice(12))+'</details>':'');
};
DC.renderStudy = function(app){
  var st = DC.T.study, m = DC.M;
  if(st.draw)return DC.renderDraw(app,st);
  if(st.ts)return DC.renderTasteStudy(app,st.ts);
  if(st.wall)return DC.renderWall(app,st);
  var met = DC.lib.all.filter(function(p){return m.revealed[p.id]});
  if(st.find) return DC.renderFind(app, st);
  if(st.id && st.dr && DC.lib.byId[st.id] && DC.elevFor(st.id)) return DC.renderStudyDrill(app, DC.lib.byId[st.id], st);
  if(!st.id){
    var drills = met.filter(function(p){return DC.elevFor(p.id)});
    var hidden = DC.lib.live.length - met.length;
    app.innerHTML = '<div class="pad"><p class="label">Study</p>'+DC.drawCard()+DC.wallsHtml()+DC.tasteCard()+'<h1 class="display">Buildings you’ve met</h1>'+
      '<p class="mute">Every view, the full reading and the technical reads. Buildings join this list once you’ve met them by name, so Study never spoils a blind look.'+(hidden>0?' '+hidden+' more are still to come.':'')+'</p>'+
      (met.length?DC.metCards(met, function(p){
        return '<button class="card" data-act="study" data-v="'+p.id+'">'+DC.ui.img(p.hero.vid,{lazy:true})+'<div class="nm">'+esc(p.name)+'</div><div class="small mute">'+esc(p.arch)+' · '+p.year+(p.views.length>1?' · '+p.views.length+' views':'')+(p.tech?' · '+p.tech.length+' read':'')+'</div></button>'})
        :'<p class="mute" style="margin-top:16px">Nothing yet. Play today’s session first.</p>')+
      (drills.length?'<div class="sig" style="margin-top:18px"><p class="label">Drills</p><p class="small mute">Your move and Spot the edit, on simple elevations of buildings you’ve met.</p><div class="chips">'+
        drills.map(function(p){return '<button class="chip sm" data-act="study" data-v="'+p.id+'" data-drill="1">'+esc(p.name)+'</button>'}).join('')+'</div></div>':'')+
      DC.findsHtml(st)+DC.studyLink()+'</div>';
    var ff = document.getElementById('findfile');
    if(ff) ff.onchange = function(){DC.findFileChosen(ff.files && ff.files[0])};
    DC.ui.galInit(app);
    return;
  }
  var p = DC.lib.byId[st.id];
  var all = [].concat(p.hero.ph||[]).map(function(n){return [n[0], n[1], 'In the main photo']})
    .concat((p.notes||[]).map(function(n){return [n[0], n[1], '']}))
    .concat((p.bf||[]).map(function(n){return [n[0], n[1], 'Beyond the frame']}));
  var answered = {}; DC.ev('study').forEach(function(e){if(e.pid===p.id&&e.mode==='drawing'&&e.q!=null)answered[e.q]=e});
  var tech = (p.tech||[]).filter(function(t){return DC.lib.view[t.vid]||t.vid===p.id}).map(function(t,i){
    var open = st.open&&st.open[i], prev = answered[i];
    return '<div class="sig"><p class="label">Technical read</p><p class="serif" style="font-size:18px;margin:4px 0 8px">'+esc(t.q)+'</p>'+
      (t.vid!==p.hero.vid&&DC.lib.view[t.vid]?'<div class="stage short">'+DC.ui.img(t.vid,{lazy:true})+'</div>':'')+
      (open?'<p class="prose" style="margin-top:8px">'+esc(t.a)+'</p><p class="drafted">Drafted by Claude.</p>'
        :'<textarea class="field" data-in="tq'+i+'" placeholder="Your prediction">'+esc((st.ans&&st.ans[i])||(prev&&prev.answer)||'')+'</textarea><div class="row end"><span></span><button class="btn ghost" data-act="techshow" data-v="'+i+'">Compare</button></div>')+'</div>';
  }).join('');
  app.innerHTML = '<div class="pad"><button class="link" data-act="studyback">← All buildings</button>'+
    '<h1 class="display">'+esc(p.name)+'</h1><p class="label who">'+esc(p.arch)+' · '+p.year+' · '+esc(p.place)+(p.mv?' · '+esc(p.mv):'')+'</p>'+
    (p.yearNote?'<p class="small mute yearnote">'+esc(p.yearNote)+'</p>':'')+
    DC.ui.gallery(DC.ui.galViews(p, p.hero.vid), {key:'study', blind:false, h:'study', cap:true, lazy:true})+
    DC.studyFeelHtml(p, st)+
    DC.studyPinsNote(p)+DC.dialogueButton(p.id)+DC.studioButton(p.id)+
    (DC.counterpoints[p.id]?'<div class="sig"><p class="label">Counterpoint</p><p class="prose">'+esc(DC.counterpoints[p.id])+'</p></div>':'')+
    DC.studyDrillHtml(p, st)+
    (p.intent?'<p class="prose">'+esc(p.intent)+'</p>':'')+
    '<ul class="notes prose">'+all.map(function(n){return '<li><span class="label">'+esc(DC.LENS_LONG[n[0]]||n[0])+(n[2]?' · '+n[2]:'')+'</span>'+esc(n[1])+'</li>'}).join('')+
    (p.cv&&p.cv[0]?'<li><span class="label">In conversation with</span>'+esc(p.cv[0])+(p.cv[1]?': '+esc(p.cv[1]):'')+'</li>':'')+'</ul>'+
    (DC.consequences(p).length?'<div class="sig"><p class="label">Consequences</p><ul class="notes prose">'+DC.consequences(p).map(function(x){return '<li><span class="label">'+esc(x.label)+'</span>'+esc(x.text)+' <a class="small" href="'+esc(x.src)+'" target="_blank" rel="noopener">source</a></li>'}).join('')+'</ul></div>':'')+
    (p.take?'<div class="sig">'+DC.ui.take(p.take)+'</div>':'')+
    (p.ask?'<div class="sig"><p class="label">A question</p><p class="serif" style="font-size:18px">'+esc(p.ask)+'</p></div>':'')+
    tech+
    ((p.sources||[]).length?'<div class="sig"><p class="label">Sources</p>'+p.sources.map(function(s){return '<p class="small"><a href="'+esc(s.url)+'" target="_blank" rel="noopener">'+esc(s.label||s.url)+'</a></p>'}).join('')+'</div>':'')+
    '<p class="drafted" style="margin-top:16px">Reading drafted by Claude. <button class="link" data-act="studyflag">Flag a fact</button></p>'+
    (st.flag?'<textarea class="field" data-in="sflag" placeholder="What’s wrong or missing?"></textarea><div class="row end"><span></span><button class="btn ghost" data-act="studyflagsave">Save note</button></div>':'')+
    '</div>';
  DC.ui.galInit(app);
  DC.ui.pinsDraw(app, DC.studyPins(p));
};
// His pins on this building, from the latest Why that has any.
DC.studyPins = function(p){
  var w = DC.ev('why').filter(function(e){return (e.pid||DC.lib.pidOf[e.view])===p.id && e.pins && e.pins.length});
  return w.length ? DC.last(w).pins : [];
};
DC.studyPinsNote = function(p){
  var pins = DC.studyPins(p); if(!pins.length) return '';
  var w = DC.last(DC.ev('why').filter(function(e){return (e.pid||DC.lib.pidOf[e.view])===p.id && e.pins && e.pins.length}));
  return '<p class="small mute">Your pins from '+esc(DC.fmtDay(w.day))+': '+esc(pins.map(function(q){return DC.LENSES[q.lens]||'Detail'}).join(', '))+' (swipe the photos to find them).</p>';
};
// Feel in Study: what he felt before (first look, revisits, earlier studies), and a fresh answer now.
DC.studyFeelHtml = function(p, st){
  var past = DC.feelsFor(p.id).map(function(e){
    var where = {read:'first look', drawing:'the drawing', revisit:'Then & now', study:'Study'}[e.ctx] || 'first look';
    return '<li><span class="label">'+esc(DC.fmtDay(e.day))+' · '+where+'</span> <span class="you">'+esc(DC.feelWords(e))+'</span></li>';
  }).join('');
  var body = st.feelSaved
    ? '<p class="small">Saved: <span class="you">'+esc(st.feelSaved)+'</span>.</p>'
    : DC.ui.feel({feels:st.feels, text:st.feelText, act:'sfeel', input:'sfeeltext', q:'How does this make you feel?', noNext:true})+
      '<div class="row end" style="position:static;box-shadow:none"><button class="link" data-act="sfeelnone">Nothing much</button><button class="btn ghost" data-act="sfeelsave"'+((st.feels||[]).length||(st.feelText||'').trim()?'':' disabled')+'>Save</button></div>';
  return '<div class="sig"><p class="label">Feel</p>'+(past?'<ul class="journal small">'+past+'</ul>':'')+body+'</div>';
};
DC.act.sfeel = function(v){var st=DC.T.study;st.feels=DC.feelToggle(st.feels,v);DC.render()};
DC.act.sfeelnone = function(){var st=DC.T.study;st.feels=[];st.feelText='';DC.act.sfeelsave(true)};
DC.act.sfeelsave = function(none){
  var st=DC.T.study, p=DC.lib.byId[st.id], c={feels:none===true?[]:st.feels, feelText:none===true?'':st.feelText, feelNone:none===true};
  var pay=DC.feelPayload(c, {view:p.hero.vid, pid:p.id}, 'study');
  DC.log('feel', pay); DC.save(); DC.M = DC.model(DC.store.events, DC.lib);
  st.feelSaved = DC.feelWords(pay); st.feels=[]; st.feelText='';
  DC.render();
};
DC.act.study = function(v, el){
  DC.T.study={id:v, open:{}, ans:{}};
  if(el && el.getAttribute && el.getAttribute('data-drill')) DC.T.study.dr = {kind:'move', built:Math.random()<0.5?'a':'b'};
  DC.render();window.scrollTo(0,0);
};
DC.act.studyback = function(){DC.T.study={};DC.render()};
DC.act.techshow = function(v){
  var st=DC.T.study, i=+v, ans=(st.ans&&st.ans[i])||'';
  DC.log('study',{mode:'drawing', pid:st.id, q:i, answer:ans.trim()}); DC.save();
  st.open[i]=true; DC.render();
};
DC.act.studyflag = function(){DC.T.study.flag=true;DC.render()};
DC.act.studyflagsave = function(){var t=document.querySelector('[data-in=sflag]');if(t&&t.value.trim()){DC.log('correct',{pid:DC.T.study.id, text:t.value.trim()});DC.save()}DC.T.study.flag=false;DC.render()};

// ------------------------------------------------------------------ Taste
DC.renderTaste = function(app){
  var m = DC.M, L = DC.lib, T = DC.T.taste;
  var gate = function(n, need, what){return '<p class="why">'+n+' of '+need+' '+what+' so far.</p>'};
  var sig = function(label, val, why){return '<div class="sig"><p class="label">'+label+'</p><div class="v">'+val+'</div>'+(why||'')+'</div>'};
  var st = DC.ev('statement'), latest = DC.last(st), draft = DC.statementDraft(m, L);
  var statement = '<div class="sig"><p class="label">Your statement'+(st.length?' · version '+st.length:'')+'</p>'+
    (T.edit ? '<textarea class="field" data-in="stmt" style="min-height:140px">'+esc(T.text!=null?T.text:(latest?latest.text:''))+'</textarea>'+
      '<div class="row end">'+(draft?'<button class="link" data-act="stmtdraft">Start from a draft</button>':'<span class="small mute">A draft from your data appears after 15 looks.</span>')+'<button class="btn" data-act="stmtsave">Save version</button></div>'
     : (latest ? '<p class="insight" style="white-space:pre-line">'+esc(latest.text)+'</p>' : '<p class="mute">In your own words: what do you trust in a building, what do you distrust, and what do you keep coming back to? <i>I trust buildings that… I’m wary of… I keep coming back to…</i></p>')+
       '<button class="link" data-act="stmtedit">'+(latest?'Edit':'Write it')+'</button>')+'</div>';
  // canon
  var canon = m.canon.filter(function(c){return m.revealed[c.pid]}).slice(0,12);
  var unrevealed = m.canon.filter(function(c){return !m.revealed[c.pid]}).length;
  var canonHtml = canon.length ? '<ol class="canon">'+canon.map(function(c){return '<li><span class="nm">'+esc(L.byId[c.pid].name)+'</span><span class="num small"><b>'+DC.fmtPulse(Math.round(c.score*10)/10)+'</b> <span class="mute">mean '+DC.fmtPulse(c.mean)+' · n '+c.n+'</span></span></li>'}).join('')+'</ol>' : '<p class="mute">Your canon fills in as you meet buildings by name.</p>';
  if(unrevealed) canonHtml += '<p class="small mute">'+unrevealed+' more you’ve only seen blind count toward where you lean, not this list.</p>';
  // axes
  var lean = m.lean, met = function(rows, sign){return rows.filter(function(x){return x.y*sign>0&&m.revealed[x.pid]}).slice(0,3).map(function(x){return esc(L.byId[x.pid].name)}).join(', ')};
  var axes = lean.axes.map(function(x,i){
    var a=DC.AXES[i], on=x.claimed, gap=x.sides[1].mean-x.sides[0].mean, up=on&&met(x.liked.rows,1), dn=on&&met(x.less.rows,-1);
    return '<div class="axis"><details class="more"><summary><span class="ends" style="display:inline-flex;width:calc(100% - 20px)"><span class="'+(on&&x.dir<0?'on':'')+'">'+a[0]+'</span><span class="'+(on&&x.dir>0?'on':'')+'">'+a[1]+'</span></span></summary>'+DC.ui.axisHelp(i)+'</details>'+
      '<div class="track">'+(on?'<i style="left:'+(50+Math.max(-45,Math.min(45,gap*18)))+'%"></i>':'')+'</div></div>'+
      (on?'<p class="small">You lean '+x.pole.toLowerCase()+': '+esc(DC.leanEvidence(x))+'.</p>'+
        (up||dn?'<p class="small mute">'+[up&&x.pole+', rated high: '+up, dn&&x.other+', rated low: '+dn].filter(Boolean).join('<br>')+'</p>':'')
        :'<p class="small mute">'+(lean.enough?'No reliable lean. ':'')+x.sides[0].n+' '+a[0].toLowerCase()+' and '+x.sides[1].n+' '+a[1].toLowerCase()+' buildings rated.</p>')}).join('');
  // signals
  var pl = m.placement, cons = m.consistency, ind = m.independence, bl = m.blindness;
  var signals =
    sig('Placement · scored', pl.n>=pl.need ? '<span class="num">median miss '+Math.round(pl.medianErr)+' years · region '+pl.regionHits+' of '+pl.of+'</span>' : '—',
      pl.n>=pl.need ? '<p class="why">Your last '+pl.of+' guesses on buildings you didn’t recognise. '+DC.placeBaseText(pl)+'</p>' : gate(pl.n, pl.need, 'unrecognised guesses'))+
    sig('Consistency', cons.n>=cons.need ? '<span class="num">held within one step on '+cons.held+' of '+cons.n+' repeats</span>' : '—',
      cons.n>=cons.need ? '<p class="why">Chance, given how you use the scale: about '+Math.round(cons.chance*cons.n)+' of '+cons.n+'. Not a grade: taste is allowed to move.</p>' : gate(cons.n, cons.need, 'same-photo repeats'))+
    sig('Different photographs',cons.changedView+' alternate views','<p class="why">Only repeats of the same image count toward consistency. '+cons.unknown+' older repeats have no view comparison.</p>')+
    sig('Response to context',ind.nAll?ind.all.toFixed(1)+' steps on average':'—',
      '<p class="why">From quiet look to reveal across '+ind.nAll+' unrecognised reads. Additional photographs, reflection and project information may all contribute.</p>')+
    sig('Blindness', bl.n ? '<span class="num">'+bl.unknown+' of '+bl.n+' unrecognised at first sight</span>' : '—', '<p class="why">“I know this” takes a building out of Placement and Response to context.</p>');
  // slow burn
  var grew = m.slow.filter(function(s){return s.d>=1&&m.revealed[s.pid]}).sort(function(a,b){return b.d-a.d});
  var faded = m.slow.filter(function(s){return s.d<=-1&&m.revealed[s.pid]}).sort(function(a,b){return a.d-b.d});
  var sl = function(a){return a.slice(0,6).map(function(s){return '<li><span class="nm">'+esc(L.byId[s.pid].name)+'</span><span class="num small mute">'+DC.fmtPulse(s.blind)+' → '+DC.fmtPulse(s.still)+'</span></li>'}).join('')};
  var slow = (grew.length||faded.length) ? (grew.length?'<p class="small mute" style="margin:8px 0 0">Grew on you in the quiet look</p><ul class="canon">'+sl(grew)+'</ul>':'')+(faded.length?'<p class="small mute" style="margin:8px 0 0">Cooled on a longer look</p><ul class="canon">'+sl(faded)+'</ul>':'')
    : '<p class="mute">Buildings whose Pulse moves during the quiet look show up here.</p>';
  // exposure
  var ex = m.exposure, bars = function(obj, names){var keys=Object.keys(obj).sort(function(a,b){return obj[b]-obj[a]}),max=Math.max.apply(null,[1].concat(keys.map(function(k){return obj[k]})));
    return '<div class="bars">'+keys.map(function(k){return '<span>'+esc((names&&names[k])||k)+'</span><div><i style="width:'+(obj[k]/max*100)+'%"></i></div><span class="num">'+obj[k]+'</span>'}).join('')+'</div>'};
  var exposure = ex.n ? '<p class="small mute">'+ex.n+' buildings shown so far, '+ex.ca+' Canadian. Liking grows with exposure, so read your taste against this.</p>'+bars(ex.region, DC.REGION_NAME)+'<div style="height:12px"></div>'+bars(ex.era) : '<p class="mute">Nothing shown yet.</p>';
  var lenses = Object.keys(DC.LENSES).filter(function(k){return m.lensCount[k]}).length ? bars(Object.keys(DC.LENSES).reduce(function(o,k){o[k]=m.lensCount[k]||0;return o},{}), DC.LENSES) : '<p class="mute">The lenses you name appear here.</p>';
  var a = m.articulation;
  app.innerHTML = '<div class="pad"><p class="label">Your taste · '+esc(DC.MONTHS[+DC.gameDay().slice(5,7)-1])+' '+DC.gameDay().slice(0,4)+'</p><h1 class="display">What you seem to like</h1>'+
    '<p class="mute">Descriptions of your own answers, against your own past. No grades: only Placement has a right answer.</p>'+
    statement+
    '<div class="sig"><p class="label">Where you lean · from '+lean.n+' building'+(lean.n===1?'':'s')+' and '+m.pairs.length+' pair'+(m.pairs.length===1?'':'s')+'</p><p class="small'+(lean.claimed.length?' mute':'')+'">'+
      (lean.claimed.length?'A dot appears only where the pattern would turn up by chance at most 1 time in 50. Low ratings count as much as high ones.':esc(DC.leanNone(lean)))+' Tap a pair of words to see what they mean.</p>'+axes+'</div>'+
    '<div class="sig"><p class="label">Your canon · shrunk score, with n</p>'+canonHtml+'<p class="why">Ranked by the score in bold: your mean Pulse pulled toward zero while there are few looks (mean × n ÷ (n + 2)), so one strong reaction doesn’t top the list.</p></div>'+
    signals+
    '<div class="sig"><p class="label">Slow burn</p>'+slow+'</div>'+
    '<div class="sig"><p class="label">Feelings</p>'+DC.feelingsHtml(m, bars)+'</div>'+
    '<div class="sig"><p class="label">Where your eye goes</p>'+DC.eyeHtml(m, bars)+'</div>'+
    '<div class="sig"><p class="label">Your moves</p>'+DC.movesHtml(m)+'</div>'+
    '<div class="sig"><p class="label">Lenses you name</p>'+lenses+'<p class="why">Words: '+a.chips+' opposites picked, '+a.own+' glossary words in your own writing, '+a.withText+' whys with words.</p></div>'+
    '<div class="sig"><p class="label">What this game has shown you</p>'+exposure+'</div>'+
    DC.observationsHtml()+
    '<div class="sig timing"><p class="label">Session length</p>'+DC.timingHtml()+'</div>'+
    DC.backupLine()+
    '</div>';
};
// "Where your eye goes": his evidence pins by kind of view and by lens.
DC.EYE_KIND = {exterior:'wide', context:'wide', interior:'interior', detail:'detail', plan:'drawing', section:'drawing', drawing:'drawing', model:'drawing'};
DC.eyeHtml = function(m, bars){
  var pins = m.pins;
  if(!pins.length) return '<p class="mute">On the Why step, tap the photo to pin what makes you say it. Your pins collect here.</p>';
  var kind = {wide:0, interior:0, detail:0, drawing:0}, lens = {};
  pins.forEach(function(q){var k = DC.EYE_KIND[q.type]; if(k) kind[k]++; lens[q.lens] = (lens[q.lens]||0)+1});
  var whys = {}; pins.forEach(function(q){whys[q.id] = 1});
  var top = Object.keys(kind).sort(function(a,b){return kind[b]-kind[a]})[0];
  return '<p class="small">'+pins.length+' pin'+(pins.length===1?'':'s')+' on '+Object.keys(whys).length+' look'+(Object.keys(whys).length===1?'':'s')+'. By kind of photo:</p>'+bars(kind)+
    '<div style="height:12px"></div><p class="small">By lens:</p>'+bars(lens, Object.assign({Detail:'Detail'},DC.LENSES))+
    (pins.length>=5&&kind[top]?'<p class="why">So far your evidence is mostly in '+(top==='wide'?'wide views':top==='drawing'?'drawings':top+' photos')+'. That partly reflects which photos each building has.</p>':'');
};
// Session length: median and 90th percentile of visible time, and the step that takes longest on average.
DC.PHASE_NAMES = {first:'First sight', quiet:'Quiet look', still:'Still there?', feel:'Feel', why:'Why', revision:'Second observation', twist:'Twist', place:'Place it', reveal:'Reveal',
  move:'Your move', edit:'Spot the edit', thennow:'Then & now', flash:'Flash', pair:'Pair', look:'Look back'};
DC.fmtSecs = function(s){s = Math.round(s); return Math.floor(s/60)+':'+DC.pad(s%60)};
DC.timingStats = function(){
  var ds = DC.ev('day').filter(function(e){return e.complete && e.phases && typeof e.phases==='object'});
  var tots = ds.map(function(e){var t=0;Object.keys(e.phases).forEach(function(k){t+=+e.phases[k]||0});return t}).filter(function(t){return t>0});
  if(!tots.length) return null;
  var srt = tots.slice().sort(function(a,b){return a-b});
  var p90 = srt[Math.min(srt.length-1, Math.ceil(0.9*srt.length)-1)];
  var sum = {}, cnt = {};
  ds.forEach(function(e){Object.keys(e.phases).forEach(function(k){sum[k]=(sum[k]||0)+(+e.phases[k]||0);cnt[k]=(cnt[k]||0)+1})});
  var slow = Object.keys(sum).filter(function(k){return k!=='quiet'}).sort(function(a,b){return sum[b]/cnt[b]-sum[a]/cnt[a]})[0];
  return {n:tots.length, median:DC.median(tots), p90:p90, slow:slow, slowMean:slow?sum[slow]/cnt[slow]:0};
};
DC.timingHtml = function(){
  var t = DC.timingStats();
  if(!t) return '<p class="mute">Time on screen per step is measured as you play (paused when you switch away). It shows here after your first full session.</p>';
  return '<p class="v num">median '+DC.fmtSecs(t.median)+' · 90th percentile '+DC.fmtSecs(t.p90)+'</p>'+
    (t.slow?'<p class="small">Slowest step on average: <b>'+esc(DC.PHASE_NAMES[t.slow]||t.slow)+'</b> ('+DC.fmtSecs(t.slowMean)+'), not counting the timed quiet look.</p>':'')+
    '<p class="why">From '+t.n+' session'+(t.n===1?'':'s')+', counting only time the game was on screen. No target: it’s here to help shape the game.</p>';
};
// Feelings: most frequent, and for the top three the Pulse, lenses and buildings that go with them.
DC.FEEL_NEED = 5;
DC.feelingsHtml = function(m, bars){
  var rs = m.feelReads.filter(function(r){return r.feels.length}), n = rs.length;
  if(n < DC.FEEL_NEED) return '<p class="mute">“How does this make you feel?” answers collect here.</p><p class="why">'+n+' of '+DC.FEEL_NEED+' looks with a feeling so far.</p>';
  var cnt = {}; rs.forEach(function(r){r.feels.forEach(function(f){cnt[f]=(cnt[f]||0)+1})});
  var keys = Object.keys(cnt).sort(function(a,b){return cnt[b]-cnt[a]});
  var top = {}; keys.slice(0,8).forEach(function(k){top[k]=cnt[k]});
  var rows = keys.slice(0,3).filter(function(k){return cnt[k]>=2}).map(function(f){
    var with_ = rs.filter(function(r){return r.feels.indexOf(f)>=0});
    var ps = with_.map(function(r){return r.p}).filter(function(p){return p!=null});
    var lc = {}; with_.forEach(function(r){r.lenses.forEach(function(l){lc[l]=(lc[l]||0)+1})});
    var ls = Object.keys(lc).sort(function(a,b){return lc[b]-lc[a]}).slice(0,2).map(function(l){return DC.LENSES[l]});
    var bs = with_.filter(function(r){return m.revealed[r.pid]}).map(function(r){return DC.lib.byId[r.pid].name}).filter(function(x,i,a){return a.indexOf(x)===i}).slice(0,3);
    return '<li><span class="nm you">'+esc(f)+'</span> <span class="small mute num">'+with_.length+'× · mean Pulse '+(ps.length?DC.fmtPulse(Math.round(DC.mean(ps)*10)/10):'—')+'</span>'+
      (ls.length?'<br><span class="small">with '+esc(ls.join(', '))+'</span>':'')+(bs.length?'<br><span class="small mute">'+esc(bs.join(' · '))+'</span>':'')+'</li>';
  }).join('');
  var none = m.feelReads.filter(function(r){return r.none}).length;
  return bars(top)+(rows?'<ul class="journal" style="margin-top:10px">'+rows+'</ul>':'')+
    '<p class="why">From '+n+' looks where you named a feeling'+(none?' ('+none+' more were “nothing much”)':'')+'. The lenses are the ones you gave in the Why that followed.</p>';
};
// The bar to beat for Place it, from the real library: always naming its most common region, and
// always guessing its single best decade.
DC.placeBaseText = function(pl){
  var b = pl.base; if(!b) return '';
  var exp = Math.round(b.regionShare*pl.of*10)/10;
  return 'The bar to beat: always answering '+DC.REGION_NAME[b.region]+' would get about '+String(exp).replace(/\.0$/,'')+' of '+pl.of+' regions right ('+Math.round(b.regionShare*100)+'% of these buildings are there), and always guessing the '+DC.decadeLabel(b.decade)+' would miss by a median '+Math.round(b.decadeErr)+' years.';
};
DC.observationsHtml = function(){
  var obs = DC.allInsights(DC.gameDay()).filter(function(o){return o.kind!=='early'||DC.M.n.days<14}).slice(0,6);
  if(!obs.length) return '';
  return '<div class="sig"><p class="label">Observations</p><ul class="journal">'+obs.map(function(o){
    var refs=(o.refs||[]).map(function(id){return DC.ix.byId[id]}).filter(Boolean).slice(-8);
    return '<li><p class="t">'+esc(o.text)+'</p>'+(refs.length?'<details class="more small"><summary>Why does the app think this?</summary><ul class="journal">'+refs.map(DC.describeEvent).join('')+'</ul></details>':'')+'</li>'}).join('')+'</ul></div>';
};
DC.backupLine = function(){
  var meta = DC.store.meta, n = DC.store.events.length, last = meta.lastExport;
  var days = last ? Math.floor((DC.now()-new Date(last))/864e5) : null;
  var newer = n - (meta.lastExportN||0);
  var txt = last ? 'Last backup '+(days===0?'today':days+' day'+(days===1?'':'s')+' ago')+'.' : 'Not backed up yet.';
  var nudge = (!last && n>50) || (days>14 && newer>50);
  return '<div class="sig"><p class="label">Backup</p><p class="'+(nudge?'':'mute')+'">'+txt+' <button class="link" data-tab="settings">Back up</button></p></div>';
};
DC.act.stmtedit = function(){DC.T.taste={edit:true};DC.render()};
DC.act.stmtdraft = function(){DC.T.taste.text=DC.statementDraft(DC.M, DC.lib);DC.render()};
DC.act.stmtsave = function(){var t=document.querySelector('[data-in=stmt]');if(t&&t.value.trim()){DC.log('statement',{text:t.value.trim()});DC.save()}DC.T.taste={};DC.render()};

// ------------------------------------------------------------------ Notebook
DC.renderNotebook = function(app){
  var nb = DC.T.notebook, m = DC.M;
  var seg = '<div class="seg" role="group">'+[['journal','Journal'],['words','Words'],['principles','Principles']].map(function(s){return '<button data-act="nbseg" data-v="'+s[0]+'" aria-pressed="'+(nb.seg===s[0])+'">'+s[1]+'</button>'}).join('')+'</div>';
  var body = nb.seg==='principles'?DC.principlesHtml(nb):nb.seg==='words' ? DC.wordsHtml(m) : DC.journalHtml(m, nb.lens);
  app.innerHTML = '<div class="pad"><p class="label">Notebook</p><h1 class="display" style="margin-bottom:14px">In your words</h1>'+seg+body+'</div>';
};
DC.journalHtml = function(m, lens){
  var L = DC.lib, items = [], feltBy = {};
  var revisions=new Map(DC.ev('revision').map(function(r){return [r.whyId,r]}));
  var encounters=new Map(m.encounters.map(function(r){return [r.blind.sid||r.blind.id.replace(/-blind$/,''),r]}));
  // Feelings sit with the why (or the Then & now) of the same look; Study feelings get their own entry.
  DC.ev('feel').forEach(function(e){if(e.ctx!=='study'){var k=e.day+'|'+(e.pid||L.pidOf[e.view])+'|'+(e.ctx==='revisit'?'r':'w');feltBy[k]=e}});
  var felt = function(e, kind){var f=feltBy[e.day+'|'+(e.pid||L.pidOf[e.view])+'|'+kind];return f?'<p class="small">Felt <span class="you">'+esc(DC.feelWords(f))+'</span></p>':''};
  var nm = function(e){var pid=e.pid||(e.view&&L.pidOf[e.view]);return pid?DC.ui.pname(pid, m):''};
  DC.store.events.forEach(function(e){ try{
    var head = DC.fmtDay(e.day), body = '', lenses = [];
    if(e.k==='why'){ if(!(e.text||(e.pins||[]).length||(e.lenses&&e.lenses.length)||e.cantSay)) return; lenses=e.lenses||[];
      var terms=(e.terms||[]).map(function(t){var g=DC.glossary().term[t];return g?g.t.term:null}).filter(Boolean);
      body = felt(e,'w')+(lenses.length?'<p class="small mute">'+lenses.map(function(l){return DC.LENSES[l]}).join(', ')+(terms.length?' · '+esc(terms.join(', ')):'')+'</p>':'')+(e.text?'<p class="t">“'+esc(e.text)+'”</p>':'')+(e.cantSay?'<p class="small mute">Couldn’t say yet.</p>':'');
      var revision=revisions.get(e.id);
      if(revision)body+='<p class="small mute">'+esc(revision.question)+'</p><p class="t">'+esc(revision.text)+'</p>';
      if(e.pins&&e.pins.length)body+='<p class="small mute">Pinned details · '+e.pins.length+'</p>';
      var r=encounters.get(e.sid||e.id.replace(/-why$/,''));
      head+=' · '+esc(nm(e))+(r?' · '+DC.fmtPulse(r.blind.p)+(r.reveal?' → '+DC.fmtPulse(r.reveal.p):''):''); }
    else if(e.k==='studio'&&e.text){
      head+=' · '+esc(DC.TWISTS[e.exercise]||'Studio')+' · '+esc(nm(e));
      body='<p class="small mute">'+esc(DC.STUDIO_PROMPTS[e.exercise]||'')+'</p><p class="t">'+esc(e.text)+'</p>';
    }
    else if(e.k==='essence'&&e.text){ head+=' · six words · '+esc(nm(e)); body='<p class="t">'+esc(e.text)+'</p>'; }
    else if(e.k==='revisit'){ head+=' · then & now · '+esc(nm(e)); body=felt(e,'r')+'<p class="small mute">'+esc(DC.CHANGE_WORDS[e.change]||e.change||'')+'</p>'+(e.text?'<p class="t">'+esc(e.text)+'</p>':''); }
    else if(e.k==='subtract'&&(e.text||e.move)){ head+=' · subtract · '+esc(nm(e)); body='<p class="t">'+esc(e.move||e.text)+'</p>'; }
    else if(e.k==='steal'&&e.text){ head+=' · steal · '+esc(nm(e)); body='<p class="t">'+esc(e.text)+'</p>'; }
    else if(e.k==='correct'){ head+=' · your correction · '+esc(e.pid?DC.ui.pname(e.pid,m):''); body='<p class="t">'+esc(e.text)+'</p>'; }
    else if(e.k==='pair'&&(e.text||e.lens)&&e.cls!=='sort'){ lenses=e.lens?[e.lens]:[];
      var w=e.win?(L.pidOf[e.win]||e.win):null, lo=e.win?(e.win===e.a?e.b:e.a):null;
      head+=' · pair'+(w?' · '+esc(DC.ui.pname(w,m))+' over '+esc(DC.ui.pname(L.pidOf[lo]||lo,m)):'');
      body=(e.lens?'<p class="small mute">tipped by '+DC.LENSES[e.lens]+'</p>':'')+(e.text?'<p class="t">“'+esc(e.text)+'”</p>':''); }
    else if(e.k==='feel'&&e.ctx==='study'){ head+=' · felt, in Study · '+esc(nm(e)); body='<p class="t you">'+esc(DC.feelWords(e))+'</p>'; }
    else if(e.k==='statement'){ head+=' · statement'; body='<p class="t" style="white-space:pre-line">'+esc(e.text)+'</p>'; }
    else if(e.k==='study'&&e.answer){ head+=' · '+(e.mode==='drawing'?'drawing read':'study')+' · '+esc(e.pid?DC.ui.pname(e.pid,m):nm(e)); body='<p class="t">'+esc(e.answer)+'</p>'; }
    else return;
    if(lens && lenses.indexOf(lens)<0) return;
    items.push('<li><p class="label">'+head+'</p>'+body+'</li>');
  }catch(err){ /* one unreadable event never blanks the Notebook */ } });
  var filt = '<div class="chips" style="margin-bottom:8px">'+[['','All']].concat(Object.keys(DC.LENSES).map(function(k){return [k, DC.LENSES[k]]})).map(function(x){
    return '<button class="chip sm'+((lens||'')===x[0]?' on':'')+'" data-act="nblens" data-v="'+x[0]+'">'+x[1]+'</button>'}).join('')+'</div>';
  return filt+(items.length?'<ul class="journal">'+items.reverse().join('')+'</ul>':'<p class="mute">Your whys, six-word essences and notes collect here.</p>')+
    (items.length?'<div class="row end"><span></span><button class="btn ghost" data-act="copyjournal">Copy as text</button></div>':'');
};
DC.CHANGE_WORDS = {more:'I see more', differently:'I see differently', same:'same', lost:'lost interest'};
DC.wordsHtml = function(m){
  var g = DC.glossary(), used = m.termCount, own = {};
  m.whys.forEach(function(e){(e.textTerms||[]).forEach(function(t){own[t]=(own[t]||0)+1})});
  var byLens = {};
  g.pairs.forEach(function(p){(byLens[p.lens]=byLens[p.lens]||[]).push(p)});
  var out = g.builtIn ? '<p class="small mute">A starter set of opposites; the full glossary arrives with the next build.</p>' : '<p class="small mute">'+g.pairs.length+' pairs of opposites. Neither end is the good one. Counts: picked as a chip · used in your own words.</p>';
  Object.keys(DC.LENSES).forEach(function(l){
    if(!byLens[l]) return;
    out += '<p class="label" style="margin-top:18px">'+DC.LENS_LONG[l]+'</p>'+byLens[l].map(function(p){
      var cnt = function(t){var a=used[t.id]||0,b=own[t.id]||0;return a||b?' <span class="num small mute">'+a+' · '+b+'</span>':''};
      var anchors = DC.anchors(p.a.id, m).concat(DC.anchors(p.b.id, m)).filter(function(v,i,arr){return arr.indexOf(v)===i}).slice(0,4);
      return '<div class="term"><div class="pairline">'+esc(p.a.term)+cnt(p.a)+' <span class="mute">◂ ▸</span> '+esc(p.b.term)+cnt(p.b)+'</div>'+
        '<div class="defs"><span>'+esc(p.a.def||'')+'</span><span>'+esc(p.b.def||'')+'</span></div>'+
        (p.note?'<p class="small" style="margin:6px 0 0">'+esc(p.note)+'</p>':'')+
        (anchors.length?'<div class="thumbs">'+anchors.map(function(v){return DC.ui.img(v,{lazy:true})}).join('')+'</div>':'')+
        (p.src?'<p class="small mute" style="margin:4px 0 0">'+esc(p.src)+'</p>':'')+'</div>';
    }).join('');
  });
  return out;
};
DC.act.nbseg = function(v){DC.T.notebook.dialogue=null;DC.T.notebook.seg=v;DC.render()};
DC.act.nblens = function(v){DC.T.notebook.lens=v||null;DC.render()};
DC.act.copyjournal = function(){
  var el=document.querySelector('.journal');var t=el?el.innerText:'';
  try{navigator.clipboard.writeText(t).then(function(){DC.toast('Copied.')},function(){DC.toast('Copy was blocked by the browser.')})}catch(e){DC.toast('Copy was blocked by the browser.')}
};

// ------------------------------------------------------------------ Settings
DC.act.curriculum=function(v){DC.store.settings.studio=v==='studio';DC.save();DC.render()};
DC.renderSettings = function(app){
  var s = DC.store.settings, se = DC.T.settings, meta = DC.store.meta;
  var where = BUILD.phone ? 'the single-file version' : (DC.standalone() ? 'the Home Screen app' : 'this browser tab');
  app.innerHTML = '<div class="pad"><p class="label">Settings</p><h1 class="display" style="margin-bottom:6px">Settings</h1>'+
    DC.collectionHtml()+
    '<div class="sig"><p class="label">Daily selection</p>'+DC.ui.chips('curriculum',[['classic','Classic'],['studio','Studio']],s.studio?'studio':'classic')+
    '<p class="why">Studio tries new questions and revisits exceptions to your preferences. Applies to the next new session.</p></div>'+
    '<div class="sig"><p class="label">Theme</p>'+DC.ui.chips('theme',[['auto','Follow system'],['light','Light'],['dark','Dark']], s.theme)+'</div>'+
    '<div class="sig"><p class="label">Quiet look</p>'+DC.ui.chips('quietlen',[['10','10 s'],['15','15 s'],['20','20 s'],['30','30 s']], String(s.quiet))+'<p class="why">You can tap to go on after 8 seconds.</p></div>'+
    '<div class="sig"><p class="label">Backup and sync</p><p class="small">Your answers live only in '+where+' ('+DC.store.events.length+' events). Export a backup now and then; import merges backups from other devices without duplicates. A Daily crit v2/v3 dump also imports.</p>'+
      '<div class="row" style="margin-top:8px"><button class="btn" data-act="export">Back up progress</button>'+((DC.findList().length||DC.drawPhotoKeys().length)&&DC.findsOK!==false?(DC.T.settings.full?'<button class="btn" data-act="exportfullsend">Share backup with photos</button>':'<button class="btn ghost" data-act="exportphotos">Back up with photos</button>'):'')+'<button class="btn ghost" data-act="importfile">Import a file</button><button class="btn ghost" data-act="importpaste">Paste</button></div>'+
      (DC.findList().length||DC.drawPhotoKeys().length?'<p class="why">“Back up progress” keeps your answers and notes. “Back up with photos” adds the photos of your finds and drawings too (a bigger file).</p>':'')+
      '<input type="file" id="importfile" accept="application/json,.json,text/plain" class="sr" aria-hidden="true" tabindex="-1">'+
      (se.paste?'<textarea class="field" data-in="paste" style="margin-top:10px" placeholder="Paste a backup here"></textarea><div class="row end"><span></span><button class="btn" data-act="importgo">Import</button></div>':'')+
      (se.msg?'<p class="small" style="margin-top:8px">'+esc(se.msg)+'</p>':'')+
      (se.exportText?'<textarea class="field small" readonly style="margin-top:10px;min-height:120px">'+esc(se.exportText)+'</textarea><p class="why">Select all and copy this text somewhere safe.</p>':'')+
      '<p class="why">'+(meta.lastExport?'Last export '+esc(meta.lastExport.slice(0,10))+'. ':'')+(meta.persisted?'The browser has agreed to keep this data.':'')+'</p></div>'+
    (!BUILD.phone&&!DC.standalone()?'<div class="sig"><p class="label">Install</p><p class="small">On iPhone: Share → Add to Home Screen. The Home Screen app keeps its own data, separate from Safari, and Safari may clear sites you haven’t visited for a week. Choose one place to play and use Export / Import to move between them.</p></div>':'')+
    '<div class="sig"><p class="label">Start over</p><p class="small mute">Deletes every answer and saved photo in '+where+'. Export first.</p>'+
      (se.reset?'<p class="small">Type <b>reset</b> to confirm.</p><input class="field" data-in="reset" autocomplete="off"><div class="row end"><button class="link" data-act="resetcancel">Cancel</button><button class="btn" data-act="resetgo">Delete everything</button></div>':'<button class="btn ghost" data-act="reset">Reset…</button>')+'</div>'+
    '<div class="sig"><p class="label">About</p><p class="small mute">Daily crit '+esc(BUILD.v)+', built '+esc(BUILD.built)+', '+DC.lib.all.length+' buildings. Readings are drafted by Claude; flag anything wrong.</p>'+
      DC.creditsHtml()+'</div>'+
    '</div>';
  var f = document.getElementById('importfile');
  if(f) f.onchange = function(){var file=f.files&&f.files[0];if(!file)return;var rd=new FileReader();rd.onload=function(){DC.doImport(String(rd.result))};rd.readAsText(file)};
};
// Credits for the buildings he has met; the rest stay hidden until their reveal (CREDITS.md has all).
DC.creditsHtml = function(){
  var met = DC.lib.all.filter(function(p){return DC.M.revealed[p.id]}), hidden = DC.lib.all.length - met.length;
  return '<details class="more"><summary>Photo credits</summary><ul class="journal small">'+met.map(function(p){return p.views.map(function(v){return '<li>'+esc(p.name)+(v.caption?': '+esc(v.caption):'')+DC.ui.credit(v.vid)+'</li>'}).join('')}).join('')+'</ul>'+
    (hidden?'<p class="small mute">'+(met.length?'And ':'')+hidden+' more building'+(hidden===1?'':'s')+', hidden until you meet '+(hidden===1?'it':'them')+'.</p>':'')+'</details>';
};
DC.doImport = function(text){
  var se = DC.T.settings;
  try{var r = DC.importText(text); se.msg = 'Added '+r.added+' events from '+r.kind+' ('+r.from+'); '+r.dup+' already here'+(r.bad?', '+r.bad+' unreadable':'')+'.'; se.paste=false;
    if(r.photos) r.photos.then(function(n){se.msg += ' Restored '+n+' photo'+(n===1?'':'s')+'.'; DC.M = DC.model(DC.store.events, DC.lib); DC.render()});}
  catch(e){se.msg = 'Couldn’t import: '+(e.message||e);}
  DC.M = DC.model(DC.store.events, DC.lib); DC.render();
};
DC.act.theme = function(v){DC.store.settings.theme=v;DC.save();DC.applyTheme();DC.render()};
DC.act.quietlen = function(v){DC.store.settings.quiet=+v;DC.save();DC.render()};
// "Back up with photos" is two taps: the first prepares the file (IndexedDB reads and re-encoding take
// long enough that iOS drops the tap's permission to share); the second shares it straight away.
DC.act.exportphotos = function(){
  var se=DC.T.settings; se.msg='Preparing photos…'; se.full=null; DC.render();
  DC.exportFullText().then(function(t){se.full=t; se.msg='Photos ready ('+Math.round(t.length/1024/102.4)/10+' MB).'; DC.render()},
    function(e){se.msg='Couldn’t prepare the photos: '+(e&&e.message||e); DC.render()});
};
DC.act.exportfullsend = function(){
  var se=DC.T.settings, t=se.full; if(!t) return;
  DC.exportSend(t, true).then(function(how){
    se.msg = {shared:'Shared.', downloaded:'Downloaded.', copied:'Copied to the clipboard. Paste it somewhere safe.', cancelled:'Cancelled.'}[how] || 'Your browser blocked sharing, downloading and copying. Copy the text below.';
    if(how==='shown') se.exportText = t; else se.full = null;
    DC.render();
  });
};
DC.act.export = function(withPhotos){
  DC.exportData(withPhotos===true).then(function(how){
    var se=DC.T.settings;
    se.msg = {shared:'Shared.', downloaded:'Downloaded.', copied:'Copied to the clipboard. Paste it somewhere safe.', cancelled:'Cancelled.'}[how] || 'Your browser blocked sharing, downloading and copying. Copy the text below.';
    if(how==='shown') se.exportText = DC.exportText();
    if(DC.tab!=='settings') DC.tab='settings';
    DC.render();
  });
};
DC.act.importfile = function(){var f=document.getElementById('importfile');if(f)f.click()};
DC.act.importpaste = function(){DC.T.settings.paste=true;DC.render()};
DC.act.importgo = function(){var t=document.querySelector('[data-in=paste]');if(t)DC.doImport(t.value)};
DC.act.reset = function(){DC.T.settings.reset=true;DC.render()};
DC.act.resetcancel = function(){DC.T.settings.reset=false;DC.render()};
DC.act.resetgo = function(){
  var t=document.querySelector('[data-in=reset]');if(!t||t.value.trim().toLowerCase()!=='reset')return;
  DC.resetAll();DC.clearSession();DC.T.notebook={seg:'journal',lens:null};DC.T.study={};DC.T.settings={msg:'Everything was deleted.'};DC.M=DC.model(DC.store.events,DC.lib);DC.S=null;DC.findsRegister();DC.ensureSession();DC.render();
  DC.photosClear().then(function(ok){if(!ok){DC.T.settings.msg='Your answers were deleted, but the photos couldn’t be. Close the game, open it and try again.';DC.render()}});
};
