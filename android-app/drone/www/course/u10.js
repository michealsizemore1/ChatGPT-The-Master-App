COURSE.push({id:'u10',icon:'🔧',title:'Inside the Drone: Systems Engineering',track:'Degree level',blurb:'Motors and ESCs, battery energy math, sensors, flight control and PID loops, state estimation, radio links, autonomy and open-source flight software.',lessons:[
{id:'u10l1',t:'Propulsion: brushless motors and ESCs',min:15,b:`
## Brushless DC motors (BLDC)
Almost every drone uses brushless motors: permanent magnets on the spinning **bell** (outrunner) and copper coils on the fixed **stator**. With no brushes to wear out, they're efficient, powerful and durable.
- **KV rating**: RPM per volt with no load. A 2,300 KV motor on 4 V spins about 9,200 RPM unloaded. **Low KV** motors turn big props slowly (efficient, high torque); **high KV** motors spin small props fast (racing).
- **Stator size** (e.g. "2207" = 22 mm wide, 7 mm tall) indicates power and torque.

## Electronic speed controllers (ESCs)
A BLDC needs its coils energized in sequence. The **ESC** does this switching thousands of times a second, controlling motor speed according to the flight controller's commands.
- Modern ESCs use digital protocols (such as DShot) for precise, fast commands.
- Rated by maximum **current** (amps). Undersized ESCs overheat.
- Many report telemetry (RPM, temperature, current) back to the flight controller.

## Efficiency
Motor efficiency is usually measured in **grams of thrust per watt**. It's best at moderate throttle and falls at high throttle. A drone that hovers at 40–50% throttle has a good reserve; one that hovers at 70% is overloaded.

## Thrust-to-weight ratio
- **Camera drones**: about 2:1, which is plenty for smooth flight with a reserve for wind.
- **Racing drones**: 8:1 or more.
- Below about 1.5:1, control in gusts becomes poor.

## Failure modes
Bearings wear, magnets can loosen, windings overheat. Listen for grinding, feel for roughness when spinning by hand, and watch for one motor running hotter than the others.
`,k:[['BLDC motor','Brushless DC motor: magnets on the rotor, coils on the stator, no brushes.'],['KV rating','Motor RPM per volt with no load.'],['ESC','Electronic speed controller: switches motor coils to control speed.'],['Thrust-to-weight ratio','Maximum thrust divided by weight; about 2:1 for camera drones.'],['Grams per watt','A measure of propulsion efficiency.']],
q:[['A 1,000 KV motor on a 12 V battery spins at about what no-load speed?',['12,000 RPM','1,000 RPM','1,200 RPM'],0,'KV × volts = 1,000 × 12 = 12,000 RPM.'],
['What does an ESC do?',['Switches the motor coils to control speed','Stores energy','Measures altitude'],0,'The electronic speed controller drives the brushless motor.'],
['A drone hovering at 75% throttle suggests:',['It is overloaded with little reserve','It is very efficient','It needs smaller props'],0,'Hover around half throttle leaves margin; high hover throttle means little reserve.']]},

{id:'u10l2',t:'Battery energy and endurance math',min:15,b:`
## Energy
- **Energy (Wh) = voltage (V) × capacity (Ah)**. A 4S pack (4 × 3.7 = 14.8 V) of 5,000 mAh (5 Ah) holds 14.8 × 5 = **74 Wh**.
- **Energy density** of lithium cells is roughly 150–270 Wh/kg. That limits flight time far more than motors do.

## Endurance estimate
**Flight time (h) ≈ usable energy (Wh) ÷ average power (W)**.
- Usable energy: plan on about **80%** of the rated capacity (land with reserve, and allow for ageing).
- Example: 74 Wh × 0.8 = 59 Wh; hover power 200 W → 59 ÷ 200 = 0.3 h ≈ **18 minutes**.

## The weight spiral
Adding a bigger battery adds weight, which needs more power to hover. Beyond a point, extra battery adds almost no flight time. This is why multirotor endurance usually tops out around 30–45 minutes, while fixed-wing aircraft (which don't hold themselves up with thrust alone) fly much longer.

## C-rating and current
- Current (A) = power (W) ÷ voltage (V). 200 W at 14.8 V ≈ 13.5 A.
- A pack's **C-rating** × capacity (Ah) gives its maximum continuous current: 5 Ah × 20C = 100 A.

## Voltage sag and cut-off
Under heavy load the voltage drops ("sags"). In the cold, sag gets worse. Flight controllers land the drone when voltage reaches a set threshold, so heavy throttle late in a flight can trigger an early landing.

## Smart batteries
Drone batteries (like DJI's) have a battery management system: cell balancing, temperature monitoring, cycle counts, and self-discharge to storage voltage.

?? Not on the Part 107 test, but this maths is core to drone engineering degrees, and to planning a shoot with enough batteries.
`,k:[['Watt-hours (Wh)','Energy = volts × amp-hours.'],['Endurance estimate','Flight time ≈ usable Wh ÷ average power.'],['Weight spiral','Bigger batteries add weight that needs more power, limiting gains.'],['Voltage sag','Temporary voltage drop under heavy load, worse when cold.'],['BMS','Battery management system: balancing, temperature and cycle tracking.']],
q:[['A 3S pack (11.1 V) of 3,000 mAh holds about how much energy?',['33 Wh','11 Wh','3,000 Wh'],0,'11.1 V × 3 Ah = 33.3 Wh.'],
['With 40 Wh usable and 160 W average power, flight time is about:',['15 minutes','40 minutes','4 minutes'],0,'40 ÷ 160 = 0.25 h = 15 minutes.'],
['Why does adding a much bigger battery give diminishing flight time?',['The added weight needs more power to hover','Batteries can\'t be connected together','GPS gets slower'],0,'More battery weight raises hover power, eroding the gain.']]},

{id:'u10l3',t:'Sensors: how a drone knows where it is',min:15,b:`
## Inertial measurement unit (IMU)
- **Gyroscopes** measure rotation rate (degrees per second) on three axes.
- **Accelerometers** measure acceleration, including gravity, which shows which way is down.
- Small **MEMS** (micro-electro-mechanical) chips, sampled hundreds to thousands of times per second. They drift over time and pick up vibration, which is why props must be balanced.

## Magnetometer (compass)
Measures the Earth's magnetic field to find heading. Easily disturbed by metal, power lines and electronics. Hence calibration away from metal, and the "compass interference" warnings.

## Barometer
Measures air pressure to estimate altitude changes. Sensitive to wind, temperature and prop wash. Good for relative height, not exact.

## GNSS (GPS and others)
Satellite positioning from GPS (US), GLONASS (Russia), Galileo (EU) and BeiDou (China). A typical receiver is accurate to a few metres.
- **RTK** (real-time kinematic) uses a base station's corrections to reach **centimetre** accuracy, essential for surveying.
- Weak in urban canyons, under trees and near tall structures; vulnerable to jamming and spoofing.

## Vision and range sensors
- **Downward cameras** (optical flow) hold position without GPS by tracking the ground's texture, but they need light and surface texture (they struggle over water or plain surfaces).
- **Time-of-flight (ToF)** and ultrasonic sensors measure distance to the ground for precise low hover.
- **Stereo cameras** and **lidar** see obstacles in 3D for avoidance and mapping.
- **Infrared** sensors on some drones detect obstacles in low light.

## Sensor fusion
No sensor is perfect. The flight controller blends them, using each one's strengths: gyros for fast changes, accelerometers for long-term "down", GNSS for position, barometer and ToF for height, vision for low-altitude hold. Lesson 10.5 explains how.
`,k:[['IMU','Inertial measurement unit: gyroscopes and accelerometers.'],['Magnetometer','Compass sensor for heading; disturbed by metal.'],['GNSS','Global navigation satellite systems: GPS, GLONASS, Galileo, BeiDou.'],['RTK','Real-time kinematic correction for centimetre-level positioning.'],['Optical flow','Holding position by tracking ground texture with a downward camera.']],
q:[['Which sensor measures rotation rate?',['Gyroscope','Barometer','Magnetometer'],0,'Gyroscopes measure angular velocity.'],
['What gives centimetre-level positioning for surveying?',['RTK GNSS','A barometer','A standard compass'],0,'Real-time kinematic corrections give centimetre accuracy.'],
['Why might a drone drift when hovering low over calm water?',['Downward vision sensors lack texture to track','Water blocks GPS','The barometer freezes'],0,'Optical flow needs visible surface texture.']]},

{id:'u10l4',t:'Flight control: PID loops and cascades',min:15,b:`
## Feedback control
The flight controller constantly compares what you want (the **setpoint**) with what the sensors measure, and acts on the difference (the **error**).

[fig:pid] A feedback control loop for one axis.

## PID control
The most common controller combines three terms:
- **P (proportional)**: push in proportion to the error now. Too little = sluggish; too much = oscillation.
- **I (integral)**: adds up error over time to remove steady offsets (like a constant wind or an off-centre payload). Too much = slow wobbles and overshoot.
- **D (derivative)**: reacts to how fast the error is changing, damping overshoot. Too much amplifies noise (hot motors, twitching).

Output = Kp·e + Ki·∫e dt + Kd·de/dt. Choosing Kp, Ki and Kd is called **tuning**.

## Cascaded loops
Drones run several loops nested inside each other, fastest on the inside:
1. **Rate loop** (hundreds to thousands of times per second): controls rotation rate using the gyros.
2. **Attitude loop**: controls angle (how tilted), giving targets to the rate loop.
3. **Velocity loop**: controls speed, giving angle targets.
4. **Position loop** (slowest): controls location using GNSS and vision, giving velocity targets.

When you fly in GPS mode with the sticks centred, the outer position loop is holding you in place. In ATTI mode, the position loop is off, so wind pushes you around.

## Beyond PID
Research and advanced systems use **model predictive control (MPC)**, **adaptive control** (adjusting to changing payloads) and **learning-based** controllers. These appear in graduate courses on autonomous systems.

## Tuning symptoms
| Symptom | Likely cause |
|---|---|
| Fast oscillation, buzzing | P or D too high, or vibration |
| Slow wobble, drifting attitude | I too high or too low |
| Overshoot after a stop | Not enough D |
| Sluggish response | P too low |
`,k:[['Setpoint','The desired value (angle, rate, position) the controller aims for.'],['PID','Proportional, integral, derivative: the three terms of the classic feedback controller.'],['Tuning','Choosing the PID gains for good response without oscillation.'],['Cascaded loops','Nested controllers: rate inside attitude inside velocity inside position.']],
q:[['Which PID term removes a steady offset such as constant wind?',['Integral','Proportional','Derivative'],0,'The integral term accumulates error to eliminate steady-state offset.'],
['Which loop runs fastest in a drone\'s cascade?',['The rate loop','The position loop','The velocity loop'],0,'The inner rate loop runs fastest using gyro data.'],
['In ATTI mode, which loop is effectively switched off?',['The position loop','The rate loop','The attitude loop'],0,'Without GPS or vision positioning, the outer position loop can\'t hold location.']]},

{id:'u10l5',t:'State estimation: the Kalman filter idea',min:15,b:`
## The problem
Gyros are fast but drift. Accelerometers know "down" but are noisy and fooled by acceleration. GPS knows position but updates slowly and wanders by metres. Barometers drift with weather. How do you get one trustworthy answer?

## Complementary filter (simple)
Trust the **gyro** for quick changes and the **accelerometer** for the long-term average. Combine them with weights. That's enough to keep a drone level, and many small flight controllers use it.

## Kalman filter (standard)
A **Kalman filter** keeps an estimate of the drone's **state** (position, velocity, attitude, sensor biases) plus how **uncertain** each value is. It repeats two steps:
1. **Predict**: use a physics model and the IMU to predict the new state; uncertainty grows.
2. **Update**: when a measurement arrives (GPS, barometer, magnetometer), compare it with the prediction and correct the estimate, weighting by how trustworthy each one is; uncertainty shrinks.

The **Kalman gain** decides how much to trust the measurement versus the prediction. A noisy sensor gets less weight.

## Extended Kalman filter (EKF)
Drone motion is non-linear (rotations), so real systems use an **EKF** that linearizes around the current estimate. ArduPilot and PX4 both run EKFs combining many sensors, and they report "EKF errors" when sensors disagree. That's often what's behind "compass inconsistency" or "GPS glitch" warnings.

## Why it matters to a pilot
- Toilet-bowling (circling drift) in a hover usually means a **bad compass** calibration or interference, which the EKF can't reconcile.
- A sudden position jump means GPS was rejected or re-accepted.
- Knowing this helps you diagnose problems instead of guessing.

## Visual-inertial odometry and SLAM
Camera-based navigation combines images with the IMU to estimate motion (VIO) and build a map at the same time (**SLAM**: simultaneous localization and mapping). It's how drones fly indoors, under bridges and in GPS-denied areas.
`,k:[['State estimation','Working out position, velocity and attitude from imperfect sensors.'],['Complementary filter','Blends gyro (short-term) and accelerometer (long-term) data.'],['Kalman filter','Predict-then-update estimator that weights sensors by their uncertainty.'],['EKF','Extended Kalman filter for non-linear systems; used in ArduPilot and PX4.'],['SLAM','Simultaneous localization and mapping, often with cameras or lidar.']],
q:[['What are the two repeating steps of a Kalman filter?',['Predict and update','Arm and disarm','Climb and descend'],0,'The filter predicts the state, then corrects it with measurements.'],
['A drone circles slowly in a hover (toilet-bowling). A likely cause is:',['A bad compass calibration or magnetic interference','Too much battery','The camera settings'],0,'Heading errors make the position loop push in the wrong direction, causing circling.'],
['What does SLAM let a drone do?',['Navigate and map without GPS','Fly faster than 100 mph','Ignore wind'],0,'SLAM builds a map and localizes within it at the same time.']]},

{id:'u10l6',t:'Radio links: command, control and video',min:15,b:`
## The C2 link
The **command and control (C2) link** carries your stick inputs to the drone and telemetry back. The **video downlink** carries the camera feed. Consumer drones combine them in one system.

## Frequencies
- **2.4 GHz**: longer range, better through obstacles, but crowded (Wi-Fi, Bluetooth).
- **5.8 GHz**: more bandwidth for video, less interference, but shorter range and blocked more easily.
- Many systems hop between bands automatically. The Neo 2's standard link uses Wi-Fi (2.4 GHz); its optional transceiver uses DJI's O4 digital system for more range and lower latency.

## Line of sight and the Fresnel zone
Radio needs a clear path. The **Fresnel zone** is an ellipse-shaped region around the direct line; obstacles inside it (trees, the ground, your own body) weaken the signal even if you can see the drone. Keep the remote's antennas oriented toward the drone and hold it high.

## Range and power
Signal strength falls with the **square of distance**. FCC rules limit transmit power in the US. Interference (crowded Wi-Fi, power lines, radio towers) shortens range.

## Latency
The delay from camera to screen, typically 50–200 ms on digital systems. High latency makes precise flying harder and is why you watch the drone, not just the screen.

## Link loss behaviour
When the link drops, the drone runs its failsafe (hover, land, or return home). Set it before each flight and know which one.

## Security
Encryption protects the link from hijacking; older analog video is unencrypted and visible to anyone with a receiver. Military and enterprise systems use hardened, encrypted links, a topic in UAS cybersecurity courses (Purdue's graduate certificate includes cybersecurity and communication networks for UAS).

## LTE and satellite links
Some enterprise drones fly over cellular networks or satellite links for beyond-visual-line-of-sight work. That's part of the future BVLOS picture (Unit 12).
`,k:[['C2 link','Command and control link: stick inputs up, telemetry down.'],['2.4 vs 5.8 GHz','2.4 = longer range and better penetration; 5.8 = more bandwidth, shorter range.'],['Fresnel zone','Ellipse around the radio path that must be mostly clear for a strong signal.'],['Latency','Delay between camera and screen.']],
q:[['Which band generally gives longer range through obstacles?',['2.4 GHz','5.8 GHz','Both the same'],0,'Lower frequencies propagate farther and penetrate obstacles better.'],
['You can see the drone, but the signal is weak because it is low behind a hedge. Why?',['Obstacles inside the Fresnel zone weaken the signal','Radio needs darkness','The battery is too full'],0,'Obstacles near the radio path block part of the Fresnel zone.'],
['What happens to signal strength as distance doubles?',['It drops to about a quarter','It halves','It stays the same'],0,'Free-space signal power falls with the square of distance.']]},

{id:'u10l7',t:'Autonomy, path planning and open-source flight software',min:15,b:`
## Levels of autonomy
From **manual** (you fly everything), through **assisted** (GPS hold, obstacle braking), **automated** (waypoint missions, tracking), to **autonomous** (the system decides how to achieve a goal, including handling surprises). Most consumer drones are automated with some autonomous features.

## Mission planning
- **Waypoints**: a list of positions, altitudes and actions (take a photo, turn the camera). Used for mapping, inspections and repeatable shots.
- **Grid (survey) patterns**: lawn-mower lines with set overlap for mapping (Unit 11).
- **Orbit/point of interest** and **follow** modes.

## Path planning and obstacle avoidance
- **Global planning**: finding a route from A to B on a map (algorithms like **A-star** or **RRT**).
- **Local planning**: reacting to obstacles the sensors see right now (re-routing, braking).
- **Detect and avoid (DAA)**: sensing other aircraft and avoiding them, the key technology for routine BVLOS flight.

## Machine learning
Subject tracking uses neural networks trained to recognise people, cars and bikes. Learning-based systems also help with landing site selection and obstacle detection. Universities increasingly pair UAS programmes with machine learning and autonomous systems (Kansas State Salina added a machine-learning and autonomous-systems degree option in 2021).

## Open-source flight stacks
- **PX4** and **ArduPilot** are the two major open-source autopilots, used by thousands of commercial and research drones.
- They talk to ground stations (QGroundControl, Mission Planner) using **MAVLink**, a lightweight messaging protocol.
- Developers write companion-computer software (often with **ROS**, the Robot Operating System) for advanced autonomy.

## Getting hands-on
If the engineering side excites you: a small PX4 or ArduPilot kit, a simulator (software-in-the-loop) and MAVLink tutorials are the same starting points students use in degree programmes, and you can learn them at home.
`,k:[['Waypoint mission','A pre-planned route of positions, altitudes and actions.'],['Detect and avoid (DAA)','Sensing and avoiding other aircraft; key for BVLOS.'],['PX4 / ArduPilot','The two major open-source autopilot software stacks.'],['MAVLink','Messaging protocol between drones and ground stations.'],['ROS','Robot Operating System, used for advanced autonomy software.']],
q:[['Which technology is key to routine beyond-visual-line-of-sight flights?',['Detect and avoid (DAA)','Bigger propellers','Brighter lights'],0,'DAA lets a drone sense and avoid other aircraft without a human watching.'],
['What protocol do PX4 and ArduPilot use to talk to ground stations?',['MAVLink','HTTP','Bluetooth Classic'],0,'MAVLink is the standard lightweight drone messaging protocol.'],
['A lawn-mower pattern with set overlap is used for:',['Mapping surveys','Racing','Indoor flight'],0,'Grid patterns capture overlapping images for photogrammetry.']]}
]});
