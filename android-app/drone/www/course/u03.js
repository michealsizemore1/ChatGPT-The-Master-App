COURSE.push({id:'u3',icon:'⚖️',title:'Part 107 Rules I: Pilot, Aircraft & Limits',track:'Part 107 · Regulations',blurb:'The certificate, registration and Remote ID, the operating limits, the pilot in command’s duties, alcohol and drugs, and accident reports.',lessons:[
{id:'u3l1',t:'What Part 107 covers and who needs the certificate',min:15,area:'reg',b:`
**14 CFR Part 107** ("Small Unmanned Aircraft Systems") applies to civil drones **under 55 lb at takeoff, including everything on board**, flown for any purpose other than limited recreation. It does not apply to model aircraft flown under the recreational exception, to public (government) aircraft operating under their own authority, or to tethered balloons and kites.

## Key definitions (section 107.3)
- **Small unmanned aircraft (sUA)**: an aircraft under 55 lb operated without a person on board.
- **Small unmanned aircraft system (sUAS)**: the aircraft plus its control station, data links and everything needed to fly it.
- **Remote pilot in command (RPIC)**: the certificated person directly responsible for, and the final authority on, the flight.
- **Person manipulating the controls**: whoever has their hands on the sticks. They may be uncertificated **only if** they are directly supervised by an RPIC who can take over immediately.
- **Visual observer (VO)**: a person designated by the RPIC to help see and avoid other aircraft and hazards.
- **Control station**: the interface used to control the aircraft (your remote and phone).

## The Remote Pilot Certificate (subpart C)
To be eligible (107.61) you must:
- Be at least **16 years old**.
- Be able to **read, speak, write and understand English** (exceptions can be made for medical reasons, with limitations on the certificate).
- Be in a physical and mental condition that won't interfere with safe operation.
- **Pass the initial knowledge test** (the UAG), or, if you already hold a Part 61 pilot certificate with a current flight review, complete the online training instead.

After you pass, you apply through **IACRA**, the **TSA** does a security background check, and you get a temporary certificate, then the permanent card. The certificate does not expire, but to **exercise its privileges** you must have passed the test or completed **recurrent training within the previous 24 calendar months** (107.65). The recurrent training is free and online.

## Carry and show it (107.7)
You must have your certificate and drone registration available, and show them on request to the **FAA, NTSB, TSA, or any federal, state or local law enforcement officer**. You must also make your drone and any required records available to the FAA for inspection or testing on request.

?? "24 calendar months" means to the end of the month. Pass in March 2027 and you are current through 31 March 2029.
`,k:[['sUA','Small unmanned aircraft: under 55 lb at takeoff including everything on board.'],['RPIC','Remote pilot in command: directly responsible for and the final authority on the operation.'],['107.61 eligibility','16+, English proficiency, physically and mentally fit, pass the knowledge test.'],['107.65','Recurrent knowledge (online training) within the previous 24 calendar months to exercise privileges.'],['107.7','Show certificate and registration on request to the FAA, NTSB, TSA, or law enforcement.']],
q:[['What is the maximum weight of a small unmanned aircraft under Part 107?',['Less than 55 lb at takeoff, including everything on board','Less than 55 lb without payload','Less than 250 g'],0,'An sUA must weigh less than 55 lb at takeoff including payload and anything attached.'],
['What is the minimum age for a Remote Pilot Certificate?',['16','14','18'],0,'Section 107.61 sets the minimum age at 16.'],
['A remote pilot passed the test in June 2027. Through what date are they current?',['30 June 2029','June 2028','1 June 2029'],0,'Recurrency lasts 24 calendar months, ending on the last day of the month.'],
['Who may ask to see your Remote Pilot Certificate?',['The FAA, NTSB, TSA, or any federal, state or local law enforcement officer','Only the FAA','Anyone at the flying site'],0,'Section 107.7 lists the FAA, NTSB, TSA and federal, state or local law enforcement.'],
['An uncertificated friend may fly your drone under Part 107 if:',['You, the RPIC, directly supervise and can immediately take direct control','They have passed TRUST','They stay under 200 ft'],0,'A person manipulating the controls without a certificate must be directly supervised by an RPIC able to take over immediately.'],
['Who does the security background check after you apply for your certificate?',['The TSA','The FBI','The FCC'],0,'The Transportation Security Administration vets applicants before the certificate is issued.']]},

{id:'u3l2',t:'Registration, marking and Remote ID',min:15,area:'reg',b:`
## Registration (14 CFR Part 48)
- Under Part 107, **every** small unmanned aircraft is registered individually in **FAADroneZone**, regardless of weight. It costs **$5 per aircraft** and lasts **three years**.
- You must be **13 or older** to register (someone older registers for younger owners). Drones of **55 lb or more** need traditional aircraft registration under Part 47.
- When you register under Part 107 you enter the aircraft's **Remote ID serial number** (or the broadcast module's serial number).
- You must **mark the registration number on an external surface** of the drone, so it can be seen without tools. (Inside the battery compartment is no longer allowed.)
- Carry the registration certificate (paper or digital) when flying.

## Remote ID (14 CFR Part 89)
Remote ID is like a licence plate for drones: it broadcasts information that the FAA, law enforcement and the public can receive. Since **March 16, 2024** pilots must comply. There are three ways:
1. **Standard Remote ID drone**: Remote ID built in by the manufacturer. It broadcasts from takeoff to shutdown.
2. **Remote ID broadcast module**: an add-on device attached to a drone without built-in Remote ID. Drones using a module must stay within **visual line of sight**.
3. **FAA-Recognized Identification Area (FRIA)**: a defined site (often a model-aircraft club field) where drones without Remote ID may fly, staying within sight and inside the area.

## What is broadcast
- The drone's **identity** (serial number or session ID).
- Its **latitude, longitude, altitude and velocity**.
- The **control station's** location and altitude (or the takeoff location for a module).
- An emergency status indication and a time mark.

## Rules for the pilot
- Before takeoff, the Remote ID must be working. If it fails during flight, **land as soon as practicable**.
- Your registration has to list the correct serial number: update it when you change modules or drones.

!! The DJI Neo 2 has no built-in Remote ID. For Part 107 work it needs a broadcast module (which adds weight to a very light drone) or must fly only at a FRIA.
`,k:[['Part 48','The FAA rule for registering small drones: $5, 3 years, each drone under Part 107.'],['Registration marking','The registration number must be on an external surface of the drone.'],['Part 89','The Remote ID rule (compliance required since March 16, 2024).'],['Standard Remote ID','Remote ID built into the drone, broadcasting from takeoff to shutdown.'],['Broadcast module','An add-on Remote ID device; drones using one must stay within visual line of sight.']],
q:[['How long is a Part 48 drone registration valid?',['Three years','Two years','Five years'],0,'Small UAS registrations cost $5 and are valid for three years.'],
['Where must the registration number appear on a drone?',['On an external surface','Inside the battery compartment','On the remote controller only'],0,'Markings must be visible on an external surface.'],
['A drone using a Remote ID broadcast module must:',['Stay within visual line of sight of the pilot','Stay under 200 ft','Only fly at night'],0,'Broadcast-module operations are limited to visual line of sight.'],
['Your Remote ID stops working mid-flight. What does the rule require?',['Land as soon as practicable','Finish the mission and land','Climb to 400 ft'],0,'If Remote ID fails in flight, the pilot must land as soon as practicable.'],
['Which is NOT part of a Remote ID broadcast?',['The pilot\'s name and phone number','The drone\'s position and altitude','The control station\'s location'],0,'The broadcast includes identity (serial or session ID), position, altitude, velocity, control station location and status, not personal contact details.'],
['Under Part 107, a 120 g drone must be:',['Registered, like every Part 107 drone','Exempt from registration because it is under 250 g','Registered only if flown above 200 ft'],0,'Under Part 107 every aircraft is registered regardless of weight.']]},

{id:'u3l3',t:'The operating limits: altitude, speed, visibility and clouds',min:15,area:'reg',b:`
Section **107.51** sets the hard numbers. Memorize this table: several test questions come straight from it.

| Limit | Value |
|---|---|
| Groundspeed | **87 knots (100 mph)** maximum |
| Altitude | **400 ft above ground level (AGL)**, unless within 400 ft of a structure (see below) |
| Visibility | **3 statute miles** from the control station |
| Clouds | at least **500 ft below** and **2,000 ft horizontally** from clouds |

## The structure exception
You may fly higher than 400 ft AGL if you stay **within a 400-ft radius of a structure** and no higher than **400 ft above the structure's immediate uppermost limit**. Example: inspecting a 600-ft tower, you may fly up to 1,000 ft AGL, but only within 400 ft (horizontally) of the tower.

## Speed is groundspeed
87 knots is measured **over the ground**, not through the air. A strong tailwind can push your groundspeed up even if the drone isn't working hard.

## Daylight and night (107.29)
- You may fly in **daylight** and **civil twilight** (30 minutes before official sunrise to official sunrise, and official sunset to 30 minutes after, in the contiguous US). During civil twilight the drone needs **anti-collision lighting visible for at least 3 statute miles** with a flash rate enough to avoid a collision.
- **Night** flight is allowed if you have completed the updated knowledge test or recurrent training (since April 2021) **and** the drone has those anti-collision lights on. The lights may be dimmed only if that's in the interest of safety (for example, for a law-enforcement operation).

## Visual line of sight (107.31)
With vision unaided by any device except **corrective lenses** (no binoculars, no camera feed), the RPIC, the person manipulating the controls and the VO (if used) must be **able** to see the drone throughout the flight, and either the VO, or the RPIC and person manipulating the controls, must actually do so. They must be able to know its location, determine its attitude, altitude and direction, observe the airspace for other traffic, and make sure it doesn't endanger anyone.

?? A classic question: "You are inspecting a 500-ft tower. What is the highest you may fly?" → **900 ft AGL**, within 400 ft of the tower.
`,k:[['107.51 speed','87 knots (100 mph) groundspeed maximum.'],['107.51 altitude','400 ft AGL, or within 400 ft of a structure up to 400 ft above its top.'],['107.51 visibility','At least 3 statute miles from the control station.'],['107.51 clouds','At least 500 ft below and 2,000 ft horizontally from clouds.'],['Civil twilight','30 minutes before sunrise and 30 minutes after sunset (contiguous US); needs 3-SM anti-collision lighting.']],
q:[['What is the maximum groundspeed under Part 107?',['87 knots (100 mph)','100 knots','60 mph'],0,'Section 107.51 limits groundspeed to 87 knots (100 mph).'],
['You are inspecting a 650-ft tower. What is the maximum altitude you may fly?',['1,050 ft AGL, within 400 ft of the tower','400 ft AGL','650 ft AGL'],0,'Within 400 ft of a structure you may fly up to 400 ft above its uppermost limit: 650 + 400 = 1,050 ft.'],
['What is the minimum flight visibility from the control station?',['3 statute miles','1 statute mile','5 statute miles'],0,'107.51 requires at least 3 SM visibility from the control station.'],
['What cloud clearance does Part 107 require?',['500 ft below and 2,000 ft horizontally','1,000 ft below and 1 mile horizontally','Clear of clouds'],0,'107.51: no less than 500 ft below and 2,000 ft horizontally from a cloud.'],
['What lighting is required during civil twilight?',['Anti-collision lighting visible for at least 3 statute miles','Navigation lights visible for 1 mile','No lighting is required'],0,'107.29 requires anti-collision lights visible for at least 3 SM during civil twilight and at night.'],
['Which device may the pilot use to maintain visual line of sight?',['Corrective lenses (glasses or contacts)','Binoculars','The live camera feed on the screen'],0,'Only corrective lenses are allowed for VLOS; FPV screens and binoculars don\'t count.'],
['In the contiguous US, the morning period of civil twilight is:',['30 minutes before official sunrise until sunrise','1 hour before sunrise until sunrise','Sunrise until 30 minutes after'],0,'Civil twilight in the contiguous US: 30 minutes before sunrise and 30 minutes after sunset.']]},

{id:'u3l4',t:'The pilot in command, visual observers and crew',min:15,area:'reg',b:`
## The RPIC (107.19)
The remote pilot in command must be designated **before or during** the flight, and is **directly responsible for and the final authority** on the operation. The RPIC must:
- Make sure the operation complies with Part 107.
- Be able to direct the drone so it doesn't endanger people or property.
- Make sure there is no **undue hazard** to other people, aircraft or property in the event of a loss of control.

## Visual observers (107.33)
A VO is optional. If you use one:
- The RPIC, the person manipulating the controls and the VO must keep **effective communication** with each other (by voice, radio or phone).
- The VO must be positioned so they can see the drone as 107.31 requires.
- VOs do not need a certificate, but the RPIC should brief them.

## One aircraft at a time (107.35)
A person may not act as RPIC, person manipulating the controls or VO for **more than one** drone at the same time (without a waiver).

## Operating from a moving vehicle (107.25)
You may fly from a moving **land or water vehicle** only over a **sparsely populated area**, and not while carrying property for compensation or hire. You may **not** fly from a moving aircraft. And the vehicle's driver can't be the pilot of the drone.

## Careless or reckless operation (107.23)
- No careless or reckless operation that endangers life or property.
- You may **drop an object** from the drone only if it doesn't create an undue hazard to people or property.

## Hazardous materials (107.36)
A small drone may not carry hazardous materials (such as explosives, flammable liquids or poisonous gases), as defined in transportation law.

## Crew resource management
Using a VO well (agreed callouts, who watches what, what to do if you lose sight) is part of **crew resource management (CRM)**, covered in Unit 7.

?? If a question asks who is responsible for the flight, the answer is the RPIC, even when someone else has their hands on the controls.
`,k:[['107.19','The RPIC is directly responsible for and the final authority on the operation.'],['107.33','VOs are optional; crew must maintain effective communication.'],['107.35','One drone at a time per pilot, operator or observer (without a waiver).'],['107.25','Moving land/water vehicles only over sparsely populated areas; never from a moving aircraft.'],['107.23','No careless or reckless operation; dropping objects only without undue hazard.']],
q:[['Who is the final authority on a Part 107 flight?',['The remote pilot in command','The visual observer','The person manipulating the controls'],0,'107.19 makes the RPIC directly responsible and the final authority.'],
['Under what condition may you fly from a moving car?',['Only over a sparsely populated area, and not carrying property for hire','Anywhere if a VO is in the car','Never'],0,'107.25 allows operation from a moving land or water vehicle only over sparsely populated areas, and not for carrying property for compensation.'],
['May you fly a drone from a moving aircraft under Part 107?',['No','Yes, with a VO','Yes, below 400 ft'],0,'107.25 prohibits operating a small UAS from a moving aircraft.'],
['What must the RPIC and a visual observer maintain?',['Effective communication','The same certificate','A written flight plan'],0,'107.33 requires effective communication between the RPIC, person manipulating the controls and VO.'],
['When may a small drone drop an object?',['When it does not create an undue hazard to people or property','Never','Only over water'],0,'107.23(b) allows dropping objects if it does not create an undue hazard.'],
['How many drones may one remote pilot operate at a time without a waiver?',['One','Two','Three'],0,'107.35 limits a person to one unmanned aircraft at a time.']]},

{id:'u3l5',t:'Pre-flight duties, fitness to fly, alcohol and drugs',min:15,area:'reg',b:`
## Pre-flight familiarization (107.49)
Before flight the RPIC must:
1. Assess the operating environment, considering risks to people and property in the immediate area, including **local weather**, **local airspace and any flight restrictions**, the **location of persons and property** on the surface, and **other ground hazards**.
2. Make sure everyone involved knows the **operating conditions, emergency procedures, contingency procedures, roles and responsibilities**, and potential hazards.
3. Make sure all **control links** between the control station and the aircraft are working properly.
4. If powered by batteries, make sure there is **enough power** to operate for the intended time.
5. Make sure any object attached or carried is **secure** and doesn't adversely affect flight characteristics or controllability.

## Condition for safe operation (107.15)
- No one may operate a drone unless it is in a **condition for safe operation**. Check it before every flight.
- If you know (or have reason to know) of a physical or mental condition that would interfere with safe flight, you may not fly or act as a VO (107.17).

## Alcohol and drugs (107.27, referring to 91.17)
You may not act as a crew member (RPIC, person manipulating the controls, VO):
- Within **8 hours** after consuming any alcoholic beverage ("8 hours bottle to throttle").
- While **under the influence** of alcohol.
- With a **blood alcohol concentration of 0.04% or more**.
- While using any **drug** that affects your faculties in any way contrary to safety.

Also (107.57): a conviction for a federal or state drug offence can lead to denial of an application for up to one year, or suspension or revocation of a certificate. **Refusing** a law-enforcement alcohol test, or refusing to share the results with the FAA, can lead to the same.

> Note the "and": you must satisfy all of these. Eight hours after a drink you may still be under the influence, or above 0.04, so you still can't fly.

?? Over-the-counter drugs count. If a medication's label says "may cause drowsiness" or "do not operate machinery", don't fly.
`,k:[['107.49','Pre-flight: assess weather, airspace, people, hazards; brief the crew; check control links, power and payload security.'],['107.15','The drone must be in a condition for safe operation.'],['8 hours','No flying within 8 hours of drinking any alcohol.'],['0.04%','The blood alcohol level at or above which you may not act as a crew member.'],['107.57','Drug convictions or refusing an alcohol test can lead to denial, suspension or revocation.']],
q:[['How long after drinking alcohol must you wait before acting as a crew member?',['8 hours, and you must also be below 0.04% and not under the influence','8 hours only','12 hours'],0,'91.17 (applied by 107.27) requires 8 hours, a BAC under 0.04, and not being under the influence.'],
['At what blood alcohol concentration may you NOT act as a crew member?',['0.04% or more','0.08% or more','0.02% or more'],0,'The limit is 0.04%, half the typical driving limit.'],
['Which is part of the required pre-flight assessment in 107.49?',['Local weather, airspace and flight restrictions, people on the ground, and ground hazards','Filing a flight plan with the FAA','Calling the nearest tower every time'],0,'107.49 lists the operating environment items the RPIC must assess before flight.'],
['What may happen if you refuse a law-enforcement alcohol test?',['Your certificate application can be denied, or your certificate suspended or revoked','Nothing, since it is only for drivers','You must retake TRUST'],0,'107.57 lets the FAA act on refusals to submit to testing.'],
['Before flight, 107.49 requires making sure that any attached object:',['Is secure and doesn\'t harm flight characteristics or controllability','Weighs under 1 lb','Is registered'],0,'Payloads must be secured and not adversely affect flight.'],
['You took cold medicine labelled "may cause drowsiness". What should you do?',['Not fly until it no longer affects you','Fly, but only for 10 minutes','Have a VO watch you'],0,'Any drug that affects your faculties contrary to safety rules you out as a crew member.']]},

{id:'u3l6',t:'Accident reporting and FAA inspections',min:15,area:'reg',b:`
## When you must report (107.9)
Report to the FAA **within 10 calendar days** of any operation that results in:
1. **Serious injury** to any person, or any **loss of consciousness**; or
2. **Damage to any property, other than the small unmanned aircraft**, if the cost to repair (including materials and labour) **or** the fair market value in the event of total loss is **more than $500**, whichever is lower.

"Serious injury" means level 3 or higher on the Abbreviated Injury Scale (AIS). In plain terms, an injury that needs hospitalization, such as a broken bone requiring surgery or a deep laceration. A scratched hand is not serious; being knocked unconscious always counts.

## How to report
Online through **FAADroneZone** (or by contacting the nearest Flight Standards District Office). Include your name and contact details, certificate number, registration number, location, date and time, the people injured or property damaged, and a description of what happened.

## Damage to the drone itself
Damage to your own drone doesn't count toward the $500 threshold. A destroyed $2,000 drone with nothing else damaged is not reportable.

## The $500 rule in practice
- Repair cost $700, fair market value of the item $300 → the lower number is $300 → **not reportable**.
- A car door dent costing $800 to fix, car worth $15,000 → $800 is lower → **reportable**.

## FAA inspection (107.7)
On request you must make your sUAS, and any records required by Part 107, available to the FAA for **inspection or testing**.

## NTSB
The National Transportation Safety Board investigates aviation accidents. Small drone accidents rarely meet its threshold, but in serious events the NTSB may be involved. Your 107.9 report to the FAA is still required.

?? Two numbers to know cold: **10 days** and **$500**.
`,k:[['107.9','Report within 10 calendar days: serious injury, loss of consciousness, or property damage over $500.'],['Serious injury','Level 3 or higher on the Abbreviated Injury Scale (AIS): needs hospitalization-level care.'],['$500 rule','Repair cost or fair market value, whichever is lower, of property other than the drone.']],
q:[['Within how many days must a reportable accident be reported to the FAA?',['10 calendar days','30 days','24 hours'],0,'107.9 requires a report within 10 calendar days.'],
['Your drone hits a parked car: repair estimate $650, the car is worth $12,000. Must you report?',['Yes, because the lower figure ($650) is over $500','No, the car is still drivable','No, only injuries are reportable'],0,'The test is repair cost or fair market value, whichever is lower; $650 exceeds $500.'],
['Your $1,500 drone is destroyed in a crash, and nothing else is damaged. Is it reportable?',['No, damage to the drone itself does not count','Yes, because it is over $500','Yes, within 30 days'],0,'Only damage to property other than the small UAS counts toward the threshold.'],
['A person is briefly knocked unconscious by a drone. Is it reportable?',['Yes, any loss of consciousness is reportable','Only if they go to hospital','No'],0,'Loss of consciousness is always reportable under 107.9.'],
['A drone damages a fence: repair $800, but the old fence\'s fair market value is $400. Reportable?',['No, the lower figure ($400) is under $500','Yes, repair is over $500','Yes, all fence damage is reportable'],0,'Use whichever is lower: here $400, which is under the $500 threshold.']]},

{id:'u3l7',t:'Airspace rules inside Part 107',min:15,area:'reg',b:`
Unit 5 teaches you to read airspace on a chart. Here are the **rules** in Part 107 that apply to it.

## Controlled airspace (107.41)
You may not operate in **Class B, Class C or Class D airspace**, or **within the lateral boundaries of the surface area of Class E airspace designated for an airport**, unless you have **prior authorization from Air Traffic Control (ATC)**.
- The fast way is **LAANC**: near-real-time authorization up to the altitudes shown on the **UAS Facility Maps**, through FAA-approved apps.
- Otherwise, request authorization through **FAADroneZone** (it takes longer).
- Class E that starts at 700 or 1,200 ft AGL is controlled airspace too, but because Part 107 flights stay at or below 400 ft, you will normally be below it and don't need authorization there.
- **Class G** needs no authorization.

## Airports (107.43)
You may not operate in a way that **interferes with operations and traffic patterns** at any airport, heliport or seaplane base. Even in Class G near a small uncontrolled airfield, stay clear of the runways and the approach and departure paths, and give way.

## Prohibited and restricted areas (107.45)
You may not operate in **prohibited or restricted areas** unless you have permission from the **using or controlling agency**, as appropriate.

## Flight restrictions and NOTAMs (107.47)
You must comply with **Temporary Flight Restrictions** issued by NOTAM (Notice to Air Missions) under the sections of Part 91 that create them (disasters, presidential movements, space operations, major sporting events and others), and with **special security instructions**.

## Right of way (107.37)
- Yield the right of way to **all aircraft, airborne vehicles and launch and reentry vehicles**.
- You may not pass over, under or ahead of another aircraft unless well clear.
- You may not operate so close to another aircraft as to create a **collision hazard**.

?? A question may describe a drone flight 5 miles from a towered airport. The answer depends on whether that spot is inside the airport's Class D (needs ATC authorization) or outside it in Class G (does not). Read the chart.
`,k:[['107.41','Authorization from ATC before flying in Class B, C, D or surface Class E airspace.'],['107.43','Do not interfere with airport operations or traffic patterns.'],['107.45','No flying in prohibited or restricted areas without the controlling agency\'s permission.'],['107.47','Comply with NOTAMs and TFRs.'],['107.37','Yield right of way to all aircraft; never create a collision hazard.']],
q:[['In which airspace do you need ATC authorization under Part 107?',['Class B, C, D and the surface area of Class E for an airport','Only Class B','Class G'],0,'107.41 requires prior ATC authorization in B, C, D and surface-area Class E.'],
['What is LAANC?',['Near-real-time airspace authorization through approved apps','A type of Remote ID module','A weather report'],0,'Low Altitude Authorization and Notification Capability gives quick ATC authorizations up to UAS Facility Map altitudes.'],
['A crewed helicopter approaches your drone at low altitude. What does Part 107 require?',['Yield right of way and keep well clear','Hold position, since the drone was there first','Climb above it'],0,'107.37: the drone yields to all aircraft.'],
['Who can give permission to fly in a restricted area?',['The using or controlling agency','Any ATC facility','The nearest airport manager'],0,'107.45 requires permission from the using or controlling agency.'],
['Do you need authorization for Class E airspace that begins at 700 ft AGL when flying at 300 ft?',['No, you are in the Class G below it','Yes, always','Only at night'],0,'Class E starting at 700 ft AGL is above you; the airspace from the surface to 700 ft is Class G.','air']]},

{id:'u3l8',t:'Putting it together: regulation scenarios',min:15,area:'reg',b:`
The test rarely asks "what does 107.51 say". It describes a situation and asks what's legal. Work through these the way you will on test day.

## Scenario 1: the sunrise shoot
You want a sunrise run at 6:40 a.m.; official sunrise is 7:00. That is **civil twilight** (the 30 minutes before sunrise). Legal **if** the drone has anti-collision lighting visible for 3 statute miles. Without lights: wait until 7:00.

## Scenario 2: the tall cell tower
A client wants close inspection photos of a 450-ft cell tower in Class G. Within 400 ft of the tower you may climb to **850 ft AGL**. You still need 3 SM visibility and cloud clearance, and to stay within visual line of sight.

## Scenario 3: the friend on the sticks
Your friend (no certificate) wants to fly during a paid shoot. Allowed **only** if you are the RPIC, directly supervising, and **able to take over immediately** (for example, with a buddy-box setup or standing right beside them and able to take the controller).

## Scenario 4: the morning after
Your last drink was at 10 p.m. A shoot is at 7 a.m. That's 9 hours, so the 8-hour rule is met, but you also need to be **below 0.04** and **not under the influence**. If you feel any effect, you can't fly.

## Scenario 5: the lost drone
The drone flies away and drops into a parking lot, cracking a windshield: replacement $420. Reportable? The lower of repair cost and fair market value is under $500, and nobody was hurt → **no FAA report required**. (You still owe the owner for the damage.)

## Scenario 6: the boat shot
Filming from a moving boat on a busy lake beach area? Moving water vehicles are allowed **only over sparsely populated areas**. A crowded beach isn't one.

## How to attack test questions
1. Find the **rule** the question is really about (speed, altitude, airspace, people, reporting).
2. Look for the **numbers**: 400 ft, 87 knots, 3 SM, 500/2,000 ft, 10 days, $500, 24 months, 8 hours, 0.04.
3. Eliminate answers that use the right number in the wrong rule.

?? Test answers are written so two look plausible. The difference is usually one word: "and" vs "or", "groundspeed" vs "airspeed", "AGL" vs "MSL".
`,k:[['Scenario method','Identify the rule, find the numbers, eliminate the near-misses.'],['Key numbers','400 ft · 87 kt · 3 SM · 500/2,000 ft · 10 days · $500 · 24 months · 8 hours · 0.04%']],
q:[['Official sunset is 5:10 pm. Until what time may you fly without night authorization, and what do you need after 5:10?',['Until 5:40 pm (civil twilight), with 3-SM anti-collision lighting after sunset','Until 5:10 pm only','Until 6:10 pm, no lights needed'],0,'Civil twilight ends 30 minutes after sunset; during it you need 3-SM anti-collision lighting. After that it is night, which also needs the updated training and lights.'],
['A drone damages a mailbox: repair $90. Nobody was hurt. Is an FAA report required?',['No','Yes, within 10 days','Yes, within 30 days'],0,'Property damage must exceed $500 (lower of repair or value) to be reportable.'],
['Your last drink was 7 hours before a shoot and you feel fine. May you fly?',['No, 8 hours have not passed','Yes, if your BAC is under 0.04','Yes, with a VO'],0,'All three conditions apply; 7 hours fails the 8-hour rule.'],
['Which flight requires ATC authorization?',['Flying at 200 ft inside the surface area of a Class D airport','Flying at 300 ft under a Class E floor of 700 ft AGL','Flying at 400 ft in Class G'],0,'Class D needs prior ATC authorization; Class G below a 700-ft Class E floor does not.'],
['What is the maximum altitude 300 ft (horizontally) from a 200-ft building?',['600 ft AGL','400 ft AGL','200 ft AGL'],0,'Within 400 ft of a structure you may fly up to 400 ft above its top: 200 + 400 = 600 ft.']]}
]});
