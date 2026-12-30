/**
 * Reaction-Diffusion (Gray-Scott) Visualizer Studio Controller
 * Handles user interactions, canvas rendering pipeline, preset loading,
 * parameter bindings, and Open Liberty backend connectivity.
 */

document.addEventListener('DOMContentLoaded', () => {

    const Palettes = [
        { id: 'white', name: 'Pure White (Minimal)' },
        { id: 'carbon', name: 'IBM Carbon' },
        { id: 'emerald', name: 'Bioluminescent Emerald' },
        { id: 'neon', name: 'Cyberpunk Neon' },
        { id: 'magma', name: 'Solar Magma' },
        { id: 'aurora', name: 'Aurora Borealis' },
        { id: 'deepspace', name: 'Deep Space Nebula' },
        { id: 'vaporwave', name: 'Vaporwave Synth' },
        { id: 'monochrome', name: 'Monochrome X-Ray' },
        { id: 'custom', name: 'Custom Studio' }
    ];

    const state = {
        feed: 0.029,
        kill: 0.057,
        du: 1.0,
        dv: 0.5,
        dt: 1.0,
        iterations: 12,
        renderMode: 'emboss', // 'color', 'emboss', 'contours'
        colorPalette: 'emerald',
        customColors: ['#0f62fe', '#8a3ffc', '#ee538b', '#009d9a', '#f1c40f'],
        inverted: false,
        brushSize: 12,
        brushChemical: 'V',
        brushShape: 'circle',
        brushIntensity: 0.9,
        isPaused: false,
        resolution: 'normal', // 'low': 192x120, 'normal': 288x180, 'high': 384x240
        isDrawing: false,
        fps: 60,
        lastFrameTime: performance.now(),
        presets: []
    };

    // DOM Elements
    const canvas = document.getElementById('rd-canvas');
    const ctx = canvas.getContext('2d');
    const canvasContainer = document.getElementById('canvas-container');

    // Setup Engine
    let gridW = 288;
    let gridH = 180;
    const engine = new ReactionDiffusionEngine(gridW, gridH);
    engine.feed = state.feed;
    engine.kill = state.kill;
    engine.du = state.du;
    engine.dv = state.dv;
    engine.iterations = state.iterations;

    // Seed center on start
    engine.seedCenter(14);

    // Resize canvas display
    function resizeCanvas() {
        if (!canvasContainer) return;
        const width = canvasContainer.clientWidth;
        const height = canvasContainer.clientHeight;
        if (width && height) {
            canvas.width = width;
            canvas.height = height;
        }
    }

    window.addEventListener('resize', resizeCanvas);
    resizeCanvas();

    // Telemetry and Health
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
                infoText.textContent = 'Open Liberty (Client Compute Mode)';
            }
        }
    }

    checkServer();
    setInterval(checkServer, 10000);

    // Load Presets from Open Liberty REST API
    async function loadPresets() {
        const select = document.getElementById('preset-select');
        try {
            const res = await fetch('api/reaction-diffusion/presets');
            if (res.ok) {
                state.presets = await res.json();
            } else {
                throw new Error('Fallback to local presets');
            }
        } catch (e) {
            // Built-in presets fallback
            state.presets = [
                { id: 'coral-labyrinth', name: 'Coral Labyrinth', feedRate: 0.029, killRate: 0.057, du: 1.0, dv: 0.5, palette: 'emerald', renderMode: 'emboss' },
                { id: 'soliton-mitosis', name: 'Mitosis & Dividing Cells', feedRate: 0.030, killRate: 0.062, du: 1.0, dv: 0.5, palette: 'neon', renderMode: 'color' },
                { id: 'turing-stripes', name: 'Turing Spots & Stripes', feedRate: 0.022, killRate: 0.051, du: 1.0, dv: 0.5, palette: 'carbon', renderMode: 'color' },
                { id: 'swirling-spirals', name: 'Belousov Spirals', feedRate: 0.018, killRate: 0.051, du: 1.0, dv: 0.5, palette: 'magma', renderMode: 'emboss' },
                { id: 'micro-colonies', name: 'Bacterial Micro-Colonies', feedRate: 0.034, killRate: 0.065, du: 1.0, dv: 0.5, palette: 'aurora', renderMode: 'color' },
                { id: 'undulating-worms', name: 'Undulating Worms', feedRate: 0.054, killRate: 0.063, du: 1.0, dv: 0.5, palette: 'vaporwave', renderMode: 'emboss' },
                { id: 'minimalist-white', name: 'Pure White & Black Ink', feedRate: 0.028, killRate: 0.056, du: 1.0, dv: 0.5, palette: 'white', renderMode: 'color' }
            ];
        }

        if (select) {
            select.innerHTML = '<option value="">-- Choose Morphogenetic Preset --</option>';
            state.presets.forEach(p => {
                const opt = document.createElement('option');
                opt.value = p.id;
                opt.textContent = `${p.name} (F=${p.feedRate.toFixed(3)}, k=${p.killRate.toFixed(3)})`;
                select.appendChild(opt);
            });
        }
    }

    loadPresets();

    // Populate Palettes in UI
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

            const stops = engine.getColorStops(pal.id, state.customColors);
            stops.forEach(s => {
                const dot = document.createElement('div');
                dot.className = 'swatch-color';
                dot.style.backgroundColor = `rgb(${s.r}, ${s.g}, ${s.b})`;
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

    // Apply Preset Function
    function applyPreset(presetId) {
        const preset = state.presets.find(p => p.id === presetId);
        if (!preset) return;

        state.feed = preset.feedRate;
        state.kill = preset.killRate;
        if (preset.du) state.du = preset.du;
        if (preset.dv) state.dv = preset.dv;
        if (preset.palette) state.colorPalette = preset.palette;
        if (preset.renderMode) state.renderMode = preset.renderMode;

        engine.feed = state.feed;
        engine.kill = state.kill;
        engine.du = state.du;
        engine.dv = state.dv;

        updateUIFromState();
        engine.seedCenter(14);
    }

    function updateUIFromState() {
        const feedInput = document.getElementById('feed-rate');
        const feedVal = document.getElementById('feed-val');
        const killInput = document.getElementById('kill-rate');
        const killVal = document.getElementById('kill-val');
        const renderModeSelect = document.getElementById('render-mode-select');

        if (feedInput) feedInput.value = state.feed;
        if (feedVal) feedVal.textContent = state.feed.toFixed(4);
        if (killInput) killInput.value = state.kill;
        if (killVal) killVal.textContent = state.kill.toFixed(4);
        if (renderModeSelect) renderModeSelect.value = state.renderMode;

        // Active palette highlight
        document.querySelectorAll('.palette-swatch-item').forEach(el => {
            el.classList.toggle('active', el.dataset.palette === state.colorPalette);
        });

        const customGroup = document.getElementById('custom-palette-group');
        if (customGroup) {
            customGroup.style.display = state.colorPalette === 'custom' ? 'block' : 'none';
        }
    }

    // UI Control Bindings
    const presetSelect = document.getElementById('preset-select');
    if (presetSelect) {
        presetSelect.addEventListener('change', (e) => {
            if (e.target.value) applyPreset(e.target.value);
        });
    }

    // Feed Rate (F)
    const feedSlider = document.getElementById('feed-rate');
    const feedVal = document.getElementById('feed-val');
    if (feedSlider) {
        feedSlider.addEventListener('input', (e) => {
            state.feed = parseFloat(e.target.value);
            engine.feed = state.feed;
            if (feedVal) feedVal.textContent = state.feed.toFixed(4);
            const hudF = document.getElementById('hud-feed');
            if (hudF) hudF.textContent = state.feed.toFixed(4);
        });
    }

    // Kill Rate (k)
    const killSlider = document.getElementById('kill-rate');
    const killVal = document.getElementById('kill-val');
    if (killSlider) {
        killSlider.addEventListener('input', (e) => {
            state.kill = parseFloat(e.target.value);
            engine.kill = state.kill;
            if (killVal) killVal.textContent = state.kill.toFixed(4);
            const hudK = document.getElementById('hud-kill');
            if (hudK) hudK.textContent = state.kill.toFixed(4);
        });
    }

    // Iterations / Sub-steps
    const iterSlider = document.getElementById('iterations-speed');
    const iterVal = document.getElementById('iter-val');
    if (iterSlider) {
        iterSlider.addEventListener('input', (e) => {
            state.iterations = parseInt(e.target.value, 10);
            engine.iterations = state.iterations;
            if (iterVal) iterVal.textContent = `${state.iterations}x`;
            const hudSteps = document.getElementById('hud-steps');
            if (hudSteps) hudSteps.textContent = `${state.iterations} steps`;
        });
    }

    // Render Mode Select
    const renderModeSelect = document.getElementById('render-mode-select');
    if (renderModeSelect) {
        renderModeSelect.addEventListener('change', (e) => {
            state.renderMode = e.target.value;
        });
    }

    // Pure White Mode Button
    const btnWhite = document.getElementById('btn-white-mode');
    if (btnWhite) {
        btnWhite.addEventListener('click', () => {
            state.colorPalette = 'white';
            state.renderMode = 'color';
            updateUIFromState();
        });
    }

    // Chemical Brush Controls
    const brushSizeSlider = document.getElementById('brush-size');
    const brushSizeVal = document.getElementById('brush-size-val');
    if (brushSizeSlider) {
        brushSizeSlider.addEventListener('input', (e) => {
            state.brushSize = parseInt(e.target.value, 10);
            if (brushSizeVal) brushSizeVal.textContent = `${state.brushSize}px`;
        });
    }

    const brushChemSelect = document.getElementById('brush-chem-select');
    if (brushChemSelect) {
        brushChemSelect.addEventListener('change', (e) => {
            state.brushChemical = e.target.value;
        });
    }

    const brushShapeSelect = document.getElementById('brush-shape-select');
    if (brushShapeSelect) {
        brushShapeSelect.addEventListener('change', (e) => {
            state.brushShape = e.target.value;
        });
    }

    // Seed Buttons
    const btnSeedCenter = document.getElementById('btn-seed-center');
    if (btnSeedCenter) btnSeedCenter.addEventListener('click', () => engine.seedCenter(state.brushSize));

    const btnSeedDrops = document.getElementById('btn-seed-drops');
    if (btnSeedDrops) btnSeedDrops.addEventListener('click', () => engine.seedRandomDrops(18, 6));

    const btnSeedRing = document.getElementById('btn-seed-ring');
    if (btnSeedRing) btnSeedRing.addEventListener('click', () => engine.seedRing(40, 4));

    const btnSeedCross = document.getElementById('btn-seed-cross');
    if (btnSeedCross) btnSeedCross.addEventListener('click', () => engine.seedCross());

    const btnSeedNoise = document.getElementById('btn-seed-noise');
    if (btnSeedNoise) btnSeedNoise.addEventListener('click', () => engine.seedNoise(0.04));

    const btnClear = document.getElementById('btn-clear');
    if (btnClear) btnClear.addEventListener('click', () => engine.reset());

    // Play / Pause Button
    const btnPlayPause = document.getElementById('btn-play-pause');
    if (btnPlayPause) {
        btnPlayPause.addEventListener('click', () => {
            state.isPaused = !state.isPaused;
            btnPlayPause.innerHTML = state.isPaused
                ? '<svg width="14" height="14" viewBox="0 0 16 16" fill="currentColor"><path d="m11.596 8.697-6.363 3.692c-.54.313-1.233-.066-1.233-.697V4.308c0-.63.692-1.01 1.233-.696l6.363 3.692a.802.802 0 0 1 0 1.393z"/></svg> Play'
                : '<svg width="14" height="14" viewBox="0 0 16 16" fill="currentColor"><path d="M5.5 3.5A1.5 1.5 0 0 1 7 5v6a1.5 1.5 0 0 1-3 0V5a1.5 1.5 0 0 1 1.5-1.5zm5 0A1.5 1.5 0 0 1 12 5v6a1.5 1.5 0 0 1-3 0V5a1.5 1.5 0 0 1 1.5-1.5z"/></svg> Pause';
        });
    }

    // Step Button (single step when paused)
    const btnStep = document.getElementById('btn-step');
    if (btnStep) {
        btnStep.addEventListener('click', () => {
            engine.step();
            engine.render(ctx, {
                mode: state.renderMode,
                palette: state.colorPalette,
                customColors: state.customColors,
                inverted: state.inverted
            });
        });
    }

    // Randomize Custom Colors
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

    // Custom Color Input Handlers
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
            link.download = `reaction-diffusion-gray-scott-${Date.now()}.png`;
            link.href = canvas.toDataURL('image/png');
            link.click();
        });
    }

    // Mouse & Touch Canvas Interaction (Draw chemical on grid)
    function handlePointer(clientX, clientY) {
        const rect = canvas.getBoundingClientRect();
        const displayX = clientX - rect.left;
        const displayY = clientY - rect.top;

        // Map from viewport to grid coordinates
        const gridX = Math.floor((displayX / rect.width) * engine.width);
        const gridY = Math.floor((displayY / rect.height) * engine.height);

        const radiusInGrid = Math.max(2, Math.floor((state.brushSize / rect.width) * engine.width));

        engine.injectChemical(
            gridX,
            gridY,
            radiusInGrid,
            state.brushChemical,
            state.brushIntensity,
            state.brushShape
        );
    }

    canvas.addEventListener('mousedown', (e) => {
        state.isDrawing = true;
        handlePointer(e.clientX, e.clientY);
    });

    window.addEventListener('mousemove', (e) => {
        if (state.isDrawing) {
            handlePointer(e.clientX, e.clientY);
        }
    });

    window.addEventListener('mouseup', () => {
        state.isDrawing = false;
    });

    // Touch support
    canvas.addEventListener('touchstart', (e) => {
        if (e.touches.length > 0) {
            state.isDrawing = true;
            handlePointer(e.touches[0].clientX, e.touches[0].clientY);
            e.preventDefault();
        }
    }, { passive: false });

    canvas.addEventListener('touchmove', (e) => {
        if (state.isDrawing && e.touches.length > 0) {
            handlePointer(e.touches[0].clientX, e.touches[0].clientY);
            e.preventDefault();
        }
    }, { passive: false });

    window.addEventListener('touchend', () => {
        state.isDrawing = false;
    });

    // Main Simulation Loop
    function loop(now) {
        const elapsed = now - state.lastFrameTime;
        if (elapsed > 0) {
            state.fps = Math.round(1000 / elapsed);
            const fpsEl = document.getElementById('stat-fps');
            if (fpsEl) fpsEl.textContent = `${state.fps} fps`;
        }
        state.lastFrameTime = now;

        if (!state.isPaused) {
            engine.step();
        }

        engine.render(ctx, {
            mode: state.renderMode,
            palette: state.colorPalette,
            customColors: state.customColors,
            inverted: state.inverted
        });

        requestAnimationFrame(loop);
    }

    requestAnimationFrame(loop);
});
