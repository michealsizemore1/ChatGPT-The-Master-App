COURSE.push({id:'u9',icon:'🌀',title:'How Drones Fly: Aerodynamics',track:'Degree level',blurb:'Forces of flight, how propellers make thrust, multirotor dynamics, fixed-wing and VTOL designs, and dangerous states like vortex ring.',lessons:[
{id:'u9l1',t:'The four forces and how lift works',min:15,b:`
Every aircraft, crewed or not, balances four forces:
- **Lift** (up), opposing **weight** (down).
- **Thrust** (forward), opposing **drag** (backward).

In steady, unaccelerated flight, lift equals weight and thrust equals drag.

## How a wing (or propeller blade) makes lift
A wing deflects air downward. By Newton's third law, the air pushes the wing up. The shape (an **airfoil**) and its **angle of attack** make the air flow faster over the top. By Bernoulli's principle, faster flow means lower pressure. Both explanations describe the same physics.

## The lift equation
**L = ½ ρ V² S C_L**
- **ρ (rho)**: air density. Thinner air (high, hot, humid) means less lift.
- **V**: airspeed. Lift grows with the **square** of speed: double the speed, four times the lift.
- **S**: wing (or blade) area.
- **C_L**: lift coefficient, set by the airfoil shape and angle of attack.

Drag follows a similar equation with a drag coefficient.

## Types of drag
- **Parasite drag**: from the shape and surfaces pushing through the air; grows with speed squared.
- **Induced drag**: the cost of making lift (wingtip vortices); largest at low speed and high angle of attack.
- Total drag is lowest at one speed, the speed for **best endurance or range** on fixed-wing aircraft.

## Angle of attack and stall
Angle of attack is the angle between the wing's chord line and the oncoming air. Lift increases with angle of attack until the **critical angle** (often about 15–18°), when airflow separates from the top surface and lift collapses: a **stall**.

## Why this matters for drones
Propeller blades are spinning wings. Everything above (density, speed squared, angle of attack, stall) explains why props, motors and batteries behave the way they do, especially at altitude or in heat.
`,k:[['Four forces','Lift, weight, thrust and drag.'],['Lift equation','L = ½ ρ V² S C_L: depends on density, speed squared, area and lift coefficient.'],['Parasite drag','Drag from shape and surface; grows with speed squared.'],['Induced drag','Drag from producing lift; highest at low speed and high angle of attack.'],['Critical angle of attack','The angle where airflow separates and the wing stalls.']],
q:[['If airspeed doubles (all else equal), lift becomes:',['Four times as great','Twice as great','Half'],0,'Lift is proportional to velocity squared.'],
['Which drag is highest at low speed and high angle of attack?',['Induced drag','Parasite drag','Skin friction only'],0,'Induced drag comes from producing lift and peaks at low speed.'],
['What happens when a wing exceeds its critical angle of attack?',['Airflow separates and the wing stalls','Lift doubles','Drag disappears'],0,'Beyond the critical angle, flow separation causes a stall.'],
['How does lower air density affect lift?',['It reduces lift','It increases lift','No effect'],0,'ρ is in the lift equation: thinner air gives less lift.']]},

{id:'u9l2',t:'Propellers and thrust',min:15,b:`
## A propeller is a rotating wing
Each blade is an airfoil. Because the tip moves much faster than the root, blades are **twisted**: steep near the hub, flatter at the tip, so each section meets the air at a useful angle.

## Diameter and pitch
Props are described by **diameter × pitch**, for example 5×4.5 inches.
- **Diameter**: bigger props move more air more slowly, which is more **efficient** for hovering (longer flight times) but slower to change speed.
- **Pitch**: how far the prop would move forward in one turn through a solid medium. Higher pitch = more speed, more power drawn.
- More **blades** (3 vs 2) give more thrust from a smaller diameter but less efficiency.

## Momentum theory: why big props hover efficiently
Hover thrust comes from accelerating a column of air downward. The power needed for a given thrust falls as the area the propeller sweeps grows. In ideal terms, **hover power ∝ T^1.5 / √(ρA)**. Double the disc area and the ideal power for the same thrust drops by about 30%. That's why efficient long-endurance drones have big, slow props, and racing drones have small, fast ones.

## Disc loading
**Disc loading** = weight ÷ total propeller disc area. Low disc loading (big props, light drone) = efficient hover, gentle downwash. High disc loading = more power, more noise, stronger downwash.

## Tip speed and noise
Noise rises sharply with tip speed. Small drones spin small props very fast, which is why they whine. Quieter designs use larger, slower, more blades or special tip shapes.

## Prop damage
A chip or bend changes the airfoil and balance. It causes vibration that the IMU feels as noise: poor stabilization, "jello" in video, hot motors, and possibly a crash. Replace damaged props; don't straighten them.
`,k:[['Diameter × pitch','How props are sized: width of the disc and forward travel per revolution.'],['Blade twist','Blades are steeper near the hub and flatter at the tip so each section works efficiently.'],['Disc loading','Aircraft weight divided by total propeller disc area.'],['Momentum theory','Thrust from accelerating air; bigger disc area gives more efficient hover.']],
q:[['Why are long-endurance drones fitted with large, slow propellers?',['Larger disc area hovers more efficiently','Large props are cheaper','They are quieter at high RPM'],0,'Momentum theory: more disc area means less power for the same thrust.'],
['Why are propeller blades twisted?',['The tip moves faster than the root, so twist keeps a useful angle along the blade','For looks','To make them stronger only'],0,'Twist matches the blade angle to the local speed along its length.'],
['A chipped propeller mainly causes:',['Vibration, poor stabilization and hot motors','Better efficiency','No change'],0,'Damage unbalances the prop and spoils its airfoil.']]},

{id:'u9l3',t:'Multirotor dynamics',min:15,b:`
## Six degrees of freedom
An aircraft can move along three axes (forward/back, left/right, up/down) and rotate about three (roll, pitch, yaw). A quadcopter has only **four** inputs (motor speeds), so it is **underactuated**: it can't move sideways without tilting. To go forward it must pitch down.

## Mixing
The flight controller converts "roll, pitch, yaw, throttle" requests into four motor speeds through a **motor mixer**. For an X quad:
- Throttle: all four motors together.
- Roll: left pair vs right pair.
- Pitch: front pair vs rear pair.
- Yaw: clockwise pair vs counter-clockwise pair.

## Yaw is the weakest axis
Yaw relies on the small difference in motor **torque**, not thrust, so yaw authority is low. A quad turns slowly compared with how quickly it rolls or pitches, and a motor near its limit may not have spare torque for yaw.

## Saturation
If one motor is already at full speed (heavy load, strong wind, low battery), the controller can't increase it further. Good controllers prioritise staying level over yaw or climb. That's why heavy, windy or cold flights can feel "mushy".

## Hexacopters and octocopters
More motors give more lift and **redundancy**: some hexacopters and octocopters can keep flying (and land) after losing one motor. A quadcopter can't.

## Translational lift
As a multirotor moves forward, its rotors meet "fresh" air rather than recirculated downwash, so they work more efficiently. Many multirotors are slightly more efficient at moderate forward speed than in a hover.

## Ground effect
Within about one rotor diameter of the ground, downwash is restricted, so the rotors get extra lift. It makes landings bouncy and takeoffs feel "floaty".
`,k:[['Underactuated','Having fewer independent inputs than degrees of freedom; a quad must tilt to move sideways.'],['Motor mixer','Converts roll, pitch, yaw and throttle commands into individual motor speeds.'],['Motor saturation','A motor at its limit, leaving no reserve for control.'],['Translational lift','Better rotor efficiency in forward flight from meeting undisturbed air.'],['Redundancy','Spare motors (hex/octo) that allow continued flight after a failure.']],
q:[['Why must a quadcopter tilt to move sideways?',['It is underactuated: four motor inputs can\'t produce sideways force directly','To help the camera','The GPS requires it'],0,'All thrust points along the body axis; tilting redirects some of it horizontally.'],
['Which axis of a quadcopter usually has the least control authority?',['Yaw','Roll','Pitch'],0,'Yaw relies on small torque differences, not thrust differences.'],
['Which design may survive a single motor failure?',['A hexacopter or octocopter','A standard quadcopter','Any drone under 250 g'],0,'Extra motors give redundancy.']]},

{id:'u9l4',t:'Fixed-wing, VTOL and other designs',min:15,b:`
## Fixed-wing drones
- A wing provides lift, a propeller provides thrust, and **control surfaces** steer: **ailerons** (roll), **elevator** (pitch) and **rudder** (yaw). Some use combined surfaces: **elevons** on flying wings, **ruddervators** on V-tails.
- **Much more efficient** than multirotors: flights of an hour or more, covering large areas. Ideal for mapping farms, pipelines and coastlines.
- They need forward speed to fly (they **stall** if too slow), need space to launch (hand launch, catapult or runway) and land, and **can't hover**.

## VTOL (vertical takeoff and landing) hybrids
- Combine hover rotors for takeoff and landing with a wing for cruise.
- Types: **quadplane** (separate lift rotors and a pusher prop), **tilt-rotor** or **tilt-wing** (rotors tilt from vertical to horizontal), **tail-sitter** (the whole aircraft stands on its tail and tips over).
- The tricky part is the **transition** between hover and wing-borne flight.

## Single-rotor helicopters
Large main rotor plus a tail rotor. Efficient for heavy lifting (big disc area) and long hovers, but mechanically complex (swashplate, cyclic and collective pitch).

## Other uncrewed systems
The "uncrewed and autonomous systems" field includes ground robots, surface vessels, underwater vehicles and spacecraft. University programmes (Embry-Riddle's master's in uncrewed and autonomous systems engineering, for example) cover all of them, because the core ideas (sensors, control, autonomy, communication) are shared.

## Choosing a platform
| Need | Best fit |
|---|---|
| Close-up filming, hovering, tight spaces | Multirotor |
| Large-area mapping, long endurance | Fixed-wing |
| Long range but no runway | VTOL hybrid |
| Heavy lift and long hover | Helicopter or large multirotor |
`,k:[['Ailerons, elevator, rudder','Fixed-wing control surfaces for roll, pitch and yaw.'],['Elevons','Combined aileron and elevator surfaces on flying wings.'],['VTOL hybrid','Aircraft that takes off vertically and cruises on a wing.'],['Transition','Switching between hover and wing-borne flight on a VTOL.'],['Tail-sitter','A VTOL that stands on its tail to take off and tips over to cruise.']],
q:[['Which platform is best for mapping a 500-acre farm quickly?',['A fixed-wing or VTOL drone','A palm-sized quadcopter','A tethered drone'],0,'Wings give far better endurance and coverage.'],
['What is the main limitation of a fixed-wing drone?',['It can\'t hover and needs speed to stay airborne','It can only fly indoors','It has no camera'],0,'A wing needs airflow; below stall speed it can\'t fly.'],
['Which control surface controls roll on a fixed-wing aircraft?',['Ailerons','Rudder','Elevator'],0,'Ailerons roll the aircraft; elevator pitches; rudder yaws.']]},

{id:'u9l5',t:'Dangerous states: vortex ring, wind limits and icing',min:15,b:`
## Vortex ring state (VRS)
When a multirotor descends **straight down quickly** into its own downwash, the rotors end up recirculating that air. Lift suddenly drops, the drone shakes, and it can fall rapidly. Adding throttle can make it worse.
- **Avoid**: descend slowly, or descend at an angle while moving forward so the rotors meet clean air.
- **Recover**: move **sideways or forward** out of the column of disturbed air, then arrest the descent.
- This is why many drones limit vertical descent speed (often about 3 m/s in normal modes).

## Wind limits
- A drone can only fly into a wind slower than its top airspeed, and it needs margin for gusts and the trip home.
- Manufacturers give a **maximum wind resistance** (for example, "Level 5", 8–10.7 m/s, about 18–24 mph). Small drones have lower limits. Treat it as an absolute maximum, not a target.
- Strong wind costs battery quickly. A headwind on the way home can mean a forced landing short of the home point.

## Icing
Ice builds on propellers in **visible moisture at or below freezing** (fog, drizzle, clouds). Even a thin layer ruins the airfoil and adds weight. Small drones have no protection: don't fly in freezing fog or freezing drizzle.

## Cold soak and batteries
Batteries lose power and can sag suddenly in the cold. Keep them warm until flight, hover for a minute to warm them under load, and keep flights short.

## Heat
Hot weather means higher density altitude (less thrust) and hotter motors and batteries. Many drones throttle power or warn about overheating. Give them shade and cool-down time between flights.

> Every one of these states is about margins: thrust, battery, and control authority. Good pilots fly with the margin in hand, not used up.
`,k:[['Vortex ring state','Loss of lift when a rotorcraft descends vertically into its own downwash.'],['VRS recovery','Move sideways or forward into clean air, then stop the descent.'],['Maximum wind resistance','The manufacturer\'s stated wind limit; a maximum, not a target.'],['Icing conditions','Visible moisture at or below freezing; ice ruins propeller lift.']],
q:[['What causes vortex ring state?',['Descending vertically and quickly into the drone\'s own downwash','Flying too high','Strong crosswind at altitude'],0,'Fast vertical descents recirculate the rotor wash and cut lift.'],
['How do you recover from vortex ring state?',['Move sideways or forward into clean air','Add full throttle and descend','Turn off the motors'],0,'Moving out of the disturbed air column restores lift.'],
['When can propeller icing occur?',['In visible moisture at or below freezing','Only above 10,000 ft','Only at night'],0,'Ice forms when supercooled water droplets hit the props.','wx']]}
]});
