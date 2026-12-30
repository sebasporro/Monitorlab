/**
 * Voronoi Visualizer Renderer
 * High-performance 2D Canvas and SVG renderer for Voronoi diagrams and Worley noise.
 */

const VoronoiRenderer = (() => {

    const Palettes = {
        carbon: [
            '#0f62fe', '#0043ce', '#1192e8', '#0072c3', '#009d9a',
            '#8a3ffc', '#6929c4', '#ee538b', '#fa4d56', '#a2191f',
            '#002d9c', '#00539a', '#005d5d', '#491d8b', '#9f1853'
        ],
        neon: [
            '#ff007f', '#00f0ff', '#7928ca', '#00ff66', '#ffe600',
            '#ff3366', '#00e5ff', '#9d00ff', '#ff0055', '#39ff14'
        ],
        sunset: [
            '#ff4e50', '#f9d423', '#f07865', '#e15b64', '#f47e60',
            '#d9534f', '#f78888', '#ea6f50', '#ffb347', '#ffcc33'
        ],
        aurora: [
            '#05ffa1', '#00d2ff', '#9b51e0', '#38ef7d', '#11998e',
            '#00c9ff', '#92fe9d', '#43e97b', '#38f9d7', '#4facfe'
        ],
        deepspace: [
            '#130cb7', '#52e5e7', '#9b51e0', '#e056fd', '#3a1c71',
            '#2b1055', '#7597de', '#4776e6', '#8e54e9', '#667eea'
        ],
        magma: [
            '#ff2a00', '#ff7400', '#ff0000', '#ffaa00', '#770000',
            '#ff5500', '#ff9900', '#cc1100', '#ff4500', '#ffa500'
        ],
        forest: [
            '#00b09b', '#96c93d', '#11998e', '#38ef7d', '#004d40',
            '#00796b', '#2e7d32', '#66bb6a', '#43a047', '#1b5e20'
        ],
        pastel: [
            '#ffb3ba', '#ffdfba', '#ffffba', '#baffc9', '#bae1ff',
            '#e8c5ff', '#ffc6ff', '#ffd6a5', '#caffbf', '#9bf6ff'
        ],
        vaporwave: [
            '#ff71ce', '#01cdfe', '#05ffa1', '#b967ff', '#fffb96',
            '#ff1493', '#00ffff', '#9400d3', '#ff69b4', '#7b68ee'
        ],
        indigo: [
            '#4f46e5', '#6366f1', '#818cf8', '#a5b4fc', '#c7d2fe',
            '#312e81', '#3730a3', '#1e1b4b', '#4338ca', '#2563eb'
        ],
        matrix: [
            '#00ff41', '#008f11', '#003b00', '#00ff66', '#55ff55',
            '#00bb2d', '#004d00', '#22ff22', '#00ee00', '#117711'
        ],
        monochrome: [
            '#1f2328', '#2d333b', '#373e47', '#444c56', '#545d68',
            '#636e7b', '#768390', '#8b949e', '#adbac7', '#cdd9e5'
        ],
        white: [
            '#ffffff', '#ffffff', '#ffffff', '#ffffff', '#ffffff',
            '#ffffff', '#ffffff', '#ffffff', '#ffffff', '#ffffff'
        ],
        custom: [
            '#0f62fe', '#8a3ffc', '#ee538b', '#009d9a', '#f1c40f'
        ]
    };

    function hexToRgb(hex) {
        let clean = (hex || '#ffffff').replace('#', '');
        if (clean.length === 3) {
            clean = clean.split('').map(c => c + c).join('');
        }
        const num = parseInt(clean, 16);
        return {
            r: (num >> 16) & 255,
            g: (num >> 8) & 255,
            b: num & 255
        };
    }

    function rgbToHex(r, g, b) {
        return '#' + [r, g, b].map(x => {
            const hex = Math.max(0, Math.min(255, Math.round(x))).toString(16);
            return hex.length === 1 ? '0' + hex : hex;
        }).join('');
    }

    function getPalette(config) {
        if (config.colorPalette === 'custom' && config.customColors && config.customColors.length > 0) {
            return config.customColors;
        }
        return Palettes[config.colorPalette] || Palettes.carbon;
    }

    function computePointColor(point, index, points, config, width, height) {
        const palette = getPalette(config);
        const distMode = config.colorDistribution || 'cycle';

        if (distMode === 'x-gradient') {
            const t = Math.max(0, Math.min(1, point.x / width));
            const idx = Math.min(palette.length - 1, Math.floor(t * palette.length));
            return palette[idx];
        } else if (distMode === 'y-gradient') {
            const t = Math.max(0, Math.min(1, point.y / height));
            const idx = Math.min(palette.length - 1, Math.floor(t * palette.length));
            return palette[idx];
        } else if (distMode === 'radial') {
            const cx = width / 2;
            const cy = height / 2;
            const maxDist = Math.hypot(cx, cy);
            const dist = Math.hypot(point.x - cx, point.y - cy);
            const t = Math.max(0, Math.min(1, dist / maxDist));
            const idx = Math.min(palette.length - 1, Math.floor(t * palette.length));
            return palette[idx];
        } else if (distMode === 'random') {
            const hash = Math.sin((point.id || index) * 127.1 + 311.7) * 43758.5453;
            const rand = Math.abs(hash - Math.floor(hash));
            const idx = Math.floor(rand * palette.length);
            return palette[idx];
        } else {
            // Default cycle
            return palette[index % palette.length];
        }
    }

    function render(ctx, points, config, width, height, hoveredPoint = null, selectedPoint = null) {
        if (!points || points.length === 0) return;

        ctx.clearRect(0, 0, width, height);

        const renderMode = config.renderMode || 'polygon';

        if (renderMode === 'worley' || config.metric !== 'euclidean') {
            // Pixel-based shader rendering for arbitrary distance metrics & Worley noise
            renderPixelVoronoi(ctx, points, config, width, height);
        } else {
            // High-speed Exact Polygon Rendering
            renderPolygonVoronoi(ctx, points, config, width, height);
        }

        // Overlay: Delaunay Triangulation Dual Mesh
        if (config.showDelaunay && points.length >= 3) {
            renderDelaunay(ctx, points, width, height, config);
        }

        // Overlay: Cell Centroids
        if (config.showCentroids) {
            renderCentroids(ctx, points, config, width, height);
        }

        // Overlay: Seed Points
        if (config.showPoints) {
            renderSeedPoints(ctx, points, config, hoveredPoint, selectedPoint);
        }
    }

    // Exact Polygon Voronoi Rendering
    function renderPolygonVoronoi(ctx, points, config, width, height) {
        const cells = VoronoiMath.computeVoronoiCells(points, width, height);
        const insetFactor = config.cellInset ? (1.0 - config.cellInset * 0.15) : 1.0;

        for (let i = 0; i < cells.length; i++) {
            const cell = cells[i];
            const poly = cell.polygon;
            if (!poly || poly.length < 3) continue;

            const baseColor = points[i].color || computePointColor(points[i], i, points, config, width, height);

            ctx.save();
            ctx.beginPath();

            // Inset geometry if requested
            if (insetFactor < 0.999 && cell.centroid) {
                const cx = cell.centroid.x;
                const cy = cell.centroid.y;
                for (let j = 0; j < poly.length; j++) {
                    const px = cx + (poly[j].x - cx) * insetFactor;
                    const py = cy + (poly[j].y - cy) * insetFactor;
                    if (j === 0) ctx.moveTo(px, py);
                    else ctx.lineTo(px, py);
                }
            } else {
                ctx.moveTo(poly[0].x, poly[0].y);
                for (let j = 1; j < poly.length; j++) {
                    ctx.lineTo(poly[j].x, poly[j].y);
                }
            }
            ctx.closePath();

            // Shading style
            if (config.renderMode === 'shaded') {
                const site = cell.site;
                const radius = Math.max(width, height) * 0.35;
                const grad = ctx.createRadialGradient(site.x, site.y, 2, site.x, site.y, radius);
                const rgb = hexToRgb(baseColor);
                const isWhite = (rgb.r > 240 && rgb.g > 240 && rgb.b > 240);

                if (isWhite) {
                    grad.addColorStop(0, '#ffffff');
                    grad.addColorStop(0.6, '#f1f5f9');
                    grad.addColorStop(1, '#cbd5e1');
                } else {
                    const lightRgb = {
                        r: Math.min(255, rgb.r + 60),
                        g: Math.min(255, rgb.g + 60),
                        b: Math.min(255, rgb.b + 60)
                    };
                    const darkRgb = {
                        r: Math.max(0, rgb.r - 70),
                        g: Math.max(0, rgb.g - 70),
                        b: Math.max(0, rgb.b - 70)
                    };
                    grad.addColorStop(0, `rgb(${lightRgb.r}, ${lightRgb.g}, ${lightRgb.b})`);
                    grad.addColorStop(0.5, `rgb(${rgb.r}, ${rgb.g}, ${rgb.b})`);
                    grad.addColorStop(1, `rgb(${darkRgb.r}, ${darkRgb.g}, ${darkRgb.b})`);
                }
                ctx.fillStyle = grad;
                ctx.fill();
            } else if (config.renderMode === 'contours') {
                ctx.fillStyle = baseColor;
                ctx.fill();

                // Draw distance contour rings inside polygon
                ctx.clip();
                const isLight = config.colorPalette === 'white';
                ctx.strokeStyle = isLight ? 'rgba(0, 0, 0, 0.25)' : 'rgba(255, 255, 255, 0.25)';
                ctx.lineWidth = 1.2;
                const site = cell.site;
                const maxR = Math.max(width, height);
                const step = config.isoDensity ? Math.max(8, 40 - config.isoDensity * 2) : 18;
                for (let r = step; r < maxR; r += step) {
                    ctx.beginPath();
                    ctx.arc(site.x, site.y, r, 0, Math.PI * 2);
                    ctx.stroke();
                }
            } else {
                // Flat polygon fill
                ctx.fillStyle = baseColor;
                ctx.fill();
            }

            // Cell borders
            if (config.borderThickness > 0) {
                ctx.strokeStyle = config.borderColor || '#000000';
                ctx.lineWidth = config.borderThickness;
                ctx.lineJoin = 'round';
                ctx.stroke();
            }

            ctx.restore();
        }
    }

    // Pixel-Field Worley & Non-Euclidean Distance Shader
    function renderPixelVoronoi(ctx, points, config, width, height) {
        const step = points.length > 80 ? 4 : (points.length > 40 ? 3 : 2);
        const imgData = ctx.createImageData(width, height);
        const data = imgData.data;

        const metric = config.metric || 'euclidean';
        const pVal = config.minkowskiP || 3.0;
        const isWorley = config.renderMode === 'worley';

        const pointColors = points.map((pt, i) => {
            const hex = pt.color || computePointColor(pt, i, points, config, width, height);
            return hexToRgb(hex);
        });

        const n = points.length;

        for (let y = 0; y < height; y += step) {
            for (let x = 0; x < width; x += step) {
                let d1 = Infinity;
                let d2 = Infinity;
                let c1 = 0;

                for (let i = 0; i < n; i++) {
                    const pt = points[i];
                    const dist = VoronoiMath.getDistance(x, y, pt.x, pt.y, metric, pVal);

                    if (dist < d1) {
                        d2 = d1;
                        d1 = dist;
                        c1 = i;
                    } else if (dist < d2) {
                        d2 = dist;
                    }
                }

                let r, g, b;

                if (isWorley) {
                    const diff = Math.min(255, Math.max(0, (d2 - d1) * 3.5));
                    const base = pointColors[c1];
                    const factor = diff / 255;
                    r = Math.round(base.r * factor);
                    g = Math.round(base.g * factor);
                    b = Math.round(base.b * factor);
                } else if (config.renderMode === 'contours') {
                    const base = pointColors[c1];
                    const ring = Math.sin(d1 * 0.15) > 0.85 ? 255 : 0;
                    r = Math.min(255, base.r + ring * 0.4);
                    g = Math.min(255, base.g + ring * 0.4);
                    b = Math.min(255, base.b + ring * 0.4);
                } else {
                    const base = pointColors[c1];
                    const shade = config.renderMode === 'shaded' ? Math.max(0.3, 1.0 - (d1 / (width * 0.4))) : 1.0;
                    r = Math.round(base.r * shade);
                    g = Math.round(base.g * shade);
                    b = Math.round(base.b * shade);
                }

                for (let sy = 0; sy < step && (y + sy) < height; sy++) {
                    for (let sx = 0; sx < step && (x + sx) < width; sx++) {
                        const idx = ((y + sy) * width + (x + sx)) * 4;
                        data[idx] = r;
                        data[idx + 1] = g;
                        data[idx + 2] = b;
                        data[idx + 3] = 255;
                    }
                }
            }
        }

        ctx.putImageData(imgData, 0, 0);
    }

    function renderDelaunay(ctx, points, width, height, config) {
        const { edges } = VoronoiMath.delaunayTriangulate(points, width, height);
        ctx.save();
        const isLight = config && config.colorPalette === 'white';
        ctx.strokeStyle = isLight ? 'rgba(0, 0, 0, 0.45)' : 'rgba(255, 255, 255, 0.35)';
        ctx.lineWidth = 1.0;
        ctx.setLineDash([4, 4]);

        for (let edge of edges) {
            ctx.beginPath();
            ctx.moveTo(edge.p1.x, edge.p1.y);
            ctx.lineTo(edge.p2.x, edge.p2.y);
            ctx.stroke();
        }
        ctx.restore();
    }

    function renderCentroids(ctx, points, config, width, height) {
        const cells = VoronoiMath.computeVoronoiCells(points, width, height);
        ctx.save();
        ctx.fillStyle = '#f1c40f';
        ctx.strokeStyle = '#000000';
        ctx.lineWidth = 1.5;

        for (let cell of cells) {
            if (!cell.centroid) continue;
            ctx.beginPath();
            ctx.arc(cell.centroid.x, cell.centroid.y, 3.5, 0, Math.PI * 2);
            ctx.fill();
            ctx.stroke();

            ctx.beginPath();
            ctx.strokeStyle = 'rgba(241, 196, 15, 0.6)';
            ctx.setLineDash([2, 2]);
            ctx.moveTo(cell.site.x, cell.site.y);
            ctx.lineTo(cell.centroid.x, cell.centroid.y);
            ctx.stroke();
        }
        ctx.restore();
    }

    function renderSeedPoints(ctx, points, config, hoveredPoint, selectedPoint) {
        const radius = config.pointSize || 4.5;
        const isWhitePalette = config.colorPalette === 'white';
        const defaultPointFill = isWhitePalette ? '#161616' : '#ffffff';
        const defaultPointStroke = isWhitePalette ? '#ffffff' : '#161616';

        for (let i = 0; i < points.length; i++) {
            const p = points[i];
            const isHovered = hoveredPoint && hoveredPoint === p;
            const isSelected = selectedPoint && selectedPoint === p;

            ctx.save();

            if (isHovered || isSelected) {
                ctx.beginPath();
                ctx.arc(p.x, p.y, radius + 6, 0, Math.PI * 2);
                ctx.fillStyle = isSelected ? 'rgba(15, 98, 254, 0.4)' : (isWhitePalette ? 'rgba(0, 0, 0, 0.25)' : 'rgba(255, 255, 255, 0.4)');
                ctx.fill();
                ctx.strokeStyle = isSelected ? '#0f62fe' : (isWhitePalette ? '#000000' : '#ffffff');
                ctx.lineWidth = 2;
                ctx.stroke();
            }

            ctx.beginPath();
            ctx.arc(p.x, p.y, radius, 0, Math.PI * 2);
            ctx.fillStyle = isSelected ? '#0f62fe' : defaultPointFill;
            ctx.fill();
            ctx.strokeStyle = isSelected ? '#ffffff' : defaultPointStroke;
            ctx.lineWidth = 1.5;
            ctx.stroke();

            ctx.restore();
        }
    }

    // Export to Scalable Vector Graphics (SVG)
    function exportSVG(points, config, width, height) {
        const cells = VoronoiMath.computeVoronoiCells(points, width, height);

        const isWhite = config.colorPalette === 'white';
        let svg = `<?xml version="1.0" encoding="UTF-8"?>\n`;
        svg += `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${width} ${height}" width="${width}" height="${height}">\n`;
        svg += `  <rect width="${width}" height="${height}" fill="${isWhite ? '#ffffff' : '#161616'}"/>\n`;

        // Render Voronoi Cells
        svg += `  <g id="voronoi-cells">\n`;
        for (let i = 0; i < cells.length; i++) {
            const cell = cells[i];
            const poly = cell.polygon;
            if (!poly || poly.length < 3) continue;

            const color = points[i].color || computePointColor(points[i], i, points, config, width, height);
            const pointsStr = poly.map(pt => `${pt.x.toFixed(2)},${pt.y.toFixed(2)}`).join(' ');
            const strokeColor = config.borderColor || '#000000';
            const strokeWidth = config.borderThickness || 0;

            svg += `    <polygon points="${pointsStr}" fill="${color}" stroke="${strokeColor}" stroke-width="${strokeWidth}" stroke-linejoin="round"/>\n`;
        }
        svg += `  </g>\n`;

        // Delaunay overlay
        if (config.showDelaunay && points.length >= 3) {
            const { edges } = VoronoiMath.delaunayTriangulate(points, width, height);
            svg += `  <g id="delaunay-edges" stroke="rgba(255,255,255,0.4)" stroke-width="1" stroke-dasharray="4,4">\n`;
            for (let edge of edges) {
                svg += `    <line x1="${edge.p1.x.toFixed(2)}" y1="${edge.p1.y.toFixed(2)}" x2="${edge.p2.x.toFixed(2)}" y2="${edge.p2.y.toFixed(2)}"/>\n`;
            }
            svg += `  </g>\n`;
        }

        // Seed points
        if (config.showPoints) {
            svg += `  <g id="seed-points">\n`;
            const r = config.pointSize || 4.5;
            const ptFill = isWhite ? '#161616' : '#ffffff';
            const ptStroke = isWhite ? '#ffffff' : '#161616';
            for (let pt of points) {
                svg += `    <circle cx="${pt.x.toFixed(2)}" cy="${pt.y.toFixed(2)}" r="${r}" fill="${ptFill}" stroke="${ptStroke}" stroke-width="1.5"/>\n`;
            }
            svg += `  </g>\n`;
        }

        svg += `</svg>`;
        return svg;
    }

    return {
        Palettes,
        getPalette,
        computePointColor,
        render,
        exportSVG
    };
})();
