/* Per-frame CSS 3D camera, smooth transitions, 3D phase shading, and label decluttering. */
(() => {
    "use strict";
    const SS = (globalThis.SolarSystem = globalThis.SolarSystem || {});
    const { ALL_ELEMENTS } = SS.data;
    const { DEG, TAU, clamp, lerp, prefersReducedMotion, state } = SS.state;
    const { CAM, SP, syncCamera, heliocentric, projInto } = SS.math;
    const { plane, viewport, labelsLayer, VIEW, SCALES, BB, RINGS, BY_NAME } = SS.scene;

    let lastPersp = 0;

    function shortestAngleDelta(fromDeg, toDeg) {
        return (((toDeg - fromDeg) % 360) + 540) % 360 - 180;
    }

    function stepCamera(dt) {
        const tgt = state.camTarget;
        if (!tgt) return;
        if (prefersReducedMotion() || dt <= 0) {
            if (tgt.pitch !== undefined) state.pitch = tgt.pitch;
            if (tgt.yaw !== undefined) state.yaw = tgt.yaw;
            if (tgt.zoom !== undefined) state.zoom = tgt.zoom;
            if (tgt.panX !== undefined) state.panX = tgt.panX;
            if (tgt.panY !== undefined) state.panY = tgt.panY;
            state.camTarget = null;
            return;
        }
        const t = 1 - Math.exp(-8 * dt);
        let done = true;
        if (tgt.pitch !== undefined) {
            state.pitch = lerp(state.pitch, tgt.pitch, t);
            if (Math.abs(state.pitch - tgt.pitch) > 0.05) done = false;
            else state.pitch = tgt.pitch;
        }
        if (tgt.yaw !== undefined) {
            const dYaw = shortestAngleDelta(state.yaw, tgt.yaw);
            if (Math.abs(dYaw) > 0.05) { state.yaw += dYaw * t; done = false; }
            else state.yaw = tgt.yaw;
        }
        if (tgt.zoom !== undefined) {
            const zNext = Math.exp(lerp(Math.log(Math.max(0.01, state.zoom)), Math.log(Math.max(0.01, tgt.zoom)), t));
            if (Math.abs(zNext - tgt.zoom) > 0.002) { state.zoom = zNext; done = false; }
            else state.zoom = tgt.zoom;
        }
        if (tgt.panX !== undefined) {
            state.panX = lerp(state.panX, tgt.panX, t);
            if (Math.abs(state.panX - tgt.panX) > 0.4) done = false;
            else state.panX = tgt.panX;
        }
        if (tgt.panY !== undefined) {
            state.panY = lerp(state.panY, tgt.panY, t);
            if (Math.abs(state.panY - tgt.panY) > 0.4) done = false;
            else state.panY = tgt.panY;
        }
        if (done) state.camTarget = null;
    }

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

        const bbs = CAM.bbScale.toFixed(3);
        const scaleTransform = `scale3d(${bbs}, ${bbs}, ${bbs})`;
        for (const sc of SCALES) sc.style.transform = scaleTransform;

        const bbTransform = `rotateZ(${-state.yaw.toFixed(2)}deg) rotateX(${-state.pitch.toFixed(2)}deg)`;
        for (const bb of BB) bb.style.transform = bbTransform;

        /* Align ring clip seam with camera-facing silhouette across all yaw/pitch angles. */
        const A = CAM.sy * CAM.sp;
        for (const rs of RINGS) {
            const B = Math.cos(rs.tiltR) * CAM.cy * CAM.sp + Math.sin(rs.tiltR) * CAM.cp;
            const alphaDeg = (Math.atan2(-A, B) / DEG).toFixed(2);
            const rot = `rotateZ(${alphaDeg}deg)`;
            rs.back.style.transform = rot;
            rs.front.style.transform = rot;
        }

        /* clamp: sin(i) * tiltX can exceed 1 for steep orbits (Pluto, comets);
           asin(>1) is NaN and blanks the scene. Saturate at 90 deg; reflect retrograde (>90 deg). */
        for (const b of ALL_ELEMENTS) {
            const ex = Math.asin(clamp(Math.sin(b.iR) * state.tiltX, -1, 1));
            b.iEx = b.iR > Math.PI / 2 ? Math.PI - ex : ex;
        }
        labelsLayer.hidden = !state.layers.labels;
        plane.classList.toggle("no-moons", !state.layers.moons);
        plane.classList.toggle("no-comets", !state.layers.comets);
    }

    function applyPhase(sprite, lx, ly, lmid, ldark, lstop) {
        sprite.style.setProperty("--lx", (50 + 48 * lx).toFixed(1) + "%");
        sprite.style.setProperty("--ly", (50 + 48 * ly).toFixed(1) + "%");
        sprite.style.setProperty("--lstop", lstop.toFixed(1) + "%");
        sprite.style.setProperty("--lmid", lmid.toFixed(2));
        sprite.style.setProperty("--ldark", ldark.toFixed(2));
    }

    function updateBodies() {
        const t = state.days;
        projInto(0, 0, 0, SP);
        const sunX = SP.x, sunY = SP.y;
        const bbs = CAM.bbScale;

        for (const v of VIEW) {
            if (v.isSun) {
                v.el.style.transform = "translate3d(0,0,0)";
                continue;
            }
            const p = heliocentric(v.b, t);
            v.pos = p;
            v.el.style.transform = `translate3d(${p.x.toFixed(2)}px, ${p.y.toFixed(2)}px, ${p.z.toFixed(2)}px)`;

            if (v.tex && v.b.rot) {
                const frac = ((t / v.b.rot) % 1 + 1) % 1;
                v.tex.style.setProperty("--tx", (-frac * 2 * v.sizePx).toFixed(1) + "px");
            }

            /* True 3D phase lighting from planet-to-Sun vector in camera space. */
            projInto(p.x, p.y, p.z, SP);
            const len3 = Math.hypot(SP.x1, SP.y2, SP.z2) || 1;
            const lx = -SP.x1 / len3, ly = -SP.y2 / len3, lz = -SP.z2 / len3;
            const phase = 0.5 * (1 - lz);                  // 0 = full lit, 1 = backlit crescent
            const lstop = lerp(64, 24, phase);
            const lmid = lerp(0.16, 0.72, phase);
            const ldark = lerp(0.45, 0.94, phase);

            if (!v.isComet) applyPhase(v.sprite, lx, ly, lmid, ldark, lstop);

            for (const mo of v.moons) {
                const ang = mo.phase + (TAU * t) / mo.m.P;
                const r = mo.radius;
                const mxLocal = Math.cos(ang) * r;
                const myLocal = Math.sin(ang) * r;
                mo.el.style.transform = `translate3d(${mxLocal.toFixed(2)}px, ${myLocal.toFixed(2)}px, 0px)`;
                mo.mx = p.x + mxLocal * bbs;
                mo.my = p.y + myLocal * bbs;
                mo.mz = p.z;
                applyPhase(mo.sprite, lx, ly, lmid, ldark, lstop);
            }

            if (v.isComet) {
                let dx = sunX - SP.x, dy = sunY - SP.y;
                const len2 = Math.hypot(dx, dy) || 1;
                dx /= len2; dy /= len2;
                const ang = Math.atan2(-dy, -dx) / DEG;
                const strength = clamp(Math.pow(3.2 / Math.max(0.6, p.rAUtrue), 1.2), 0.12, 2.0);
                const lenPx = clamp(v.b.tail * 0.62 * strength, 18, 165);
                v.tail.style.width = lenPx.toFixed(1) + "px";
                v.tail.style.height = (2.5 + strength * 3.8).toFixed(1) + "px";
                v.tail.style.transform = `translateY(-50%) rotate(${ang.toFixed(2)}deg)`;
                v.ion.style.width = (lenPx * 1.22).toFixed(1) + "px";
                v.ion.style.height = (1 + strength * 1.3).toFixed(1) + "px";
                v.ion.style.transform = `translateY(-50%) rotate(${(ang - 6).toFixed(2)}deg)`;
            }
        }
    }

    function overlaps(boxes, x0, y0, x1, y1) {
        for (let i = 0; i < boxes.length; i++) {
            const b = boxes[i];
            if (x0 < b[2] && x1 > b[0] && y0 < b[3] && y1 > b[1]) return true;
        }
        return false;
    }

    function updateLabels() {
        if (!state.layers.labels) return;
        const ox = CAM.vw * 0.5, oy = CAM.vh * 0.5;
        const bbs = CAM.bbScale;
        const placed = [];
        const items = [];

        for (const v of VIEW) {
            if (v.isComet && !state.layers.comets) {
                v.labelEl.style.visibility = "hidden";
                for (const mo of v.moons) mo.labelEl.style.visibility = "hidden";
                continue;
            }
            const p = v.pos;
            if (!p) { v.labelEl.style.visibility = "hidden"; continue; }
            projInto(p.x, p.y, p.z, SP);
            const sx = ox + SP.sx, sy = oy + SP.sy;
            if (!SP.ok || sx < -60 || sy < -40 || sx > CAM.vw + 60 || sy > CAM.vh + 40) {
                v.labelEl.style.visibility = "hidden";
                for (const mo of v.moons) mo.labelEl.style.visibility = "hidden";
                continue;
            }
            const hot = state.hovered === v ? 0 : state.selected === v ? 1 : v.priority;
            const rPx = (v.sizePx * 0.5) * bbs * CAM.s * SP.k;
            items.push({ v, sx, sy, rPx, k: SP.k, prio: hot });
        }

        items.sort((a, b) => a.prio - b.prio);

        for (const it of items) {
            const { v, sx, sy, rPx, prio } = it;
            const w = v.labelW || 40;
            const h = 12;
            const xLeft = sx - w * 0.5;
            const yAbove = sy - rPx - 16;
            const yBelow = sy + rPx + 6;
            let chosenY = yAbove;
            let dimmed = false;

            if (!overlaps(placed, xLeft - 4, yAbove - 2, xLeft + w + 4, yAbove + h + 2)) {
                chosenY = yAbove;
            } else if (!overlaps(placed, xLeft - 4, yBelow - 2, xLeft + w + 4, yBelow + h + 2)) {
                chosenY = yBelow;
            } else if (prio <= 1) {
                chosenY = yAbove;
            } else {
                chosenY = yAbove;
                dimmed = true;
            }

            if (!dimmed) placed.push([xLeft - 4, chosenY - 2, xLeft + w + 4, chosenY + h + 2]);

            /* Reserve body sprite disc so moon labels never paint over their parent planet or rings. */
            const discPad = Math.max(rPx, 6) + (v.ringSet ? rPx * 1.2 : 2);
            placed.push([sx - discPad, sy - discPad * 0.85, sx + discPad, sy + discPad * 0.85]);

            const el = v.labelEl;
            el.style.visibility = "visible";
            el.style.transform = `translate3d(${xLeft.toFixed(1)}px, ${chosenY.toFixed(1)}px, 0)`;
            el.classList.toggle("lit", prio <= 1);
            el.classList.toggle("dim", dimmed);
        }

        for (const it of items) {
            const { v, k } = it;
            for (const mo of v.moons) {
                const el = mo.labelEl;
                if (!state.layers.moons || mo.radius * bbs * CAM.s * k < 22) {
                    el.style.visibility = "hidden";
                    continue;
                }
                projInto(mo.mx, mo.my, mo.mz, SP);
                if (!SP.ok) { el.style.visibility = "hidden"; continue; }
                const mx = ox + SP.sx, my = oy + SP.sy;
                const w = mo.labelW || 30, h = 10;
                const xLeft = mx - w * 0.5;
                const yTop = my - (mo.size * 0.5) * bbs * CAM.s * SP.k - 12;
                if (overlaps(placed, xLeft - 2, yTop - 1, xLeft + w + 2, yTop + h + 1)) {
                    el.style.visibility = "hidden";
                    continue;
                }
                placed.push([xLeft - 2, yTop - 1, xLeft + w + 2, yTop + h + 1]);
                el.style.visibility = "visible";
                el.style.transform = `translate3d(${xLeft.toFixed(1)}px, ${yTop.toFixed(1)}px, 0)`;
            }
        }
    }

    function updateCameraLock(dt) {
        if (!state.follow) return;
        const v = BY_NAME.get(state.follow);
        if (!v || !v.pos) return;
        syncCamera();
        projInto(v.pos.x, v.pos.y, v.pos.z, SP);
        if (!isFinite(SP.rawX) || !isFinite(SP.rawY)) return;   // never let a bad position poison the pan
        const k = (prefersReducedMotion() || !dt || dt <= 0) ? 1 : 1 - Math.exp(-10 * dt);
        state.panX = lerp(state.panX, -SP.rawX, k);
        state.panY = lerp(state.panY, -SP.rawY, k);
    }

    SS.render = { stepCamera, applyCamera, updateBodies, updateLabels, updateCameraLock };
})();
