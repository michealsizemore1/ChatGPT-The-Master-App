// Six Strings — listening. The microphone is analysed on the phone, a few dozen times a second:
// pitch (McLeod pitch method), chord colour (a 12-note chroma from the spectrum) and strums (sudden loudness).
// Nothing is recorded or sent anywhere.
(function(){
var L={on:false,src:null,an:null,stream:null,subs:[],last:{rms:0,f:0,clar:0,midi:null,chroma:null,onset:false,t:0},
  timeBuf:null,freqBuf:null,timer:null,prevRms:0,rmsAvg:0,lastOnset:0,gate:0.012,
  start:function(){var self=this;if(this.on)return Promise.resolve(true);var c=GM.ctx();
    if(!navigator.mediaDevices||!navigator.mediaDevices.getUserMedia)return Promise.reject(new Error('This phone can’t share the microphone with the app.'));
    return navigator.mediaDevices.getUserMedia({audio:{echoCancellation:false,noiseSuppression:false,autoGainControl:false}}).then(function(st){
      self.stream=st;self.attach(c.createMediaStreamSource(st));return true;});},
  // Test hook / guide: analyse any audio node instead of the mic.
  attach:function(node){var c=GM.ctx();this.stopLoop();this.src=node;this.an=c.createAnalyser();this.an.fftSize=8192;this.an.smoothingTimeConstant=0.55;
    node.connect(this.an);this.timeBuf=new Float32Array(2048);this.full=new Float32Array(this.an.fftSize);this.freqBuf=new Float32Array(this.an.frequencyBinCount);this.on=true;
    var self=this;this.timer=setInterval(function(){self.tick();},33);},
  stopLoop:function(){clearInterval(this.timer);this.timer=null;},
  stop:function(){this.stopLoop();this.on=false;try{if(this.src)this.src.disconnect();}catch(e){}if(this.stream)this.stream.getTracks().forEach(function(t){t.stop();});this.stream=null;this.src=null;},
  sub:function(fn){this.subs.push(fn);var self=this;return function(){self.subs=self.subs.filter(function(f){return f!==fn;});};},
  tick:function(){var an=this.an;if(!an)return;an.getFloatTimeDomainData(this.full);var tb=this.timeBuf;tb.set(this.full.subarray(this.full.length-tb.length));
    var s=0;for(var i=0;i<tb.length;i++)s+=tb[i]*tb[i];var rms=Math.sqrt(s/tb.length);
    var now=performance.now(),onset=false;this.rmsAvg=this.rmsAvg*0.9+rms*0.1;
    if(rms>this.gate*1.6&&rms>this.prevRms*1.8&&rms>this.rmsAvg*1.5&&now-this.lastOnset>110){onset=true;this.lastOnset=now;}
    this.prevRms=rms;
    var p=rms>this.gate?mpm(tb,GM.ctx().sampleRate):{f:0,c:0};
    var chroma=null;if(rms>this.gate){an.getFloatFrequencyData(this.freqBuf);chroma=chromaOf(this.freqBuf,GM.ctx().sampleRate,an.fftSize);}
    var r={rms:rms,f:p.f,clar:p.c,midi:p.f?GM.midiOf(p.f):null,chroma:chroma,onset:onset,t:now};this.last=r;
    for(var k=0;k<this.subs.length;k++)try{this.subs[k](r);}catch(e){}}
};
// McLeod pitch method on a 2048-sample window (good from low E ≈ 82 Hz to ≈ 1.3 kHz).
function mpm(b,sr){var n=b.length,maxLag=Math.min(n-1,Math.floor(sr/65)),minLag=Math.floor(sr/1400),nsdf=new Float32Array(maxLag+1);
  for(var t=minLag;t<=maxLag;t++){var ac=0,m=0;for(var i=0;i<n-t;i++){var a=b[i],c=b[i+t];ac+=a*c;m+=a*a+c*c;}nsdf[t]=m?2*ac/m:0;}
  var peaks=[],pos=false,best=-1,bi=-1;for(var t2=minLag+1;t2<maxLag;t2++){var v=nsdf[t2];
    if(!pos&&v>0&&nsdf[t2-1]<=0){pos=true;best=-1;}
    if(pos){if(v>best){best=v;bi=t2;}if(v<=0&&nsdf[t2-1]>0){pos=false;if(bi>0)peaks.push(bi);}}}
  if(pos&&bi>0)peaks.push(bi);if(!peaks.length)return {f:0,c:0};
  var mx=0;peaks.forEach(function(p){if(nsdf[p]>mx)mx=nsdf[p];});var th=mx*0.88,lag=peaks[0];for(var k=0;k<peaks.length;k++)if(nsdf[peaks[k]]>=th){lag=peaks[k];break;}
  var y0=nsdf[lag-1],y1=nsdf[lag],y2=nsdf[lag+1]||y1,den=(y0-2*y1+y2),sh=den?0.5*(y0-y2)/den:0;
  return {f:sr/(lag+sh),c:y1};}
// 12-note chroma from spectral peaks between 75 Hz and 2 kHz.
function chromaOf(db,sr,size){var ch=new Float32Array(12),bw=sr/size,lo=Math.floor(75/bw),hi=Math.min(db.length-2,Math.ceil(2000/bw));
  for(var i=lo;i<=hi;i++){var v=db[i];if(v<-85||v<db[i-1]||v<db[i+1])continue;var mag=Math.pow(10,v/20),f=i*bw,mi=69+12*Math.log2(f/440),r=Math.round(mi),off=Math.abs(mi-r);
    if(off>0.4)continue;var w=mag*mag*(1-off)*(f>900?0.6:1);ch[((r%12)+12)%12]+=w;}
  var mx=0;for(var j=0;j<12;j++)if(ch[j]>mx)mx=ch[j];if(mx<=0)return null;for(j=0;j<12;j++)ch[j]=Math.sqrt(ch[j]/mx);return ch;}
// How well a chroma fits a chord (0–1), and whether the target beats the usual look-alikes.
var COMMON=null;function common(){if(COMMON)return COMMON;COMMON=[];GM.NOTES.forEach(function(n){['','m','7'].forEach(function(q){COMMON.push(n+q);});});return COMMON;}
// Templates include each note's strongest overtones (the 3rd harmonic is a fifth up, the 5th a major third up),
// tuned on synthesized strums: ~91% of chord frames recognised, ~3% false matches.
function fit(ch,name){var p=GM.parse(name);if(!p||!ch)return 0;var t=new Float32Array(12);p.pcs.forEach(function(x,i){var w=i===0?1:0.85;t[x]+=w;t[(x+7)%12]+=w*0.5;t[(x+4)%12]+=w*0.15;});
  var dot=0,a=0,b=0;for(var i=0;i<12;i++){dot+=ch[i]*t[i];a+=ch[i]*ch[i];b+=t[i]*t[i];}return a&&b?dot/Math.sqrt(a*b):0;}
function chordMatch(ch,name,strict){if(!ch)return {ok:false,score:0,best:null};var me=fit(ch,name),best=null,bs=0;
  common().forEach(function(c){var s=fit(ch,c);if(s>bs){bs=s;best=c;}});
  var p=GM.parse(name),bp=GM.parse(best),same=p&&bp&&p.root===bp.root&&((p.q==='m')===(bp.q==='m'));
  var need=strict?0.78:0.72,ok=me>=need&&(me>=bs-(strict?0.015:0.03)||same);return {ok:ok,score:me,best:best};}
L.mpm=mpm;L.chromaOf=chromaOf;L.fit=fit;L.chordMatch=chordMatch;
window.GL=L;
})();
