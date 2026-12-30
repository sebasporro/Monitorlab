package com.ibm.demo.liberty;

import io.quarkus.test.junit.QuarkusTest;
import io.restassured.http.ContentType;
import org.junit.jupiter.api.Test;

import java.util.Map;

import static io.restassured.RestAssured.given;
import static org.hamcrest.Matchers.equalTo;
import static org.hamcrest.Matchers.greaterThan;
import static org.hamcrest.Matchers.hasItem;
import static org.hamcrest.Matchers.notNullValue;

/**
 * Full Quarkus app against a closed port (see %test.* in application.properties): there is no
 * Liberty to read, so the API must say so honestly instead of inventing data.
 */
@QuarkusTest
class MonitorResourceTest {

    @Test
    void healthIsOk() {
        given().when().get("/api/health").then().statusCode(200)
                .body("status", equalTo("ok"));
    }

    @Test
    void unreachableLibertyIsReportedWithAReasonAndNoSignals() {
        given().when().get("/api/server").then().statusCode(200)
                .body("current.reachable", equalTo(false))
                .body("current.error", notNullValue())
                .body("current.signals.size()", equalTo(0));
    }

    @Test
    void unreachableSamplesAreNotAddedToHistory() {
        given().when().get("/api/history").then().statusCode(200)
                .body("size()", equalTo(0));
    }

    @Test
    void categoriesAreListedInDisplayOrder() {
        given().when().get("/api/categories").then().statusCode(200)
                .body("[0].id", equalTo("AVAILABILITY"))
                .body("label", hasItem("Memory"));
    }

    @Test
    void applicationsEndpointSaysWhyWhenLibertyIsUnreachable() {
        given().when().get("/api/applications").then().statusCode(200)
                .body("available", equalTo(false))
                .body("reason", notNullValue())
                .body("apps.size()", equalTo(0));
    }

    @Test
    void apiIsReadOnlyForMonitoringEndpoints() {
        given().when().post("/api/server").then().statusCode(405);
        given().when().delete("/api/history").then().statusCode(405);
    }

    @Test
    void configEndpointReturnsActiveAndPresets() {
        given().when().get("/api/config").then().statusCode(200)
                .body("active.baseUrl", notNullValue())
                .body("presets.size()", greaterThan(1));
    }

    @Test
    void configUpdateChangesConnectedTarget() {
        given()
                .contentType(ContentType.JSON)
                .body(Map.of("baseUrl", "http://127.0.0.1:2", "user", "admin", "password", "test"))
                .when().post("/api/config")
                .then().statusCode(200)
                .body("ok", equalTo(true))
                .body("baseUrl", equalTo("http://127.0.0.1:2"));

        given().when().get("/api/server").then().statusCode(200)
                .body("connectedServer", equalTo("http://127.0.0.1:2"));
    }

    @Test
    void logAndServerXmlEndpointsSayWhyWhenNoLogIsConfigured() {
        given().when().get("/api/logs").then().statusCode(200)
                .body("available", equalTo(false))
                .body("reason", notNullValue());
        given().when().get("/api/server-xml").then().statusCode(200)
                .body("available", equalTo(false))
                .body("reason", notNullValue());
    }

    @Test
    void configTestEndpointReportsFailureOnClosedPort() {
        given()
                .contentType(ContentType.JSON)
                .body(Map.of("baseUrl", "http://127.0.0.1:9999", "user", "monitor", "password", "test"))
                .when().post("/api/config/test")
                .then().statusCode(200)
                .body("ok", equalTo(false));
    }
}
