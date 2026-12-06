// Six Strings — music engine: notes, chords, scales, diagrams, the plucked-string synth and the metronome.
// All original code; chord shapes are the standard open/barre fingerings every guitar teacher uses.
(function(){
var NOTES=['C','C#','D','D#','E','F','F#','G','G#','A','A#','B'];
var FLAT={'Db':'C#','Eb':'D#','Gb':'F#','Ab':'G#','Bb':'A#','Cb':'B','Fb':'E','E#':'F','B#':'C'};
var NICE={'C#':'C#','D#':'Eb','F#':'F#','G#':'Ab','A#':'Bb'};
var OPEN=[40,45,50,55,59,64];               // standard tuning, low E (string 6) → high e (string 1), MIDI
var SNAME=['E','A','D','G','B','e'];
function pc(n){n=FLAT[n]||n;return NOTES.indexOf(n);}
function midiName(m){return NOTES[((m%12)+12)%12]+(Math.floor(m/12)-1);}
function noteName(m){return NOTES[((m%12)+12)%12];}
function freq(m){return 440*Math.pow(2,(m-69)/12);}
function midiOf(f){return 69+12*Math.log2(f/440);}
function nameToMidi(s){var m=/^([A-G][#b]?)(-?\d)$/.exec(s);if(!m)return null;return pc(m[1])+12*(+m[2]+1);}

// ── chord qualities ──
var Q={'':[0,4,7],'m':[0,3,7],'7':[0,4,7,10],'maj7':[0,4,7,11],'m7':[0,3,7,10],'sus2':[0,2,7],'sus4':[0,5,7],'add9':[0,2,4,7],
  '5':[0,7],'dim':[0,3,6],'aug':[0,4,8],'6':[0,4,7,9],'m6':[0,3,7,9],'9':[0,4,7,10,2],'7sus4':[0,5,7,10],'dim7':[0,3,6,9],'m7b5':[0,3,6,10]};
var QNAME={'':'major','m':'minor','7':'dominant 7th','maj7':'major 7th','m7':'minor 7th','sus2':'suspended 2nd','sus4':'suspended 4th','add9':'add 9',
  '5':'power chord','dim':'diminished','aug':'augmented','6':'6th','m6':'minor 6th','9':'9th','7sus4':'7 sus 4','dim7':'diminished 7th','m7b5':'half-diminished'};
function parse(name){var m=/^([A-G][#b]?)(maj7|m7b5|m6|m7|madd9|m|7sus4|sus2|sus4|add9|dim7|dim|aug|maj|5|6|7|9)?(?:\/([A-G][#b]?))?$/.exec(String(name||'').trim());
  if(!m)return null;var q=m[2]||'';if(q==='maj')q='';if(q==='madd9')q='m';var r=pc(m[1]);if(r<0)return null;
  return {root:r,rootName:m[1],q:q,bass:m[3]?pc(m[3]):null,pcs:(Q[q]||Q['']).map(function(i){return (r+i)%12;}),name:name};}

// ── chord shapes: frets low E → high e (-1 = don't play), fingers (0 = open/none), optional barre ──
function S(f,g,b){return {f:f,g:g,b:b||null};}
var X=-1;
var SHAPES={
 'C':[S([X,3,2,0,1,0],[0,3,2,0,1,0])],'A':[S([X,0,2,2,2,0],[0,0,1,2,3,0])],'G':[S([3,2,0,0,0,3],[2,1,0,0,0,3]),S([3,2,0,0,3,3],[2,1,0,0,3,4])],
 'E':[S([0,2,2,1,0,0],[0,2,3,1,0,0])],'D':[S([X,X,0,2,3,2],[0,0,0,1,3,2])],'F':[S([X,X,3,2,1,1],[0,0,3,2,1,1],{fr:1,from:2,to:1}),S([1,3,3,2,1,1],[1,3,4,2,1,1],{fr:1,from:6,to:1})],
 'Am':[S([X,0,2,2,1,0],[0,0,2,3,1,0])],'Em':[S([0,2,2,0,0,0],[0,2,3,0,0,0])],'Dm':[S([X,X,0,2,3,1],[0,0,0,2,3,1])],
 'Bm':[S([X,2,4,4,3,2],[0,1,3,4,2,1],{fr:2,from:5,to:1}),S([X,X,4,4,3,2],[0,0,3,4,2,1])],
 'A7':[S([X,0,2,0,2,0],[0,0,2,0,3,0])],'D7':[S([X,X,0,2,1,2],[0,0,0,2,1,3])],'E7':[S([0,2,0,1,0,0],[0,2,0,1,0,0])],'G7':[S([3,2,0,0,0,1],[3,2,0,0,0,1])],
 'C7':[S([X,3,2,3,1,0],[0,3,2,4,1,0])],'B7':[S([X,2,1,2,0,2],[0,2,1,3,0,4])],
 'Cmaj7':[S([X,3,2,0,0,0],[0,3,2,0,0,0])],'Fmaj7':[S([X,X,3,2,1,0],[0,0,3,2,1,0])],'Amaj7':[S([X,0,2,1,2,0],[0,0,2,1,3,0])],'Dmaj7':[S([X,X,0,2,2,2],[0,0,0,1,1,1])],'Gmaj7':[S([3,2,0,0,0,2],[3,2,0,0,0,1])],
 'Am7':[S([X,0,2,0,1,0],[0,0,2,0,1,0])],'Em7':[S([0,2,0,0,0,0],[0,2,0,0,0,0]),S([0,2,2,0,3,0],[0,1,2,0,3,0])],'Dm7':[S([X,X,0,2,1,1],[0,0,0,2,1,1])],
 'Dsus2':[S([X,X,0,2,3,0],[0,0,0,1,3,0])],'Dsus4':[S([X,X,0,2,3,3],[0,0,0,1,3,4])],'Asus2':[S([X,0,2,2,0,0],[0,0,1,2,0,0])],'Asus4':[S([X,0,2,2,3,0],[0,0,1,2,3,0])],
 'Esus4':[S([0,2,2,2,0,0],[0,2,3,4,0,0])],'Cadd9':[S([X,3,2,0,3,3],[0,2,1,0,3,4])],'Gadd9':[S([3,X,0,2,0,3],[2,0,0,1,0,3])],
 'C6':[S([X,3,2,2,1,0],[0,4,2,3,1,0])],'A6':[S([X,0,2,2,2,2],[0,0,1,1,1,1])],'E5':[S([0,2,2,X,X,X],[0,1,2,0,0,0])],'A5':[S([X,0,2,2,X,X],[0,0,1,2,0,0])],'D5':[S([X,X,0,2,3,X],[0,0,0,1,2,0])],
 'G/B':[S([X,2,0,0,0,3],[0,1,0,0,0,3])],'D/F#':[S([2,X,0,2,3,2],[1,0,0,2,4,3])],'C/G':[S([3,3,2,0,1,0],[3,4,2,0,1,0])],'Am/G':[S([3,0,2,2,1,0],[4,0,2,3,1,0])],'C/B':[S([X,2,2,0,1,0],[0,2,3,0,1,0])],
 'Edim':[S([0,1,2,0,2,0],[0,1,2,0,3,0])],'Bdim':[S([X,2,3,4,3,X],[0,1,2,4,3,0])],'Caug':[S([X,3,2,1,1,0],[0,4,3,1,2,0])],'E9':[S([0,2,0,1,0,2],[0,2,0,1,0,3])],'A9':[S([X,0,2,4,2,3],[0,0,1,3,1,2])]
};
// Movable shapes for any root: E-shape (root on string 6) and A-shape (root on string 5).
var ESH={'':[0,2,2,1,0,0],'m':[0,2,2,0,0,0],'7':[0,2,0,1,0,0],'m7':[0,2,0,0,0,0],'maj7':[0,X,1,1,0,X],'sus4':[0,2,2,2,0,0],'5':[0,2,2,X,X,X]};
var EFG={'':[1,3,4,2,1,1],'m':[1,3,4,1,1,1],'7':[1,3,1,2,1,1],'m7':[1,3,1,1,1,1],'maj7':[1,0,3,4,2,0],'sus4':[1,3,4,4,1,1],'5':[1,3,4,0,0,0]};
var ASH={'':[X,0,2,2,2,0],'m':[X,0,2,2,1,0],'7':[X,0,2,0,2,0],'m7':[X,0,2,0,1,0],'maj7':[X,0,2,1,2,0],'sus2':[X,0,2,2,0,0],'sus4':[X,0,2,2,3,0],'5':[X,0,2,2,X,X]};
var AFG={'':[0,1,3,3,3,1],'m':[0,1,3,4,2,1],'7':[0,1,3,1,4,1],'m7':[0,1,3,1,2,1],'maj7':[0,1,3,2,4,1],'sus2':[0,1,3,4,1,1],'sus4':[0,1,2,3,4,1],'5':[0,1,3,4,0,0]};
function movable(p,which){var tbl=which==='E'?ESH:ASH,fg=which==='E'?EFG:AFG,s=tbl[p.q];if(!s)return null;
  var r=((p.root-(which==='E'?4:9))%12+12)%12;if(r===0)r=12;if(r>10)return null;
  var f=s.map(function(v){return v===X?X:v+r;}),from=which==='E'?6:5,to=1;
  for(var i=5;i>=0;i--){if(s[i]===0){to=6-i;break;}}
  return S(f,fg[p.q].slice(),{fr:r,from:from,to:to});}
function shapes(name){var p=parse(name);if(!p)return [];var key=NOTES[p.root]+(p.q==='maj'?'':p.q)+(p.bass!=null?'/'+NOTES[p.bass]:'');
  var cands=[name,key,(NICE[NOTES[p.root]]||NOTES[p.root])+p.q+(p.bass!=null?'/'+NOTES[p.bass]:'')],out=[];
  cands.forEach(function(k){(SHAPES[k]||[]).forEach(function(s){if(out.indexOf(s)<0)out.push(s);});});
  if(p.bass==null||!out.length){var a=movable(p,'E'),b=movable(p,'A');[a,b].forEach(function(s){if(s)out.push(s);});}
  if(!out.length&&p.bass!=null)return shapes(NOTES[p.root]+p.q);
  return out;}
function shapeMidis(s){var o=[];s.f.forEach(function(v,i){if(v>=0)o.push(OPEN[i]+v);});return o;}
function nice(n){var p=parse(n);if(!p)return n;return (NICE[NOTES[p.root]]&&/b/.test(p.rootName)?p.rootName:p.rootName)+p.q+(p.bass!=null?'/'+NOTES[p.bass]:'');}
function transpose(name,st){var p=parse(name);if(!p)return name;var flat=/b/.test(name.slice(1,2));
  function nm(i){var n=NOTES[((i%12)+12)%12];return flat&&NICE[n]?NICE[n]:n;}
  return nm(p.root+st)+p.q+(p.bass!=null?'/'+nm(p.bass+st):'');}

// ── scales ──
var SCALES={major:{n:'Major',i:[0,2,4,5,7,9,11]},minor:{n:'Natural minor',i:[0,2,3,5,7,8,10]},minpent:{n:'Minor pentatonic',i:[0,3,5,7,10]},
  majpent:{n:'Major pentatonic',i:[0,2,4,7,9]},blues:{n:'Blues',i:[0,3,5,6,7,10]},dorian:{n:'Dorian',i:[0,2,3,5,7,9,10]},mixo:{n:'Mixolydian',i:[0,2,4,5,7,9,10]}};
function diatonic(key,minor){var r=pc(key),iv=minor?[0,2,3,5,7,8,10]:[0,2,4,5,7,9,11],qs=minor?['m','dim','','m','m','',''] :['','m','m','','','m','dim'];
  var flat=/b/.test(key)||['F','Bb','Eb','Ab','Db','Gb','Dm','Gm','Cm','Fm'].indexOf(key+(minor?'m':''))>=0;
  return iv.map(function(v,i){var n=NOTES[(r+v)%12];if(flat&&NICE[n])n=NICE[n];return n+qs[i];});}

// ── chord diagram (SVG) ──
function diagram(name,opt){opt=opt||{};var sh=opt.shape||shapes(name)[opt.v||0];var W=opt.w||92,H=Math.round(W*1.25);
  if(!sh)return '<div class="cd-none">'+esc(name)+'?</div>';
  var played=sh.f.filter(function(v){return v>0;}),mx=played.length?Math.max.apply(null,played):0,mn=played.length?Math.min.apply(null,played):0;
  var base=(mx>4)?(sh.b?sh.b.fr:mn):1,rows=5,x0=W*0.17,x1=W*0.9,y0=H*0.22,y1=H*0.95,dx=(x1-x0)/5,dy=(y1-y0)/rows,s='';
  s+='<svg class="cd" viewBox="0 0 '+W+' '+H+'" width="'+W+'" height="'+H+'">';
  if(!opt.noName)s+='<text x="'+(W/2)+'" y="'+(H*0.1)+'" text-anchor="middle" class="cdn">'+esc(name)+'</text>';
  if(base===1)s+='<rect x="'+x0+'" y="'+(y0-3)+'" width="'+(x1-x0)+'" height="4" class="cdnut"/>';else s+='<text x="'+(x0-4)+'" y="'+(y0+dy*0.7)+'" text-anchor="end" class="cdfr">'+base+'fr</text>';
  for(var i=0;i<6;i++)s+='<line x1="'+(x0+i*dx)+'" y1="'+y0+'" x2="'+(x0+i*dx)+'" y2="'+y1+'" class="cdl"/>';
  for(var j=0;j<=rows;j++)s+='<line x1="'+x0+'" y1="'+(y0+j*dy)+'" x2="'+x1+'" y2="'+(y0+j*dy)+'" class="cdl"/>';
  if(sh.b){var bi=6-sh.b.from,bj=6-sh.b.to,by=y0+(sh.b.fr-base+0.5)*dy;s+='<rect x="'+(x0+bi*dx-dx*0.32)+'" y="'+(by-dy*0.3)+'" width="'+((bj-bi)*dx+dx*0.64)+'" height="'+(dy*0.6)+'" rx="'+(dy*0.3)+'" class="cdb"/>';}
  sh.f.forEach(function(v,i){var x=x0+i*dx;if(v<0)s+='<text x="'+x+'" y="'+(y0-6)+'" text-anchor="middle" class="cdx">×</text>';
    else if(v===0)s+='<circle cx="'+x+'" cy="'+(y0-10)+'" r="'+(dx*0.22)+'" class="cdo"/>';
    else{var y=y0+(v-base+0.5)*dy;if(!(sh.b&&v===sh.b.fr&&(6-i)<=sh.b.from&&(6-i)>=sh.b.to&&sh.g[i]===1))s+='<circle cx="'+x+'" cy="'+y+'" r="'+(dx*0.36)+'" class="cdd"/>';
      if(sh.g[i])s+='<text x="'+x+'" y="'+(y+dx*0.14)+'" text-anchor="middle" class="cdg">'+sh.g[i]+'</text>';}});
  return s+'</svg>';}
function esc(s){return String(s).replace(/[&<>"]/g,function(c){return {'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c];});}

// ── fretboard (SVG): marks [{s:1..6 (1=high e), f, label, cls}] ──
function fretboard(marks,opt){opt=opt||{};var F=opt.frets||12,W=opt.w||680,H=opt.h||150,x0=opt.open===false?10:34,x1=W-8,y0=16,y1=H-22,dy=(y1-y0)/5,s='';
  function fx(f){return f===0?x0-16:x0+(x1-x0)*(f-0.5)/F;}
  s+='<svg class="fb" viewBox="0 0 '+W+' '+H+'" preserveAspectRatio="xMidYMid meet">';
  s+='<rect x="'+x0+'" y="'+y0+'" width="'+(x1-x0)+'" height="'+(y1-y0)+'" class="fbw"/>';
  [3,5,7,9,15,17].forEach(function(f){if(f<=F)s+='<circle cx="'+fx(f)+'" cy="'+((y0+y1)/2)+'" r="5" class="fbi"/>';});
  if(12<=F){s+='<circle cx="'+fx(12)+'" cy="'+(y0+dy*1.5)+'" r="5" class="fbi"/><circle cx="'+fx(12)+'" cy="'+(y0+dy*3.5)+'" r="5" class="fbi"/>';}
  for(var f=0;f<=F;f++){var x=x0+(x1-x0)*f/F;s+='<line x1="'+x+'" y1="'+y0+'" x2="'+x+'" y2="'+y1+'" class="'+(f===0?'fbn':'fbf')+'"/>';if(f>0&&(f%2===1||f===12))s+='<text x="'+fx(f)+'" y="'+(H-6)+'" text-anchor="middle" class="fbt">'+f+'</text>';}
  for(var i=0;i<6;i++){var y=y0+i*dy;s+='<line x1="'+x0+'" y1="'+y+'" x2="'+x1+'" y2="'+y+'" class="fbs" style="stroke-width:'+(0.8+i*0.35)+'"/>';
    if(opt.names!==false)s+='<text x="6" y="'+(y+4)+'" class="fbt">'+['e','B','G','D','A','E'][i]+'</text>';}
  (marks||[]).forEach(function(m){var y=y0+(m.s-1)*dy,x=fx(m.f);s+='<g class="fbm '+(m.cls||'')+'" data-s="'+m.s+'" data-f="'+m.f+'"><circle cx="'+x+'" cy="'+y+'" r="'+(Math.min(dy*0.44,11))+'"/>'+(m.label!=null?'<text x="'+x+'" y="'+(y+4)+'" text-anchor="middle">'+esc(m.label)+'</text>':'')+'</g>';});
  if(opt.tap){for(var s2=1;s2<=6;s2++)for(var f2=0;f2<=F;f2++){var yy=y0+(s2-1)*dy,xx=fx(f2);s+='<rect class="fbtap" data-s="'+s2+'" data-f="'+f2+'" x="'+(xx-(x1-x0)/F/2)+'" y="'+(yy-dy/2)+'" width="'+((x1-x0)/F)+'" height="'+dy+'"/>';}}
  return s+'</svg>';}
function midiAt(s,f){return OPEN[6-s]+f;}

// ── sound: a plucked-string (Karplus–Strong) synth, rendered once per note and cached ──
var AC=null,master=null,cache={};
function ctx(){if(!AC){AC=new (window.AudioContext||window.webkitAudioContext)();master=AC.createGain();master.gain.value=0.9;master.connect(AC.destination);}if(AC.state==='suspended')AC.resume();return AC;}
function pluckBuf(m){if(cache[m])return cache[m];var c=ctx(),sr=c.sampleRate,f=freq(m),dur=2.2,n=Math.floor(sr*dur),b=c.createBuffer(1,n,sr),d=b.getChannelData(0);
  var N=Math.max(2,Math.round(sr/f)),buf=new Float32Array(N),i,seed=m*7919;
  function rnd(){seed=(seed*16807)%2147483647;return seed/2147483647*2-1;}
  for(i=0;i<N;i++)buf[i]=rnd();for(i=0;i<N;i++)buf[i]=0.5*(buf[i]+buf[(i+1)%N]);
  var damp=0.996-Math.max(0,(m-52))*0.00025,p=0,prev=0;
  for(i=0;i<n;i++){var v=buf[p],nx=buf[(p+1)%N],o=damp*0.5*(v+nx);buf[p]=o;p=(p+1)%N;d[i]=v*0.55;}
  var att=Math.floor(sr*0.003);for(i=0;i<att;i++)d[i]*=i/att;
  cache[m]=b;return b;}
function play(m,when,vel,len){var c=ctx(),t=when||c.currentTime,s=c.createBufferSource(),g=c.createGain();s.buffer=pluckBuf(m);g.gain.value=vel==null?0.6:vel;
  s.connect(g);g.connect(master);s.start(t);if(len){g.gain.setValueAtTime(g.gain.value,t+len);g.gain.linearRampToValueAtTime(0.0001,t+len+0.08);s.stop(t+len+0.1);}return s;}
function strum(name,opt){opt=opt||{};var sh=opt.shape||shapes(name)[0];if(!sh)return;var c=ctx(),t=opt.when||c.currentTime+0.02,ms=shapeMidis(sh);if(opt.up)ms=ms.reverse();
  var gap=opt.gap==null?0.018:opt.gap;ms.forEach(function(m,i){play(m,t+i*gap,(opt.vel||0.42)*(opt.up?0.8:1),opt.len);});}
function prime(names){try{ctx();(names||[]).forEach(function(n){shapes(n).slice(0,1).forEach(function(s){shapeMidis(s).forEach(pluckBuf);});});}catch(e){}}

// ── metronome: look-ahead scheduler on the audio clock ──
var Metro={on:false,bpm:80,bpb:4,sub:1,acc:true,vol:0.8,beat:0,next:0,timer:null,onBeat:null,trainer:null,
  start:function(){var c=ctx();this.on=true;this.beat=0;this.next=c.currentTime+0.08;this._bars=0;var self=this;clearInterval(this.timer);this.timer=setInterval(function(){self._sched();},25);},
  stop:function(){this.on=false;clearInterval(this.timer);this.timer=null;},
  _click:function(t,kind){var c=ctx(),o=c.createOscillator(),g=c.createGain();o.frequency.value=kind===2?1760:kind===1?1180:880;o.type='square';
    g.gain.setValueAtTime(0.0001,t);g.gain.exponentialRampToValueAtTime((kind===0?0.25:0.5)*this.vol,t+0.002);g.gain.exponentialRampToValueAtTime(0.0001,t+(kind===0?0.03:0.05));
    o.connect(g);g.connect(master);o.start(t);o.stop(t+0.07);},
  _sched:function(){var c=ctx(),spb=60/this.bpm/this.sub;while(this.next<c.currentTime+0.12){var b=this.beat,inBeat=b%this.sub,beatNo=Math.floor(b/this.sub)%this.bpb;
      var kind=inBeat?0:(beatNo===0&&this.acc?2:1);if(this.vol>0)this._click(this.next,kind);
      if(!inBeat&&this.onBeat){var cb=this.onBeat,t=this.next,bn=beatNo;setTimeout(function(){cb(bn,t);},Math.max(0,(t-c.currentTime)*1000));}
      if(!inBeat&&beatNo===this.bpb-1&&inBeat===0){}
      this.beat++;if(this.beat%(this.sub*this.bpb)===0){this._bars++;var tr=this.trainer;if(tr&&this._bars%tr.every===0&&this.bpm<tr.to){this.bpm=Math.min(tr.to,this.bpm+tr.step);if(this.onTempo)this.onTempo(this.bpm);}}
      this.next+=spb;}}};

window.GM={NOTES:NOTES,OPEN:OPEN,SNAME:SNAME,pc:pc,midiName:midiName,noteName:noteName,freq:freq,midiOf:midiOf,nameToMidi:nameToMidi,
  parse:parse,shapes:shapes,shapeMidis:shapeMidis,transpose:transpose,nice:nice,Q:Q,QNAME:QNAME,SCALES:SCALES,diatonic:diatonic,
  diagram:diagram,fretboard:fretboard,midiAt:midiAt,ctx:ctx,play:play,strum:strum,prime:prime,Metro:Metro,esc:esc,master:function(){ctx();return master;}};
})();
