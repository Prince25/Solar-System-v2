/* J2000.0 Keplerian elements (a in AU, angles in deg, P in days) and physical facts. */
(() => {
    "use strict";
    const SS = (globalThis.SolarSystem = globalThis.SolarSystem || {});
    const DEG = Math.PI / 180;

    const BODIES = [
        {
            name: "Mercury", group: "planet", tag: "Terrestrial planet", color: "#9c8b74",
            a: 0.387098, e: 0.205630, i: 7.005, node: 48.331, peri: 77.456, L0: 252.251, P: 87.969,
            re: 0.383, rot: 58.646, tilt: 0.03,
            tex: "radial-gradient(circle at 22% 34%, rgba(255,255,255,.22) 0 7%, transparent 8%), radial-gradient(circle at 62% 58%, rgba(0,0,0,.35) 0 9%, transparent 10%), radial-gradient(circle at 84% 28%, rgba(255,255,255,.16) 0 5%, transparent 6%)",
            diameter: "4,879 km", mass: "3.30×10²³ kg", gravity: "3.7 m/s²",
            atmosphere: "Exosphere (He, H₂, O)", moons: 0, temp: "−65 … 430 °C",
            distance: "57.9 million km", year: "88.0 Earth days", day: "58.6 Earth days",
            fact: "From Mercury's surface, a solar day lasts two Mercury years. Near perihelion the Sun briefly stalls, reverses, and moves forward again."
        },
        {
            name: "Venus", group: "planet", tag: "Terrestrial planet", color: "#d9b878", atmo: "rgba(235, 200, 130, 0.38)",
            a: 0.723332, e: 0.006772, i: 3.395, node: 76.680, peri: 131.564, L0: 181.980, P: 224.701,
            re: 0.949, rot: -243.02, tilt: 177.4,
            tex: "radial-gradient(ellipse at 30% 30%, rgba(255,255,255,.28) 0 22%, transparent 24%), repeating-linear-gradient(72deg, rgba(255,255,255,.10) 0 6%, rgba(120,80,30,.10) 6% 13%)",
            diameter: "12,104 km", mass: "4.87×10²⁴ kg", gravity: "8.87 m/s²",
            atmosphere: "CO₂ 96.5%, N₂ 3.5%", moons: 0, temp: "462 °C mean",
            distance: "108.2 million km", year: "224.7 Earth days", day: "243 Earth days (retrograde)",
            fact: "Venus spins backwards, and so slowly that a Venusian day outlasts its year."
        },
        {
            name: "Earth", group: "planet", tag: "Terrestrial planet", color: "#5b8fd6", atmo: "rgba(110, 180, 255, 0.55)",
            a: 1.000000, e: 0.016710, i: 0.0, node: 0.0, peri: 102.947, L0: 100.464, P: 365.256,
            re: 1.0, rot: 0.99727, tilt: 23.44,
            tex: "radial-gradient(ellipse at 26% 42%, #2f7d3f 0 16%, transparent 18%), radial-gradient(ellipse at 58% 62%, #35854a 0 11%, transparent 13%), radial-gradient(ellipse at 78% 34%, #3d7a46 0 9%, transparent 11%), linear-gradient(180deg, rgba(255,255,255,.75) 0 5%, transparent 8%, transparent 92%, rgba(255,255,255,.7) 95%)",
            diameter: "12,756 km", mass: "5.97×10²⁴ kg", gravity: "9.81 m/s²",
            atmosphere: "N₂ 78%, O₂ 21%, Ar 0.9%", moons: 1, temp: "15 °C mean",
            distance: "149.6 million km", year: "365.25 days", day: "23 h 56 m",
            fact: "The only known world with enough atmospheric pressure for liquid water to sit on the surface.",
            moonsList: [
                { name: "Moon", r: 2.6, P: 27.32, size: 0.273, color: "#cfcac2" }
            ]
        },
        {
            name: "Mars", group: "planet", tag: "Terrestrial planet", color: "#c1552b", atmo: "rgba(220, 120, 80, 0.30)",
            a: 1.523679, e: 0.093400, i: 1.850, node: 49.558, peri: 336.041, L0: 355.453, P: 686.980,
            re: 0.532, rot: 1.02596, tilt: 25.19,
            tex: "radial-gradient(ellipse at 30% 35%, rgba(255,220,180,.30) 0 14%, transparent 16%), radial-gradient(circle at 66% 60%, rgba(80,25,10,.4) 0 12%, transparent 14%), linear-gradient(180deg, rgba(255,255,255,.55) 0 6%, transparent 9%, transparent 90%, rgba(255,255,255,.45) 95%)",
            diameter: "6,792 km", mass: "6.42×10²³ kg", gravity: "3.72 m/s²",
            atmosphere: "CO₂ 95%, N₂ 2.7%", moons: 2, temp: "−65 °C mean",
            distance: "227.9 million km", year: "687 Earth days", day: "24 h 37 m",
            fact: "Olympus Mons rises 22 km, roughly two and a half times the height of Mount Everest.",
            moonsList: [
                { name: "Phobos", r: 1.9, P: 0.319, size: 0.1, color: "#9c8d7c" },
                { name: "Deimos", r: 2.8, P: 1.263, size: 0.08, color: "#8f8577" }
            ]
        },
        {
            name: "Jupiter", group: "planet", tag: "Gas giant", color: "#d8a67c", atmo: "rgba(232, 190, 148, 0.28)",
            a: 5.202607, e: 0.048498, i: 1.303, node: 100.464, peri: 14.753, L0: 34.396, P: 4332.589,
            re: 11.209, rot: 0.41354, tilt: 3.13, bands: 8,
            tex: "repeating-linear-gradient(4deg, rgba(255,245,230,.20) 0 5%, rgba(150,95,55,.24) 5% 11%, rgba(240,220,200,.12) 11% 16%), radial-gradient(ellipse at 70% 66%, rgba(200,70,50,.5) 0 5%, transparent 7%)",
            diameter: "142,984 km", mass: "1.898×10²⁷ kg", gravity: "24.79 m/s²",
            atmosphere: "H₂ 90%, He 10%", moons: 95, temp: "−110 °C cloud top",
            distance: "778.5 million km", year: "11.86 Earth years", day: "9 h 56 m",
            fact: "Jupiter's Great Red Spot is a storm wider than Earth that has been turning for centuries.",
            moonsList: [
                { name: "Io", r: 2.1, P: 1.769, size: 0.29, color: "#e8d98a" },
                { name: "Europa", r: 2.7, P: 3.551, size: 0.24, color: "#dcd2c0" },
                { name: "Ganymede", r: 3.4, P: 7.155, size: 0.41, color: "#b9a893" },
                { name: "Callisto", r: 4.3, P: 16.689, size: 0.38, color: "#8f8577" }
            ]
        },
        {
            name: "Saturn", group: "planet", tag: "Gas giant", color: "#e3d3a8", atmo: "rgba(238, 222, 180, 0.26)",
            a: 9.554909, e: 0.055546, i: 2.489, node: 113.665, peri: 92.432, L0: 49.954, P: 10759.22,
            re: 9.449, rot: 0.44401, tilt: 26.73, bands: 6,
            rings: {
                inner: 1.32, outer: 2.45, color: "rgba(226,205,164,0.55)",
                grad: "radial-gradient(circle, transparent 0 53%, rgba(162,146,120,0.18) 54% 58%, rgba(196,178,144,0.34) 59% 63%, rgba(235,218,178,0.82) 64% 72%, rgba(214,196,158,0.68) 73% 77%, rgba(14,14,16,0.08) 78% 81%, rgba(210,192,158,0.56) 82% 88%, rgba(196,178,146,0.42) 89% 93%, rgba(180,164,136,0.22) 94% 96%, transparent 97%)"
            },
            tex: "repeating-linear-gradient(26deg, rgba(255,250,235,.20) 0 6%, rgba(170,140,95,.20) 6% 13%, rgba(250,240,220,.10) 13% 19%)",
            diameter: "120,536 km", mass: "5.68×10²⁶ kg", gravity: "10.44 m/s²",
            atmosphere: "H₂ 96%, He 3%", moons: 274, temp: "−140 °C cloud top",
            distance: "1.43 billion km", year: "29.46 Earth years", day: "10 h 33 m",
            fact: "Saturn's mean density is 0.69 g/cm³, less than liquid water.",
            moonsList: [
                { name: "Titan", r: 3.6, P: 15.945, size: 0.40, color: "#d9a765" },
                { name: "Rhea", r: 2.5, P: 4.518, size: 0.12, color: "#c9c3b6" }
            ]
        },
        {
            name: "Uranus", group: "planet", tag: "Ice giant", color: "#9fdfe6", atmo: "rgba(155, 226, 236, 0.34)",
            a: 19.218446, e: 0.046381, i: 0.773, node: 74.006, peri: 170.964, L0: 313.238, P: 30688.5,
            re: 4.007, rot: -0.71833, tilt: 97.77, bands: 90,
            rings: {
                inner: 1.55, outer: 2.2, color: "rgba(160,215,230,0.30)",
                grad: "radial-gradient(circle, transparent 0 68%, rgba(160,215,230,0.22) 69% 71%, transparent 72% 76%, rgba(175,225,238,0.28) 77% 79%, transparent 80% 85%, rgba(190,232,242,0.36) 86% 88%, transparent 89%)"
            },
            tex: "repeating-linear-gradient(88deg, rgba(255,255,255,.14) 0 8%, rgba(90,150,170,.16) 8% 17%)",
            diameter: "51,118 km", mass: "8.68×10²⁵ kg", gravity: "8.69 m/s²",
            atmosphere: "H₂ 83%, He 15%, CH₄ 2%", moons: 28, temp: "−195 °C cloud top",
            distance: "2.87 billion km", year: "84 Earth years", day: "17 h 14 m (retrograde)",
            fact: "Uranus rolls along its orbit at a 98° axial tilt, giving each pole 42 years of sunlight followed by 42 years of night.",
            moonsList: [
                { name: "Titania", r: 2.9, P: 8.706, size: 0.17, color: "#c4bfb4" },
                { name: "Oberon", r: 3.7, P: 13.463, size: 0.15, color: "#b4ada2" }
            ]
        },
        {
            name: "Neptune", group: "planet", tag: "Ice giant", color: "#4a6fd0", atmo: "rgba(96, 146, 245, 0.42)",
            a: 30.110422, e: 0.009456, i: 1.770, node: 131.784, peri: 44.971, L0: 304.880, P: 60182,
            re: 3.883, rot: 0.67125, tilt: 28.32, bands: 24,
            rings: {
                inner: 1.55, outer: 2.1, color: "rgba(110,140,220,0.25)",
                grad: "radial-gradient(circle, transparent 0 72%, rgba(110,140,220,0.20) 73% 75%, transparent 76% 84%, rgba(130,165,235,0.24) 85% 87%, transparent 88%)"
            },
            tex: "repeating-linear-gradient(28deg, rgba(200,225,255,.14) 0 9%, rgba(30,50,120,.22) 9% 18%), radial-gradient(ellipse at 62% 60%, rgba(20,30,80,.6) 0 6%, transparent 8%)",
            diameter: "49,528 km", mass: "1.024×10²⁶ kg", gravity: "11.15 m/s²",
            atmosphere: "H₂ 80%, He 19%, CH₄ 1%", moons: 16, temp: "−200 °C cloud top",
            distance: "4.50 billion km", year: "164.8 Earth years", day: "16 h 6 m",
            fact: "Neptune was found by mathematics first: Le Verrier predicted its position, then Galle saw it.",
            moonsList: [
                { name: "Triton", r: 3.2, P: -5.877, size: 0.21, color: "#cfd6d2" }
            ]
        },
        {
            name: "Pluto", group: "dwarf", tag: "Dwarf planet · Kuiper belt", color: "#c8b39a",
            a: 39.482, e: 0.24883, i: 17.16, node: 110.299, peri: 224.068, L0: 238.929, P: 90560,
            re: 0.186, rot: -6.3872, tilt: 122.5,
            tex: "radial-gradient(circle at 35% 40%, rgba(255,240,215,.32) 0 13%, transparent 15%), radial-gradient(circle at 70% 62%, rgba(90,65,50,.4) 0 10%, transparent 12%)",
            diameter: "2,377 km", mass: "1.30×10²² kg", gravity: "0.62 m/s²",
            atmosphere: "Thin N₂, CH₄, CO", moons: 5, temp: "−229 °C mean",
            distance: "5.91 billion km", year: "248 Earth years", day: "6.4 Earth days (retrograde)",
            fact: "Pluto and Charon are tidally locked: they orbit a shared barycentre that sits in empty space.",
            moonsList: [
                { name: "Charon", r: 2.2, P: 6.387, size: 0.12, color: "#b8ada0" }
            ]
        },
        {
            name: "Ceres", group: "dwarf", tag: "Dwarf planet · asteroid belt", color: "#8f8a80",
            a: 2.7675, e: 0.0757, i: 10.59, node: 80.305, peri: 153.902, L0: 161.37, P: 1681.6,
            re: 0.092, rot: 0.3781, tilt: 4,
            tex: "radial-gradient(circle at 40% 45%, rgba(255,255,255,.35) 0 4%, transparent 5%), radial-gradient(circle at 65% 30%, rgba(255,255,255,.2) 0 3%, transparent 4%)",
            diameter: "940 km", mass: "9.4×10²⁰ kg", gravity: "0.28 m/s²",
            atmosphere: "Trace water vapour", moons: 0, temp: "−105 °C mean",
            distance: "413 million km", year: "4.6 Earth years", day: "9 h 4 m",
            fact: "Ceres holds more fresh water than Earth: briny pockets hide beneath its cratered crust."
        }
    ];

    const SUN = {
        name: "Sun", tag: "G2V main-sequence star", color: "#ffcf4a",
        re: 109.2, rot: 25.38,
        diameter: "1,391,000 km", mass: "1.989×10³⁰ kg", gravity: "274 m/s²",
        atmosphere: "H 73%, He 25%, O/C/Fe 2%", temp: "5,505 °C surface · 15 M°C core",
        year: "230 Myr around the galactic centre", day: "25.4 Earth days (equator)",
        fact: "The Sun contains 99.86% of all the mass in the solar system; Jupiter carries most of the rest."
    };

    const COMETS = [
        {
            name: "Halley", tag: "Periodic comet", color: "#bfe6ff", a: 17.834, e: 0.96714, i: 162.26, node: 58.42, peri: 169.75, L0: 236.03, P: 27563, rot: 0.062, re: 0.005, tail: 160,
            diameter: "11 km nucleus", mass: "2.2×10¹⁴ kg", gravity: "≈ 0.0001 m/s²", atmosphere: "Coma: H₂O, CO, CO₂, dust", moons: 0, temp: "−70 °C near 1 AU",
            fact: "Halley orbits retrograde at a 162° inclination and has been recorded every 75–76 years since 240 BC."
        },
        {
            name: "Encke", tag: "Periodic comet", color: "#d8f2ff", a: 2.215, e: 0.848, i: 11.8, node: 334.57, peri: 161.11, L0: 87.50, P: 1206.9, rot: 0.02, re: 0.004, tail: 90,
            diameter: "4.8 km nucleus", mass: "6.6×10¹³ kg", gravity: "≈ 0.00003 m/s²", atmosphere: "Thin dust coma, unusually gas-poor", moons: 0, temp: "−40 °C near perihelion",
            fact: "Encke has the shortest known cometary orbit at 3.3 years and feeds the Southern Taurid meteor shower."
        },
        {
            name: "Hale-Bopp", tag: "Long-period comet", color: "#e8f4ff", a: 186.0, e: 0.99509, i: 89.43, node: 282.47, peri: 53.06, L0: 53.45, P: 926645, rot: 0.1, re: 0.008, tail: 260,
            diameter: "60 km nucleus", mass: "≈ 1×10¹⁷ kg", gravity: "≈ 0.0006 m/s²", atmosphere: "Dust-rich coma, double tail", moons: 0, temp: "−30 °C near perihelion",
            fact: "Hale-Bopp stayed visible to the naked eye for 18 months in 1996-97, longer than any comet on record."
        }
    ];

    const EVENTS = [
        { label: "Today (live)", date: "today" },
        { label: "J2000.0 Epoch (2000-01-01)", date: "2000-01-01" },
        { label: "Halley Perihelion (1986-02-09)", date: "1986-02-09", focus: "Halley", layer: "comets" },
        { label: "Hale-Bopp Perihelion (1997-04-01)", date: "1997-04-01", focus: "Hale-Bopp", layer: "comets" },
        { label: "Great Conjunction (2020-12-21)", date: "2020-12-21", focus: "Jupiter" },
        { label: "Encke Perihelion (2027-02-10)", date: "2027-02-10", focus: "Encke", layer: "comets" },
        { label: "Halley Return (2061-07-28)", date: "2061-07-28", focus: "Halley", layer: "comets" }
    ];

    const ALL_ELEMENTS = [...BODIES, ...COMETS];
    for (const b of ALL_ELEMENTS) {
        b.nodeR = b.node * DEG;
        b.iR = b.i * DEG;
        b.periR = b.peri * DEG;
        b.L0R = b.L0 * DEG;
        b.w = b.periR - b.nodeR;
        b.iEx = b.iR;
    }

    SS.data = { BODIES, SUN, COMETS, EVENTS, ALL_ELEMENTS };
})();
