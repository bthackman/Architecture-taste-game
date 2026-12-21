// The ready state is scoped to one daily plan. Never persist it across reloads.
DC.planAssets = function(plan){
  var ids=new Set(), read=plan.read, p=read && DC.lib.byId[read.pid];
  if(p && !read.find) p.views.forEach(function(v){ids.add(v.vid)});
  if(plan.flash) ids.add(plan.flash.view);
  if(plan.thennow) ids.add(plan.thennow.view);
  if(plan.pair){ids.add(plan.pair.a); ids.add(plan.pair.b)}
  (plan.look||[]).forEach(function(id){var e=DC.ix.byId[id]; if(e)ids.add(e.view)});
  return Array.from(ids).filter(function(id){return IMG[id]}).map(function(id){return new URL(IMG[id],location.href).href});
};
DC.canCache = function(){return !BUILD.phone && 'serviceWorker' in navigator && /^https?:/.test(location.protocol)};
DC.prepareImages = function(plan){
  if(!DC.canCache())return Promise.resolve(false);
  return new Promise(function(resolve){
    var channel=new MessageChannel();
    function finish(ok){clearTimeout(timer);channel.port1.close();resolve(ok)}
    var timer=setTimeout(function(){finish(false)},45000);
    channel.port1.onmessage=function(e){finish(e.data===true)};
    navigator.serviceWorker.ready.then(function(reg){
      reg.active.postMessage({type:'prefetch',urls:DC.planAssets(plan)},[channel.port2]);
    }).catch(function(){finish(false)});
  });
};
DC.offlineLabel = function(){
  return DC.canCache()?'<div class="small mute" role="status" id="offline">Preparing today’s critique…</div>':'';
};
DC.checkOffline = function(){
  var S=DC.S;
  if(!DC.canCache() || !S || S.mode!=='daily'|| S.closed)return;
  var el=document.getElementById('offline');
  var state=DC.offlineState;
  function paint(){
    if(!el)return;
    el.innerHTML=state.ok?'Today’s critique is ready offline.':state.pending?'Preparing today’s critique…':
      'Offline copy incomplete. <button class="link" data-act="retrycache">Retry</button>';
  }
  if(state && state.plan===S.plan){paint();return}
  state=DC.offlineState={plan:S.plan,pending:true};
  DC.prepareImages(S.plan).then(function(ok){
    state.pending=false;
    var p=DC.lib.byId[S.plan.read.pid];
    state.ok=ok && (!S.plan.read.find || !!(p && DC.findImgs[p.fid]));
    if(state!==DC.offlineState)return;
    el=document.getElementById('offline');
    paint();
  });
};
DC.act.retrycache=function(){DC.offlineState=null; DC.checkOffline()};
