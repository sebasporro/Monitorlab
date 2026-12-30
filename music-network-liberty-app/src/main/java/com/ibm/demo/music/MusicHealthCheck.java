package com.ibm.demo.music;

import org.eclipse.microprofile.health.HealthCheck;
import org.eclipse.microprofile.health.HealthCheckResponse;
import org.eclipse.microprofile.health.Liveness;
import org.eclipse.microprofile.health.Readiness;
import jakarta.enterprise.context.ApplicationScoped;

@Liveness
@Readiness
@ApplicationScoped
public class MusicHealthCheck implements HealthCheck {

    @Override
    public HealthCheckResponse call() {
        return HealthCheckResponse.named("music-network-service")
                .up()
                .withData("memoryFreeMb", Runtime.getRuntime().freeMemory() / (1024 * 1024))
                .withData("engine", "Open Liberty")
                .build();
    }
}
