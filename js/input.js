/* Pointer, wheel, keyboard, and control event wiring. */
(() => {
    "use strict";
    const SS = (globalThis.SolarSystem = globalThis.SolarSystem || {});
    const { BODIES, COMETS } = SS.data;
    const { ZOOM_MIN, ZOOM_MAX, PITCH_MAX, J2000_MS, $, $$, clamp, nowDays, sliderToDps, state } = SS.state;
    const { measureViewport } = SS.math;
    const { viewport, BY_NAME } = SS.scene;
    const { sizeCanvas } = SS.canvas;
    const {
        pauseBtn, dirBtn, railPlayBtn, railFsBtn, drawer, speedSlider, followSelect, dateInput, epochSelect,
        setHover, selectBody, clearSelection, setActiveTab, setPlaying, setDir, setDps,
        toggleLayer, jumpToEvent, cancelCamTarget, setView, focusBody, markView, setFollow, resetAll,
        toggleHelp, closeDrawer, toggleDrawer, syncFullscreenBtn, toggleFullscreen
    } = SS.ui;

    const pointers = new Map();
    let dragMoved = 0, downHit = null, pinchBase = 0, pinchZoom = 1;
    let lastTapName = "", lastTapTime = 0;

    function setZoom(z) {
        cancelCamTarget();
        state.zoom = clamp(z, ZOOM_MIN, ZOOM_MAX);
        markView("");
    }

    function zoomAt(z, clientX, clientY) {
        cancelCamTarget();
        const z2 = clamp(z, ZOOM_MIN, ZOOM_MAX);
        if (state.follow) { state.zoom = z2; return; }
        const r = viewport.getBoundingClientRect();
        const ux = clientX - r.left - r.width / 2;
        const uy = clientY - r.top - r.height / 2;
        state.panX = ux - (ux - state.panX) * (z2 / state.zoom);
        state.panY = uy - (uy - state.panY) * (z2 / state.zoom);
        state.zoom = z2;
    }

    function endPointer(e) {
        const count = pointers.size;
        pointers.delete(e.pointerId);
        if (pointers.size < 2) pinchBase = 0;
        if (pointers.size === 0) viewport.classList.remove("grabbing");
        if (count === 1 && dragMoved < 7) {
            if (downHit) {
                const name = downHit.dataset.body;
                const now = performance.now();
                if (name === lastTapName && now - lastTapTime < 320) {
                    focusBody(name);
                    lastTapName = "";
                    lastTapTime = 0;
                } else {
                    selectBody(name);
                    lastTapName = name;
                    lastTapTime = now;
                }
            } else {
                clearSelection();
                lastTapName = "";
            }
        }
        downHit = null;
    }

    function bindInputs() {
        viewport.addEventListener("pointerdown", e => {
            downHit = e.target.closest ? e.target.closest(".hit") : null;
            pointers.set(e.pointerId, { x: e.clientX, y: e.clientY });
            dragMoved = 0;
            try { viewport.setPointerCapture(e.pointerId); } catch (err) { /* older browsers */ }
            if (pointers.size === 2) {
                const [a, b] = Array.from(pointers.values());
                pinchBase = Math.hypot(a.x - b.x, a.y - b.y);
                pinchZoom = state.zoom;
            }
            viewport.classList.add("grabbing");
        });

        viewport.addEventListener("pointermove", e => {
            const hoverHit = e.target.closest ? e.target.closest(".hit") : null;
            if (hoverHit) setHover(BY_NAME.get(hoverHit.dataset.body));
            else if (!pointers.size) setHover(null);

            const prev = pointers.get(e.pointerId);
            if (!prev) return;
            const dx = e.clientX - prev.x, dy = e.clientY - prev.y;
            prev.x = e.clientX; prev.y = e.clientY;
            dragMoved += Math.abs(dx) + Math.abs(dy);

            if (pointers.size === 2) {
                const [a, b] = Array.from(pointers.values());
                const dist = Math.hypot(a.x - b.x, a.y - b.y);
                if (pinchBase > 8) {
                    zoomAt(pinchZoom * (dist / pinchBase), (a.x + b.x) * 0.5, (a.y + b.y) * 0.5);
                    markView("");
                }
                return;
            }
            cancelCamTarget();
            if (e.shiftKey || e.buttons === 2 || e.buttons === 4) {
                state.panX += dx; state.panY += dy;
                if (state.follow) setFollow("");
                markView("");
            } else {
                state.yaw += dx * 0.3;
                state.pitch = clamp(state.pitch + dy * 0.28, 0, PITCH_MAX);
                markView("");
            }
        });

        viewport.addEventListener("pointerup", endPointer);
        viewport.addEventListener("pointercancel", endPointer);
        viewport.addEventListener("pointerleave", () => { if (!pointers.size) setHover(null); });

        viewport.addEventListener("wheel", e => {
            e.preventDefault();
            const factor = Math.pow(0.9985, e.deltaY * (e.deltaMode === 1 ? 18 : 1));
            zoomAt(state.zoom * factor, e.clientX, e.clientY);
        }, { passive: false });

        viewport.addEventListener("contextmenu", e => e.preventDefault());

        document.addEventListener("keydown", e => {
            const key = e.key;
            const tag = (e.target.tagName || "").toLowerCase();
            if (tag === "input" || tag === "select" || tag === "textarea") return;
            if (tag === "button" && (key === " " || key === "Enter")) return;
            const onBody = e.target.classList && e.target.classList.contains("hit");

            if (key === "Escape") {
                if (!$("#help").hidden) toggleHelp(false);
                else if (!drawer.hidden) closeDrawer();
                else clearSelection();
                return;
            }
            if (onBody && (key === "Enter" || key === " ")) {
                selectBody(e.target.dataset.body);
                e.preventDefault();
                return;
            }
            if (key >= "0" && key <= "9") {
                const idx = key === "0" ? BODIES.length - 1 : +key - 1;
                if (BODIES[idx]) { selectBody(BODIES[idx].name); e.preventDefault(); }
                return;
            }
            switch (key.toLowerCase()) {
                case " ": setPlaying(!state.playing); e.preventDefault(); break;
                case "r": setDir(-state.dir); break;
                case "[": setDps(state.dps / 2); break;
                case "]": setDps(state.dps * 2); break;
                case ",": state.days -= 1; break;
                case ".": state.days += 1; break;
                case "arrowleft": cancelCamTarget(); state.yaw -= 5; markView(""); e.preventDefault(); break;
                case "arrowright": cancelCamTarget(); state.yaw += 5; markView(""); e.preventDefault(); break;
                case "arrowup": cancelCamTarget(); state.pitch = clamp(state.pitch - 5, 0, PITCH_MAX); markView(""); e.preventDefault(); break;
                case "arrowdown": cancelCamTarget(); state.pitch = clamp(state.pitch + 5, 0, PITCH_MAX); markView(""); e.preventDefault(); break;
                case "+": case "=": setZoom(state.zoom * 1.3); break;
                case "-": case "_": setZoom(state.zoom / 1.3); break;
                case "l": toggleLayer("labels"); break;
                case "o": toggleLayer("orbits"); break;
                case "m": toggleLayer("moons"); break;
                case "b": toggleLayer("belt"); break;
                case "k": toggleLayer("kuiper"); break;
                case "c": toggleLayer("comets"); break;
                case "g": toggleLayer("grid"); break;
                case "t": state.days = nowDays(); break;
                case "h": case "?": toggleHelp($("#help").hidden); break;
                case "f": {
                    const names = ["", ...BODIES.map(b => b.name), ...COMETS.map(c => c.name), "Sun"];
                    const i = names.indexOf(state.follow);
                    setFollow(names[(i + 1) % names.length]);
                    break;
                }
                case "home": setView("fit"); break;
            }
        });

        pauseBtn.addEventListener("click", () => setPlaying(!state.playing));
        dirBtn.addEventListener("click", () => setDir(-state.dir));
        railPlayBtn.addEventListener("click", () => setPlaying(!state.playing));
        railFsBtn.addEventListener("click", toggleFullscreen);
        $$(".rail-btn[data-pane]").forEach(btn => btn.addEventListener("click", () => toggleDrawer(btn.dataset.pane)));
        $("#drawerClose").addEventListener("click", closeDrawer);
        $("#todayBtn").addEventListener("click", () => { state.days = nowDays(); });
        $("#resetBtn").addEventListener("click", resetAll);
        speedSlider.addEventListener("input", () => setDps(sliderToDps(parseFloat(speedSlider.value)), false));
        $$("#speedPresets .chip").forEach(c => c.addEventListener("click", () => setDps(parseFloat(c.dataset.dps))));
        dateInput.addEventListener("change", () => {
            const t = Date.parse(dateInput.value + "T12:00:00Z");
            if (!Number.isNaN(t)) state.days = (t - J2000_MS) / 86400000;
        });
        epochSelect.addEventListener("change", e => jumpToEvent(e.target.value));
        $$("[data-view]").forEach(c => c.addEventListener("click", () => setView(c.dataset.view)));
        $("#tiltControl").addEventListener("input", e => {
            state.tiltX = parseInt(e.target.value, 10);
            $("#tiltValue").textContent = state.tiltX + "×";
        });
        followSelect.addEventListener("change", e => setFollow(e.target.value));
        $("#toggles").addEventListener("click", e => {
            const btn = e.target.closest(".toggle");
            if (btn) toggleLayer(btn.dataset.key);
        });
        $("#bodyList").addEventListener("click", e => {
            const row = e.target.closest(".body-row");
            if (row) selectBody(row.dataset.body);
        });
        $("#bodyList").addEventListener("dblclick", e => {
            const row = e.target.closest(".body-row");
            if (row) focusBody(row.dataset.body);
        });
        $("#infoClose").addEventListener("click", clearSelection);
        $("#clearBtn").addEventListener("click", clearSelection);
        $("#focusBtn").addEventListener("click", () => {
            if (state.selected) focusBody(state.selected.b.name);
        });
        $("#followBtn").addEventListener("click", () => {
            if (!state.selected) return;
            setFollow(state.follow === state.selected.b.name ? "" : state.selected.b.name);
        });
        $$(".tab").forEach(tab => tab.addEventListener("click", () => setActiveTab(tab.dataset.tab)));
        $("#helpBtn").addEventListener("click", () => toggleHelp($("#help").hidden));
        $("#helpClose").addEventListener("click", () => toggleHelp(false));
        $("#help").addEventListener("click", e => { if (e.target.id === "help") toggleHelp(false); });

        function onFullscreenChange() {
            syncFullscreenBtn();
            measureViewport(viewport);
            sizeCanvas();
            requestAnimationFrame(() => {
                measureViewport(viewport);
                sizeCanvas();
            });
        }
        document.addEventListener("fullscreenchange", onFullscreenChange);
        document.addEventListener("webkitfullscreenchange", onFullscreenChange);
        window.addEventListener("resize", () => {
            measureViewport(viewport);
            sizeCanvas();
        });
    }

    SS.input = { bindInputs };
})();
