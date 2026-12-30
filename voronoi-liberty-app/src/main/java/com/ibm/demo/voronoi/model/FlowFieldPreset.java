package com.ibm.demo.voronoi.model;

import java.io.Serializable;
import java.util.List;

public class FlowFieldPreset implements Serializable {
    private static final long serialVersionUID = 1L;

    private String id;
    private String name;
    private String category;
    private String description;
    private int particleCount;
    private double noiseScale;
    private double fieldStrength;
    private double timeSpeed;
    private double trailPersistence;
    private String fieldType;    // "curl", "perlin", "attractors", "clifford", "dipole"
    private String palette;
    private String colorMode;    // "speed", "direction", "age", "palette"
    private List<String> tags;

    public FlowFieldPreset() {
    }

    public FlowFieldPreset(String id, String name, String category, String description,
                           int particleCount, double noiseScale, double fieldStrength,
                           double timeSpeed, double trailPersistence, String fieldType,
                           String palette, String colorMode, List<String> tags) {
        this.id = id;
        this.name = name;
        this.category = category;
        this.description = description;
        this.particleCount = particleCount;
        this.noiseScale = noiseScale;
        this.fieldStrength = fieldStrength;
        this.timeSpeed = timeSpeed;
        this.trailPersistence = trailPersistence;
        this.fieldType = fieldType;
        this.palette = palette;
        this.colorMode = colorMode;
        this.tags = tags;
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

    public String getCategory() {
        return category;
    }

    public void setCategory(String category) {
        this.category = category;
    }

    public String getDescription() {
        return description;
    }

    public void setDescription(String description) {
        this.description = description;
    }

    public int getParticleCount() {
        return particleCount;
    }

    public void setParticleCount(int particleCount) {
        this.particleCount = particleCount;
    }

    public double getNoiseScale() {
        return noiseScale;
    }

    public void setNoiseScale(double noiseScale) {
        this.noiseScale = noiseScale;
    }

    public double getFieldStrength() {
        return fieldStrength;
    }

    public void setFieldStrength(double fieldStrength) {
        this.fieldStrength = fieldStrength;
    }

    public double getTimeSpeed() {
        return timeSpeed;
    }

    public void setTimeSpeed(double timeSpeed) {
        this.timeSpeed = timeSpeed;
    }

    public double getTrailPersistence() {
        return trailPersistence;
    }

    public void setTrailPersistence(double trailPersistence) {
        this.trailPersistence = trailPersistence;
    }

    public String getFieldType() {
        return fieldType;
    }

    public void setFieldType(String fieldType) {
        this.fieldType = fieldType;
    }

    public String getPalette() {
        return palette;
    }

    public void setPalette(String palette) {
        this.palette = palette;
    }

    public String getColorMode() {
        return colorMode;
    }

    public void setColorMode(String colorMode) {
        this.colorMode = colorMode;
    }

    public List<String> getTags() {
        return tags;
    }

    public void setTags(List<String> tags) {
        this.tags = tags;
    }
}
