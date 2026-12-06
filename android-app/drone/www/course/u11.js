COURSE.push({id:'u11',icon:'🛰️',title:'Data & Missions',track:'Degree level',blurb:'Photogrammetry and mapping, lidar, thermal and multispectral sensing, inspections, and turning data into deliverables with GIS.',lessons:[
{id:'u11l1',t:'Photogrammetry and mapping',min:15,b:`
**Photogrammetry** builds measurements and 3D models from overlapping photos. It's the backbone of drone surveying, construction monitoring and real-estate mapping.

[fig:overlap] Flight lines with front and side overlap.

## How it works
Software finds the same features in many overlapping photos, works out where each camera was, and triangulates millions of 3D points. From those it builds:
- **Orthomosaic**: a stitched, distortion-corrected map image, measurable like a map.
- **Digital surface model (DSM)**: heights of everything (trees, buildings).
- **Digital terrain model (DTM)**: bare-ground heights (vegetation removed).
- **Point clouds** and **3D meshes**.

## Planning a mapping flight
- **Ground sample distance (GSD)**: the size of one pixel on the ground. GSD = (sensor width × flight height) ÷ (focal length × image width). Fly lower for finer GSD (e.g., 1–2 cm/pixel for construction).
- **Overlap**: typically **75–80% front** and **65–70% side**. More for trees and complex shapes.
- **Grid (lawn-mower) pattern**, at a constant height above the ground. Use terrain-following on hills.
- **Camera**: mechanical shutter if available (avoids rolling-shutter distortion), fixed exposure, slow enough speed for sharp images.
- For 3D models of buildings, add **oblique** (angled) images and orbits.

## Accuracy
- **Relative accuracy**: how well measurements inside the model agree with each other.
- **Absolute accuracy**: how well the model matches real-world coordinates. Improved with **ground control points (GCPs)**, surveyed targets on the ground, or with **RTK/PPK** drones.
- Always place a few **checkpoints** (not used in processing) to verify accuracy.

## Software
Commercial (Pix4D, DroneDeploy, Agisoft Metashape) and open-source (OpenDroneMap). Processing needs a strong computer or cloud processing.

## Legal note
Producing maps or surveys that are used as legal boundaries may require a licensed **land surveyor** in your state. Drone pilots often partner with surveyors.
`,k:[['Photogrammetry','Making measurements and 3D models from overlapping photos.'],['Orthomosaic','A stitched, distortion-corrected, measurable map image.'],['GSD','Ground sample distance: ground size of one pixel.'],['GCP','Ground control point: surveyed ground target to improve absolute accuracy.'],['DSM vs DTM','Surface model (everything) vs terrain model (bare ground).']],
q:[['What does flying lower do to the ground sample distance?',['Makes it smaller (more detail)','Makes it larger','No effect'],0,'GSD scales with flight height; lower flight means finer detail.'],
['What improves the absolute accuracy of a drone map?',['Ground control points or RTK/PPK','Flying faster','Using video instead of photos'],0,'GCPs and RTK/PPK tie the model to real-world coordinates.'],
['Typical front overlap for a mapping mission is about:',['75–80%','10%','100%'],0,'High overlap lets software match features between images.']]},

{id:'u11l2',t:'Lidar, thermal and multispectral sensors',min:15,b:`
## Lidar
**Light detection and ranging** fires laser pulses and times their return to measure distance, hundreds of thousands of times per second.
- Can see **through gaps in vegetation** to the ground (multiple returns per pulse): ideal for forestry, power-line corridors and terrain under trees.
- Works in low light.
- Needs precise position and orientation (high-grade GNSS and IMU); sensors are expensive.

## Thermal (infrared) imaging
Thermal cameras see heat, not light.
- **Radiometric** thermal cameras record a temperature value for every pixel; non-radiometric ones only show relative heat.
- Uses: **search and rescue** (finding people at night), **solar panel** inspection (hot cells), **roof moisture**, electrical faults, firefighting, wildlife counts.
- Watch for **emissivity** (shiny metal reads cooler than it is) and **reflections**. Fly at the right time of day (roof moisture shows best after sunset).

## Multispectral imaging
Cameras that capture specific bands (green, red, red-edge, near-infrared).
- **NDVI** (normalized difference vegetation index) = (NIR − Red) ÷ (NIR + Red). Healthy plants reflect lots of near-infrared light, so they score high.
- Used in **precision agriculture** to spot stress, disease, irrigation problems and to plan variable-rate fertilizing.
- Needs radiometric calibration (a reflectance panel and sun sensor) for consistent results.

## Other payloads
- **Gas sensors** for leak detection, **zoom cameras** for close inspection from a safe distance, **spotlights and speakers** for public safety, **delivery and spraying** systems (agricultural spraying requires a **Part 137** certificate).

## Choosing the sensor
Start with the question the client needs answered ("Where is the roof leaking?", "Which part of the field is stressed?"), then choose the sensor, then plan the flight.
`,k:[['Lidar','Laser ranging sensor that can map ground through vegetation gaps.'],['Radiometric thermal','A thermal camera that records a temperature for each pixel.'],['Emissivity','How well a surface emits heat; low-emissivity surfaces read falsely cool.'],['NDVI','Vegetation index: (NIR − Red) ÷ (NIR + Red).']],
q:[['Which sensor can measure terrain under forest canopy?',['Lidar','A standard RGB camera','A barometer'],0,'Lidar pulses pass through gaps in vegetation, returning from the ground.'],
['Healthy vegetation strongly reflects which light?',['Near-infrared','Ultraviolet','Blue only'],0,'Healthy leaves reflect near-infrared strongly, which NDVI uses.'],
['Why can shiny metal appear cooler than it is on a thermal camera?',['Low emissivity','It is wet','Thermal cameras can\'t see metal'],0,'Low-emissivity surfaces emit less infrared and reflect surroundings.']]},

{id:'u11l3',t:'Inspections: roofs, towers, solar and infrastructure',min:15,b:`
Inspection is one of the biggest commercial drone markets: it's safer and cheaper than sending people up ladders, towers or ropes.

## Common inspection jobs
- **Roofs** for insurers and roofing companies.
- **Solar farms** (thermal for hot spots).
- **Cell towers and telecom** (close visual, antenna alignment). Remember the Part 107 structure exception (fly up to 400 ft above the top while within 400 ft horizontally).
- **Bridges, dams, power lines, pipelines, wind turbines**.
- **Construction progress** (repeat flights, same path).

## How inspections are flown
- **Standoff distance**: close enough for detail, far enough for safety (and away from electromagnetic interference near power lines and antennas).
- **Zoom cameras** let you stay farther away.
- **Systematic coverage**: planned paths so nothing is missed and the next inspection can repeat it exactly.
- **Data management**: every image tagged with location and time; deliver organized reports, not just a folder of photos.

## Hazards specific to inspections
- **Magnetic interference** near steel structures and power lines (compass errors). Know how your drone behaves in ATTI mode.
- **GPS shadowing** under bridges and near tall structures.
- **Turbulence** around buildings and towers.
- **RF interference** near transmitters.

## The deliverable
Clients pay for **answers**: "three cracked tiles here, a hot cell there", with photos, locations and sometimes measurements. Good reporting is as valuable as good flying.

## Training and standards
Larger clients ask for proof of skill: insurance, a safety record, and sometimes third-party credentials or company training. Some industries follow standards bodies (for example, ASTM standards for drone operations).
`,k:[['Standoff distance','Safe distance kept from the structure during inspection.'],['Systematic coverage','A planned, repeatable path ensuring nothing is missed.'],['GPS shadowing','Loss of satellite signal near large structures or under bridges.']],
q:[['Why use a zoom camera for tower inspections?',['It allows detailed images from a safer standoff distance','It saves weight','It is required by Part 107'],0,'Zoom lets the drone stay farther from hazards while capturing detail.'],
['Near large steel structures, what problem should you expect?',['Compass (magnetic) interference','Better GPS','Stronger batteries'],0,'Steel distorts the magnetic field the compass relies on.','ops'],
['What do inspection clients ultimately pay for?',['Clear findings and reports','Raw unsorted video','The number of flights'],0,'Organized, actionable findings are the real product.']]},

{id:'u11l4',t:'Agriculture, public safety and delivery',min:15,b:`
## Agriculture
- **Scouting and mapping** with RGB and multispectral cameras: crop health, stand counts, drainage.
- **Spraying and spreading** with large agricultural drones: requires a **Part 137** agricultural aircraft operator certificate, usually an **exemption** for drones over 55 lb, and state pesticide applicator licensing. Embry-Riddle's uncrewed systems degree lists a Part 137 agricultural drone certification as an option.
- Livestock and fence checks on large ranches.

## Public safety
- Police, fire and search and rescue use drones for **overwatch**, **thermal searches**, accident reconstruction and **disaster assessment**.
- Government agencies may fly under a **Certificate of Waiver or Authorization (COA)** as public aircraft, or under Part 107.
- **Drone as first responder (DFR)** programmes launch drones from docks to 911 calls, often with BVLOS approval.
- Kansas State's UAS programme was influenced by disaster response after the 2007 Greensburg tornado; emergency management is a common pairing with UAS degrees.

## Delivery and logistics
- Package and medical delivery companies fly BVLOS under waivers and exemptions, and some operate under **Part 135** air-carrier certification.
- Carrying property **for compensation** isn't allowed from a moving vehicle under Part 107, and routine delivery needs extra approvals.

## Media and entertainment
- Film, TV, sports and real estate. **Drone light shows** (hundreds of drones under one operator, needing a 107.35 waiver).

## Science and environment
- Wildlife surveys, coastal erosion, glacier and volcano studies, air-quality sampling.

> Each sector has its own rules on top of Part 107. Pick one or two that match your interests and learn their specific requirements deeply.
`,k:[['Part 137','Agricultural aircraft operator certificate required for spraying.'],['COA','Certificate of Waiver or Authorization, often used by public agencies.'],['Drone as first responder','Drones dispatched from docks to emergencies, often BVLOS.'],['Part 135','Air carrier certification used by some drone delivery companies.']],
q:[['What does a drone spraying crops need beyond Part 107?',['A Part 137 certificate (plus exemptions and state licensing as applicable)','Only TRUST','Nothing extra'],0,'Dispensing agricultural products requires Part 137 certification.','reg'],
['How do many public agencies get authority to fly drones?',['A COA as public aircraft, or Part 107','They need no authority','Only through LAANC'],0,'Public agencies can operate under a COA or choose Part 107.'],
['A drone light show with 300 drones needs a waiver of which rule?',['107.35 (one aircraft at a time)','107.51 speed','107.9 reporting'],0,'Operating multiple drones at once requires a 107.35 waiver.','reg']]},

{id:'u11l5',t:'GIS and turning data into deliverables',min:15,b:`
## What GIS is
A **geographic information system** stores, analyses and displays data tied to locations. Drone maps become far more useful inside a GIS, layered with property lines, utilities, soil maps or previous surveys. Embry-Riddle offers a GIS and remote sensing certificate alongside its uncrewed systems degree for this reason.

## Key ideas
- **Coordinate reference systems (CRS)**: every map uses one (e.g., WGS 84 latitude/longitude, or a State Plane or UTM projection in feet or metres). Mixing systems causes errors of metres to kilometres.
- **Raster vs vector data**: rasters are grids of pixels (orthomosaics, elevation models); vectors are points, lines and polygons (trees, roads, boundaries).
- **Georeferencing**: tying images to real-world coordinates.
- **Metadata**: when, where and how data was collected. Essential for professional work.

## Analysis examples
- **Volumes**: stockpile measurements for quarries and construction (cut and fill).
- **Change detection**: compare flights over time (erosion, construction progress, crop growth).
- **Line-of-sight and slope** analysis from elevation models.
- **Counting**: trees, plants, cars, solar panels (often with machine learning).

## Tools
- **QGIS** (free, open source) and **ArcGIS** (industry standard).
- Cloud platforms that process drone data and share results with clients through a web link.

## Deliverables clients understand
- A short report with key findings and images.
- A web map link they can zoom and measure on.
- Standard file formats (GeoTIFF, LAS/LAZ point clouds, KML/KMZ for Google Earth, shapefiles or GeoPackage).

> Many drone careers are really "data careers that use a drone". Learning QGIS is one of the best investments if the business side appeals to you.
`,k:[['GIS','Geographic information system: stores, analyses and displays location data.'],['CRS','Coordinate reference system used by a map.'],['Raster vs vector','Pixel grids vs points, lines and polygons.'],['GeoTIFF','A georeferenced raster image format.'],['QGIS','Free, open-source GIS software.']],
q:[['An orthomosaic is which type of GIS data?',['Raster','Vector','Text'],0,'Orthomosaics are grids of pixels: raster data.'],
['What happens if two layers use different coordinate reference systems without conversion?',['They may not line up, causing large errors','Nothing','The map becomes 3D'],0,'Mismatched CRSs misalign data.'],
['Which is a free, open-source GIS program?',['QGIS','ArcGIS Pro','Photoshop'],0,'QGIS is free and open source.']]}
]});
