# Liberty on Liberty — Generative Visual Computing Suite

A modern generative geometry, procedural art, and visual computing suite hosted on **Open Liberty** and **Jakarta EE 10**.

Featuring the **Liberty on Liberty** portal landing page and 6 full-featured interactive visual computing studios:
1. **Voronoi & Cellular Dynamics**
2. **Reaction-Diffusion (Gray-Scott Systems)**
3. **Hyperbolic Poincaré Disk ({p,q} Schläfli Tessellations)**
4. **Vector Flow Fields & Particle Swarms (Simplex Curl Noise)**
5. **3D Fractal Raymarching & Signed Distance Fields (Mandelbulb, Quaternion Julia, Menger Sponge)**
6. **Eulerian Fluid Dynamics & Navier-Stokes (Vorticity Confinement & Dye Advection)**

---

## 🏛️ Portal: "Liberty on Liberty"

The landing page portal provides a minimalist, light white IBM Carbon-inspired UI with live animated mini-canvas previews for all 6 active generator studios:

1. **Voronoi & Cellular Dynamics** *(Active & Ready to Launch)*:
   - **Line 1:** *Interactive generative Voronoi tessellations & cellular noise patterns.*
   - **Line 2:** *Full parametric control with custom color palettes, distance metrics, and Lloyd relaxation.*
   - **Live Mini Canvas:** Interactive preview running procedural Voronoi animation directly within the card.
   - **Direct Studio Launch:** [`voronoi.html`](voronoi.html).

2. **Reaction-Diffusion (Gray-Scott Systems)** *(Active & Ready to Launch)*:
   - **Line 1:** *Turing morphogenesis & chemical labyrinth simulation.*
   - **Line 2:** *Non-linear partial differential equations generating organic spots, stripes, and coral textures.*
   - **Live Mini Canvas:** Real-time Gray-Scott PDE integration mini preview running directly within the card.
   - **Direct Studio Launch:** [`reaction-diffusion.html`](reaction-diffusion.html).

3. **Hyperbolic Poincaré Disk** *(Active & Ready to Launch)*:
   - **Line 1:** *Conformal non-Euclidean {p,q} Schläfli tessellations.*
   - **Line 2:** *Escher-style hyperbolic tiling with Möbius transformations and interactive geodesic deformation.*
   - **Live Mini Canvas:** Rotating non-Euclidean hyperbolic tessellation mini preview running directly within the card.
   - **Direct Studio Launch:** [`poincare-disk.html`](poincare-disk.html).

4. **Vector Flow Fields & Swarms** *(Active & Ready to Launch)*:
   - **Line 1:** *Perlin curl noise trajectories & particle physics.*
   - **Line 2:** *Autonomous steering behaviors, fluid vortex streamlines, and multi-attractor orbital fields.*
   - **Live Mini Canvas:** Real-time particle streamlines flowing with curl noise drift.
   - **Direct Studio Launch:** [`flow-field.html`](flow-field.html).

5. **Fractal Raymarching & SDF** *(Active & Ready to Launch)*:
   - **Line 1:** *Volumetric 3D Mandelbulb & Quaternion Julia sets.*
   - **Line 2:** *Sphere-tracing raymarching with subsurface scattering, soft ambient occlusion, and lighting.*
   - **Live Mini Canvas:** Rotating 3D fractal raymarching shader preview.
   - **Direct Studio Launch:** [`fractal-raymarcher.html`](fractal-raymarcher.html).

6. **Fluid Dynamics & Navier-Stokes** *(Active & Ready to Launch)*:
   - **Line 1:** *Incompressible Eulerian fluid velocity & dye simulation.*
   - **Line 2:** *Real-time pressure Poisson solver with vorticity confinement and smoke/liquid advection.*
   - **Live Mini Canvas:** Swirling Kármán vortex street dye advection preview.
   - **Direct Studio Launch:** [`fluid-dynamics.html`](fluid-dynamics.html).

---

## ⚡ Architecture & Technology Stack

- **Runtime**: Open Liberty 24.0.0.12 with IBM Semeru Java 17
- **Standards**: Jakarta EE 10 Web Profile (`restfulWS-3.1`, `jsonb-3.0`, `servlet-6.0`, `mpHealth-4.0`)
- **Rendering**: WebGL 2.0 GLSL 3.0 ES Shaders + GPU-Accelerated HTML5 Canvas 2D
- **REST Endpoints**:
  - `GET /api/info`: Server telemetry and runtime metrics
  - `GET /api/presets`: Voronoi presets
  - `GET /api/reaction-diffusion/presets`: Gray-Scott morphogenetic presets
  - `GET /api/poincare/presets`: Non-Euclidean hyperbolic presets
  - `GET /api/flow-field/presets`: Curl noise and orbital swarm presets
  - `GET /api/raymarch/presets`: 3D Mandelbulb and Julia raymarch presets
  - `GET /api/fluid/presets`: Incompressible fluid dynamics presets
  - `POST /api/relax`: Lloyd relaxation computational solver
  - `GET /health`: MicroProfile Health Check

---

## 🚀 Running the Application

```bash
cd voronoi-liberty-app
export JAVA_HOME=/Users/sebasporro/.sdkman/candidates/java/17.0.15-sem
./scripts/run.sh
```

Access the suite at **[http://localhost:9080/](http://localhost:9080/)**.
