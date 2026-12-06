// Six Strings — songbook: public-domain hymns and folk songs, plus your own songs (paste chords-over-lyrics or ChordPro).
// Transpose, capo, text size, auto-scroll, chord diagrams and a chord play-along for every song.
(function(){
function $(id){return document.getElementById(id);}var esc=GM.esc,B={},filt='all',q='';
function each(sel,fn){[].forEach.call(document.querySelectorAll(sel),fn);}
B.get=function(id){return GSONGS.B.filter(function(s){return s.id===id;})[0]||GS.db.mine.filter(function(s){return s.id===id;})[0];};
B.renderList=function(){var all=GSONGS.B.concat(GS.db.mine.map(function(s){s.mine=1;return s;}));
  var tags=['all','mine','worship','hymn','folk','2 chords'],h='<div class="row" style="margin-bottom:8px"><input id="bkQ" placeholder="Search songs" value="'+esc(q)+'" class="grow" style="flex:1"><button class="btn" id="bkAdd">➕ Add</button></div>'+
   '<div class="chips" style="margin-bottom:8px">'+tags.map(function(t){return '<span class="chip'+(filt===t?' on':'')+'" data-tg="'+t+'">'+(t==='all'?'All':t==='mine'?'My songs':t[0].toUpperCase()+t.slice(1))+'</span>';}).join('')+'</div>';
  var list=all.filter(function(s){if(filt==='mine'&&!s.mine)return false;if(filt!=='all'&&filt!=='mine'&&(s.tags||[]).indexOf(filt)<0&&!(filt==='worship'&&(s.tags||[]).indexOf('hymn')>=0))return false;
    return !q||(s.t+' '+(s.by||'')).toLowerCase().indexOf(q.toLowerCase())>=0;});
  h+='<div class="card">'+(list.length?list.map(function(s){var fav=GS.db.fav.indexOf(s.id)>=0;return '<div class="li" data-s="'+s.id+'"><div class="ic">'+(s.mine?'⭐':(s.tags||[]).indexOf('hymn')>=0||(s.tags||[]).indexOf('spiritual')>=0?'✝️':'🎵')+'</div><div class="grow"><div class="t">'+esc(s.t)+(fav?' ♥':'')+'</div><div class="s">'+esc(s.by||'')+(s.key?' · key '+esc(s.key):'')+' · '+esc(GSONGS.chordsOf(s).join(' '))+'</div></div><div class="r">›</div></div>';}).join(''):'<div class="mut">No songs here yet.'+(filt==='mine'?' Tap ➕ Add to paste a song you like (chords over lyrics, from a songbook or a chord website).':'')+'</div>')+'</div>';
  h+='<div class="sm mut" style="padding:0 4px">The built-in songs are public domain. For songs you love that are still under copyright, add your own copy with ➕: it stays private on your phone.</div>';
  $('main').innerHTML=h;var inp=$('bkQ');inp.oninput=function(){q=this.value;var pos=this.selectionStart;B.renderList();var n=$('bkQ');n.focus();n.setSelectionRange(pos,pos);};
  each('[data-tg]',function(c){c.onclick=function(){filt=c.dataset.tg;B.renderList();};});each('[data-s]',function(el){el.onclick=function(){B.open(el.dataset.s);};});
  $('bkAdd').onclick=function(){B.edit(null);};};
// ChordPro → HTML (chords above syllables)
function render(cp,st){var out='';cp.split('\n').forEach(function(line){var m=/^\{(?:c|comment|title|t):\s*(.*)\}$/.exec(line.trim());if(m){out+='<div class="lbl">'+esc(m[1])+'</div>';return;}
   if(/^\{.*\}$/.test(line.trim()))return;if(!line.trim()){out+='<div style="height:10px"></div>';return;}
   var parts=[],re=/\[([^\]]+)\]/g,last=0,mm,pend=null;while((mm=re.exec(line))){var txt=line.slice(last,mm.index);parts.push({c:pend,t:txt});pend=mm[1].split(':')[0];last=mm.index+mm[0].length;}parts.push({c:pend,t:line.slice(last)});
   out+='<div class="ln">'+parts.filter(function(p){return p.c||p.t;}).map(function(p){var c=p.c?GM.transpose(p.c,st.tr-st.capo):'';return '<span class="ck"><span class="ch"'+(c?' data-c="'+esc(c)+'"':'')+'>'+esc(c)+'</span><span class="ly">'+(esc(p.t)||'&nbsp;')+'</span></span>';}).join('')+'</div>';});
  return out;}
B.open=function(id){var s=B.get(id);if(!s)return;var st={tr:0,capo:0,fs:GS.db.settings.fs||18,scroll:0},timer=null;GS.did('song:'+id);
  function chords(){return GSONGS.chordsOf(s).map(function(c){return GM.transpose(c,st.tr-st.capo);});}
  function draw(){var fav=GS.db.fav.indexOf(id)>=0;var h='<div class="sm mut">'+esc(s.by||'')+(s.key?' · key of '+esc(GM.transpose(s.key,st.tr))+(st.capo?' · capo '+st.capo+' (play '+esc(GM.transpose(s.key,st.tr-st.capo))+' shapes)':''):'')+' · '+(s.bpb===3?'3/4 waltz':'4/4')+'</div>'+
    '<div class="chordrow">'+chords().map(function(c){return '<div class="cdw" data-c="'+esc(c)+'">'+GM.diagram(c,{w:74})+'</div>';}).join('')+'</div>'+
    '<div class="row" style="margin:6px 0 10px"><button class="btn blue sm" id="sgPlay">🎮 Play along</button><button class="btn sec sm" id="sgStrum">🥁 Strum with metronome</button><button class="btn sec sm" id="sgFav">'+(fav?'♥ Saved':'♡ Save')+'</button>'+(s.mine?'<button class="btn sec sm" id="sgEd">✏️ Edit</button>':'<button class="btn sec sm" id="sgDup">✏️ Copy to my songs</button>')+'</div>'+
    '<div class="row" style="margin-bottom:10px"><span class="chip" id="sgTm">Key −</span><span class="chip on" id="sgTv">'+(st.tr>0?'+':'')+st.tr+'</span><span class="chip" id="sgTp">Key +</span><span class="chip" id="sgCm">Capo −</span><span class="chip'+(st.capo?' on':'')+'" id="sgCv">Capo '+st.capo+'</span><span class="chip" id="sgCp">Capo +</span><span class="chip" id="sgFm">A−</span><span class="chip" id="sgFp">A+</span><span class="chip'+(st.scroll?' on':'')+'" id="sgSc">'+(st.scroll?'⏬ Scrolling '+st.scroll:'⏬ Auto-scroll')+'</span></div>'+
    '<div class="song" style="--fs:'+st.fs+'px">'+render(s.cp,st)+'</div><div style="height:40vh"></div>';
   GS.page(s.t,h,{keepOn:true,onClose:function(){clearInterval(timer);}});
   each('#pgB [data-c]',function(el){el.onclick=function(){GM.strum(el.dataset.c);};});
   $('sgTm').onclick=function(){st.tr--;draw();};$('sgTp').onclick=function(){st.tr++;draw();};$('sgCm').onclick=function(){st.capo=Math.max(0,st.capo-1);draw();};$('sgCp').onclick=function(){st.capo=Math.min(9,st.capo+1);draw();};
   $('sgFm').onclick=function(){st.fs=Math.max(13,st.fs-2);GS.db.settings.fs=st.fs;GS.save();draw();};$('sgFp').onclick=function(){st.fs=Math.min(32,st.fs+2);GS.db.settings.fs=st.fs;GS.save();draw();};
   $('sgSc').onclick=function(){st.scroll=(st.scroll+1)%4;clearInterval(timer);if(st.scroll){var b=$('pgB');timer=setInterval(function(){b.scrollTop+=st.scroll;},60);}draw();};
   $('sgFav').onclick=function(){var i=GS.db.fav.indexOf(id);if(i>=0)GS.db.fav.splice(i,1);else GS.db.fav.push(id);GS.save();draw();};
   $('sgPlay').onclick=function(){var sh=JSON.parse(JSON.stringify(s));sh.cp=sh.cp.replace(/\[([^\]:]+)(:[^\]]*)?\]/g,function(_,c,d){return GM.parse(c)?'['+GM.transpose(c,st.tr-st.capo)+(d||'')+']':_;});
     GS.ensureMic(true).then(function(ok){GPlay.open({kind:'chords',src:{t:s.t,bpm:s.bpm||90,bpb:s.bpb||4},data:GSONGS.songChart(sh)},{mic:ok,wait:true,speed:GS.db.settings.speed,onDone:function(r){var c=GS.db.charts['song:'+id]||{best:0,stars:0,plays:0};c.plays++;if(r.mic){c.best=Math.max(c.best,r.acc);c.stars=Math.max(c.stars,r.stars);}GS.db.charts['song:'+id]=c;GS.addXp(10);GS.save();}});});};
   $('sgStrum').onclick=function(){GS.setBack(function(){B.open(id);});GTools.strum(s.bpb===3?'D DUDU':'D DU UDU',s.bpm?Math.round(s.bpm*0.8):70,{chord:chords()[0]});};
   if($('sgEd'))$('sgEd').onclick=function(){B.edit(s);};if($('sgDup'))$('sgDup').onclick=function(){var c=JSON.parse(JSON.stringify(s));c.id='m'+Date.now();c.t=s.t+' (my copy)';delete c.tags;GS.db.mine.push(c);GS.save();GS.toast('Copied to My songs');B.open(c.id);};}
  draw();};
// Chords-over-lyrics text → ChordPro
function isChordLine(l){var toks=l.trim().split(/\s+/).filter(Boolean);if(!toks.length)return false;return toks.every(function(t){return !!GM.parse(t.replace(/[()|]/g,''))||/^[|/x\-.]+$/.test(t)||/^\(?x\d\)?$/i.test(t);});}
function toChordPro(txt){if(/\[[A-G][^\]]*\]/.test(txt))return txt;var L=txt.replace(/\r/g,'').split('\n'),out=[];
  for(var i=0;i<L.length;i++){var l=L[i];if(/^\s*\[?(verse|chorus|bridge|intro|outro|pre-chorus|tag|interlude)[^\]]*\]?:?\s*$/i.test(l)){out.push('{c:'+l.replace(/[\[\]:]/g,'').trim()+'}');continue;}
    if(isChordLine(l)){var nx=L[i+1];var pos=[],re=/\S+/g,m;while((m=re.exec(l)))pos.push([m.index,m[0]]);
      if(nx!=null&&nx.trim()&&!isChordLine(nx)){var s=nx;for(var k=pos.length-1;k>=0;k--){var p=pos[k][0];while(s.length<p)s+=' ';s=s.slice(0,p)+'['+pos[k][1]+']'+s.slice(p);}out.push(s.replace(/\s+$/,''));i++;}
      else out.push(pos.map(function(p){return '['+p[1]+']';}).join(' '));continue;}
    out.push(l);}return out.join('\n');}
B.toChordPro=toChordPro;
B.edit=function(s){var isNew=!s;s=s||{id:'m'+Date.now(),t:'',by:'',key:'',bpm:90,bpb:4,cp:''};
  var h='<label class="f">Title</label><input id="edT" value="'+esc(s.t)+'"><div class="row"><div class="grow"><label class="f">Artist</label><input id="edB" value="'+esc(s.by||'')+'"></div><div style="width:90px"><label class="f">Key</label><input id="edK" value="'+esc(s.key||'')+'" placeholder="G"></div></div>'+
   '<div class="row"><div class="grow"><label class="f">Tempo (BPM)</label><input id="edP" type="number" value="'+(s.bpm||90)+'"></div><div class="grow"><label class="f">Time</label><select id="edM"><option value="4"'+(s.bpb!==3?' selected':'')+'>4/4</option><option value="3"'+(s.bpb===3?' selected':'')+'>3/4 (waltz)</option></select></div></div>'+
   '<label class="f">Song</label><div class="sm mut" style="margin-bottom:6px">Paste chords over lyrics (as on most chord websites and songbooks), or ChordPro like <code>[G]Amazing [C]grace</code>. Lines like “Verse” or “Chorus” become labels.</div><textarea id="edC" placeholder="G           C        G\nAmazing grace, how sweet the sound">'+esc(s.cp)+'</textarea>'+
   '<div class="row" style="margin-top:12px"><button class="btn ok grow" id="edS">Save song</button>'+(isNew?'':'<button class="btn sec" id="edD" style="color:var(--bad)">Delete</button>')+'</div>';
  GS.page(isNew?'Add a song':'Edit song',h);
  $('edS').onclick=function(){var t=$('edT').value.trim();if(!t){GS.toast('Give it a title');return;}s.t=t;s.by=$('edB').value.trim();s.key=$('edK').value.trim();s.bpm=+$('edP').value||90;s.bpb=+$('edM').value;s.cp=toChordPro($('edC').value);
    if(!GSONGS.chordsOf(s).length){GS.toast('No chords found: put chord names above the lyrics or in [brackets]');return;}
    var i=GS.db.mine.findIndex(function(x){return x.id===s.id;});if(i>=0)GS.db.mine[i]=s;else GS.db.mine.push(s);GS.save();GS.toast('Saved');B.open(s.id);};
  if($('edD'))$('edD').onclick=function(){if(!this.dataset.sure){this.dataset.sure=1;this.textContent='Tap again to delete';return;}GS.db.mine=GS.db.mine.filter(function(x){return x.id!==s.id;});GS.save();GS.closePage();};};
window.GBook=B;
})();
