package com.ibm.demo.liberty.config;

import com.ibm.demo.liberty.collect.FakeApiConfig;
import org.junit.jupiter.api.Test;

import java.util.List;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertFalse;
import static org.junit.jupiter.api.Assertions.assertTrue;

class MutableLibertyConfigTest {

    private static ConnectionSettings settings(String url, String password) {
        return new ConnectionSettings(url, "admin", password, true, "", "", List.of());
    }

    @Test
    void newServerDoesNotInheritTheStartupServersPassword() {
        LibertyConfig bootstrap = FakeApiConfig.of("https://first:9443", "monitor", "first-secret");

        MutableLibertyConfig added = new MutableLibertyConfig(bootstrap, settings("https://second:9443", ""));

        assertEquals("https://second:9443", added.baseUrl());
        assertEquals("admin", added.user());
        assertFalse(added.password().isPresent(), "a blank password must stay blank for an added server");
    }

    @Test
    void newServerKeepsItsOwnPassword() {
        LibertyConfig bootstrap = FakeApiConfig.of("https://first:9443", "monitor", "first-secret");

        MutableLibertyConfig added = new MutableLibertyConfig(bootstrap, settings("https://second:9443", "second-secret"));

        assertEquals("second-secret", added.password().orElseThrow());
    }

    @Test
    void updateStillKeepsTheCurrentPasswordWhenBlank() {
        LibertyConfig bootstrap = FakeApiConfig.of("https://first:9443", "monitor", "first-secret");
        MutableLibertyConfig cfg = new MutableLibertyConfig(bootstrap);

        cfg.update(settings("https://other:9443", ""));

        assertTrue(cfg.password().isPresent());
        assertEquals("first-secret", cfg.password().get());
    }
}
