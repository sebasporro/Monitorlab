/**
 * Hyperbolic Poincaré Disk Visualizer Studio Controller
 * Interactive non-Euclidean geometry, Schläfli {p,q} controls, Möbius dragging,
 * 13 palettes with Pure White mode, and Liberty REST integration.
 */

document.addEventListener('DOMContentLoaded', () => {

    const Palettes = [
        { id: 'white', name: 'Pure White (Minimal)' },
        { id: 'carbon', name: 'IBM Carbon' },
        { id: 'escher', name: 'Escher Classic (Woodcut)' },
        { id: 'neon', name: 'Cyberpunk Neon' },
        { id: 'emerald', name: 'Emerald Forest' },
        { id: 'sunset', name: 'Sunset Magma' },
        { id: 'aurora', name: 'Aurora Borealis' },
        { id: 'deepspace', name: 'Deep Space Nebula' },
        { id: 'vaporwave', name: 'Vaporwave Synth' },
        { id: 'monochrome', name: 'Monochrome Slate' },
        { id: 'custom', name: 'Custom Studio' }
    ];

    const state = {
        p: 6,
        q: 4,
        maxDepth: 4,
        renderMode: 'filled', // 'filled', 'wireframe', 'dual', 'escher', 'heatmap'
        colorPalette: 'escher',
        customColors: ['#0f62fe', '#8a3ffc', '#ee538b', '#009d9a', '#f1c40f'],
        borderColor: '#000000',
        borderThickness: 1.5,
        showBoundaryCircle: true,
        showVertices: false,
        showDualMesh: false,
        showDistanceRings: false,
        isAutoRotating: true,
        autoRotateSpeed: 0.2,
        rotation: 0,
        // Möbius translation parameter a in unit disk
        panA: new PoincareMath.Complex(0, 0),
        polygons: [],
        isDragging: false,
        dragStart: { x: 0, y: 0 },
        dragStartA: new PoincareMath.Complex(0, 0),
        fps: 60,
        lastFrameTime: performance.now(),
        presets: []
    };

    const canvas = document.getElementById('poincare-canvas');
    const ctx = canvas.getContext('2d');
    const canvasContainer = document.getElementById('canvas-container');

    function resizeCanvas() {
        if (!canvasContainer) return;
        const width = canvasContainer.clientWidth;
        const height = canvasContainer.clientHeight;
        if (width && height) {
            canvas.width = width * window.devicePixelRatio;
            canvas.height = height * window.devicePixelRatio;
            ctx.scale(window.devicePixelRatio, window.devicePixelRatio);
        }
    }

    window.addEventListener('resize', resizeCanvas);
    resizeCanvas();

    // Check Open Liberty server status
    async function checkServer() {
        const badge = document.getElementById('server-badge');
        const infoText = document.getElementById('server-info-text');

        try {
            const res = await fetch('api/info');
            if (res.ok) {
                const data = await res.json();
                if (badge) {
                    badge.className = 'status-badge online';
                    badge.textContent = 'Online';
                }
                if (infoText) {
                    infoText.textContent = `${data.appServer} | ${data.javaVersion}`;
                }
            } else {
                throw new Error('API error');
            }
        } catch (err) {
            if (badge) {
                badge.className = 'status-badge offline';
                badge.textContent = 'Standalone';
            }
            if (infoText) {
                infoText.textContent = 'Open Liberty (Client Non-Euclidean Engine)';
            }
        }
    }

    checkServer();
    setInterval(checkServer, 10000);

    // Rebuild Tessellation
    function rebuildTessellation() {
        if (!PoincareMath.isHyperbolic(state.p, state.q)) {
            const warning = document.getElementById('hyperbolic-warning');
            if (warning) warning.style.display = 'block';
            state.polygons = [];
            return;
        }

        const warning = document.getElementById('hyperbolic-warning');
        if (warning) warning.style.display = 'none';

        state.polygons = PoincareMath.generateTessellation(state.p, state.q, state.maxDepth);

        const countEl = document.getElementById('stat-poly-count');
        if (countEl) countEl.textContent = `${state.polygons.length} tiles`;

        const curEl = document.getElementById('stat-curvature');
        if (curEl) {
            const val = (state.p - 2) * (state.q - 2) - 4;
            curEl.textContent = `H² (k=-1, δ=${val})`;
        }
    }

    // Load Presets from Liberty REST API
    async function loadPresets() {
        const select = document.getElementById('preset-select');
        try {
            const res = await fetch('api/poincare/presets');
            if (res.ok) {
                state.presets = await res.json();
            } else {
                throw new Error('Fallback to local presets');
            }
        } catch (e) {
            state.presets = [
                { id: 'escher-hexagonal', name: 'Escher Circle Limit IV ({6, 4})', p: 6, q: 4, maxDepth: 4, colorPalette: 'escher', renderMode: 'filled', borderThickness: 1.5, borderColor: '#000000' },
                { id: 'klein-quartic', name: 'Klein Quartic Heptagram ({3, 7})', p: 3, q: 7, maxDepth: 5, colorPalette: 'carbon', renderMode: 'filled', borderThickness: 1.2, borderColor: '#000000' },
                { id: 'heptagonal-tessellation', name: 'Heptagonal Grid ({7, 3})', p: 7, q: 3, maxDepth: 4, colorPalette: 'neon', renderMode: 'filled', borderThickness: 1.5, borderColor: '#00f0ff' },
                { id: 'escher-octagonal', name: 'Escher Circle Limit III ({8, 3})', p: 8, q: 3, maxDepth: 4, colorPalette: 'sunset', renderMode: 'filled', borderThickness: 1.5, borderColor: '#161616' },
                { id: 'pentagonal-order5', name: 'Pentagonal Crystal ({5, 4})', p: 5, q: 4, maxDepth: 4, colorPalette: 'emerald', renderMode: 'filled', borderThickness: 1.5, borderColor: '#000000' },
                { id: 'self-dual-pentagon', name: 'Self-Dual Pentagons ({5, 5})', p: 5, q: 5, maxDepth: 4, colorPalette: 'aurora', renderMode: 'filled', borderThickness: 1.8, borderColor: '#000000' },
                { id: 'minimalist-white-poincare', name: 'Pure White Minimalist ({7, 3})', p: 7, q: 3, maxDepth: 4, colorPalette: 'white', renderMode: 'filled', borderThickness: 2.0, borderColor: '#000000' }
            ];
        }

        if (select) {
            select.innerHTML = '<option value="">-- Choose Non-Euclidean Preset --</option>';
            state.presets.forEach(p => {
                const opt = document.createElement('option');
                opt.value = p.id;
                opt.textContent = `${p.name}`;
                select.appendChild(opt);
            });
        }
    }

    loadPresets();

    function applyPreset(presetId) {
        const p = state.presets.find(item => item.id === presetId);
        if (!p) return;

        state.p = p.p;
        state.q = p.q;
        state.maxDepth = p.maxDepth;
        if (p.colorPalette) state.colorPalette = p.colorPalette;
        if (p.renderMode) state.renderMode = p.renderMode;
        if (p.borderThickness) state.borderThickness = p.borderThickness;
        if (p.borderColor) state.borderColor = p.borderColor;

        state.rotation = 0;
        state.panA = new PoincareMath.Complex(0, 0);

        updateUIFromState();
        rebuildTessellation();
    }

    function updateUIFromState() {
        const pInput = document.getElementById('p-sides');
        const pVal = document.getElementById('p-val');
        const qInput = document.getElementById('q-vertices');
        const qVal = document.getElementById('q-val');
        const depthInput = document.getElementById('max-depth');
        const depthVal = document.getElementById('depth-val');
        const renderModeSelect = document.getElementById('render-mode-select');
        const borderThicknessInput = document.getElementById('border-thickness');
        const borderThicknessVal = document.getElementById('border-thickness-val');
        const borderColorInput = document.getElementById('border-color');

        if (pInput) pInput.value = state.p;
        if (pVal) pVal.textContent = state.p;
        if (qInput) qInput.value = state.q;
        if (qVal) qVal.textContent = state.q;
        if (depthInput) depthInput.value = state.maxDepth;
        if (depthVal) depthVal.textContent = state.maxDepth;
        if (renderModeSelect) renderModeSelect.value = state.renderMode;
        if (borderThicknessInput) borderThicknessInput.value = state.borderThickness;
        if (borderThicknessVal) borderThicknessVal.textContent = `${state.borderThickness}px`;
        if (borderColorInput) borderColorInput.value = state.borderColor;

        document.querySelectorAll('.palette-swatch-item').forEach(el => {
            el.classList.toggle('active', el.dataset.palette === state.colorPalette);
        });

        const customGroup = document.getElementById('custom-palette-group');
        if (customGroup) {
            customGroup.style.display = state.colorPalette === 'custom' ? 'block' : 'none';
        }
    }

    // Color Swatches
    function getPaletteColors(paletteId) {
        switch (paletteId) {
            case 'white':
                return ['#ffffff', '#f4f5f7', '#ffffff', '#e8ebef'];
            case 'carbon':
                return ['#0f62fe', '#8a3ffc', '#ee538b', '#009d9a', '#0043ce'];
            case 'escher':
                return ['#e8dcc4', '#1f2421', '#8c2d19', '#3b5a70'];
            case 'neon':
                return ['#ff007f', '#00f0ff', '#7928ca', '#00ff88'];
            case 'emerald':
                return ['#007a4d', '#24a148', '#004d32', '#6fdc8c'];
            case 'sunset':
                return ['#fa4d56', '#ff832b', '#ba1b23', '#f1c21b'];
            case 'aurora':
                return ['#009d9a', '#00d7b0', '#1192e8', '#9ef0f0'];
            case 'deepspace':
                return ['#121629', '#4527a0', '#283593', '#00b0ff'];
            case 'vaporwave':
                return ['#ff71ce', '#01cdfe', '#05ffa1', '#b967ff'];
            case 'monochrome':
                return ['#262626', '#525252', '#8d8d8d', '#c6c6c6'];
            case 'custom':
                return state.customColors;
            default:
                return ['#0f62fe', '#8a3ffc', '#ee538b', '#009d9a'];
        }
    }

    function initPalettes() {
        const list = document.getElementById('palette-swatch-list');
        if (!list) return;

        list.innerHTML = '';
        Palettes.forEach(pal => {
            const item = document.createElement('div');
            item.className = `palette-swatch-item ${pal.id === state.colorPalette ? 'active' : ''}`;
            item.dataset.palette = pal.id;

            const name = document.createElement('span');
            name.className = 'palette-swatch-name';
            name.textContent = pal.name;

            const strip = document.createElement('div');
            strip.className = 'swatch-strip';

            const colors = getPaletteColors(pal.id);
            colors.slice(0, 5).forEach(c => {
                const dot = document.createElement('div');
                dot.className = 'swatch-color';
                dot.style.backgroundColor = c;
                strip.appendChild(dot);
            });

            item.appendChild(name);
            item.appendChild(strip);

            item.addEventListener('click', () => {
                state.colorPalette = pal.id;
                document.querySelectorAll('.palette-swatch-item').forEach(el => el.classList.remove('active'));
                item.classList.add('active');

                const nameEl = document.getElementById('active-palette-name');
                if (nameEl) nameEl.textContent = pal.name;

                const customGroup = document.getElementById('custom-palette-group');
                if (customGroup) {
                    customGroup.style.display = pal.id === 'custom' ? 'block' : 'none';
                }
            });

            list.appendChild(item);
        });
    }

    initPalettes();

    // UI Bindings
    const presetSelect = document.getElementById('preset-select');
    if (presetSelect) {
        presetSelect.addEventListener('change', (e) => {
            if (e.target.value) applyPreset(e.target.value);
        });
    }

    // p slider
    const pSlider = document.getElementById('p-sides');
    const pVal = document.getElementById('p-val');
    if (pSlider) {
        pSlider.addEventListener('input', (e) => {
            state.p = parseInt(e.target.value, 10);
            if (pVal) pVal.textContent = state.p;
            rebuildTessellation();
        });
    }

    // q slider
    const qSlider = document.getElementById('q-vertices');
    const qVal = document.getElementById('q-val');
    if (qSlider) {
        qSlider.addEventListener('input', (e) => {
            state.q = parseInt(e.target.value, 10);
            if (qVal) qVal.textContent = state.q;
            rebuildTessellation();
        });
    }

    // Depth slider
    const depthSlider = document.getElementById('max-depth');
    const depthVal = document.getElementById('depth-val');
    if (depthSlider) {
        depthSlider.addEventListener('input', (e) => {
            state.maxDepth = parseInt(e.target.value, 10);
            if (depthVal) depthVal.textContent = state.maxDepth;
            rebuildTessellation();
        });
    }

    // Render mode
    const renderModeSelect = document.getElementById('render-mode-select');
    if (renderModeSelect) {
        renderModeSelect.addEventListener('change', (e) => {
            state.renderMode = e.target.value;
        });
    }

    // Pure white mode button
    const btnWhite = document.getElementById('btn-white-mode');
    if (btnWhite) {
        btnWhite.addEventListener('click', () => {
            state.colorPalette = 'white';
            state.renderMode = 'filled';
            state.borderColor = '#000000';
            state.borderThickness = 2.0;
            updateUIFromState();
        });
    }

    // Border thickness & color
    const borderThicknessSlider = document.getElementById('border-thickness');
    const borderThicknessVal = document.getElementById('border-thickness-val');
    if (borderThicknessSlider) {
        borderThicknessSlider.addEventListener('input', (e) => {
            state.borderThickness = parseFloat(e.target.value);
            if (borderThicknessVal) borderThicknessVal.textContent = `${state.borderThickness}px`;
        });
    }

    const borderColorInput = document.getElementById('border-color');
    if (borderColorInput) {
        borderColorInput.addEventListener('input', (e) => {
            state.borderColor = e.target.value;
        });
    }

    // Quick line color buttons
    document.querySelectorAll('.btn-color-dot').forEach(btn => {
        btn.addEventListener('click', () => {
            const color = btn.dataset.color;
            if (color) {
                state.borderColor = color;
                if (borderColorInput) borderColorInput.value = color;
                document.querySelectorAll('.btn-color-dot').forEach(b => b.classList.remove('active'));
                btn.classList.add('active');
            }
        });
    });

    // Toggles
    const showBoundaryCheck = document.getElementById('show-boundary');
    if (showBoundaryCheck) {
        showBoundaryCheck.addEventListener('change', (e) => {
            state.showBoundaryCircle = e.target.checked;
        });
    }

    const showVerticesCheck = document.getElementById('show-vertices');
    if (showVerticesCheck) {
        showVerticesCheck.addEventListener('change', (e) => {
            state.showVertices = e.target.checked;
        });
    }

    const showDualCheck = document.getElementById('show-dual');
    if (showDualCheck) {
        showDualCheck.addEventListener('change', (e) => {
            state.showDualMesh = e.target.checked;
        });
    }

    const showRingsCheck = document.getElementById('show-rings');
    if (showRingsCheck) {
        showRingsCheck.addEventListener('change', (e) => {
            state.showDistanceRings = e.target.checked;
        });
    }

    const autoRotateCheck = document.getElementById('auto-rotate');
    if (autoRotateCheck) {
        autoRotateCheck.addEventListener('change', (e) => {
            state.isAutoRotating = e.target.checked;
        });
    }

    const btnResetView = document.getElementById('btn-reset-view');
    if (btnResetView) {
        btnResetView.addEventListener('click', () => {
            state.rotation = 0;
            state.panA = new PoincareMath.Complex(0, 0);
        });
    }

    // Custom Colors Randomize
    const btnRandomCustom = document.getElementById('btn-random-custom-colors');
    if (btnRandomCustom) {
        btnRandomCustom.addEventListener('click', () => {
            const baseHue = Math.floor(Math.random() * 360);
            state.customColors = [0, 60, 140, 210, 290].map(offset => {
                const h = (baseHue + offset) % 360;
                return hslToHex(h, 85, 55);
            });
            for (let i = 1; i <= 5; i++) {
                const el = document.getElementById(`custom-color-${i}`);
                if (el) el.value = state.customColors[i - 1];
            }
            initPalettes();
        });
    }

    for (let i = 1; i <= 5; i++) {
        const picker = document.getElementById(`custom-color-${i}`);
        if (picker) {
            picker.addEventListener('input', (e) => {
                state.customColors[i - 1] = e.target.value;
                initPalettes();
            });
        }
    }

    function hslToHex(h, s, l) {
        l /= 100;
        const a = s * Math.min(l, 1 - l) / 100;
        const f = n => {
            const k = (n + h / 30) % 12;
            const color = l - a * Math.max(Math.min(k - 3, 9 - k, 1), -1);
            return Math.round(255 * color).toString(16).padStart(2, '0');
        };
        return `#${f(0)}${f(8)}${f(4)}`;
    }

    // Export PNG
    const btnExportPng = document.getElementById('btn-export-png');
    if (btnExportPng) {
        btnExportPng.addEventListener('click', () => {
            const link = document.createElement('a');
            link.download = `poincare-disk-${state.p}-${state.q}-${Date.now()}.png`;
            link.href = canvas.toDataURL('image/png');
            link.click();
        });
    }

    // Export SVG
    const btnExportSvg = document.getElementById('btn-export-svg');
    if (btnExportSvg) {
        btnExportSvg.addEventListener('click', exportSvg);
    }

    function exportSvg() {
        const width = 1200;
        const height = 1200;
        const cx = width / 2;
        const cy = height / 2;
        const radius = width * 0.46;

        let svg = `<?xml version="1.0" encoding="UTF-8"?>
<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${width} ${height}" width="${width}" height="${height}">
  <defs>
    <radialGradient id="diskBg" cx="50%" cy="50%" r="50%">
      <stop offset="0%" stop-color="#12161a" />
      <stop offset="90%" stop-color="#0b0e11" />
      <stop offset="100%" stop-color="#000000" />
    </radialGradient>
    <clipPath id="diskClip">
      <circle cx="${cx}" cy="${cy}" r="${radius}" />
    </clipPath>
  </defs>

  <rect width="${width}" height="${height}" fill="#0f1215" />
  <circle cx="${cx}" cy="${cy}" r="${radius}" fill="url(#diskBg)" stroke="${state.borderColor}" stroke-width="${state.borderThickness * 2}" />

  <g clip-path="url(#diskClip)">
`;

        const colors = getPaletteColors(state.colorPalette);
        const mobius = new PoincareMath.Mobius(state.panA, state.rotation);

        state.polygons.forEach((poly, polyIdx) => {
            const transformedVerts = poly.vertices.map(v => mobius.apply(v));
            let d = '';

            for (let i = 0; i < state.p; i++) {
                const z1 = transformedVerts[i];
                const z2 = transformedVerts[(i + 1) % state.p];

                const s1x = cx + z1.re * radius;
                const s1y = cy + z1.im * radius;
                const s2x = cx + z2.re * radius;
                const s2y = cy + z2.im * radius;

                if (i === 0) d += `M ${s1x.toFixed(2)} ${s1y.toFixed(2)} `;

                const geo = PoincareMath.getGeodesicCircle(z1, z2);
                if (geo.isLine) {
                    d += `L ${s2x.toFixed(2)} ${s2y.toFixed(2)} `;
                } else {
                    const circleRadius = geo.radius * radius;
                    // SVG large-arc and sweep flags
                    const cross = (z1.re * z2.im - z1.im * z2.re);
                    const sweep = cross > 0 ? 0 : 1;
                    d += `A ${circleRadius.toFixed(2)} ${circleRadius.toFixed(2)} 0 0 ${sweep} ${s2x.toFixed(2)} ${s2y.toFixed(2)} `;
                }
            }

            d += 'Z';
            const fillColor = state.renderMode === 'wireframe' ? 'none' : colors[polyIdx % colors.length];
            svg += `    <path d="${d}" fill="${fillColor}" stroke="${state.borderColor}" stroke-width="${state.borderThickness}" fill-opacity="${state.renderMode === 'wireframe' ? 0 : 0.85}" />\n`;
        });

        svg += `  </g>
  <circle cx="${cx}" cy="${cy}" r="${radius}" fill="none" stroke="${state.borderColor}" stroke-width="${state.borderThickness * 2}" />
</svg>`;

        const blob = new Blob([svg], { type: 'image/svg+xml;charset=utf-8' });
        const url = URL.createObjectURL(blob);
        const link = document.createElement('a');
        link.download = `poincare-disk-${state.p}-${state.q}.svg`;
        link.href = url;
        link.click();
        URL.revokeObjectURL(url);
    }

    // Mouse Panning with Möbius Transformation
    function screenToDisk(clientX, clientY) {
        const rect = canvas.getBoundingClientRect();
        const displayW = rect.width;
        const displayH = rect.height;
        const cx = displayW / 2;
        const cy = displayH / 2;
        const diskRadius = Math.min(displayW, displayH) * 0.44;

        const x = (clientX - rect.left - cx) / diskRadius;
        const y = (clientY - rect.top - cy) / diskRadius;
        return new PoincareMath.Complex(x, y);
    }

    canvas.addEventListener('mousedown', (e) => {
        state.isDragging = true;
        state.dragStart = { x: e.clientX, y: e.clientY };
        state.dragStartA = state.panA;
    });

    window.addEventListener('mousemove', (e) => {
        if (!state.isDragging) return;
        const rect = canvas.getBoundingClientRect();
        const diskRadius = Math.min(rect.width, rect.height) * 0.44;

        const dx = (e.clientX - state.dragStart.x) / diskRadius;
        const dy = (e.clientY - state.dragStart.y) / diskRadius;

        // Apply smooth hyperbolic translation
        const newRe = Math.max(-0.95, Math.min(0.95, state.dragStartA.re - dx * 0.6));
        const newIm = Math.max(-0.95, Math.min(0.95, state.dragStartA.im - dy * 0.6));
        const newA = new PoincareMath.Complex(newRe, newIm);

        if (newA.abs() < 0.95) {
            state.panA = newA;
        }
    });

    window.addEventListener('mouseup', () => {
        state.isDragging = false;
    });

    // Touch support
    canvas.addEventListener('touchstart', (e) => {
        if (e.touches.length > 0) {
            state.isDragging = true;
            state.dragStart = { x: e.touches[0].clientX, y: e.touches[0].clientY };
            state.dragStartA = state.panA;
            e.preventDefault();
        }
    }, { passive: false });

    canvas.addEventListener('touchmove', (e) => {
        if (state.isDragging && e.touches.length > 0) {
            const rect = canvas.getBoundingClientRect();
            const diskRadius = Math.min(rect.width, rect.height) * 0.44;

            const dx = (e.touches[0].clientX - state.dragStart.x) / diskRadius;
            const dy = (e.touches[0].clientY - state.dragStart.y) / diskRadius;

            const newRe = Math.max(-0.95, Math.min(0.95, state.dragStartA.re - dx * 0.6));
            const newIm = Math.max(-0.95, Math.min(0.95, state.dragStartA.im - dy * 0.6));
            const newA = new PoincareMath.Complex(newRe, newIm);

            if (newA.abs() < 0.95) {
                state.panA = newA;
            }
            e.preventDefault();
        }
    }, { passive: false });

    window.addEventListener('touchend', () => {
        state.isDragging = false;
    });

    // Render Canvas Loop
    function render() {
        const rect = canvas.getBoundingClientRect();
        const displayW = rect.width;
        const displayH = rect.height;
        const cx = displayW / 2;
        const cy = displayH / 2;
        const diskRadius = Math.min(displayW, displayH) * 0.44;

        ctx.clearRect(0, 0, displayW, displayH);

        // Background of Poincaré disk
        ctx.save();
        ctx.beginPath();
        ctx.arc(cx, cy, diskRadius, 0, Math.PI * 2);
        ctx.clip();

        // Disk Interior Fill
        if (state.colorPalette === 'white') {
            ctx.fillStyle = '#ffffff';
        } else {
            const grad = ctx.createRadialGradient(cx, cy, 0, cx, cy, diskRadius);
            grad.addColorStop(0, '#161c22');
            grad.addColorStop(0.85, '#0f1215');
            grad.addColorStop(1, '#080a0c');
            ctx.fillStyle = grad;
        }
        ctx.fillRect(cx - diskRadius, cy - diskRadius, diskRadius * 2, diskRadius * 2);

        // Concentric Hyperbolic Distance Rings
        if (state.showDistanceRings) {
            ctx.strokeStyle = state.colorPalette === 'white' ? 'rgba(0,0,0,0.08)' : 'rgba(255,255,255,0.08)';
            ctx.lineWidth = 1;
            for (let dist = 1; dist <= 6; dist++) {
                const r = Math.tanh(dist / 2) * diskRadius;
                ctx.beginPath();
                ctx.arc(cx, cy, r, 0, Math.PI * 2);
                ctx.stroke();
            }
        }

        const mobius = new PoincareMath.Mobius(state.panA, state.rotation);
        const colors = getPaletteColors(state.colorPalette);

        // Render Polygons
        state.polygons.forEach((poly, polyIdx) => {
            const transformedVerts = poly.vertices.map(v => mobius.apply(v));

            ctx.beginPath();
            for (let i = 0; i < state.p; i++) {
                const z1 = transformedVerts[i];
                const z2 = transformedVerts[(i + 1) % state.p];

                const s1x = cx + z1.re * diskRadius;
                const s1y = cy + z1.im * diskRadius;
                const s2x = cx + z2.re * diskRadius;
                const s2y = cy + z2.im * diskRadius;

                if (i === 0) ctx.moveTo(s1x, s1y);

                const geo = PoincareMath.getGeodesicCircle(z1, z2);
                if (geo.isLine) {
                    ctx.lineTo(s2x, s2y);
                } else {
                    const circleCenter = mobius.apply(geo.center); // transformed arc
                    const circleRadius = geo.radius * diskRadius;
                    const ccx = cx + geo.center.re * diskRadius;
                    const ccy = cy + geo.center.im * diskRadius;

                    // Draw circular arc between s1 and s2
                    const ang1 = Math.atan2(s1y - ccy, s1x - ccx);
                    const ang2 = Math.atan2(s2y - ccy, s2x - ccx);

                    const cross = z1.re * z2.im - z1.im * z2.re;
                    const counterClockwise = cross < 0;

                    ctx.arc(ccx, ccy, circleRadius, ang1, ang2, counterClockwise);
                }
            }
            ctx.closePath();

            // Polygon Fill
            if (state.renderMode !== 'wireframe') {
                if (state.colorPalette === 'white') {
                    ctx.fillStyle = polyIdx % 2 === 0 ? '#ffffff' : '#f4f6f8';
                } else {
                    const color = colors[polyIdx % colors.length];
                    ctx.fillStyle = color;
                }
                ctx.globalAlpha = 0.85;
                ctx.fill();
                ctx.globalAlpha = 1.0;
            }

            // Polygon Geodesic Border
            ctx.strokeStyle = state.borderColor;
            ctx.lineWidth = state.borderThickness;
            ctx.stroke();

            // Dual Mesh Centers
            if (state.showDualMesh) {
                const transCenter = mobius.apply(poly.center);
                const pcx = cx + transCenter.re * diskRadius;
                const pcy = cy + transCenter.im * diskRadius;

                ctx.beginPath();
                ctx.arc(pcx, pcy, 2.5, 0, Math.PI * 2);
                ctx.fillStyle = '#00f0ff';
                ctx.fill();
            }

            // Vertices
            if (state.showVertices) {
                transformedVerts.forEach(v => {
                    const vx = cx + v.re * diskRadius;
                    const vy = cy + v.im * diskRadius;
                    ctx.beginPath();
                    ctx.arc(vx, vy, 3, 0, Math.PI * 2);
                    ctx.fillStyle = state.colorPalette === 'white' ? '#000000' : '#ffffff';
                    ctx.fill();
                    ctx.strokeStyle = state.borderColor;
                    ctx.lineWidth = 1;
                    ctx.stroke();
                });
            }
        });

        ctx.restore();

        // Disk Boundary Rim Circle
        if (state.showBoundaryCircle) {
            ctx.beginPath();
            ctx.arc(cx, cy, diskRadius, 0, Math.PI * 2);
            ctx.strokeStyle = state.colorPalette === 'white' ? '#000000' : '#0f62fe';
            ctx.lineWidth = state.borderThickness * 1.5;
            ctx.stroke();

            // Glow rim
            ctx.beginPath();
            ctx.arc(cx, cy, diskRadius + 1, 0, Math.PI * 2);
            ctx.strokeStyle = 'rgba(0, 240, 255, 0.2)';
            ctx.lineWidth = 3;
            ctx.stroke();
        }
    }

    // Animation Loop
    function loop(now) {
        const elapsed = now - state.lastFrameTime;
        if (elapsed > 0) {
            state.fps = Math.round(1000 / elapsed);
            const fpsEl = document.getElementById('stat-fps');
            if (fpsEl) fpsEl.textContent = `${state.fps} fps`;
        }
        state.lastFrameTime = now;

        if (state.isAutoRotating && !state.isDragging) {
            state.rotation += 0.003 * state.autoRotateSpeed;
        }

        render();
        requestAnimationFrame(loop);
    }

    // Initialize
    rebuildTessellation();
    requestAnimationFrame(loop);
});
