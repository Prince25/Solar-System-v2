# Solar System 3D Simulator

An interactive 3D solar system simulator covering ten planetary and dwarf-planet orbits, the Sun, three comets, thirteen major moons, planetary ring systems, the asteroid and Kuiper belts, and an AU grid. Positions come from osculating J2000.0 Keplerian elements integrated to the displayed date.

It's an upgrade over the previous solar system project I developed in school: https://github.com/Prince25/Solar-System

## Quick start

### GitHub Pages

https://prince25.github.io/Solar-System-v2/

### Local

Open `index.html` directly in a browser, or run a local HTTP server:

```bash
# Python
python3 -m http.server 8000     # -> http://localhost:8000/

# or Node
npx serve .
```

Planets, moons, and rings use CSS 3D transforms. The 3D starfield, galactic band, orbit paths, directional wakes, moon orbits, AU grid, apsis markers, and both debris belts are drawn on a Canvas 2D overlay so lines stay sharp at any zoom level. Labels render in a separate screen-space layer with collision avoidance.

## Controls

The left icon rail opens compact drawers for Playback, Camera, Layers, and Bodies. Telemetry sits in the top-right corner, and the selected body card sits bottom-right.

| Action | Input |
|---|---|
| Rotate camera | drag · arrow keys |
| Zoom | wheel · `+` / `−` · pinch |
| Pan | shift-drag · right-drag |
| Pause / resume | `Space` |
| Reverse time direction | `R` · Playback drawer |
| Halve / double time rate | `[` / `]` |
| Step simulation by 1 day | `,` / `.` |
| Select a body | click · `1`…`9` `0` (planets) · Bodies drawer |
| Focus / fly to body | double-click · Focus button |
| Follow / lock camera | `F` (cycles) · Camera drawer |
| Jump to today / event | `T` · Playback drawer |
| Fit whole system | `Home` |
| Layers | `O` orbits · `L` labels · `M` moons · `B` asteroid belt · `K` Kuiper belt · `C` comets · `G` AU grid |
| Help / close drawer / clear selection | `H` or `?` · `Esc` |

Time rates run from ~3 minutes/s to ~55 years/s in either direction. The drawers also include seven historical/upcoming event bookmarks, four camera presets with smooth transitions, an orbit-tilt exaggeration slider (1×–8×), eight display layers, and a per-body card with live distance from the Sun and Earth, light-time, ecliptic latitude, orbital speed, true anomaly, and orbit progress.

## How it works

Positions are computed from classical Keplerian elements:

```text
M = L₀ + (2π/P)·t − ϖ  ->  Kepler's equation (Danby seed + Halley)  ->  ν, r
  ->  rotate by ω, Ω, i  ->  scene (x, y, z)  ->  CSS transform + canvas orbit
```

A single `preserve-3d` plane holds one `translate3d` transform per body. `projInto()` mirrors that camera math so the canvas orbits, grid, and belts stay aligned with the DOM bodies. See [docs/MATH.md](docs/MATH.md) for the derivation.

> [!NOTE]
> Orbital radii are compressed as `r = 203 · AU^0.32` so all planets fit on screen together. Drawn ellipses are visually squashed, while readouts show true AU values. "True planet sizes" scales diameters relative to each other (Earth is about 1 px across in that mode).

> [!WARNING]
> Two-body physics only: no perturbations, precession, or JPL ephemeris terms. Positions are approximate over years, not centuries.

## Tuning the look

Main constants live in `js/state.js` and `js/scene.js`:

| Constant / function | File | Effect |
|---|---|---|
| `RS` / `RP` (203 / 0.32) | `js/state.js` | radial compression curve |
| `PERSP` (1500) | `js/state.js` | baseline perspective distance |
| `DPS_MIN` / `DPS_MAX` | `js/state.js` | time-rate slider range |
| `GRID_AUS` | `js/state.js` | AU rings drawn on the ecliptic grid |
| `bodyPx` / `sunPx` | `js/state.js` | default and true-scale sprite sizes |
| `buildRocks(...)` counts | `js/scene.js` | asteroid and Kuiper belt density |

## Repo layout

```text
.nojekyll        disables Jekyll processing on GitHub Pages
index.html       document markup and metadata
styles.css       telemetry theme, layout, 3D styles, responsive rules
js/              modular JS scripts (data, state, format, math, scene, canvas, render, ui, input, main)
docs/MATH.md     orbital model, projection math, approximations
```

## Enhanced with LLM

Parts of the modularization, orbital math fixes (Danby/Halley Kepler solver, J2000 comet and Ceres elements, 3D ring-split and projection parity), UI redesign, and headless browser regression checks were developed with LLM assistance and verified against analytical and rendered outputs.
