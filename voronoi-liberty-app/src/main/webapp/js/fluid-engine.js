/**
 * Liberty on Liberty - Eulerian Fluid Dynamics & Navier-Stokes Solver
 * Real-time 2D incompressible Navier-Stokes with vorticity confinement, dye advection, and obstacles.
 */
class FluidEngine {
    constructor(width = 128, height = 128) {
        this.w = width;
        this.h = height;
        this.size = (width + 2) * (height + 2);

        this.dt = 0.1;
        this.viscosity = 0.0001;
        this.vorticityStrength = 25.0;
        this.dyeDissipation = 0.992;
        this.velocityDissipation = 0.995;
        this.pressureIterations = 25;

        // Velocity fields
        this.u = new Float32Array(this.size);
        this.v = new Float32Array(this.size);
        this.u0 = new Float32Array(this.size);
        this.v0 = new Float32Array(this.size);

        // Multi-channel RGB dye fields
        this.r = new Float32Array(this.size);
        this.g = new Float32Array(this.size);
        this.b = new Float32Array(this.size);
        this.r0 = new Float32Array(this.size);
        this.g0 = new Float32Array(this.size);
        this.b0 = new Float32Array(this.size);

        // Vorticity & pressure fields
        this.curl = new Float32Array(this.size);
        this.pressure = new Float32Array(this.size);
        this.div = new Float32Array(this.size);

        // Solid obstacle mask (1 = solid obstacle, 0 = fluid)
        this.obstacles = new Uint8Array(this.size);

        // Image buffer for fast pixel rendering
        this.imageData = null;
    }

    IX(x, y) {
        return x + (this.w + 2) * y;
    }

    reset() {
        this.u.fill(0);
        this.v.fill(0);
        this.u0.fill(0);
        this.v0.fill(0);
        this.r.fill(0);
        this.g.fill(0);
        this.b.fill(0);
        this.r0.fill(0);
        this.g0.fill(0);
        this.b0.fill(0);
        this.pressure.fill(0);
        this.div.fill(0);
    }

    clearObstacles() {
        this.obstacles.fill(0);
    }

    setObstacleShape(shape) {
        this.clearObstacles();
        const cx = Math.floor(this.w / 3);
        const cy = Math.floor(this.h / 2);

        if (shape === 'cylinder') {
            const rad = Math.floor(this.w * 0.08);
            for (let y = 1; y <= this.h; y++) {
                for (let x = 1; x <= this.w; x++) {
                    const dx = x - cx;
                    const dy = y - cy;
                    if (dx * dx + dy * dy <= rad * rad) {
                        this.obstacles[this.IX(x, y)] = 1;
                    }
                }
            }
        } else if (shape === 'pillars') {
            const rad = Math.floor(this.w * 0.06);
            const cy1 = Math.floor(this.h * 0.35);
            const cy2 = Math.floor(this.h * 0.65);
            for (let y = 1; y <= this.h; y++) {
                for (let x = 1; x <= this.w; x++) {
                    const dx = x - cx;
                    const dy1 = y - cy1;
                    const dy2 = y - cy2;
                    if (dx * dx + dy1 * dy1 <= rad * rad || dx * dx + dy2 * dy2 <= rad * rad) {
                        this.obstacles[this.IX(x, y)] = 1;
                    }
                }
            }
        } else if (shape === 'airfoil') {
            for (let y = 1; y <= this.h; y++) {
                for (let x = 1; x <= this.w; x++) {
                    const dx = (x - cx) / (this.w * 0.2);
                    const dy = (y - cy) / (this.h * 0.12);
                    if (dx >= -0.5 && dx <= 1.5) {
                        const chord = 1.0 - (dx + 0.5) / 2.0;
                        const thick = 0.6 * Math.sqrt(Math.max(0, dx + 0.5)) * chord;
                        if (Math.abs(dy) <= thick) {
                            this.obstacles[this.IX(x, y)] = 1;
                        }
                    }
                }
            }
        }
    }

    addObstacleCircle(gridX, gridY, radius = 4) {
        const rad2 = radius * radius;
        for (let y = Math.max(1, gridY - radius); y <= Math.min(this.h, gridY + radius); y++) {
            for (let x = Math.max(1, gridX - radius); x <= Math.min(this.w, gridX + radius); x++) {
                const dx = x - gridX;
                const dy = y - gridY;
                if (dx * dx + dy * dy <= rad2) {
                    this.obstacles[this.IX(x, y)] = 1;
                    this.u[this.IX(x, y)] = 0;
                    this.v[this.IX(x, y)] = 0;
                }
            }
        }
    }

    addDye(gridX, gridY, rVal, gVal, bVal, radius = 3) {
        const rad2 = radius * radius;
        for (let y = Math.max(1, gridY - radius); y <= Math.min(this.h, gridY + radius); y++) {
            for (let x = Math.max(1, gridX - radius); x <= Math.min(this.w, gridX + radius); x++) {
                const idx = this.IX(x, y);
                if (this.obstacles[idx] === 1) continue;
                const dx = x - gridX;
                const dy = y - gridY;
                const dist2 = dx * dx + dy * dy;
                if (dist2 <= rad2) {
                    const factor = Math.exp(-dist2 / (radius * 1.5));
                    this.r[idx] += rVal * factor;
                    this.g[idx] += gVal * factor;
                    this.b[idx] += bVal * factor;
                }
            }
        }
    }

    addVelocity(gridX, gridY, du, dv, radius = 3) {
        const rad2 = radius * radius;
        for (let y = Math.max(1, gridY - radius); y <= Math.min(this.h, gridY + radius); y++) {
            for (let x = Math.max(1, gridX - radius); x <= Math.min(this.w, gridX + radius); x++) {
                const idx = this.IX(x, y);
                if (this.obstacles[idx] === 1) continue;
                const dx = x - gridX;
                const dy = y - gridY;
                const dist2 = dx * dx + dy * dy;
                if (dist2 <= rad2) {
                    const factor = Math.exp(-dist2 / (radius * 1.5));
                    this.u[idx] += du * factor;
                    this.v[idx] += dv * factor;
                }
            }
        }
    }

    // Set boundary conditions
    setBnd(b, xArr) {
        const w = this.w;
        const h = this.h;

        for (let i = 1; i <= w; i++) {
            xArr[this.IX(i, 0)] = b === 2 ? -xArr[this.IX(i, 1)] : xArr[this.IX(i, 1)];
            xArr[this.IX(i, h + 1)] = b === 2 ? -xArr[this.IX(i, h)] : xArr[this.IX(i, h)];
        }
        for (let j = 1; j <= h; j++) {
            xArr[this.IX(0, j)] = b === 1 ? -xArr[this.IX(1, j)] : xArr[this.IX(1, j)];
            xArr[this.IX(w + 1, j)] = b === 1 ? -xArr[this.IX(w, j)] : xArr[this.IX(w, j)];
        }

        xArr[this.IX(0, 0)] = 0.5 * (xArr[this.IX(1, 0)] + xArr[this.IX(0, 1)]);
        xArr[this.IX(0, h + 1)] = 0.5 * (xArr[this.IX(1, h + 1)] + xArr[this.IX(0, h)]);
        xArr[this.IX(w + 1, 0)] = 0.5 * (xArr[this.IX(w, 0)] + xArr[this.IX(w + 1, 1)]);
        xArr[this.IX(w + 1, h + 1)] = 0.5 * (xArr[this.IX(w, h + 1)] + xArr[this.IX(w + 1, h)]);

        // Obstacle boundaries
        for (let j = 1; j <= h; j++) {
            for (let i = 1; i <= w; i++) {
                const idx = this.IX(i, j);
                if (this.obstacles[idx] === 1) {
                    if (b === 1) xArr[idx] = 0;
                    else if (b === 2) xArr[idx] = 0;
                    else xArr[idx] = 0;
                }
            }
        }
    }

    // Linear solve for diffusion and Poisson pressure
    linSolve(b, xArr, x0Arr, a, c, iterations) {
        const cRecip = 1.0 / c;
        const w = this.w;
        const h = this.h;

        for (let k = 0; k < iterations; k++) {
            for (let j = 1; j <= h; j++) {
                for (let i = 1; i <= w; i++) {
                    const idx = this.IX(i, j);
                    if (this.obstacles[idx] === 1) continue;
                    xArr[idx] = (x0Arr[idx] + a * (
                        xArr[this.IX(i + 1, j)] +
                        xArr[this.IX(i - 1, j)] +
                        xArr[this.IX(i, j + 1)] +
                        xArr[this.IX(i, j - 1)]
                    )) * cRecip;
                }
            }
            this.setBnd(b, xArr);
        }
    }

    // Semi-Lagrangian Advection with bilinear interpolation
    advect(b, dArr, d0Arr, uArr, vArr, dt, dissipation = 1.0) {
        const dt0 = dt * this.w;
        const w = this.w;
        const h = this.h;

        for (let j = 1; j <= h; j++) {
            for (let i = 1; i <= w; i++) {
                const idx = this.IX(i, j);
                if (this.obstacles[idx] === 1) {
                    dArr[idx] = 0;
                    continue;
                }

                let x = i - dt0 * uArr[idx];
                let y = j - dt0 * vArr[idx];

                if (x < 0.5) x = 0.5;
                if (x > w + 0.5) x = w + 0.5;
                let i0 = Math.floor(x);
                let i1 = i0 + 1;

                if (y < 0.5) y = 0.5;
                if (y > h + 0.5) y = h + 0.5;
                let j0 = Math.floor(y);
                let j1 = j0 + 1;

                let s1 = x - i0;
                let s0 = 1.0 - s1;
                let t1 = y - j0;
                let t0 = 1.0 - t1;

                dArr[idx] = dissipation * (
                    s0 * (t0 * d0Arr[this.IX(i0, j0)] + t1 * d0Arr[this.IX(i0, j1)]) +
                    s1 * (t0 * d0Arr[this.IX(i1, j0)] + t1 * d0Arr[this.IX(i1, j1)])
                );
            }
        }
        this.setBnd(b, dArr);
    }

    // Incompressibility Projection (Poisson pressure solve)
    project(uArr, vArr, pArr, divArr) {
        const w = this.w;
        const h = this.h;

        for (let j = 1; j <= h; j++) {
            for (let i = 1; i <= w; i++) {
                const idx = this.IX(i, j);
                divArr[idx] = -0.5 * (
                    uArr[this.IX(i + 1, j)] - uArr[this.IX(i - 1, j)] +
                    vArr[this.IX(i, j + 1)] - vArr[this.IX(i, j - 1)]
                ) / w;
                pArr[idx] = 0;
            }
        }
        this.setBnd(0, divArr);
        this.setBnd(0, pArr);

        this.linSolve(0, pArr, divArr, 1, 4, this.pressureIterations);

        for (let j = 1; j <= h; j++) {
            for (let i = 1; i <= w; i++) {
                const idx = this.IX(i, j);
                if (this.obstacles[idx] === 1) {
                    uArr[idx] = 0;
                    vArr[idx] = 0;
                    continue;
                }
                uArr[idx] -= 0.5 * (pArr[this.IX(i + 1, j)] - pArr[this.IX(i - 1, j)]) * w;
                vArr[idx] -= 0.5 * (pArr[this.IX(i, j + 1)] - pArr[this.IX(i, j - 1)]) * h;
            }
        }
        this.setBnd(1, uArr);
        this.setBnd(2, vArr);
    }

    // Fedkiw-Stam Vorticity Confinement
    vorticityConfinement() {
        const w = this.w;
        const h = this.h;
        const curl = this.curl;

        // 1. Compute curl: ω = ∂v/∂x - ∂u/∂y
        for (let j = 1; j <= h; j++) {
            for (let i = 1; i <= w; i++) {
                curl[this.IX(i, j)] = 0.5 * (
                    (this.v[this.IX(i + 1, j)] - this.v[this.IX(i - 1, j)]) -
                    (this.u[this.IX(i, j + 1)] - this.u[this.IX(i, j - 1)])
                );
            }
        }

        // 2. Compute gradient of |ω| and apply confinement force
        const scale = this.vorticityStrength * this.dt;
        for (let j = 2; j < h; j++) {
            for (let i = 2; i < w; i++) {
                const idx = this.IX(i, j);
                if (this.obstacles[idx] === 1) continue;

                const dx = 0.5 * (Math.abs(curl[this.IX(i + 1, j)]) - Math.abs(curl[this.IX(i - 1, j)]));
                const dy = 0.5 * (Math.abs(curl[this.IX(i, j + 1)]) - Math.abs(curl[this.IX(i, j - 1)]));

                const len = Math.hypot(dx, dy) + 1e-6;
                const nx = dx / len;
                const ny = dy / len;

                const c = curl[idx];
                this.u[idx] += ny * c * scale;
                this.v[idx] -= nx * c * scale;
            }
        }
    }

    // Full Simulation Step
    step() {
        const dt = this.dt;
        const visc = this.viscosity;

        // 1. Vorticity confinement
        if (this.vorticityStrength > 0) {
            this.vorticityConfinement();
        }

        // 2. Diffuse Velocity
        if (visc > 0) {
            const a = dt * visc * this.w * this.h;
            this.linSolve(1, this.u0, this.u, a, 1 + 4 * a, 10);
            this.linSolve(2, this.v0, this.v, a, 1 + 4 * a, 10);
        } else {
            this.u0.set(this.u);
            this.v0.set(this.v);
        }

        // 3. Project Velocity (enforce zero divergence)
        this.project(this.u0, this.v0, this.pressure, this.div);

        // 4. Advect Velocity
        this.advect(1, this.u, this.u0, this.u0, this.v0, dt, this.velocityDissipation);
        this.advect(2, this.v, this.v0, this.u0, this.v0, dt, this.velocityDissipation);

        // 5. Final projection
        this.project(this.u, this.v, this.pressure, this.div);

        // 6. Advect RGB Dye Scalars
        this.r0.set(this.r);
        this.g0.set(this.g);
        this.b0.set(this.b);

        this.advect(0, this.r, this.r0, this.u, this.v, dt, this.dyeDissipation);
        this.advect(0, this.g, this.g0, this.u, this.v, dt, this.dyeDissipation);
        this.advect(0, this.b, this.b0, this.u, this.v, dt, this.dyeDissipation);
    }

    // Render onto 2D Canvas Context
    render(ctx, options = {}) {
        const mode = options.mode || 'dye';
        const palette = options.palette || 'cyberpunk';
        const canvas = ctx.canvas;
        const width = canvas.width;
        const height = canvas.height;

        if (!this.imageData || this.imageData.width !== this.w || this.imageData.height !== this.h) {
            this.imageData = ctx.createImageData(this.w, this.h);
        }

        const data = this.imageData.data;
        const w = this.w;
        const h = this.h;

        for (let j = 1; j <= h; j++) {
            for (let i = 1; i <= w; i++) {
                const idx = this.IX(i, j);
                const pIdx = ((j - 1) * w + (i - 1)) * 4;

                if (this.obstacles[idx] === 1) {
                    // Solid Obstacle
                    data[pIdx] = 60;
                    data[pIdx + 1] = 68;
                    data[pIdx + 2] = 78;
                    data[pIdx + 3] = 255;
                    continue;
                }

                if (mode === 'velocity') {
                    // Velocity magnitude heatmap
                    const speed = Math.hypot(this.u[idx], this.v[idx]) * 8.0;
                    const c = Math.min(255, Math.floor(speed * 255));
                    data[pIdx] = Math.min(255, c * 1.5);
                    data[pIdx + 1] = Math.min(255, c * 0.8);
                    data[pIdx + 2] = Math.min(255, c * 2.0);
                    data[pIdx + 3] = 255;
                } else if (mode === 'vorticity') {
                    // Curl bipolar heatmap
                    const c = this.curl[idx] * 40.0;
                    if (c > 0) {
                        data[pIdx] = Math.min(255, Math.floor(c * 255));
                        data[pIdx + 1] = 40;
                        data[pIdx + 2] = 80;
                    } else {
                        data[pIdx] = 20;
                        data[pIdx + 1] = Math.min(255, Math.floor(-c * 200));
                        data[pIdx + 2] = Math.min(255, Math.floor(-c * 255));
                    }
                    data[pIdx + 3] = 255;
                } else if (mode === 'white') {
                    // Pure White backdrop with Sumi-e charcoal ink
                    const density = Math.min(1.0, (this.r[idx] + this.g[idx] + this.b[idx]) * 0.4);
                    const ink = Math.floor((1.0 - density) * 255);
                    data[pIdx] = ink;
                    data[pIdx + 1] = ink;
                    data[pIdx + 2] = ink;
                    data[pIdx + 3] = 255;
                } else {
                    // Standard Dye RGB
                    let rVal = this.r[idx];
                    let gVal = this.g[idx];
                    let bVal = this.b[idx];

                    // Tone curve & boost
                    data[pIdx] = Math.min(255, Math.floor(Math.pow(rVal, 0.85) * 255));
                    data[pIdx + 1] = Math.min(255, Math.floor(Math.pow(gVal, 0.85) * 255));
                    data[pIdx + 2] = Math.min(255, Math.floor(Math.pow(bVal, 0.85) * 255));
                    data[pIdx + 3] = 255;
                }
            }
        }

        // Draw offscreen buffer scaled up smoothly to canvas
        const offCanvas = document.createElement('canvas');
        offCanvas.width = this.w;
        offCanvas.height = this.h;
        const offCtx = offCanvas.getContext('2d');
        offCtx.putImageData(this.imageData, 0, 0);

        ctx.imageSmoothingEnabled = true;
        ctx.imageSmoothingQuality = 'high';
        ctx.drawImage(offCanvas, 0, 0, width, height);

        // Optional Velocity Vectors Overlay
        if (mode === 'vectors') {
            ctx.strokeStyle = 'rgba(0, 240, 255, 0.7)';
            ctx.lineWidth = 1;
            const stepX = width / this.w * 4;
            const stepY = height / this.h * 4;
            for (let j = 2; j < this.h; j += 4) {
                for (let i = 2; i < this.w; i += 4) {
                    const idx = this.IX(i, j);
                    if (this.obstacles[idx] === 1) continue;
                    const px = (i / this.w) * width;
                    const py = (j / this.h) * height;
                    const vx = this.u[idx] * 400;
                    const vy = this.v[idx] * 400;

                    ctx.beginPath();
                    ctx.moveTo(px, py);
                    ctx.lineTo(px + vx, py + vy);
                    ctx.stroke();
                }
            }
        }
    }
}

if (typeof window !== 'undefined') {
    window.FluidEngine = FluidEngine;
}
