/**
 * Hyperbolic Poincaré Disk Mathematical Engine
 * Non-Euclidean geometry, Schläfli {p,q} tessellations, Möbius transformations Aut(𝔻),
 * and geodesic circle inversions.
 */

const PoincareMath = (() => {

    /**
     * Complex number operations
     */
    class Complex {
        constructor(re = 0, im = 0) {
            this.re = re;
            this.im = im;
        }

        static fromPolar(r, theta) {
            return new Complex(r * Math.cos(theta), r * Math.sin(theta));
        }

        add(c) {
            return new Complex(this.re + c.re, this.im + c.im);
        }

        sub(c) {
            return new Complex(this.re - c.re, this.im - c.im);
        }

        mul(c) {
            return new Complex(
                this.re * c.re - this.im * c.im,
                this.re * c.im + this.im * c.re
            );
        }

        scale(s) {
            return new Complex(this.re * s, this.im * s);
        }

        div(c) {
            const denom = c.re * c.re + c.im * c.im;
            if (denom === 0) return new Complex(0, 0);
            return new Complex(
                (this.re * c.re + this.im * c.im) / denom,
                (this.im * c.re - this.re * c.im) / denom
            );
        }

        conj() {
            return new Complex(this.re, -this.im);
        }

        abs() {
            return Math.hypot(this.re, this.im);
        }

        absSq() {
            return this.re * this.re + this.im * this.im;
        }

        arg() {
            return Math.atan2(this.im, this.re);
        }
    }

    /**
     * Möbius transformation on the unit disk: M(z) = e^(i*theta) * (z - a) / (1 - conj(a)*z)
     */
    class Mobius {
        constructor(a = new Complex(0, 0), theta = 0) {
            this.a = a;          // Translation origin
            this.theta = theta;  // Rotation angle
        }

        apply(z) {
            const num = z.sub(this.a);
            const den = new Complex(1, 0).sub(this.a.conj().mul(z));
            const rot = Complex.fromPolar(1, this.theta);
            return rot.mul(num.div(den));
        }

        inverse() {
            // Inverse mapping
            const rotInv = Complex.fromPolar(1, -this.theta);
            const aPrime = this.a.scale(-1).mul(rotInv);
            return new Mobius(aPrime, -this.theta);
        }

        compose(m) {
            // Apply this after m: (this o m)(z)
            // Approximate via test points for numerical stability
            const z0 = this.apply(m.apply(new Complex(0, 0)));
            const z1 = this.apply(m.apply(new Complex(0.5, 0)));
            const a = z0.scale(-1);
            const d = z1.sub(z0);
            const theta = d.arg();
            return new Mobius(a, theta);
        }
    }

    /**
     * Check if {p, q} represents a valid hyperbolic tessellation
     * Condition: (p-2)*(q-2) > 4  <=>  1/p + 1/q < 1/2
     */
    function isHyperbolic(p, q) {
        return (p - 2) * (q - 2) > 4;
    }

    /**
     * Compute fundamental polygon vertex radius for regular {p, q}
     */
    function computeVertexRadius(p, q) {
        if (!isHyperbolic(p, q)) return 0.5;
        const cosP = Math.cos(Math.PI / p);
        const sinP = Math.sin(Math.PI / p);
        const cosQ = Math.cos(Math.PI / q);
        const sinQ = Math.sin(Math.PI / q);

        // Hyperbolic distance to vertex c: cosh(c) = cot(pi/p) * cot(pi/q)
        const coshC = (cosP * cosQ) / (sinP * sinQ);
        if (coshC <= 1.0) return 0.5;

        // Disk radius r = tanh(c / 2) = sqrt((cosh(c) - 1) / (cosh(c) + 1))
        return Math.sqrt((coshC - 1.0) / (coshC + 1.0));
    }

    /**
     * Generate central regular p-gon
     */
    function createInitialPolygon(p, q) {
        const r = computeVertexRadius(p, q);
        const vertices = [];
        for (let i = 0; i < p; i++) {
            const angle = (2 * Math.PI * i) / p;
            vertices.push(Complex.fromPolar(r, angle));
        }
        return {
            vertices: vertices,
            center: new Complex(0, 0),
            depth: 0,
            id: '0',
            colorIdx: 0
        };
    }

    /**
     * Geodesic Circle in Poincaré disk connecting z1 and z2
     */
    function getGeodesicCircle(z1, z2) {
        const cross = z1.re * z2.im - z1.im * z2.re;

        // Collinear with origin (diameter line)
        if (Math.abs(cross) < 1e-7) {
            return { isLine: true, p1: z1, p2: z2 };
        }

        // Inversion of z1 in unit circle: z1* = z1 / |z1|^2
        const r1Sq = z1.absSq();
        if (r1Sq < 1e-6) return { isLine: true, p1: z1, p2: z2 };
        const z1Inv = new Complex(z1.re / r1Sq, z1.im / r1Sq);

        // Circle through z1, z2, z1Inv
        // Perpendicular bisectors of (z1, z2) and (z1, z1Inv)
        const mid1 = z1.add(z2).scale(0.5);
        const d1 = z2.sub(z1);
        const n1 = new Complex(-d1.im, d1.re); // Normal

        const mid2 = z1.add(z1Inv).scale(0.5);
        const d2 = z1Inv.sub(z1);
        const n2 = new Complex(-d2.im, d2.re);

        // Solve mid1 + t1*n1 = mid2 + t2*n2
        const det = n1.re * (-n2.im) - n1.im * (-n2.re);
        if (Math.abs(det) < 1e-9) {
            return { isLine: true, p1: z1, p2: z2 };
        }

        const dx = mid2.re - mid1.re;
        const dy = mid2.im - mid1.im;
        const t1 = (dx * (-n2.im) - dy * (-n2.re)) / det;

        const center = mid1.add(n1.scale(t1));
        const radius = center.sub(z1).abs();

        // Calculate start and end angles for Canvas arc()
        const ang1 = Math.atan2(z1.im - center.im, z1.re - center.re);
        const ang2 = Math.atan2(z2.im - center.im, z2.re - center.re);

        return {
            isLine: false,
            center: center,
            radius: radius,
            p1: z1,
            p2: z2,
            ang1: ang1,
            ang2: ang2
        };
    }

    /**
     * Invert a point z across a geodesic circle / line
     */
    function reflectPoint(z, geo) {
        if (geo.isLine) {
            // Line reflection across line through origin
            const dir = geo.p2.sub(geo.p1);
            const len = dir.abs();
            if (len < 1e-9) return z;
            const u = dir.scale(1 / len);
            // 2 * (z . u) * u - z
            const dot = z.re * u.re + z.im * u.im;
            return new Complex(2 * dot * u.re - z.re, 2 * dot * u.im - z.im);
        } else {
            // Circle inversion: z' = center + R^2 * (z - center) / |z - center|^2
            const d = z.sub(geo.center);
            const dSq = d.absSq();
            if (dSq < 1e-9) return z;
            const factor = (geo.radius * geo.radius) / dSq;
            return geo.center.add(d.scale(factor));
        }
    }

    /**
     * Reflect an entire polygon across its edge (v_i, v_j)
     */
    function reflectPolygon(poly, edgeIdx, p) {
        const v1 = poly.vertices[edgeIdx];
        const v2 = poly.vertices[(edgeIdx + 1) % p];
        const geo = getGeodesicCircle(v1, v2);

        const newVertices = poly.vertices.map(v => reflectPoint(v, geo));
        const newCenter = reflectPoint(poly.center, geo);

        return {
            vertices: newVertices,
            center: newCenter,
            depth: poly.depth + 1,
            id: `${poly.id}-${edgeIdx}`,
            colorIdx: (poly.colorIdx + 1) % 2
        };
    }

    /**
     * Generate full {p, q} tessellation up to maxDepth
     */
    function generateTessellation(p, q, maxDepth = 4) {
        if (!isHyperbolic(p, q)) return [];

        const initial = createInitialPolygon(p, q);
        const polygons = [initial];
        const visitedCenters = new Set();
        visitedCenters.add(hashPoint(initial.center));

        let currentLayer = [initial];

        for (let d = 0; d < maxDepth; d++) {
            const nextLayer = [];
            for (const poly of currentLayer) {
                for (let e = 0; e < p; e++) {
                    const reflected = reflectPolygon(poly, e, p);

                    // Check bounds (must stay inside unit disk)
                    if (reflected.center.abs() >= 0.999) continue;
                    let valid = true;
                    for (const v of reflected.vertices) {
                        if (v.abs() >= 0.999) {
                            valid = false;
                            break;
                        }
                    }
                    if (!valid) continue;

                    const h = hashPoint(reflected.center);
                    if (!visitedCenters.has(h)) {
                        visitedCenters.add(h);
                        polygons.push(reflected);
                        nextLayer.push(reflected);
                    }
                }
            }
            currentLayer = nextLayer;
            if (currentLayer.length === 0) break;
        }

        return polygons;
    }

    function hashPoint(p) {
        return `${p.re.toFixed(4)},${p.im.toFixed(4)}`;
    }

    /**
     * Hyperbolic distance from origin: d_H(0, z) = 2 * arctanh(|z|)
     */
    function hyperbolicDistance(z) {
        const r = Math.min(0.9999, z.abs());
        return 2 * Math.atanh(r);
    }

    return {
        Complex,
        Mobius,
        isHyperbolic,
        computeVertexRadius,
        createInitialPolygon,
        getGeodesicCircle,
        reflectPoint,
        reflectPolygon,
        generateTessellation,
        hyperbolicDistance
    };

})();

// Global browser export
if (typeof window !== 'undefined') {
    window.PoincareMath = PoincareMath;
}
