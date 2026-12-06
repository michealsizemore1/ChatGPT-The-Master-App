COURSE.push({id:'u5',icon:'🗺️',title:'Airspace & Sectional Charts',track:'Part 107 · Airspace',blurb:'The classes of airspace, special-use areas, and how to read any sectional chart: airports, obstacles, altitudes and frequencies.',lessons:[
{id:'u5l1',t:'The National Airspace System',min:15,area:'air',b:`
The sky over the US is divided into **classes** of airspace. Each has its own rules about who may fly there and what contact with air traffic control (ATC) is needed. For drones the big question is simply: **controlled or uncontrolled?**

[fig:airspace] A simplified side view. Real airspace is tailored to each airport.

[anim:airspace] Fly through it at 300 ft AGL.

## Controlled airspace: A, B, C, D, E
ATC provides services here. Part 107 needs **ATC authorization** in **B, C, D** and in **surface-area Class E**.
- **Class A**: 18,000 ft MSL up to FL600 (about 60,000 ft). Airliners on instruments. Never relevant to Part 107 drones.
- **Class B, C, D**: around airports with control towers, from busiest (B) to smallest (D).
- **Class E**: all other controlled airspace. It may start at the surface around an airport, at 700 ft AGL, at 1,200 ft AGL, or at 14,500 ft MSL.

## Uncontrolled airspace: G
From the surface up to the floor of the Class E above it. **No authorization needed** for Part 107. Most of rural America from the ground to 700 or 1,200 ft AGL is Class G.

## MSL vs AGL: the most important idea in this unit
- **MSL** (mean sea level): height above sea level. Charts show airspace and obstacle heights mostly in MSL.
- **AGL** (above ground level): height above the ground below you. Part 107's 400-ft limit is AGL.
- To convert: **AGL = MSL − ground elevation**. Denver's ground is about 5,300 ft MSL, so a drone at 400 ft AGL there is at about 5,700 ft MSL.

## Who is where
| Class | Typical location | Drone needs |
|---|---|---|
| A | 18,000–60,000 ft MSL | — |
| B | Biggest airports (e.g. Denver, Atlanta) | ATC authorization |
| C | Busy airports with radar approach | ATC authorization |
| D | Smaller towered airports | ATC authorization |
| E (surface) | Some non-towered or part-time-tower airports | ATC authorization |
| E (700/1,200 AGL) | Above most of the country | None below its floor |
| G | Ground up to the Class E floor | None |

?? If the question asks the altitude of Class A's floor: **18,000 ft MSL**. Airspace altitudes on charts are MSL unless marked otherwise ("SFC" means surface; some floors are noted AGL).
`,k:[['Controlled airspace','Class A, B, C, D and E: ATC provides services; drones need authorization in B, C, D and surface E.'],['Class G','Uncontrolled airspace from the surface to the overlying Class E floor; no authorization needed.'],['MSL','Mean sea level: height above sea level; used for most chart altitudes.'],['AGL','Above ground level: height above the ground below; Part 107\'s 400 ft limit is AGL.'],['Class A','18,000 ft MSL up to FL600.']],
q:[['Where does Class A airspace begin?',['18,000 ft MSL','14,500 ft MSL','10,000 ft MSL'],0,'Class A runs from 18,000 ft MSL up to and including FL600.'],
['Ground elevation is 1,200 ft MSL. Your drone is at 400 ft AGL. What is its MSL altitude?',['1,600 ft MSL','400 ft MSL','800 ft MSL'],0,'MSL = AGL + ground elevation = 400 + 1,200.'],
['Which airspace requires no ATC authorization for a Part 107 flight?',['Class G','Class D','Class C'],0,'Class G is uncontrolled.'],
['Altitudes for airspace boundaries on sectional charts are usually shown in:',['Feet MSL','Feet AGL','Meters'],0,'Most sectional altitudes are MSL; exceptions are marked (for example, floors "AGL" or "SFC").'],
['A spot shows terrain at 3,350 ft MSL. The Class E floor above is 700 ft AGL. What MSL altitude is that floor?',['4,050 ft MSL','700 ft MSL','3,350 ft MSL'],0,'Floor MSL = 3,350 + 700 = 4,050 ft MSL.']]},

{id:'u5l2',t:'Class B, C and D airspace',min:15,area:'air',b:`
These surround airports with operating control towers. All three need **ATC authorization** for Part 107.

[fig:chartsym] How each class is drawn on a sectional chart.

## Class B
- The busiest airports. Shaped like an **upside-down wedding cake**: a surface area in the middle and wider "shelves" above it.
- Usually from the **surface to 10,000 ft MSL**, tailored to each airport.
- Charted with **solid blue lines**. Each section has two numbers: **ceiling over floor** in hundreds of feet MSL. "100/SFC" = surface to 10,000 MSL; "70/30" = 3,000 to 7,000 MSL.
- A drone at 300 ft AGL under a shelf with a floor of 3,000 MSL (on ground at 1,000 MSL) is **below** the Class B, typically in Class E or G. Read carefully.

## Class C
- Busy airports with radar approach control.
- Usually a **5-NM-radius core from the surface to 4,000 ft above the airport elevation** and a **shelf from 5 to 10 NM** from about **1,200 ft AGL** to 4,000 ft above the airport.
- Charted with **solid magenta lines**; numbers in hundreds of feet MSL, e.g. "48/SFC" and "48/27".

## Class D
- Smaller airports with a tower.
- Usually from the **surface to 2,500 ft above the airport elevation**, a radius of about 4 NM (tailored).
- Charted with a **dashed blue line**. The ceiling is in a **box**: "[30]" = up to and including 3,000 ft MSL. A minus sign ("[-30]") means up to but **not including** 3,000 MSL, because Class B or C sits on top.

## When the tower closes
Some towers operate only part of the day. When the tower is closed, Class D usually becomes **Class E** (still controlled, surface area) or **Class G**. The **Chart Supplement** tells you which, and the tower's hours.

?? Numbers in B and C airspace are **MSL**. A floor written "T" in a Class B layer means the floor runs up to the overlying airspace. Watch for those.
`,k:[['Class B','Busiest airports; solid blue; typically surface to 10,000 ft MSL; ceiling/floor in hundreds MSL.'],['Class C','Solid magenta; 5 NM core surface to 4,000 ft above airport; 10 NM shelf from ~1,200 ft AGL.'],['Class D','Dashed blue; surface to ~2,500 ft above airport; ceiling in a box in hundreds MSL.'],['[-30]','A Class D ceiling up to but not including 3,000 ft MSL.'],['Chart Supplement','FAA directory of airport details, including tower hours and airspace when the tower is closed.']],
q:[['How is Class D airspace shown on a sectional?',['Dashed blue line','Solid magenta line','Solid blue line'],0,'Class D is a dashed blue line; Class B is solid blue; Class C is solid magenta.'],
['A Class B segment is labelled 80/40. What does it mean?',['From 4,000 ft MSL up to 8,000 ft MSL','From 400 ft AGL to 800 ft AGL','From 8,000 to 40,000 ft MSL'],0,'Ceiling over floor in hundreds of feet MSL: 8,000 over 4,000.'],
['A Class D ceiling shows [-25]. What is the ceiling?',['Up to but not including 2,500 ft MSL','2,500 ft AGL','Up to and including 2,500 ft MSL'],0,'The minus sign means up to but not including that altitude; another airspace sits above.'],
['What is the typical vertical extent of Class C\'s surface area?',['Surface to 4,000 ft above the airport elevation','Surface to 10,000 ft MSL','Surface to 2,500 ft AGL'],0,'Class C usually extends from the surface to 4,000 ft above the airport elevation.'],
['Where do you find the hours of a part-time control tower?',['The Chart Supplement','The METAR','The registration certificate'],0,'The Chart Supplement lists tower hours and what the airspace becomes when the tower is closed.'],
['A Class C segment reads 41/SFC. What does that mean?',['From the surface up to 4,100 ft MSL','From 41 ft to the surface','From the surface up to 4,100 ft AGL'],0,'Ceiling 4,100 ft MSL over a floor at the surface.']]},

{id:'u5l3',t:'Class E airspace: the tricky one',min:15,area:'air',b:`
Class E is controlled airspace that isn't A, B, C or D. It covers most of the country, but from **different floors**. The trick for drones: **only surface-area Class E needs authorization**; Class E that starts above 400 ft AGL is overhead and doesn't affect you.

## Four kinds of floor
1. **Surface area Class E**: shown by a **dashed magenta line** around some airports (often ones with instrument approaches but no tower, or towers that close). **Needs ATC authorization** for Part 107, just like Class D.
2. **Class E from 700 ft AGL**: shown with a **magenta vignette** (a fuzzy, shaded band). Inside the shading's sharp edge, Class E starts at 700 ft AGL. Below it is Class G.
3. **Class E from 1,200 ft AGL**: shown with a **blue vignette**. On the shaded side Class E starts at 1,200 ft AGL; on the other side it may start higher. In most of the country, 1,200 ft AGL is simply the default floor.
4. **Class E from 14,500 ft MSL**: everywhere not otherwise charted, Class E begins at 14,500 ft MSL. Some remote areas have Class G all the way up to this.

## Other Class E
- **Federal airways** ("Victor airways", blue lines between radio navigation aids) are Class E from **1,200 ft AGL** to 17,999 ft MSL.
- **Extensions**: dashed magenta areas attached to a Class D or E surface area that protect instrument approach paths. They are surface-area Class E (authorization needed).

## Reading the vignette
The fuzzy side shows **where the floor applies**. Inside a magenta-shaded boundary = Class E from 700 ft AGL. Outside it (or past a blue shaded edge) = usually 1,200 ft AGL.

> For your flights: dashed magenta = treat it like a tower airport and get authorization. Shaded vignettes = Class G below 700 or 1,200 ft AGL, no authorization for a 400-ft drone flight.

?? A favourite question: a location inside a magenta vignette asks "What is the floor of Class E?" → **700 ft AGL**, with **Class G** from the surface up to it.
`,k:[['Surface-area Class E','Dashed magenta line; controlled from the surface; Part 107 needs authorization.'],['Magenta vignette','Class E begins at 700 ft AGL inside the shaded edge.'],['Blue vignette','Class E begins at 1,200 ft AGL on the shaded side.'],['Victor airway','Federal airway (Class E from 1,200 ft AGL to 17,999 MSL) between navigation aids.'],['14,500 MSL','The floor of Class E where nothing lower is charted.']],
q:[['What does a dashed magenta line around an airport show?',['Class E airspace beginning at the surface','Class D airspace','Class E beginning at 700 ft AGL'],0,'Dashed magenta = surface-area Class E; Part 107 needs ATC authorization there.'],
['Inside a magenta shaded (vignette) area, where does Class E begin?',['700 ft AGL','1,200 ft AGL','The surface'],0,'Magenta vignette = Class E floor at 700 ft AGL; Class G below.'],
['Your Part 107 flight at 350 ft AGL is inside a magenta vignette, away from any dashed lines. What airspace are you in?',['Class G','Class E','Class D'],0,'Below the 700-ft AGL floor of Class E is Class G.'],
['Federal (Victor) airways are Class E airspace from:',['1,200 ft AGL up to but not including 18,000 ft MSL','The surface','700 ft AGL to 10,000 ft MSL'],0,'Victor airways are Class E from 1,200 ft AGL to 17,999 ft MSL.'],
['Where nothing lower is charted, Class E begins at:',['14,500 ft MSL','10,000 ft MSL','18,000 ft MSL'],0,'The default floor of Class E across the US is 14,500 ft MSL.'],
['A dashed magenta "extension" attached to a Class D surface area is:',['Surface-area Class E protecting an approach path; authorization required','Class G','A restricted area'],0,'Extensions are surface-area Class E; Part 107 requires authorization.']]},

{id:'u5l4',t:'Special-use airspace and other areas',min:15,area:'air',b:`
Some areas have special rules because of military activity, security or other hazards.

## Special-use airspace (outlined in blue or magenta hatching on charts)
- **Prohibited areas (P-)**: flight is **prohibited**: national security, for example **P-56** over the White House and the National Mall.
- **Restricted areas (R-)**: hazards like artillery firing or missiles. Flight is **not allowed without permission** from the controlling or using agency while active. Check the times listed on the chart edge.
- **Warning areas (W-)**: like restricted areas but over international waters, starting **3 NM** off the coast. Hazardous activity may be going on.
- **Military operations areas (MOA)**: military training (fast, low aircraft). You may fly without a clearance, but be very careful; check whether it is active.
- **Alert areas (A-)**: high volumes of pilot training or unusual activity. Be extra alert.
- **Controlled firing areas (CFA)**: activities that would be hazardous to aircraft, **not charted** because they stop when an aircraft approaches.

## Other airspace areas
- **Military training routes (MTR)**: low-level high-speed military routes. **IR** (instrument) and **VR** (visual). Routes with **four-digit numbers** (IR1206) are flown **at or below 1,500 ft AGL**; three-digit routes include segments above 1,500 ft AGL. Watch for very fast aircraft at low level.
- **Temporary flight restrictions (TFR)**: issued by NOTAM for disasters, VIP movements, space launches, sporting events and more.
- **National security areas (NSA)**: you're **asked** to avoid flying through them voluntarily; flight can be prohibited temporarily by NOTAM.
- **Parachute jump areas**: shown with a parachute symbol.
- **Airport advisory areas** and **terminal radar service areas (TRSA)**: services for crewed pilots; TRSAs are charted with grey lines.

## What it means for drones
- Never enter P- areas. Treat active R- areas as off limits unless permitted.
- In MOAs and along MTRs, expect fast military jets and helicopters low down. Fly lower, keep your eyes up, and use a VO.

?? Know that Restricted areas require permission from the **controlling (or using) agency** when active, and that four-digit MTRs are **at or below 1,500 ft AGL**.
`,k:[['Prohibited area','Flight prohibited for national security (e.g., P-56).'],['Restricted area','Hazards like firing; permission needed from the using/controlling agency when active.'],['MOA','Military operations area; military training; caution, no clearance required.'],['Warning area','Hazardous activity over international waters, beyond 3 NM from the coast.'],['MTR','Military training route; 4-digit numbers at or below 1,500 ft AGL.'],['NSA','National security area; voluntary avoidance requested.']],
q:[['A military training route numbered IR1207 is flown:',['At or below 1,500 ft AGL','Above 1,500 ft AGL only','Only at night'],0,'MTRs with four-digit numbers have no segments above 1,500 ft AGL.'],
['What do you need to fly in an active restricted area?',['Permission from the using or controlling agency','A filed flight plan','Nothing, if under 400 ft'],0,'Active restricted areas require the controlling agency\'s permission.'],
['Where do warning areas lie?',['Over international waters, beginning 3 NM from the coast','Over state capitals','Around stadiums'],0,'Warning areas extend from 3 NM outward from the coast over international waters.'],
['In a national security area, pilots are:',['Requested to avoid flying through voluntarily','Always prohibited','Required to contact ATC'],0,'NSAs request voluntary avoidance unless a NOTAM temporarily prohibits flight.'],
['Which special-use airspace is NOT shown on sectional charts?',['Controlled firing areas','Restricted areas','Military operations areas'],0,'CFA activities stop when aircraft approach, so they are not charted.'],
['What should a drone pilot expect in an active MOA?',['Fast, low military aircraft; fly with extra caution','A total ban on all flying','Mandatory radio contact'],0,'MOAs separate military training from IFR traffic; VFR flight is allowed but caution is essential.']]},

{id:'u5l5',t:'Reading a sectional: the basics',min:15,area:'air',b:`
A **sectional chart** is the road map of the sky, scale 1:500,000 (1 inch ≈ 6.86 NM). The test now uses **images of current sectional charts**, so you need to read any of them, not memorize one.

## Latitude and longitude
- Latitude lines run east-west and count degrees **north** of the equator. Longitude lines run north-south and count degrees **west** of Greenwich (in the US).
- Each degree = **60 minutes**. On a sectional, small tick marks along the lines show each **minute**, with longer ticks every 10 minutes.
- One minute of **latitude** = **1 nautical mile**. (Minutes of longitude get shorter toward the poles.)
- Coordinates are read **latitude first**: 39°52'N 104°40'W.

## The legend and the colours
- **Terrain colours** show height bands (green low, tan and brown higher).
- **Blue**: lakes and rivers; **yellow**: cities (built-up areas); black lines: roads; black dashed: railroads.
- **Maximum elevation figures (MEF)**: large numbers in each latitude-longitude quadrangle, like **3**⁸, meaning **3,800 ft MSL**. That is the highest terrain or obstacle in the box plus a safety margin.

## Isogonic lines
Dashed magenta lines labelled like "8°E" show the difference between true north and magnetic north (magnetic variation). Mostly a crewed-pilot topic, but they may appear.

## Navaids and airways
Compass roses mark **VOR** radio navigation stations. Blue lines between them are **Victor airways** (Class E from 1,200 ft AGL).

## How to approach a chart question
1. **Find the spot.** Use the airport name, coordinates, or a landmark the question gives you.
2. **Identify every boundary around it**: solid blue (B), solid magenta (C), dashed blue (D), dashed magenta (E surface), vignettes (E at 700 or 1,200).
3. **Read the altitudes** (MSL) and convert to AGL if needed.
4. **Check for special-use areas, MTRs and obstacles** nearby.

?? "What is the maximum elevation figure in this quadrangle?" means read the big number: **2**⁵ = 2,500 ft MSL.

[anim:chartwalk] A practice chart: step through the questions.
`,k:[['Sectional chart','1:500,000 aeronautical chart showing airspace, airports, terrain and obstacles.'],['Minute of latitude','1/60 of a degree = 1 nautical mile.'],['MEF','Maximum elevation figure: highest terrain/obstacle in a quadrangle plus margin, in thousands and hundreds of ft MSL.'],['Isogonic line','Dashed magenta line showing magnetic variation.'],['VOR','A radio navigation station, shown with a compass rose.']],
q:[['A quadrangle shows the maximum elevation figure 4⁷. What does it mean?',['4,700 ft MSL','47 ft AGL','470 ft MSL'],0,'Big digit = thousands, small digit = hundreds of feet MSL.'],
['How many nautical miles is one minute of latitude?',['1','60','6.86'],0,'One minute of latitude is one nautical mile.'],
['Which coordinate is read first?',['Latitude','Longitude','Whichever is larger'],0,'Coordinates are given latitude first, then longitude.'],
['What does a dashed magenta line labelled "10°E" usually show?',['An isogonic line (magnetic variation)','A Class E boundary','A military route'],0,'Isogonic lines show magnetic variation in degrees east or west.'],
['What scale is a sectional chart?',['1:500,000','1:250,000','1:1,000,000'],0,'Sectionals are 1:500,000.']]},

{id:'u5l6',t:'Airports on the chart',min:15,area:'air',b:`
Every airport on a sectional has a symbol and a **data block** of text next to it. Read them like a code.

## Symbols
- **Blue** airport symbol = airport **with a control tower**. **Magenta** = **no tower**.
- A circle with runways drawn inside = hard-surfaced runways at least 1,500 ft long. A plain circle = other runways. "R" in a circle = private airport (restricted). "H" = heliport.
- Small tick marks ("feathers") around the circle = fuel and services available.
- A **star** above the symbol = **rotating beacon** (sunset to sunrise).

## A data block, piece by piece
Example: **CENTENNIAL (APA) CT-118.9 ★ ATIS 120.3  5885 L 100 Ⓒ**
- **CENTENNIAL (APA)**: airport name and identifier.
- **CT-118.9**: control tower frequency. A **★** after it means the tower is **part-time**. When it's closed, pilots use the **CTAF**.
- **ATIS 120.3**: Automatic Terminal Information Service (recorded weather and airport information).
- **5885**: airport elevation in feet MSL.
- **L**: runway lighting (sunset to sunrise). A **\*L** means lighting has limitations (pilot-controlled or part-time); check the Chart Supplement.
- **100**: longest runway, in **hundreds of feet** (10,000 ft).
- **Ⓒ**: the frequency it follows is the **Common Traffic Advisory Frequency (CTAF)**.
- **122.95 / 123.0** etc.: **UNICOM**, an airport advisory frequency for non-towered fields.
- **RP 23, 34**: right-hand traffic pattern for those runways (the standard pattern is left turns).

## Non-towered airports
No tower, so pilots announce their positions on the **CTAF**. A drone pilot near one doesn't need ATC authorization in Class G but must stay out of the traffic pattern and give way (107.43). Listening on the CTAF with an aviation radio is good practice.

[fig:pattern] The standard traffic pattern: all turns to the left unless the chart says "RP".

?? Test favourites: "What is the CTAF?" (find the frequency with Ⓒ), "Is the tower full-time?" (star = part-time), "What is the airport elevation?" (the number before L), "Longest runway?" (number after L, × 100).
`,k:[['Blue airport symbol','Airport with a control tower.'],['Magenta airport symbol','Airport without a control tower.'],['CTAF','Common Traffic Advisory Frequency, marked Ⓒ, used for self-announcing at non-towered (or tower-closed) airports.'],['ATIS','Recorded airport weather and information broadcast.'],['Star after tower frequency','The tower is part-time.'],['Runway number in data block','Longest runway in hundreds of feet.']],
q:[['An airport symbol is drawn in magenta. This means:',['It has no control tower','It has a control tower','It is closed'],0,'Blue = towered, magenta = non-towered.'],
['A data block shows "CT-120.2 ★". What does the star mean?',['The tower is part-time','The airport has fuel','There is a rotating beacon'],0,'A star after the tower frequency means part-time operation; a star above the airport symbol means a rotating beacon.'],
['In "4752 L 65 122.8 Ⓒ", what is the longest runway?',['6,500 ft','4,752 ft','122 ft'],0,'The number after L is the longest runway in hundreds of feet.'],
['In the same data block, what is the airport elevation?',['4,752 ft MSL','6,500 ft MSL','122.8 ft'],0,'The first number is the airport elevation in feet MSL.'],
['Which frequency should you monitor near a non-towered airport?',['The CTAF','The ATIS only','121.5 emergency'],0,'Pilots self-announce on the CTAF at non-towered airports.'],
['Unless otherwise shown, traffic pattern turns at an airport are made to the:',['Left','Right','Either side'],0,'Standard patterns use left turns; "RP" shows right patterns.','ops']]},

{id:'u5l7',t:'Obstacles, terrain and altitude math',min:15,area:'air',b:`
## Obstacle symbols
- A thin inverted-V tower symbol marks a **single obstacle** less than 1,000 ft AGL; a taller, thicker one marks **1,000 ft AGL or more**. Two together mark a **group** of obstacles.
- Lightning-bolt marks beside a symbol mean **high-intensity lights** (they may flash in daytime).
- Next to the symbol are two numbers: the **bold number is the top in feet MSL**, and the number **in parentheses is its height AGL**.
  - Example: **2049** (1022): the tower's top is 2,049 ft MSL and it stands 1,022 ft above the ground (so the ground is at 1,027 ft MSL).
- "UC" means under construction.
- Wires (power lines over valleys) are often **not charted**. Always look.

## Altitude math you'll be asked
1. **Height of an obstacle AGL** → read the number in parentheses.
2. **Ground elevation at an obstacle** = MSL − AGL.
3. **Maximum legal height near a tower**: Part 107 lets you fly up to 400 ft above a structure's top while within 400 ft of it. Tower 1,022 ft AGL → up to **1,422 ft AGL** (within 400 ft horizontally).
4. **Is a drone inside a Class C shelf?** Shelf floor (MSL) − ground elevation = floor AGL. Floor 3,200 MSL over ground at 2,100 MSL = 1,100 ft AGL, well above a 400-ft drone.
5. **Class D ceiling in AGL**: [33] with airport elevation 850 → about 2,450 ft above the airport.

## Terrain
- Spot elevations (a dot with a number) mark high points.
- Contour lines and colour bands show terrain height.
- Near mountains, the ground under you changes fast. Your 400 ft AGL follows the terrain; flying off a ridge top can leave you much higher than 400 ft above the valley floor. Climbing the slope keeps you legal.

?? Example question: "What is the height of the obstacle at 'X' above ground?" → the number in **parentheses**. "What is the elevation of its top?" → the **bold** number (MSL).
`,k:[['Obstacle numbers','Bold = top in feet MSL; (parentheses) = height in feet AGL.'],['Group obstruction','Two tower symbols together, showing multiple obstacles.'],['High-intensity lights','Lightning-bolt marks beside an obstacle symbol.'],['UC','Under construction (an obstacle being built).']],
q:[['An obstacle is marked 1543 (395). How tall is it above the ground?',['395 ft','1,543 ft','1,148 ft'],0,'The number in parentheses is the height AGL.'],
['For the same obstacle, what is the ground elevation at its base?',['1,148 ft MSL','1,543 ft MSL','395 ft MSL'],0,'Ground = MSL top − AGL height = 1,543 − 395.'],
['An obstacle marked 2296 (1067) stands near your inspection job. What is the highest you may fly while within 400 ft of it?',['1,467 ft AGL','400 ft AGL','2,696 ft MSL'],0,'Up to 400 ft above the structure\'s top: 1,067 + 400 = 1,467 ft AGL.'],
['What do lightning-bolt marks beside an obstacle mean?',['High-intensity obstruction lights','A thunderstorm area','Power lines'],0,'They indicate high-intensity lights.'],
['A Class C shelf floor is 3,600 ft MSL; terrain below is 2,900 ft MSL. How high is the floor above the ground?',['700 ft AGL','3,600 ft AGL','2,900 ft AGL'],0,'3,600 − 2,900 = 700 ft AGL.']]},

{id:'u5l8',t:'Working a chart question step by step',min:15,area:'air',b:`
Here is the routine to use for every chart question, including the new image-based ones.

## Step 1: Read the question first

[anim:chartwalk] Work through four chart questions step by step (tap Next).
Know what it wants (airspace class? ceiling? frequency? obstacle height?) before you study the image.

## Step 2: Find the location
Questions point to a spot by an airport name, a coordinate, a town, or a letter on the image. If it's a coordinate, count minutes along the latitude and longitude lines.

## Step 3: List every line around the spot
Work outward: are you inside a solid blue ring? A magenta ring? A dashed blue or dashed magenta line? A vignette? Then **check the altitudes** of each layer at that spot.

## Step 4: Answer from the bottom up
Airspace at a point is a stack. For a drone at 400 ft AGL, the question is which layer contains the ground up to 400 ft:
- Inside dashed blue → **Class D from the surface**.
- Inside dashed magenta → **Class E from the surface**.
- Inside solid blue at a segment marked "SFC" → **Class B from the surface**.
- Under a Class B or C shelf with a floor above 400 ft AGL, and no surface line → **Class E or G** below the shelf, depending on vignettes.
- Inside a magenta vignette, no dashed line → **Class G** up to 700 ft AGL.

## Step 5: Check the extras
Special-use areas, MTRs, obstacles, the airport data block (CTAF, tower hours) and NOTAMs or TFRs, which the chart doesn't show.

## Worked example
"A drone pilot plans to fly at 300 ft AGL 6 NM north of an airport with a dashed blue ring of radius about 4 NM, inside a magenta vignette. What authorization is needed?"
- 6 NM is outside the Class D ring.
- Inside the magenta vignette: Class E starts at 700 ft AGL, so 300 ft is in **Class G**.
- **No ATC authorization** is needed, but stay clear of the airport's traffic.

## The Chart Supplement
For details the chart doesn't show (tower hours, what the airspace becomes when the tower closes, runway info, frequencies), use the **Chart Supplement** (formerly the Airport/Facility Directory).

## NOTAMs
Notices to Air Missions list temporary changes: closed runways, TFRs, unlit towers. Check them through the FAA NOTAM search or **1800wxbrief.com** before flying.
`,k:[['Bottom-up method','Find which airspace contains the surface up to your flight altitude at that exact spot.'],['NOTAM','Notice to Air Missions: temporary changes and restrictions, including TFRs.'],['1800wxbrief','Flight Service briefing website and phone line for weather and NOTAMs.']],
q:[['A drone at 250 ft AGL is inside a dashed blue ring. What airspace is it in?',['Class D','Class G','Class E from 700 ft'],0,'A dashed blue line marks Class D from the surface.'],
['A drone at 300 ft AGL is beneath a Class B shelf marked 70/40 (ground at 900 ft MSL), with no other lines nearby and outside any vignette. Which airspace is it in?',['Class G','Class B','Class A'],0,'The shelf floor is 4,000 ft MSL (about 3,100 ft AGL), far above; with no surface E and no vignette, the airspace near the surface is Class G up to the 1,200 ft AGL default E floor.'],
['Where do you find what happens to Class D airspace when its tower closes?',['The Chart Supplement','The sectional legend only','The METAR'],0,'The Chart Supplement explains part-time tower airspace.'],
['What doesn\'t a sectional chart show?',['Temporary flight restrictions','Class D boundaries','Obstacle heights'],0,'TFRs are issued by NOTAM; always check NOTAMs before flight.']]},

{id:'u5l9',t:'Getting authorization in practice',min:15,area:'air',b:`
## LAANC step by step
1. Open an FAA-approved LAANC app at your planned location.
2. Draw your flight area. The app shows the **UAS Facility Map** grid with the maximum altitude allowed in each square (0–400 ft AGL).
3. Enter your altitude (at or below the grid value), the start time and duration (LAANC can be requested up to 90 days ahead), and your Part 107 certificate details.
4. Most requests are approved within seconds. You get an **authorization number**. Keep it on your phone.
5. Fly within the approved area, altitude and time only. Cancel or close out if your plans change.

## When LAANC can't help
- The grid shows **0** in the square, or you need to fly **higher than the grid**.
- The airport doesn't participate in LAANC.
- Then use **FAADroneZone** for an airspace authorization (it takes longer; apply well in advance) and include safety mitigations.

## "Further coordination"
Some LAANC requests above the grid can be sent for **further coordination** with ATC. Request these at least 72 hours (and up to 90 days) ahead; they are reviewed by a person.

## Recreational flyers
Recreational pilots also use LAANC in controlled airspace (with their TRUST certificate). They can't request above-grid altitudes.

## When you're inside a TFR or special area
LAANC doesn't override TFRs, prohibited or restricted areas. Those need the specific permission described in the NOTAM or from the controlling agency. Some TFRs (wildfires, for example) allow no drones at all: never fly near wildfire operations, where drones have grounded firefighting aircraft.

> For your running routes: check whether any are in controlled airspace near an airport. A LAANC authorization takes seconds, but do it before you start the run, not halfway through.
`,k:[['LAANC authorization number','Reference ID for an approved LAANC request; keep it with you.'],['Further coordination','Above-grid LAANC requests reviewed by ATC; submit 72 hours to 90 days ahead.'],['FAADroneZone','The FAA website for registration, waivers, airspace authorizations and accident reports.']],
q:[['The UAS Facility Map shows 200 in your grid square, but you want 300 ft. What can you do?',['Request further coordination or a DroneZone authorization','Fly at 300 ft, since LAANC is a suggestion','Nothing, it is impossible'],0,'Above-grid requests need further coordination or a DroneZone authorization.'],
['Can LAANC authorize flight inside a TFR?',['No','Yes, always','Yes, below 200 ft'],0,'LAANC covers controlled airspace near airports; TFRs require their own permission.'],
['How far ahead can a LAANC request be made?',['Up to 90 days','Only same day','Up to 1 year'],0,'LAANC requests can be submitted up to 90 days in advance.']]}
]});
