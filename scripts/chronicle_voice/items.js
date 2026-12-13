// Chronicle voice (Dec 12 2026): builds each day's spoken lines exactly like the app's CRA.build (android-app/chronicle/www/cr/app.js).
// Usage: node items.js > items.json   → {"1":{"day":[[id,text],…],"recap":[[id,text],…]},…}
// Keep in step with CRA.build: if the app's lines change, the recorded audio no longer matches and the app falls back to the phone voice.
const fs=require('fs'),path=require('path'),vm=require('vm');
const dir=path.join(__dirname,'../../android-app/chronicle/www/cr');
const ctx={window:{},console};ctx.window=ctx;vm.createContext(ctx);
const run=f=>vm.runInContext(fs.readFileSync(path.join(dir,f),'utf8'),ctx,{filename:f});
run('core.js');run('plan.js');for(let m=1;m<=12;m++)run('r'+String(m).padStart(2,'0')+'.js');
fs.readdirSync(path.join(dir,'bible')).filter(f=>/^b\d+\.js$/.test(f)).forEach(f=>run('bible/'+f));
const CR=ctx.CR,B=CR.BOOKS;
function plain(t){return String(t||'').replace(/^\|/,'').replace(/[¶§]/g,' ').replace(/\s*\n\s*/g,' ').replace(/\s+/g,' ').trim();}
function chapterName(b,c){return (B[b]==='Psalms'?'Psalm':B[b])+' '+c;}
function R(n){return CR.d[n]||['Day '+n,'','','',''];}
function segs(n){return CR.PLAN[n-1]||[];}
function build(kind,n){var items=[];
  if(kind==='recap'){var r=R(n);[['r:0','Day '+n+'. '+r[0]+'.'],['r:1',r[1]],['r:2',r[2]],['r:3','Where God shows up. '+r[3]],['r:4','Something to think about. '+r[4]]].forEach(function(x){if(x[1])items.push(x);});return items;}
  var list=segs(n),last='';
  list.forEach(function(s){for(var ch=s[1];ch<=s[3];ch++){var vs=CR.T[s[0]][ch-1],a=ch===s[1]?s[2]:1,z=ch===s[3]?s[4]:vs.length,key=s[0]+':'+ch;
   if(key!==last){var head=chapterName(s[0],ch)+(a>1?', from verse '+a:'')+'.',ps=a===1&&CR.H[s[0]]&&CR.H[s[0]][ch];if(ps)head+=' '+ps;items.push([s[0]+':'+ch+':0',head]);last=key;}
   for(var v=a;v<=Math.min(z,vs.length);v++){var t=plain(vs[v-1]);if(t)items.push([s[0]+':'+ch+':'+v,t]);}}});
  return items;}
const out={};for(let n=1;n<=365;n++)out[n]={day:build('day',n),recap:build('recap',n)};
process.stdout.write(JSON.stringify(out));
