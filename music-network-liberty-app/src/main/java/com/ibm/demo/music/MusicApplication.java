package com.ibm.demo.music;

import jakarta.ws.rs.ApplicationPath;
import jakarta.ws.rs.core.Application;
import java.util.Collections;
import java.util.HashSet;
import java.util.Set;

/**
 * Jakarta EE JAX-RS Application configuration.
 * Maps REST API endpoints under /api/*
 */
@ApplicationPath("/api")
public class MusicApplication extends Application {

    @Override
    public Set<Class<?>> getClasses() {
        Set<Class<?>> classes = new HashSet<>();
        classes.add(MusicResource.class);
        return Collections.unmodifiableSet(classes);
    }
}
