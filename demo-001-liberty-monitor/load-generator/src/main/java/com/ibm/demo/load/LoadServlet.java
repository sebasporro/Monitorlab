package com.ibm.demo.load;

import java.io.IOException;
import javax.servlet.annotation.WebServlet;
import javax.servlet.http.HttpServlet;
import javax.servlet.http.HttpServletRequest;
import javax.servlet.http.HttpServletResponse;

/**
 * REST-style control endpoint.
 *
 * <pre>
 * GET  /api/load                          current state
 * POST /api/load?cpu=60&amp;memoryMb=512      set one or both levels (omitted ones are unchanged)
 * POST /api/load/reset                    cpu=0, memoryMb=0
 * </pre>
 */
@WebServlet(urlPatterns = "/api/load/*")
public class LoadServlet extends HttpServlet {

    private static final long serialVersionUID = 1L;

    @Override
    protected void doGet(HttpServletRequest req, HttpServletResponse resp) throws IOException {
        writeState(resp, engine(req), HttpServletResponse.SC_OK);
    }

    @Override
    protected void doPost(HttpServletRequest req, HttpServletResponse resp) throws IOException {
        LoadEngine engine = engine(req);

        if ("/reset".equals(req.getPathInfo())) {
            engine.setCpuPercent(0);
            engine.setMemoryMb(0);
            writeState(resp, engine, HttpServletResponse.SC_OK);
            return;
        }

        Integer cpu;
        Integer memory;
        try {
            cpu = parse(req.getParameter("cpu"), "cpu", 0, 100);
            memory = parse(req.getParameter("memoryMb"), "memoryMb", 0, engine.maxMemoryMb());
        } catch (IllegalArgumentException e) {
            resp.setStatus(HttpServletResponse.SC_BAD_REQUEST);
            resp.setContentType("application/json;charset=UTF-8");
            resp.getWriter().write("{\"error\":\"" + escape(e.getMessage()) + "\"}");
            return;
        }

        if (cpu != null) {
            engine.setCpuPercent(cpu);
        }
        if (memory != null) {
            engine.setMemoryMb(memory);
        }
        writeState(resp, engine, HttpServletResponse.SC_OK);
    }

    /** Returns null when the parameter is absent; throws when it is not an integer within [min, max]. */
    static Integer parse(String raw, String name, int min, int max) {
        if (raw == null || raw.isEmpty()) {
            return null;
        }
        int value;
        try {
            value = Integer.parseInt(raw.trim());
        } catch (NumberFormatException e) {
            throw new IllegalArgumentException(name + " must be an integer");
        }
        if (value < min || value > max) {
            throw new IllegalArgumentException(name + " must be between " + min + " and " + max);
        }
        return value;
    }

    private static LoadEngine engine(HttpServletRequest req) {
        return (LoadEngine) req.getServletContext().getAttribute(LoadLifecycle.ATTRIBUTE);
    }

    private static void writeState(HttpServletResponse resp, LoadEngine e, int status) throws IOException {
        Runtime rt = Runtime.getRuntime();
        resp.setStatus(status);
        resp.setContentType("application/json;charset=UTF-8");
        resp.setHeader("Cache-Control", "no-store");
        resp.getWriter().write("{"
                + "\"cpuPercent\":" + e.cpuPercent()
                + ",\"workers\":" + e.workerCount()
                + ",\"memoryMb\":" + e.memoryMb()
                + ",\"maxMemoryMb\":" + e.maxMemoryMb()
                + ",\"heapUsedMb\":" + (rt.totalMemory() - rt.freeMemory()) / LoadEngine.CHUNK_BYTES
                + ",\"heapMaxMb\":" + rt.maxMemory() / LoadEngine.CHUNK_BYTES
                + ",\"note\":\"" + escape(e.memoryNote()) + "\""
                + "}");
    }

    private static String escape(String s) {
        return s.replace("\\", "\\\\").replace("\"", "\\\"");
    }
}
