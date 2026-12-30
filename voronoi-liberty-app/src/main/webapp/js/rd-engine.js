/**
 * Reaction-Diffusion Engine (Gray-Scott Morphogenesis Model)
 * High-performance 2D PDE numerical simulation with 9-point Laplacian convolution,
 * 3D surface emboss normal mapping, and real-time chemical injection.
 */

class ReactionDiffusionEngine {
    constructor(width, height) {
        this.width = width || 256;
        this.height = height || 160;
        this.size = this.width * this.height;

        // PDE State Arrays (Float32 for precision and SIMD speed)
        this.u = new Float32Array(this.size);
        this.v = new Float32Array(this.size);
        this.nextU = new Float32Array(this.size);
        this.nextV = new Float32Array(this.size);

        // Model Parameters
        this.feed = 0.029;        // Feed rate (F)
        this.kill = 0.057;        // Kill rate (k)
        this.du = 1.0;            // Diffusion rate of U
        this.dv = 0.5;            // Diffusion rate of V
        this.dt = 1.0;            // Time step
        this.iterations = 12;      // Simulation sub-steps per render frame

        // Pre-allocated ImageData for fast canvas blitting
        this.imageData = null;

        // Initialize state to homogenous equilibrium (U=1, V=0)
        this.reset();
    }

    /**
     * Resize grid dimensions and reallocate buffers
     */
    resize(newWidth, newHeight) {
        if (newWidth === this.width && newHeight === this.height) return;
        this.width = Math.max(64, Math.floor(newWidth));
        this.height = Math.max(64, Math.floor(newHeight));
        this.size = this.width * this.height;

        this.u = new Float32Array(this.size);
        this.v = new Float32Array(this.size);
        this.nextU = new Float32Array(this.size);
        this.nextV = new Float32Array(this.size);

        this.imageData = null;
        this.reset();
        this.seedCenter(12);
    }

    /**
     * Reset the medium to baseline state: U = 1.0, V = 0.0
     */
    reset() {
        this.u.fill(1.0);
        this.v.fill(0.0);
        this.nextU.fill(1.0);
        this.nextV.fill(0.0);
    }

    /**
     * Advance the PDE simulation by `this.iterations` sub-steps
     */
    step() {
        const w = this.width;
        const h = this.height;
        const f = this.feed;
        const k = this.kill;
        const du = this.du;
        const dv = this.dv;
        const dt = this.dt;

        for (let iter = 0; iter < this.iterations; iter++) {
            const u = this.u;
            const v = this.v;
            const nextU = this.nextU;
            const nextV = this.nextV;

            for (let y = 0; y < h; y++) {
                const row = y * w;
                const rowUp = (y === 0 ? h - 1 : y - 1) * w;
                const rowDown = (y === h - 1 ? 0 : y + 1) * w;

                for (let x = 0; x < w; x++) {
                    const idx = row + x;
                    const xLeft = x === 0 ? w - 1 : x - 1;
                    const xRight = x === w - 1 ? 0 : x + 1;

                    // 9-point Laplacian finite difference convolution stencil
                    // Orthogonal weight: 0.2, Diagonal weight: 0.05, Center: -1.0
                    const lapU = (
                        0.2 * (u[row + xLeft] + u[row + xRight] + u[rowUp + x] + u[rowDown + x]) +
                        0.05 * (u[rowUp + xLeft] + u[rowUp + xRight] + u[rowDown + xLeft] + u[rowDown + xRight]) -
                        u[idx]
                    );

                    const lapV = (
                        0.2 * (v[row + xLeft] + v[row + xRight] + v[rowUp + x] + v[rowDown + x]) +
                        0.05 * (v[rowUp + xLeft] + v[rowUp + xRight] + v[rowDown + xLeft] + v[rowDown + xRight]) -
                        v[idx]
                    );

                    const uVal = u[idx];
                    const vVal = v[idx];
                    const uvv = uVal * vVal * vVal; // Cubic autocatalytic reaction term

                    // Gray-Scott evolution equations
                    const dU = du * lapU - uvv + f * (1.0 - uVal);
                    const dV = dv * lapV + uvv - (f + k) * vVal;

                    // Euler integration with bounds clamping
                    let nu = uVal + dU * dt;
                    let nv = vVal + dV * dt;

                    if (nu < 0) nu = 0; else if (nu > 1.0) nu = 1.0;
                    if (nv < 0) nv = 0; else if (nv > 1.0) nv = 1.0;

                    nextU[idx] = nu;
                    nextV[idx] = nv;
                }
            }

            // Swap buffer references
            this.u = nextU;
            this.v = nextV;
            this.nextU = u;
            this.nextV = v;
        }
    }

    /**
     * Render the chemical field to the canvas context
     */
    render(ctx, options = {}) {
        const w = this.width;
        const h = this.height;
        const mode = options.mode || 'color'; // 'color', 'emboss', 'contours', 'monochrome', 'white'
        const palette = options.palette || 'carbon';
        const customColors = options.customColors || ['#0f62fe', '#8a3ffc', '#ee538b', '#009d9a', '#f1c40f'];
        const inverted = options.inverted || false;
        const colorStops = this.getColorStops(palette, customColors);

        if (!this.imageData || this.imageData.width !== w || this.imageData.height !== h) {
            this.imageData = ctx.createImageData(w, h);
        }

        const data = this.imageData.data;
        const v = this.u; // Chemical V concentration is in this.v, or diff: (u - v)
        const chemV = this.v;

        // Light direction for 3D emboss normal mapping
        const lx = -0.577;
        const ly = -0.577;
        const lz = 0.577;

        for (let y = 0; y < h; y++) {
            const row = y * w;
            const rowUp = (y === 0 ? h - 1 : y - 1) * w;
            const rowDown = (y === h - 1 ? 0 : y + 1) * w;

            for (let x = 0; x < w; x++) {
                const idx = row + x;
                const pxIdx = idx * 4;

                let val = chemV[idx];
                if (inverted) val = 1.0 - val;

                let r = 0, g = 0, b = 0, a = 255;

                if (mode === 'emboss') {
                    // Compute surface normals from spatial derivatives
                    const xLeft = x === 0 ? w - 1 : x - 1;
                    const xRight = x === w - 1 ? 0 : x + 1;

                    const dx = (chemV[row + xRight] - chemV[row + xLeft]) * 4.0;
                    const dy = (chemV[rowDown + x] - chemV[rowUp + x]) * 4.0;
                    const len = Math.sqrt(dx * dx + dy * dy + 1.0);
                    const nx = -dx / len;
                    const ny = -dy / len;
                    const nz = 1.0 / len;

                    // Diffuse lighting
                    const diff = Math.max(0, nx * lx + ny * ly + nz * lz);
                    // Specular highlight
                    const spec = Math.pow(Math.max(0, nz), 16) * 0.4;

                    const baseColor = this.samplePalette(val, colorStops);
                    const shade = diff * 0.85 + 0.25 + spec;

                    r = Math.min(255, Math.floor(baseColor.r * shade));
                    g = Math.min(255, Math.floor(baseColor.g * shade));
                    b = Math.min(255, Math.floor(baseColor.b * shade));

                } else if (mode === 'contours') {
                    // Topographic iso-contour lines
                    const iso = Math.sin(val * 40.0);
                    const line = Math.abs(iso) < 0.25 ? 1.0 : 0.0;
                    const baseColor = this.samplePalette(val, colorStops);

                    if (line > 0) {
                        r = 255; g = 255; b = 255;
                    } else {
                        r = Math.floor(baseColor.r * 0.8);
                        g = Math.floor(baseColor.g * 0.8);
                        b = Math.floor(baseColor.b * 0.8);
                    }

                } else {
                    // Standard color map
                    const color = this.samplePalette(val, colorStops);
                    r = color.r;
                    g = color.g;
                    b = color.b;
                }

                data[pxIdx] = r;
                data[pxIdx + 1] = g;
                data[pxIdx + 2] = b;
                data[pxIdx + 3] = a;
            }
        }

        // Draw image data to offscreen canvas or scaled to target viewport
        createImageBitmap(this.imageData).then(bmp => {
            ctx.imageSmoothingEnabled = true;
            ctx.drawImage(bmp, 0, 0, ctx.canvas.width, ctx.canvas.height);
        });
    }

    /**
     * Color palette definitions and sampling
     */
    getColorStops(palette, customColors) {
        switch (palette) {
            case 'white':
                // Pure white minimal with black ink contours
                return [
                    { t: 0.0, r: 255, g: 255, b: 255 },
                    { t: 0.15, r: 245, g: 247, b: 250 },
                    { t: 0.35, r: 80, g: 90, b: 105 },
                    { t: 0.6, r: 20, g: 24, b: 30 },
                    { t: 1.0, r: 0, g: 0, b: 0 }
                ];
            case 'carbon':
                return [
                    { t: 0.0, r: 15, g: 18, b: 24 },
                    { t: 0.2, r: 15, g: 98, b: 254 },
                    { t: 0.5, r: 138, g: 63, b: 252 },
                    { t: 0.8, r: 238, g: 83, b: 139 },
                    { t: 1.0, r: 0, g: 240, b: 255 }
                ];
            case 'emerald':
                return [
                    { t: 0.0, r: 10, g: 20, b: 15 },
                    { t: 0.25, r: 0, g: 100, b: 70 },
                    { t: 0.55, r: 36, g: 161, b: 72 },
                    { t: 0.85, r: 66, g: 190, b: 101 },
                    { t: 1.0, r: 160, g: 255, b: 180 }
                ];
            case 'neon':
                return [
                    { t: 0.0, r: 10, g: 5, b: 20 },
                    { t: 0.25, r: 180, g: 0, b: 255 },
                    { t: 0.55, r: 255, g: 0, b: 128 },
                    { t: 0.85, r: 0, g: 240, b: 255 },
                    { t: 1.0, r: 255, g: 255, b: 255 }
                ];
            case 'magma':
                return [
                    { t: 0.0, r: 10, g: 10, b: 15 },
                    { t: 0.25, r: 160, g: 20, b: 40 },
                    { t: 0.55, r: 240, g: 90, b: 20 },
                    { t: 0.85, r: 255, g: 200, b: 50 },
                    { t: 1.0, r: 255, g: 255, b: 230 }
                ];
            case 'aurora':
                return [
                    { t: 0.0, r: 10, g: 15, b: 28 },
                    { t: 0.3, r: 0, g: 157, b: 154 },
                    { t: 0.6, r: 0, g: 215, b: 180 },
                    { t: 0.85, r: 140, g: 240, b: 220 },
                    { t: 1.0, r: 255, g: 255, b: 255 }
                ];
            case 'deepspace':
                return [
                    { t: 0.0, r: 5, g: 7, b: 15 },
                    { t: 0.3, r: 30, g: 45, b: 100 },
                    { t: 0.6, r: 100, g: 60, b: 180 },
                    { t: 0.85, r: 0, g: 200, b: 255 },
                    { t: 1.0, r: 220, g: 240, b: 255 }
                ];
            case 'vaporwave':
                return [
                    { t: 0.0, r: 20, g: 10, b: 35 },
                    { t: 0.3, r: 140, g: 30, b: 150 },
                    { t: 0.6, r: 255, g: 110, b: 180 },
                    { t: 0.85, r: 0, g: 245, b: 255 },
                    { t: 1.0, r: 255, g: 255, b: 255 }
                ];
            case 'monochrome':
                return [
                    { t: 0.0, r: 12, g: 14, b: 18 },
                    { t: 0.35, r: 70, g: 80, b: 95 },
                    { t: 0.7, r: 160, g: 175, b: 195 },
                    { t: 1.0, r: 250, g: 252, b: 255 }
                ];
            case 'custom':
                if (customColors && customColors.length >= 2) {
                    return customColors.map((hex, i) => {
                        const rgb = this.hexToRgb(hex);
                        return { t: i / (customColors.length - 1), ...rgb };
                    });
                }
                // Fallthrough to carbon
            default:
                return [
                    { t: 0.0, r: 15, g: 18, b: 24 },
                    { t: 0.25, r: 15, g: 98, b: 254 },
                    { t: 0.6, r: 138, g: 63, b: 252 },
                    { t: 0.85, r: 238, g: 83, b: 139 },
                    { t: 1.0, r: 0, g: 240, b: 255 }
                ];
        }
    }

    samplePalette(val, stops) {
        val = Math.max(0, Math.min(1, val));
        if (stops.length === 0) return { r: 255, g: 255, b: 255 };
        if (val <= stops[0].t) return stops[0];
        if (val >= stops[stops.length - 1].t) return stops[stops.length - 1];

        for (let i = 0; i < stops.length - 1; i++) {
            const s0 = stops[i];
            const s1 = stops[i + 1];
            if (val >= s0.t && val <= s1.t) {
                const span = s1.t - s0.t;
                const factor = span > 0 ? (val - s0.t) / span : 0;
                return {
                    r: Math.round(s0.r + (s1.r - s0.r) * factor),
                    g: Math.round(s0.g + (s1.g - s0.g) * factor),
                    b: Math.round(s0.b + (s1.b - s0.b) * factor)
                };
            }
        }
        return stops[stops.length - 1];
    }

    hexToRgb(hex) {
        const c = hex.replace('#', '');
        const bigint = parseInt(c, 16);
        if (c.length === 3) {
            const r = (bigint >> 8) & 0xf;
            const g = (bigint >> 4) & 0xf;
            const b = bigint & 0xf;
            return { r: (r << 4) | r, g: (g << 4) | g, b: (b << 4) | b };
        }
        return {
            r: (bigint >> 16) & 255,
            g: (bigint >> 8) & 255,
            b: bigint & 255
        };
    }

    /**
     * Seed Pattern Injections
     */
    seedCenter(radius = 12) {
        this.reset();
        const cx = Math.floor(this.width / 2);
        const cy = Math.floor(this.height / 2);
        this.injectChemical(cx, cy, radius, 'V', 0.9, 'circle');
    }

    seedRandomDrops(count = 16, radius = 6) {
        this.reset();
        for (let i = 0; i < count; i++) {
            const rx = Math.floor(Math.random() * (this.width - 20) + 10);
            const ry = Math.floor(Math.random() * (this.height - 20) + 10);
            this.injectChemical(rx, ry, radius, 'V', 0.85, 'circle');
        }
    }

    seedRing(radius = 35, thickness = 4) {
        this.reset();
        const cx = Math.floor(this.width / 2);
        const cy = Math.floor(this.height / 2);
        for (let y = 0; y < this.height; y++) {
            for (let x = 0; x < this.width; x++) {
                const dist = Math.hypot(x - cx, y - cy);
                if (Math.abs(dist - radius) <= thickness) {
                    const idx = y * this.width + x;
                    this.v[idx] = 0.9;
                    this.u[idx] = 0.1;
                }
            }
        }
    }

    seedNoise(probability = 0.04) {
        this.reset();
        for (let i = 0; i < this.size; i++) {
            if (Math.random() < probability) {
                this.v[i] = 0.8 + Math.random() * 0.2;
                this.u[i] = 0.2;
            }
        }
    }

    seedCross() {
        this.reset();
        const cx = Math.floor(this.width / 2);
        const cy = Math.floor(this.height / 2);
        const armLength = Math.min(this.width, this.height) * 0.35;
        const thickness = 4;

        for (let y = 0; y < this.height; y++) {
            for (let x = 0; x < this.width; x++) {
                const inH = Math.abs(y - cy) <= thickness && Math.abs(x - cx) <= armLength;
                const inV = Math.abs(x - cx) <= thickness && Math.abs(y - cy) <= armLength;
                if (inH || inV) {
                    const idx = y * this.width + x;
                    this.v[idx] = 0.9;
                    this.u[idx] = 0.1;
                }
            }
        }
    }

    /**
     * Interactive Brush Injection
     */
    injectChemical(cx, cy, radius = 8, chemical = 'V', amount = 0.9, shape = 'circle') {
        const w = this.width;
        const h = this.height;
        const r2 = radius * radius;

        const minX = Math.max(0, Math.floor(cx - radius));
        const maxX = Math.min(w - 1, Math.ceil(cx + radius));
        const minY = Math.max(0, Math.floor(cy - radius));
        const maxY = Math.min(h - 1, Math.ceil(cy + radius));

        for (let y = minY; y <= maxY; y++) {
            for (let x = minX; x <= maxX; x++) {
                const dx = x - cx;
                const dy = y - cy;
                let inside = false;

                if (shape === 'circle') {
                    inside = dx * dx + dy * dy <= r2;
                } else if (shape === 'square') {
                    inside = Math.abs(dx) <= radius && Math.abs(dy) <= radius;
                } else if (shape === 'ring') {
                    const dist = Math.sqrt(dx * dx + dy * dy);
                    inside = Math.abs(dist - radius) <= 2;
                } else if (shape === 'spray') {
                    inside = (dx * dx + dy * dy <= r2) && (Math.random() < 0.4);
                }

                if (inside) {
                    const idx = y * w + x;
                    if (chemical === 'V') {
                        this.v[idx] = Math.min(1.0, this.v[idx] + amount);
                        this.u[idx] = Math.max(0.0, this.u[idx] - amount * 0.5);
                    } else {
                        // Clear with U
                        this.u[idx] = Math.min(1.0, this.u[idx] + amount);
                        this.v[idx] = Math.max(0.0, this.v[idx] - amount);
                    }
                }
            }
        }
    }
}

// Export for global access in browser scripts
if (typeof window !== 'undefined') {
    window.ReactionDiffusionEngine = ReactionDiffusionEngine;
}
