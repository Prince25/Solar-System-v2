/* Per-frame CSS 3D camera, body placement, terminator shading, and camera lock. */
(() => {
    "use strict";
    const SS = (globalThis.SolarSystem = globalThis.SolarSystem || {});
    const { ALL_ELEMENTS } = SS.data;
    const { DEG, TAU, clamp, lerp, state } = SS.state;
    const { CAM, SP, syncCamera, heliocentric, projInto } = SS.math;
    const { plane, viewport, stars, VIEW, BB, BY_NAME } = SS.scene;

    let lastPersp = 0;

    function applyCamera() {
        syncCamera();
        if (CAM.perspE !== lastPersp) {
            lastPersp = CAM.perspE;
            viewport.style.perspective = CAM.perspE.toFixed(2) + "px";
        }
        const z = state.zoom.toFixed(4);
        plane.style.transform =
            `translate3d(${state.panX.toFixed(2)}px, ${state.panY.toFixed(2)}px, 0) scale3d(${z}, ${z}, ${z}) ` +
            `rotateX(${state.pitch.toFixed(2)}deg) rotateZ(${state.yaw.toFixed(2)}deg)`;
        const bbTransform = `rotateZ(${-state.yaw.toFixed(2)}deg) rotateX(${-state.pitch.toFixed(2)}deg) scale(${Math.pow(1 / state.zoom, 0.55).toFixed(3)})`;
        for (const bb of BB) bb.style.transform = bbTransform;
        /* clamp: sin(i) * tiltX can exceed 1 for steep orbits (Pluto, comets);
           asin(>1) is NaN and blanks the scene. Saturate at 90 deg; reflect retrograde (>90 deg). */
        for (const b of ALL_ELEMENTS) {
            const ex = Math.asin(clamp(Math.sin(b.iR) * state.tiltX, -1, 1));
            b.iEx = b.iR > Math.PI / 2 ? Math.PI - ex : ex;
        }
        plane.classList.toggle("no-labels", !state.layers.labels);
        plane.classList.toggle("no-moons", !state.layers.moons);
        plane.classList.toggle("no-comets", !state.layers.comets);
        const yawWrap = ((state.yaw % 360) + 360) % 360 - 180;
        stars.style.transform = `translate3d(${(yawWrap * 0.35).toFixed(1)}px, ${((state.pitch - 45) * 0.5).toFixed(1)}px, 0)`;
    }

    function updateBodies() {
        const t = state.days;
        projInto(0, 0, 0, SP);
        const sunX = SP.x, sunY = SP.y;
        for (const v of VIEW) {
            if (v.isSun) {
                v.el.style.transform = "translate3d(0,0,0)";
                continue;
            }
            const p = heliocentric(v.b, t);
            v.pos = p;
            v.el.style.transform = `translate3d(${p.x.toFixed(2)}px, ${p.y.toFixed(2)}px, ${p.z.toFixed(2)}px)`;

            /* real rotation period drives the surface texture */
            if (v.tex && v.b.rot) {
                const frac = ((t / v.b.rot) % 1 + 1) % 1;
                v.tex.style.setProperty("--tx", (-frac * 2 * v.sizePx).toFixed(1) + "px");
            }

            /* day/night terminator: aim the highlight at the Sun in screen space */
            projInto(p.x, p.y, p.z, SP);
            let dx = sunX - SP.x, dy = sunY - SP.y;
            const len = Math.hypot(dx, dy) || 1;
            dx /= len; dy /= len;
            v.sprite.style.setProperty("--lx", (50 + 42 * dx).toFixed(1) + "%");
            v.sprite.style.setProperty("--ly", (50 + 42 * dy).toFixed(1) + "%");

            for (const mo of v.moons) {
                const ang = mo.phase + (TAU * t) / mo.m.P;
                const r = mo.radius;
                mo.el.style.transform = `translate3d(${(Math.cos(ang) * r).toFixed(2)}px, ${(Math.sin(ang) * r).toFixed(2)}px, 0px)`;
                mo.sprite.style.setProperty("--lx", (50 + 42 * dx).toFixed(1) + "%");
                mo.sprite.style.setProperty("--ly", (50 + 42 * dy).toFixed(1) + "%");
            }

            if (v.isComet) {
                const ang = Math.atan2(-dy, -dx) / DEG;
                const strength = clamp(Math.pow(3.2 / Math.max(0.6, p.rAUtrue), 1.3), 0.12, 2.4);
                const lenPx = v.b.tail * strength;
                v.tail.style.width = lenPx.toFixed(1) + "px";
                v.tail.style.height = (4 + strength * 7).toFixed(1) + "px";
                v.tail.style.transform = `translateY(-50%) rotate(${ang.toFixed(2)}deg)`;
                v.ion.style.width = (lenPx * 1.25).toFixed(1) + "px";
                v.ion.style.height = (1.5 + strength * 2).toFixed(1) + "px";
                v.ion.style.transform = `translateY(-50%) rotate(${(ang - 7).toFixed(2)}deg)`;
            }
        }
    }

    function updateCameraLock() {
        if (!state.follow) return;
        const v = BY_NAME.get(state.follow);
        if (!v || !v.pos) return;
        syncCamera();
        projInto(v.pos.x, v.pos.y, v.pos.z, SP);
        if (!isFinite(SP.rawX) || !isFinite(SP.rawY)) return;   // never let a bad position poison the pan
        state.panX = lerp(state.panX, -SP.rawX, 0.16);
        state.panY = lerp(state.panY, -SP.rawY, 0.16);
    }

    SS.render = { applyCamera, updateBodies, updateCameraLock };
})();
