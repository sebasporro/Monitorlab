package com.ibm.demo.liberty.client;

import com.fasterxml.jackson.databind.JsonNode;

import java.io.IOException;
import java.util.List;
import java.util.Map;

/**
 * Read-only view of a Liberty server's JMX REST connector ({@code /IBMJMXConnectorREST}).
 * Implemented by {@link LibertyRestClient}, which talks to a real server.
 * Only GET requests are ever issued.
 */
public interface LibertyApi {

    /** Outcome of a plain HTTP GET: status code, body (may be empty) and how long it took. */
    record HttpResult(int status, String body, long elapsedMs) {
        public boolean ok() {
            return status >= 200 && status < 300;
        }
    }

    /**
     * Reads several attributes of one MBean in a single request. Attributes the MBean does not have are
     * simply absent from the result. Throws if the MBean does not exist or the server cannot be reached.
     */
    Map<String, JsonNode> attributes(String objectName, String... attributes) throws IOException;

    /** Object names matching a pattern such as {@code WebSphere:type=ConnectionPool,*}; empty if none. */
    List<String> queryNames(String pattern) throws IOException;

    /**
     * GET of an arbitrary path on the Liberty HTTPS endpoint (e.g. {@code /health/ready}) with Liberty
     * credentials. A non-2xx answer is returned, not thrown; only transport failures throw.
     */
    HttpResult get(String pathAndQuery) throws IOException;

    /** GET of an absolute URL without credentials (for the optional application probe). */
    HttpResult probe(String absoluteUrl) throws IOException;
}
