'use strict';
const Archive=(()=>{
 let connection;
 function db(){
  if(connection)return connection;
  const opening=new Promise((resolve,reject)=>{
   const r=indexedDB.open('studio-week-one',1);
   r.onupgradeneeded=()=>r.result.createObjectStore('voice',{keyPath:'id'});
   r.onerror=()=>reject(r.error);
   r.onblocked=()=>reject(Error('录音库被另一页面占用'));
   r.onsuccess=()=>{
    const d=r.result;
    if(connection!==opening){d.close();return}
    d.onclose=d.onversionchange=()=>{if(connection===opening)connection=null;d.close()};
    resolve(d)
   }
  });
  opening.catch(()=>{if(connection===opening)connection=null});
  return connection=opening
 }
 async function job(method,arg){let d=await db();return new Promise((res,rej)=>{
  const t=d.transaction('voice',method.startsWith('get')?'readonly':'readwrite');
  const req=t.objectStore('voice')[method](arg);
  t.oncomplete=()=>res(req.result);t.onabort=t.onerror=e=>rej(e.target.error||t.error)
 })}
 async function save(x){
  // Never replace an older take, even if two tabs finish in the same millisecond.
  try{return await job('add',x)}
  catch(e){if(e?.name!=='ConstraintError')throw e;x.id++;return job('add',x)}
 }
 async function annotate(x){
  // A different tab may have deleted the take while recognition was running.
  const d=await db();
  return new Promise((resolve,reject)=>{
   const t=d.transaction('voice','readwrite'),r=t.objectStore('voice').openCursor(x.id);
   r.onsuccess=()=>r.result?.update(x);
   t.oncomplete=()=>resolve();t.onabort=t.onerror=e=>reject(e.target.error||t.error)
  })
 }
 return {save,annotate,get:id=>job('get',id),all:()=>job('getAll'),remove:id=>job('delete',id)}
})();
function wav16(x){
 const buf=new ArrayBuffer(x.length*2+44),v=new DataView(buf);
 function label(j,s){for(let i=0;i<s.length;i++)v.setUint8(j+i,s.charCodeAt(i))}
 label(0,'RIFF');v.setUint32(4,buf.byteLength-8,true);label(8,'WAVEfmt ');v.setUint32(16,16,true);v.setUint16(20,1,true);v.setUint16(22,1,true);v.setUint32(24,16000,true);v.setUint32(28,32000,true);v.setUint16(32,2,true);v.setUint16(34,16,true);label(36,'data');v.setUint32(40,x.length*2,true);
 for(let i=0;i<x.length;i++)v.setInt16(44+i*2,Math.min(32767,Math.max(-32768,Math.round(x[i]*32767))),true);
 return new Blob([buf],{type:'audio/wav'})
}
function measureTake(x,q){
 const peaks=[];let clip=0;
 for(let i=0;i<x.length;i+=320){
  let e=0,sum=0,n=Math.min(320,x.length-i);
  for(let j=i;j<i+n;j++){sum+=x[j];e+=x[j]*x[j];if(Math.abs(x[j])>.994)clip++}
  peaks.push(Math.sqrt(Math.max(0,e/n-(sum/n)**2)))
 }
 const max=Math.max(0,...peaks),active=peaks.filter(p=>p>Math.max(.007,max*.105)).sort((a,b)=>a-b);
 let quality='';
 if(clip>Math.min(x.length,Math.max(4,active.length)*320)*.007)quality='有明显过载。请把麦克风稍微移远一些再录。';
 else if(x.length<2600||active.length<(q.word?4:7)||max<.012)quality='声音太轻或太短。靠近麦克风一些，看到音量条在动后再说。';
 else if(active[Math.floor(active.length*.9)]<active[Math.floor(active.length*.1)]*1.2)
  quality='音量几乎没有变化，可能录到了持续的背景声。请回听并确认输入设备，再试一次。';
 const blob=wav16(x),duration=x.length/16000;
 const obj={id:Date.now(),step:q.id,duration,quality,blob,heard:'',signal:Array.from({length:72},(_,i)=>Math.round(98*Math.sqrt(Math.max(0,...peaks.slice(Math.floor(i*peaks.length/72),Math.ceil((i+1)*peaks.length/72)))/(max||1))))};
 return obj
}
function soundAdvice(obj,q){
 if(obj.quality)return ['建议重录',obj.quality];
 if(q.free||q.exam)return ['已留样',q.exam?'先独立完成对话。到回看环节再对照自己的原话。':q.focus];
 return ['已保存，请对照回听',q.focus];
}

// Keep one session token from permission request through the final database write.
// Late permission, recorder and timer callbacks may only affect their own session.
let capture=null;
const isBusy=()=>capture!==null;
function stopTracks(stream){stream?.getTracks().forEach(t=>{t.onended=null;t.stop()})}
function releaseMic(s){
 clearInterval(s.tick);clearTimeout(s.limit);
 stopTracks(s.stream);s.stream=null
}
function finishRecording(s,message='',unsaved=null){
 if(capture!==s)return;
 capture=null;
 releaseMic(s);clearTimeout(s.watchdog);
 if(s.rec){
  s.rec.onerror=s.rec.onstop=s.rec.ondataavailable=null;
  if(s.rec.state!=='inactive')try{s.rec.stop()}catch{}
 }
 s.context?.close().catch(()=>{});
 // The hashchange handler restores the lesson URL in this same event.
 queueMicrotask(()=>{
  if(isBusy())return;
  render(false);
  const el=document.getElementById('micError');
  if(!el||!message)return;
  el.textContent=message;
  if(unsaved){
   const btn=document.createElement('button');
   btn.type='button';btn.className='txt accent';btn.textContent='下载这次录音';
   btn.onclick=()=>download(unsaved.blob,'recording-'+unsaved.id+'.wav');
   el.append(' ',btn)
  }
 })
}
async function saveRecording(s){
 if(capture!==s||s.processing)return;
 if(!s.stopping||!s.parts.length)return finishRecording(s,'录音中断或没有收到声音，请检查麦克风后再录一次。');
 s.processing=true;releaseMic(s);clearTimeout(s.watchdog);
 s.rec.onerror=s.rec.onstop=s.rec.ondataavailable=null;
 s.watchdog=setTimeout(()=>finishRecording(s,'音频解码超时，请重试。'),10000);
 s.button.disabled=true;s.button.textContent='正在本机分析…';
 let obj;
 try{
  const data=await new Blob(s.parts,{type:s.rec.mimeType}).arrayBuffer();
  const buf=await s.context.decodeAudioData(data);
  if(capture!==s)return;
  const samples=Math.min(480000,Math.ceil(buf.duration*16000));
  const off=new OfflineAudioContext(1,samples,16000),src=off.createBufferSource();
  src.buffer=buf;src.connect(off.destination);src.start();
  const rendered=await off.startRendering();
  if(capture!==s)return;
  clearTimeout(s.watchdog);
  obj=measureTake(rendered.getChannelData(0),s.q)
 }catch{return finishRecording(s,'没有读到可回放的音频，请说完后再按停止。')}
 try{await Archive.save(obj)}
 catch(e){
  const reason=e?.name==='QuotaExceededError'?'本机存储空间不足。':'本机录音库暂时不可用。';
  return finishRecording(s,reason+'这次录音未保存，离开或重录前可以先下载。',obj)
 }
 recordings.unshift(obj);
 // A weak retry remains available for comparison without undoing earlier work.
 if(!obj.quality)remember(s.q,{voice:obj.id,done:true,manual:false});
 note(obj.quality?'录音已保留，请再试一次。':'录音已保存到本机');
 finishRecording(s)
}
function stopRecording(){
 const s=capture;
 if(!s||s.stopping||s.processing)return;
 if(!s.rec)return finishRecording(s,'已取消等待麦克风。');
 s.stopping=true;
 s.button.disabled=true;s.button.textContent='正在结束录音…';
 s.watchdog=setTimeout(()=>finishRecording(s,'麦克风没有正常结束录音，请再试一次。'),5000);
 try{if(s.rec.state!=='inactive')s.rec.stop()}
 catch{finishRecording(s,'本次录音中断，请再试一次。')}
 // Queue the final media chunk before ending the input track.
 finally{releaseMic(s)}
}
async function beginRecording(q){
 if(isBusy())return;
 stopAudio();
 const button=document.getElementById('mic');
 if(!button)return;
 const s=capture={q,button,hash:location.hash,parts:[]};
 const interrupted=()=>finishRecording(s,'录音中断，请检查麦克风后再试一次。');
 try{
  button.textContent='等待麦克风，点此取消';
  if(!navigator.mediaDevices?.getUserMedia||!window.MediaRecorder)throw Error('设备不支持录音');
  const stream=await navigator.mediaDevices.getUserMedia({audio:{channelCount:1,echoCancellation:true,noiseSuppression:true}});
  if(capture!==s)return stopTracks(stream);
  s.stream=stream;
  if(location.hash!==s.hash||document.hidden)return stopRecording();
  const track=stream.getAudioTracks()[0];
  if(!track||track.readyState==='ended')return interrupted();
  track.onended=interrupted;
  const context=s.context=new AudioContext();
  await context.resume();
  if(capture!==s)return;
  if(location.hash!==s.hash||document.hidden)return stopRecording();
  const meter=context.createAnalyser();meter.fftSize=512;
  context.createMediaStreamSource(stream).connect(meter);
  const rec=s.rec=new MediaRecorder(stream),arr=new Float32Array(512);
  rec.ondataavailable=e=>{if(e.data?.size)s.parts.push(e.data)};
  rec.onstop=()=>saveRecording(s);
  rec.onerror=interrupted;
  rec.start();
  const started=performance.now();
  s.limit=setTimeout(()=>{if(capture===s)stopRecording()},30000);
  s.tick=setInterval(()=>{
   if(capture!==s||s.stopping)return;
   const t=(performance.now()-started)/1000;
   meter.getFloatTimeDomainData(arr);
   const rms=Math.sqrt(arr.reduce((sum,v)=>sum+v*v,0)/arr.length);
   const level=document.getElementById('level'),el=document.getElementById('elapsed');
   if(level)level.style.width=Math.min(100,1000*rms)+'%';
   if(el)el.textContent=clock(Math.floor(t))+' / 00:30'
  },80);
  button.classList.add('recording');button.innerHTML=ic('stop')+' 停止录音'
 }catch(e){
  finishRecording(s,e.name==='NotAllowedError'?'当前站点没有麦克风权限。在地址栏的站点设置中允许麦克风，再点录音。也可以先跳过。':'麦克风暂不可用，请检查输入设备或关闭独占麦克风的程序。可以先跳过，进度会保留。')
 }
}
window.addEventListener('pagehide',stopRecording);
document.addEventListener('visibilitychange',()=>{if(document.hidden)stopRecording()});
