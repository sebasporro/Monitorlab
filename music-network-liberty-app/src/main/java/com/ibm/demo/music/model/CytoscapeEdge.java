package com.ibm.demo.music.model;

import java.util.HashMap;
import java.util.Map;

/**
 * Cytoscape.js compatible Edge representation:
 * { "data": { "id": "...", "source": "...", "target": "...", "label": "...", "type": "..." } }
 */
public class CytoscapeEdge {
    private Map<String, Object> data = new HashMap<>();

    public CytoscapeEdge() {
    }

    public CytoscapeEdge(String id, String source, String target, String label, String type) {
        data.put("id", id);
        data.put("source", source);
        data.put("target", target);
        data.put("label", label);
        data.put("type", type);
    }

    public Map<String, Object> getData() {
        return data;
    }

    public void setData(Map<String, Object> data) {
        this.data = data;
    }

    public CytoscapeEdge with(String key, Object value) {
        if (value != null) {
            this.data.put(key, value);
        }
        return this;
    }

    public String getId() {
        return (String) data.get("id");
    }

    public String getSource() {
        return (String) data.get("source");
    }

    public String getTarget() {
        return (String) data.get("target");
    }

    public String getLabel() {
        return (String) data.get("label");
    }

    public String getType() {
        return (String) data.get("type");
    }
}
