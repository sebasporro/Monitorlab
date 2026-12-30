/**
 * Vector Flow Fields & Particle Swarms Studio Controller
 * Handles particle dynamics, UI parameter bindings, preset catalog,
 * color studio, and Open Liberty telemetry connectivity.
 */

document.addEventListener('DOMContentLoaded', () => {

    const Palettes = [
        { id: 'white', name: 'Pure White (Minimal)' },
        { id: 'deepspace', name: 'Deep Space Nebula' },
        { id: 'carbon', name: 'IBM Carbon' },
        { id: 'neon', name: 'Cyberpunk Neon' },
        { id: 'emerald', name: 'Bioluminescent Emerald' },
        { id: 'magma', name: 'Solar Corona' },
        { id: 'aurora', name: 'Aurora Borealis' },
        { id: 'vaporwave', name: 'Vaporwave Synth' },
        { id: 'monochrome', name: 'Monochrome Slate' },
        { id: 'custom', name: 'Custom Studio' }
    ];

    const state = {
        particleCount: 8000,
        fieldType: 'curl',
        noiseScale: 0.003,
        fieldStrength: 1.8,
        timeSpeed: 0.0008,
        trailPersistence: 0.08,
        maxSpeed: 3.5,
        particleSize: 1.2,
        colorMode: 'speed', // 'speed', 'direction', 'age', 'palette'
        colorPalette: 'deepspace',
        customColors: ['#0f62fe', '#8a3ffc', '#ee538b', '#009d9a', '#f1c40f'],
        mouseMode: 'attract', // 'attract', 'repel', 'vortex', 'none'
        isPaused: false,
        fps: 60,
        lastFrameTime: performance.now(),
        cursor: { x: -1000, y: -1000, active: false, mode: 'attract' },
        presets: []
    };

    const canvas = document.getElementById('flow-canvas');
    const ctx = canvas.getContext('2d');
    const canvasContainer = document.getElementById('canvas-container');

    let width = canvasContainer ? canvasContainer.clientWidth : 1200;
    let height = canvasContainer ? canvasContainer.clientHeight : 800;

    const engine = new FlowFieldEngine(width, height, 25000);
    engine.setParticleCount(state.particleCount);
    engine.noiseScale = state.noiseScale;
    engine.fieldStrength = state.fieldStrength;
    engine.timeSpeed = state.timeSpeed;
    engine.trailPersistence = state.trailPersistence;
    engine.maxSpeed = state.maxSpeed;
    engine.particleSize = state.particleSize;
    engine.fieldType = state.fieldType;

    function resizeCanvas() {
        if (!canvasContainer) return;
        width = canvasContainer.clientWidth;
        height = canvasContainer.clientHeight;
        if (width && height) {
            canvas.width = width;
            canvas.height = height;
            engine.resize(width, height);
        }
    }

    window.addEventListener('resize', resizeCanvas);
    resizeCanvas();

    // Open Liberty Telemetry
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
                infoText.textContent = 'Open Liberty (Client Swarm Engine)';
            }
        }
    }

    checkServer();
    setInterval(checkServer, 10000);

    // Load Presets from Liberty REST API
    async function loadPresets() {
        const select = document.getElementById('preset-select');
        try {
            const res = await fetch('api/flow-field/presets');
            if (res.ok) {
                state.presets = await res.json();
            } else {
                throw new Error('Fallback to local presets');
            }
        } catch (e) {
            state.presets = [
                { id: 'cosmic-nebula', name: 'Cosmic Curl Nebula', particleCount: 8000, noiseScale: 0.003, fieldStrength: 1.8, timeSpeed: 0.0008, trailPersistence: 0.08, fieldType: 'curl', palette: 'deepspace', colorMode: 'speed' },
                { id: 'galactic-swarm', name: 'Galactic Orbital Swarm', particleCount: 12000, noiseScale: 0.002, fieldStrength: 2.2, timeSpeed: 0.0005, trailPersistence: 0.05, fieldType: 'attractors', palette: 'aurora', colorMode: 'direction' },
                { id: 'cyberpunk-flow', name: 'Cyberpunk Streamline', particleCount: 6000, noiseScale: 0.005, fieldStrength: 2.5, timeSpeed: 0.0012, trailPersistence: 0.12, fieldType: 'curl', palette: 'neon', colorMode: 'speed' },
                { id: 'carbon-streamlines', name: 'IBM Carbon Streamlines', particleCount: 7500, noiseScale: 0.0025, fieldStrength: 1.5, timeSpeed: 0.0006, trailPersistence: 0.06, fieldType: 'perlin', palette: 'carbon', colorMode: 'direction' },
                { id: 'solar-corona', name: 'Solar Corona Flare', particleCount: 10000, noiseScale: 0.004, fieldStrength: 2.8, timeSpeed: 0.0015, trailPersistence: 0.07, fieldType: 'dipole', palette: 'magma', colorMode: 'speed' },
                { id: 'bioluminescent-ocean', name: 'Bioluminescent Ocean', particleCount: 9000, noiseScale: 0.002, fieldStrength: 1.4, timeSpeed: 0.0004, trailPersistence: 0.04, fieldType: 'curl', palette: 'emerald', colorMode: 'age' },
                { id: 'minimalist-ink-flow', name: 'Pure White & Black Ink Flow', particleCount: 5000, noiseScale: 0.0028, fieldStrength: 1.6, timeSpeed: 0.0007, trailPersistence: 0.15, fieldType: 'curl', palette: 'white', colorMode: 'palette' }
            ];
        }

        if (select) {
            select.innerHTML = '<option value="">-- Choose Flow Field Preset --</option>';
            state.presets.forEach(p => {
                const opt = document.createElement('option');
                opt.value = p.id;
                opt.textContent = `${p.name} (${p.fieldType})`;
                select.appendChild(opt);
            });
        }
    }

    loadPresets();

    function applyPreset(presetId) {
        const p = state.presets.find(item => item.id === presetId);
        if (!p) return;

        state.particleCount = p.particleCount;
        state.noiseScale = p.noiseScale;
        state.fieldStrength = p.fieldStrength;
        state.timeSpeed = p.timeSpeed;
        state.trailPersistence = p.trailPersistence;
        state.fieldType = p.fieldType;
        if (p.palette) state.colorPalette = p.palette;
        if (p.colorMode) state.colorMode = p.colorMode;

        engine.setParticleCount(state.particleCount);
        engine.noiseScale = state.noiseScale;
        engine.fieldStrength = state.fieldStrength;
        engine.timeSpeed = state.timeSpeed;
        engine.trailPersistence = state.trailPersistence;
        engine.fieldType = state.fieldType;

        updateUIFromState();
        ctx.fillStyle = state.colorPalette === 'white' ? '#ffffff' : '#0f1215';
        ctx.fillRect(0, 0, width, height);
    }

    function updateUIFromState() {
        const pCountInput = document.getElementById('particle-count');
        const pCountVal = document.getElementById('particle-count-val');
        const fieldTypeSelect = document.getElementById('field-type-select');
        const noiseScaleInput = document.getElementById('noise-scale');
        const noiseScaleVal = document.getElementById('noise-scale-val');
        const fieldStrengthInput = document.getElementById('field-strength');
        const fieldStrengthVal = document.getElementById('field-strength-val');
        const trailInput = document.getElementById('trail-persist');
        const trailVal = document.getElementById('trail-persist-val');
        const colorModeSelect = document.getElementById('color-mode-select');

        if (pCountInput) pCountInput.value = state.particleCount;
        if (pCountVal) pCountVal.textContent = state.particleCount;
        if (fieldTypeSelect) fieldTypeSelect.value = state.fieldType;
        if (noiseScaleInput) noiseScaleInput.value = state.noiseScale;
        if (noiseScaleVal) noiseScaleVal.textContent = state.noiseScale.toFixed(4);
        if (fieldStrengthInput) fieldStrengthInput.value = state.fieldStrength;
        if (fieldStrengthVal) fieldStrengthVal.textContent = state.fieldStrength.toFixed(1);
        if (trailInput) trailInput.value = state.trailPersistence;
        if (trailVal) trailVal.textContent = state.trailPersistence.toFixed(2);
        if (colorModeSelect) colorModeSelect.value = state.colorMode;

        document.querySelectorAll('.palette-swatch-item').forEach(el => {
            el.classList.toggle('active', el.dataset.palette === state.colorPalette);
        });

        const customGroup = document.getElementById('custom-palette-group');
        if (customGroup) {
            customGroup.style.display = state.colorPalette === 'custom' ? 'block' : 'none';
        }
    }

    // Color Swatches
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

            const colors = engine.getPaletteRgbList(pal.id, state.customColors);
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

                ctx.fillStyle = state.colorPalette === 'white' ? '#ffffff' : '#0f1215';
                ctx.fillRect(0, 0, width, height);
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

    // Particle Count
    const pCountSlider = document.getElementById('particle-count');
    const pCountVal = document.getElementById('particle-count-val');
    if (pCountSlider) {
        pCountSlider.addEventListener('input', (e) => {
            state.particleCount = parseInt(e.target.value, 10);
            engine.setParticleCount(state.particleCount);
            if (pCountVal) pCountVal.textContent = state.particleCount;
            const hudP = document.getElementById('hud-particles');
            if (hudP) hudP.textContent = `${state.particleCount} units`;
        });
    }

    // Field Type
    const fieldTypeSelect = document.getElementById('field-type-select');
    if (fieldTypeSelect) {
        fieldTypeSelect.addEventListener('change', (e) => {
            state.fieldType = e.target.value;
            engine.fieldType = state.fieldType;
            const hudType = document.getElementById('hud-field-type');
            if (hudType) hudType.textContent = state.fieldType.toUpperCase();
        });
    }

    // Noise Scale
    const scaleSlider = document.getElementById('noise-scale');
    const scaleVal = document.getElementById('noise-scale-val');
    if (scaleSlider) {
        scaleSlider.addEventListener('input', (e) => {
            state.noiseScale = parseFloat(e.target.value);
            engine.noiseScale = state.noiseScale;
            if (scaleVal) scaleVal.textContent = state.noiseScale.toFixed(4);
        });
    }

    // Field Strength
    const strengthSlider = document.getElementById('field-strength');
    const strengthVal = document.getElementById('field-strength-val');
    if (strengthSlider) {
        strengthSlider.addEventListener('input', (e) => {
            state.fieldStrength = parseFloat(e.target.value);
            engine.fieldStrength = state.fieldStrength;
            if (strengthVal) strengthVal.textContent = state.fieldStrength.toFixed(1);
        });
    }

    // Trail Persistence
    const trailSlider = document.getElementById('trail-persist');
    const trailVal = document.getElementById('trail-persist-val');
    if (trailSlider) {
        trailSlider.addEventListener('input', (e) => {
            state.trailPersistence = parseFloat(e.target.value);
            engine.trailPersistence = state.trailPersistence;
            if (trailVal) trailVal.textContent = state.trailPersistence.toFixed(2);
        });
    }

    // Color Mode
    const colorModeSelect = document.getElementById('color-mode-select');
    if (colorModeSelect) {
        colorModeSelect.addEventListener('change', (e) => {
            state.colorMode = e.target.value;
        });
    }

    // Mouse Force Mode
    const mouseModeSelect = document.getElementById('mouse-mode-select');
    if (mouseModeSelect) {
        mouseModeSelect.addEventListener('change', (e) => {
            state.mouseMode = e.target.value;
            state.cursor.mode = state.mouseMode;
        });
    }

    // Pure White Mode
    const btnWhite = document.getElementById('btn-white-mode');
    if (btnWhite) {
        btnWhite.addEventListener('click', () => {
            state.colorPalette = 'white';
            state.colorMode = 'palette';
            updateUIFromState();
            ctx.fillStyle = '#ffffff';
            ctx.fillRect(0, 0, width, height);
        });
    }

    // Reset Swarm
    const btnResetSwarm = document.getElementById('btn-reset-swarm');
    if (btnResetSwarm) {
        btnResetSwarm.addEventListener('click', () => {
            engine.initParticles();
            ctx.fillStyle = state.colorPalette === 'white' ? '#ffffff' : '#0f1215';
            ctx.fillRect(0, 0, width, height);
        });
    }

    // Play / Pause
    const btnPlayPause = document.getElementById('btn-play-pause');
    if (btnPlayPause) {
        btnPlayPause.addEventListener('click', () => {
            state.isPaused = !state.isPaused;
            btnPlayPause.innerHTML = state.isPaused
                ? '<svg width="14" height="14" viewBox="0 0 16 16" fill="currentColor"><path d="m11.596 8.697-6.363 3.692c-.54.313-1.233-.066-1.233-.697V4.308c0-.63.692-1.01 1.233-.696l6.363 3.692a.802.802 0 0 1 0 1.393z"/></svg> Play'
                : '<svg width="14" height="14" viewBox="0 0 16 16" fill="currentColor"><path d="M5.5 3.5A1.5 1.5 0 0 1 7 5v6a1.5 1.5 0 0 1-3 0V5a1.5 1.5 0 0 1 1.5-1.5zm5 0A1.5 1.5 0 0 1 12 5v6a1.5 1.5 0 0 1-3 0V5a1.5 1.5 0 0 1 1.5-1.5z"/></svg> Pause';
        });
    }

    // Randomize Colors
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
            link.download = `vector-flow-field-${state.fieldType}-${Date.now()}.png`;
            link.href = canvas.toDataURL('image/png');
            link.click();
        });
    }

    // Mouse & Touch Tracking
    function handlePointer(clientX, clientY, active) {
        const rect = canvas.getBoundingClientRect();
        state.cursor.x = clientX - rect.left;
        state.cursor.y = clientY - rect.top;
        state.cursor.active = active;
        state.cursor.mode = state.mouseMode;
    }

    canvas.addEventListener('mousedown', (e) => {
        handlePointer(e.clientX, e.clientY, true);
    });

    window.addEventListener('mousemove', (e) => {
        if (state.cursor.active) {
            handlePointer(e.clientX, e.clientY, true);
        }
    });

    window.addEventListener('mouseup', () => {
        state.cursor.active = false;
    });

    canvas.addEventListener('touchstart', (e) => {
        if (e.touches.length > 0) {
            handlePointer(e.touches[0].clientX, e.touches[0].clientY, true);
            e.preventDefault();
        }
    }, { passive: false });

    canvas.addEventListener('touchmove', (e) => {
        if (e.touches.length > 0) {
            handlePointer(e.touches[0].clientX, e.touches[0].clientY, true);
            e.preventDefault();
        }
    }, { passive: false });

    window.addEventListener('touchend', () => {
        state.cursor.active = false;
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
            engine.update(state.cursor.active ? state.cursor : null);
        }

        engine.render(ctx, {
            colorMode: state.colorMode,
            palette: state.colorPalette,
            customColors: state.customColors
        });

        requestAnimationFrame(loop);
    }

    requestAnimationFrame(loop);
});
