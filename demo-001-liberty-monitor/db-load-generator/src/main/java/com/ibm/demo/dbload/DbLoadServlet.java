package com.ibm.demo.dbload;

import java.io.IOException;
import java.sql.SQLException;
import java.util.List;
import java.util.Map;
import javax.servlet.annotation.WebServlet;
import javax.servlet.http.HttpServlet;
import javax.servlet.http.HttpServletRequest;
import javax.servlet.http.HttpServletResponse;

@WebServlet(urlPatterns = "/api/db/*")
public class DbLoadServlet extends HttpServlet {

    private static final long serialVersionUID = 1L;

    @Override
    protected void doGet(HttpServletRequest req, HttpServletResponse resp) throws IOException {
        DbLoadEngine engine = getEngine(req);
        String path = req.getPathInfo();
        if (path == null || "/".equals(path) || "/status".equals(path)) {
            writeJson(resp, HttpServletResponse.SC_OK, toJson(engine.getStatusMap()));
            return;
        }

        if ("/sample".equals(path)) {
            int limit = 10;
            String limStr = req.getParameter("limit");
            if (limStr != null) {
                try {
                    limit = Integer.parseInt(limStr);
                } catch (NumberFormatException ignored) {
                }
            }
            List<Map<String, Object>> sample = engine.getSampleRows(limit);
            writeJson(resp, HttpServletResponse.SC_OK, listToJson(sample));
            return;
        }

        resp.sendError(HttpServletResponse.SC_NOT_FOUND);
    }

    @Override
    protected void doPost(HttpServletRequest req, HttpServletResponse resp) throws IOException {
        DbLoadEngine engine = getEngine(req);
        String path = req.getPathInfo();

        if ("/start".equals(path)) {
            try {
                int concurrency = parseParam(req.getParameter("concurrency"), 10, 1, 100);
                int readRatio = parseParam(req.getParameter("readRatio"), 50, 0, 100);
                int delayMs = parseParam(req.getParameter("delayMs"), 0, 0, 5000);
                int batchSize = parseParam(req.getParameter("batchSize"), 1, 1, 100);
                String dbUrl = req.getParameter("dbUrl");
                String dbUser = req.getParameter("dbUser");
                String dbPassword = req.getParameter("dbPassword");

                DbLoadConfig config = new DbLoadConfig(concurrency, readRatio, delayMs, batchSize, dbUrl, dbUser, dbPassword);
                engine.startLoad(config);
                writeJson(resp, HttpServletResponse.SC_OK, toJson(engine.getStatusMap()));
            } catch (SQLException e) {
                resp.setStatus(HttpServletResponse.SC_INTERNAL_SERVER_ERROR);
                writeJson(resp, HttpServletResponse.SC_INTERNAL_SERVER_ERROR, "{\"error\":\"" + escape(e.getMessage()) + "\"}");
            } catch (IllegalArgumentException e) {
                resp.setStatus(HttpServletResponse.SC_BAD_REQUEST);
                writeJson(resp, HttpServletResponse.SC_BAD_REQUEST, "{\"error\":\"" + escape(e.getMessage()) + "\"}");
            }
            return;
        }

        if ("/stop".equals(path)) {
            engine.stopLoad();
            writeJson(resp, HttpServletResponse.SC_OK, toJson(engine.getStatusMap()));
            return;
        }

        if ("/reset".equals(path)) {
            engine.resetMetrics();
            writeJson(resp, HttpServletResponse.SC_OK, toJson(engine.getStatusMap()));
            return;
        }

        if ("/truncate".equals(path)) {
            try {
                engine.truncateTable();
                writeJson(resp, HttpServletResponse.SC_OK, toJson(engine.getStatusMap()));
            } catch (SQLException e) {
                writeJson(resp, HttpServletResponse.SC_INTERNAL_SERVER_ERROR, "{\"error\":\"" + escape(e.getMessage()) + "\"}");
            }
            return;
        }

        if ("/ping".equals(path)) {
            String dbUrl = req.getParameter("dbUrl");
            String dbUser = req.getParameter("dbUser");
            String dbPass = req.getParameter("dbPassword");
            if (dbUrl == null || dbUrl.trim().isEmpty()) {
                dbUrl = DbLoadConfig.DEFAULT_DB_URL;
            }
            if (dbUser == null) {
                dbUser = DbLoadConfig.DEFAULT_USER;
            }
            if (dbPass == null) {
                dbPass = DbLoadConfig.DEFAULT_PASS;
            }
            try {
                boolean ok = DbManager.ping(dbUrl, dbUser, dbPass);
                writeJson(resp, HttpServletResponse.SC_OK, "{\"ok\":" + ok + ",\"dbUrl\":\"" + escape(dbUrl) + "\"}");
            } catch (Exception e) {
                writeJson(resp, HttpServletResponse.SC_OK, "{\"ok\":false,\"error\":\"" + escape(e.getMessage()) + "\"}");
            }
            return;
        }

        resp.sendError(HttpServletResponse.SC_NOT_FOUND);
    }

    private int parseParam(String val, int def, int min, int max) {
        if (val == null || val.trim().isEmpty()) {
            return def;
        }
        try {
            int parsed = Integer.parseInt(val.trim());
            if (parsed < min || parsed > max) {
                throw new IllegalArgumentException("Parameter out of bounds [" + min + ".." + max + "]");
            }
            return parsed;
        } catch (NumberFormatException e) {
            throw new IllegalArgumentException("Invalid integer parameter: " + val);
        }
    }

    private static DbLoadEngine getEngine(HttpServletRequest req) {
        DbLoadEngine engine = (DbLoadEngine) req.getServletContext().getAttribute(DbLoadLifecycle.ATTRIBUTE);
        if (engine == null) {
            engine = new DbLoadEngine();
            engine.start();
            req.getServletContext().setAttribute(DbLoadLifecycle.ATTRIBUTE, engine);
        }
        return engine;
    }

    private static void writeJson(HttpServletResponse resp, int status, String json) throws IOException {
        resp.setStatus(status);
        resp.setContentType("application/json;charset=UTF-8");
        resp.setHeader("Cache-Control", "no-store");
        resp.getWriter().write(json);
    }

    private static String toJson(Map<String, Object> map) {
        StringBuilder sb = new StringBuilder("{");
        boolean first = true;
        for (Map.Entry<String, Object> entry : map.entrySet()) {
            if (!first) {
                sb.append(",");
            }
            first = false;
            sb.append("\"").append(escape(entry.getKey())).append("\":");
            sb.append(valueToJson(entry.getValue()));
        }
        sb.append("}");
        return sb.toString();
    }

    private static String listToJson(List<?> list) {
        StringBuilder sb = new StringBuilder("[");
        boolean first = true;
        for (Object item : list) {
            if (!first) {
                sb.append(",");
            }
            first = false;
            sb.append(valueToJson(item));
        }
        sb.append("]");
        return sb.toString();
    }

    @SuppressWarnings("unchecked")
    private static String valueToJson(Object val) {
        if (val == null) {
            return "null";
        }
        if (val instanceof Boolean || val instanceof Number) {
            return val.toString();
        }
        if (val instanceof String) {
            return "\"" + escape((String) val) + "\"";
        }
        if (val instanceof Map) {
            return toJson((Map<String, Object>) val);
        }
        if (val instanceof List) {
            return listToJson((List<?>) val);
        }
        return "\"" + escape(val.toString()) + "\"";
    }

    private static String escape(String s) {
        if (s == null) {
            return "";
        }
        return s.replace("\\", "\\\\")
                .replace("\"", "\\\"")
                .replace("\b", "\\b")
                .replace("\f", "\\f")
                .replace("\n", "\\n")
                .replace("\r", "\\r")
                .replace("\t", "\\t");
    }
}
