package com.ibm.demo.music;

import com.ibm.demo.music.model.CytoscapeGraph;
import com.ibm.demo.music.model.EntityPreset;
import com.ibm.demo.music.model.SearchResultItem;
import com.ibm.demo.music.service.CacheService;
import com.ibm.demo.music.service.MusicGraphService;
import jakarta.ws.rs.DefaultValue;
import jakarta.ws.rs.GET;
import jakarta.ws.rs.Path;
import jakarta.ws.rs.Produces;
import jakarta.ws.rs.QueryParam;
import jakarta.ws.rs.core.MediaType;
import jakarta.ws.rs.core.Response;
import java.lang.management.ManagementFactory;
import java.lang.management.MemoryMXBean;
import java.lang.management.OperatingSystemMXBean;
import java.util.HashMap;
import java.util.List;
import java.util.Map;

import jakarta.enterprise.context.ApplicationScoped;

@Path("/music")
@Produces(MediaType.APPLICATION_JSON)
@ApplicationScoped
public class MusicResource {

    private final MusicGraphService graphService = new MusicGraphService();

    public MusicResource() {
    }

    @GET
    @Path("/search")
    public Response search(
            @QueryParam("q") String query,
            @QueryParam("type") @DefaultValue("all") String type,
            @QueryParam("limit") @DefaultValue("10") int limit) {
        if (query == null || query.trim().isEmpty()) {
            return Response.status(Response.Status.BAD_REQUEST)
                    .entity(Map.of("error", "Query parameter 'q' is required"))
                    .build();
        }
        List<SearchResultItem> results = graphService.search(query, type, limit);
        return Response.ok(results).build();
    }

    @GET
    @Path("/network")
    public Response getNetwork(
            @QueryParam("id") String id,
            @QueryParam("name") String name,
            @QueryParam("type") @DefaultValue("artist") String type,
            @QueryParam("depth") @DefaultValue("1") int depth) {
        String identifier = (id != null && !id.trim().isEmpty()) ? id : name;
        if (identifier == null || identifier.trim().isEmpty()) {
            identifier = "David Bowie"; // Default starter
        }
        CytoscapeGraph graph = graphService.buildNetwork(identifier, type, depth);
        return Response.ok(graph).build();
    }

    @GET
    @Path("/presets")
    public Response getPresets() {
        List<EntityPreset> presets = graphService.getCuratedPresets();
        return Response.ok(presets).build();
    }

    @GET
    @Path("/info")
    public Response getInfo() {
        MemoryMXBean memBean = ManagementFactory.getMemoryMXBean();
        OperatingSystemMXBean osBean = ManagementFactory.getOperatingSystemMXBean();

        Map<String, Object> info = new HashMap<>();
        info.put("application", "MusicBrainz Network Explorer");
        info.put("server", "Open Liberty");
        info.put("status", "UP");
        info.put("jvmVersion", System.getProperty("java.version"));
        info.put("jvmVendor", System.getProperty("java.vendor"));
        info.put("osName", osBean.getName());
        info.put("osArch", osBean.getArch());
        info.put("availableProcessors", osBean.getAvailableProcessors());

        long heapUsed = memBean.getHeapMemoryUsage().getUsed() / (1024 * 1024);
        long heapMax = memBean.getHeapMemoryUsage().getMax() / (1024 * 1024);
        info.put("heapMemoryUsedMb", heapUsed);
        info.put("heapMemoryMaxMb", heapMax);

        info.put("cacheSize", CacheService.getSize());
        info.put("cacheHits", CacheService.getHits());
        info.put("cacheMisses", CacheService.getMisses());

        return Response.ok(info).build();
    }
}
