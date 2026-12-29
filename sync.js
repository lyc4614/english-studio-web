'use strict';
// The local lesson and the hosted PWA share one storage format. No audio blobs leave IndexedDB.
function createPlatform(){
 const hosted=document.documentElement.dataset.mode==='hosted';
 const previewHost=hosted&&['127.0.0.1','localhost','[::1]'].includes(location.hostname);
 const lastKey='es.synced.w1',logoutKey='es.logout';
 let timer,running,last='',status=hosted?'正在连接':'仅本机',offline='正在准备离线课程',installPrompt;
 let ready=false,loggedOut=false,expired=false,refresh=false,dirty=false,remote=null;
 const encode=value=>JSON.stringify(value,(_,v)=>v&&typeof v==='object'&&!Array.isArray(v)?
   Object.fromEntries(Object.keys(v).sort().map(k=>[k,v[k]])):v);
 const snapshot=data=>{const copy=Progress.clean(data);delete copy.preview;return copy};
 const show=(id,s)=>{const el=$(id);if(el)el.textContent=s};
 const action=(key,title,style='soft')=>'<button class="'+style+'" type="button" data-sync="'+key+'">'+title+'</button>';
 function paint(){
  const label=hosted&&!navigator.onLine?'离线学习':status;
  show('#syncLabel',label);
  show('#syncDetail',label+(last?' · 上次成功同步于 '+last:''));
  show('#offlineDetail',offline);
  const retry=$('#retryOffline');if(retry)retry.hidden=ready;
  const login=$('#loginAgain');if(login)login.hidden=!expired;
  const hint=$('#resumeHint');
  if(hint&&hosted){
   const last=latestLesson();
   hint.innerHTML=last&&last.id!==q?.id&&state.visits[last.d]>=(state.visits[q?.d]||0)?
    button('go:study/'+last.id,'继续上次进度 · 第 '+(last.d+1)+' 天　'+html(last.title)+ic('right',14),'statusLink'):''
  }
  const strip=$('#connectionStrip');
  if(strip&&hosted){
   const message=expired?'登录已过期，重新登录后继续同步':!navigator.onLine?'进度已留在本机，联网后自动同步':
    status==='等待同步'?'进度已在本机保存，稍后将自动重试':offline;
   strip.innerHTML=button('settings',ic(ready?'check':'down',16)+(previewHost?'本机预览 · ':'')+html(message)+ic('right',14),'statusLink');
  }
 }
 function changed(){
  if(!hosted||loggedOut)return;
  dirty=true;clearTimeout(timer);
  if(!running&&!expired){status='待同步';paint()}
  timer=setTimeout(()=>sync(),1000)
 }
 async function request(path,options={}){
  const res=await fetch('/api/'+path,{cache:'no-store',credentials:'same-origin',redirect:'error',
    signal:AbortSignal.timeout?.(15000),...options});
  if(res.status===401){expired=true;throw Error('请重新登录')}
  if(!res.ok&&![304,409].includes(res.status))throw Error('暂时无法连接');
  return res
 }
 // Never re-create a microphone, a playing clip or a focused input during cross-device updates.
 function repaint(){
  if(!refresh||isBusy()||curAudio||document.activeElement?.matches('textarea,input,select'))return;
  refresh=false;render(false,false)
 }
 function apply(incoming){
  const merged=loadProgress(JSON.stringify(Progress.merge(incoming,state,items)));
  if(state.preview!=null)merged.preview=state.preview;
  const before=encode(state),after=encode(merged);
  if(before===after)return;
  const raw=JSON.stringify(merged);
  localStorage.setItem(storeKey,raw);
  savedRaw=raw;baseline=structuredClone(merged);state=merged;
  refresh=true;repaint()
 }
 async function exchange(){
  for(let n=0;n<4;n++){
   const res=await request('progress',{headers:remote?{'If-None-Match':'"'+remote.revision+'"'}:{}});
   if(res.status!==304)remote=await res.json();
   if(loggedOut)return;
   if(!persist())throw Error('本机保存失败');
   dirty=false;
   if(remote.progress)apply(remote.progress);
   const progress=snapshot(state);
   if(encode(remote.progress)!==encode(progress)){
    const sent=await request('progress',{method:'PUT',headers:{'Content-Type':'application/json'},
      body:JSON.stringify({revision:remote.revision,progress})});
    if(sent.status===409){remote=null;continue}
    remote={revision:(await sent.json()).revision,progress};
   }
   expired=false;
   last=new Date().toLocaleString('zh-CN',{month:'numeric',day:'numeric',hour:'2-digit',minute:'2-digit'});
   localStorage.setItem(lastKey,last);
   status=dirty?'待同步':'已同步';
   return true
  }
  throw Error('同步繁忙')
 }
 function sync(){
  if(!hosted||loggedOut||!navigator.onLine){paint();return Promise.resolve(false)}
  if(running)return running;
  status='同步中';paint();
  running=exchange().catch(()=>{status=expired?'重新登录':'等待同步';return false})
   .finally(()=>{running=null;paint();repaint();if(dirty&&status==='待同步')changed()});
  return running
 }
 async function cacheStatus(){
  if(!('serviceWorker' in navigator)){offline='这个浏览器暂不支持离线课程';paint();return}
  try{
   let sw;
   if(!navigator.onLine)sw=await navigator.serviceWorker.getRegistration();
   sw??=await navigator.serviceWorker.register('/sw.js',{updateViaCache:'none'});
   const installing=sw.installing;
   if(installing)installing.addEventListener('statechange',()=>{
    if(installing.state==='redundant'&&!ready){offline='离线下载中断，请联网重试';paint()}
    if(installing.state==='installed'&&sw.active){offline='新版已下载，关闭课程后重开即可更新';paint()}
   });
   const active=sw.active||(await navigator.serviceWorker.ready).active;
   const info=await new Promise((resolve,reject)=>{
    const mc=new MessageChannel(),timeout=setTimeout(reject,6000);
    mc.port1.onmessage=e=>{clearTimeout(timeout);resolve(e.data);mc.port1.close()};
    active.postMessage('status',[mc.port2])
   });
   ready=info.ready;
   offline=sw.waiting?'新版已下载，关闭课程后重开即可更新':ready?'离线课程已就绪 · '+info.audio+' 段音频':'离线文件不完整，请联网重试';

  }catch{offline='暂时无法确认离线课程，联网后重试'}
  paint()
 }
 function settings(){
  modal(hosted?'同步与离线':'本机进度与备份',
   '<div id="syncBox">'+(hosted?
    (previewHost?'<p>当前为本机预览。进度同步到这台电脑上的测试数据库，发布后可导出进度带到新网址。</p>':'')+
    '<section><h4>我的学习进度</h4><p id="syncDetail" role="status"></p><div class="syncActions">'+action('now','立即同步','primary')+
    '<a class="soft" href="/auth/account">账号与安全</a>'+(previewHost?'':action('pair','连接新设备'))+'<a id="loginAgain" class="soft" href="/auth/login" hidden>重新登录</a></div><div id="pairResult" aria-live="polite"></div></section>'+
    '<section><h4>离线学习</h4><p id="offlineDetail"></p><div id="retryOffline">'+action('cache','重新下载课程')+'</div>'+
    (installPrompt?action('install','安装到这台设备'):'<p>在浏览器菜单中选「安装」或「添加到主屏幕」。iPhone 和 iPad 可用 Safari 的分享菜单添加。首次打开后，请等离线课程就绪。</p>')+'</section>':
    '<p>进度仅保存在此浏览器。换设备时请导出进度，在新设备上导入。</p>')+
    '<section><h4>迁移与备份</h4><p>备份含作答、笔记、学习时间和停留位置。导入会合并记录。录音原声只留在录制设备，可在学习报告中单独导出。</p>'+
    '<div class="syncActions">'+action('backup','导出进度')+action('restore','导入进度')+'</div><input type="file" id="restoreFile" accept=".json,application/json" hidden></section>'+
    '<p id="syncMessage" role="status"></p>'+(hosted?'<div class="syncActions">'+action('logout','退出这台设备','txt muted')+'</div>':'')+'</div>');
  paint();
  $('#syncBox').addEventListener('click',async e=>{
   const b=e.target.closest('[data-sync]');if(!b||b.disabled)return;
   b.disabled=true;show('#syncMessage','');
   try{await perform(b.dataset.sync)}catch{show('#syncMessage',expired?'请先重新登录。':'未完成，请检查网络和浏览器存储空间。');paint()}
   finally{b.disabled=false}
  });
  $('#restoreFile').addEventListener('change',async e=>{
   const file=e.target.files[0];e.target.value='';if(!file)return;
   try{
    if(file.size>2*1024*1024)throw Error();
    const old=Progress.fromBackup(JSON.parse(await file.text()));
    if(!persist())throw Error();
    apply(old);changed();show('#syncMessage','进度已合并。关闭面板即可继续学习。')
   }catch{show('#syncMessage','导入失败，请选择第一周的 JSON 进度备份或周报，并检查本机存储。')}
  })
 }
 async function perform(key){
  if(key==='backup'){
   persist();
   const data={format:'english-studio/1',exported:new Date().toISOString(),progress:snapshot(state)};
   download(new Blob([JSON.stringify(data,null,2)],{type:'application/json'}),'English-Studio-progress.json');
  }
  if(key==='restore')$('#restoreFile').click();
  if(!hosted)return;
  if(key==='now')await sync();
  if(key==='pair'&&!previewHost){
   const {code,url}=await (await request('pair',{method:'POST'})).json();
   const el=$('#pairResult');if(!el)return;
   el.innerHTML='<p>在另一台设备打开 <b>'+html(url)+'</b>，输入下方配对码。仅限本人使用，10 分钟内有效一次。</p><strong>'+html(code.match(/.{4}/g).join(' '))+'</strong>';
   setTimeout(()=>{if(el.textContent.includes(code.match(/.{4}/g).join(' ')))el.textContent='配对码已过期。'},600000)
  }
  if(key==='install'&&installPrompt){await installPrompt.prompt();installPrompt=null}
  if(key==='cache'){
   if(!navigator.onLine)throw Error();
   const registration=await navigator.serviceWorker.getRegistration();
   if(registration&&!ready)await registration.unregister();
   offline='正在重新下载';paint();await cacheStatus()
  }
  if(key==='logout'){
   const el=$('#syncMessage');
   el.innerHTML='退出会移除离线课程。本机进度和录音仍保留在此浏览器。共享设备请另行清除本站数据。 '+action('confirm','确认退出','danger');return
  }
  if(key==='confirm'){
   persist();if(running)await running;
   await request('logout',{method:'POST'});loggedOut=true;clearTimeout(timer);
   try{
    const reg=await navigator.serviceWorker?.getRegistration();await reg?.unregister();
    if('caches' in window)await Promise.all((await caches.keys()).filter(k=>k.startsWith('english-studio-w1-')).map(k=>caches.delete(k)));
    localStorage.setItem(logoutKey,String(Date.now()))
   }finally{location.replace('/auth/login')}
  }
 }
 function start(){
  window.addEventListener('storage',e=>{
   if(e.key===storeKey&&e.newValue){persist();refresh=true;repaint()}
   if(hosted&&e.key===logoutKey){loggedOut=true;clearTimeout(timer);location.replace('/auth/login')}
  });
  if(!hosted)return;
  try{last=localStorage.getItem(lastKey)||''}catch{}
  window.addEventListener('online',()=>{sync();if(!ready)cacheStatus()});
  window.addEventListener('offline',paint);
  window.addEventListener('focus',()=>sync());
  window.addEventListener('beforeinstallprompt',e=>{e.preventDefault();installPrompt=e});
  window.addEventListener('pagehide',flush);
  document.addEventListener('visibilitychange',()=>{if(document.hidden)flush();else{sync();repaint()}});
  document.addEventListener('focusout',()=>setTimeout(repaint,50));
  setInterval(()=>{if(!document.hidden){repaint();if(!expired)sync()}},25000);
  cacheStatus();sync();
 }
 function flush(){
  if(!persist()||!dirty||running||!remote||!navigator.onLine||loggedOut||expired)return;
  const body=JSON.stringify({revision:remote.revision,progress:snapshot(state)});
  if(new Blob([body]).size<64000)request('progress',{method:'PUT',body,keepalive:true,headers:{'Content-Type':'application/json'}}).catch(()=>{});
 }
 return {hosted,paint,settings,changed,start,sync};
}
