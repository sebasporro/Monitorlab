package com.ibm.demo.music.model;

import java.util.ArrayList;
import java.util.HashMap;
import java.util.List;
import java.util.Map;

/**
 * Encapsulates the entire graph elements and metadata payload for Cytoscape.js.
 */
public class CytoscapeGraph {
    private Map<String, List<?>> elements = new HashMap<>();
    private Map<String, Object> metadata = new HashMap<>();

    public CytoscapeGraph() {
        elements.put("nodes", new ArrayList<CytoscapeNode>());
        elements.put("edges", new ArrayList<CytoscapeEdge>());
    }

    @SuppressWarnings("unchecked")
    public List<CytoscapeNode> getNodes() {
        return (List<CytoscapeNode>) elements.get("nodes");
    }

    @SuppressWarnings("unchecked")
    public List<CytoscapeEdge> getEdges() {
        return (List<CytoscapeEdge>) elements.get("edges");
    }

    public void addNode(CytoscapeNode node) {
        getNodes().add(node);
    }

    public void addEdge(CytoscapeEdge edge) {
        getEdges().add(edge);
    }

    public Map<String, List<?>> getElements() {
        return elements;
    }

    public void setElements(Map<String, List<?>> elements) {
        this.elements = elements;
    }

    public Map<String, Object> getMetadata() {
        return metadata;
    }

    public void setMetadata(Map<String, Object> metadata) {
        this.metadata = metadata;
    }

    public void putMetadata(String key, Object value) {
        this.metadata.put(key, value);
    }
}
