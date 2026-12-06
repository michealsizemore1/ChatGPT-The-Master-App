// Luma Spanish — app logic (rebuilt Dec 6 2026). Lessons with exercises, spaced review, speaking practice with the
// phone's speech recognition, role-play, a pronunciation guide, a phrasebook and an AI conversation partner.
(function(){
var C=LUMA,KEY='luma_v2';
function dkey(d){d=d||new Date();return d.getFullYear()+'-'+('0'+(d.getMonth()+1)).slice(-2)+'-'+('0'+d.getDate()).slice(-2);}
function addDays(k,n){var p=k.split('-'),d=new Date(+p[0],+p[1]-1,+p[2]);d.setDate(d.getDate()+n);return dkey(d);}
function blank(){return {v:2,done:{},c:{},days:{},xp:0,notes:'',chat:{},cul:{},settings:{goal:30,rate:0.85,model:'claude-haiku-5-5',autoplay:true,hfSrc:'learned',hfDir:'en',hfGap:5,hfTwice:true},started:dkey()};}
function load(){try{var d=JSON.parse(localStorage.getItem(KEY));if(d&&d.v){var b=blank();for(var k in b)if(d[k]==null)d[k]=b[k];for(var s in b.settings)if(d.settings[s]==null)d.settings[s]=b.settings[s];return d;}}catch(e){}
 var nd=blank();try{var old=JSON.parse(localStorage.getItem('luma-index')||'null');if(old){var n=old.pageNotes||{},txt=Object.keys(n).filter(function(k){return n[k];}).map(function(k){return n[k];}).join('\n\n');if(txt)nd.notes=txt;nd.oldXp=old.xp||0;}}catch(e){}return nd;}
var db=load();
function save(){try{localStorage.setItem(KEY,JSON.stringify(db));}catch(e){}}
function $(id){return document.getElementById(id);}
function esc(s){return String(s==null?'':s).replace(/[&<>"]/g,function(c){return {'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c];});}
function each(sel,fn){[].forEach.call(document.querySelectorAll(sel),fn);}
function toast(t){var e=document.createElement('div');e.className='toast';e.textContent=t;document.body.appendChild(e);setTimeout(function(){e.remove();},2600);}
function shuffle(a){a=a.slice();for(var i=a.length-1;i>0;i--){var j=Math.floor(Math.random()*(i+1)),t=a[i];a[i]=a[j];a[j]=t;}return a;}
function today(){var k=dkey();if(!db.days[k])db.days[k]={xp:0,rev:0};return db.days[k];}
function addXp(n){db.xp+=n;today().xp+=n;save();}
var ALL=[],WORDS={};C.U.forEach(function(u,ui){u.ls.forEach(function(l){l.unit=ui;ALL.push(l);l.w.forEach(function(w){WORDS[w[0]]={es:w[0],en:w[1],lesson:l.id};});});});
function lesson(id){return ALL.filter(function(l){return l.id===id;})[0];}
function nextLesson(){for(var i=0;i<ALL.length;i++)if(!db.done[ALL[i].id])return ALL[i];return null;}

// ── voice: the phone's Spanish voice and speech recognition (android-bridge.js provides them inside the app) ──
function speak(t,lang,rate){try{var s=window.speechSynthesis;if(!s)return;s.cancel();var u=new SpeechSynthesisUtterance(String(t).replace(/…/g,''));u.lang=lang||'es-MX';u.rate=rate||db.settings.rate;s.speak(u);}catch(e){}}
function sayEs(t,slow){speak(t,'es-MX',slow?0.6:db.settings.rate);}
function hasStt(){return !!(window.SpeechRecognition||window.webkitSpeechRecognition);}
function listen(cb,onState){var R=window.SpeechRecognition||window.webkitSpeechRecognition;if(!R){cb(null,'none');return null;}
 try{var r=new R();r.lang='es-MX';r.maxAlternatives=5;r.interimResults=false;var got=false;
  r.onresult=function(e){got=true;var a=[],res=e.results[0];for(var i=0;i<res.length;i++)a.push(res[i].transcript);cb(a);};
  r.onerror=function(e){if(!got){got=true;cb(null,e.error||'error');}};r.onend=function(){if(onState)onState(false);if(!got)cb(null,'no-speech');};
  if(onState)onState(true);r.start();return r;}catch(e){cb(null,'error');return null;}}
// Forgiving comparisons: no accents, punctuation or case.
function norm(s){return String(s||'').toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g,'').replace(/[¿?¡!.,;:…"“”()]/g,' ').replace(/\s+/g,' ').trim();}
function lev(a,b){var m=a.length,n=b.length,d=[];for(var i=0;i<=m;i++){d[i]=[i];}for(var j=0;j<=n;j++)d[0][j]=j;for(i=1;i<=m;i++)for(j=1;j<=n;j++)d[i][j]=Math.min(d[i-1][j]+1,d[i][j-1]+1,d[i-1][j-1]+(a[i-1]===b[j-1]?0:1));return d[m][n];}
function sim(a,b){a=norm(a);b=norm(b);if(!a||!b)return 0;return 1-lev(a,b)/Math.max(a.length,b.length);}
function bestSim(alts,target){var b=0,t='';(alts||[]).forEach(function(x){var s=sim(x,target);if(s>b){b=s;t=x;}});return {s:b,heard:t};}
function wantText(es){return es.replace(/…/g,'').replace(/\s*\(.*?\)\s*/g,' ').trim();}

// ── navigation ──
var tab='today',pgBack=null;
function go(t){tab=t;each('#nav button',function(b){b.classList.toggle('on',b.dataset.t===t);});window.scrollTo(0,0);({today:renderToday,learn:renderLearn,review:renderReview,speak:renderSpeak,chat:renderChat})[t]();}
each('#nav button',function(b){b.onclick=function(){go(b.dataset.t);};});
function page(title,html,opt){opt=opt||{};$('pgT').textContent=title;$('pgB').innerHTML=html;$('pgR').innerHTML=opt.right||'';$('pgFoot').innerHTML=opt.foot||'';$('pg').classList.add('on');$('pgB').scrollTop=0;hideFb();
 if(window.__pgClose&&window.__pgClose!==opt.onClose){try{window.__pgClose();}catch(e){}}window.__pgClose=opt.onClose||null;return $('pgB');}
function closePage(){if(window.__pgClose){try{window.__pgClose();}catch(e){}window.__pgClose=null;}try{speechSynthesis.cancel();}catch(e){}hideFb();$('pg').classList.remove('on');if(pgBack){var f=pgBack;pgBack=null;f();return;}go(tab);}
$('pgBack').onclick=closePage;
function sheet(h){$('sheet').innerHTML='<button class="x" id="shX">×</button>'+h;$('sheetW').classList.add('on');$('shX').onclick=closeSheet;}
function closeSheet(){$('sheetW').classList.remove('on');}
$('sheetW').onclick=function(e){if(e.target===$('sheetW'))closeSheet();};
function hideFb(){$('fb').className='fb';}
$('hSet').onclick=function(){settings();};
window.lumaBack=function(){if($('sheetW').classList.contains('on')){closeSheet();return true;}if($('pg').classList.contains('on')){closePage();return true;}if(tab!=='today'){go('today');return true;}return false;};

// ── Today ──
function streak(){var n=0,d=new Date(),k=dkey(d);if(!(db.days[k]&&db.days[k].xp))d.setDate(d.getDate()-1);for(;;){k=dkey(d);if(db.days[k]&&db.days[k].xp){n++;d.setDate(d.getDate()-1);}else break;}return n;}
function dueCount(){var n=0;for(var k in db.c)if(db.c[k].d<=dkey())n++;return n;}
function phraseOfDay(){var pool=ALL.slice(0,Math.max(3,Object.keys(db.done).length+3)).reduce(function(a,l){return a.concat(l.w);},[]);var d=new Date(),i=(d.getFullYear()*372+d.getMonth()*31+d.getDate())%pool.length;return pool[i];}
function renderToday(){var t=today(),goal=db.settings.goal,nl=nextLesson(),due=dueCount(),pod=phraseOfDay(),done=Object.keys(db.done).length,known=Object.keys(db.c).length;
 var h='<div class="hero"><small>FRASE DEL DÍA · PHRASE OF THE DAY</small><div class="es">'+esc(pod[0])+' <button class="say" id="tdSay" style="color:#fff">🔊</button></div><div class="en">'+esc(pod[1])+'</div></div>';
 h+='<div class="card"><div class="row"><div class="stat"><b>🔥 '+streak()+'</b><span>day streak</span></div><div class="stat"><b>'+t.xp+'/'+goal+'</b><span>XP today</span></div><div class="stat"><b>'+known+'</b><span>words learned</span></div></div><div class="bar" style="margin-top:10px"><i style="width:'+Math.min(100,Math.round(t.xp/goal*100))+'%"></i></div></div>';
 if(nl){var u=C.U[nl.unit];h+='<div class="card"><h3>📘 Next lesson<small>Unit '+(nl.unit+1)+' · '+esc(u.t)+'</small></h3><div style="font:900 20px system-ui">'+u.ic+' '+esc(nl.t)+'</div><div class="sm mut" style="margin:4px 0 12px">'+nl.w.length+' new words and phrases · a short conversation · about 8 minutes</div><button class="btn full" id="tdNext">'+(done?'Continue':'Start lesson 1')+'</button></div>';}
 else h+='<div class="card"><h3>🏆 Course complete!</h3><div class="sm mut">Keep it fresh with reviews, role-plays and conversations with Luma.</div></div>';
 h+='<div class="card"><h3>🔁 Review<small>'+due+' due</small></h3><div class="sm mut">Words come back just before you’d forget them.</div><button class="btn sec full" id="tdRev" style="margin-top:10px"'+(due?'':' disabled')+'>'+(due?'Review '+due+' words':'Nothing due — great job')+'</button></div>';
 h+='<div class="row"><button class="btn sec grow" id="tdSpeak">🎤 Speaking drill</button><button class="btn sec grow" id="tdChat">💬 Talk with Luma</button></div><button class="btn sec full" id="tdHf" style="margin-top:8px">🎧 Hands-free practice</button>';
 var cu=nl?nl.unit:C.U.length-1,cn=C.CULTURE&&C.CULTURE[cu];if(cn&&!db.cul[cu])h+='<div class="card" style="margin-top:12px"><h3>🌎 Cultural moment<small>Unit '+(cu+1)+'</small></h3><div style="font-weight:800">'+esc(cn[0])+'</div><div class="sm mut" style="margin:4px 0 8px">'+esc(cn[1].split('. ')[0])+'.</div><button class="btn sec sm" id="tdCul">Read more</button></div>';
 if(db.oldXp&&!db.oldSeen)h+='<div class="card" style="margin-top:12px"><h3>✨ Luma was rebuilt</h3><div class="sm mut">A real course now: 13 units, speaking practice, spaced review and an AI conversation partner. Your old notes were kept (⚙︎ → Notes).</div><button class="btn sec sm" id="tdOld" style="margin-top:8px">Got it</button></div>';
 $('main').innerHTML=h;
 $('tdSay').onclick=function(){sayEs(pod[0]);};if($('tdNext'))$('tdNext').onclick=function(){openLesson(nl.id);};
 $('tdRev').onclick=function(){review();};$('tdHf').onclick=function(){handsFree();};if($('tdCul'))$('tdCul').onclick=function(){culture(cu);};$('tdSpeak').onclick=function(){drill();};$('tdChat').onclick=function(){go('chat');};
 if($('tdOld'))$('tdOld').onclick=function(){db.oldSeen=1;save();renderToday();};}

// ── Learn ──
function renderLearn(){var h='';C.U.forEach(function(u,ui){var n=u.ls.filter(function(l){return db.done[l.id];}).length;
  h+='<h2 class="sec">Unit '+(ui+1)+' · '+esc(u.t)+'</h2><div class="card"><div class="bar" style="margin-bottom:6px"><i style="width:'+Math.round(n/u.ls.length*100)+'%"></i></div>'+
   u.ls.map(function(l){var d=db.done[l.id];return '<div class="li'+(d?' done':'')+'" data-l="'+l.id+'"><div class="ic">'+(d?'✅':u.ic)+'</div><div class="grow"><div class="t">'+esc(l.t)+'</div><div class="s">'+l.id+' · '+l.w.length+' words</div></div><div class="r">'+(d?d.score+'%':'›')+'</div></div>';}).join('')+
   (C.CULTURE&&C.CULTURE[ui]?'<div class="li" data-cu="'+ui+'"><div class="ic">🌎</div><div class="grow"><div class="t">Culture: '+esc(C.CULTURE[ui][0])+'</div><div class="s">'+(db.cul[ui]?'Read':'A short cultural note')+'</div></div><div class="r">›</div></div>':'')+'</div>';});
 $('main').innerHTML=h;each('[data-l]',function(el){el.onclick=function(){openLesson(el.dataset.l);};});each('[data-cu]',function(el){el.onclick=function(){culture(+el.dataset.cu);};});}
function culture(ui){var c=C.CULTURE[ui],u=C.U[ui];db.cul[ui]=1;save();
 page('🌎 Culture · Unit '+(ui+1),'<div class="card"><h3>'+u.ic+' '+esc(c[0])+'</h3><div style="line-height:1.6">'+esc(c[1])+'</div></div><div class="card"><h3>Try saying it</h3><div class="wl"><button class="say" id="cuSay">🔊</button><div class="grow"><div class="es">'+esc(c[2][0])+'</div><div class="en">'+esc(c[2][1])+'</div></div><button class="say" id="cuSlow">🐢</button>'+(hasStt()?'<button class="say" id="cuMic">🎤</button>':'')+'</div><div class="sm mut" id="cuR"></div></div>'+
  '<div class="row">'+(ui>0?'<button class="btn sec grow" id="cuPrev">‹ Unit '+ui+'</button>':'')+(ui<C.CULTURE.length-1?'<button class="btn sec grow" id="cuNext">Unit '+(ui+2)+' ›</button>':'')+'</div>');
 $('cuSay').onclick=function(){sayEs(c[2][0]);};$('cuSlow').onclick=function(){sayEs(c[2][0],true);};
 if($('cuMic'))$('cuMic').onclick=function(){$('cuR').textContent='Listening…';listen(function(alts){var r=bestSim(alts,wantText(c[2][0]));$('cuR').textContent=alts?(r.s>=0.72?'✅ ':'🔁 ')+'Heard: “'+(r.heard||'')+'” · '+Math.round(r.s*100)+'% match':'Didn’t catch that, try again.';});};
 if($('cuPrev'))$('cuPrev').onclick=function(){culture(ui-1);};if($('cuNext'))$('cuNext').onclick=function(){culture(ui+1);};}
function md(s){return s.split('\n').map(function(ln){var x=esc(ln).replace(/\*\*(.+?)\*\*/g,'<b>$1</b>').replace(/\*(.+?)\*/g,'<i>$1</i>');if(/^## /.test(ln))return '<h4>'+x.slice(3)+'</h4>';if(/^&gt; /.test(x))return '<div class="tip">💡 '+x.slice(5)+'</div>';return x?'<p>'+x+'</p>':'';}).join('');}
function openLesson(id){var l=lesson(id);
 var h='<div class="lesson">'+md(l.tip)+'</div><h2 class="sec">New words and phrases</h2><div class="card">'+l.w.map(function(w,i){return '<div class="wl"><button class="say" data-s="'+i+'">🔊</button><div class="grow"><div class="es">'+esc(w[0])+'</div><div class="en">'+esc(w[1])+'</div></div><button class="say" data-sl="'+i+'" title="slowly">🐢</button></div>';}).join('')+'</div>'+
  '<h2 class="sec">Conversation</h2><div class="card">'+l.d.map(function(x){return '<div class="dl"><small>'+(x[0]==='A'?'👤 THEM':'🙂 YOU')+'</small><div style="font-weight:800">'+esc(x[1])+' <button class="say" data-d="'+esc(x[1])+'">🔊</button></div><div class="sm mut">'+esc(x[2])+'</div></div>';}).join('')+'</div>'+
  '<button class="btn full" id="lsGo" style="font-size:17px">▶ Practice ('+(db.done[id]?'again':'about 15 exercises')+')</button><button class="btn sec full" id="lsRole" style="margin-top:8px">🎭 Role-play the conversation</button>';
 page(l.id+' · '+l.t,h);each('[data-s]',function(b){b.onclick=function(){sayEs(l.w[+b.dataset.s][0]);};});each('[data-sl]',function(b){b.onclick=function(){sayEs(l.w[+b.dataset.sl][0],true);};});
 each('[data-d]',function(b){b.onclick=function(){sayEs(b.dataset.d);};});$('lsGo').onclick=function(){practice(l);};$('lsRole').onclick=function(){pgBack=function(){openLesson(id);};roleplay(l);};}
// ── Lesson practice: a mix of exercise types ──
function practice(l){var W=l.w,Q=[],types=['pickEn','pickEs','listen'];
 W.forEach(function(w,i){Q.push({k:types[i%3],w:w});});
 shuffle(W).slice(0,2).forEach(function(w){Q.push({k:'type',w:w});});
 shuffle(W.filter(function(w){return w[0].split(' ').length<=6;})).slice(0,2).forEach(function(w){Q.push({k:'speak',w:w});});
 l.d.filter(function(x){var n=x[1].split(' ').length;return n>=3&&n<=10;}).slice(0,2).forEach(function(x){Q.push({k:'build',line:x});});
 Q=shuffle(Q);Q.splice(Math.min(6,Q.length),0,{k:'match',ws:shuffle(W).slice(0,5)});
 var total=Q.length,pos=0,firstTry=0,missed={};
 function others(field,w,n){var seen={},pool=W.concat(ALL.indexOf(l)>0?ALL[ALL.indexOf(l)-1].w:ALL[1].w);seen[w[field]]=1;return shuffle(pool).filter(function(x){if(seen[x[field]])return false;seen[x[field]]=1;return true;}).slice(0,n||3);}
 function next(){hideFb();if(!Q.length){finish();return;}var q=Q.shift();pos++;show(q);}
 function bar(){return '<div class="prog"><i style="width:'+Math.round((pos-1)/total*100)+'%"></i></div>';}
 function result(ok,q,answer,extra){var fb=$('fb');if(ok&&!missed[JSON.stringify(q)])firstTry++;if(!ok){missed[JSON.stringify(q)]=1;Q.push(q);total++;}
  fb.className='fb on '+(ok?'ok':'bad');fb.innerHTML='<b>'+(ok?['¡Muy bien!','¡Excelente!','¡Perfecto!','¡Eso es!'][Math.floor(Math.random()*4)]:'Not quite')+'</b>'+(answer?'<div>'+(ok?'':'Correct answer: ')+'<b style="display:inline;font-size:16px">'+esc(answer)+'</b></div>':'')+(extra?'<div class="sm" style="margin-top:4px">'+extra+'</div>':'')+'<button class="btn '+(ok?'teal':'')+' full" id="fbGo" style="margin-top:10px">Continue</button>';
  $('fbGo').onclick=next;}
 function show(q){var h=bar(),w=q.w;
  if(q.k==='pickEn'){var opts=shuffle([w].concat(others(1,w)));h+='<div class="qsub">What does this mean?</div><div class="q">'+esc(w[0])+' <button class="say" id="qs">🔊</button></div>'+opts.map(function(o,i){return '<button class="opt" data-o="'+i+'">'+esc(o[1])+'</button>';}).join('');
   page(l.t,h);if(db.settings.autoplay)sayEs(w[0]);$('qs').onclick=function(){sayEs(w[0]);};
   each('[data-o]',function(b){b.onclick=function(){if($('fb').classList.contains('on'))return;var o=opts[+b.dataset.o],ok=o===w;b.classList.add(ok?'ok':'bad');result(ok,q,ok?null:w[1]);};});}
  else if(q.k==='pickEs'||q.k==='listen'){var opts2=shuffle([w].concat(others(0,w)));
   h+=q.k==='listen'?'<div class="qsub">Listen and choose what you hear</div><button class="big-mic" id="qs" style="background:var(--teal)">🔊</button><div class="sm mut" style="text-align:center;margin-bottom:8px"><a id="qslow" style="color:var(--teal)">🐢 slowly</a></div>':'<div class="qsub">How do you say it in Spanish?</div><div class="q">'+esc(w[1])+'</div>';
   h+=opts2.map(function(o,i){return '<button class="opt" data-o="'+i+'">'+esc(o[0])+'</button>';}).join('');page(l.t,h);
   if(q.k==='listen'){sayEs(w[0]);$('qs').onclick=function(){sayEs(w[0]);};$('qslow').onclick=function(){sayEs(w[0],true);};}
   each('[data-o]',function(b){b.onclick=function(){if($('fb').classList.contains('on'))return;var o=opts2[+b.dataset.o],ok=o===w;b.classList.add(ok?'ok':'bad');sayEs(w[0]);result(ok,q,ok?(q.k==='listen'?w[1]:null):w[0]);};});}
  else if(q.k==='type'){h+='<div class="qsub">Type it in Spanish</div><div class="q">'+esc(w[1])+'</div><input id="qi" autocomplete="off" autocapitalize="none" placeholder="Escribe aquí…" style="font-size:19px"><div class="sm mut" style="margin-top:6px">Accents and punctuation are optional.</div><button class="btn full" id="qc" style="margin-top:12px">Check</button>';
   page(l.t,h);var qi=$('qi');qi.focus();function chk(){if($('fb').classList.contains('on'))return;var v=qi.value,t=wantText(w[0]),ok=norm(v)===norm(t)||sim(v,t)>=0.9;var exact=v.trim().replace(/[¿?¡!.]/g,'')===t.replace(/[¿?¡!.]/g,'');sayEs(w[0]);
     result(ok,q,w[0],ok&&!exact?'Written exactly: '+esc(w[0]):'');}
   $('qc').onclick=chk;qi.onkeydown=function(e){if(e.key==='Enter')chk();};}
  else if(q.k==='speak'){h+='<div class="qsub">Say it out loud</div><div class="q">'+esc(w[0])+' <button class="say" id="qs">🔊</button></div><div class="mut">'+esc(w[1])+'</div><button class="big-mic" id="qm">🎤</button><div id="qr" class="sm mut" style="text-align:center">Tap the microphone and speak</div><div class="row" style="justify-content:center;margin-top:10px"><button class="btn sec sm" id="qskip">I can’t speak now</button></div>';
   page(l.t,h);$('qs').onclick=function(){sayEs(w[0]);};sayEs(w[0]);
   $('qskip').onclick=function(){Q=Q.filter(function(x){return x.k!=='speak';});total=Math.max(pos,total-1);result(true,q,null,'Speaking skipped for this lesson.');};
   $('qm').onclick=function(){var btn=this;if(!hasStt()){result(true,q,w[0],'Speech recognition isn’t available here: say it aloud and compare with the audio.');return;}
     $('qr').textContent='Listening…';listen(function(alts,err){if(!alts){$('qr').textContent=err==='no-speech'?'I didn’t hear anything. Tap and try again.':err==='not-allowed'?'Allow the microphone for Luma in your phone settings.':'Couldn’t listen ('+err+'). Try again.';return;}
       var b=bestSim(alts,wantText(w[0])),ok=b.s>=0.72;result(ok,q,ok?null:w[0],'I heard: “'+esc(b.heard)+'” · '+Math.round(b.s*100)+'% match'+(ok?'':' — listen again and try once more'));},function(on){btn.classList.toggle('rec',on);});};}
  else if(q.k==='build'){var x=q.line,toks=x[1].split(' '),extra=shuffle(l.w.map(function(v){return v[0].split(' ')[0];}).filter(function(t){return toks.indexOf(t)<0;})).slice(0,2),bank=shuffle(toks.concat(extra)),picked=[];
   h+='<div class="qsub">Put the Spanish in order</div><div class="q" style="font-size:19px">'+esc(x[2])+'</div><div class="tiles" id="qt"></div><div class="bank" id="qb"></div><button class="btn full" id="qc" style="margin-top:14px">Check</button>';page(l.t,h);
   function draw(){$('qt').innerHTML=picked.map(function(i,k){return '<button class="tile" data-k="'+k+'">'+esc(bank[i])+'</button>';}).join('');$('qb').innerHTML=bank.map(function(t,i){return '<button class="tile'+(picked.indexOf(i)>=0?' used':'')+'" data-i="'+i+'">'+esc(t)+'</button>';}).join('');
    each('#qb .tile',function(b){b.onclick=function(){picked.push(+b.dataset.i);draw();};});each('#qt .tile',function(b){b.onclick=function(){picked.splice(+b.dataset.k,1);draw();};});}
   draw();$('qc').onclick=function(){if($('fb').classList.contains('on'))return;var got=picked.map(function(i){return bank[i];}).join(' '),ok=norm(got)===norm(x[1]);sayEs(x[1]);result(ok,q,ok?null:x[1]);};}
  else if(q.k==='match'){var ws=q.ws,cards=shuffle(ws.map(function(v,i){return {t:v[0],k:i,es:1};})).concat(shuffle(ws.map(function(v,i){return {t:v[1],k:i};}))),sel=null,left=ws.length,err=0;
   h+='<div class="qsub">Match the pairs</div><div class="pairs" id="qp"></div>';page(l.t,h);
   var L=cards.slice(0,ws.length),R=cards.slice(ws.length),grid=[];for(var i=0;i<ws.length;i++){grid.push(L[i],R[i]);}
   $('qp').innerHTML=grid.map(function(c,i){return '<button data-i="'+i+'">'+esc(c.t)+'</button>';}).join('');
   each('#qp button',function(b){b.onclick=function(){var c=grid[+b.dataset.i];if(c.es)sayEs(c.t);if(sel===null){sel=+b.dataset.i;b.classList.add('sel');return;}var a=grid[sel],ab=document.querySelector('#qp [data-i="'+sel+'"]');
     if(a!==c&&a.k===c.k&&!!a.es!==!!c.es){ab.classList.add('gone');b.classList.add('gone');left--;sel=null;if(!left){if(err>=2)missed[JSON.stringify(q)]=1;result(true,q,null,err?err+' mismatch'+(err>1?'es':''):'');}}
     else{err++;ab.classList.add('bad');b.classList.add('bad');var s=sel;sel=null;setTimeout(function(){ab.classList.remove('bad','sel');b.classList.remove('bad');},450);}};});}}
 function finish(){var score=Math.round(firstTry/Math.max(1,total)*100),prev=db.done[l.id];db.done[l.id]={at:Date.now(),score:Math.max(score,prev?prev.score:0)};
  l.w.forEach(function(w){if(!db.c[w[0]])db.c[w[0]]={e:2.5,i:0,d:addDays(dkey(),1),r:0};});addXp(prev?8:15+Math.round(score/10));
  page(l.t,'<div style="text-align:center;padding-top:24px"><div style="font-size:60px">'+(score>=80?'🎉':'👍')+'</div><div style="font:900 26px system-ui;margin:8px 0">¡Lección completa!</div><div class="mut">'+score+'% right the first time · +'+(prev?8:15+Math.round(score/10))+' XP</div>'+
   '<div class="card" style="margin-top:18px;text-align:left"><h3>Next steps</h3><button class="btn sec full" id="fnRole">🎭 Role-play the conversation</button>'+(nextLesson()?'<button class="btn full" id="fnNext" style="margin-top:8px">Next lesson: '+esc(nextLesson().t)+' ›</button>':'')+'<button class="btn sec full" id="fnDone" style="margin-top:8px">Done</button></div></div>');
  $('fnRole').onclick=function(){roleplay(l);};if($('fnNext'))$('fnNext').onclick=function(){openLesson(nextLesson().id);};$('fnDone').onclick=function(){pgBack=null;closePage();};}
 next();}

// ── Role-play: the app speaks their lines, you say yours ──
function roleplay(l,role){role=role||'B';var i=0,score=0,mine=l.d.filter(function(x){return x[0]===role;}).length;
 function draw(){var h='<div class="chips" style="margin-bottom:10px"><span class="chip'+(role==='B'?' on':'')+'" data-r="B">I am 🙂 (second speaker)</span><span class="chip'+(role==='A'?' on':'')+'" data-r="A">I am 👤 (first speaker)</span></div>';
  l.d.slice(0,i).forEach(function(x){h+='<div class="dl'+(x[0]===role?' me':'')+'"><small>'+(x[0]===role?'YOU':'THEM')+'</small><div style="font-weight:800">'+esc(x[1])+'</div><div class="sm mut">'+esc(x[2])+'</div></div>';});
  if(i<l.d.length){var x=l.d[i];if(x[0]===role){h+='<div class="card" style="border-color:rgba(255,138,92,.5)"><div class="sm mut">Your turn — say in Spanish:</div><div style="font:800 18px system-ui;margin:4px 0">'+esc(x[2])+'</div><div id="rpHint" class="sm" style="color:var(--teal);cursor:pointer">👁 Show the Spanish</div><button class="big-mic" id="rpMic">🎤</button><div id="rpR" class="sm mut" style="text-align:center"></div><div class="row" style="justify-content:center;margin-top:8px"><button class="btn sec sm" id="rpSkip">Skip</button></div></div>';}}
  else h+='<div class="card" style="text-align:center"><div style="font-size:40px">🎭</div><b>Conversation finished!</b><div class="sm mut">'+score+' of '+mine+' lines said well</div><button class="btn full" id="rpAgain" style="margin-top:10px">Swap roles and go again</button></div>';
  page('Role-play · '+l.t,h);each('[data-r]',function(c){c.onclick=function(){role=c.dataset.r;i=0;score=0;mine=l.d.filter(function(x){return x[0]===role;}).length;draw();step();};});
  if($('rpAgain'))$('rpAgain').onclick=function(){role=role==='A'?'B':'A';i=0;score=0;mine=l.d.filter(function(x){return x[0]===role;}).length;draw();step();};
  if($('rpHint'))$('rpHint').onclick=function(){this.textContent=l.d[i][1];sayEs(l.d[i][1]);};
  if($('rpSkip'))$('rpSkip').onclick=function(){i++;draw();step();};
  if($('rpMic'))$('rpMic').onclick=function(){var btn=this,x=l.d[i];if(!hasStt()){$('rpR').textContent='Speech recognition isn’t available here.';return;}$('rpR').textContent='Listening…';
    listen(function(alts,err){if(!alts){$('rpR').textContent='Didn’t catch that — tap and try again.';return;}var b=bestSim(alts,x[1]);if(b.s>=0.65){score++;addXp(2);$('rpR').innerHTML='✅ “'+esc(b.heard)+'”';setTimeout(function(){i++;draw();step();},900);}else $('rpR').innerHTML='I heard “'+esc(b.heard)+'”. Try again, or tap 👁 to see the Spanish.';},function(on){btn.classList.toggle('rec',on);});};
  var b=$('pgB');b.scrollTop=b.scrollHeight;}
 function step(){if(i<l.d.length&&l.d[i][0]!==role){var x=l.d[i];sayEs(x[1]);setTimeout(function(){i++;draw();step();},Math.max(1600,x[1].length*85));}}
 draw();step();}

// ── Review (spaced repetition) ──
function renderReview(){var due=dueCount(),known=Object.keys(db.c),strong=known.filter(function(k){return db.c[k].i>=21;}).length;
 var h='<div class="card"><h3>🔁 Your words<small>'+known.length+' learned</small></h3><div class="row"><div class="stat"><b>'+due+'</b><span>due now</span></div><div class="stat"><b>'+(known.length-strong)+'</b><span>learning</span></div><div class="stat"><b>'+strong+'</b><span>strong</span></div></div>'+
  '<button class="btn full" id="rvGo" style="margin-top:12px"'+(due?'':' disabled')+'>'+(due?'▶ Review '+Math.min(due,30)+' words':'Nothing due right now')+'</button><button class="btn sec full" id="rvAll" style="margin-top:8px"'+(known.length?'':' disabled')+'>🔀 Practise any 15</button></div>';
 if(!known.length)h+='<div class="card sm mut">Finish a lesson and its words join your review deck. They come back after 1 day, then longer and longer as you remember them.</div>';
 else{h+='<h2 class="sec">All learned words</h2><div class="card">'+known.slice().reverse().slice(0,80).map(function(k){var w=WORDS[k]||{es:k,en:''},s=db.c[k];return '<div class="wl"><button class="say" data-s="'+esc(k)+'">🔊</button><div class="grow"><div class="es">'+esc(k)+'</div><div class="en">'+esc(w.en)+'</div></div><span class="sm mut">'+(s.d<=dkey()?'due':s.i+'d')+'</span></div>';}).join('')+'</div>';}
 $('main').innerHTML=h;$('rvGo').onclick=function(){review();};$('rvAll').onclick=function(){review(shuffle(Object.keys(db.c)).slice(0,15));};each('[data-s]',function(b){b.onclick=function(){sayEs(b.dataset.s);};});}
function review(list){var q=list||shuffle(Object.keys(db.c).filter(function(k){return db.c[k].d<=dkey();})).slice(0,30),n=q.length,done=0;if(!n){toast('Nothing to review');return;}
 function next(){if(!q.length){addXp(Math.min(20,5+done));page('Review','<div style="text-align:center;padding-top:30px"><div style="font-size:54px">✨</div><div style="font:900 22px system-ui;margin:8px 0">¡Buen trabajo!</div><div class="mut">'+n+' words reviewed</div><button class="btn full" id="rvD" style="margin-top:18px">Done</button></div>');$('rvD').onclick=closePage;return;}
  var k=q.shift(),w=WORDS[k]||{es:k,en:'?'},mode=['es','en','ear'][Math.floor(Math.random()*3)],shown=false;
  var front=mode==='es'?'<div class="q">'+esc(w.es)+'</div><div class="qsub">What does it mean?</div>':mode==='en'?'<div class="q">'+esc(w.en)+'</div><div class="qsub">Say it in Spanish (out loud or in your head)</div>':'<button class="big-mic" id="rvE" style="background:var(--teal)">🔊</button><div class="qsub" style="text-align:center">What did you hear?</div>';
  page('Review','<div class="prog"><i style="width:'+Math.round(done/n*100)+'%"></i></div>'+front+'<div id="rvB"></div><button class="btn full" id="rvShow" style="margin-top:20px">Show answer</button>');
  if(mode!=='en')sayEs(w.es);if($('rvE'))$('rvE').onclick=function(){sayEs(w.es);};
  $('rvShow').onclick=function(){if(shown)return;shown=true;this.style.display='none';if(mode==='en')sayEs(w.es);
   $('rvB').innerHTML='<div class="card" style="margin-top:14px"><div style="font:900 20px system-ui">'+esc(w.es)+' <button class="say" id="rvS">🔊</button></div><div class="mut">'+esc(w.en)+'</div></div><div class="row"><button class="btn sec grow" data-g="0" style="background:#4a1f1f">Again</button><button class="btn sec grow" data-g="1">Good</button><button class="btn teal grow" data-g="2">Easy</button></div>';
   $('rvS').onclick=function(){sayEs(w.es);};
   each('[data-g]',function(b){b.onclick=function(){var g=+b.dataset.g,s=db.c[k];if(g===0){s.e=Math.max(1.3,s.e-0.2);s.i=0;s.d=dkey();q.splice(Math.min(3,q.length),0,k);}else{s.i=s.i?Math.round(s.i*s.e*(g===2?1.3:1)):(g===2?4:1);if(g===2)s.e+=0.1;s.d=addDays(dkey(),s.i);s.r++;done++;}today().rev++;save();next();};});};}
 next();}

// ── Speak tab ──
function renderSpeak(){var h='<div class="card"><h3>🎤 Speaking practice</h3><div class="sm mut">Luma listens through the phone’s speech recognition and tells you how close you were. Nothing is recorded or saved.</div></div>'+
  '<div class="card"><div class="li" id="spDrill"><div class="ic">⚡</div><div class="grow"><div class="t">Speaking drill</div><div class="s">Say 10 phrases from your lessons</div></div><div class="r">›</div></div>'+
  '<div class="li" id="spRole"><div class="ic">🎭</div><div class="grow"><div class="t">Role-play a conversation</div><div class="s">Luma speaks one part, you speak the other</div></div><div class="r">›</div></div>'+
  '<div class="li" id="spHf"><div class="ic">🎧</div><div class="grow"><div class="t">Hands-free practice</div><div class="s">Listen and answer out loud, no tapping (walking, driving, chores)</div></div><div class="r">›</div></div>'+
  '<div class="li" id="spSounds"><div class="ic">👄</div><div class="grow"><div class="t">Pronunciation guide</div><div class="s">The sounds of Latin American Spanish</div></div><div class="r">›</div></div>'+
  '<div class="li" id="spBook"><div class="ic">📒</div><div class="grow"><div class="t">Phrasebook</div><div class="s">Every phrase in the course, tap to hear</div></div><div class="r">›</div></div></div>';
 $('main').innerHTML=h;$('spDrill').onclick=function(){drill();};$('spSounds').onclick=sounds;$('spHf').onclick=function(){handsFree();};$('spBook').onclick=phrasebook;
 $('spRole').onclick=function(){var avail=ALL.filter(function(l){return db.done[l.id];});if(!avail.length)avail=ALL.slice(0,3);
  page('Role-play','<div class="sm mut" style="margin-bottom:8px">Pick a conversation'+(Object.keys(db.done).length?' from your lessons':' (finish lessons to unlock more)')+'.</div><div class="card">'+avail.map(function(l){return '<div class="li" data-l="'+l.id+'"><div class="ic">'+C.U[l.unit].ic+'</div><div class="grow"><div class="t">'+esc(l.t)+'</div><div class="s">'+esc(l.d[0][1])+'</div></div><div class="r">›</div></div>';}).join('')+'</div>');
  each('[data-l]',function(el){el.onclick=function(){pgBack=function(){$('spRole').click();};roleplay(lesson(el.dataset.l));};});};}

// ── Hands-free practice: Luma says the English, pauses for you to answer out loud, then says the Spanish ──
function hfPool(src){var learned=ALL.filter(function(l){return db.done[l.id];});
 if(src==='unit'){var nl=nextLesson(),ui=nl?nl.unit:C.U.length-1;return C.U[ui].ls.reduce(function(a,l){return a.concat(l.w);},[]);}
 if(src==='all')return ALL.reduce(function(a,l){return a.concat(l.w);},[]);
 if(!learned.length)learned=ALL.slice(0,3);return learned.reduce(function(a,l){return a.concat(l.w);},[]);}
function handsFree(){var s=db.settings;
 function chips(key,opts){return '<div class="chips" style="flex-wrap:wrap;overflow:visible">'+opts.map(function(o){return '<span class="chip'+(s[key]===o[0]?' on':'')+'" data-k="'+key+'" data-v="'+o[0]+'">'+o[1]+'</span>';}).join('')+'</div>';}
 var nl=nextLesson(),ui=nl?nl.unit:C.U.length-1;
 page('🎧 Hands-free practice','<div class="card"><div class="sm" style="line-height:1.5">Luma speaks a phrase, gives you a few seconds to say it out loud, then says the answer. Keep going as long as you like: no tapping, the screen stays on. Good for walks, drives and chores.</div></div>'+
  '<div class="card"><h3>Phrases</h3>'+chips('hfSrc',[['learned','From my lessons ('+hfPool('learned').length+')'],['unit','Unit '+(ui+1)+': '+esc(C.U[ui].t)],['all','Whole course']])+'</div>'+
  '<div class="card"><h3>Direction</h3>'+chips('hfDir',[['en','English → you say the Spanish'],['es','Spanish → you say the English'],['mix','Mixed']])+'</div>'+
  '<div class="card"><h3>Time to answer</h3>'+chips('hfGap',[[3,'3 s'],[5,'5 s'],[8,'8 s']])+'<label class="row sm" style="margin-top:10px;gap:8px"><input type="checkbox" id="hfTw" style="width:auto"'+(s.hfTwice?' checked':'')+'> Say the Spanish twice (second time slower)</label></div>'+
  '<button class="btn full" id="hfGo" style="font-size:17px">▶ Start</button>');
 each('[data-k]',function(c){c.onclick=function(){var v=c.dataset.v;s[c.dataset.k]=c.dataset.k==='hfGap'?+v:v;save();handsFree();};});
 $('hfTw').onchange=function(){s.hfTwice=this.checked;save();};
 $('hfGo').onclick=function(){hfRun();};}
function hfRun(){var s=db.settings,pool=hfPool(s.hfSrc),q=shuffle(pool),i=0,n=0,run={on:true,paused:false},cur=null;
 if(!pool.length){toast('No phrases yet');return;}
 function screen(on){try{window.AndroidApp&&AndroidApp.keepScreenOn&&AndroidApp.keepScreenOn(on);}catch(e){}}
 function say(t,lang,rate){return new Promise(function(res){var done=false;function fin(){if(!done){done=true;clearTimeout(to);res();}}
   var to=setTimeout(fin,1500+String(t).length*140/(rate||1));
   try{var sy=window.speechSynthesis;if(!sy){fin();return;}var u=new SpeechSynthesisUtterance(String(t).replace(/…/g,'...'));u.lang=lang;u.rate=rate||1;u.onend=fin;u.onerror=fin;sy.speak(u);}catch(e){fin();}});}
 function wait(ms){return new Promise(function(res){setTimeout(res,ms);});}
 function alive(tok){return run.on&&!run.paused&&tok===run.tok;}
 function draw(prompt,ans,show,dir){$('hfP').innerHTML='<small>'+(dir==='en'?'SAY IT IN SPANISH':'WHAT DOES IT MEAN?')+'</small><div class="q">'+esc(prompt)+'</div>';
  $('hfA').innerHTML=show?'<div class="es">'+esc(ans)+'</div>':'<div class="mut">…</div>';$('hfN').textContent=n+(n===1?' phrase':' phrases');}
 page('🎧 Hands-free','<div class="hf"><div id="hfP" class="hfp"></div><div id="hfA" class="hfa"></div><div class="sm mut" id="hfN" style="text-align:center;margin-top:12px"></div><div id="hfBar" class="bar" style="margin-top:14px"><i id="hfI" style="width:0"></i></div></div>',
  {foot:'<div class="row"><button class="btn sec grow" id="hfPause">⏸ Pause</button><button class="btn sec grow" id="hfSkip">⏭ Skip</button><button class="btn grow" id="hfStop">■ Stop</button></div>'});
 function stop(){if(!run.on)return;run.on=false;screen(false);try{speechSynthesis.cancel();}catch(e){}var x=Math.floor(n/5);if(x)addXp(x);if(n)toast('🎧 '+n+(n===1?' phrase':' phrases')+(x?' · +'+x+' XP':''));}
 window.__pgClose=stop;screen(true);
 async function step(){var tok=run.tok=Math.random();
  if(i>=q.length){q=shuffle(pool);i=0;}cur=q[i];var w=cur,dir=s.hfDir==='mix'?(Math.random()<0.5?'en':'es'):s.hfDir;
  var es=wantText(w[0]),en=w[1].replace(/\s*\(.*?\)\s*/g,' ').replace(/\s*\/\s*/g,' or ').trim(),prompt=dir==='en'?en:es,ans=dir==='en'?w[0]:w[1];
  draw(prompt,ans,false,dir);$('hfI').style.width='0';
  if(dir==='en')await say(en,'en-US',0.95);else await say(es,'es-MX',s.rate);if(!alive(tok))return;
  var gap=s.hfGap*1000,t0=Date.now();$('hfI').style.transition='width '+gap+'ms linear';requestAnimationFrame(function(){$('hfI').style.width='100%';});
  await wait(gap);$('hfI').style.transition='none';if(!alive(tok))return;
  draw(prompt,ans,true,dir);
  if(dir==='en'){await say(es,'es-MX',s.rate);if(!alive(tok))return;if(s.hfTwice){await wait(700);if(!alive(tok))return;await say(es,'es-MX',0.6);if(!alive(tok))return;}}
  else{await say(en,'en-US',0.95);if(!alive(tok))return;}
  n++;i++;$('hfN').textContent=n+(n===1?' phrase':' phrases');await wait(1200);if(!alive(tok))return;step();}
 $('hfPause').onclick=function(){if(!run.on)return;run.paused=!run.paused;this.textContent=run.paused?'▶ Resume':'⏸ Pause';
  if(run.paused){run.tok=0;try{speechSynthesis.cancel();}catch(e){}$('hfI').style.transition='none';$('hfI').style.width='0';}else step();};
 $('hfSkip').onclick=function(){if(!run.on)return;try{speechSynthesis.cancel();}catch(e){}i++;run.paused=false;$('hfPause').textContent='⏸ Pause';step();};
 $('hfStop').onclick=function(){stop();closePage();};
 step();}
function drill(){var pool=Object.keys(db.c);if(pool.length<5)pool=ALL.slice(0,3).reduce(function(a,l){return a.concat(l.w.map(function(w){return w[0];}));},[]);var q=shuffle(pool).slice(0,10),i=0,good=0;
 function show(){if(i>=q.length){addXp(good*2);page('Speaking drill','<div style="text-align:center;padding-top:30px"><div style="font-size:54px">🎤</div><div style="font:900 22px system-ui">'+good+' / '+q.length+'</div><div class="mut">phrases said clearly</div><button class="btn full" id="drA" style="margin-top:16px">Again</button></div>');$('drA').onclick=drill;return;}
  var k=q[i],w=WORDS[k]||{es:k,en:''};page('Speaking drill','<div class="prog"><i style="width:'+Math.round(i/q.length*100)+'%"></i></div><div class="qsub">Say it out loud</div><div class="q">'+esc(w.es)+' <button class="say" id="drS">🔊</button></div><div class="mut">'+esc(w.en)+'</div><button class="big-mic" id="drM">🎤</button><div id="drR" class="sm mut" style="text-align:center"></div><div class="row" style="justify-content:center;margin-top:10px"><button class="btn sec sm" id="drN">Next ›</button></div>');
  $('drS').onclick=function(){sayEs(w.es);};$('drN').onclick=function(){i++;show();};
  $('drM').onclick=function(){var btn=this;if(!hasStt()){$('drR').textContent='Speech recognition isn’t available here.';return;}$('drR').textContent='Listening…';
   listen(function(alts,err){if(!alts){$('drR').textContent='Didn’t catch that — try again.';return;}var b=bestSim(alts,wantText(w.es));
    if(b.s>=0.72){good++;$('drR').innerHTML='✅ “'+esc(b.heard)+'” · '+Math.round(b.s*100)+'%';setTimeout(function(){i++;show();},900);}else $('drR').innerHTML='I heard “'+esc(b.heard)+'” ('+Math.round(b.s*100)+'%). Listen 🔊 and try again.';},function(on){btn.classList.toggle('rec',on);});};}
 show();}
function sounds(){page('Pronunciation guide','<div class="sm mut" style="margin-bottom:10px">Tap an example to hear it, then the 🎤 to try it yourself.</div>'+C.SOUNDS.map(function(s,i){return '<div class="card"><h3>'+esc(s[0])+'</h3><div class="sm" style="line-height:1.5">'+esc(s[1])+'</div><div class="row" style="margin-top:8px">'+s[2].split(', ').map(function(w){return '<span class="chip" data-w="'+esc(w)+'">🔊 '+esc(w)+'</span>';}).join('')+'<button class="btn sec sm" data-m="'+i+'">🎤</button></div><div class="sm mut" id="snR'+i+'"></div></div>';}).join(''));
 each('[data-w]',function(c){c.onclick=function(){sayEs(c.dataset.w,true);};});
 each('[data-m]',function(b){b.onclick=function(){var i=+b.dataset.m,words=C.SOUNDS[i][2].split(', '),w=words[Math.floor(Math.random()*words.length)];$('snR'+i).textContent='Say: “'+w+'”…';
   listen(function(alts){if(!alts){$('snR'+i).textContent='Didn’t catch that.';return;}var r=bestSim(alts,w);$('snR'+i).innerHTML=(r.s>=0.75?'✅ ':'↻ ')+'“'+esc(w)+'” — I heard “'+esc(r.heard)+'”';},function(on){b.textContent=on?'…':'🎤';});};});}
function phrasebook(){var q='';function draw(){var h='<input id="pbQ" placeholder="Search English or Spanish" value="'+esc(q)+'" style="margin-bottom:10px">';
  C.U.forEach(function(u){var items=[];u.ls.forEach(function(l){l.w.forEach(function(w){if(!q||norm(w[0]+' '+w[1]).indexOf(norm(q))>=0)items.push(w);});});if(!items.length)return;
   h+='<h2 class="sec">'+u.ic+' '+esc(u.t)+'</h2><div class="card">'+items.map(function(w){return '<div class="wl"><button class="say" data-s="'+esc(w[0])+'">🔊</button><div class="grow"><div class="es">'+esc(w[0])+'</div><div class="en">'+esc(w[1])+'</div></div></div>';}).join('')+'</div>';});
  page('Phrasebook',h);var inp=$('pbQ');inp.oninput=function(){q=this.value;var p=this.selectionStart;draw();var n=$('pbQ');n.focus();n.setSelectionRange(p,p);};each('[data-s]',function(b){b.onclick=function(){sayEs(b.dataset.s);};});}
 draw();}

// ── Chat with Luma (AI) ──
var SCEN=[['free','💬','Free conversation','Talk about anything: your day, running, family, travel plans.','You are a friendly conversation partner.'],
 ['cafe','☕','At a café','Order drinks and a snack.','You are a waiter at a small café in Mexico City. Start by greeting the customer and asking what they would like.'],
 ['hotel','🏨','Hotel check-in','Check in, ask about breakfast and wifi.','You are a hotel receptionist in Oaxaca. The learner is arriving to check in.'],
 ['directions','🧭','Asking for directions','Find the market, a pharmacy, the station.','You are a helpful local on a street in Guadalajara. The learner is lost and will ask for directions.'],
 ['market','🛍','At the market','Buy fruit, ask prices, bargain politely.','You are a cheerful fruit and vegetable seller at a market in Lima, Peru.'],
 ['doctor','🩺','At the pharmacy','Explain a small health problem.','You are a pharmacist in Bogotá. The learner needs help with a minor health problem.'],
 ['taxi','🚕','Taxi ride','Give an address, ask the price and time.','You are a friendly taxi driver in Mexico City who likes to chat.'],
 ['friend','🤝','Meeting someone new','Introduce yourself, talk about family and hobbies.','You are a friendly person the learner just met at a church event in Texas. You are from Guatemala.']];
function aiKey(){try{if(window.AndroidApp&&AndroidApp.getSecret)return AndroidApp.getSecret('luma_ai')||'';}catch(e){}try{return sessionStorage.getItem('luma_ai_secret')||'';}catch(e){return '';}}
function setAiKey(v){try{if(window.AndroidApp&&AndroidApp.setSecret){AndroidApp.setSecret('luma_ai',v);return;}}catch(e){}try{sessionStorage.setItem('luma_ai_secret',v);}catch(e){}}
function renderChat(){var h='<div class="card"><h3>💬 Talk with Luma</h3><div class="sm mut">Practise real conversations with an AI partner who speaks simple Latin American Spanish, plays a role, and gently corrects you in English. Type or speak 🎤.</div>'+
  (aiKey()?'':'<div class="tip" style="margin-top:10px">To turn this on, add an Anthropic API key in ⚙︎ Settings → AI conversation. It’s stored only in this app on your phone and never included in backups.</div><button class="btn full" id="chKey" style="margin-top:6px">Add my key</button>')+'</div>';
 h+='<div class="card">'+SCEN.map(function(s){var c=db.chat[s[0]];return '<div class="li" data-c="'+s[0]+'"><div class="ic">'+s[1]+'</div><div class="grow"><div class="t">'+s[2]+'</div><div class="s">'+s[3]+'</div></div><div class="r">'+(c&&c.length?c.length+' msgs':'›')+'</div></div>';}).join('')+'</div>';
 $('main').innerHTML=h;if($('chKey'))$('chKey').onclick=function(){settings();};each('[data-c]',function(el){el.onclick=function(){if(!aiKey()){toast('Add your AI key first (⚙︎ Settings)');settings();return;}chat(el.dataset.c);};});}
function sysPrompt(s){var learned=ALL.filter(function(l){return db.done[l.id];}).map(function(l){return l.t;}).slice(-12).join(', ')||'greetings and basic phrases';
 return 'You are Luma, a warm, encouraging Spanish conversation partner for Michael, an adult American learner (retired, a distance runner, a Christian, married to Cindy) who knows some basics (about A1–A2). '+s[4]+
  ' Speak ONLY simple Latin American Spanish (Mexican-neutral, use usted unless he uses tú, never vosotros). Keep each reply to 1–3 short sentences and usually end with a simple question so the conversation continues. Topics he has studied: '+learned+'.\n'+
  'Always answer in exactly this format, three lines:\nES: <your reply in Spanish>\nEN: <its English translation>\nTIP: <one short, friendly note in English about Michael\'s last message: correct one mistake (show the corrected Spanish), or praise something he did well, or suggest a useful word. If it is the very first message, write a tip for how to answer.>';}
function parseAi(t){var es=(t.match(/ES:\s*([\s\S]*?)(?:\n\s*EN:|$)/)||[])[1],en=(t.match(/EN:\s*([\s\S]*?)(?:\n\s*TIP:|$)/)||[])[1],tip=(t.match(/TIP:\s*([\s\S]*)$/)||[])[1];return {es:(es||t).trim(),en:(en||'').trim(),tip:(tip||'').trim()};}
function askAi(s,msgs){var model=db.settings.model||'claude-haiku-5-5',body={model:model,max_tokens:500,system:sysPrompt(s),messages:msgs};
 if(/^claude-sonnet-5-5/.test(model))body.thinking={type:'between_tools'};else if(/^claude-(haiku|sonnet)-5/.test(model))body.thinking={type:'disabled'};
 return fetch('https://api.anthropic.com/v1/messages',{method:'POST',headers:{'x-api-key':aiKey(),'anthropic-version':'2023-06-01','content-type':'application/json','anthropic-dangerous-direct-browser-access':'true'},body:JSON.stringify(body)})
  .then(function(r){return r.json().then(function(j){if(!r.ok)throw new Error((j.error&&j.error.message)||('HTTP '+r.status));var t=(j.content||[]).filter(function(b){return b.type==='text';}).map(function(b){return b.text;}).join('').trim();if(!t)throw new Error(j.stop_reason==='max_tokens'?'Ran out of room — try again':'Empty answer — try again');return t;});});}
function chat(id){var s=SCEN.filter(function(x){return x[0]===id;})[0],log=db.chat[id]||(db.chat[id]=[]),busy=false;
 function msgsForApi(){var m=log.slice(-20).map(function(x){return {role:x.me?'user':'assistant',content:x.me?x.t:'ES: '+x.es+'\nEN: '+x.en+'\nTIP: '+x.tip};});if(!m.length||m[0].role!=='user')m.unshift({role:'user',content:'(Start the conversation.)'});return m;}
 function draw(){var h='<div class="msgs" id="chM">'+log.map(function(x,i){return x.me?'<div class="msg me">'+esc(x.t)+'</div>':'<div class="msg ai" data-i="'+i+'"><div><b>'+esc(x.es)+'</b> <button class="say" data-s="'+i+'">🔊</button></div><div class="en">'+esc(x.en)+'</div>'+(x.tip?'<div class="fix">💡 '+esc(x.tip)+'</div>':'')+'<div class="sm mut" style="margin-top:4px">tap for English</div></div>';}).join('')+(busy?'<div class="msg ai mut">Luma está escribiendo…</div>':'')+'</div>';
  page(s[1]+' '+s[2],h,{right:'<button class="ib" id="chNew" title="Start over">↺</button>',foot:'<div class="chatbar"><button class="ib" id="chMic">🎤</button><input id="chIn" placeholder="Escribe en español…" autocomplete="off"><button class="btn sm" id="chSend">Send</button></div>'});
  var b=$('pgB');b.scrollTop=b.scrollHeight;
  each('.msg.ai[data-i]',function(el){el.onclick=function(e){if(e.target.classList.contains('say'))return;el.classList.toggle('show');};});each('[data-s]',function(bt){bt.onclick=function(){sayEs(log[+bt.dataset.s].es);};});
  $('chSend').onclick=send;$('chIn').onkeydown=function(e){if(e.key==='Enter')send();};
  $('chNew').onclick=function(){if(!this.dataset.s){this.dataset.s=1;this.textContent='Sure?';return;}db.chat[id]=log=[];save();start();};
  $('chMic').onclick=function(){var btn=this;if(!hasStt()){toast('Speech recognition isn’t available here');return;}listen(function(alts){if(alts&&alts[0]){$('chIn').value=alts[0];send();}},function(on){btn.textContent=on?'⏺':'🎤';});};}
 function reply(){busy=true;draw();askAi(s,msgsForApi()).then(function(t){var p=parseAi(t);log.push({es:p.es,en:p.en,tip:p.tip,at:Date.now()});busy=false;save();draw();sayEs(p.es);})
  .catch(function(e){busy=false;draw();toast('Luma couldn’t answer: '+(e.message||e));});}
 function send(){var v=$('chIn').value.trim();if(!v||busy)return;log.push({me:1,t:v,at:Date.now()});addXp(2);save();reply();}
 function start(){if(!log.length)reply();else draw();}
 start();}

// ── Settings & notes ──
function settings(){var s=db.settings,k=aiKey();page('Settings','<div class="card"><h3>🎯 Daily goal</h3><div class="chips">'+[10,20,30,50,80].map(function(n){return '<span class="chip'+(s.goal===n?' on':'')+'" data-g="'+n+'">'+n+' XP</span>';}).join('')+'</div></div>'+
 '<div class="card"><h3>🔊 Voice</h3><label class="f">Speaking speed</label><input type="range" id="stR" min="0.5" max="1.1" step="0.05" value="'+s.rate+'" style="padding:0;accent-color:var(--acc)"><label class="row" style="margin-top:8px"><input type="checkbox" id="stA" style="width:20px;height:20px"'+(s.autoplay?' checked':'')+'> Play the Spanish automatically in exercises</label><button class="btn sec sm" id="stT" style="margin-top:8px">🔊 Test: ¡Hola! ¿Cómo está?</button></div>'+
 '<div class="card"><h3>💬 AI conversation</h3><div class="sm mut">Luma’s chat uses your own Anthropic API key (from console.anthropic.com). It’s stored privately in this app on your phone — never in backups or anywhere else. Each message costs a fraction of a cent.</div><label class="f">API key</label><input id="stK" type="password" placeholder="sk-ant-…" value="'+(k?'••••••••'+esc(k.slice(-4)):'')+'"><label class="f">Model</label><select id="stM"><option value="claude-haiku-5-5"'+(s.model==='claude-haiku-5-5'?' selected':'')+'>Haiku 5.5 (fast, cheapest)</option><option value="claude-sonnet-5-5"'+(s.model==='claude-sonnet-5-5'?' selected':'')+'>Sonnet 5.5 (smarter)</option></select><div class="row" style="margin-top:10px"><button class="btn sm" id="stKS">Save key</button>'+(k?'<button class="btn sec sm" id="stKD">Remove key</button>':'')+'</div></div>'+
 '<div class="card"><h3>📝 Notes</h3><textarea id="stN" placeholder="Your own words, questions, reminders…">'+esc(db.notes)+'</textarea><div class="sm mut">Saved automatically.</div></div>'+
 '<div class="card"><h3>💾 Backup</h3><div class="sm mut">Your progress lives on this phone and is included in BeyondStride’s nightly backup. Use the App menu for a backup file.</div><button class="btn sec sm" id="stApp" style="margin-top:8px">App menu</button></div>'+
 '<div class="card"><h3>ℹ️ About</h3><div class="sm mut">Luma Spanish: 13 units of Latin American Spanish for travel and everyday conversation, with speaking practice, spaced review and an AI conversation partner.</div></div>');
 each('[data-g]',function(c){c.onclick=function(){s.goal=+c.dataset.g;save();settings();};});
 $('stR').onchange=function(){s.rate=+this.value;save();sayEs('Hola, ¿cómo está?');};$('stA').onchange=function(){s.autoplay=this.checked;save();};$('stT').onclick=function(){sayEs('¡Hola! ¿Cómo está?');};
 $('stM').onchange=function(){s.model=this.value;save();};
 $('stKS').onclick=function(){var v=$('stK').value.trim();if(!v||v.indexOf('••')===0){toast('Paste your key first');return;}setAiKey(v);toast('Key saved on this phone');settings();};
 if($('stKD'))$('stKD').onclick=function(){setAiKey('');toast('Key removed');settings();};
 $('stN').oninput=function(){db.notes=this.value;save();};$('stApp').onclick=function(){var b=$('appMenuBtn');if(b)b.click();else toast('App options appear in the installed app');};}
window.LUMA_APP={db:function(){return db;},go:go,openLesson:openLesson,practice:function(id){practice(lesson(id));},roleplay:function(id){roleplay(lesson(id));},review:review,drill:drill,chat:chat,settings:settings,sim:sim,parseAi:parseAi,sysPrompt:sysPrompt,SCEN:SCEN,handsFree:handsFree,culture:culture};
go('today');
})();
