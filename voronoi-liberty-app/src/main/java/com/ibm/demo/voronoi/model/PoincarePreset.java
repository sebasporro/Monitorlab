package com.ibm.demo.voronoi.model;

import java.io.Serializable;
import java.util.List;

public class PoincarePreset implements Serializable {
    private static final long serialVersionUID = 1L;

    private String id;
    private String name;
    private String description;
    private int p;              // Number of sides of regular polygon
    private int q;              // Polygons meeting at each vertex
    private int maxDepth;       // Recursion depth
    private String colorPalette;// Palette name
    private String renderMode;  // "filled", "wireframe", "escher", "dual"
    private double borderThickness;
    private String borderColor;
    private List<String> tags;

    public PoincarePreset() {
    }

    public PoincarePreset(String id, String name, String description, int p, int q,
                          int maxDepth, String colorPalette, String renderMode,
                          double borderThickness, String borderColor, List<String> tags) {
        this.id = id;
        this.name = name;
        this.description = description;
        this.p = p;
        this.q = q;
        this.maxDepth = maxDepth;
        this.colorPalette = colorPalette;
        this.renderMode = renderMode;
        this.borderThickness = borderThickness;
        this.borderColor = borderColor;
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

    public String getDescription() {
        return description;
    }

    public void setDescription(String description) {
        this.description = description;
    }

    public int getP() {
        return p;
    }

    public void setP(int p) {
        this.p = p;
    }

    public int getQ() {
        return q;
    }

    public void setQ(int q) {
        this.q = q;
    }

    public int getMaxDepth() {
        return maxDepth;
    }

    public void setMaxDepth(int maxDepth) {
        this.maxDepth = maxDepth;
    }

    public String getColorPalette() {
        return colorPalette;
    }

    public void setColorPalette(String colorPalette) {
        this.colorPalette = colorPalette;
    }

    public String getRenderMode() {
        return renderMode;
    }

    public void setRenderMode(String renderMode) {
        this.renderMode = renderMode;
    }

    public double getBorderThickness() {
        return borderThickness;
    }

    public void setBorderThickness(double borderThickness) {
        this.borderThickness = borderThickness;
    }

    public String getBorderColor() {
        return borderColor;
    }

    public void setBorderColor(String borderColor) {
        this.borderColor = borderColor;
    }

    public List<String> getTags() {
        return tags;
    }

    public void setTags(List<String> tags) {
        this.tags = tags;
    }
}
