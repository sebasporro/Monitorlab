/**
 * Voronoi & Delaunay Mathematical Engine
 * Includes Bowyer-Watson Delaunay Triangulation, Exact Voronoi Dual Polygons,
 * Sutherland-Hodgman Polygon Clipping, Lloyd Centroid Relaxation, and Distance Metrics.
 */

const VoronoiMath = (() => {

    // Distance metrics
    function getDistance(x1, y1, x2, y2, metric = 'euclidean', p = 3.0) {
        const dx = Math.abs(x1 - x2);
        const dy = Math.abs(y1 - y2);

        switch (metric.toLowerCase()) {
            case 'manhattan':
                return dx + dy;
            case 'chebyshev':
                return Math.max(dx, dy);
            case 'minkowski': {
                const power = p > 0 ? p : 3.0;
                return Math.pow(Math.pow(dx, power) + Math.pow(dy, power), 1.0 / power);
            }
            case 'canberra': {
                const denomX = Math.abs(x1) + Math.abs(x2);
                const denomY = Math.abs(y1) + Math.abs(y2);
                return (denomX > 0 ? dx / denomX : 0) + (denomY > 0 ? dy / denomY : 0);
            }
            case 'euclidean':
            default:
                return Math.hypot(dx, dy);
        }
    }

    // Delaunay Triangulation (Bowyer-Watson algorithm)
    function delaunayTriangulate(points, width, height) {
        if (!points || points.length < 3) return { triangles: [], edges: [] };

        // Super-triangle enclosing the screen
        const margin = 2000;
        const p1 = { x: -margin, y: -margin, id: -1 };
        const p2 = { x: 2 * width + margin * 3, y: -margin, id: -2 };
        const p3 = { x: width / 2, y: 2 * height + margin * 3, id: -3 };

        let triangles = [createTriangle(p1, p2, p3)];

        for (let i = 0; i < points.length; i++) {
            const pt = points[i];
            const badTriangles = [];
            const polygonEdges = [];

            for (let t of triangles) {
                if (pointInsideCircumcircle(pt, t)) {
                    badTriangles.push(t);
                }
            }

            // Find boundary of polygonal hole
            for (let i = 0; i < badTriangles.length; i++) {
                const t = badTriangles[i];
                const edges = [
                    { p1: t.a, p2: t.b },
                    { p1: t.b, p2: t.c },
                    { p1: t.c, p2: t.a }
                ];

                for (let edge of edges) {
                    let shared = false;
                    for (let j = 0; j < badTriangles.length; j++) {
                        if (i === j) continue;
                        const ot = badTriangles[j];
                        if (hasEdge(ot, edge)) {
                            shared = true;
                            break;
                        }
                    }
                    if (!shared) {
                        polygonEdges.push(edge);
                    }
                }
            }

            // Remove bad triangles
            triangles = triangles.filter(t => !badTriangles.includes(t));

            // Re-triangulate hole
            for (let edge of polygonEdges) {
                triangles.push(createTriangle(edge.p1, edge.p2, pt));
            }
        }

        // Filter out super-triangle vertices
        const validTriangles = triangles.filter(t =>
            t.a.id !== -1 && t.a.id !== -2 && t.a.id !== -3 &&
            t.b.id !== -1 && t.b.id !== -2 && t.b.id !== -3 &&
            t.c.id !== -1 && t.c.id !== -2 && t.c.id !== -3
        );

        // Extract unique Delaunay edges
        const edgeMap = new Map();
        for (let t of validTriangles) {
            addEdgeToMap(edgeMap, t.a, t.b);
            addEdgeToMap(edgeMap, t.b, t.c);
            addEdgeToMap(edgeMap, t.c, t.a);
        }

        return {
            triangles: validTriangles,
            edges: Array.from(edgeMap.values())
        };
    }

    function addEdgeToMap(map, p1, p2) {
        const id1 = p1.id ?? `${p1.x.toFixed(2)},${p1.y.toFixed(2)}`;
        const id2 = p2.id ?? `${p2.x.toFixed(2)},${p2.y.toFixed(2)}`;
        const key = id1 < id2 ? `${id1}_${id2}` : `${id2}_${id1}`;
        if (!map.has(key)) {
            map.set(key, { p1, p2 });
        }
    }

    function hasEdge(triangle, edge) {
        const matches = (pA, pB) =>
            (pA.x === edge.p1.x && pA.y === edge.p1.y && pB.x === edge.p2.x && pB.y === edge.p2.y) ||
            (pA.x === edge.p2.x && pA.y === edge.p2.y && pB.x === edge.p1.x && pB.y === edge.p1.y);

        return matches(triangle.a, triangle.b) ||
               matches(triangle.b, triangle.c) ||
               matches(triangle.c, triangle.a);
    }

    function createTriangle(a, b, c) {
        const d = 2 * (a.x * (b.y - c.y) + b.x * (c.y - a.y) + c.x * (a.y - b.y));
        let cx = 0, cy = 0, rSq = 0;

        if (Math.abs(d) > 1e-7) {
            const aSq = a.x * a.x + a.y * a.y;
            const bSq = b.x * b.x + b.y * b.y;
            const cSq = c.x * c.x + c.y * c.y;

            cx = (aSq * (b.y - c.y) + bSq * (c.y - a.y) + cSq * (a.y - b.y)) / d;
            cy = (aSq * (c.x - b.x) + bSq * (a.x - c.x) + cSq * (b.x - a.x)) / d;
            rSq = (a.x - cx) * (a.x - cx) + (a.y - cy) * (a.y - cy);
        }

        return { a, b, c, circumcenter: { x: cx, y: cy }, rSq };
    }

    function pointInsideCircumcircle(p, t) {
        const dx = p.x - t.circumcenter.x;
        const dy = p.y - t.circumcenter.y;
        return (dx * dx + dy * dy) <= (t.rSq + 1e-5);
    }

    // Exact Voronoi Polygon Generation via Half-Plane Intersection & Clipping
    function computeVoronoiCells(points, width, height) {
        const cells = [];
        const bounds = [
            { x: 0, y: 0 },
            { x: width, y: 0 },
            { x: width, y: height },
            { x: 0, y: height }
        ];

        for (let i = 0; i < points.length; i++) {
            const pi = points[i];
            let polygon = [...bounds];

            for (let j = 0; j < points.length; j++) {
                if (i === j) continue;
                const pj = points[j];

                // Bisector line between pi and pj
                // Midpoint
                const mx = (pi.x + pj.x) / 2;
                const my = (pi.y + pj.y) / 2;
                // Normal pointing from pj towards pi (so pi is in positive halfplane)
                const nx = pi.x - pj.x;
                const ny = pi.y - pj.y;

                polygon = clipPolygonWithHalfPlane(polygon, mx, my, nx, ny);
                if (polygon.length === 0) break;
            }

            const centroid = calculatePolygonCentroid(polygon);
            cells.push({
                site: pi,
                polygon: polygon,
                centroid: centroid || { x: pi.x, y: pi.y }
            });
        }

        return cells;
    }

    // Sutherland-Hodgman style half-plane clipping
    function clipPolygonWithHalfPlane(polygon, px, py, nx, ny) {
        if (!polygon || polygon.length === 0) return [];

        const output = [];
        const isInside = (pt) => ((pt.x - px) * nx + (pt.y - py) * ny) >= -1e-6;

        for (let i = 0; i < polygon.length; i++) {
            const curr = polygon[i];
            const prev = polygon[(i + polygon.length - 1) % polygon.length];

            const currInside = isInside(curr);
            const prevInside = isInside(prev);

            if (currInside) {
                if (!prevInside) {
                    const inter = lineIntersection(prev, curr, px, py, nx, ny);
                    if (inter) output.push(inter);
                }
                output.push(curr);
            } else if (prevInside) {
                const inter = lineIntersection(prev, curr, px, py, nx, ny);
                if (inter) output.push(inter);
            }
        }

        return output;
    }

    function lineIntersection(p1, p2, px, py, nx, ny) {
        const d1 = (p1.x - px) * nx + (p1.y - py) * ny;
        const d2 = (p2.x - px) * nx + (p2.y - py) * ny;
        const denom = d1 - d2;
        if (Math.abs(denom) < 1e-8) return { x: (p1.x + p2.x) / 2, y: (p1.y + p2.y) / 2 };
        const t = d1 / denom;
        return {
            x: p1.x + t * (p2.x - p1.x),
            y: p1.y + t * (p2.y - p1.y)
        };
    }

    function calculatePolygonCentroid(polygon) {
        if (!polygon || polygon.length < 3) {
            if (polygon && polygon.length > 0) return { x: polygon[0].x, y: polygon[0].y };
            return null;
        }

        let signedArea = 0;
        let cx = 0;
        let cy = 0;

        for (let i = 0; i < polygon.length; i++) {
            const p0 = polygon[i];
            const p1 = polygon[(i + 1) % polygon.length];
            const a = (p0.x * p1.y - p1.x * p0.y);
            signedArea += a;
            cx += (p0.x + p1.x) * a;
            cy += (p0.y + p1.y) * a;
        }

        signedArea *= 0.5;
        if (Math.abs(signedArea) < 1e-5) {
            // Fallback to simple average
            let avgX = 0, avgY = 0;
            for (let p of polygon) { avgX += p.x; avgY += p.y; }
            return { x: avgX / polygon.length, y: avgY / polygon.length };
        }

        cx /= (6 * signedArea);
        cy /= (6 * signedArea);

        return { x: cx, y: cy };
    }

    // Lloyd relaxation on client side
    function relaxPoints(points, width, height, factor = 0.8) {
        const cells = computeVoronoiCells(points, width, height);
        return points.map((p, idx) => {
            const cell = cells[idx];
            if (!cell || !cell.centroid) return { ...p };
            const nx = p.x + (cell.centroid.x - p.x) * factor;
            const ny = p.y + (cell.centroid.y - p.y) * factor;
            return {
                ...p,
                x: Math.max(5, Math.min(width - 5, nx)),
                y: Math.max(5, Math.min(height - 5, ny))
            };
        });
    }

    return {
        getDistance,
        delaunayTriangulate,
        computeVoronoiCells,
        calculatePolygonCentroid,
        relaxPoints
    };
})();
