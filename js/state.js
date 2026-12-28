/* Shared constants, scaling helpers, and mutable simulation state. */
(() => {
    "use strict";
    const SS = (globalThis.SolarSystem = globalThis.SolarSystem || {});
    const { SUN } = SS.data;

    const $ = (sel, root = document) => root.querySelector(sel);
    const $$ = (sel, root = document) => Array.from(root.querySelectorAll(sel));

    const DEG = Math.PI / 180;
    const TAU = Math.PI * 2;
    const J2000_MS = Date.UTC(2000, 0, 1, 12, 0, 0);
    const AU_KM = 149.5978707;
    const LIGHT_SEC_PER_AU = 499.004784;
    const PERSP = 1500;          // baseline perspective, see perspNow()
    const RS = 203, RP = 0.32;   // display radius = RS * AU^RP (radial compression)
    const ZOOM_MIN = 0.08, ZOOM_MAX = 14, PITCH_MAX = 89.4;
    const GRID_AUS = [0.4, 1, 2, 3, 5, 10, 20, 30, 40];
    const SUN_GLOW1 = 3.4, SUN_GLOW2 = 1.7;

    const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
    const lerp = (a, b, t) => a + (b - a) * t;
    const pad2 = n => String(n).padStart(2, "0");
    const nowDays = () => (Date.now() - J2000_MS) / 86400000;
    const prefersReducedMotion = () => !!(window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches);

    /* speed slider (0..100) <-> simulated days per real second */
    const DPS_MIN = 0.002, DPS_MAX = 20000;
    const sliderToDps = v => DPS_MIN * Math.pow(DPS_MAX / DPS_MIN, v / 100);
    const dpsToSlider = d => clamp(100 * Math.log(d / DPS_MIN) / Math.log(DPS_MAX / DPS_MIN), 0, 100);

    const state = {
        days: nowDays(),                // simulated epoch, days after J2000.0
        playing: true,
        dir: 1,                         // 1 = forward, -1 = reverse
        dps: 0,
        zoom: 1,
        pitch: 58,
        yaw: -18,
        panX: 0,
        panY: 0,
        camTarget: null,                // active smooth camera transition goal
        follow: "",
        selected: null,
        hovered: null,
        tiltX: 1,
        layers: { orbits: true, labels: true, moons: true, belt: true, kuiper: false, comets: true, grid: false, realSize: false }
    };

    const rpx = au => RS * Math.pow(au, RP);
    const sunPx = () => state.layers.realSize ? SUN.re * 1.25 : 46;
    const bodyPx = re => state.layers.realSize ? Math.max(1.2, re * 1.25) : Math.max(3.4, 6.6 * Math.pow(re, 0.42));

    SS.state = {
        $, $$, DEG, TAU, J2000_MS, AU_KM, LIGHT_SEC_PER_AU, PERSP, RS, RP,
        ZOOM_MIN, ZOOM_MAX, PITCH_MAX, GRID_AUS, SUN_GLOW1, SUN_GLOW2,
        DPS_MIN, DPS_MAX, clamp, lerp, pad2, nowDays, prefersReducedMotion, sliderToDps, dpsToSlider,
        state, rpx, sunPx, bodyPx
    };
})();
