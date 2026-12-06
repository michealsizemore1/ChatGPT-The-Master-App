// Six Strings — the play-along. Notes or chords scroll toward the line; the microphone checks each one.
// Wait mode pauses the music at each note/chord until you play it (best for learning), then play in time for stars.
(function(){
var COL=['#f87171','#fbbf24','#34d399','#38bdf8','#a78bfa','#f472b6']; // string 1 (high e) … 6 (low E)
var P={};
function $(id){return document.getElementById(id);}
P.open=function(ch,opts){opts=opts||{};var st={ch:ch,kind:ch.kind,items:ch.data.items.map(function(it){var o={};for(var k in it)o[k]=it[k];o.st=0;return o;}),len:ch.data.len,
  bpm:ch.src.bpm||80,bpb:ch.src.bpb||4,speed:(opts.speed||100)/100,wait:opts.wait!==false,guide:!!opts.guide,mic:!!opts.mic,title:ch.src.t,onDone:opts.onDone,
  tb:-1e9,run:false,last:0,idx:0,hits:0,heard:'',hold:0,prevOnset:0,okFrames:0,clickNext:0,preview:false};
 P.st=st;var w=$('pl');w.classList.add('on');
 $('plT').textContent=st.title;$('plSpeed').textContent=Math.round(st.speed*100)+'%';
 $('plWait').classList.toggle('on',st.wait);$('plGuide').classList.toggle('on',st.guide);
 $('plRes').style.display='none';$('plGo').textContent='▶ Start';$('plMsg').textContent=st.mic?'Tap Start, then play when each '+(st.kind==='notes'?'note':'chord')+' reaches the line.':'Microphone is off: you can still play along, without scoring.';
 if(st.kind==='chords')GM.prime(st.items.map(function(i){return i.c;}));
 st.tb=-st.bpb;resize();draw();
 if(st.mic&&!st.unsub)st.unsub=GL.sub(onHear);
 if(window.AndroidApp&&AndroidApp.keepScreenOn)try{AndroidApp.keepScreenOn(true);}catch(e){}
};
P.close=function(){var st=P.st;if(!st)return;st.run=false;cancelAnimationFrame(st.raf);if(st.unsub)st.unsub();st.unsub=null;$('pl').classList.remove('on');
 if(window.AndroidApp&&AndroidApp.keepScreenOn)try{AndroidApp.keepScreenOn(false);}catch(e){}P.st=null;};
P.toggle=function(){var st=P.st;if(!st)return;if(st.done){restart();return;}st.run=!st.run;$('plGo').textContent=st.run?'❚❚ Pause':'▶ Resume';
 if(st.run){GM.ctx();st.last=performance.now();st.clickNext=Math.ceil(st.tb);loop();}};
P.preview=function(){var st=P.st;if(!st)return;restart();st.preview=true;st.guide=true;$('plMsg').textContent='Listening to it once — no scoring.';P.toggle();};
P.setSpeed=function(d){var st=P.st;if(!st)return;st.speed=Math.max(0.4,Math.min(1.2,Math.round((st.speed+d)*10)/10));$('plSpeed').textContent=Math.round(st.speed*100)+'%';};
P.setWait=function(){var st=P.st;st.wait=!st.wait;$('plWait').classList.toggle('on',st.wait);};
P.setGuide=function(){var st=P.st;st.guide=!st.guide;$('plGuide').classList.toggle('on',st.guide);if(st.guide&&st.mic)toastP('The guide sound can confuse the listening. Use headphones, or turn it off to score.');};
P.skip=function(){var st=P.st;if(!st)return;var it=st.items[st.idx];if(it&&it.st===0){it.st=2;st.idx++;st.hold=0;}};
function toastP(t){if(window.toast)window.toast(t);}
function restart(){var st=P.st;st.items.forEach(function(i){i.st=0;});st.idx=0;st.hits=0;st.tb=-st.bpb;st.done=false;st.preview=false;st.run=false;st.okFrames=0;
 $('plRes').style.display='none';$('plGo').textContent='▶ Start';draw();}
function spb(st){return 60/(st.bpm*st.speed);}
function loop(){var st=P.st;if(!st||!st.run)return;var now=performance.now(),dt=Math.min(0.1,(now-st.last)/1000);st.last=now;
 var it=st.items[st.idx];
 // advance time (wait mode: hold at a pending item once it reaches the line)
 var nb=st.tb+dt/spb(st);
 if(st.wait&&st.mic&&!st.preview&&it&&it.st===0&&nb>=it.b){nb=it.b;st.hold+=dt;}
 // count-in and beat clicks
 if(nb>=st.clickNext&&!(st.wait&&st.hold>0)){var kind=(Math.round(st.clickNext)%st.bpb===0)?2:1;if(st.clickNext<0||st.metro!==false)click(kind,st.clickNext<0);st.clickNext=Math.floor(nb)+1;}
 st.tb=nb;
 // guide sound
 st.items.forEach(function(i){if(!i.played&&st.guide&&st.tb>=i.b&&st.tb<i.b+0.3){i.played=1;if(st.kind==='notes')GM.play(i.m,null,0.55,Math.min(2,i.d*spb(st)));else GM.strum(i.c,{vel:0.4});}
   if(st.tb<i.b-0.5)i.played=0;});
 // judge items in real time (missed once past their window)
 var lateB=0.38/spb(st);
 for(var k=st.idx;k<st.items.length;k++){var x=st.items[k];if(x.b>st.tb+1)break;
   if(x.st===0&&!st.wait&&st.tb>x.b+Math.max(lateB,st.kind==='chords'?Math.min(x.d,2/spb(st)):0)){x.st=st.mic&&!st.preview?2:3;}}
 while(st.idx<st.items.length&&st.items[st.idx].st!==0)st.idx++;
 if(st.tb>=st.len+0.5){finish();return;}
 draw();st.raf=requestAnimationFrame(loop);}
function click(kind,count){try{var c=GM.ctx(),o=c.createOscillator(),g=c.createGain(),t=c.currentTime;o.type='square';o.frequency.value=kind===2?1760:1180;
 g.gain.setValueAtTime(0.0001,t);g.gain.exponentialRampToValueAtTime(count?0.35:0.18,t+0.002);g.gain.exponentialRampToValueAtTime(0.0001,t+0.04);o.connect(g);g.connect(GM.master());o.start(t);o.stop(t+0.06);}catch(e){}}
// Listening: mark the current item hit when its note/chord is heard close to its time.
function onHear(r){var st=P.st;if(!st||!st.run||st.preview)return;if(r.onset)st.prevOnset=performance.now();
 var it=st.items[st.idx];if(!it||it.st!==0){st.heard='';return;}
 var early=0.32/spb(st);if(st.tb<it.b-early){st.heard=r.midi?GM.midiName(Math.round(r.midi)):'';return;}
 var prev=st.items[st.idx-1],winStart=performance.now()-((st.tb-(it.b-early))*spb(st)*1000)-120;
 if(st.kind==='notes'){if(!r.midi||r.clar<0.8){st.heard='';return;}var d=r.midi-it.m,ok=Math.abs(d)<0.6||(it.s>=5&&Math.abs(Math.abs(d)-12)<0.6);
   st.heard=GM.midiName(Math.round(r.midi));
   var fresh=st.prevOnset>=winStart||!prev||prev.m!==it.m||st.hold>0.6;
   if(ok&&fresh){hit(it);}}
 else{if(!r.chroma){return;}var m=GL.chordMatch(r.chroma,it.c,false);st.heard=m.best||'';
   if(m.ok){st.okFrames++;var fresh=st.prevOnset>=winStart||!prev||prev.c!==it.c||st.hold>0.5;if(st.okFrames>=3&&fresh)hit(it);}else st.okFrames=Math.max(0,st.okFrames-1);}}
function hit(it){var st=P.st;it.st=1;st.hits++;st.hold=0;st.okFrames=0;st.idx++;it.flash=performance.now();}
function finish(){var st=P.st;st.run=false;st.done=true;cancelAnimationFrame(st.raf);draw();var n=st.items.length,acc=n?Math.round(st.hits/n*100):0;
 var stars=st.mic&&!st.preview?(acc>=90?3:acc>=75?2:acc>=50?1:0):0;
 if(st.preview){$('plGo').textContent='▶ Start';st.done=false;restart();$('plMsg').textContent='Now you try: tap Start.';return;}
 $('plRes').style.display='flex';
 $('plResT').innerHTML=st.mic?('<b style="font-size:40px">'+acc+'%</b><div>'+st.hits+' of '+n+' '+(st.kind==='notes'?'notes':'chords')+(st.wait?' · Wait mode':' · in time')+'</div><div style="font-size:30px;margin-top:4px">'+'★★★'.slice(0,stars)+'<span style="opacity:.25">'+'★★★'.slice(stars)+'</span></div>'+
   (st.wait&&acc>=80?'<div class="sm mut" style="margin-top:6px">Nice! Turn Wait mode off to earn stars playing in time.</div>':''))
   :'<b style="font-size:26px">Done!</b><div class="sm mut">Turn on the microphone to get scored.</div>';
 $('plGo').textContent='↻ Again';
 if(st.onDone)st.onDone({acc:acc,stars:st.wait?Math.min(stars,1):stars,hits:st.hits,n:n,wait:st.wait,mic:st.mic});}
// ── drawing ──
var cv,g,W,H,dpr;
function resize(){cv=$('plCv');dpr=Math.min(2.5,window.devicePixelRatio||1);var r=cv.getBoundingClientRect();W=r.width;H=r.height;cv.width=Math.round(W*dpr);cv.height=Math.round(H*dpr);g=cv.getContext('2d');g.setTransform(dpr,0,0,dpr,0,0);}
window.addEventListener('resize',function(){if(P.st){resize();draw();}});
function draw(){var st=P.st;if(!st||!g)return;g.clearRect(0,0,W,H);var nowX=Math.max(70,W*0.22),ppb=Math.max(56,Math.min(110,W/7))*(st.kind==='chords'?1.15:1);
 function X(b){return nowX+(b-st.tb)*ppb;}
 if(st.kind==='notes'){var top=24,bot=H-34,dy=(bot-top)/5;
   // bar/beat lines
   for(var b=Math.floor(st.tb-3);b<st.tb+W/ppb;b++){if(b<0)continue;var x=X(b);g.strokeStyle=b%st.bpb===0?'rgba(255,255,255,.18)':'rgba(255,255,255,.06)';g.lineWidth=b%st.bpb===0?2:1;g.beginPath();g.moveTo(x,top-8);g.lineTo(x,bot+8);g.stroke();}
   for(var s=1;s<=6;s++){var y=top+(s-1)*dy;g.strokeStyle='rgba(255,255,255,.22)';g.lineWidth=0.8+s*0.35;g.beginPath();g.moveTo(0,y);g.lineTo(W,y);g.stroke();
     g.fillStyle=COL[s-1];g.font='700 12px system-ui';g.fillText(['e','B','G','D','A','E'][s-1],6,y-4);}
   nowLine(nowX,top-14,bot+14);
   st.items.forEach(function(it,i){var x=X(it.b);if(x<-40||x>W+40)return;var y=top+(it.s-1)*dy,len=Math.max(0,it.d*ppb-14);
     g.fillStyle=it.st===1?'rgba(34,197,94,.35)':it.st===2?'rgba(248,113,113,.25)':hexA(COL[it.s-1],.28);g.fillRect(x,y-7,len,14);
     var r=15;g.beginPath();g.arc(x,y,r,0,7);g.fillStyle=it.st===1?'#22c55e':it.st===2?'#7f1d1d':COL[it.s-1];g.fill();
     if(i===st.idx&&it.st===0){g.lineWidth=3;g.strokeStyle='#fff';g.stroke();}
     g.fillStyle=it.st===2?'#fecaca':'#0b1016';g.font='900 15px system-ui';g.textAlign='center';g.fillText(String(it.f),x,y+5);g.textAlign='left';
     if(it.st===1&&it.flash&&performance.now()-it.flash<400){g.beginPath();g.arc(x,y,r+(performance.now()-it.flash)/12,0,7);g.strokeStyle='rgba(34,197,94,.6)';g.lineWidth=2;g.stroke();}});
   var cur=st.items[st.idx];hud(cur?('String '+['e','B','G','D','A','E'][cur.s-1]+' · fret '+cur.f+' · '+GM.noteName(cur.m)):'',st);}
 else{var mid=H*0.56,hh=Math.min(70,H*0.32);
   for(var b2=Math.floor(st.tb-3);b2<st.tb+W/ppb;b2++){if(b2<0)continue;var x2=X(b2);g.fillStyle=b2%st.bpb===0?'rgba(255,255,255,.35)':'rgba(255,255,255,.14)';g.fillRect(x2-1,mid+hh/2+8,2,b2%st.bpb===0?14:8);}
   nowLine(nowX,mid-hh/2-26,mid+hh/2+26);
   st.items.forEach(function(it,i){var x=X(it.b);var w=it.d*ppb-6;if(x+w<-10||x>W+10)return;
     g.fillStyle=it.st===1?'rgba(34,197,94,.28)':it.st===2?'rgba(248,113,113,.18)':i===st.idx?'rgba(56,189,248,.22)':'rgba(255,255,255,.07)';rr(x,mid-hh/2,w,hh,12);g.fill();
     g.strokeStyle=it.st===1?'#22c55e':it.st===2?'#f87171':i===st.idx?'#38bdf8':'rgba(255,255,255,.18)';g.lineWidth=2;g.stroke();
     g.fillStyle='#eef3f8';g.font='900 26px system-ui';g.fillText(it.c,x+12,mid+9);
     if(it.ly){g.fillStyle='rgba(238,243,248,.6)';g.font='600 12px system-ui';g.fillText(it.ly.slice(0,Math.max(4,Math.floor(w/7))),x+12,mid+hh/2-8);}});
   var cur2=st.items[st.idx],nx=st.items[st.idx+1];hud(cur2?('Play '+cur2.c+(nx?'  ·  next '+nx.c:'')):'',st);
   var dg=document.getElementById('plChord');if(dg){var want=cur2?cur2.c:'';if(dg.dataset.c!==want){dg.dataset.c=want;dg.innerHTML=want?GM.diagram(want,{w:84}):'';}}}
 if(st.tb<0){g.fillStyle='rgba(0,0,0,.35)';g.fillRect(0,0,W,H);g.fillStyle='#fff';g.font='900 64px system-ui';g.textAlign='center';g.fillText(String(Math.ceil(-st.tb)),W/2,H/2+22);g.textAlign='left';}
 var pct=Math.max(0,Math.min(1,st.tb/st.len));g.fillStyle='rgba(255,255,255,.08)';g.fillRect(0,H-4,W,4);g.fillStyle='#22c55e';g.fillRect(0,H-4,W*pct,4);}
function nowLine(x,y0,y1){g.strokeStyle='rgba(250,204,21,.9)';g.lineWidth=3;g.beginPath();g.moveTo(x,y0);g.lineTo(x,y1);g.stroke();}
function hud(t,st){var el=$('plNow');if(el)el.textContent=t;var h=$('plHear');if(h)h.textContent=st.mic?(st.heard?'Hearing '+st.heard:'Listening…'):'Mic off';
 var sc=$('plScore');if(sc)sc.textContent=st.hits+' / '+st.items.length;}
function rr(x,y,w,h,r){g.beginPath();g.moveTo(x+r,y);g.arcTo(x+w,y,x+w,y+h,r);g.arcTo(x+w,y+h,x,y+h,r);g.arcTo(x,y+h,x,y,r);g.arcTo(x,y,x+w,y,r);g.closePath();}
function hexA(h,a){var n=parseInt(h.slice(1),16);return 'rgba('+(n>>16)+','+((n>>8)&255)+','+(n&255)+','+a+')';}
window.GPlay=P;
})();
