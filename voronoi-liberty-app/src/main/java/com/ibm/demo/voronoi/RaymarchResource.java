package com.ibm.demo.voronoi;

import com.ibm.demo.voronoi.model.RaymarchPreset;
import javax.ws.rs.Consumes;
import javax.ws.rs.GET;
import javax.ws.rs.Path;
import javax.ws.rs.Produces;
import javax.ws.rs.core.MediaType;
import javax.ws.rs.core.Response;

import java.util.ArrayList;
import java.util.HashMap;
import java.util.List;
import java.util.Map;

@Path("/raymarch")
@Produces(MediaType.APPLICATION_JSON)
@Consumes(MediaType.APPLICATION_JSON)
public class RaymarchResource {

    @GET
    @Path("/info")
    public Response getInfo() {
        Map<String, Object> info = new HashMap<>();
        info.put("module", "Fractal Raymarching & Signed Distance Fields");
        info.put("status", "ACTIVE");
        info.put("technique", "Sphere Tracing (Raymarching SDF) via WebGL 2.0 GLSL Fragment Shaders");
        info.put("supportedFractals", List.of("Mandelbulb 3D", "Quaternion Julia 4D Slice", "Menger Sponge IFS", "Mandelbox", "Infinite Gyroid", "Apollonian Gasket"));
        info.put("lightingModel", "Blinn-Phong + Step-based Ambient Occlusion + Volumetric Distance Fog + Soft Shadows");
        info.put("runtime", "Open Liberty Jakarta EE 10");
        return Response.ok(info).build();
    }

    @GET
    @Path("/presets")
    public Response getPresets() {
        List<RaymarchPreset> presets = new ArrayList<>();

        // 1. Classic Power-8 Mandelbulb
        presets.add(new RaymarchPreset(
                "mandelbulb-classic",
                "Classic Power-8 Mandelbulb",
                "3D Mandelbrot",
                "The canonical 8th-order 3D Mandelbulb fractal constructed by Daniel White and Paul Nylander with spherical coordinate powers.",
                "mandelbulb", 8.0, 16, 120, 0.9, 0.0015, 1.0, 0.35, 16.0, "cyberpunk",
                2.8, 0.35, 0.75,
                List.of(0.0, 0.0, 0.0, 0.0),
                List.of("Mandelbulb", "Power 8", "Cyberpunk", "Classic 3D")
        ));

        // 2. Quaternion Julia 4D Slice (Hypercomplex)
        presets.add(new RaymarchPreset(
                "julia-hypercomplex",
                "Quaternion Julia 4D Slice",
                "Hypercomplex",
                "Three-dimensional hyperplane slice through the four-dimensional Quaternion Julia set q ↦ q² + C.",
                "julia3d", 2.0, 14, 110, 0.85, 0.0012, 1.2, 0.5, 20.0, "bioluminescent",
                2.4, -0.2, 1.1,
                List.of(-0.2, 0.6, 0.4, -0.3),
                List.of("Quaternion", "Julia 4D", "Bioluminescent", "Slice")
        ));

        // 3. Sacred Menger Sponge IFS
        presets.add(new RaymarchPreset(
                "menger-sponge",
                "Menger Sponge IFS",
                "Iterated Function System",
                "Recursive spatial domain folding creating an infinite surface area fractal cube with zero volume.",
                "menger", 3.0, 5, 100, 0.95, 0.002, 1.4, 0.25, 24.0, "carbon",
                2.6, 0.45, 0.55,
                List.of(0.0, 0.0, 0.0, 0.0),
                List.of("Menger Sponge", "IFS", "IBM Carbon", "Geometry")
        ));

        // 4. Cosmic Alien Mandelbox
        presets.add(new RaymarchPreset(
                "alien-mandelbox",
                "Cosmic Alien Mandelbox",
                "Box & Sphere Folding",
                "Tanimoto's Mandelbox fractal combining conditional box folding and spherical inversion transformations.",
                "mandelbox", -2.0, 12, 130, 0.8, 0.0015, 1.1, 0.6, 16.0, "solar",
                4.2, 0.2, -0.8,
                List.of(1.0, 0.5, 1.0, 0.0),
                List.of("Mandelbox", "Folding", "Solar Flare", "Tanimoto")
        ));

        // 5. Infinite Gyroid Minimal Surface
        presets.add(new RaymarchPreset(
                "infinite-gyroid",
                "Infinite Gyroid Architecture",
                "Minimal Surfaces",
                "Triply periodic minimal surface (TPMS) partition with zero mean curvature and labyrinthine tunnels.",
                "gyroid", 4.0, 8, 90, 0.9, 0.003, 1.3, 0.3, 18.0, "opal",
                3.0, 0.6, 0.4,
                List.of(1.2, 0.0, 0.0, 0.0),
                List.of("Gyroid", "Minimal Surface", "Quantum Opal", "TPMS")
        ));

        // 6. Apollonian Sphere Packing
        presets.add(new RaymarchPreset(
                "apollonian-gasket",
                "Apollonian Sphere Gasket",
                "Inversive Geometry",
                "Self-similar 3D fractal packing formed by iterated spherical reflections inside kissing spheres.",
                "apollonian", 2.0, 8, 120, 0.85, 0.0015, 1.5, 0.45, 22.0, "amethyst",
                2.5, 0.3, 0.9,
                List.of(0.0, 0.0, 0.0, 0.0),
                List.of("Apollonian", "Inversion", "Amethyst", "Spheres")
        ));

        // 7. Pure White Ceramic Mandelbulb
        presets.add(new RaymarchPreset(
                "white-ceramic-bulb",
                "Pure White Ceramic Mandelbulb",
                "Architectural Clay",
                "Pure white architectural studio lighting with deep soft contact shadows and ambient occlusion cavities.",
                "mandelbulb", 6.0, 14, 120, 0.9, 0.0015, 1.6, 0.1, 28.0, "white",
                2.7, 0.4, 0.7,
                List.of(0.0, 0.0, 0.0, 0.0),
                List.of("Pure White", "Ceramic", "Minimalist", "Sculpture")
        ));

        // 8. Molten Core Julia
        presets.add(new RaymarchPreset(
                "molten-julia",
                "Molten Magma Julia",
                "Thermodynamics",
                "High-temperature 4D quaternion Julia core erupting with incandescent heat gradients and magma glow.",
                "julia3d", 2.0, 12, 100, 0.85, 0.0018, 1.2, 0.8, 14.0, "magma",
                2.2, 0.15, -0.6,
                List.of(0.3, -0.4, 0.2, 0.5),
                List.of("Magma", "Incandescent", "Julia 4D", "Molten")
        ));

        return Response.ok(presets).build();
    }
}
