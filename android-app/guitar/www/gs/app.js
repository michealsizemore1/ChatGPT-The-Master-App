// Six Strings — app core: saved data, navigation, Today, Learn (course), Play list, progress.
(function(){
var KEY='sixstrings_v1';
function blank(){return {v:1,settings:{goal:15,keepOn:true,speed:100,wait:true},days:{},lessons:{},ldo:{},charts:{},changes:{},mine:[],fav:[],games:{fret:{r:0,n:0},ear:{r:0,n:0}},xp:0,micAsked:false,started:dkey()};}
function load(){try{var d=JSON.parse(localStorage.getItem(KEY));if(d&&d.v){var b=blank();for(var k in b)if(d[k]==null)d[k]=b[k];for(var s in b.settings)if(d.settings[s]==null)d.settings[s]=b.settings[s];return d;}}catch(e){}return blank();}
var db=load();
function save(){try{localStorage.setItem(KEY,JSON.stringify(db));}catch(e){}autoBackup();}
function dkey(d){d=d||new Date();return d.getFullYear()+'-'+('0'+(d.getMonth()+1)).slice(-2)+'-'+('0'+d.getDate()).slice(-2);}
function $(id){return document.getElementById(id);}
var esc=GM.esc;
function toast(t){var e=document.createElement('div');e.className='toast';e.textContent=t;document.body.appendChild(e);setTimeout(function(){e.remove();},2600);}
window.toast=toast;
function day(k){k=k||dkey();if(!db.days[k])db.days[k]={s:0,did:[]};return db.days[k];}
function addXp(n){db.xp=(db.xp||0)+n;}
function did(tag){var d=day();if(d.did.indexOf(tag)<0){d.did.push(tag);save();}}
function autoBackup(){try{if(!window.AndroidApp||!AndroidApp.saveAutoBackup)return;var k=dkey();if(localStorage.getItem('six_ab')===k)return;
  AndroidApp.saveAutoBackup('six-strings-auto-'+k+'.json',JSON.stringify({app:'sixstrings',data:db}));localStorage.setItem('six_ab',k);}catch(e){}}

// ── practice time: counts while you're using the app (touches, sound, metronome), in 5-second steps ──
var lastAct=Date.now();['pointerdown','keydown'].forEach(function(ev){document.addEventListener(ev,function(){lastAct=Date.now();},true);});
setInterval(function(){if(document.hidden)return;var active=Date.now()-lastAct<120000||GM.Metro.on||(GL.on&&GL.last&&GL.last.rms>0.02&&performance.now()-GL.last.t<2000);
  if(!active)return;var d=day();d.s+=5;if(d.s%60===0){save();if(tab==='today'&&!$('pg').classList.contains('on'))renderToday(true);}},5000);
document.addEventListener('visibilitychange',function(){if(document.hidden){save();}});

// ── microphone ──
function micUi(){var b=$('micDot');b.classList.toggle('on',GL.on);b.textContent=GL.on?'🎤 Listening':'🎤 Mic off';}
function ensureMic(quiet){if(GL.on)return Promise.resolve(true);return GL.start().then(function(){micUi();db.micAsked=true;save();return true;}).catch(function(e){micUi();if(!quiet)toast('Microphone not available: '+(e&&e.message||'permission denied')+'. You can still play without scoring.');return false;});}
$('micDot').onclick=function(){if(GL.on){GL.stop();micUi();toast('Microphone off');}else ensureMic().then(function(ok){if(ok)toast('Listening. Nothing is recorded or sent.');});};

// ── navigation ──
var tab='today';
function go(t){tab=t;[].forEach.call(document.querySelectorAll('#nav button'),function(b){b.classList.toggle('on',b.dataset.t===t);});
  window.scrollTo(0,0);({today:renderToday,learn:renderLearn,play:renderPlay,songs:function(){GBook.renderList();},tools:function(){GTools.renderTab();}})[t]();}
[].forEach.call(document.querySelectorAll('#nav button'),function(b){b.onclick=function(){go(b.dataset.t);};});
// full-screen page
var pgStack=[];
function page(title,html,opt){opt=opt||{};$('pgT').textContent=title;$('pgB').innerHTML=html;$('pgR').innerHTML=opt.right||'';$('pg').classList.add('on');$('pgB').scrollTop=0;
  if(window.__pgClose&&window.__pgClose!==opt.onClose){try{window.__pgClose();}catch(e){}}window.__pgClose=opt.onClose||null;
  if(opt.keepOn&&window.AndroidApp&&AndroidApp.keepScreenOn&&db.settings.keepOn)try{AndroidApp.keepScreenOn(true);}catch(e){}
  return $('pgB');}
function closePage(){if(window.__pgClose){try{window.__pgClose();}catch(e){}window.__pgClose=null;}$('pg').classList.remove('on');
  if(window.AndroidApp&&AndroidApp.keepScreenOn)try{AndroidApp.keepScreenOn(false);}catch(e){}if(pgBackFn){var f=pgBackFn;pgBackFn=null;f();return;}go(tab);}
var pgBackFn=null;
$('pgBack').onclick=closePage;
function sheet(html){$('sheet').innerHTML='<button class="x" onclick="GS.closeSheet()">×</button>'+html;$('sheetW').classList.add('on');}
function closeSheet(){$('sheetW').classList.remove('on');}
$('sheetW').onclick=function(e){if(e.target===$('sheetW'))closeSheet();};

// ── course helpers ──
var C=GCOURSE,ALL=[];C.forEach(function(lv){lv.ls.forEach(function(l){l.lv=lv.n;ALL.push(l);});});
function lessonDone(id){return !!db.lessons[id];}
function nextLesson(){for(var i=0;i<ALL.length;i++)if(!lessonDone(ALL[i].id))return ALL[i];return null;}
function curLevel(){var n=nextLesson();return n?n.lv:7;}
function itemDone(lid,i){return !!(db.ldo[lid]&&db.ldo[lid][i]);}
function markItem(lid,i){if(!lid&&lid!==0)return;if(!db.ldo[lid])db.ldo[lid]={};if(!db.ldo[lid][i]){db.ldo[lid][i]=Date.now();addXp(10);}
  var l=ALL.filter(function(x){return x.id===lid;})[0];if(l&&!db.lessons[lid]&&l.do.every(function(_,k){return itemDone(lid,k);})){db.lessons[lid]=Date.now();addXp(40);toast('✅ Lesson complete: '+l.t);}save();}

// ── Today ──
function mins(s){return Math.floor((s||0)/60);}
function streak(){var n=0,d=new Date();if(!(db.days[dkey(d)]&&db.days[dkey(d)].s>=300))d.setDate(d.getDate()-1);
  for(;;){var k=dkey(d);if(db.days[k]&&db.days[k].s>=300){n++;d.setDate(d.getDate()-1);}else break;}return n;}
function routine(){var nl=nextLesson(),out=[],lv=curLevel();
  out.push({tag:'tune',ic:'🎯',t:'Tune up',s:'Tools → Tuner, all six strings',fn:function(){GTools.tuner();}});
  // warm-up: the newest chord change you've learned, or the spider walk once you play notes
  var pair=null;ALL.forEach(function(l){if(lessonDone(l.id)||(nl&&l.id===nl.id))l.do.forEach(function(it){if(it.k==='change')pair=it;});});
  if(pair)out.push({tag:'chg:'+pair.a+'|'+pair.b,ic:'⏱',t:'One-minute changes: '+pair.a+' ↔ '+pair.b,s:'Best '+(bestChange(pair.a,pair.b)||'—'),fn:function(){GTools.changes(pair.a,pair.b);}});
  else out.push({tag:'warm',ic:'🖐',t:'Warm up: open strings',s:'Play-along, 1 minute',fn:function(){playChart('open6');}});
  if(nl)out.push({tag:'lesson:'+nl.id,ic:'📘',t:'Lesson '+nl.id+': '+nl.t,s:'About '+nl.min+' min',fn:function(){openLesson(nl.id);}});
  var pool=GSONGS.P.concat(GSONGS.M).filter(function(c){return c.lvl<=lv&&((db.charts[c.id]||{}).stars||0)<3;});
  var pick=pool[(new Date().getDate())%Math.max(1,pool.length)];if(pick)out.push({tag:'play:'+pick.id,ic:'🎮',t:'Play along: '+pick.t,s:starsTxt(pick.id),fn:function(){playChart(pick.id);}});
  if(lv>=2){var songs=GSONGS.B.filter(function(s){return s.lvl<=lv;});var sg=songs[(new Date().getDate()+3)%Math.max(1,songs.length)];if(sg)out.push({tag:'song:'+sg.id,ic:'🎵',t:'Song: '+sg.t,s:GSONGS.chordsOf(sg).join(' · '),fn:function(){GBook.open(sg.id);}});}
  return out;}
function starsTxt(id){var c=db.charts[id];return c&&c.stars?'★★★'.slice(0,c.stars)+' · best '+c.best+'%':'Not played yet';}
function bestChange(a,b){var k=[a,b].sort().join('|'),h=db.changes[k];if(!h||!h.length)return 0;return Math.max.apply(null,h.map(function(x){return x.n;}));}
function renderToday(soft){var d=day(),m=mins(d.s),goal=db.settings.goal,pct=Math.min(1,m/goal),nl=nextLesson(),done=ALL.filter(function(l){return lessonDone(l.id);}).length;
  var R=2*Math.PI*42,ring='<div class="ring"><svg width="96" height="96"><circle cx="48" cy="48" r="42" fill="none" stroke="#2a221d" stroke-width="9"/><circle cx="48" cy="48" r="42" fill="none" stroke="'+(pct>=1?'#22c55e':'#f59e0b')+'" stroke-width="9" stroke-linecap="round" stroke-dasharray="'+(R*pct)+' '+R+'"/></svg><b>'+m+'<small>of '+goal+' min</small></b></div>';
  var h='<div class="card"><div class="row" style="gap:14px;flex-wrap:nowrap">'+ring+'<div class="grow"><div style="font:900 19px system-ui">'+greet()+'</div><div class="mut sm" style="margin-top:3px">'+(pct>=1?'Daily goal reached. Great work! 🎉':'Practise a little every day: '+goal+' minutes beats an hour once a week.')+'</div>'+
   '<div class="row" style="margin-top:8px"><span class="chip on">🔥 '+streak()+' day streak</span><span class="chip">⭐ '+(db.xp||0)+' XP</span><span class="chip" id="tGoal">🎯 Goal</span></div></div></div></div>';
  if(!GL.on&&!db.micAsked)h+='<div class="card" style="border-color:rgba(56,189,248,.4)"><h3>🎤 Let Six Strings listen</h3><div class="sm mut">The tuner, chord checks and play-alongs hear your guitar through the microphone, like a teacher sitting next to you. The sound is analysed on the phone and never recorded or sent.</div><button class="btn blue full" style="margin-top:10px" id="tMic">Turn on listening</button></div>';
  if(nl)h+='<div class="card"><h3>📘 Up next<small>Level '+nl.lv+' · '+C[nl.lv-1].t+'</small></h3><div style="font:900 18px system-ui">'+esc(nl.t)+'</div><div class="sm mut" style="margin:4px 0 10px">Lesson '+nl.id+' · about '+nl.min+' min</div><button class="btn full" id="tNext">'+(db.ldo[nl.id]?'Continue lesson':'Start lesson')+'</button></div>';
  else h+='<div class="card"><h3>🏆 Course complete!</h3><div class="mut sm">You finished every lesson. Keep growing with the songbook, play-alongs and your own songs.</div></div>';
  h+='<div class="card"><h3>🗓 Today’s practice<small>tap to start</small></h3>';routine().forEach(function(r,i){var ok=d.did.indexOf(r.tag)>=0;h+='<div class="li'+(ok?' done':'')+'" data-r="'+i+'"><div class="ic">'+(ok?'✅':r.ic)+'</div><div class="grow"><div class="t">'+esc(r.t)+'</div><div class="s">'+esc(r.s)+'</div></div><div class="r">›</div></div>';});h+='</div>';
  // week
  var wk='',wd=new Date();wd.setDate(wd.getDate()-6);var mx=goal;for(var i=0;i<7;i++){var k=dkey(wd),mm=mins((db.days[k]||{}).s);mx=Math.max(mx,mm);wd.setDate(wd.getDate()+1);}
  wd=new Date();wd.setDate(wd.getDate()-6);for(i=0;i<7;i++){var k2=dkey(wd),m2=mins((db.days[k2]||{}).s);wk+='<div><i class="'+(m2>=goal?'goal':'')+'" style="height:'+Math.round(50*m2/mx)+'px"></i>'+'SMTWTFS'[wd.getDay()]+'</div>';wd.setDate(wd.getDate()+1);}
  var tot=0;for(var dk in db.days)tot+=db.days[dk].s;var stars=0;for(var ck in db.charts)stars+=db.charts[ck].stars||0;
  h+='<div class="card"><h3>📈 Progress<small><a id="tAll" style="color:var(--acc2)">All progress ›</a></small></h3><div class="week">'+wk+'</div>'+
   '<div class="row" style="margin-top:10px"><div class="stat"><b>'+done+'/'+ALL.length+'</b><span>lessons</span></div><div class="stat"><b>'+stars+'</b><span>stars</span></div><div class="stat"><b>'+(tot/3600).toFixed(1)+'</b><span>hours</span></div><div class="stat"><b>L'+curLevel()+'</b><span>level</span></div></div></div>';
  h+='<div class="card"><h3>🧰 Quick tools</h3><div class="row"><button class="btn sec sm" data-q="tuner">🎯 Tuner</button><button class="btn sec sm" data-q="metro">🥁 Metronome</button><button class="btn sec sm" data-q="chords">🖐 Chords</button><button class="btn sec sm" data-q="log">➕ Log practice</button></div></div>';
  $('main').innerHTML=h;
  if($('tMic'))$('tMic').onclick=function(){ensureMic().then(function(){renderToday();});};
  if($('tNext'))$('tNext').onclick=function(){openLesson(nl.id);};
  var rs=routine();[].forEach.call(document.querySelectorAll('[data-r]'),function(el){el.onclick=function(){var r=rs[+el.dataset.r];did(r.tag);r.fn();};});
  $('tGoal').onclick=goalSheet;$('tAll').onclick=progressPage;
  [].forEach.call(document.querySelectorAll('[data-q]'),function(b){b.onclick=function(){var q=b.dataset.q;if(q==='tuner')GTools.tuner();else if(q==='metro')GTools.metro();else if(q==='chords')GTools.chords();else logSheet();};});}
function greet(){var h=new Date().getHours();return (h<12?'Good morning':h<18?'Good afternoon':'Good evening')+', Michael';}
function goalSheet(){sheet('<h3>🎯 Daily practice goal</h3><div class="chips" style="margin:10px 0">'+[5,10,15,20,30,45,60].map(function(m){return '<span class="chip'+(db.settings.goal===m?' on':'')+'" data-g="'+m+'">'+m+' min</span>';}).join('')+'</div><div class="sm mut">Short daily practice builds finger strength and memory fastest. Fifteen minutes is a great start.</div>');
  [].forEach.call(document.querySelectorAll('[data-g]'),function(c){c.onclick=function(){db.settings.goal=+c.dataset.g;save();closeSheet();renderToday();};});}
function logSheet(){sheet('<h3>➕ Log practice</h3><div class="sm mut">Played away from the app? Add the minutes to today.</div><div class="chips" style="margin:12px 0">'+[5,10,15,20,30,45,60].map(function(m){return '<span class="chip" data-l="'+m+'">+'+m+' min</span>';}).join('')+'</div>');
  [].forEach.call(document.querySelectorAll('[data-l]'),function(c){c.onclick=function(){day().s+=60*(+c.dataset.l);save();closeSheet();toast('Added '+c.dataset.l+' minutes');renderToday();};});}
function progressPage(){var h='<div class="card"><h3>🗓 Last 8 weeks</h3>'+heat()+'</div>';
  h+='<div class="card"><h3>⏱ Chord changes (best in one minute)</h3>';var ks=Object.keys(db.changes);if(!ks.length)h+='<div class="sm mut">No changes logged yet: Tools → One-minute changes.</div>';
  ks.forEach(function(k){var hst=db.changes[k],b=Math.max.apply(null,hst.map(function(x){return x.n;}));h+='<div class="li"><div class="ic">⏱</div><div class="grow"><div class="t">'+k.replace('|',' ↔ ')+'</div><div class="s">'+hst.slice(-8).map(function(x){return x.n;}).join(' · ')+'</div></div><div class="r"><b style="font-size:18px;color:var(--txt)">'+b+'</b><br>best</div></div>';});
  h+='</div><div class="card"><h3>🎮 Play-along stars</h3>';GSONGS.P.concat(GSONGS.M).forEach(function(c){var r=db.charts[c.id];if(r)h+='<div class="li"><div class="ic">'+(r.stars?'⭐':'🎮')+'</div><div class="grow"><div class="t">'+esc(c.t)+'</div><div class="s">'+r.plays+' plays</div></div><div class="r">'+('★★★'.slice(0,r.stars||0)||'—')+'<br>'+r.best+'%</div></div>';});
  h+='</div><div class="card"><h3>🧠 Games</h3><div class="row"><div class="stat"><b>'+db.games.fret.r+'/'+db.games.fret.n+'</b><span>fretboard notes</span></div><div class="stat"><b>'+db.games.ear.r+'/'+db.games.ear.n+'</b><span>ear training</span></div></div></div>';
  page('All progress',h);}
function heat(){var d=new Date(),start=new Date(d);start.setDate(d.getDate()-55-d.getDay());var h='<div style="display:grid;grid-template-columns:repeat(8,1fr);gap:4px">',cols=[];
  for(var w=0;w<8;w++){var col='<div style="display:grid;gap:4px">';for(var i=0;i<7;i++){var x=new Date(start);x.setDate(start.getDate()+w*7+i);var m=mins((db.days[dkey(x)]||{}).s),a=m?Math.min(1,0.25+m/db.settings.goal*0.75):0;
    col+='<div title="'+dkey(x)+'" style="aspect-ratio:1;border-radius:4px;background:'+(x>d?'transparent':a?'rgba(245,158,11,'+a+')':'#211b18')+'"></div>';}col+='</div>';h+=col;}
  return h+'</div><div class="sm mut" style="margin-top:6px">Each square is a day; brighter = more practice.</div>';}

// ── Learn ──
function renderLearn(){var h='';C.forEach(function(lv){var n=lv.ls.filter(function(l){return lessonDone(l.id);}).length;
  h+='<h2 class="sec">Level '+lv.n+' · '+esc(lv.t)+'</h2><div class="card"><div class="sm mut" style="margin-bottom:8px">'+esc(lv.d)+'</div><div class="bar"><i style="width:'+Math.round(n/lv.ls.length*100)+'%"></i></div><div class="sm mut" style="margin:6px 0 4px">'+n+' of '+lv.ls.length+' lessons</div>';
  lv.ls.forEach(function(l){var dn=lessonDone(l.id),nx=nextLesson();h+='<div class="li'+(dn?' done':'')+'" data-l="'+l.id+'"><div class="ic">'+(dn?'✅':(nx&&nx.id===l.id?'▶':'📄'))+'</div><div class="grow"><div class="t">'+esc(l.t)+'</div><div class="s">'+l.id+' · '+l.min+' min · '+l.do.length+' practice</div></div><div class="r">›</div></div>';});
  h+='</div>';});
  $('main').innerHTML=h;[].forEach.call(document.querySelectorAll('[data-l]'),function(el){el.onclick=function(){openLesson(el.dataset.l);};});}
var DOINFO={tune:['🎯','Tune all six strings','Opens the tuner'],chord:['🖐','Check the chord','Strum it; the app listens'],change:['⏱','One-minute changes','Count your changes'],strum:['🥁','Strumming trainer','With the metronome'],
  play:['🎮','Play along','Scored by the microphone'],song:['🎵','Song','Open in the songbook'],quiz:['❓','Quick quiz','3 questions'],fret:['🗺','Fretboard note game','Find the notes'],ear:['👂','Ear training','Listen and choose'],scale:['🎼','Scale on the fretboard','See and hear it'],metro:['🥁','Metronome','Practise in time']};
function openLesson(id){var l=ALL.filter(function(x){return x.id===id;})[0];if(!l)return;db.lastLesson=id;save();
  var h='<div class="lesson">'+md(l.b)+'</div><h2 class="sec">Practice</h2>';
  l.do.forEach(function(it,i){var inf=DOINFO[it.k]||['•',it.k,''],t=inf[1],s=inf[2];
    if(it.k==='chord')t='Check your '+it.c+' chord';if(it.k==='change')t='One-minute changes: '+it.a+' ↔ '+it.b;if(it.k==='strum')s=it.p.replace(/ /g,'·')+' at '+it.bpm+' BPM';
    if(it.k==='play'){var c=GSONGS.chart(it.chart);t='Play along: '+(c?c.src.t:it.chart);s=starsTxt(it.chart);}
    if(it.k==='song'){var sg=GSONGS.B.filter(function(x){return x.id===it.id;})[0];t='Song: '+(sg?sg.t:it.id);s=sg?GSONGS.chordsOf(sg).join(' · '):'';}
    if(it.k==='scale')t=it.key+' '+GM.SCALES[it.sc].n+' scale';if(it.k==='fret')t='Note game: '+['','high e','B','G','D','A','low E'][it.s||6]+' string';if(it.k==='ear')t=it.m==='quality'?'Ear training: major or minor?':'Ear training: intervals';
    h+='<div class="do'+(itemDone(id,i)?' ok':'')+'" data-i="'+i+'"><span class="ic">'+(itemDone(id,i)?'✅':inf[0])+'</span><div class="grow"><div class="t">'+esc(t)+'</div><div class="s">'+esc(s)+'</div></div><span>›</span></div>';});
  var idx=ALL.indexOf(l),nx=ALL[idx+1];
  h+='<div class="row" style="margin-top:16px"><button class="btn '+(lessonDone(id)?'sec':'ok')+' grow" id="lDone">'+(lessonDone(id)?'✓ Completed':'Mark lesson complete')+'</button>'+(nx?'<button class="btn sec" id="lNext">Next ›</button>':'')+'</div>';
  page(l.id+' · '+l.t,h);bindLesson($('pgB'));
  [].forEach.call(document.querySelectorAll('#pgB [data-i]'),function(el){el.onclick=function(){doItem(l,+el.dataset.i);};});
  $('lDone').onclick=function(){if(!lessonDone(id)){db.lessons[id]=Date.now();addXp(40);save();toast('✅ Lesson complete');}openLesson(id);};
  if(nx)$('lNext').onclick=function(){openLesson(nx.id);};
  did('lesson:'+id);}
function bindLesson(root){[].forEach.call(root.querySelectorAll('[data-chord]'),function(el){el.onclick=function(){GM.strum(el.dataset.chord);};});
  [].forEach.call(root.querySelectorAll('[data-strum]'),function(el){el.onclick=function(){GTools.strum(el.dataset.strum,70);};});}
function doItem(l,i){var it=l.do[i],back=function(){openLesson(l.id);},done=function(){markItem(l.id,i);};
  pgBackFn=back;
  switch(it.k){
   case 'tune':GTools.tuner({onAll:done});break;
   case 'chord':GTools.chordCheck(it.c,{onDone:done,full:it.full});break;
   case 'change':GTools.changes(it.a,it.b,{onDone:done});break;
   case 'strum':GTools.strum(it.p,it.bpm,{bpb:it.bpb,onDone:done});break;
   case 'play':pgBackFn=null;playChart(it.chart,function(r){if(r.acc>=60||!r.mic)done();back();});break;
   case 'song':done();GBook.open(it.id);break;
   case 'quiz':quiz(it.q,function(ok){if(ok)done();});break;
   case 'fret':GTools.noteGame({s:it.s,onDone:done});break;
   case 'ear':GTools.ear({m:it.m,onDone:done});break;
   case 'scale':done();GTools.scales(it.key,it.sc);break;
   case 'metro':done();GTools.metro(it.bpm);break;}}
function quiz(qs,cb){var i=0,right=0;function show(){if(i>=qs.length){var ok=right>=Math.ceil(qs.length*0.66);page('Quiz','<div class="big">'+right+'/'+qs.length+'</div><p style="text-align:center">'+(ok?'Well done! ✅':'Have another look at the lesson and try again.')+'</p><button class="btn full" id="qBack">Back to the lesson</button>');$('qBack').onclick=closePage;cb(ok);return;}
   var q=qs[i];page('Quiz · '+(i+1)+' of '+qs.length,'<div style="font:800 18px system-ui;margin:6px 0 14px">'+esc(q[0])+'</div>'+q[1].map(function(o,k){return '<button class="btn sec qopt" data-o="'+k+'">'+esc(o)+'</button>';}).join(''));
   [].forEach.call(document.querySelectorAll('[data-o]'),function(b){b.onclick=function(){var k=+b.dataset.o,ok=k===q[2];if(ok)right++;b.classList.add(ok?'ok':'bad');if(!ok)document.querySelector('[data-o="'+q[2]+'"]').classList.add('ok');setTimeout(function(){i++;show();},ok?600:1400);};});}
  show();}
// markdown-lite for lessons
function md(src){var out='',lines=src.split('\n'),inList=null;function close(){if(inList){out+='</'+inList+'>';inList=null;}}
  for(var i=0;i<lines.length;i++){var ln=lines[i];
    if(/^\[tab:/.test(ln)){close();var t=ln.slice(5);while(!/\]$/.test(t)&&i+1<lines.length){i++;t+='\n'+lines[i];}out+='<div class="tab">'+esc(t.replace(/\]$/,''))+'</div>';continue;}
    if(/^\[chords:/.test(ln)){close();var names=ln.slice(8,-1).trim().split(/\s+/);out+='<div class="chordrow">'+names.map(function(n){return '<div class="cdw" data-chord="'+esc(n)+'">'+GM.diagram(n,{w:96})+'</div>';}).join('')+'</div><div class="sm mut">Tap a chord to hear it.</div>';continue;}
    if(/^\[strum:/.test(ln)){close();var p=ln.slice(7,-1);out+='<div class="tab" data-strum="'+esc(p)+'" style="cursor:pointer;font-size:20px;letter-spacing:.2em">'+esc(strumPretty(p))+'  ▶</div>';continue;}
    if(/^\[fb:/.test(ln)){close();var mk=ln.slice(4,-1).trim().split(/\s+/).map(function(t){var a=t.split('.');return {s:+a[0],f:+a[1],label:a[2]||GM.noteName(GM.midiAt(+a[0],+a[1])),cls:a[2]?'root':''};});
      out+='<div class="fbwrap">'+GM.fretboard(mk,{frets:12})+'</div>';continue;}
    if(/^## /.test(ln)){close();out+='<h4>'+inline(ln.slice(3))+'</h4>';continue;}
    if(/^> /.test(ln)){close();out+='<div class="tip">💡 '+inline(ln.slice(2))+'</div>';continue;}
    if(/^!! /.test(ln)){close();out+='<div class="warn">⚠️ '+inline(ln.slice(3))+'</div>';continue;}
    if(/^- /.test(ln)){if(inList!=='ul'){close();out+='<ul>';inList='ul';}out+='<li>'+inline(ln.slice(2))+'</li>';continue;}
    if(/^\d+\. /.test(ln)){if(inList!=='ol'){close();out+='<ol>';inList='ol';}out+='<li>'+inline(ln.replace(/^\d+\. /,''))+'</li>';continue;}
    close();if(ln.trim())out+='<p>'+inline(ln)+'</p>';}
  close();return out;}
function inline(s){return esc(s).replace(/\*\*(.+?)\*\*/g,'<b>$1</b>').replace(/\*(.+?)\*/g,'<i>$1</i>');}
function strumPretty(p){return p.split('').map(function(c){return c==='D'?'↓':c==='U'?'↑':c==='X'?'✕':'·';}).join(' ');}

// ── Play tab ──
var playFilter='all';
function renderPlay(){var h='<div class="card"><h3>🎮 Play along</h3><div class="sm mut">Pick a chart. Notes or chords scroll to the yellow line; play them when they arrive. <b>Wait mode</b> pauses until you get each one right; turn it off to play in time and earn stars.</div></div>';
  h+='<div class="chips" style="margin-bottom:10px">'+[['all','All'],['chords','Chord changes'],['mel','Melodies'],['ex','Exercises & riffs'],['songs','Songs']].map(function(f){return '<span class="chip'+(playFilter===f[0]?' on':'')+'" data-f="'+f[0]+'">'+f[1]+'</span>';}).join('')+'</div>';
  var ex=['open6','open_e_b','e_string','b_string','cscale','spider','lowriff','pent1','bluesl'];
  function li(c,kind){var r=db.charts[c.id];return '<div class="li" data-c="'+c.id+'"><div class="ic">'+(kind==='chords'?'🖐':kind==='song'?'🎵':'🎼')+'</div><div class="grow"><div class="t">'+esc(c.t)+'</div><div class="s">Level '+c.lvl+' · '+c.bpm+' BPM'+(kind==='chords'?' · '+uniq(c.c).join(' '):'')+'</div></div><div class="r" style="color:var(--acc)">'+(r&&r.stars?'★★★'.slice(0,r.stars):'')+'<br><span class="mut">'+(r?r.best+'%':'')+'</span></div></div>';}
  if(playFilter==='all'||playFilter==='chords')h+='<h2 class="sec">Chord changes</h2><div class="card">'+GSONGS.P.map(function(c){return li(c,'chords');}).join('')+'</div>';
  if(playFilter==='all'||playFilter==='mel')h+='<h2 class="sec">Melodies</h2><div class="card">'+GSONGS.M.filter(function(c){return ex.indexOf(c.id)<0;}).map(function(c){return li(c,'notes');}).join('')+'</div>';
  if(playFilter==='all'||playFilter==='ex')h+='<h2 class="sec">Exercises & riffs</h2><div class="card">'+GSONGS.M.filter(function(c){return ex.indexOf(c.id)>=0;}).map(function(c){return li(c,'notes');}).join('')+'</div>';
  if(playFilter==='all'||playFilter==='songs'){h+='<h2 class="sec">Songs (chords)</h2><div class="card">'+GSONGS.B.concat(db.mine).map(function(s){var r=db.charts['song:'+s.id];return '<div class="li" data-s="'+s.id+'"><div class="ic">🎵</div><div class="grow"><div class="t">'+esc(s.t)+'</div><div class="s">'+esc(GSONGS.chordsOf(s).join(' · '))+'</div></div><div class="r" style="color:var(--acc)">'+(r&&r.stars?'★★★'.slice(0,r.stars):'')+'</div></div>';}).join('')+'</div>';}
  $('main').innerHTML=h;
  [].forEach.call(document.querySelectorAll('[data-f]'),function(c){c.onclick=function(){playFilter=c.dataset.f;renderPlay();};});
  [].forEach.call(document.querySelectorAll('[data-c]'),function(el){el.onclick=function(){playChart(el.dataset.c);};});
  [].forEach.call(document.querySelectorAll('[data-s]'),function(el){el.onclick=function(){playSong(el.dataset.s);};});}
function uniq(cstr){var o=[];cstr.split(/\s+/).forEach(function(t){var c=t.split(':')[0];if(o.indexOf(c)<0)o.push(c);});return o;}
function record(id,r,title){var c=db.charts[id]||{best:0,stars:0,plays:0};c.plays++;if(r.mic){c.best=Math.max(c.best,r.acc);c.stars=Math.max(c.stars,r.stars);}c.last=Date.now();db.charts[id]=c;addXp(5+Math.round(r.acc/10)+(r.stars||0)*5);
  did('play:'+id);save();}
function playChart(id,after){var ch=GSONGS.chart(id);if(!ch)return;startPlay(ch,id,after);}
function playSong(sid,after){var s=GBook.get(sid);if(!s)return;var ch={kind:'chords',src:{t:s.t,bpm:s.bpm||90,bpb:s.bpb||4},data:GSONGS.songChart(s)};startPlay(ch,'song:'+sid,after);}
function startPlay(ch,id,after){ensureMic(true).then(function(ok){var first=!db.charts[id];
   GPlay.open(ch,{mic:ok,wait:first?true:db.settings.wait,speed:db.settings.speed,guide:false,onDone:function(r){record(id,r);db.settings.wait=r.wait;save();if(after)setTimeout(function(){},0);}});
   GPlay._after=after;});}
$('plX').onclick=function(){var a=GPlay._after,st=GPlay.st,res=st&&st.done?{acc:Math.round(st.hits/Math.max(1,st.items.length)*100),mic:st.mic}:null;GPlay.close();GPlay._after=null;if(a&&res)a(res);else if(tab==='play')renderPlay();else if(tab==='today')renderToday();};
$('plGo').onclick=function(){GPlay.toggle();};$('plWait').onclick=function(){GPlay.setWait();};$('plGuide').onclick=function(){GPlay.setGuide();};
$('plSlow').onclick=function(){GPlay.setSpeed(-0.1);db.settings.speed=Math.round(GPlay.st.speed*100);save();};$('plFast').onclick=function(){GPlay.setSpeed(0.1);db.settings.speed=Math.round(GPlay.st.speed*100);save();};
$('plHearIt').onclick=function(){GPlay.preview();};$('plSkip').onclick=function(){GPlay.skip();};

// ── backup / restore, Android back ──
function exportJson(){var a=document.createElement('a');a.href=URL.createObjectURL(new Blob([JSON.stringify({app:'sixstrings',data:db})],{type:'application/json'}));a.download='six-strings-backup-'+dkey()+'.json';document.body.appendChild(a);a.click();a.remove();toast(window.AndroidApp?'Saved to Downloads/Six Strings':'Backup downloaded');}
$('importFile').addEventListener('change',function(e){var f=e.target.files&&e.target.files[0];if(!f)return;var rd=new FileReader();rd.onload=function(){try{var j=JSON.parse(rd.result),d=j&&j.data?j.data:j;if(!d||!d.settings||!d.days)throw 0;localStorage.setItem(KEY,JSON.stringify(d));db=load();GS.db=db;toast('Backup restored');go('today');}catch(er){toast('That file isn’t a Six Strings backup');}};rd.readAsText(f);e.target.value='';});
window.HR={exportJson:exportJson};
window.handleAndroidBack=function(){var s=$('appSheetWrap');if(s&&s.classList.contains('open')){s.classList.remove('open');return true;}
  if($('sheetW').classList.contains('on')){closeSheet();return true;}if($('pl').classList.contains('on')){$('plX').click();return true;}
  if($('pg').classList.contains('on')){closePage();return true;}if(tab!=='today'){go('today');return true;}return false;};
window.GS={db:db,save:save,go:go,page:page,closePage:closePage,sheet:sheet,closeSheet:closeSheet,toast:toast,ensureMic:ensureMic,day:day,did:did,addXp:addXp,dkey:dkey,
  playChart:playChart,playSong:playSong,openLesson:openLesson,md:md,ALL:ALL,markItem:markItem,bestChange:bestChange,setBack:function(f){pgBackFn=f;},strumPretty:strumPretty,micUi:micUi};
setTimeout(function(){go('today');},0);
})();
