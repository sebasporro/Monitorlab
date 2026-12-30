/**
 * Voronoi Visualizer Studio Main Application
 * Controller linking UI controls, state management, particle physics, and Liberty backend APIs.
 */

document.addEventListener('DOMContentLoaded', () => {

    const PaletteMeta = [
        { id: 'white', name: 'Pure White (Minimal)' },
        { id: 'carbon', name: 'IBM Carbon' },
        { id: 'neon', name: 'Cyberpunk Neon' },
        { id: 'sunset', name: 'Sunset Magma' },
        { id: 'aurora', name: 'Aurora Borealis' },
        { id: 'deepspace', name: 'Deep Space' },
        { id: 'forest', name: 'Emerald Forest' },
        { id: 'magma', name: 'Solar Flare' },
        { id: 'pastel', name: 'Pastel Dreams' },
        { id: 'vaporwave', name: 'Vaporwave' },
        { id: 'indigo', name: 'Electric Indigo' },
        { id: 'matrix', name: 'Matrix Green' },
        { id: 'monochrome', name: 'Monochrome Slate' },
        { id: 'custom', name: 'Custom Studio' }
    ];

    // Application State
    const state = {
        config: {
            pointCount: 45,
            metric: 'euclidean',
            renderMode: 'polygon',
            colorPalette: 'carbon',
            customColors: ['#0f62fe', '#8a3ffc', '#ee538b', '#009d9a', '#f1c40f'],
            colorDistribution: 'cycle', // 'cycle', 'x-gradient', 'y-gradient', 'radial', 'random'
            borderThickness: 1.5,
            borderColor: '#000000',
            showPoints: true,
            pointSize: 4.5,
            showDelaunay: false,
            showCentroids: false,
            animate: true,
            animationSpeed: 0.8,
            motionType: 'bounce',
            minkowskiP: 3.0,
            isoDensity: 12.0,
            cellInset: 0,
            mouseInteraction: 'drag', // 'drag', 'attract', 'repel', 'none'
            width: 1200,
            height: 800
        },
        points: [],
        presets: [],
        animFrameId: null,
        isDragging: false,
        draggedPoint: null,
        hoveredPoint: null,
        mouseX: -1000,
        mouseY: -1000,
        mouseInside: false,
        fps: 60,
        lastFrameTime: performance.now(),
        serverOnline: false
    };

    // DOM Elements
    const canvas = document.getElementById('voronoi-canvas');
    const ctx = canvas.getContext('2d', { alpha: false });
    const canvasContainer = document.getElementById('canvas-container');

    // Controls
    const pointCountInput = document.getElementById('point-count');
    const pointCountVal = document.getElementById('point-count-val');
    const metricSelect = document.getElementById('metric-select');
    const minkowskiGroup = document.getElementById('minkowski-group');
    const minkowskiInput = document.getElementById('minkowski-p');
    const minkowskiVal = document.getElementById('minkowski-val');
    const renderModeSelect = document.getElementById('render-mode-select');
    const borderThicknessInput = document.getElementById('border-thickness');
    const borderThicknessVal = document.getElementById('border-thickness-val');
    const borderColorInput = document.getElementById('border-color');
    const cellInsetInput = document.getElementById('cell-inset');
    const cellInsetVal = document.getElementById('cell-inset-val');
    const showPointsToggle = document.getElementById('show-points');
    const pointSizeInput = document.getElementById('point-size');
    const pointSizeVal = document.getElementById('point-size-val');
    const showDelaunayToggle = document.getElementById('show-delaunay');
    const showCentroidsToggle = document.getElementById('show-centroids');

    // Color Set Elements
    const paletteSwatchList = document.getElementById('palette-swatch-list');
    const activePaletteName = document.getElementById('active-palette-name');
    const customPaletteGroup = document.getElementById('custom-palette-group');
    const customColorInputs = [
        document.getElementById('custom-color-1'),
        document.getElementById('custom-color-2'),
        document.getElementById('custom-color-3'),
        document.getElementById('custom-color-4'),
        document.getElementById('custom-color-5')
    ];
    const btnRandomCustomColors = document.getElementById('btn-random-custom-colors');
    const colorDistSelect = document.getElementById('color-dist-select');
    const btnShufflePalette = document.getElementById('btn-shuffle-palette');
    const btnWhiteMode = document.getElementById('btn-white-mode');
    const borderColorQuick = document.getElementById('border-color-quick');
    const borderColorHex = document.getElementById('border-color-hex');
    const lineDotButtons = document.querySelectorAll('.btn-color-dot');

    // Animation & Physics Controls
    const animateToggle = document.getElementById('animate-toggle');
    const playPauseBtn = document.getElementById('btn-play-pause');
    const speedInput = document.getElementById('anim-speed');
    const speedVal = document.getElementById('anim-speed-val');
    const motionSelect = document.getElementById('motion-select');
    const mouseModeSelect = document.getElementById('mouse-mode-select');

    // Action Buttons
    const btnRandomize = document.getElementById('btn-randomize');
    const btnRelax = document.getElementById('btn-relax');
    const btnAutoRelax = document.getElementById('btn-auto-relax');
    const btnExportPng = document.getElementById('btn-export-png');
    const btnExportSvg = document.getElementById('btn-export-svg');
    const presetSelect = document.getElementById('preset-select');

    // Stats / Info Elements
    const statsPoints = document.getElementById('stat-points');
    const statsFps = document.getElementById('stat-fps');
    const statsMetric = document.getElementById('stat-metric');
    const serverBadge = document.getElementById('server-badge');
    const serverInfoText = document.getElementById('server-info-text');

    let autoRelaxActive = false;

    // Initialization
    init();

    function init() {
        resizeCanvas();
        window.addEventListener('resize', debounce(resizeCanvas, 150));

        renderPaletteSwatches();
        setupEventListeners();
        fetchServerInfo();
        fetchPresets();

        generateRandomPoints(state.config.pointCount);
        syncUiFromConfig();

        startAnimationLoop();
    }

    function renderPaletteSwatches() {
        paletteSwatchList.innerHTML = '';

        PaletteMeta.forEach(meta => {
            const item = document.createElement('div');
            item.className = `palette-swatch-item ${state.config.colorPalette === meta.id ? 'active' : ''}`;
            item.dataset.palette = meta.id;

            const name = document.createElement('span');
            name.className = 'palette-swatch-name';
            name.textContent = meta.name;

            const strip = document.createElement('div');
            strip.className = 'swatch-strip';

            const colors = meta.id === 'custom'
                ? state.config.customColors
                : (VoronoiRenderer.Palettes[meta.id] || VoronoiRenderer.Palettes.carbon);

            const displayColors = colors.slice(0, 6);
            displayColors.forEach(c => {
                const swatch = document.createElement('div');
                swatch.className = 'swatch-color';
                swatch.style.backgroundColor = c;
                strip.appendChild(swatch);
            });

            item.appendChild(name);
            item.appendChild(strip);

            item.addEventListener('click', () => {
                selectColorPalette(meta.id);
            });

            paletteSwatchList.appendChild(item);
        });
    }

    function selectColorPalette(paletteId) {
        state.config.colorPalette = paletteId;

        const meta = PaletteMeta.find(m => m.id === paletteId);
        activePaletteName.textContent = meta ? meta.name : paletteId;

        // Toggle custom color picker group
        customPaletteGroup.style.display = paletteId === 'custom' ? 'block' : 'none';

        // Update active class on swatch list
        document.querySelectorAll('.palette-swatch-item').forEach(el => {
            el.classList.toggle('active', el.dataset.palette === paletteId);
        });

        updatePointColors();
        renderCanvas();
    }

    function updateBorderColor(color) {
        if (!color) return;
        state.config.borderColor = color;
        borderColorInput.value = color;
        if (borderColorQuick) borderColorQuick.value = color;
        if (borderColorHex) borderColorHex.textContent = color.toUpperCase();

        lineDotButtons.forEach(btn => {
            btn.classList.toggle('active', btn.dataset.color.toLowerCase() === color.toLowerCase());
        });

        renderCanvas();
    }

    function resizeCanvas() {
        const rect = canvasContainer.getBoundingClientRect();
        const width = Math.floor(rect.width);
        const height = Math.floor(rect.height);

        canvas.width = width;
        canvas.height = height;

        state.config.width = width;
        state.config.height = height;

        for (let p of state.points) {
            p.x = Math.max(10, Math.min(width - 10, p.x));
            p.y = Math.max(10, Math.min(height - 10, p.y));
        }

        renderCanvas();
    }

    function generateRandomPoints(count) {
        const w = state.config.width;
        const h = state.config.height;

        const newPoints = [];
        for (let i = 0; i < count; i++) {
            const angle = Math.random() * Math.PI * 2;
            const speed = 0.5 + Math.random() * 1.5;
            newPoints.push({
                id: i,
                x: 20 + Math.random() * (w - 40),
                y: 20 + Math.random() * (h - 40),
                vx: Math.cos(angle) * speed,
                vy: Math.sin(angle) * speed,
                originX: Math.random() * w,
                originY: Math.random() * h,
                phase: Math.random() * Math.PI * 2,
                color: null
            });
        }
        state.points = newPoints;
        updatePointColors();
        updateStats();
    }

    function updatePointColors() {
        const w = state.config.width;
        const h = state.config.height;

        state.points.forEach((p, idx) => {
            p.color = VoronoiRenderer.computePointColor(p, idx, state.points, state.config, w, h);
        });
    }

    function syncUiFromConfig() {
        pointCountInput.value = state.config.pointCount;
        pointCountVal.textContent = state.config.pointCount;
        metricSelect.value = state.config.metric;
        minkowskiGroup.style.display = state.config.metric === 'minkowski' ? 'block' : 'none';
        minkowskiInput.value = state.config.minkowskiP;
        minkowskiVal.textContent = state.config.minkowskiP.toFixed(1);
        renderModeSelect.value = state.config.renderMode;
        borderThicknessInput.value = state.config.borderThickness;
        borderThicknessVal.textContent = state.config.borderThickness + 'px';
        borderColorInput.value = state.config.borderColor;
        if (borderColorQuick) borderColorQuick.value = state.config.borderColor;
        if (borderColorHex) borderColorHex.textContent = state.config.borderColor.toUpperCase();
        cellInsetInput.value = state.config.cellInset;
        cellInsetVal.textContent = state.config.cellInset;
        showPointsToggle.checked = state.config.showPoints;
        pointSizeInput.value = state.config.pointSize;
        pointSizeVal.textContent = state.config.pointSize + 'px';
        showDelaunayToggle.checked = state.config.showDelaunay;
        showCentroidsToggle.checked = state.config.showCentroids;
        animateToggle.checked = state.config.animate;
        speedInput.value = state.config.animationSpeed;
        speedVal.textContent = state.config.animationSpeed.toFixed(1) + 'x';
        motionSelect.value = state.config.motionType;
        mouseModeSelect.value = state.config.mouseInteraction;
        colorDistSelect.value = state.config.colorDistribution || 'cycle';

        // Custom palette inputs
        if (state.config.customColors) {
            state.config.customColors.forEach((col, idx) => {
                if (customColorInputs[idx]) customColorInputs[idx].value = col;
            });
        }

        selectColorPalette(state.config.colorPalette);
        updatePlayPauseButton();
        updateStats();
    }

    function updatePlayPauseButton() {
        if (state.config.animate) {
            playPauseBtn.innerHTML = `<svg width="14" height="14" viewBox="0 0 16 16" fill="currentColor"><path d="M5.5 3.5A1.5 1.5 0 0 1 7 5v6a1.5 1.5 0 0 1-3 0V5a1.5 1.5 0 0 1 1.5-1.5zm5 0A1.5 1.5 0 0 1 12 5v6a1.5 1.5 0 0 1-3 0V5a1.5 1.5 0 0 1 1.5-1.5z"/></svg> Pause`;
            playPauseBtn.classList.remove('btn-secondary');
            playPauseBtn.classList.add('btn-primary');
        } else {
            playPauseBtn.innerHTML = `<svg width="14" height="14" viewBox="0 0 16 16" fill="currentColor"><path d="M11.596 8.697l-6.363 3.692c-.54.313-1.233-.066-1.233-.697V4.308c0-.63.692-1.01 1.233-.696l6.363 3.692a.802.802 0 0 1 0 1.393z"/></svg> Play`;
            playPauseBtn.classList.remove('btn-primary');
            playPauseBtn.classList.add('btn-secondary');
        }
    }

    function setupEventListeners() {
        // Color Distribution Mode
        colorDistSelect.addEventListener('change', (e) => {
            state.config.colorDistribution = e.target.value;
            updatePointColors();
            renderCanvas();
        });

        // Custom Color Inputs
        customColorInputs.forEach((input, idx) => {
            input.addEventListener('input', (e) => {
                state.config.customColors[idx] = e.target.value;
                if (state.config.colorPalette === 'custom') {
                    updatePointColors();
                    renderCanvas();
                    renderPaletteSwatches();
                }
            });
        });

        // Randomize Custom Colors Button
        btnRandomCustomColors.addEventListener('click', () => {
            const randomHues = [];
            const baseHue = Math.random() * 360;
            for (let i = 0; i < 5; i++) {
                const hue = (baseHue + i * 72) % 360;
                randomHues.push(hslToHex(hue, 75, 55));
            }
            state.config.customColors = randomHues;
            customColorInputs.forEach((inp, idx) => {
                inp.value = randomHues[idx];
            });
            selectColorPalette('custom');
            renderPaletteSwatches();
        });

        // Shuffle Current Palette
        btnShufflePalette.addEventListener('click', () => {
            const palette = VoronoiRenderer.getPalette(state.config);
            const shuffled = [...palette].sort(() => Math.random() - 0.5);
            if (state.config.colorPalette === 'custom') {
                state.config.customColors = shuffled.slice(0, 5);
                customColorInputs.forEach((inp, idx) => {
                    if (shuffled[idx]) inp.value = shuffled[idx];
                });
            }
            state.points.forEach((p) => {
                p.color = shuffled[Math.floor(Math.random() * shuffled.length)];
            });
            renderCanvas();
        });

        // Pure White Mode Quick Button
        if (btnWhiteMode) {
            btnWhiteMode.addEventListener('click', () => {
                selectColorPalette('white');
            });
        }

        // Quick Line Color Swatch Dots
        lineDotButtons.forEach(btn => {
            btn.addEventListener('click', () => {
                const color = btn.dataset.color;
                updateBorderColor(color);
            });
        });

        // Quick Border Color Picker
        if (borderColorQuick) {
            borderColorQuick.addEventListener('input', (e) => {
                updateBorderColor(e.target.value);
            });
        }

        // Sliders & Dropdowns
        pointCountInput.addEventListener('input', (e) => {
            const count = parseInt(e.target.value, 10);
            state.config.pointCount = count;
            pointCountVal.textContent = count;
            adjustPointCount(count);
            renderCanvas();
        });

        metricSelect.addEventListener('change', (e) => {
            state.config.metric = e.target.value;
            minkowskiGroup.style.display = state.config.metric === 'minkowski' ? 'block' : 'none';
            updateStats();
            renderCanvas();
        });

        minkowskiInput.addEventListener('input', (e) => {
            const val = parseFloat(e.target.value);
            state.config.minkowskiP = val;
            minkowskiVal.textContent = val.toFixed(1);
            renderCanvas();
        });

        renderModeSelect.addEventListener('change', (e) => {
            state.config.renderMode = e.target.value;
            renderCanvas();
        });

        borderThicknessInput.addEventListener('input', (e) => {
            const val = parseFloat(e.target.value);
            state.config.borderThickness = val;
            borderThicknessVal.textContent = val + 'px';
            renderCanvas();
        });

        borderColorInput.addEventListener('input', (e) => {
            updateBorderColor(e.target.value);
        });

        cellInsetInput.addEventListener('input', (e) => {
            const val = parseFloat(e.target.value);
            state.config.cellInset = val;
            cellInsetVal.textContent = val;
            renderCanvas();
        });

        showPointsToggle.addEventListener('change', (e) => {
            state.config.showPoints = e.target.checked;
            renderCanvas();
        });

        pointSizeInput.addEventListener('input', (e) => {
            const val = parseFloat(e.target.value);
            state.config.pointSize = val;
            pointSizeVal.textContent = val + 'px';
            renderCanvas();
        });

        showDelaunayToggle.addEventListener('change', (e) => {
            state.config.showDelaunay = e.target.checked;
            renderCanvas();
        });

        showCentroidsToggle.addEventListener('change', (e) => {
            state.config.showCentroids = e.target.checked;
            renderCanvas();
        });

        // Animation controls
        animateToggle.addEventListener('change', (e) => {
            state.config.animate = e.target.checked;
            updatePlayPauseButton();
        });

        playPauseBtn.addEventListener('click', () => {
            state.config.animate = !state.config.animate;
            animateToggle.checked = state.config.animate;
            updatePlayPauseButton();
        });

        speedInput.addEventListener('input', (e) => {
            const val = parseFloat(e.target.value);
            state.config.animationSpeed = val;
            speedVal.textContent = val.toFixed(1) + 'x';
        });

        motionSelect.addEventListener('change', (e) => {
            state.config.motionType = e.target.value;
        });

        mouseModeSelect.addEventListener('change', (e) => {
            state.config.mouseInteraction = e.target.value;
        });

        // Action Buttons
        btnRandomize.addEventListener('click', () => {
            generateRandomPoints(state.config.pointCount);
            renderCanvas();
        });

        btnRelax.addEventListener('click', () => {
            performLloydRelaxation();
        });

        btnAutoRelax.addEventListener('click', () => {
            autoRelaxActive = !autoRelaxActive;
            btnAutoRelax.classList.toggle('active', autoRelaxActive);
            btnAutoRelax.textContent = autoRelaxActive ? 'Auto-Relaxing (Active)' : 'Auto-Relax (Continuous)';
        });

        btnExportPng.addEventListener('click', exportPngImage);
        btnExportSvg.addEventListener('click', exportSvgFile);

        presetSelect.addEventListener('change', (e) => {
            loadPreset(e.target.value);
        });

        // Canvas Mouse Events
        setupCanvasInteractions();
    }

    function adjustPointCount(targetCount) {
        const currentCount = state.points.length;
        const w = state.config.width;
        const h = state.config.height;

        if (targetCount > currentCount) {
            for (let i = currentCount; i < targetCount; i++) {
                const angle = Math.random() * Math.PI * 2;
                state.points.push({
                    id: i,
                    x: 20 + Math.random() * (w - 40),
                    y: 20 + Math.random() * (h - 40),
                    vx: Math.cos(angle) * (0.5 + Math.random()),
                    vy: Math.sin(angle) * (0.5 + Math.random()),
                    originX: Math.random() * w,
                    originY: Math.random() * h,
                    phase: Math.random() * Math.PI * 2,
                    color: null
                });
            }
            updatePointColors();
        } else if (targetCount < currentCount) {
            state.points = state.points.slice(0, targetCount);
        }
        updateStats();
    }

    function setupCanvasInteractions() {
        canvas.addEventListener('mousemove', (e) => {
            const rect = canvas.getBoundingClientRect();
            state.mouseX = e.clientX - rect.left;
            state.mouseY = e.clientY - rect.top;
            state.mouseInside = true;

            if (state.isDragging && state.draggedPoint) {
                state.draggedPoint.x = Math.max(5, Math.min(state.config.width - 5, state.mouseX));
                state.draggedPoint.y = Math.max(5, Math.min(state.config.height - 5, state.mouseY));
                if (!state.config.animate) renderCanvas();
                return;
            }

            state.hoveredPoint = findNearestPoint(state.mouseX, state.mouseY, 18);
            canvas.style.cursor = state.hoveredPoint ? 'grab' : 'crosshair';

            if (!state.config.animate && state.hoveredPoint) {
                renderCanvas();
            }
        });

        canvas.addEventListener('mousedown', (e) => {
            const rect = canvas.getBoundingClientRect();
            const clickX = e.clientX - rect.left;
            const clickY = e.clientY - rect.top;

            if (e.button === 2) {
                e.preventDefault();
                const nearest = findNearestPoint(clickX, clickY, 20);
                if (nearest && state.points.length > 3) {
                    state.points = state.points.filter(p => p !== nearest);
                    state.config.pointCount = state.points.length;
                    pointCountInput.value = state.points.length;
                    pointCountVal.textContent = state.points.length;
                    renderCanvas();
                }
                return;
            }

            if (e.button === 0) {
                const nearest = findNearestPoint(clickX, clickY, 16);
                if (nearest && state.config.mouseInteraction === 'drag') {
                    state.isDragging = true;
                    state.draggedPoint = nearest;
                    canvas.style.cursor = 'grabbing';
                } else {
                    const angle = Math.random() * Math.PI * 2;
                    const newPoint = {
                        id: state.points.length,
                        x: clickX,
                        y: clickY,
                        vx: Math.cos(angle),
                        vy: Math.sin(angle),
                        originX: clickX,
                        originY: clickY,
                        phase: Math.random() * Math.PI * 2,
                        color: null
                    };
                    state.points.push(newPoint);
                    state.config.pointCount = state.points.length;
                    pointCountInput.value = state.points.length;
                    pointCountVal.textContent = state.points.length;
                    updatePointColors();
                    renderCanvas();
                }
            }
        });

        window.addEventListener('mouseup', () => {
            if (state.isDragging) {
                state.isDragging = false;
                state.draggedPoint = null;
                canvas.style.cursor = 'crosshair';
            }
        });

        canvas.addEventListener('mouseleave', () => {
            state.mouseInside = false;
            state.mouseX = -1000;
            state.mouseY = -1000;
            state.hoveredPoint = null;
            if (!state.config.animate) renderCanvas();
        });

        canvas.addEventListener('contextmenu', (e) => e.preventDefault());
    }

    function findNearestPoint(x, y, maxDistance = 20) {
        let nearest = null;
        let minDist = maxDistance;

        for (let p of state.points) {
            const dist = Math.hypot(p.x - x, p.y - y);
            if (dist < minDist) {
                minDist = dist;
                nearest = p;
            }
        }
        return nearest;
    }

    // Animation & Physics Loop
    function startAnimationLoop() {
        function loop(timestamp) {
            const dt = (timestamp - state.lastFrameTime) / 1000;
            state.lastFrameTime = timestamp;

            if (dt > 0) {
                state.fps = Math.round(1 / dt);
                if (Math.random() < 0.05) statsFps.textContent = `${state.fps} fps`;
            }

            if (state.config.animate || autoRelaxActive) {
                updatePhysics(dt);
                if (autoRelaxActive && Math.random() < 0.3) {
                    state.points = VoronoiMath.relaxPoints(state.points, state.config.width, state.config.height, 0.2);
                }
                renderCanvas();
            }

            state.animFrameId = requestAnimationFrame(loop);
        }

        state.animFrameId = requestAnimationFrame(loop);
    }

    function updatePhysics(dt) {
        const w = state.config.width;
        const h = state.config.height;
        const speed = state.config.animationSpeed * 60 * Math.min(dt, 0.1);
        const motion = state.config.motionType;
        const mouseMode = state.config.mouseInteraction;

        for (let i = 0; i < state.points.length; i++) {
            const p = state.points[i];
            if (p === state.draggedPoint) continue;

            if (motion === 'bounce') {
                p.x += p.vx * speed;
                p.y += p.vy * speed;

                if (p.x <= 5) { p.x = 5; p.vx = Math.abs(p.vx); }
                else if (p.x >= w - 5) { p.x = w - 5; p.vx = -Math.abs(p.vx); }

                if (p.y <= 5) { p.y = 5; p.vy = Math.abs(p.vy); }
                else if (p.y >= h - 5) { p.y = h - 5; p.vy = -Math.abs(p.vy); }
            } else if (motion === 'orbit') {
                p.phase = (p.phase || 0) + 0.02 * speed;
                const radius = 60 + (i % 5) * 35;
                const cx = p.originX || (w / 2);
                const cy = p.originY || (h / 2);
                p.x = cx + Math.cos(p.phase) * radius;
                p.y = cy + Math.sin(p.phase) * radius;
            } else if (motion === 'brownian') {
                p.vx += (Math.random() - 0.5) * 0.4;
                p.vy += (Math.random() - 0.5) * 0.4;
                p.vx *= 0.96;
                p.vy *= 0.96;
                p.x += p.vx * speed * 2;
                p.y += p.vy * speed * 2;
                p.x = Math.max(10, Math.min(w - 10, p.x));
                p.y = Math.max(10, Math.min(h - 10, p.y));
            } else if (motion === 'flow') {
                const angle = Math.sin(p.x * 0.005) * Math.cos(p.y * 0.005) * Math.PI * 2;
                p.x += Math.cos(angle) * speed * 1.5;
                p.y += Math.sin(angle) * speed * 1.5;
                if (p.x < 0) p.x = w;
                if (p.x > w) p.x = 0;
                if (p.y < 0) p.y = h;
                if (p.y > h) p.y = 0;
            }

            // Mouse force field
            if (state.mouseInside && (mouseMode === 'attract' || mouseMode === 'repel')) {
                const dx = state.mouseX - p.x;
                const dy = state.mouseY - p.y;
                const dist = Math.hypot(dx, dy);
                if (dist > 5 && dist < 220) {
                    const force = (1 - dist / 220) * (mouseMode === 'attract' ? 2.5 : -3.5);
                    p.x += (dx / dist) * force * speed;
                    p.y += (dy / dist) * force * speed;
                    p.x = Math.max(5, Math.min(w - 5, p.x));
                    p.y = Math.max(5, Math.min(h - 5, p.y));
                }
            }
        }
    }

    function renderCanvas() {
        VoronoiRenderer.render(
            ctx,
            state.points,
            state.config,
            state.config.width,
            state.config.height,
            state.hoveredPoint,
            state.draggedPoint
        );
    }

    // Lloyd Relaxation
    async function performLloydRelaxation() {
        btnRelax.disabled = true;
        btnRelax.innerHTML = `<span class="spinner"></span> Relaxing...`;

        try {
            if (state.serverOnline) {
                const payload = {
                    width: state.config.width,
                    height: state.config.height,
                    metric: state.config.metric,
                    minkowskiP: state.config.minkowskiP,
                    points: state.points
                };

                const res = await fetch('/api/relax', {
                    method: 'POST',
                    headers: { 'Content-Type': 'application/json' },
                    body: JSON.stringify(payload)
                });

                if (res.ok) {
                    const data = await res.json();
                    if (data && data.points) {
                        state.points = data.points;
                        updateStats();
                        renderCanvas();
                        return;
                    }
                }
            }

            state.points = VoronoiMath.relaxPoints(state.points, state.config.width, state.config.height, 0.7);
            renderCanvas();
        } catch (err) {
            console.warn('Server relaxation fallback to client-side:', err);
            state.points = VoronoiMath.relaxPoints(state.points, state.config.width, state.config.height, 0.7);
            renderCanvas();
        } finally {
            btnRelax.disabled = false;
            btnRelax.innerHTML = `<svg width="14" height="14" viewBox="0 0 16 16" fill="currentColor"><path d="M8 3a5 5 0 1 0 4.546 2.914.5.5 0 0 1 .908-.417A6 6 0 1 1 8 2v1z"/></svg> Relax (Lloyd's)`;
        }
    }

    // Backend Connectivity & Presets
    async function fetchServerInfo() {
        try {
            const res = await fetch('/api/info');
            if (res.ok) {
                const info = await res.json();
                state.serverOnline = true;
                serverBadge.className = 'status-badge online';
                serverBadge.textContent = 'Liberty Online';
                serverInfoText.textContent = `${info.runtime} • Java ${info.javaVersion || '17'}`;
            } else {
                markServerOffline();
            }
        } catch (e) {
            markServerOffline();
        }
    }

    function markServerOffline() {
        state.serverOnline = false;
        serverBadge.className = 'status-badge offline';
        serverBadge.textContent = 'Liberty Standalone';
        serverInfoText.textContent = 'Client Engine Active';
    }

    async function fetchPresets() {
        try {
            const res = await fetch('/api/presets');
            if (res.ok) {
                state.presets = await res.json();
                populatePresetSelect();
            }
        } catch (e) {
            console.log('Using client fallback presets');
        }
    }

    function populatePresetSelect() {
        presetSelect.innerHTML = `<option value="">-- Choose Preset --</option>`;
        state.presets.forEach(p => {
            const opt = document.createElement('option');
            opt.value = p.id;
            opt.textContent = p.name;
            presetSelect.appendChild(opt);
        });
    }

    function loadPreset(presetId) {
        if (!presetId) return;
        const preset = state.presets.find(p => p.id === presetId);
        if (!preset || !preset.config) return;

        Object.assign(state.config, preset.config);
        generateRandomPoints(state.config.pointCount);
        syncUiFromConfig();
        renderCanvas();
    }

    // Exporters
    function exportPngImage() {
        const link = document.createElement('a');
        link.download = `voronoi-${state.config.metric}-${Date.now()}.png`;
        link.href = canvas.toDataURL('image/png', 1.0);
        link.click();
    }

    function exportSvgFile() {
        const svgContent = VoronoiRenderer.exportSVG(
            state.points,
            state.config,
            state.config.width,
            state.config.height
        );
        const blob = new Blob([svgContent], { type: 'image/svg+xml;charset=utf-8' });
        const url = URL.createObjectURL(blob);
        const link = document.createElement('a');
        link.download = `voronoi-vector-${Date.now()}.svg`;
        link.href = url;
        link.click();
        URL.revokeObjectURL(url);
    }

    function updateStats() {
        statsPoints.textContent = `${state.points.length} seeds`;
        statsMetric.textContent = state.config.metric.toUpperCase();
    }

    // Color helpers
    function hslToHex(h, s, l) {
        s /= 100;
        l /= 100;
        const a = s * Math.min(l, 1 - l);
        const f = n => {
            const k = (n + h / 30) % 12;
            const color = l - a * Math.max(Math.min(k - 3, 9 - k, 1), -1);
            return Math.round(255 * color).toString(16).padStart(2, '0');
        };
        return `#${f(0)}${f(8)}${f(4)}`;
    }

    function invertHex(hex) {
        let clean = hex.replace('#', '');
        if (clean.length === 3) clean = clean.split('').map(c => c + c).join('');
        const num = parseInt(clean, 16);
        const r = (255 - ((num >> 16) & 255)).toString(16).padStart(2, '0');
        const g = (255 - ((num >> 8) & 255)).toString(16).padStart(2, '0');
        const b = (255 - (num & 255)).toString(16).padStart(2, '0');
        return `#${r}${g}${b}`;
    }

    function debounce(func, wait) {
        let timeout;
        return function (...args) {
            clearTimeout(timeout);
            timeout = setTimeout(() => func.apply(this, args), wait);
        };
    }
});
