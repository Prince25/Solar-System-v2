/* Entry point: boot order and main animation loop. */
(() => {
    "use strict";
    const SS = (globalThis.SolarSystem = globalThis.SolarSystem || {});
    const { $, clamp, lerp, sliderToDps, state } = SS.state;
    const { CAM, measureViewport, fitZoom } = SS.math;
    const { viewport, initScene, applySizes } = SS.scene;
    const { sizeCanvas, drawFx } = SS.canvas;
    const { applyCamera, updateBodies, updateCameraLock } = SS.render;
    const {
        speedSlider, buildToggles, buildBodyList, buildFollowOptions,
        setDps, setPlaying, markView, selectBody, markBodyList, updateReadouts
    } = SS.ui;
    const { bindInputs } = SS.input;

    let lastFrame = performance.now();
    let hudTick = 0;
    let fps = 60;

    function frame(now) {
        const dt = clamp((now - lastFrame) / 1000, 0, 0.1);
        lastFrame = now;
        if (dt > 0) fps = lerp(fps, 1 / dt, 0.05);

        if (state.playing) state.days += dt * state.dps;
        updateCameraLock();
        applyCamera();
        updateBodies();
        drawFx();
        if (++hudTick % 8 === 0) updateReadouts(fps);
        requestAnimationFrame(frame);
    }

    initScene();
    measureViewport(viewport);
    sizeCanvas();
    state.zoom = fitZoom(viewport);
    buildToggles();
    buildBodyList();
    buildFollowOptions();
    setDps(sliderToDps(parseFloat(speedSlider.value)));
    setPlaying(true);
    applySizes();
    applyCamera();
    updateBodies();
    markView("tilt");
    if (CAM.vw > 760) selectBody("Earth");
    else markBodyList();
    updateReadouts(fps);
    bindInputs();

    document.addEventListener("visibilitychange", () => {
        if (!document.hidden) lastFrame = performance.now();
    });

    requestAnimationFrame(frame);

    const hintEl = $("#hint");
    hintEl.style.transition = "opacity 1.2s ease";
    setTimeout(() => { hintEl.style.opacity = "0"; }, 15000);
})();
