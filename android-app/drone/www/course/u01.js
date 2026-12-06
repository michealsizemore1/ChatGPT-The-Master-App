COURSE.push({id:'u1',icon:'🛟',title:'Safety & First Flights',track:'Beginner',blurb:'How a drone flies, the pre-flight routine, failsafes, batteries, and where you can and can’t fly.',lessons:[
{id:'u1l1',t:'How a quadcopter flies',min:15,b:`
A quadcopter has no wings and no control surfaces. Everything it does comes from changing the speed of four motors.

[fig:quad] Two diagonal motors spin clockwise and the other two counter-clockwise.

[anim:sticks] Watch the demo, then tap My turn and drag the sticks yourself.

## The four controls
- **Throttle (climb/descend):** all four motors speed up or slow down together.
- **Pitch (forward/back):** the rear motors speed up and the front ones slow, so the drone tilts nose-down and part of its thrust pushes it forward.
- **Roll (left/right):** the same idea side to side.
- **Yaw (turn on the spot):** one diagonal pair speeds up and the other slows. Total lift stays the same, but the leftover motor torque rotates the drone.

A drone moves by **tilting**. The more it tilts, the faster it goes, but some of the thrust that was holding it up is now pushing it sideways, so it must spin all motors faster to keep its height. That is why fast flight and strong wind drain the battery.

## The flight controller does the hard part
No human could balance four motors hundreds of times a second. The **flight controller** reads its sensors (gyroscopes, accelerometers, compass, barometer, GPS and downward cameras) and adjusts the motors constantly. Your sticks only tell it what you **want**: "go forward at this speed", "hold this height".

## Flight modes you will meet
- **Normal / Position mode:** GPS and vision hold the drone in place when you let go of the sticks. This is where you start.
- **Cine (Tripod) mode:** slow and smooth, for filming.
- **Sport mode:** fast and responsive; obstacle sensing may be reduced or off. It takes much longer to stop.
- **ATTI (attitude) mode:** happens when GPS and vision are unavailable. The drone holds its height but **drifts with the wind**. You must fly it yourself. Lesson 1.3 covers practising for it.

> If the drone starts drifting on its own, the first move is always the same: let go of the sticks, see which way it's moving, and gently steer against it.
`,k:[['Throttle','Climb or descend: all four motors change speed together.'],['Yaw','Rotate on the spot by speeding up one diagonal pair of motors and slowing the other.'],['Flight controller','The onboard computer that reads the sensors and adjusts the motors hundreds of times a second.'],['ATTI mode','Attitude mode: no GPS or vision positioning; the drone holds its height but drifts with the wind.']],
q:[['How does a quadcopter turn (yaw) on the spot?',['It speeds up one diagonal pair of motors and slows the other pair','It tilts its propellers','It uses a rudder'],0,'Diagonal pairs spin opposite ways; changing their speeds leaves a net torque that rotates the drone.'],
['Why does flying fast drain the battery quicker?',['Tilting turns some lift into forward push, so the motors work harder to hold height','The camera uses more power','GPS uses more power at speed'],0,'A tilted drone must produce more total thrust to keep its height while it accelerates or fights drag.'],
['In ATTI mode the drone:',['Holds its height but drifts with the wind','Returns home automatically','Stops in place perfectly'],0,'Without GPS or vision positioning it can\'t hold a position, only its height.']]},

{id:'u1l2',t:'The pre-flight routine',min:15,b:`
Most drone accidents are decided before takeoff. Professional pilots use the same checklist every time, so nothing depends on memory. Part 107 also *requires* a pre-flight check (section 107.49). You will learn exactly what it says in Unit 3.

## 1. Before you leave home
- Batteries charged (aircraft, remote, phone). Firmware and app up to date (never update at the field).
- Check **airspace and TFRs** in your B4UFLY app, the **weather** (wind, gusts, rain, temperature) and **sunset time**.
- Plan the shot or the drill. Know your takeoff spot, your landing spot and a backup landing spot.

## 2. At the site
- Look up and around: **power lines, trees, poles, people, roads, birds**. Pick a takeoff spot with open sky overhead.
- Feel the wind at ground level, and remember it is usually stronger at 100–400 ft.
- Brief anyone helping you (a visual observer): where you'll fly, what to call out.

## 3. Aircraft check
- Propellers: no chips, cracks or bends; firmly attached. Damaged props cause vibration and crashes.
- Frame and guards: no cracks. Camera gimbal moves freely; the lens is clean.
- Battery seated and latched; no swelling.

## 4. Power on and set up
- Wait for a **strong GPS lock** and confirm the **home point is recorded** (the app announces it).
- Check the **return-to-home (RTH) altitude** is above the trees and buildings around you.
- Check the compass. If the app asks you to calibrate, move away from metal (cars, rebar, phones) and do it.
- Confirm the **failsafe** action (usually RTH) for signal loss.

## 5. Takeoff
- Climb to about 10 ft and **hover for 15–30 seconds**. Watch for drift, listen for odd sounds, and test each stick gently.
- Only then go and do the flight.

> Say the checklist out loud. It feels silly and it works. Airline crews do it for a reason.
`,k:[['Home point','The GPS position recorded at takeoff that return-to-home flies back to.'],['RTH altitude','The height the drone climbs to before flying home. Set it above the tallest obstacle nearby.'],['Pre-flight hover','A short hover at low height right after takeoff to confirm the drone is stable and responding normally.']],
q:[['Why hover at about 10 ft for 15–30 seconds after takeoff?',['To confirm the drone is stable and responding before committing to the flight','To warm up the camera','It is required to record the home point'],0,'A short hover reveals drift, compass problems or damaged props while the drone is close and low.'],
['Where should you do a compass calibration?',['Away from metal such as cars, rebar and phones','On a car roof for a flat surface','Indoors where there is no wind'],0,'Metal and electronics distort the magnetic field and give a bad calibration.','ops'],
['You set RTH altitude to 60 ft, but 100 ft trees line the field. What could happen?',['The drone could fly into the trees on its way home','Nothing, because RTH avoids everything','The drone will refuse to take off'],0,'RTH climbs to the set height and then flies straight home; set it above the tallest obstacles.','ops']]},

{id:'u1l3',t:'When things go wrong: failsafes and emergencies',min:15,b:`
Every pilot eventually loses signal, gets a low-battery warning far away, or watches the drone drift unexpectedly. Knowing the plan in advance turns panic into a routine.

## Lost link (signal loss)
When the controller and drone lose contact, the drone performs its **failsafe** action, usually **return to home (RTH)**: it climbs to the RTH altitude, flies back and lands. Your job:
- Don't panic or walk around. Stay where you are, hold the remote up with the antennas facing the drone, and wait. The link often comes back as the drone gets closer.
- Make sure nobody is standing at the home point.

## Low battery
Modern drones calculate how much battery they need to get home and warn you, then force an RTH or a landing. **Treat the first warning as "come back now".** Cold weather and headwinds on the way home make the battery drain faster than the drone predicts.

## Flyaway or uncommanded drift
1. Let go of the sticks and look at where the drone is going.
2. Try switching flight mode, or stop and hover (many drones have a pause button).
3. If it is drifting in ATTI mode, **fly it yourself** against the drift, and bring it lower where the wind is weaker.
4. If you can't recover it, keep watching it as long as you can and note the direction. If it is heading toward an airport or controlled airspace, call that airport's control tower and tell them.

## A crash
- Make the area safe first: people, then fire risk (a damaged lithium battery can catch fire minutes later).
- Under Part 107, an accident with **serious injury, loss of consciousness, or property damage over $500** (not counting the drone itself) must be reported to the FAA **within 10 days**. Unit 3 covers this.

## Practise on purpose
Once you are comfortable, practise in an open field: turn off positioning, or switch to a manual mode if your drone has one, at a safe height with nothing around. The skill of flying without GPS help is what saves the drone on the day GPS fails.

!! Never try to catch a drone in the air with your hands unless it is designed for palm landing (the Neo 2 is). Even then, keep fingers away from the propellers.
`,k:[['Failsafe','What the drone does automatically when it loses the control link, usually return to home.'],['Flyaway','The drone flies off without responding to the pilot\'s commands.'],['Low-battery RTH','An automatic return the drone starts when it calculates it has just enough battery left to get home.']],
q:[['You lose the video and control link. What is the best first action?',['Stay put, point the remote toward the drone and let the failsafe RTH work','Walk quickly toward where you last saw it','Turn the remote off and on repeatedly'],0,'Keeping the controller still and pointed at the drone gives the best chance of the link coming back as RTH brings it closer.','ops'],
['A drone you can\'t recover is drifting toward a nearby towered airport. What should you do?',['Contact that airport\'s air traffic control and tell them','Nothing, it will land itself','Post it on social media'],0,'Warn ATC so they can alert crewed aircraft.','ops'],
['Why treat the first low-battery warning as "come home now"?',['Headwinds and cold can drain the battery faster than predicted','The warning is only a suggestion','The drone can always fly another 10 minutes'],0,'Real conditions on the way home are often worse than the drone\'s estimate.','ops']]},

{id:'u1l4',t:'Lithium batteries: power, care and fire safety',min:15,b:`
Your drone runs on a **lithium-ion polymer (LiPo or Li-ion)** battery. They pack a lot of energy into very little weight, which is why drones exist. That energy needs respect.

## How they're rated
- **Voltage**: each cell is about 3.7 V nominal, 4.2 V full (some newer cells charge to about 4.35–4.45 V), and roughly 3.0–3.3 V empty. Packs are labelled by cell count, for example "2S" = two cells in series.
- **Capacity (mAh)**: how much charge it holds. Energy in watt-hours = volts × amp-hours.
- **C-rating** (hobby packs): how fast it can safely be discharged.

## Rules for long life
- **Don't fly to empty.** Land with about 20–30% left. Deep discharges age cells quickly.
- **Store at about 40–60%** (roughly 3.8 V per cell) if you won't fly for more than a few days. DJI batteries discharge themselves to storage level after a set number of days.
- **Temperature**: cold (below about 50 °F / 10 °C) cuts voltage and flight time sharply, and can make the voltage sag suddenly under load. Keep batteries warm in a pocket in winter and hover for a minute so they warm up. Never charge a battery that is below freezing or still hot from flying.
- **Inspect**: swelling ("puffing"), dents, or a hot smell mean the battery is finished. Retire it.

## Fire safety
- Charge on a non-flammable surface and stay nearby. A LiPo charging bag or metal box is cheap insurance.
- A damaged battery can catch fire minutes or hours after a crash. Put it somewhere safe outside and watch it.
- Lithium fires are violent and hard to put out; the priority is keeping people clear. Water helps cool cells around a fire; follow your local fire service's guidance.
- Dispose of dead batteries at a battery-recycling point, never in household trash.

## Travel
Airlines want drone batteries in **carry-on** bags, terminals protected (tape or a case), and limit how big they can be. Small batteries like the Neo 2's are well under the common 100 Wh limit.

?? Part 107 lists **hazardous materials** you may not carry on the drone (section 107.36) and expects you to judge your aircraft fit to fly. A swollen battery means the aircraft is not in a condition for safe operation.
`,k:[['Cell voltage','About 3.7 V nominal, 4.2 V full, around 3.0–3.3 V empty for a typical lithium cell.'],['Storage charge','About 40–60% (roughly 3.8 V per cell). The healthiest level to store a lithium battery at.'],['Puffing','Swelling of a lithium battery: a sign of damage; retire it.'],['Watt-hours (Wh)','Battery energy = voltage × amp-hours; airlines use it to set carry-on limits.']],
q:[['At what charge level should you store a drone battery for a few weeks?',['About 40–60%','100%','Completely empty'],0,'Storage near 3.8 V per cell slows ageing; full or empty storage harms the cells.'],
['Your battery looks swollen after a hard landing. What should you do?',['Retire it and dispose of it safely','Fly it once more to drain it','Charge it fully to reset it'],0,'Swelling means internal damage and fire risk; the aircraft would not be in a condition for safe operation.','ops'],
['Why do batteries give shorter flights in cold weather?',['Cold slows the chemistry, lowering voltage and usable capacity','Cold air is thinner','The motors freeze'],0,'Low temperatures reduce lithium cell performance and can cause sudden voltage sag.','wx']]},

{id:'u1l5',t:'Where you can fly: airspace apps, TFRs and local rules',min:15,b:`
The FAA controls the airspace from the ground up, so the airspace question is always the FAA's. But the **ground** you take off from belongs to someone, and that brings in other rules.

## The FAA layer (Unit 5 goes deep)
- **Class G** (uncontrolled) airspace: you can fly up to 400 ft without asking anyone.
- **Controlled airspace** near airports (Class B, C, D and surface-level Class E): you need **authorization** first, usually instantly through **LAANC** in an app.
- **TFRs** (Temporary Flight Restrictions): areas closed for a time, such as wildfires, VIP visits, big sporting events or disasters. Flying into one can mean heavy fines.
- **Stadiums**: during major-league baseball, NFL, NCAA Division I football and major motor-racing events, a TFR covers **3 nautical miles around the stadium up to 3,000 ft**, from one hour before to one hour after the event.
- **Permanent no-drone zones**: Washington DC, many military bases and some critical infrastructure.

## The ground layer
- **National Parks**: launching, landing or operating drones is banned in almost all of them.
- **State and local parks**: many restrict takeoff and landing. Check each park's rules.
- **Private property**: you need the owner's permission to take off from it. The FAA controls the air above, but trespass laws still apply on the ground.
- **State laws**: many states have laws on privacy, filming people, and flying over critical infrastructure (power plants, prisons, refineries).

## Practical habit
Before every flight, open your airspace app at the takeoff spot and check:
1. What airspace is it, and do I need LAANC?
2. Are there any TFRs (and when do they start and end)?
3. Who owns this land, and is drone flying allowed here?

> Running routes cross a lot of parks. Build a list of "drone-friendly" spots for filming and check them once, carefully, rather than guessing every time.

!! An app showing green is not permission to trespass, and a park sign banning drones applies even if the airspace is Class G.
`,k:[['TFR','Temporary Flight Restriction: an area temporarily closed to aircraft, including drones.'],['Stadium TFR','3 NM radius, up to 3,000 ft AGL, from 1 hour before to 1 hour after qualifying sporting events.'],['Controlled airspace','Class B, C, D and E airspace; Part 107 needs ATC authorization in B, C, D and surface Class E.']],
q:[['A major-league baseball game starts at 7 pm. Until when does the stadium flight restriction last?',['One hour after the event ends','Until 7 pm','30 minutes after it starts'],0,'Stadium TFRs run from one hour before the scheduled start until one hour after the event ends.','air'],
['What are the dimensions of a stadium TFR?',['3 NM radius, up to 3,000 ft AGL','5 NM, up to 5,000 ft','1 mile, up to 400 ft'],0,'Qualifying stadium events get a 3 NM, 3,000 ft AGL restriction.','air'],
['The airspace app shows Class G over a national park. Can you launch there?',['No. National Parks prohibit launching and landing drones','Yes, Class G needs no permission','Yes, if you stay under 400 ft'],0,'The airspace may be uncontrolled, but the National Park Service bans drone launches and landings in almost all parks.']]},

{id:'u1l6',t:'Your first flight, step by step',min:15,b:`
Your first flight should be boring, and that is the goal. Pick a calm day (wind under about 8 mph), a big open field, and no one around.

## Setup
1. Run the pre-flight checklist (Lesson 1.2).
2. Put the drone on flat ground 15–20 ft in front of you, **tail toward you**. That way left on the stick is left for the drone, which is the easiest way to learn.
3. Wait for GPS lock and the home-point announcement. Set RTH altitude to about 100 ft (above any trees).

## The flight (about 10 minutes)
1. **Takeoff** to about 10 ft. Hover. Breathe. Notice that it holds still on its own.
2. **Throttle only**: climb to 20 ft, descend to 10 ft, three times. Move the stick slowly; drones respond better to smooth, small inputs.
3. **Yaw only**: turn slowly left 90° and back, then right 90° and back. Notice the drone's front changes, but it stays in place.
4. **Pitch and roll in a box**: forward 20 ft, right 20 ft, back 20 ft, left 20 ft, keeping the tail toward you the whole time.
5. **Land**: bring it to about 3 ft over your landing spot, pause, then descend gently and hold the throttle down until the motors stop.

If you are using palm launch and landing, keep your hand flat, fingers together and below the propellers, and practise it a few times over grass before you rely on it.

## After landing
- Note in the **Flights** tab what felt hard. Most beginners find yaw combined with forward flight confusing at first. That's normal and is exactly what Unit 2 trains.
- Check the props and battery temperature.

## Orientation: the beginner's trap
When the drone turns to face you (**nose-in**), the controls feel reversed: right stick right makes the drone go to **your** left. Pilots learn to think from the drone's point of view ("I am the drone"). Practise nose-in only after the basics feel easy, and high enough to recover.

> Fly the drone, then the camera. For the first several flights, don't look at the screen at all. Watch the aircraft.
`,k:[['Tail-in orientation','The drone\'s back faces you, so stick directions match yours. The easiest way to learn.'],['Nose-in orientation','The drone faces you, so left and right feel reversed.'],['Smooth inputs','Small, gradual stick movements; they give more control and smoother footage.']],
q:[['Why start with the drone\'s tail toward you?',['The controls match your own left and right','It saves battery','GPS works better that way'],0,'With the tail toward you, stick directions match the drone\'s movement from your point of view.'],
['When the drone faces you (nose-in), pushing the right stick to the right moves the drone:',['To your left','To your right','Toward you'],0,'From the drone\'s point of view right is still right, but from where you stand it moves to your left.'],
['On early flights you should mostly watch:',['The aircraft itself','The camera screen','The battery percentage only'],0,'Watching the aircraft builds orientation sense and keeps it in visual line of sight, which Part 107 requires.','ops']]}
]});
