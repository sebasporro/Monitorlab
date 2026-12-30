package com.ibm.demo.music;

import jakarta.ws.rs.core.Response;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;

import java.util.Map;

import static org.junit.jupiter.api.Assertions.*;

public class MusicResourceTest {

    private MusicResource resource;

    @BeforeEach
    public void setup() {
        resource = new MusicResource();
    }

    @Test
    public void testGetPresets() {
        Response response = resource.getPresets();
        assertEquals(200, response.getStatus());
        assertNotNull(response.getEntity());
    }

    @Test
    public void testGetNetwork() {
        Response response = resource.getNetwork(null, "David Bowie", "artist", 1);
        assertEquals(200, response.getStatus());
        assertNotNull(response.getEntity());
    }

    @Test
    public void testGetInfo() {
        Response response = resource.getInfo();
        assertEquals(200, response.getStatus());
        assertTrue(response.getEntity() instanceof Map);
        Map<?, ?> map = (Map<?, ?>) response.getEntity();
        assertEquals("Open Liberty", map.get("server"));
        assertEquals("UP", map.get("status"));
    }

    @Test
    public void testSearchValidation() {
        Response response = resource.search("", "all", 10);
        assertEquals(400, response.getStatus());
    }
}
