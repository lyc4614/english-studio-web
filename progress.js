'use strict';
// Shared between the app, the sync client and the server. No microphone data or secrets.
const Progress = (() => {
  const plain = x => x!==null && typeof x==='object' && Object.prototype.toString.call(x)==='[object Object]';
  const num = n => Number.isSafeInteger(n) && n >= 0 ? n : 0;
  const stamp = n => num(n) <= Date.now()+86400000 ? num(n) : 0;
  const validId = k => typeof k==='string' && /^[0-6]-[0-9]-[0-9]{1,2}$/.test(k);
  const owner = k => k!=='constructor'&&/^(?:legacy|[a-z0-9-]{8,50})$/.test(k);
  const entries = x => plain(x) ? Object.entries(x) : [];
  const seven = fn => Array.from({length:7},(_,i)=>fn(i));
  const copy = v => structuredClone(v);
  function makeDevice(){
    try {
      const name='es.device.v2', key=localStorage.getItem(name);
      if(key && owner(key) && key!=='legacy')return key;
      const id=globalThis.crypto?.randomUUID?.() || 'device-'+Date.now()+'-'+Math.random().toString(36).slice(2);
      localStorage.setItem(name,id);
      return id;
    } catch {return 'temporary-'+Date.now()}
  }
  // Strict allowlist; also used when restoring untrusted backup files.
  function answer(row){
    const out={};
    for(const key of ['done','aided','manual','audioGap','show','heardCall'])
      if(typeof row[key]==='boolean')out[key]=row[key];
    for(const key of ['value','draft','original','note','feel','comment'])
      if(typeof row[key]==='string')out[key]=row[key].slice(0,1000);
    for(const key of ['initial','firstRight','firstCount','right'])
      if(Number.isSafeInteger(row[key]))out[key]=num(row[key]);
    for(const key of ['pick','first'])
      if(Array.isArray(row[key]))out[key]=row[key].slice(0,4).map(x=>Number.isInteger(x)&&x>=0&&x<50?x:null);
    for(const key of ['flags','self'])
      if(Array.isArray(row[key]))out[key]=row[key].slice(0,12).map(x=>x===true);
    if(Array.isArray(row.samples))out.samples=[...new Set(row.samples.filter(k=>typeof k==='string'&&/^[a-z0-9]{1,40}$/i.test(k)))].slice(0,40);
    for(const key of ['changed','firstAt'])if(row[key])out[key]=stamp(row[key]);
    if('voice' in row)out.voice=num(row.voice)||null;
    if(row.takes){
      out.takes={};
      for(const [k,v] of entries(row.takes))if(owner(k)&&plain(v))out.takes[k]={at:stamp(v.at),id:num(v.id)};
    }
    return out;
  }
  function clean(data){
    const s={answers:{},time:seven(()=>0),resume:{},started:'',plays:{},fix:{},notes:{},timers:{},visits:{},reviews:{}};
    if(!plain(data))return s;
    if(typeof data.started==='string' && Number.isFinite(Date.parse(data.started)))s.started=new Date(data.started).toISOString();
    if([0,1,2,3].includes(data.preview))s.preview=data.preview;
    for(const [id,row] of entries(data.answers))if(validId(id)&&plain(row))s.answers[id]=answer(row);
    for(const [id,count] of entries(data.plays))if(validId(id)&&num(count))s.plays[id]=num(count);
    for(const [id,fixed] of entries(data.fix))if(validId(id)&&typeof fixed==='boolean'){
      s.fix[id]=fixed;s.reviews[id]=stamp(data.reviews?.[id]);
    }
    for(let d=0;d<7;d++){
      const id=data.resume?.[d];
      if(validId(id)&&id.startsWith(d+'-')){s.resume[d]=id;s.visits[d]=stamp(data.visits?.[d])}
    }
    for(const [key,list] of entries(data.timers))if(owner(key)&&Array.isArray(list))
      s.timers[key]=seven(d=>Math.min(315360000,num(list[d])));
    if(!Object.keys(s.timers).length && Array.isArray(data.time))
      s.timers.legacy=seven(d=>Math.min(315360000,num(data.time[d])));
    s.time=totals(s.timers);
    return s
  }
  const totals=timers=>seven(d=>Object.values(timers).reduce((a,v)=>a+v[d],0));
  function applyTakes(row){
    if(!row.takes)return;
    row.voice=Math.max(0,...Object.values(row.takes).map(t=>t.id))||null;
    row.done=!!row.voice;
    row.manual=!row.done;
  }
  function changeTake(row,device,id,now=Date.now()){
    row.takes??={};
    row.takes[device]={at:now,id:num(id)};
    applyTakes(row);
  }
  function joinRow(t,a,b){
    if(!a||!b)return copy(a||b);
    const ta=a.changed||0,tb=b.changed||0;
    const [older,latest]=ta>tb||ta===tb&&JSON.stringify(a)>JSON.stringify(b)?[b,a]:[a,b];
    const out={...older,...latest};
    const first=[a,b].filter(x=>x.first||x.firstRight!=null).sort((x,y)=>(x.firstAt||0)-(y.firstAt||0))[0];
    if(t.type==='quiz'||t.type==='listen'){
      // The first submitted complete answer stays locked even if both devices were offline.
      const locked=[a,b].filter(x=>x.done).sort((x,y)=>(x.changed||0)-(y.changed||0))[0];
      if(locked)Object.assign(out,locked,{manual:false,audioGap:false});
    }
    if(first)for(const k of ['first','firstRight','original','initial','firstAt','firstCount','aided']){
      if(k in first)out[k]=first[k];
    }
    if(t.type==='teach'){
      out.samples=[...new Set([...(a.samples||[]),...(b.samples||[])])].filter(k=>t.lines.some(l=>l[0]===k)).sort();
      out.done=!!(a.done||b.done||out.samples.length===t.lines.length);
    }
    if(t.type==='record'){
      out.heardCall=!!(a.heardCall||b.heardCall);
      out.takes={...a.takes};
      for(const [device,take] of entries(b.takes))
        if(!out.takes[device]||take.at>out.takes[device].at||
          (take.at===out.takes[device].at&&take.id<out.takes[device].id))out.takes[device]=take;
      if(Object.keys(out.takes).length)applyTakes(out);
      else delete out.takes;
    }
    if(out.done){out.manual=false;out.audioGap=false}
    return out
  }
  // Merge cumulative clocks by device so retries cannot add a second copy of study time.
  function merge(remote,local,items){
    const a=clean(remote),b=clean(local),s=copy(a);
    s.started=[a.started,b.started].filter(Boolean).sort()[0]||'';
    if(b.preview!=null)s.preview=b.preview;
    for(const [device,v] of entries(b.timers))s.timers[device]=seven(d=>Math.max(a.timers[device]?.[d]||0,v[d]));
    s.time=totals(s.timers);
    for(let d=0;d<7;d++)if(b.resume[d]&&(!a.resume[d]||b.visits[d]>a.visits[d])){
      s.resume[d]=b.resume[d];s.visits[d]=b.visits[d]
    }
    for(const t of items){
      const id=t.id;
      if(b.answers[id])s.answers[id]=joinRow(t,a.answers[id],b.answers[id]);
      if(b.plays[id])s.plays[id]=Math.max(a.plays[id]||0,b.plays[id]);
      if(id in b.fix&&(!(id in a.fix)||b.reviews[id]>a.reviews[id])){
        s.reviews[id]=b.reviews[id];s.fix[id]=b.fix[id]
      }
    }
    const review=items.find(t=>t.type==='review'),self=s.answers[review?.id];
    if(self && items.some(t=>t.exam&&(!s.answers[t.id]?.done||Object.values(s.answers[t.id]?.takes||{}).some(v=>v.at>(self.changed||0))))){
      self.done=false;self.self=[]
    }
    return s
  }
  function fromBackup(v){
    if((v?.format==='english-studio/1'||v?.course==='English Studio W01')&&plain(v.progress?.answers))return clean(v.progress);
    if(v?.course!=='English Studio W01'||!Array.isArray(v.results))throw Error('请选择 English Studio 第一周的进度备份或 JSON 周报。');
    const s={time:v.seconds,answers:{},plays:{},fix:{},resume:{}};
    for(const r of v.results)if(validId(r?.id)){
      const id=r.id;
      if(Object.keys(answer(r)).length)s.answers[id]=r;
      if(r.voice&&r.done&&!r.takes)s.answers[id]={...r,takes:{legacy:{at:0,id:r.voice}}};
      if(r.plays)s.plays[id]=r.plays;
      if(r.reviewed)s.fix[id]=true;
    }
    return clean(s);
  }
  return {clean,merge,changeTake,makeDevice,fromBackup,answer,totals};
})();
if(typeof module!=='undefined')module.exports=Progress;
