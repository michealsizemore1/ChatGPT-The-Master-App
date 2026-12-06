COURSE.push({id:'u7',icon:'🧠',title:'Loading, Performance & Operations',track:'Part 107 · Loading + Operations',blurb:'Weight and balance, load factor, radio and airport procedures, decision-making, crew resource management, physiology, emergencies and maintenance.',lessons:[
{id:'u7l1',t:'Weight, balance and payloads',min:15,area:'load',b:`
## Weight
A drone's total weight includes the aircraft, battery, camera, gimbal, propeller guards and any payload. Every gram added means:
- **More thrust** needed to hover, so shorter flight time.
- **Less reserve** for climbing, wind and manoeuvres.
- **Slower response** and longer stopping distances.

Part 107's limit is **less than 55 lb** total at takeoff. Your manufacturer's maximum takeoff weight may be far lower, so stay within it.

## Balance and centre of gravity (CG)
The **centre of gravity** is the point where the drone balances. Multirotors are designed with the CG near the centre of the motors.
- An off-centre payload (for example, a Remote ID module stuck on one arm) makes some motors work harder to keep the drone level. That reduces efficiency, can overheat motors, and in extreme cases limits control.
- The flight controller compensates, but its **control authority is limited**: if the CG is too far off, the drone can tip, drift or become unstable, especially in wind.
- Mount payloads **centred** and **secure** (107.49 requires it), and check that the drone hovers level before a real flight.

## Shifting loads
A payload that moves in flight (a loose module, a swinging object) changes the CG constantly. Secure everything firmly.

## Performance charts
Manufacturers publish hover times, maximum wind resistance and payload limits. They assume standard conditions. Reduce your expectations for heat, altitude, cold batteries and wind.

?? Typical answer: adding weight **reduces performance** (climb, endurance and manoeuvrability), and an aft or off-centre CG **reduces stability and control**.
`,k:[['Centre of gravity (CG)','The balance point of the aircraft; should be near the centre of a multirotor.'],['Control authority','The extra thrust available to correct attitude; reduced by heavy or off-centre loads.'],['Maximum takeoff weight','The highest total weight the manufacturer allows, including payload.']],
q:[['How does adding weight affect a drone?',['Reduces climb, endurance and manoeuvrability','Increases flight time','Has no effect if under 55 lb'],0,'More weight means more thrust is needed just to hover, leaving less reserve.'],
['An off-centre payload on a quadcopter causes:',['Uneven motor loading and reduced control margin','More stability','Longer battery life'],0,'Motors on the heavy side work harder, reducing efficiency and control authority.'],
['Which Part 107 pre-flight requirement relates to payloads?',['Objects carried must be secure and not adversely affect flight','Payloads must be painted orange','Payloads must be under 1 lb'],0,'107.49 requires that attached objects be secured and not harm flight characteristics.','reg'],
['Manufacturer performance figures are usually based on:',['Standard conditions, so real performance is often lower','Worst-case conditions','Night flight'],0,'Published numbers assume standard atmosphere and fresh batteries.']]},

{id:'u7l2',t:'Load factor and stalls',min:15,area:'load',b:`
## Load factor
**Load factor** is the total load on an aircraft's structure divided by its weight, measured in **G**. In straight, level flight it's 1 G. In a banked, level turn, the aircraft must produce extra lift to keep its height, so the load factor rises.

[fig:loadfactor] Load factor in a level turn, by bank angle.

| Bank angle | Load factor |
|---|---|
| 0° | 1.0 G |
| 30° | 1.15 G |
| 45° | 1.41 G |
| 60° | **2.0 G** |
| 75° | 3.9 G |

Load factor = 1 ÷ cos(bank angle). It climbs steeply past 45°.

## Why it matters
- **For fixed-wing drones**: higher load factor raises the **stall speed** (stall speed goes up with the square root of the load factor). At 60° of bank, stall speed rises about **41%**.
- **For multirotors**: they don't stall like wings, but steep, fast turns need much more thrust to hold height. Hard manoeuvres in thin air or with heavy payloads can make the drone sink.

## Calculating it
A drone weighing 33 lb in a 30° bank: 33 × 1.154 = about 38 lb of load. At 60°: 33 × 2 = 66 lb.

## Stalls (fixed wing)
A stall happens when the wing exceeds its **critical angle of attack** (the angle between the wing and the oncoming air), not at a particular speed. Stalls can occur at any airspeed and any attitude if the critical angle is exceeded.

?? A test question: "A drone weighing 15 lb in a 60° banked turn. What load will its structure support?" → 15 × 2 = **30 lb**.
`,k:[['Load factor','Total load ÷ aircraft weight, in G; rises with bank angle in a level turn.'],['60° bank','Load factor of 2 G in a level turn.'],['Critical angle of attack','The angle at which a wing stalls, at any airspeed.'],['Stall speed and load factor','Stall speed increases with the square root of the load factor.']],
q:[['What is the load factor in a 60° banked level turn?',['2 G','1.15 G','4 G'],0,'Load factor = 1/cos(60°) = 2.'],
['A drone weighs 20 lb. In a 30° banked level turn, what load does its structure support?',['About 23 lb','About 40 lb','20 lb'],0,'20 × 1.154 ≈ 23 lb.'],
['A wing stalls when it exceeds:',['Its critical angle of attack','A certain airspeed only','400 ft AGL'],0,'Stall depends on angle of attack, not a single speed.'],
['As load factor increases, stall speed:',['Increases','Decreases','Stays the same'],0,'Stall speed rises with the square root of the load factor.'],
['A 12 lb drone in a 45° level turn carries about:',['17 lb','12 lb','24 lb'],0,'12 × 1.414 ≈ 17 lb.']]},

{id:'u7l3',t:'Radio procedures and the phonetic alphabet',min:15,area:'ops',b:`
You don't need to talk on an aviation radio to fly a drone, but listening helps, and the test asks about radio procedures and how pilots use them.

## The phonetic alphabet
Alfa, Bravo, Charlie, Delta, Echo, Foxtrot, Golf, Hotel, India, Juliett, Kilo, Lima, Mike, November, Oscar, Papa, Quebec, Romeo, Sierra, Tango, Uniform, Victor, Whiskey, X-ray, Yankee, Zulu.

Numbers: "niner" for 9, "tree" for 3 and "fife" for 5 are used to avoid confusion. Altitudes are spoken in thousands and hundreds: 4,500 ft = "four thousand five hundred".

## Self-announcing at non-towered airports
Pilots broadcast on the **CTAF** in a set order: **who you're talking to, who you are, where you are, what you're doing, who you're talking to (again)**.
- "Centennial traffic, Cessna two-three-four-five-Alfa, left downwind runway three-five, full stop, Centennial."

## Where pilots are in the pattern
Positions refer to the **runway**. Runways are numbered by their **magnetic heading divided by 10**, rounded: a runway pointing 347° magnetic is **Runway 35**. The opposite end of the same strip is Runway 17. Parallel runways get L, C or R (left, centre, right).

## Clock positions
Traffic is described by **clock position** relative to the aircraft's nose: "traffic, 2 o'clock, 3 miles" means ahead and to the right.

## Frequencies to know
- **CTAF**: the airport's common frequency (marked Ⓒ on the chart).
- **UNICOM**: an airport advisory station (often 122.7–123.05).
- **121.5 MHz**: emergency frequency.
- **ATIS / AWOS / ASOS**: recorded or automated weather.

## Using it as a drone pilot
- A handheld aviation radio (receive only is fine) near small airports helps you hear pattern traffic.
- Drone pilots generally may **not transmit** on aviation frequencies without the proper FCC licensing and good reason. Listening is the main use.

?? Two classic questions: decoding a self-announcement ("left base for Runway 17" means approaching from the north side heading toward the runway's approach end) and runway numbers (magnetic heading ÷ 10).
`,k:[['Phonetic alphabet','Alfa, Bravo, Charlie… used to spell letters clearly over the radio.'],['Runway numbering','Magnetic heading divided by 10 and rounded (e.g., 347° → Runway 35).'],['Self-announce order','Who you are calling, who you are, where you are, intentions, who you are calling.'],['121.5 MHz','The aviation emergency frequency.'],['Clock position','Direction of traffic relative to the aircraft\'s nose (12 o\'clock = straight ahead).']],
q:[['A runway is aligned with 087° magnetic. What is its number?',['Runway 9','Runway 8','Runway 87'],0,'087 ÷ 10 ≈ 8.7, rounded to 9.'],
['"Traffic at 9 o\'clock" means the traffic is:',['Directly to the left','Directly behind','Directly ahead'],0,'12 o\'clock is the nose; 9 o\'clock is the left side.'],
['What is the aviation emergency frequency?',['121.5 MHz','122.8 MHz','118.0 MHz'],0,'121.5 MHz is the VHF emergency frequency.'],
['How is "Runway 3" spoken?',['"Runway tree"','"Runway three-zero"','"Runway trio"'],0,'The phonetic pronunciation of 3 is "tree".'],
['A pilot reports "downwind runway 27". Which way is the airplane flying?',['About east, parallel to the runway','About west, toward the runway','North, away from the runway'],0,'Downwind is parallel to the runway in the opposite direction of landing; landing runway 27 (west) means downwind heads east.']]},

{id:'u7l4',t:'Airport operations and traffic patterns',min:15,area:'ops',b:`
[fig:pattern] A standard left-hand traffic pattern.

[anim:pattern] Follow the airplane around the pattern.

## The pattern legs
- **Upwind / departure**: flying along the runway direction after takeoff.
- **Crosswind**: a 90° turn, flying at right angles to the runway.
- **Downwind**: flying parallel to the runway, **opposite** to the landing direction.
- **Base**: a 90° turn toward the runway's approach end.
- **Final**: lined up with the runway, descending to land.

Standard patterns turn **left**. Right-hand patterns are marked on charts ("RP") and in the Chart Supplement. The pattern altitude is usually about **1,000 ft AGL** for small aircraft.

## Where drones fit
- Stay well clear of the runways and all pattern legs, especially **final approach** and **departure** paths, where aircraft are low.
- At non-towered airports, crewed aircraft have the right of way; 107.43 forbids interfering with airport traffic.
- Helicopters may fly different, lower patterns.

## Airport markings and lights
- **Runway numbers** at each end; **displaced thresholds** marked with arrows (you can take off there but not land before it).
- **Segmented circle** and **wind indicators** (windsock or tetrahedron) show the wind and pattern direction.
- **VASI and PAPI lights** show crewed pilots their glide path (red and white combinations). On a PAPI, two white and two red lights means on the glide path.
- **Rotating beacon**: white and green flashes for a civil land airport; operating in daytime can mean the weather is below VFR minimums in Class B, C, D or E surface areas.

## Wake turbulence and helicopters
Large aircraft and helicopters leave strong vortices and downwash that can flip a small drone. Helicopter downwash is intense; keep well clear.

?? Know the leg names and that standard patterns use **left turns**.
`,k:[['Downwind leg','Parallel to the runway in the opposite direction of landing.'],['Base leg','Perpendicular to the runway, turning toward the approach end.'],['Final approach','Lined up with the runway, descending to land.'],['Segmented circle','Ground marker showing pattern direction and wind indicators.'],['PAPI','Glide-path lights for crewed pilots: 2 white + 2 red = on path.'],['Civil airport beacon','Rotating white and green beacon.']],
q:[['Which leg of the pattern is flown parallel to the runway, opposite to the landing direction?',['Downwind','Base','Final'],0,'Downwind is parallel to the runway, opposite to the landing direction.'],
['Unless charted otherwise, traffic pattern turns are made to the:',['Left','Right','Either side'],0,'Standard traffic patterns use left turns.'],
['A rotating beacon flashing white and green identifies:',['A lighted civil land airport','A military airport','A heliport'],0,'White-green = civil land airport.'],
['What leg comes immediately before final approach?',['Base','Crosswind','Upwind'],0,'The order is upwind, crosswind, downwind, base, final.'],
['On a PAPI, two white and two red lights mean:',['On the glide path','Too high','Too low'],0,'A PAPI shows 2 white + 2 red when on the correct glide path.']]},

{id:'u7l5',t:'Aeronautical decision-making',min:15,area:'ops',b:`
Most accidents come from **decisions**, not stick skills. Aviation has proven tools to make good ones under pressure.

## Hazardous attitudes and their antidotes
| Attitude | Thinking | Antidote |
|---|---|---|
| **Anti-authority** | "Don't tell me." | "Follow the rules. They are usually right." |
| **Impulsivity** | "Do it quickly." | "Not so fast. Think first." |
| **Invulnerability** | "It won't happen to me." | "It could happen to me." |
| **Macho** | "I can do it." | "Taking chances is foolish." |
| **Resignation** | "What's the use?" | "I'm not helpless. I can make a difference." |

## Risk management tools
- **PAVE** checklist of risks: **P**ilot, **A**ircraft, en**V**ironment, **E**xternal pressures (a client waiting, an audience, a schedule).
- **IMSAFE** for yourself: **I**llness, **M**edication, **S**tress, **A**lcohol, **F**atigue, **E**motion (some sources use Eating).
- **3P model**: **Perceive** the hazards, **Process** (evaluate) the risk, **Perform** (act to reduce it). Repeat throughout the flight.
- **DECIDE model**: **D**etect a change, **E**stimate the need to react, **C**hoose an outcome, **I**dentify actions, **D**o the best option, **E**valuate the effect.
- **5P check** (at key moments): **P**lan, **P**lane, **P**ilot, **P**assengers (for drones, people around), **P**rogramming (automation).

## Risk matrix
Rate each hazard's **likelihood** (improbable to frequent) and **severity** (negligible to catastrophic). High-likelihood, high-severity risks must be reduced before you fly, or you don't fly.

## Situational awareness
Knowing what is happening around you (drone, battery, wind, people, aircraft) and what will happen next. It's lost by **fixation** (staring at the screen) and **task overload**. Use your VO, keep looking up, and simplify the plan.

## Get-there-itis
Pressure to complete the job despite warning signs is a classic accident chain. External pressure (a client, a perfect sunset, a YouTube upload schedule) belongs on the **E** of PAVE.

?? The test loves hazardous attitudes: match "I can do it" to **macho**, "It won't happen to me" to **invulnerability**, and so on.
`,k:[['Anti-authority','"Don\'t tell me": antidote: follow the rules.'],['Impulsivity','"Do it quickly": antidote: not so fast, think first.'],['Invulnerability','"It won\'t happen to me": antidote: it could happen to me.'],['Macho','"I can do it": antidote: taking chances is foolish.'],['Resignation','"What\'s the use?": antidote: I\'m not helpless.'],['PAVE','Pilot, Aircraft, enVironment, External pressures.'],['IMSAFE','Illness, Medication, Stress, Alcohol, Fatigue, Emotion.'],['DECIDE','Detect, Estimate, Choose, Identify, Do, Evaluate.']],
q:[['A pilot thinks, "Rules about weather don\'t apply to me; I know what I\'m doing." Which hazardous attitude is it?',['Anti-authority','Resignation','Impulsivity'],0,'Resenting rules and control is the anti-authority attitude.'],
['What is the antidote for invulnerability?',['"It could happen to me."','"Not so fast."','"Follow the rules."'],0,'Invulnerability is countered by recognising that accidents can happen to you.'],
['In the PAVE checklist, what does "E" stand for?',['External pressures','Engine','Emergency'],0,'P-A-V-E: Pilot, Aircraft, enVironment, External pressures.'],
['Which tool is a personal fitness checklist?',['IMSAFE','DECIDE','3P'],0,'IMSAFE: Illness, Medication, Stress, Alcohol, Fatigue, Emotion.'],
['In the 3P model, what are the steps?',['Perceive, Process, Perform','Plan, Prepare, Proceed','Pilot, Plane, People'],0,'Perceive hazards, process the risk, perform risk mitigation.'],
['A pilot who feels "What\'s the use?" when things go wrong has which attitude?',['Resignation','Macho','Anti-authority'],0,'Resignation: feeling unable to make a difference.']]},

{id:'u7l6',t:'Crew resource management and scanning',min:15,area:'ops',b:`
**Crew resource management (CRM)** means using everyone and everything available (people, equipment and information) to fly safely.

## Working with a visual observer
- **Brief before flight**: the plan, the area, hazards, who watches what, and agreed callouts ("traffic, 3 o'clock low, moving left", "person entering area", "battery 30%").
- **Standard phrases**: short, clear, agreed in advance.
- **Who decides**: the RPIC has final authority, but anyone may call "stop" for safety.
- **Debrief afterwards**: what went well, what to change.

## Single-pilot resource management
When you're alone (common for you filming yourself), CRM means using automation, checklists and planning to reduce your workload, and recognising when you're overloaded.

## Scanning for traffic
The eye detects movement and objects best in short, focused glances.
- Use a series of short, regularly spaced eye movements, each bringing about **10 degrees** of sky into focus for about **1 second**.
- A collision threat that holds a **constant position** in your view (no apparent motion) is on a collision course. That's the dangerous one.
- Scan from side to side, look near and far, and come back to the drone.

## Task saturation
When there's more to do than you can handle, performance drops sharply. Warning signs: fixation, missing callouts, feeling rushed. The fix: **stop, hover or land**, simplify, then continue.

## Communication pitfalls
Confirm critical information by **reading it back**. Avoid ambiguous words ("take off" can mean go or remove). Agree on hand signals if voices won't carry.
`,k:[['CRM','Crew resource management: using all available people, equipment and information.'],['Scan technique','Short glances, about 10° of sky for about 1 second each.'],['No apparent motion','An aircraft holding a constant position in your view is on a collision course.'],['Task saturation','More tasks than you can manage; stop, simplify, then continue.']],
q:[['What is the recommended visual scanning method?',['Short glances, each covering about 10° for about 1 second','One long, continuous sweep','Staring at one point'],0,'Short, regularly spaced eye movements of about 10° each are most effective.'],
['An aircraft that seems to stay in the same spot in your view, getting bigger, is:',['On a collision course','Moving away','Climbing above you'],0,'A target with no apparent relative motion is on a collision course.'],
['Before a flight with a VO, the RPIC should:',['Brief roles, hazards and callouts','Let the VO decide','Give no briefing to save time'],0,'Briefing crew roles and procedures is part of 107.49 and good CRM.'],
['What is the best response to task saturation?',['Stop or hover, simplify the plan, then continue','Speed up','Ignore the VO'],0,'Reducing workload restores performance.']]},

{id:'u7l7',t:'Physiology: what affects the pilot',min:15,area:'ops',b:`
The pilot is part of the system. Physical condition affects judgement, vision and reaction time.

## Common problems
- **Dehydration**: headache, fatigue, poor concentration. Easy to miss on a hot field or after a run. Drink before you feel thirsty.
- **Heatstroke**: the body can no longer control its temperature. Shade, water and breaks prevent it.
- **Fatigue**: one of the most dangerous because it hides itself. Acute fatigue (short-term, after hard effort or poor sleep) and chronic fatigue (long-term) both slow reactions and impair judgement.
- **Stress**: some stress sharpens performance; too much narrows attention and leads to poor decisions.
- **Hyperventilation**: breathing too fast or deeply, often from stress or fear. Symptoms are dizziness, tingling and visual changes. Fix: slow your breathing, talk out loud, or breathe into a bag.
- **Alcohol and drugs**: the 8-hour, 0.04% and "under the influence" rules, plus any medication that affects your faculties.

## Vision
- Bright sun and glare make the drone hard to see: sunglasses help (corrective lenses are allowed for line of sight; sunglasses that don't distort are fine).
- Small drones become hard to see at a few hundred metres. Line of sight means being able to see its orientation, not just a dot.
- Night vision (Unit 4): dark adaptation, off-centre viewing, autokinesis.

## Special note for a runner-pilot
After a hard effort your heart rate, breathing and focus are all affected. Flying right after a race or a hard workout is a fatigue and dehydration risk. Rest, drink, and run the IMSAFE check before you fly.

?? Common question: symptoms of dizziness and tingling under stress → **hyperventilation**; fix by **slowing the breathing rate**.
`,k:[['Hyperventilation','Over-breathing from stress; dizziness and tingling; fix by slowing your breathing.'],['Dehydration','Fluid loss causing headache, fatigue and poor concentration.'],['Acute fatigue','Short-term tiredness after effort or poor sleep.'],['Chronic fatigue','Long-term fatigue that impairs judgement over time.']],
q:[['Stress causes a pilot to feel dizzy with tingling fingers. What is likely, and what helps?',['Hyperventilation; slow the breathing rate','Hypoxia; climb higher','Dehydration; eat a snack'],0,'Over-breathing lowers CO₂; slowing the breathing rate fixes it.'],
['Which condition is especially dangerous because it hides itself?',['Fatigue','Hunger','Cold hands'],0,'Fatigue impairs judgement, including the judgement that you are tired.'],
['After a hard race in the heat, what should you check before flying?',['Fatigue and hydration with IMSAFE','Nothing, exercise sharpens focus','Only the drone battery'],0,'Hard efforts cause fatigue and dehydration; run IMSAFE first.']]},

{id:'u7l8',t:'Emergencies, maintenance and security',min:15,area:'ops',b:`
## Emergency procedures
The RPIC may **deviate from any Part 107 rule** to the extent needed to respond to an in-flight emergency (107.21). If you do, the FAA may ask for a **report** of the deviation.
- Plan **contingencies** before flight: lost link (failsafe RTH), low battery, flyaway, and a person or aircraft entering the area.
- For a battery fire after a crash: keep people away, let it burn out in a safe place, and use the fire service's guidance.

## Lost link and flyaway (review)
- Lost link → the failsafe action (usually RTH). Keep the remote pointed at the drone.
- Flyaway → stay calm, try mode changes, watch where it goes, and warn ATC if it heads toward an airport.

## Maintenance and inspection
Part 107 has no fixed maintenance schedule, but the drone must be in a **condition for safe operation**. Good practice:
- Follow the manufacturer's maintenance instructions and keep a **maintenance log** (date, what was checked or replaced).
- **Scheduled maintenance**: by hours or cycles (e.g., replace propellers on schedule, inspect motors).
- **Unscheduled maintenance**: after crashes, hard landings, or when you find a problem.
- Replace damaged propellers immediately. Look for cracked arms, loose screws, frayed wires, dirty motors.
- **Firmware**: keep it current, but read release notes and test after updates before a real job.
- Record **battery** cycles and retire batteries that swell or lose capacity.

## Security and data
- Drones and apps collect location and video. Keep apps updated, use strong account passwords, and think about who has access to your footage and flight logs.
- Signal **jamming** or **spoofing** (interference with GPS or radio) can cause erratic behaviour. Land if the drone behaves strangely in an area with heavy radio interference.
- Don't fly near sensitive sites (prisons, power plants, military bases). The rules (Unit 4) and common sense agree.

?? Two facts to remember: the RPIC may **deviate from Part 107 in an emergency** (107.21), and the drone must be kept in a **condition for safe operation** (107.15). The manufacturer's instructions are the best guide.
`,k:[['107.21','The RPIC may deviate from Part 107 as needed in an in-flight emergency, and must report it if the FAA asks.'],['Scheduled maintenance','Planned maintenance by hours, cycles or calendar.'],['Unscheduled maintenance','Repairs after damage, crashes or discovered problems.'],['Spoofing','False GPS or radio signals that can mislead the drone.']],
q:[['In an in-flight emergency, the RPIC may:',['Deviate from Part 107 rules as needed to respond, and report if the FAA requests','Never deviate from any rule','Only climb above 400 ft'],0,'107.21 allows deviation to the extent necessary; a report may be requested.'],
['What should guide drone maintenance?',['The manufacturer\'s instructions','A fixed FAA schedule for all drones','Nothing, Part 107 has no maintenance rules at all'],0,'Part 107 requires a condition for safe operation; the manufacturer\'s instructions are the standard guide.'],
['Maintenance after a hard landing is called:',['Unscheduled maintenance','Scheduled maintenance','Annual inspection'],0,'Repairs prompted by damage or problems are unscheduled maintenance.'],
['Your drone acts erratically near a large radio transmitter. What should you do?',['Land as soon as safely possible and move away','Fly higher to get away','Recalibrate the compass in flight'],0,'Radio interference can cause erratic behaviour; land safely.']]}
]});
