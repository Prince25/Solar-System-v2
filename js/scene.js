/* DOM scene graph construction, seeded 3D starfield, belts, and screen-space label nodes. */
(() => {
    "use strict";
    const SS = (globalThis.SolarSystem = globalThis.SolarSystem || {});
    const { BODIES, SUN, COMETS } = SS.data;
    const { DEG, TAU, SUN_GLOW1, SUN_GLOW2, $, clamp, sunPx, bodyPx } = SS.state;

    const plane = $("#plane");
    const viewport = $("#viewport");
    const labelsLayer = $("#labels");
    const VIEW = [];             // one entry per drawable body
    const SCALES = [];           // local .body-scale nodes (keeps sprites, rings, and moons locked)
    const BB = [];               // billboard elements (rotated back to face camera, unscaled)
    const RINGS = [];            // { back, front, tiltR } updated for exact yaw/pitch front-back split
    const BY_NAME = new Map();

    /* Deterministic PRNG so belts, starfield, and galactic dust stay repeatable. */
    function mulberry32(seed) {
        let a = seed >>> 0;
        return () => {
            a = (a + 0x6D2B79F5) >>> 0;
            let t = Math.imul(a ^ (a >>> 15), 1 | a);
            t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
            return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
        };
    }

    const rand = mulberry32(0x501A2000);

    /* Illustrative asteroid + Kuiper belts (400 rocks) drawn on canvas, not DOM —
       400 composited layers soften zoomed views. Pre-bucketed by alpha for batched fills. */
    const BELTS = { asteroid: [[], [], [], []], kuiper: [[], [], [], []] };

    /* 3D celestial-sphere starfield and Milky Way band, projected on canvas by drawStars(). */
    const STAR_COLORS = ["#cfe0ff", "#edf2ff", "#fff7e8", "#ffe0b8", "#ffc8b0"];
    const STARS = [];
    const MILKY = [];

    function el(cls, parent, before) {
        const d = document.createElement("div");
        if (cls) d.className = cls;
        if (parent) {
            if (before) parent.insertBefore(d, before);
            else parent.appendChild(d);
        }
        return d;
    }

    function makeScaleRoot(parent) {
        const sc = el("body-scale", parent);
        SCALES.push(sc);
        return sc;
    }

    function makeBillboard(parent) {
        const bb = el("bb", parent);
        BB.push(bb);
        return bb;
    }

    function makeSprite(parent, b, d, cls) {
        const sprite = el("sprite" + (cls ? " " + cls : ""), parent);
        sprite.style.setProperty("--c", b.color);
        if (b.atmo) sprite.style.setProperty("--atmo", b.atmo);
        sprite.style.width = d + "px";
        sprite.style.height = d + "px";
        const tex = el("tex", sprite);
        if (b.tex) tex.style.backgroundImage = b.tex;
        el("shade", sprite);
        return { sprite, tex };
    }

    function makeHit(parent, name, hitPx) {
        const hit = el("hit", parent);
        hit.style.width = hit.style.height = hitPx + "px";
        hit.dataset.body = name;
        hit.tabIndex = 0;
        hit.setAttribute("role", "button");
        hit.setAttribute("aria-label", name);
        return hit;
    }

    function makeScreenLabel(text, isMoon) {
        const s = document.createElement("span");
        s.className = isMoon ? "slabel moon-label" : "slabel";
        s.textContent = text;
        labelsLayer.appendChild(s);
        return s;
    }

    function makeRingSet(parent, b, d, bb) {
        if (!b.rings) return null;
        const size = d * b.rings.outer;
        const backPlane = el("ring-plane", parent, bb);
        backPlane.style.transform = `rotateX(${b.tilt}deg)`;
        const back = el("ring ring-back", backPlane);
        back.style.width = back.style.height = size + "px";
        back.style.left = back.style.top = (-size / 2) + "px";
        back.style.background = b.rings.grad;

        const frontPlane = el("ring-plane", parent, null);
        frontPlane.style.transform = `rotateX(${b.tilt}deg)`;
        const front = el("ring ring-front", frontPlane);
        front.style.width = front.style.height = size + "px";
        front.style.left = front.style.top = (-size / 2) + "px";
        front.style.background = b.rings.grad;

        const rs = { back, front, tiltR: b.tilt * DEG };
        RINGS.push(rs);
        return rs;
    }

    function buildSun() {
        const root = el("body", plane);
        const sc = makeScaleRoot(root);
        const bb = makeBillboard(sc);
        const d = sunPx();

        const glow = el("sun-glow sun-corona", bb);
        glow.style.width = glow.style.height = d * SUN_GLOW1 + "px";
        const glow2 = el("sun-glow", bb);
        glow2.style.width = glow2.style.height = d * SUN_GLOW2 + "px";

        const sprite = el("sprite sun", bb);
        sprite.style.setProperty("--c", SUN.color);
        sprite.style.width = d + "px";
        sprite.style.height = d + "px";
        sprite.style.backgroundImage = "radial-gradient(circle at 50% 50%, #fffbe8 0%, #ffe27a 38%, #ffb03a 68%, #ff7a18 100%)";
        sprite.style.boxShadow = "0 0 34px 8px rgba(255,180,60,.65)";
        const hit = makeHit(bb, SUN.name, Math.max(d, 26));
        const labelEl = makeScreenLabel(SUN.name, false);

        const v = {
            b: SUN, isSun: true, priority: 2,
            el: root, sc, sprite, tex: null, hit, labelEl, labelW: 0,
            bb, glow, glow2, moons: [], sizePx: d,
            pos: { x: 0, y: 0, z: 0, xAU: 0, yAU: 0, zAU: 0, rAU: 0 }
        };
        VIEW.push(v);
        return v;
    }

    function buildBody(b) {
        const root = el("body", plane);
        const sc = makeScaleRoot(root);
        const bb = makeBillboard(sc);
        const d = bodyPx(b.re);
        const { sprite, tex } = makeSprite(bb, b, d);
        if (b.bands !== undefined) tex.style.transform = `rotate(${b.tilt}deg)`;
        const hit = makeHit(bb, b.name, Math.max(d, 20));
        const labelEl = makeScreenLabel(b.name, false);

        const ringSet = makeRingSet(sc, b, d, bb);

        const moons = [];
        for (const m of (b.moonsList || [])) {
            const mroot = el("moon", sc);
            const mbb = makeBillboard(mroot);
            const md = Math.max(1.6, d * m.size * 0.85);
            const ms = el("sprite", mbb);
            ms.style.setProperty("--c", m.color);
            ms.style.width = ms.style.height = md + "px";
            ms.style.boxShadow = "none";
            el("shade", ms);
            const mLabelEl = makeScreenLabel(m.name, true);
            moons.push({
                m, el: mroot, sprite: ms, labelEl: mLabelEl, labelW: 0,
                radius: (d / 2) * m.r, size: md, phase: rand() * TAU,
                mx: 0, my: 0, mz: 0
            });
        }

        const v = {
            b, priority: b.group === "dwarf" ? 4 : 3,
            el: root, sc, sprite, tex, hit, labelEl, labelW: 0,
            bb, moons, ringSet, sizePx: d, pos: null
        };
        VIEW.push(v);
        return v;
    }

    function buildComet(c) {
        const root = el("body comet", plane);
        const sc = makeScaleRoot(root);
        const bb = makeBillboard(sc);
        const tail = el("tail", bb);
        const ion = el("ion-tail", bb);
        const d = 4;
        const sprite = el("sprite", bb);
        sprite.style.setProperty("--c", c.color);
        sprite.style.width = sprite.style.height = d + "px";
        sprite.style.boxShadow = "0 0 10px 2px rgba(190,230,255,.8)";
        const hit = makeHit(bb, c.name, 18);
        const labelEl = makeScreenLabel(c.name, false);

        const v = {
            b: c, isComet: true, priority: 5,
            el: root, sc, sprite, tex: null, hit, labelEl, labelW: 0,
            bb, tail, ion, sizePx: d, moons: [], pos: null
        };
        VIEW.push(v);
        return v;
    }

    function buildRocks(group, count, aMin, aMax, iMax) {
        const buckets = BELTS[group];
        for (let i = 0; i < count; i++) {
            const a = aMin + Math.pow(rand(), 0.7) * (aMax - aMin);
            const e = rand() * (group === "asteroid" ? 0.16 : 0.12);
            const inc = (rand() * 2 - 1) * iMax * DEG;
            const node = rand() * TAU;
            const size = group === "asteroid" ? 1 + rand() * 2.4 : 1 + rand() * 1.8;
            const alpha = 0.35 + rand() * 0.55;
            buckets[clamp(Math.floor(alpha * 4), 0, 3)].push({
                a, e, size,
                cO: Math.cos(node), sO: Math.sin(node), sinInc: Math.sin(inc),
                phase: rand() * TAU, P: Math.pow(a, 1.5) * 365.25
            });
        }
    }

    function buildStarfield() {
        for (let i = 0; i < 540; i++) {
            const z = rand() * 2 - 1;
            const theta = rand() * TAU;
            const rho = Math.sqrt(Math.max(0, 1 - z * z));
            const r = rand();
            const colorIdx = r < 0.14 ? 0 : r < 0.52 ? 1 : r < 0.78 ? 2 : r < 0.92 ? 3 : 4;
            STARS.push({
                x: rho * Math.cos(theta),
                y: rho * Math.sin(theta),
                z,
                size: 0.6 + Math.pow(rand(), 2.2) * 1.8,
                alpha: 0.28 + rand() * 0.67,
                phase: rand() * TAU,
                speed: 0.6 + rand() * 1.8,
                color: STAR_COLORS[colorIdx]
            });
        }

        /* J2000 galactic plane tilted 60.2 deg to ecliptic, ascending node 282.86 deg. */
        const gi = 60.2 * DEG, gO = 282.86 * DEG;
        const ci = Math.cos(gi), si = Math.sin(gi);
        const cO = Math.cos(gO), sO = Math.sin(gO);
        for (let i = 0; i < 84; i++) {
            const u = (i / 84) * TAU + (rand() - 0.5) * 0.08;
            const lat = (rand() - 0.5) * 0.18;
            const cl = Math.cos(lat), sl = Math.sin(lat);
            const cu = Math.cos(u), su = Math.sin(u);
            const bx = cl * cu, by = cl * su, bz = sl;
            const y1 = by * ci - bz * si;
            const z1 = by * si + bz * ci;
            MILKY.push({
                x: bx * cO - y1 * sO,
                y: bx * sO + y1 * cO,
                z: z1,
                r: 0.08 + rand() * 0.11,
                alpha: 0.018 + rand() * 0.025,
                tint: i % 3 === 0 ? "69,182,200" : "210,224,238"
            });
        }
    }

    function measureLabelWidths() {
        for (const v of VIEW) {
            v.labelW = Math.ceil(v.labelEl.getBoundingClientRect().width) || v.b.name.length * 7;
            for (const mo of v.moons) {
                mo.labelW = Math.ceil(mo.labelEl.getBoundingClientRect().width) || mo.m.name.length * 6;
            }
        }
    }

    function initScene() {
        buildSun();
        for (const b of BODIES) buildBody(b);
        for (const c of COMETS) buildComet(c);
        buildRocks("asteroid", 240, 2.06, 3.4, 12);
        buildRocks("kuiper", 160, 34, 52, 16);
        buildStarfield();
        for (const v of VIEW) BY_NAME.set(v.b.name, v);
        measureLabelWidths();
    }

    function applySizes() {
        for (const v of VIEW) {
            const d = v.isSun ? sunPx() : v.isComet ? 4 : bodyPx(v.b.re);
            v.sizePx = d;
            v.sprite.style.width = v.sprite.style.height = d + "px";
            v.hit.style.width = v.hit.style.height = Math.max(d, v.isSun ? 26 : v.isComet ? 18 : 20) + "px";
            if (v.isSun) {
                v.glow.style.width = v.glow.style.height = d * SUN_GLOW1 + "px";
                v.glow2.style.width = v.glow2.style.height = d * SUN_GLOW2 + "px";
            }
            if (v.ringSet) {
                const size = d * v.b.rings.outer;
                for (const node of [v.ringSet.back, v.ringSet.front]) {
                    node.style.width = node.style.height = size + "px";
                    node.style.left = node.style.top = (-size / 2) + "px";
                }
            }
            for (const mo of v.moons) {
                mo.radius = (d / 2) * mo.m.r;
                const md = Math.max(1.6, d * mo.m.size * 0.85);
                mo.size = md;
                mo.sprite.style.width = mo.sprite.style.height = md + "px";
            }
        }
    }

    SS.scene = {
        plane, viewport, labelsLayer,
        VIEW, SCALES, BB, RINGS, BY_NAME, BELTS, STARS, MILKY,
        initScene, applySizes
    };
})();
