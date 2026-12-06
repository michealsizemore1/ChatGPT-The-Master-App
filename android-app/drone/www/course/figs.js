// Drone Academy figures (simple SVG drawings, original; not copies of FAA charts).
(function(F){
var T='font-family="system-ui,sans-serif"';
// Airspace side view ("upside-down wedding cakes")
F.airspace='<svg viewBox="0 0 640 330" '+T+' font-size="12">'+
 '<rect x="0" y="0" width="640" height="330" fill="#0e1620"/>'+
 '<line x1="20" y1="300" x2="620" y2="300" stroke="#8a9bb0"/><text x="22" y="318" fill="#93a3b5">ground (surface)</text>'+
 '<rect x="20" y="20" width="600" height="24" fill="#3b2a5e" opacity=".8"/><text x="30" y="37" fill="#e9d5ff">Class A · 18,000 ft MSL and up (no drones)</text>'+
 // class B
 '<path d="M90 300 V120 H40 V60 H260 V120 H210 V300 Z" fill="none" stroke="#3b82f6" stroke-width="2"/>'+
 '<path d="M110 300 V160 M190 300 V160" stroke="#3b82f6" stroke-dasharray="3 3"/>'+
 '<text x="104" y="80" fill="#93c5fd" font-weight="700">Class B</text><text x="80" y="96" fill="#93c5fd" font-size="10">busiest airports, to ~10,000 MSL</text>'+
 // class C
 '<path d="M330 300 V230 H300 V185 H440 V230 H410 V300 Z" fill="none" stroke="#d946ef" stroke-width="2"/>'+
 '<text x="342" y="205" fill="#f0abfc" font-weight="700">Class C</text><text x="304" y="221" fill="#f0abfc" font-size="10">~4,000 ft above airport</text>'+
 // class D
 '<path d="M480 300 V240 H560 V300" fill="none" stroke="#3b82f6" stroke-width="2" stroke-dasharray="6 4"/>'+
 '<text x="490" y="258" fill="#93c5fd" font-weight="700">Class D</text><text x="482" y="272" fill="#93c5fd" font-size="10">~2,500 ft above</text>'+
 // class E floors
 '<line x1="20" y1="268" x2="620" y2="268" stroke="#22d3ee" stroke-dasharray="2 4"/><text x="568" y="264" fill="#67e8f9" font-size="10">E 700/1,200 AGL</text>'+
 '<text x="270" y="292" fill="#86efac" font-weight="700">Class G</text><text x="250" y="140" fill="#67e8f9" font-weight="700">Class E (controlled, up to 17,999 MSL)</text>'+
 '<line x1="20" y1="282" x2="620" y2="282" stroke="#facc15" stroke-width="1.5"/><text x="455" y="294" fill="#fde68a" font-size="10">400 ft AGL Part 107 limit</text>'+
 '</svg>';
// Sectional chart symbols (simplified)
F.chartsym='<svg viewBox="0 0 640 300" '+T+' font-size="12"><rect width="640" height="300" fill="#f4efe1"/>'+
 '<circle cx="70" cy="70" r="40" fill="none" stroke="#1d4ed8" stroke-width="4"/><text x="20" y="130" fill="#111">Class B: solid blue</text>'+
 '<circle cx="230" cy="70" r="40" fill="none" stroke="#a21caf" stroke-width="4"/><text x="180" y="130" fill="#111">Class C: solid magenta</text>'+
 '<circle cx="390" cy="70" r="40" fill="none" stroke="#1d4ed8" stroke-width="3" stroke-dasharray="8 6"/><text x="340" y="130" fill="#111">Class D: dashed blue</text>'+
 '<circle cx="550" cy="70" r="40" fill="none" stroke="#a21caf" stroke-width="3" stroke-dasharray="8 6"/><text x="482" y="130" fill="#111">Class E surface: dashed magenta</text>'+
 '<circle cx="110" cy="215" r="44" fill="none" stroke="#a21caf" stroke-width="14" stroke-opacity=".22"/><circle cx="110" cy="215" r="37" fill="none" stroke="#a21caf" stroke-width="1"/>'+
 '<text x="30" y="285" fill="#111">E from 700 ft AGL: fuzzy magenta</text>'+
 '<path d="M250 175 h120" stroke="#1d4ed8" stroke-width="14" stroke-opacity=".22"/><path d="M250 182 h120" stroke="#1d4ed8"/><text x="236" y="210" fill="#111">E from 1,200 ft AGL: fuzzy blue</text><text x="236" y="226" fill="#555" font-size="11">(the sharp edge is the side where it starts)</text>'+
 '<text x="470" y="185" fill="#1d4ed8" font-weight="700" font-size="16">70</text><line x1="466" y1="190" x2="496" y2="190" stroke="#1d4ed8"/><text x="470" y="207" fill="#1d4ed8" font-weight="700" font-size="16">30</text>'+
 '<text x="420" y="235" fill="#111" font-size="11">B/C numbers: ceiling over floor</text><text x="420" y="250" fill="#111" font-size="11">in hundreds of ft MSL: 7,000 / 3,000</text>'+
 '<text x="560" y="200" fill="#1d4ed8" font-weight="700" font-size="16">[30]</text><text x="420" y="275" fill="#111" font-size="11">Class D: [30] = up to 3,000 ft MSL</text></svg>';
// Quadcopter control: thrust and yaw
F.quad='<svg viewBox="0 0 640 260" '+T+' font-size="12"><rect width="640" height="260" fill="#0e1620"/>'+
 '<g transform="translate(130,130)"><line x1="-60" y1="-60" x2="60" y2="60" stroke="#cbd5e1" stroke-width="6"/><line x1="60" y1="-60" x2="-60" y2="60" stroke="#cbd5e1" stroke-width="6"/>'+
 '<circle cx="-60" cy="-60" r="28" fill="none" stroke="#22c55e" stroke-width="3"/><circle cx="60" cy="60" r="28" fill="none" stroke="#22c55e" stroke-width="3"/>'+
 '<circle cx="60" cy="-60" r="28" fill="none" stroke="#f97316" stroke-width="3"/><circle cx="-60" cy="60" r="28" fill="none" stroke="#f97316" stroke-width="3"/>'+
 '<text x="-74" y="-56" fill="#86efac">CW</text><text x="46" y="64" fill="#86efac">CW</text><text x="44" y="-56" fill="#fdba74">CCW</text><text x="-76" y="64" fill="#fdba74">CCW</text>'+
 '<rect x="-14" y="-14" width="28" height="28" fill="#38bdf8"/><path d="M0 -30 l-8 12 h16z" fill="#facc15"/><text x="-14" y="-100" fill="#facc15">front</text></g>'+
 '<text x="300" y="40" fill="#e2e8f0" font-weight="700">How a quadcopter moves</text>'+
 '<text x="300" y="66" fill="#cbd5e1">Climb / descend: all four motors faster / slower</text>'+
 '<text x="300" y="90" fill="#cbd5e1">Pitch forward: rear motors faster than front</text>'+
 '<text x="300" y="114" fill="#cbd5e1">Roll right: left motors faster than right</text>'+
 '<text x="300" y="138" fill="#cbd5e1">Yaw: speed up one diagonal pair (CW or CCW)</text>'+
 '<text x="300" y="156" fill="#93a3b5" font-size="11">and slow the other; the motor torque that is</text>'+
 '<text x="300" y="172" fill="#93a3b5" font-size="11">left over turns the whole drone the other way.</text>'+
 '<text x="300" y="204" fill="#93a3b5" font-size="11">Diagonal motors spin the same way so their</text><text x="300" y="220" fill="#93a3b5" font-size="11">twisting forces cancel in a hover.</text></svg>';
// Traffic pattern
F.pattern='<svg viewBox="0 0 640 280" '+T+' font-size="12"><rect width="640" height="280" fill="#0e1620"/>'+
 '<rect x="200" y="200" width="240" height="22" fill="#475569"/><text x="214" y="216" fill="#fff" font-weight="700">18</text><text x="406" y="216" fill="#fff" font-weight="700">36</text>'+
 '<path d="M440 211 H560 V70 H120 V211 H200" fill="none" stroke="#facc15" stroke-width="3" marker-end="url(#a)"/>'+
 '<defs><marker id="a" markerWidth="10" markerHeight="10" refX="6" refY="3" orient="auto"><path d="M0,0 L0,6 L8,3 z" fill="#facc15"/></marker></defs>'+
 '<text x="455" y="236" fill="#fde68a">Upwind / departure</text><text x="566" y="140" fill="#fde68a">Crosswind</text><text x="300" y="60" fill="#fde68a">Downwind (parallel, opposite way)</text>'+
 '<text x="54" y="140" fill="#fde68a">Base</text><text x="130" y="240" fill="#fde68a">Final</text>'+
 '<text x="210" y="190" fill="#cbd5e1" font-size="11">Landing on runway 36 (north): standard pattern turns are all to the LEFT</text></svg>';
// Load factor vs bank
F.loadfactor='<svg viewBox="0 0 640 260" '+T+' font-size="12"><rect width="640" height="260" fill="#0e1620"/>'+
 '<line x1="60" y1="220" x2="600" y2="220" stroke="#64748b"/><line x1="60" y1="220" x2="60" y2="20" stroke="#64748b"/>'+
 '<path d="M60 200 L150 197 L240 189 L330 172 L420 140 L465 106 L510 40" fill="none" stroke="#38bdf8" stroke-width="3"/>'+
 '<text x="64" y="240" fill="#93a3b5">0°</text><text x="236" y="240" fill="#93a3b5">30°</text><text x="326" y="240" fill="#93a3b5">45°</text><text x="416" y="240" fill="#93a3b5">60°</text><text x="500" y="240" fill="#93a3b5">75°</text><text x="560" y="240" fill="#93a3b5">bank</text>'+
 '<text x="20" y="204" fill="#93a3b5">1 G</text><text x="20" y="144" fill="#93a3b5">2 G</text><text x="20" y="44" fill="#93a3b5">4 G</text>'+
 '<text x="250" y="182" fill="#e2e8f0">30° → 1.15 G</text><text x="340" y="164" fill="#e2e8f0">45° → 1.41 G</text><text x="430" y="132" fill="#e2e8f0">60° → 2 G</text><text x="520" y="54" fill="#e2e8f0">75° → 3.9 G</text></svg>';
// Rule of thirds
F.thirds='<svg viewBox="0 0 640 360" '+T+' font-size="12"><defs><linearGradient id="sky" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#1e3a5f"/><stop offset="1" stop-color="#f59e0b"/></linearGradient></defs>'+
 '<rect width="640" height="360" fill="url(#sky)"/><rect y="240" width="640" height="120" fill="#14532d"/><path d="M0 300 Q320 250 640 290" stroke="#d6d3d1" stroke-width="18" fill="none"/>'+
 '<line x1="213" y1="0" x2="213" y2="360" stroke="#fff" stroke-opacity=".6"/><line x1="427" y1="0" x2="427" y2="360" stroke="#fff" stroke-opacity=".6"/><line y1="120" x2="640" y2="120" stroke="#fff" stroke-opacity=".6"/><line y1="240" x2="640" y2="240" stroke="#fff" stroke-opacity=".6"/>'+
 '<circle cx="427" cy="272" r="9" fill="#ef4444"/><text x="440" y="266" fill="#fff" font-weight="700">runner on a third</text><text x="230" y="200" fill="#fff">space in front = where they are going</text></svg>';
// METAR decoded
F.metar='<svg viewBox="0 0 640 170" '+T+' font-size="13"><rect width="640" height="170" fill="#0e1620"/>'+
 '<text x="16" y="36" fill="#facc15" font-family="ui-monospace,monospace" font-size="15">KDEN 051853Z 21012G20KT 10SM FEW080 BKN200 08/M06 A3002</text>'+
 '<text x="16" y="66" fill="#cbd5e1">KDEN = airport · 051853Z = 5th day, 18:53 UTC (Zulu)</text>'+
 '<text x="16" y="88" fill="#cbd5e1">21012G20KT = wind FROM 210° true, 12 knots, gusts 20</text>'+
 '<text x="16" y="110" fill="#cbd5e1">10SM = visibility 10 statute miles · FEW080 = a few clouds at 8,000 ft AGL</text>'+
 '<text x="16" y="132" fill="#cbd5e1">BKN200 = broken at 20,000 ft AGL (the ceiling) · 08/M06 = 8 °C, dew point −6 °C</text>'+
 '<text x="16" y="154" fill="#cbd5e1">A3002 = altimeter setting 30.02 inches of mercury</text></svg>';
// 180-degree shutter
F.shutter='<svg viewBox="0 0 640 150" '+T+' font-size="13"><rect width="640" height="150" fill="#0e1620"/>'+
 '<text x="20" y="34" fill="#e2e8f0" font-weight="700">180° shutter rule: shutter ≈ 1 / (2 × frame rate)</text>'+
 '<text x="20" y="66" fill="#cbd5e1">24 fps → 1/50 s · 30 fps → 1/60 s · 60 fps → 1/120 s</text>'+
 '<text x="20" y="96" fill="#cbd5e1">Bright sun at f/2.8 and ISO 100 would need ~1/2000 s, so use an ND filter</text>'+
 '<text x="20" y="118" fill="#cbd5e1">(sunglasses for the lens) to slow the shutter back down for natural motion blur.</text></svg>';
// GSD / overlap
F.overlap='<svg viewBox="0 0 640 230" '+T+' font-size="12"><rect width="640" height="230" fill="#0e1620"/>'+
 '<rect x="60" y="60" width="160" height="110" fill="#38bdf8" fill-opacity=".18" stroke="#38bdf8"/><rect x="110" y="60" width="160" height="110" fill="#38bdf8" fill-opacity=".18" stroke="#38bdf8"/><rect x="160" y="60" width="160" height="110" fill="#38bdf8" fill-opacity=".18" stroke="#38bdf8"/>'+
 '<rect x="60" y="120" width="160" height="110" fill="#facc15" fill-opacity=".12" stroke="#facc15"/>'+
 '<text x="60" y="44" fill="#e2e8f0">Front overlap ~75–80% (along the flight line)</text><text x="230" y="214" fill="#fde68a">Side overlap ~65–70% (between lines)</text>'+
 '<text x="370" y="90" fill="#cbd5e1">GSD = how much ground one pixel covers.</text><text x="370" y="112" fill="#cbd5e1">Fly lower or use a longer lens → smaller GSD</text><text x="370" y="134" fill="#cbd5e1">(more detail) but more photos and flight time.</text></svg>';
// PID loop
F.pid='<svg viewBox="0 0 640 170" '+T+' font-size="12"><rect width="640" height="170" fill="#0e1620"/>'+
 '<rect x="20" y="60" width="90" height="40" rx="8" fill="#18222c" stroke="#38bdf8"/><text x="32" y="85" fill="#e2e8f0">Target angle</text>'+
 '<circle cx="150" cy="80" r="14" fill="none" stroke="#facc15"/><text x="145" y="85" fill="#facc15">Σ</text>'+
 '<rect x="190" y="60" width="110" height="40" rx="8" fill="#18222c" stroke="#38bdf8"/><text x="200" y="85" fill="#e2e8f0">PID controller</text>'+
 '<rect x="340" y="60" width="110" height="40" rx="8" fill="#18222c" stroke="#38bdf8"/><text x="350" y="85" fill="#e2e8f0">ESCs + motors</text>'+
 '<rect x="490" y="60" width="120" height="40" rx="8" fill="#18222c" stroke="#38bdf8"/><text x="500" y="85" fill="#e2e8f0">Drone (physics)</text>'+
 '<path d="M110 80 H136 M164 80 H190 M300 80 H340 M450 80 H490" stroke="#cbd5e1" stroke-width="2"/>'+
 '<path d="M550 100 V140 H150 V94" stroke="#22c55e" stroke-width="2" fill="none"/><text x="260" y="156" fill="#86efac">IMU measures the actual angle (feedback), error = target − actual</text>'+
 '<text x="190" y="40" fill="#93a3b5">P: push on the error now · I: fix steady drift · D: damp the overshoot</text></svg>';
})(window.FIGS);
