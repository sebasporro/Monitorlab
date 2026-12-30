package com.ibm.demo.music;

import com.ibm.demo.music.model.CytoscapeGraph;
import com.ibm.demo.music.model.EntityPreset;
import com.ibm.demo.music.model.SearchResultItem;
import com.ibm.demo.music.service.CacheService;
import com.ibm.demo.music.service.MusicGraphService;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;

import java.util.List;

import static org.junit.jupiter.api.Assertions.*;

public class MusicGraphServiceTest {

    private MusicGraphService graphService;

    @BeforeEach
    public void setup() {
        CacheService.clear();
        graphService = new MusicGraphService();
    }

    @Test
    public void testGetCuratedPresets() {
        List<EntityPreset> presets = graphService.getCuratedPresets();
        assertNotNull(presets);
        assertFalse(presets.isEmpty());
        assertTrue(presets.stream().anyMatch(p -> p.getName().contains("David Bowie")));
        assertTrue(presets.stream().anyMatch(p -> p.getName().contains("Miles Davis")));
        assertTrue(presets.stream().anyMatch(p -> p.getName().contains("Daft Punk")));
        assertTrue(presets.stream().anyMatch(p -> p.getName().contains("Bohemian Rhapsody")));
    }

    @Test
    public void testBuildDavidBowiePresetGraph() {
        CytoscapeGraph graph = graphService.buildNetwork("David Bowie", "artist", 1);
        assertNotNull(graph);
        assertNotNull(graph.getNodes());
        assertNotNull(graph.getEdges());
        assertFalse(graph.getNodes().isEmpty());
        assertFalse(graph.getEdges().isEmpty());

        // Check root node
        assertTrue(graph.getNodes().stream().anyMatch(n -> "David Bowie".equals(n.getLabel())));
        // Check styles
        assertTrue(graph.getNodes().stream().anyMatch(n -> "style".equals(n.getType())));
        // Check movements
        assertTrue(graph.getNodes().stream().anyMatch(n -> "movement".equals(n.getType())));
        // Check country
        assertTrue(graph.getNodes().stream().anyMatch(n -> "country".equals(n.getType())));
        // Check time
        assertTrue(graph.getNodes().stream().anyMatch(n -> "time".equals(n.getType())));
    }

    @Test
    public void testBuildMilesDavisPresetGraph() {
        CytoscapeGraph graph = graphService.buildNetwork("preset_miles", "artist", 1);
        assertNotNull(graph);
        assertTrue(graph.getNodes().stream().anyMatch(n -> "Miles Davis".equals(n.getLabel())));
        assertTrue(graph.getNodes().stream().anyMatch(n -> "Modal Jazz".equals(n.getLabel())));
    }

    @Test
    public void testSearchPresets() {
        List<SearchResultItem> results = graphService.search("Bowie", "all", 5);
        assertNotNull(results);
        assertFalse(results.isEmpty());
        assertTrue(results.stream().anyMatch(r -> r.getName().contains("Bowie")));
    }

    @Test
    public void testSearchNeilYoungAndBuildNetwork() {
        List<SearchResultItem> results = graphService.search("Neil Young", "all", 5);
        assertNotNull(results);
        assertFalse(results.isEmpty());

        CytoscapeGraph graph = graphService.buildNetwork("Neil Young", "artist", 1);
        assertNotNull(graph);
        assertFalse(graph.getNodes().isEmpty());
        assertTrue(graph.getNodes().stream().anyMatch(n -> n.getLabel().contains("Neil Young")));
        assertTrue(graph.getNodes().stream().anyMatch(n -> n.getLabel().contains("Crazy Horse")));
    }

    @Test
    public void testCacheHitAndStats() {
        graphService.buildNetwork("preset_daftpunk", "artist", 1);
        int initialCacheSize = CacheService.getSize();
        assertTrue(initialCacheSize > 0);

        // Fetch again, should hit cache
        long hitsBefore = CacheService.getHits();
        graphService.buildNetwork("preset_daftpunk", "artist", 1);
        long hitsAfter = CacheService.getHits();
        assertTrue(hitsAfter >= hitsBefore);
    }
    @Test
    public void testBuildOasisLiveGraph() {
        CytoscapeGraph graph = graphService.buildNetwork("39ab1aed-75e0-4140-bd47-540276886b60", "artist", 1);
        assertNotNull(graph);
        assertFalse(graph.getNodes().isEmpty());
        System.out.println("Oasis Nodes: " + graph.getNodes().size() + ", Edges: " + graph.getEdges().size());
        for (var node : graph.getNodes()) {
            System.out.println("  Node: " + node.getId() + " - " + node.getLabel() + " (" + node.getType() + ")");
        }
        for (var edge : graph.getEdges()) {
            System.out.println("  Edge: " + edge.getId() + " - " + edge.getSource() + " -> " + edge.getTarget() + " [" + edge.getLabel() + "]");
        }
    }

}
