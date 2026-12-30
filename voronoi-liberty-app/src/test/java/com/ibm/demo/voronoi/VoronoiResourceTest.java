package com.ibm.demo.voronoi;

import com.ibm.demo.voronoi.model.Point;
import com.ibm.demo.voronoi.model.VoronoiConfig;
import javax.ws.rs.core.Response;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;

import java.util.ArrayList;
import java.util.List;
import java.util.Map;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertNotNull;
import static org.junit.jupiter.api.Assertions.assertTrue;

public class VoronoiResourceTest {

    private VoronoiResource voronoiResource;
    private ReactionDiffusionResource rdResource;
    private PoincareResource poincareResource;
    private FlowFieldResource flowFieldResource;
    private RaymarchResource raymarchResource;
    private FluidResource fluidResource;

    @BeforeEach
    public void setup() {
        voronoiResource = new VoronoiResource();
        rdResource = new ReactionDiffusionResource();
        poincareResource = new PoincareResource();
        flowFieldResource = new FlowFieldResource();
        raymarchResource = new RaymarchResource();
        fluidResource = new FluidResource();
    }

    @Test
    public void testGetInfo() {
        Response response = voronoiResource.getInfo();
        assertEquals(200, response.getStatus());
        assertNotNull(response.getEntity());
        @SuppressWarnings("unchecked")
        Map<String, Object> body = (Map<String, Object>) response.getEntity();
        assertEquals("UP", body.get("status"));
        assertEquals("Open Liberty", body.get("runtime"));
    }

    @Test
    public void testGetPresets() {
        Response response = voronoiResource.getPresets();
        assertEquals(200, response.getStatus());
        @SuppressWarnings("unchecked")
        List<?> presets = (List<?>) response.getEntity();
        assertTrue(presets.size() >= 5);
    }

    @Test
    public void testRelaxPoints() {
        VoronoiConfig config = new VoronoiConfig();
        List<Point> points = new ArrayList<>();
        points.add(new Point(100, 100));
        points.add(new Point(200, 200));
        points.add(new Point(300, 150));
        config.setPoints(points);
        config.setWidth(500);
        config.setHeight(500);

        Response response = voronoiResource.relaxPoints(config);
        assertEquals(200, response.getStatus());
        @SuppressWarnings("unchecked")
        Map<String, Object> body = (Map<String, Object>) response.getEntity();
        assertNotNull(body.get("points"));
    }

    @Test
    public void testReactionDiffusionPresets() {
        Response response = rdResource.getPresets();
        assertEquals(200, response.getStatus());
        @SuppressWarnings("unchecked")
        List<?> presets = (List<?>) response.getEntity();
        assertTrue(presets.size() >= 8);
    }

    @Test
    public void testReactionDiffusionInfo() {
        Response response = rdResource.getInfo();
        assertEquals(200, response.getStatus());
        @SuppressWarnings("unchecked")
        Map<String, Object> body = (Map<String, Object>) response.getEntity();
        assertEquals("ACTIVE", body.get("status"));
        assertTrue(body.get("module").toString().contains("Reaction-Diffusion"));
    }

    @Test
    public void testPoincarePresets() {
        Response response = poincareResource.getPresets();
        assertEquals(200, response.getStatus());
        @SuppressWarnings("unchecked")
        List<?> presets = (List<?>) response.getEntity();
        assertTrue(presets.size() >= 8);
    }

    @Test
    public void testPoincareInfo() {
        Response response = poincareResource.getInfo();
        assertEquals(200, response.getStatus());
        @SuppressWarnings("unchecked")
        Map<String, Object> body = (Map<String, Object>) response.getEntity();
        assertEquals("ACTIVE", body.get("status"));
        assertTrue(body.get("module").toString().contains("Poincaré"));
    }

    @Test
    public void testFlowFieldPresets() {
        Response response = flowFieldResource.getPresets();
        assertEquals(200, response.getStatus());
        @SuppressWarnings("unchecked")
        List<?> presets = (List<?>) response.getEntity();
        assertTrue(presets.size() >= 8);
    }

    @Test
    public void testFlowFieldInfo() {
        Response response = flowFieldResource.getInfo();
        assertEquals(200, response.getStatus());
        @SuppressWarnings("unchecked")
        Map<String, Object> body = (Map<String, Object>) response.getEntity();
        assertEquals("ACTIVE", body.get("status"));
        assertTrue(body.get("module").toString().contains("Flow Field"));
    }

    @Test
    public void testRaymarchPresets() {
        Response response = raymarchResource.getPresets();
        assertEquals(200, response.getStatus());
        @SuppressWarnings("unchecked")
        List<?> presets = (List<?>) response.getEntity();
        assertTrue(presets.size() >= 6);
    }

    @Test
    public void testRaymarchInfo() {
        Response response = raymarchResource.getInfo();
        assertEquals(200, response.getStatus());
        @SuppressWarnings("unchecked")
        Map<String, Object> body = (Map<String, Object>) response.getEntity();
        assertEquals("ACTIVE", body.get("status"));
        assertTrue(body.get("module").toString().contains("Fractal Raymarching"));
    }

    @Test
    public void testFluidPresets() {
        Response response = fluidResource.getPresets();
        assertEquals(200, response.getStatus());
        @SuppressWarnings("unchecked")
        List<?> presets = (List<?>) response.getEntity();
        assertTrue(presets.size() >= 6);
    }

    @Test
    public void testFluidInfo() {
        Response response = fluidResource.getInfo();
        assertEquals(200, response.getStatus());
        @SuppressWarnings("unchecked")
        Map<String, Object> body = (Map<String, Object>) response.getEntity();
        assertEquals("ACTIVE", body.get("status"));
        assertTrue(body.get("module").toString().contains("Fluid Dynamics"));
    }
}
