/* Keplerian orbital solver and analytical projection matching #plane CSS transforms. */
(() => {
    "use strict";
    const SS = (globalThis.SolarSystem = globalThis.SolarSystem || {});
    const { DEG, TAU, PERSP, clamp, rpx, state } = SS.state;

    /* Kepler's equation: Danby seed + Halley iteration (converges up to e = 0.9999) */
    function kepler(M, e) {
        M = ((M % TAU) + TAU) % TAU;
        if (M === 0 || e === 0) return M;
        const s = Math.sin(M);
        let E = M + 0.85 * e * (s < 0 ? -1 : s > 0 ? 1 : 0);
        for (let k = 0; k < 20; k++) {
            const sE = Math.sin(E), cE = Math.cos(E);
            const f = E - e * sE - M;
            const fp = 1 - e * cE;
            const dE = f / (fp - 0.5 * f * e * sE / fp);
            E -= dE;
            if (Math.abs(dE) < 1e-12) break;
        }
        return E;
    }

    /* Turn (argument of latitude u, heliocentric distance rAU) into scene and true AU coords.
       The scene XY plane is the ecliptic; +Z is "up" out of it. */
    function place(b, u, rAU) {
        const rr = rpx(rAU);
        const cu = Math.cos(u), su = Math.sin(u);
        const ci = Math.cos(b.iEx), si = Math.sin(b.iEx);
        const cO = Math.cos(b.nodeR), sO = Math.sin(b.nodeR);
        const ux = cO * cu - sO * su * ci;
        const uy = sO * cu + cO * su * ci;
        const uz = su * si;
        return {
            x: rr * ux, y: rr * uy, z: rr * uz,
            xAU: rAU * ux, yAU: rAU * uy, zAU: rAU * uz,
            rAU, u, rr
        };
    }

    function heliocentric(b, t) {
        const M = b.L0R + (TAU / b.P) * t - b.periR;
        const E = kepler(M, b.e);
        const nu = 2 * Math.atan2(Math.sqrt(1 + b.e) * Math.sin(E / 2), Math.sqrt(1 - b.e) * Math.cos(E / 2));
        const rAU = b.a * (1 - b.e * Math.cos(E));
        const p = place(b, nu + b.w, rAU);
        p.E = E;
        p.meanAnomaly = ((M % TAU) + TAU) % TAU;
        p.rAUtrue = rAU;
        p.latDeg = Math.asin(clamp(p.zAU / Math.max(1e-9, rAU), -1, 1)) / DEG;
        return p;
    }

    /* Camera snapshot refreshed once per frame by syncCamera() to avoid redundant trig. */
    const CAM = { cy: 1, sy: 0, cp: 1, sp: 0, s: 1, bbScale: 1, panX: 0, panY: 0, vw: 1, vh: 1, fitRef: 1, perspE: PERSP };

    function measureViewport(el) {
        const r = el.getBoundingClientRect();
        CAM.vw = Math.max(1, r.width);
        CAM.vh = Math.max(1, r.height);
    }

    function fitZoomRaw() {
        const reach = rpx(41);
        /* a tilted plane is foreshortened vertically, so it can use more of the height */
        const vFit = (CAM.vh * 0.47) / (reach * Math.max(0.3, Math.cos(state.pitch * DEG)));
        const hFit = (CAM.vw * 0.47) / reach;
        return Math.min(vFit, hFit);
    }

    function fitZoom(el) {
        measureViewport(el);
        return clamp(fitZoomRaw(), 0.12, 3);
    }

    /* Scale perspective with zoom past CAM.fitRef so 3D look stays constant and the ecliptic
       never crosses the camera plane (a fixed 1500 px frustum clips the near half past ~3x).
       Shared with .viewport perspective — see applyCamera(). */
    const perspNow = () => PERSP * Math.max(1, state.zoom / Math.max(0.05, CAM.fitRef));

    function syncCamera() {
        const a = state.yaw * DEG, p = state.pitch * DEG;
        CAM.cy = Math.cos(a); CAM.sy = Math.sin(a);
        CAM.cp = Math.cos(p); CAM.sp = Math.sin(p);
        CAM.s = state.zoom;
        CAM.bbScale = Math.pow(1 / Math.max(0.01, state.zoom), 0.55);
        CAM.panX = state.panX; CAM.panY = state.panY;
        CAM.fitRef = fitZoomRaw();          // cheap: uses the cached viewport size
        CAM.perspE = perspNow();
    }

    /* Mirror #plane CSS chain: translate(pan) · scale3d(zoom) · rotateX(pitch) · rotateZ(yaw),
       then parent perspective (after pan). Returns viewport-centre offset.
       raw = pre-perspective (required for camera lock, not sx); ok = false behind camera. */
    const SP = { x: 0, y: 0, sx: 0, sy: 0, rawX: 0, rawY: 0, x1: 0, y2: 0, z2: 0, depth: 0, k: 1, ok: true };   // scratch: never re-allocated per frame
    function projInto(x, y, z, out) {
        const x1 = x * CAM.cy - y * CAM.sy, y1 = x * CAM.sy + y * CAM.cy;
        const y2 = y1 * CAM.cp - z * CAM.sp, z2 = y1 * CAM.sp + z * CAM.cp;
        const s = CAM.s;
        const den = CAM.perspE - s * z2;
        out.ok = den >= 1;
        const k = CAM.perspE / Math.max(1, den);
        out.x1 = x1; out.y2 = y2; out.z2 = z2;
        out.rawX = s * x1; out.rawY = s * y2; out.depth = s * z2; out.k = k;
        out.x = out.rawX * k; out.y = out.rawY * k;
        out.sx = (out.rawX + CAM.panX) * k; out.sy = (out.rawY + CAM.panY) * k;
        return out;
    }

    SS.math = { kepler, place, heliocentric, CAM, SP, measureViewport, fitZoomRaw, fitZoom, perspNow, syncCamera, projInto };
})();
