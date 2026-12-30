package com.ibm.demo.liberty.client;

import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import com.ibm.demo.liberty.config.LibertyConfig;

import javax.net.ssl.SSLContext;
import javax.net.ssl.SSLEngine;
import javax.net.ssl.TrustManager;
import javax.net.ssl.X509ExtendedTrustManager;
import java.io.IOException;
import java.net.Socket;
import java.net.URI;
import java.net.URLEncoder;
import java.net.http.HttpClient;
import java.net.http.HttpRequest;
import java.net.http.HttpResponse;
import java.nio.charset.StandardCharsets;
import java.security.GeneralSecurityException;
import java.security.cert.X509Certificate;
import java.time.Duration;
import java.util.ArrayList;
import java.util.Base64;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;

/**
 * Talks to a real Liberty server through {@code restConnector-2.0}. GET only, so a {@code reader}
 * role is enough.
 *
 * <p>Wire format (from Open Liberty's JSONConverter): a bulk attribute read returns
 * {@code [{"name":"X","value":{"value":<v>,"type":...}}]}; a CompositeData value such as
 * HeapMemoryUsage is a plain JSON object; attributes that do not exist are omitted.
 * A name query returns {@code [{"objectName":"...","className":"...","URL":"..."}]}.
 */
public class LibertyRestClient implements LibertyApi {

    private static final Duration CONNECT_TIMEOUT = Duration.ofSeconds(3);
    private static final Duration REQUEST_TIMEOUT = Duration.ofSeconds(5);

    private final HttpClient http;
    private final ObjectMapper mapper;
    private final String base;
    private final String jmxRoot;
    private final String authHeader;

    public LibertyRestClient(LibertyConfig cfg, ObjectMapper mapper) {
        String password = cfg.password().orElse("");
        if (password.isBlank()) {
            throw new IllegalStateException("liberty.password (LIBERTY_PASSWORD) is required");
        }
        this.mapper = mapper;
        this.base = stripTrailingSlash(cfg.baseUrl());
        this.jmxRoot = base + "/IBMJMXConnectorREST";
        this.authHeader = "Basic " + Base64.getEncoder()
                .encodeToString((cfg.user() + ":" + password).getBytes(StandardCharsets.UTF_8));

        // HTTP/1.1 only: the JDK default negotiates HTTP/2 over TLS, which can leave Liberty's executor threads
        // stuck in H2StreamProcessor.sendGOAWAYFrame (pool pinned at 100% with no load).
        HttpClient.Builder builder = HttpClient.newBuilder()
                .version(HttpClient.Version.HTTP_1_1)
                .connectTimeout(CONNECT_TIMEOUT);
        if (cfg.insecureTls()) {
            builder.sslContext(trustAllContext());
        }
        this.http = builder.build();
    }

    @Override
    public Map<String, JsonNode> attributes(String objectName, String... attributes) throws IOException {
        StringBuilder url = new StringBuilder(jmxRoot).append("/mbeans/").append(enc(objectName)).append("/attributes");
        char sep = '?';
        for (String a : attributes) {
            url.append(sep).append("attribute=").append(enc(a));
            sep = '&';
        }
        HttpResult r = send(url.toString(), true);
        requireOk(r, objectName);

        Map<String, JsonNode> out = new LinkedHashMap<>();
        for (JsonNode item : mapper.readTree(r.body())) {
            JsonNode v = item.path("value");
            // {"value": <v>, "type": ...} wrapper; unwrap when present
            out.put(item.path("name").asText(), v.has("value") && v.has("type") ? v.get("value") : v);
        }
        return out;
    }

    @Override
    public List<String> queryNames(String pattern) throws IOException {
        HttpResult r = send(jmxRoot + "/mbeans?objectName=" + enc(pattern), true);
        requireOk(r, pattern);
        List<String> names = new ArrayList<>();
        for (JsonNode item : mapper.readTree(r.body())) {
            names.add(item.path("objectName").asText());
        }
        return names;
    }

    @Override
    public HttpResult get(String pathAndQuery) throws IOException {
        return send(base + pathAndQuery, true);
    }

    @Override
    public HttpResult probe(String absoluteUrl) throws IOException {
        return send(absoluteUrl, false);
    }

    private static void requireOk(HttpResult r, String what) throws IOException {
        if (r.status() == 401 || r.status() == 403) {
            throw new IOException("Liberty rejected the credentials (HTTP " + r.status() + ")");
        }
        if (!r.ok()) {
            throw new IOException("Liberty returned HTTP " + r.status() + " for " + what);
        }
    }

    private HttpResult send(String url, boolean withAuth) throws IOException {
        HttpRequest.Builder req = HttpRequest.newBuilder(URI.create(url))
                .timeout(REQUEST_TIMEOUT).GET().header("Accept", "application/json");
        if (withAuth) {
            req.header("Authorization", authHeader);
        }
        long t0 = System.nanoTime();
        try {
            HttpResponse<String> res = http.send(req.build(), HttpResponse.BodyHandlers.ofString());
            return new HttpResult(res.statusCode(), res.body(), (System.nanoTime() - t0) / 1_000_000);
        } catch (InterruptedException e) {
            Thread.currentThread().interrupt();
            throw new IOException("Interrupted while calling " + url, e);
        } catch (IOException e) {
            // JDK HttpClient often throws ConnectException/HttpTimeoutException with no message.
            if (e.getMessage() == null || e.getMessage().isBlank()) {
                throw new IOException("Cannot connect to " + URI.create(url).getAuthority() + " (" + e.getClass().getSimpleName() + ")", e);
            }
            throw e;
        }
    }

    private static String enc(String s) {
        return URLEncoder.encode(s, StandardCharsets.UTF_8).replace("+", "%20");
    }

    private static String stripTrailingSlash(String s) {
        return s.endsWith("/") ? s.substring(0, s.length() - 1) : s;
    }

    /**
     * Demo-only (liberty.insecure-tls): Liberty generates a self-signed certificate by default.
     * Scoped to this client's own SSLContext; nothing global is changed. Extending
     * X509ExtendedTrustManager also skips the hostname check done by the JDK HttpClient.
     */
    private static SSLContext trustAllContext() {
        try {
            TrustManager trustAll = new X509ExtendedTrustManager() {
                @Override public void checkClientTrusted(X509Certificate[] c, String a) { }
                @Override public void checkServerTrusted(X509Certificate[] c, String a) { }
                @Override public void checkClientTrusted(X509Certificate[] c, String a, Socket s) { }
                @Override public void checkServerTrusted(X509Certificate[] c, String a, Socket s) { }
                @Override public void checkClientTrusted(X509Certificate[] c, String a, SSLEngine e) { }
                @Override public void checkServerTrusted(X509Certificate[] c, String a, SSLEngine e) { }
                @Override public X509Certificate[] getAcceptedIssuers() { return new X509Certificate[0]; }
            };
            SSLContext ctx = SSLContext.getInstance("TLS");
            ctx.init(null, new TrustManager[] {trustAll}, null);
            return ctx;
        } catch (GeneralSecurityException e) {
            throw new IllegalStateException("Could not configure insecure TLS", e);
        }
    }
}
