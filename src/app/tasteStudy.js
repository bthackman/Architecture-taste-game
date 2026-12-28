// Periodic studies have their own draft and one completed event per sitting.
// No daily pulse, pair, exposure or session writes.
(function(){
var questions=['Which would you rather spend time in?','Which would you rather have designed?','Which would you miss more if it disappeared?'];
var prompts=['What keeps drawing your eye?','What could you remove? What would you miss?','What would you try in your own design?'];
var history=function(){return DC.ev('tasteStudy')};
var last=function(){var h=history();return h[h.length-1]};
var draft=function(){return DC.store.meta.tasteDraft};
var date=function(day){return DC.fmtDay(day)+' '+day.slice(0,4)};
var button=function(act,label,value,cls){
  return '<button type="button" class="'+(cls||'btn')+'" data-act="'+act+'" data-v="'+esc(value)+'">'+esc(label)+'</button>';
};
var redraw=function(){DC.render();window.scrollTo(0,0)};
var save=function(){DC.save();redraw()};
var usable=function(v){return Object.prototype.hasOwnProperty.call(DC.lib.view,v)&&!!IMG[v]};
DC.tastePlan=function(seed,prior){
  var items=DC.sortPlan(seed).items.map(function(x){return x.view});
  var repeats=DC.shuffle(prior?prior.ratings.filter(function(x){return usable(x.view)}):[],DC.rng('repeat'+seed)).slice(0,6);
  var ids=repeats.map(function(x){return DC.lib.pidOf[x.view]});
  var views=repeats.map(function(x){return x.view}).concat(items.filter(function(v){return ids.indexOf(DC.lib.pidOf[v])<0})).slice(0,30);
  return {views:DC.shuffle(views,DC.rng(seed)),ratings:[],pairs:[],notes:['','',''],phase:'look'};
};
DC.tastePairs=function(ratings){
  var liked=ratings.filter(function(x){return x.p>0&&usable(x.view)}).sort(function(a,b){return b.p-a.p});
  var pairs=[];
  while(liked.length>1&&pairs.length<3){
    var a=liked.shift(), i=liked.findIndex(function(b){return DC.lib.view[b.view].type===DC.lib.view[a.view].type});
    if(i<0)i=0;
    pairs.push({a:a.view,b:liked.splice(i,1)[0].view,answers:[]});
  }
  return pairs;
};
DC.tasteCard=function(){
  var prev=last(),due=prev&&DC.addDays(prev.day,90),d=draft();
  return '<section class="ts-card"><p class="label">Independent practice</p><h2 class="sec">Taste Study</h2>'+
    '<p>Follow your first reaction, compare the places you liked and name a design move worth trying.</p>'+
    '<p class="small mute">Up to 30 photos · Pause anytime · Separate from Today</p>'+
    (due?'<p class="small">'+(due<=DC.gameDay()?'Ready for another look.':'Suggested return · '+date(due))+'</p>':'')+
    '<div class="row">'+button('tsStart',d?'Resume study':'Start Taste Study')+
    (prev?button('tsHistory','Past studies ('+history().length+')','','link'):'')+'</div></section>';
};
DC.act.tsStart=function(){
  if(!draft())DC.store.meta.tasteDraft=DC.tastePlan(DC.randId(10),last());
  DC.T.study.ts='play';save();
};
DC.act.tsHistory=function(){DC.T.study.ts='history';redraw()};
DC.act.tsResult=function(v){DC.T.study.ts=v;redraw()};
function compare(d){
  d.pairs=DC.tastePairs(d.ratings);
  d.phase=d.pairs.length?'pair':'notes';
}
DC.act.tsRate=function(v){
  var d=draft();if(!d||d.phase!=='look')return;
  var view=d.views.shift();
  if(v!=='skip'&&usable(view))d.ratings.push({view:view,p:+v});
  if(!d.views.length)compare(d);
  save();
};
DC.act.tsCompare=function(){compare(draft());save()};
function current(d){return d.pairs.find(function(p){return p.answers.length<questions.length})}
DC.act.tsPick=function(v){
  var d=draft(),p=current(d);if(!p)return;
  p.answers.push(v);
  if(!current(d))d.phase='notes';
  save();
};
DC.tasteInput=function(el){if(draft()){draft().notes[+el.dataset.v]=el.value;DC.save()}};
DC.act.tsFinish=function(){
  var d=draft();if(!d||d.phase!=='notes')return;
  delete DC.store.meta.tasteDraft;
  var e=d.ratings.length?DC.log('tasteStudy',{ratings:d.ratings,pairs:d.pairs,notes:d.notes}):null;
  DC.T.study.ts=e?e.id:null;save();
};
function photo(v){
  return usable(v)?DC.ui.img(v,{blind:true}):'<p class="small">View unavailable</p>';
}
function strip(rows){
  return '<div class="ts-strip">'+rows.map(function(x){
    return '<figure>'+photo(x.view)+'<figcaption>'+esc(x.label||DC.fmtPulse(x.p))+'</figcaption></figure>';
  }).join('')+'</div>';
}
function top(d){return d.ratings.slice().sort(function(a,b){return b.p-a.p}).slice(0,3)}
function play(d){
  var pause=button('studyback','Pause study','','link');
  if(d.phase==='look'&&d.views.length){
    var n=d.ratings.length;
    return '<div class="split">'+DC.ui.stage(photo(d.views[0]),{fit:320})+'<div class="sheet"><p class="label">Taste Study · Instinct · '+d.views.length+' left</p>'+
      '<h1 class="display">Does it move you?</h1><p>Notice your reaction before you explain it.</p>'+
      DC.ui.pulse('tsRate',null)+'<div class="row">'+button('tsRate','Skip photo','skip','link')+pause+'</div>'+
      (n>=6?button('tsCompare','Compare now','','btn ghost'):'')+'</div></div>';
  }
  var p=current(d);
  if(p){
    return '<div class="pad"><p class="label">Discernment · Pair '+(d.pairs.indexOf(p)+1)+' of '+d.pairs.length+'</p><h1 class="sec">'+questions[p.answers.length]+'</h1></div>'+
      '<div class="pair ts-pair"><figure>'+photo(p.a)+'<figcaption>A</figcaption></figure><figure>'+photo(p.b)+'<figcaption>B</figcaption></figure></div>'+
      '<div class="sheet"><div class="ts-actions">'+button('tsPick','A','A')+button('tsPick','No preference','–','btn ghost')+button('tsPick','B','B')+'</div>'+pause+'</div>';
  }
  if(!d.ratings.length)return '<div class="pad">No photos rated. '+button('tsFinish','Back to Study')+'</div>';
  return '<div class="pad ts-page"><p class="label">Reflection · Optional</p><h1 class="display">What stayed with you?</h1>'+
    strip(top(d))+prompts.map(function(q,i){return '<label>'+q+'<textarea class="field" maxlength="2000" data-in="tsNote" data-v="'+i+'">'+esc(d.notes[i])+'</textarea></label>'}).join('')+
    '<div class="row">'+button('tsFinish','Save study')+pause+'</div></div>';
}
// Compare positive response rates on each side of an axis, including the denominators.
DC.tastePattern=function(rows){
  var best=null;
  DC.AXES.forEach(function(axis,i){
    var groups=[[],[]];
    rows.forEach(function(x){
      var p=DC.lib.byId[DC.lib.pidOf[x.view]];
      if(p&&p.ax[i])groups[p.ax[i]>0?1:0].push(x);
    });
    if(groups.some(function(g){return g.length<3}))return;
    var yes=groups.map(function(g){return g.filter(function(x){return x.p>0}).length});
    var delta=yes[1]/groups[1].length-yes[0]/groups[0].length;
    if(Math.abs(delta)<0.25||(best&&best.gap>=Math.abs(delta)))return;
    var a=delta>0?1:0,b=1-a;
    best={gap:Math.abs(delta),text:'You leaned in on '+yes[a]+' of '+groups[a].length+' views tagged '+axis[a].toLowerCase()+' and '+yes[b]+' of '+groups[b].length+' tagged '+axis[b].toLowerCase()+'. Would that hold in another set?'};
  });
  return best?best.text:'No clear contrast across the building tags yet. Look at the photographs side by side. What connects them?';
};
function result(e,prev){
  var matches=[];
  if(prev)e.ratings.forEach(function(x){
    var old=prev.ratings.find(function(y){return y.view===x.view});
    if(old)matches.push({view:x.view,label:DC.fmtPulse(old.p)+' → '+DC.fmtPulse(x.p)});
  });
  return '<p class="label">Taste Study · '+date(e.day)+' · '+e.ratings.length+' views</p><h1 class="display">What caught your eye</h1>'+
    '<p class="prose">'+esc(DC.tastePattern(e.ratings))+'</p>'+
    (matches.length?'<h2 class="sec">Same photos, two readings</h2><p class="small">'+date(prev.day)+' → '+date(e.day)+'</p>'+strip(matches):'')+
    e.notes.map(function(t,i){return t?'<p class="label">'+prompts[i]+'</p><p class="prose">'+esc(t)+'</p>':''}).join('')+
    e.pairs.map(function(p){
      var split=p.answers.includes('A')&&p.answers.includes('B');
      return '<div class="sig"><h2 class="sec">'+(split?'Your choice changed with the question':'Your comparison')+'</h2>'+
        strip([{view:p.a,label:'A'},{view:p.b,label:'B'}])+'<p>Spend time in · '+esc(p.answers[0])+' &nbsp; Design · '+esc(p.answers[1])+' &nbsp; Miss · '+esc(p.answers[2])+'</p></div>';
    }).join('')+'<h2 class="sec">All reactions</h2>'+strip(e.ratings.slice().sort(function(a,b){return b.p-a.p}))+button('tsHistory','Past studies','','link');
}
DC.renderTasteStudy=function(app,mode){
  if(mode==='play'&&draft()){app.innerHTML=play(draft());return}
  var h=history(),i=h.findIndex(function(e){return e.id===mode});
  app.innerHTML='<div class="pad ts-page">'+button('studyback','Back to Study','','link')+
    (i>=0?result(h[i],h[i-1]):'<h1 class="display">Past studies</h1>'+h.map(function(e,j){
      return '<div class="sig">'+button('tsResult',date(e.day)+' · Study '+(j+1)+' · '+e.ratings.length+' views',e.id,'link')+'</div>';
    }).reverse().join(''))+'</div>';
};
})();
