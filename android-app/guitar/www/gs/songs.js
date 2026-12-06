// Six Strings — play-along charts and the songbook. Every song here is public domain (traditional, or written
// before 1929); the arrangements, exercises and riffs are original. Your own songs live in the app's data.
(function(){
// Notes: "E4:1" = note E4 for 1 beat (tab picked automatically in open position), "2.3:1" = string 2, fret 3, 1 beat, "r:1" = rest.
// Chords: "G:4" = G for 4 beats.
var M=[
 // ── first notes ──
 {id:'open6',t:'Open strings, low to high',lvl:1,bpm:60,bpb:4,n:'6.0:2 5.0:2 4.0:2 3.0:2 2.0:2 1.0:2 r:2 1.0:2 2.0:2 3.0:2 4.0:2 5.0:2 6.0:4'},
 {id:'open_e_b',t:'Open e and B',lvl:1,bpm:66,bpb:4,n:'1.0:1 1.0:1 2.0:1 2.0:1 1.0:1 2.0:1 1.0:2 2.0:1 2.0:1 1.0:1 1.0:1 2.0:1 1.0:1 2.0:2'},
 {id:'e_string',t:'High e: E–F–G',lvl:3,bpm:60,bpb:4,n:'1.0:1 1.1:1 1.3:2 1.3:1 1.1:1 1.0:2 1.0:1 1.1:1 1.3:1 1.1:1 1.0:4'},
 {id:'b_string',t:'B string: B–C–D',lvl:3,bpm:60,bpb:4,n:'2.0:1 2.1:1 2.3:2 2.3:1 2.1:1 2.0:2 2.0:1 2.1:1 2.3:1 2.1:1 2.0:4'},
 {id:'cscale',t:'C major scale (first position)',lvl:3,bpm:60,bpb:4,n:'5.3:1 4.0:1 4.2:1 4.3:1 3.0:1 3.2:1 2.0:1 2.1:1 2.1:1 2.0:1 3.2:1 3.0:1 4.3:1 4.2:1 4.0:1 5.3:1'},
 {id:'spider',t:'Spider walk 1-2-3-4 (finger warm-up)',lvl:3,bpm:60,bpb:4,n:'6.1:1 6.2:1 6.3:1 6.4:1 5.1:1 5.2:1 5.3:1 5.4:1 4.1:1 4.2:1 4.3:1 4.4:1 3.1:1 3.2:1 3.3:1 3.4:1 2.1:1 2.2:1 2.3:1 2.4:1 1.1:1 1.2:1 1.3:1 1.4:1'},
 // ── melodies (public domain) ──
 {id:'mary',t:'Mary Had a Little Lamb',lvl:3,bpm:84,bpb:4,n:'E4:1 D4:1 C4:1 D4:1 E4:1 E4:1 E4:2 D4:1 D4:1 D4:2 E4:1 G4:1 G4:2 E4:1 D4:1 C4:1 D4:1 E4:1 E4:1 E4:1 E4:1 D4:1 D4:1 E4:1 D4:1 C4:4'},
 {id:'ode',t:'Ode to Joy (Beethoven)',lvl:3,bpm:84,bpb:4,n:'E4:1 E4:1 F4:1 G4:1 G4:1 F4:1 E4:1 D4:1 C4:1 C4:1 D4:1 E4:1 E4:1.5 D4:0.5 D4:2 E4:1 E4:1 F4:1 G4:1 G4:1 F4:1 E4:1 D4:1 C4:1 C4:1 D4:1 E4:1 D4:1.5 C4:0.5 C4:2'},
 {id:'twinkle',t:'Twinkle, Twinkle, Little Star',lvl:3,bpm:84,bpb:4,n:'C4:1 C4:1 G4:1 G4:1 A4:1 A4:1 G4:2 F4:1 F4:1 E4:1 E4:1 D4:1 D4:1 C4:2 G4:1 G4:1 F4:1 F4:1 E4:1 E4:1 D4:2 G4:1 G4:1 F4:1 F4:1 E4:1 E4:1 D4:2 C4:1 C4:1 G4:1 G4:1 A4:1 A4:1 G4:2 F4:1 F4:1 E4:1 E4:1 D4:1 D4:1 C4:2'},
 {id:'jingle',t:'Jingle Bells (chorus)',lvl:3,bpm:100,bpb:4,n:'E4:1 E4:1 E4:2 E4:1 E4:1 E4:2 E4:1 G4:1 C4:1.5 D4:0.5 E4:4 F4:1 F4:1 F4:1.5 F4:0.5 F4:1 E4:1 E4:1 E4:0.5 E4:0.5 E4:1 D4:1 D4:1 E4:1 D4:2 G4:2 E4:1 E4:1 E4:2 E4:1 E4:1 E4:2 E4:1 G4:1 C4:1.5 D4:0.5 E4:4 F4:1 F4:1 F4:1.5 F4:0.5 F4:1 E4:1 E4:1 E4:0.5 E4:0.5 G4:1 G4:1 F4:1 D4:1 C4:4'},
 {id:'saints',t:'When the Saints Go Marching In',lvl:3,bpm:100,bpb:4,n:'C4:1 E4:1 F4:1 G4:5 C4:1 E4:1 F4:1 G4:5 C4:1 E4:1 F4:1 G4:2 E4:2 C4:2 E4:2 D4:4 r:2 E4:1 E4:1 D4:2 C4:3 C4:1 E4:2 G4:2 G4:1 F4:3 E4:1 F4:1 G4:2 E4:2 C4:2 D4:2 C4:4'},
 {id:'joy',t:'Joy to the World (first line)',lvl:3,bpm:80,bpb:4,n:'G4:1 F#4:0.75 E4:0.25 D4:1.5 C4:0.5 B3:1 A3:1 G3:2 r:1 D4:0.5 E4:1.5 E4:0.5 F#4:1.5 F#4:0.5 G4:3'},
 {id:'bday',t:'Happy Birthday',lvl:3,bpm:90,bpb:3,n:'G3:0.75 G3:0.25 A3:1 G3:1 C4:1 B3:2 G3:0.75 G3:0.25 A3:1 G3:1 D4:1 C4:2 G3:0.75 G3:0.25 G4:1 E4:1 C4:1 B3:1 A3:2 F4:0.75 F4:0.25 E4:1 C4:1 D4:1 C4:2'},
 {id:'silent',t:'Silent Night',lvl:3,bpm:84,bpb:3,n:'G3:1.5 A3:0.5 G3:1 E3:3 G3:1.5 A3:0.5 G3:1 E3:3 D4:2 D4:1 B3:3 C4:2 C4:1 G3:3 A3:2 A3:1 C4:1.5 B3:0.5 A3:1 G3:1.5 A3:0.5 G3:1 E3:3'},
 // ── riffs & lead (original) ──
 {id:'lowriff',t:'Low-string groove (original riff)',lvl:4,bpm:80,bpb:4,n:'6.0:1 6.0:0.5 6.3:0.5 5.0:1 5.2:1 6.0:1 6.0:0.5 6.3:0.5 5.2:1 5.0:1 6.0:1 6.0:0.5 6.3:0.5 5.0:1 5.2:1 4.0:1 5.2:1 5.0:1 6.3:1'},
 {id:'pent1',t:'A minor pentatonic, box 1',lvl:6,bpm:70,bpb:4,n:'6.5:1 6.8:1 5.5:1 5.7:1 4.5:1 4.7:1 3.5:1 3.7:1 2.5:1 2.8:1 1.5:1 1.8:1 1.8:1 1.5:1 2.8:1 2.5:1 3.7:1 3.5:1 4.7:1 4.5:1 5.7:1 5.5:1 6.8:1 6.5:1'},
 {id:'bluesl',t:'Blues lick in A (original)',lvl:6,bpm:72,bpb:4,n:'2.8:0.5 1.5:0.5 2.8:0.5 2.5:0.5 3.7:1 3.5:1 4.7:0.5 4.5:0.5 5.7:1 5.5:2 r:1 1.5:0.5 1.8:0.5 1.5:0.5 2.8:0.5 2.5:1 3.7:1 5.7:1 6.5:3'}
];
var P=[
 {id:'em_am',t:'Em ↔ Am',lvl:1,bpm:60,bpb:4,c:'Em:4 Am:4 Em:4 Am:4 Em:4 Am:4 Em:4 Am:4'},
 {id:'campfire',t:'Campfire in E minor (Em–Am–Em–Am)',lvl:1,bpm:70,bpb:4,c:'Em:4 Em:4 Am:4 Am:4 Em:4 Em:4 Am:4 Em:4'},
 {id:'a_d',t:'A ↔ D',lvl:2,bpm:60,bpb:4,c:'A:4 D:4 A:4 D:4 A:4 D:4 A:4 D:4'},
 {id:'a_d_e',t:'A – D – E',lvl:2,bpm:66,bpb:4,c:'A:4 D:4 E:4 A:4 A:4 D:4 E:4 A:4'},
 {id:'g_c_d',t:'G – C – D',lvl:2,bpm:66,bpb:4,c:'G:4 C:4 D:4 G:4 G:4 C:4 D:4 G:4'},
 {id:'c_am_f_g',t:'C – Am – F – G',lvl:4,bpm:72,bpb:4,c:'C:4 Am:4 F:4 G:4 C:4 Am:4 F:4 G:4'},
 {id:'g_em_c_d',t:'G – Em – C – D',lvl:2,bpm:72,bpb:4,c:'G:4 Em:4 C:4 D:4 G:4 Em:4 C:4 D:4'},
 {id:'d_a_bm_g',t:'D – A – Bm – G',lvl:7,bpm:72,bpb:4,c:'D:4 A:4 Bm:4 G:4 D:4 A:4 Bm:4 G:4'},
 {id:'am_f_c_g',t:'Am – F – C – G',lvl:4,bpm:76,bpb:4,c:'Am:4 F:4 C:4 G:4 Am:4 F:4 C:4 G:4'},
 {id:'blues_a',t:'12-bar blues in A',lvl:6,bpm:80,bpb:4,c:'A7:4 A7:4 A7:4 A7:4 D7:4 D7:4 A7:4 A7:4 E7:4 D7:4 A7:4 E7:4'},
 {id:'waltz_g',t:'Waltz in G (3/4)',lvl:4,bpm:90,bpb:3,c:'G:3 G:3 C:3 G:3 G:3 D:3 G:3 G:3'}
];
// Songbook (ChordPro). [G] puts a chord over the next syllable; {c:...} is a section label.
var B=[
 {id:'down_valley',t:'Down in the Valley',by:'Traditional',key:'G',bpm:96,bpb:3,lvl:2,tags:['folk','2 chords'],cp:'{c:Verse 1}\n[G]Down in the valley, the valley so [D]low,\nHang your head over, hear the wind [G]blow.\nHear the wind blow, dear, hear the wind [D]blow;\nHang your head over, hear the wind [G]blow.\n{c:Verse 2}\n[G]Roses love sunshine, violets love [D]dew,\nAngels in heaven know I love [G]you.\nKnow I love you, dear, know I love [D]you,\nAngels in heaven know I love [G]you.'},
 {id:'clementine',t:'Clementine',by:'Traditional (1884)',key:'D',bpm:100,bpb:3,lvl:2,tags:['folk','2 chords'],cp:'{c:Verse}\nIn a [D]cavern, in a canyon, excavating for a [A]mine,\nDwelt a [D]miner, forty-niner, and his [A]daughter Clemen[D]tine.\n{c:Chorus}\nOh my [D]darling, oh my darling, oh my darling Clemen[A]tine,\nYou are [D]lost and gone for[A]ever, dreadful sorry, Clemen[D]tine.'},
 {id:'amazing',t:'Amazing Grace',by:'John Newton (1779)',key:'G',bpm:84,bpb:3,lvl:2,tags:['hymn','worship'],cp:'{c:Verse 1}\nA[G]mazing [G7]grace! How [C]sweet the [G]sound\nThat saved a wretch like [D]me!\nI [G]once was [G7]lost, but [C]now am [G]found;\nWas [Em]blind, but [D]now I [G]see.\n{c:Verse 2}\n’Twas [G]grace that [G7]taught my [C]heart to [G]fear,\nAnd grace my fears re[D]lieved;\nHow [G]precious [G7]did that [C]grace ap[G]pear\nThe [Em]hour I [D]first be[G]lieved!\n{c:Verse 3}\nThrough [G]many [G7]dangers, [C]toils and [G]snares,\nI have already [D]come;\n’Tis [G]grace hath [G7]brought me [C]safe thus [G]far,\nAnd [Em]grace will [D]lead me [G]home.'},
 {id:'jesus_loves',t:'Jesus Loves Me',by:'Anna B. Warner (1860)',key:'C',bpm:96,bpb:4,lvl:2,tags:['hymn','worship'],cp:'{c:Verse}\n[C]Jesus loves me! this I know,\n[F]For the Bible [C]tells me so;\nLittle ones to [F]Him be[C]long;\nThey are weak, but [G]He is [C]strong.\n{c:Chorus}\n[C]Yes, Jesus loves me!\n[F]Yes, Jesus [C]loves me!\n[C]Yes, Jesus loves me!\nThe [G]Bible tells me [C]so.'},
 {id:'saints_s',t:'When the Saints Go Marching In',by:'Traditional',key:'G',bpm:100,bpb:4,lvl:2,tags:['spiritual','folk'],cp:'Oh when the [G]saints go marching in,\nOh when the saints go marching [D]in;\nOh Lord I [G]want to [G7]be in that [C]number,\nWhen the [G]saints go [D]marching [G]in.\n\nOh when the [G]sun refuse to shine,\nOh when the sun refuse to [D]shine;\nOh Lord I [G]want to [G7]be in that [C]number,\nWhen the [G]sun re[D]fuse to [G]shine.'},
 {id:'swing_low',t:'Swing Low, Sweet Chariot',by:'Traditional spiritual',key:'G',bpm:80,bpb:4,lvl:2,tags:['spiritual','worship'],cp:'{c:Chorus}\n[G]Swing low, sweet [C]chari[G]ot,\nComin’ for to carry me [D]home;\n[G]Swing low, sweet [C]chari[G]ot,\nComin’ for to [D]carry me [G]home.\n{c:Verse}\nI [G]looked over Jordan, and [C]what did I [G]see,\nComin’ for to carry me [D]home?\nA [G]band of angels [C]comin’ after [G]me,\nComin’ for to [D]carry me [G]home.'},
 {id:'susanna',t:'Oh! Susanna',by:'Stephen Foster (1848)',key:'G',bpm:110,bpb:4,lvl:2,tags:['folk'],cp:'{c:Verse}\nI [G]come from Alabama with my [D]banjo on my knee,\nI’m [G]goin’ to Louisiana, my [D]true love for to [G]see.\n{c:Chorus}\n[C]Oh! Susanna, oh [G]don’t you cry for [D]me,\nFor I [G]come from Alabama with my [D]banjo on my [G]knee.'},
 {id:'red_river',t:'Red River Valley',by:'Traditional',key:'G',bpm:100,bpb:4,lvl:2,tags:['folk'],cp:'[G]From this valley they say you are [D]going,\nWe will [G]miss your bright eyes and sweet [D]smile,\nFor they [G]say you are taking the [C]sunshine\nThat has [G]brightened our [D]pathway a [G]while.\n{c:Chorus}\nCome and [G]sit by my side if you [D]love me,\nDo not [G]hasten to bid me a[D]dieu,\nBut re[G]member the Red River [C]Valley,\nAnd the [G]one who has [D]loved you so [G]true.'},
 {id:'happy_bday',t:'Happy Birthday',by:'Traditional',key:'G',bpm:100,bpb:3,lvl:2,tags:['everyday'],cp:'Happy [G]birthday to [D]you,\nHappy birthday to [G]you,\nHappy birthday dear [C]name,\nHappy [G]birthday [D]to [G]you.'},
 {id:'silent_s',t:'Silent Night',by:'Mohr & Gruber (1818)',key:'C',bpm:84,bpb:3,lvl:3,tags:['hymn','Christmas'],cp:'[C]Silent night, holy night,\n[G7]All is calm, [C]all is bright\n[F]Round yon virgin [C]mother and child,\n[F]Holy infant so [C]tender and mild,\n[G7]Sleep in heavenly [C]peace,\n[C]Sleep in [G7]heavenly [C]peace.'},
 {id:'nothing_blood',t:'Nothing but the Blood',by:'Robert Lowry (1876)',key:'G',bpm:96,bpb:4,lvl:2,tags:['hymn','worship'],cp:'{c:Verse}\n[G]What can wash away my sin?\n[C]Nothing but the [G]blood of Jesus;\n[G]What can make me whole again?\n[D]Nothing but the blood of [G]Jesus.\n{c:Chorus}\n[G]Oh! precious is the flow\nThat [C]makes me white as [G]snow;\n[G]No other fount I know,\n[D]Nothing but the blood of [G]Jesus.'},
 {id:'what_friend',t:'What a Friend We Have in Jesus',by:'Joseph Scriven (1855)',key:'G',bpm:90,bpb:4,lvl:3,tags:['hymn','worship'],cp:'[G]What a friend we have in [C]Jesus,\n[G]All our sins and griefs to [D]bear!\n[G]What a privilege to [C]carry\n[G]Everything to [D]God in [G]prayer!\n[D]O what peace we often forfeit,\n[G]O what needless pain we bear,\n[G]All because we do not [C]carry\n[G]Everything to [D]God in [G]prayer!'},
 {id:'leaning',t:'Leaning on the Everlasting Arms',by:'Hoffman & Showalter (1887)',key:'D',bpm:100,bpb:4,lvl:3,tags:['hymn','worship'],cp:'{c:Verse}\n[D]What a fellowship, what a joy divine,\n[A]Leaning on the everlasting [D]arms;\n[D]What a blessedness, what a [G]peace is mine,\n[D]Leaning on the [A]everlasting [D]arms.\n{c:Chorus}\n[D]Leaning, leaning,\n[G]Safe and secure from all a[D]larms;\n[D]Leaning, leaning,\n[A]Leaning on the everlasting [D]arms.'},
 {id:'blessed',t:'Blessed Assurance',by:'Fanny Crosby (1873)',key:'D',bpm:90,bpb:3,lvl:3,tags:['hymn','worship'],cp:'{c:Verse}\n[D]Blessed assurance, [G]Jesus is [D]mine!\nO what a foretaste of [A]glory divine!\n[D]Heir of sal[G]vation, [D]purchase of God,\n[G]Born of His [D]Spirit, [A]washed in His [D]blood.\n{c:Chorus}\n[D]This is my story, [G]this is my [D]song,\nPraising my Savior [A]all the day long;\n[D]This is my [G]story, [D]this is my song,\n[G]Praising my [D]Savior [A]all the day [D]long.'},
 {id:'rugged',t:'The Old Rugged Cross',by:'George Bennard (1912)',key:'G',bpm:84,bpb:3,lvl:3,tags:['hymn','worship'],cp:'{c:Verse}\nOn a [G]hill far away stood an [G7]old rugged [C]cross,\nThe emblem of suff’ring and [G]shame;\nAnd I love that old cross where the dearest and best\nFor a world of lost sinners was [D]slain.\n{c:Chorus}\nSo I’ll [G]cherish the old rugged [C]cross,\nTill my [G]trophies at last I lay [D]down;\nI will [G]cling to the old rugged [C]cross,\nAnd ex[G]change it some [D]day for a [G]crown.'},
 {id:'home_range',t:'Home on the Range',by:'Brewster Higley (1872)',key:'G',bpm:100,bpb:3,lvl:3,tags:['folk'],cp:'Oh, give me a [G]home where the [C]buffalo roam,\nWhere the [G]deer and the antelope [D]play,\nWhere [G]seldom is heard a [C]discouraging word,\nAnd the [G]skies are not [D]cloudy all [G]day.\n{c:Chorus}\n[G]Home, home on the [D]range,\nWhere the [G]deer and the antelope [D]play,\nWhere [G]seldom is heard a [C]discouraging word,\nAnd the [G]skies are not [D]cloudy all [G]day.'}
];
function parseNotes(str){var t=0,out=[];str.trim().split(/\s+/).forEach(function(tok){var a=tok.split(':'),d=parseFloat(a[1]||'1'),k=a[0];
  if(k!=='r'){var s,f,m=/^(\d)\.(\d+)$/.exec(k);if(m){s=+m[1];f=+m[2];}else{var mi=GM.nameToMidi(k),pos=auto(mi);s=pos[0];f=pos[1];}
    out.push({b:t,d:d,s:s,f:f,m:GM.midiAt(s,f)});}t+=d;});return {items:out,len:t};}
function auto(mi){var best=null;for(var s=1;s<=6;s++){var f=mi-GM.OPEN[6-s];if(f<0||f>12)continue;if(!best||f<best[1]||(f===best[1]&&s<best[0]))best=[s,f];}return best||[1,0];}
function parseChords(str){var t=0,out=[];str.trim().split(/\s+/).forEach(function(tok){var a=tok.split(':'),d=parseFloat(a[1]||'4');out.push({b:t,d:d,c:a[0]});t+=d;});return {items:out,len:t};}
// Play-along chart from a ChordPro song: each chord change gets one bar ([G:2] = two bars).
function songChart(song){var t=0,out=[],bpb=song.bpb||4,re=/\[([^\]]+)\]/g,m;var lines=song.cp.split('\n');
  lines.forEach(function(line){if(/^\{/.test(line))return;re.lastIndex=0;while((m=re.exec(line))){var a=m[1].split(':'),bars=parseFloat(a[1]||'1');if(!GM.parse(a[0]))continue;
      var last=out[out.length-1];out.push({b:t,d:bars*bpb,c:a[0],ly:lyricAfter(line,m.index+m[0].length)});t+=bars*bpb;}});
  return {items:out,len:t};}
function lyricAfter(line,i){var rest=line.slice(i).replace(/\[[^\]]*\]/g,'');return rest.split(/\s+/).slice(0,3).join(' ');}
function chordsOf(song){var seen=[],re=/\[([^\]:]+)(?::[^\]]*)?\]/g,m;while((m=re.exec(song.cp))){if(GM.parse(m[1])&&seen.indexOf(m[1])<0)seen.push(m[1]);}return seen;}
window.GSONGS={M:M,P:P,B:B,parseNotes:parseNotes,parseChords:parseChords,songChart:songChart,chordsOf:chordsOf,
  chart:function(id){var x=M.filter(function(e){return e.id===id;})[0];if(x)return {kind:'notes',src:x,data:parseNotes(x.n)};
    x=P.filter(function(e){return e.id===id;})[0];if(x)return {kind:'chords',src:x,data:parseChords(x.c)};return null;}};
})();
