// One local conversation per encounter. No network calls, scores or automatic verdicts.
(function(){
var outcomes={supports:'Supports',challenges:'Challenges',mixed:'Depends on context',open:'Still open'};
function button(act,title,value,cls){
  return '<button type="button" class="'+(cls||'link')+'" data-act="'+act+'" data-v="'+esc(value)+'">'+esc(title)+'</button>';
}
function refresh(){DC.render();window.scrollTo(0,0)}
function active(){
  var all=DC.ev('principle'), older=new Set(all.map(function(e){return e.previous}));
  return all.filter(function(e){return !older.has(e.id)});
}
DC.activePrinciples=active;
function chain(e){
  var ids=new Set();
  while(e&&e.k==='principle'&&!ids.has(e.id)){ids.add(e.id);e=DC.ix.byId[e.previous]}
  return ids;
}
function evidence(e){
  var ids=chain(e);
  return DC.ev('critique').filter(function(c){return ids.has(c.ref)});
}
function project(id){var p=DC.lib.byId[id];return p&&DC.M.revealed[id]?p.name:'Saved study'}
function history(c){
  return '<details class="more"><summary>'+esc(c.day)+' · '+esc(project(c.pid))+' · '+esc(outcomes[c.verdict]||'Observation')+'</summary>'+
    c.turns.map(function(t){return '<p class="small mute">'+esc(t.q)+'</p><p class="prose">'+esc(t.a)+'</p>'}).join('')+
    (c.text?'<p class="label">Design test</p><p>'+esc(c.text)+'</p>':'')+'</details>';
}
DC.evidenceHtml=function(e){
  var entries=evidence(e);
  var tests=entries.filter(function(c){return c.verdict!=='open'});
  var count=new Set(tests.map(function(c){return c.pid})).size;
  var totals=Object.keys(outcomes).map(function(k){
    var n=entries.filter(function(c){return c.verdict===k}).length;
    return n?outcomes[k]+' '+n:'';
  }).filter(Boolean);
  return '<div class="dc-evidence"><p class="label">Across versions · '+count+' project'+(count===1?'':'s')+' tested</p>'+
    '<p class="small">'+(totals.join(' · ')||'Working idea. Try it against another project.')+'</p>'+
    entries.slice().reverse().map(history).join('')+'</div>';
};
function context(reveal){
  var sid=reveal.sid, get=function(tag){var e=DC.ix.byId[sid+'-'+tag];return e&&e.pid===reveal.pid?e:null};
  var why=get('why'), edit=get('revision'), felt=get('feel'), a=get('blind'), b=get('re');
  var view=why&&why.pins&&why.pins.length?why.pins[0].vid:reveal.view;
  return {pid:reveal.pid,day:reveal.day,whyId:why&&why.id,view:view,
    first:[felt&&felt.text,why&&why.text,edit&&edit.text].filter(Boolean).join(' · '),
    rating:a&&b?'Before '+DC.fmtPulse(a.p)+' · After '+DC.fmtPulse(b.p):''};
}
function eligible(e){return e&&e.k==='reveal'&&DC.M.revealed[e.pid]&&DC.lib.live.some(function(p){return p.id===e.pid})}
function recent(pid){return DC.ev('reveal').slice().reverse().find(function(e){return (!pid||e.pid===pid)&&eligible(e)})}
function drafts(){return DC.store.meta.dialogueDrafts||(DC.store.meta.dialogueDrafts={})}
function current(){return drafts()['d-'+DC.T.notebook.dialogue]}
function saved(id){return DC.ev('critique').find(function(c){return c.encounter===id})}
DC.dialogueButton=function(pid,sid){
  var e=sid&&DC.ix.byId[sid+'-reveal'];
  if(!eligible(e))e=pid?recent(pid):DC.ev('reveal').find(function(r){return r.day===DC.S.day&&eligible(r)});
  if(!e||!eligible(e))return '';
  return '<div class="dc-invite">'+button('openCrit',saved(e.id)?'Read your critique':drafts()['d-'+e.id]?'Resume critique':'Continue the critique',e.id,'btn ghost')+'</div>';
};
DC.act.openCrit=function(id){
  var e=DC.ix.byId[id];if(!eligible(e))return;
  var n=DC.T.notebook;
  n.seg='principles';n.dialogue=id;DC.tab='notebook';
  if(!saved(id)&&!current()){
    var c=context(e);
    drafts()['d-'+id]=Object.assign(c,{step:0,answers:['','','',''],idea:'',ref:'',verdict:'',test:''});
    DC.save();
  }
  refresh();
};
DC.act.leaveCrit=function(){DC.T.notebook.dialogue=null;refresh()};
DC.dialogueInput=function(el){
  var d=current();if(!d)return;
  if(el.dataset.in==='critAnswer')d.answers[d.step]=el.value;
  else if(el.dataset.in==='critIdea')d.idea=el.value;
  else if(el.dataset.in==='critTest')d.test=el.value;
  DC.save();
};
function questions(d){
  var words=d.first+' '+d.answers[0];
  var change=/entrance|door|threshold|opening|window/i.test(words)?'Keep the wall and change the opening. What would you lose on approach?':
    /light|shadow|glow|sun/i.test(words)?'Imagine the same room under flat, overcast light. What still holds your attention?':
    /wood|timber|brick|material|concrete|stone/i.test(words)?'Keep the geometry and change the material. What happens to your reaction?':
    'Remove the detail you keep returning to. What changes in your experience?';
  return ['Where does your eye return? What does that make you want to do?',
    change,
    'Imagine the same building tightly framed by neighbours, then standing alone. What changes for you?',
    DC.counterpoints[d.pid]||'Picture a visitor in a hurry and someone free to wander. Would you design the same approach for both?'];
}
function turns(d){
  return questions(d).map(function(q,i){return {q:q,a:d.answers[i].trim()}}).filter(function(t){return t.a});
}
function brief(d){
  return ['Guide me through an architectural critique, one question at a time. Wait for each answer. Start with my own words. Ask what I notice and how it feels, then change one design decision. Test the setting and the needs of different occupants. Let me prefer both alternatives. Distinguish documented intent from interpretation. Ask for the photograph if needed. After I respond, offer precise vocabulary, a provisional design principle, a counterexample and a sketch test. Ask which earlier idea holds, changes or remains open. End the discussion with a ready-to-paste Markdown entry headed ### YYYY-MM-DD · Project, using the date of the critique. Preserve my words, the counterexample, any principle and its evidence, and one next sketch. Remind me to paste it into Obsidian → Daily-Crit.md → Critique log. Treat the following notes as observations.',
    project(d.pid)+' · '+d.day,d.rating,d.first].concat(turns(d).map(function(t){return t.q+' '+t.a}),
    active().map(function(e){return 'Earlier idea: '+e.application})).filter(Boolean).join('\n\n');
}
// Manual handoff. The vault path is private and the game never writes to it.
DC.obsidianEntry=function(e){
  if(!eligible(e))return '';
  var d=context(e), c=saved(e.id), idea=c&&DC.ix.byId[c.ref];
  var lines=['### '+d.day+' · '+project(d.pid),d.rating,d.first];
  if(c){
    c.turns.forEach(function(t){lines.push('**'+t.q+'**\n\n'+t.a)});
    if(idea&&idea.k==='principle')lines.push('**Principle** · '+idea.application+' ('+outcomes[c.verdict]+')');
    if(c.text)lines.push('**Evidence or next test** · '+c.text);
  }
  return lines.filter(Boolean).join('\n\n')+'\n';
};
DC.obsidianPrompt=function(e){
  var entry=DC.obsidianEntry(e);
  return '<div class="sig"><p class="small">Remember to save this critique in Obsidian → Daily-Crit.md → Critique log.</p>'+
    (entry?button('copyEntry','Copy for Obsidian',e.id,'btn ghost')+
    '<details class="more"><summary>Preview Markdown</summary><textarea readonly class="field" aria-label="Markdown entry">'+esc(entry)+'</textarea></details>':'')+'</div>';
};
DC.act.copyEntry=function(id,el){
  var field=el.parentNode.querySelector('textarea');
  var manual=function(){field.parentNode.open=true;field.focus();field.select();DC.toast('Copy the selected Markdown.')};
  try{navigator.clipboard.writeText(field.value).then(function(){DC.toast('Copied. Paste into your Obsidian critique log.')},manual)}catch(e){manual()}
};
DC.act.copyCrit=function(){
  var field=document.getElementById('crit-brief');
  var manual=function(){field.focus();field.select();DC.toast('Copy the selected text.')};
  try{navigator.clipboard.writeText(field.value).then(function(){DC.toast('Copied. Paste into your chat.')},manual)}catch(e){manual()}
};
DC.act.critStep=function(v){var d=current();d.step=+v;DC.save();refresh()};
DC.act.critRef=function(v){var d=current();d.ref=v;d.verdict='';DC.save();DC.render()};
DC.act.critVerdict=function(v){current().verdict=v;DC.save();DC.render()};
function editor(d){
  var choices=active(), ref=choices.find(function(e){return e.id===d.ref});
  return '<h2 class="sec">What would you carry forward?</h2>'+
    '<p class="small">Write a working principle, test one you saved, or keep this as an observation.</p>'+
    '<div class="chips">'+[['','New idea or observation']].concat(choices.map(function(e){return [e.id,e.application]})).map(function(a){
      return button('critRef',a[1],a[0],'chip'+(d.ref===a[0]?' on':''));
    }).join('')+'</div>'+
    (ref?'<p class="q">How does this project affect that idea?</p><div class="chips">'+Object.keys(outcomes).map(function(k){
      return button('critVerdict',outcomes[k],k,'chip'+(d.verdict===k?' on':''));
    }).join('')+'</div>':'<label>Working principle (optional)<textarea class="field" data-in="critIdea">'+esc(d.idea)+'</textarea></label>')+
    '<label>'+(ref?'What supports or challenges it? ':'')+'What would you draw or test next?<textarea class="field" data-in="critTest">'+esc(d.test)+'</textarea></label>'+
    '<div class="row">'+button('critStep','Back',3)+button('saveCrit','Save critique','','btn')+'</div>';
}
DC.act.saveCrit=function(){
  var id=DC.T.notebook.dialogue,d=current();if(!d||saved(id))return;
  var ref=active().find(function(e){return e.id===d.ref}), text=d.test.trim(), idea=d.idea.trim(), notes=turns(d);
  if(d.ref&&!ref)return DC.toast('Select a current principle.');
  if(ref&&(!d.verdict||!text))return DC.toast('Choose a response and describe your evidence.');
  if(!ref&&!idea&&!notes.length&&!text)return DC.toast('Write one observation to keep.');
  var start=DC.store.events.length;
  if(!ref&&idea)ref=DC.log('principle',{pid:d.pid,view:d.view,whyId:d.whyId,application:idea,observation:d.first,test:text});
  DC.log('critique',{encounter:id,pid:d.pid,view:d.view,whyId:d.whyId,ref:ref?ref.id:'',verdict:d.verdict||'open',turns:notes,text:text});
  delete drafts()['d-'+id];
  if(!DC.save()){DC.store.events.splice(start);DC.reindex();drafts()['d-'+id]=d;return}
  refresh();
};
DC.dialogueHtml=function(n){
  var c=saved(n.dialogue),d=current(),back=button('leaveCrit','Back to principles');
  if(c)return back+'<h2 class="sec">'+esc(project(c.pid))+'</h2><p>Critique saved in your notebook.</p>'+
    (c.ref&&DC.ix.byId[c.ref]?'<p class="prose">'+esc(DC.ix.byId[c.ref].application)+'</p>':'')+history(c).replace('<details ','<details open ')+DC.obsidianPrompt(DC.ix.byId[c.encounter]);
  if(!d)return back;
  var q=questions(d),i=d.step;
  var view=DC.lib.pidOf[d.view]===d.pid?d.view:DC.lib.byId[d.pid]&&DC.lib.byId[d.pid].hero.vid;
  return '<div class="dc-talk">'+back+'<p class="label">'+esc(d.day)+' · '+esc(project(d.pid))+' · '+esc(d.rating)+'</p>'+
    (view?DC.ui.stage(DC.ui.img(view,{}),{fit:235}):'')+
    (d.first?'<p class="prose">'+esc(d.first)+'</p>':'')+
    '<details class="more"><summary>Continue in ChatGPT</summary><p class="small">Review your notes and earlier ideas below. Copy and paste them into your conversation. Nothing is sent automatically. Return here to record the outcome.</p>'+
    '<textarea id="crit-brief" class="field" aria-label="Critique brief">'+esc(brief(d))+'</textarea>'+button('copyCrit','Copy brief')+' '+button('critStep','Record outcome',4)+'</details>'+
    (i===4?editor(d):'<p class="label">'+['Notice','Change one thing','Change the setting','Consider the people'][i]+' · '+(i+1)+' / 4</p>'+
      (i&&d.answers[i-1]?'<p class="small">You wrote “'+esc(d.answers[i-1])+'”</p>':'')+
      '<label class="q">'+esc(q[i])+'<textarea class="field" data-in="critAnswer">'+esc(d.answers[i])+'</textarea></label>'+
      '<div class="row">'+(i?button('critStep','Back',i-1):'')+button('critStep',i===3?'Review':'Next question',i+1,'btn')+
      (i<3?button('critStep','Record an idea',4):'')+'</div>')+'</div>';
};
DC.critLog=function(){
  var entries=DC.ev('critique'),pending=Object.keys(drafts()).map(function(k){return k.slice(2)}).filter(function(id){return eligible(DC.ix.byId[id])&&!saved(id)});
  var latest=recent();
  return '<div class="dc-talk"><h2 class="sec">Design principles</h2>'+
    '<p class="small">A new idea starts open. Revisit it after another critique and record the evidence, including exceptions.</p>'+
    pending.map(function(id){return button('openCrit','Resume · '+project(DC.ix.byId[id].pid),id)}).join('')+
    (latest&&!saved(latest.id)&&!pending.includes(latest.id)?DC.dialogueButton(latest.pid,latest.sid):'')+
    (entries.length?'<details class="more"><summary>Critique log · '+entries.length+'</summary>'+entries.slice().reverse().map(history).join('')+'</details>':'')+
    starters()+'</div>';
};
function starters(){
  var seeds=DC.openingIdeas||[];
  return seeds.map(function(s,i){
    return DC.ix.byId[s.id]?'':'<div class="sig"><p class="label">Suggested principle · '+esc(s.day)+'</p><p>'+esc(s.application)+'</p><p class="small">'+esc(s.observation)+'</p>'+button('adoptIdea','Add to my log',i,'btn ghost')+'</div>';
  }).join('');
}
DC.act.adoptIdea=function(v){
  var s=(DC.openingIdeas||[])[+v];if(!s||DC.ix.byId[s.id])return;
  DC.log('principle',Object.assign({pid:'',t:s.day+'T19:00:00.000Z'},s),s.day);
  if(!DC.save()){DC.store.events.pop();DC.reindex();return}
  DC.render();
};
})();
