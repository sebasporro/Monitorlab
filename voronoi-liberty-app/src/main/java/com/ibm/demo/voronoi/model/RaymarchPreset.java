package com.ibm.demo.voronoi.model;

import java.io.Serializable;
import java.util.List;

public class RaymarchPreset implements Serializable {
    private static final long serialVersionUID = 1L;

    private String id;
    private String name;
    private String category;
    private String description;
    private String fractalType;
    private double power;
    private int maxIterations;
    private int maxSteps;
    private double stepRelaxation;
    private double surfaceDistance;
    private double aoIntensity;
    private double glowIntensity;
    private double shadowSoftness;
    private String palette;
    private double cameraDistance;
    private double cameraRotX;
    private double cameraRotY;
    private List<Double> sliceParams;
    private List<String> tags;

    public RaymarchPreset() {
    }

    public RaymarchPreset(String id, String name, String category, String description,
                          String fractalType, double power, int maxIterations, int maxSteps,
                          double stepRelaxation, double surfaceDistance, double aoIntensity,
                          double glowIntensity, double shadowSoftness, String palette,
                          double cameraDistance, double cameraRotX, double cameraRotY,
                          List<Double> sliceParams, List<String> tags) {
        this.id = id;
        this.name = name;
        this.category = category;
        this.description = description;
        this.fractalType = fractalType;
        this.power = power;
        this.maxIterations = maxIterations;
        this.maxSteps = maxSteps;
        this.stepRelaxation = stepRelaxation;
        this.surfaceDistance = surfaceDistance;
        this.aoIntensity = aoIntensity;
        this.glowIntensity = glowIntensity;
        this.shadowSoftness = shadowSoftness;
        this.palette = palette;
        this.cameraDistance = cameraDistance;
        this.cameraRotX = cameraRotX;
        this.cameraRotY = cameraRotY;
        this.sliceParams = sliceParams;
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

    public String getFractalType() {
        return fractalType;
    }

    public void setFractalType(String fractalType) {
        this.fractalType = fractalType;
    }

    public double getPower() {
        return power;
    }

    public void setPower(double power) {
        this.power = power;
    }

    public int getMaxIterations() {
        return maxIterations;
    }

    public void setMaxIterations(int maxIterations) {
        this.maxIterations = maxIterations;
    }

    public int getMaxSteps() {
        return maxSteps;
    }

    public void setMaxSteps(int maxSteps) {
        this.maxSteps = maxSteps;
    }

    public double getStepRelaxation() {
        return stepRelaxation;
    }

    public void setStepRelaxation(double stepRelaxation) {
        this.stepRelaxation = stepRelaxation;
    }

    public double getSurfaceDistance() {
        return surfaceDistance;
    }

    public void setSurfaceDistance(double surfaceDistance) {
        this.surfaceDistance = surfaceDistance;
    }

    public double getAoIntensity() {
        return aoIntensity;
    }

    public void setAoIntensity(double aoIntensity) {
        this.aoIntensity = aoIntensity;
    }

    public double getGlowIntensity() {
        return glowIntensity;
    }

    public void setGlowIntensity(double glowIntensity) {
        this.glowIntensity = glowIntensity;
    }

    public double getShadowSoftness() {
        return shadowSoftness;
    }

    public void setShadowSoftness(double shadowSoftness) {
        this.shadowSoftness = shadowSoftness;
    }

    public String getPalette() {
        return palette;
    }

    public void setPalette(String palette) {
        this.palette = palette;
    }

    public double getCameraDistance() {
        return cameraDistance;
    }

    public void setCameraDistance(double cameraDistance) {
        this.cameraDistance = cameraDistance;
    }

    public double getCameraRotX() {
        return cameraRotX;
    }

    public void setCameraRotX(double cameraRotX) {
        this.cameraRotX = cameraRotX;
    }

    public double getCameraRotY() {
        return cameraRotY;
    }

    public void setCameraRotY(double cameraRotY) {
        this.cameraRotY = cameraRotY;
    }

    public List<Double> getSliceParams() {
        return sliceParams;
    }

    public void setSliceParams(List<Double> sliceParams) {
        this.sliceParams = sliceParams;
    }

    public List<String> getTags() {
        return tags;
    }

    public void setTags(List<String> tags) {
        this.tags = tags;
    }
}
