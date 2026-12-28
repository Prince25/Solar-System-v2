/* Screen-space Canvas 2D layer: 3D starfield, galactic band, orbits, wakes, grid, belts, and telemetry overlays.
   Projected via projInto() and rasterised at device resolution so lines stay crisp at any zoom. */
(() => {
    "use strict";
    const SS = (globalThis.SolarSystem = globalThis.SolarSystem || {});
    const { DEG, TAU, GRID_AUS, $, clamp, rpx, prefersReducedMotion, state } = SS.state;
    const { CAM, SP, place, projInto } = SS.math;
    const { VIEW, BELTS, STARS, MILKY } = SS.scene;

    const fxCanvas = $("#fx");
    const ctx = fxCanvas.getContext("2d");
    const GRID_FONT = "500 11px ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace";
    const LABEL_FONT = "500 10px ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace";
    const BELT_COLOR = { asteroid: "#a8977f", kuiper: "#8b98b0" };
    let DPR = 1;

    function sizeCanvas() {
        DPR = Math.min(2, window.devicePixelRatio || 1);
        fxCanvas.width = Math.round(CAM.vw * DPR);
        fxCanvas.height = Math.round(CAM.vh * DPR);
        fxCanvas.style.width = CAM.vw + "px";
        fxCanvas.style.height = CAM.vh + "px";
    }

    function hexRGB(hex) {
        const h = String(hex).replace("#", "");
        const n = parseInt(h.length === 3 ? h.replace(/./g, c => c + c) : h, 16);
        return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
    }

    function rgbaOf(b, a) {
        if (!b._rgb) b._rgb = hexRGB(b.color);
        return "rgba(" + b._rgb[0] + "," + b._rgb[1] + "," + b._rgb[2] + "," + a + ")";
    }

    /* 3D spherical starfield and galactic plane rotated by the live camera yaw/pitch. */
    function drawStars(now) {
        const ox = CAM.vw * 0.5, oy = CAM.vh * 0.5;
        const fov = Math.max(CAM.vw, CAM.vh) * 0.85;
        const t = prefersReducedMotion() ? 0 : (now || 0) * 0.001;

        for (let i = 0; i < MILKY.length; i++) {
            const m = MILKY[i];
            const x1 = m.x * CAM.cy - m.y * CAM.sy;
            const y1 = m.x * CAM.sy + m.y * CAM.cy;
            const y2 = y1 * CAM.cp - m.z * CAM.sp;
            const z2 = y1 * CAM.sp + m.z * CAM.cp;
            if (z2 >= -0.05) continue;
            const inv = fov / -z2;
            const px = ox + x1 * inv;
            const py = oy + y2 * inv;
            const rad = m.r * inv;
            if (px + rad < 0 || py + rad < 0 || px - rad > CAM.vw || py - rad > CAM.vh) continue;
            const g = ctx.createRadialGradient(px, py, 0, px, py, rad);
            g.addColorStop(0, `rgba(${m.tint},${m.alpha})`);
            g.addColorStop(1, `rgba(${m.tint},0)`);
            ctx.fillStyle = g;
            ctx.beginPath();
            ctx.arc(px, py, rad, 0, TAU);
            ctx.fill();
        }

        for (let i = 0; i < STARS.length; i++) {
            const s = STARS[i];
            const x1 = s.x * CAM.cy - s.y * CAM.sy;
            const y1 = s.x * CAM.sy + s.y * CAM.cy;
            const y2 = y1 * CAM.cp - s.z * CAM.sp;
            const z2 = y1 * CAM.sp + s.z * CAM.cp;
            if (z2 >= -0.04) continue;
            const inv = fov / -z2;
            const px = ox + x1 * inv;
            const py = oy + y2 * inv;
            if (px < -4 || py < -4 || px > CAM.vw + 4 || py > CAM.vh + 4) continue;
            const twinkle = t ? 0.78 + 0.22 * Math.sin(t * s.speed + s.phase) : 1;
            ctx.globalAlpha = s.alpha * twinkle;
            ctx.fillStyle = s.color;
            if (s.size > 1.2) {
                ctx.beginPath();
                ctx.arc(px, py, s.size * 0.52, 0, TAU);
                ctx.fill();
            } else {
                ctx.fillRect(px - s.size * 0.5, py - s.size * 0.5, s.size, s.size);
            }
        }
        ctx.globalAlpha = 1;
    }

    /* Sampled uniformly in eccentric anomaly E for crisp high-eccentricity comet ellipses. */
    function orbitPts(b) {
        if (b._pts && b._tiltX === state.tiltX) return b._pts;
        const N = clamp(Math.round(180 + 540 * b.e), 180, 720);
        const pts = new Float64Array((N + 1) * 3);
        const ci = Math.cos(b.iEx), si = Math.sin(b.iEx);
        const cO = Math.cos(b.nodeR), sO = Math.sin(b.nodeR);
        const s1pe = Math.sqrt(1 + b.e), s1me = Math.sqrt(1 - b.e);
        for (let k = 0; k <= N; k++) {
            const E = (k / N) * TAU;
            const nu = 2 * Math.atan2(s1pe * Math.sin(E / 2), s1me * Math.cos(E / 2));
            const u = nu + b.w;
            const rr = rpx(b.a * (1 - b.e * Math.cos(E)));
            const cu = Math.cos(u), su = Math.sin(u);
            pts[k * 3] = rr * (cO * cu - sO * su * ci);
            pts[k * 3 + 1] = rr * (sO * cu + cO * su * ci);
            pts[k * 3 + 2] = rr * su * si;
        }
        b._pts = pts;
        b._tiltX = state.tiltX;
        return pts;
    }

    function drawOrbit(v) {
        const pts = orbitPts(v.b);
        const ox = CAM.vw * 0.5, oy = CAM.vh * 0.5;
        let started = false, drawn = false;
        let minX = Infinity, minY = Infinity, maxX = -Infinity, maxY = -Infinity;
        ctx.beginPath();
        for (let i = 0; i < pts.length; i += 3) {
            projInto(pts[i], pts[i + 1], pts[i + 2], SP);
            if (!SP.ok) { started = false; continue; }          // ring passes behind camera
            const px = ox + SP.sx, py = oy + SP.sy;
            if (!started) { ctx.moveTo(px, py); started = true; }
            else ctx.lineTo(px, py);
            drawn = true;
            if (px < minX) minX = px;
            if (px > maxX) maxX = px;
            if (py < minY) minY = py;
            if (py > maxY) maxY = py;
        }
        if (!drawn || maxX < -30 || minX > CAM.vw + 30 || maxY < -30 || minY > CAM.vh + 30) return;
        const hot = state.selected === v || state.hovered === v;
        ctx.lineJoin = "round";
        ctx.lineWidth = hot ? 1.7 : 1;
        ctx.strokeStyle = rgbaOf(v.b, hot ? 0.92 : (v.isComet ? 0.24 : 0.36));
        if (v.isComet) ctx.setLineDash([5, 7]);
        if (hot) { ctx.shadowColor = v.b.color; ctx.shadowBlur = 8; }
        ctx.stroke();
        if (hot) ctx.shadowBlur = 0;
        if (v.isComet) ctx.setLineDash([]);
    }

    /* Directional fading wake trailing behind each body's current eccentric anomaly. */
    function drawWake(v) {
        const p = v.pos, b = v.b;
        if (!p || v.isComet) return;
        const ox = CAM.vw * 0.5, oy = CAM.vh * 0.5;
        const hot = state.selected === v || state.hovered === v;
        const arc = clamp(0.22 * TAU * (1 - 0.65 * b.e), 0.14, 1.38);
        const segs = 8;
        const s1pe = Math.sqrt(1 + b.e), s1me = Math.sqrt(1 - b.e);
        const peak = hot ? 0.92 : 0.62;
        ctx.lineCap = "round";

        for (let i = 0; i < segs; i++) {
            const t0 = i / segs, t1 = (i + 1) / segs;
            const E0 = p.E - arc * (1 - t0);
            const E1 = p.E - arc * (1 - t1);
            const nu0 = 2 * Math.atan2(s1pe * Math.sin(E0 / 2), s1me * Math.cos(E0 / 2));
            const nu1 = 2 * Math.atan2(s1pe * Math.sin(E1 / 2), s1me * Math.cos(E1 / 2));
            const p0 = place(b, nu0 + b.w, b.a * (1 - b.e * Math.cos(E0)));
            const p1 = place(b, nu1 + b.w, b.a * (1 - b.e * Math.cos(E1)));
            projInto(p0.x, p0.y, p0.z, SP);
            if (!SP.ok) continue;
            const x0 = ox + SP.sx, y0 = oy + SP.sy;
            projInto(p1.x, p1.y, p1.z, SP);
            if (!SP.ok) continue;
            const x1 = ox + SP.sx, y1 = oy + SP.sy;
            ctx.beginPath();
            ctx.moveTo(x0, y0);
            ctx.lineTo(x1, y1);
            ctx.lineWidth = 1.1 + t1 * (hot ? 1.5 : 1.0);
            ctx.strokeStyle = rgbaOf(b, (peak * t1 * t1).toFixed(3));
            ctx.stroke();
        }
    }

    function drawMoonOrbits() {
        const ox = CAM.vw * 0.5, oy = CAM.vh * 0.5;
        const bbs = CAM.bbScale;
        ctx.lineWidth = 0.8;
        ctx.strokeStyle = "rgba(220,227,232,0.16)";
        for (const v of VIEW) {
            if (!v.moons.length || !v.pos) continue;
            projInto(v.pos.x, v.pos.y, v.pos.z, SP);
            if (!SP.ok) continue;
            let maxR = 0;
            for (const mo of v.moons) if (mo.radius > maxR) maxR = mo.radius;
            if (maxR * bbs * CAM.s * SP.k < 6) continue;

            for (const mo of v.moons) {
                const R = mo.radius * bbs;
                let started = false;
                ctx.beginPath();
                for (let k = 0; k <= 48; k++) {
                    const ang = (k / 48) * TAU;
                    projInto(v.pos.x + R * Math.cos(ang), v.pos.y + R * Math.sin(ang), v.pos.z, SP);
                    if (!SP.ok) { started = false; continue; }
                    const px = ox + SP.sx, py = oy + SP.sy;
                    if (!started) { ctx.moveTo(px, py); started = true; }
                    else ctx.lineTo(px, py);
                }
                ctx.stroke();
            }
        }
    }

    function drawSelectedOverlay() {
        const v = state.selected;
        if (!v || v.isSun || !v.pos) return;
        const ox = CAM.vw * 0.5, oy = CAM.vh * 0.5;
        const p = v.pos, b = v.b;

        /* Heliocentric radius vector */
        projInto(0, 0, 0, SP);
        const sunOk = SP.ok, sx0 = ox + SP.sx, sy0 = oy + SP.sy;
        projInto(p.x, p.y, p.z, SP);
        const bodyOk = SP.ok, bx0 = ox + SP.sx, by0 = oy + SP.sy;
        if (sunOk && bodyOk) {
            ctx.beginPath();
            ctx.setLineDash([4, 5]);
            ctx.strokeStyle = "rgba(242,159,61,0.42)";
            ctx.lineWidth = 1;
            ctx.moveTo(sx0, sy0);
            ctx.lineTo(bx0, by0);
            ctx.stroke();
        }

        /* Ecliptic drop-line showing vertical separation above/below z = 0 */
        if (Math.abs(p.z) > 4 && bodyOk) {
            projInto(p.x, p.y, 0, SP);
            if (SP.ok) {
                const ex = ox + SP.sx, ey = oy + SP.sy;
                ctx.beginPath();
                ctx.setLineDash([3, 4]);
                ctx.strokeStyle = "rgba(69,182,200,0.45)";
                ctx.moveTo(bx0, by0);
                ctx.lineTo(ex, ey);
                ctx.stroke();
                ctx.setLineDash([]);
                ctx.fillStyle = "rgba(69,182,200,0.65)";
                ctx.beginPath();
                ctx.arc(ex, ey, 2.5, 0, TAU);
                ctx.fill();
            }
        }
        ctx.setLineDash([]);

        /* Perihelion (q) and aphelion (Q) markers */
        const qAU = b.a * (1 - b.e), QAU = b.a * (1 + b.e);
        const qp = place(b, b.w, qAU);
        const Qp = place(b, Math.PI + b.w, QAU);
        projInto(qp.x, qp.y, qp.z, SP);
        const qOk = SP.ok, qx = ox + SP.sx, qy = oy + SP.sy;
        projInto(Qp.x, Qp.y, Qp.z, SP);
        const QOk = SP.ok, Qx = ox + SP.sx, Qy = oy + SP.sy;
        if (!qOk || !QOk || Math.hypot(Qx - qx, Qy - qy) < 42) return;

        ctx.font = LABEL_FONT;
        const marks = [
            { x: qx, y: qy, txt: "q " + qAU.toFixed(qAU < 10 ? 2 : 1) + " AU", col: "#f29f3d" },
            { x: Qx, y: Qy, txt: "Q " + QAU.toFixed(QAU < 10 ? 2 : 1) + " AU", col: "#45b6c8" }
        ];
        for (const m of marks) {
            if (m.x < 10 || m.y < 10 || m.x > CAM.vw - 50 || m.y > CAM.vh - 10) continue;
            ctx.fillStyle = m.col;
            ctx.beginPath();
            ctx.moveTo(m.x, m.y - 3.5);
            ctx.lineTo(m.x + 3.5, m.y);
            ctx.lineTo(m.x, m.y + 3.5);
            ctx.lineTo(m.x - 3.5, m.y);
            ctx.closePath();
            ctx.fill();
            if (!bodyOk || Math.hypot(m.x - bx0, m.y - by0) >= 34) {
                ctx.fillStyle = "rgba(220,227,232,0.82)";
                ctx.fillText(m.txt, m.x + 6, m.y + 3);
            }
        }
    }

    function drawGrid() {
        const ox = CAM.vw * 0.5, oy = CAM.vh * 0.5;
        ctx.lineWidth = 1;
        ctx.strokeStyle = "rgba(69,182,200,0.18)";
        ctx.setLineDash([3, 6]);
        const labels = [];
        for (const au of GRID_AUS) {
            const R = rpx(au);
            let started = false, drawn = false, topY = Infinity, topX = 0;
            ctx.beginPath();
            for (let k = 0; k <= 128; k++) {
                const ang = (k / 128) * TAU;
                projInto(R * Math.cos(ang), R * Math.sin(ang), 0, SP);
                if (!SP.ok) { started = false; continue; }
                const px = ox + SP.sx, py = oy + SP.sy;
                if (!started) { ctx.moveTo(px, py); started = true; }
                else ctx.lineTo(px, py);
                drawn = true;
                if (py < topY) { topY = py; topX = px; }
            }
            if (!drawn) continue;
            ctx.stroke();
            labels.push([topX, topY, au + " AU"]);
        }

        const R = rpx(41);
        ctx.beginPath();
        for (let deg = 0; deg < 180; deg += 30) {
            const a = deg * DEG;
            projInto(-R * Math.cos(a), -R * Math.sin(a), 0, SP);
            const ok1 = SP.ok, x1 = ox + SP.sx, y1 = oy + SP.sy;
            projInto(R * Math.cos(a), R * Math.sin(a), 0, SP);
            if (ok1 && SP.ok) { ctx.moveTo(x1, y1); ctx.lineTo(ox + SP.sx, oy + SP.sy); }
        }
        ctx.stroke();
        ctx.setLineDash([]);

        ctx.font = GRID_FONT;
        ctx.fillStyle = "rgba(124,139,150,0.75)";
        for (const [x, y, t] of labels) ctx.fillText(t, x + 5, y - 6);

        const RL = rpx(43);
        const lons = [[0, "0° ♈"], [90, "90°"], [180, "180°"], [270, "270°"]];
        ctx.fillStyle = "rgba(69,182,200,0.55)";
        for (const [deg, text] of lons) {
            const a = deg * DEG;
            projInto(RL * Math.cos(a), RL * Math.sin(a), 0, SP);
            if (!SP.ok) continue;
            const px = ox + SP.sx, py = oy + SP.sy;
            if (px < 10 || py < 10 || px > CAM.vw - 40 || py > CAM.vh - 10) continue;
            ctx.fillText(text, px - 8, py + 4);
        }
    }

    function drawBelt(group, dim) {
        const ox = CAM.vw * 0.5, oy = CAM.vh * 0.5;
        const shrink = Math.pow(1 / CAM.s, 0.4);
        const t = state.days;
        const buckets = BELTS[group];
        ctx.fillStyle = BELT_COLOR[group];
        for (let bucket = 0; bucket < 4; bucket++) {
            const list = buckets[bucket];
            if (!list.length) continue;
            let any = false;
            ctx.beginPath();
            for (const r of list) {
                const u = r.phase + (TAU * t) / r.P;
                const rr = rpx(r.a * (1 - r.e * Math.cos(u)));
                const si = clamp(r.sinInc * state.tiltX, -1, 1);  // same saturating law as planets
                const ci = Math.sqrt(1 - si * si);
                const cu = Math.cos(u), su = Math.sin(u);
                projInto(rr * (r.cO * cu - r.sO * su * ci), rr * (r.sO * cu + r.cO * su * ci), rr * su * si, SP);
                if (!SP.ok) continue;
                const px = ox + SP.sx, py = oy + SP.sy;
                if (px < -6 || py < -6 || px > CAM.vw + 6 || py > CAM.vh + 6) continue;
                const h = clamp(r.size * shrink * 0.5, 0.4, 1.45);
                ctx.moveTo(px + h, py);
                ctx.arc(px, py, h, 0, TAU);
                any = true;
            }
            if (!any) continue;
            ctx.globalAlpha = (dim * (0.28 + 0.18 * bucket)).toFixed(3);
            ctx.fill();
        }
        ctx.globalAlpha = 1;
    }

    function drawFx(now) {
        ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
        ctx.clearRect(0, 0, CAM.vw, CAM.vh);
        drawStars(now);
        if (state.layers.grid) drawGrid();
        if (state.layers.belt) drawBelt("asteroid", 1);
        if (state.layers.kuiper) drawBelt("kuiper", 0.8);
        if (state.layers.orbits) {
            for (const v of VIEW) {
                if (!v.isSun && (!v.isComet || state.layers.comets)) {
                    drawOrbit(v);
                    drawWake(v);
                }
            }
        }
        if (state.layers.moons) drawMoonOrbits();
        if (state.layers.orbits) drawSelectedOverlay();
    }

    SS.canvas = { sizeCanvas, drawFx };
})();
