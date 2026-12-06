// Six Strings — the course. Original lessons for a complete beginner, in seven levels.
// Body markup: ## heading, - bullet, 1. step, > tip, !! careful, [chords:Em Am] diagrams, [tab:...] tab, [fb:...] fretboard.
// Practice items (do): tune | chord c | change a,b | strum p,bpm | play chart | song id | quiz q | fret | ear | scale key,sc | metro bpm
(function(){
var L=[
{n:1,t:'First Steps',d:'Hold the guitar, tune it, and play your first two chords and first song.',ls:[
 {id:'1-1',t:'Meet your guitar',min:6,b:`## The parts
- **Body**: the big part. On an acoustic the hole lets the sound out; an electric needs an amp (or headphones).
- **Neck** with **frets** (the metal strips). Pressing behind a fret shortens the string and raises the note.
- **Headstock** with **tuning pegs**, one per string.
- **Strings**: six of them. The thickest (lowest sound) is string **6**, the thinnest (highest) is string **1**.
## Acoustic or electric?
Both work the same way: same strings, same chords, same notes. Everything in this course works on either. Acoustic strings are a bit stiffer, so your fingertips get tougher faster; electric strings are easier to press.
## Holding it
1. Sit up straight on a chair without arms. Rest the guitar's waist on your right leg (left leg if you're left-handed).
2. The neck points slightly up, the body against your stomach, the top tilted only a little toward you.
3. Your strumming arm rests over the top edge of the body; your hand falls naturally over the sound hole (or pickups).
4. Fretting hand: thumb behind the neck, roughly behind your middle finger; fingers curved like holding a ball.
> Keep your shoulders loose. If anything hurts, stop and shake it out: tension is the enemy of good playing.
## Pick or fingers?
Either is fine. A **medium pick** (about 0.6–0.7 mm) is the easiest place to start for strumming: hold it between the pad of your thumb and the side of your first finger, with just the tip showing.`,do:[{k:'quiz',q:[['Which string is string 1?',['The thickest','The thinnest','The middle one'],1],['Pressing a string behind a higher fret makes the note…',['Lower','Higher','Louder only'],1],['Do the lessons work on acoustic and electric?',['Only acoustic','Only electric','Both'],2]]}]},
 {id:'1-2',t:'Tuning your guitar',min:8,b:`## The string names
From thickest to thinnest, standard tuning is **E A D G B E**. A way to remember it: **E**ddie **A**te **D**ynamite, **G**ood **B**ye **E**ddie. We write the thin one as a small **e** so they don't get mixed up.
## Use the tuner
1. Open **Tools → Tuner** and allow the microphone (it only listens; nothing is recorded).
2. Pluck one string and let it ring. The tuner shows the note and a needle.
3. Needle left (flat): tighten the peg a little. Needle right (sharp): loosen it. Small turns!
4. When the needle sits in the middle and turns green, move to the next string.
> Always tune **up** to the note: if you go past it, drop below and come back up. The string holds its tuning better.
!! Tune every time you pick up the guitar. New strings stretch and drift for the first week.`,do:[{k:'tune'}]},
 {id:'1-3',t:'Reading chord boxes and tab',min:7,b:`## Chord boxes
A chord box is a picture of the neck standing up, as if the guitar faced you.
- Vertical lines are the strings: thick **E** on the left, thin **e** on the right.
- The thick bar at the top is the **nut**; horizontal lines are frets.
- Dots show where fingers go, with the finger number: **1** index, **2** middle, **3** ring, **4** little finger.
- **o** above a string = play it open. **×** = don't play it.
[chords:Em]
## Tab
Tab shows single notes. Six lines are the six strings, **thin e on top**, thick E at the bottom (like looking down at the guitar on your lap). A number is the fret to press; **0** is the open string.
[tab:e|--0--1--3--|
B|-----------|
G|-----------|
D|-----------|
A|-----------|
E|-----------|]
That's open e, then fret 1, then fret 3 on the thin string.
## Pressing a note cleanly
- Press with the **tip** of the finger, just behind the fret (not on top of it).
- Press only as hard as you need for a clear note: try lighter until it buzzes, then a touch more.`,do:[{k:'play',chart:'open6'},{k:'play',chart:'open_e_b'}]},
 {id:'1-4',t:'Your first chord: E minor',min:8,b:`## E minor (Em)
Two fingers, all six strings ring. This is the friendliest chord on the guitar.
[chords:Em]
1. Put your **middle finger (2)** on the A string, fret 2.
2. Put your **ring finger (3)** on the D string, fret 2.
3. Strum all six strings from the thick one down.
## Check each string
Pick the strings one at a time, slowly. Every one should ring. If one is dead or buzzes, a finger is touching it or not pressing near enough to the fret. Arch your fingers more.
> Lift your fingers off and put them back down ten times. Your hand learns the shape faster than your head does.`,do:[{k:'chord',c:'Em'}]},
 {id:'1-5',t:'Strumming down on the beat',min:8,b:`## Steady down strums
Good rhythm matters more than fancy chords. Start with one **down strum** on every beat.
1. Hold Em. Turn on the metronome at **60 BPM**.
2. Strum down once on every click, counting **1 2 3 4**.
3. Move from the elbow and wrist together, like shaking water off your hand. Brush through the strings, don't dig in.
[strum:D D D D]
> Keep your strumming hand moving even if a strum sounds messy. Stopping breaks the rhythm; a messy strum on time is better than a clean one late.`,do:[{k:'strum',p:'D D D D',bpm:60}]},
 {id:'1-6',t:'A minor and your first chord change',min:10,b:`## A minor (Am)
[chords:Am]
1. Index (1) on the B string, fret 1.
2. Middle (2) on the D string, fret 2.
3. Ring (3) on the G string, fret 2.
4. Strum from the **A string** down; skip the thick E.
## Changing Em ↔ Am
Notice that your **middle finger** moves from the A string to the D string, and your ring finger slides from D to G. Move all your fingers **together** as one shape.
## One-minute changes
This drill is the fastest way to get chord changes smooth. Set a 60-second timer and switch between the two chords as many times as you can, strumming once on each. Count every change. Write down your score and try to beat it next time. Twenty-five or more means the change is getting automatic.`,do:[{k:'chord',c:'Am'},{k:'change',a:'Em',b:'Am'}]},
 {id:'1-7',t:'First play-along: Campfire in E minor',min:10,b:`## Play along
Put your new chords to work. The play-along scrolls the chords toward the line; strum when each one arrives. The app listens and turns the chord green when it hears it.
- Start in **Wait mode**: the music waits for you to play the right chord. When that's easy, switch it off and play in time.
- Turn the speed down if you need to. There's no prize for fast!
> Can't get a chord in time? Keep strumming the open strings until you catch up. Musicians never stop for a wrong note.`,do:[{k:'play',chart:'em_am'},{k:'play',chart:'campfire'}]}
]},
{n:2,t:'Open Chords',d:'The core chords: A, D, E, G, C and D7 — and real songs with them.',ls:[
 {id:'2-1',t:'D major',min:8,b:`## D
[chords:D]
A little triangle on the top three strings. Play only the **top four** strings (start from the D string).
1. Index (1) on G string, fret 2.
2. Ring (3) on B string, fret 3.
3. Middle (2) on high e, fret 2.
> Your ring finger touching the high e is the common problem. Keep the fingertip upright so the e can ring.`,do:[{k:'chord',c:'D'}]},
 {id:'2-2',t:'A major',min:8,b:`## A
[chords:A]
Three fingers squeezed side by side on fret 2 of the D, G and B strings. Strum from the A string down.
- If your fingers don't fit, angle them: index slightly behind the others.
- Many players use 2-1-3 or even one finger flattened across; the order that gives a clean high e is the right one for you.
## A ↔ D
Your index finger moves from D to G string, and the shape changes from a line to a triangle. Do one-minute changes on A–D.`,do:[{k:'chord',c:'A'},{k:'change',a:'A',b:'D'},{k:'play',chart:'a_d'}]},
 {id:'2-3',t:'E major',min:8,b:`## E
[chords:E]
It's Am moved over one string! Same finger shape, everything one string thicker. Strum all six.
## The A–D–E family
A, D and E are the I, IV and V chords in the key of A: the three chords behind thousands of songs. Play-along: A–D–E.`,do:[{k:'chord',c:'E'},{k:'change',a:'D',b:'E'},{k:'play',chart:'a_d_e'}]},
 {id:'2-4',t:'G major',min:9,b:`## G
[chords:G]
1. Middle (2) on low E, fret 3.
2. Index (1) on A, fret 2.
3. Ring (3) on high e, fret 3.
Strum all six strings.
> There's also a four-finger G (ring and little finger on B and e, fret 3). It makes the change to C and Cadd9 easier later. Learn whichever feels better now.`,do:[{k:'chord',c:'G'}]},
 {id:'2-5',t:'C major',min:9,b:`## C
[chords:C]
1. Ring (3) on A string, fret 3.
2. Middle (2) on D string, fret 2.
3. Index (1) on B string, fret 1.
Strum from the A string. The open G and high e must ring: arch the fingers.
## G – C – D
These three are the I, IV and V of G. Together with Em they play most worship songs and folk songs. Practise G–C and C–D changes.`,do:[{k:'chord',c:'C'},{k:'change',a:'G',b:'C'},{k:'change',a:'C',b:'D'},{k:'play',chart:'g_c_d'}]},
 {id:'2-6',t:'A new strumming pattern',min:9,b:`## Down – down-up – up-down-up
Count **1 2 & 3 & 4 &**. Your hand moves down on the numbers and up on the "&"s **all the time**; you just miss the strings on some of them.
[strum:D DU UDU]
1. At 60 BPM, play the pattern on one chord until it flows.
2. Then change chord every bar.
> The secret is the constant pendulum. Your arm never stops: down on beats, up between them.`,do:[{k:'strum',p:'D DU UDU',bpm:60},{k:'play',chart:'g_em_c_d'}]},
 {id:'2-7',t:'Your first songs',min:12,b:`## Song time
You can now play dozens of songs. Try these from the songbook:
- **Down in the Valley** and **Clementine**: only two chords.
- **Amazing Grace** (G, C, D, Em, G7) in 3/4 time: count 1-2-3, strum down on 1, down-up on 2 and 3.
- **Swing Low, Sweet Chariot**, **Oh! Susanna**, **Jesus Loves Me**.
[chords:G7]
G7 is G with the index finger on the high e, fret 1, instead of the ring finger on fret 3. It "pulls" toward C.`,do:[{k:'song',id:'down_valley'},{k:'song',id:'amazing'},{k:'song',id:'swing_low'}]}
]},
{n:3,t:'Melody & Tab',d:'Single notes, reading tab, alternate picking and your first melodies.',ls:[
 {id:'3-1',t:'Notes on the high e and B strings',min:9,b:`## The first five notes
In open position, one finger per fret:
- High **e**: open = **E**, fret 1 = **F** (index), fret 3 = **G** (ring).
- **B** string: open = **B**, fret 1 = **C** (index), fret 3 = **D** (ring).
[fb:1.0.E 1.1.F 1.3.G 2.0.B 2.1.C 2.3.D]
Pick each note with a **down stroke**, slowly, saying its name out loud.`,do:[{k:'play',chart:'e_string'},{k:'play',chart:'b_string'}]},
 {id:'3-2',t:'Alternate picking',min:8,b:`## Down – up – down – up
For single notes, pick down then up, alternating, like a small strum on one string. Keep the movement tiny and from the wrist.
> Rest the side of your picking hand lightly on the bridge for steadiness.
Play the scale exercise with strict down-up picking.`,do:[{k:'play',chart:'cscale'},{k:'play',chart:'spider'}]},
 {id:'3-3',t:'First melodies',min:12,b:`## Melodies you know
All of these use only the notes from lesson 3-1 (plus A on fret 5 for Twinkle). Use **Wait mode** first so the music waits for each correct note, then play in time.
- Mary Had a Little Lamb
- Ode to Joy
- Twinkle, Twinkle
- When the Saints Go Marching In`,do:[{k:'play',chart:'mary'},{k:'play',chart:'ode'},{k:'play',chart:'twinkle'},{k:'play',chart:'saints'}]},
 {id:'3-4',t:'More strings: G and D',min:10,b:`## Lower notes
- **G** string: open = **G**, fret 2 = **A**.
- **D** string: open = **D**, fret 2 = **E**, fret 3 = **F**.
These let you play melodies in a lower range, like **Happy Birthday** and **Silent Night**.`,do:[{k:'play',chart:'bday'},{k:'play',chart:'silent'},{k:'play',chart:'joy'}]},
 {id:'3-5',t:'Rhythm in tab: counting notes',min:8,b:`## How long is a note?
- A **whole** note lasts 4 beats, a **half** note 2, a **quarter** note 1, an **eighth** note half a beat.
- Count eighths as **1 & 2 & 3 & 4 &**.
In the play-along, longer bars mean longer notes. Tap your foot on every beat while you play: it locks your timing in.`,do:[{k:'play',chart:'jingle'},{k:'metro',bpm:70}]}
]},
{n:4,t:'Rhythm & More Chords',d:'F, minor and seventh chords, waltz time, muting, power chords.',ls:[
 {id:'4-1',t:'D minor and E7, A7, D7',min:10,b:`## More colours
[chords:Dm A7 D7 E7]
- **Dm** sounds sad and gentle; it's the minor partner of F.
- **Seventh chords** (A7, D7, E7) sound bluesy and restless; they want to move on. E7 leads home to A, A7 to D, D7 to G.`,do:[{k:'chord',c:'Dm'},{k:'chord',c:'E7'},{k:'change',a:'A7',b:'D7'}]},
 {id:'4-2',t:'Easy F',min:12,b:`## The small F
The full F chord is a barre chord (level 7). Start with this four-string version:
[chords:F]
Your index finger lies flat across the B and high e at fret 1, ring finger on D fret 3, middle on G fret 2. Strum the top four strings.
> Roll the index finger slightly onto its side (the bony edge) — it presses more evenly than the soft middle.
## C – Am – F – G
The most famous progression in pop music. Get it smooth and you can play hundreds of songs.`,do:[{k:'chord',c:'F'},{k:'change',a:'C',b:'F'},{k:'play',chart:'c_am_f_g'},{k:'play',chart:'am_f_c_g'}]},
 {id:'4-3',t:'Waltz time (3/4)',min:8,b:`## One-two-three
Many hymns and folk songs count in threes: **Amazing Grace**, **Down in the Valley**, **Silent Night**, **Blessed Assurance**.
[strum:D DUDU]
Strum down on 1 (a bit stronger), then down-up on 2 and 3.`,do:[{k:'strum',p:'D DUDU',bpm:80,bpb:3},{k:'play',chart:'waltz_g'},{k:'song',id:'silent_s'}]},
 {id:'4-4',t:'Muting and the chuck',min:8,b:`## Percussive strums
Lay your strumming hand's palm on the strings right after a strum to cut the sound: a **chuck**. It gives rhythm a snappy drum-like feel.
[strum:D X DUXU]
Here **X** is a muted strum on beats 2 and 4, where a drummer hits the snare.`,do:[{k:'strum',p:'D X DUXU',bpm:70}]},
 {id:'4-5',t:'Power chords (great on electric)',min:10,b:`## Two fingers, any key
A power chord is just a root and a fifth. Index on the root, ring finger two frets up on the next string.
[chords:E5 A5 G5]
Play only the two or three strings shown. On an electric with a bit of distortion, this is the sound of rock. Move the same shape anywhere on the neck.
## Palm muting
Rest the edge of your picking hand **lightly** on the strings right next to the bridge and pick: a tight, chugging sound.`,do:[{k:'play',chart:'lowriff'}]},
 {id:'4-6',t:'Sus and add9 chords',min:9,b:`## Pretty variations
[chords:Dsus2 Dsus4 Asus2 Asus4 Cadd9]
Sus chords swap the 3rd for a 2nd or 4th: open, unresolved, beautiful. Try strumming D and lifting or adding your little finger: **D – Dsus4 – D – Dsus2**. It's all over worship music.`,do:[{k:'chord',c:'Dsus4'},{k:'chord',c:'Cadd9'}]}
]},
{n:5,t:'Understanding Music',d:'Notes on the neck, keys, the major scale, how chords are built, capo and transposing.',ls:[
 {id:'5-1',t:'The musical alphabet',min:8,b:`## Twelve notes
Music uses **A B C D E F G**, plus the in-between notes (sharps ♯ and flats ♭). Every note is one **fret** apart (a **half step**):
**A – A♯/B♭ – B – C – C♯/D♭ – D – D♯/E♭ – E – F – F♯/G♭ – G – G♯/A♭** – then A again, an **octave** higher.
!! There's no sharp between **B and C** or between **E and F**: those pairs are only one fret apart.
## On the neck
Fret 12 is the same note as the open string, an octave higher (the double dots).`,do:[{k:'quiz',q:[['What note is one fret above E?',['E#','F','F#'],1],['How many different notes are there before they repeat?',['7','8','12'],2],['Fret 12 on the A string is…',['A, an octave higher','B','G#'],0]]},{k:'fret',s:6}]},
 {id:'5-2',t:'Notes on the low E and A strings',min:10,b:`## Your map of the neck
Learning the notes on the two thickest strings unlocks barre chords and power chords anywhere.
[fb:6.0.E 6.1.F 6.3.G 6.5.A 6.7.B 6.8.C 6.10.D 6.12.E 5.0.A 5.2.B 5.3.C 5.5.D 5.7.E 5.8.F 5.10.G 5.12.A]
> Learn the "landmarks" first: on low E — G (3), A (5), C (8); on A — C (3), D (5), E (7).
Play the note game: it names a note, you play it (the app listens) or tap it.`,do:[{k:'fret',s:6},{k:'fret',s:5}]},
 {id:'5-3',t:'The major scale and keys',min:10,b:`## Whole and half steps
The major scale is the "do-re-mi" sound. Its pattern of steps is **W W H W W W H** (W = 2 frets, H = 1 fret).
From C: **C D E F G A B C** — no sharps or flats. From G: **G A B C D E F♯ G** — one sharp.
## What's a key?
A song "in the key of G" uses mostly the notes of the G major scale, and comes home to G.`,do:[{k:'scale',key:'C',sc:'major'},{k:'scale',key:'G',sc:'major'},{k:'ear',m:'interval'}]},
 {id:'5-4',t:'How chords are built',min:10,b:`## Stacking thirds
A basic chord (a **triad**) takes the 1st, 3rd and 5th notes of a scale.
- **C major** = C, E, G. **A minor** = A, C, E.
- **Major** sounds bright: the 3rd is 4 frets above the root. **Minor** sounds sad: the 3rd is 3 frets above.
- Add the 7th note (a ♭7) and you get a **7th** chord: G7 = G B D F.
## Chords in a key
Build a triad on every note of the major scale and you get the family of chords for that key:
**I, ii, iii, IV, V, vi, vii°** → in G: **G, Am, Bm, C, D, Em, F♯°**.`,do:[{k:'ear',m:'quality'},{k:'quiz',q:[['Which notes are in C major?',['C E G','C D E','C F A'],0],['The vi chord in the key of G is…',['C','Em','D'],1],['Minor chords sound…',['Bright','Sad / darker','Unfinished'],1]]}]},
 {id:'5-5',t:'Numbers, capo and transposing',min:10,b:`## Nashville numbers
Musicians often call chords by number: in G, **1 = G, 4 = C, 5 = D, 6m = Em**. A "1-4-5" song works in any key: in D it's D-G-A, in C it's C-F-G.
## The capo
A capo clamps across a fret and raises every string. Play your G shapes with a capo on fret 2 and they sound in **A**. This is how worship guitarists play in any key with easy open chords.
## Transposing in the app
In the songbook, use **Transpose ±** to change a song's key, or **Capo** to keep easy shapes while matching a singer.`,do:[{k:'quiz',q:[['In the key of D, the 4 chord is…',['G','A','E'],0],['Capo on fret 2 with G shapes sounds in…',['G','A','F'],1],['1-4-5 in C is…',['C F G','C G Am','C D E'],0]]}]}
]},
{n:6,t:'Lead Guitar Basics',d:'The minor pentatonic, bends, slides, hammer-ons and your first blues.',ls:[
 {id:'6-1',t:'The minor pentatonic scale',min:12,b:`## Box 1 in A
The pentatonic is a five-note scale that sounds good over almost anything. In A minor it starts with your index finger on fret 5 of the low E.
[fb:6.5.A 6.8 5.5 5.7.A 4.5 4.7 3.5 3.7.A 2.5 2.8 1.5 1.8 ]
Index finger plays fret 5 everywhere; ring or little finger plays 7 or 8. Play it up and down with alternate picking.`,do:[{k:'scale',key:'A',sc:'minpent'},{k:'play',chart:'pent1'}]},
 {id:'6-2',t:'Hammer-ons, pull-offs and slides',min:10,b:`## Legato
- **Hammer-on (h)**: pick a note, then slam another finger down higher on the same string without picking.
- **Pull-off (p)**: the reverse: pluck the string sideways as you lift a finger to a lower note.
- **Slide (/ or \\)**: pick and slide your finger to another fret, keeping pressure.
[tab:e|-----------------|
B|-----------------|
G|--5h7--7p5--5/7--|
D|-----------------|
A|-----------------|
E|-----------------|]`,do:[{k:'metro',bpm:60}]},
 {id:'6-3',t:'Bends and vibrato',min:10,b:`## Bending
Push the string up (toward the ceiling) to raise its pitch. Use **two or three fingers** together and push from the wrist, like turning a doorknob. A **whole-step bend** raises the note by two frets: check it against the fretted note two frets higher.
## Vibrato
Small, steady bends back and forth make a note sing. Use the tuner to see it wobble evenly.`,do:[{k:'tune',free:1}]},
 {id:'6-4',t:'The 12-bar blues',min:12,b:`## The most important form in popular music
Twelve bars of A7, D7 and E7: **I I I I · IV IV I I · V IV I V**.
[strum:D DUD DU]
Play the rhythm, then try the original blues lick and improvise with the A pentatonic over the backing.`,do:[{k:'play',chart:'blues_a'},{k:'play',chart:'bluesl'}]}
]},
{n:7,t:'Barre Chords & Fingerstyle',d:'Full F and Bm, moving shapes, fingerpicking and leading worship.',ls:[
 {id:'7-1',t:'The full F barre chord',min:14,b:`## E shape, moved up
Make an E chord with fingers 2, 3 and 4, then lay your index finger across all six strings at fret 1. That's F.
[chords:F]
- Index finger straight and close to the fret, rolled slightly onto its side.
- Thumb low behind the neck, squeezing like a clamp.
- Pull back a little with your arm instead of squeezing harder.
> Barre chords take weeks. Practise a minute or two daily; don't force it until it hurts.
## Move it
Slide the same shape: fret 3 = **G**, fret 5 = **A**, fret 8 = **C**. The note on the low E names the chord (lesson 5-2!).`,do:[{k:'chord',c:'F',full:1},{k:'change',a:'C',b:'F'}]},
 {id:'7-2',t:'A-shape barre: B minor',min:12,b:`## Bm
[chords:Bm]
Index barres from the A string at fret 2; the Am shape sits two frets higher with fingers 2, 3 and 4. The root is on the A string, so the fret names the chord: fret 3 = Cm, fret 5 = Dm.
## D – A – Bm – G
A very common worship progression.`,do:[{k:'chord',c:'Bm'},{k:'play',chart:'d_a_bm_g'}]},
 {id:'7-3',t:'Fingerpicking basics',min:12,b:`## Thumb and fingers
- **Thumb (p)** plays the bass strings (6, 5, 4).
- **Index (i)** the G string, **middle (m)** the B, **ring (a)** the high e.
Hold a C chord and play: **p – i – m – a – m – i** (thumb on the A string), one note per beat. Then G with the thumb on the low E.
## Travis picking (taster)
The thumb alternates between two bass strings on every beat while the fingers pinch melody notes between. Start very slowly with the metronome.`,do:[{k:'metro',bpm:60}]},
 {id:'7-4',t:'Leading a song',min:10,b:`## Playing for singing
- Choose a key that fits the singer (use **Transpose** or a **capo**).
- Play a simple intro: two bars of the first chord.
- Keep strumming steady and a bit softer on verses, fuller on the chorus.
- If you lose your place, keep the rhythm going on the home chord until the next line.
Pick two hymns from the songbook and play them all the way through, standing up.`,do:[{k:'song',id:'blessed'},{k:'song',id:'leaning'},{k:'song',id:'rugged'}]}
]}
];
window.GCOURSE=L;
})();
