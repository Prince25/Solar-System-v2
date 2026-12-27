/* Screen-space Canvas 2D layer: orbit paths, AU grid, and asteroid/Kuiper belts.
   Projected via projInto() and rasterised at device resolution so lines stay crisp at any zoom. */
(() => {
    "use strict";
    const SS = (globalThis.SolarSystem = globalThis.SolarSystem || {});
    const { DEG, TAU, GRID_AUS, $, clamp, rpx, state } = SS.state;
    const { CAM, SP, projInto } = SS.math;
    const { VIEW, BELTS } = SS.scene;

    const fxCanvas = $("#fx");
    const ctx = fxCanvas.getContext("2d");
    const GRID_FONT = "500 11px ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace";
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

    /* One sampled ring per body in scene coords; rebuilt only when orbit-tilt changes. */
    function orbitPts(b) {
        if (b._pts && b._tiltX === state.tiltX) return b._pts;
        const N = clamp(Math.round(200 + 900 * b.e), 200, 760);   // eccentric orbits need more samples
        const pts = new Float64Array((N + 1) * 3);
        const ci = Math.cos(b.iEx), si = Math.sin(b.iEx);
        const cO = Math.cos(b.nodeR), sO = Math.sin(b.nodeR);
        for (let k = 0; k <= N; k++) {
            const u = (k / N) * TAU;
            const rr = rpx(b.a * (1 - b.e * b.e) / (1 + b.e * Math.cos(u - b.w)));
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
        ctx.strokeStyle = rgbaOf(v.b, hot ? 0.95 : (v.isComet ? 0.26 : 0.45));
        if (v.isComet) ctx.setLineDash([5, 7]);
        if (hot) { ctx.shadowColor = v.b.color; ctx.shadowBlur = 8; }
        ctx.stroke();
        if (hot) ctx.shadowBlur = 0;
        if (v.isComet) ctx.setLineDash([]);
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
        for (let deg = 0; deg < 180; deg += 30) {
            const a = deg * DEG;
            projInto(-R * Math.cos(a), -R * Math.sin(a), 0, SP);
            const ok1 = SP.ok, x1 = ox + SP.sx, y1 = oy + SP.sy;
            projInto(R * Math.cos(a), R * Math.sin(a), 0, SP);
            if (ok1 && SP.ok) { ctx.moveTo(x1, y1); ctx.lineTo(ox + SP.sx, oy + SP.sy); ctx.stroke(); }
        }
        ctx.setLineDash([]);
        /* screen-space labels stay upright and sharp at any tilt */
        ctx.font = GRID_FONT;
        ctx.fillStyle = "rgba(124,139,150,0.75)";
        for (const [x, y, t] of labels) ctx.fillText(t, x + 5, y - 6);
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
                const h = Math.max(0.4, r.size * shrink * 0.5);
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

    function drawFx() {
        ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
        ctx.clearRect(0, 0, CAM.vw, CAM.vh);
        if (state.layers.grid) drawGrid();
        if (state.layers.belt) drawBelt("asteroid", 1);
        if (state.layers.kuiper) drawBelt("kuiper", 0.8);
        if (state.layers.orbits) {
            for (const v of VIEW) {
                if (!v.isSun && (!v.isComet || state.layers.comets)) drawOrbit(v);
            }
        }
    }

    SS.canvas = { sizeCanvas, drawFx };
})();
