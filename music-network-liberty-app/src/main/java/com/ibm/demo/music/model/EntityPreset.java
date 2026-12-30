package com.ibm.demo.music.model;

import java.util.ArrayList;
import java.util.List;

public class EntityPreset {
    private String id;
    private String name;
    private String type; // artist, recording, release-group
    private String category; // e.g. "Pioneering Rock", "Jazz Legends", "Electronic & Synth", "Post-Punk & Art"
    private String subtitle;
    private String country;
    private String era;
    private List<String> keyMovements = new ArrayList<>();

    public EntityPreset() {
    }

    public EntityPreset(String id, String name, String type, String category, String subtitle, String country, String era, List<String> keyMovements) {
        this.id = id;
        this.name = name;
        this.type = type;
        this.category = category;
        this.subtitle = subtitle;
        this.country = country;
        this.era = era;
        this.keyMovements = keyMovements;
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

    public String getType() {
        return type;
    }

    public void setType(String type) {
        this.type = type;
    }

    public String getCategory() {
        return category;
    }

    public void setCategory(String category) {
        this.category = category;
    }

    public String getSubtitle() {
        return subtitle;
    }

    public void setSubtitle(String subtitle) {
        this.subtitle = subtitle;
    }

    public String getCountry() {
        return country;
    }

    public void setCountry(String country) {
        this.country = country;
    }

    public String getEra() {
        return era;
    }

    public void setEra(String era) {
        this.era = era;
    }

    public List<String> getKeyMovements() {
        return keyMovements;
    }

    public void setKeyMovements(List<String> keyMovements) {
        this.keyMovements = keyMovements;
    }
}
