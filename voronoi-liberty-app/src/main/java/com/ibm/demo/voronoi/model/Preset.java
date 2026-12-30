package com.ibm.demo.voronoi.model;

public class Preset {
    private String id;
    private String name;
    private String description;
    private VoronoiConfig config;

    public Preset() {
    }

    public Preset(String id, String name, String description, VoronoiConfig config) {
        this.id = id;
        this.name = name;
        this.description = description;
        this.config = config;
    }

    public String getId() {
        return id;
    }

    public void setId(String id) {
        this.id = id;
    }

    public String getName() {
        return name;
    }

    public void setName(String name) {
        this.name = name;
    }

    public String getDescription() {
        return description;
    }

    public void setDescription(String description) {
        this.description = description;
    }

    public VoronoiConfig getConfig() {
        return config;
    }

    public void setConfig(VoronoiConfig config) {
        this.config = config;
    }
}
