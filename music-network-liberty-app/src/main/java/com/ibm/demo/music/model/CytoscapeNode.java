package com.ibm.demo.music.model;

import java.util.HashMap;
import java.util.Map;

/**
 * Cytoscape.js compatible Node representation:
 * { "data": { "id": "...", "label": "...", "type": "...", ... } }
 */
public class CytoscapeNode {
    private Map<String, Object> data = new HashMap<>();

    public CytoscapeNode() {
    }

    public CytoscapeNode(String id, String label, String type) {
        data.put("id", id);
        data.put("label", label);
        data.put("type", type);
    }

    public Map<String, Object> getData() {
        return data;
    }

    public void setData(Map<String, Object> data) {
        this.data = data;
    }

    public CytoscapeNode with(String key, Object value) {
        if (value != null) {
            this.data.put(key, value);
        }
        return this;
    }

    public String getId() {
        return (String) data.get("id");
    }

    public String getLabel() {
        return (String) data.get("label");
    }

    public String getType() {
        return (String) data.get("type");
    }
}
