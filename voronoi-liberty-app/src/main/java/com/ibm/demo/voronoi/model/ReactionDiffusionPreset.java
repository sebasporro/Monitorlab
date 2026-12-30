package com.ibm.demo.voronoi.model;

import java.io.Serializable;
import java.util.List;

public class ReactionDiffusionPreset implements Serializable {
    private static final long serialVersionUID = 1L;

    private String id;
    private String name;
    private String category;
    private String description;
    private double feedRate;    // F
    private double killRate;    // k
    private double du;          // Diffusion U
    private double dv;          // Diffusion V
    private String palette;     // Default color palette
    private String renderMode;  // "color", "emboss", "contours", "monochrome"
    private List<String> tags;

    public ReactionDiffusionPreset() {
    }

    public ReactionDiffusionPreset(String id, String name, String category, String description,
                                  double feedRate, double killRate, double du, double dv,
                                  String palette, String renderMode, List<String> tags) {
        this.id = id;
        this.name = name;
        this.category = category;
        this.description = description;
        this.feedRate = feedRate;
        this.killRate = killRate;
        this.du = du;
        this.dv = dv;
        this.palette = palette;
        this.renderMode = renderMode;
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

    public double getFeedRate() {
        return feedRate;
    }

    public void setFeedRate(double feedRate) {
        this.feedRate = feedRate;
    }

    public double getKillRate() {
        return killRate;
    }

    public void setKillRate(double killRate) {
        this.killRate = killRate;
    }

    public double getDu() {
        return du;
    }

    public void setDu(double du) {
        this.du = du;
    }

    public double getDv() {
        return dv;
    }

    public void setDv(double dv) {
        this.dv = dv;
    }

    public String getPalette() {
        return palette;
    }

    public void setPalette(String palette) {
        this.palette = palette;
    }

    public String getRenderMode() {
        return renderMode;
    }

    public void setRenderMode(String renderMode) {
        this.renderMode = renderMode;
    }

    public List<String> getTags() {
        return tags;
    }

    public void setTags(List<String> tags) {
        this.tags = tags;
    }
}
