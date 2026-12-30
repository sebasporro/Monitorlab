package com.ibm.demo.liberty.collect;

import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import com.ibm.demo.liberty.client.LibertyApi;
import com.ibm.demo.liberty.config.LibertyConfig;

import java.io.IOException;
import java.time.Duration;
import java.util.HashMap;
import java.util.List;
import java.util.Map;
import java.util.Optional;
import java.util.TreeMap;

/** Scriptable in-memory Liberty for unit tests. */
class FakeApi implements LibertyApi {

    static final ObjectMapper M = new ObjectMapper();

    final Map<String, Map<String, Object>> mbeans = new TreeMap<>();
    final Map<String, HttpResult> http = new HashMap<>();
    HttpResult probeResult = new HttpResult(200, "ok", 20);
    IOException failAll;
    final Map<String, IOException> failMbean = new HashMap<>();

    FakeApi mbean(String name, Object... kv) {
        Map<String, Object> m = new HashMap<>();
        for (int i = 0; i < kv.length; i += 2) m.put((String) kv[i], kv[i + 1]);
        mbeans.put(name, m);
        return this;
    }

    @Override
    public Map<String, JsonNode> attributes(String objectName, String... attributes) throws IOException {
        if (failAll != null) throw failAll;
        if (failMbean.containsKey(objectName)) throw failMbean.get(objectName);
        Map<String, Object> m = mbeans.get(objectName);
        if (m == null) throw new IOException("Liberty returned HTTP 400 for " + objectName);
        Map<String, JsonNode> out = new HashMap<>();
        for (String a : attributes) if (m.containsKey(a)) out.put(a, M.valueToTree(m.get(a)));
        return out;
    }

    @Override
    public List<String> queryNames(String pattern) throws IOException {
        if (failAll != null) throw failAll;
        String prefix = pattern.substring(0, pattern.length() - 1); // strip trailing '*'
        return mbeans.keySet().stream().filter(n -> n.startsWith(prefix)).toList();
    }

    @Override
    public HttpResult get(String path) throws IOException {
        if (failAll != null) throw failAll;
        return http.getOrDefault(path, new HttpResult(404, "", 3));
    }

    @Override
    public HttpResult probe(String url) {
        return probeResult;
    }

    /** A config with sensible test defaults; override pieces through the arguments. */
    static LibertyConfig config(String appProbe, String messagesLog, List<String> diskPaths) {
        return new LibertyConfig() {
            public String baseUrl() { return "https://x"; }
            public String user() { return "monitor"; }
            public Optional<String> password() { return Optional.of("p"); }
            public boolean insecureTls() { return false; }
            public Duration sampleInterval() { return Duration.ofSeconds(5); }
            public int historySize() { return 60; }
            public Optional<String> appProbeUrl() { return Optional.ofNullable(appProbe); }
            public Optional<String> messagesLog() { return Optional.ofNullable(messagesLog); }
            public Optional<List<String>> diskPaths() { return Optional.ofNullable(diskPaths); }
        };
    }
}
