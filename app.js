'use strict';
const $=s=>document.querySelector(s);
const html=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const pad=n=>String(n).padStart(2,'0'),clock=s=>pad(Math.floor(s/60))+':'+pad(Math.floor(s%60)),pct=(a,b)=>b?Math.round(100*a/b):0;
const paths={
 cloud:'M7 18H6a4 4 0 1 1 0-8 6 6 0 0 1 11.7-1.2A4.6 4.6 0 1 1 19 18h-2M9 15l3-3 3 3m-3-3v9',
 play:'M7 4l13 8-13 8z',stop:'M5 5h14v14H5z',pause:'M7 5h3v14H7zM14 5h3v14h-3z',next:'M4 12h16m-7-7 7 7-7 7',prev:'M20 12H4m7 7-7-7 7-7',right:'M9 5l7 7-7 7',
 mic:'M9 5a3 3 0 0 1 6 0v7a3 3 0 0 1-6 0zM5 11a7 7 0 0 0 14 0m-7 7v4M8 22h8',
 time:'M21 12a9 9 0 1 1-18 0 9 9 0 0 1 18 0M12 7v5l3 2',
 book:'M12 6Q7 3 2 5v14q5-2 10 1 5-3 10-1V5q-5-2-10 1v14',
 save:'M6 3h12v18l-6-4-6 4z',report:'M4 20V10m7 10V4m7 16v-7',headset:'M3 16v-4a9 9 0 0 1 18 0v4M4 13h3v7H5a2 2 0 0 1-2-2v-3q0-2 1-2zm16 0h-3v7h2a2 2 0 0 0 2-2v-3q0-2-1-2z',
 vol:'M3 9h4l5-5v16l-5-5H3zM16 9q3 3 0 6m3-9q6 6 0 12', check:'M4 12l5 5L20 6',x:'M6 6l12 12M18 6 6 18',down:'M12 3v12l5-5m-5 5-5-5M3 16v5h18v-5',
 wave:'M3 11v3m4-8v12m5-15v18m5-14v10m4-7v4',chat:'M4 4h16v13H9l-5 4zM8 9h8m-8 4h5',repeat:'M4 9a8 8 0 1 1 0 6M4 4v5h5',
 train:'M5 5q0-3 7-3t7 3v11a2 2 0 0 1-2 2H7q-2 0-2-2zM5 11h14M12 3v8m-4 3h1m6 0h1M8 18l-3 4m11-4 3 4',
 pen:'M4 20l1-5L17 3l4 4L9 19zM15 5l4 4M13 21h8',flag:'M5 22V4c6-5 9 4 15-1v11c-6 5-9-4-15 1',
 help:'M21 12a9 9 0 1 1-18 0 9 9 0 0 1 18 0M9 9a3 3 0 1 1 4 3c-1 .5-1 1-1 2m0 3h.01',list:'M5 5h15M5 12h15M5 19h15',del:'M4 6h16m-14 0 1 15h10l1-15M9 6V3h6v3m-5 4v7m4-7v7'
};
function ic(k,size=19){return '<svg width="'+size+'" height="'+size+'" viewBox="0 0 24 24" aria-hidden="true" fill="'+(['play','stop','pause'].includes(k)?'currentColor':'none')+'" stroke="currentColor" stroke-width="1.85" stroke-linecap="round" stroke-linejoin="round"><path d="'+paths[k]+'"/></svg>'}
const button=(act,label,cls='soft',ext='')=>'<button type="button" class="'+cls+'" data-act="'+act+'" '+ext+'>'+label+'</button>';
const A=(id,label='',cls='listen')=>button('audio:'+id,ic('vol',18)+(label?'<span>'+label+'</span>':''),cls,'aria-label="'+html(label||'播放示范')+'"');
const playText=(id,label)=>A(id,label||html(tracks[id]),'spoken');
const storeKey='es.w1.v1';
let state,recordings=[],page='',q,dayIndex=0,elapsed=0,paused=false,curAudio=null,nowPlaying='',audioURL=null,viewToken=0,toastTimer,entryTime=0,reviewOnly=false;
const device=Progress.makeDevice();
let platform=null;
function loadProgress(raw){
 let v;try{v=JSON.parse(raw)}catch{}
 const s=Progress.clean(v);
 if(!s.started)s.started=new Date().toISOString();
 for(const [id,r] of Object.entries(s.answers)){
  const t=findItem(id);
  if(!t){delete s.answers[id];continue}
  if(t.type==='write'&&r.done&&!r.flags)r.done=false;
  if(t.type==='record'&&r.voice&&!r.takes)Progress.changeTake(r,device,r.voice,r.voice)
 }
 return s
}
let savedRaw=null;
try{savedRaw=localStorage.getItem(storeKey)}catch{}
state=loadProgress(savedRaw);
let baseline=structuredClone(state);
const ans=t=>state.answers[t?.id]||{};
const all=d=>items.filter(t=>t.d===d), done=d=>all(d).filter(t=>ans(t).done).length,total=d=>all(d).length;
const completed=d=>done(d)===total(d),daysDone=()=>days.filter((_,d)=>completed(d)).length;
const curDay=()=>days.findIndex((_,d)=>!completed(d));
function persist(){
 try{
  const raw=localStorage.getItem(storeKey);
  // A passive tab must not echo its own stale view back into storage.
  if(raw&&raw!==savedRaw&&JSON.stringify(state)===JSON.stringify(baseline)){
   state=loadProgress(raw);savedRaw=raw;baseline=structuredClone(state);return true
  }
  const now=Date.now();
  for(const key of new Set([...Object.keys(state.fix),...Object.keys(baseline.fix)]))
   if(state.fix[key]!==baseline.fix[key])state.reviews[key]=now;
  if(state.time.some((sec,d)=>sec>baseline.time[d])){
   const timer=state.timers[device]??=Array(7).fill(0);
   timer.forEach((_,d)=>timer[d]=(baseline.timers[device]?.[d]||0)+Math.max(0,state.time[d]-baseline.time[d]));
  }
  if(raw!==savedRaw&&raw){
   const newer=loadProgress(raw);
   if(state.preview===baseline.preview)state.preview=newer.preview;
   state=Progress.merge(newer,state,items)
  }
  const next=JSON.stringify(state);
  if(next!==raw)localStorage.setItem(storeKey,next);
  savedRaw=next;baseline=structuredClone(state);
  if(next!==raw)platform?.changed();
  return true
 }catch{note('无法写入进度，请及时导出报告。');return false}
}
function remember(t,o){
 const prev=ans(t),at=Math.max(Date.now(),(prev.changed||0)+1);
 if(page==='study'&&q===t){state.resume[t.d]=t.id;state.visits[t.d]=at}
 if(o.done){o.manual=false;o.audioGap=false}
 const row={...prev,...o,changed:at};
 if((o.first||o.firstRight!=null)&&!prev.firstAt)row.firstAt=at;
 if(t.type==='record'&&'voice' in o){
  Progress.changeTake(row,device,o.voice,at);
  if(t.exam&&row.voice!==prev.voice){
   const review=all(6).find(x=>x.type==='review');
   if(ans(review).done||ans(review).self)state.answers[review.id]={done:false,self:[],changed:at}
  }
 }
 state.answers[t.id]=row;persist()
}
function note(m){let el=$('#toast');el.textContent=m;el.hidden=false;clearTimeout(toastTimer);toastTimer=setTimeout(()=>el.hidden=true,3250)}
const nav=[['week','本周课程','book'],['mistakes','错题复习','save'],['voice','我的录音','mic'],['summary','学习报告','report']];
const clockNow=d=>clock(state.time[d]||0);
function showHeader(){
 $('#head').innerHTML='<div class="headin"><a href="#week" class="brand"><img src="mark.svg" alt="">English Studio</a><nav>'+nav.map(([id,label,icon])=>'<a href="#'+id+'" class="'+((page==='study'?'week':page)===id?'active':'')+'">'+ic(icon,17)+label+'</a>').join('')+'</nav><div class="headTools">'+button('settings',ic('cloud',18)+'<span id="syncLabel">进度与备份</span>','cloudButton','aria-label="进度与备份"')+button('help',ic('help',19),'txt help','aria-label="使用帮助"')+'</div></div>';platform?.paint()
}
function navigate(dest){if(location.hash==='#'+dest)render();else location.hash=dest}
function first(d){return all(d).find(t=>!ans(t).done)||all(d)[0]}
function openDay(d){let r=findItem(state.resume[d]);navigate('study/'+((r&&!completed(d)&&(!ans(r).done||r.type!=='reflect'))?r:first(d)).id)}
function wave(seed=1){return '<span class="bars">'+Array.from({length:47},(_,i)=>'<i style="height:'+Math.round(4+30*Math.abs(Math.cos(i*.46+seed)*Math.sin(.13*i+seed)))+'px"></i>').join('')+'</span>'}
function latestLesson(){
 const ids=Object.values(state.resume).map(findItem).filter(t=>t&&!completed(t.d));
 return ids.sort((a,b)=>(state.visits[b.d]||0)-(state.visits[a.d]||0))[0]
}
function home(){
 const last=latestLesson();let d=last?.d??curDay(),nd=daysDone(),label=d<0?'查看本周报告':(done(d)||state.resume[d]?'继续':'开始')+'第 '+(d+1)+' 天',count=items.filter(t=>ans(t).done).length;
 let pos=state.preview||0,word=['seat','sit','shipB','sheepB'][pos],wordInfo=words[bare(word)];
 return `<section class="hero"><div class="heroart"></div><div class="heroText"><div class="kicker"><i></i>第一阶段<span>/</span>第 01 周</div>
 <h1>${last?titles[d]:'在车站，用英语开口'}</h1>${last?`<p class="resumeLine">上次学到 · ${days[d][last.n].label}　${all(d).indexOf(last)+1} / ${total(d)}</p><p class="resumeTopic">${last.title}</p>`:'<p>从问座位到听懂发车时间，每天练习 30 分钟。</p>'}
 ${button(d<0?'go:summary':'day:'+d,ic('play',15)+label,'primary heroBtn')}</div></section>
 <div id="connectionStrip"></div><div class="columns"><section><div class="sectionTitle"><h2>本周课表</h2><span>${nd} / 7 天完成</span></div><div class="card rows">${titles.map((s,i)=>`
 <button class="dayRow ${i===d?'current':''}" data-act="day:${i}"><span class="tile color${i}">${ic(completed(i)?'check':['wave','chat','time','book','headset','mic','flag'][i],24)}</span>
 <span class="dayTxt"><b><small>DAY ${pad(i+1)}</small>${s}${i===d?'<em>当前</em>':''}</b><span>${descs[i]}</span></span>
 <span class="dayMeta">${completed(i)?'已完成':done(i)?pct(done(i),total(i))+'%':ic('time',15)+'30 分钟'}</span>${ic('right',18)}</button>`).join('')}</div></section>
 <aside><div class="sectionTitle"><h2>学习进度</h2>${button('go:summary','查看报告 '+ic('right',15),'txt accent')}</div><div class="card stats">
 <div class="ring" style="--p:${pct(count,items.length)}%"><span>${pct(count,items.length)}<small>%</small></span></div>
 <div class="numbers"><div><label>学习时长</label><b>${Math.floor(state.time.reduce((a,b)=>a+b,0)/60)} <small>分钟</small></b></div><div><label>本机录音</label><b>${recordings.length} <small>条</small></b></div></div></div>
 <div class="card mini"><div class="sectionTitle"><h3>${ic('headset')} 本周听音</h3><small>美式英语</small></div>
 <div class="tabs">${['seat','sit','ship','sheep'].map((w,i)=>button('preview:'+i,w,i===pos?'selected':'')).join('')}</div>
 <div class="pron"><strong>${bare(word)}</strong> <span>${wordInfo[0]}</span> · ${wordInfo[1]}</div><div class="player">${button('audio:'+word,ic('play',17),'round','aria-label="播放 '+bare(word)+' 示范"')}${wave(pos+1)}</div><p>${wordInfo[2]}</p></div>
 <div class="card note"><h3>这一周，试着做到</h3><p>听完一条新通知，说出什么事、几点钟。如果没听清，先用英语问清楚。</p>${playText('missing')}</div>
 </aside></div>`
}

function stopAudio(){
 if(curAudio){curAudio.pause();curAudio.onended=null;curAudio.onerror=null;curAudio=null}
 if(audioURL){URL.revokeObjectURL(audioURL);audioURL=null}
 document.querySelectorAll('.playing').forEach(b=>b.classList.remove('playing'));nowPlaying=''
}
function sound(id,btn,rate=1,cb){
 if(isBusy())return;
 stopAudio();let clip=tracks[id]?'audio/'+id+'.mp3':null;
 if(!clip){let obj=recordings.find(v=>v.id===+id);if(!obj)return note('找不到这段录音');clip=audioURL=URL.createObjectURL(obj.blob)}
 let player=curAudio=new Audio(clip);nowPlaying=id;btn?.classList.add('playing');player.playbackRate=rate;player.preservesPitch=true;
 player.onended=()=>{if(player===curAudio){stopAudio();cb?.()}};
 const error=()=>{if(player===curAudio){stopAudio();const panel=$('#exercise');if(panel&&!$('#audioProblem')&&q&&!ans(q).done){panel.insertAdjacentHTML('beforeend','<div class="hint" id="audioProblem">这条音频没有正常播放。请重试，或先标记为待补练，不计入成绩。 '+button('audioSkip','先做下一题','soft')+'</div>')}note('播放未完成，请检查音量或重新点播放。作答进度已保留。')}};
 player.onerror=error;player.play().catch(error)
}
function rehearsal(t){
 if(t.d===6||!ans(t).done)return '';
 let tip={teach:'暂时移开视线，听一句，停下来用自己的话说意思。再跟两遍，把最后一遍录在口语任务里。',quiz:t.word?'再听两词，分别模仿两遍。最后不看屏幕，把它们倒过来说。':'先用中文解释你为什么这样选，再把对方的话和自己的回答连起来说一遍。',listen:'看原文确认意思，跟读两遍。最后闭眼重放，用自己的英语复述这件事。',record:'先听自己的录音，再听示范。挑一处差异，慢说一次，然后恢复自然语速重录。',write:'把屏幕移开，口头转达刚才这条消息。换一个细节再说一次。'}[t.type];
 return tip?'<p class="tiny drillTip"><b>再练一轮</b>　'+tip+'</p>':''
}
function currentCard(){
 const g=days[q.d][q.n],totalItems=all(q.d),i=totalItems.indexOf(q);
 return `<div class="studybar"><a href="#week">${ic('prev',18)} 返回课表</a><span>DAY ${pad(q.d+1)}　${titles[q.d]}</span>${button('timer',ic(paused?'play':'pause',14)+'<span id="timer">'+clockNow(q.d)+'</span> / 30:00','timer','aria-label="暂停或继续计时"')}</div>
 <div id="resumeHint"></div><div class="steps">${days[q.d].map((s,n)=>`<button class="${q.n===n?'here':''}" data-act="group:${n}"><i>${s.items.every(t=>ans(t).done)?ic('check',15):n+1}</i>${s.label}<small>${s.m} 分</small></button>`).join('')}</div>
 <div class="card task"><div class="tasktop"><b>${g.label}</b><span>${q.i+1} / ${g.items.length}</span><div class="meter"><i style="width:${(i+1)/totalItems.length*100}%"></i></div><small>${i+1} / ${totalItems.length}</small></div>
 <div id="exercise" class="exercise ${q.type}"><h2>${q.title}</h2>${taskContent()}${rehearsal(q)}</div>
 <div class="taskfoot">${button('back',ic('prev',17)+' 上一步','txt')}${button('overview','查看本课任务','txt muted')}${button('next',(q.type==='reflect'?'完成今天':'下一步')+ic('next',17),'primary',canAdvance()?'':'disabled')}</div></div>
 <p class="tiny">计时只记学习页的活跃时间。建议时长已含回听、跟读和独立表达，超时也可以继续。</p>`
}
function canAdvance(){return !prerequisite(q)&&(q.type==='reflect'||ans(q).done||ans(q).manual)}
function taskContent(){
 let r=ans(q);
 const required=prerequisite(q);
 if(required)return '<p class="lead">先完成周测对话和确认短信，再核对参考答案。未录音的部分可以稍后补做。</p>'+button('go:study/'+required.id,'继续 · '+required.title,'primary')+' '+button('go:summary','先看学习报告','soft');
 switch(q.type){
 case 'teach':return `<p class="lead">${q.body}</p><div class="models">${q.lines.map(([id,zh])=>`<div>${button('sample:'+id,ic('vol',21),r.samples?.includes(id)?'round listened':'round','aria-label="听 '+tracks[id]+'"')}<div><b>${tracks[id]}</b><span>${zh}</span></div>${button('slow:'+id,'0.8×','slow')}${r.samples?.includes(id)?ic('check',16):''}</div>`).join('')}</div><div class="hint">${q.tip}</div>${r.done?'':'<p class="tiny">每句先听一遍，再暂停片刻，自己说两遍。播放完全部示范可继续。</p>'}`;
 case 'listen':case 'quiz':return quiz(q,r);
 case 'record':return recordUI(q,r);
 case 'write':return `<p class="lead">${q.task}</p><textarea id="writing" maxlength="400" rows="3" placeholder="用英语写一两句…" aria-label="你的英文消息">${html(r.draft??r.value)}</textarea>
 <div class="end">${button('checkText',r.done?'再核对一次':'检查消息','primary')}</div>${r.done?`<div class="result ${r.right===q.parts.length?'ok':'retry'}"><b>关键词核对　${r.right} / ${q.parts.length}</b><p>${q.parts.map(([lab],i)=>(r.flags[i]?'✓ ':'待核对 · ')+lab).join('　')}</p><p>${html(r.comment)}</p><p>首次提交 ${r.firstRight??r.right} / ${q.parts.length}，重写不覆盖初稿成绩。</p><div>参考表达　${q.model?playText(q.model,q.answer):'<strong>'+q.answer+'</strong>'}</div><small>只检查常见表达和关键事实。意思相同的其他说法可以保留。</small></div>`:''}`;
 case 'review':return finalReview();
 case 'reflect':return reflection();
 }
}
function listenBar(t,r){
 let count=state.plays[t.id]||0;
 return `<div class="audioDeck">${button('question',ic('play',18),'round','aria-label="播放题目"')}${wave(t.i+2)}
 <span id="counter">${count?'已听 '+Number(count)+' 遍':'播放听力'}</span>${r.done?button('slow:'+t.clip,'0.8×','slow'):''}</div>`
}
function options(t,r,field,labels,which){
 const sel=(r.pick||[])[field];
 return `<div class="optionGroup">${which?'<label>'+which+'</label>':''}<div class="choices">${labels.map((v,i)=>`<button data-act="pick:${field}:${i}" aria-pressed="${sel===i}" class="${sel===i?'chosen ':''}${r.done?(i===t.keys[field]?'good':sel===i?'bad':''):''}" ${r.done?'disabled':''}><small>${String.fromCharCode(65+i)}</small>${v}</button>`).join('')}</div></div>`
}
function quiz(t,r){
 const two=t.type==='listen';t.keys=two?t.key:[t.key];const isTrial=two&&r.first&&!r.done;
 const pre=t.clip?listenBar(t,r):t.text?'<div class="ticket">'+t.text+'</div>':'';
 return `${pre}${isTrial?`<div class="hint">${r.aided?'已经重听，可以修改选择或直接核对。':'初听已保存。请再听一遍，补上遗漏，或保留你的选择。'}</div>`:''}
 ${two?t.options.map((opts,i)=>options(t,r,i,opts.concat('没听清'),t.fields[i])).join(''):options(t,r,0,t.choices,null)}
 ${!r.done?`<div class="end">${button('submitQuiz',isTrial?'核对两遍答案':two?'记下初听结果':'确认答案','primary')}</div>${two&&!isTrial?'<p class="tiny">初听先答一次。若提前重听，首遍记为未独立完成，仍可继续作答。</p>':''}`:
 `<div class="result ${r.right===t.keys.length?'ok':'retry'}"><b>${two?'初听 '+r.initial+'/2　复听 '+r.right+'/2':r.right?'听懂了':'再听一次这里'}</b>${t.clip?'<div>'+playText(t.clip)+'</div>':''}${t.zh?'<p>'+t.zh+'</p>':''}<p>${t.why}</p>${t.word?'<div class="pair">'+pairs[t.word].map(w=>playText(w,w+' '+words[w][0]+' · '+words[w][1])).join('')+'</div>':''}
 ${two&&r.aided?'<small>首次提交前已重放，首次独立理解记 0。复听分正常保留。</small>':''}</div>`}`
}
function checkQuiz(){
 const r=ans(q),p=r.pick||[],count=state.plays[q.id]||0,keys=q.type==='listen'?q.key:[q.key];
 if(q.clip&&!count)return note('先把音频听完一遍，再提交。');
 if(keys.some((_,i)=>p[i]==null))return note('还有一项没有选。没听清也可以如实记录。');
 const right=keys.reduce((sum,v,i)=>sum+(p[i]===v?1:0),0);
 if(q.type==='listen'&&!r.first){remember(q,{first:[...p],initial:count>1?0:right,firstCount:count,aided:count>1});render(false);return}
 if(q.type==='listen'&&!r.aided&&r.firstCount===count)return note('再点一次播放，听完后核对。');
 remember(q,{right,done:true,initial:r.initial??right,first:r.first||[...p]});render(false);
}

function audioCard(o,tools=false){
 const t=findItem(o.step);
 return `<div class="take">${button('audio:'+o.id,ic('play',15),'round','aria-label="回听录音"')}<div class="takeinfo"><b>${tools?'D'+(t.d+1)+' · '+t.title:'我的录音'}</b>
 <small>${new Date(o.id).toLocaleString('zh-CN',{hour12:false})}　·　${o.duration.toFixed(1)} 秒</small></div><span class="bars smallwave">${o.signal.map(h=>'<i style="height:'+Math.max(3,h*.35)+'px"></i>').join('')}</span>${tools?button('download:'+o.id,ic('down'),'txt','aria-label="下载录音"')+button('delete:'+o.id,ic('del'),'txt','aria-label="删除录音"'):''}</div>`
}
function recordUI(t,r){
 const recs=recordings.filter(o=>o.step===t.id),obj=recs[0],revealed=(!t.hidden&&!t.exam)||r.show||obj&&!t.exam;
 let advice=obj?soundAdvice(obj,t):[];
 return `<p class="lead">${t.task}</p>
 ${r.done&&!recs.some(o=>!o.quality)?'<div class="hint">这项口语已在其他设备完成。原声仅保存在录制设备，你也可以在这里再录一次。</div>':''}
 ${t.other?'<div class="call">对方说　'+A(t.other,'听对方说话','soft')+(r.heardCall?' <span class="accent">✓ 已听</span>':'')+'</div>':''}
 ${t.model&&!t.exam?revealed?'<div class="demo">'+playText(t.model)+button('slow:'+t.model,'0.8×','slow')+'</div>':button('hint','需要提示，听示范','txt accent'):''}
 <div class="booth"><div class="level"><i id="level"></i></div><span id="elapsed">00:00 / 00:30</span>
 ${button('mic',ic('mic')+(obj?'重新录音':'开始录音'),'primary rec','id="mic"')}</div>
 <small id="micError" class="err"></small>
 ${obj?audioCard(obj)+`<div class="result ${obj.quality?'retry':'ok'}"><b>${html(advice[0])}</b>${!t.word&&obj.heard?'<p>本机听到的近似说法　<strong>'+html(obj.heard)+'</strong></p>':''}<p>${html(advice[1])}</p>${t.word?'<div class="pair">'+pairs[t.word].map(w=>playText(w,w+' '+words[w][0])).join('')+'</div>':''}</div>`:''}
 ${recs.length>1?'<details><summary>对比上一次录音</summary>'+audioCard(recs[1])+'</details>':''}
 <p class="tiny">原声仅在本设备保存。这里可检查录音质量、回放和对照示范，请自行评价发音。</p>
 ${!r.done?button('skip',r.manual?'已标记待补录，点下一步继续':'暂不方便录音，标记待补录','txt muted'):''}`
}
function prerequisite(t){
 if(t.d!==6||!['review','write'].includes(t.type))return null;
 return all(6).find(x=>(x.exam||t.type==='review'&&x.type==='write')&&!ans(x).done)
}
function finalReview(){
 const day7=all(6).filter(t=>t.exam),old=recordings.filter(o=>o.step==='0-0-0').at(-1);
 const c=ans(q).self||[];
 return '<p class="lead">先听自己的回答，再打开参考。说法不同也可以，按实际传达到的信息记录。</p>'+
 day7.map(t=>{let o=recordings.find(z=>z.step===t.id&&!z.quality);return '<div class="hint">'+(o?audioCard(o):'请回到录音设备回听原声，或在这里补录一遍。')+'<details><summary>对照原话与参考答复</summary>'+playText(t.other)+playText(t.model)+'<p>'+t.focus+'</p></details></div>'}).join('')+
 (old?'<details><summary>对比第一天最初的录音</summary>'+audioCard(old)+'</details>':'')+
 '<div class="self">'+['我根据邀请明确答复了','我主动问了出发时间','我确认的是更正后的时间'].map((l,i)=>'<label><input type="checkbox" data-self="'+i+'" '+(c[i]?'checked':'')+'>'+l+'</label>').join('')+'</div>'+button('self','记下自评','soft')+'<small>　'+(ans(q).done?'自评已保存':'互动表现以回听为准')+'</small>'
}
function reflection(){
 const a=ans(q),d=q.d,c=calc(d);
 return `<p class="lead">今天的练习记录会进入本周报告。分数只根据你实际提交的题目计算。</p>
 ${scoreStrip(c)}
 <h4>哪一处最需要再练？</h4><div class="choices">${['辨别声音','抓住意思','开口表达','记住时间','今天很顺'].map(l=>button('feel:'+l,l,a.feel===l?'chosen':'')).join('')}</div>
 <textarea id="note" rows="3" maxlength="600" placeholder="例：听到了 eight，但没弄清是到达还是出发。" aria-label="复盘笔记">${html(a.note)}</textarea>
 <p class="hint">${recommend(c)}</p>`
}
function calc(d=null){
 let rows=d==null?items:all(d),cold=rows.filter(t=>ans(t).done),qs=cold.filter(t=>t.type==='quiz'),ls=cold.filter(t=>t.type==='listen'),ws=cold.filter(t=>t.type==='write'),n=(ls,k)=>ls.reduce((s,t)=>s+(ans(t)[k]||0),0);
 return {day:d,quiz:n(qs,'right'),qn:qs.length,initial:n(ls,'initial'),ln:ls.length*2,replay:n(ls,'right'),writing:ws.reduce((s,t)=>s+(ans(t).firstRight??ans(t).right??0),0),writingLatest:n(ws,'right'),wn:ws.reduce((s,t)=>s+t.parts.length,0),minutes:Math.round((d==null?state.time.reduce((a,b)=>a+b,0):state.time[d])/60),speech:rows.filter(t=>t.type==='record'&&ans(t).done).length,sn:rows.filter(t=>t.type==='record').length}
}
function scoreStrip(c){return '<div class="scoreStrip">'+[['听辨与选择',c.quiz,c.qn],['初听要点',c.initial,c.ln],['复听要点',c.replay,c.ln],['口语任务',c.speech,c.sn]].map(([label,a,b])=>'<div><b>'+(b?a+'<small> / '+b+'</small>':'—')+'</b><span>'+label+'</span></div>').join('')+'</div>'}
function recommend(c){
 if(!c.ln&&!c.qn)return '开始第一天后，先录一段自己的安排。没把握的地方也可以留下来。';
 if(c.qn&&c.quiz/c.qn<.75)return '下一次先去错题复习，选一组易混词，听四次、说两次。';
 if(c.ln&&c.initial/c.ln<.75)return c.replay>c.initial?'第二遍有收获。明天先听动作，再记数字，把关键词连成一个意思。':'先看文字。读着也费劲就先练词义，立刻读懂就把音频缩成一小句再听。';
 if(c.speech<c.sn)return '还有口语没录。找个方便开口的时间，先补录一条，再和示范对照。';
 return '下次换一个时间或地点，合上文字再说一遍。能说清楚就继续前进。'
}
function wrong(t){const r=ans(t);return r.done&&((t.type==='quiz'&&!r.right)||(t.type==='listen'&&(r.initial<2||r.right<2))||(t.type==='write'&&(r.firstRight??r.right)<t.parts.length))}
function scoreWeek(){
 let c=calc(6),v=all(6).find(t=>t.type==='review'),s=ans(v),self=s.done?(s.self||[]).filter(Boolean).length:null;
 let both=all(6).filter(t=>t.type==='listen').every(t=>ans(t).first?.[0]===t.key[0]&&!ans(t).aided);
 let result=!completed(6)?'周测待完成':c.initial>=3&&both&&self===3&&c.writing===2?'按自评达到本周目标':'建议补练';
 return {self,result,initial:c.initial,replay:c.replay,writing:c.writing,writingLatest:c.writingLatest,words:c.quiz,both}
}

function section(label,title,lead,body){
 return '<div class="pagehead"><div class="kicker"><i></i>'+label+'</div><h1>'+title+'</h1><p>'+lead+'</p></div>'+body
}
function mistakePage(){
 let list=items.filter(wrong),pending=list.filter(t=>!state.fix[t.id]).length;
 return section('WEEK 01　/　REVIEW','错题复习','保留第一次的判断。重练通过后，周报里的初听记录仍然不变。',!list.length?empty('save','这里会收集你需要再练的题目。'):
 '<div class="card panel"><h3>待练 '+pending+'　·　已复习 '+(list.length-pending)+'</h3>'+list.sort((a,b)=>Number(!!state.fix[a.id])-Number(!!state.fix[b.id])).map(t=>'<div class="mistake"><span>DAY '+pad(t.d+1)+'</span><div><b>'+t.title+'</b><p>'+days[t.d][t.n].label+' · '+(state.fix[t.id]?'已复习':'待练习')+'</p></div>'+button('retry:'+t.id,'再练一次','soft')+'</div>').join('')+'</div>')
}
function empty(icon,txt){return '<div class="empty card">'+ic(icon,37)+'<h3>'+txt+'</h3>'+button(curDay()<0?'go:week':'day:'+curDay(),'去学习 '+ic('next'),'primary')+'</div>'}
function voicePage(){
 let missed=items.filter(t=>t.type==='record'&&ans(t).manual&&!ans(t).done);
 return section('WEEK 01　/　RECORDINGS','我的录音','所有版本都在当前浏览器中保存。点击波形前的播放键回听，展开反馈与美音示范对照。',
 (missed.length?'<div class="card panel"><h3>待补录</h3>'+missed.map(t=>button('go:study/'+t.id,'D'+(t.d+1)+' '+t.title+' →','soft')).join(' ')+'</div>':'')+
 (recordings.length?'<div class="card panel">'+recordings.map(o=>{let t=findItem(o.step),ad=soundAdvice(o,t),locked=t.exam&&!!prerequisite(all(6).find(v=>v.type==='review'));return '<div class="recrow">'+audioCard(o,true)+'<details><summary>查看反馈</summary><b>'+html(ad[0])+'</b><p>'+html(ad[1])+'</p>'+(o.heard?'<p>近似识别　'+html(o.heard)+'</p>':'')+(!locked&&t.model?playText(t.model):'')+button('go:study/'+t.id,'回到练习','txt accent')+'</details></div>'}).join('')+'</div>':empty('mic','录下第一段英语，留给一周后的自己。')))
}
function summaryPage(){
 const c=calc(),w=scoreWeek();
 return section('WEEK 01　/　REPORT','学习报告','只统计这周已提交的练习。每项都可以回到原题查看，互动由你回听自评。',
 '<div class="card panel"><div class="sectionTitle"><h3>本周已完成 '+daysDone()+' 天 · '+c.minutes+' 分钟</h3>'+button('export',ic('down',17)+' 导出周报','primary')+'</div>'+scoreStrip(c)+'<p class="hint">'+recommend(c)+'</p></div>'+
 '<div class="card panel"><h3>第 7 天　'+w.result+'</h3><p>初听 '+w.initial+'/4　复听 '+w.replay+'/4　听辨 '+w.words+'/4　口头互动自评 '+(w.self??'—')+'/3　短信初稿 '+w.writing+'/2　最近一次 '+w.writingLatest+'/2</p><p>本周目标为初听至少 3/4、两条动作都对，互动自评 3/3，短信 2/2。单词辨音低于 3/4，带入下周继续热身。口语清晰度还需听者复核。</p></div>'+
 '<div class="card panel"><h3>每天的记录</h3>'+days.map((gs,d)=>{let t=gs.at(-1).items.at(-1),r=ans(t),c=calc(d);return '<div class="mistake"><span>DAY '+pad(d+1)+'</span><div><b>'+titles[d]+'</b><p>'+done(d)+' / '+total(d)+' 项　'+clockNow(d)+(c.ln?'　初听 '+c.initial+'/'+c.ln+'　复听 '+c.replay+'/'+c.ln:'')+'</p>'+(r.feel||r.note?'<p>'+html([r.feel,r.note].filter(Boolean).join(' · '))+'</p>':'')+'</div>'+button('day:'+d,ic('right'),'soft','aria-label="回到第 '+(d+1)+' 天"')+'</div>'}).join('')+'</div>')
}
function modal(title,content){stopAudio();$('#sheet').innerHTML='<div class="sectionTitle"><h3>'+title+'</h3>'+button('close',ic('x'),'txt','aria-label="关闭"')+'</div>'+content;if(!$('#modal').open)$('#modal').showModal()}
function closeSheet(){stopAudio();$('#modal').close()}
function retry(t){
 let c=t.type==='listen'?t.options:[t.choices],rep=t.type==='write';
 modal('重练 · DAY '+pad(t.d+1),'<p>'+t.title+'</p>'+(rep?'<p>'+t.task+'</p><textarea id="retryText" rows="3"></textarea>':(t.clip?A(t.clip,'播放题目','soft'):t.text?'<pre>'+t.text+'</pre>':'')+c.map((opts,i)=>'<label class="retryselect">'+(t.fields?.[i]||'请选择')+'<select><option value="">选择答案</option>'+opts.map((v,i)=>'<option value="'+i+'">'+v+'</option>').join('')+'</select></label>').join(''))+'<div id="again"></div>'+button('retryCheck:'+t.id,'核对','primary'))
}
function retryCheck(t){
 let ok,explain;
 if(t.type==='write'){
  const r=checkWords(t,$('#retryText').value);ok=r.right===t.parts.length;explain='参考　'+t.answer+'　'+r.comment
 }else{
  let sels=[...document.querySelectorAll('.retryselect select')],keys=t.fields?t.key:[t.key];
  if(sels.some(s=>s.value===''))return note('把选择填完整再核对。');
  ok=sels.every((s,i)=>+s.value===keys[i]);explain=(t.clip?tracks[t.clip]+'　':'')+t.why
 }
 $('#again').innerHTML='<div class="hint"><b>'+(ok?'已复习，答对了':'再试一次')+'</b><p>'+explain+'</p></div>';
 if(ok){state.fix[t.id]=true;persist();$('#view').innerHTML=mistakePage()}
}
function checkWords(t,v){
 let x=v.normalize('NFKC').toLowerCase().replace(/[’‘]/g,"'").replace(/\s+/g,' ').trim();
 const seat=t.model==='takenSorry',plan=t.parts.length===4;
 if(!seat){
  // Keep clock values whole. A nonzero minute or a morning trip on the Friday PM timetable cannot match.
  const hours='zero one two three four five six seven eight nine ten eleven twelve'.split(' ');
  x=x.replace(/\b(?:room|bus|train|platform|gate|route|flight) (?:no\.? |#)?\d+\b(?![:.]\d)/g,'')
     .replace(/([ap])\.m\./g,'$1m')
     .replace(/\b(one|two|three|four|five|six|seven|eight|nine|ten|eleven|twelve|\d+)(?:[:.](\d+(?:[:.]\d+)*))?(?:\s*([ap])\.?m\b)?\b/g,(_,h,m,period)=>{
      if((m&&m!=='00')||(plan&&period==='a'))return '0';
      const n=/^\d/.test(h)?Number(h):hours.indexOf(h);
      return String(n>12&&n<24&&m&&!period?n-12:n)
     })
     .replace(/\b(?:don't|do not) forget (?:that |to )?/g,'')
     .replace(/\b(?:not|rather than|instead of) (?:at )?\d+\b/g,'')
     .replace(/\b\d+[.,]? (?:oh,? )?(?:sorry|actually),? (?:make that |at )?(?=\d+\b)/g,'')
 }
 const flags=t.parts.map(([_,rx])=>rx.test(x));
 const negative=/\b(not|never|cannot|[a-z]+n't|dont|wont|cant|isnt|arent|doesnt|no longer|nobody|no one)\b/;
 const question=/\?/.test(x)&&!/,? (?:right|okay|ok)\s*\?$/.test(x);
 let comment='';
 if(seat){
  const rest=x.replace(/\b(?:not|isn'?t) (?:currently )?(?:free|available)\b/g,'');
  if(question||negative.test(rest)||/\b(free|available|empty|unoccupied|vacant)\b/.test(rest)){
   flags[1]=false;comment='请明确告诉对方座位已经有人，检查问句和否定词。'
  }
 }else{
  const actions=plan?[0,2]:[0],times=[...x.matchAll(/\b\d+\b/g)];
  const offset=/\b(?:half|quarter|past|quarter to|before|after|by|around|about) (?:at )?\d+\b|\b\d+[- ](?:ish|fifteen|twenty|thirty|forty|fifty|minutes?|hours?|days?)\b/;
  const unclear=question||negative.test(x)||offset.test(x)||/\bcancell?ed\b/.test(x)||(plan&&/\b(?:in the morning|morning bus)\b/.test(x));
  if(unclear||times.length>actions.length){
   for(const i of actions)flags[i+1]=false;
   comment='请用肯定句写清最终的整点时间，检查有没有多余或被否定的时间。'
  }else if(actions.every(i=>flags[i])){
   // Pair each action with its time, allowing either clause first and “At five we leave”.
   const events=actions.map(i=>({index:x.search(t.parts[i][1]),i})).concat(times).sort((a,b)=>a.index-b.index);
   for(const i of actions)flags[i+1]=false;
   for(let k=0;k+1<events.length;k+=2){
    const a=events[k],b=events[k+1],[act,time]=a.i==null?[b,a]:[a,b];
    if(act.i==null||time.i!=null)continue;
    const between=x.slice(a.index,b.index).replace(/^\d+\s*,/,'');
    if(!/[,.!?;]|\b(?:and|then|but|or|so|miss)\b/.test(between))flags[act.i+1]=t.parts[act.i+1][1].test(time[0])
   }
   if(plan&&flags.includes(false))comment='检查两个时刻分别跟着哪个动作。五点出发，七点到达。'
  }
 }
 if(!comment)comment=flags.includes(false)?'看看缺了哪一项，参考下面的句子再写一遍。':'关掉范文，试着把消息当面说给同伴听。';
 return {flags,right:flags.filter(Boolean).length,comment}
}
function download(blob,name){let el=document.createElement('a');el.href=URL.createObjectURL(blob);el.download=name;el.click();setTimeout(()=>URL.revokeObjectURL(el.href),6000)}
async function exportData(include){
 persist();
 const plain=items.map(t=>({id:t.id,day:t.d+1,title:t.title,step:days[t.d][t.n].label,plays:state.plays[t.id]||0,...ans(t),...(ans(t).done?{prompt:t.clip?tracks[t.clip]:t.task,answer:t.key,options:t.choices||t.options}:{}),reviewed:!!state.fix[t.id]}));
 let report={course:'English Studio W01',progress:Progress.clean(state),date:new Date().toISOString(),days:days.map((_,i)=>calc(i)),weekly:scoreWeek(),seconds:state.time,results:plain,recordings:recordings.map(({blob,signal,...other})=>other)};
 let b=new Blob([JSON.stringify(report,null,2)],{type:'application/json'});
 if(!include)return download(b,'English-Studio-W01.json');
 const entries=[['week-01.json',b],...recordings.map(o=>['voice/D'+(findItem(o.step).d+1)+'-'+o.step+'-'+o.id+'.wav',o.blob])];
 download(await packZip(entries),'English-Studio-W01.zip')
}
async function packZip(entries){
 const chunks=[],end=[],enc=new TextEncoder();let offset=0,len=0;
 const put=(...pairs)=>{let a=new Uint8Array(pairs.reduce((a,[n])=>a+n,0)),v=new DataView(a.buffer),i=0;for(let [n,z] of pairs){if(n===2)v.setUint16(i,z,true);else v.setUint32(i,z,true);i+=n}return a};
 for(let [name,file] of entries){
  const a=enc.encode(name),data=new Uint8Array(await file.arrayBuffer());let crc=-1;
  for(let byte of data){crc^=byte;for(let i=0;i<8;i++)crc=(crc>>>1)^((crc&1)?0xedb88320:0)}crc=~crc;
  const meta=[[2,20],[2,0],[2,0],[2,0],[2,33],[4,crc],[4,data.length],[4,data.length],[2,a.length],[2,0]];
  let local=put([4,0x04034b50],...meta),central=put([4,0x02014b50],[2,20],...meta,[2,0],[2,0],[2,0],[4,0],[4,offset]);
  chunks.push(local,a,data);end.push(central,a);len+=central.length+a.length;offset+=local.length+a.length+data.length
 }
 return new Blob([...chunks,...end,put([4,0x06054b50],[2,0],[2,0],[2,entries.length],[2,entries.length],[4,len],[4,offset],[2,0])],{type:'application/zip'})
}

function render(scroll=true,visit=true){
 stopAudio();viewToken++;let [dest,arg]=location.hash.slice(1).split('/');q=findItem(arg);
 page=dest==='study'&&q?'study':nav.some(a=>a[0]===dest)?dest:'week';
 if(page==='study'){dayIndex=q.d;if(visit){state.resume[q.d]=q.id;state.visits[q.d]=Date.now();persist()}}
 showHeader();
 $('#view').className=page==='study'?'lesson':'';
 $('#view').innerHTML=({week:home,study:currentCard,mistakes:mistakePage,voice:voicePage,summary:summaryPage})[page]();
 platform?.paint();if(scroll)window.scrollTo(0,0)
}
function simpleFeedback(){
 let t=q;if(!t)return;
 $('#exercise').innerHTML='<h2>'+t.title+'</h2>'+taskContent();
 document.querySelector('[data-act="next"]').disabled=!canAdvance()
}
function proceed(){
 if(q.type==='reflect'){
  const was=completed(q.d);remember(q,{done:true,feel:ans(q).feel||'',note:$('#note').value});
  const c=calc(q.d),left=all(q.d).filter(x=>!ans(x).done);let ok=!left.length;
  modal(ok?'第 '+(q.d+1)+' 天已完成':'今天的记录已保存',scoreStrip(c)+'<p>'+(ok?'你已经完成了全部任务。':'还有 '+left.length+' 项没有完成，稍后可以继续。')+' 本课累计 '+clockNow(q.d)+'。</p><p>'+recommend(c)+'</p>'+
  (ok?'':button('go:study/'+left[0].id,'继续未完成的任务','primary'))+' '+button('go:'+(q.d===6?'summary':'week'),q.d===6?'查看学习报告':'返回本周课表',ok?'primary':'soft'));return
 }
 if(!canAdvance())return;
 const row=all(q.d);navigate('study/'+row[row.indexOf(q)+1].id)
}
async function act(btn){
 let [key,id,v]=btn.dataset.act.split(':');
 if(key==='mic'&&capture){stopRecording();return}
 if(isBusy())return note('录音结束后再操作。');
 if(key==='settings')return platform?.settings();
 if(key==='audio'||key==='slow'||key==='sample'){
  if(q?.type==='record'&&id===q.other){const t=q;sound(id,btn,1,()=>{remember(t,{heardCall:true});simpleFeedback()});return}
  if(q?.type==='teach'&&q.lines.some(a=>a[0]===id)){
   const t=q;sound(id,btn,key==='slow'?.8:1,()=>{let samples=[...new Set([...(ans(t).samples||[]),id])];remember(t,{samples,done:samples.length===t.lines.length});simpleFeedback()});return
  }
  sound(id,btn,key==='slow'?.8:1);return
 }
 if(key==='question'){
  const t=q;
  sound(t.clip,btn,1,()=>{state.plays[t.id]=(state.plays[t.id]||0)+1;persist();if($('#counter'))$('#counter').textContent='已听 '+state.plays[t.id]+' 遍'});return
 }
 if(key==='pick'){
  if(ans(q).done)return;let p=[...(ans(q).pick||[])];p[+id]=+v;remember(q,{pick:p});
  for(let el of btn.parentNode.children){el.classList.toggle('chosen',el===btn);el.setAttribute('aria-pressed',String(el===btn))}return
 }
 if(key==='submitQuiz'){if(curAudio)return note('请等这遍音频播完。');checkQuiz();return}
 if(key==='go'){if($('#modal').open)closeSheet();navigate(id);return}
 if(key==='close'){closeSheet();return}
 if(key==='day')return openDay(+id);
 if(key==='preview'){state.preview=+id;persist();render(false);const el=$('.mini .round');sound(el.dataset.act.split(':')[1],el);return}
 if(key==='mic'){if(q.other&&!ans(q).heardCall)return note('先听完对方的话。');return beginRecording(q)}
 if(key==='hint'){remember(q,{show:true});return simpleFeedback()}
 if(key==='audioSkip'){remember(q,{manual:true,audioGap:true});proceed();return}
 if(key==='skip'){remember(q,{manual:true});return simpleFeedback()}
 if(key==='group'){let row=days[q.d][+id].items;navigate('study/'+(row.find(t=>!ans(t).done)||row[0]).id);return}
 if(key==='next')return proceed();
 if(key==='back'){let row=all(q.d);navigate(row[0]===q?'week':'study/'+row[row.indexOf(q)-1].id);return}
 if(key==='timer'){paused=!paused;btn.innerHTML=ic(paused?'play':'pause',14)+'<span id="timer">'+clockNow(q.d)+'</span> / 30:00';note(paused?'计时已暂停':'继续计时');return}
 if(key==='overview'){modal('第 '+(q.d+1)+' 天 · 任务目录',days[q.d].map(g=>'<h4>'+g.label+'　'+g.m+' 分钟</h4>'+g.items.map((t,i)=>button('go:study/'+t.id,(ans(t).done?'✓　':(i+1)+'　')+t.title+(ans(t).manual&&!ans(t).done?' · 待补练':''),'tocBtn')).join('')).join(''));return}
 if((key==='checkText'||key==='self')&&prerequisite(q))return note('请先完成周测对话。');
 if(key==='checkText'){
  let value=$('#writing').value.trim();if(!/[a-zA-Z]/.test(value))return note('先试写一句英语。');
  let checked=checkWords(q,value);if(ans(q).firstRight<q.parts.length)state.fix[q.id]=checked.right===q.parts.length;remember(q,{...checked,value,draft:value,firstRight:ans(q).firstRight??checked.right,original:ans(q).original||value,done:true});simpleFeedback();return
 }
 if(key==='feel'){remember(q,{feel:id});simpleFeedback();return}
 if(key==='self'){remember(q,{self:[...document.querySelectorAll('[data-self]')].map(el=>el.checked),done:true});simpleFeedback();return}
 if(key==='retry')return retry(findItem(id));
 if(key==='retryCheck')return retryCheck(findItem(id));
 if(key==='download'){let o=recordings.find(o=>o.id===+id);return download(o.blob,'Day'+(findItem(o.step).d+1)+'-'+o.id+'.wav')}
 if(key==='delete')return modal('删除这段录音？','<p>删除后无法恢复。如果这是本题唯一一段录音，课程会提示补录。</p>'+button('deleteOK:'+id,'确认删除','danger')+' '+button('close','保留','soft'));
 if(key==='deleteOK'){
   const obj=recordings.find(t=>t.id===+id),t=findItem(obj.step);await Archive.remove(obj.id);recordings=recordings.filter(r=>r.id!==obj.id);
   let latest=recordings.find(r=>r.step===t.id&&!r.quality);remember(t,{voice:latest?.id||null,done:!!latest,manual:!latest});closeSheet();render(false);return
 }
 if(key==='export')return modal('导出本周记录','<p>周报含作答、错题、笔记。录音原声可单独选择。文件只会下载到本机。</p>'+button('out','仅下载周报 · JSON','primary')+' '+(recordings.length?button('out:all','周报和录音 · ZIP','soft'):''));
 if(key==='out'){btn.disabled=true;try{await exportData(!!id);closeSheet()}finally{btn.disabled=false}return}
 if(key==='help')return modal('如何使用课程','<p>每天约 30 分钟。示范听完后自己说两遍，再做下一步。课内的任务目录可以自由跳转，离开练习时会保存当前题。</p><h4>听力和跟读</h4><p>盲听先提交第一遍，再补听核对。听前不要翻看周测题本。录音需允许本站使用麦克风。跟读后对照示范回听自评。</p><h4>本机保存</h4><p>学习进度优先保存在本机。进度和录音仅保存在当前浏览器。点右上角云朵备份进度。清理浏览器数据前，请另行导出周报和录音。</p><p>课程使用合成美音，包含两组主要示范与补充词音。部分示范的音色会有变化。</p>'+A('lesson1','试听音量','soft'))
}
document.addEventListener('click',e=>{
 const a=e.target.closest('a');if(a&&isBusy()){e.preventDefault();note('请先结束录音。');return}
 const b=e.target.closest('[data-act]');if(b&&!b.disabled)act(b).catch(err=>{console.error(err);note('这次操作没有完成。进度已保留，请重新操作。')})
});
document.addEventListener('input',e=>{
 if(e.target.id==='writing'){remember(q,{draft:e.target.value});if(ans(q).done&&e.target.value.trim()!==ans(q).value){remember(q,{done:false});$('[data-act="next"]').disabled=true;$('.result')?.remove()}}
 if(e.target.id==='note')remember(q,{note:e.target.value});
 if(e.target.matches('[data-self]')){remember(q,{self:[...document.querySelectorAll('[data-self]')].map(el=>el.checked),done:false});$('[data-act="next"]').disabled=true}
});
$('#modal').addEventListener('close',stopAudio);
window.addEventListener('hashchange',()=>{if(isBusy()){stopRecording();history.replaceState(null,'','#study/'+q.id);return}if($('#modal').open)closeSheet();render()});
window.addEventListener('pagehide',persist);
let lastInput=Date.now();
for(const name of ['pointerdown','keydown','input','focus'])window.addEventListener(name,()=>{lastInput=Date.now()});
setInterval(()=>{if(page==='study'&&!paused&&!document.hidden&&!$('#modal').open&&(isBusy()||Date.now()-lastInput<120000)){let s=++state.time[dayIndex];if($('#timer'))$('#timer').textContent=clock(s);if(s%5===0)persist();if(s===1800)note('已学习 30 分钟。可以先休息，回来继续。')}},1000);
async function readArchive(){
 const rows=await Archive.all();
 recordings=rows.filter(o=>Number.isSafeInteger(o?.id)&&findItem(o.step)?.type==='record'&&o.blob instanceof Blob&&o.blob.size>0).reverse();
 // Older takes can have valid audio but no duration or waveform metadata.
 for(const o of recordings){
  if(!Number.isFinite(o.duration))o.duration=Math.max(0,(o.blob.size-44)/32000);
  if(!Array.isArray(o.signal))o.signal=[];
 }
 for(const t of items.filter(t=>t.type==='record')){
  const good=recordings.find(o=>o.step===t.id&&!o.quality);
  const local=ans(t).takes?.[device]?.id;
  if(good&&local!==good.id)remember(t,{voice:good.id,done:true});
  else if(!good&&local)remember(t,{done:false,voice:null,manual:true});
 }
}
readArchive().catch(()=>note('本机录音库暂时不可用。')).finally(()=>{
 if(typeof createPlatform==='function')platform=createPlatform();
 const hrefItem=location.hash.match(/^#study\/(.+)$/)?.[1];
 // Reloading an old browser tab must not advance its cursor ahead of another device.
 render(true,!hrefItem||!platform?.hosted);platform?.start()
});
