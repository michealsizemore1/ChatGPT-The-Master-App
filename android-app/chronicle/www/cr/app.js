/* Chronicle · Bible in a Year (Dec 2026). The One Year Chronological plan, the World English Bible (public domain)
 * read aloud by the phone's voice (AudioService, keeps going with the screen off), an original recap for each day,
 * reflections, progress and a daily reminder. Data: localStorage chronicle_v1 (stays on the phone). */
(function(){
'use strict';
var KEY='chronicle_v1',B=CR.BOOKS,N=365;try{history.scrollRestoration='manual';}catch(e){}
// ── small helpers ──
function $(id){return document.getElementById(id);}
function esc(s){return String(s==null?'':s).replace(/[&<>"]/g,function(c){return {'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c];});}
function each(sel,fn,root){[].forEach.call((root||document).querySelectorAll(sel),fn);}
function dkey(d){d=d||new Date();return d.getFullYear()+'-'+('0'+(d.getMonth()+1)).slice(-2)+'-'+('0'+d.getDate()).slice(-2);}
function pd(k){var p=String(k).split('-');return new Date(+p[0],+p[1]-1,+p[2]);}
function addDays(k,n){var d=pd(k);d.setDate(d.getDate()+n);return dkey(d);}
function diff(a,b){return Math.round((pd(b)-pd(a))/864e5);}
function fmt(k,o){var d=pd(k);o=o||{weekday:'short',month:'short',day:'numeric'};if(!o.year&&d.getFullYear()!==new Date().getFullYear()){o=Object.assign({},o,{year:'numeric'});}return d.toLocaleDateString(undefined,o);}   // dates outside this year show the year (Dec 7 2026 vs Dec 7 2027)
function toast(t){var e=document.createElement('div');e.className='toast';e.textContent=t;document.body.appendChild(e);setTimeout(function(){e.remove();},2700);}
function sheet(h){$('sheet').innerHTML=h;$('sheetW').classList.add('on');}
function closeSheet(){$('sheetW').classList.remove('on');}
$('sheetW').onclick=function(e){if(e.target===this)closeSheet();};

// ── saved data ──
function blank(){return {v:1,done:{},pos:{},listened:{},journal:{},marks:{},listenSec:0,best:0,
  settings:{start:'2027-01-01',rate:1,voice:'@michael',gap:100,theme:'dark',fs:19,follow:true,autoDone:true,recapFirst:false,reflect:false,remind:{on:false,h:6,m:0}}};}
function load(){try{var d=JSON.parse(localStorage.getItem(KEY));if(d&&d.v){var b=blank();for(var k in b)if(d[k]==null)d[k]=b[k];for(var s in b.settings)if(d.settings[s]==null)d.settings[s]=b.settings[s];return d;}}catch(e){}return blank();}
var db=load();
/* ── Finishing the year, then a fresh start (owner, Dec 6 2026) ──
 * S.from    = the first plan day of a run joined mid-year (days before it don't count as "behind" and aren't listed)
 * S.restart = the date of a fresh Day 1; on that date the finished run is archived in db.past and progress resets.
 * The owner reads Days 341–365 Dec 7–31 2026 (same days as the Life tab's study by date), then Day 1 on Jan 1 2027. */
(function(){var S0=db.settings,t=dkey();
 // Dec 7 2026: the owner found the pause between verses too long; the old default (250 ms, plus the engine's start-up
 // delay, now gone) becomes Short (100 ms).
 if(!db.mig2){db.mig2=1;if(db.settings&&(db.settings.gap===250||db.settings.gap===80))db.settings.gap=100;}
 // Dec 12 2026: Michael's recorded narration becomes the voice (owner's choice); a voice picked by hand stays.
 if(!db.mig3){db.mig3=1;if(db.settings&&!db.settings.voice)db.settings.voice='@michael';}
 if(!db.mig1){db.mig1=1;
  if(S0.start==='2027-01-01'&&t>='2026-12-06'&&t<'2027-01-01'&&!Object.keys(db.done).length){S0.start='2026-01-01';S0.from=341;S0.restart='2027-01-01';db.pos={};db.listened={};}}
 if(S0.restart&&t>=S0.restart){
  db.past=db.past||[];db.past.push({start:S0.start,from:S0.from||1,done:db.done,journal:db.journal,listenSec:db.listenSec,ended:t});
  db.pastDates=(db.pastDates||[]).concat(Object.keys(db.done).map(function(k){return db.done[k];}));
  db.done={};db.pos={};db.listened={};db.journal={};S0.start=S0.restart;delete S0.restart;delete S0.from;db.newYear=1;}
 try{localStorage.setItem(KEY,JSON.stringify(db));}catch(e){}})();
function save(){try{localStorage.setItem(KEY,JSON.stringify(db));}catch(e){}share();}
var S=db.settings;

// ── plan ──
function plannedDay(k){return diff(S.start,k||dkey())+1;}          // may be < 1 (before the start) or > 365
function clampDay(n){return Math.max(1,Math.min(N,n));}
function dateOf(n){return addDays(S.start,n-1);}
function R(n){return CR.d[n]||['Day '+n,'','','',''];}
function segs(n){return CR.PLAN[n-1]||[];}
function chLen(b,c){return CR.T[b]?CR.T[b][c-1].length:999;}
function segLabel(s){var b=B[s[0]],c1=s[1],v1=s[2],c2=s[3],v2=s[4],full1=v1===1,full2=CR.T[s[0]]?v2>=CR.T[s[0]][c2-1].length:false;
 var bk=b==='Psalms'&&c1===c2?'Psalm':b;
 if(full1&&full2)return bk+' '+(c1===c2?c1:c1+'–'+c2);
 if(c1===c2)return bk+' '+c1+':'+v1+(v2!==v1?'–'+v2:'');
 return bk+' '+c1+':'+v1+'–'+c2+':'+v2;}
function shortRefs(n){var order=[],m={};segs(n).forEach(function(s){var k=s[0];if(!m[k]){m[k]=[s[1],s[3]];order.push(k);}else{m[k][0]=Math.min(m[k][0],s[1]);m[k][1]=Math.max(m[k][1],s[3]);}});
 return order.map(function(k){var a=m[k][0],b=m[k][1],nm=B[k]==='Psalms'&&a===b?'Psalm':B[k];return nm+' '+(a===b?a:a+'–'+b);}).join(' · ');}
function minutes(n){return Math.max(5,Math.round(CR.PV[n-1]*8.6/60/(S.rate||1)));}
var firstDayOfBook={};CR.PLAN.forEach(function(d,i){d.forEach(function(s){if(firstDayOfBook[s[0]]==null)firstDayOfBook[s[0]]=i+1;});});
function newBooks(n){var out=[];segs(n).forEach(function(s){if(firstDayOfBook[s[0]]===n&&out.indexOf(s[0])<0)out.push(s[0]);});return out;}
function doneCount(){return Object.keys(db.done).length;}
function firstDay(){return S.from||1;}
function firstUnread(){for(var i=firstDay();i<=N;i++)if(!db.done[i])return i;return 0;}
function behind(){var p=clampDay(plannedDay()),c=0;if(plannedDay()<firstDay())return 0;for(var i=firstDay();i<p;i++)if(!db.done[i])c++;return c;}
function streak(){var dates={};(db.pastDates||[]).forEach(function(d){dates[d]=1;});for(var k in db.done)dates[db.done[k]]=1;var n=0,d=dkey();if(!dates[d])d=addDays(d,-1);while(dates[d]){n++;d=addDays(d,-1);}return n;}
function versesRead(){var per={};for(var k in db.done){(CR.PB[k-1]||[]).forEach(function(p){per[p[0]]=(per[p[0]]||0)+p[1];});}return per;}
function pctBible(){var per=versesRead(),t=0;for(var k in per)t+=Math.min(per[k],CR.BV[k]);return t/CR.BV.reduce(function(a,b){return a+b;},0);}

// ── share with the phone: reminder text for the next 2 weeks, and progress for BeyondStride's Life tab ──
function share(){var A=window.AndroidApp;if(!A)return;try{
  var labels={},done={},t=dkey();for(var i=0;i<14;i++){var k=addDays(t,i),n=S.restart&&k>=S.restart?diff(S.restart,k)+1:plannedDay(k);if(n>=firstDay()&&n<=N||(S.restart&&k>=S.restart&&n>=1))labels[k]='Day '+n+' · '+R(n)[0]+' · '+shortRefs(n);}
  var recent={};for(var d in db.done){var dt=db.done[d];if(diff(dt,t)<=60)recent[dt]=+d;done[dt]=1;}
  if(A.reminderInfo)A.reminderInfo(JSON.stringify({labels:labels,done:done}));
  if(A.setProgress)A.setProgress(JSON.stringify({day:plannedDay(),start:S.start,done:recent,total:doneCount()}));
}catch(e){}}

// ── theme ──
function applyTheme(){document.body.classList.toggle('sepia',S.theme==='sepia');document.body.classList.toggle('light',S.theme==='light');document.documentElement.style.setProperty('--fs',S.fs+'px');}
applyTheme();

// ── text of a verse ──
function plain(t){return String(t||'').replace(/^\|/,'').replace(/[¶§]/g,' ').replace(/\s*\n\s*/g,' ').replace(/\s+/g,' ').trim();}
function chapterName(b,c){return (B[b]==='Psalms'?'Psalm':B[b])+' '+c;}

/* ═════════ AUDIO: native AudioService (screen off OK) or the browser's speechSynthesis as a stand-in ═════════ */
var CRA=window.CRA={cur:null,st:{active:false},
 build:function(kind,n,b,c){var items=[],self=this;
  if(kind==='recap'){var r=R(n);[['r:0','Day '+n+'. '+r[0]+'.'],['r:1',r[1]],['r:2',r[2]],['r:3','Where God shows up. '+r[3]],['r:4','Something to think about. '+r[4]]].forEach(function(x){if(x[1])items.push(x);});return items;}
  var list=kind==='chapter'?[[b,c,1,c,CR.T[b][c-1].length]]:segs(n),last='';
  list.forEach(function(s){for(var ch=s[1];ch<=s[3];ch++){var vs=CR.T[s[0]][ch-1],a=ch===s[1]?s[2]:1,z=ch===s[3]?s[4]:vs.length,key=s[0]+':'+ch;
   if(key!==last){var head=chapterName(s[0],ch)+(a>1?', from verse '+a:'')+'.',ps=a===1&&CR.H[s[0]]&&CR.H[s[0]][ch];if(ps)head+=' '+ps;items.push([s[0]+':'+ch+':0',head]);last=key;}
   for(var v=a;v<=Math.min(z,vs.length);v++){var t=plain(vs[v-1]);if(t)items.push([s[0]+':'+ch+':'+v,t]);}}});
  return items;},
 play:function(kind,n,startId,b,c){var self=this;loadFor(kind==='chapter'?[[b]]:segs(n)).then(function(){
   var items=self.build(kind,n,b,c),start=0;
   if(startId){for(var i=0;i<items.length;i++)if(items[i][0]===startId){start=i;break;}}
   else if(kind==='day'&&db.pos[n]&&db.pos[n]<items.length-1&&!db.listened[n])start=db.pos[n];
   var title=kind==='chapter'?chapterName(b,c):kind==='recap'?'Recap · Day '+n:'Day '+n+' · '+R(n)[0];
   self.cur={kind:kind,day:n,b:b,c:c,ids:items.map(function(x){return x[0];}),title:title};
   self.st={active:true,playing:true,idx:start,n:items.length,id:items[start]&&items[start][0]};
   var msg={items:items,start:start,title:title,sub:kind==='day'?shortRefs(n):'',rate:S.rate,voice:S.voice==='@michael'?'':S.voice,gap:S.gap};
   var rv=CRV.forPlay(kind,n,items);if(rv){msg.file=rv.file;msg.times=rv.times;}
   self.t0=Date.now();
   if(window.AndroidApp&&AndroidApp.audioPlay)AndroidApp.audioPlay(JSON.stringify(msg));else web.play(msg);
   player();});},
 cmd:function(a){if(window.AndroidApp&&AndroidApp.audioCmd)AndroidApp.audioCmd(a);else web.cmd(a);},
 set:function(o){if(window.AndroidApp&&AndroidApp.audioPlay)AndroidApp.audioPlay(JSON.stringify(o));else web.set(o);},
 seek:function(i){this.set({seek:i});},
 on:function(o){var was=this.st;this.st=o;var c=this.cur;
  if(this.t0&&was.playing){db.listenSec+=Math.min(120,(Date.now()-this.t0)/1000);}this.t0=o.playing?Date.now():0;
  if(c&&c.kind==='day'&&o.idx!=null){var n=c.day;if((db.pos[n]||0)<o.idx){db.pos[n]=o.idx;}
   if(o.ev==='done'){db.pos[n]=c.ids.length;db.listened[n]=1;save();finishedListening(n);}
   else if(o.ev==='pos'&&o.idx%8===0)save();}
  if(o.ev==='stopped'||o.ev==='done'){this.st={active:false};save();}
  if(o.ev==='error'&&o.msg)toast(o.msg);
  if(o.ev==='interrupted')toast('Paused for another sound');
  if(o.ev==='sleep')toast('🌙 Sleep timer: paused');
  mark(o.id);player();},
 resume:function(){if(window.AndroidApp&&AndroidApp.audioState){try{var s=JSON.parse(AndroidApp.audioState());if(!s.active){if(this.st.active){this.st={active:false};player();}}else{this.on(s);}}catch(e){}}}
};
/* 🎙️ Michael's recorded narration (Dec 12 2026): every plan day's reading (d###) and recap (r###) was recorded ahead of time
 * (scripts/chronicle_voice, releases chronicle-voice-1-*). The phone keeps the next few days (VoiceFiles.java) and plays
 * them with MediaPlayer; a recording is used only when its line ids match CRA.build exactly, otherwise the phone's voice reads. */
var CRV=window.CRV={
 name:function(kind,n){return (kind==='day'?'d':'r')+('00'+n).slice(-3);},
 ok:function(){return S.voice==='@michael'&&window.AndroidApp&&AndroidApp.voiceHas;},
 days:function(){var p=plannedDay(),f=firstUnread(),n=p<firstDay()?firstDay():(f&&f<clampDay(p)?f:clampDay(p)),out=[];
  for(var i=0;i<4;i++){var d=n+i;if(d>N){if(!S.restart)break;d-=N;}out.push(d);}
  if(CRA.cur&&CRA.cur.day&&out.indexOf(CRA.cur.day)<0)out.push(CRA.cur.day);return out;},
 want:function(){if(!this.ok())return;var self=this,names=[];this.days().forEach(function(d){names.push(self.name('day',d),self.name('recap',d));});
  try{AndroidApp.voicePrune(names.join(','));AndroidApp.voiceFetch(names.join(','));}catch(e){}},
 forPlay:function(kind,n,items){if(!this.ok()||(kind!=='day'&&kind!=='recap'))return null;var nm=this.name(kind,n),j=null;
  try{j=JSON.parse(AndroidApp.voiceHas(nm)||'null');}catch(e){}
  if(!j){try{AndroidApp.voiceFetch(nm);}catch(e){}toast('Michael\'s recording is still downloading: the phone\'s voice is reading for now');return null;}
  if(!j.ids||j.ids.join('|')!==items.map(function(x){return x[0];}).join('|'))return null;
  return {file:AndroidApp.voicePath(nm),times:j.times};},
 on:function(o){if(tab==='settings')return;}
};
function voiceLabel(){return S.voice==='@michael'?'Michael (recorded narrator)':S.voice?S.voice:'Phone default';}
// Browser stand-in (for trying the app on a computer): the same events, made with speechSynthesis.
var web={items:[],i:0,on:false,gen:0,
 play:function(m){this.items=m.items;this.i=m.start||0;this.title=m.title;this.on=true;this.rate=m.rate||1;this.speak();},
 speak:function(){var self=this,g=++this.gen;try{speechSynthesis.cancel();}catch(e){}if(this.i>=this.items.length){this.emit('done');this.on=false;this.emit('stopped');return;}
  this.emit('pos');var u;try{u=new SpeechSynthesisUtterance(this.items[this.i][1]);u.rate=this.rate;u.lang='en-US';}catch(e){return;}
  var fin=function(){if(g!==self.gen||!self.on)return;self.i++;setTimeout(function(){if(g===self.gen&&self.on)self.speak();},S.gap);};
  u.onend=fin;u.onerror=fin;try{speechSynthesis.speak(u);}catch(e){}},
 cmd:function(a){if(a==='toggle')a=this.on?'pause':'resume';
  if(a==='pause'){this.on=false;this.gen++;try{speechSynthesis.cancel();}catch(e){}this.emit('state');}
  else if(a==='resume'){this.on=true;this.speak();}
  else if(a==='next'){this.i++;if(this.on)this.speak();else this.emit('pos');}
  else if(a==='prev'){this.i=Math.max(0,this.i-1);if(this.on)this.speak();else this.emit('pos');}
  else if(a==='stop'){this.on=false;this.gen++;try{speechSynthesis.cancel();}catch(e){}this.emit('stopped');}},
 set:function(o){if(o.seek!=null){this.i=o.seek;if(this.on)this.speak();else this.emit('pos');}if(o.rate){this.rate=o.rate;if(this.on)this.speak();}if(o.sleep!=null){clearTimeout(this.sl);if(o.sleep>0){var self=this;this.sl=setTimeout(function(){self.cmd('pause');self.emit('sleep');},o.sleep*60000);}}},
 emit:function(ev){var it=this.items[this.i];CRA.on({ev:ev,active:ev!=='stopped',playing:this.on,idx:this.i,n:this.items.length,id:it?it[0]:'',title:this.title});}
};
function refOf(id){if(!id)return '';var p=id.split(':');if(p[0]==='r')return 'Recap';if(p[2]==='0')return chapterName(+p[0],+p[1]);return chapterName(+p[0],+p[1])+':'+p[2];}
function player(){var st=CRA.st,c=CRA.cur,el=$('player');
 if(!st.active||!c){el.classList.remove('on');syncHero();return;}
 el.classList.add('on');$('plT').textContent=c.title;
 $('plS').textContent=refOf(st.id)+(st.n?' · '+(st.idx+1)+' of '+st.n:'')+(st.playing?'':' · paused');
 $('plBar').style.width=(st.n?Math.round((st.idx+1)/st.n*100):0)+'%';
 $('plPP').textContent=st.playing?'⏸':'▶';$('plRate').textContent=(+S.rate===1?'1.0':String(+S.rate))+'×';
 $('plRead').style.display=c.kind==='recap'?'none':'';syncHero();}
$('plPP').onclick=function(){CRA.cmd('toggle');};$('plPrev').onclick=function(){CRA.cmd('prev');};$('plNext').onclick=function(){CRA.cmd('next');};
$('plX').onclick=function(){CRA.cmd('stop');CRA.st={active:false};player();};
$('plRate').onclick=function(){var r=[0.8,0.9,1,1.1,1.25,1.5],i=r.indexOf(+S.rate);S.rate=r[(i+1)%r.length];save();CRA.set({rate:S.rate});player();};
$('plSleep').onclick=function(){sheet('<h3>🌙 Sleep timer</h3><div class="sm mut" style="margin-bottom:12px">Pause the reading after a while: handy at bedtime.</div><div class="chips">'+[[0,'Off'],[10,'10 min'],[15,'15 min'],[20,'20 min'],[30,'30 min'],[45,'45 min'],[60,'1 hour']].map(function(o){return '<span class="chip" data-sl="'+o[0]+'">'+o[1]+'</span>';}).join('')+'</div>');
 each('[data-sl]',function(c){c.onclick=function(){var m=+c.dataset.sl;CRA.set({sleep:m});closeSheet();toast(m?'🌙 Pausing in '+m+' minutes':'Sleep timer off');};});};
$('plRead').onclick=function(){var c=CRA.cur;if(!c)return;if(c.kind==='chapter')openChapter(c.b,c.c);else openReader(c.day,CRA.st.id);};
function mark(id){var pg=$('pgB');if(!$('pg').classList.contains('on'))return;each('.v.now',function(e){e.classList.remove('now');},pg);if(!id)return;
 var el=pg.querySelector('.v[data-id="'+id+'"]');if(!el){var p=id.split(':');if(p[2]==='0')el=pg.querySelector('.v[data-id="'+p[0]+':'+p[1]+':1"]');else return;}
 if(el&&id.split(':')[2]!=='0'){el.classList.add('now');el.classList.add('heard');}
 if(el&&S.follow&&CRA.st.playing){var r=el.getBoundingClientRect(),h=pg.clientHeight;if(r.top<90||r.bottom>h-170)el.scrollIntoView({block:'center',behavior:'smooth'});}}
function finishedListening(n){if(S.autoDone&&!db.done[n]){complete(n,true);}else toast('✓ Finished listening to Day '+n);if(tab==='today')render();}
function loadFor(list){var bs=[];list.forEach(function(s){if(bs.indexOf(s[0])<0)bs.push(s[0]);});return Promise.all(bs.map(function(b){return CR.load(b);}));}
function syncHero(){var b=$('heroPlay');if(!b)return;var c=CRA.cur,on=CRA.st.active&&CRA.st.playing&&c&&c.kind==='day'&&c.day===view;b.textContent=on?'⏸':'▶';var bar=$('heroBar');if(bar)bar.style.width=heardPct(view)+'%';}
function heardPct(n){if(db.done[n]||db.listened[n])return 100;var p=db.pos[n]||0,t=CR.PV[n-1]+segs(n).length;return Math.min(99,Math.round(p/t*100));}

/* ═════════ NAV ═════════ */
var tab='today',view=null;   // view = the plan day shown on Today (null = today's)
function go(t){tab=t;each('#nav button',function(b){b.classList.toggle('on',b.dataset.t===t);});window.scrollTo(0,0);render();}
each('#nav button',function(b){b.onclick=function(){if(b.dataset.t==='today')view=null;go(b.dataset.t);};});
function render(){({today:renderToday,plan:renderPlan,bible:renderBible,journal:renderJournal,progress:renderProgress})[tab]();player();}
$('btnSet').onclick=function(){settings();};
window.handleAndroidBack=function(){if($('sheetW').classList.contains('on')){closeSheet();return true;}if($('pg').classList.contains('on')){closePage();return true;}if(tab!=='today'||view!=null){view=null;go('today');return true;}return false;};

/* ═════════ TODAY ═════════ */
function renderToday(){var p=plannedDay(),h='';CRV.want();
 if(view==null&&p<firstDay())return renderBefore(p);
 var n=view!=null?view:clampDay(p);view=view;var r=R(n),isToday=n===clampDay(p)&&p>=1&&p<=N,done=db.done[n];
 if(view!=null&&!isToday)h+='<div class="row" style="margin-bottom:10px"><button class="chip" id="tdBack">‹ Back to today</button><span class="sm mut">'+(p<1?'Preview':'')+'</span></div>';
 if(db.newYear&&isToday){h+='<div class="banner ok"><div class="grow"><b>🎉 Happy New Year! Day 1 of your fresh year.</b><div class="sm mut">Last year\'s days are saved; your streak and highlights carried over.</div></div></div>';delete db.newYear;save();}
 else if(S.restart&&isToday&&n>=firstDay())h+='<div class="banner ok"><div class="grow"><b>Finishing the year: Day '+n+' of 365</b><div class="sm mut">'+(N-n+1)+' day'+(N-n?'s':'')+' left · fresh start at Day 1 on '+fmt(S.restart,{month:'long',day:'numeric',year:'numeric'})+'</div></div></div>';
 var be=behind();if(isToday&&be>0)h+='<div class="banner"><div class="grow"><b>You\'re '+be+' day'+(be>1?'s':'')+' behind.</b><div class="sm mut">That\'s okay: pick up where you left off.</div></div><button class="btn sm" id="tdCatch">Catch up</button></div>';
 if(p>N&&isToday)h+='<div class="banner ok"><div class="grow"><b>🏆 Your year is complete!</b><div class="sm mut">'+doneCount()+' of 365 days read.</div></div></div>';
 h+='<div class="hero"><div class="kick">Day '+n+' of 365 · '+fmt(dateOf(n))+(done?' · ✓ Done':'')+'</div><div class="ttl">'+esc(r[0])+'</div><div class="refs">'+esc(shortRefs(n))+'</div>'+
  '<div class="row"><button class="play" id="heroPlay" aria-label="Listen">▶</button><div class="grow"><div style="font:800 15px system-ui">Listen</div><div class="sm" style="color:#d8d2c2">about '+minutes(n)+' min · World English Bible</div></div><button class="btn sec sm" id="heroRead">📖 Read</button></div>'+
  '<div class="bar"><i id="heroBar" style="width:'+heardPct(n)+'%"></i></div></div>';
 newBooks(n).forEach(function(b){h+='<div class="card newbook"><div class="ic">📘</div><div><h3 style="margin-bottom:4px">New book · '+esc(CR.DIV[CR.BDIV[b]])+'</h3><div class="serif" style="font:800 19px var(--serif)">'+esc(B[b])+'</div><div class="sm" style="margin-top:4px;line-height:1.5">'+esc(CR.BSUM[b])+'</div></div></div>';});
 if(r[1])h+='<div class="card"><h3>🧭 Where we are</h3><div class="where">'+esc(r[1])+'</div></div>';
 var showRecap=done||db.listened[n]||heardPct(n)>=80||S.recapFirst||openRecap[n];
 h+='<div class="card" id="recapCard"><h3>🎙 The recap<small><button class="chip" id="rcListen">🔊 Listen</button></small></h3>'+(showRecap?'<div class="recap">'+esc(r[2])+'</div>':'<div class="sm mut" style="margin-bottom:10px">Read or listen to today\'s passages first, then come back for the recap.</div><button class="btn ghost sm" id="rcShow">Show the recap now</button>')+'</div>';
 if(showRecap&&r[3])h+='<div class="card godcard"><h3 style="color:var(--gold)">✨ Where God shows up</h3><div class="t">'+esc(r[3])+'</div></div>';
 var j=db.journal[n]||{},study=!!(window.AndroidApp&&AndroidApp.openStudy);
 // Dec 6 2026 (owner): Chronicle is the "listen" part of the morning; reflecting and praying happen in the Bible study in
 // BeyondStride's Life tab. So the reflection box is off by default (Settings → Show the reflection box); the question stays
 // as something to carry into the study.
 if(!S.reflect&&!j.a){if(showRecap&&r[4])h+='<div class="card"><h3>💭 Carry into your study</h3><div class="qbox" style="margin-bottom:0">'+esc(r[4])+'</div></div>';}
 else h+='<div class="card"><h3>✍️ Reflect</h3><div class="qbox">'+esc(r[4])+'</div><textarea id="jt" placeholder="Write a thought, a prayer, or what stood out to you…">'+esc(j.a||'')+'</textarea><div class="sm mut" id="jtS" style="margin-top:6px">'+(j.t?'Saved '+new Date(j.t).toLocaleDateString():'Saved on this phone only')+'</div></div>';
 if(study&&isToday&&done)h+='<button class="btn full" id="tdStudy" style="margin-bottom:10px;font-size:16px;padding:15px">Continue to my Bible study ›</button><div class="sm mut" style="text-align:center;margin:-2px 0 12px">Opens today\'s study in BeyondStride: the Read step is already done.</div>';
 h+='<button class="done-btn'+(done?' on':'')+'" id="tdDone">'+(done?'✓ Day '+n+' complete · '+fmt(done,{month:'short',day:'numeric'}):'Mark Day '+n+' complete')+'</button>';
 h+='<div class="row" style="margin-top:14px"><button class="btn sec sm grow" id="tdPrev"'+(n<=1?' disabled':'')+'>‹ Day '+(n-1)+'</button><a class="small-link sm" id="tdNlt" href="#">Read in NLT ↗</a><button class="btn sec sm grow" id="tdNext"'+(n>=N?' disabled':'')+'>Day '+(n+1)+' ›</button></div>';
 $('main').innerHTML=h;
 if($('tdBack'))$('tdBack').onclick=function(){view=null;render();};
 if($('tdCatch'))$('tdCatch').onclick=catchUp;
 $('heroPlay').onclick=function(){var c=CRA.cur;if(CRA.st.active&&c&&c.kind==='day'&&c.day===n){CRA.cmd('toggle');return;}CRA.play('day',n);};
 $('heroRead').onclick=function(){openReader(n);};
 $('rcListen').onclick=function(){openRecap[n]=1;CRA.play('recap',n);if(!showRecap)render();};
 if($('rcShow'))$('rcShow').onclick=function(){openRecap[n]=1;render();setTimeout(function(){$('recapCard').scrollIntoView({block:'start',behavior:'smooth'});},50);};
 if($('tdStudy'))$('tdStudy').onclick=function(){try{AndroidApp.openStudy();}catch(e){toast('Open BeyondStride → Life → Bible');}};
 var tm;if($('jt'))$('jt').oninput=function(){var v=this.value;clearTimeout(tm);tm=setTimeout(function(){if(v.trim())db.journal[n]={a:v,t:Date.now()};else delete db.journal[n];save();$('jtS').textContent='Saved ✓';},500);};
 $('tdDone').onclick=function(){if(db.done[n]){delete db.done[n];save();render();toast('Day '+n+' marked not done');}else complete(n);};
 $('tdPrev').onclick=function(){view=n-1;render();window.scrollTo(0,0);};$('tdNext').onclick=function(){view=n+1;render();window.scrollTo(0,0);};
 $('tdNlt').onclick=function(e){e.preventDefault();var q=segs(n).map(segLabel).join('; ').replace(/–/g,'-').replace(/Psalm /g,'Psalms ');var u='https://www.biblegateway.com/passage/?search='+encodeURIComponent(q)+'&version=NLT';if(window.AndroidApp)location.href=u;else window.open(u,'_blank');};
 $('hT').firstChild.nodeValue='Chronicle';var sk=streak();$('hS').textContent=p>=1&&p<=N?'Day '+clampDay(p)+(sk?' · '+sk+'🔥 streak':''):'Bible in a Year';
}
var openRecap={};
function renderBefore(p){var fd=firstDay(),days=fd-p,st=dateOf(fd),h='';
 h+='<div class="hero" style="text-align:center;padding:26px 16px"><div class="kick">'+(fd>1?'Day '+fd+' · '+esc(R(fd)[0]):'Your year in the Word begins')+'</div><div class="count" style="margin:12px 0 4px">'+days+'</div><div style="font:700 14px system-ui;color:#d8d2c2">day'+(days>1?'s':'')+' until '+fmt(st,{weekday:'long',month:'long',day:'numeric',year:'numeric'})+'</div>'+
  '<div class="row" style="justify-content:center;margin-top:16px"><button class="btn" id="bfPrev">Preview Day '+fd+'</button>'+(fd>1?'':'<button class="btn sec" id="bfNow">Start today instead</button>')+'</div></div>';
 h+='<div class="card"><h3>How each day works</h3>'+[['🎧','Listen or read','The day\'s passages in the order events happened: about 15–20 minutes. The phone reads aloud, even with the screen off.'],['🎙','The recap','A short, friendly recap of what you just read, written for this plan.'],['✨','Where God shows up','One line on God\'s character in today\'s reading.'],S.reflect?['✍️','Reflect & check off','A question to think about, room for your own notes, and your streak grows.']:['✅','Check off, then your study','The day is marked complete when you finish listening and your streak grows. Then Continue to my Bible study takes you to BeyondStride to study, worship and pray.']].map(function(x){return '<div class="li"><div class="n" style="font-size:20px">'+x[0]+'</div><div class="grow"><div class="t">'+x[1]+'</div><div class="s" style="font-size:13px;line-height:1.45">'+x[2]+'</div></div></div>';}).join('')+'</div>';
 h+='<div class="card"><h3>The plan</h3><div class="sm" style="line-height:1.55">The same <b>One Year Chronological</b> order your Life tab follows: Genesis and Job first, the Psalms beside David\'s life, the prophets alongside the kings they spoke to, the four Gospels woven into one story, and Paul\'s letters in the middle of Acts.</div></div>';
 h+='<div class="card"><h3>The text</h3><div class="sm" style="line-height:1.55">Chronicle reads the <b>World English Bible</b>, a modern public-domain translation, so the whole Bible lives in the app and works offline. Your NLT audio is copyrighted, so it can\'t be built in, but every day has a <i>Read in NLT ↗</i> link.</div></div>';
 h+='<div class="card"><h3>Before you start</h3><div class="li" id="bfRem"><div class="n">⏰</div><div class="grow"><div class="t">Daily reminder</div><div class="s">'+(S.remind.on?'On at '+tmStr(S.remind.h,S.remind.m):'Off')+'</div></div><div class="r">›</div></div><div class="li" id="bfVoice"><div class="n">🗣</div><div class="grow"><div class="t">Choose a reading voice</div><div class="s">'+esc(voiceLabel())+' · '+S.rate+'×</div></div><div class="r">›</div></div></div>';
 $('main').innerHTML=h;$('hS').textContent='Starts '+fmt(st,{month:'short',day:'numeric',year:'numeric'});
 $('bfPrev').onclick=function(){view=fd;render();};
 if($('bfNow'))$('bfNow').onclick=function(){if(doneCount()&&!confirm('Start the plan today? Day 1 will be today.'))return;S.start=dkey();delete S.from;delete S.restart;save();view=null;render();toast('📖 Day 1 is today');};
 $('bfRem').onclick=reminderSheet;$('bfVoice').onclick=voiceSheet;}
function catchUp(){var f=firstUnread(),p=clampDay(plannedDay());
 sheet('<h3>Catch up</h3><div class="sm mut" style="margin-bottom:14px">You have '+behind()+' unread day'+(behind()>1?'s':'')+' before today.</div>'+
  '<button class="btn full" id="cu1">Read Day '+f+' next</button><div class="sm mut" style="margin:6px 2px 14px">Keep the calendar; work through the missed days at your own pace.</div>'+
  '<button class="btn sec full" id="cu2">Move my plan so today is Day '+f+'</button><div class="sm mut" style="margin:6px 2px">Shifts every date forward. You\'ll finish '+behind()+' day'+(behind()>1?'s':'')+' later.</div>');
 $('cu1').onclick=function(){closeSheet();view=f;go('today');};
 $('cu2').onclick=function(){S.start=addDays(dkey(),-(f-1));save();closeSheet();view=null;render();toast('Plan moved: today is Day '+f);};}
function complete(n,auto){db.done[n]=dkey();var c=doneCount();if(streak()>db.best)db.best=streak();save();
 var msg='✓ Day '+n+' complete';
 segs(n).forEach(function(s){var b=s[0],last=0;CR.PLAN.forEach(function(d,i){d.forEach(function(x){if(x[0]===b)last=i+1;});});if(last===n)msg='📘 You finished '+B[b]+'!';});
 if(c===30||c===100||c===200||c===300)msg='🎉 '+c+' days read!';if(c===N)msg='🏆 You read the whole Bible!';
 toast(auto?'✓ Finished listening · '+msg.replace('✓ ',''):msg);burst();if(window.AndroidApp&&AndroidApp.openStudy&&tab==='today')setTimeout(function(){var b=$('tdStudy');if(b)b.scrollIntoView({block:'center',behavior:'smooth'});},400);if(tab==='today')render();}
function burst(){var cv=document.createElement('canvas');cv.className='confetti';cv.width=innerWidth;cv.height=innerHeight;document.body.appendChild(cv);var g=cv.getContext('2d'),P=[],cols=['#e8b04b','#f4d48a','#7cc79a','#ffffff','#c9a7ff'];
 for(var i=0;i<70;i++)P.push({x:innerWidth/2,y:innerHeight*0.7,vx:(Math.random()-0.5)*9,vy:-Math.random()*11-5,r:Math.random()*5+3,c:cols[i%5],a:Math.random()*6});
 var t=0;(function f(){g.clearRect(0,0,cv.width,cv.height);P.forEach(function(p){p.x+=p.vx;p.y+=p.vy;p.vy+=0.32;p.a+=0.2;g.save();g.translate(p.x,p.y);g.rotate(p.a);g.fillStyle=p.c;g.fillRect(-p.r,-p.r/2,p.r*2,p.r);g.restore();});if(++t<80)requestAnimationFrame(f);else cv.remove();})();}

/* ═════════ READER ═════════ */
var pgBackFn=null;
function page(title,html,right){$('pgT').textContent=title;$('pgB').innerHTML=html;$('pgR').innerHTML=right||'';$('pg').classList.add('on');$('pgB').scrollTop=0;player();}
function closePage(){$('pg').classList.remove('on');if(pgBackFn){var f=pgBackFn;pgBackFn=null;f();return;}render();}
$('pgBack').onclick=closePage;
function verseHtml(b,c,v,raw){var t=String(raw||''),poem=t.charAt(0)==='|';if(poem)t=t.slice(1);
 var id=b+':'+c+':'+v,m=db.marks[id],cls='v'+(m?' m'+m:'');
 var body=esc(t.replace(/^[¶§]+/,'')).replace(/[¶§]/g,poem?'\n':'</span></p><p><span class="'+cls+'" data-id="'+id+'">');
 if(poem){body=body.split('\n').join('<br><span class="ind"></span>');cls+=' pv';}
 return {poem:poem,brk:/^[¶§]/.test(t),html:'<span class="'+cls+'" data-id="'+id+'"><sup>'+v+'</sup>'+body+'</span>'+(poem?'':' ')};}
function passageHtml(list){var h='',lastCh='';
 list.forEach(function(s,si){h+='<h4>'+esc(segLabel(s))+'</h4>';var open=null;
  function close(){if(open){h+=open==='poem'?'</div>':'</p>';open=null;}}
  for(var c=s[1];c<=s[3];c++){var vs=CR.T[s[0]][c-1],a=c===s[1]?s[2]:1,z=Math.min(c===s[3]?s[4]:vs.length,vs.length);
   if(s[0]+':'+c!==lastCh||a===1){close();if(c!==s[1]||a===1||list.length>1)h+='<h5>'+esc(chapterName(s[0],c))+'</h5>';if(a===1&&CR.H[s[0]]&&CR.H[s[0]][c])h+='<div class="ps">'+esc(CR.H[s[0]][c])+'</div>';lastCh=s[0]+':'+c;}
   for(var v=a;v<=z;v++){if(!vs[v-1])continue;var x=verseHtml(s[0],c,v,vs[v-1]),want=x.poem?'poem':'p';
    if(open!==want||(x.brk&&!x.poem)||(x.poem&&/^\|?§/.test(vs[v-1]))){close();h+=want==='poem'?'<div class="poem">':'<p>';open=want;}
    h+=x.html;}}
  close();});
 return '<div class="scripture">'+h+'</div>';}
function readerTools(){return '<button class="ib" id="rdA" aria-label="Text size" style="font:800 14px var(--serif)">Aa</button><button class="ib" id="rdPlay" aria-label="Listen">🔊</button>';}
function wireReader(onPlay,onTapVerse){$('rdPlay').onclick=onPlay;
 $('rdA').onclick=function(){sheet('<h3>Reading</h3><div class="sm mut">Text size</div><input type="range" min="15" max="28" value="'+S.fs+'" id="fsR" style="padding:0;margin:10px 0 16px"><div class="sm mut" style="margin-bottom:8px">Theme</div><div class="chips">'+[['dark','🌙 Night'],['sepia','📜 Sepia'],['light','☀️ Day']].map(function(t){return '<span class="chip'+(S.theme===t[0]?' on':'')+'" data-th="'+t[0]+'">'+t[1]+'</span>';}).join('')+'</div>'+
  '<label class="row sm" style="margin-top:16px"><input type="checkbox" id="flw" style="width:auto"'+(S.follow?' checked':'')+'> Follow along: scroll to the verse being read</label>');
  $('fsR').oninput=function(){S.fs=+this.value;applyTheme();save();};$('flw').onchange=function(){S.follow=this.checked;save();};
  each('[data-th]',function(c){c.onclick=function(){S.theme=c.dataset.th;applyTheme();save();each('[data-th]',function(x){x.classList.toggle('on',x===c);});};});};
 $('pgB').onclick=function(e){var v=e.target.closest('.v');if(!v)return;onTapVerse(v.dataset.id,v);};}
function verseSheet(id,el,playFrom){var p=id.split(':'),b=+p[0],c=+p[1],v=+p[2],t=plain(CR.T[b][c-1][v-1]);
 sheet('<h3>'+esc(chapterName(b,c)+':'+v)+'</h3><div class="serif" style="font-size:17px;line-height:1.6;margin-bottom:14px">'+esc(t)+'</div>'+
  '<button class="btn full" id="vsPlay">🔊 Listen from here</button><div class="sm mut" style="margin:14px 0 8px">Highlight</div><div class="row">'+[1,2,3,4].map(function(m){return '<button class="chip" data-m="'+m+'" style="width:44px;height:36px;justify-content:center;background:'+['','rgba(255,213,79,.6)','rgba(129,199,132,.6)','rgba(100,181,246,.6)','rgba(240,98,146,.55)'][m]+'">'+(db.marks[id]==m?'✓':'')+'</button>';}).join('')+'<button class="chip" data-m="0">Clear</button><div class="grow"></div><button class="chip" id="vsCopy">Copy</button></div>');
 $('vsPlay').onclick=function(){closeSheet();playFrom(id);};
 each('[data-m]',function(x){x.onclick=function(){var m=+x.dataset.m;if(m)db.marks[id]=m;else delete db.marks[id];save();el.className='v'+(m?' m'+m:'')+(el.classList.contains('pv')?' pv':'');closeSheet();};});
 $('vsCopy').onclick=function(){var s='“'+t+'” ('+chapterName(b,c)+':'+v+', WEB)';try{navigator.clipboard.writeText(s);toast('Copied');}catch(e){toast(s);}closeSheet();};}
function openReader(n,atId){var list=segs(n);page('Day '+n+' · '+R(n)[0],'<div class="empty">Opening…</div>',readerTools());
 loadFor(list).then(function(){$('pgB').innerHTML=passageHtml(list)+'<div style="max-width:680px;margin:24px auto 0"><button class="done-btn'+(db.done[n]?' on':'')+'" id="rdDone">'+(db.done[n]?'✓ Day '+n+' complete':'Mark Day '+n+' complete')+'</button><div class="sm mut" style="text-align:center;margin-top:16px">World English Bible · public domain</div></div>';
  var c=CRA.cur;if(c&&c.kind==='day'&&c.day===n)mark(CRA.st.id);
  var heard=db.pos[n]||0;if(!db.done[n]&&heard){var ids=CRA.build('day',n);for(var i=0;i<heard&&i<ids.length;i++){var e=$('pgB').querySelector('.v[data-id="'+ids[i][0]+'"]');if(e)e.classList.add('heard');}}
  if(atId){var el=$('pgB').querySelector('.v[data-id="'+atId+'"]');if(el)setTimeout(function(){el.scrollIntoView({block:'center'});},30);}
  $('rdDone').onclick=function(){if(db.done[n]){delete db.done[n];save();this.classList.remove('on');this.textContent='Mark Day '+n+' complete';}else{complete(n);this.classList.add('on');this.textContent='✓ Day '+n+' complete';}};
  wireReader(function(){var c=CRA.cur;if(CRA.st.active&&c&&c.kind==='day'&&c.day===n)CRA.cmd('toggle');else CRA.play('day',n);},function(id,el){verseSheet(id,el,function(i){CRA.play('day',n,i);});});
 }).catch(function(){$('pgB').innerHTML='<div class="empty">Couldn\'t open the text.</div>';});}
function openChapter(b,c){page(chapterName(b,c),'<div class="empty">Opening…</div>',readerTools());
 CR.load(b).then(function(){var n=CR.T[b].length;$('pgB').innerHTML=passageHtml([[b,c,1,c,CR.T[b][c-1].length]]).replace(/<h4>.*?<\/h4>/,'')+
   '<div class="row" style="max-width:680px;margin:24px auto 0"><button class="btn sec grow" id="chPrev"'+(c<=1?' disabled':'')+'>‹ '+(c>1?chapterName(b,c-1):'')+'</button><button class="btn sec grow" id="chNext"'+(c>=n?' disabled':'')+'>'+(c<n?chapterName(b,c+1):'')+' ›</button></div>';
  var cur=CRA.cur;if(cur&&cur.kind==='chapter'&&cur.b===b&&cur.c===c)mark(CRA.st.id);
  $('chPrev').onclick=function(){openChapter(b,c-1);};$('chNext').onclick=function(){openChapter(b,c+1);};
  wireReader(function(){var x=CRA.cur;if(CRA.st.active&&x&&x.kind==='chapter'&&x.b===b&&x.c===c)CRA.cmd('toggle');else CRA.play('chapter',0,null,b,c);},function(id,el){verseSheet(id,el,function(i){CRA.play('chapter',0,i,b,c);});});});}

/* ═════════ PLAN ═════════ */
var planFilter='all';
function renderPlan(){var p=plannedDay(),today=clampDay(p),f=firstUnread(),h='';
 h+='<div class="card"><div class="row"><div class="stat"><b>'+doneCount()+'</b><span>Days read</span></div><div class="stat"><b>'+(p<1?'–':today)+'</b><span>Today</span></div><div class="stat"><b>'+behind()+'</b><span>Behind</span></div></div>'+
  '<div class="sm mut" style="margin-top:10px">'+(firstDay()>1?'Joined at Day '+firstDay()+' on '+fmt(dateOf(firstDay()),{month:'long',day:'numeric',year:'numeric'}):'Started '+fmt(S.start,{month:'long',day:'numeric',year:'numeric'}))+' · ends '+fmt(dateOf(N),{month:'long',day:'numeric',year:'numeric'})+'</div></div>';
 h+='<div class="tabs">'+[['all','All 365'],['left','Unread'],['done','Read']].map(function(t){return '<button data-pf="'+t[0]+'" class="'+(planFilter===t[0]?'on':'')+'">'+t[1]+'</button>';}).join('')+'</div>';
 var months={};for(var n=firstDay();n<=N;n++){var k=dateOf(n).slice(0,7);(months[k]=months[k]||[]).push(n);}
 var curM=dateOf(p<1?1:today).slice(0,7);
 Object.keys(months).forEach(function(m){var list=months[m].filter(function(n){return planFilter==='all'||(planFilter==='done'?db.done[n]:!db.done[n]);});if(!list.length)return;
  var dn=months[m].filter(function(n){return db.done[n];}).length,open=m===curM||planFilter!=='all';
  h+='<h2 class="sec" data-mo="'+m+'" style="cursor:pointer">'+pd(m+'-01').toLocaleDateString(undefined,{month:'long',year:'numeric'})+' <span class="mut" style="font-weight:700;letter-spacing:0;text-transform:none">· '+dn+'/'+months[m].length+(open?'':' ›')+'</span></h2>';
  if(open)h+='<div class="card" style="padding:4px 12px">'+list.map(function(n){var d=db.done[n],t=p>=1&&n===today;return '<div class="li'+(d?' done':'')+(t?' today':'')+'" data-d="'+n+'"><div class="n">'+(d?'✓':n)+'</div><div class="grow" style="min-width:0"><div class="t">'+esc(R(n)[0])+'</div><div class="s">'+esc(shortRefs(n))+'</div></div><div class="r">'+pd(dateOf(n)).toLocaleDateString(undefined,{month:'short',day:'numeric'})+'</div></div>';}).join('')+'</div>';});
 $('main').innerHTML=h;
 each('[data-pf]',function(b){b.onclick=function(){planFilter=b.dataset.pf;renderPlan();};});
 each('[data-mo]',function(e){e.onclick=function(){var nx=e.nextElementSibling;if(nx&&nx.classList.contains('card'))nx.remove();else{curM=e.dataset.mo;planFilterOpen(e.dataset.mo);}};});
 each('[data-d]',function(e){e.onclick=function(){view=+e.dataset.d;go('today');};});
 var t=document.querySelector('.li.today');if(t)setTimeout(function(){t.scrollIntoView({block:'center'});},30);
 function planFilterOpen(m){var html='<div class="card" style="padding:4px 12px">'+months[m].map(function(n){var d=db.done[n];return '<div class="li'+(d?' done':'')+'" data-d="'+n+'"><div class="n">'+(d?'✓':n)+'</div><div class="grow" style="min-width:0"><div class="t">'+esc(R(n)[0])+'</div><div class="s">'+esc(shortRefs(n))+'</div></div><div class="r">'+pd(dateOf(n)).toLocaleDateString(undefined,{month:'short',day:'numeric'})+'</div></div>';}).join('')+'</div>';
  var hEl=document.querySelector('[data-mo="'+m+'"]');hEl.insertAdjacentHTML('afterend',html);each('[data-d]',function(e){e.onclick=function(){view=+e.dataset.d;go('today');};},hEl.nextElementSibling);}}

/* ═════════ BIBLE (browse any book) ═════════ */
var bibleBook=null;
function renderBible(){var h='';
 if(bibleBook!=null){var b=bibleBook,n=CR.CH[b],per=versesRead();
  h+='<div class="row" style="margin-bottom:10px"><button class="chip" id="bbBack">‹ All books</button></div><div class="card"><h3>'+esc(CR.DIV[CR.BDIV[b]])+'</h3><div style="font:800 24px var(--serif)">'+esc(B[b])+'</div><div class="sm" style="margin:6px 0 10px;line-height:1.5">'+esc(CR.BSUM[b])+'</div><div class="bar"><i style="width:'+Math.round(Math.min(1,(per[b]||0)/CR.BV[b])*100)+'%"></i></div><div class="sm mut" style="margin-top:6px">'+Math.round(Math.min(1,(per[b]||0)/CR.BV[b])*100)+'% read in your plan · first appears on Day '+firstDayOfBook[b]+'</div></div>';
  h+='<div class="card"><h3>Chapters</h3><div class="chips">';for(var c=1;c<=n;c++)h+='<span class="chip" data-c="'+c+'" style="min-width:42px;justify-content:center">'+c+'</span>';h+='</div></div>';
  $('main').innerHTML=h;$('bbBack').onclick=function(){bibleBook=null;renderBible();};each('[data-c]',function(e){e.onclick=function(){pgBackFn=function(){renderBible();};openChapter(b,+e.dataset.c);};});return;}
 var per=versesRead();
 [['Old Testament',0,39],['New Testament',39,66]].forEach(function(t){h+='<h2 class="sec">'+t[0]+'</h2><div class="books">';for(var b=t[1];b<t[2];b++){var pc=Math.min(1,(per[b]||0)/CR.BV[b]);h+='<div class="bk'+(pc>=0.999?' full':'')+'" data-b="'+b+'"><i style="width:'+Math.round(pc*100)+'%"></i><span>'+esc(B[b].replace('Song of Solomon','Song of Songs'))+'</span></div>';}h+='</div>';});
 $('main').innerHTML=h;each('[data-b]',function(e){e.onclick=function(){bibleBook=+e.dataset.b;renderBible();window.scrollTo(0,0);};});}

/* ═════════ JOURNAL ═════════ */
var jTab='notes',jq='';
// With reflections off (the default) and none written, this tab is just Highlights (owner, Dec 6 2026).
function notesOn(){return S.reflect||Object.keys(db.journal).length>0;}
function navLabel(){var b=document.querySelector('#nav button[data-t="journal"]');if(b)b.innerHTML=notesOn()?'<span>✍️</span>Journal':'<span>🖍</span>Highlights';}
function renderJournal(){if(!notesOn())jTab='marks';var h=!notesOn()?'':'<div class="tabs">'+[['notes','✍️ Reflections'],['marks','🖍 Highlights']].map(function(t){return '<button data-jt="'+t[0]+'" class="'+(jTab===t[0]?'on':'')+'">'+t[1]+'</button>';}).join('')+'</div>';
 if(jTab==='notes'){var ks=Object.keys(db.journal).map(Number).sort(function(a,b){return b-a;});
  h+='<input id="jq" placeholder="Search your reflections" value="'+esc(jq)+'" style="margin-bottom:12px">';
  var list=ks.filter(function(n){return !jq||(db.journal[n].a+' '+R(n).join(' ')).toLowerCase().indexOf(jq.toLowerCase())>=0;});
  h+=list.length?list.map(function(n){var j=db.journal[n];return '<div class="card" data-d="'+n+'"><div class="row"><span class="chip">Day '+n+'</span><span class="sm mut">'+new Date(j.t).toLocaleDateString(undefined,{month:'short',day:'numeric',year:'numeric'})+'</span></div><div style="font:800 17px var(--serif);margin:8px 0 4px">'+esc(R(n)[0])+'</div><div class="sm mut" style="font-style:italic;margin-bottom:6px">'+esc(R(n)[4])+'</div><div class="serif" style="font-size:15.5px;line-height:1.55;white-space:pre-wrap">'+esc(j.a.length>420?j.a.slice(0,420)+'…':j.a)+'</div></div>';}).join(''):'<div class="empty">'+(ks.length?'No matches.':(S.reflect?'Your reflections will collect here.<br>Each day ends with a question to think about.':'Your writing lives in your morning Bible study in BeyondStride.<br><span class="sm">To write here too, turn on Settings → Show the reflection box.</span>'))+'</div>';}
 else{var ids=Object.keys(db.marks);ids.sort(function(a,b){var x=a.split(':').map(Number),y=b.split(':').map(Number);return x[0]-y[0]||x[1]-y[1]||x[2]-y[2];});
  h+=ids.length?'<div class="card" id="mkList"><div class="empty">Opening…</div></div>':'<div class="empty">Tap any verse while reading to highlight it.</div>';}
 $('main').innerHTML=h;each('[data-jt]',function(b){b.onclick=function(){jTab=b.dataset.jt;renderJournal();};});
 if($('jq'))$('jq').oninput=function(){jq=this.value;var p=this.selectionStart;renderJournal();var e=$('jq');e.focus();e.setSelectionRange(p,p);};
 each('[data-d]',function(e){e.onclick=function(){view=+e.dataset.d;go('today');};});
 if($('mkList')){var bs=[];ids.forEach(function(id){var b=+id.split(':')[0];if(bs.indexOf(b)<0)bs.push(b);});Promise.all(bs.map(function(b){return CR.load(b);})).then(function(){
  $('mkList').innerHTML=ids.map(function(id){var p=id.split(':').map(Number),t=plain((CR.T[p[0]][p[1]-1]||[])[p[2]-1]);return '<div class="li" data-mk="'+id+'"><div class="n" style="background:'+['','rgba(255,213,79,.5)','rgba(129,199,132,.5)','rgba(100,181,246,.5)','rgba(240,98,146,.45)'][db.marks[id]]+';color:var(--txt)">🖍</div><div class="grow"><div class="t">'+esc(chapterName(p[0],p[1])+':'+p[2])+'</div><div class="serif" style="font-size:14.5px;line-height:1.5;margin-top:2px">'+esc(t)+'</div></div></div>';}).join('');
  each('[data-mk]',function(e){e.onclick=function(){var p=e.dataset.mk.split(':').map(Number);pgBackFn=function(){renderJournal();};openChapter(p[0],p[1]);setTimeout(function(){var el=$('pgB').querySelector('.v[data-id="'+e.dataset.mk+'"]');if(el)el.scrollIntoView({block:'center'});},250);};});});}}

/* ═════════ PROGRESS ═════════ */
function renderProgress(){var c=doneCount(),pct=pctBible(),st=streak(),best=Math.max(db.best||0,st),h='';
 var tot=N-firstDay()+1,R0=44,C=2*Math.PI*R0,off=C*(1-Math.min(1,c/tot));
 h+='<div class="card"><div class="row" style="gap:16px"><svg class="ring" viewBox="0 0 100 100"><circle cx="50" cy="50" r="'+R0+'" fill="none" stroke="rgba(127,127,160,.2)" stroke-width="9"/><circle cx="50" cy="50" r="'+R0+'" fill="none" stroke="url(#gg)" stroke-width="9" stroke-linecap="round" stroke-dasharray="'+C.toFixed(1)+'" stroke-dashoffset="'+off.toFixed(1)+'" transform="rotate(-90 50 50)"/><defs><linearGradient id="gg"><stop offset="0" stop-color="#e8b04b"/><stop offset="1" stop-color="#f4d48a"/></linearGradient></defs><text x="50" y="49" text-anchor="middle" font-size="22" font-weight="800" fill="currentColor" font-family="Georgia,serif">'+c+'</text><text x="50" y="64" text-anchor="middle" font-size="9" fill="currentColor" opacity=".6">of '+tot+' days</text></svg>'+
  '<div class="grow"><div style="font:800 22px var(--serif)">'+Math.round(pct*100)+'% of the Bible</div><div class="sm mut" style="margin-top:2px">'+(c>=tot?'🏆 All '+tot+' days read!':c?'Keep going: '+(tot-c)+' days to go.':'Your journey starts '+fmt(S.start,{month:'long',day:'numeric'})+'.')+'</div><div class="bar" style="margin-top:10px"><i style="width:'+Math.round(pct*100)+'%"></i></div></div></div></div>';
 h+='<div class="row" style="margin-bottom:12px"><div class="stat"><b>'+st+'🔥</b><span>Streak</span></div><div class="stat"><b>'+best+'</b><span>Best</span></div><div class="stat"><b>'+Math.round(db.listenSec/60)+'</b><span>Min heard</span></div><div class="stat"><b>'+Object.keys(db.journal).length+'</b><span>Notes</span></div></div>';
 var per=versesRead(),ot=0,otT=0,nt=0,ntT=0;for(var b=0;b<66;b++){var r=Math.min(per[b]||0,CR.BV[b]);if(b<39){ot+=r;otT+=CR.BV[b];}else{nt+=r;ntT+=CR.BV[b];}}
 h+='<div class="card"><h3>Testaments</h3><div class="sm" style="margin-bottom:4px">Old Testament · '+Math.round(ot/otT*100)+'%</div><div class="bar" style="margin-bottom:10px"><i style="width:'+(ot/otT*100)+'%"></i></div><div class="sm" style="margin-bottom:4px">New Testament · '+Math.round(nt/ntT*100)+'%</div><div class="bar"><i style="width:'+(nt/ntT*100)+'%"></i></div></div>';
 h+='<div class="card"><h3>Your year<small>'+fmt(S.start,{month:'short',day:'numeric'})+' – '+fmt(dateOf(N),{month:'short',day:'numeric'})+'</small></h3><div class="heat">';var p=plannedDay();for(var n=1;n<=N;n++)h+='<i class="'+(db.done[n]?'d':(n>p||n<firstDay())?'f':'')+(n===p?' t':'')+'" title="Day '+n+'"></i>';h+='</div><div class="sm mut" style="margin-top:8px">Each square is a day of the plan · green = read</div></div>';
 h+='<div class="card"><h3>Books<small>'+Object.keys(per).filter(function(k){return per[k]>=CR.BV[k]*0.999;}).length+' of 66 finished</small></h3><div class="books">';for(b=0;b<66;b++){var pc=Math.min(1,(per[b]||0)/CR.BV[b]);h+='<div class="bk'+(pc>=0.999?' full':'')+'"><i style="width:'+Math.round(pc*100)+'%"></i><span>'+esc(B[b].replace('Song of Solomon','Song of Songs'))+'</span></div>';}h+='</div></div>';
 if(c>=7){var dates=Object.keys(db.done).map(function(k){return db.done[k];}).sort(),days=Math.max(1,diff(dates[0],dkey())+1),rate=c/days,eta=addDays(dkey(),Math.ceil((N-c)/Math.max(rate,0.2)));h+='<div class="card"><h3>On pace</h3><div class="sm">At your pace ('+rate.toFixed(2)+' days of reading per day), you\'ll finish around <b>'+fmt(eta,{month:'long',day:'numeric',year:'numeric'})+'</b>.</div></div>';}
 $('main').innerHTML=h;}

/* ═════════ SETTINGS ═════════ */
function tmStr(h,m){var d=new Date();d.setHours(h,m,0,0);return d.toLocaleTimeString(undefined,{hour:'numeric',minute:'2-digit'});}
function settings(){var h='<div style="max-width:680px;margin:0 auto">';
 h+='<div class="card"><h3>📅 Plan</h3><div class="sm mut" style="margin-bottom:6px">Day 1 is on</div><input type="date" id="stD" value="'+S.start+'">'+(S.restart?'<div class="sm" style="margin:10px 0 0;line-height:1.5">📖 <b>Finishing '+S.start.slice(0,4)+'</b> from Day '+firstDay()+', then a fresh Day 1 on '+fmt(S.restart,{month:'long',day:'numeric',year:'numeric'})+'. Your days are saved and your streak carries over.</div>':'')+'<div class="sm mut" style="margin-top:8px">Each day of the plan follows the calendar from this date. Ends '+fmt(dateOf(N),{month:'long',day:'numeric',year:'numeric'})+'.</div></div>';
 h+='<div class="card"><h3>🗣 Listening</h3><div class="li" id="stVoice"><div class="n">🗣</div><div class="grow"><div class="t">Voice</div><div class="s">'+esc(voiceLabel())+'</div></div><div class="r">›</div></div>'+
  '<div class="sm mut" style="margin:10px 0 6px">Speed</div><div class="chips">'+[0.8,0.9,1,1.1,1.25,1.5].map(function(r){return '<span class="chip'+(+S.rate===r?' on':'')+'" data-rt="'+r+'">'+r+'×</span>';}).join('')+'</div>'+
  '<div class="sm mut" style="margin:12px 0 6px">Pause between verses'+(S.voice==='@michael'?' (phone voice only)':'')+'</div><div class="chips">'+[[0,'None'],[100,'Short'],[300,'Normal'],[700,'Long']].map(function(g){return '<span class="chip'+(S.gap===g[0]?' on':'')+'" data-gp="'+g[0]+'">'+g[1]+'</span>';}).join('')+'</div>'+
  '<label class="row sm" style="margin-top:14px"><input type="checkbox" id="stAuto" style="width:auto"'+(S.autoDone?' checked':'')+'> Mark the day complete when I finish listening</label>'+
  '<label class="row sm" style="margin-top:8px"><input type="checkbox" id="stRec" style="width:auto"'+(S.recapFirst?' checked':'')+'> Always show the recap (don\'t wait until I\'ve read)</label>'+
  '<label class="row sm" style="margin-top:8px"><input type="checkbox" id="stRef" style="width:auto"'+(S.reflect?' checked':'')+'> Show the reflection box (off: write in your morning Bible study instead)</label></div>';
 h+='<div class="card"><h3>⏰ Reminder</h3><div class="li" id="stRem"><div class="n">⏰</div><div class="grow"><div class="t">Daily reminder</div><div class="s">'+(S.remind.on?'On at '+tmStr(S.remind.h,S.remind.m)+' · quiet once the day is read':'Off')+'</div></div><div class="r">›</div></div></div>';
 h+='<div class="card"><h3>🎨 Look</h3><div class="chips">'+[['dark','🌙 Night'],['sepia','📜 Sepia'],['light','☀️ Day']].map(function(t){return '<span class="chip'+(S.theme===t[0]?' on':'')+'" data-th="'+t[0]+'">'+t[1]+'</span>';}).join('')+'</div><div class="sm mut" style="margin:12px 0 4px">Reading text size</div><input type="range" min="15" max="28" value="'+S.fs+'" id="stFs" style="padding:0"></div>';
 h+='<div class="card"><h3>🔗 BeyondStride</h3><div class="sm" style="line-height:1.55">When you complete a day, BeyondStride\'s Life tab ticks <b>🎧 Bible Audio</b> for that date. Only BeyondStride can read your progress (days and dates), never your reflections.</div></div>';
 h+='<div class="card"><h3>ℹ️ About</h3><div class="sm" style="line-height:1.6">Scripture: <b>World English Bible</b> (public domain, eBible.org). Plan: One Year Chronological reading order. Recaps, “Where God shows up” and questions were written for Chronicle. Your reflections, highlights and progress stay on this phone and in BeyondStride\'s nightly backup.</div></div>';
 h+='<div class="card"><h3>💾 Backup</h3><div class="sm mut" style="margin-bottom:10px">BeyondStride\'s nightly backup already includes Chronicle. You can also save a copy yourself.</div><div class="row wrap"><button class="btn sec sm" id="stE">Save a backup</button><button class="btn sec sm" id="stI">Restore…</button><button class="btn sec sm" id="stA">📲 Updates & app lock</button></div></div>';
 h+='<button class="btn ghost full" id="stReset" style="color:var(--bad)">Reset all progress…</button></div>';
 page('Settings',h);
 $('stD').onchange=function(){if(this.value){S.start=this.value;delete S.from;delete S.restart;save();view=null;toast('Day 1: '+fmt(S.start,{month:'long',day:'numeric',year:'numeric'}));settings();}};
 $('stVoice').onclick=voiceSheet;$('stRem').onclick=reminderSheet;
 each('[data-rt]',function(c){c.onclick=function(){S.rate=+c.dataset.rt;save();CRA.st.active&&CRA.set({rate:S.rate});settings();};});
 each('[data-gp]',function(c){c.onclick=function(){S.gap=+c.dataset.gp;save();settings();};});
 each('[data-th]',function(c){c.onclick=function(){S.theme=c.dataset.th;applyTheme();save();settings();};});
 $('stFs').oninput=function(){S.fs=+this.value;applyTheme();save();};
 $('stAuto').onchange=function(){S.autoDone=this.checked;save();};$('stRef').onchange=function(){S.reflect=this.checked;save();navLabel();};$('stRec').onchange=function(){S.recapFirst=this.checked;save();};
 $('stE').onclick=exportJson;$('stI').onclick=function(){$('importFile').click();};$('stA').onclick=function(){var b=$('appMenuBtn');if(b)b.click();else toast('App options appear in the installed app');};
 $('stReset').onclick=function(){if(confirm('Erase all progress, reflections and highlights? This can\'t be undone.')){var keep=S;db=blank();db.settings=keep;S=db.settings;save();closePage();toast('Progress reset');}};}
function voiceSheet(){var list=[];try{if(window.AndroidApp&&AndroidApp.audioVoices)list=JSON.parse(AndroidApp.audioVoices()||'[]');else list=(speechSynthesis.getVoices()||[]).filter(function(v){return /^en/i.test(v.lang);}).map(function(v){return {name:v.name,lang:v.lang};});}catch(e){}
 if(!list.length&&window.AndroidApp&&AndroidApp.ttsSpeak){try{AndroidApp.ttsSpeak(' ',1);}catch(e){}}
 list.sort(function(a,b){return (a.net-b.net)||((b.q||0)-(a.q||0))||String(a.lang).localeCompare(b.lang);});
 sheet('<h3>🗣 Reading voice</h3><div class="sm mut" style="margin-bottom:10px">Voices come from your phone\'s text-to-speech engine. Google\'s are often the most natural (Settings → System → Text-to-speech to download more).</div>'+
  (window.AndroidApp&&AndroidApp.voiceHas?'<div class="li" data-vc="@michael"><div class="n">🎙️</div><div class="grow"><div class="t">Michael · recorded narrator</div><div class="s">Every day\'s reading and recap, recorded ahead. The next few days download on their own (about 5 MB a day) and play without internet.</div></div>'+(S.voice==='@michael'?'✓':'')+'</div>':'')+
  '<div class="li" data-vc=""><div class="grow"><div class="t">Phone default</div></div>'+(S.voice?'':'✓')+'</div>'+
  (list.length?list.map(function(v){return '<div class="li" data-vc="'+esc(v.name)+'"><div class="grow"><div class="t" style="font-size:14px">'+esc(v.name)+'</div><div class="s">'+esc(v.lang)+(v.net?' · needs internet':'')+'</div></div><button class="chip" data-try="'+esc(v.name)+'">▶</button>'+(S.voice===v.name?' ✓':'')+'</div>';}).join(''):'<div class="sm mut" style="padding:10px 4px">The voice list appears after you play something once. Tap ▶ Listen on Today, then come back.</div>'));
 each('[data-vc]',function(e){e.onclick=function(ev){if(ev.target.dataset.try!=null)return;S.voice=e.dataset.vc;save();closeSheet();toast(S.voice==='@michael'?'Michael will read from the next time you press Listen':'Voice set');CRV.want();if(CRA.st.active&&!CRA.st.rec&&S.voice!=='@michael')CRA.set({voice:S.voice});};});
 each('[data-try]',function(b){b.onclick=function(ev){ev.stopPropagation();var o=S.voice;S.voice=b.dataset.try;var items=[['r:0','In the beginning, God created the heavens and the earth.']];
  CRA.cur={kind:'recap',day:1,ids:['r:0'],title:'Voice preview'};var msg={items:items,start:0,title:'Voice preview',rate:S.rate,voice:S.voice,gap:0};if(window.AndroidApp&&AndroidApp.audioPlay)AndroidApp.audioPlay(JSON.stringify(msg));else web.play(msg);S.voice=o;};});}
function reminderSheet(){var r=S.remind;sheet('<h3>⏰ Daily reminder</h3><label class="row" style="margin-bottom:12px"><input type="checkbox" id="rmOn" style="width:auto"'+(r.on?' checked':'')+'> <b>Remind me each day</b></label><div class="sm mut" style="margin-bottom:6px">Time</div><input type="time" id="rmT" value="'+('0'+r.h).slice(-2)+':'+('0'+r.m).slice(-2)+'"><div class="sm mut" style="margin-top:10px">The notification shows that day\'s reading, and stays quiet if you\'ve already read it.</div><button class="btn full" id="rmSave" style="margin-top:14px">Save</button>');
 $('rmSave').onclick=function(){var t=$('rmT').value.split(':');r.on=$('rmOn').checked;r.h=+t[0]||6;r.m=+t[1]||0;save();try{window.AndroidApp&&AndroidApp.setReminder&&AndroidApp.setReminder(r.on,r.h,r.m);}catch(e){}closeSheet();toast(r.on?'⏰ Reminder at '+tmStr(r.h,r.m):'Reminder off');if($('pg').classList.contains('on')&&$('pgT').textContent==='Settings')settings();else render();};}

function exportJson(){var a=document.createElement('a');a.href=URL.createObjectURL(new Blob([JSON.stringify({app:'chronicle',data:db})],{type:'application/json'}));a.download='chronicle-backup-'+dkey()+'.json';document.body.appendChild(a);a.click();a.remove();toast(window.AndroidApp?'Saved to Downloads/Chronicle':'Backup downloaded');}
$('importFile').addEventListener('change',function(e){var f=e.target.files&&e.target.files[0];if(!f)return;var rd=new FileReader();rd.onload=function(){try{var j=JSON.parse(rd.result),d=j&&j.data?j.data:j;if(!d||!d.settings||!d.done)throw 0;localStorage.setItem(KEY,JSON.stringify(d));db=load();S=db.settings;applyTheme();save();toast('Backup restored');closePage();view=null;go('today');}catch(er){toast('That file isn\u2019t a Chronicle backup');}};rd.readAsText(f);e.target.value='';});
window.HR={exportJson:exportJson};
navLabel();
// ── start ──
window.CHRONICLE={db:function(){return db;},go:go,view:function(n){view=n;go('today');},openReader:openReader,openChapter:openChapter,CRA:CRA,segLabel:segLabel,shortRefs:shortRefs,complete:complete,settings:settings,build:function(n){return CRA.build('day',n);},loadFor:loadFor};
share();go('today');CRA.resume();
})();
