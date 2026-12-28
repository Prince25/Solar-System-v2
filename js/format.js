/* Formatting helpers and vis-viva orbital speed. */
(() => {
    "use strict";
    const SS = (globalThis.SolarSystem = globalThis.SolarSystem || {});
    const { AU_KM, LIGHT_SEC_PER_AU } = SS.state;

    function formatRate(dps, dir = 1) {
        const sign = dir < 0 ? "−" : "";
        if (dps < 1 / 24) return sign + (dps * 1440).toFixed(0) + " min/s";
        if (dps < 1) return sign + (dps * 24).toFixed(1) + " hr/s";
        if (dps < 30) return sign + dps.toFixed(dps < 10 ? 2 : 1) + " days/s";
        if (dps < 400) return sign + (dps / 30.44).toFixed(1) + " months/s";
        if (dps < 4000) return sign + (dps / 365.25).toFixed(1) + " yr/s";
        return sign + Math.round(dps / 365.25) + " yr/s";
    }

    function formatLightTime(au) {
        const sec = au * LIGHT_SEC_PER_AU;
        if (sec < 60) return sec.toFixed(1) + " lt-s";
        if (sec < 3600) return (sec / 60).toFixed(1) + " lt-min";
        return (sec / 3600).toFixed(2) + " lt-hr";
    }

    function formatDuration(days) {
        const a = Math.abs(days);
        if (a < 1) return (a * 24).toFixed(1) + " h";
        if (a < 60) return a.toFixed(1) + " days";
        if (a < 800) return (a / 30.44).toFixed(1) + " months";
        if (a < 4000) return (a / 365.25).toFixed(1) + " years";
        return (a / 365.25).toFixed(0) + " years";
    }

    const fmtAU = au => au.toFixed(au < 10 ? 3 : 2) + " AU";
    const fmtMkm = au => (au * AU_KM).toLocaleString("en-US", { maximumFractionDigits: 0 }) + " Mkm";
    const orbSpeed = (a, r) => 29.78 * Math.sqrt(Math.max(1e-4, 2 / r - 1 / a));
    const normDeg = x => ((x % 360) + 360) % 360;
    const dash = x => (x === undefined || x === null || x === "") ? "—" : x;

    SS.format = { formatRate, formatLightTime, formatDuration, fmtAU, fmtMkm, orbSpeed, normDeg, dash };
})();
