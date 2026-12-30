package com.ibm.demo.voronoi;

import com.ibm.demo.voronoi.model.ReactionDiffusionPreset;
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

@Path("/reaction-diffusion")
@Produces(MediaType.APPLICATION_JSON)
@Consumes(MediaType.APPLICATION_JSON)
public class ReactionDiffusionResource {

    @GET
    @Path("/info")
    public Response getInfo() {
        Map<String, Object> info = new HashMap<>();
        info.put("module", "Reaction-Diffusion (Gray-Scott Systems)");
        info.put("status", "ACTIVE");
        info.put("pdeModel", "∂U/∂t = Du∇²U - UV² + F(1-U), ∂V/∂t = Dv∇²V + UV² - (F+k)V");
        info.put("stencil", "9-point Laplacian finite difference convolution");
        info.put("runtime", "Open Liberty Jakarta EE 10");
        return Response.ok(info).build();
    }

    @GET
    @Path("/presets")
    public Response getPresets() {
        List<ReactionDiffusionPreset> presets = new ArrayList<>();

        // 1. Coral Labyrinth
        presets.add(new ReactionDiffusionPreset(
                "coral-labyrinth",
                "Coral Labyrinth",
                "Labyrinthine & Mazes",
                "Dense organic brain-coral and fingerprint labyrinthine ridges with bifurcating channels.",
                0.029, 0.057, 1.0, 0.5,
                "emerald", "emboss",
                List.of("Labyrinth", "Organic", "3D Emboss")
        ));

        // 2. Soliton Mitosis (Cell Division)
        presets.add(new ReactionDiffusionPreset(
                "soliton-mitosis",
                "Mitosis & Dividing Cells",
                "Cellular & Morphogenesis",
                "Self-replicating soliton spots that grow, deform, and undergo symmetrical binary fission.",
                0.030, 0.062, 1.0, 0.5,
                "neon", "color",
                List.of("Mitosis", "Solitons", "Division")
        ));

        // 3. Spots & Stripes (Turing Morphogenesis)
        presets.add(new ReactionDiffusionPreset(
                "turing-stripes",
                "Turing Spots & Stripes",
                "Classic Turing",
                "Alan Turing's classic biological coat pattern formation model (leopard rosettes & zebra stripes).",
                0.022, 0.051, 1.0, 0.5,
                "carbon", "color",
                List.of("Turing", "Morphogenesis", "Stripes")
        ));

        // 4. Spirals & Chemical Turbulence
        presets.add(new ReactionDiffusionPreset(
                "swirling-spirals",
                "Belousov Spirals",
                "Excitable Media",
                "Swirling autocatalytic chemical spiral vortices exhibiting turbulent phase rotations.",
                0.018, 0.051, 1.0, 0.5,
                "magma", "emboss",
                List.of("Spirals", "Vortices", "Belousov")
        ));

        // 5. Pulsating Micro-Colonies
        presets.add(new ReactionDiffusionPreset(
                "micro-colonies",
                "Bacterial Micro-Colonies",
                "Cellular & Morphogenesis",
                "Pulsating bacterial colony clusters with dynamic growth halos and metabolic boundaries.",
                0.034, 0.065, 1.0, 0.5,
                "aurora", "color",
                List.of("Bacteria", "Colonies", "Pulsating")
        ));

        // 6. Undulating Worms & Ribbons
        presets.add(new ReactionDiffusionPreset(
                "undulating-worms",
                "Undulating Worms",
                "Solitons",
                "Elongated self-propelling worm-like filaments that curve, loop, and bifurcate.",
                0.054, 0.063, 1.0, 0.5,
                "vaporwave", "emboss",
                List.of("Filaments", "Worms", "Dynamics")
        ));

        // 7. Minimalist White Architecture
        presets.add(new ReactionDiffusionPreset(
                "minimalist-white",
                "Pure White & Black Ink",
                "Minimalism",
                "High-contrast monochromatic architectural cellular matrix on pure white background.",
                0.028, 0.056, 1.0, 0.5,
                "white", "color",
                List.of("Pure White", "Minimal", "Architectural")
        ));

        // 8. Traveling Gliders (U-Skate)
        presets.add(new ReactionDiffusionPreset(
                "traveling-gliders",
                "U-Skate Gliders",
                "Solitons",
                "Autonomous solitary wave packets (gliders) moving across the medium with constant velocity.",
                0.062, 0.061, 1.0, 0.5,
                "cyan", "color",
                List.of("Gliders", "Solitons", "Kinematics")
        ));

        // 9. Concentric Target Waves
        presets.add(new ReactionDiffusionPreset(
                "concentric-waves",
                "Concentric Target Waves",
                "Excitable Media",
                "Periodic concentric circular target wave rings expanding from chemical perturbation centers.",
                0.014, 0.054, 1.0, 0.5,
                "deepspace", "contours",
                List.of("Waves", "Oscillations", "Target")
        ));

        return Response.ok(presets).build();
    }
}
