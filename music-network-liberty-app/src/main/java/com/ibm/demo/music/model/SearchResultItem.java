package com.ibm.demo.music.model;

import java.util.ArrayList;
import java.util.List;

public class SearchResultItem {
    private String id;
    private String name;
    private String type; // artist, recording, release-group
    private String disambiguation;
    private String country;
    private String lifespan;
    private int score;
    private String artistCredit;
    private List<String> tags = new ArrayList<>();

    public SearchResultItem() {
    }

    public SearchResultItem(String id, String name, String type) {
        this.id = id;
        this.name = name;
        this.type = type;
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

    public String getDisambiguation() {
        return disambiguation;
    }

    public void setDisambiguation(String disambiguation) {
        this.disambiguation = disambiguation;
    }

    public String getCountry() {
        return country;
    }

    public void setCountry(String country) {
        this.country = country;
    }

    public String getLifespan() {
        return lifespan;
    }

    public void setLifespan(String lifespan) {
        this.lifespan = lifespan;
    }

    public int getScore() {
        return score;
    }

    public void setScore(int score) {
        this.score = score;
    }

    public String getArtistCredit() {
        return artistCredit;
    }

    public void setArtistCredit(String artistCredit) {
        this.artistCredit = artistCredit;
    }

    public List<String> getTags() {
        return tags;
    }

    public void setTags(List<String> tags) {
        this.tags = tags;
    }
}
