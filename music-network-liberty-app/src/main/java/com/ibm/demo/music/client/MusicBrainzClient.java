package com.ibm.demo.music.client;

import jakarta.json.Json;
import jakarta.json.JsonObject;
import jakarta.json.JsonReader;
import java.io.StringReader;
import java.net.URI;
import java.net.URLEncoder;
import java.net.http.HttpClient;
import java.net.http.HttpRequest;
import java.net.http.HttpResponse;
import java.nio.charset.StandardCharsets;
import java.time.Duration;
import java.util.logging.Level;
import java.util.logging.Logger;

/**
 * MusicBrainz API Client adhering to MusicBrainz Rate Limiting and User-Agent policies.
 */
public class MusicBrainzClient {
    private static final Logger LOGGER = Logger.getLogger(MusicBrainzClient.class.getName());
    private static final String BASE_URL = "https://musicbrainz.org/ws/2/";
    private static final String USER_AGENT = "MusicNetworkExplorer/1.0.0 (https://github.com/ibm/demo; music-network-demo@ibm.com)";

    private final HttpClient httpClient;

    public MusicBrainzClient() {
        this.httpClient = HttpClient.newBuilder()
                .version(HttpClient.Version.HTTP_2)
                .connectTimeout(Duration.ofSeconds(10))
                .followRedirects(HttpClient.Redirect.NORMAL)
                .build();
    }

    public JsonObject searchArtists(String query, int limit) {
        String encoded = URLEncoder.encode(query, StandardCharsets.UTF_8);
        String endpoint = "artist?query=" + encoded + "&limit=" + Math.min(limit, 25) + "&fmt=json";
        return executeGet(endpoint);
    }

    public JsonObject searchRecordings(String query, int limit) {
        String encoded = URLEncoder.encode(query, StandardCharsets.UTF_8);
        String endpoint = "recording?query=" + encoded + "&limit=" + Math.min(limit, 25) + "&fmt=json";
        return executeGet(endpoint);
    }

    public JsonObject searchReleaseGroups(String query, int limit) {
        String encoded = URLEncoder.encode(query, StandardCharsets.UTF_8);
        String endpoint = "release-group?query=" + encoded + "&limit=" + Math.min(limit, 25) + "&fmt=json";
        return executeGet(endpoint);
    }

    public JsonObject getArtist(String mbid) {
        String endpoint = "artist/" + mbid + "?inc=artist-rels+release-group-rels+tags+genres+ratings+url-rels+area-rels&fmt=json";
        return executeGet(endpoint);
    }

    public JsonObject getArtistReleaseGroups(String artistMbid, int limit) {
        String endpoint = "release-group?artist=" + artistMbid + "&limit=" + Math.min(limit, 10) + "&fmt=json";
        return executeGet(endpoint);
    }

    public JsonObject getRecording(String mbid) {
        String endpoint = "recording/" + mbid + "?inc=artist-credits+releases+tags+genres+artist-rels+work-rels+url-rels&fmt=json";
        return executeGet(endpoint);
    }

    public JsonObject getReleaseGroup(String mbid) {
        String endpoint = "release-group/" + mbid + "?inc=artist-credits+releases+tags+genres+release-group-rels+artist-rels+url-rels&fmt=json";
        return executeGet(endpoint);
    }

    public JsonObject executeGet(String endpoint) {
        try {
            RateLimiter.acquire();
            String fullUrl = BASE_URL + endpoint;
            LOGGER.info("Fetching MusicBrainz: " + fullUrl);

            HttpRequest request = HttpRequest.newBuilder()
                    .uri(URI.create(fullUrl))
                    .header("User-Agent", USER_AGENT)
                    .header("Accept", "application/json")
                    .timeout(Duration.ofSeconds(15))
                    .GET()
                    .build();

            HttpResponse<String> response = httpClient.send(request, HttpResponse.BodyHandlers.ofString());

            if (response.statusCode() == 503) {
                LOGGER.warning("MusicBrainz returned 503 (busy/throttled) for " + fullUrl + ". Retrying once with backoff...");
                try {
                    Thread.sleep(1500);
                } catch (InterruptedException ie) {
                    Thread.currentThread().interrupt();
                }
                RateLimiter.acquire();
                response = httpClient.send(request, HttpResponse.BodyHandlers.ofString());
            }

            if (response.statusCode() == 200) {
                try (JsonReader reader = Json.createReader(new StringReader(response.body()))) {
                    return reader.readObject();
                }
            } else {
                LOGGER.warning("MusicBrainz returned status " + response.statusCode() + " for " + fullUrl + " : " + response.body());
                return null;
            }
        } catch (Exception e) {
            LOGGER.log(Level.WARNING, "Failed to call MusicBrainz API endpoint: " + endpoint, e);
            return null;
        }
    }
}
