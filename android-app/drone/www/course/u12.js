COURSE.push({id:'u12',icon:'🛡️',title:'Safety, Security & the Future',track:'Degree level',blurb:'Safety management systems, risk assessment, human factors, BVLOS and Part 108, UTM and Remote ID, cybersecurity and counter-drone, privacy and insurance.',lessons:[
{id:'u12l1',t:'Safety management systems (SMS)',min:15,b:`
Airlines and drone companies run safety the same way: through a **safety management system (SMS)**, a formal, organization-wide approach to managing risk. UND's UAS operations degree, for example, teaches aviation safety and SMS as core subjects.

## The four pillars
1. **Safety policy**: leadership's commitment, responsibilities, and how safety decisions are made.
2. **Safety risk management (SRM)**: identify hazards, assess risk, put controls in place.
3. **Safety assurance (SA)**: check the controls work: audits, data, incident reports, trend monitoring.
4. **Safety promotion**: training, communication, and a culture where people report problems.

## Hazard vs risk
- A **hazard** is a condition that could cause harm (power lines near the route, a swollen battery, gusty wind).
- **Risk** is the combination of how **likely** harm is and how **severe** it would be.

## The risk matrix
| Likelihood ↓ / Severity → | Negligible | Minor | Major | Hazardous | Catastrophic |
|---|---|---|---|---|---|
| Frequent | Medium | High | High | High | High |
| Probable | Low | Medium | High | High | High |
| Remote | Low | Low | Medium | High | High |
| Extremely remote | Low | Low | Low | Medium | High |

High risks must be reduced (mitigated) or the operation doesn't go ahead.

## Mitigation hierarchy
From most to least effective: **eliminate** the hazard (fly somewhere else), **substitute** (a lighter drone), **engineering controls** (propeller guards, parachutes, geofencing), **administrative controls** (procedures, training, checklists), **personal protective equipment**.

## Just culture
People must feel safe to report mistakes and near misses without blame for honest errors, while reckless behaviour is still addressed. Most safety lessons come from near misses, not accidents.

## For a one-person operation
A personal SMS is simple: a written safety policy, a pre-flight risk assessment, checklists, a log of incidents and near misses, and a monthly review of what you learned.
`,k:[['SMS','Safety management system: policy, risk management, assurance and promotion.'],['Hazard','A condition that could cause harm.'],['Risk','Likelihood combined with severity.'],['Mitigation hierarchy','Eliminate, substitute, engineering, administrative, PPE.'],['Just culture','Reporting honest errors without blame while addressing recklessness.']],
q:[['What are the four pillars of an SMS?',['Policy, risk management, assurance, promotion','Plan, fly, land, log','People, aircraft, weather, airspace'],0,'Safety policy, safety risk management, safety assurance and safety promotion.'],
['Risk is a combination of:',['Likelihood and severity','Speed and altitude','Weight and balance'],0,'Risk = how likely harm is × how bad it would be.','ops'],
['Which control is most effective?',['Eliminating the hazard','A warning sign','A checklist'],0,'Removing the hazard entirely beats procedures and warnings.']]},

{id:'u12l2',t:'Risk assessment: SORA and operational risk',min:15,b:`
For complex operations (BVLOS, over people, heavy drones), regulators use structured risk assessments.

## SORA
The **Specific Operations Risk Assessment**, developed by the international group JARUS and used across Europe and elsewhere, works in steps:
1. Describe the **concept of operations (ConOps)**: what, where, how.
2. Determine the **ground risk**: drone size and energy, and how many people are below (controlled area, sparsely populated, populated, gatherings).
3. Apply **ground risk mitigations**: parachutes, flying over controlled areas, emergency response plans.
4. Determine the **air risk**: how likely you are to meet crewed aircraft (based on airspace and altitude).
5. Apply **strategic and tactical mitigations**: airspace structure, detect and avoid, visual observers.
6. Arrive at a **SAIL** (specific assurance and integrity level), which sets how much evidence and robustness the operator must show.

The FAA uses its own risk-based methods in waivers and in the proposed Part 108, but the ideas are similar.

## Ground risk ideas you can use now
- **Kinetic energy** = ½ × mass × velocity². A 1 kg drone at 20 m/s carries 200 J; a 0.15 kg drone at 10 m/s, 7.5 J. Lighter and slower is safer.
- Flying over a **controlled area** (where only participants are present) drastically reduces ground risk.

## Air risk ideas
- Most crewed aircraft fly above 500 ft, except near airports, helicopters, agricultural planes, medical flights and military low-level routes.
- Remote ID and electronic conspicuity help others see drones, and help drones see others.

## Writing a safety case for a waiver
Describe the hazards, then show your mitigations: technology (geofencing, parachute, DAA), procedures (VOs, checklists, emergency plans), people (training, experience), and limits (area, altitude, time of day).
`,k:[['SORA','Specific Operations Risk Assessment by JARUS.'],['ConOps','Concept of operations: what, where and how you will fly.'],['SAIL','Specific assurance and integrity level from a SORA.'],['Kinetic energy','½ × mass × velocity²; key to ground risk.'],['Controlled ground area','An area where only participants are present.']],
q:[['If a drone\'s speed doubles, its kinetic energy:',['Quadruples','Doubles','Stays the same'],0,'KE depends on velocity squared.'],
['In SORA, which step comes first?',['Describe the concept of operations','Choose the SAIL','Buy insurance'],0,'Everything starts from a clear ConOps.'],
['Flying only over a controlled ground area reduces:',['Ground risk','Air risk only','Battery use'],0,'With only participants below, the risk to uninvolved people drops sharply.']]},

{id:'u12l3',t:'Human factors: why pilots make mistakes',min:15,b:`
Most accidents involve human factors. University programmes teach them in depth (UND lists human factors and crew resource management as core coursework).

## HFACS
The **Human Factors Analysis and Classification System** looks at accidents in four layers:
1. **Unsafe acts**: errors (skill-based slips, decision errors, perceptual errors) and violations (breaking rules).
2. **Preconditions**: fatigue, poor communication, glare, distraction.
3. **Unsafe supervision**: poor planning, inadequate training, known problems not fixed.
4. **Organizational influences**: culture, schedules, budget pressure.

The **Swiss cheese model** (James Reason): each layer has holes; an accident happens when holes line up. Good safety adds layers and shrinks holes.

## The "Dirty Dozen"
A list from aviation maintenance that fits drone ops well: lack of communication, complacency, lack of knowledge, distraction, lack of teamwork, fatigue, lack of resources, pressure, lack of assertiveness, stress, lack of awareness, and norms (accepted bad habits).

## Automation
- **Automation complacency**: trusting tracking or RTH so much that you stop monitoring.
- **Mode confusion**: not knowing which mode the drone is in (Sport vs Normal; tracking vs manual).
- **Skill fade**: relying on automation erodes manual skills. Keep practising manual flying.

## Screens and attention
FPV and phone screens narrow attention (tunnel vision). The drone may be fine on screen while a helicopter approaches outside your view. Look up regularly, and use a VO.

## Workload curves
Performance rises with arousal up to a point, then falls (the Yerkes–Dodson curve). Too relaxed = complacent; too stressed = overloaded. Checklists and planning keep you in the middle.
`,k:[['HFACS','Human Factors Analysis and Classification System: unsafe acts, preconditions, supervision, organization.'],['Swiss cheese model','Accidents happen when holes in several defensive layers line up.'],['Automation complacency','Over-trusting automation and failing to monitor it.'],['Mode confusion','Not knowing which mode the automation is in.'],['Dirty Dozen','Twelve common human-factor causes of errors.']],
q:[['In the Swiss cheese model, an accident happens when:',['Holes in several defensive layers line up','One person makes any mistake','The weather is bad'],0,'Multiple weaknesses aligning allow an accident to pass through all defences.'],
['Trusting automated tracking so much that you stop watching the drone is:',['Automation complacency','Mode confusion','Hyperventilation'],0,'Complacency is failing to monitor automation.','ops'],
['Which HFACS layer includes inadequate training?',['Unsafe supervision','Unsafe acts','Preconditions'],0,'Training and planning shortfalls sit in the supervision layer.']]},

{id:'u12l4',t:'BVLOS, Part 108, UTM and the future airspace',min:15,b:`
## Beyond visual line of sight (BVLOS)
Most of the big future uses (delivery, long inspections, emergency response, agriculture) need drones to fly beyond the pilot's sight. Today BVLOS needs a **Part 107 waiver** (or other FAA approval) with a strong safety case.

## Part 108 (proposed)
- The FAA and TSA published a **proposed rule (Part 108)** on **August 7, 2025** to make BVLOS operations routine, with approvals held by **organizations** (permits or certificates) rather than individual waivers, plus security requirements.
- The FAA reopened comments in early 2026 on right-of-way and electronic conspicuity, and sent the final rule for White House review on **July 10, 2026**. That review ended on **December 22, 2026** ("consistent with change", meaning the text was changed during review).
- **As of January 2027, the final rule has not been published in the Federal Register and nothing in Part 108 is in effect.** Publication could come soon, and a new rule normally takes effect some time after it is published. Until then, BVLOS still goes through waivers and exemptions. Expect the details to differ from the proposal.

## UTM (UAS traffic management)
A system of digital services where drone operators share flight intent and positions, get strategic deconfliction from other drones, and receive airspace information, with the FAA setting the rules. LAANC is an early piece of it. Remote ID is another.

## Detect and avoid
For BVLOS, drones need ways to stay clear of crewed aircraft: onboard sensors (radar, cameras), ground-based radar networks, or receiving broadcasts (ADS-B In) from other aircraft. Note that drones under Part 107 may **not** transmit ADS-B Out (that's for crewed aircraft) unless authorized.

## Advanced air mobility (AAM)
Electric air taxis (eVTOLs) and cargo drones. Purdue's UAS major prepares students for "UAS and advanced air mobility" careers. The airspace of the 2030s will mix crewed, uncrewed and piloted-eVTOL traffic.

## Dock-based drones
Drones that live in weatherproof docks and launch automatically for inspections, security patrols or first response, supervised remotely. They depend on BVLOS approvals.

> For a second career, BVLOS-related skills (risk assessment, safety cases, remote operations, data management) are where demand is growing fastest.
`,k:[['BVLOS','Beyond visual line of sight; currently needs a waiver or exemption.'],['Part 108','Proposed FAA BVLOS rule (NPRM August 2025); final rule cleared White House review Dec 22, 2026 but is not published or in effect as of January 2027.'],['UTM','UAS traffic management: digital services for sharing intent and deconflicting drones.'],['ADS-B Out','Aircraft position broadcast; Part 107 drones may not transmit it unless authorized.'],['AAM','Advanced air mobility: eVTOL air taxis and cargo drones.']],
q:[['As of January 2027, how are BVLOS operations approved?',['Through waivers or exemptions; Part 108 is not yet in effect','Under Part 108 certificates','They are banned completely'],0,'Part 108 has not been published as a final rule or taken effect; BVLOS still uses waivers and exemptions.'],
['May a Part 107 drone transmit ADS-B Out?',['No, not unless authorized','Yes, always','Only at night'],0,'107.53 prohibits ADS-B Out transmission by small UAS unless otherwise authorized.','reg'],
['What is UTM?',['A framework of digital services to manage drone traffic','A type of motor','A camera mode'],0,'UAS traffic management shares flight intent and deconflicts drones.']]},

{id:'u12l5',t:'Cybersecurity, counter-UAS, privacy and insurance',min:15,b:`
## Cybersecurity
Drones are flying computers with radios. Risks include:
- **Link hijacking** on unencrypted links, **GPS spoofing and jamming**, malicious firmware, and **data leaks** (flight logs and imagery sent to servers).
- Defences: encrypted links, signed firmware, keeping software updated, local data modes, strong account security, and choosing vetted equipment for sensitive work.
- Federal agencies and grant recipients face buying rules (for example, the Defense Department's **Blue UAS** list of vetted drones). The FCC's December 2025 Covered List action blocks new foreign-made drone models from US sale; earlier-approved models stay legal.

## Counter-UAS (C-UAS)
Detecting and defeating unwanted drones at airports, prisons, stadiums and military sites.
- **Detection**: radar, radio-frequency scanners, cameras, acoustic sensors, and Remote ID receivers.
- **Mitigation** (jamming, spoofing, nets, capture drones) is legally limited in the US to certain federal agencies under specific authority. Private citizens may not jam or shoot down drones: it's illegal.

## Privacy and data ethics
- Collect only what you need, store it securely, and delete what you don't need.
- Clients' imagery belongs in your contracts: who owns it, how long you keep it, who can see it.
- Be transparent with people being filmed.

## Insurance
- **Liability insurance** covers damage or injury to others; many clients require $1 million or more.
- **Hull insurance** covers your own drone and gear.
- Options: annual policies, or on-demand insurance by the hour or day through apps.

## Professional organizations
- **AUVSI** (Association for Uncrewed Vehicle Systems International) for industry news and certifications.
- **AMA** (Academy of Model Aeronautics), a recreational community-based organization.
- Local drone pilot groups and FAAST (FAA Safety Team) seminars.
`,k:[['GPS spoofing','Faking satellite signals to mislead a drone\'s position.'],['Blue UAS','The Defense Department\'s list of vetted drones for government use.'],['Counter-UAS','Systems to detect and defeat unwanted drones; mitigation is limited to authorized federal agencies.'],['Liability vs hull insurance','Damage to others vs damage to your own equipment.'],['AUVSI','Association for Uncrewed Vehicle Systems International.']],
q:[['May a private citizen jam a drone flying over their property?',['No, jamming is illegal for private citizens','Yes, on their own property','Yes, with a VO'],0,'Radio jamming is illegal; drone mitigation is limited to authorized federal agencies.'],
['Which insurance covers damage your drone causes to someone else\'s car?',['Liability insurance','Hull insurance','Health insurance'],0,'Liability covers harm to others; hull covers your own equipment.'],
['Which is a defence against cyber risks for drones?',['Keeping firmware updated and using encrypted links','Flying higher','Using bigger batteries'],0,'Updated, signed software and encrypted links reduce cyber risk.']]}
]});
