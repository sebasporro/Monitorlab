package com.ibm.demo.liberty;

import com.ibm.demo.liberty.client.LibertyApi;
import com.ibm.demo.liberty.config.ConnectionSettings;
import com.ibm.demo.liberty.config.ServerRequest;
import com.ibm.demo.liberty.model.ApplicationsReport;
import com.ibm.demo.liberty.model.Category;
import com.ibm.demo.liberty.model.ServerSummary;
import com.ibm.demo.liberty.model.Snapshot;
import jakarta.ws.rs.Consumes;
import jakarta.ws.rs.DELETE;
import jakarta.ws.rs.DefaultValue;
import jakarta.ws.rs.GET;
import jakarta.ws.rs.NotFoundException;
import jakarta.ws.rs.POST;
import jakarta.ws.rs.Path;
import jakarta.ws.rs.PathParam;
import jakarta.ws.rs.Produces;
import jakarta.ws.rs.QueryParam;
import jakarta.ws.rs.core.MediaType;
import jakarta.ws.rs.core.Response;

import java.io.File;
import java.net.URI;
import java.util.ArrayList;
import java.util.Arrays;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;

/**
 * API for dashboard monitoring and connection management. The per-server endpoints take an optional
 * {@code ?server=<id>} query parameter; without it they address the first (startup) server, which keeps
 * the single-server API unchanged.
 */
@Path("/api")
@Produces(MediaType.APPLICATION_JSON)
public class MonitorResource {

    private final MonitorService service;

    public MonitorResource(MonitorService service) {
        this.service = service;
    }

    private ServerMonitor target(String id) {
        ServerMonitor m = service.find(id);
        if (m == null) {
            throw new NotFoundException("Unknown server");
        }
        return m;
    }

    /** Only http(s) URLs with a host are accepted as Liberty targets. */
    private static String invalidBaseUrl(String baseUrl) {
        if (baseUrl == null || baseUrl.isBlank()) {
            return "baseUrl is required";
        }
        try {
            URI u = URI.create(baseUrl.trim());
            boolean web = "http".equalsIgnoreCase(u.getScheme()) || "https".equalsIgnoreCase(u.getScheme());
            if (!web || u.getHost() == null) {
                return "baseUrl must be an http:// or https:// URL";
            }
            return null;
        } catch (IllegalArgumentException e) {
            return "baseUrl is not a valid URL";
        }
    }

    private static Response badRequest(String message) {
        return Response.status(Response.Status.BAD_REQUEST).entity(Map.of("error", message)).build();
    }

    @GET
    @Path("/health")
    public Map<String, Object> health() {
        Map<String, Object> body = new LinkedHashMap<>();
        body.put("status", "ok");
        return body;
    }

    /** Home page: every monitored server with its overall status. */
    @GET
    @Path("/servers")
    public List<ServerSummary> servers() {
        return service.summaries();
    }

    /** Adds a server to monitor. Returns immediately; the first reading arrives within a sample interval. */
    @POST
    @Path("/servers")
    @Consumes(MediaType.APPLICATION_JSON)
    public Response addServer(ServerRequest req) {
        if (req == null) {
            return badRequest("body is required");
        }
        String invalid = invalidBaseUrl(req.baseUrl());
        if (invalid != null) {
            return badRequest(invalid);
        }
        if (req.password() == null || req.password().isBlank()) {
            return badRequest("password is required");
        }
        try {
            ServerMonitor m = service.add(req.name(), req.toSettings());
            return Response.status(Response.Status.CREATED).entity(m.summary()).build();
        } catch (MonitorService.LimitReachedException e) {
            return Response.status(Response.Status.CONFLICT).entity(Map.of("error", e.getMessage())).build();
        }
    }

    /** Tests a connection for a server that is not added yet. */
    @POST
    @Path("/servers/test")
    @Consumes(MediaType.APPLICATION_JSON)
    public Response testNewServer(ServerRequest req) {
        String invalid = req == null ? "body is required" : invalidBaseUrl(req.baseUrl());
        if (invalid == null && (req.password() == null || req.password().isBlank())) {
            invalid = "password is required";
        }
        if (invalid != null) {
            return badRequest(invalid);
        }
        try {
            return testResult(service.testNewConnection(req.toSettings()));
        } catch (Exception e) {
            return Response.ok(Map.of("ok", false, "message", "Cannot connect: " + e.getMessage())).build();
        }
    }

    @DELETE
    @Path("/servers/{id}")
    public Response removeServer(@PathParam("id") String id) {
        return service.remove(id)
                ? Response.noContent().build()
                : Response.status(Response.Status.NOT_FOUND).entity(Map.of("error", "Unknown server")).build();
    }

    @GET
    @Path("/server")
    public Map<String, Object> server(@QueryParam("server") String server) {
        ServerMonitor m = target(server);
        Map<String, Object> body = new LinkedHashMap<>();
        body.put("current", m.latest());
        body.put("connectedServer", m.config().baseUrl());
        body.put("id", m.id());
        body.put("name", m.name());
        return body;
    }

    /** Applications deployed on the server (name, state, servlet request figures). Read live, never cached. */
    @GET
    @Path("/applications")
    public ApplicationsReport applications(@QueryParam("server") String server) {
        return target(server).applications();
    }

    @GET
    @Path("/history")
    public List<Snapshot> history(@QueryParam("server") String server) {
        return target(server).history();
    }

    /** Tail of the configured messages.log. The path is never taken from the request. */
    @GET
    @Path("/logs")
    public Map<String, Object> logs(@QueryParam("lines") @DefaultValue("300") int lines,
                                    @QueryParam("server") String server) {
        return ServerFiles.tailLog(target(server).config().messagesLog().orElse(null), lines);
    }

    /** server.xml of the server whose messages.log is configured; secrets are masked. */
    @GET
    @Path("/server-xml")
    public Map<String, Object> serverXml(@QueryParam("server") String server) {
        return ServerFiles.serverXml(target(server).config().messagesLog().orElse(null));
    }

    /** Section ids and labels, in display order, so the UI needs no hard-coded list. */
    @GET
    @Path("/categories")
    public List<Map<String, String>> categories() {
        return Arrays.stream(Category.values())
                .map(c -> Map.of("id", c.name(), "label", c.label()))
                .toList();
    }

    /** Returns active connection details and discovered local presets. */
    @GET
    @Path("/config")
    public Map<String, Object> getConfig(@QueryParam("server") String server) {
        var cfg = target(server).config();
        Map<String, Object> active = new LinkedHashMap<>();
        active.put("baseUrl", cfg.baseUrl());
        active.put("user", cfg.user());
        active.put("hasPassword", cfg.password().isPresent());
        active.put("insecureTls", cfg.insecureTls());
        active.put("appProbeUrl", cfg.appProbeUrl().orElse(""));
        active.put("messagesLog", cfg.messagesLog().orElse(""));
        active.put("diskPaths", cfg.diskPaths().orElse(List.of()));

        List<Map<String, Object>> presets = new ArrayList<>();

        // Check for local demo server
        String userDir = System.getProperty("user.dir");
        File localDemo = new File(userDir, "../liberty/.runtime/servers/monitor-demo");
        if (!localDemo.exists()) {
            localDemo = new File(userDir, "liberty/.runtime/servers/monitor-demo");
        }

        presets.add(Map.of(
                "id", "local-demo-9444",
                "name", "Local Demo Server (monitor-demo on https://localhost:9444)",
                "baseUrl", "https://localhost:9444",
                "user", "monitor",
                "insecureTls", true,
                "appProbeUrl", "http://localhost:9081/sample/",
                "messagesLog", localDemo.exists() ? new File(localDemo, "logs/messages.log").getAbsolutePath() : "",
                "diskPaths", localDemo.exists() ? List.of(localDemo.getAbsolutePath()) : List.of()
        ));

        File localDemo2 = new File(localDemo.getParentFile(), "monitor-demo-2");
        presets.add(Map.of(
                "id", "local-demo-2-9445",
                "name", "Local Demo Server 2 (monitor-demo-2 on https://localhost:9445)",
                "baseUrl", "https://localhost:9445",
                "user", "monitor",
                "insecureTls", true,
                "appProbeUrl", "http://localhost:9082/sample/",
                "messagesLog", localDemo2.exists() ? new File(localDemo2, "logs/messages.log").getAbsolutePath() : "",
                "diskPaths", localDemo2.exists() ? List.of(localDemo2.getAbsolutePath()) : List.of()
        ));

        presets.add(Map.of(
                "id", "local-9443",
                "name", "Local Liberty Server (Default HTTPS on https://localhost:9443)",
                "baseUrl", "https://localhost:9443",
                "user", "monitor",
                "insecureTls", true,
                "appProbeUrl", "",
                "messagesLog", "",
                "diskPaths", List.of()
        ));

        presets.add(Map.of(
                "id", "custom",
                "name", "Custom / Remote Liberty Server",
                "baseUrl", "https://",
                "user", "monitor",
                "insecureTls", false,
                "appProbeUrl", "",
                "messagesLog", "",
                "diskPaths", List.of()
        ));

        Map<String, Object> res = new LinkedHashMap<>();
        res.put("active", active);
        res.put("presets", presets);
        return res;
    }

    /** Updates the Liberty connection of one server and triggers immediate sampling. */
    @POST
    @Path("/config")
    @Consumes(MediaType.APPLICATION_JSON)
    public Response updateConfig(ConnectionSettings settings, @QueryParam("server") String server) {
        if (settings == null || settings.baseUrl() == null || settings.baseUrl().isBlank()) {
            return badRequest("baseUrl is required");
        }
        ServerMonitor m = target(server);
        m.updateConnection(settings);
        return Response.ok(Map.of("ok", true, "baseUrl", m.config().baseUrl())).build();
    }

    /** Tests connection settings of one server without applying them. */
    @POST
    @Path("/config/test")
    @Consumes(MediaType.APPLICATION_JSON)
    public Response testConnection(ConnectionSettings settings, @QueryParam("server") String server) {
        if (settings == null || settings.baseUrl() == null || settings.baseUrl().isBlank()) {
            return badRequest("baseUrl is required");
        }
        try {
            return testResult(service.testConnection(target(server), settings));
        } catch (NotFoundException e) {
            throw e;
        } catch (Exception e) {
            return Response.ok(Map.of("ok", false, "message", "Cannot connect: " + e.getMessage())).build();
        }
    }

    private static Response testResult(LibertyApi.HttpResult r) {
        if (r.ok()) {
            return Response.ok(Map.of("ok", true, "message", "Connection successful (HTTP " + r.status() + " from /health/ready, " + r.elapsedMs() + "ms)")).build();
        }
        return Response.ok(Map.of("ok", false, "message", "Server responded with HTTP " + r.status())).build();
    }

    /** Returns the workspace README.md content as plain text. Looks one directory above the working directory. */
    @GET
    @Path("/readme")
    @Produces(MediaType.TEXT_PLAIN)
    public Response readme() {
        String userDir = System.getProperty("user.dir");
        java.nio.file.Path candidate = java.nio.file.Path.of(userDir, "../README.md").toAbsolutePath().normalize();
        if (!java.nio.file.Files.isRegularFile(candidate)) {
            candidate = java.nio.file.Path.of(userDir, "README.md").toAbsolutePath().normalize();
        }
        if (!java.nio.file.Files.isRegularFile(candidate) || !java.nio.file.Files.isReadable(candidate)) {
            return Response.status(Response.Status.NOT_FOUND)
                    .entity("README.md not found").build();
        }
        try {
            String content = java.nio.file.Files.readString(candidate, java.nio.charset.StandardCharsets.UTF_8);
            return Response.ok(content).build();
        } catch (java.io.IOException e) {
            return Response.serverError().entity("Cannot read README.md: " + e.getMessage()).build();
        }
    }
}
