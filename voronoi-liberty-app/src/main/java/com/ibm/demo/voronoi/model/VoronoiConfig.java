package com.ibm.demo.voronoi.model;

import java.util.List;

public class VoronoiConfig {
    private int pointCount;
    private String metric;        // euclidean, manhattan, chebyshev, minkowski, canberra
    private String renderMode;    // polygon, worley, shaded, contours
    private String colorPalette;  // carbon, neon, sunset, aurora, monochrome, forest, magma
    private double borderThickness;
    private String borderColor;
    private boolean showPoints;
    private double pointSize;
    private boolean showDelaunay;
    private boolean showCentroids;
    private boolean animate;
    private double animationSpeed;
    private String motionType;    // bounce, orbit, brownian, flow
    private double minkowskiP;
    private double isoDensity;
    private double width;
    private double height;
    private List<Point> points;

    public VoronoiConfig() {
        this.pointCount = 40;
        this.metric = "euclidean";
        this.renderMode = "polygon";
        this.colorPalette = "carbon";
        this.borderThickness = 2.0;
        this.borderColor = "#000000";
        this.showPoints = true;
        this.pointSize = 4.0;
        this.showDelaunay = false;
        this.showCentroids = false;
        this.animate = true;
        this.animationSpeed = 1.0;
        this.motionType = "bounce";
        this.minkowskiP = 3.0;
        this.isoDensity = 10.0;
        this.width = 1200;
        this.height = 800;
    }

    public int getPointCount() {
        return pointCount;
    }

    public void setPointCount(int pointCount) {
        this.pointCount = pointCount;
    }

    public String getMetric() {
        return metric;
    }

    public void setMetric(String metric) {
        this.metric = metric;
    }

    public String getRenderMode() {
        return renderMode;
    }

    public void setRenderMode(String renderMode) {
        this.renderMode = renderMode;
    }

    public String getColorPalette() {
        return colorPalette;
    }

    public void setColorPalette(String colorPalette) {
        this.colorPalette = colorPalette;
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

    public boolean isShowPoints() {
        return showPoints;
    }

    public void setShowPoints(boolean showPoints) {
        this.showPoints = showPoints;
    }

    public double getPointSize() {
        return pointSize;
    }

    public void setPointSize(double pointSize) {
        this.pointSize = pointSize;
    }

    public boolean isShowDelaunay() {
        return showDelaunay;
    }

    public void setShowDelaunay(boolean showDelaunay) {
        this.showDelaunay = showDelaunay;
    }

    public boolean isShowCentroids() {
        return showCentroids;
    }

    public void setShowCentroids(boolean showCentroids) {
        this.showCentroids = showCentroids;
    }

    public boolean isAnimate() {
        return animate;
    }

    public void setAnimate(boolean animate) {
        this.animate = animate;
    }

    public double getAnimationSpeed() {
        return animationSpeed;
    }

    public void setAnimationSpeed(double animationSpeed) {
        this.animationSpeed = animationSpeed;
    }

    public String getMotionType() {
        return motionType;
    }

    public void setMotionType(String motionType) {
        this.motionType = motionType;
    }

    public double getMinkowskiP() {
        return minkowskiP;
    }

    public void setMinkowskiP(double minkowskiP) {
        this.minkowskiP = minkowskiP;
    }

    public double getIsoDensity() {
        return isoDensity;
    }

    public void setIsoDensity(double isoDensity) {
        this.isoDensity = isoDensity;
    }

    public double getWidth() {
        return width;
    }

    public void setWidth(double width) {
        this.width = width;
    }

    public double getHeight() {
        return height;
    }

    public void setHeight(double height) {
        this.height = height;
    }

    public List<Point> getPoints() {
        return points;
    }

    public void setPoints(List<Point> points) {
        this.points = points;
    }
}
