// Chronicle core: the daily recaps register here (CR.add) and Bible books load on demand (CR.load → cr/bible/bNN.js → CR.bk).
window.CR={d:[],T:{},H:{},wait:{},
 add:function(start,list){for(var i=0;i<list.length;i++)this.d[start+i]=list[i];},
 bk:function(i,chapters,heads){this.T[i]=chapters;this.H[i]=heads||{};var w=this.wait[i];delete this.wait[i];(w||[]).forEach(function(f){f();});},
 load:function(i){var self=this;return new Promise(function(res,rej){if(self.T[i])return res(self.T[i]);
  if(self.wait[i]){self.wait[i].push(function(){res(self.T[i]);});return;}self.wait[i]=[function(){res(self.T[i]);}];
  var s=document.createElement('script');s.src='cr/bible/b'+(i<10?'0':'')+i+'.js';s.onerror=function(){delete self.wait[i];rej(new Error('Could not load '+i));};document.head.appendChild(s);});}
};
