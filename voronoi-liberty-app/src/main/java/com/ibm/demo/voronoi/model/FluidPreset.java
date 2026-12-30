package com.ibm.demo.voronoi.model;

import java.io.Serializable;
import java.util.List;

public class FluidPreset implements Serializable {
    private static final long serialVersionUID = 1L;

    private String id;
    private String name;
    private String category;
    private String description;
    private int gridResolution;
    private double viscosity;
    private double vorticity;
    private double dyeDissipation;
    private double velocityDissipation;
    private double pressureIterations;
    private String renderMode;
    private String palette;
    private String obstacleType;
    private List<String> tags;

    public FluidPreset() {
    }

    public FluidPreset(String id, String name, String category, String description,
                       int gridResolution, double viscosity, double vorticity,
                       double dyeDissipation, double velocityDissipation,
                       double pressureIterations, String renderMode, String palette,
                       String obstacleType, List<String> tags) {
        this.id = id;
        this.name = name;
        this.category = category;
        this.description = description;
        this.gridResolution = gridResolution;
        this.viscosity = viscosity;
        this.vorticity = vorticity;
        this.dyeDissipation = dyeDissipation;
        this.velocityDissipation = velocityDissipation;
        this.pressureIterations = pressureIterations;
        this.renderMode = renderMode;
        this.palette = palette;
        this.obstacleType = obstacleType;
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

    public int getGridResolution() {
        return gridResolution;
    }

    public void setGridResolution(int gridResolution) {
        this.gridResolution = gridResolution;
    }

    public double getViscosity() {
        return viscosity;
    }

    public void setViscosity(double viscosity) {
        this.viscosity = viscosity;
    }

    public double getVorticity() {
        return vorticity;
    }

    public void setVorticity(double vorticity) {
        this.vorticity = vorticity;
    }

    public double getDyeDissipation() {
        return dyeDissipation;
    }

    public void setDyeDissipation(double dyeDissipation) {
        this.dyeDissipation = dyeDissipation;
    }

    public double getVelocityDissipation() {
        return velocityDissipation;
    }

    public void setVelocityDissipation(double velocityDissipation) {
        this.velocityDissipation = velocityDissipation;
    }

    public double getPressureIterations() {
        return pressureIterations;
    }

    public void setPressureIterations(double pressureIterations) {
        this.pressureIterations = pressureIterations;
    }

    public String getRenderMode() {
        return renderMode;
    }

    public void setRenderMode(String renderMode) {
        this.renderMode = renderMode;
    }

    public String getPalette() {
        return palette;
    }

    public void setPalette(String palette) {
        this.palette = palette;
    }

    public String getObstacleType() {
        return obstacleType;
    }

    public void setObstacleType(String obstacleType) {
        this.obstacleType = obstacleType;
    }

    public List<String> getTags() {
        return tags;
    }

    public void setTags(List<String> tags) {
        this.tags = tags;
    }
}
