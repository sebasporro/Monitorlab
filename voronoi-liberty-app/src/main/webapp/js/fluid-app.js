/**
 * Liberty on Liberty - Eulerian Fluid Dynamics Studio Controller
 */
document.addEventListener('DOMContentLoaded', () => {
    const canvas = document.getElementById('fluid-canvas');
    if (!canvas) return;

    const ctx = canvas.getContext('2d');
    const engine = new FluidEngine(128, 128);

    // Initial setup with cylinder obstacle and steady flow
    engine.setObstacleShape('cylinder');

    let isPlaying = true;
    let isMouseDown = false;
    let lastMouseX = 0;
    let lastMouseY = 0;
    let currentFps = 60;
    let frameCount = 0;
    let lastFpsTime = performance.now();
    let currentColorIndex = 0;
    let autoJet = true;

    // Palette Colors for Injection
    const dyePalettes = {
        'cyberpunk': [
            { r: 0.1, g: 0.8, b: 1.0 }, // Cyan
            { r: 1.0, g: 0.1, b: 0.8 }, // Magenta
            { r: 0.6, g: 0.2, b: 1.0 }  // Violet
        ],
        'emerald': [
            { r: 0.0, g: 1.0, b: 0.7 }, // Emerald
            { r: 0.0, g: 0.6, b: 0.9 }, // Teal
            { r: 0.2, g: 0.9, b: 0.4 }  // Lime
        ],
        'magma': [
            { r: 1.0, g: 0.6, b: 0.1 }, // Gold
            { r: 1.0, g: 0.2, b: 0.0 }, // Crimson
            { r: 1.0, g: 0.9, b: 0.3 }  // Yellow
        ],
        'opal': [
            { r: 0.8, g: 0.9, b: 1.0 }, // Ice
            { r: 1.0, g: 0.8, b: 0.9 }, // Pink
            { r: 0.7, g: 1.0, b: 0.9 }  // Mint
        ],
        'carbon': [
            { r: 0.1, g: 0.5, b: 1.0 }, // IBM Blue
            { r: 0.0, g: 0.3, b: 0.8 }, // Ultramarine
            { r: 0.0, g: 0.8, b: 0.9 }  // Cyan
        ],
        'white': [
            { r: 1.0, g: 1.0, b: 1.0 },
            { r: 0.9, g: 0.9, b: 0.9 },
            { r: 1.0, g: 1.0, b: 1.0 }
        ]
    };

    let activePalette = 'cyberpunk';
    let renderMode = 'dye';
    let interactionMode = 'inject'; // 'inject' or 'obstacle'

    // DOM Elements
    const presetSelect = document.getElementById('preset-select');
    const vorticitySlider = document.getElementById('param-vorticity');
    const vorticityVal = document.getElementById('val-vorticity');
    const viscSlider = document.getElementById('param-viscosity');
    const viscVal = document.getElementById('val-viscosity');
    const dyeDissipSlider = document.getElementById('param-dye-dissip');
    const dyeDissipVal = document.getElementById('val-dye-dissip');
    const pressIterSlider = document.getElementById('param-press-iter');
    const pressIterVal = document.getElementById('val-press-iter');

    const renderModeSelect = document.getElementById('render-mode-select');
    const obstacleSelect = document.getElementById('obstacle-select');
    const interactionModeSelect = document.getElementById('interaction-mode-select');
    const autoJetCheckbox = document.getElementById('autojet-enable');

    const btnPlayPause = document.getElementById('btn-play-pause');
    const btnClearFluid = document.getElementById('btn-clear-fluid');
    const btnExportPng = document.getElementById('btn-export-png');
    const btnWhiteMode = document.getElementById('btn-white-mode');
    const fpsBadge = document.getElementById('stat-fps');

    function resizeCanvas() {
        const container = canvas.parentElement;
        const rect = container.getBoundingClientRect();
        canvas.width = rect.width;
        canvas.height = rect.height;
    }

    window.addEventListener('resize', resizeCanvas);
    resizeCanvas();

    // Load Presets from Open Liberty REST
    async function loadPresets() {
        if (!presetSelect) return;
        try {
            const res = await fetch('api/fluid/presets');
            if (res.ok) {
                const presets = await res.json();
                populatePresetSelect(presets);
            } else {
                throw new Error('Local fallback');
            }
        } catch (err) {
            console.warn('Using local presets fallback for fluid dynamics');
            populateLocalPresets();
        }
    }

    function populatePresetSelect(presets) {
        presets.forEach(p => {
            const opt = document.createElement('option');
            opt.value = p.id;
            opt.textContent = `${p.name} (${p.category})`;
            opt.dataset.preset = JSON.stringify(p);
            presetSelect.appendChild(opt);
        });

        presetSelect.addEventListener('change', (e) => {
            const opt = presetSelect.selectedOptions[0];
            if (opt && opt.dataset.preset) {
                applyPreset(JSON.parse(opt.dataset.preset));
            }
        });
    }

    function populateLocalPresets() {
        const local = [
            {
                id: 'karman-street', name: 'Kármán Vortex Street', category: 'Hydrodynamics',
                vorticity: 25.0, viscosity: 0.0001, dyeDissipation: 0.992, pressureIterations: 25,
                renderMode: 'dye', palette: 'cyberpunk', obstacleType: 'cylinder'
            },
            {
                id: 'smoke-plume', name: 'Turbulent Smoke Plume', category: 'Vapor & Smoke',
                vorticity: 35.0, viscosity: 0.00005, dyeDissipation: 0.985, pressureIterations: 30,
                renderMode: 'dye', palette: 'opal', obstacleType: 'none'
            },
            {
                id: 'bioluminescent-lagoon', name: 'Bioluminescent Lagoon Jets', category: 'Marine Biology',
                vorticity: 20.0, viscosity: 0.0002, dyeDissipation: 0.996, pressureIterations: 24,
                renderMode: 'dye', palette: 'emerald', obstacleType: 'pillars'
            },
            {
                id: 'solar-plasma', name: 'Solar Plasma Ejection', category: 'Astrophysics',
                vorticity: 30.0, viscosity: 0.0003, dyeDissipation: 0.990, pressureIterations: 28,
                renderMode: 'dye', palette: 'magma', obstacleType: 'airfoil'
            },
            {
                id: 'velocity-vectors', name: 'Velocity Vector Field', category: 'Vector Calculus',
                vorticity: 15.0, viscosity: 0.0001, dyeDissipation: 0.988, pressureIterations: 20,
                renderMode: 'vectors', palette: 'carbon', obstacleType: 'cylinder'
            },
            {
                id: 'vorticity-curl', name: 'Vorticity & Curl Analysis', category: 'Fluid Kinematics',
                vorticity: 28.0, viscosity: 0.0001, dyeDissipation: 0.990, pressureIterations: 26,
                renderMode: 'vorticity', palette: 'cyberpunk', obstacleType: 'none'
            },
            {
                id: 'pure-white-ink', name: 'Pure White & Charcoal Ink', category: 'Calligraphy & Art',
                vorticity: 22.0, viscosity: 0.00008, dyeDissipation: 0.994, pressureIterations: 25,
                renderMode: 'white', palette: 'white', obstacleType: 'none'
            }
        ];
        populatePresetSelect(local);
    }

    function applyPreset(p) {
        engine.reset();
        engine.vorticityStrength = p.vorticity;
        engine.viscosity = p.viscosity;
        engine.dyeDissipation = p.dyeDissipation;
        engine.pressureIterations = p.pressureIterations;
        renderMode = p.renderMode || 'dye';
        activePalette = p.palette || 'cyberpunk';
        if (p.obstacleType) {
            engine.setObstacleShape(p.obstacleType);
            if (obstacleSelect) obstacleSelect.value = p.obstacleType;
        }

        // Sync UI Sliders
        if (vorticitySlider) { vorticitySlider.value = p.vorticity; vorticityVal.textContent = p.vorticity.toFixed(1); }
        if (viscSlider) { viscSlider.value = p.viscosity; viscVal.textContent = p.viscosity.toFixed(5); }
        if (dyeDissipSlider) { dyeDissipSlider.value = p.dyeDissipation; dyeDissipVal.textContent = p.dyeDissipation.toFixed(3); }
        if (pressIterSlider) { pressIterSlider.value = p.pressureIterations; pressIterVal.textContent = p.pressureIterations; }
        if (renderModeSelect) renderModeSelect.value = renderMode;
    }

    // UI Input listeners
    if (vorticitySlider) {
        vorticitySlider.addEventListener('input', (e) => {
            engine.vorticityStrength = parseFloat(e.target.value);
            vorticityVal.textContent = engine.vorticityStrength.toFixed(1);
        });
    }

    if (viscSlider) {
        viscSlider.addEventListener('input', (e) => {
            engine.viscosity = parseFloat(e.target.value);
            viscVal.textContent = engine.viscosity.toFixed(5);
        });
    }

    if (dyeDissipSlider) {
        dyeDissipSlider.addEventListener('input', (e) => {
            engine.dyeDissipation = parseFloat(e.target.value);
            dyeDissipVal.textContent = engine.dyeDissipation.toFixed(3);
        });
    }

    if (pressIterSlider) {
        pressIterSlider.addEventListener('input', (e) => {
            engine.pressureIterations = parseInt(e.target.value, 10);
            pressIterVal.textContent = engine.pressureIterations;
        });
    }

    if (renderModeSelect) {
        renderModeSelect.addEventListener('change', (e) => {
            renderMode = e.target.value;
        });
    }

    if (obstacleSelect) {
        obstacleSelect.addEventListener('change', (e) => {
            engine.setObstacleShape(e.target.value);
        });
    }

    if (interactionModeSelect) {
        interactionModeSelect.addEventListener('change', (e) => {
            interactionMode = e.target.value;
        });
    }

    if (autoJetCheckbox) {
        autoJetCheckbox.addEventListener('change', (e) => {
            autoJet = e.target.checked;
        });
    }

    if (btnWhiteMode) {
        btnWhiteMode.addEventListener('click', () => {
            renderMode = 'white';
            activePalette = 'white';
            if (renderModeSelect) renderModeSelect.value = 'white';
        });
    }

    if (btnClearFluid) {
        btnClearFluid.addEventListener('click', () => {
            engine.reset();
        });
    }

    if (btnPlayPause) {
        btnPlayPause.addEventListener('click', () => {
            isPlaying = !isPlaying;
            btnPlayPause.innerHTML = isPlaying ? 'Pause' : 'Resume';
        });
    }

    if (btnExportPng) {
        btnExportPng.addEventListener('click', () => {
            const link = document.createElement('a');
            link.download = `liberty-fluid-simulation-${Date.now()}.png`;
            link.href = canvas.toDataURL('image/png');
            link.click();
        });
    }

    // Mouse & Touch Interaction
    function handlePointerAction(clientX, clientY, isNew) {
        const rect = canvas.getBoundingClientRect();
        const px = clientX - rect.left;
        const py = clientY - rect.top;

        const gridX = Math.floor((px / canvas.width) * engine.w);
        const gridY = Math.floor((py / canvas.height) * engine.h);

        if (gridX < 1 || gridX > engine.w || gridY < 1 || gridY > engine.h) return;

        if (interactionMode === 'obstacle') {
            engine.addObstacleCircle(gridX, gridY, 3);
        } else {
            // Dye & Velocity Injection
            const dx = clientX - lastMouseX;
            const dy = clientY - lastMouseY;

            const paletteList = dyePalettes[activePalette] || dyePalettes['cyberpunk'];
            const color = paletteList[currentColorIndex % paletteList.length];

            const speed = Math.hypot(dx, dy);
            const intensity = Math.min(3.0, 1.0 + speed * 0.1);

            engine.addDye(gridX, gridY, color.r * intensity, color.g * intensity, color.b * intensity, 4);
            engine.addVelocity(gridX, gridY, dx * 0.4, dy * 0.4, 4);

            if (Math.random() < 0.2) {
                currentColorIndex++;
            }
        }

        lastMouseX = clientX;
        lastMouseY = clientY;
    }

    canvas.addEventListener('mousedown', (e) => {
        isMouseDown = true;
        lastMouseX = e.clientX;
        lastMouseY = e.clientY;
        handlePointerAction(e.clientX, e.clientY, true);
    });

    window.addEventListener('mouseup', () => {
        isMouseDown = false;
    });

    canvas.addEventListener('mousemove', (e) => {
        if (!isMouseDown) return;
        handlePointerAction(e.clientX, e.clientY, false);
    });

    canvas.addEventListener('touchstart', (e) => {
        if (e.touches.length > 0) {
            isMouseDown = true;
            lastMouseX = e.touches[0].clientX;
            lastMouseY = e.touches[0].clientY;
            handlePointerAction(e.touches[0].clientX, e.touches[0].clientY, true);
        }
    });

    canvas.addEventListener('touchmove', (e) => {
        if (isMouseDown && e.touches.length > 0) {
            handlePointerAction(e.touches[0].clientX, e.touches[0].clientY, false);
        }
    });

    canvas.addEventListener('touchend', () => {
        isMouseDown = false;
    });

    // Auto continuous nozzle jet
    let jetTimer = 0;
    function injectAutoWindTunnel() {
        jetTimer++;
        const midY = Math.floor(engine.h / 2);
        const paletteList = dyePalettes[activePalette] || dyePalettes['cyberpunk'];

        // Inject continuous steady inflow from left wall
        for (let j = 4; j < engine.h - 4; j += 2) {
            const col = paletteList[Math.floor(j / 10) % paletteList.length];
            const wave = Math.sin(jetTimer * 0.05 + j * 0.2) * 0.3;
            engine.addVelocity(3, j, 1.2 + wave, 0.05 * wave, 2);
            if (j % 4 === 0) {
                engine.addDye(3, j, col.r * 0.6, col.g * 0.6, col.b * 0.6, 2);
            }
        }
    }

    // Main Simulation & Animation Loop
    function animate(currentTime) {
        if (isPlaying) {
            if (autoJet) {
                injectAutoWindTunnel();
            }
            engine.step();
        }

        engine.render(ctx, { mode: renderMode, palette: activePalette });

        frameCount++;
        if (currentTime - lastFpsTime >= 500) {
            currentFps = Math.round((frameCount * 1000) / (currentTime - lastFpsTime));
            frameCount = 0;
            lastFpsTime = currentTime;
            if (fpsBadge) {
                fpsBadge.textContent = `${currentFps} fps`;
            }
        }

        requestAnimationFrame(animate);
    }

    loadPresets();
    requestAnimationFrame(animate);
});
