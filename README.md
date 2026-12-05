# Solar System 3D Simulator

An interactive 3D solar system simulator covering ten planetary and dwarf-planet orbits, the Sun, three comets, thirteen major moons, planetary ring systems, the asteroid and Kuiper belts, and an AU grid. Positions come from osculating J2000.0 Keplerian elements integrated to the displayed date.

Zero dependencies, no build step, no network requests, and no tracking. Ready to host on GitHub Pages.

## Quick start

### GitHub Pages

The repository includes `.nojekyll`, `index.html`, and relative paths so it deploys directly:

1. Push to GitHub.
2. Open **Settings → Pages**.
3. Under **Build and deployment**, choose **Deploy from a branch** → `main` / `/ (root)`.

### Local preview

Open `index.html` directly in a browser, or run a local HTTP server:

```bash
# Python
python3 -m http.server 8000     # -> http://localhost:8000/

# or Node
npx serve .
```

Planets, moons, and rings use CSS 3D transforms. Orbit paths, the AU grid, and both debris belts are drawn on a Canvas 2D overlay so lines stay sharp at any zoom level.

## Controls

The left icon rail opens compact drawers for Playback, Camera, Layers, and Bodies. Telemetry sits in the top-right corner, and the selected body card sits bottom-right.

| Action | Input |
|---|---|
| Rotate camera | drag · arrow keys |
| Zoom | wheel · `+` / `−` · pinch |
| Pan | shift-drag · right-drag |
| Pause / resume | `Space` |
| Select a body | click · `1`…`9` `0` (planets) · Bodies drawer |
| Follow / lock camera | `F` (cycles) · Camera drawer |
| Jump to today | `T` · Playback drawer |
| Fit whole system | `Home` |
| Layers | `O` orbits · `L` labels · `M` moons · `B` asteroid belt · `K` Kuiper belt · `C` comets · `G` AU grid |
| Help / close drawer / clear selection | `H` or `?` · `Esc` |

Time rates run from ~3 minutes/s to ~55 years/s. The drawers also include four camera presets, an orbit-tilt exaggeration slider (1×–8×), eight display layers, and a per-body card with live distance, orbital speed, true anomaly, and orbit progress.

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
