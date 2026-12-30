/**
 * Vector Flow Fields & Particle Swarms Engine
 * Simplex Curl Noise (incompressible solenoidal flow), Kinematic Particle Dynamics,
 * Attractor Fields, and Multi-Palette Trail Rendering.
 */

class SimplexNoise {
    constructor(seed = 42) {
        this.p = new Uint8Array(256);
        for (let i = 0; i < 256; i++) this.p[i] = i;
        // Shuffle
        let s = seed;
        for (let i = 255; i > 0; i--) {
            s = (s * 16807) % 2147483647;
            const j = s % (i + 1);
            const tmp = this.p[i];
            this.p[i] = this.p[j];
            this.p[j] = tmp;
        }
        this.perm = new Uint8Array(512);
        this.permMod12 = new Uint8Array(512);
        for (let i = 0; i < 512; i++) {
            this.perm[i] = this.p[i & 255];
            this.permMod12[i] = (this.perm[i] % 12);
        }
    }

    noise3D(xin, yin, zin) {
        const grad3 = [
            [1,1,0],[-1,1,0],[1,-1,0],[-1,-1,0],
            [1,0,1],[-1,0,1],[1,0,-1],[-1,0,-1],
            [0,1,1],[0,-1,1],[0,1,-1],[0,-1,-1]
        ];
        const F3 = 1.0 / 3.0;
        const G3 = 1.0 / 6.0;

        let n0, n1, n2, n3;
        const s = (xin + yin + zin) * F3;
        const i = Math.floor(xin + s);
        const j = Math.floor(yin + s);
        const k = Math.floor(zin + s);
        const t = (i + j + k) * G3;
        const X0 = i - t;
        const Y0 = j - t;
        const Z0 = k - t;
        const x0 = xin - X0;
        const y0 = yin - Y0;
        const z0 = zin - Z0;

        let i1, j1, k1, i2, j2, k2;
        if (x0 >= y0) {
            if (y0 >= z0) { i1=1; j1=0; k1=0; i2=1; j2=1; k2=0; }
            else if (x0 >= z0) { i1=1; j1=0; k1=0; i2=1; j2=0; k2=1; }
            else { i1=0; j1=0; k1=1; i2=1; j2=0; k2=1; }
        } else {
            if (y0 < z0) { i1=0; j1=0; k1=1; i2=0; j2=1; k2=1; }
            else if (x0 < z0) { i1=0; j1=1; k1=0; i2=0; j2=1; k2=1; }
            else { i1=0; j1=1; k1=0; i2=1; j2=1; k2=0; }
        }

        const x1 = x0 - i1 + G3;
        const y1 = y0 - j1 + G3;
        const z1 = z0 - k1 + G3;
        const x2 = x0 - i2 + 2.0 * G3;
        const y2 = y0 - j2 + 2.0 * G3;
        const z2 = z0 - k2 + 2.0 * G3;
        const x3 = x0 - 1.0 + 3.0 * G3;
        const y3 = y0 - 1.0 + 3.0 * G3;
        const z3 = z0 - 1.0 + 3.0 * G3;

        const ii = i & 255;
        const jj = j & 255;
        const kk = k & 255;

        const gi0 = this.permMod12[ii + this.perm[jj + this.perm[kk]]];
        const gi1 = this.permMod12[ii + i1 + this.perm[jj + j1 + this.perm[kk + k1]]];
        const gi2 = this.permMod12[ii + i2 + this.perm[jj + j2 + this.perm[kk + k2]]];
        const gi3 = this.permMod12[ii + 1 + this.perm[jj + 1 + this.perm[kk + 1]]];

        let t0 = 0.6 - x0*x0 - y0*y0 - z0*z0;
        if (t0 < 0) n0 = 0.0;
        else { t0 *= t0; n0 = t0 * t0 * (grad3[gi0][0]*x0 + grad3[gi0][1]*y0 + grad3[gi0][2]*z0); }

        let t1 = 0.6 - x1*x1 - y1*y1 - z1*z1;
        if (t1 < 0) n1 = 0.0;
        else { t1 *= t1; n1 = t1 * t1 * (grad3[gi1][0]*x1 + grad3[gi1][1]*y1 + grad3[gi1][2]*z1); }

        let t2 = 0.6 - x2*x2 - y2*y2 - z2*z2;
        if (t2 < 0) n2 = 0.0;
        else { t2 *= t2; n2 = t2 * t2 * (grad3[gi2][0]*x2 + grad3[gi2][1]*y2 + grad3[gi2][2]*z2); }

        let t3 = 0.6 - x3*x3 - y3*y3 - z3*z3;
        if (t3 < 0) n3 = 0.0;
        else { t3 *= t3; n3 = t3 * t3 * (grad3[gi3][0]*x3 + grad3[gi3][1]*y3 + grad3[gi3][2]*z3); }

        return 32.0 * (n0 + n1 + n2 + n3);
    }
}

class FlowFieldEngine {
    constructor(width = 1200, height = 800, capacity = 10000) {
        this.width = width;
        this.height = height;
        this.capacity = capacity;
        this.count = capacity;

        this.noise = new SimplexNoise(12345);

        // Parameters
        this.noiseScale = 0.003;
        this.fieldStrength = 1.8;
        this.timeSpeed = 0.0008;
        this.time = 0;
        this.trailPersistence = 0.08;
        this.maxSpeed = 3.5;
        this.drag = 0.02;
        this.particleSize = 1.2;
        this.fieldType = 'curl'; // 'curl', 'perlin', 'attractors', 'clifford', 'dipole'

        // Attractors list {x, y, strength, isVortex}
        this.attractors = [
            { x: width * 0.35, y: height * 0.5, strength: 400, isVortex: true },
            { x: width * 0.65, y: height * 0.5, strength: -300, isVortex: true }
        ];

        // Particle Structure of Arrays (TypedArrays for max throughput)
        this.x = new Float32Array(capacity);
        this.y = new Float32Array(capacity);
        this.px = new Float32Array(capacity);
        this.py = new Float32Array(capacity);
        this.vx = new Float32Array(capacity);
        this.vy = new Float32Array(capacity);
        this.age = new Float32Array(capacity);
        this.lifespan = new Float32Array(capacity);
        this.seedIndex = new Uint32Array(capacity);

        this.initParticles();
    }

    initParticles() {
        for (let i = 0; i < this.capacity; i++) {
            this.respawnParticle(i);
            this.age[i] = Math.random() * this.lifespan[i];
        }
    }

    respawnParticle(i) {
        this.x[i] = Math.random() * this.width;
        this.y[i] = Math.random() * this.height;
        this.px[i] = this.x[i];
        this.py[i] = this.y[i];
        this.vx[i] = (Math.random() - 0.5) * 0.5;
        this.vy[i] = (Math.random() - 0.5) * 0.5;
        this.age[i] = 0;
        this.lifespan[i] = Math.random() * 200 + 100;
        this.seedIndex[i] = i;
    }

    resize(w, h) {
        this.width = w;
        this.height = h;
    }

    setParticleCount(n) {
        this.count = Math.max(500, Math.min(this.capacity, n));
    }

    /**
     * Compute Vector Field Force at (x, y)
     */
    getFieldForce(x, y) {
        const s = this.noiseScale;
        const t = this.time;
        let fx = 0;
        let fy = 0;

        if (this.fieldType === 'curl') {
            // Central finite difference curl noise
            const eps = 4.0;
            const nUp = this.noise.noise3D(x * s, (y - eps) * s, t);
            const nDown = this.noise.noise3D(x * s, (y + eps) * s, t);
            const nLeft = this.noise.noise3D((x - eps) * s, y * s, t);
            const nRight = this.noise.noise3D((x + eps) * s, y * s, t);

            // Curl velocity: (dPsi/dy, -dPsi/dx)
            fx = ((nDown - nUp) / (2 * eps)) * this.fieldStrength * 400;
            fy = (-(nRight - nLeft) / (2 * eps)) * this.fieldStrength * 400;

        } else if (this.fieldType === 'perlin') {
            // Directional noise angle
            const angle = this.noise.noise3D(x * s, y * s, t) * Math.PI * 2.5;
            fx = Math.cos(angle) * this.fieldStrength;
            fy = Math.sin(angle) * this.fieldStrength;

        } else if (this.fieldType === 'dipole') {
            // Magnetic dipole
            const cx = this.width / 2;
            const cy = this.height / 2;
            const p1x = cx - 180;
            const p1y = cy;
            const p2x = cx + 180;
            const p2y = cy;

            const d1x = x - p1x;
            const d1y = y - p1y;
            const r1 = Math.hypot(d1x, d1y) + 30;
            const f1x = (d1x / (r1 * r1)) * 400;
            const f1y = (d1y / (r1 * r1)) * 400;

            const d2x = x - p2x;
            const d2y = y - p2y;
            const r2 = Math.hypot(d2x, d2y) + 30;
            const f2x = (-d2x / (r2 * r2)) * 400;
            const f2y = (-d2y / (r2 * r2)) * 400;

            const n = this.noise.noise3D(x * s * 2, y * s * 2, t) * 0.8;
            fx = (f1x + f2x) * this.fieldStrength + Math.cos(n * Math.PI) * 0.5;
            fy = (f1y + f2y) * this.fieldStrength + Math.sin(n * Math.PI) * 0.5;

        } else if (this.fieldType === 'clifford') {
            // Clifford strange attractor
            const a = -1.4, b = 1.6, c = 1.0, d = 0.7;
            const nx = ((x / this.width) - 0.5) * 4;
            const ny = ((y / this.height) - 0.5) * 4;
            const targetX = (Math.sin(a * ny) + c * Math.cos(a * nx)) * 0.25 + 0.5;
            const targetY = (Math.sin(b * nx) + d * Math.cos(b * ny)) * 0.25 + 0.5;
            fx = (targetX * this.width - x) * 0.05 * this.fieldStrength;
            fy = (targetY * this.height - y) * 0.05 * this.fieldStrength;

        } else if (this.fieldType === 'attractors') {
            // Gravitational and vortex attractors
            for (const att of this.attractors) {
                const dx = att.x - x;
                const dy = att.y - y;
                const distSq = dx * dx + dy * dy + 400;
                const dist = Math.sqrt(distSq);
                const force = (att.strength / distSq) * this.fieldStrength;

                if (att.isVortex) {
                    // Angular torque force
                    fx += (-dy / dist) * force * 15;
                    fy += (dx / dist) * force * 15;
                    // Inward pull
                    fx += (dx / dist) * force * 5;
                    fy += (dy / dist) * force * 5;
                } else {
                    fx += (dx / dist) * force * 20;
                    fy += (dy / dist) * force * 20;
                }
            }
        }

        return { fx, fy };
    }

    /**
     * Advance particle physics by 1 frame
     */
    update(cursor) {
        this.time += this.timeSpeed;
        const count = this.count;
        const w = this.width;
        const h = this.height;
        const maxSpd = this.maxSpeed;
        const maxSpdSq = maxSpd * maxSpd;
        const drag = 1.0 - this.drag;

        for (let i = 0; i < count; i++) {
            this.px[i] = this.x[i];
            this.py[i] = this.y[i];

            // Sample field force
            const { fx, fy } = this.getFieldForce(this.x[i], this.y[i]);

            let ax = fx;
            let ay = fy;

            // Cursor force interaction
            if (cursor && cursor.active) {
                const cdx = cursor.x - this.x[i];
                const cdy = cursor.y - this.y[i];
                const cDistSq = cdx * cdx + cdy * cdy + 100;
                const cDist = Math.sqrt(cDistSq);

                if (cursor.mode === 'attract') {
                    const cForce = Math.min(6.0, 800.0 / cDistSq);
                    ax += (cdx / cDist) * cForce;
                    ay += (cdy / cDist) * cForce;
                } else if (cursor.mode === 'repel') {
                    const cForce = Math.min(8.0, 1200.0 / cDistSq);
                    ax -= (cdx / cDist) * cForce;
                    ay -= (cdy / cDist) * cForce;
                } else if (cursor.mode === 'vortex') {
                    const cForce = Math.min(5.0, 600.0 / cDistSq);
                    ax += (-cdy / cDist) * cForce * 3;
                    ay += (cdx / cDist) * cForce * 3;
                }
            }

            // Kinematic integration
            this.vx[i] = (this.vx[i] + ax) * drag;
            this.vy[i] = (this.vy[i] + ay) * drag;

            // Speed clamping
            const spdSq = this.vx[i] * this.vx[i] + this.vy[i] * this.vy[i];
            if (spdSq > maxSpdSq) {
                const spd = Math.sqrt(spdSq);
                this.vx[i] = (this.vx[i] / spd) * maxSpd;
                this.vy[i] = (this.vy[i] / spd) * maxSpd;
            }

            this.x[i] += this.vx[i];
            this.y[i] += this.vy[i];
            this.age[i]++;

            // Boundary and lifecycle wrapping
            if (this.age[i] > this.lifespan[i] ||
                this.x[i] < -20 || this.x[i] > w + 20 ||
                this.y[i] < -20 || this.y[i] > h + 20) {
                this.respawnParticle(i);
            }
        }
    }

    /**
     * Render Particle Ribbon Streamlines to Canvas
     */
    render(ctx, options = {}) {
        const w = this.width;
        const h = this.height;
        const count = this.count;
        const colorMode = options.colorMode || 'speed'; // 'speed', 'direction', 'age', 'palette'
        const palette = options.palette || 'deepspace';
        const customColors = options.customColors || ['#0f62fe', '#8a3ffc', '#ee538b', '#009d9a', '#f1c40f'];
        const isWhiteMode = palette === 'white';

        // Semi-transparent fade background to create silky particle trail persistence
        ctx.fillStyle = isWhiteMode
            ? `rgba(255, 255, 255, ${this.trailPersistence})`
            : `rgba(15, 18, 21, ${this.trailPersistence})`;
        ctx.fillRect(0, 0, w, h);

        const colors = this.getPaletteRgbList(palette, customColors);

        ctx.lineWidth = this.particleSize;
        ctx.lineCap = 'round';

        for (let i = 0; i < count; i++) {
            const x0 = this.px[i];
            const y0 = this.py[i];
            const x1 = this.x[i];
            const y1 = this.y[i];

            // Avoid drawing teleported respawn jumps
            const distSq = (x1 - x0) * (x1 - x0) + (y1 - y0) * (y1 - y0);
            if (distSq > 900) continue;

            let color;
            if (isWhiteMode) {
                // Monochromatic architectural black/charcoal streamlines
                const spdNorm = Math.min(1.0, Math.hypot(this.vx[i], this.vy[i]) / this.maxSpeed);
                const alpha = 0.35 + spdNorm * 0.55;
                color = `rgba(10, 15, 20, ${alpha})`;
            } else if (colorMode === 'speed') {
                const spdNorm = Math.min(1.0, Math.hypot(this.vx[i], this.vy[i]) / this.maxSpeed);
                color = this.sampleColorRamp(spdNorm, colors);
            } else if (colorMode === 'direction') {
                const angle = (Math.atan2(this.vy[i], this.vx[i]) + Math.PI) / (Math.PI * 2);
                color = this.sampleColorRamp(angle, colors);
            } else if (colorMode === 'age') {
                const ageNorm = this.age[i] / this.lifespan[i];
                color = this.sampleColorRamp(ageNorm, colors);
            } else {
                color = colors[i % colors.length];
            }

            ctx.strokeStyle = color;
            ctx.beginPath();
            ctx.moveTo(x0, y0);
            ctx.lineTo(x1, y1);
            ctx.stroke();
        }
    }

    getPaletteRgbList(paletteId, customColors) {
        switch (paletteId) {
            case 'white':
                return ['#000000', '#222222', '#444444', '#111111'];
            case 'carbon':
                return ['#0f62fe', '#8a3ffc', '#ee538b', '#009d9a', '#00f0ff'];
            case 'neon':
                return ['#ff007f', '#00f0ff', '#7928ca', '#00ff88', '#ffffff'];
            case 'emerald':
                return ['#004d32', '#007a4d', '#24a148', '#6fdc8c', '#a7f3d0'];
            case 'magma':
                return ['#8c1b1b', '#fa4d56', '#ff832b', '#f1c21b', '#ffffff'];
            case 'aurora':
                return ['#005d5d', '#009d9a', '#00d7b0', '#1192e8', '#ffffff'];
            case 'deepspace':
                return ['#283593', '#4527a0', '#7b1fa2', '#00b0ff', '#80d8ff'];
            case 'vaporwave':
                return ['#7928ca', '#ff71ce', '#01cdfe', '#05ffa1', '#b967ff'];
            case 'monochrome':
                return ['#393939', '#6f6f6f', '#a8a8a8', '#e0e0e0', '#ffffff'];
            case 'custom':
                return customColors;
            default:
                return ['#0f62fe', '#8a3ffc', '#ee538b', '#009d9a', '#00f0ff'];
        }
    }

    sampleColorRamp(t, hexList) {
        t = Math.max(0, Math.min(1, t));
        const idx = Math.floor(t * (hexList.length - 1));
        return hexList[idx] || hexList[0];
    }
}

if (typeof window !== 'undefined') {
    window.FlowFieldEngine = FlowFieldEngine;
}
