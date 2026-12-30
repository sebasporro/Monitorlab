package com.ibm.demo.voronoi;

import com.ibm.demo.voronoi.model.FluidPreset;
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

@Path("/fluid")
@Produces(MediaType.APPLICATION_JSON)
@Consumes(MediaType.APPLICATION_JSON)
public class FluidResource {

    @GET
    @Path("/info")
    public Response getInfo() {
        Map<String, Object> info = new HashMap<>();
        info.put("module", "Eulerian Fluid Dynamics & Navier-Stokes");
        info.put("status", "ACTIVE");
        info.put("solver", "Incompressible Navier-Stokes Equations with Semi-Lagrangian Advection");
        info.put("pressureSolver", "Iterative Jacobi Poisson Projection (∇ · u = 0)");
        info.put("vorticityConfinement", "Fedkiw-Stam Vorticity Confinement (f_vort = ε (∇|ω| × ω))");
        info.put("dyeChannels", "Multi-Component RGB Scalar Advection");
        info.put("runtime", "Open Liberty Jakarta EE 10");
        return Response.ok(info).build();
    }

    @GET
    @Path("/presets")
    public Response getPresets() {
        List<FluidPreset> presets = new ArrayList<>();

        // 1. Kármán Vortex Street
        presets.add(new FluidPreset(
                "karman-street",
                "Kármán Vortex Street",
                "Hydrodynamics",
                "Periodic repeating swirling eddy shed vortices behind a cylindrical solid obstacle immersed in steady flow.",
                128, 0.0001, 25.0, 0.992, 0.995, 25,
                "dye", "cyberpunk", "cylinder",
                List.of("Kármán Street", "Eddies", "Vortex Shedding", "Obstacle")
        ));

        // 2. High-Turbulence Smoke Plume
        presets.add(new FluidPreset(
                "smoke-plume",
                "Turbulent Smoke Plume",
                "Vapor & Smoke",
                "High vorticity confinement creating billowing curls and smoke mushroom heads with subtle dissipation.",
                128, 0.00005, 35.0, 0.985, 0.990, 30,
                "dye", "opal", "none",
                List.of("Turbulence", "Smoke Plume", "Billowing", "Vorticity")
        ));

        // 3. Bioluminescent Lagoon Jets
        presets.add(new FluidPreset(
                "bioluminescent-lagoon",
                "Bioluminescent Lagoon Jets",
                "Marine Biology",
                "Subaquatic glowing cyan and emerald jet streams swirling through a tranquil deep blue ocean chamber.",
                128, 0.0002, 20.0, 0.996, 0.997, 24,
                "dye", "emerald", "pillars",
                List.of("Bioluminescent", "Marine", "Jet Stream", "Lagoon")
        ));

        // 4. Solar Plasma & Solar Flares
        presets.add(new FluidPreset(
                "solar-plasma",
                "Solar Plasma Ejection",
                "Astrophysics",
                "Viscous solar flare convection cells with incandescent heat plumes and rotational coronal loops.",
                128, 0.0003, 30.0, 0.990, 0.992, 28,
                "dye", "magma", "airfoil",
                List.of("Solar Flare", "Plasma", "Incandescent", "Convection")
        ));

        // 5. Kinetic Velocity Field Vectors
        presets.add(new FluidPreset(
                "velocity-vectors",
                "Velocity Vector Field",
                "Vector Calculus",
                "Direct vector arrow rendering illustrating fluid stream velocity vectors and zero-divergence flow.",
                96, 0.0001, 15.0, 0.988, 0.992, 20,
                "vectors", "carbon", "cylinder",
                List.of("Velocity Field", "Vectors", "Calculus", "Streamlines")
        ));

        // 6. Vorticity & Curl Analysis
        presets.add(new FluidPreset(
                "vorticity-curl",
                "Vorticity & Curl Analysis",
                "Fluid Kinematics",
                "Heatmap visualization of localized angular rotation (curl ω = ∇ × u) mapping clockwise and counter-clockwise vortex spins.",
                128, 0.0001, 28.0, 0.990, 0.994, 26,
                "vorticity", "cyberpunk", "none",
                List.of("Vorticity", "Curl", "Kinematics", "Rotation")
        ));

        // 7. Pure White Minimalist Ink
        presets.add(new FluidPreset(
                "pure-white-ink",
                "Pure White & Charcoal Ink",
                "Calligraphy & Art",
                "Pure white canvas infused with swirling Japanese sumi-e charcoal ink plumes and delicate fluid wisps.",
                128, 0.00008, 22.0, 0.994, 0.996, 25,
                "dye", "white", "none",
                List.of("Pure White", "Sumi-e", "Charcoal Ink", "Minimalist")
        ));

        return Response.ok(presets).build();
    }
}
