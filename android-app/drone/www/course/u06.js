COURSE.push({id:'u6',icon:'🌦️',title:'Weather',track:'Part 107 · Weather',blurb:'Weather sources (METARs and TAFs), density altitude, wind and turbulence, stability, fronts, thunderstorms and fog.',lessons:[
{id:'u6l1',t:'Weather sources: METAR and TAF',min:15,area:'wx',b:`
Aviation weather comes in compact codes. You need to read two: the **METAR** (what the weather is now) and the **TAF** (the forecast).

## Where to get it
- **aviationweather.gov** (the FAA and National Weather Service site), **1800wxbrief.com** (Flight Service, with phone briefings at 1-800-WX-BRIEF), and many drone apps.
- An airport's **ATIS**, **AWOS** or **ASOS** broadcasts give the current local weather by radio or phone.

## METAR: an airport's current conditions
[fig:metar] A METAR decoded.

- **Time** is in **UTC ("Z" or Zulu)**. Mountain Standard Time is UTC−7, so 1853Z is 11:53 a.m. MST.
- **Wind** direction is where it blows **from**, in degrees **true**, with speed in **knots**. "VRB" = variable; "00000KT" = calm; "G" = gusts.
- **Visibility** in **statute miles**.
- **Weather**: "-RA" light rain, "+TSRA" heavy thunderstorm with rain, "BR" mist, "FG" fog, "HZ" haze.
- **Sky cover**: FEW (1–2 eighths), SCT scattered (3–4), BKN broken (5–7), OVC overcast (8/8), with heights in **hundreds of feet AGL**. "VV" = vertical visibility (sky obscured).
- The **ceiling** is the **lowest broken or overcast layer** (or vertical visibility).
- **Temperature/dew point** in °C ("M" = minus). **Altimeter** in inches of mercury ("A3002" = 30.02).
- "SPECI" = a special unscheduled report when conditions change significantly. "AUTO" = automated station.

## TAF: the terminal aerodrome forecast
- Covers about 5 statute miles around an airport, usually for **24 or 30 hours**.
- Example: **TAF KAPA 051720Z 0518/0618 22010KT P6SM SCT050 FM052200 30015G25KT P6SM BKN080**
  - Issued the 5th at 17:20Z; valid from the 5th at 18Z to the 6th at 18Z.
  - "P6SM" = visibility **more than 6** statute miles.
  - "FM052200" = **from** 22:00Z on the 5th, the wind changes to 300° at 15 knots gusting 25.
  - "TEMPO" = temporary fluctuations; "PROB30" = a 30% chance.

## Other products
Graphical forecasts, radar and satellite, **SIGMETs** and **AIRMETs** (hazard warnings for turbulence, icing, convection, low visibility), and **PIREPs** (pilot reports, coded "UA" or "UUA" if urgent).

?? Test traps: wind in a METAR or TAF is in **degrees true** and **knots**; cloud heights are **AGL**; times are **UTC**.
`,k:[['METAR','Aviation routine weather report: current conditions at an airport.'],['TAF','Terminal aerodrome forecast: forecast for about 5 SM around an airport, usually 24–30 hours.'],['Ceiling','The lowest broken (BKN) or overcast (OVC) layer, or vertical visibility.'],['Zulu (Z)','Coordinated Universal Time (UTC), used for all aviation weather times.'],['P6SM','Visibility greater than 6 statute miles (in a TAF).'],['FM','"From": a lasting change in a TAF starting at the stated time.']],
q:[['In a METAR, "BKN015 OVC030" means the ceiling is:',['1,500 ft AGL','3,000 ft AGL','1,500 ft MSL'],0,'The ceiling is the lowest broken or overcast layer; heights are in hundreds of feet AGL.'],
['"27015G22KT" in a METAR means:',['Wind from 270° true at 15 knots, gusting 22','Wind toward 270° at 15 mph','Wind from 270° magnetic at 22 knots'],0,'METAR winds are from the direction given, in degrees true and knots.'],
['What time zone are METAR and TAF times in?',['UTC (Zulu)','Local time','Eastern time'],0,'All aviation weather uses UTC, marked Z.'],
['In a TAF, "FM031500" means:',['From the 3rd at 15:00Z, conditions change to what follows','Forecast made on the 3rd at 15:00 local','From 3:00 pm for 15 minutes'],0,'FM marks a rapid, lasting change starting at the stated day and time (UTC).'],
['"P6SM" in a TAF means:',['Visibility greater than 6 statute miles','Precipitation within 6 miles','6 hours of fog'],0,'P6SM = plus 6 statute miles.'],
['A METAR shows "M04/M07". What are the temperature and dew point?',['−4 °C and −7 °C','4 °C and 7 °C','4 °F and 7 °F'],0,'M means minus; values are in Celsius.'],
['"SCT" in a METAR stands for:',['Scattered clouds, 3–4 eighths of the sky','Scattered showers','Sky clear'],0,'SCT = scattered (3/8 to 4/8 coverage). It is not a ceiling.']]},

{id:'u6l2',t:'Density altitude and performance',min:15,area:'wx',b:`
Air gets thinner as it gets **higher, hotter and more humid**. Thinner air means propellers bite less air, so the drone needs more power to do the same job.

## The standard atmosphere
At sea level the "standard day" is **15 °C (59 °F)** and **29.92 inches of mercury** (1013.2 hPa). Temperature normally drops about **2 °C per 1,000 ft** (the standard lapse rate).

## Density altitude
**Density altitude** is pressure altitude corrected for non-standard temperature. It's the altitude the air "feels like" to the aircraft.
- **High, hot and humid** = high density altitude = **poor performance**: the drone climbs slower, has less thrust in reserve, and the battery drains faster.
- **Low, cold and dry** = low density altitude = better performance.

Example: Denver in summer (5,300 ft field elevation, 32 °C / 90 °F) can have a density altitude of 8,000–9,000 ft.

## Humidity
Water vapour is lighter than dry air, so humid air is **less dense**. Humidity **increases** density altitude, though less than temperature does.

## What it means for your drone
- Less thrust margin for wind, payloads and fast manoeuvres.
- Shorter flight times. Plan for 10–20% less on hot days at altitude.
- Motors and batteries run hotter.
- A drone that handles 20 mph wind at sea level in winter may struggle in 15 mph at altitude in summer.

## Pressure altitude
Set the altimeter to 29.92 and read the altitude: that's **pressure altitude**. Density altitude starts there and then corrects for temperature.

?? Answer pattern: "Which conditions reduce performance?" → **high elevation, high temperature, high humidity**. "Which increases air density?" → **cold, dry, low**.
`,k:[['Standard atmosphere','Sea level, 15 °C and 29.92 inHg; temperature falls about 2 °C per 1,000 ft.'],['Density altitude','Pressure altitude corrected for temperature: the altitude the air "feels like".'],['High density altitude','Hot, high and humid; reduced thrust and performance.'],['Pressure altitude','The altitude shown with the altimeter set to 29.92 inHg.']],
q:[['What combination gives the highest density altitude?',['High elevation, high temperature, high humidity','Low elevation, low temperature, low humidity','High elevation, low temperature, dry air'],0,'Hot, high and humid air is least dense.'],
['How does high density altitude affect a drone?',['Reduced thrust and climb, shorter flight time','More thrust','No effect on drones'],0,'Thinner air means propellers generate less thrust, so the motors work harder.'],
['What is the standard sea-level temperature and pressure?',['15 °C and 29.92 inHg','0 °C and 30.00 inHg','20 °C and 29.92 inHg'],0,'The International Standard Atmosphere: 15 °C, 29.92 inHg (1013.2 hPa).'],
['Does humid air increase or decrease air density?',['Decrease','Increase','No effect'],0,'Water vapour is lighter than dry air, so humidity lowers density (raises density altitude).'],
['The standard temperature lapse rate is about:',['2 °C per 1,000 ft','5 °C per 1,000 ft','1 °F per 1,000 ft'],0,'Standard lapse rate: about 2 °C (3.5 °F) per 1,000 ft.']]},

{id:'u6l3',t:'Wind, turbulence and local effects',min:15,area:'wx',b:`
Wind is the weather that matters most to small drones, and it behaves very differently near the ground.

## Why wind blows
Air moves from high pressure to low pressure. The Earth's rotation turns it: in the Northern Hemisphere, wind circulates **clockwise around highs** and **counter-clockwise around lows**. Near the ground, friction slows the wind and turns it toward lower pressure, which is why wind is **lighter and more variable near the surface** and stronger aloft.

## Mechanical turbulence
Buildings, trees, hills and rough terrain break up the wind into swirling eddies on their **downwind (leeward) side**.
- Expect bumpy, unpredictable air behind buildings and tree lines and over rough ground.
- On the **windward** side of a building the air pushes up; on the **leeward** side it tumbles down.

## Mountains and hills
- **Mountain waves**: strong wind over a ridge sets up waves downwind, with strong **downdrafts on the lee side**. Lenticular (lens-shaped) clouds are a sign.
- Valley winds blow **up-slope by day** (warm air rises) and **down-slope at night**.

## Wind shear
A sudden change in wind speed or direction over a short distance. It happens near thunderstorms, fronts, temperature inversions and around terrain. For a drone it means sudden drift, loss of height, or a battery drain spike.

## Sea and lake breezes
By day, land heats faster than water, so a breeze blows **from the water onto the land**. At night it reverses. Beaches and lakeshores can become windy in the afternoon.

## Gust factor
The difference between steady wind and gusts matters more than the average. 10 knots gusting 22 is rougher than a steady 15.

> For the Neo 2, check the forecast **gusts**, not just the average speed, and expect stronger wind at 200–400 ft than you feel on the ground.
`,k:[['Mechanical turbulence','Eddies formed downwind of buildings, trees and rough terrain.'],['Wind shear','A sudden change in wind speed or direction over a short distance.'],['Mountain wave','Wave pattern downwind of ridges with strong lee-side downdrafts; lenticular clouds show it.'],['Sea breeze','Daytime wind from water onto land.']],
q:[['Where is turbulence most likely near a building in a strong wind?',['On the downwind (leeward) side','On the upwind side only','Directly above the roof center only'],0,'Wind breaks into eddies on the leeward side of obstacles.'],
['In the Northern Hemisphere, wind circulates around a low pressure area:',['Counter-clockwise','Clockwise','Straight into it'],0,'Highs: clockwise; lows: counter-clockwise (Northern Hemisphere).'],
['Lenticular clouds downwind of mountains indicate:',['Mountain waves and possible strong downdrafts','Calm, stable air','An approaching warm front only'],0,'Lenticular clouds mark standing mountain waves.'],
['Why is wind usually lighter near the ground?',['Friction with the surface slows it','The ground is warmer','Gravity pulls it down'],0,'Surface friction slows and turns the wind near the ground.'],
['During a sunny afternoon at the beach, the breeze usually blows:',['From the water toward the land','From the land toward the water','Not at all'],0,'Land heats faster than water by day, creating a sea breeze onshore.']]},

{id:'u6l4',t:'Stability, clouds, fronts and fog',min:15,area:'wx',b:`
## Stable vs unstable air
Air that is pushed up either keeps rising (**unstable**) or sinks back (**stable**). Temperature change with height decides which.

| Stable air | Unstable air |
|---|---|
| Stratiform (layered) clouds | Cumuliform (heaped) clouds |
| Smooth air | Turbulence |
| Poor visibility (haze, smoke) | Good visibility (except in showers) |
| Steady precipitation | Showery precipitation, thunderstorms |

A **temperature inversion** (temperature rising with height) is very stable. It traps haze and smoke near the ground and can cause wind shear at its top. Inversions often form on clear, calm nights.

## Clouds by height
- **Low** (below about 6,500 ft): stratus, stratocumulus, nimbostratus (steady rain).
- **Middle**: altostratus, altocumulus.
- **High** (ice crystals): cirrus, cirrostratus, cirrocumulus.
- **Vertical development**: cumulus, towering cumulus, **cumulonimbus** (thunderstorms).

## Fronts
A **front** is the boundary between air masses.
- **Cold front**: cold air pushes under warm air. Fast-moving, with a narrow band of showers and thunderstorms, gusty wind, then clearing and colder.
- **Warm front**: warm air slides over cold air. Slow, with widespread layered clouds, steady rain, and fog or low ceilings before it.
- At a front, expect a **wind shift**, a change in temperature and dew point, and a pressure change.

## Fog and the dew point
- **Dew point** is the temperature at which the air becomes saturated. When the **temperature–dew point spread** is small (within about **2–3 °C / 4 °F**), fog or low clouds are likely.
- **Radiation fog**: clear, calm nights; forms in low spots; burns off in the morning.
- **Advection fog**: moist air moves over a colder surface (coasts). It can form with wind and persists.
- **Upslope fog**: moist air pushed up a slope cools to its dew point.
- **Steam fog**: cold air over warmer water.

## Frost and icing
Drones don't de-ice. Frost on propellers spoils their shape and lift; remove all frost before flight. Avoid flying in freezing fog or drizzle, where ice builds on props quickly.
`,k:[['Stable air','Resists vertical movement: layered clouds, smooth air, poor visibility, steady rain.'],['Unstable air','Promotes rising air: cumulus clouds, turbulence, good visibility, showers.'],['Temperature inversion','Temperature increasing with height; very stable, traps haze.'],['Dew point','Temperature at which air becomes saturated; small spread means fog likely.'],['Cold front','Fast; narrow band of showers and storms, then clearing and colder.'],['Radiation fog','Forms on clear, calm nights in low areas.']],
q:[['Which describes unstable air?',['Cumuliform clouds, turbulence, good visibility, showers','Stratiform clouds, smooth air, poor visibility','Fog and steady drizzle'],0,'Unstable air produces heaped clouds, bumpy air, good visibility and showery precipitation.'],
['The temperature–dew point spread is shrinking toward 1 °C in the evening. What is likely?',['Fog or low clouds','Thunderstorms','Strong winds'],0,'A small spread means the air is close to saturation.'],
['Fog that forms on clear, calm nights in low-lying areas is:',['Radiation fog','Advection fog','Upslope fog'],0,'Radiation fog forms as the ground cools on clear, calm nights.'],
['What usually happens as a cold front passes?',['Wind shift, gusty showers, then clearing and colder','Days of drizzle and fog','Nothing noticeable'],0,'Cold fronts bring a sharp wind shift and a narrow band of showery weather.'],
['What is a temperature inversion?',['Temperature increasing with altitude','Temperature decreasing quickly with altitude','A reverse wind'],0,'In an inversion, temperature increases with height, creating very stable air.'],
['Why remove frost from propellers before flight?',['Frost spoils the propeller\'s shape and reduces lift','It is only cosmetic','It makes the props heavier only'],0,'Even thin frost disrupts airflow over the propeller blades.']]},

{id:'u6l5',t:'Thunderstorms and microbursts',min:15,area:'wx',b:`
Thunderstorms are the most dangerous weather a drone pilot meets, and the danger reaches miles beyond the storm.

## What a thunderstorm needs
1. **Moisture**.
2. **Unstable air**.
3. A **lifting action** (heating, a front, or terrain).

## The life cycle (about 20–60 minutes per cell)
1. **Cumulus stage**: updrafts dominate; the cloud grows fast.
2. **Mature stage**: begins when **precipitation starts falling** from the base. Updrafts and **downdrafts** both present. This is the most violent stage: lightning, heavy rain, hail, strong gusty winds.
3. **Dissipating stage**: **downdrafts** dominate and the storm rains itself out.

## Hazards
- **Gust fronts**: outflow winds can arrive miles ahead of the storm. A sudden cool, gusty wind is a warning.
- **Lightning** can strike **10 miles or more** from a storm. "When thunder roars, go indoors."
- **Hail** can fall from the anvil miles from the core.
- **Microbursts**: a small, intense downdraft, usually **less than 1 mile across** at the surface (the outflow can spread to about 2.5 miles), with downdrafts up to **6,000 ft per minute** and lasting about **15 minutes**. Wind changes direction across it: a headwind, then a downdraft, then a tailwind.
- **Squall lines**: a line of storms often ahead of a cold front; the most intense non-frontal weather.

## For drone pilots
- Land and pack up when storms are within **10 miles** or building nearby.
- Gust fronts and microbursts can throw a small drone to the ground or carry it away faster than it can fly.
- Embedded thunderstorms can hide inside layered clouds. Check radar.

?? Expect: "The mature stage begins when precipitation begins falling from the cloud base." and "A microburst downdraft may reach 6,000 ft per minute and lasts about 15 minutes."
`,k:[['Thunderstorm ingredients','Moisture, unstable air and a lifting action.'],['Mature stage','Begins when precipitation starts falling; the most violent stage.'],['Microburst','Intense downdraft under about 1 mile across, up to 6,000 fpm, lasting about 15 minutes.'],['Gust front','Strong outflow winds ahead of a thunderstorm.'],['Squall line','A line of thunderstorms, often ahead of a cold front.']],
q:[['Which stage of a thunderstorm begins when precipitation starts to fall?',['The mature stage','The cumulus stage','The dissipating stage'],0,'Falling precipitation marks the start of the mature stage.'],
['What three things does a thunderstorm need?',['Moisture, unstable air and a lifting action','Cold air, dry air and wind','High pressure, sunshine and calm'],0,'Moisture, instability and lift are the three ingredients.'],
['How long does a microburst typically last?',['About 15 minutes','About 2 hours','About 1 minute'],0,'Microbursts rarely last longer than about 15 minutes.'],
['Downdrafts in a microburst can reach about:',['6,000 ft per minute','600 ft per minute','60,000 ft per minute'],0,'Microburst downdrafts can reach about 6,000 fpm.'],
['Which stage is dominated by downdrafts?',['Dissipating','Cumulus','Mature'],0,'Downdrafts dominate as the storm dissipates.'],
['Lightning can strike how far from a thunderstorm?',['10 miles or more','Only directly underneath','Within 1 mile only'],0,'Lightning can travel 10 or more miles from the storm.']]}
]});
