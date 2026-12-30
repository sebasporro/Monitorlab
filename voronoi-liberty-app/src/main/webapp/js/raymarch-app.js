/**
 * Liberty on Liberty - 3D Fractal Raymarching Studio Controller
 */
document.addEventListener('DOMContentLoaded', () => {
    const canvas = document.getElementById('raymarch-canvas');
    if (!canvas) return;

    const engine = new RaymarchEngine(canvas);

    // State
    let isPlaying = true;
    let isOrbiting = false;
    let isPanning = false;
    let lastMouseX = 0;
    let lastMouseY = 0;
    let animationId = null;
    let startTime = performance.now();
    let currentFps = 60;
    let frameCount = 0;
    let lastFpsTime = performance.now();

    // DOM Elements
    const fpsBadge = document.getElementById('fps-counter');
    const fractalTypeSelect = document.getElementById('fractal-type');
    const powerSlider = document.getElementById('param-power');
    const powerVal = document.getElementById('val-power');
    const iterSlider = document.getElementById('param-iterations');
    const iterVal = document.getElementById('val-iterations');
    const stepSlider = document.getElementById('param-steps');
    const stepVal = document.getElementById('val-steps');
    const stepRelaxSlider = document.getElementById('param-step-relax');
    const stepRelaxVal = document.getElementById('val-step-relax');
    const surfDistSlider = document.getElementById('param-surf-dist');
    const surfDistVal = document.getElementById('val-surf-dist');
    const aoSlider = document.getElementById('param-ao');
    const aoVal = document.getElementById('val-ao');
    const glowSlider = document.getElementById('param-glow');
    const glowVal = document.getElementById('val-glow');
    const shadowSlider = document.getElementById('param-shadow');
    const shadowVal = document.getElementById('val-shadow');
    const paletteSelect = document.getElementById('palette-select');

    const sliceEnableCheckbox = document.getElementById('slice-enable');
    const sliceOffsetSlider = document.getElementById('slice-offset');
    const sliceOffsetVal = document.getElementById('val-slice-offset');
    const sliceAxisSelect = document.getElementById('slice-axis');

    const btnPlayPause = document.getElementById('btn-play-pause');
    const btnResetCamera = document.getElementById('btn-reset-camera');
    const btnSnapshot = document.getElementById('btn-snapshot');
    const presetsContainer = document.getElementById('presets-list');

    // UI Helper to sync sliders
    function syncUI() {
        if (fractalTypeSelect) fractalTypeSelect.value = getFractalNameByIndex(engine.params.fractalType);
        if (powerSlider) { powerSlider.value = engine.params.power; powerVal.textContent = engine.params.power.toFixed(1); }
        if (iterSlider) { iterSlider.value = engine.params.maxIterations; iterVal.textContent = engine.params.maxIterations; }
        if (stepSlider) { stepSlider.value = engine.params.maxSteps; stepVal.textContent = engine.params.maxSteps; }
        if (stepRelaxSlider) { stepRelaxSlider.value = engine.params.stepRelaxation; stepRelaxVal.textContent = engine.params.stepRelaxation.toFixed(2); }
        if (surfDistSlider) { surfDistSlider.value = engine.params.surfaceDistance; surfDistVal.textContent = engine.params.surfaceDistance.toFixed(4); }
        if (aoSlider) { aoSlider.value = engine.params.aoIntensity; aoVal.textContent = engine.params.aoIntensity.toFixed(2); }
        if (glowSlider) { glowSlider.value = engine.params.glowIntensity; glowVal.textContent = engine.params.glowIntensity.toFixed(2); }
        if (shadowSlider) { shadowSlider.value = engine.params.shadowSoftness; shadowVal.textContent = engine.params.shadowSoftness.toFixed(1); }
        if (paletteSelect) paletteSelect.value = getPaletteNameByIndex(engine.params.palette);
        if (sliceEnableCheckbox) sliceEnableCheckbox.checked = engine.params.sliceEnabled;
    }

    function getFractalNameByIndex(idx) {
        const names = ['mandelbulb', 'julia3d', 'menger', 'mandelbox', 'gyroid', 'apollonian'];
        return names[idx] || 'mandelbulb';
    }

    function getPaletteNameByIndex(idx) {
        const names = ['cyberpunk', 'bioluminescent', 'solar', 'opal', 'magma', 'amethyst', 'carbon', 'white'];
        return names[idx] || 'cyberpunk';
    }

    // Load presets from Liberty backend
    async function loadPresets() {
        if (!presetsContainer) return;
        try {
            const res = await fetch('api/raymarch/presets');
            if (res.ok) {
                const presets = await res.json();
                renderPresetButtons(presets);
            } else {
                throw new Error('Fallback to local presets');
            }
        } catch (err) {
            console.warn('Using local fallback presets for Raymarching studio');
            renderLocalFallbackPresets();
        }
    }

    function renderPresetButtons(presets) {
        presetsContainer.innerHTML = '';
        presets.forEach(p => {
            const card = document.createElement('div');
            card.className = 'preset-chip';
            card.innerHTML = `
                <div class="preset-chip-title">${p.name}</div>
                <div class="preset-chip-desc">${p.description}</div>
                <div class="preset-chip-tags">${p.tags ? p.tags.map(t => `<span class="preset-tag">${t}</span>`).join('') : ''}</div>
            `;
            card.addEventListener('click', () => {
                applyPreset(p);
                document.querySelectorAll('.preset-chip').forEach(el => el.classList.remove('active'));
                card.classList.add('active');
            });
            presetsContainer.appendChild(card);
        });
    }

    function renderLocalFallbackPresets() {
        const localPresets = [
            {
                id: 'mandelbulb-classic',
                name: 'Classic Power-8 Mandelbulb',
                description: 'The canonical 8th-order 3D Mandelbulb fractal constructed with spherical coordinates.',
                fractalType: 'mandelbulb', power: 8.0, maxIterations: 16, maxSteps: 120,
                stepRelaxation: 0.9, surfaceDistance: 0.0015, aoIntensity: 1.0, glowIntensity: 0.35,
                shadowSoftness: 16.0, palette: 'cyberpunk', cameraDistance: 2.8, cameraRotX: 0.35, cameraRotY: 0.75,
                tags: ['Mandelbulb', 'Power 8', 'Cyberpunk']
            },
            {
                id: 'julia-hypercomplex',
                name: 'Quaternion Julia 4D Slice',
                description: '3D hyperplane slice through the four-dimensional Quaternion Julia set q ↦ q² + C.',
                fractalType: 'julia3d', power: 2.0, maxIterations: 14, maxSteps: 110,
                stepRelaxation: 0.85, surfaceDistance: 0.0012, aoIntensity: 1.2, glowIntensity: 0.5,
                shadowSoftness: 20.0, palette: 'bioluminescent', cameraDistance: 2.4, cameraRotX: -0.2, cameraRotY: 1.1,
                sliceParams: [-0.2, 0.6, 0.4, -0.3],
                tags: ['Quaternion', 'Julia 4D', 'Bioluminescent']
            },
            {
                id: 'menger-sponge',
                name: 'Menger Sponge IFS',
                description: 'Iterated Function System fractal cube with recursive spatial domain folding.',
                fractalType: 'menger', power: 3.0, maxIterations: 5, maxSteps: 100,
                stepRelaxation: 0.95, surfaceDistance: 0.002, aoIntensity: 1.4, glowIntensity: 0.25,
                shadowSoftness: 24.0, palette: 'carbon', cameraDistance: 2.6, cameraRotX: 0.45, cameraRotY: 0.55,
                tags: ['Menger Sponge', 'IFS', 'IBM Carbon']
            },
            {
                id: 'white-ceramic-bulb',
                name: 'Pure White Ceramic Mandelbulb',
                description: 'Pure white architectural clay lighting with deep soft contact shadows.',
                fractalType: 'mandelbulb', power: 6.0, maxIterations: 14, maxSteps: 120,
                stepRelaxation: 0.9, surfaceDistance: 0.0015, aoIntensity: 1.6, glowIntensity: 0.1,
                shadowSoftness: 28.0, palette: 'white', cameraDistance: 2.7, cameraRotX: 0.4, cameraRotY: 0.7,
                tags: ['Pure White', 'Ceramic', 'Minimalist']
            }
        ];
        renderPresetButtons(localPresets);
    }

    function applyPreset(p) {
        engine.params.fractalType = p.fractalType;
        engine.params.power = p.power;
        engine.params.maxIterations = p.maxIterations;
        engine.params.maxSteps = p.maxSteps;
        engine.params.stepRelaxation = p.stepRelaxation;
        engine.params.surfaceDistance = p.surfaceDistance;
        engine.params.aoIntensity = p.aoIntensity;
        engine.params.glowIntensity = p.glowIntensity;
        engine.params.shadowSoftness = p.shadowSoftness;
        engine.params.palette = p.palette;
        engine.camera.distance = p.cameraDistance || 2.8;
        engine.camera.pitch = p.cameraRotX || 0.35;
        engine.camera.yaw = p.cameraRotY || 0.75;
        if (p.sliceParams) {
            engine.params.juliaC = p.sliceParams;
        }
        syncUI();
    }

    // Input Events
    if (fractalTypeSelect) {
        fractalTypeSelect.addEventListener('change', (e) => {
            engine.params.fractalType = e.target.value;
        });
    }

    if (powerSlider) {
        powerSlider.addEventListener('input', (e) => {
            engine.params.power = parseFloat(e.target.value);
            powerVal.textContent = engine.params.power.toFixed(1);
        });
    }

    if (iterSlider) {
        iterSlider.addEventListener('input', (e) => {
            engine.params.maxIterations = parseInt(e.target.value, 10);
            iterVal.textContent = engine.params.maxIterations;
        });
    }

    if (stepSlider) {
        stepSlider.addEventListener('input', (e) => {
            engine.params.maxSteps = parseInt(e.target.value, 10);
            stepVal.textContent = engine.params.maxSteps;
        });
    }

    if (stepRelaxSlider) {
        stepRelaxSlider.addEventListener('input', (e) => {
            engine.params.stepRelaxation = parseFloat(e.target.value);
            stepRelaxVal.textContent = engine.params.stepRelaxation.toFixed(2);
        });
    }

    if (surfDistSlider) {
        surfDistSlider.addEventListener('input', (e) => {
            engine.params.surfaceDistance = parseFloat(e.target.value);
            surfDistVal.textContent = engine.params.surfaceDistance.toFixed(4);
        });
    }

    if (aoSlider) {
        aoSlider.addEventListener('input', (e) => {
            engine.params.aoIntensity = parseFloat(e.target.value);
            aoVal.textContent = engine.params.aoIntensity.toFixed(2);
        });
    }

    if (glowSlider) {
        glowSlider.addEventListener('input', (e) => {
            engine.params.glowIntensity = parseFloat(e.target.value);
            glowVal.textContent = engine.params.glowIntensity.toFixed(2);
        });
    }

    if (shadowSlider) {
        shadowSlider.addEventListener('input', (e) => {
            engine.params.shadowSoftness = parseFloat(e.target.value);
            shadowVal.textContent = engine.params.shadowSoftness.toFixed(1);
        });
    }

    if (paletteSelect) {
        paletteSelect.addEventListener('change', (e) => {
            engine.params.palette = e.target.value;
        });
    }

    if (sliceEnableCheckbox) {
        sliceEnableCheckbox.addEventListener('change', (e) => {
            engine.params.sliceEnabled = e.target.checked;
        });
    }

    if (sliceOffsetSlider) {
        sliceOffsetSlider.addEventListener('input', (e) => {
            const offset = parseFloat(e.target.value);
            sliceOffsetVal.textContent = offset.toFixed(2);
            updateSlicePlane();
        });
    }

    if (sliceAxisSelect) {
        sliceAxisSelect.addEventListener('change', () => {
            updateSlicePlane();
        });
    }

    function updateSlicePlane() {
        const axis = sliceAxisSelect ? sliceAxisSelect.value : 'y';
        const offset = sliceOffsetSlider ? parseFloat(sliceOffsetSlider.value) : 0.0;
        let normal = [0, 1, 0];
        if (axis === 'x') normal = [1, 0, 0];
        if (axis === 'z') normal = [0, 0, 1];
        if (axis === 'diag') normal = [0.7071, 0.7071, 0];
        engine.params.slicePlane = [normal[0], normal[1], normal[2], offset];
    }

    // Camera Orbit Mouse & Touch Handlers
    canvas.addEventListener('mousedown', (e) => {
        if (e.button === 0) {
            isOrbiting = true;
        } else if (e.button === 2) {
            isPanning = true;
        }
        lastMouseX = e.clientX;
        lastMouseY = e.clientY;
    });

    window.addEventListener('mouseup', () => {
        isOrbiting = false;
        isPanning = false;
    });

    window.addEventListener('mousemove', (e) => {
        if (!isOrbiting && !isPanning) return;
        const dx = e.clientX - lastMouseX;
        const dy = e.clientY - lastMouseY;
        lastMouseX = e.clientX;
        lastMouseY = e.clientY;

        if (isOrbiting) {
            engine.camera.yaw += dx * 0.008;
            engine.camera.pitch = Math.max(-1.45, Math.min(1.45, engine.camera.pitch + dy * 0.008));
        } else if (isPanning) {
            // Pan camera target
            const speed = engine.camera.distance * 0.001;
            engine.camera.target[0] -= dx * speed * Math.cos(engine.camera.yaw);
            engine.camera.target[2] -= dx * speed * Math.sin(engine.camera.yaw);
            engine.camera.target[1] += dy * speed;
        }
    });

    canvas.addEventListener('contextmenu', (e) => e.preventDefault());

    canvas.addEventListener('wheel', (e) => {
        e.preventDefault();
        const delta = e.deltaY * 0.0015;
        engine.camera.distance = Math.max(0.8, Math.min(10.0, engine.camera.distance * (1 + delta)));
    }, { passive: false });

    // Touch support for mobile/tablets
    let initialPinchDist = null;
    canvas.addEventListener('touchstart', (e) => {
        if (e.touches.length === 1) {
            isOrbiting = true;
            lastMouseX = e.touches[0].clientX;
            lastMouseY = e.touches[0].clientY;
        } else if (e.touches.length === 2) {
            isOrbiting = false;
            const dx = e.touches[0].clientX - e.touches[1].clientX;
            const dy = e.touches[0].clientY - e.touches[1].clientY;
            initialPinchDist = Math.hypot(dx, dy);
        }
    });

    canvas.addEventListener('touchmove', (e) => {
        if (e.touches.length === 1 && isOrbiting) {
            const dx = e.touches[0].clientX - lastMouseX;
            const dy = e.touches[0].clientY - lastMouseY;
            lastMouseX = e.touches[0].clientX;
            lastMouseY = e.touches[0].clientY;
            engine.camera.yaw += dx * 0.008;
            engine.camera.pitch = Math.max(-1.45, Math.min(1.45, engine.camera.pitch + dy * 0.008));
        } else if (e.touches.length === 2 && initialPinchDist) {
            const dx = e.touches[0].clientX - e.touches[1].clientX;
            const dy = e.touches[0].clientY - e.touches[1].clientY;
            const dist = Math.hypot(dx, dy);
            const factor = initialPinchDist / dist;
            engine.camera.distance = Math.max(0.8, Math.min(10.0, engine.camera.distance * factor));
            initialPinchDist = dist;
        }
    });

    canvas.addEventListener('touchend', () => {
        isOrbiting = false;
        initialPinchDist = null;
    });

    // Button controls
    if (btnPlayPause) {
        btnPlayPause.addEventListener('click', () => {
            isPlaying = !isPlaying;
            btnPlayPause.innerHTML = isPlaying ? 
                `<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><rect x="6" y="4" width="4" height="16"></rect><rect x="14" y="4" width="4" height="16"></rect></svg> Pause` :
                `<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><polygon points="5 3 19 12 5 21 5 3"></polygon></svg> Resume`;
        });
    }

    if (btnResetCamera) {
        btnResetCamera.addEventListener('click', () => {
            engine.camera.distance = 2.8;
            engine.camera.pitch = 0.35;
            engine.camera.yaw = 0.75;
            engine.camera.target = [0, 0, 0];
        });
    }

    if (btnSnapshot) {
        btnSnapshot.addEventListener('click', () => {
            // Render snapshot and save
            engine.render((performance.now() - startTime) / 1000.0);
            const link = document.createElement('a');
            link.download = `liberty-fractal-raymarch-${Date.now()}.png`;
            link.href = canvas.toDataURL('image/png');
            link.click();
        });
    }

    // Main Animation Loop
    function animate(currentTime) {
        const timeSeconds = (currentTime - startTime) / 1000.0;

        if (isPlaying) {
            // Auto subtle orbit rotation when not interacting
            if (!isOrbiting) {
                engine.camera.yaw += 0.003;
            }
            // Morph 4D Julia parameters gently if active
            if (engine.params.fractalType === 1 || engine.params.fractalType === 'julia3d') {
                const jc = engine.params.juliaC;
                jc[3] = -0.3 + 0.25 * Math.sin(timeSeconds * 0.4);
            }
        }

        engine.render(timeSeconds);

        // Compute FPS
        frameCount++;
        if (currentTime - lastFpsTime >= 500) {
            currentFps = Math.round((frameCount * 1000) / (currentTime - lastFpsTime));
            frameCount = 0;
            lastFpsTime = currentTime;
            if (fpsBadge) {
                fpsBadge.textContent = `${currentFps} FPS`;
            }
        }

        animationId = requestAnimationFrame(animate);
    }

    // Initialize
    syncUI();
    loadPresets();
    animationId = requestAnimationFrame(animate);
});
