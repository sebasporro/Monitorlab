# Liberty on Liberty — Generative Visual Computing Suite

An interactive generative visual computing suite and procedural geometry application hosted on **Open Liberty** and **Jakarta EE 10**.

Featuring a super-modern Carbon dark-themed portal landing page titled **"Liberty on Liberty"** with interactive effect selector tiles, and 3 full-featured visual computing studios:
1. **Voronoi & Cellular Dynamics**
2. **Reaction-Diffusion (Gray-Scott Morphogenesis)**
3. **Hyperbolic Poincaré Disk ({p,q} Schläfli Tessellations)**

---

## 🏛️ Portal: "Liberty on Liberty"

- **Interactive Generative Effects Catalog**:
  - 🟢 **Voronoi & Cellular Dynamics** *(Active & Ready to Launch)*:
    - *Line 1:* Interactive generative Voronoi tessellations & cellular noise patterns.
    - *Line 2:* Full parametric control with custom color palettes, distance metrics, and Lloyd relaxation.
    - Live procedural Voronoi mini-canvas preview.
    - Direct launch to [`voronoi.html`](voronoi-liberty-app/src/main/webapp/voronoi.html:1).
  - 🟢 **Reaction-Diffusion (Gray-Scott Systems)** *(Active & Ready to Launch)*:
    - *Line 1:* Turing morphogenesis & chemical labyrinth simulation.
    - *Line 2:* Non-linear partial differential equations generating organic spots, stripes, and coral textures.
    - Live Gray-Scott PDE integration mini-canvas preview.
    - Direct launch to [`reaction-diffusion.html`](voronoi-liberty-app/src/main/webapp/reaction-diffusion.html:1).
  - 🟢 **Hyperbolic Poincaré Disk** *(Active & Ready to Launch)*:
    - *Line 1:* Conformal non-Euclidean {p,q} Schläfli tessellations.
    - *Line 2:* Escher-style hyperbolic tiling with Möbius transformations and interactive geodesic deformation.
    - Live rotating non-Euclidean hyperbolic tessellation mini-canvas preview.
    - Direct launch to [`poincare-disk.html`](voronoi-liberty-app/src/main/webapp/poincare-disk.html:1).
  - ⏳ **Vector Flow Fields & Particle Swarms** *(In Development)*
  - ⏳ **Fractal Raymarching & Signed Distance Fields** *(In Development)*
  - ⏳ **Eulerian Fluid Dynamics & Navier-Stokes** *(In Development)*
- **Open Liberty Architecture & Live Telemetry**:
  - Real-time JVM memory stats, CPU cores, active endpoints, and MicroProfile Health checks (`/health`).

---

## 🌐 Hyperbolic Poincaré Disk Highlights

- **Schläfli $\{p, q\}$ Non-Euclidean Tessellations**: Exact circular arc geodesics orthogonal to boundary circle $\partial \mathbb{D}$ where $\frac{1}{p} + \frac{1}{q} < \frac{1}{2}$.
- **Interactive Möbius Panning**: Smooth drag-and-pan through hyperbolic space via automorphisms $M(z) = e^{i\theta} \frac{z - a}{1 - \bar{a}z}$.
- **9 Curated Presets**: Escher Circle Limit IV ({6, 4}), Klein Quartic ({3, 7}), Heptagonal Grid ({7, 3}), Escher Circle Limit III ({8, 3}), Pentagonal Crystal ({5, 4}), Self-Dual Pentagons ({5, 5}), Pure White Architecture ({7, 3}), Hyperbolic Square Lattice ({4, 5}), Dense Heptagons ({7, 4}).
- **Vector SVG & PNG Export**: Exports crisp vector graphics with true circular arc paths.

---

## 🧪 Reaction-Diffusion (Gray-Scott) Highlights

- **Gray-Scott PDE Model**: 9-point Laplacian finite difference convolution with multi-step sub-stepping.
- **3D Organic Emboss & Normal Mapping**: Surface normals derived from spatial gradients $\left(\frac{\partial V}{\partial x}, \frac{\partial V}{\partial y}\right)$.
- **Interactive Chemical Dropper / Brush**: Injects Chemical $V$ (activator) or $U$ (inhibitor) with custom tip shapes.
- **9 Curated Presets**: Coral Labyrinth, Mitosis & Dividing Cells, Turing Spots & Stripes, Belousov Spirals, Bacterial Micro-Colonies, Undulating Worms, Pure White & Black Ink, U-Skate Gliders, Target Waves.

---

## 🎨 Voronoi Effect Studio Highlights

- **Pure White Minimalist Mode**: `⬜ Pure White Fill` button sets all cells to pure white with customizable line colors and weights.
- **13 Built-in Color Palettes**: IBM Carbon, Cyberpunk Neon, Sunset Magma, Aurora Borealis, Deep Space, Emerald Forest, Solar Flare, Pastel Dreams, Vaporwave, etc.
- **5 Distance Metrics**: Euclidean ($L_2$), Manhattan ($L_1$), Chebyshev ($L_\infty$), Minkowski ($L_p$), Canberra.
- **4 Render Modes**: Flat Vector Polygons, 3D Radial Bevel & Crystal Shading, Worley Noise ($F_2 - F_1$), Distance Iso-Contours.
- **Physics & Motion**: Particle Bouncing, Orbital Harmonic Vortex, Flow Fields, Brownian Thermal Drift.

---

## 🚀 How to Run & Server Control

### 1. Interactive Demo Walkthrough Landing Page

A dedicated IBM Carbon-themed walkthrough landing page is available in [`landing-page/index.html`](landing-page/index.html:1) to run, monitor, and stop the entire Liberty demo suite from a single browser page.

- **Setup (one-time)**: Run [`./landing-page/install-launcher.sh`](landing-page/install-launcher.sh:1) to build and register the `libertydemo://` native URL protocol with macOS LaunchServices.
- **Open**: Open [`landing-page/index.html`](landing-page/index.html:1) in your browser.
- **Walkthrough Steps**:
  1. **Start Monitor**: Launches the Quarkus monitoring app on `http://localhost:8080/`.
  2. **Navigate monitor**: Opens the real-time Carbon health dashboard.
  3. **Start Liberty servers**: Starts both Liberty instances (`monitor-demo` on :9081 and `monitor-demo-2` on :9082).
  4. **Review status in monitor**: Focuses the dashboard to verify server health indicators.
  5. **Generate load**: Opens the interactive Database Load Generator on `http://localhost:9081/dbload/`.
  6. **Monitor servers**: Re-focuses the monitor tab to watch telemetry and load signals react live.
  7. **Finish**: Cleanly shuts down the Quarkus monitor and both Liberty instances.

---

### 2. Liberty Monitor & Monitored Demo Servers

The [`demo-001-liberty-monitor/`](demo-001-liberty-monitor/README.md) suite hosts the Carbon Design System real-time health dashboard and runs up to two local WebSphere / Open Liberty servers (`monitor-demo` and `monitor-demo-2`).

#### Start Commands

| Target / Action | Command | Ports / URLs |
|---|---|---|
| **Start both Liberty servers** (`monitor-demo` & `monitor-demo-2`) | `cd demo-001-liberty-monitor && ./scripts/start-liberty.sh start all` | Server 1: `http://localhost:9081/`<br>Server 2: `http://localhost:9082/` |
| **Start Server 1 only** (`monitor-demo`) | `cd demo-001-liberty-monitor && ./scripts/start-liberty.sh start 1` | `http://localhost:9081/` (HTTP)<br>`https://localhost:9444/` (HTTPS / JMX) |
| **Start Server 2 only** (`monitor-demo-2`) | `cd demo-001-liberty-monitor && ./scripts/start-liberty.sh start 2` | `http://localhost:9082/` (HTTP)<br>`https://localhost:9445/` (HTTPS / JMX) |
| **Start Monitor Dashboard** (Quarkus Web UI) | `cd demo-001-liberty-monitor && ./scripts/run-demo.sh` | `http://localhost:8080/` |
| **Check server status** | `cd demo-001-liberty-monitor && ./scripts/start-liberty.sh status [1\|2\|all]` | Displays status of server 1, 2, or both |

#### Stop Commands

| Action | Command | Description |
|---|---|---|
| 🛑 **Stop ALL servers & monitor** | `cd demo-001-liberty-monitor && ./scripts/stop-demo.sh` | **Stops the Quarkus monitor backend and both Liberty servers cleanly in one command.** |
| Stop Server 1 only | `cd demo-001-liberty-monitor && ./scripts/start-liberty.sh stop 1` | Stops only `monitor-demo` |
| Stop Server 2 only | `cd demo-001-liberty-monitor && ./scripts/start-liberty.sh stop 2` | Stops only `monitor-demo-2` |
| Stop both Liberty servers | `cd demo-001-liberty-monitor && ./scripts/start-liberty.sh stop all` | Stops both Liberty instances |

---

### 3. Deployed Apps — Server 1 (`monitor-demo`, port 9081 / 9444)

Both servers run the same set of applications. All URLs below work on **Server 1**; substitute `9082` / `9445` for Server 2.

| App | Context Root | URL |
|---|---|---|
| **Voronoi & Visual Computing Portal** | `/` | [`http://localhost:9081/`](http://localhost:9081/) |
| Voronoi Studio | `/voronoi.html` | [`http://localhost:9081/voronoi.html`](http://localhost:9081/voronoi.html) |
| Reaction-Diffusion Studio | `/reaction-diffusion.html` | [`http://localhost:9081/reaction-diffusion.html`](http://localhost:9081/reaction-diffusion.html) |
| Poincaré Disk Studio | `/poincare-disk.html` | [`http://localhost:9081/poincare-disk.html`](http://localhost:9081/poincare-disk.html) |
| Voronoi API — Telemetry | `/api/info` | [`http://localhost:9081/api/info`](http://localhost:9081/api/info) |
| Voronoi API — Presets | `/api/presets` | [`http://localhost:9081/api/presets`](http://localhost:9081/api/presets) |
| **DB Load Generator** | `/dbload/` | [`http://localhost:9081/dbload/`](http://localhost:9081/dbload/) |
| **CPU/Heap Load Generator** | `/load/` | [`http://localhost:9081/load/`](http://localhost:9081/load/) |
| **Sample App** | `/sample/` | [`http://localhost:9081/sample/`](http://localhost:9081/sample/) |
| MicroProfile Health | `/health` | [`http://localhost:9081/health`](http://localhost:9081/health) |

### 4. Standalone Voronoi Visual Computing App

You can also run the Voronoi suite as a standalone Open Liberty server on port **9080** (independent of the monitor demo):

```bash
cd voronoi-liberty-app
./scripts/run.sh
```

*(Or via Maven plugin: `cd voronoi-liberty-app && mvn liberty:run`)*

| Endpoint | URL |
|---|---|
| Portal | [`http://localhost:9080/`](http://localhost:9080/) |
| Voronoi Studio | [`http://localhost:9080/voronoi.html`](http://localhost:9080/voronoi.html) |
| Reaction-Diffusion Studio | [`http://localhost:9080/reaction-diffusion.html`](http://localhost:9080/reaction-diffusion.html) |
| Poincaré Disk Studio | [`http://localhost:9080/poincare-disk.html`](http://localhost:9080/poincare-disk.html) |
| Telemetry | [`http://localhost:9080/api/info`](http://localhost:9080/api/info) |
| Presets | [`http://localhost:9080/api/presets`](http://localhost:9080/api/presets) |
| Health | [`http://localhost:9080/health`](http://localhost:9080/health) |

---

## 🎵 MusicBrainz Network Explorer (`music-network-liberty-app`)
Interactive musical network diagram powered by **MusicBrainz**, **Cytoscape.js**, and **Open Liberty**:
- Location: [`music-network-liberty-app/`](music-network-liberty-app/README.md)
- Run: `cd music-network-liberty-app && ./scripts/run.sh`

---

## 🗄️ Database Load Generator (`db-load-liberty-app` / `db-load-generator`)
Interactive concurrent database read/write load generator deployed on **both Liberty servers** at context root `/dbload/`:
- Location: [`db-load-liberty-app/`](db-load-liberty-app/README.md) and [`demo-001-liberty-monitor/db-load-generator/`](demo-001-liberty-monitor/db-load-generator/pom.xml)
- Deployed on Server 1: [`http://localhost:9081/dbload/`](http://localhost:9081/dbload/)
- Deployed on Server 2: [`http://localhost:9082/dbload/`](http://localhost:9082/dbload/)
- Run via Monitor Scripts: `cd demo-001-liberty-monitor && ./scripts/start-liberty.sh start all`
- Run Standalone: `cd db-load-liberty-app && ./scripts/run.sh`
- Features: User-configurable concurrent connections (1-100), read/write mix ratio, transaction batch sizes, delay pacing, embedded local H2 SQL database, real-time throughput & latency telemetry, live sparkline charts, and streaming query activity logs.
