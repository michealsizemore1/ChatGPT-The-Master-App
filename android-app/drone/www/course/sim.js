// 🕹️ Flight simulator (Dec 7 2026, owner: "a section that lets me fly the way shown in the training").
// Mode 2 sticks like the lessons' stick trainer: left = throttle (up/down) + yaw (turn), right = pitch (forward/back)
// + roll (slide left/right). You stand where the pilot stands and watch the drone the way you would in a field (the
// view turns its head to follow it), with a map in one corner and the drone's own camera in the other.
// Drills = the Flights tab's checklist (Hover box, Figure eights, Nose-in hover, Orbit, Reveal, Precision landing,
// Wind practice) plus Free flight. Each drill checks what the real one asks for and gives a score; bests are kept in
// db.sim[drill] = {best, passes, last}. World units are metres (x east, y north, z up); the pilot stands at (0,0)
// facing north; yaw 0 = nose north (tail-in), positive = turning right.
// Test hooks: SIM.test.start(id) / step(dt, L, R) / st().
(function(){
var DPR=Math.min(2,window.devicePixelRatio||1),FT=3.28084,MPH=2.23694;
var C={sky1:'#7cb6e8',sky2:'#cfe6f7',g1:'#3f7d3a',g2:'#5e9b4f',grid:'rgba(255,255,255,.16)',acc:'#38bdf8',gold:'#facc15',ok:'#22c55e',bad:'#f87171',txt:'#eef3f8',mut:'#93a3b5'};
var SPEEDS={cine:[2.5,'🎬 Cine'],normal:[5,'Normal'],sport:[9,'⚡ Sport']};

// ── drills ──
// Each: objs (what's on the field), setup(s) (start state), tick(s, dt) → updates s.msg / s.prog and calls pass()/fail().
var BOX=[[-3,4],[-3,10],[3,10],[3,4]];   // 20-ft box, 4–10 m in front of you
function near(s,x,y,r){return Math.hypot(s.x-x,s.y-y)<r;}
function yawErr(a,b){var d=(a-b)%(2*Math.PI);if(d>Math.PI)d-=2*Math.PI;if(d<-Math.PI)d+=2*Math.PI;return Math.abs(d);}
function deg(r){return r*180/Math.PI;}
function boxObjs(){return [{k:'line',pts:BOX.concat([BOX[0]]),col:'rgba(250,204,21,.7)'}].concat(BOX.map(function(p,i){return {k:'cone',x:p[0],y:p[1],n:i+1};}));}

var DRILLS={
 hover:{n:'Hover box',ic:'⬜',d:'Hold a steady hover at 10 ft for 60 seconds, then fly the 20-ft box with the tail toward you.',
  objs:function(){return [{k:'pad',x:0,y:4,r:.6},{k:'ring',x:0,y:4,r:1.5}].concat(boxObjs());},
  setup:function(s){s.phase=0;s.hold=0;s.corner=0;s.bad=0;s.t=0;},
  tick:function(s,dt){var alt=s.z*FT;
   if(s.phase===0){var inA=alt>8&&alt<12,inP=near(s,0,4,1.5);if(s.air&&inA&&inP)s.hold+=dt;
     s.msg=!s.air?'Take off (⏫ or left stick up), then climb to 10 ft over the pad.':!inA?'Altitude '+alt.toFixed(0)+' ft: get to 10 ft (8–12).':!inP?'Stay over the pad (inside the ring).':'Hold it… '+Math.ceil(60-s.hold)+' s';
     s.prog=s.hold/60;if(s.hold>=60){s.phase=1;s.say('✓ Steady hover! Now the box: fly to cone 1, tail toward you.');}}
   else{var c=BOX[s.corner],tail=yawErr(s.yaw,0)<0.44,ok=alt>6&&alt<15;if(!tail||!ok)s.bad+=dt;s.t+=dt;
     s.msg=!tail?'Keep the tail toward you (nose pointing away).':!ok?'Stay between 6 and 15 ft.':'Fly to cone '+(s.corner+1)+'.';
     if(near(s,c[0],c[1],1)&&ok){s.corner++;if(s.corner===4){s.pass(Math.round(100-Math.min(60,s.bad*4)-Math.max(0,s.t-60)/3));return;}s.say('Cone '+s.corner+' ✓');}
     s.prog=s.corner/4;}}},
 eights:{n:'Figure eights',ic:'♾️',d:'Fly a figure eight around the two cones at walking speed, keeping the nose pointed the way you fly.',
  objs:function(){var o=[{k:'cone',x:-5,y:12},{k:'cone',x:5,y:12},{k:'pad',x:0,y:4,r:.6}];o.push({k:'line',pts:EIGHT.concat([EIGHT[0]]),col:'rgba(250,204,21,.55)',dash:1});return o;},
  setup:function(s){s.wp=0;s.good=0;s.tot=0;},
  tick:function(s,dt){var p=EIGHT[s.wp%EIGHT.length],sp=Math.hypot(s.vx,s.vy);
   if(s.air&&sp>.6){s.tot+=dt;var ang=Math.atan2(s.vx,s.vy);if(yawErr(s.yaw,ang)<0.6)s.good+=dt;}
   s.msg=!s.air?'Take off, then fly to the first yellow dot.':sp>3.2?'Slow down: walking speed (about 2–6 mph).':'Follow the dots · nose along the path ('+Math.round(s.tot?s.good/s.tot*100:100)+'% so far)';
   if(near(s,p[0],p[1],1.8)&&s.z>1){s.wp++;if(s.wp>=EIGHT.length+1){s.pass(Math.round(30+70*(s.tot?s.good/s.tot:0)));return;}}
   s.next=p;s.prog=s.wp/(EIGHT.length+1);}},
 nosein:{n:'Nose-in hover',ic:'🔄',d:'Turn the drone to face you, then fly the box. Left and right are reversed: take it slowly.',
  objs:function(){return [{k:'pad',x:0,y:4,r:.6}].concat(boxObjs());},
  setup:function(s){s.corner=-1;s.bad=0;s.t=0;},
  tick:function(s,dt){var alt=s.z*FT,face=yawErr(s.yaw,Math.PI)<0.44,ok=alt>6&&alt<15;
   if(s.corner<0){s.msg=!s.air?'Take off and climb to about 10 ft.':!face?'Turn (left stick sideways) until the nose faces you.':!ok?'Get to about 10 ft.':'Good, nose-in. Now fly to cone 1.';if(s.air&&face&&ok)s.corner=0;s.prog=0;return;}
   if(!face||!ok)s.bad+=dt;s.t+=dt;var c=BOX[s.corner];
   s.msg=!face?'Keep the nose pointed at you.':!ok?'Stay between 6 and 15 ft.':'Fly to cone '+(s.corner+1)+' (stick right moves it to YOUR left).';
   if(near(s,c[0],c[1],1)&&ok){s.corner++;if(s.corner===4){s.pass(Math.round(100-Math.min(60,s.bad*4)-Math.max(0,s.t-80)/3));return;}s.say('Cone '+s.corner+' ✓');}
   s.prog=s.corner/4;}},
 orbit:{n:'Orbit (manual)',ic:'🌀',d:'Circle the cone at 30 ft, keeping the camera on it: roll and yaw together.',
  objs:function(){return [{k:'cone',x:0,y:14,big:1},{k:'circle',x:0,y:14,r:9.14,col:'rgba(250,204,21,.6)'},{k:'pad',x:0,y:4,r:.6}];},
  setup:function(s){s.swept=0;s.lastA=null;s.good=0;s.tot=0;s.cam=true;},
  tick:function(s,dt){var dx=s.x,dy=s.y-14,r=Math.hypot(dx,dy),alt=s.z*FT,a=Math.atan2(dx,dy),aim=Math.atan2(-dx,-dy);
   var onR=r>7.5&&r<10.8,look=yawErr(s.yaw,aim)<0.42,ok=alt>8&&alt<30;
   if(s.air&&onR&&ok){if(s.lastA!=null){var d=a-s.lastA;if(d>Math.PI)d-=2*Math.PI;if(d<-Math.PI)d+=2*Math.PI;s.swept+=d;}s.lastA=a;s.tot+=dt;if(look)s.good+=dt;}else s.lastA=null;
   s.msg=!s.air?'Take off and fly out to the yellow circle (30 ft from the cone).':!ok?'Height 10–30 ft.':!onR?(r<7.5?'Too close: move out to the circle.':'Move in to the circle.'):!look?'Turn so the camera points at the cone (check the camera view).':'Orbiting: '+Math.round(Math.abs(deg(s.swept)))+'° of 360°';
   s.prog=Math.min(1,Math.abs(s.swept)/(2*Math.PI));if(Math.abs(s.swept)>=2*Math.PI){s.pass(Math.round(25+75*(s.tot?s.good/s.tot:0)));}}},
 reveal:{n:'Reveal',ic:'🌳',d:'Start close to the tree; fly backward and up in one smooth move until you\'re 50 ft back and 40 ft up.',
  objs:function(){return [{k:'tree',x:0,y:18},{k:'tree',x:-7,y:24,s:.8},{k:'tree',x:8,y:26,s:1.1},{k:'pad',x:0,y:4,r:.6}];},
  setup:function(s){s.x=0;s.y=14.2;s.z=1.6;s.yaw=0;s.air=true;s.started=false;s.jerk=0;s.t=0;s.cam=true;s.pva=null;},
  tick:function(s,dt){var dist=18-s.y,alt=s.z*FT,look=yawErr(s.yaw,Math.atan2(-s.x,18-s.y))<0.3;
   if(!s.started){s.msg='Facing the tree. Pull the right stick back and push the left stick up together, gently.';if(Math.hypot(s.vx,s.vy)>.4||s.vz>.3)s.started=true;s.prog=0;return;}
   s.t+=dt;var ac=Math.hypot(s.ax,s.ay,s.az);if(s.pva!=null)s.jerk+=Math.abs(ac-s.pva);s.pva=ac;
   s.msg=!look?'Keep the camera pointed at the tree.':'Back '+Math.round(dist*FT)+' ft of 50 · up '+Math.round(alt)+' ft of 40';
   s.prog=Math.min(1,Math.min(dist*FT/50,alt/40));
   if(dist*FT>=50&&alt>=40){var sm=Math.max(0,100-s.jerk*6),tm=s.t<5?-20:s.t>30?-15:0;s.pass(Math.round(Math.max(10,Math.min(100,sm+tm)))+0);}}},
 landing:{n:'Precision landing',ic:'🎯',d:'Land on the 3-ft target five times in a row. Come down slowly over it.',
  objs:function(){return [{k:'pad',x:0,y:8,r:.457,target:1},{k:'pad',x:0,y:4,r:.6}];},
  setup:function(s){s.streak=0;s.armed=false;s.tries=0;s.wind=[.4,.3];},
  tick:function(s,dt){if(s.air&&s.z>1.5)s.armed=true;
   s.msg=(s.armed?'Land on the target':'Take off, climb above 5 ft, then land on the target')+' · '+s.streak+' of 5 in a row';
   s.prog=s.streak/5;
   if(s.justLanded&&s.armed){s.armed=false;s.tries++;var d=Math.hypot(s.x,s.y-8);if(d<.457){s.streak++;s.say('🎯 On target ('+Math.round(d*FT*12)+' in from centre) · '+s.streak+'/5');if(s.streak>=5){s.pass(Math.round(Math.max(40,100-(s.tries-5)*8)));}}else{s.streak=0;s.say('Missed by '+Math.round((d-.457)*FT*12)+' in: streak back to 0');}}}},
 wind:{n:'Wind practice',ic:'💨',d:'12 mph wind gusting to 20. Hold over the pad for 30 seconds, then fly the box. Try ATTI to feel it without GPS.',
  objs:function(){return [{k:'pad',x:0,y:4,r:.6},{k:'ring',x:0,y:4,r:2}].concat(boxObjs());},
  setup:function(s){s.phase=0;s.hold=0;s.corner=0;s.bad=0;s.wind=[4.2,2.4];s.gusty=1;},
  tick:function(s,dt){var alt=s.z*FT;
   if(s.phase===0){var inA=alt>6&&alt<15,inP=near(s,0,4,2);if(s.air&&inA&&inP)s.hold+=dt;
     s.msg=!s.air?'Take off: the wind blows from the west-southwest.':!inA?'Get to about 10 ft.':!inP?'Back over the pad: correct into the wind.':'Hold it… '+Math.ceil(30-s.hold)+' s';
     s.prog=s.hold/30;if(s.hold>=30){s.phase=1;s.say('✓ Held it! Now the box, tail toward you.');}}
   else{var c=BOX[s.corner],ok=alt>5&&alt<18;if(!ok)s.bad+=dt;s.msg='Fly to cone '+(s.corner+1)+' (the wind pushes you east).';
     if(near(s,c[0],c[1],1.2)&&ok){s.corner++;if(s.corner===4){s.pass(Math.round(100-Math.min(50,s.bad*4)));return;}s.say('Cone '+s.corner+' ✓');}s.prog=s.corner/4;}}},
 free:{n:'Free flight',ic:'🕊️',d:'Fly anywhere: cones, a tree, a landing pad. Practise whatever you like.',
  objs:function(){return [{k:'pad',x:0,y:4,r:.6},{k:'pad',x:0,y:8,r:.457,target:1},{k:'cone',x:-5,y:12},{k:'cone',x:5,y:12},{k:'cone',x:0,y:22,big:1},{k:'tree',x:-12,y:20},{k:'tree',x:12,y:30,s:1.2},{k:'tree',x:-4,y:36,s:.9}].concat(boxObjs());},
  setup:function(s){s.cam=true;},tick:function(s){s.msg='Free flight · '+Math.round(s.z*FT)+' ft · '+Math.round(Math.hypot(s.x,s.y)*FT)+' ft away';s.prog=null;}}
};
var ORDER=['hover','eights','nosein','orbit','reveal','landing','wind','free'];
// The figure-eight path: around the left cone counter-clockwise, then the right cone clockwise (radius 3.5 m).
var EIGHT=[[0,12],[-3,14.6],[-6.5,15.3],[-8.8,12],[-6.5,8.7],[-3,9.4],[0,12],[3,14.6],[6.5,15.3],[8.8,12],[6.5,8.7],[3,9.4]];

// ── the drone ──
function fresh(id){var s={id:id,x:0,y:4,z:0,yaw:0,vx:0,vy:0,vz:0,ax:0,ay:0,az:0,wr:0,air:false,crashed:null,done:null,msg:'',prog:0,t0:0,wind:[0,0],gusty:0,gust:[0,0],
  auto:null,justLanded:false,cam:false,speed:'normal',atti:false,toastT:0,toastM:''};
  s.say=function(m){s.toastM=m;s.toastT=2.6;};s.pass=function(sc){if(s.done)return;s.done={ok:true,score:Math.max(0,Math.min(100,sc))};};
  DRILLS[id].setup(s);return s;}
function expo(v){return Math.sign(v)*Math.pow(Math.abs(v),1.6);}
// One physics step. L, R = stick positions [-1..1, -1..1] (x right, y up).
function physics(s,dt,L,R){if(s.crashed||s.done)return;s.justLanded=false;
  var vmax=SPEEDS[s.speed][0],thr=expo(L[1]),yawIn=expo(L[0]),pit=expo(R[1]),rol=expo(R[0]);
  if(s.auto==='up'){thr=s.z<1.2?.7:0;if(s.z>=1.2&&s.air){s.auto=null;}}
  if(s.auto==='down'){thr=-.45*(s.z>1.5?1:.6);pit=0;rol=0;}
  if(!s.air){if(thr>.35||s.auto==='up'){s.air=true;s.vz=.5;}else{s.vx=s.vy=s.vz=0;return;}}
  // wind with gusts (slowly wandering)
  if(s.gusty||s.wind[0]||s.wind[1]){var gk=s.gusty?2.6:.5;s.gust[0]+=((Math.random()-.5)*gk*3-s.gust[0]*.8)*dt;s.gust[1]+=((Math.random()-.5)*gk*3-s.gust[1]*.8)*dt;}
  var wx=s.wind[0]+s.gust[0],wy=s.wind[1]+s.gust[1];
  var fw=[Math.sin(s.yaw),Math.cos(s.yaw)],rt=[Math.cos(s.yaw),-Math.sin(s.yaw)];
  var tx=(fw[0]*pit+rt[0]*rol)*vmax,ty=(fw[1]*pit+rt[1]*rol)*vmax,k=Math.min(1,dt/.45),ox=s.vx,oy=s.vy,oz=s.vz;
  if(s.atti){ // no GPS: sticks set the speed through the air; the wind carries the drone along
    s.ax0=s.ax0||0;var ax=s.vax||0,ay=s.vay||0;ax+=(tx-ax)*Math.min(1,dt/.9);ay+=(ty-ay)*Math.min(1,dt/.9);s.vax=ax;s.vay=ay;s.vx=ax+wx;s.vy=ay+wy;}
  else{ // GPS position hold: the drone fights the wind, but gusts still nudge it
    s.vax=s.vx;s.vay=s.vy;s.vx+=(tx-s.vx)*k+(s.gust[0]*.55)*dt*2.2;s.vy+=(ty-s.vy)*k+(s.gust[1]*.55)*dt*2.2;}
  var tz=thr>0?thr*3:thr*2.5;s.vz+=(tz-s.vz)*Math.min(1,dt/.3);
  s.wr+=(yawIn*1.75-s.wr)*Math.min(1,dt/.2);s.yaw=(s.yaw+s.wr*dt)%(2*Math.PI);if(s.yaw<0)s.yaw+=2*Math.PI;
  s.ax=(s.vx-ox)/dt;s.ay=(s.vy-oy)/dt;s.az=(s.vz-oz)/dt;
  s.x+=s.vx*dt;s.y+=s.vy*dt;s.z+=s.vz*dt;
  if(s.z>120){s.z=120;s.vz=Math.min(0,s.vz);if(s.toastT<=0)s.say('120 m (400 ft) height limit');}
  var far=Math.hypot(s.x,s.y);if(far>150){s.x*=150/far;s.y*=150/far;if(s.toastT<=0)s.say('Distance limit: keep it where you can see it');}
  if(s.z<=0){var hs=Math.hypot(s.vx,s.vy);
    if(s.vz<-2.4||hs>2.5){s.crashed=s.vz<-2.4?'Came down too hard. Land slowly: ease the left stick down.':'Touched down while moving sideways. Stop, then land.';s.z=0;return;}
    s.z=0;s.air=false;s.vx=s.vy=s.vz=0;s.auto=null;s.justLanded=true;}
  // obstacles
  var o=OBJS;for(var i=0;i<o.length;i++){var b=o[i];
    if(b.k==='tree'){var sc=b.s||1,d=Math.hypot(s.x-b.x,s.y-b.y);if((s.z<3*sc&&d<.45*sc)||Math.hypot(d,s.z-5*sc)<2.6*sc){s.crashed='Flew into the tree. Keep more room around branches.';return;}}
    if(b.k==='cone'&&s.z<(b.big?.9:.5)&&Math.hypot(s.x-b.x,s.y-b.y)<.35){s.crashed='Clipped a cone.';return;}}
  if(s.air&&Math.hypot(s.x,s.y)<1.2&&s.z<2.2&&s.toastT<=0)s.say('⚠️ Too close to you, the pilot!');}

// ── 3D drawing ──
var OBJS=[];
function camOf(x,y,z,yaw,pitch,f,cx,cy){return {x:x,y:y,z:z,cs:Math.cos(yaw),sn:Math.sin(yaw),cp:Math.cos(pitch),sp:Math.sin(pitch),f:f,cx:cx,cy:cy,pitch:pitch};}
function cam3(c,p){var dx=p[0]-c.x,dy=p[1]-c.y,dz=p[2]-c.z,xr=dx*c.cs-dy*c.sn,yr=dx*c.sn+dy*c.cs;return [xr,yr*c.cp+dz*c.sp,-yr*c.sp+dz*c.cp];}
function scr(c,q){return [c.cx+c.f*q[0]/q[1],c.cy-c.f*q[2]/q[1]];}
var NEAR=.15;
function seg(g,c,a,b){var p=cam3(c,a),q=cam3(c,b);if(p[1]<NEAR&&q[1]<NEAR)return false;
  if(p[1]<NEAR){var t=(NEAR-p[1])/(q[1]-p[1]);p=[p[0]+(q[0]-p[0])*t,NEAR,p[2]+(q[2]-p[2])*t];}
  if(q[1]<NEAR){var u=(NEAR-q[1])/(p[1]-q[1]);q=[q[0]+(p[0]-q[0])*u,NEAR,q[2]+(p[2]-q[2])*u];}
  var A=scr(c,p),B=scr(c,q);g.moveTo(A[0],A[1]);g.lineTo(B[0],B[1]);return true;}
function poly(g,c,pts){var out=[];for(var i=0;i<pts.length;i++){var q=cam3(c,pts[i]);if(q[1]<NEAR)return null;out.push(scr(c,q));}g.beginPath();out.forEach(function(p,i){if(i)g.lineTo(p[0],p[1]);else g.moveTo(p[0],p[1]);});g.closePath();return out;}
function circ(x,y,z,r,n){var p=[];for(var i=0;i<n;i++){var a=i/n*Math.PI*2;p.push([x+r*Math.cos(a),y+r*Math.sin(a),z]);}return p;}

function scene(g,c,W,H,s,opt){
  var hy=c.cy+c.f*Math.tan(c.pitch);hy=Math.max(-50,Math.min(H+50,hy));
  var sk=g.createLinearGradient(0,0,0,Math.max(1,hy));sk.addColorStop(0,C.sky1);sk.addColorStop(1,C.sky2);g.fillStyle=sk;g.fillRect(0,0,W,Math.max(0,hy));
  var gr=g.createLinearGradient(0,hy,0,H);gr.addColorStop(0,'#6f9a5c');gr.addColorStop(1,C.g1);g.fillStyle=gr;g.fillRect(0,hy,W,H-hy);
  // distant tree line
  g.fillStyle='rgba(30,70,40,.55)';for(var i=0;i<14;i++){var a=c.cs,q=cam3(c,[Math.sin(i*.45)*120,120+Math.cos(i*.7)*15,0]);if(q[1]>1){var sp=scr(c,q),h2=c.f*8/q[1];g.beginPath();g.ellipse(sp[0],sp[1]-h2*.5,h2*1.2,h2*.6,0,0,7);g.fill();}}
  // grid
  g.strokeStyle=C.grid;g.lineWidth=1;g.beginPath();for(var x=-40;x<=40;x+=4)seg(g,c,[x,-8,0],[x,70,0]);for(var y=-8;y<=70;y+=4)seg(g,c,[-40,y,0],[40,y,0]);g.stroke();
  // objects, far to near
  var list=OBJS.slice().sort(function(a,b){return Math.hypot(b.x-c.x,b.y-c.y)-Math.hypot(a.x-c.x,a.y-c.y);});
  list.forEach(function(o){
   if(o.k==='line'){g.strokeStyle=o.col;g.lineWidth=2;if(o.dash)g.setLineDash([6,6]);g.beginPath();for(var i=1;i<o.pts.length;i++)seg(g,c,[o.pts[i-1][0],o.pts[i-1][1],.02],[o.pts[i][0],o.pts[i][1],.02]);g.stroke();g.setLineDash([]);}
   else if(o.k==='circle'||o.k==='ring'){g.strokeStyle=o.col||'rgba(255,255,255,.55)';g.lineWidth=2;g.beginPath();var P=circ(o.x,o.y,.02,o.r,40);for(var i=0;i<P.length;i++)seg(g,c,P[i],P[(i+1)%P.length]);g.stroke();}
   else if(o.k==='pad'){if(poly(g,c,circ(o.x,o.y,.01,o.r,24))){g.fillStyle=o.target?'#f97316':'#1f2937';g.fill();}
     if(o.target&&poly(g,c,circ(o.x,o.y,.012,o.r*.55,20))){g.fillStyle='#fff';g.fill();}if(o.target&&poly(g,c,circ(o.x,o.y,.014,o.r*.2,14))){g.fillStyle='#f97316';g.fill();}
     if(!o.target){g.strokeStyle='#fff';g.lineWidth=1.5;g.beginPath();seg(g,c,[o.x-.25,o.y-.3,.02],[o.x-.25,o.y+.3,.02]);seg(g,c,[o.x+.25,o.y-.3,.02],[o.x+.25,o.y+.3,.02]);seg(g,c,[o.x-.25,o.y,.02],[o.x+.25,o.y,.02]);g.stroke();}}
   else if(o.k==='cone'){var hh=o.big?.9:.5,q0=cam3(c,[o.x,o.y,0]),q1=cam3(c,[o.x,o.y,hh]);if(q0[1]>NEAR&&q1[1]>NEAR){var A=scr(c,q0),B=scr(c,q1),w=c.f*(o.big?.35:.2)/q0[1];
      g.fillStyle='#f97316';g.beginPath();g.moveTo(A[0]-w,A[1]);g.lineTo(A[0]+w,A[1]);g.lineTo(B[0],B[1]);g.fill();g.fillStyle='#fff';g.fillRect(A[0]-w*.45,(A[1]+B[1])/2-1,w*.9,Math.max(1,(A[1]-B[1])*.12));
      if(o.n&&opt.labels){g.fillStyle='#fff';g.font='800 '+Math.max(10,Math.min(16,w*1.6))+'px system-ui';g.textAlign='center';g.fillText(o.n,B[0],B[1]-4);}}}
   else if(o.k==='tree'){var sc=o.s||1,t0=cam3(c,[o.x,o.y,0]),t1=cam3(c,[o.x,o.y,5*sc]);if(t0[1]>NEAR&&t1[1]>NEAR){var A2=scr(c,t0),B2=scr(c,t1),tw=c.f*.35*sc/t0[1],cr=c.f*2.6*sc/t1[1];
      g.fillStyle='#5b3a1e';g.fillRect(A2[0]-tw/2,B2[1],tw,A2[1]-B2[1]);g.fillStyle='#2f6b33';g.beginPath();g.arc(B2[0],B2[1],cr,0,7);g.fill();g.fillStyle='rgba(120,190,100,.35)';g.beginPath();g.arc(B2[0]-cr*.3,B2[1]-cr*.3,cr*.55,0,7);g.fill();}}});
  if(opt.next){var np=opt.next;var q=cam3(c,[np[0],np[1],.03]);if(q[1]>NEAR){var P2=scr(c,q),rw=Math.max(4,c.f*.5/q[1]);g.fillStyle='rgba(250,204,21,.85)';g.beginPath();g.ellipse(P2[0],P2[1],rw,rw*.4,0,0,7);g.fill();}}
  // the pilot (seen from the drone camera)
  if(opt.pilot){var p0=cam3(c,[0,0,0]),p1=cam3(c,[0,0,1.75]);if(p0[1]>NEAR&&p1[1]>NEAR){var a0=scr(c,p0),a1=scr(c,p1),pw=c.f*.25/p0[1];g.fillStyle='#1e3a8a';g.fillRect(a0[0]-pw/2,a1[1]+pw*.6,pw,a0[1]-a1[1]-pw*.6);g.fillStyle='#f1c27d';g.beginPath();g.arc(a1[0],a1[1]+pw*.3,pw*.45,0,7);g.fill();}}
  if(opt.drone)drawDrone(g,c,s);}

function drawDrone(g,c,s){var x=s.x,y=s.y,z=s.z,A=.32,fw=[Math.sin(s.yaw),Math.cos(s.yaw)],rt=[Math.cos(s.yaw),-Math.sin(s.yaw)];
  // shadow
  var sh=cam3(c,[x,y,0]);if(sh[1]>NEAR){var S=scr(c,sh),r=Math.max(2,c.f*.35/sh[1]);g.fillStyle='rgba(0,0,0,'+Math.max(.1,.4-z*.01)+')';g.beginPath();g.ellipse(S[0],S[1],r,r*.35,0,0,7);g.fill();}
  var ctr=cam3(c,[x,y,z]);if(ctr[1]<NEAR)return;var P=scr(c,ctr);
  var arms=[[1,1],[1,-1],[-1,1],[-1,-1]].map(function(m){return [x+(fw[0]*m[0]+rt[0]*m[1])*A,y+(fw[1]*m[0]+rt[1]*m[1])*A,z];});
  g.strokeStyle='#e5e7eb';g.lineWidth=Math.max(1.5,c.f*.06/ctr[1]);g.beginPath();seg(g,c,arms[0],arms[3]);seg(g,c,arms[1],arms[2]);g.stroke();
  arms.forEach(function(a,i){var pr=poly(g,c,circ(a[0],a[1],a[2]+.02,.17,10));if(pr){g.fillStyle=i<2?'rgba(249,115,22,.75)':'rgba(34,197,94,.7)';g.fill();}});
  var bodyR=Math.max(2.5,c.f*.11/ctr[1]);g.fillStyle='#cbd5e1';g.beginPath();g.arc(P[0],P[1],bodyR,0,7);g.fill();
  // small-on-screen helper: ring + nose line so you can always tell where it points
  var nose=cam3(c,[x+fw[0]*1.2,y+fw[1]*1.2,z]);if(nose[1]>NEAR){var N=scr(c,nose);g.strokeStyle=C.gold;g.lineWidth=2;g.beginPath();g.moveTo(P[0],P[1]);g.lineTo(N[0],N[1]);g.stroke();}
  if(c.f*.6/ctr[1]<14){g.strokeStyle='rgba(255,255,255,.85)';g.lineWidth=1.5;g.beginPath();g.arc(P[0],P[1],12,0,7);g.stroke();}}

function map(g,X,Y,Sz,s,obj){g.save();g.fillStyle='rgba(10,15,20,.75)';g.fillRect(X,Y,Sz,Sz);g.strokeStyle='rgba(255,255,255,.2)';g.strokeRect(X,Y,Sz,Sz);g.beginPath();g.rect(X,Y,Sz,Sz);g.clip();
  var cx=s.x*.3,cy=Math.max(10,s.y*.5+6),sc=Sz/34;function P(x,y){return [X+Sz/2+(x-cx)*sc,Y+Sz/2-(y-cy)*sc];}
  obj.forEach(function(o){if(o.k==='line'||o.k==='circle'||o.k==='ring'){g.strokeStyle=o.col||'rgba(255,255,255,.4)';g.lineWidth=1;g.beginPath();var pts=o.k==='line'?o.pts:circ(o.x,o.y,0,o.r,30).map(function(p){return [p[0],p[1]];});pts.forEach(function(p,i){var q=P(p[0],p[1]);if(i)g.lineTo(q[0],q[1]);else g.moveTo(q[0],q[1]);});if(o.k!=='line')g.closePath();g.stroke();}
   else{var q=P(o.x,o.y);g.fillStyle=o.k==='tree'?'#2f6b33':o.k==='cone'?'#f97316':o.target?'#f97316':'#64748b';g.beginPath();g.arc(q[0],q[1],o.k==='tree'?5:o.k==='pad'?Math.max(2,o.r*sc):2.5,0,7);g.fill();}});
  var me=P(0,0);g.fillStyle='#60a5fa';g.beginPath();g.arc(me[0],me[1],3.5,0,7);g.fill();
  var d=P(s.x,s.y);g.translate(d[0],d[1]);g.rotate(s.yaw);g.fillStyle=s.air?C.gold:'#e5e7eb';g.beginPath();g.moveTo(0,-7);g.lineTo(5,5);g.lineTo(0,2);g.lineTo(-5,5);g.closePath();g.fill();g.restore();
  g.fillStyle=C.mut;g.font='700 9px system-ui';g.textAlign='left';g.fillText('N↑ map',X+4,Y+11);}

// ── the screen ──
var UI=null;
function open(id){id=id||'free';if(!DRILLS[id])id='free';close();
  var el=document.createElement('div');el.id='simW';el.style.cssText='position:fixed;inset:0;z-index:30;background:#0a0f14;display:flex;flex-direction:column;touch-action:none;user-select:none;-webkit-user-select:none';
  el.innerHTML='<div style="display:flex;align-items:center;gap:6px;padding:calc(8px + env(safe-area-inset-top)) 10px 6px;border-bottom:1px solid rgba(255,255,255,.08)">'+
   '<button data-a="x" style="'+BS+'">‹</button><div style="flex:1;min-width:0"><div style="font:800 15px system-ui;white-space:nowrap;overflow:hidden;text-overflow:ellipsis" id="simT"></div><div class="sm mut" id="simS" style="font-size:11px"></div></div>'+
   '<button data-a="up" style="'+BS+'">⏫</button><button data-a="down" style="'+BS+'">⏬</button><button data-a="re" style="'+BS+'">↺</button><button data-a="set" style="'+BS+'">⚙︎</button></div>'+
   '<canvas id="simC" style="flex:1;width:100%;display:block;touch-action:none"></canvas>';
  document.body.appendChild(el);
  var cv=el.querySelector('canvas'),g=cv.getContext('2d');
  var st=fresh(id);var prefs=simPrefs();st.speed=prefs.speed;st.atti=id==='wind'?!!prefs.attiWind:false;if(!st.cam&&prefs.cam)st.cam=true;OBJS=DRILLS[id].objs();
  UI={el:el,cv:cv,g:g,s:st,L:[0,0],R:[0,0],ptr:{},run:true,head:{yaw:0,pitch:0},last:performance.now(),endShown:false};
  el.querySelector('#simT').textContent=DRILLS[id].ic+' '+DRILLS[id].n;
  el.querySelector('#simS').textContent='Mode 2 · left = up/down + turn · right = forward/back + sideways';
  [].forEach.call(el.querySelectorAll('[data-a]'),function(b){b.onclick=function(){var a=b.dataset.a,s=UI.s;
    if(a==='x')close();else if(a==='up'){if(!s.air&&!s.crashed){s.auto='up';}}else if(a==='down'){if(s.air)s.auto='down';}else if(a==='re')restart();else if(a==='set')settings();};});
  function lay(){var W=cv.clientWidth,H=cv.clientHeight;cv.width=Math.round(W*DPR);cv.height=Math.round(H*DPR);var sh=Math.min(W*.46,200);UI.W=W;UI.H=H;UI.sceneH=H-sh;UI.R0=Math.min(W*.17,72);UI.pl=[W*.25,H-sh/2];UI.pr=[W*.75,H-sh/2];}
  lay();UI.lay=lay;window.addEventListener('resize',lay);
  function pt(e){var b=cv.getBoundingClientRect();return [e.clientX-b.left,e.clientY-b.top];}
  cv.addEventListener('pointerdown',function(e){var p=pt(e);if(UI.s.done||UI.s.crashed){if(UI.btn&&p[1]>UI.btn.y&&p[1]<UI.btn.y+UI.btn.h){if(p[0]<UI.W/2)restart();else close();}return;}
    if(p[1]<UI.sceneH){if(UI.camBox&&p[0]>UI.camBox[0]&&p[1]<UI.camBox[1]){UI.s.cam=!UI.s.cam;}return;}
    var side=p[0]<UI.W/2?'l':'r';UI.ptr[e.pointerId]=side;try{cv.setPointerCapture(e.pointerId);}catch(x){}mv(e);});
  function mv(e){var side=UI.ptr[e.pointerId];if(!side)return;var p=pt(e),c=side==='l'?UI.pl:UI.pr,v=[(p[0]-c[0])/UI.R0,-(p[1]-c[1])/UI.R0],m=Math.hypot(v[0],v[1]);if(m>1){v[0]/=m;v[1]/=m;}if(side==='l')UI.L=v;else UI.R=v;}
  cv.addEventListener('pointermove',mv);
  function up(e){var side=UI.ptr[e.pointerId];delete UI.ptr[e.pointerId];if(side==='l')UI.L=[0,0];else if(side==='r')UI.R=[0,0];}
  cv.addEventListener('pointerup',up);cv.addEventListener('pointercancel',up);
  try{if(window.AndroidApp&&AndroidApp.keepScreenOn)AndroidApp.keepScreenOn(true);}catch(x){}
  requestAnimationFrame(frame);}
var BS='background:#18222c;border:1px solid rgba(255,255,255,.12);color:#eef3f8;border-radius:10px;min-width:38px;height:36px;font:800 16px system-ui;cursor:pointer;padding:0 8px';
function restart(){if(!UI)return;var id=UI.s.id,old=UI.s;UI.s=fresh(id);UI.s.speed=old.speed;UI.s.atti=old.atti;UI.s.cam=UI.s.cam||old.cam;OBJS=DRILLS[id].objs();UI.endShown=false;UI.L=[0,0];UI.R=[0,0];}
function close(){if(!UI)return;UI.run=false;UI.el.remove();UI=null;try{if(window.AndroidApp&&AndroidApp.keepScreenOn)AndroidApp.keepScreenOn(false);}catch(x){}if(window.SIM.onClose)window.SIM.onClose();}
function simPrefs(){try{return (window.SIMDB&&window.SIMDB()).prefs||{speed:'normal'};}catch(e){return {speed:'normal'};}}
function settings(){var s=UI.s,d=document.createElement('div');d.style.cssText='position:absolute;left:10px;right:10px;top:60px;background:#121a22;border:1px solid rgba(255,255,255,.12);border-radius:14px;padding:12px;z-index:2;font:600 14px system-ui;color:#eef3f8';
  function chip(on,label,k){return '<button data-k="'+k+'" style="'+BS+';font-size:13px;margin:3px;'+(on?'background:rgba(56,189,248,.25);border-color:#38bdf8':'')+'">'+label+'</button>';}
  function draw(){d.innerHTML='<div style="font-weight:800;margin-bottom:6px">Flight mode</div>'+Object.keys(SPEEDS).map(function(k){return chip(s.speed===k,SPEEDS[k][1]+' ('+Math.round(SPEEDS[k][0]*MPH)+' mph)','sp:'+k);}).join('')+
   '<div style="font-weight:800;margin:10px 0 6px">Position hold</div>'+chip(!s.atti,'🛰️ GPS (holds still)','gps')+chip(s.atti,'ATTI (drifts with wind)','atti')+
   '<div style="font-weight:800;margin:10px 0 6px">Drone camera view</div>'+chip(s.cam,'📷 Show','cam1')+chip(!s.cam,'Hide','cam0')+
   '<div class="mut" style="font-size:12px;margin:8px 2px">The DJI Neo 2 has no ATTI mode you can pick: it drops into it by itself when GPS is weak (indoors, near buildings). Practising it here prepares you for that.</div><button data-k="ok" style="'+BS+';width:100%;margin-top:6px;background:#38bdf8;color:#031422">Done</button>';
   [].forEach.call(d.querySelectorAll('[data-k]'),function(b){b.onclick=function(){var k=b.dataset.k;if(k==='ok'){d.remove();return;}if(k.indexOf('sp:')===0)s.speed=k.slice(3);if(k==='gps')s.atti=false;if(k==='atti')s.atti=true;if(k==='cam1')s.cam=true;if(k==='cam0')s.cam=false;
     if(window.SIMDB){var db=window.SIMDB();db.prefs=db.prefs||{};db.prefs.speed=s.speed;db.prefs.cam=s.cam;if(s.id==='wind')db.prefs.attiWind=s.atti;window.SIMSAVE();}draw();};});}
  draw();UI.el.appendChild(d);}

function frame(t){if(!UI||!UI.run)return;if(!UI.el.isConnected){UI=null;return;}
  var dt=Math.min(.05,(t-UI.last)/1000);UI.last=t;var s=UI.s;if(document.hidden){requestAnimationFrame(frame);return;}
  if(UI.cv.clientWidth*DPR!==UI.cv.width)UI.lay();
  var steps=2;for(var i=0;i<steps;i++){physics(s,dt/steps,UI.L,UI.R);}if(!s.crashed&&!s.done)DRILLS[s.id].tick(s,dt);if(s.toastT>0)s.toastT-=dt;
  draw();if((s.done||s.crashed)&&!UI.endShown){UI.endShown=true;finish(s);}requestAnimationFrame(frame);}

function finish(s){if(!s.done||!window.SIMDB)return;var db=window.SIMDB(),n=DRILLS[s.id].n,r=db.sim[n]||{best:0,passes:0};r.passes++;r.last=s.done.score;r.best=Math.max(r.best||0,s.done.score);r.at=Date.now();db.sim[n]=r;window.SIMSAVE();}

function draw(){var g=UI.g,W=UI.W,H=UI.H,SH=UI.sceneH,s=UI.s;g.setTransform(DPR,0,0,DPR,0,0);
  // pilot's eyes follow the drone (like turning your head)
  var dx=s.x,dy=s.y,dz=s.z-1.7,dist=Math.hypot(dx,dy);var wantY=dist>.5?Math.atan2(dx,dy):UI.head.yaw,wantP=Math.atan2(dz,Math.max(1,dist))*.85-.12;
  var hk=.12;var d=wantY-UI.head.yaw;if(d>Math.PI)d-=2*Math.PI;if(d<-Math.PI)d+=2*Math.PI;UI.head.yaw+=d*hk;UI.head.pitch+=(wantP-UI.head.pitch)*hk;
  g.save();g.beginPath();g.rect(0,0,W,SH);g.clip();
  var f=W/(2*Math.tan(32*Math.PI/180));
  var cam=camOf(0,0,1.7,UI.head.yaw,UI.head.pitch,f,W/2,SH*.55);
  scene(g,cam,W,SH,s,{drone:true,labels:true,next:s.next});
  // insets: map (left), drone camera (right)
  var isz=Math.min(W*.3,130);map(g,8,8,isz,s,OBJS);
  if(s.cam){var cw=Math.min(W*.42,190),ch=cw*.62,cx=W-cw-8;g.save();g.beginPath();g.rect(cx,8,cw,ch);g.clip();
    var dc=camOf(s.x,s.y,Math.max(.15,s.z),s.yaw,-(s.id==='orbit'?.38:s.id==='reveal'?.12:.25),cw/(2*Math.tan(40*Math.PI/180)),cx+cw/2,8+ch/2);scene(g,dc,W,8+ch,s,{pilot:true});
    g.strokeStyle='rgba(255,255,255,.35)';g.lineWidth=1;for(var k=1;k<3;k++){g.beginPath();g.moveTo(cx+cw*k/3,8);g.lineTo(cx+cw*k/3,8+ch);g.moveTo(cx,8+ch*k/3);g.lineTo(cx+cw,8+ch*k/3);g.stroke();}
    g.fillStyle='#ef4444';g.beginPath();g.arc(cx+10,18,3.5,0,7);g.fill();g.fillStyle='#fff';g.font='700 9px system-ui';g.textAlign='left';g.fillText('CAM',cx+17,21);g.restore();g.strokeStyle='rgba(255,255,255,.3)';g.strokeRect(cx,8,cw,ch);UI.camBox=[cx,8+ch];}
  else{UI.camBox=[W-60,40];g.fillStyle='rgba(10,15,20,.7)';g.fillRect(W-56,8,48,26);g.fillStyle='#fff';g.font='700 12px system-ui';g.textAlign='center';g.fillText('📷',W-32,26);}
  // HUD
  var hs=Math.hypot(s.vx,s.vy)*MPH,hud=[Math.round(s.z*FT)+' ft up','H '+Math.round(dist*FT)+' ft',Math.round(hs)+' mph',(s.atti?'ATTI':'GPS')+' · '+SPEEDS[s.speed][1].replace(/^\W+ /,'')];
  if(s.wind[0]||s.wind[1])hud.push('💨 '+Math.round(Math.hypot(s.wind[0]+s.gust[0],s.wind[1]+s.gust[1])*MPH)+' mph');
  g.font='800 12px system-ui';g.textAlign='center';var hy=8+Math.min(W*.3,130)+16;
  g.fillStyle='rgba(10,15,20,.65)';var hw=g.measureText(hud.join('  ·  ')).width+16;g.fillRect(W/2-hw/2,SH-60,hw,20);g.fillStyle='#fff';g.fillText(hud.join('  ·  '),W/2,SH-46);
  // instruction + progress
  g.fillStyle='rgba(10,15,20,.78)';g.fillRect(0,SH-36,W,36);g.fillStyle='#fff';g.font='700 13px system-ui';wrap(g,s.msg,W/2,SH-20,W-20);
  if(s.prog!=null){g.fillStyle='rgba(255,255,255,.15)';g.fillRect(0,SH-3,W,3);g.fillStyle=C.ok;g.fillRect(0,SH-3,W*Math.max(0,Math.min(1,s.prog)),3);}
  if(s.toastT>0){g.globalAlpha=Math.min(1,s.toastT*2);g.font='800 14px system-ui';var tw=g.measureText(s.toastM).width+24;g.fillStyle='rgba(15,23,42,.9)';g.fillRect(W/2-tw/2,SH*.42,tw,30);g.fillStyle=C.gold;g.fillText(s.toastM,W/2,SH*.42+20);g.globalAlpha=1;}
  g.restore();
  // sticks
  g.fillStyle='#0a0f14';g.fillRect(0,SH,W,H-SH);
  stick(g,UI.pl,UI.R0,UI.L,'THROTTLE · YAW','up/down · turn');stick(g,UI.pr,UI.R0,UI.R,'PITCH · ROLL','forward/back · sideways');
  if(s.done||s.crashed)endCard(g,W,H,s);}
function wrap(g,txt,x,y,maxW){if(g.measureText(txt).width<=maxW){g.fillText(txt,x,y);return;}g.font='700 11.5px system-ui';g.fillText(txt,x,y,maxW);}
function stick(g,c,R,v,label,sub){g.fillStyle='#121a22';g.beginPath();g.arc(c[0],c[1],R,0,7);g.fill();g.strokeStyle='rgba(255,255,255,.14)';g.lineWidth=1;g.beginPath();g.moveTo(c[0]-R,c[1]);g.lineTo(c[0]+R,c[1]);g.moveTo(c[0],c[1]-R);g.lineTo(c[0],c[1]+R);g.stroke();
  g.strokeStyle='rgba(56,189,248,.35)';g.beginPath();g.arc(c[0],c[1],R,0,7);g.stroke();
  g.fillStyle=C.acc;g.beginPath();g.arc(c[0]+v[0]*R,c[1]-v[1]*R,R*.32,0,7);g.fill();
  g.fillStyle=C.txt;g.font='800 10.5px system-ui';g.textAlign='center';g.fillText(label,c[0],c[1]-R-8);g.fillStyle=C.mut;g.font='600 10px system-ui';g.fillText(sub,c[0],c[1]+R+14);}
function endCard(g,W,H,s){var bw=Math.min(W-30,360),bh=200,x=(W-bw)/2,y=H*.22;g.fillStyle='rgba(10,15,20,.92)';g.strokeStyle='rgba(255,255,255,.15)';g.fillRect(x,y,bw,bh);g.strokeRect(x,y,bw,bh);g.textAlign='center';
  if(s.done){var sc=s.done.score,best=0;try{best=(window.SIMDB().sim[DRILLS[s.id].n]||{}).best||sc;}catch(e){best=sc;}
    g.fillStyle=C.ok;g.font='900 22px system-ui';g.fillText('✅ Drill passed!',W/2,y+40);g.fillStyle='#fff';g.font='900 40px system-ui';g.fillText(sc,W/2,y+92);g.fillStyle=C.mut;g.font='700 12px system-ui';g.fillText('score out of 100 · best '+best+(sc>=80?' · ready to try it for real':sc>=50?' · good: once more for smoother':' · keep practising'),W/2,y+114,bw-20);}
  else{g.fillStyle=C.bad;g.font='900 22px system-ui';g.fillText('💥 Crash',W/2,y+40);g.fillStyle='#fff';g.font='600 13px system-ui';g.fillText(s.crashed,W/2,y+74,bw-20);g.fillStyle=C.mut;g.font='600 12px system-ui';g.fillText('Better here than with the real drone.',W/2,y+98);}
  UI.btn={y:y+bh-62,h:44};g.fillStyle='#38bdf8';g.fillRect(x+12,y+bh-62,bw/2-18,44);g.fillStyle='#18222c';g.fillRect(x+bw/2+6,y+bh-62,bw/2-18,44);
  g.fillStyle='#031422';g.font='800 14px system-ui';g.fillText('↺ Fly again',x+12+(bw/2-18)/2,y+bh-34);g.fillStyle='#fff';g.fillText('Done',x+bw/2+6+(bw/2-18)/2,y+bh-34);}

window.SIM={open:open,close:close,DRILLS:DRILLS,ORDER:ORDER,isOpen:function(){return !!UI;},
  byName:function(n){for(var k in DRILLS)if(DRILLS[k].n===n)return k;return null;},
  test:{start:function(id){var s=fresh(id);OBJS=DRILLS[id].objs();return s;},step:function(s,dt,L,R){physics(s,dt,L,R);if(!s.crashed&&!s.done)DRILLS[s.id].tick(s,dt);return s;}}};
})();
