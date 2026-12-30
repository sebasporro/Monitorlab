package com.ibm.demo.liberty;

import io.quarkus.test.junit.QuarkusTest;
import io.restassured.http.ContentType;
import org.junit.jupiter.api.Test;

import java.util.Map;

import static io.restassured.RestAssured.given;
import static org.hamcrest.Matchers.equalTo;
import static org.hamcrest.Matchers.hasItem;
import static org.hamcrest.Matchers.hasSize;
import static org.hamcrest.Matchers.notNullValue;
import static org.hamcrest.Matchers.not;

/**
 * Multi-server API. Added servers point at closed ports (nothing listens there), so they must show up
 * as unreachable/critical rather than being invented as healthy.
 */
@QuarkusTest
class ServersResourceTest {

    private static String add(String name, String url) {
        return given().contentType(ContentType.JSON)
                .body(Map.of("name", name, "baseUrl", url, "user", "u", "password", "p"))
                .when().post("/api/servers")
                .then().statusCode(201)
                .body("id", notNullValue())
                .body("name", equalTo(name))
                .extract().path("id");
    }

    @Test
    void listAlwaysStartsWithTheStartupServer() {
        given().when().get("/api/servers").then().statusCode(200)
                .body("[0].id", equalTo("default"))
                .body("[0].status", notNullValue());
    }

    @Test
    void addedServerIsListedAndReportedCriticalWhenUnreachable() throws Exception {
        String id = add("closed-port", "http://127.0.0.1:3");
        try {
            Thread.sleep(1500); // first reading is taken in the background
            given().when().get("/api/servers").then().statusCode(200)
                    .body("id", hasItem(id))
                    .body("find { it.id == '" + id + "' }.status", equalTo("CRIT"))
                    .body("find { it.id == '" + id + "' }.reachable", equalTo(false));
            given().when().get("/api/server?server=" + id).then().statusCode(200)
                    .body("connectedServer", equalTo("http://127.0.0.1:3"))
                    .body("name", equalTo("closed-port"));
        } finally {
            given().when().delete("/api/servers/" + id).then().statusCode(204);
        }
    }

    @Test
    void removedServerDisappearsAndIsNotFoundAfterwards() {
        String id = add("temp", "http://127.0.0.1:4");
        given().when().delete("/api/servers/" + id).then().statusCode(204);
        given().when().get("/api/servers").then().body("id", not(hasItem(id)));
        given().when().delete("/api/servers/" + id).then().statusCode(404);
        given().when().get("/api/server?server=" + id).then().statusCode(404);
        given().when().get("/api/history?server=" + id).then().statusCode(404);
    }

    @Test
    void invalidUrlsAreRejected() {
        for (String bad : new String[] {"", "   ", "not a url", "ftp://host:21", "file:///etc/passwd", "http://"}) {
            given().contentType(ContentType.JSON)
                    .body(Map.of("name", "x", "baseUrl", bad))
                    .when().post("/api/servers")
                    .then().statusCode(400)
                    .body("error", notNullValue());
        }
    }

    @Test
    void nameDefaultsToTheHostWhenBlank() {
        String id = given().contentType(ContentType.JSON)
                .body(Map.of("name", " ", "baseUrl", "https://example.invalid:9443/path", "password", "p"))
                .when().post("/api/servers")
                .then().statusCode(201)
                .body("name", equalTo("example.invalid:9443"))
                .extract().path("id");
        given().when().delete("/api/servers/" + id).then().statusCode(204);
    }

    @Test
    void testEndpointForANewServerReportsFailureAndDoesNotRegisterIt() {
        int before = given().when().get("/api/servers").then().extract().path("size()");
        given().contentType(ContentType.JSON)
                .body(Map.of("baseUrl", "http://127.0.0.1:5", "user", "u", "password", "p"))
                .when().post("/api/servers/test")
                .then().statusCode(200)
                .body("ok", equalTo(false));
        given().when().get("/api/servers").then().body("size()", equalTo(before));
    }

    @Test
    void perServerConfigDoesNotLeakTheStartupServersPassword() {
        String id = add("isolated", "http://127.0.0.1:6");
        try {
            given().when().get("/api/config?server=" + id).then().statusCode(200)
                    .body("active.baseUrl", equalTo("http://127.0.0.1:6"))
                    .body("active.hasPassword", equalTo(true))
                    .body("active.password", org.hamcrest.Matchers.nullValue());
        } finally {
            given().when().delete("/api/servers/" + id).then().statusCode(204);
        }
    }

    @Test
    void addingAServerWithoutAPasswordIsRejectedAndDoesNotFallBackToTheStartupPassword() {
        int before = given().when().get("/api/servers").then().extract().path("size()");
        for (Map<String, Object> body : java.util.List.<Map<String, Object>>of(
                Map.of("name", "nopass", "baseUrl", "http://127.0.0.1:7", "user", "u"),
                Map.of("name", "blank", "baseUrl", "http://127.0.0.1:7", "user", "u", "password", "  "))) {
            given().contentType(ContentType.JSON).body(body)
                    .when().post("/api/servers")
                    .then().statusCode(400)
                    .body("error", equalTo("password is required"));
        }
        given().when().get("/api/servers").then().body("size()", equalTo(before));
    }

    @Test
    void switchingOneServersConnectionLeavesTheOthersAlone() {
        String id = add("switch-me", "http://127.0.0.1:8");
        try {
            given().contentType(ContentType.JSON)
                    .body(Map.of("baseUrl", "http://127.0.0.1:9", "user", "u"))
                    .when().post("/api/config?server=" + id)
                    .then().statusCode(200).body("baseUrl", equalTo("http://127.0.0.1:9"));

            given().when().get("/api/server?server=" + id).then().body("connectedServer", equalTo("http://127.0.0.1:9"));
            given().when().get("/api/servers").then()
                    .body("find { it.id == 'default' }.baseUrl", not(equalTo("http://127.0.0.1:9")));
        } finally {
            given().when().delete("/api/servers/" + id).then().statusCode(204);
        }
    }

    @Test
    void serverCountIsCapped() {
        java.util.List<String> ids = new java.util.ArrayList<>();
        try {
            int existing = given().when().get("/api/servers").then().extract().path("size()");
            for (int i = existing; i < MonitorService.MAX_SERVERS; i++) {
                ids.add(add("cap-" + i, "http://127.0.0.1:" + (20 + i)));
            }
            given().contentType(ContentType.JSON)
                    .body(Map.of("name", "one-too-many", "baseUrl", "http://127.0.0.1:99", "password", "p"))
                    .when().post("/api/servers")
                    .then().statusCode(409);
            given().when().get("/api/servers").then().body("$", hasSize(MonitorService.MAX_SERVERS));
        } finally {
            ids.forEach(i -> given().when().delete("/api/servers/" + i));
        }
    }
}
