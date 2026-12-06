// Drone Academy animated lessons (Dec 5 2026). In a lesson, "[anim:name:arg] caption" inserts one.
// Each ANIMS[name](el, arg) draws into el with a canvas and stops by itself when el leaves the page.
(function(A){
var DPR=Math.min(2,window.devicePixelRatio||1);
var C={bg:'#0e1620',grid:'rgba(255,255,255,.05)',txt:'#e2e8f0',mut:'#93a3b5',acc:'#38bdf8',gold:'#facc15',ok:'#22c55e',bad:'#f87171',cw:'#22c55e',ccw:'#f97316',body:'#cbd5e1'};
function mk(el,h,extraHtml){el.innerHTML='<canvas style="width:100%;display:block;border-radius:12px;touch-action:none"></canvas>'+(extraHtml||'');var cv=el.querySelector('canvas');
  function size(){var w=el.clientWidth||320;cv.width=Math.round(w*DPR);cv.height=Math.round(h(w)*DPR);cv.style.height=h(w)+'px';}size();
  var g=cv.getContext('2d');return {cv:cv,g:g,size:size,W:function(){return cv.width/DPR;},H:function(){return cv.height/DPR;}};}
function loop(el,f){var last=performance.now(),run=true;function fr(t){if(!el.isConnected){run=false;return;}var dt=Math.min(.05,(t-last)/1000);last=t;f(dt,t/1000);if(run)requestAnimationFrame(fr);}requestAnimationFrame(fr);return function(){run=false;};}
function chips(el,list,cur,on){var d=document.createElement('div');d.style.cssText='display:flex;gap:6px;flex-wrap:wrap;margin:8px 0 2px';
  list.forEach(function(x){var b=document.createElement('button');b.type='button';b.textContent=x[1];b.dataset.k=x[0];b.style.cssText='background:#18222c;border:1px solid rgba(255,255,255,.12);color:#e2e8f0;border-radius:99px;padding:6px 11px;font:700 12.5px system-ui;cursor:pointer';
    b.onclick=function(){[].forEach.call(d.children,function(c){c.style.background='#18222c';c.style.borderColor='rgba(255,255,255,.12)';});b.style.background='rgba(56,189,248,.25)';b.style.borderColor='#38bdf8';on(x[0]);};
    if(x[0]===cur){b.style.background='rgba(56,189,248,.25)';b.style.borderColor='#38bdf8';}d.appendChild(b);});el.appendChild(d);return d;}
function cap(el){var p=document.createElement('div');p.style.cssText='font:600 14px system-ui;color:#e2e8f0;margin-top:8px;min-height:40px;line-height:1.4';el.appendChild(p);return p;}
function text(g,s,x,y,col,font,al){g.fillStyle=col||C.txt;g.font=font||'600 12px system-ui';g.textAlign=al||'left';g.fillText(s,x,y);}
function rr(g,x,y,w,h,r){g.beginPath();g.moveTo(x+r,y);g.arcTo(x+w,y,x+w,y+h,r);g.arcTo(x+w,y+h,x,y+h,r);g.arcTo(x,y+h,x,y,r);g.arcTo(x,y,x+w,y,r);g.closePath();}

// A quadcopter seen from above. m = [FL, FR, RL, RR] motor levels 0..1 (shown as colour and spin), h = heading (0 = up).
function quad(g,x,y,h,s,m,spin){g.save();g.translate(x,y);g.rotate(h);var a=16*s,r=9*s;
  g.strokeStyle=C.body;g.lineWidth=3.5*s;g.beginPath();g.moveTo(-a,-a);g.lineTo(a,a);g.moveTo(a,-a);g.lineTo(-a,a);g.stroke();
  var P=[[-a,-a,1],[a,-a,0],[-a,a,0],[a,a,1]];  // FL CW, FR CCW, RL CCW, RR CW
  P.forEach(function(p,i){var lv=m?m[i]:.5;var col=p[2]?C.cw:C.ccw;g.globalAlpha=.25+.75*lv;g.fillStyle=col;g.beginPath();g.arc(p[0],p[1],r*(.75+.45*lv),0,7);g.fill();g.globalAlpha=1;
    if(spin!=null){g.strokeStyle='rgba(255,255,255,.7)';g.lineWidth=1.4;var ang=spin*(p[2]?1:-1)*(4+10*lv);g.beginPath();g.arc(p[0],p[1],r*.8,ang,ang+1.6);g.stroke();}});
  g.fillStyle=C.acc;g.fillRect(-6*s,-6*s,12*s,12*s);g.fillStyle=C.gold;g.beginPath();g.moveTo(0,-14*s);g.lineTo(-5*s,-6*s);g.lineTo(5*s,-6*s);g.fill();g.restore();}
function stick(g,cx,cy,R,v,label,sub){g.fillStyle='#18222c';g.beginPath();g.arc(cx,cy,R,0,7);g.fill();g.strokeStyle='rgba(255,255,255,.12)';g.lineWidth=1;g.beginPath();g.moveTo(cx-R,cy);g.lineTo(cx+R,cy);g.moveTo(cx,cy-R);g.lineTo(cx,cy+R);g.stroke();
  g.fillStyle=C.acc;g.beginPath();g.arc(cx+v[0]*R*.78,cy-v[1]*R*.78,R*.28,0,7);g.fill();text(g,label,cx,cy+R+15,C.txt,'700 12px system-ui','center');if(sub)text(g,sub,cx,cy+R+29,C.mut,'600 10.5px system-ui','center');}
function mix(L,R){var b=.45+.3*L[1],p=.22*R[1],r=.22*R[0],y=.18*L[0];
  // FL, FR, RL, RR ; pitch forward = rear faster ; roll right = left faster ; yaw right (clockwise) = CCW motors (FR, RL) faster
  return [b-p+r-y, b-p-r+y, b+p+r+y, b+p-r-y].map(function(v){return Math.max(.05,Math.min(1,v));});}

// ── 1. Stick trainer: Mode 2 sticks drive a drone seen from above (demo, or drag the sticks yourself) ──
A.sticks=function(el){
  var S=mk(el,function(w){return Math.round(w*1.02);});var P=cap(el);
  var d={x:.5,y:.45,h:0,alt:.3},L=[0,0],R=[0,0],user=false,drag=null,t=0,seg=0,spin=0;
  var DEMO=[[2.2,[0,.8],[0,0],'Throttle up (left stick up): all four motors speed up and the drone climbs.'],[2,[0,-.6],[0,0],'Throttle down: all four slow down and it descends.'],
    [2.6,[.8,0],[0,0],'Yaw right (left stick right): the orange (counter-clockwise) motors speed up, and the leftover torque turns the drone clockwise.'],[2.6,[-.8,0],[0,0],'Yaw left: the green (clockwise) motors speed up, so it turns the other way.'],
    [2.4,[0,0],[0,.8],'Pitch forward (right stick up): the rear motors speed up, the nose dips, and the drone flies the way it is facing.'],[2.4,[0,0],[.8,0],'Roll right (right stick right): the left motors speed up and the drone slides to its own right.'],
    [3.2,[.45,0],[0,.7],'Both sticks: forward plus a little yaw gives a smooth curve (the start of a figure eight).'],[2,[0,0],[0,0],'Sticks centred: in GPS (position) mode the drone holds still on its own.']];
  var btn=document.createElement('div');btn.style.cssText='display:flex;gap:8px;margin-top:6px';btn.innerHTML='<button type="button" class="b1">▶ Demo</button><button type="button" class="b2">🕹️ My turn</button><button type="button" class="b3">↺ Reset</button>';
  [].forEach.call(btn.children,function(b){b.style.cssText='flex:1;background:#18222c;border:1px solid rgba(255,255,255,.12);color:#e2e8f0;border-radius:10px;padding:8px;font:700 13px system-ui;cursor:pointer';});el.appendChild(btn);
  btn.querySelector('.b1').onclick=function(){user=false;t=0;seg=0;};btn.querySelector('.b2').onclick=function(){user=true;L=[0,0];R=[0,0];P.textContent='Drag the sticks. Try turning the drone to face the pilot (bottom), then push the right stick right: from where you stand it goes LEFT. That is nose-in flying.';};
  btn.querySelector('.b3').onclick=function(){d={x:.5,y:.45,h:0,alt:.3};};
  function pads(){var W=S.W(),H=S.H(),R0=Math.min(W*.16,58);return {R0:R0,l:[W*.25,H-R0-34],r:[W*.75,H-R0-34]};}
  function pt(e){var b=S.cv.getBoundingClientRect();return [e.clientX-b.left,e.clientY-b.top];}
  S.cv.addEventListener('pointerdown',function(e){var p=pt(e),q=pads();[['l',q.l],['r',q.r]].forEach(function(k){if(Math.hypot(p[0]-k[1][0],p[1]-k[1][1])<q.R0*1.4){drag={side:k[0],id:e.pointerId};if(!user){L=[0,0];R=[0,0];P.textContent='Your turn: the drone follows your sticks. Tap Demo to watch again.';}user=true;S.cv.setPointerCapture(e.pointerId);}});move(e);});
  function move(e){if(!drag||e.pointerId!==drag.id)return;var p=pt(e),q=pads(),c=drag.side==='l'?q.l:q.r;var v=[(p[0]-c[0])/(q.R0*.78),-(p[1]-c[1])/(q.R0*.78)];var m=Math.hypot(v[0],v[1]);if(m>1){v[0]/=m;v[1]/=m;}if(drag.side==='l')L=v;else R=v;}
  S.cv.addEventListener('pointermove',move);
  S.cv.addEventListener('pointerup',function(){if(drag){if(drag.side==='l')L=[L[0]*0,0];else R=[0,0];}drag=null;});
  loop(el,function(dt){S.size();var g=S.g,W=S.W(),H=S.H();g.setTransform(DPR,0,0,DPR,0,0);
    if(!user){t+=dt;var sg=DEMO[seg];if(t>sg[0]){t=0;seg=(seg+1)%DEMO.length;sg=DEMO[seg];}L=sg[1];R=sg[2];P.textContent=sg[3];}
    var fh=H-pads().R0*2-60;
    d.h+=L[0]*1.8*dt;d.alt=Math.max(.05,Math.min(1,d.alt+L[1]*.35*dt));
    var f=[Math.sin(d.h),-Math.cos(d.h)],r=[Math.cos(d.h),Math.sin(d.h)];var sp=.16;
    d.x+=(f[0]*R[1]+r[0]*R[0])*sp*dt*(fh/W);d.y+=(f[1]*R[1]+r[1]*R[0])*sp*dt;
    if(d.x<.08||d.x>.92||d.y<.08||d.y>.92){d.x=Math.max(.08,Math.min(.92,d.x));d.y=Math.max(.08,Math.min(.92,d.y));}
    spin+=dt;
    g.fillStyle=C.bg;g.fillRect(0,0,W,H);g.fillStyle='#10261a';rr(g,8,8,W-16,fh-8,12);g.fill();
    g.strokeStyle=C.grid;for(var i=1;i<8;i++){g.beginPath();g.moveTo(8+i*(W-16)/8,8);g.lineTo(8+i*(W-16)/8,fh);g.stroke();g.beginPath();g.moveTo(8,8+i*(fh-8)/8);g.lineTo(W-8,8+i*(fh-8)/8);g.stroke();}
    text(g,'🧍 you (the pilot)',W/2,fh-6,C.mut,'600 11px system-ui','center');
    var X=8+d.x*(W-16),Y=8+d.y*(fh-16),s=.8+d.alt*.7;
    g.fillStyle='rgba(0,0,0,.35)';g.beginPath();g.ellipse(X+10*d.alt,Y+22*d.alt,20*s,12*s,0,0,7);g.fill();
    quad(g,X,Y,d.h,s,mix(L,R),spin);
    g.fillStyle='#18222c';g.fillRect(W-24,16,8,fh-30);g.fillStyle=C.acc;var ah=(fh-30)*d.alt;g.fillRect(W-24,16+(fh-30)-ah,8,ah);text(g,'height',W-20,fh+0,C.mut,'600 10px system-ui','center');
    var q=pads();stick(g,q.l[0],q.l[1],q.R0,L,'Left stick','climb · turn');stick(g,q.r[0],q.r[1],q.R0,R,'Right stick','fly · slide');
    text(g,'🟢 clockwise  🟠 counter-clockwise · bigger = faster',12,fh+18,C.mut,'600 10.5px system-ui');});
};

// ── 2. Manoeuvres: figure eight, orbit, reveal, nose-in (path, heading and the stick inputs it takes) ──
A.moves=function(el,arg){
  var S=mk(el,function(w){return Math.round(w*.95);});var mode=arg||'fig8',t=0,spin=0,trail=[];
  var INFO={fig8:'Figure eight: the right stick holds steady forward speed while yaw (left stick sideways) keeps the nose along the curve. Watch the left stick swap sides at the crossover.',
    orbit:'Orbit: the right stick slides the drone sideways (roll) around the subject, a little forward pitch holds the radius, and steady yaw keeps the camera locked on it.',
    reveal:'Reveal: start close, then pull back (right stick down) and climb (left stick up) at the same time, camera on the subject. Slow and steady is the whole trick.',
    nosein:'Nose-in: the drone faces you. To move it to YOUR right, push the right stick LEFT (its left). Think "I am the drone".'};
  chips(el,[['fig8','Figure eight'],['orbit','Orbit'],['reveal','Reveal'],['nosein','Nose-in']],mode,function(k){mode=k;t=0;trail=[];P.textContent=INFO[k];});
  var P=cap(el);P.textContent=INFO[mode];
  function pos(m,u,W,fh){var cx=W/2,cy=fh*.48,A=Math.min(W,fh)*.36,th=u*Math.PI*2;
    if(m==='fig8')return {x:cx+A*Math.sin(th),y:cy+A*.55*Math.sin(2*th),alt:.5};
    if(m==='orbit'){var R0=A*.7;return {x:cx+R0*Math.cos(th),y:cy+R0*Math.sin(th),alt:.5,face:[cx,cy]};}
    if(m==='reveal'){var k=(u<.75?u/.75:1);var e=k<.5?2*k*k:1-Math.pow(-2*k+2,2)/2;return {x:cx,y:cy-A*.15-e*(A*.9)+A*.6,alt:.15+.8*e,face:[cx,cy+A*.55]};}
    var sx=Math.sin(th);return {x:cx+A*.8*sx,y:cy,alt:.5,fixed:Math.PI};}
  loop(el,function(dt){S.size();var g=S.g,W=S.W(),H=S.H(),fh=H-118;g.setTransform(DPR,0,0,DPR,0,0);t+=dt/9;spin+=dt;var u=t%1,e=.004;
    var p=pos(mode,u,W,fh),q=pos(mode,(u+e)%1,W,fh);var vx=(q.x-p.x)/e/9,vy=(q.y-p.y)/e/9,va=(q.alt-p.alt)/e/9;
    var h;if(p.face)h=Math.atan2(p.face[0]-p.x,-(p.face[1]-p.y));else if(p.fixed!=null)h=p.fixed;else h=Math.atan2(vx,-vy);
    var hq;if(q.face)hq=Math.atan2(q.face[0]-q.x,-(q.face[1]-q.y));else if(q.fixed!=null)hq=q.fixed;else{var q2=pos(mode,(u+2*e)%1,W,fh);hq=Math.atan2(q2.x-q.x,-(q2.y-q.y));}
    var dh=hq-h;while(dh>Math.PI)dh-=2*Math.PI;while(dh<-Math.PI)dh+=2*Math.PI;var yaw=dh/e/9;
    var f=[Math.sin(h),-Math.cos(h)],r=[Math.cos(h),Math.sin(h)],vm=Math.min(W,fh)*.45;
    var R=[Math.max(-1,Math.min(1,(vx*r[0]+vy*r[1])/vm)),Math.max(-1,Math.min(1,(vx*f[0]+vy*f[1])/vm))],L=[Math.max(-1,Math.min(1,yaw/2.2)),Math.max(-1,Math.min(1,va*3))];
    if(mode==='reveal'&&u>.75){R=[0,0];L=[0,0];}
    trail.push([p.x,p.y]);if(trail.length>160)trail.shift();
    g.fillStyle=C.bg;g.fillRect(0,0,W,H);g.fillStyle='#10261a';rr(g,8,8,W-16,fh,12);g.fill();
    g.strokeStyle='rgba(56,189,248,.35)';g.lineWidth=2;g.beginPath();trail.forEach(function(a,i){if(i)g.lineTo(a[0],a[1]);else g.moveTo(a[0],a[1]);});g.stroke();
    if(mode==='orbit'||mode==='reveal'){var sxy=mode==='orbit'?[W/2,fh*.48]:[W/2,fh*.48+Math.min(W,fh)*.36*.55];g.fillStyle=C.bad;g.beginPath();g.arc(sxy[0],sxy[1],7,0,7);g.fill();text(g,'subject',sxy[0]+10,sxy[1]+4,C.mut,'600 11px system-ui');
      g.strokeStyle='rgba(250,204,21,.5)';g.setLineDash([4,4]);g.beginPath();g.moveTo(p.x,p.y);g.lineTo(sxy[0],sxy[1]);g.stroke();g.setLineDash([]);}
    if(mode==='nosein')text(g,'🧍 you',W/2,fh-2,C.mut,'600 11px system-ui','center');
    quad(g,p.x,p.y,h,.75+p.alt*.5,mix(L,R),spin);
    var R0=34;stick(g,W*.27,fh+46,R0,L,'Left','turn / climb');stick(g,W*.73,fh+46,R0,R,'Right','fly / slide');});
};

// ── 3. Chart walkthrough: solving sectional-chart questions one step at a time ──
A.chartwalk=function(el){
  var S=mk(el,function(w){return Math.round(w*.92);});var steps=[],i=0,pulse=0;
  var nav=document.createElement('div');nav.style.cssText='display:flex;gap:8px;align-items:center;margin-top:6px';nav.innerHTML='<button type="button" class="p">‹ Back</button><span class="n" style="flex:1;text-align:center;color:#93a3b5;font:700 12px system-ui"></span><button type="button" class="x">Next ›</button>';
  [].forEach.call(nav.querySelectorAll('button'),function(b){b.style.cssText='background:#18222c;border:1px solid rgba(255,255,255,.12);color:#e2e8f0;border-radius:10px;padding:8px 14px;font:700 13px system-ui;cursor:pointer';});
  el.appendChild(nav);var P=cap(el);
  function U(W){return W/100;}
  // the chart (positions in % of width)
  var AP=[46,42],D=16,OB=[80,20],X=[52,49],Y=[20,58],Z=[88,76];
  steps=[
   ['The question: "What airspace is at point X at 300 ft AGL, and do you need authorization?" Step 1: find point X. It sits near the blue airport symbol.',['X']],
   ['Step 2: list every line around X. A dashed blue circle surrounds the airport: that is Class D. X is inside it.',['X','D']],
   ['Step 3: read the ceiling. The box [32] means Class D goes from the surface up to 3,200 ft MSL. The airport is at 1,240 ft MSL, so that is about 2,000 ft above the ground.',['D','box']],
   ['Answer: X is in Class D from the surface. A Part 107 flight there needs ATC authorization (LAANC in an app).',['X','D']],
   ['Next question: point Y, west of the airport. It is outside the dashed blue line, but inside the fuzzy magenta band (vignette).',['Y','vig']],
   ['Y is inside the magenta vignette (the shading fades inward from its sharp outer edge), so Class E starts at 700 ft AGL here. From the surface up to 700 ft AGL is Class G.',['Y','vig']],
   ['Answer: a 300-ft flight at Y is in Class G. No authorization needed (but stay clear of the airport\'s traffic).',['Y']],
   ['Obstacle question: the tower north-east of the airport shows 1629 and (389). Bold 1629 = its top in feet MSL. (389) in brackets = its height above the ground.',['ob']],
   ['So the ground there is 1,629 − 389 = 1,240 ft MSL. Within 400 ft of the tower you could fly up to 389 + 400 = 789 ft AGL.',['ob']],
   ['Point Z sits under the solid blue Class B line marked 80/40: Class B from 4,000 to 8,000 ft MSL. The ground is about 1,250 ft MSL, so the floor is ~2,750 ft above you.',['Z','B']],
   ['Answer: at 300 ft AGL you are far below that Class B shelf. Outside any vignette here, the airspace near the ground is Class G.',['Z','B']],
   ['Airport data block: CT-118.3★ = tower frequency, ★ = part-time tower. 1240 = elevation (ft MSL), L = lighting, 62 = longest runway 6,200 ft, 122.95 = UNICOM, Ⓒ marks the CTAF.',['blk']]];
  var prv=nav.querySelector('.p'),nxt=nav.querySelector('.x'),num=nav.querySelector('.n');
  function upd(){P.textContent=steps[i][0];num.textContent='Step '+(i+1)+' of '+steps.length;prv.disabled=i===0;nxt.textContent=i===steps.length-1?'↺ Start again':'Next ›';}
  prv.onclick=function(){if(i>0){i--;upd();}};nxt.onclick=function(){i=i===steps.length-1?0:i+1;upd();};upd();
  loop(el,function(dt){S.size();pulse+=dt;var g=S.g,W=S.W(),H=S.H(),u=U(W);g.setTransform(DPR,0,0,DPR,0,0);var hi=steps[i][1];function on(k){return hi.indexOf(k)>=0;}
    var glow=.5+.5*Math.sin(pulse*5);
    g.fillStyle='#f4efe1';rr(g,0,0,W,H,12);g.fill();
    // terrain tint and a river and road
    g.fillStyle='rgba(120,160,90,.18)';g.fillRect(0,H*.55,W,H*.45);g.strokeStyle='#4a90d9';g.lineWidth=2;g.beginPath();g.moveTo(0,H*.2);g.bezierCurveTo(W*.3,H*.35,W*.4,H*.1,W,H*.3);g.stroke();
    g.strokeStyle='#333';g.lineWidth=1;g.beginPath();g.moveTo(0,H*.8);g.lineTo(W,H*.62);g.stroke();
    // Class B shelf arc (solid blue) on the right
    g.strokeStyle='#1d4ed8';g.lineWidth=on('B')?3+2*glow:3;g.beginPath();g.arc(W*1.35,H*1.05,W*.62,Math.PI*1.05,Math.PI*1.55);g.stroke();
    text(g,'80',W*.78,H*.64,'#1d4ed8','800 15px system-ui','center');g.fillStyle='#1d4ed8';g.fillRect(W*.765,H*.65,W*.03,1.5);text(g,'40',W*.78,H*.69,'#1d4ed8','800 15px system-ui','center');
    // magenta vignette (Class E 700) around airport
    // magenta vignette: sharp outer edge, shading fading INWARD (the side where Class E starts at 700 ft AGL)
    var vr=D*u*2.3;var gr=g.createRadialGradient(AP[0]*u,AP[1]*u,vr*.78,AP[0]*u,AP[1]*u,vr);gr.addColorStop(0,'rgba(162,28,175,0)');gr.addColorStop(1,on('vig')?'rgba(162,28,175,'+(.4+.3*glow)+')':'rgba(162,28,175,.38)');
    g.fillStyle=gr;g.beginPath();g.arc(AP[0]*u,AP[1]*u,vr,0,7);g.fill();g.strokeStyle='rgba(162,28,175,.85)';g.lineWidth=1.2;g.beginPath();g.arc(AP[0]*u,AP[1]*u,vr,0,7);g.stroke();
    // Class D dashed blue
    g.strokeStyle='#1d4ed8';g.lineWidth=on('D')?2.5+2*glow:2.5;g.setLineDash([8,6]);g.beginPath();g.arc(AP[0]*u,AP[1]*u,D*u,0,7);g.stroke();g.setLineDash([]);
    // ceiling box
    var bx=(AP[0]+D*.62)*u,by=(AP[1]-D*.62)*u;g.fillStyle=on('box')?'rgba(250,204,21,'+(.3+.4*glow)+')':'rgba(255,255,255,.7)';g.fillRect(bx-17,by-12,34,20);g.strokeStyle='#1d4ed8';g.lineWidth=1.5;g.strokeRect(bx-17,by-12,34,20);text(g,'32',bx,by+3,'#1d4ed8','800 13px system-ui','center');
    // airport symbol (towered = blue)
    g.strokeStyle='#1d4ed8';g.lineWidth=2.5;g.beginPath();g.arc(AP[0]*u,AP[1]*u,u*3.2,0,7);g.stroke();g.beginPath();g.moveTo(AP[0]*u-u*2.4,AP[1]*u+u*1.6);g.lineTo(AP[0]*u+u*2.4,AP[1]*u-u*1.6);g.stroke();
    // data block
    var dbx=(AP[0]-10)*u,dby=(AP[1]+D+6)*u;if(on('blk')){g.fillStyle='rgba(250,204,21,'+(.25+.35*glow)+')';g.fillRect(dbx-4,dby-14,u*44,46);}
    text(g,'RIVERSIDE (RVS)',dbx,dby,'#1d4ed8','800 11.5px system-ui');text(g,'CT-118.3 ★ Ⓒ',dbx,dby+14,'#1d4ed8','700 11px system-ui');text(g,'1240 L 62 122.95',dbx,dby+28,'#1d4ed8','700 11px system-ui');
    // obstacle
    var ox=OB[0]*u,oy=OB[1]*u;g.strokeStyle='#111';g.lineWidth=2;g.beginPath();g.moveTo(ox-6,oy+8);g.lineTo(ox,oy-8);g.lineTo(ox+6,oy+8);g.stroke();g.fillStyle='#111';g.beginPath();g.arc(ox,oy+8,1.8,0,7);g.fill();
    if(on('ob')){g.strokeStyle='rgba(250,204,21,'+(.5+.5*glow)+')';g.lineWidth=3;g.beginPath();g.arc(ox+18,oy,26,0,7);g.stroke();}
    text(g,'1629',ox+10,oy-2,'#111','800 12px system-ui');text(g,'(389)',ox+10,oy+12,'#111','600 11px system-ui');
    // points
    [['X',X],['Y',Y],['Z',Z]].forEach(function(pq){var px=pq[1][0]*u,py=pq[1][1]*u;var a=on(pq[0]);g.fillStyle=a?'#dc2626':'#555';g.beginPath();g.arc(px,py,a?6+2*glow:5,0,7);g.fill();text(g,pq[0],px+9,py-6,a?'#dc2626':'#444','900 14px system-ui');});
    text(g,'Practice chart (simplified, not for navigation)',8,H-8,'#666','600 10px system-ui');});
};

// ── 4. Airspace fly-through: a drone at 300 ft AGL crossing different airspace ──
A.airspace=function(el){
  var S=mk(el,function(w){return Math.round(w*.62);});var P=cap(el),t=0;
  var Z=[[0,.18,'Class G (E starts 1,200 ft AGL)','No',C.ok],[.18,.33,'Class G (E starts 700 ft AGL)','No',C.ok],[.33,.5,'Class D, from the surface','Yes: LAANC / ATC',C.bad],
    [.5,.62,'Class G, outside the Class D','No',C.ok],[.62,.82,'Under the Class B shelf (floor far above)','No, you are below it',C.ok],[.82,1,'Class B, down to the surface','Yes: LAANC / ATC',C.bad]];
  loop(el,function(dt){S.size();var g=S.g,W=S.W(),H=S.H();g.setTransform(DPR,0,0,DPR,0,0);t=(t+dt/16)%1;
    var gy=H-26,top=46;g.fillStyle=C.bg;g.fillRect(0,0,W,H);
    function X(f){return 10+f*(W-20);}
    // E floors
    g.strokeStyle='rgba(34,211,238,.6)';g.setLineDash([3,4]);g.beginPath();g.moveTo(X(0),gy-110);g.lineTo(X(.18),gy-110);g.lineTo(X(.18),gy-64);g.lineTo(X(.62),gy-64);g.stroke();g.setLineDash([]);
    text(g,'E 1,200',X(.01),gy-114,'#67e8f9','600 10px system-ui');text(g,'E 700',X(.19),gy-68,'#67e8f9','600 10px system-ui');
    // D
    g.strokeStyle='#3b82f6';g.setLineDash([6,4]);g.lineWidth=2;g.strokeRect(X(.33),gy-120,X(.5)-X(.33),120);g.setLineDash([]);text(g,'Class D',X(.355),gy-104,'#93c5fd','800 11px system-ui');
    // B shelf + core
    g.strokeStyle='#3b82f6';g.lineWidth=2;g.beginPath();g.moveTo(X(.62),top+10);g.lineTo(X(.62),gy-150);g.lineTo(X(.82),gy-150);g.lineTo(X(.82),gy);g.moveTo(X(.82),gy);g.lineTo(X(1),gy);g.stroke();
    g.beginPath();g.moveTo(X(.62),top+10);g.lineTo(X(1),top+10);g.stroke();text(g,'Class B',X(.84),top+30,'#93c5fd','800 11px system-ui');text(g,'shelf floor',X(.64),gy-154,'#93c5fd','600 10px system-ui');
    // ground and 400 ft
    g.fillStyle='#14532d';g.fillRect(0,gy,W,H-gy);g.strokeStyle='rgba(250,204,21,.6)';g.beginPath();g.moveTo(X(0),gy-40);g.lineTo(X(1),gy-40);g.stroke();text(g,'400 ft AGL',X(.005),gy-43,'#fde68a','600 10px system-ui');
    // drone
    var dx=X(t),dy=gy-30;g.fillStyle=C.acc;g.fillRect(dx-8,dy-3,16,6);g.fillStyle=C.body;g.fillRect(dx-12,dy-6,7,2);g.fillRect(dx+5,dy-6,7,2);
    var z=Z.filter(function(q){return t>=q[0]&&t<q[1];})[0]||Z[0];
    g.fillStyle='rgba(0,0,0,.55)';rr(g,8,6,W-16,30,8);g.fill();text(g,z[2],14,18,C.txt,'700 11.5px system-ui');text(g,'Authorization: '+z[3],14,31,z[4],'800 11px system-ui');
    P.textContent='The drone flies at 300 ft AGL from left to right. Watch the airspace change under it: only the Class D and the Class B surface area need authorization at that height.';});
};

// ── 5. Traffic pattern: an airplane flying a left-hand pattern for runway 36 ──
A.pattern=function(el){
  var S=mk(el,function(w){return Math.round(w*.75);});var P=cap(el),t=0;
  var LEGS=[['Departure / upwind','Climbing out straight ahead after takeoff.'],['Crosswind','First 90° LEFT turn, at right angles to the runway.'],['Downwind','Flying parallel to the runway in the opposite direction, about 1,000 ft above the ground.'],['Base','Another left turn toward the end of the runway, descending.'],['Final','Lined up with the runway, low and slow: the most important place for a drone to stay clear of.']];
  loop(el,function(dt){S.size();var g=S.g,W=S.W(),H=S.H();g.setTransform(DPR,0,0,DPR,0,0);t=(t+dt/14)%1;
    g.fillStyle='#10261a';rr(g,0,0,W,H,12);g.fill();
    var rx=W*.62,ry1=H*.22,ry2=H*.78,lx=W*.24;
    g.fillStyle='#475569';g.fillRect(rx-9,ry1,18,ry2-ry1);text(g,'36',rx,ry2-6,'#fff','800 11px system-ui','center');text(g,'18',rx,ry1+14,'#fff','800 11px system-ui','center');
    var pts=[[rx,ry2-20],[rx,ry1-30],[lx,ry1-30],[lx,ry2+22],[rx,ry2+22],[rx,ry2-20]];
    g.strokeStyle='rgba(250,204,21,.45)';g.lineWidth=2;g.beginPath();pts.forEach(function(p,i){if(i)g.lineTo(p[0],p[1]);else g.moveTo(p[0],p[1]);});g.stroke();
    var segL=[],tot=0;for(var i=0;i<5;i++){var l=Math.hypot(pts[i+1][0]-pts[i][0],pts[i+1][1]-pts[i][1]);segL.push(l);tot+=l;}
    var d=t*tot,k=0;while(k<4&&d>segL[k]){d-=segL[k];k++;}var a=pts[k],b=pts[k+1],f=d/segL[k],x=a[0]+(b[0]-a[0])*f,y=a[1]+(b[1]-a[1])*f,h=Math.atan2(b[0]-a[0],-(b[1]-a[1]));
    var leg=[0,1,2,3,4][k];
    g.save();g.translate(x,y);g.rotate(h);g.fillStyle='#fff';g.beginPath();g.moveTo(0,-10);g.lineTo(3,4);g.lineTo(-3,4);g.fill();g.fillRect(-10,-2,20,3);g.fillRect(-4,6,8,2);g.restore();
    // safe drone spot
    g.fillStyle='rgba(34,197,94,.18)';g.beginPath();g.arc(W*.86,H*.42,22,0,7);g.fill();text(g,'drone:',W*.86,H*.42+36,C.ok,'700 10.5px system-ui','center');text(g,'well clear',W*.86,H*.42+49,C.ok,'700 10.5px system-ui','center');
    g.fillStyle='rgba(248,113,113,.15)';g.fillRect(rx-24,ry2,48,H-ry2);text(g,'final approach',rx,H-6,C.bad,'700 10px system-ui','center');
    text(g,LEGS[leg][0],12,20,C.gold,'800 14px system-ui');P.textContent=LEGS[leg][0]+': '+LEGS[leg][1];});
};

// ── 6. Camera: smooth vs jerky moves, and lead room ──
A.camera=function(el,arg){
  var S=mk(el,function(w){return Math.round((w-30)/2*.62+34);});var mode=arg||'smooth',t=0;
  var INFO={smooth:'Same runner, two pilots. Left: start-stop stick movements and yaw corrections. Right: one slow, steady move. The right one looks professional; the left looks like a mistake.',
    lead:'Lead room: on the left the runner is running out of the frame. On the right they sit on a third with space ahead of them, so the shot feels like it is going somewhere.'};
  chips(el,[['smooth','Smooth vs jerky'],['lead','Lead room']],mode,function(k){mode=k;P.textContent=INFO[k];});var P=cap(el);P.textContent=INFO[mode];
  function frame(g,x,y,w,h,off,yaw,rxF,label,good){g.save();rr(g,x,y,w,h,10);g.clip();var sky=g.createLinearGradient(0,y,0,y+h);sky.addColorStop(0,'#1e3a5f');sky.addColorStop(1,'#f59e0b');g.fillStyle=sky;g.fillRect(x,y,w,h);
    g.translate(x+w/2,y+h/2);g.rotate(yaw);g.translate(-(x+w/2),-(y+h/2));
    for(var i=-2;i<12;i++){var tx=x+((i*w*.22-off*.5)%(w*2.6)+w*2.6)%(w*2.6)-w*.6;g.fillStyle='#14532d';g.beginPath();g.moveTo(tx,y+h*.62);g.lineTo(tx+14,y+h*.32);g.lineTo(tx+28,y+h*.62);g.fill();}
    g.fillStyle='#166534';g.fillRect(x-w,y+h*.6,w*3,h);g.fillStyle='#d6d3d1';g.fillRect(x-w,y+h*.72,w*3,h*.08);
    for(var j=-2;j<14;j++){var fx=x+((j*w*.3-off*1.6)%(w*4.2)+w*4.2)%(w*4.2)-w*.8;g.fillStyle='#0b3d1e';g.fillRect(fx,y+h*.55,7,h*.5);}
    var rx=x+w*rxF,ry=y+h*.72;g.fillStyle='#ef4444';g.beginPath();g.arc(rx,ry-14,5,0,7);g.fill();g.fillRect(rx-3,ry-9,6,10);g.restore();
    g.strokeStyle='rgba(255,255,255,.18)';g.lineWidth=1;for(var k=1;k<3;k++){g.beginPath();g.moveTo(x+k*w/3,y);g.lineTo(x+k*w/3,y+h);g.stroke();g.beginPath();g.moveTo(x,y+k*h/3);g.lineTo(x+w,y+k*h/3);g.stroke();}
    text(g,(good?'✅ ':'❌ ')+label,x+8,y+h+16,good?C.ok:C.bad,'800 12px system-ui');}
  loop(el,function(dt){S.size();var g=S.g,W=S.W(),H=S.H();g.setTransform(DPR,0,0,DPR,0,0);t+=dt;g.fillStyle=C.bg;g.fillRect(0,0,W,H);
    var fw=(W-30)/2,fh=fw*.62,y=12;
    if(mode==='smooth'){var jerk=t*60+Math.sin(t*2.3)*30+(Math.sin(t*5.1)>.6?20:0);var jy=Math.sin(t*3.7)*.06+(Math.sin(t*1.3)>.8?.05:0);
      frame(g,10,y,fw,fh,jerk,jy,.5+Math.sin(t*2.9)*.12,'Jerky',false);frame(g,20+fw,y,fw,fh,t*60,0,.42,'Smooth',true);}
    else{frame(g,10,y,fw,fh,t*60,0,.82,'No lead room',false);frame(g,20+fw,y,fw,fh,t*60,0,.34,'On a third, space ahead',true);}});
};
})(window.ANIMS=window.ANIMS||{});
