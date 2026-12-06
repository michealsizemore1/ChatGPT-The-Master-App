// Six Strings — tools: tuner, metronome, chord library & finder, chord check, one-minute changes, strumming trainer,
// scales, fretboard note game and ear training.
(function(){
function $(id){return document.getElementById(id);}var esc=GM.esc,T={};
function each(sel,fn){[].forEach.call(document.querySelectorAll(sel),fn);}
T.renderTab=function(){var L=[['tuner','🎯','Tuner','Tune by ear-free: the app listens'],['metro','🥁','Metronome','Tempo, time signature, speed trainer'],['chords','🖐','Chord library','Every chord, with sound — and a chord finder'],
  ['changes','⏱','One-minute changes','The fastest way to smooth chord changes'],['strum','🎶','Strumming trainer','Patterns with the metronome, timing feedback'],['check','✅','Chord check','Strum a chord and see if every string rings'],
  ['scales','🎼','Scales & fretboard','See any scale on the neck and hear it'],['notes','🗺','Fretboard note game','Learn the notes on the neck'],['ear','👂','Ear training','Intervals and chord qualities'],['settings','⚙️','Settings & backup','Goal, screen, backup']];
  $('main').innerHTML='<div class="card">'+L.map(function(t){return '<div class="li" data-t="'+t[0]+'"><div class="ic">'+t[1]+'</div><div class="grow"><div class="t">'+t[2]+'</div><div class="s">'+t[3]+'</div></div><div class="r">›</div></div>';}).join('')+'</div>';
  each('[data-t]',function(el){el.onclick=function(){var k=el.dataset.t;GS.setBack(null);({tuner:T.tuner,metro:T.metro,chords:T.chords,changes:function(){T.changes('Em','Am');},strum:function(){T.strum('D DU UDU',70);},
    check:function(){T.chordCheck('Em');},scales:function(){T.scales('A','minpent');},notes:function(){T.noteGame({});},ear:function(){T.ear({m:'interval'});},settings:T.settings})[k]();};});};

// ── Tuner ──
var TUNINGS={'Standard (E A D G B E)':[40,45,50,55,59,64],'Drop D (D A D G B E)':[38,45,50,55,59,64],'Half step down (E♭)':[39,44,49,54,58,63],'Open G (D G D G B D)':[38,43,50,55,59,62],'DADGAD':[38,45,50,55,57,62]};
T.tuner=function(opt){opt=opt||{};var tn=GS.db.settings.tuning||'Standard (E A D G B E)',strs=TUNINGS[tn],ok={},sel=-1,hold=0,unsub=null,sm=null;
  var h='<div class="chips" id="tuChips">'+Object.keys(TUNINGS).map(function(k){return '<span class="chip'+(k===tn?' on':'')+'" data-tu="'+esc(k)+'">'+esc(k.split(' (')[0])+'</span>';}).join('')+'</div>'+
   '<div class="tun-note" id="tuN">—</div><div class="tun-cents" id="tuC">Pluck a string</div><div class="gauge"><div class="scale"></div>'+[-50,-40,-30,-20,-10,0,10,20,30,40,50].map(function(c){return '<div class="tick'+(c===0?' mid':'')+'" style="left:calc('+(50+c)+'% - 1px)"></div>';}).join('')+'<div class="needle" id="tuNd"></div></div>'+
   '<div class="row" style="justify-content:space-between;font:700 11px system-ui;color:var(--mut);margin:-6px 6px 12px"><span>♭ flat · tighten</span><span>sharp · loosen ♯</span></div>'+
   '<div class="strs" id="tuS">'+strs.map(function(m,i){return '<button data-s="'+i+'">'+GM.noteName(m).replace('#','♯')+'<div style="font:600 9px system-ui;color:var(--mut)">'+(6-i)+'</div></button>';}).join('')+'</div>'+
   '<div class="sm mut" style="text-align:center;margin-top:10px">Auto mode picks the nearest string. Tap a string to lock onto it, or long-press to hear its note.</div>'+
   '<div id="tuDone" class="card" style="display:none;margin-top:12px;border-color:rgba(34,197,94,.5);text-align:center">✅ All six strings are in tune!</div>';
  GS.page('Tuner',h,{keepOn:true,onClose:function(){if(unsub)unsub();}});
  each('[data-tu]',function(c){c.onclick=function(){GS.db.settings.tuning=c.dataset.tu;GS.save();T.tuner(opt);};});
  each('#tuS button',function(b){var i=+b.dataset.s,lp=null;b.onclick=function(){sel=sel===i?-1:i;each('#tuS button',function(x){x.classList.toggle('on',+x.dataset.s===sel);});};
    b.addEventListener('pointerdown',function(){lp=setTimeout(function(){GM.play(strs[i],null,0.7,2);lp=null;},450);});b.addEventListener('pointerup',function(){clearTimeout(lp);});});
  GS.ensureMic().then(function(on){if(!on){$('tuC').textContent='The tuner needs the microphone.';return;}
    unsub=GL.sub(function(r){if(!r.midi||r.clar<0.86||r.rms<0.01){return;}
      sm=sm==null?r.midi:sm*0.6+r.midi*0.4;var mi=sm,idx=sel;if(idx<0){var bd=1e9;strs.forEach(function(m,i){var d=Math.abs(m-mi);if(d<bd){bd=d;idx=i;}});}
      var target=strs[idx],cents=Math.round((mi-target)*100);if(Math.abs(cents)>350){cents=Math.round((mi-Math.round(mi))*100);target=Math.round(mi);}
      var c=Math.max(-50,Math.min(50,cents));$('tuN').textContent=GM.noteName(target).replace('#','♯');$('tuN').style.color=Math.abs(cents)<=5?'var(--ok)':'';
      $('tuC').textContent=(cents>0?'+':'')+cents+' cents · '+(Math.abs(cents)<=5?'in tune ✓':cents<0?'tune up ↑':'tune down ↓');$('tuNd').style.left='calc('+(50+c)+'% - 2px)';$('tuNd').style.background=Math.abs(cents)<=5?'var(--ok)':'var(--acc)';
      each('#tuS button',function(x){x.classList.toggle('on',+x.dataset.s===idx&&sel<0?false:+x.dataset.s===sel);});
      if(Math.abs(cents)<=5&&strs[idx]===target){hold++;if(hold>8&&!ok[idx]){ok[idx]=1;var b=document.querySelector('#tuS [data-s="'+idx+'"]');if(b)b.classList.add('ok');
        if(Object.keys(ok).length===6){$('tuDone').style.display='block';GS.did('tune');if(opt.onAll)opt.onAll();}}}else hold=0;});});};

// ── Metronome ──
T.metro=function(bpm){var M=GM.Metro;if(bpm)M.bpm=bpm;var taps=[];
  var h='<div class="bpm" id="mB">'+M.bpm+'</div><div style="text-align:center" class="mut sm">beats per minute · <span id="mName">'+tempoName(M.bpm)+'</span></div>'+
   '<input type="range" id="mR" min="30" max="240" value="'+M.bpm+'" style="margin:14px 0"><div class="row" style="justify-content:center"><button class="btn sec" data-d="-5">−5</button><button class="btn sec" data-d="-1">−1</button><button class="btn sec" data-d="1">+1</button><button class="btn sec" data-d="5">+5</button><button class="btn sec" id="mTap">Tap</button></div>'+
   '<div class="beats" id="mBeats"></div><button class="btn full" id="mGo" style="font-size:18px">'+(M.on?'■ Stop':'▶ Start')+'</button>'+
   '<label class="f">Beats per bar</label><div class="chips">'+[2,3,4,6].map(function(n){return '<span class="chip'+(M.bpb===n?' on':'')+'" data-bpb="'+n+'">'+n+'/4</span>';}).join('')+'</div>'+
   '<label class="f">Clicks per beat</label><div class="chips">'+[[1,'♩ 1'],[2,'♫ 2'],[3,'3 (triplets)'],[4,'4']].map(function(n){return '<span class="chip'+(M.sub===n[0]?' on':'')+'" data-sub="'+n[0]+'">'+n[1]+'</span>';}).join('')+'</div>'+
   '<label class="f">Volume</label><input type="range" id="mV" min="0" max="100" value="'+Math.round(M.vol*100)+'">'+
   '<div class="card" style="margin-top:14px"><h3>📈 Speed trainer</h3><div class="sm mut">Start slow and let the tempo climb as you play.</div><div class="row" style="margin-top:8px"><label class="grow">Up to<input type="number" id="mTo" value="'+(M.bpm+20)+'"></label><label class="grow">+ BPM<input type="number" id="mSt" value="2"></label><label class="grow">every bars<input type="number" id="mEv" value="4"></label></div>'+
   '<label class="row" style="margin-top:8px"><input type="checkbox" id="mTr" style="width:20px;height:20px"'+(M.trainer?' checked':'')+'> Speed trainer on</label></div>';
  GS.page('Metronome',h,{keepOn:true});
  function setB(v){M.bpm=Math.max(30,Math.min(240,Math.round(v)));$('mB').textContent=M.bpm;$('mR').value=M.bpm;$('mName').textContent=tempoName(M.bpm);}
  function dots(){$('mBeats').innerHTML=Array.from({length:M.bpb},function(_,i){return '<i class="'+(i===0?'acc':'')+'"></i>';}).join('');}dots();
  M.onBeat=function(b){var ds=document.querySelectorAll('#mBeats i');[].forEach.call(ds,function(d,i){d.classList.toggle('on',i===b);});};M.onTempo=function(v){if($('mB'))setB(v);};
  $('mR').oninput=function(){setB(+this.value);};each('[data-d]',function(b){b.onclick=function(){setB(M.bpm+(+b.dataset.d));};});
  $('mTap').onclick=function(){var n=performance.now();taps=taps.filter(function(t){return n-t<2500;});taps.push(n);if(taps.length>=3){var d=(taps[taps.length-1]-taps[0])/(taps.length-1);setB(60000/d);}};
  $('mGo').onclick=function(){if(M.on){M.stop();this.textContent='▶ Start';}else{applyTr();M.start();this.textContent='■ Stop';}};
  each('[data-bpb]',function(c){c.onclick=function(){M.bpb=+c.dataset.bpb;each('[data-bpb]',function(x){x.classList.toggle('on',x===c);});dots();};});
  each('[data-sub]',function(c){c.onclick=function(){M.sub=+c.dataset.sub;each('[data-sub]',function(x){x.classList.toggle('on',x===c);});};});
  $('mV').oninput=function(){M.vol=this.value/100;};
  function applyTr(){M.trainer=$('mTr').checked?{to:+$('mTo').value||M.bpm+20,step:+$('mSt').value||2,every:+$('mEv').value||4}:null;}
  $('mTr').onchange=applyTr;};
function tempoName(b){return b<60?'Largo (very slow)':b<76?'Adagio (slow)':b<108?'Andante / Moderato':b<120?'Allegretto':b<156?'Allegro (fast)':'Presto (very fast)';}

// ── Chord library & finder ──
var ROOTS=['C','C#','D','Eb','E','F','F#','G','Ab','A','Bb','B'],QS=[['','Major'],['m','Minor'],['7','7'],['maj7','maj7'],['m7','m7'],['sus2','sus2'],['sus4','sus4'],['add9','add9'],['5','Power'],['6','6'],['dim','dim'],['aug','aug']];
T.chords=function(){var st={r:'',q:'',tab:'lib'};function render(){var h='<div class="chips" style="margin-bottom:8px"><span class="chip'+(st.tab==='lib'?' on':'')+'" data-tab="lib">📚 Library</span><span class="chip'+(st.tab==='find'?' on':'')+'" data-tab="find">🔎 Chord finder</span></div>';
   if(st.tab==='lib'){h+='<div class="chips">'+'<span class="chip'+(!st.r?' on':'')+'" data-r="">Beginner</span>'+ROOTS.map(function(r){return '<span class="chip'+(st.r===r?' on':'')+'" data-r="'+r+'">'+r+'</span>';}).join('')+'</div>';
     if(st.r)h+='<div class="chips">'+QS.map(function(q){return '<span class="chip'+(st.q===q[0]?' on':'')+'" data-q="'+q[0]+'">'+q[1]+'</span>';}).join('')+'</div>';
     var list=st.r?(st.q!==''||true?QS.filter(function(q){return st.q===''||q[0]===st.q;}).map(function(q){return st.r+q[0];}):[]):['Em','Am','E','A','D','G','C','Dm','E7','A7','D7','G7','B7','F','Fmaj7','Cmaj7','Am7','Em7','Dsus2','Dsus4','Asus2','Asus4','Cadd9','Bm','E5','A5','G/B','D/F#'];
     h+='<div class="cgrid" style="margin-top:8px">'+list.map(function(n){return '<div data-c="'+esc(n)+'">'+GM.diagram(n,{w:90})+'</div>';}).join('')+'</div>';}
   else{h+='<div class="sm mut">Tap the frets you\'re holding (tap the nut row for open, tap again to mute). The app names the chord.</div><div class="fbwrap fit" id="cfFb"></div><div id="cfOut" class="card" style="margin-top:10px"></div><button class="btn sec" id="cfClr">Clear</button>';}
   GS.page('Chords',h);
   each('[data-tab]',function(c){c.onclick=function(){st.tab=c.dataset.tab;render();};});each('[data-r]',function(c){c.onclick=function(){st.r=c.dataset.r;st.q='';render();};});each('[data-q]',function(c){c.onclick=function(){st.q=c.dataset.q;render();};});
   each('[data-c]',function(c){c.onclick=function(){chordSheet(c.dataset.c);};});
   if(st.tab==='find')finder();}
  render();};
function chordSheet(n){var p=GM.parse(n),shs=GM.shapes(n);GM.strum(n);
  GS.sheet('<h3 style="margin:0">'+esc(n)+' <span class="mut sm">'+(p?GM.QNAME[p.q]:'')+'</span></h3><div class="sm mut" style="margin:4px 0">Notes: '+(p?p.pcs.map(function(x){return GM.NOTES[x];}).join(' · '):'')+'</div>'+
   '<div class="chordrow">'+shs.map(function(s,i){return '<div class="cdw" data-v="'+i+'">'+GM.diagram(n,{shape:s,w:110,noName:true})+'<div class="sm mut" style="text-align:center">'+(i===0?'Main':'Shape '+(i+1))+'</div></div>';}).join('')+'</div>'+
   '<div class="row"><button class="btn sec" id="csD">↓ Strum</button><button class="btn sec" id="csA">Arpeggio</button><button class="btn blue" id="csC">✅ Check it</button></div>');
  var v=0;each('[data-v]',function(e){e.onclick=function(){v=+e.dataset.v;GM.strum(n,{shape:shs[v]});};});
  $('csD').onclick=function(){GM.strum(n,{shape:shs[v]});};$('csA').onclick=function(){GM.strum(n,{shape:shs[v],gap:0.22,vel:0.5});};$('csC').onclick=function(){GS.closeSheet();T.chordCheck(n);};}
function finder(){var fr=[-1,-1,-1,-1,-1,-1];function draw(){var mk=[];fr.forEach(function(f,i){if(f>=0)mk.push({s:6-i,f:f,label:GM.noteName(GM.OPEN[i]+f)});});
   $('cfFb').innerHTML=GM.fretboard(mk,{frets:7,w:520,h:170,tap:true});
   each('#cfFb .fbtap',function(r){r.onclick=function(){var s=+r.dataset.s,f=+r.dataset.f,i=6-s;fr[i]=fr[i]===f?(f===0?-1:-1):f;if(fr[i]===-1&&f===0&&r._z){}draw();name();};});}
  function name(){var pcs=[],bass=null;fr.forEach(function(f,i){if(f>=0){var m=GM.OPEN[i]+f;if(bass==null)bass=m%12;if(pcs.indexOf(m%12)<0)pcs.push(m%12);}});var out=$('cfOut');
   if(pcs.length<2){out.innerHTML='<div class="mut">Choose at least two notes.</div>';return;}var res=[];
   for(var r=0;r<12;r++)for(var q in GM.Q){var set=GM.Q[q].map(function(x){return (r+x)%12;});if(set.length!==pcs.length)continue;if(pcs.every(function(x){return set.indexOf(x)>=0;})){var nm=GM.NOTES[r]+q+(bass!==r?'/'+GM.NOTES[bass]:'');res.push({n:nm,root:r===bass});}}
   res.sort(function(a,b){return (b.root?1:0)-(a.root?1:0);});
   out.innerHTML=res.length?'<div style="font:900 26px system-ui">'+esc(res[0].n)+'</div>'+(res.length>1?'<div class="sm mut">Also: '+res.slice(1,4).map(function(x){return esc(x.n);}).join(', ')+'</div>':'')+'<div class="sm mut">Notes: '+pcs.map(function(x){return GM.NOTES[x];}).join(' ')+'</div>':'<div class="mut">Not a standard chord. Notes: '+pcs.map(function(x){return GM.NOTES[x];}).join(' ')+'</div>';
   var ms=[];fr.forEach(function(f,i){if(f>=0)ms.push(GM.OPEN[i]+f);});ms.forEach(function(m,i){GM.play(m,GM.ctx().currentTime+i*0.02,0.4);});}
  draw();name();$('cfClr').onclick=function(){fr=[-1,-1,-1,-1,-1,-1];draw();name();};}

// ── Chord check: strum the chord, then (optional) string by string ──
T.chordCheck=function(n,opt){opt=opt||{};var sh=GM.shapes(n)[opt.full&&GM.shapes(n)[1]?1:0],good=0,unsub=null,mode='strum',si=0,lastOk=0,heardAt=0;
  var strs=[];if(sh)sh.f.forEach(function(f,i){if(f>=0)strs.push({i:i,m:GM.OPEN[i]+f,s:6-i});});
  var h='<div class="row" style="justify-content:center">'+GM.diagram(n,{shape:sh,w:150})+'</div><div class="chips" style="justify-content:center;margin:8px 0"><span class="chip on" data-m="strum">Strum check</span><span class="chip" data-m="str">String by string</span></div>'+
   '<div id="ccBox" class="card" style="text-align:center"></div><div class="row"><button class="btn sec grow" id="ccHear">🔊 Hear '+esc(n)+'</button></div>';
  GS.page('Check: '+n,h,{keepOn:true,onClose:function(){if(unsub)unsub();}});
  function ui(){var b=$('ccBox');if(!b)return;if(mode==='strum')b.innerHTML='<div style="font:900 22px system-ui" id="ccMsg">Strum '+esc(n)+'</div><div class="sm mut" id="ccSub">Let it ring. 3 clean strums complete the check.</div><div style="font-size:30px;margin-top:8px">'+'✅'.repeat(good)+'<span style="opacity:.25">'+'⬜'.repeat(Math.max(0,3-good))+'</span></div>';
    else b.innerHTML='<div class="sm mut">Pick each string slowly, one at a time, low to high.</div><div class="strs" style="margin:10px 0">'+strs.map(function(x,k){return '<button class="'+(k<si?'ok':k===si?'on':'')+'">'+['E','A','D','G','B','e'][x.i]+'</button>';}).join('')+'</div><div id="ccMsg" style="font:800 16px system-ui">'+(si<strs.length?'Pick the '+['low E','A','D','G','B','high e'][strs[si].i]+' string':'Every string rings clearly! ✅')+'</div><div class="sm mut" id="ccSub"></div>';}
  ui();each('[data-m]',function(c){c.onclick=function(){mode=c.dataset.m;si=0;each('[data-m]',function(x){x.classList.toggle('on',x===c);});ui();};});
  $('ccHear').onclick=function(){GM.strum(n,{shape:sh});};
  GS.ensureMic().then(function(on){if(!on){$('ccSub').textContent='Turn on the microphone to check the chord.';return;}var okF=0,hits=0;
    unsub=GL.sub(function(r){if(mode==='strum'){if(r.onset){okF=0;heardAt=performance.now();}if(!r.chroma||performance.now()-heardAt>1200)return;var m=GL.chordMatch(r.chroma,n,true);
        if(m.ok){okF++;if(okF===3&&performance.now()-lastOk>900){lastOk=performance.now();good=Math.min(3,good+1);ui();$('ccMsg').textContent='✅ That’s '+n+'!';if(good>=3){GS.addXp(10);if(opt.onDone)opt.onDone();$('ccSub').textContent='Check complete. Try string by string to hunt buzzes.';}}}
        else if(okF===0&&performance.now()-heardAt>500&&performance.now()-heardAt<560){$('ccMsg').textContent=m.best&&m.best!==n?'Sounds closer to '+m.best+'…':'Not quite. Check each finger.';$('ccSub').textContent='Try “String by string” to find a muted or buzzing string.';}}
      else{if(si>=strs.length||!r.midi||r.clar<0.85)return;var tg=strs[si],d=r.midi-tg.m;if(Math.abs(d)<0.6){hits++;if(hits>=3){hits=0;si++;ui();if(si>=strs.length)GS.addXp(5);}}
        else if(r.onset||Math.abs(d)<2.5){$('ccSub').textContent='Hearing '+GM.midiName(Math.round(r.midi))+(Math.abs(d)<2.5?' — close: press nearer the fret, fingertip upright':' — that might be another string');hits=0;}}});});};

// ── One-minute changes ──
T.changes=function(a,b,opt){opt=opt||{};var n=0,left=60,run=false,timer=null,auto=true,unsub=null,last=null,okF=0;
  var pairs=[['Em','Am'],['A','D'],['D','E'],['G','C'],['C','D'],['G','D'],['C','G'],['Am','C'],['C','F'],['Am','F'],['G','Em'],['D','Bm'],['A7','D7']];
  var h='<div class="chips">'+pairs.map(function(p){return '<span class="chip'+(p[0]===a&&p[1]===b?' on':'')+'" data-p="'+p.join('|')+'">'+p.join(' ↔ ')+'</span>';}).join('')+'</div>'+
   '<div class="row" style="justify-content:center;gap:24px;margin:8px 0">'+GM.diagram(a,{w:110})+GM.diagram(b,{w:110})+'</div>'+
   '<div class="big" id="chN">0</div><div style="text-align:center" class="mut" id="chT">changes · 60 s</div>'+
   '<button class="btn full" id="chGo" style="margin-top:12px;font-size:18px">▶ Start the minute</button><button class="btn sec full" id="chTap" style="margin-top:8px;height:90px;font-size:18px">Tap here after each change (+1)</button>'+
   '<label class="row" style="margin-top:10px"><input type="checkbox" id="chAuto" checked style="width:20px;height:20px"> Count automatically by listening</label>'+
   '<div class="card" style="margin-top:12px"><h3>History<small>best '+(GS.bestChange(a,b)||'—')+'</small></h3><div class="sm mut">'+((GS.db.changes[[a,b].sort().join('|')]||[]).slice(-10).map(function(x){return x.d.slice(5)+': <b style="color:var(--txt)">'+x.n+'</b>';}).join(' · ')||'Strum each chord once; count every switch. Aim for 30+.')+'</div></div>';
  GS.page('One-minute changes',h,{keepOn:true,onClose:function(){clearInterval(timer);if(unsub)unsub();}});
  each('[data-p]',function(c){c.onclick=function(){var p=c.dataset.p.split('|');clearInterval(timer);if(unsub)unsub();T.changes(p[0],p[1],opt);};});
  function inc(){if(!run)return;n++;$('chN').textContent=n;}
  $('chTap').onclick=inc;$('chAuto').onchange=function(){auto=this.checked;};
  $('chGo').onclick=function(){if(run)return;n=0;left=60;$('chN').textContent='0';run=true;last=null;this.textContent='Go!';
    GS.ensureMic(true).then(function(on){if(on&&!unsub)unsub=GL.sub(function(r){if(!run||!auto||!r.chroma)return;var ma=GL.chordMatch(r.chroma,a),mb=GL.chordMatch(r.chroma,b),cur=ma.ok&&ma.score>=mb.score?a:mb.ok?b:null;
       if(cur&&cur!==last){okF++;if(okF>=2){if(last)inc();last=cur;okF=0;}}else okF=0;});});
    timer=setInterval(function(){left--;$('chT').textContent='changes · '+left+' s';if(left<=0){clearInterval(timer);run=false;$('chGo').textContent='▶ Again';
      var k=[a,b].sort().join('|');(GS.db.changes[k]=GS.db.changes[k]||[]).push({d:GS.dkey(),n:n});GS.addXp(10);GS.did('chg:'+a+'|'+b);GS.save();
      var best=GS.bestChange(a,b);GS.toast(n>=best?'🏆 New best: '+n+' changes!':n+' changes (best '+best+')');if(opt.onDone)opt.onDone();
      try{var c=GM.ctx(),o=c.createOscillator(),g=c.createGain();o.frequency.value=660;g.gain.value=0.3;o.connect(g);g.connect(GM.master());o.start();o.stop(c.currentTime+0.4);}catch(e){}}},1000);};};

// ── Strumming trainer ──
var PATS=[['D D D D','All downs'],['D DUD DU','Folk 1'],['D DU UDU','Down, down-up, up-down-up'],['D X DUXU','With chucks'],['D DUDU','Waltz (3/4)'],['DUDUDUDU','Fast 8ths']];
T.strum=function(p,bpm,opt){opt=opt||{};var M=GM.Metro,chord=opt.chord||'G',guide=true,slots=slotsOf(p),bpb=opt.bpb||(slots.length===6?3:4),unsub=null,cur=-1,hits=0,tot=0,t0=0,on=false,beats=0;
  var h='<div class="chips">'+PATS.map(function(x){return '<span class="chip'+(x[0]===p?' on':'')+'" data-pt="'+x[0]+'">'+GS.strumPretty(x[0])+'</span>';}).join('')+'</div>'+
   '<div class="sm mut" style="margin-top:6px">'+esc((PATS.filter(function(x){return x[0]===p;})[0]||[0,'Custom'])[1])+' · ↓ down · ↑ up · ✕ muted chuck · · = miss the strings (hand keeps moving)</div>'+
   '<div class="slots" id="stS">'+slots.map(function(s,i){return '<div><b>'+({D:'↓',U:'↑',X:'✕'}[s]||'')+'</b><span>'+(i%2===0?(i/2+1):'&')+'</span></div>';}).join('')+'</div>'+
   '<div class="row" style="justify-content:center"><button class="btn sec" id="stM">−</button><b id="stB" style="font:900 26px system-ui;min-width:90px;text-align:center">'+bpm+' BPM</b><button class="btn sec" id="stP">+</button></div>'+
   '<div class="chips" style="justify-content:center;margin:10px 0">'+['Em','Am','G','C','D','A','E'].map(function(c){return '<span class="chip'+(c===chord?' on':'')+'" data-ch="'+c+'">'+c+'</span>';}).join('')+'</div>'+
   '<button class="btn full" id="stGo" style="font-size:18px">▶ Start</button><label class="row" style="margin-top:8px"><input type="checkbox" id="stG" checked style="width:20px;height:20px"> Play the pattern for me (turn off to play it yourself)</label>'+
   '<div class="card" style="margin-top:10px;text-align:center"><div style="font:900 24px system-ui" id="stScore">—</div><div class="sm mut">strums on time (the app listens for each strum)</div></div>';
  GS.page('Strumming trainer',h,{keepOn:true,onClose:function(){M.stop();M.onBeat=null;clearInterval(T._st);if(unsub)unsub();}});
  each('[data-pt]',function(c){c.onclick=function(){M.stop();clearInterval(T._st);if(unsub)unsub();T.strum(c.dataset.pt,bpm,{chord:chord,onDone:opt.onDone});};});
  each('[data-ch]',function(c){c.onclick=function(){chord=c.dataset.ch;each('[data-ch]',function(x){x.classList.toggle('on',x===c);});};});
  $('stM').onclick=function(){bpm=Math.max(40,bpm-5);$('stB').textContent=bpm+' BPM';M.bpm=bpm;};$('stP').onclick=function(){bpm=Math.min(180,bpm+5);$('stB').textContent=bpm+' BPM';M.bpm=bpm;};
  $('stG').onchange=function(){guide=this.checked;};
  $('stGo').onclick=function(){if(on){on=false;M.stop();clearInterval(T._st);this.textContent='▶ Start';return;}on=true;this.textContent='■ Stop';hits=0;tot=0;beats=0;
    M.bpm=bpm;M.bpb=bpb;M.sub=1;M.trainer=null;GM.prime([chord]);M.start();t0=M.next;
    T._st=setInterval(function(){var c=GM.ctx(),e=(c.currentTime-t0)/(60/M.bpm),k=Math.floor(e*2);if(e<0)return;var s=((k%slots.length)+slots.length)%slots.length;
      if(k!==cur){cur=k;each('#stS b',function(b,i){b.classList.toggle('on',i===s);});if(guide&&slots[s]!==' '){if(slots[s]==='X'){noise();}else GM.strum(chord,{up:slots[s]==='U',vel:slots[s]==='U'?0.3:0.42,len:60/M.bpm*0.9});}
        if(k>0&&k%slots.length===0){beats++;if(beats>=8&&opt.onDone&&!T._doneOnce){T._doneOnce=1;opt.onDone();}}}},12);
    GS.ensureMic(true).then(function(ok){if(ok&&!unsub&&!guide)unsub=GL.sub(function(r){if(!r.onset||!on)return;var c=GM.ctx(),e=(c.currentTime-0.06-t0)/(60/M.bpm)*2,k=Math.round(e),s=((k%slots.length)+slots.length)%slots.length,off=Math.abs(e-k);
       tot++;if(slots[s]!==' '&&off<0.3)hits++;$('stScore').textContent=Math.round(hits/tot*100)+'% ('+hits+'/'+tot+')';});});};
  T._doneOnce=0;};
function slotsOf(p){var a=p.split('').map(function(c){return c==='D'||c==='U'||c==='X'?c:' ';}),n=a.length<=6?6:8;while(a.length<n)a.push(' ');return a.slice(0,n);}
function noise(){try{var c=GM.ctx(),n=c.sampleRate*0.05|0,b=c.createBuffer(1,n,c.sampleRate),d=b.getChannelData(0);for(var i=0;i<n;i++)d[i]=(Math.random()*2-1)*(1-i/n)*0.5;var s=c.createBufferSource();s.buffer=b;s.connect(GM.master());s.start();}catch(e){}}

// ── Scales ──
T.scales=function(key,sc){key=key||'A';sc=sc||'minpent';function render(){var r=GM.pc(key),iv=GM.SCALES[sc].i,mk=[];
   for(var s=1;s<=6;s++)for(var f=0;f<=15;f++){var m=GM.midiAt(s,f),d=((m-r)%12+12)%12,k=iv.indexOf(d);if(k>=0)mk.push({s:s,f:f,label:GM.NOTES[m%12].replace('#','♯'),cls:d===0?'root':''});}
   var h='<div class="chips">'+['C','D','E','F','G','A','B','Bb','Eb','F#'].map(function(k){return '<span class="chip'+(k===key?' on':'')+'" data-k="'+k+'">'+k+'</span>';}).join('')+'</div>'+
    '<div class="chips">'+Object.keys(GM.SCALES).map(function(k){return '<span class="chip'+(k===sc?' on':'')+'" data-s="'+k+'">'+GM.SCALES[k].n+'</span>';}).join('')+'</div>'+
    '<div class="fbwrap" style="margin-top:8px">'+GM.fretboard(mk,{frets:15,w:860,h:170})+'</div><div class="sm mut">Orange = the root ('+key+'). '+iv.length+' notes: '+iv.map(function(x){return GM.NOTES[(r+x)%12];}).join(' ')+'</div>'+
    '<div class="row" style="margin-top:10px"><button class="btn sec" id="scUp">▶ Play it up and down</button></div>'+
    (sc==='major'||sc==='minor'?'<div class="card" style="margin-top:12px"><h3>Chords in '+key+(sc==='minor'?' minor':' major')+'</h3><div class="row">'+GM.diatonic(key,sc==='minor').map(function(c,i){return '<span class="chip" data-chd="'+c+'"><b>'+['I','ii','iii','IV','V','vi','vii°'][i].replace(/^./,function(x){return sc==='minor'?['i','ii°','III','iv','v','VI','VII'][i]:x;})+'</b> '+c+'</span>';}).join('')+'</div></div>':'');
   GS.page('Scales',h);each('[data-k]',function(c){c.onclick=function(){key=c.dataset.k;render();};});each('[data-s]',function(c){c.onclick=function(){sc=c.dataset.s;render();};});
   each('[data-chd]',function(c){c.onclick=function(){GM.strum(c.dataset.chd);};});
   $('scUp').onclick=function(){var base=48+r;if(base<45)base+=12;var ns=iv.map(function(x){return base+x;}).concat([base+12]),seq=ns.concat(ns.slice(0,-1).reverse()),t=GM.ctx().currentTime+0.05;seq.forEach(function(m,i){GM.play(m,t+i*0.32,0.55,0.4);});};}
  render();};

// ── Fretboard note game ──
T.noteGame=function(opt){opt=opt||{};var s=opt.s||6,q=0,right=0,target=null,unsub=null,locked=false;
  function pick(){var f=Math.floor(Math.random()*13),m=GM.midiAt(s,f);target={f:f,pc:m%12,m:m};}
  function render(){if(q>=10){var ok=right>=7;GS.db.games.fret.r+=right;GS.db.games.fret.n+=10;GS.addXp(right*2);GS.save();
     GS.page('Note game','<div class="big">'+right+'/10</div><p style="text-align:center">'+(ok?'Great — you know this string! ✅':'Keep going: learn the landmark notes first.')+'</p><button class="btn full" id="ngA">Play again</button>');
     $('ngA').onclick=function(){q=0;right=0;pick();render();};if(ok&&opt.onDone)opt.onDone();return;}
   var h='<div class="chips">'+[6,5,4,3,2,1].map(function(x){return '<span class="chip'+(x===s?' on':'')+'" data-st="'+x+'">'+['','high e','B','G','D','A','low E'][x]+'</span>';}).join('')+'</div>'+
    '<div style="text-align:center;margin:14px 0"><div class="mut">Question '+(q+1)+' of 10 · '+right+' right</div><div style="font:900 22px system-ui;margin-top:6px">Find <span style="color:var(--acc);font-size:40px">'+GM.NOTES[target.pc].replace('#','♯')+'</span> on the '+['','high e','B','G','D','A','low E'][s]+' string</div><div class="sm mut">Play it (the app listens) or tap the fretboard.</div></div>'+
    '<div class="fbwrap fit" id="ngFb">'+GM.fretboard([],{frets:12,tap:true,w:560,h:190})+'</div><div id="ngMsg" style="text-align:center;font:800 16px system-ui;min-height:24px;margin-top:8px"></div>';
   GS.page('Fretboard note game',h,{onClose:function(){if(unsub)unsub();}});locked=false;
   each('[data-st]',function(c){c.onclick=function(){s=+c.dataset.st;q=0;right=0;pick();render();};});
   each('#ngFb .fbtap',function(r){r.onclick=function(){if(+r.dataset.s!==s){$('ngMsg').textContent='That’s a different string.';return;}answer(+r.dataset.f);};});}
  function answer(f){if(locked)return;locked=true;var m=GM.midiAt(s,f),ok=m%12===target.pc;if(ok)right++;GM.play(m,null,0.6,0.8);
   $('ngFb').innerHTML=GM.fretboard([{s:s,f:f,label:GM.noteName(m),cls:ok?'ok':'bad'}].concat(ok?[]:[{s:s,f:target.f,label:GM.noteName(target.m),cls:'ok'}]),{frets:12,w:560,h:190});
   $('ngMsg').textContent=ok?'✅ Yes! Fret '+f:'✗ '+GM.NOTES[target.pc]+' is at fret '+target.f+(target.f+12<=12?'':' (and '+(target.f+12)+')');q++;setTimeout(render,ok?900:1800);}
  pick();render();
  GS.ensureMic(true).then(function(on){if(on)unsub=GL.sub(function(r){if(locked||!r.midi||r.clar<0.88||!$('ngFb'))return;var mi=Math.round(r.midi),f=mi-GM.midiAt(s,0);
    if(f>=0&&f<=15&&mi%12===target.pc){answer(f>12?f-12:f);}});});};

// ── Ear training ──
var INT=[[0,'Unison'],[2,'Major 2nd (do–re)'],[3,'Minor 3rd'],[4,'Major 3rd (do–mi)'],[5,'Perfect 4th (Here Comes the Bride)'],[7,'Perfect 5th (Twinkle Twinkle)'],[12,'Octave (Somewhere…)']];
T.ear=function(opt){opt=opt||{};var mode=opt.m||'interval',q=0,right=0,ans=null,base=0;
  function newQ(){base=52+Math.floor(Math.random()*10);if(mode==='interval'){ans=INT[1+Math.floor(Math.random()*(INT.length-1))];}else{ans=[['','Major (bright)'],['m','Minor (sad)'],['7','Dominant 7 (bluesy)']][Math.floor(Math.random()*(opt.m==='quality'?2:3))];}play();}
  function play(){var c=GM.ctx(),t=c.currentTime+0.05;if(mode==='interval'){GM.play(base,t,0.6,0.9);GM.play(base+ans[0],t+0.8,0.6,0.9);}else{var p=GM.Q[ans[0]];p.forEach(function(x,i){GM.play(base+x,t+i*0.03,0.4,1.4);});}}
  function render(){if(q>=10){GS.db.games.ear.r+=right;GS.db.games.ear.n+=10;GS.addXp(right*2);GS.save();GS.page('Ear training','<div class="big">'+right+'/10</div><button class="btn full" id="eaA">Again</button>');$('eaA').onclick=function(){q=0;right=0;newQ();render();};if(right>=7&&opt.onDone)opt.onDone();return;}
   var opts=mode==='interval'?INT.slice(1):[['','Major (bright)'],['m','Minor (sad)']].concat(opt.m==='quality'?[]:[['7','Dominant 7 (bluesy)']]);
   var h='<div class="chips"><span class="chip'+(mode==='interval'?' on':'')+'" data-md="interval">Intervals</span><span class="chip'+(mode==='quality'?' on':'')+'" data-md="quality">Major / minor</span></div>'+
    '<div style="text-align:center;margin:16px 0"><div class="mut">'+(q+1)+' of 10 · '+right+' right</div><button class="btn blue" id="eaP" style="margin-top:10px;font-size:18px">🔊 Play again</button></div>'+opts.map(function(o,i){return '<button class="btn sec qopt" data-o="'+i+'">'+esc(o[1])+'</button>';}).join('');
   GS.page('Ear training',h);each('[data-md]',function(c){c.onclick=function(){mode=c.dataset.md;opt.m=mode;q=0;right=0;newQ();render();};});$('eaP').onclick=play;
   each('[data-o]',function(b){b.onclick=function(){var o=opts[+b.dataset.o],ok=o[0]===ans[0];if(ok)right++;b.classList.add(ok?'ok':'bad');if(!ok)each('[data-o]',function(x){if(opts[+x.dataset.o][0]===ans[0])x.classList.add('ok');});q++;setTimeout(function(){newQ();render();},ok?700:1500);};});}
  newQ();render();};

// ── Settings ──
T.settings=function(){var s=GS.db.settings;GS.page('Settings & backup','<div class="card"><h3>🎯 Daily goal</h3><div class="chips">'+[5,10,15,20,30,45,60].map(function(m){return '<span class="chip'+(s.goal===m?' on':'')+'" data-g="'+m+'">'+m+' min</span>';}).join('')+'</div></div>'+
  '<div class="card"><h3>📱 Screen</h3><label class="row"><input type="checkbox" id="seK" style="width:20px;height:20px"'+(s.keepOn?' checked':'')+'> Keep the screen on in the tuner, metronome, play-alongs and songs</label></div>'+
  '<div class="card"><h3>🎤 Microphone</h3><div class="sm mut">Used only to hear your guitar (tuner, chord checks, play-alongs). Sound is analysed on the phone and never recorded, saved or sent.</div></div>'+
  '<div class="card"><h3>💾 Backup</h3><div class="sm mut">Your progress lives only on this phone. In the app it’s saved automatically each day to Downloads/Six Strings, and BeyondStride’s nightly backup includes it.</div><div class="row" style="margin-top:8px"><button class="btn sec" id="seE">Back up now</button><button class="btn sec" id="seI">Restore</button><button class="btn sec" id="seA">App menu</button></div></div>'+
  '<div class="card"><h3>ℹ️ About</h3><div class="sm mut">Six Strings: an original guitar course and practice app inspired by the best ideas in guitar teaching apps — structured lessons, a play-along that listens, one-minute changes and daily practice. Songs in the songbook are public domain; add your own in Songs → ➕.</div></div>');
  each('[data-g]',function(c){c.onclick=function(){s.goal=+c.dataset.g;GS.save();T.settings();};});$('seK').onchange=function(){s.keepOn=this.checked;GS.save();};
  $('seE').onclick=function(){HR.exportJson();};$('seI').onclick=function(){$('importFile').click();};$('seA').onclick=function(){var b=$('appMenuBtn');if(b)b.click();else GS.toast('App options appear in the installed app');};};
window.GTools=T;
})();
