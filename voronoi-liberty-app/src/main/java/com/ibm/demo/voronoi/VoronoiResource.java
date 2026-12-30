package com.ibm.demo.voronoi;

import com.ibm.demo.voronoi.model.Point;
import com.ibm.demo.voronoi.model.Preset;
import com.ibm.demo.voronoi.model.VoronoiConfig;
import javax.ws.rs.Consumes;
import javax.ws.rs.GET;
import javax.ws.rs.POST;
import javax.ws.rs.Path;
import javax.ws.rs.Produces;
import javax.ws.rs.core.MediaType;
import javax.ws.rs.core.Response;

import java.lang.management.ManagementFactory;
import java.time.Instant;
import java.util.ArrayList;
import java.util.HashMap;
import java.util.List;
import java.util.Map;
import java.util.Random;

@Path("/")
@Produces(MediaType.APPLICATION_JSON)
@Consumes(MediaType.APPLICATION_JSON)
public class VoronoiResource {

    @GET
    @Path("/info")
    public Response getInfo() {
        Map<String, Object> info = new HashMap<>();
        info.put("status", "UP");
        info.put("app", "Voronoi Visualizer Studio");
        info.put("runtime", "Open Liberty");
        info.put("javaVersion", System.getProperty("java.version"));
        info.put("javaVendor", System.getProperty("java.vendor"));
        info.put("os", System.getProperty("os.name") + " " + System.getProperty("os.arch"));
        info.put("uptimeMs", ManagementFactory.getRuntimeMXBean().getUptime());
        info.put("timestamp", Instant.now().toString());
        return Response.ok(info).build();
    }

    @GET
    @Path("/presets")
    public Response getPresets() {
        List<Preset> presets = new ArrayList<>();

        // 0. Minimalist White Architecture
        VoronoiConfig whiteConfig = new VoronoiConfig();
        whiteConfig.setPointCount(45);
        whiteConfig.setMetric("euclidean");
        whiteConfig.setRenderMode("polygon");
        whiteConfig.setColorPalette("white");
        whiteConfig.setBorderThickness(2.0);
        whiteConfig.setBorderColor("#000000");
        whiteConfig.setShowPoints(true);
        whiteConfig.setPointSize(4.0);
        whiteConfig.setShowDelaunay(false);
        whiteConfig.setAnimate(true);
        whiteConfig.setAnimationSpeed(0.6);
        presets.add(new Preset("minimal-white", "Minimalist White Blueprint", "Monochrome pure white cells with crisp black geometric boundary lines.", whiteConfig));

        // 1. Carbon Blueprint
        VoronoiConfig carbon = new VoronoiConfig();
        carbon.setPointCount(45);
        carbon.setMetric("euclidean");
        carbon.setRenderMode("polygon");
        carbon.setColorPalette("carbon");
        carbon.setBorderThickness(1.5);
        carbon.setShowPoints(true);
        carbon.setPointSize(4);
        carbon.setShowDelaunay(false);
        carbon.setAnimate(true);
        carbon.setAnimationSpeed(0.8);
        presets.add(new Preset("carbon-blueprint", "IBM Carbon Blueprint", "Clean, high-contrast IBM design palette with smooth polygon cells and subtle borders.", carbon));

        // 2. Cyberpunk Neon
        VoronoiConfig cyberpunk = new VoronoiConfig();
        cyberpunk.setPointCount(60);
        cyberpunk.setMetric("manhattan");
        cyberpunk.setRenderMode("shaded");
        cyberpunk.setColorPalette("neon");
        cyberpunk.setBorderThickness(2.5);
        cyberpunk.setBorderColor("#0ff0fc");
        cyberpunk.setShowPoints(true);
        cyberpunk.setPointSize(5);
        cyberpunk.setAnimate(true);
        cyberpunk.setAnimationSpeed(1.2);
        presets.add(new Preset("cyberpunk-neon", "Cyberpunk Grid", "Manhattan distance grid featuring glowing neon magenta and cyan shaded facets.", cyberpunk));

        // 3. Worley Cellular Noise
        VoronoiConfig worley = new VoronoiConfig();
        worley.setPointCount(35);
        worley.setMetric("euclidean");
        worley.setRenderMode("worley");
        worley.setColorPalette("magma");
        worley.setShowPoints(false);
        worley.setAnimate(true);
        worley.setAnimationSpeed(0.5);
        presets.add(new Preset("worley-cellular", "Worley Organic Noise", "Continuous procedural texture based on secondary closest point distance subtraction (F2 - F1).", worley));

        // 4. Stained Glass Cathedral
        VoronoiConfig stainedGlass = new VoronoiConfig();
        stainedGlass.setPointCount(80);
        stainedGlass.setMetric("euclidean");
        stainedGlass.setRenderMode("shaded");
        stainedGlass.setColorPalette("sunset");
        stainedGlass.setBorderThickness(3.0);
        stainedGlass.setBorderColor("#111111");
        stainedGlass.setShowPoints(false);
        stainedGlass.setShowDelaunay(false);
        stainedGlass.setAnimate(false);
        presets.add(new Preset("stained-glass", "Stained Glass Cathedral", "Rich warm tones with radial bevel lighting and dark lead borders.", stainedGlass));

        // 5. Chebyshev Crystal Lattice
        VoronoiConfig crystal = new VoronoiConfig();
        crystal.setPointCount(50);
        crystal.setMetric("chebyshev");
        crystal.setRenderMode("contours");
        crystal.setColorPalette("aurora");
        crystal.setBorderThickness(1.5);
        crystal.setShowPoints(true);
        crystal.setPointSize(4.5);
        crystal.setShowDelaunay(true);
        crystal.setAnimate(true);
        crystal.setAnimationSpeed(0.6);
        presets.add(new Preset("chebyshev-crystal", "Chebyshev Crystal Lattice", "Square metric distance field with contour rings and Delaunay dual mesh.", crystal));

        // 6. Bio Matrix (Relaxed Honeycomb)
        VoronoiConfig bio = new VoronoiConfig();
        bio.setPointCount(70);
        bio.setMetric("euclidean");
        bio.setRenderMode("polygon");
        bio.setColorPalette("forest");
        bio.setBorderThickness(2.0);
        bio.setShowPoints(true);
        bio.setShowCentroids(true);
        bio.setAnimate(true);
        bio.setAnimationSpeed(0.4);
        presets.add(new Preset("bio-matrix", "Bio Matrix", "Emerald cellular structure with centroid indicators and organic boundary relaxation.", bio));

        return Response.ok(presets).build();
    }

    @POST
    @Path("/relax")
    public Response relaxPoints(VoronoiConfig config) {
        if (config == null || config.getPoints() == null || config.getPoints().isEmpty()) {
            return Response.status(Response.Status.BAD_REQUEST)
                    .entity(Map.of("error", "Points list cannot be empty"))
                    .build();
        }

        double width = config.getWidth() > 0 ? config.getWidth() : 1200;
        double height = config.getHeight() > 0 ? config.getHeight() : 800;
        List<Point> currentPoints = config.getPoints();
        int n = currentPoints.size();

        // Server-side Monte-Carlo Lloyd Relaxation approximation
        // Grid sampling to compute centroids for each Voronoi region
        int gridX = 120;
        int gridY = 80;
        double dx = width / gridX;
        double dy = height / gridY;

        double[] sumX = new double[n];
        double[] sumY = new double[n];
        int[] count = new int[n];

        for (int i = 0; i < gridX; i++) {
            double px = (i + 0.5) * dx;
            for (int j = 0; j < gridY; j++) {
                double py = (j + 0.5) * dy;

                int closestIdx = 0;
                double minDistance = Double.MAX_VALUE;

                for (int k = 0; k < n; k++) {
                    Point p = currentPoints.get(k);
                    double d = calculateDistance(px, py, p.getX(), p.getY(), config.getMetric(), config.getMinkowskiP());
                    if (d < minDistance) {
                        minDistance = d;
                        closestIdx = k;
                    }
                }

                sumX[closestIdx] += px;
                sumY[closestIdx] += py;
                count[closestIdx]++;
            }
        }

        List<Point> relaxedPoints = new ArrayList<>();
        Random rng = new Random();

        for (int k = 0; k < n; k++) {
            Point old = currentPoints.get(k);
            double nx = old.getX();
            double ny = old.getY();

            if (count[k] > 0) {
                // Smooth interpolation towards centroid
                double cx = sumX[k] / count[k];
                double cy = sumY[k] / count[k];
                nx = old.getX() * 0.2 + cx * 0.8;
                ny = old.getY() * 0.2 + cy * 0.8;
            } else {
                nx = Math.max(20, Math.min(width - 20, nx + (rng.nextDouble() - 0.5) * 40));
                ny = Math.max(20, Math.min(height - 20, ny + (rng.nextDouble() - 0.5) * 40));
            }

            relaxedPoints.add(new Point(nx, ny, old.getVx(), old.getVy(), old.getColor()));
        }

        Map<String, Object> result = new HashMap<>();
        result.put("points", relaxedPoints);
        result.put("iterations", 1);
        result.put("metric", config.getMetric());

        return Response.ok(result).build();
    }

    private double calculateDistance(double x1, double y1, double x2, double y2, String metric, double p) {
        double dx = Math.abs(x1 - x2);
        double dy = Math.abs(y1 - y2);

        if ("manhattan".equalsIgnoreCase(metric)) {
            return dx + dy;
        } else if ("chebyshev".equalsIgnoreCase(metric)) {
            return Math.max(dx, dy);
        } else if ("minkowski".equalsIgnoreCase(metric)) {
            double power = p > 0 ? p : 3.0;
            return Math.pow(Math.pow(dx, power) + Math.pow(dy, power), 1.0 / power);
        } else if ("canberra".equalsIgnoreCase(metric)) {
            double denomX = (Math.abs(x1) + Math.abs(x2));
            double denomY = (Math.abs(y1) + Math.abs(y2));
            return (denomX > 0 ? dx / denomX : 0) + (denomY > 0 ? dy / denomY : 0);
        } else {
            // Euclidean
            return Math.sqrt(dx * dx + dy * dy);
        }
    }
}
