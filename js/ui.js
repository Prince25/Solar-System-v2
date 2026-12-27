/* Control panel, body info panel, tooltip, and throttled HUD readouts. */
(() => {
    "use strict";
    const SS = (globalThis.SolarSystem = globalThis.SolarSystem || {});
    const { BODIES, SUN, COMETS } = SS.data;
    const { DEG, TAU, J2000_MS, DPS_MIN, DPS_MAX, $, $$, clamp, pad2, nowDays, sliderToDps, dpsToSlider, state } = SS.state;
    const { formatRate, formatDuration, fmtAU, fmtMkm, orbSpeed, normDeg, dash } = SS.format;
    const { CAM, SP, fitZoom, projInto } = SS.math;
    const { viewport, BY_NAME, applySizes } = SS.scene;
    const { applyCamera } = SS.render;

    const tooltip = $("#tooltip");
    const hudDate = $("#hudDate");
    const hudRate = $("#hudRate");
    const hudView = $("#hudView");
    const hudFps = $("#hudFps");
    const speedValue = $("#speedValue");

    const pauseBtn = $("#pauseBtn");
    const railPlayBtn = $("#railPlayBtn");
    const railFsBtn = $("#railFsBtn");
    const drawer = $("#controls");
    const drawerTitle = $("#drawerTitle");
    const speedSlider = $("#speedControl");
    const followSelect = $("#followSelect");
    const dateInput = $("#dateInput");

    const DRAWER_TITLES = {
        playback: "Playback",
        camera: "Camera",
        layers: "Layers",
        bodies: "Bodies"
    };
    const PAUSE_ICON = '<svg width="14" height="14" viewBox="0 0 14 14" fill="currentColor" aria-hidden="true"><rect x="2.5" y="2" width="3.2" height="10" rx="0.5"></rect><rect x="8.3" y="2" width="3.2" height="10" rx="0.5"></rect></svg>';
    const PLAY_ICON = '<svg width="14" height="14" viewBox="0 0 14 14" fill="currentColor" aria-hidden="true"><polygon points="3,1.8 12,7 3,12.2"></polygon></svg>';
    const FS_ENTER_ICON = '<svg width="16" height="16" viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><polyline points="2 5.5 2 2 5.5 2"></polyline><polyline points="10.5 2 14 2 14 5.5"></polyline><polyline points="14 10.5 14 14 10.5 14"></polyline><polyline points="5.5 14 2 14 2 10.5"></polyline></svg>';
    const FS_EXIT_ICON = '<svg width="16" height="16" viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><polyline points="5.5 2 5.5 5.5 2 5.5"></polyline><polyline points="10.5 2 10.5 5.5 14 5.5"></polyline><polyline points="14 10.5 10.5 10.5 10.5 14"></polyline><polyline points="2 10.5 5.5 10.5 5.5 14"></polyline></svg>';
    let activePane = null;

    let liveRefs = null;
    const rows = [];

    const LAYER_DEFS = [
        { key: "orbits", label: "Orbit paths" },
        { key: "labels", label: "Labels" },
        { key: "moons", label: "Moons" },
        { key: "belt", label: "Asteroid belt" },
        { key: "kuiper", label: "Kuiper belt" },
        { key: "comets", label: "Comets" },
        { key: "grid", label: "AU grid" },
        { key: "realSize", label: "True planet sizes" }
    ];

    function kv(list, pairs) {
        list.innerHTML = pairs.map(p => `<li><span class="k">${p[0]}</span><span class="v">${p[1]}</span></li>`).join("");
    }

    function showTooltip(v) {
        if (v.isSun) {
            tooltip.innerHTML = `<b>Sun</b><small>${SUN.tag}</small>`;
        } else {
            const p = v.pos;
            tooltip.innerHTML = `<b>${v.b.name}</b><small>${fmtAU(p.rAUtrue)} · ${orbSpeed(v.b.a, p.rAUtrue).toFixed(1)} km/s</small>`;
        }
        tooltip.classList.add("show");
        positionTooltip(v);
    }

    function positionTooltip(v) {
        if (!v.pos) return;
        projInto(v.pos.x, v.pos.y, v.pos.z, SP);
        if (!SP.ok) { hideTooltip(); return; }
        tooltip.style.left = (CAM.vw / 2 + SP.sx).toFixed(1) + "px";
        tooltip.style.top = (CAM.vh / 2 + SP.sy - v.sizePx * 0.4).toFixed(1) + "px";
    }

    function hideTooltip() {
        tooltip.classList.remove("show");
    }

    function setHover(v) {
        if (state.hovered === v) return;
        const old = state.hovered;
        if (old && old !== state.selected) old.el.classList.remove("lit");
        state.hovered = v;
        if (v) {
            v.el.classList.add("lit");
            showTooltip(v);
        } else {
            hideTooltip();
        }
    }

    function setActiveTab(name) {
        $$(".tab").forEach(t => {
            const on = t.dataset.tab === name;
            t.classList.toggle("active", on);
            t.setAttribute("aria-selected", String(on));
        });
        $$(".tab-panel").forEach(p => p.classList.toggle("active", p.id === "tab-" + name));
    }

    function buildInfoPanel(v) {
        const b = v.b, isSun = v.isSun;
        $("#infoName").textContent = b.name;
        $("#infoTag").textContent = b.tag || "";
        $("#infoSwatch").style.setProperty("--c", b.color);
        $("#infoFact").textContent = b.fact || "";
        $("#infoFact").style.display = b.fact ? "" : "none";

        if (isSun) {
            kv($("#infoOverview"), [
                ["Diameter", SUN.diameter], ["Mass", SUN.mass], ["Surface gravity", SUN.gravity],
                ["Composition", SUN.atmosphere], ["Rotation", SUN.day], ["Mean distance to Earth", "149.6 million km"]
            ]);
            kv($("#infoPhysical"), [
                ["Diameter", SUN.diameter], ["Mass", SUN.mass], ["Surface gravity", SUN.gravity],
                ["Temperature", SUN.temp], ["Rotation period", SUN.day], ["Spectral type", "G2V"]
            ]);
            kv($("#infoOrbit"), [
                ["Distance from galactic centre", "≈ 26,000 ly"],
                ["Galactic orbital period", "≈ 230 million years"],
                ["Ecliptic reference", "Earth's orbital plane"],
                ["Solar-system barycentre", "often outside the solar disc"]
            ]);
            liveRefs = null;
        } else {
            const range = b.distance || ((b.a * (1 - b.e)).toFixed(2) + " – " + (b.a * (1 + b.e)).toFixed(1) + " AU");
            const period = b.year || formatDuration(b.P);
            kv($("#infoOverview"), [
                ["Distance from Sun", range], ["Orbital period", period], ["Length of day", dash(b.day)],
                ["Diameter", dash(b.diameter)], ["Moon count", dash(b.moons)], ["Mean temperature", dash(b.temp)]
            ]);
            kv($("#infoPhysical"), [
                ["Diameter", dash(b.diameter)], ["Mass", dash(b.mass)], ["Surface gravity", dash(b.gravity)],
                ["Atmosphere", dash(b.atmosphere)], ["Temperature", dash(b.temp)],
                ["Axial tilt", b.tilt !== undefined ? b.tilt + "°" : "—"], ["Rotation period", dash(b.day)]
            ]);
            kv($("#infoOrbit"), [
                ["Semi-major axis", b.a.toFixed(4) + " AU"],
                ["Eccentricity", b.e.toFixed(4)],
                ["Perihelion / aphelion", (b.a * (1 - b.e)).toFixed(3) + " / " + (b.a * (1 + b.e)).toFixed(3) + " AU"],
                ["Inclination to ecliptic", b.i + "°"],
                ["Longitude of ascending node", b.node + "°"],
                ["Longitude of perihelion", b.peri + "°"],
                ["Sidereal period", b.P.toLocaleString("en-US") + " days"],
                ["Distance from Sun right now", `<span id="liveDist">—</span>`],
                ["Orbital speed right now", `<span id="liveSpeed">—</span>`],
                ["True anomaly", `<span id="liveNu">—</span>`],
                ["Next perihelion in", `<span id="liveNext">—</span>`]
            ]);
            liveRefs = {
                dist: $("#liveDist"), speed: $("#liveSpeed"), nu: $("#liveNu"),
                next: $("#liveNext"), bar: $("#orbitProgress"), pct: $("#orbitPct")
            };
        }
        refreshLiveStats(v);

        $("#info").hidden = false;
        setActiveTab("overview");
        syncFollowBtn();
    }

    function syncFollowBtn() {
        if (!state.selected) return;
        const locked = state.follow === state.selected.b.name;
        const btn = $("#followBtn");
        btn.textContent = locked ? "Unlock camera" : "Lock camera";
        btn.classList.toggle("locked", locked);
    }

    function openDrawer(pane) {
        if (CAM.vw <= 620) $("#info").hidden = true;
        activePane = pane;
        drawer.hidden = false;
        drawerTitle.textContent = DRAWER_TITLES[pane] || pane;
        $$(".pane", drawer).forEach(s => s.classList.toggle("active", s.dataset.pane === pane));
        $$(".rail-btn[data-pane]").forEach(b => b.setAttribute("aria-expanded", String(b.dataset.pane === pane)));
    }

    function closeDrawer() {
        activePane = null;
        drawer.hidden = true;
        $$(".rail-btn[data-pane]").forEach(b => b.setAttribute("aria-expanded", "false"));
    }

    function toggleDrawer(pane) {
        if (!drawer.hidden && activePane === pane) closeDrawer();
        else openDrawer(pane);
    }

    function refreshLiveStats(v) {
        if (!liveRefs || !v.pos) return;
        const p = v.pos;
        liveRefs.dist.textContent = fmtAU(p.rAUtrue) + " · " + fmtMkm(p.rAUtrue);
        liveRefs.speed.textContent = orbSpeed(v.b.a, p.rAUtrue).toFixed(2) + " km/s";
        liveRefs.nu.textContent = normDeg((p.u - v.b.w) / DEG).toFixed(1) + "°";
        const frac = p.meanAnomaly / TAU;
        liveRefs.bar.style.width = (frac * 100).toFixed(1) + "%";
        liveRefs.pct.textContent = (frac * 100).toFixed(0) + "%";
        liveRefs.next.textContent = formatDuration((1 - frac) * v.b.P);
    }

    function selectBody(name) {
        const v = BY_NAME.get(name);
        if (!v) return;
        if (CAM.vw <= 620 && !drawer.hidden) closeDrawer();
        if (state.selected && state.selected !== v) state.selected.el.classList.remove("lit");
        state.selected = v;
        v.el.classList.add("lit");
        buildInfoPanel(v);
        markBodyList();
    }

    function clearSelection() {
        if (state.selected) state.selected.el.classList.remove("lit");
        state.selected = null;
        liveRefs = null;
        $("#info").hidden = true;
        markBodyList();
    }

    function updateReadouts(fps) {
        const d = new Date(J2000_MS + state.days * 86400000);
        const y = d.getUTCFullYear();
        const iso = (y < 0 ? "-" : "") + String(Math.abs(y)).padStart(4, "0") + "-" + pad2(d.getUTCMonth() + 1) + "-" + pad2(d.getUTCDate());
        hudDate.textContent = iso;
        if (document.activeElement !== dateInput && y >= 1000 && y <= 9999) dateInput.value = iso;
        hudRate.textContent = formatRate(state.dps);
        hudView.textContent = `${Math.round(state.pitch)}° / ${Math.round(((state.yaw % 360) + 360) % 360)}° · ${state.zoom.toFixed(2)}×`;
        hudFps.textContent = Math.round(fps);
        for (const r of rows) {
            if (!r.live) continue;
            const v = BY_NAME.get(r.name);
            r.au.textContent = v && v.pos ? v.pos.rAUtrue.toFixed(2) + " AU" : "";
        }
        if (state.hovered) positionTooltip(state.hovered);
        if (state.selected) refreshLiveStats(state.selected);
    }

    function setPlaying(on) {
        state.playing = on;
        pauseBtn.textContent = on ? "Pause" : "Resume";
        railPlayBtn.classList.toggle("playing", on);
        railPlayBtn.setAttribute("aria-pressed", String(on));
        railPlayBtn.innerHTML = on ? PAUSE_ICON : PLAY_ICON;
    }

    function setDps(d, syncSlider = true) {
        state.dps = clamp(d, DPS_MIN, DPS_MAX);
        if (syncSlider) speedSlider.value = String(Math.round(dpsToSlider(state.dps)));
        speedValue.textContent = formatRate(state.dps);
        $$("#speedPresets .chip").forEach(c => c.classList.toggle("on", Math.abs(parseFloat(c.dataset.dps) - state.dps) < 1e-6));
    }

    function buildToggles() {
        const host = $("#toggles");
        for (const def of LAYER_DEFS) {
            const btn = document.createElement("button");
            btn.className = "toggle";
            btn.type = "button";
            btn.dataset.key = def.key;
            btn.setAttribute("aria-pressed", String(!!state.layers[def.key]));
            btn.innerHTML = `<span>${def.label}</span><i class="dot"></i>`;
            host.appendChild(btn);
        }
    }

    function toggleLayer(key) {
        state.layers[key] = !state.layers[key];
        const btn = $(`#toggles .toggle[data-key="${key}"]`);
        if (btn) btn.setAttribute("aria-pressed", String(state.layers[key]));
        if (key === "realSize") applySizes();
        applyCamera();
    }

    function buildBodyList() {
        const host = $("#bodyList");
        const items = [
            { name: "Sun", color: SUN.color, live: false },
            ...BODIES.map(b => ({ name: b.name, color: b.color, live: true })),
            ...COMETS.map(c => ({ name: c.name, color: c.color, live: true }))
        ];
        for (const it of items) {
            const row = document.createElement("button");
            row.type = "button";
            row.className = "body-row";
            row.dataset.body = it.name;
            row.style.setProperty("--c", it.color);
            row.innerHTML = `<span class="swatch"></span><span>${it.name}</span><span class="au"></span>`;
            host.appendChild(row);
            rows.push({ name: it.name, el: row, au: row.querySelector(".au"), live: it.live });
        }
    }

    function markBodyList() {
        const name = state.selected ? state.selected.b.name : null;
        for (const r of rows) r.el.classList.toggle("sel", r.name === name);
    }

    function buildFollowOptions() {
        const add = name => {
            const o = document.createElement("option");
            o.value = name;
            o.textContent = name;
            followSelect.appendChild(o);
        };
        add("Sun");
        for (const b of [...BODIES, ...COMETS]) add(b.name);
    }

    function setView(kind) {
        if (kind === "top") { state.pitch = 0; state.zoom = Math.min(state.zoom, fitZoom(viewport)); }
        else if (kind === "tilt") { state.pitch = 58; state.yaw = -18; state.zoom = fitZoom(viewport); }
        else if (kind === "edge") { state.pitch = 88; state.zoom = Math.min(state.zoom, fitZoom(viewport)); }
        else if (kind === "fit") { state.zoom = fitZoom(viewport); state.panX = 0; state.panY = 0; setFollow(""); }
        markView(kind);
    }

    function markView(kind) {
        $$("[data-view]").forEach(c => c.classList.toggle("on", c.dataset.view === kind));
    }

    function setFollow(name) {
        state.follow = name || "";
        followSelect.value = state.follow;
        syncFollowBtn();
    }

    function resetAll() {
        state.days = nowDays();
        state.pitch = 58;
        state.yaw = -18;
        state.panX = 0;
        state.panY = 0;
        state.zoom = fitZoom(viewport);
        state.tiltX = 1;
        $("#tiltControl").value = "1";
        $("#tiltValue").textContent = "1×";
        setFollow("");
        speedSlider.value = "48";
        setDps(sliderToDps(48), false);
        setPlaying(true);
        clearSelection();
        markView("tilt");
    }

    function toggleHelp(on) {
        $("#help").hidden = !on;
    }

    function isFullscreen() {
        return !!(document.fullscreenElement || document.webkitFullscreenElement);
    }

    function syncFullscreenBtn() {
        const on = isFullscreen();
        railFsBtn.setAttribute("aria-pressed", String(on));
        railFsBtn.title = on ? "Exit fullscreen" : "Enter fullscreen";
        railFsBtn.innerHTML = on ? FS_EXIT_ICON : FS_ENTER_ICON;
    }

    function toggleFullscreen() {
        try {
            if (isFullscreen()) {
                const exit = document.exitFullscreen || document.webkitExitFullscreen;
                const p = exit && exit.call(document);
                if (p && p.catch) p.catch(() => {});
            } else {
                const el = document.documentElement;
                const req = el.requestFullscreen || el.webkitRequestFullscreen;
                const p = req && req.call(el);
                if (p && p.catch) p.catch(() => {});
            }
        } catch (err) { /* blocked or unsupported */ }
    }

    SS.ui = {
        pauseBtn, railPlayBtn, railFsBtn, drawer, speedSlider, followSelect, dateInput,
        setHover, setActiveTab, selectBody, clearSelection, updateReadouts,
        setPlaying, setDps, buildToggles, toggleLayer, buildBodyList,
        markBodyList, buildFollowOptions, setView, markView, setFollow, resetAll, toggleHelp,
        openDrawer, closeDrawer, toggleDrawer, syncFullscreenBtn, toggleFullscreen
    };
})();
