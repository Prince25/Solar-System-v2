/* DOM scene graph construction, belt generation, and body sizing. */
(() => {
    "use strict";
    const SS = (globalThis.SolarSystem = globalThis.SolarSystem || {});
    const { BODIES, SUN, COMETS } = SS.data;
    const { DEG, TAU, SUN_GLOW1, SUN_GLOW2, $, clamp, sunPx, bodyPx } = SS.state;

    const plane = $("#plane");
    const viewport = $("#viewport");
    const stars = $("#stars");
    const VIEW = [];             // one entry per drawable body
    const BB = [];               // every billboard element (rotated back to face the camera)
    const BY_NAME = new Map();

    /* Illustrative asteroid + Kuiper belts (400 rocks) drawn on canvas, not DOM —
       400 composited layers soften zoomed views. Pre-bucketed by alpha for batched fills. */
    const BELTS = { asteroid: [[], [], [], []], kuiper: [[], [], [], []] };

    function el(cls, parent, before) {
        const d = document.createElement("div");
        if (cls) d.className = cls;
        if (parent) {
            if (before) parent.insertBefore(d, before);
            else parent.appendChild(d);
        }
        return d;
    }

    function makeBillboard(parent) {
        const bb = el("bb", parent);
        BB.push(bb);
        return bb;
    }

    function makeSprite(parent, b, d, cls) {
        const sprite = el("sprite" + (cls ? " " + cls : ""), parent);
        sprite.style.setProperty("--c", b.color);
        sprite.style.width = d + "px";
        sprite.style.height = d + "px";
        const tex = el("tex", sprite);
        if (b.tex) tex.style.backgroundImage = b.tex;
        el("shade", sprite);
        return { sprite, tex };
    }

    function makeHitAndLabel(parent, name, hitPx, labelOff) {
        const hit = el("hit", parent);
        hit.style.width = hit.style.height = hitPx + "px";
        hit.dataset.body = name;
        hit.tabIndex = 0;
        hit.setAttribute("role", "button");
        hit.setAttribute("aria-label", name);
        const label = el("label", parent);
        label.textContent = name;
        label.style.setProperty("--off", labelOff + "px");
        return { hit, label };
    }

    function layoutRings(root, b, d, half, before) {
        if (!b.rings) return [];
        const out = d * b.rings.outer, inn = d * b.rings.inner;
        const list = [];
        for (let i = 0; i < 2; i++) {
            const o = i === 0 ? out : out * 0.86;
            const n = i === 0 ? inn * 1.06 : out * 0.9;
            const w = Math.max(1, (o - n) / 2);
            const ring = el("ring", root, before);
            ring.style.width = ring.style.height = o + "px";
            ring.style.left = ring.style.top = (-o / 2) + "px";
            ring.style.borderWidth = w + "px";
            ring.style.borderColor = b.rings.color;
            ring.style.clipPath = half === "back" ? "inset(0 0 47% 0)" : "inset(47% 0 0 0)";
            ring.style.transform = `rotateX(${b.tilt}deg)`;
            list.push(ring);
        }
        return list;
    }

    function buildSun() {
        const root = el("body", plane);
        const bb = makeBillboard(root);
        const d = sunPx();

        /* the corona faces the camera, like everything else that has no surface detail */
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
        const { hit, label } = makeHitAndLabel(bb, SUN.name, Math.max(d, 26), d / 2 + 8);

        const v = { b: SUN, isSun: true, el: root, sprite, tex: null, hit, label, bb, glow, glow2, moons: [], sizePx: d, pos: { x: 0, y: 0, z: 0, rAU: 0 } };
        VIEW.push(v);
        return v;
    }

    function buildBody(b) {
        const root = el("body", plane);
        const bb = makeBillboard(root);
        const d = bodyPx(b.re);
        const { sprite, tex } = makeSprite(bb, b, d);
        if (b.bands !== undefined) tex.style.transform = `rotate(${b.tilt}deg)`;
        const { hit, label } = makeHitAndLabel(bb, b.name, Math.max(d, 20), d / 2 + 8);

        const rings = [].concat(layoutRings(root, b, d, "back", bb), layoutRings(root, b, d, "front", null));

        const moons = [];
        for (const m of (b.moonsList || [])) {
            const mroot = el("moon", root);
            const mbb = makeBillboard(mroot);
            const md = Math.max(1.6, d * m.size * 0.85);
            const ms = el("sprite", mbb);
            ms.style.setProperty("--c", m.color);
            ms.style.width = ms.style.height = md + "px";
            ms.style.boxShadow = "none";
            el("shade", ms);
            moons.push({ m, el: mroot, sprite: ms, radius: (d / 2) * m.r, size: md, phase: Math.random() * TAU });
        }

        const v = { b, el: root, sprite, tex, hit, label, bb, moons, rings, sizePx: d, pos: null };
        VIEW.push(v);
        return v;
    }

    function buildComet(c) {
        const root = el("body comet", plane);
        const tail = el("tail", root);
        const ion = el("ion-tail", root);
        const bb = makeBillboard(root);
        const d = 4;
        const sprite = el("sprite", bb);
        sprite.style.setProperty("--c", c.color);
        sprite.style.width = sprite.style.height = d + "px";
        sprite.style.boxShadow = "0 0 10px 2px rgba(190,230,255,.8)";
        const { hit, label } = makeHitAndLabel(bb, c.name, 18, 10);
        const v = { b: c, isComet: true, el: root, sprite, tex: null, hit, label, bb, tail, ion, sizePx: d, moons: [], pos: null };
        VIEW.push(v);
        return v;
    }

    function buildRocks(group, count, aMin, aMax, iMax) {
        const buckets = BELTS[group];
        for (let i = 0; i < count; i++) {
            const a = aMin + Math.pow(Math.random(), 0.7) * (aMax - aMin);
            const e = Math.random() * (group === "asteroid" ? 0.16 : 0.12);
            const inc = (Math.random() * 2 - 1) * iMax * DEG;
            const node = Math.random() * TAU;
            const size = group === "asteroid" ? 1 + Math.random() * 2.4 : 1 + Math.random() * 1.8;
            const alpha = 0.35 + Math.random() * 0.55;
            buckets[clamp(Math.floor(alpha * 4), 0, 3)].push({
                a, e, size,
                cO: Math.cos(node), sO: Math.sin(node), sinInc: Math.sin(inc),
                phase: Math.random() * TAU, P: Math.pow(a, 1.5) * 365.25
            });
        }
    }

    function buildStars() {
        const frag = document.createDocumentFragment();
        for (let i = 0; i < 320; i++) {
            const s = el("star");
            const size = Math.random() * Math.random() * 2.6 + 0.6;
            s.style.width = s.style.height = size.toFixed(2) + "px";
            s.style.left = (Math.random() * 100).toFixed(2) + "%";
            s.style.top = (Math.random() * 100).toFixed(2) + "%";
            s.style.animationDuration = (2.5 + Math.random() * 6).toFixed(2) + "s";
            s.style.animationDelay = (-Math.random() * 6).toFixed(2) + "s";
            if (Math.random() > 0.86) s.style.background = ["#cfe0ff", "#ffe6c4", "#ffd0d0"][Math.floor(Math.random() * 3)];
            frag.appendChild(s);
        }
        stars.appendChild(frag);
    }

    function initScene() {
        buildSun();
        for (const b of BODIES) buildBody(b);
        for (const c of COMETS) buildComet(c);
        buildRocks("asteroid", 240, 2.06, 3.4, 12);
        buildRocks("kuiper", 160, 34, 52, 16);
        buildStars();
        for (const v of VIEW) BY_NAME.set(v.b.name, v);
    }

    function applySizes() {
        for (const v of VIEW) {
            const d = v.isSun ? sunPx() : v.isComet ? 4 : bodyPx(v.b.re);
            v.sizePx = d;
            v.sprite.style.width = v.sprite.style.height = d + "px";
            v.hit.style.width = v.hit.style.height = Math.max(d, v.isSun ? 26 : v.isComet ? 18 : 20) + "px";
            v.label.style.setProperty("--off", (d / 2 + 8) + "px");
            if (v.isSun) {
                v.glow.style.width = v.glow.style.height = d * SUN_GLOW1 + "px";
                v.glow2.style.width = v.glow2.style.height = d * SUN_GLOW2 + "px";
            }
            if (v.rings) {
                for (const r of v.rings) r.remove();
                v.rings = [].concat(layoutRings(v.el, v.b, d, "back", v.bb), layoutRings(v.el, v.b, d, "front", null));
            }
            for (const mo of v.moons) {
                mo.radius = (d / 2) * mo.m.r;
                const md = Math.max(1.6, d * mo.m.size * 0.85);
                mo.sprite.style.width = mo.sprite.style.height = md + "px";
            }
        }
    }

    SS.scene = { plane, viewport, stars, VIEW, BB, BY_NAME, BELTS, initScene, applySizes };
})();
