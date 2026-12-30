package com.ibm.demo.dbload;

import org.junit.jupiter.api.AfterEach;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;

import javax.servlet.ServletContext;
import javax.servlet.http.HttpServletRequest;
import javax.servlet.http.HttpServletResponse;
import java.io.ByteArrayOutputStream;
import java.io.IOException;
import java.io.PrintWriter;
import java.io.StringWriter;
import java.lang.reflect.Proxy;
import java.sql.Connection;
import java.sql.SQLException;
import java.util.HashMap;
import java.util.Map;

import static org.junit.jupiter.api.Assertions.*;

public class DbLoadServletTest {

    private static final String MEM_DB_URL = "jdbc:h2:mem:servlet_test_db;DB_CLOSE_DELAY=-1";
    private DbLoadEngine engine;
    private DbLoadServlet servlet;
    private Map<String, Object> servletContextAttributes;

    @BeforeEach
    void setUp() throws SQLException {
        try (Connection conn = DbManager.createConnection(MEM_DB_URL, "sa", "")) {
            DbManager.initSchema(conn);
            DbManager.truncateTable(conn);
        }

        engine = new DbLoadEngine();
        engine.start();
        try {
            engine.startLoad(new DbLoadConfig(10, 50, 0, 1, MEM_DB_URL, "sa", ""));
            engine.stopLoad();
        } catch (SQLException ignored) {
        }
        servletContextAttributes = new HashMap<>();
        servletContextAttributes.put(DbLoadLifecycle.ATTRIBUTE, engine);
        servlet = new DbLoadServlet();
    }

    @AfterEach
    void tearDown() {
        if (engine != null) {
            engine.shutdown();
        }
    }

    private HttpServletRequest mockRequest(String pathInfo, Map<String, String> params) {
        ServletContext context = (ServletContext) Proxy.newProxyInstance(
                getClass().getClassLoader(),
                new Class[]{ServletContext.class},
                (proxy, method, args) -> {
                    if ("getAttribute".equals(method.getName())) {
                        return servletContextAttributes.get(args[0]);
                    }
                    if ("setAttribute".equals(method.getName())) {
                        servletContextAttributes.put((String) args[0], args[1]);
                        return null;
                    }
                    return null;
                });

        return (HttpServletRequest) Proxy.newProxyInstance(
                getClass().getClassLoader(),
                new Class[]{HttpServletRequest.class},
                (proxy, method, args) -> {
                    if ("getPathInfo".equals(method.getName())) {
                        return pathInfo;
                    }
                    if ("getParameter".equals(method.getName())) {
                        return params != null ? params.get(args[0]) : null;
                    }
                    if ("getServletContext".equals(method.getName())) {
                        return context;
                    }
                    return null;
                });
    }

    private static class ResponseCapture {
        int status = 200;
        String contentType;
        final StringWriter writer = new StringWriter();
    }

    private HttpServletResponse mockResponse(ResponseCapture cap) {
        return (HttpServletResponse) Proxy.newProxyInstance(
                getClass().getClassLoader(),
                new Class[]{HttpServletResponse.class},
                (proxy, method, args) -> {
                    if ("setStatus".equals(method.getName())) {
                        cap.status = (Integer) args[0];
                        return null;
                    }
                    if ("setContentType".equals(method.getName())) {
                        cap.contentType = (String) args[0];
                        return null;
                    }
                    if ("setHeader".equals(method.getName())) {
                        return null;
                    }
                    if ("getWriter".equals(method.getName())) {
                        return new PrintWriter(cap.writer);
                    }
                    if ("sendError".equals(method.getName())) {
                        cap.status = (Integer) args[0];
                        return null;
                    }
                    return null;
                });
    }

    @Test
    void testGetStatus() throws IOException {
        ResponseCapture cap = new ResponseCapture();
        servlet.doGet(mockRequest("/status", null), mockResponse(cap));

        assertEquals(200, cap.status);
        String json = cap.writer.toString();
        assertTrue(json.contains("\"running\":false"));
        assertTrue(json.contains("\"concurrency\":10"));
    }

    @Test
    void testStartAndStopFlow() throws IOException {
        ResponseCapture capStart = new ResponseCapture();
        Map<String, String> params = new HashMap<>();
        params.put("concurrency", "2");
        params.put("readRatio", "60");
        params.put("delayMs", "5");
        params.put("batchSize", "1");
        params.put("dbUrl", MEM_DB_URL);

        servlet.doPost(mockRequest("/start", params), mockResponse(capStart));
        assertEquals(200, capStart.status);
        assertTrue(capStart.writer.toString().contains("\"running\":true"));
        assertTrue(engine.isRunning());

        ResponseCapture capStop = new ResponseCapture();
        servlet.doPost(mockRequest("/stop", null), mockResponse(capStop));
        assertEquals(200, capStop.status);
        assertTrue(capStop.writer.toString().contains("\"running\":false"));
        assertFalse(engine.isRunning());
    }

    @Test
    void testPingEndpoint() throws IOException {
        ResponseCapture cap = new ResponseCapture();
        Map<String, String> params = new HashMap<>();
        params.put("dbUrl", MEM_DB_URL);
        servlet.doPost(mockRequest("/ping", params), mockResponse(cap));

        assertEquals(200, cap.status);
        assertTrue(cap.writer.toString().contains("\"ok\":true"));
    }

    @Test
    void testResetAndTruncate() throws IOException, SQLException {
        try (Connection conn = DbManager.createConnection(MEM_DB_URL, "sa", "")) {
            DbManager.executeWrite(conn, "test-worker", 1, new java.util.Random(1));
            assertTrue(DbManager.countRows(conn) > 0);
        }

        ResponseCapture capTrunc = new ResponseCapture();
        servlet.doPost(mockRequest("/truncate", null), mockResponse(capTrunc));
        assertEquals(200, capTrunc.status);

        ResponseCapture capReset = new ResponseCapture();
        servlet.doPost(mockRequest("/reset", null), mockResponse(capReset));
        assertEquals(200, capReset.status);
    }
}
