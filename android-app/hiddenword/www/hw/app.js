// Hidden Word — Bible flashcards. Spaced repetition decks, a five-step memory-verse builder, games, and
// Pilgrim's Road: every card you learn moves you along a road through the 66 books.
(function(){
var D=HWD,KEY='hiddenword_v1';
function dkey(d){d=d||new Date();return d.getFullYear()+'-'+('0'+(d.getMonth()+1)).slice(-2)+'-'+('0'+d.getDate()).slice(-2);}
function addDays(k,n){var p=k.split('-'),d=new Date(+p[0],+p[1]-1,+p[2]);d.setDate(d.getDate()+n);return dkey(d);}
function blank(){return {v:1,c:{},vs:{},days:{},mine:[],xp:0,g:{},mix:['verses','books','people','events','parables','said'],settings:{newPer:10,goal:20,rate:0.95,both:false},started:dkey()};}
function load(){try{var d=JSON.parse(localStorage.getItem(KEY));if(d&&d.v){var b=blank();for(var k in b)if(d[k]==null)d[k]=b[k];for(var s in b.settings)if(d.settings[s]==null)d.settings[s]=b.settings[s];return d;}}catch(e){}return blank();}
var db=load();
function save(){try{localStorage.setItem(KEY,JSON.stringify(db));}catch(e){}autoBackup();}
function autoBackup(){try{if(!window.AndroidApp||!AndroidApp.saveAutoBackup)return;var k=dkey();if(localStorage.getItem('hw_ab')===k)return;AndroidApp.saveAutoBackup('hidden-word-auto-'+k+'.json',JSON.stringify({app:'hiddenword',data:db}));localStorage.setItem('hw_ab',k);}catch(e){}}
function $(id){return document.getElementById(id);}
function esc(s){return String(s==null?'':s).replace(/[&<>"]/g,function(c){return {'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c];});}
function each(sel,fn){[].forEach.call(document.querySelectorAll(sel),fn);}
function toast(t){var e=document.createElement('div');e.className='toast';e.textContent=t;document.body.appendChild(e);setTimeout(function(){e.remove();},2600);}
function shuffle(a){a=a.slice();for(var i=a.length-1;i>0;i--){var j=Math.floor(Math.random()*(i+1)),t=a[i];a[i]=a[j];a[j]=t;}return a;}
function today(){var k=dkey();if(!db.days[k])db.days[k]={rev:0,nw:0,xp:0};return db.days[k];}
function addXp(n){var before=station();db.xp+=n;today().xp+=n;var after=station();if(after>before&&after<=66){var b=D.BK[after-1];setTimeout(function(){toast('🛤 Pilgrim’s Road: you reached '+b[0]+'!');},400);}}
function station(){return Math.min(66,Math.floor(db.xp/40));}

// ── cards ──
var DECKS=[{id:'verses',n:'Memory Verses',ic:'❤️',d:'KJV verses by topic: reference → verse'},{id:'books',n:'Books of the Bible',ic:'📚',d:'Order, sections and what each book is about'},
 {id:'people',n:'People',ic:'👤',d:'Who am I? Clues to Bible people'},{id:'places',n:'Places',ic:'🗺',d:'Where did it happen?'},{id:'events',n:'Events & Miracles',ic:'✨',d:'From creation to Pentecost'},
 {id:'parables',n:'Parables of Jesus',ic:'🌾',d:'The story and its meaning'},{id:'said',n:'Who Said It?',ic:'💬',d:'Famous KJV words and who spoke them'},{id:'lists',n:'Bible Lists',ic:'📋',d:'Ten Commandments, apostles, armour of God…'},
 {id:'names',n:'Names of God',ic:'👑',d:'Names and titles of God and of Jesus'},{id:'mine',n:'My Cards',ic:'✍️',d:'Your own cards and verses'}];
var CARDS=null,BYID={};
function build(){CARDS=[];
 D.V.forEach(function(v){CARDS.push({id:'v:'+v[0],deck:'verses',tag:v[2],f:v[0],b:v[1],kind:'verse',ref:v[0]});if(db.settings.both)CARDS.push({id:'vr:'+v[0],deck:'verses',tag:'Which reference?',f:firstWords(v[1],9)+'…',b:v[0],kind:'ref',ref:v[0]});});
 D.BK.forEach(function(b,i){if(i<65)CARDS.push({id:'bo:'+b[0],deck:'books',tag:'What comes next?',f:'After '+b[0]+' comes…',b:D.BK[i+1][0],kind:'q'});
   CARDS.push({id:'bd:'+b[0],deck:'books',tag:'Which section?',f:b[0],b:D.DIV[b[1]]+' · '+(i<39?'Old':'New')+' Testament',note:b[2]+' chapter'+(b[2]>1?'s':''),kind:'q'});
   CARDS.push({id:'bs:'+b[0],deck:'books',tag:'Which book?',f:b[3],b:b[0],note:D.DIV[b[1]],kind:'clue'});});
 D.PE.forEach(function(p){CARDS.push({id:'pe:'+p[1]+'|'+p[0].slice(0,12),deck:'people',tag:'Who am I?',f:p[0],b:p[1],note:p[2],kind:'clue'});});
 D.PL.forEach(function(p){CARDS.push({id:'pl:'+p[1],deck:'places',tag:'Where?',f:p[0],b:p[1],note:p[2],kind:'clue'});});
 D.EV.forEach(function(p){CARDS.push({id:'ev:'+p[0].slice(0,24),deck:'events',tag:'What happened?',f:p[0],b:p[1],note:p[2],kind:'clue'});});
 D.PA.forEach(function(p){CARDS.push({id:'pa:'+p[0],deck:'parables',tag:'Parable',f:'The parable of '+p[0],b:p[1],note:p[2],kind:'q'});});
 D.WS.forEach(function(p){CARDS.push({id:'ws:'+p[0].slice(0,30),deck:'said',tag:'Who said it?',f:'“'+p[0]+'”',b:p[1],note:p[2],kind:'quote'});});
 D.LI.forEach(function(p){CARDS.push({id:'li:'+p[0],deck:'lists',tag:'Can you name them?',f:p[0],b:p[1],kind:'list'});});
 D.NM.forEach(function(p){CARDS.push({id:'nm:'+p[0],deck:'names',tag:'Name of God',f:p[0],b:p[1],kind:'q'});});
 db.mine.forEach(function(m){CARDS.push({id:'my:'+m.id,deck:'mine',tag:m.ref?'My verse':'My card',f:m.f,b:m.b,note:m.note||'',kind:m.ref?'verse':'q',ref:m.ref});});
 BYID={};CARDS.forEach(function(c){BYID[c.id]=c;});}
function firstWords(t,n){return t.split(/\s+/).slice(0,n).join(' ').replace(/[,;:]$/,'');}
function deckCards(id){return CARDS.filter(function(c){return c.deck===id;});}
function st(id){return db.c[id];}
function isDue(id){var s=db.c[id];return s&&s.d<=dkey();}
function deckStats(id){var cs=deckCards(id),n=0,l=0,m=0,due=0;cs.forEach(function(c){var s=db.c[c.id];if(!s)n++;else{if(s.i>=21)m++;else l++;if(s.d<=dkey())due++;}});return {total:cs.length,nw:n,learning:l,mastered:m,due:due};}
// Scheduling (a gentle SM-2): Again / Hard / Good / Easy.
function ivls(id){var s=db.c[id];if(!s)return [0,1,1,4];var i=s.i||1,e=s.e||2.5;return [0,Math.max(1,Math.round(i*1.2)),Math.max(i+1,Math.round(i*e)),Math.max(i+2,Math.round(i*e*1.35))];}
function grade(id,g){var s=db.c[id],isNew=!s;s=s||{e:2.5,i:0,r:0,l:0};var iv=ivls(id)[g];
 if(g===0){s.l++;s.e=Math.max(1.3,s.e-0.2);s.i=0;s.d=dkey();}else{if(g===1)s.e=Math.max(1.3,s.e-0.15);if(g===3)s.e+=0.15;s.i=iv;s.d=addDays(dkey(),iv);s.r++;}
 db.c[id]=s;var t=today();t.rev++;if(isNew)t.nw++;addXp(g===0?0:g===1?1:2);save();}
function ivTxt(n){return n<=0?'again soon':n===1?'1 day':n<30?n+' days':n<365?Math.round(n/30)+' mo':(n/365).toFixed(1)+' yr';}
function sessionCards(decks,opt){opt=opt||{};var t=today(),due=[],nw=[];var left=opt.newCap!=null?opt.newCap:Math.max(0,db.settings.newPer-t.nw);
 CARDS.forEach(function(c){if(decks.indexOf(c.deck)<0)return;var s=db.c[c.id];if(s){if(s.d<=dkey())due.push(c.id);}else nw.push(c);});
 due.sort(function(a,b){return db.c[a].d<db.c[b].d?-1:1;});
 // new cards: take round-robin across decks so a session has variety (verses first)
 var by={};nw.forEach(function(c){(by[c.deck]=by[c.deck]||[]).push(c.id);});var order=decks.filter(function(d){return by[d];}),picked=[];
 while(picked.length<left&&order.some(function(d){return by[d].length;})){order.forEach(function(d){if(picked.length<left&&by[d].length)picked.push(by[d].shift());});}
 return shuffle(due.slice(0,150)).concat(picked);}

// ── navigation ──
var tab='today',pgBackFn=null;
function go(t){tab=t;each('#nav button',function(b){b.classList.toggle('on',b.dataset.t===t);});window.scrollTo(0,0);({today:renderToday,decks:renderDecks,verses:renderVerses,games:renderGames,road:renderRoad})[t]();}
each('#nav button',function(b){b.onclick=function(){go(b.dataset.t);};});
function page(title,html,opt){opt=opt||{};$('pgT').textContent=title;$('pgB').innerHTML=html;$('pgR').innerHTML=opt.right||'';$('pg').classList.add('on');$('pgB').scrollTop=0;
 if(window.__pgClose&&window.__pgClose!==opt.onClose){try{window.__pgClose();}catch(e){}}window.__pgClose=opt.onClose||null;return $('pgB');}
function closePage(){if(window.__pgClose){try{window.__pgClose();}catch(e){}window.__pgClose=null;}hush();$('pg').classList.remove('on');if(pgBackFn){var f=pgBackFn;pgBackFn=null;f();return;}go(tab);}
$('pgBack').onclick=closePage;
function sheet(h){$('sheet').innerHTML='<button class="x" id="shX">×</button>'+h;$('sheetW').classList.add('on');$('shX').onclick=closeSheet;}
function closeSheet(){$('sheetW').classList.remove('on');}
$('sheetW').onclick=function(e){if(e.target===$('sheetW'))closeSheet();};
$('hSet').onclick=function(){settings();};

// ── Today ──
function streak(){var n=0,d=new Date(),k=dkey(d);if(!(db.days[k]&&(db.days[k].rev||db.days[k].xp)))d.setDate(d.getDate()-1);for(;;){k=dkey(d);if(db.days[k]&&(db.days[k].rev||db.days[k].xp)){n++;d.setDate(d.getDate()-1);}else break;}return n;}
function dailyVerse(){var d=new Date(),n=Math.floor((d-new Date(d.getFullYear(),0,0))/864e5);return D.V[(n*7)%D.V.length];}
function hearts(ref){var s=db.vs[ref],lv=s?s.lv:0;return '<span class="heart">'+'♥'.repeat(lv)+'<span style="opacity:.25">'+'♥'.repeat(5-lv)+'</span></span>';}
function renderToday(){var t=today(),q=sessionCards(db.mix),due=q.filter(function(id){return db.c[id];}).length,nw=q.length-due,dv=dailyVerse(),goal=db.settings.goal,pct=Math.min(1,t.rev/goal);
 var hid=Object.keys(db.vs).filter(function(r){return db.vs[r].lv>=5;}).length,learned=Object.keys(db.c).length,stn=station();
 var h='<div class="dv"><div class="sm" style="color:var(--gold);font-weight:800;letter-spacing:.08em;margin-bottom:8px">VERSE OF THE DAY</div><div class="q">'+esc(dv[1])+'</div><div class="ref">'+esc(dv[0])+'</div>'+
  '<div class="row" style="margin-top:12px"><button class="btn sm" id="tdMem">❤️ Hide it in my heart '+hearts(dv[0])+'</button><button class="btn sec sm" id="tdSay">🔊 Listen</button></div></div>';
 h+='<div class="card"><h3>🗂 Today’s cards<small>🔥 '+streak()+' day streak</small></h3><div class="row" style="margin-bottom:10px"><div class="stat"><b>'+due+'</b><span>to review</span></div><div class="stat"><b>'+nw+'</b><span>new</span></div><div class="stat"><b>'+t.rev+'/'+goal+'</b><span>done today</span></div></div>'+
  '<div class="bar" style="margin-bottom:12px"><i style="width:'+Math.round(pct*100)+'%;background:var(--olive)"></i></div>'+
  (q.length?'<button class="btn full" id="tdGo" style="font-size:17px">▶ Start ('+q.length+' cards)</button>':'<div class="mut" style="text-align:center;padding:6px">✅ All caught up! Learn more in Decks, build a verse, or play a game.</div><button class="btn sec full" id="tdMore">＋ 10 more new cards</button>')+'</div>';
 var cur=Object.keys(db.vs).filter(function(r){return db.vs[r].lv>0&&db.vs[r].lv<5;});
 if(cur.length)h+='<div class="card"><h3>❤️ Verses in progress</h3>'+cur.slice(0,4).map(function(r){return '<div class="li" data-v="'+esc(r)+'"><div class="ic">📖</div><div class="grow"><div class="t">'+esc(r)+'</div><div class="s">Step '+(db.vs[r].lv+1)+' of 5</div></div><div class="r">'+hearts(r)+'</div></div>';}).join('')+'</div>';
 var nb=stn<66?D.BK[stn]:null;
 h+='<div class="card"><h3>🛤 Pilgrim’s Road<small>'+stn+' of 66 books</small></h3><div class="bar"><i style="width:'+Math.round((db.xp%40)/40*100)+'%;background:var(--gold)"></i></div><div class="sm mut" style="margin-top:6px">'+(nb?(40-db.xp%40)+' XP to reach <b style="color:var(--txt)">'+esc(nb[0])+'</b>':'You walked from Genesis to Revelation! 🎉')+'</div></div>';
 h+='<div class="row"><div class="stat"><b>'+learned+'</b><span>cards learned</span></div><div class="stat"><b>'+hid+'</b><span>verses hidden in heart</span></div><div class="stat"><b>'+db.xp+'</b><span>XP</span></div></div>';
 $('main').innerHTML=h;
 $('tdMem').onclick=function(){verseBuilder(dv[0]);};$('tdSay').onclick=function(){say(dv[1]+'. '+dv[0]);};
 if($('tdGo'))$('tdGo').onclick=function(){study(q,'Today’s cards');};if($('tdMore'))$('tdMore').onclick=function(){var q2=sessionCards(db.mix,{newCap:10});if(!q2.length){toast('Every card in your daily mix is learned. Add decks in ⚙︎ Settings.');return;}study(q2,'More new cards');};
 each('[data-v]',function(el){el.onclick=function(){verseBuilder(el.dataset.v);};});}
function say(t){t=t.replace(/LORD/g,'Lord').replace(/’/g,"'");
 if(window.AndroidApp&&AndroidApp.ttsSpeak){try{AndroidApp.ttsSpeak(t,db.settings.rate);return;}catch(e){}}
 try{speechSynthesis.cancel();var u=new SpeechSynthesisUtterance(t);u.rate=db.settings.rate;u.lang='en-US';speechSynthesis.speak(u);}catch(e){toast('Speech isn’t available: update the app (App → updates)');}}
function hush(){try{if(window.AndroidApp&&AndroidApp.ttsStop)AndroidApp.ttsStop();else speechSynthesis.cancel();}catch(e){}}

// ── Study (flip cards) ──
function study(ids,title){var q=ids.slice(),done=0,total=ids.length,again={},cur=null,flipped=false,sx=0;
 function next(){if(!q.length){finish();return;}cur=BYID[q.shift()];flipped=false;render();}
 function faceHtml(c,back){if(!back){return '<div class="tag">'+esc(c.tag||'')+'</div>'+(c.kind==='verse'?'<div class="big">'+esc(c.f)+'</div><div class="note">Say the verse, then tap</div>':
     '<div class="'+(c.f.length>60?'txt':'big')+'">'+esc(c.f)+'</div>')+'<div class="hint">tap to turn over · swipe for the next card</div>';}
   return '<div class="tag">'+esc(c.kind==='verse'?c.f:'Answer')+'</div><div class="'+(c.kind==='verse'||c.kind==='list'||c.b.length>70?'txt':'big')+'">'+esc(c.b)+'</div>'+(c.note?'<div class="note">'+esc(c.note)+'</div>':'')+(c.kind==='verse'?'<div class="hint">🔊 tap the speaker to listen</div>':'');}
 function render(){var c=cur,iv=ivls(c.id),isNew=!db.c[c.id];
   var h='<div class="row sm mut" style="justify-content:space-between;max-width:520px;margin:0 auto 6px"><span>'+(isNew?'🌱 New':'🔁 Review')+' · '+esc((DECKS.filter(function(d){return d.id===c.deck;})[0]||{}).n)+'</span><span>'+done+' / '+total+'</span></div><div class="prog"><i style="width:'+Math.round(done/Math.max(1,total)*100)+'%"></i></div>'+
    '<div class="stage"><div class="fc" id="fc"><div class="face front">'+faceHtml(c,false)+'</div><div class="face back">'+faceHtml(c,true)+'</div></div></div>'+
    '<div id="gr" style="visibility:hidden"><div class="grades"><button class="g0" data-g="0">Again<small>'+ivTxt(iv[0])+'</small></button><button class="g1" data-g="1">Hard<small>'+ivTxt(iv[1])+'</small></button><button class="g2" data-g="2">Good<small>'+ivTxt(iv[2])+'</small></button><button class="g3" data-g="3">Easy<small>'+ivTxt(iv[3])+'</small></button></div>'+
    '<div class="sm mut" style="text-align:center;margin-top:8px">Swipe right = Good · left = Again</div></div>'+
    '<div class="row" style="justify-content:center;margin-top:12px">'+(c.kind==='verse'||c.kind==='ref'?'<button class="btn sec sm" id="stSay">🔊 Listen</button><button class="btn sec sm" id="stMem">❤️ Verse builder</button>':'')+'</div>';
   page(title,h,{right:'<span class="sm mut">'+(q.length+1)+' left</span>'});
   var fc=$('fc');fc.onclick=function(){flipped=!flipped;fc.classList.toggle('flip',flipped);if(flipped)$('gr').style.visibility='visible';};
   each('[data-g]',function(b){b.onclick=function(e){e.stopPropagation();answer(+b.dataset.g);};});
   if($('stSay'))$('stSay').onclick=function(){say(c.kind==='verse'?c.b+'. '+c.f:c.f+' '+c.b);};
   if($('stMem'))$('stMem').onclick=function(){pgBackFn=function(){study([c.id].concat(q),title);};verseBuilder(c.ref);};
   // Swipes (Dec 7 2026, owner: swiping did nothing): the card follows the finger; on the front a swipe skips to the
   // next card (this one comes back at the end of today's pile, not graded); once turned over, right = Good, left = Again.
   // touch-action:pan-y keeps the page from taking the sideways move; a tap still turns the card.
   var sy=0,moved=false,busy=false;fc.style.touchAction='pan-y';
   fc.addEventListener('touchstart',function(e){sx=e.touches[0].clientX;sy=e.touches[0].clientY;moved=false;fc.style.transition='none';},{passive:true});
   fc.addEventListener('touchmove',function(e){var dx=e.touches[0].clientX-sx,dy=e.touches[0].clientY-sy;if(Math.abs(dx)>10&&Math.abs(dx)>Math.abs(dy)){moved=true;fc.style.transform=(flipped?'rotateY(180deg) ':'')+'translateX('+(flipped?-dx:dx)+'px) rotate('+(dx/25)+'deg)';}},{passive:true});
   function endSwipe(x){fc.style.transition='';var dx=x-sx;if(!moved){fc.style.transform='';return;}
     if(Math.abs(dx)<70||busy){fc.style.transform='';return;}busy=true;fc.style.transform='';
     if(flipped)answer(dx>0?2:0);else skip(dx>0);}
   fc.addEventListener('touchend',function(e){endSwipe(e.changedTouches[0].clientX);});
   fc.addEventListener('touchcancel',function(){fc.style.transition='';fc.style.transform='';});
   var tapFlip=fc.onclick;fc.onclick=function(e){if(moved){moved=false;return;}tapFlip(e);};}
 function skip(right){var fc=$('fc');q.push(cur.id);fc.classList.add(right?'out-r':'out-l');setTimeout(next,260);}
 function answer(g){var fc=$('fc');grade(cur.id,g);done=Math.min(total,done+(g===0?0:1));
   if(g===0){again[cur.id]=(again[cur.id]||0)+1;q.splice(Math.min(q.length,3),0,cur.id);}
   fc.classList.add(g===0?'out-l':'out-r');setTimeout(next,260);}
 function finish(){var t=today();page(title,'<div style="text-align:center;padding-top:30px"><div style="font-size:54px">🕊</div><div style="font:800 22px Georgia,serif;margin:10px 0">Well done, good and faithful servant.</div><div class="mut">'+total+' cards · '+t.rev+' reviewed today · 🔥 '+streak()+' day streak</div>'+
   (function(){var v=D.V.filter(function(x){return x[0]==='Psalm 119:11';})[0];return '<div class="dv" style="margin-top:20px;text-align:left"><div class="q">'+esc(v[1])+'</div><div class="ref">'+esc(v[0])+'</div></div>';})()+'<button class="btn full" id="fnB">Done</button></div>');$('fnB').onclick=closePage;}
 if(!ids.length){toast('Nothing to study here right now');return;}next();}

// ── Decks ──
function renderDecks(){var h='<div class="card"><div class="sm mut">Cards come back just before you’d forget them. New cards join your daily mix each day (⚙︎ Settings to choose decks). Tap a deck to study it now.</div></div>';
 DECKS.forEach(function(d){var s=deckStats(d.id),inMix=db.mix.indexOf(d.id)>=0;if(d.id==='mine'&&!s.total){h+='<div class="card"><div class="li" data-d="mine"><div class="ic">✍️</div><div class="grow"><div class="t">My Cards</div><div class="s">Make your own cards and add any verse</div></div><div class="r">＋</div></div></div>';return;}
  h+='<div class="card"><div class="li" data-d="'+d.id+'" style="border:none"><div class="ic">'+d.ic+'</div><div class="grow"><div class="t">'+d.n+(inMix?' <span class="chip on" style="padding:1px 7px;font-size:10px">daily</span>':'')+'</div><div class="s">'+d.d+'</div></div><div class="r"><b style="color:var(--gold)">'+s.due+'</b> due<br>'+s.total+' cards</div></div>'+
   '<div class="bar"><i style="width:'+(s.mastered/s.total*100)+'%;background:var(--olive)"></i><i style="width:'+(s.learning/s.total*100)+'%;background:var(--gold)"></i></div><div class="sm mut" style="margin-top:5px">'+s.mastered+' mastered · '+s.learning+' learning · '+s.nw+' new</div></div>';});
 $('main').innerHTML=h;each('[data-d]',function(el){el.onclick=function(){deckPage(el.dataset.d);};});}
function deckPage(id){var d=DECKS.filter(function(x){return x.id===id;})[0],cs=deckCards(id),s=deckStats(id),filt='';
 function draw(){var list=cs.filter(function(c){return !filt||(c.tag===filt);});var tags=[];if(id==='verses')D.V.forEach(function(v){if(tags.indexOf(v[2])<0)tags.push(v[2]);});
  var h='<div class="row" style="margin-bottom:10px"><button class="btn grow" id="dkGo">▶ Study ('+(s.due+Math.min(s.nw,20))+')</button><button class="btn sec" id="dkCram">🔀 Practise all</button>'+(id==='mine'?'<button class="btn sec" id="dkAdd">＋ Add</button>':'')+'</div>';
  if(tags.length)h+='<div class="chips" style="margin-bottom:8px"><span class="chip'+(!filt?' on':'')+'" data-tg="">All</span>'+tags.map(function(t){return '<span class="chip'+(filt===t?' on':'')+'" data-tg="'+esc(t)+'">'+esc(t)+'</span>';}).join('')+'</div>';
  h+='<div class="card">'+list.map(function(c){var x=db.c[c.id];return '<div class="li" data-c="'+esc(c.id)+'"><div class="ic">'+(x?x.i>=21?'🌳':'🌿':'🌱')+'</div><div class="grow"><div class="t">'+esc(c.f.length>70?c.f.slice(0,70)+'…':c.f)+'</div><div class="s">'+esc(c.b.length>60?c.b.slice(0,60)+'…':c.b)+'</div></div><div class="r">'+(x?(x.d<=dkey()?'due':ivTxt(daysTo(x.d))):'new')+'</div></div>';}).join('')+(list.length?'':'<div class="mut">No cards yet.</div>')+'</div>';
  page(d.n,h);
  $('dkGo').onclick=function(){var q=sessionCards([id],{newCap:20}).filter(function(x){return !filt||BYID[x].tag===filt;});pgBackFn=function(){deckPage(id);};study(q,d.n);};
  $('dkCram').onclick=function(){pgBackFn=function(){deckPage(id);};study(shuffle(list.map(function(c){return c.id;})).slice(0,25),d.n+' · practice');};
  if($('dkAdd'))$('dkAdd').onclick=function(){editCard(null);};
  each('[data-tg]',function(c){c.onclick=function(){filt=c.dataset.tg;draw();};});
  each('[data-c]',function(el){el.onclick=function(){var c=BYID[el.dataset.c];sheet('<div class="sm" style="color:var(--gold);font-weight:800">'+esc(c.tag)+'</div><div style="font:700 19px Georgia,serif;margin:6px 0 10px">'+esc(c.f)+'</div><div style="font:400 17px/1.5 Georgia,serif;color:var(--parch)">'+esc(c.b)+'</div>'+(c.note?'<div class="sm mut" style="margin-top:6px">'+esc(c.note)+'</div>':'')+
    '<div class="row" style="margin-top:14px">'+(c.ref?'<button class="btn sm" id="ccV">❤️ Verse builder</button><button class="btn sec sm" id="ccS">🔊 Listen</button>':'')+(db.c[c.id]?'<button class="btn sec sm" id="ccR">↺ Reset card</button>':'')+(c.deck==='mine'?'<button class="btn sec sm" id="ccE">✏️ Edit</button>':'')+'</div>');
    if($('ccV'))$('ccV').onclick=function(){closeSheet();pgBackFn=function(){deckPage(id);};verseBuilder(c.ref);};if($('ccS'))$('ccS').onclick=function(){say(c.b+'. '+c.f);};
    if($('ccR'))$('ccR').onclick=function(){delete db.c[c.id];save();closeSheet();deckPage(id);};if($('ccE'))$('ccE').onclick=function(){closeSheet();editCard(db.mine.filter(function(m){return 'my:'+m.id===c.id;})[0]);};};});}
 draw();}
function daysTo(k){var p=k.split('-'),d=new Date(+p[0],+p[1]-1,+p[2]),n=new Date();n.setHours(0,0,0,0);return Math.round((d-n)/864e5);}
function editCard(m){var isNew=!m;m=m||{id:String(Date.now()),f:'',b:'',ref:'',note:''};var verse=!!m.ref||isNew;
 page(isNew?'New card':'Edit card','<div class="chips"><span class="chip'+(verse?' on':'')+'" data-k="v">📖 A verse</span><span class="chip'+(!verse?' on':'')+'" data-k="q">❓ Question & answer</span></div><div id="ecF"></div>');
 function form(){$('ecF').innerHTML=verse?'<label class="f">Reference</label><input id="ecR" placeholder="e.g. Psalm 91:1" value="'+esc(m.ref||m.f)+'"><label class="f">Verse text</label><textarea id="ecB" placeholder="Type or paste the verse">'+esc(m.b)+'</textarea>':
   '<label class="f">Front (question)</label><textarea id="ecQ" style="min-height:80px">'+esc(m.f)+'</textarea><label class="f">Back (answer)</label><textarea id="ecB">'+esc(m.b)+'</textarea><label class="f">Note (optional)</label><input id="ecN" value="'+esc(m.note||'')+'">';
  $('ecF').innerHTML+='<div class="row" style="margin-top:12px"><button class="btn ok grow" id="ecS">Save</button>'+(isNew?'':'<button class="btn sec" id="ecD" style="color:var(--wine)">Delete</button>')+'</div>';
  $('ecS').onclick=function(){if(verse){var r=$('ecR').value.trim(),b=$('ecB').value.trim();if(!r||!b){toast('Add the reference and the verse');return;}m.ref=r;m.f=r;m.b=b;}else{var f=$('ecQ').value.trim(),b2=$('ecB').value.trim();if(!f||!b2){toast('Fill in both sides');return;}m.f=f;m.b=b2;m.ref='';m.note=$('ecN').value.trim();}
   var i=db.mine.findIndex(function(x){return x.id===m.id;});if(i>=0)db.mine[i]=m;else db.mine.push(m);if(db.mix.indexOf('mine')<0)db.mix.push('mine');save();build();toast('Saved');pgBackFn=null;deckPage('mine');};
  if($('ecD'))$('ecD').onclick=function(){if(!this.dataset.s){this.dataset.s=1;this.textContent='Tap again to delete';return;}db.mine=db.mine.filter(function(x){return x.id!==m.id;});delete db.c['my:'+m.id];save();build();deckPage('mine');};}
 each('[data-k]',function(c){c.onclick=function(){verse=c.dataset.k==='v';each('[data-k]',function(x){x.classList.toggle('on',x===c);});form();};});form();}

// ── Verses: the five-step builder ──
var STEPS=['Read & listen','Fill the gaps','First letters','Word order','Say it from memory'];
function verseText(ref){var v=D.V.filter(function(x){return x[0]===ref;})[0];if(v)return v[1];var m=db.mine.filter(function(x){return x.ref===ref;})[0];return m?m.b:'';}
function renderVerses(){var topics=[];D.V.forEach(function(v){if(topics.indexOf(v[2])<0)topics.push(v[2]);});var hid=Object.keys(db.vs).filter(function(r){return db.vs[r].lv>=5;}).length;
 var h='<div class="card"><h3>❤️ Hide God’s word in your heart<small>'+hid+' of '+D.V.length+'</small></h3><div class="sm mut">Five steps for each verse: read and listen, fill the gaps, first letters, put the words in order, then say it from memory. Each step fills a heart.</div></div>';
 var mine=db.mine.filter(function(m){return m.ref;});if(mine.length)topics.push('My verses');
 topics.forEach(function(t){var vs=t==='My verses'?mine.map(function(m){return [m.ref,m.b,t];}):D.V.filter(function(v){return v[2]===t;});
  h+='<h2 class="sec">'+esc(t)+'</h2><div class="card">'+vs.map(function(v){var s=db.vs[v[0]];return '<div class="li" data-v="'+esc(v[0])+'"><div class="ic">'+(s&&s.lv>=5?'💛':'📖')+'</div><div class="grow"><div class="t">'+esc(v[0])+'</div><div class="s">'+esc(firstWords(v[1],8))+'…</div></div><div class="r">'+hearts(v[0])+'</div></div>';}).join('')+'</div>';});
 $('main').innerHTML=h;each('[data-v]',function(el){el.onclick=function(){verseBuilder(el.dataset.v);};});}
function tokens(t){return t.split(/\s+/).filter(Boolean);}
function norm(w){return w.toLowerCase().replace(/[^a-z0-9’']/g,'').replace(/’/g,"'");}
function verseBuilder(ref){var text=verseText(ref);if(!text){toast('Verse not found');return;}var s=db.vs[ref]||{lv:0,best:0},step=Math.min(4,s.lv),W=tokens(text);
 function passed(n,score){var x=db.vs[ref]||{lv:0,best:0};if(n+1>x.lv){x.lv=n+1;addXp(5);if(x.lv===5){addXp(20);toast('💛 '+ref+' is hidden in your heart!');}}if(score!=null)x.best=Math.max(x.best,score);x.at=Date.now();db.vs[ref]=x;
   var cid='v:'+ref;if(!db.c[cid]&&D.V.some(function(v){return v[0]===ref;})){db.c[cid]={e:2.5,i:1,r:1,l:0,d:addDays(dkey(),1)};}save();}
 function frame(inner){var lv=(db.vs[ref]||{lv:0}).lv;return '<div class="steps">'+STEPS.map(function(_,i){return '<div class="'+(i===step?'on':i<lv?'done':'')+'"></div>';}).join('')+'</div>'+
   '<div class="row" style="justify-content:space-between;margin-bottom:12px"><b>Step '+(step+1)+' · '+STEPS[step]+'</b>'+hearts(ref)+'</div>'+inner+
   '<div class="row" style="margin-top:16px;justify-content:space-between"><button class="btn sec sm" id="vbP"'+(step===0?' disabled':'')+'>‹ Back</button><button class="btn sec sm" id="vbL">🔊 Listen</button><button class="btn sec sm" id="vbN"'+(step>=4||step>=lv?' disabled':'')+'>Skip ›</button></div>';}
 function wire(){$('vbP').onclick=function(){step=Math.max(0,step-1);show();};$('vbN').onclick=function(){step=Math.min(4,step+1);show();};$('vbL').onclick=function(){say(text+'. '+ref);};}
 function show(){var h='';
  if(step===0){h='<div class="dv"><div class="q">'+esc(text)+'</div><div class="ref">'+esc(ref)+'</div></div><div class="sm mut">Read it out loud three times. Notice its shape: where it pauses, its key words.</div><button class="btn full" id="vbGo" style="margin-top:12px">I’ve read it 3 times ›</button>';
   page(ref,frame(h),{onClose:hush});wire();$('vbGo').onclick=function(){passed(0);step=1;show();};return;}
  if(step===1){var gaps=[];W.forEach(function(w,i){if(norm(w).length>2&&(i%3===1||i%4===3))gaps.push(i);});if(gaps.length<2)gaps=W.map(function(_,i){return i;}).filter(function(i){return i%2;});
   var fill=0,miss=0,bank=shuffle(gaps.map(function(i){return i;}));
   h='<div class="vtext" id="vbT"></div><div class="bank" id="vbB"></div><div class="sm mut" style="margin-top:10px">Tap the words in the order they fill the gaps.</div>';page(ref,frame(h));wire();
   function draw(){$('vbT').innerHTML=W.map(function(w,i){var gi=gaps.indexOf(i);return gi<0||gi<fill?'<span class="w">'+esc(w)+'</span>':'<span class="gap">'+(gi===fill?'?':'&nbsp;')+'</span>';}).join(' ')+' <span class="sm" style="color:var(--gold)">— '+esc(ref)+'</span>';
    $('vbB').innerHTML=bank.map(function(i,k){return '<button data-i="'+i+'" class="'+(gaps.indexOf(i)<fill?'used':'')+'">'+esc(W[i].replace(/[,.;:!?]+$/,''))+'</button>';}).join('');
    each('#vbB button',function(b){b.onclick=function(){var i=+b.dataset.i;if(norm(W[i])===norm(W[gaps[fill]])){fill++;if(fill>=gaps.length){var sc=Math.max(0,100-miss*10);passed(1,sc);setTimeout(function(){toast(miss?'Done — '+miss+' slip'+(miss>1?'s':''):'Perfect!');step=2;show();},500);}draw();}else{miss++;b.classList.add('shake');setTimeout(function(){b.classList.remove('shake');},400);}};});}
   draw();return;}
  if(step===2){var k=0,miss2=0;h='<div class="vtext" id="vbT"></div><input id="vbI" autocomplete="off" autocapitalize="none" placeholder="Type the first letter of each word" style="margin-top:14px;font-size:20px;text-align:center"><div class="sm mut" style="margin-top:8px">Say each word in your head and type just its first letter. The word appears when you get it.</div>';
   page(ref,frame(h));wire();
   function draw2(){$('vbT').innerHTML=W.map(function(w,i){var m=w.match(/^([^A-Za-z]*)([A-Za-z])(.*)$/);if(i<k)return '<span class="w">'+esc(w)+'</span>';if(!m)return esc(w);return '<span class="fl">'+esc(m[1]+m[2])+'</span><span class="hid">'+esc(m[3])+'</span>';}).join(' ');}
   draw2();var inp=$('vbI');inp.focus();inp.oninput=function(){var v=inp.value.slice(-1).toLowerCase();inp.value='';if(!v)return;var w=W[k],m=w.match(/[A-Za-z]/);if(m&&m[0].toLowerCase()===v){k++;draw2();if(k>=W.length){var sc=Math.round(100*W.length/(W.length+miss2));passed(2,sc);toast(miss2?sc+'% — '+miss2+' wrong letter'+(miss2>1?'s':''):'Perfect!');setTimeout(function(){step=3;show();},700);}}else{miss2++;inp.classList.add('shake');setTimeout(function(){inp.classList.remove('shake');},400);}};return;}
  if(step===3){var chunks=[],n=W.length>18?3:W.length>10?2:1;for(var i=0;i<W.length;i+=n)chunks.push(W.slice(i,i+n).join(' '));var pos=0,miss3=0,order=shuffle(chunks.map(function(_,i){return i;}));
   h='<div class="vtext" id="vbT" style="min-height:90px"></div><div class="bank" id="vbB"></div><div class="sm mut" style="margin-top:10px">Tap the pieces in order.</div>';page(ref,frame(h));wire();
   function draw3(){$('vbT').innerHTML=chunks.slice(0,pos).map(esc).join(' ')+(pos<chunks.length?' <span class="gap">…</span>':'');
    $('vbB').innerHTML=order.map(function(i){return '<button data-i="'+i+'" class="'+(i<pos?'used':'')+'">'+esc(chunks[i])+'</button>';}).join('');
    each('#vbB button',function(b){b.onclick=function(){var i=+b.dataset.i;if(chunks[i]===chunks[pos]){pos++;draw3();if(pos>=chunks.length){var sc=Math.max(0,100-miss3*8);passed(3,sc);setTimeout(function(){step=4;show();},600);}}else{miss3++;b.classList.add('shake');setTimeout(function(){b.classList.remove('shake');},400);}};});}
   draw3();return;}
  if(step===4){h='<div class="sm mut" style="margin-bottom:8px">Type the whole verse from memory (punctuation and capitals don’t matter). Or say it out loud and check yourself.</div><textarea id="vbI" placeholder="'+esc(ref)+'…"></textarea><div class="row" style="margin-top:10px"><button class="btn grow" id="vbC">Check</button><button class="btn sec" id="vbSelf">I said it ✓</button></div><div id="vbR"></div>';
   page(ref,frame(h));wire();
   $('vbSelf').onclick=function(){$('vbR').innerHTML='<div class="dv" style="margin-top:12px"><div class="q">'+esc(text)+'</div><div class="ref">'+esc(ref)+'</div></div><div class="row"><button class="btn ok grow" id="vbY">I got it right</button><button class="btn sec" id="vbNo">Not yet</button></div>';
     $('vbY').onclick=function(){passed(4,100);doneV();};$('vbNo').onclick=function(){$('vbR').innerHTML='<div class="sm mut" style="margin-top:8px">Go back a step or two and try again tomorrow — that’s how verses stick.</div>';};};
   $('vbC').onclick=function(){var got=tokens($('vbI').value).map(norm).filter(Boolean),want=W.map(norm).filter(Boolean);var L=lcs(want,got),sc=Math.round(100*L.n/want.length);
     var marked=W.map(function(w,i){return L.hit[i]?'<span class="w">'+esc(w)+'</span>':'<span class="w" style="color:var(--wine);text-decoration:underline">'+esc(w)+'</span>';}).join(' ');
     $('vbR').innerHTML='<div class="card" style="margin-top:12px"><div style="font:900 30px system-ui;color:'+(sc>=90?'var(--olive)':'var(--gold)')+'">'+sc+'%</div><div class="vtext" style="font-size:17px">'+marked+'</div><div class="sm mut" style="margin-top:6px">'+(sc>=90?'Hidden in your heart! 💛':'Red words were missed or out of place. 90% completes the verse.')+'</div></div>';
     if(sc>=90){passed(4,sc);setTimeout(doneV,900);}};return;}}
 function doneV(){page(ref,'<div style="text-align:center;padding-top:30px"><div style="font-size:64px">💛</div><div style="font:800 22px Georgia,serif;margin:10px 0">'+esc(ref)+' is hidden in your heart</div><div class="mut">It joins your review cards so it stays there.</div>'+
   '<div class="dv" style="margin-top:18px;text-align:left"><div class="q">'+esc(text)+'</div><div class="ref">'+esc(ref)+'</div></div><button class="btn full" id="vdB">Done</button></div>');$('vdB').onclick=closePage;}
 show();}
function lcs(a,b){var m=a.length,n=b.length,T=[];for(var i=0;i<=m;i++){T.push(new Array(n+1).fill(0));}for(i=1;i<=m;i++)for(var j=1;j<=n;j++)T[i][j]=a[i-1]===b[j-1]?T[i-1][j-1]+1:Math.max(T[i-1][j],T[i][j-1]);
 var hit={},x=m,y=n;while(x>0&&y>0){if(a[x-1]===b[y-1]){hit[x-1]=1;x--;y--;}else if(T[x-1][y]>=T[x][y-1])x--;else y--;}return {n:T[m][n],hit:hit};}

// ── Games ──
function best(k,v,lower){var g=db.g[k]||{};var old=g.best;if(v!=null&&(old==null||(lower?v<old:v>old))){g.best=v;db.g[k]=g;save();return true;}return false;}
function renderGames(){var G=[['match','🧩','Match','Pair verses with references, or people with their clues — against the clock',db.g.match&&db.g.match.best!=null?'best '+db.g.match.best+' s':''],
  ['shelf','📚','Bookshelf','Put each book on its shelf: Law, History, Poetry, Prophets, Gospels, Letters…',db.g.shelf?'best '+db.g.shelf.best:''],
  ['order','🔢','Books in Order','Tap the books in Bible order',db.g.order?'best '+db.g.order.best:''],
  ['drill','⚔️','Sword Drill','Which book is this verse from? 60 seconds',db.g.drill?'best '+db.g.drill.best:''],
  ['time','⏳','Timeline','Put the events in order, from creation to Revelation',db.g.time?'best '+db.g.time.best:''],
  ['quiz','❓','Quick Quiz','Ten multiple-choice questions from any deck','']];
 $('main').innerHTML='<div class="card">'+G.map(function(g){return '<div class="li" data-g="'+g[0]+'"><div class="ic">'+g[1]+'</div><div class="grow"><div class="t">'+g[2]+'</div><div class="s">'+g[3]+'</div></div><div class="r">'+g[4]+'</div></div>';}).join('')+'</div>';
 each('[data-g]',function(el){el.onclick=function(){({match:gMatch,shelf:gShelf,order:gOrder,drill:gDrill,time:gTime,quiz:gQuiz})[el.dataset.g]();};});}
function gMatch(kind){kind=kind||'verses';var src=kind==='verses'?shuffle(D.V).slice(0,6).map(function(v){return [v[0],firstWords(v[1],7)+'…'];}):kind==='people'?shuffle(D.PE).slice(0,6).map(function(p){return [p[1],p[0]];}):shuffle(D.WS).slice(0,6).map(function(p){return ['“'+firstWords(p[0],7)+(p[0].split(' ').length>7?'…':'')+'”',p[1]];});
 var tiles=shuffle(src.map(function(p,i){return {t:p[0],k:i};}).concat(src.map(function(p,i){return {t:p[1],k:i};}))),sel=null,left=6,t0=Date.now(),timer;
 page('Match','<div class="chips" style="margin-bottom:10px">'+[['verses','Verses'],['people','People'],['said','Who said it']].map(function(x){return '<span class="chip'+(x[0]===kind?' on':'')+'" data-k="'+x[0]+'">'+x[1]+'</span>';}).join('')+'</div><div class="row" style="justify-content:space-between;margin-bottom:8px"><b id="mT">0 s</b><span class="mut sm">'+(db.g.match&&db.g.match.best!=null?'best '+db.g.match.best+' s':'')+'</span></div><div class="tiles" id="mG"></div>',{onClose:function(){clearInterval(timer);}});
 each('[data-k]',function(c){c.onclick=function(){clearInterval(timer);gMatch(c.dataset.k);};});
 $('mG').innerHTML=tiles.map(function(t,i){return '<button data-i="'+i+'">'+esc(t.t)+'</button>';}).join('');timer=setInterval(function(){$('mT').textContent=Math.round((Date.now()-t0)/1000)+' s';},500);
 each('#mG button',function(b){b.onclick=function(){var i=+b.dataset.i;if(sel===i)return;if(sel==null){sel=i;b.classList.add('sel');return;}var a=document.querySelector('#mG [data-i="'+sel+'"]');
   if(tiles[sel].k===tiles[i].k){a.classList.add('gone');b.classList.add('gone');left--;sel=null;if(!left){clearInterval(timer);var s=Math.round((Date.now()-t0)/1000),nb=best('match',s,true);addXp(8);setTimeout(function(){page('Match','<div class="big2">'+s+' s</div><p style="text-align:center">'+(nb?'🏆 New best time!':'All matched!')+'</p><button class="btn full" id="mA">Play again</button>');$('mA').onclick=function(){gMatch(kind);};},300);}}
   else{a.classList.add('bad');b.classList.add('bad');var s2=sel;sel=null;setTimeout(function(){a.classList.remove('bad','sel');b.classList.remove('bad');},500);}};});}
function gShelf(){var q=shuffle(D.BK).slice(0,15),k=0,right=0;
 function show(){if(k>=q.length){var nb=best('shelf',right);addXp(right);page('Bookshelf','<div class="big2">'+right+'/'+q.length+'</div><p style="text-align:center">'+(nb?'🏆 New best!':'')+'</p>'+shelfView()+'<button class="btn full" id="sA" style="margin-top:12px">Play again</button>');$('sA').onclick=gShelf;return;}
  var b=q[k];page('Bookshelf','<div class="mut sm">'+(k+1)+' of '+q.length+' · '+right+' right</div><div class="dv" style="text-align:center;margin-top:10px"><div style="font:800 30px Georgia,serif;color:var(--parch)">'+esc(b[0])+'</div><div class="sm mut">'+(D.BK.indexOf(b)<39?'Old Testament':'New Testament')+'</div></div><div class="shelf">'+
   D.DIV.map(function(d,i){var ot=i<5;return (D.BK.indexOf(b)<39)===ot?'<button data-i="'+i+'">'+esc(d)+'</button>':'';}).join('')+'</div>');
  each('.shelf button',function(btn){btn.onclick=function(){var ok=+btn.dataset.i===b[1];if(ok)right++;btn.style.background=ok?'rgba(155,179,106,.4)':'rgba(192,86,107,.4)';if(!ok)document.querySelector('.shelf [data-i="'+b[1]+'"]').style.background='rgba(155,179,106,.4)';
    toast(ok?'✓ '+D.DIV[b[1]]:b[0]+' is in '+D.DIV[b[1]]);k++;setTimeout(show,ok?500:1300);};});}
 show();}
function shelfView(){var cols=['#c08b4a','#8a6d3b','#6f8d4a','#4a6f8d','#5d6fa0','#b5524f','#a0675d','#7a5aa0','#5a8a8a','#a08a3b'];
 return '<div class="card"><h3>The Bible’s library</h3>'+D.DIV.map(function(d,i){return '<div class="sm" style="margin:8px 0 4px;color:var(--mut);font-weight:800">'+esc(d)+'</div><div style="display:flex;gap:2px;flex-wrap:wrap">'+D.BK.filter(function(b){return b[1]===i;}).map(function(b){return '<span title="'+esc(b[0])+'" style="background:'+cols[i]+';color:#fff;font:700 10px system-ui;padding:12px 3px;border-radius:3px;writing-mode:vertical-rl;transform:rotate(180deg);min-height:70px">'+esc(b[0])+'</span>';}).join('')+'</div>';}).join('')+'</div>';}
function gOrder(scope){scope=scope||'all';var round=0,score=0,miss=0;
 function show(){if(round>=6){var nb=best('order',score);addXp(score);page('Books in Order','<div class="big2">'+score+'</div><p style="text-align:center">books placed'+(nb?' · 🏆 new best':'')+'</p><button class="btn full" id="oA">Play again</button>');$('oA').onclick=function(){gOrder(scope);};return;}
  var lo=scope==='ot'?0:scope==='nt'?39:0,hi=scope==='ot'?39:66,st=lo+Math.floor(Math.random()*(hi-lo-4)),run=D.BK.slice(st,st+5).map(function(b){return b[0];}),order=shuffle(run),pos=0;
  page('Books in Order','<div class="chips" style="margin-bottom:10px">'+[['all','Whole Bible'],['ot','Old Testament'],['nt','New Testament']].map(function(x){return '<span class="chip'+(x[0]===scope?' on':'')+'" data-k="'+x[0]+'">'+x[1]+'</span>';}).join('')+'</div><div class="mut sm">Round '+(round+1)+' of 6 · '+score+' placed</div><div id="oDone" class="vtext" style="min-height:40px;margin:10px 0;font-size:17px"></div><div class="ordl" id="oL"></div>');
  each('[data-k]',function(c){c.onclick=function(){gOrder(c.dataset.k);};});
  $('oL').innerHTML=order.map(function(n){return '<button class="btn sec" data-n="'+esc(n)+'">'+esc(n)+'</button>';}).join('');
  each('#oL button',function(b){b.onclick=function(){if(b.dataset.n===run[pos]){pos++;score++;b.style.visibility='hidden';$('oDone').textContent=run.slice(0,pos).join(' → ');if(pos>=5){round++;setTimeout(show,500);}}else{miss++;b.classList.add('shake');setTimeout(function(){b.classList.remove('shake');},400);}};});}
 show();}
function gDrill(){var score=0,left=60,timer,cur;
 function q(){var v=D.V[Math.floor(Math.random()*D.V.length)],bk=v[0].replace(/\s+\d+:.*/,''),opts=shuffle([bk].concat(shuffle(D.BK.map(function(b){return b[0];}).filter(function(n){return n!==bk;})).slice(0,3)));cur={v:v,bk:bk};
  $('dQ').innerHTML='<div class="q" style="font:400 18px/1.5 Georgia,serif;color:var(--parch)">'+esc(v[1])+'</div>';$('dO').innerHTML=opts.map(function(o){return '<button class="btn sec qopt" data-o="'+esc(o)+'">'+esc(o)+'</button>';}).join('');
  each('#dO button',function(b){b.onclick=function(){var ok=b.dataset.o===cur.bk;if(ok)score++;b.classList.add(ok?'ok':'bad');$('dS').textContent=score;setTimeout(q,ok?250:800);if(!ok)toast(cur.v[0]);};});}
 page('Sword Drill','<div class="row" style="justify-content:space-between"><b>⚔️ <span id="dS">0</span></b><b id="dT">60 s</b></div><div class="dv" id="dQ" style="margin-top:10px;min-height:120px"></div><div id="dO"></div>',{onClose:function(){clearInterval(timer);}});q();
 timer=setInterval(function(){left--;$('dT').textContent=left+' s';if(left<=0){clearInterval(timer);var nb=best('drill',score);addXp(score*2);page('Sword Drill','<div class="big2">'+score+'</div><p style="text-align:center">verses placed in 60 seconds'+(nb?' · 🏆 new best':'')+'</p><button class="btn full" id="dA">Again</button>');$('dA').onclick=gDrill;}},1000);}
function gTime(){var round=0,score=0;
 function show(){if(round>=5){var nb=best('time',score);addXp(score);page('Timeline','<div class="big2">'+score+'/5</div><p style="text-align:center">rounds perfect'+(nb?' · 🏆 new best':'')+'</p><div class="card">'+D.TL.map(function(t,i){return '<div class="sm" style="padding:3px 0">'+(i+1)+'. '+esc(t)+'</div>';}).join('')+'</div><button class="btn full" id="tA">Again</button>');$('tA').onclick=gTime;return;}
  var idx=shuffle(D.TL.map(function(_,i){return i;})).slice(0,5).sort(function(a,b){return a-b;}),order=shuffle(idx),pos=0,err=0;
  page('Timeline','<div class="mut sm">Round '+(round+1)+' of 5 · tap the earliest first</div><div id="tDone" style="margin:10px 0"></div><div class="ordl" id="tL"></div>');
  $('tL').innerHTML=order.map(function(i){return '<button class="btn sec" data-i="'+i+'">'+esc(D.TL[i])+'</button>';}).join('');
  each('#tL button',function(b){b.onclick=function(){var i=+b.dataset.i;if(i===idx[pos]){pos++;b.style.visibility='hidden';$('tDone').innerHTML=idx.slice(0,pos).map(function(x){return '<div class="sm" style="color:var(--olive)">✓ '+esc(D.TL[x])+'</div>';}).join('');if(pos>=5){if(!err)score++;round++;setTimeout(show,600);}}else{err++;b.classList.add('shake');setTimeout(function(){b.classList.remove('shake');},400);}};});}
 show();}
function gQuiz(){var pool=CARDS.filter(function(c){return c.kind!=='list'&&c.b.length<90&&c.deck!=='mine';}),qs=shuffle(pool).slice(0,10),k=0,right=0;
 function show(){if(k>=qs.length){addXp(right*2);page('Quick Quiz','<div class="big2">'+right+'/10</div><button class="btn full" id="qA">Again</button>');$('qA').onclick=gQuiz;return;}
  var c=qs[k],uq,same=pool.filter(function(x){return x.deck===c.deck&&x.tag===c.tag&&x.b!==c.b;}),uq=[];shuffle(same).forEach(function(x){if(uq.length<3&&uq.indexOf(x.b)<0)uq.push(x.b);});var opts=shuffle([c.b].concat(uq));
  page('Quick Quiz','<div class="mut sm">'+(k+1)+' of 10 · '+right+' right</div><div class="dv" style="margin-top:10px"><div class="sm" style="color:var(--gold);font-weight:800">'+esc(c.tag)+'</div><div class="q" style="font-size:18px">'+esc(c.f)+'</div></div>'+opts.map(function(o){return '<button class="btn sec qopt" data-o="'+esc(o)+'">'+esc(o)+'</button>';}).join(''));
  each('[data-o]',function(b){b.onclick=function(){var ok=b.dataset.o===c.b;if(ok)right++;b.classList.add(ok?'ok':'bad');if(!ok)each('[data-o]',function(x){if(x.dataset.o===c.b)x.classList.add('ok');});k++;setTimeout(show,ok?600:1400);};});}
 show();}

// ── Pilgrim's Road ──
function renderRoad(){var stn=station(),W=360,rowH=64,per=4,rows=Math.ceil(66/per),H=rows*rowH+60,pts=[];
 for(var i=0;i<66;i++){var r=Math.floor(i/per),c=i%per,x=r%2?W-50-c*((W-100)/(per-1)):50+c*((W-100)/(per-1)),y=40+r*rowH;pts.push([x,y]);}
 var path='M'+pts.map(function(p){return p[0]+','+p[1];}).join(' L');
 var cols=['#c08b4a','#8a6d3b','#6f8d4a','#4a6f8d','#5d6fa0','#b5524f','#a0675d','#7a5aa0','#5a8a8a','#a08a3b'];
 var svg='<svg viewBox="0 0 '+W+' '+H+'"><path d="'+path+'" fill="none" stroke="#3a3122" stroke-width="16" stroke-linecap="round" stroke-linejoin="round"/><path d="'+path+'" fill="none" stroke="#5a4a30" stroke-width="2" stroke-dasharray="4 8"/>';
 pts.forEach(function(p,i){var b=D.BK[i],reached=i<stn;svg+='<g data-b="'+i+'" style="cursor:pointer"><circle cx="'+p[0]+'" cy="'+p[1]+'" r="'+(i===stn?15:12)+'" fill="'+(reached?cols[b[1]]:'#29251c')+'" stroke="'+(i===stn?'#e7b75a':reached?'#f3e7cc':'#4a4130')+'" stroke-width="'+(i===stn?3:1.5)+'"/>'+
   '<text x="'+p[0]+'" y="'+(p[1]+4)+'" text-anchor="middle" font-size="10" font-weight="800" fill="'+(reached?'#fff':'#6d6250')+'">'+(i+1)+'</text><text x="'+p[0]+'" y="'+(p[1]+28)+'" text-anchor="middle" font-size="9.5" fill="'+(reached||i===stn?'#d8cbb0':'#5d5444')+'">'+esc(b[0])+'</text></g>';});
 var me=pts[Math.min(stn,65)];svg+='<text x="'+me[0]+'" y="'+(me[1]-18)+'" text-anchor="middle" font-size="20">🚶</text></svg>';
 var nb=stn<66?D.BK[stn]:null;
 $('main').innerHTML='<div class="card"><h3>🛤 Pilgrim’s Road<small>'+stn+' / 66</small></h3><div class="sm mut">Walk from Genesis to Revelation. Every card you review, verse you build and game you play earns XP; every 40 XP reaches the next book. Tap a book you’ve reached to read about it.</div>'+
  (nb?'<div class="bar" style="margin-top:10px"><i style="width:'+Math.round((db.xp%40)/40*100)+'%;background:var(--gold)"></i></div><div class="sm" style="margin-top:6px">Next: <b>'+esc(nb[0])+'</b> · '+(40-db.xp%40)+' XP to go</div>':'<div style="margin-top:8px;font-weight:800;color:var(--gold)">🎉 You walked the whole Bible!</div>')+'</div><div class="road card">'+svg+'</div>';
 each('[data-b]',function(g){g.onclick=function(){var i=+g.dataset.b,b=D.BK[i];if(i>=stn){toast('Keep walking to reach '+b[0]);return;}
   sheet('<div class="sm" style="color:var(--gold);font-weight:800">Book '+(i+1)+' of 66 · '+esc(D.DIV[b[1]])+' · '+(i<39?'Old':'New')+' Testament</div><div style="font:800 26px Georgia,serif;margin:6px 0">'+esc(b[0])+'</div><div style="font:400 17px/1.5 Georgia,serif;color:var(--parch)">'+esc(b[3])+'</div><div class="sm mut" style="margin-top:8px">'+b[2]+' chapter'+(b[2]>1?'s':'')+(i>0?' · after '+esc(D.BK[i-1][0]):'')+(i<65?' · before '+esc(D.BK[i+1][0]):'')+'</div>');};});}

// ── Settings ──
function settings(){var s=db.settings;page('Settings','<div class="card"><h3>🗂 Daily mix</h3><div class="sm mut">Decks that add new cards to Today.</div><div class="chips" style="flex-wrap:wrap;margin-top:8px">'+DECKS.map(function(d){return '<span class="chip'+(db.mix.indexOf(d.id)>=0?' on':'')+'" data-m="'+d.id+'">'+d.ic+' '+d.n+'</span>';}).join('')+'</div></div>'+
 '<div class="card"><h3>🌱 New cards per day</h3><div class="chips">'+[5,10,15,20,30].map(function(n){return '<span class="chip'+(s.newPer===n?' on':'')+'" data-n="'+n+'">'+n+'</span>';}).join('')+'</div><h3 style="margin-top:12px">🎯 Daily goal (cards)</h3><div class="chips">'+[10,20,30,50].map(function(n){return '<span class="chip'+(s.goal===n?' on':'')+'" data-gl="'+n+'">'+n+'</span>';}).join('')+'</div></div>'+
 '<div class="card"><h3>📖 Verses</h3><label class="row"><input type="checkbox" id="stB" style="width:20px;height:20px"'+(s.both?' checked':'')+'> Also ask the other way (verse → reference)</label><label class="f">Reading speed</label><input type="range" id="stR" min="0.6" max="1.3" step="0.05" value="'+s.rate+'" style="padding:0;accent-color:var(--gold)"></div>'+
 '<div class="card"><h3>💾 Backup</h3><div class="sm mut">Everything stays on this phone. In the app it’s saved automatically each day to Downloads/Hidden Word, and BeyondStride’s nightly backup includes it.</div><div class="row" style="margin-top:8px"><button class="btn sec" id="stE">Back up now</button><button class="btn sec" id="stI">Restore</button><button class="btn sec" id="stA">App menu</button></div></div>'+
 '<div class="card"><h3>ℹ️ About</h3><div class="sm mut">Hidden Word: “Thy word have I hid in mine heart, that I might not sin against thee.” (Psalm 119:11). Scripture quotations are from the King James Version.</div></div>');
 each('[data-m]',function(c){c.onclick=function(){var i=db.mix.indexOf(c.dataset.m);if(i>=0)db.mix.splice(i,1);else db.mix.push(c.dataset.m);save();c.classList.toggle('on');};});
 each('[data-n]',function(c){c.onclick=function(){s.newPer=+c.dataset.n;save();settings();};});each('[data-gl]',function(c){c.onclick=function(){s.goal=+c.dataset.gl;save();settings();};});
 $('stB').onchange=function(){s.both=this.checked;save();build();};$('stR').onchange=function(){s.rate=+this.value;save();say('Thy word is a lamp unto my feet.');};
 $('stE').onclick=exportJson;$('stI').onclick=function(){$('importFile').click();};$('stA').onclick=function(){var b=$('appMenuBtn');if(b)b.click();else toast('App options appear in the installed app');};}
function exportJson(){var a=document.createElement('a');a.href=URL.createObjectURL(new Blob([JSON.stringify({app:'hiddenword',data:db})],{type:'application/json'}));a.download='hidden-word-backup-'+dkey()+'.json';document.body.appendChild(a);a.click();a.remove();toast(window.AndroidApp?'Saved to Downloads/Hidden Word':'Backup downloaded');}
$('importFile').addEventListener('change',function(e){var f=e.target.files&&e.target.files[0];if(!f)return;var rd=new FileReader();rd.onload=function(){try{var j=JSON.parse(rd.result),d=j&&j.data?j.data:j;if(!d||!d.settings||!d.c)throw 0;localStorage.setItem(KEY,JSON.stringify(d));db=load();build();toast('Backup restored');closePage();go('today');}catch(er){toast('That file isn’t a Hidden Word backup');}};rd.readAsText(f);e.target.value='';});
window.HR={exportJson:exportJson};
window.handleAndroidBack=function(){var s=$('appSheetWrap');if(s&&s.classList.contains('open')){s.classList.remove('open');return true;}if($('sheetW').classList.contains('on')){closeSheet();return true;}
 if($('pg').classList.contains('on')){closePage();return true;}if(tab!=='today'){go('today');return true;}return false;};
build();
window.HW={db:function(){return db;},cards:function(){return CARDS;},study:study,verseBuilder:verseBuilder,go:go,games:{match:gMatch,shelf:gShelf,order:gOrder,drill:gDrill,time:gTime,quiz:gQuiz},deckPage:deckPage,settings:settings,editCard:editCard,grade:grade,lcs:lcs};
go('today');
})();
