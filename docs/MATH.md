# Orbital Model and Projection Math

Reference for the physics and projection equations implemented across `js/data.js`, `js/math.js`, `js/render.js`, and `js/canvas.js`.

## 1. Coordinate frames

- **Scene space** is right-handed with the ecliptic as the XY plane and `+Z` pointing north out of it. Units are pixels, converted from AU with `rpx()`.
- **Scene origin** is the Sun (`translate3d(0,0,0)`).
- **Screen space** is an offset in pixels from the viewport center, produced by `projInto()`.
- **Epoch** is J2000.0 (`Date.UTC(2000, 0, 1, 12, 0, 0)`). The clock `state.days` measures elapsed days since J2000.0.

## 2. Orbital element set

Each body stores six osculating elements at J2000.0 plus physical metadata:

| Field | Meaning | Unit |
|-------|---------|------|
| `a` | semi-major axis | AU |
| `e` | eccentricity | — |
| `i` | inclination to the ecliptic | deg |
| `node` (Ω) | longitude of ascending node | deg |
| `peri` (ϖ) | longitude of perihelion (Ω + ω) | deg |
| `L0` | mean longitude at epoch | deg |
| `P` | sidereal period | days |

Angle conversions are precomputed once at startup for all planets and comets:

```js
nodeR = node * DEG;
iR    = i * DEG;
periR = peri * DEG;
L0R   = L0 * DEG;
w     = periR - nodeR; // argument of perihelion ω
iEx   = iR;            // scaled by orbit-tilt exaggeration each frame
```

## 3. Kepler's equation and heliocentric position

`heliocentric(b, t)` computes each body's position at elapsed time `t` (days from J2000.0):

```js
M   = L0R + (2π / P) * t - periR                       // mean anomaly: L(t) - ϖ
E   = kepler(M, b.e)                                   // eccentric anomaly
ν   = 2 * atan2(sqrt(1 + e) * sin(E / 2),
                sqrt(1 - e) * cos(E / 2))              // true anomaly (half-angle form)
rAU = a * (1 - e * cos(E))                             // true heliocentric distance (AU)
p   = place(b, ν + ω, rAU)                             // argument of latitude u = ν + ω
p.meanAnomaly = M mod 2π                               // drives orbit progress readout
p.rAUtrue     = rAU                                    // drives AU and speed readouts
```

`kepler(M, e)` solves $M = E - e \sin E$ using a Danby initial guess followed by Halley's method:

```js
M = ((M % TAU) + TAU) % TAU;
if (M === 0 || e === 0) return M;
const s = Math.sin(M);
let E = M + 0.85 * e * (s < 0 ? -1 : s > 0 ? 1 : 0);
for (let k = 0; k < 20; k++) {
    const sE = Math.sin(E), cE = Math.cos(E);
    const f  = E - e * sE - M;
    const fp = 1 - e * cE;
    const dE = f / (fp - 0.5 * f * e * sE / fp);
    E -= dE;
    if (Math.abs(dE) < 1e-12) break;
}
```

The Danby seed avoids overshoot near perihelion for steep eccentricities, and Halley's cubic convergence reaches machine precision in a few iterations even for long-period comets (e.g., Hale-Bopp at `e = 0.995` and Halley at `e = 0.96714`).

## 4. Radial compression

```js
rpx(au) = RS * au^RP = 203 * au^0.32
```

The same compression function is applied to both body positions (`place()`) and sampled orbit paths (`orbitPts()`), so drawn orbits always pass through their bodies. `p.rAUtrue` is kept separate so every readout displays the uncompressed AU value.

| Body | a (AU) | Display r(a) (px) | True q / Q (AU) | Display q / Q (px) | True Q/q | Display Q/q |
|------|--------|-------------------|-----------------|--------------------|----------|-------------|
| Mercury | 0.387 | 149.8 | 0.307 / 0.467 | 139.2 / 159.1 | 1.52 | 1.14 |
| Earth | 1.000 | 203.0 | 0.983 / 1.017 | 201.9 / 204.1 | 1.03 | 1.01 |
| Jupiter | 5.203 | 344.1 | 4.950 / 5.455 | 338.7 / 349.4 | 1.10 | 1.03 |
| Pluto | 39.482 | 658.2 | 29.66 / 49.31 | 600.6 / 706.7 | 1.66 | 1.18 |
| Halley | 17.834 | 510.4 | 0.586 / 35.08 | 171.1 / 633.8 | 59.9 | 3.70 |
| Hale-Bopp | 186.0 | 1080.8 | 0.914 / 371.1 | 197.2 / 1348.2 | 406.0 | 6.84 |

Compressing by `AU^0.32` fits Mercury through Neptune into a ~4× visual radius span instead of ~78×, at the cost of visually squashing orbital eccentricity (most noticeably for comets). Reference radii: `rpx(1) = 203`, `rpx(10) = 424`, `rpx(41) = 666` (fit-system reach), `rpx(52) = 719` (outer Kuiper belt).

## 5. Orbital plane to scene coordinates

`place(b, u, rAU)` applies the standard argument-of-latitude rotation $R_z(\Omega) R_x(i) R_z(\omega)$ with $u = \nu + \omega$:

```js
x = rr * (cosΩ * cos u - sinΩ * sin u * cos i)
y = rr * (sinΩ * cos u + cosΩ * sin u * cos i)
z = rr * sin u * sin i
```

- **Retrograde orbits:** Halley (`i = 162.26°`) reverses naturally through `cos i < 0`. Triton uses a negative orbital period (`P = -5.877`).
- **Ecliptic grid rings:** sampled as circles in the `z = 0` plane and projected through `projInto()`.

## 6. Dual-camera projection contract

Bodies are positioned with CSS 3D transforms, while orbit paths, the AU grid, and debris belts are drawn on a Canvas 2D overlay. Both paths must match exactly.

**CSS (`applyCamera()`):**

```text
#plane:    translate3d(panX, panY, 0) scale3d(zoom, zoom, zoom) rotateX(pitch) rotateZ(yaw)
#viewport: perspective: perspE px
```

**JS (`projInto()`):**

```js
x1 = x * cy - y * sy;      y1 = x * sy + y * cy;   // rotateZ(yaw)
y2 = y1 * cp - z * sp;     z2 = y1 * sp + z * cp;  // rotateX(pitch)
den = perspE - zoom * z2;  ok = den >= 1;          // camera-plane test
k   = perspE / max(1, den);                        // perspective divide
rawX = zoom * x1;  rawY = zoom * y2;  depth = zoom * z2;
x = rawX * k;      y = rawY * k;                   // pre-pan projected offset
sx = (rawX + panX) * k;  sy = (rawY + panY) * k;   // screen offset from center
```

Two invariants to preserve:

- **Camera lock uses `rawX` / `rawY`, not `sx` / `sy`.** `updateCameraLock(dt)` eases pan toward `-raw` using `1 - exp(-10 * dt)` (snapping immediately when reduced motion is enabled); feeding `sx` back into pan would diverge.
- **Behind-camera clipping:** `ok` is false when `den < 1`, and canvas draw loops break segments on `!SP.ok` while `max(1, den)` keeps `k` finite.
- **Local body scaling:** `.body-scale` applies `scale3d(CAM.bbScale, CAM.bbScale, CAM.bbScale)` around sprites, rings, and moons so all three stay proportionally locked at every zoom. `.bb` only counter-rotates to face the camera.
- **Ring split seam:** `.ring-back` and `.ring-front` rotate inside each planet's tilted `.ring-plane` by `atan2(-sin(yaw) * sin(pitch), cos(tilt) * cos(yaw) * sin(pitch) + sin(tilt) * cos(pitch))` so the front/back occlusion seam tracks the camera silhouette.
- **Orbit sampling:** `orbitPts()` samples uniformly in eccentric anomaly `E` (180–720 segments) to keep steep comet ellipses smooth.

### Zoom-scaled perspective

```js
CAM.perspE = PERSP * max(1, state.zoom / max(0.05, CAM.fitRef))   // PERSP = 1500
CAM.fitRef = min((CAM.vh * 0.47) / (rpx(41) * max(0.3, cos pitch)),
                 (CAM.vw * 0.47) / rpx(41))
```

Scaling perspective distance with zoom keeps vanishing distortion constant and prevents the near half of the ecliptic from crossing the camera plane at high zoom.

## 7. Inclination exaggeration

The orbit-tilt slider (1×–8×) scales `sin i` rather than `i` directly:

```js
ex    = asin(clamp(sin(b.iR) * state.tiltX, -1, 1))
b.iEx = b.iR > Math.PI / 2 ? Math.PI - ex : ex   // preserve retrograde (>90 deg)
```

The same saturating law is applied to belt rocks in `drawBelt()`. Clamping to `[-1, 1]` prevents `asin` from returning `NaN` for steep orbits (Pluto and Halley saturate to 90° above ~3.3×–3.4×). Orbit ring geometry is cached per body and invalidated when `state.tiltX` changes.

## 8. Displayed quantities

| Readout | Formula |
|---------|---------|
| Orbital speed | vis-viva: $v = 29.78 \sqrt{2/r - 1/a}$ km/s |
| Distance from Sun | `rAUtrue` AU and `rAUtrue * 149.5978707` Mkm |
| Distance from Earth | 3D Euclidean AU distance from uncompressed `(xAU, yAU, zAU)` |
| Light time | `distance_AU * 499.004784` s (`lt-s`, `lt-min`, or `lt-hr`) |
| Ecliptic latitude | `asin(zAU / rAUtrue)` in degrees |
| True anomaly | `normDeg((p.u - ω) / DEG)` |
| Orbit progress | `M / 2π` (mean anomaly fraction) |
| Next perihelion | `(1 - M / 2π) * P` |
| Simulation date | `J2000_MS + state.days * 86400000` (UTC ISO) |
| Time rate slider | `dps = 0.002 * (20000 / 0.002)^(v / 100)` days/s |

## 9. Approximations

| Approximation | Effect |
|---------------|--------|
| Two-body Keplerian motion only | No perturbations, precession, or JPL ephemeris terms. Accurate for years, not centuries. |
| Fixed J2000.0 osculating elements | Slow drift in orbital elements is unmodeled. |
| Circular parent-centered moon orbits | Periods are real; display radii are illustrative. |
| Radial-gradient 3D phase shading | Uses the 3D camera-space planet-to-Sun vector for highlight direction and phase falloff rather than per-pixel sphere lighting. |
| Repeating gradient surface spin | Texture offsets horizontally across the sprite instead of sphere-mapping. |
| Procedural debris belts | Seeded asteroid and Kuiper belt rocks provide visual context. |
| Procedural celestial sphere | 540 seeded 3D stars and a tilted galactic band rotate with the camera rather than plotting a real star catalog. |
