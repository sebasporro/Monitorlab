package com.ibm.demo.voronoi;

import com.ibm.demo.voronoi.model.FlowFieldPreset;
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

@Path("/flow-field")
@Produces(MediaType.APPLICATION_JSON)
@Consumes(MediaType.APPLICATION_JSON)
public class FlowFieldResource {

    @GET
    @Path("/info")
    public Response getInfo() {
        Map<String, Object> info = new HashMap<>();
        info.put("module", "Vector Flow Fields & Particle Swarms");
        info.put("status", "ACTIVE");
        info.put("noiseType", "Simplex / Perlin Curl Noise (∇ × ψ)");
        info.put("divergence", "Solenoidal (∇ · v = 0 incompressible fluid streamlines)");
        info.put("particleCapacity", "50,000 Kinematic Particles");
        info.put("runtime", "Open Liberty Jakarta EE 10");
        return Response.ok(info).build();
    }

    @GET
    @Path("/presets")
    public Response getPresets() {
        List<FlowFieldPreset> presets = new ArrayList<>();

        // 1. Cosmic Curl Nebula
        presets.add(new FlowFieldPreset(
                "cosmic-nebula",
                "Cosmic Curl Nebula",
                "Curl Noise",
                "Incompressible divergence-free curl noise generating cosmic interstellar dust lanes and vortex filaments.",
                8000, 0.003, 1.8, 0.0008, 0.08,
                "curl", "deepspace", "speed",
                List.of("Curl Noise", "Nebula", "Divergence-Free", "Cosmic")
        ));

        // 2. Galactic Attractor Swarm
        presets.add(new FlowFieldPreset(
                "galactic-swarm",
                "Galactic Orbital Swarm",
                "Gravity & Attractors",
                "N-body gravitational Keplerian orbit wells with rotating angular momentum and multi-arm spiral galaxies.",
                12000, 0.002, 2.2, 0.0005, 0.05,
                "attractors", "aurora", "direction",
                List.of("Orbits", "Galaxy", "Keplerian", "Spiral")
        ));

        // 3. Cyberpunk Electric Grid
        presets.add(new FlowFieldPreset(
                "cyberpunk-flow",
                "Cyberpunk Streamline",
                "Directional Flow",
                "High-velocity orthogonal and angular particle streams in electric cyan and hot magenta.",
                6000, 0.005, 2.5, 0.0012, 0.12,
                "curl", "neon", "speed",
                List.of("Cyberpunk", "Neon", "Velocity", "Streams")
        ));

        // 4. IBM Carbon Fluid Blueprint
        presets.add(new FlowFieldPreset(
                "carbon-streamlines",
                "IBM Carbon Streamlines",
                "Laminar Flow",
                "Silky laminar fluid streamlines rendered with the official IBM Carbon Design palette.",
                7500, 0.0025, 1.5, 0.0006, 0.06,
                "perlin", "carbon", "direction",
                List.of("IBM Carbon", "Laminar", "Streamlines", "Blueprint")
        ));

        // 5. Solar Corona & Magnetic Flare
        presets.add(new FlowFieldPreset(
                "solar-corona",
                "Solar Corona Flare",
                "Plasma & Flares",
                "Radiant solar flare ejections governed by toroidal magnetic dipole loops and turbulent plasma noise.",
                10000, 0.004, 2.8, 0.0015, 0.07,
                "dipole", "magma", "speed",
                List.of("Solar", "Corona", "Plasma", "Dipole")
        ));

        // 6. Bioluminescent Ocean Plankton
        presets.add(new FlowFieldPreset(
                "bioluminescent-ocean",
                "Bioluminescent Ocean",
                "Oceanic Currents",
                "Subsurface ocean current eddies with glowing emerald and cyan planktonic particulate drift.",
                9000, 0.002, 1.4, 0.0004, 0.04,
                "curl", "emerald", "age",
                List.of("Ocean", "Bioluminescence", "Plankton", "Currents")
        ));

        // 7. Minimalist Black Ink Architecture
        presets.add(new FlowFieldPreset(
                "minimalist-ink-flow",
                "Pure White & Black Ink Flow",
                "Minimalism",
                "Architectural vector streamlines flowing with stark black ink trails on pure white backdrop.",
                5000, 0.0028, 1.6, 0.0007, 0.15,
                "curl", "white", "palette",
                List.of("Pure White", "Ink", "Minimalist", "Architecture")
        ));

        // 8. Clifford Chaotic Attractor
        presets.add(new FlowFieldPreset(
                "clifford-chaos",
                "Clifford Strange Attractor",
                "Chaos Theory",
                "Continuous non-linear trigonometric attractor generating delicate fractal ribbon weaves.",
                15000, 0.006, 3.0, 0.002, 0.03,
                "clifford", "vaporwave", "speed",
                List.of("Chaos", "Clifford", "Attractor", "Fractal")
        ));

        // 9. Atmospheric Jetstream
        presets.add(new FlowFieldPreset(
                "atmospheric-jetstream",
                "Atmospheric Jetstream",
                "Meteorology",
                "High-altitude planetary winds with meandering Rossby waves and cyclonic circulation.",
                8500, 0.0018, 1.9, 0.0005, 0.09,
                "perlin", "sunset", "direction",
                List.of("Wind", "Jetstream", "Rossby", "Meteorology")
        ));

        return Response.ok(presets).build();
    }
}
