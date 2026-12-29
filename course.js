'use strict';
const words={
 seat:['/sit/','座位','舌面向前抬高，嘴角轻轻展开。先保持音色，再收住 t。'],
 sit:['/sɪt/','坐下','舌头略放低，嘴角放松。保持一个短促的元音，再收住 t。'],
 ship:['/ʃɪp/','轮船','先发 sh，舌头放松，接 sit 里的元音。最后双唇合起来。'],
 sheep:['/ʃip/','绵羊','先发 sh，再把舌面向前抬高。和 seat 的元音相同。'],
 fit:['/fɪt/','合适','上齿轻触下唇，换成 sit 中的松元音。'],
 feet:['/fit/','双脚','上齿轻触下唇，舌面抬高，保持 seat 中的元音。']
};
const levels=['听出差别','自然应答','听清时间','读懂日程','换人再听','换个场景','周末验收'];
const titles=['分清 seat 和 sit','这个座位有人吗？','几点出发，几点到？','把行程告诉同伴','听懂临时改点','从车站到会议室','独立完成一次约定'];
const descs=['对比 /i/ 和 /ɪ/，录下第一份语音样本。','听懂两种问法，根据空座或有人做出回应。','先抓动作，再把出发和到达分别配上时间。','看懂英文日程，合上文字后用英语转达。','适应另一种声音，抓住改口后的有效信息。','听懂会议安排，主动核对时间和座位。','不看提示，听两条新通知，和朋友确认行程。'];
const pairs={seat:['seat','sit'],sit:['seat','sit'],ship:['ship','sheep'],sheep:['ship','sheep'],fit:['feet','fit'],feet:['feet','fit']};
const bare=id=>id.replace(/[BC]$/,'');
const T=(title,body,lines,tip)=>({type:'teach',title,body,lines,tip});
const Q=(title,clip,choices,key,why,text='')=>({type:'quiz',title,clip,choices,key,why,text});
const drills=ids=>ids.split(' ').map(clip=>{let word=bare(clip),pair=pairs[word];return {...Q('你听到的是哪个词？',clip,pair,pair.indexOf(word),words[word][2]),word}});
const L=(clip,title,options,key,zh,why,fields=['动作','时间'])=>({type:'listen',clip,title,options,key,zh,why,fields});
const actions=['出发','到达'],hours=['四点','五点','六点','七点','八点','九点','十点'];
const timeQ=(id,action,n,zh,why,nums=[4,5,6,7,8,9,10])=>L(id,'这条消息说了什么？',[actions,nums.map(i=>hours[i-4])],[action,nums.indexOf(n)],zh,why);
const R=(title,task,model,focus,other='',opts={})=>({type:'record',title,task,model,focus,other,...opts});
const echo=id=>R('单词跟读 · '+bare(id),'听示范，关掉播放后单独说一次。',id,words[bare(id)][2],'',{word:bare(id)});
const W=(task,answer,parts,model)=>({type:'write',title:'写一条英文消息',task,answer,parts,model});
const timePart=(v,eng)=>[v+' 点',new RegExp('\\b(?:'+eng+'|'+v+'(?::00)?)\\b','i')];
const leavePart=['出发',/\b(leav(e|es|ing)|depart(s|ing|ure)?|head(s|ing)? out|set(s|ting)? (off|out))\b/i];
const arrivePart=['到达',/\b(arriv(e|es|ing|al)|get(s|ting)? (in|there|to)|reach(es|ing)?|be there)\b/i];
const meetPart=['开会或见面',/\b(meet(s|ing)?|see you|(?:we|it|call|conference|session) (?:will )?(?:start|begin)s?)\b/i];
const seatPart=['座位或代词',/\b(seat|it|here|chair|spot|this one)\b/i];
const takenPart=['已经有人',/\b(taken|occupied|reserved|saved|(?:not|isn'?t) (?:currently )?(?:free|available)|(?:someone|somebody|a friend|my friend)(?:'s| is)? (?:already )?(?:sitting|seated|using)|(?:someone|somebody) (?:sits|has) (?:here|this seat|it))\b/i];
// A teaching card may recur on different days. Each occurrence owns its progress.
const S=(label,m,...cards)=>({label,m,items:cards.map(card=>({...card}))});
const day=(...groups)=>[...groups,S('学习复盘',3,{type:'reflect',title:'留下一条明天能用的提醒'})];
const seatLesson=T('同一个元音，两组新词','先听一遍，再跟读两遍。用手指轻点桌面，让每个词只占一拍。',[
 ['seat','座位 · /sit/'],['sit','坐下 · /sɪt/'],['sheepB','绵羊 · /ʃip/'],['shipB','轮船 · /ʃɪp/']
],'从 seat 到 sit，把舌头放松并稍微降低。两个词试着读得一样短，听听音色还分不分得开。');
const askLesson=T('先听问题在问什么','你旁边的椅子是空的。两位乘客都想坐下，为什么回答正好相反？',[
 ['sitHere','我能坐这儿吗？'],['go','当然，坐吧。'],['takenB','这个座位有人吗？'],['noGo','没有，请坐。']
],'Can I…? 问能否做一个动作。Is this seat taken? 问座位是不是已经有人。拿不准时说 Go ahead. 也很清楚。');
const timeLesson=T('离开和到达是两件事','听动作，再记数字。把自己想象成站在站台上的乘客。',[
 ['leave','离开，出发'],['arrive','到达'],['leaveSix','我们六点出发。'],['arriveEight','我们八点到。'],['trainEight','火车八点到站。']
],'get in 也能表示车到站。说时间时，at 往往很轻。先抓 leave 或 arrive，再把数字写到对应的一栏。');
const days=[
 day(
  S('起点留样',5,R('先录下今天的你','不看范文，试着用英语讲明天想去哪儿、几点出发。说出几个词也行，留 10–20 秒的样本。',null,'回听时只检查两件事，别人能否知道你要去哪儿、几点走？第 7 天可以跟这段录音对比。','',{free:true}),
   T('听听老师的示范','先不看下面的中文意思，听出哪两个词在做对比，再把它们慢慢说一遍。',[['lesson1','听，seat。现在听 sit。你听出区别了吗？'],['lesson2','seat 是一个位置，sit 是你做的动作。']],'先对比 seat 和 sit，再用同样的舌位变化练习 sheep 和 ship。')),
  S('元音听辨',7,seatLesson,...drills('sit seat sheepB shipB seatB sitB ship sheep'),echo('sit'),echo('seat')),
  S('短句精听',8,
    L('sitHere','这位乘客想问什么？',[['自己能不能坐','车几点开','别人要去哪儿'],['这里','窗边','门口']],[0,0],'我能坐在这儿吗？','Can I 后面接动作 sit，here 表示这里。',['意图','位置']),
    L('takenB','另一个人关心什么？',[['时间','座位','车票'],['价格','数量','是否有人占用']],[1,2],'这个座位有人吗？','听 seat 和 taken。taken 在这里表示已经有人占了。',['对象','想确认的事']),
    askLesson),
  S('开口练习',7,echo('shipB'),echo('sheepB'),R('问能否坐下','面前有把空椅子。先听一遍，再由你问能不能坐在这里。','sitHere','Can I 连起来读，sit 放在前面练过的 /ɪ/ 上，最后把 here 说清楚。'),R('换一种问法','换成询问这个座位是否有人。先自己说，再听示范。','takenB','突出 seat 和 taken。seat 的舌位比 sit 高。','',{hidden:true}))),
 day(
  S('回想昨天',5,...drills('shipB seatB sit sheepB'),Q('你想请别人坐，怎么说？',null,['It’s taken.','Go ahead.','At six.'],1,'Go ahead 在这个场景中是“请坐吧”。')),
  S('问法对照',7,askLesson,T('有人时，怎样礼貌拒绝？','背包放在座位上，朋友一会儿就回来。先听两种说法。',[['free','这个座位空着吗？'],['takenSorry','不好意思，已经有人了。'],['full','不好意思，有人坐这儿了。']],'free 这里指空着。保留 Sorry，后面补一句情况，对方就知道不能坐了。'),...drills('sitB seat shipB sheepB sit seatB')),
  S('听懂意图',8,Q('椅子空着，怎样接话最清楚？','taken',['Yes, it is.','No, go ahead.','At five.'],1,'对方想知道椅子有没有人。No 表示没人坐，加上 go ahead 邀请对方。'),Q('朋友马上回来，你会怎么回答？','sitHereB',['Sure, go ahead.','No, it’s free.','Sorry, it’s taken.'],2,'座位已经有人使用，直接说明 it’s taken。'),Q('根据回答，你可以坐吗？','full',['可以','另找座位','对方在问时间'],1,'someone’s sitting here 表明这里已经有人。'),Q('同一把空椅子，你会怎么答？','free',['Yes, go ahead.','No, it’s taken.'],0,'free 和 taken 的意思正好相反。')),
  S('交换角色',7,R('邀请他坐下','你身边有空位。听对方问你，再给出明确答复。','noGo','听清 taken。空着时可以说 No, go ahead.','takenB',{hidden:true}),R('礼貌拒绝','这一次朋友已经坐在这里了。','takenSorry','说清 taken 比单独说 no 更能减少误会。','sitHere',{hidden:true}),R('换你来提问','指着一把椅子，问自己能不能坐。','sitHereB','听两遍自己的 sit，注意不要多读成一拍。','',{hidden:true}),W('给朋友写一句话，告诉他这个座位已经有人了。','Sorry, this seat is taken.',[seatPart,takenPart],'takenSorry'))),
 day(
  S('提取旧句',5,...drills('seat sitB sheep shipB'),R('空座留给乘客','先听问题，回答对方可以坐下。','go','先答应，再说 go ahead。','sitHereB',{hidden:true})),
  S('动作与重音',7,T('动作在前，数字在后','先把听到的动作做出来，再用手指表示听见的数字。',[['lesson3','先听动作，再听时间。'],['when','我们几点出发？'],['askArrive','我们几点到？']],'What time 问的是几点。用手指向外表示出发，点一下桌面表示到达。'),timeLesson,Q('这个词表示哪一个方向？','leave',['到达','出发'],1,'leave 表示离开。'),Q('这人最想确认什么？','askArrive',['到达时刻','离开时刻','能否坐下'],0,'get in 在这里表示到达。')),
  S('盲听时刻',8,timeQ('busFive',0,5,'公交车五点出发。','leaves 是出发，five 是五。',[5,6,8]),timeQ('station',1,6,'公交车六点到。','arrives 表示到达。',[5,6,8]),timeQ('trainEight',1,8,'火车八点到。','gets in 读得很连贯。仔细听 eight。',[5,6,8]),timeQ('leaveSix',0,6,'我们六点出发。','把 leave 和 six 连起来记。',[5,6,8])),
  S('转达时间',7,R('问出发时间','向同伴询问我们几点出发。','when','重点听 time 和 leave，不必每个词都加重。'),R('告诉对方时间','听完问题，回复我们六点走。','leaveSix','六点用 at six。把 six 的词尾收清楚。','when',{hidden:true}),R('告诉对方到达时间','同伴又问几点到。告诉他八点到。','arriveEight','arrive 重音在后面。时间别漏掉 eight。','askArrive',{hidden:true}),W('给朋友留句话，提醒大家六点出发。','We leave at six.',[leavePart,timePart(6,'six')],'leaveSix'))),
 day(
  S('隔天回想',5,Q('先不看日程。对方想知道什么？','when',['何时到达','座位是否空着','何时出发'],2,'do we leave 里的 leave 指出发。'),R('合上昨天的范文','还记得昨天的六点出发吗？凭记忆转告同伴。','leaveSix','听清动作和钟点就够了。','',{hidden:true})),
  S('看懂日程',7,Q('你最迟要赶上几点的车？',null,['5:00','7:00','8:00'],0,'Leaves 写出发时间，arrives 写到达时间。','FRIDAY  ·  BUS 12\nLeaves Boston     5:00 PM\nArrives Salem     7:00 PM'),Q('抵达的城市是哪里？',null,['Boston','Salem'],1,'找到 arrives 后面的地名。','FRIDAY  ·  BUS 12\nLeaves Boston     5:00 PM\nArrives Salem     7:00 PM'),T('两件事放在同一句里','把 and 当作分界，先听出发，再听到达。',[['plan','我们五点出发，七点到。'],['lesson4','公交车两点出发，四点到。']],'如果两个时刻搞反了，先复述前半句，再从 and 接回后半句。'),...drills('sit seat fit feet')),
  S('听填两格',8,L('lesson4','换一班车，记两个时间。',[['两点','四点','六点'],['两点','四点','六点']],[0,1],'公交车两点走，四点到。','leaves at two 和 arrives at four 分别填入两栏。',['出发','到达']),timeQ('trainFour',0,4,'火车四点开。','上一条的四点是到达，这次是出发。',[4,5,7]),L('plan','说话人会怎么安排行程？',[['四点','五点','七点'],['五点','七点','八点']],[1,1],'五点出发，七点到。','get in 对应到达。试着在脑中画一支从五指向七的箭头。',['出发','到达'])),
  S('合上转达',7,R('转告同伴','不看日程，转告他周五那班车几点出发、几点到。','plan','回放时勾出 leave at five 和 get in at seven 两个信息。','',{free:true,hidden:true}),R('再追问一次','只记得出发时间，问同伴几点到。','askArrive','时间开头用 What time，结尾用 get in。','',{hidden:true}),W('把周五日程写给朋友。出发和到达的动作、两个时刻都要保留。','We leave at five and get in at seven.',[leavePart,timePart(5,'five'),arrivePart,timePart(7,'seven')],'plan'))),
 day(
  S('回顾行程',5,W('凭记忆重写昨天的行程。周五那班车几点走，几点到？','We leave at five and get in at seven.',[leavePart,timePart(5,'five'),arrivePart,timePart(7,'seven')],'plan'),Q('这条回复意味着什么？','takenSorry',['座位有人','可以坐','车要开了'],0,'听见 taken 就要另找座位。')),
  S('换人听辨',7,T('声音变了，意思没变','听听不同声音说出相同的词。先模仿一遍，再闭眼辨认。',[['seatB','座位'],['sitB','坐下'],['feetB','双脚'],['fitB','合适'],['lesson5','听改口，留意最后确认的时间。']],'保留前一个时刻，等听完 sorry 或 not 再决定。最后出现的数字有时恰恰是被否定的那个。'),...drills('seatB fitB sitB feet sheepB shipC sit seatC'),echo('fitB'),echo('feetB')),
  S('核对改动',8,timeQ('late',0,8,'我们六点走。抱歉，八点。','sorry 在这里表示改口，保留更正后的八点。',[5,6,8]),timeQ('change',0,7,'火车七点开，六点作废。','not six 排除了六点。别机械地选听到的最后一个数字。',[6,7,8]),timeQ('arriveTen',1,10,'我们十点到。','get in 指到达，ten 是十点。',[7,8,10]),Q('换了一个声音，这人想做什么？','sitHere',['邀请你坐','自己想坐下','问时间'],1,'Can I 指自己能否做这件事。')),
  S('追问确认',7,T('没听清，就只问那一处','听示范两次，第二次只跟读最后的问句。',[['lesson6','没听清时间就问，刚才说几点？'],['missing','能再说一遍吗？'],['right','八点，对吗？'],['confirm','知道了，八点见。']],'核对一个数字时，语调可以略微上扬。'),R('请对方重复','你没有听清时间，请对方再说一次。','missing','抓住 say 和 again，句尾不用着急。'),R('只确认最后的时间','对方临时改点。听完用一个短问题核对。','right','抓住改口后的时刻。可用 At… right?','late',{hidden:true}),W('根据改口后的安排，通知同事新的出发时间。','We leave at eight.',[leavePart,timePart(8,'eight')]))),
 day(
  S('换个场景',5,Q('对方希望你帮忙做什么？','save',['占个座','换车票','改时间'],0,'save me a seat 表示帮我留个座。'),Q('回答的意思是？','window',['可以坐窗边','窗户坏了','座位有人了'],0,'by the window 表示在窗户旁。'),...drills('shipB sheep seat sitB')),
  S('会议词块',7,T('换到会议室','听 meeting 和 starts 的开头。先说明发生了什么，再问具体时刻。',[['meeting','会议十点开始。'],['askMeet','会议几点开始？'],['weMeet','我们十点见。'],['call','十点见。']],'the meeting 是会议，we’re meeting 表示我们要见面。让同事听清最后的时间最重要。'),Q('更新后，你应该在哪个房间等？',null,['Room 3','Room 6','Room 9'],1,'看最新一条消息，房间换了，时间不变。','09:10    Room 3 at ten.\n09:15    New room! Room 6. Same time.'),R('问一句会议时间','用英语询问会议几点开始。','askMeet','把 what time 作为一组，问句里用 start。')),
  S('会议精听',8,L('sitThere','新来的同事问了什么？',[['来开会','自己能否坐','要你离开'],['门外','桌旁','窗边']],[1,2],'我能坐窗边吗？','Can I sit 是请求，by the window 是位置。',['意图','位置']),L('meetMove','会议安排发生了什么变化？',[['九点','十点','十一点'],['九点','十点','十一点']],[0,1],'九点见。其实，改到十点吧。','Actually, make that… 在这里表示临时更改。',['原时间','新时间']),L('office','应该在几点开会？',[['出发','会议开始','到达'],['七点','八点','九点']],[1,1],'会议八点开始，九点作废。','not nine 否定九点。',['事件','时间'])),
  S('即时回应',7,R('给同事让座','窗边空着，请他坐下。','go','用 Sure, go ahead. 就可以。','sitThere',{hidden:true}),R('传达新时间','听同事改口。用自己的话向团队复述最终见面时间。','weMeet','让听的人知道是大家几点见面。','meetMove',{hidden:true}),W('把最后的见面时间写给迟到的同伴。','We’re meeting at ten.',[meetPart,timePart(10,'ten')],'weMeet'))),
 [
  S('听辨验收',4,...drills('shipC seatC sitC sheep')),
  S('听力验收',8,timeQ('depart',0,9,'火车九点出发。','leaves 是出发，nine 是九点。'),timeQ('inFour',1,4,'我们的公交车四点到。','gets in 表示到达，four 是四点。')),
  S('独立对话',8,T('准备接电话','听一段操作提示。朋友正在约你出门，你今天有空。先独立接话，再听他怎么说。',[['lesson7','听一遍，想一想，用你自己的话回答。']],'两次开口都录好以后再看参考答法。可以要求重复，按你实际说出的内容做自评。'),R('朋友打来电话','听对方的邀请。告诉他你的决定。缺少安排时，主动问清楚。','attend','能否听出你答应或婉拒？你有没有主动追问尚未说出的信息？','come',{exam:true,free:true}),R('他又补充了一句','根据对方最后的说法，再确认一次安排。','agreed','你最后确认的动作和时刻，要与朋友修正后的安排一致。','revise',{exam:true,free:true})),
  S('确认短信',5,W('根据刚才的对话，写一条英文确认短信。别忘了写清行动和最终时刻。','Okay, we leave at seven.',[leavePart,timePart(7,'seven')],'agreed')),
  S('周末回看',5,{type:'review',title:'回听你的两次回应'}, {type:'reflect',title:'一周之后，你觉得怎么样？'})
 ]
];
days.forEach((groups,d)=>groups.forEach((g,n)=>g.items.forEach((x,i)=>{x.id=[d,n,i].join('-');x.d=d;x.n=n;x.i=i;})));
const items=days.flatMap(gs=>gs.flatMap(g=>g.items));
const findItem=id=>items.find(x=>x.id===id);
