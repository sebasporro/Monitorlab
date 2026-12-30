package com.ibm.demo.voronoi;

import com.ibm.demo.voronoi.model.PoincarePreset;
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

@Path("/poincare")
@Produces(MediaType.APPLICATION_JSON)
@Consumes(MediaType.APPLICATION_JSON)
public class PoincareResource {

    @GET
    @Path("/info")
    public Response getInfo() {
        Map<String, Object> info = new HashMap<>();
        info.put("module", "Hyperbolic Poincaré Disk");
        info.put("status", "ACTIVE");
        info.put("metric", "ds² = 4|dz|² / (1 - |z|²)²");
        info.put("isometries", "Möbius Automorphisms Aut(𝔻)");
        info.put("condition", "(p-2)(q-2) > 4 for Hyperbolic Tessellation");
        info.put("runtime", "Open Liberty Jakarta EE 10");
        return Response.ok(info).build();
    }

    @GET
    @Path("/presets")
    public Response getPresets() {
        List<PoincarePreset> presets = new ArrayList<>();

        // 1. Escher Circle Limit IV (Heaven & Hell) {6, 4}
        presets.add(new PoincarePreset(
                "escher-hexagonal",
                "Escher Circle Limit IV ({6, 4})",
                "Hexagonal hyperbolic tiling inspired by M.C. Escher's Heaven and Hell with 4 hexagons meeting per vertex.",
                6, 4, 4,
                "escher", "filled",
                1.5, "#000000",
                List.of("Escher", "{6,4}", "Hexagons", "Classic")
        ));

        // 2. Klein Quartic Triangulation {3, 7}
        presets.add(new PoincarePreset(
                "klein-quartic",
                "Klein Quartic Heptagram ({3, 7})",
                "Triangular tiling with 7 equilateral hyperbolic triangles meeting at each vertex, forming the Klein Quartic.",
                3, 7, 5,
                "carbon", "filled",
                1.2, "#000000",
                List.of("Klein", "{3,7}", "Heptagram", "Triangles")
        ));

        // 3. Dual Heptagonal Tiling {7, 3}
        presets.add(new PoincarePreset(
                "heptagonal-tessellation",
                "Heptagonal Grid ({7, 3})",
                "Dual of the Klein tiling: regular hyperbolic 7-gons meeting in triplets with wide curvature.",
                7, 3, 4,
                "neon", "filled",
                1.5, "#00f0ff",
                List.of("{7,3}", "Heptagons", "Dual", "Cyberpunk")
        ));

        // 4. Escher Circle Limit III ({8, 3} Octagonal)
        presets.add(new PoincarePreset(
                "escher-octagonal",
                "Escher Circle Limit III ({8, 3})",
                "Regular octagonal tiling with 3 octagons meeting per vertex, forming swirling fish streamlines.",
                8, 3, 4,
                "sunset", "filled",
                1.5, "#161616",
                List.of("Escher", "{8,3}", "Octagons", "Sunset")
        ));

        // 5. Order-5 Pentagonal Tiling {5, 4}
        presets.add(new PoincarePreset(
                "pentagonal-order5",
                "Pentagonal Crystal ({5, 4})",
                "Regular pentagons with 4 meeting per vertex, exhibiting 5-fold non-Euclidean quasicrystal symmetry.",
                5, 4, 4,
                "emerald", "filled",
                1.5, "#000000",
                List.of("{5,4}", "Pentagons", "Emerald", "Quasicrystal")
        ));

        // 6. Self-Dual Pentagonal Tiling {5, 5}
        presets.add(new PoincarePreset(
                "self-dual-pentagon",
                "Self-Dual Pentagons ({5, 5})",
                "Self-dual hyperbolic tiling where 5 pentagons meet at every vertex, mirroring their own dual graph.",
                5, 5, 4,
                "aurora", "filled",
                1.8, "#000000",
                List.of("{5,5}", "Self-Dual", "Pentagons", "Aurora")
        ));

        // 7. Minimalist White Architecture {7, 3}
        presets.add(new PoincarePreset(
                "minimalist-white-poincare",
                "Pure White Minimalist ({7, 3})",
                "Architectural pure white hyperbolic disk with crisp black geodesic circular arcs and vertex nodes.",
                7, 3, 4,
                "white", "filled",
                2.0, "#000000",
                List.of("Pure White", "{7,3}", "Minimal", "Architecture")
        ));

        // 8. Square Hyperbolic Lattice {4, 5}
        presets.add(new PoincarePreset(
                "hyperbolic-square-grid",
                "Hyperbolic Square Lattice ({4, 5})",
                "Hyperbolic squares with 5 squares meeting at every vertex, creating an infinite hyperbolic chessboard.",
                4, 5, 5,
                "deepspace", "filled",
                1.2, "#00f0ff",
                List.of("{4,5}", "Chessboard", "Squares", "Deep Space")
        ));

        // 9. Dense Heptagonal Mesh {7, 4}
        presets.add(new PoincarePreset(
                "dense-heptagonal",
                "Dense Heptagonal Web ({7, 4})",
                "Intricate high-density non-Euclidean network of 7-gons meeting in quadruplets.",
                7, 4, 4,
                "vaporwave", "filled",
                1.2, "#ee538b",
                List.of("{7,4}", "Dense", "Heptagons", "Vaporwave")
        ));

        return Response.ok(presets).build();
    }
}
