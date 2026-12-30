/**
 * Liberty on Liberty - 3D Fractal Raymarching SDF WebGL 2 Engine
 * Sphere tracing through 3D Signed Distance Fields with soft shadows, AO, and glow.
 */
class RaymarchEngine {
    constructor(canvas) {
        this.canvas = canvas;
        this.gl = canvas.getContext('webgl2', { preserveDrawingBuffer: true, antialias: false, powerPreference: 'high-performance' });

        if (!this.gl) {
            console.warn('WebGL 2 not supported, falling back to WebGL 1 / experimental');
            this.gl = canvas.getContext('webgl') || canvas.getContext('experimental-webgl');
        }

        // Camera & orbital controls
        this.camera = {
            distance: 2.8,
            target: [0, 0, 0],
            yaw: 0.75,
            pitch: 0.35,
            fov: 50.0
        };

        // Fractal & raymarching parameters
        this.params = {
            fractalType: 0, // 0: Mandelbulb, 1: Julia4D, 2: Menger, 3: Mandelbox, 4: Gyroid, 5: Apollonian
            power: 8.0,
            maxIterations: 16,
            maxSteps: 120,
            stepRelaxation: 0.9,
            surfaceDistance: 0.0015,
            aoIntensity: 1.0,
            glowIntensity: 0.35,
            shadowSoftness: 16.0,
            palette: 0, // 0: Cyberpunk, 1: Bioluminescent, 2: Solar, 3: Opal, 4: Magma, 5: Amethyst, 6: Carbon, 7: White
            slicePlane: [0.0, 0.0, 0.0, 0.0], // normal (xyz) and offset (w)
            sliceEnabled: false,
            juliaC: [-0.2, 0.6, 0.4, -0.3],
            mandelboxScale: -2.0,
            animate: true,
            morphTime: 0.0
        };

        this.initShaders();
        this.initGeometry();
    }

    initShaders() {
        const gl = this.gl;
        if (!gl) return;

        const vsSource = `#version 300 es
            in vec2 a_position;
            out vec2 v_uv;
            void main() {
                v_uv = a_position * 0.5 + 0.5;
                gl_Position = vec4(a_position, 0.0, 1.0);
            }
        `;

        const fsSource = `#version 300 es
            precision highp float;
            in vec2 v_uv;
            out vec4 fragColor;

            uniform vec2 u_resolution;
            uniform float u_time;
            uniform vec3 u_camPos;
            uniform vec3 u_camTarget;
            uniform float u_fov;

            uniform int u_fractalType;
            uniform float u_power;
            uniform int u_maxIterations;
            uniform int u_maxSteps;
            uniform float u_stepRelaxation;
            uniform float u_surfaceDist;
            uniform float u_aoIntensity;
            uniform float u_glowIntensity;
            uniform float u_shadowSoftness;
            uniform int u_palette;
            uniform vec4 u_juliaC;
            uniform float u_mandelboxScale;
            uniform vec4 u_slicePlane;
            uniform int u_sliceEnabled;

            // Palette functions (Inigo Quilez cosine gradients)
            vec3 cosinePalette(float t, vec3 a, vec3 b, vec3 c, vec3 d) {
                return a + b * cos(6.2831853 * (c * t + d));
            }

            vec3 getPaletteColor(float t, int pType) {
                if (pType == 0) {
                    // Cyberpunk Neon
                    return cosinePalette(t, vec3(0.5, 0.2, 0.8), vec3(0.5, 0.8, 0.5), vec3(1.0, 1.0, 1.0), vec3(0.0, 0.33, 0.67));
                } else if (pType == 1) {
                    // Bioluminescent Emerald & Teal
                    return cosinePalette(t, vec3(0.1, 0.5, 0.4), vec3(0.2, 0.5, 0.5), vec3(1.0, 1.0, 1.0), vec3(0.1, 0.5, 0.6));
                } else if (pType == 2) {
                    // Solar Flare
                    return cosinePalette(t, vec3(0.8, 0.4, 0.1), vec3(0.5, 0.4, 0.2), vec3(1.0, 1.0, 1.0), vec3(0.0, 0.1, 0.2));
                } else if (pType == 3) {
                    // Quantum Opal
                    return cosinePalette(t, vec3(0.5, 0.5, 0.5), vec3(0.5, 0.5, 0.5), vec3(2.0, 1.0, 0.0), vec3(0.5, 0.20, 0.25));
                } else if (pType == 4) {
                    // Molten Magma
                    return cosinePalette(t, vec3(0.5, 0.2, 0.0), vec3(0.5, 0.4, 0.0), vec3(1.0, 1.0, 0.5), vec3(0.0, 0.15, 0.30));
                } else if (pType == 5) {
                    // Amethyst Crystal
                    return cosinePalette(t, vec3(0.4, 0.2, 0.6), vec3(0.4, 0.3, 0.4), vec3(1.0, 1.0, 1.0), vec3(0.25, 0.4, 0.7));
                } else if (pType == 6) {
                    // IBM Carbon Tech
                    return cosinePalette(t, vec3(0.1, 0.3, 0.7), vec3(0.2, 0.3, 0.4), vec3(1.0, 1.0, 1.0), vec3(0.5, 0.6, 0.7));
                } else {
                    // Pure White Ceramic with subtle shading
                    return vec3(0.92, 0.94, 0.96);
                }
            }

            // Signed Distance Fields (SDFs)
            
            // 1. 3D Mandelbulb SDF
            float sdMandelbulb(vec3 pos, out float trap) {
                vec3 z = pos;
                float dr = 1.0;
                float r = 0.0;
                trap = 1e10;
                float p = u_power;

                for (int i = 0; i < 32; i++) {
                    if (i >= u_maxIterations) break;
                    r = length(z);
                    if (r > 4.0) break;
                    trap = min(trap, r);

                    // Convert to spherical coordinates
                    float theta = acos(clamp(z.z / r, -1.0, 1.0));
                    float phi = atan(z.y, z.x);
                    dr = pow(r, p - 1.0) * p * dr + 1.0;

                    // Scale and rotate
                    float zr = pow(r, p);
                    theta = theta * p;
                    phi = phi * p;

                    // Convert back to cartesian coordinates
                    z = zr * vec3(sin(theta) * cos(phi), sin(phi) * sin(theta), cos(theta)) + pos;
                }
                return 0.5 * log(r) * r / dr;
            }

            // Quaternion math for Julia 4D
            vec4 qSquare(vec4 q) {
                return vec4(
                    q.x*q.x - q.y*q.y - q.z*q.z - q.w*q.w,
                    2.0 * q.x * q.yzw
                );
            }

            // 2. Quaternion Julia 4D SDF
            float sdJulia4D(vec3 pos, out float trap) {
                vec4 z = vec4(pos, u_juliaC.w);
                vec4 c = u_juliaC;
                float dr = 1.0;
                float r = 0.0;
                trap = 1e10;

                for (int i = 0; i < 32; i++) {
                    if (i >= u_maxIterations) break;
                    r = length(z);
                    if (r > 4.0) break;
                    trap = min(trap, dot(z.xyz, z.xyz));

                    dr = 2.0 * r * dr;
                    z = qSquare(z) + c;
                }
                return 0.5 * log(r) * r / dr;
            }

            // 3. Menger Sponge IFS SDF
            float sdBox(vec3 p, vec3 b) {
                vec3 q = abs(p) - b;
                return length(max(q, 0.0)) + min(max(q.x, max(q.y, q.z)), 0.0);
            }

            float sdMenger(vec3 pos, out float trap) {
                float d = sdBox(pos, vec3(1.0));
                float s = 1.0;
                trap = 1e10;

                for (int i = 0; i < 8; i++) {
                    if (i >= u_maxIterations) break;
                    vec3 a = mod(pos * s, 2.0) - 1.0;
                    s *= 3.0;
                    vec3 r = abs(1.0 - 3.0 * abs(a));
                    float da = max(r.x, r.y);
                    float db = max(r.y, r.z);
                    float dc = max(r.z, r.x);
                    float c = (min(da, min(db, dc)) - 1.0) / s;

                    if (c > d) {
                        d = c;
                    }
                    trap = min(trap, length(a));
                }
                return d;
            }

            // 4. Mandelbox SDF (Tanimoto)
            void boxFold(inout vec3 z, float limit) {
                z = clamp(z, -limit, limit) * 2.0 - z;
            }

            void sphereFold(inout vec3 z, float minR, float maxR, inout float dz) {
                float r2 = dot(z, z);
                if (r2 < minR * minR) {
                    float temp = (maxR * maxR) / (minR * minR);
                    z *= temp;
                    dz *= temp;
                } else if (r2 < maxR * maxR) {
                    float temp = (maxR * maxR) / r2;
                    z *= temp;
                    dz *= temp;
                }
            }

            float sdMandelbox(vec3 pos, out float trap) {
                vec3 offset = pos;
                vec3 z = pos;
                float dr = 1.0;
                float scale = u_mandelboxScale;
                trap = 1e10;

                for (int n = 0; n < 24; n++) {
                    if (n >= u_maxIterations) break;
                    boxFold(z, 1.0);
                    sphereFold(z, 0.5, 1.0, dr);
                    z = scale * z + offset;
                    dr = dr * abs(scale) + 1.0;
                    trap = min(trap, length(z));
                }
                return (length(z) - 0.2) / abs(dr);
            }

            // 5. Infinite Gyroid TPMS SDF
            float sdGyroid(vec3 pos, out float trap) {
                float scale = u_power * 0.5;
                vec3 p = pos * scale;
                float g = dot(sin(p), cos(p.zxy)) + dot(cos(p), sin(p.zxy));
                float thick = 0.35;
                float d = (abs(g) - thick) / scale;
                // Bounding sphere
                float boundingSphere = length(pos) - 1.6;
                trap = abs(g);
                return max(d, boundingSphere);
            }

            // 6. Apollonian Gasket SDF
            float sdApollonian(vec3 pos, out float trap) {
                float scale = 1.0;
                trap = 1e10;
                for (int i = 0; i < 16; i++) {
                    if (i >= u_maxIterations) break;
                    pos = -1.0 + 2.0 * fract(0.5 * pos + 0.5);
                    float r2 = dot(pos, pos);
                    float k = 1.2 / r2;
                    pos *= k;
                    scale *= k;
                    trap = min(trap, r2);
                }
                return 0.25 * abs(pos.y) / scale;
            }

            // Master Scene Distance Evaluator
            float mapScene(vec3 pos, out float trap) {
                float d = 1e10;
                if (u_fractalType == 0) {
                    d = sdMandelbulb(pos, trap);
                } else if (u_fractalType == 1) {
                    d = sdJulia4D(pos, trap);
                } else if (u_fractalType == 2) {
                    d = sdMenger(pos, trap);
                } else if (u_fractalType == 3) {
                    d = sdMandelbox(pos, trap);
                } else if (u_fractalType == 4) {
                    d = sdGyroid(pos, trap);
                } else {
                    d = sdApollonian(pos, trap);
                }

                // Slicing plane intersection
                if (u_sliceEnabled == 1) {
                    float planeDist = dot(pos, normalize(u_slicePlane.xyz)) - u_slicePlane.w;
                    d = max(d, -planeDist);
                }

                return d;
            }

            // Normal estimation via tetrahedral gradient
            vec3 calcNormal(vec3 p) {
                float dummy;
                vec2 e = vec2(1.0, -1.0) * 0.001;
                return normalize(
                    e.xyy * mapScene(p + e.xyy, dummy) +
                    e.yyx * mapScene(p + e.yyx, dummy) +
                    e.yxy * mapScene(p + e.yxy, dummy) +
                    e.xxx * mapScene(p + e.xxx, dummy)
                );
            }

            // Soft shadow cone tracing
            float calcSoftShadow(vec3 ro, vec3 rd, float mint, float maxt, float k) {
                float res = 1.0;
                float t = mint;
                float dummy;
                for (int i = 0; i < 32; i++) {
                    float h = mapScene(ro + rd * t, dummy);
                    if (h < 0.0005) return 0.0;
                    res = min(res, k * h / t);
                    t += clamp(h, 0.01, 0.15);
                    if (t > maxt) break;
                }
                return clamp(res, 0.0, 1.0);
            }

            // Ambient occlusion from distance samples
            float calcAO(vec3 p, vec3 n) {
                float occ = 0.0;
                float sca = 1.0;
                float dummy;
                for (int i = 0; i < 5; i++) {
                    float hr = 0.01 + 0.05 * float(i);
                    vec3 aopos = n * hr + p;
                    float dd = mapScene(aopos, dummy);
                    occ += -(dd - hr) * sca;
                    sca *= 0.75;
                }
                return clamp(1.0 - 2.0 * occ * u_aoIntensity, 0.0, 1.0);
            }

            void main() {
                vec2 p = (gl_FragCoord.xy * 2.0 - u_resolution.xy) / min(u_resolution.x, u_resolution.y);

                // Ray setup
                vec3 ro = u_camPos;
                vec3 ta = u_camTarget;
                vec3 ww = normalize(ta - ro);
                vec3 uu = normalize(cross(ww, vec3(0.0, 1.0, 0.0)));
                vec3 vv = normalize(cross(uu, ww));
                float fovRad = radians(u_fov);
                vec3 rd = normalize(p.x * uu + p.y * vv + (1.0 / tan(fovRad * 0.5)) * ww);

                // Sphere Tracing Raymarch Loop
                float t = 0.1;
                float maxT = 15.0;
                float trap = 1e10;
                float minTrap = 1e10;
                float glow = 0.0;
                int stepsTaken = 0;
                bool hit = false;

                for (int i = 0; i < 200; i++) {
                    if (i >= u_maxSteps || t > maxT) break;
                    stepsTaken = i;
                    vec3 currentPos = ro + rd * t;
                    float d = mapScene(currentPos, trap);
                    minTrap = min(minTrap, trap);
                    glow += exp(-abs(d) * 5.0) * u_glowIntensity * 0.08;

                    if (abs(d) < u_surfaceDist * (1.0 + t * 0.02)) {
                        hit = true;
                        break;
                    }
                    t += d * u_stepRelaxation;
                }

                // Shading & Lighting
                vec3 col = vec3(0.04, 0.05, 0.08); // Dark atmospheric background

                if (hit) {
                    vec3 pos = ro + rd * t;
                    vec3 nor = calcNormal(pos);

                    // Dual key & fill lights
                    vec3 lightPos1 = normalize(vec3(1.5, 2.5, 2.0));
                    vec3 lightPos2 = normalize(vec3(-2.0, -1.0, -1.5));

                    float dif1 = max(dot(nor, lightPos1), 0.0);
                    float dif2 = max(dot(nor, lightPos2), 0.0) * 0.35;
                    float amb = 0.15;

                    // Specular Blinn-Phong
                    vec3 hal1 = normalize(lightPos1 - rd);
                    float spe1 = pow(max(dot(nor, hal1), 0.0), 32.0) * dif1;

                    // Shadow and AO
                    float shadow = calcSoftShadow(pos + nor * 0.005, lightPos1, 0.02, 4.0, u_shadowSoftness);
                    float ao = calcAO(pos, nor);

                    // Material Color from orbit trap & iteration count
                    float colorFactor = clamp(minTrap * 0.8 + float(stepsTaken) / float(u_maxSteps) * 0.6, 0.0, 1.0);
                    vec3 matColor = getPaletteColor(colorFactor, u_palette);

                    vec3 lighting = (dif1 * shadow + amb) * vec3(1.0, 0.95, 0.9) + dif2 * vec3(0.4, 0.6, 0.9);
                    col = matColor * lighting * ao + spe1 * shadow * vec3(1.0, 0.9, 0.8) * 0.8;

                    // Distance fog
                    float fog = 1.0 - exp(-t * 0.12);
                    col = mix(col, vec3(0.04, 0.05, 0.08), fog);
                }

                // Add volumetric glow
                vec3 glowCol = getPaletteColor(float(stepsTaken) / float(u_maxSteps), u_palette);
                col += glow * glowCol;

                // Subtle vignette
                vec2 q = gl_FragCoord.xy / u_resolution.xy;
                col *= 0.5 + 0.5 * pow(16.0 * q.x * q.y * (1.0 - q.x) * (1.0 - q.y), 0.2);

                // Tone mapping and gamma correction
                col = col / (1.0 + col);
                col = pow(col, vec3(1.0 / 2.2));

                fragColor = vec4(col, 1.0);
            }
        `;

        this.program = this.createProgram(vsSource, fsSource);
        if (!this.program) return;

        // Cache uniform locations
        this.uniforms = {
            resolution: gl.getUniformLocation(this.program, 'u_resolution'),
            time: gl.getUniformLocation(this.program, 'u_time'),
            camPos: gl.getUniformLocation(this.program, 'u_camPos'),
            camTarget: gl.getUniformLocation(this.program, 'u_camTarget'),
            fov: gl.getUniformLocation(this.program, 'u_fov'),
            fractalType: gl.getUniformLocation(this.program, 'u_fractalType'),
            power: gl.getUniformLocation(this.program, 'u_power'),
            maxIterations: gl.getUniformLocation(this.program, 'u_maxIterations'),
            maxSteps: gl.getUniformLocation(this.program, 'u_maxSteps'),
            stepRelaxation: gl.getUniformLocation(this.program, 'u_stepRelaxation'),
            surfaceDist: gl.getUniformLocation(this.program, 'u_surfaceDist'),
            aoIntensity: gl.getUniformLocation(this.program, 'u_aoIntensity'),
            glowIntensity: gl.getUniformLocation(this.program, 'u_glowIntensity'),
            shadowSoftness: gl.getUniformLocation(this.program, 'u_shadowSoftness'),
            palette: gl.getUniformLocation(this.program, 'u_palette'),
            juliaC: gl.getUniformLocation(this.program, 'u_juliaC'),
            mandelboxScale: gl.getUniformLocation(this.program, 'u_mandelboxScale'),
            slicePlane: gl.getUniformLocation(this.program, 'u_slicePlane'),
            sliceEnabled: gl.getUniformLocation(this.program, 'u_sliceEnabled')
        };
    }

    createProgram(vsSource, fsSource) {
        const gl = this.gl;
        const vs = this.compileShader(gl.VERTEX_SHADER, vsSource);
        const fs = this.compileShader(gl.FRAGMENT_SHADER, fsSource);
        if (!vs || !fs) return null;

        const program = gl.createProgram();
        gl.attachShader(program, vs);
        gl.attachShader(program, fs);
        gl.linkProgram(program);

        if (!gl.getProgramParameter(program, gl.LINK_STATUS)) {
            console.error('Shader program link failed:', gl.getProgramInfoLog(program));
            return null;
        }
        return program;
    }

    compileShader(type, source) {
        const gl = this.gl;
        const shader = gl.createShader(type);
        gl.shaderSource(shader, source);
        gl.compileShader(shader);
        if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS)) {
            console.error('Shader compilation failed:', gl.getShaderInfoLog(shader));
            gl.deleteShader(shader);
            return null;
        }
        return shader;
    }

    initGeometry() {
        const gl = this.gl;
        if (!gl) return;

        const positionBuffer = gl.createBuffer();
        gl.bindBuffer(gl.ARRAY_BUFFER, positionBuffer);
        // Fullscreen quad
        gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([
            -1.0, -1.0,
             1.0, -1.0,
            -1.0,  1.0,
            -1.0,  1.0,
             1.0, -1.0,
             1.0,  1.0
        ]), gl.STATIC_DRAW);

        const vao = gl.createVertexArray ? gl.createVertexArray() : null;
        if (vao) gl.bindVertexArray(vao);

        const posAttr = gl.getAttribLocation(this.program, 'a_position');
        gl.enableVertexAttribArray(posAttr);
        gl.vertexAttribPointer(posAttr, 2, gl.FLOAT, false, 0, 0);
    }

    getPaletteIndex(name) {
        const palettes = {
            'cyberpunk': 0,
            'bioluminescent': 1,
            'solar': 2,
            'opal': 3,
            'magma': 4,
            'amethyst': 5,
            'carbon': 6,
            'white': 7
        };
        return palettes[name] !== undefined ? palettes[name] : 0;
    }

    getFractalTypeIndex(type) {
        const types = {
            'mandelbulb': 0,
            'julia3d': 1,
            'menger': 2,
            'mandelbox': 3,
            'gyroid': 4,
            'apollonian': 5
        };
        return types[type] !== undefined ? types[type] : 0;
    }

    render(timeSeconds = 0) {
        const gl = this.gl;
        if (!gl || !this.program) return;

        // Auto resize canvas buffer if needed
        const displayWidth = this.canvas.clientWidth || 800;
        const displayHeight = this.canvas.clientHeight || 600;
        if (this.canvas.width !== displayWidth || this.canvas.height !== displayHeight) {
            this.canvas.width = displayWidth;
            this.canvas.height = displayHeight;
        }

        gl.viewport(0, 0, this.canvas.width, this.canvas.height);
        gl.useProgram(this.program);

        // Compute camera cartesian position from spherical angles
        const yaw = this.camera.yaw;
        const pitch = this.camera.pitch;
        const dist = this.camera.distance;
        const cx = dist * Math.cos(pitch) * Math.sin(yaw);
        const cy = dist * Math.sin(pitch);
        const cz = dist * Math.cos(pitch) * Math.cos(yaw);

        gl.uniform2f(this.uniforms.resolution, this.canvas.width, this.canvas.height);
        gl.uniform1f(this.uniforms.time, timeSeconds);
        gl.uniform3f(this.uniforms.camPos, cx, cy, cz);
        gl.uniform3f(this.uniforms.camTarget, this.camera.target[0], this.camera.target[1], this.camera.target[2]);
        gl.uniform1f(this.uniforms.fov, this.camera.fov);

        gl.uniform1i(this.uniforms.fractalType, typeof this.params.fractalType === 'number' ? this.params.fractalType : this.getFractalTypeIndex(this.params.fractalType));
        gl.uniform1f(this.uniforms.power, this.params.power);
        gl.uniform1i(this.uniforms.maxIterations, this.params.maxIterations);
        gl.uniform1i(this.uniforms.maxSteps, this.params.maxSteps);
        gl.uniform1f(this.uniforms.stepRelaxation, this.params.stepRelaxation);
        gl.uniform1f(this.uniforms.surfaceDist, this.params.surfaceDistance);
        gl.uniform1f(this.uniforms.aoIntensity, this.params.aoIntensity);
        gl.uniform1f(this.uniforms.glowIntensity, this.params.glowIntensity);
        gl.uniform1f(this.uniforms.shadowSoftness, this.params.shadowSoftness);
        gl.uniform1i(this.uniforms.palette, typeof this.params.palette === 'number' ? this.params.palette : this.getPaletteIndex(this.params.palette));

        const jc = this.params.juliaC || [-0.2, 0.6, 0.4, -0.3];
        gl.uniform4f(this.uniforms.juliaC, jc[0], jc[1], jc[2], jc[3]);
        gl.uniform1f(this.uniforms.mandelboxScale, this.params.mandelboxScale || -2.0);

        const sp = this.params.slicePlane || [0, 1, 0, 0];
        gl.uniform4f(this.uniforms.slicePlane, sp[0], sp[1], sp[2], sp[3]);
        gl.uniform1i(this.uniforms.sliceEnabled, this.params.sliceEnabled ? 1 : 0);

        gl.drawArrays(gl.TRIANGLES, 0, 6);
    }
}

if (typeof window !== 'undefined') {
    window.RaymarchEngine = RaymarchEngine;
}
