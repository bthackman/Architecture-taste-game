// Studio is optional. Only show evidence for revealed precedents.
DC.counterpoints={
  farnsworth:'Does the open view justify the loss of privacy? Draw a retreat without losing the horizon.',
  kimbell:'Would galleries with different daylight needs benefit from breaking the repeated vault?',
  applebyblue:'When does passing a neighbour’s chair become an intrusion? Trace a route that allows withdrawal.',
  stegenevieve:'Follow the line of columns. Does it gather readers into a shared room or divide them?',
  stboniface:'What does the empty window preserve that a complete reconstruction would lose?',
  garemaritime:'Do the inserted rooms help you grasp the original hall, or conceal its scale?',
  seagram:'Which parts of the forecourt invite you to stay? Who would feel exposed here?',
  salk:'How much everyday comfort would you exchange for an uninterrupted horizon?',
  exeter:'Does the central void help someone choosing a book? Trace the trip to a reading seat.',
  ccl:'Trace the entrance from street level. Where might the sweeping arch obscure a practical route?',
  gando:'What would fail if this roof were copied into a cold, snowy climate?',
  halifaxlib:'Could a visitor seeking quiet avoid the spectacle of circulation?'
};
DC.principleFields=[
  ['observation','What did you notice?'],
  ['mechanism','What decision caused it?'],
  ['application','How would you adapt it?'],
  ['limit','When might it fail?'],
  ['test','What would you draw or test next?']
];
DC.studioButton=function(pid){
  if(!DC.M.revealed[pid])return '';
  return '<button class="link" data-act="principle" data-v="'+esc(pid)+'">Try a design transfer</button>';
};
DC.act.principle=function(pid){
  var old=DC.ix.byId[pid];
  if(old && old.k==='principle')pid=old.pid;else old=null;
  var p=DC.lib.byId[pid];
  if(!old&&(!p||!DC.M.revealed[pid]))return;
  var why=DC.ev('why').filter(function(e){return e.pid===pid}).pop();
  var draft=old?Object.assign({},old):{pid:pid,whyId:why&&why.id,
    view:why&&why.pins&&why.pins.length?why.pins[0].vid:p.hero.vid,
    observation:why&&why.text||''};
  DC.T.notebook.dialogue=null;
  DC.T.notebook.draft=draft;
  DC.T.notebook.seg='principles';
  DC.tab='notebook';DC.render();window.scrollTo(0,0);
};
DC.act.saveprinciple=function(){
  var n=DC.T.notebook,d=n.draft;
  if(!d || !(d.application||'').trim())return DC.toast('Describe one use for this idea.');
  var payload={pid:d.pid,view:d.view,whyId:d.whyId,previous:d.id};
  DC.principleFields.forEach(function(pair){payload[pair[0]]=(d[pair[0]]||'').trim()});
  DC.log('principle',payload);
  if(!DC.save())return;
  n.draft=null;DC.render();window.scrollTo(0,0);
};
DC.act.cancelprinciple=function(){DC.T.notebook.draft=null;DC.render()};
DC.principlesHtml=function(n){
  if(n.dialogue)return DC.dialogueHtml(n);
  var d=n.draft;
  if(d){
    var p=DC.lib.byId[d.pid], v=DC.lib.view[d.view];
    var brief=d.pid==='kimbell'?'Light a west-facing reading room on a limited budget.':
      'Adapt one decision to the entrance of a neighbourhood library in winter.';
    return '<p class="label">Transfer · '+esc(p?p.name:'Working principle')+'</p>'+
      (p && v && DC.lib.pidOf[d.view]===p.id?DC.ui.stage(DC.ui.img(d.view,{}),{fit:240}):'')+
      '<p class="q">'+esc(brief)+'</p><p class="prose">'+esc(DC.counterpoints[d.pid]||'Which aspect of the original would you leave behind?')+'</p>'+
      DC.principleFields.map(function(pair){
        return '<label class="small">'+pair[1]+'<textarea class="field" data-in="principle-'+pair[0]+'">'+esc(d[pair[0]]||'')+'</textarea></label>';
      }).join('')+'<div class="row end"><button class="link" data-act="cancelprinciple">Cancel</button><button class="btn" data-act="saveprinciple">Save version</button></div>';
  }
  var list=DC.ev('principle'), superseded=new Set(list.map(function(e){return e.previous}));
  var met=DC.lib.live.filter(function(p){return DC.M.revealed[p.id]});
  return DC.critLog()+'<p class="small mute">Choose a building you’ve met. Save an idea to test in your own work.</p>'+
    '<details class="more"><summary>Choose a precedent</summary><div class="chips">'+met.map(function(p){
      return '<button class="chip" data-act="principle" data-v="'+esc(p.id)+'">'+esc(p.name)+'</button>';
    }).join('')+'</div></details>'+
    list.slice().reverse().map(function(e){
      var p=DC.lib.byId[e.pid], ok=p&&DC.M.revealed[p.id], why=DC.ix.byId[e.whyId];
      var card='<p class="label">'+esc(DC.fmtDay(e.day))+' · '+esc(ok?p.name:'Saved principle')+'</p>'+
        DC.principleFields.map(function(pair){return e[pair[0]]?'<p class="small mute">'+pair[1]+'</p><p class="prose">'+esc(e[pair[0]])+'</p>':''}).join('')+
        (superseded.has(e.id)?'':DC.evidenceHtml(e))+
        DC.ev('counter').filter(function(c){return c.ref===e.id}).map(function(c){return '<p class="small mute">Counterexample · '+esc(c.day)+'</p><p>'+esc(c.text)+'</p>'}).join('')+
        (why&&why.text?'<details class="more"><summary>First observation</summary><p>'+esc(why.text)+'</p></details>':'')+
        '<button class="link" data-act="principle" data-v="'+esc(e.id)+'">Revise</button> '+(ok?'<button class="link" data-act="source" data-v="'+esc(p.id)+'">View precedent</button>':'');
      return superseded.has(e.id)?'<details class="more"><summary>Previous version · '+esc(e.day)+'</summary>'+card+'</details>':'<div class="sig">'+card+'</div>';
    }).join('');
};
DC.act.source=function(pid){DC.tab='study'; DC.act.study(pid)};
