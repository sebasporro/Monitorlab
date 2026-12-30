package com.ibm.demo.liberty.client;

import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import com.ibm.demo.liberty.collect.FakeApiConfig;
import com.sun.net.httpserver.HttpServer;
import org.junit.jupiter.api.AfterEach;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;

import java.io.IOException;
import java.io.OutputStream;
import java.net.InetSocketAddress;
import java.nio.charset.StandardCharsets;
import java.util.Base64;
import java.util.List;
import java.util.Map;
import java.util.concurrent.atomic.AtomicReference;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertFalse;
import static org.junit.jupiter.api.Assertions.assertThrows;
import static org.junit.jupiter.api.Assertions.assertTrue;

/** Runs the real client against a local imitation of Liberty's /IBMJMXConnectorREST endpoint. */
class LibertyRestClientTest {

    private HttpServer server;
    private final AtomicReference<String> lastAuth = new AtomicReference<>();
    private final AtomicReference<String> lastUri = new AtomicReference<>();
    private volatile int forcedStatus = 200;
    private volatile String attributesBody;
    private volatile String queryBody;

    @BeforeEach
    void start() throws IOException {
        attributesBody = "[{\"name\":\"HeapMemoryUsage\",\"value\":{\"value\":{\"init\":1,\"used\":104857600,\"committed\":2,\"max\":536870912},"
                + "\"type\":{\"className\":\"javax.management.openmbean.CompositeDataSupport\"}}},"
                + "{\"name\":\"Uptime\",\"value\":{\"value\":123456,\"type\":\"long\"}}]";
        queryBody = "[{\"objectName\":\"WebSphere:type=ThreadPoolStats,name=Default Executor\",\"className\":\"x\",\"URL\":\"/u\"}]";

        server = HttpServer.create(new InetSocketAddress("127.0.0.1", 0), 0);
        server.createContext("/", exchange -> {
            lastAuth.set(exchange.getRequestHeaders().getFirst("Authorization"));
            lastUri.set(exchange.getRequestURI().toString());
            String path = exchange.getRequestURI().getRawPath();
            String body = path.endsWith("/attributes") ? attributesBody
                    : path.endsWith("/mbeans") ? queryBody
                    : "{\"status\":\"UP\"}";
            byte[] bytes = body.getBytes(StandardCharsets.UTF_8);
            exchange.getResponseHeaders().add("Content-Type", "application/json");
            exchange.sendResponseHeaders(forcedStatus, forcedStatus == 200 ? bytes.length : -1);
            if (forcedStatus == 200) {
                try (OutputStream os = exchange.getResponseBody()) {
                    os.write(bytes);
                }
            }
            exchange.close();
        });
        server.start();
    }

    @AfterEach
    void stop() {
        server.stop(0);
    }

    private LibertyRestClient client() {
        return new LibertyRestClient(
                FakeApiConfig.of("http://127.0.0.1:" + server.getAddress().getPort(), "monitor", "secret"),
                new ObjectMapper());
    }

    @Test
    void bulkAttributeReadUnwrapsValuesAndCompositeData() throws IOException {
        Map<String, JsonNode> a = client().attributes("java.lang:type=Memory", "HeapMemoryUsage", "Uptime", "Missing");

        assertEquals(104857600L, a.get("HeapMemoryUsage").get("used").asLong());
        assertEquals(536870912L, a.get("HeapMemoryUsage").get("max").asLong());
        assertEquals(123456L, a.get("Uptime").asLong());
        assertFalse(a.containsKey("Missing"), "attributes the MBean lacks are omitted");
    }

    @Test
    void requestsOneBulkCallWithEncodedObjectNameAndRepeatedAttributeParams() throws IOException {
        client().attributes("WebSphere:type=ThreadPoolStats,name=Default Executor", "ActiveThreads", "PoolSize");

        String uri = lastUri.get();
        assertTrue(uri.startsWith("/IBMJMXConnectorREST/mbeans/WebSphere%3Atype%3DThreadPoolStats%2Cname%3DDefault%20Executor/attributes?"), uri);
        assertTrue(uri.contains("attribute=ActiveThreads&attribute=PoolSize"), uri);
    }

    @Test
    void queryNamesReturnsObjectNames() throws IOException {
        List<String> names = client().queryNames("WebSphere:type=ThreadPoolStats,*");

        assertEquals(List.of("WebSphere:type=ThreadPoolStats,name=Default Executor"), names);
        assertTrue(lastUri.get().startsWith("/IBMJMXConnectorREST/mbeans?objectName="), lastUri.get());
    }

    @Test
    void sendsBasicAuthOnLibertyCallsButNotOnAppProbe() throws IOException {
        LibertyRestClient c = client();
        String expected = "Basic " + Base64.getEncoder().encodeToString("monitor:secret".getBytes(StandardCharsets.UTF_8));

        c.get("/health/ready");
        assertEquals(expected, lastAuth.get());

        c.probe("http://127.0.0.1:" + server.getAddress().getPort() + "/app");
        assertEquals(null, lastAuth.get(), "credentials must never be sent to the application URL");
    }

    @Test
    void nonSuccessStatusFromGetIsReturnedNotThrown() throws IOException {
        forcedStatus = 503;

        LibertyApi.HttpResult r = client().get("/health/ready");

        assertEquals(503, r.status());
        assertFalse(r.ok());
    }

    @Test
    void rejectedCredentialsGiveClearError() {
        forcedStatus = 401;

        IOException e = assertThrows(IOException.class, () -> client().attributes("java.lang:type=Runtime", "Uptime"));

        assertTrue(e.getMessage().contains("credentials"), e.getMessage());
    }

    @Test
    void serverErrorIsReportedWithStatus() {
        forcedStatus = 500;

        IOException e = assertThrows(IOException.class, () -> client().queryNames("java.lang:*"));

        assertTrue(e.getMessage().contains("500"), e.getMessage());
    }

    @Test
    void unreachableServerThrowsWithAReadableMessage() {
        LibertyRestClient c = client();
        server.stop(0);

        IOException e = assertThrows(IOException.class, () -> c.attributes("java.lang:type=Runtime", "Uptime"));

        assertTrue(e.getMessage() != null && e.getMessage().contains("127.0.0.1"), String.valueOf(e.getMessage()));
    }

    @Test
    void liveModeWithoutPasswordFailsFast() {
        IllegalStateException e = assertThrows(IllegalStateException.class,
                () -> new LibertyRestClient(FakeApiConfig.of("http://x", "monitor", ""), new ObjectMapper()));

        assertTrue(e.getMessage().contains("LIBERTY_PASSWORD"));
    }
}
