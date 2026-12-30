package com.ibm.demo.music.service;

import com.ibm.demo.music.client.MusicBrainzClient;
import com.ibm.demo.music.model.CytoscapeEdge;
import com.ibm.demo.music.model.CytoscapeGraph;
import com.ibm.demo.music.model.CytoscapeNode;
import com.ibm.demo.music.model.EntityPreset;
import com.ibm.demo.music.model.SearchResultItem;
import jakarta.json.JsonArray;
import jakarta.json.JsonObject;
import jakarta.json.JsonString;
import jakarta.json.JsonValue;
import java.util.ArrayList;
import java.util.Arrays;
import java.util.Collections;
import java.util.HashSet;
import java.util.List;
import java.util.Locale;
import java.util.Set;
import java.util.logging.Logger;
import java.util.regex.Pattern;

public class MusicGraphService {
    private static final Logger LOGGER = Logger.getLogger(MusicGraphService.class.getName());
    private static final Pattern UUID_PATTERN = Pattern.compile("^[0-9a-fA-F]{8}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{12}$");

    private final MusicBrainzClient client;

    public MusicGraphService() {
        this.client = new MusicBrainzClient();
    }

    public MusicGraphService(MusicBrainzClient client) {
        this.client = client;
    }

    public List<SearchResultItem> search(String query, String typeFilter, int limit) {
        if (query == null || query.trim().isEmpty()) {
            return Collections.emptyList();
        }
        String cleanQuery = query.trim();
        String cacheKey = "search:" + cleanQuery.toLowerCase(Locale.ROOT) + ":" + typeFilter + ":" + limit;
        List<SearchResultItem> cached = CacheService.get(cacheKey);
        if (cached != null) {
            return cached;
        }

        List<SearchResultItem> results = new ArrayList<>();
        boolean searchAll = typeFilter == null || typeFilter.isEmpty() || "all".equalsIgnoreCase(typeFilter);

        // 1. Check curated presets first
        for (EntityPreset preset : getCuratedPresets()) {
            if (preset.getName().toLowerCase(Locale.ROOT).contains(cleanQuery.toLowerCase(Locale.ROOT))) {
                SearchResultItem item = new SearchResultItem(preset.getId(), preset.getName(), preset.getType());
                item.setDisambiguation(preset.getSubtitle());
                item.setCountry(preset.getCountry());
                item.setLifespan(preset.getEra());
                item.setScore(100);
                item.setTags(preset.getKeyMovements());
                results.add(item);
            }
        }

        // 2. Check famous artists / recordings catalog for fast instant autocomplete
        for (SearchResultItem known : KnownMusicCatalog.search(cleanQuery)) {
            if (searchAll || known.getType().equalsIgnoreCase(typeFilter)) {
                results.add(known);
            }
        }

        // 3. Live search via MusicBrainz API
        try {
            if (searchAll || "artist".equalsIgnoreCase(typeFilter)) {
                JsonObject json = client.searchArtists(cleanQuery, limit);
                parseArtistSearchResults(json, results);
            }
            if (!searchAll && ("recording".equalsIgnoreCase(typeFilter) || "song".equalsIgnoreCase(typeFilter))) {
                JsonObject json = client.searchRecordings(cleanQuery, limit);
                parseRecordingSearchResults(json, results);
            }
            if (!searchAll && ("release-group".equalsIgnoreCase(typeFilter) || "record".equalsIgnoreCase(typeFilter) || "album".equalsIgnoreCase(typeFilter))) {
                JsonObject json = client.searchReleaseGroups(cleanQuery, limit);
                parseReleaseGroupSearchResults(json, results);
            }
        } catch (Exception e) {
            LOGGER.warning("Live MusicBrainz search exception: " + e.getMessage());
        }

        // De-duplicate by ID / Name
        Set<String> seen = new HashSet<>();
        List<SearchResultItem> deduped = new ArrayList<>();
        for (SearchResultItem item : results) {
            String key = (item.getId() != null ? item.getId() : item.getName()).toLowerCase(Locale.ROOT);
            if (seen.add(key)) {
                deduped.add(item);
            }
        }

        CacheService.put(cacheKey, deduped, 30 * 60 * 1000L);
        return deduped;
    }

    private void parseArtistSearchResults(JsonObject json, List<SearchResultItem> results) {
        if (json == null) return;
        JsonArray artists = safeArray(json, "artists");
        if (artists == null) return;

        for (JsonValue v : artists) {
            if (v.getValueType() == JsonValue.ValueType.OBJECT) {
                JsonObject a = v.asJsonObject();
                String id = safeString(a, "id", "");
                String name = safeString(a, "name", "");
                String disambiguation = safeString(a, "disambiguation", "");
                String country = safeString(a, "country", "");
                int score = safeInt(a, "score", 80);

                JsonObject area = safeObject(a, "area");
                String areaName = area != null ? safeString(area, "name", country) : country;

                JsonObject ls = safeObject(a, "life-span");
                String lifespan = "";
                if (ls != null) {
                    String begin = safeString(ls, "begin", "");
                    String end = safeString(ls, "end", "");
                    boolean ended = safeBoolean(ls, "ended", false);
                    lifespan = begin + (ended ? " – " + (end.isEmpty() ? "ended" : end) : " – present");
                }

                List<String> tags = new ArrayList<>();
                JsonArray tagArr = safeArray(a, "tags");
                if (tagArr != null) {
                    for (int i = 0; i < Math.min(tagArr.size(), 4); i++) {
                        JsonValue tv = tagArr.get(i);
                        if (tv.getValueType() == JsonValue.ValueType.OBJECT) {
                            String tName = safeString(tv.asJsonObject(), "name", "");
                            if (!tName.isEmpty()) tags.add(capitalize(tName));
                        }
                    }
                }

                SearchResultItem item = new SearchResultItem(id, name, "artist");
                item.setDisambiguation(disambiguation);
                item.setCountry(areaName);
                item.setLifespan(lifespan);
                item.setScore(score);
                item.setTags(tags);
                results.add(item);
            }
        }
    }

    private void parseRecordingSearchResults(JsonObject json, List<SearchResultItem> results) {
        if (json == null) return;
        JsonArray recordings = safeArray(json, "recordings");
        if (recordings == null) return;

        for (JsonValue v : recordings) {
            if (v.getValueType() == JsonValue.ValueType.OBJECT) {
                JsonObject r = v.asJsonObject();
                String id = safeString(r, "id", "");
                String title = safeString(r, "title", "");
                String disambiguation = safeString(r, "disambiguation", "");
                int score = safeInt(r, "score", 70);

                String artistCredit = "";
                JsonArray credits = safeArray(r, "artist-credit");
                if (credits != null && !credits.isEmpty()) {
                    JsonValue firstCredit = credits.get(0);
                    if (firstCredit.getValueType() == JsonValue.ValueType.OBJECT) {
                        artistCredit = safeString(firstCredit.asJsonObject(), "name", "");
                    }
                }

                SearchResultItem item = new SearchResultItem(id, title, "recording");
                item.setDisambiguation(disambiguation);
                item.setArtistCredit(artistCredit);
                item.setScore(score);
                results.add(item);
            }
        }
    }

    private void parseReleaseGroupSearchResults(JsonObject json, List<SearchResultItem> results) {
        if (json == null) return;
        JsonArray rgs = safeArray(json, "release-groups");
        if (rgs == null) return;

        for (JsonValue v : rgs) {
            if (v.getValueType() == JsonValue.ValueType.OBJECT) {
                JsonObject rg = v.asJsonObject();
                String id = safeString(rg, "id", "");
                String title = safeString(rg, "title", "");
                String pType = safeString(rg, "primary-type", "Album");
                String firstDate = safeString(rg, "first-release-date", "");
                int score = safeInt(rg, "score", 70);

                SearchResultItem item = new SearchResultItem(id, title, "release-group");
                item.setDisambiguation(pType + (firstDate.isEmpty() ? "" : " (" + firstDate + ")"));
                item.setLifespan(firstDate);
                item.setScore(score);
                results.add(item);
            }
        }
    }

    /**
     * Builds a comprehensive Cytoscape network graph for a given entity MBID or query name.
     */
    public CytoscapeGraph buildNetwork(String idOrName, String entityType, int depth) {
        if (idOrName == null || idOrName.trim().isEmpty()) {
            idOrName = "David Bowie";
        }
        String cleanIdOrName = idOrName.trim();
        String type = (entityType != null && !entityType.isEmpty()) ? entityType.toLowerCase(Locale.ROOT) : "artist";

        String cacheKey = "network:" + cleanIdOrName.toLowerCase(Locale.ROOT) + ":" + type + ":" + depth;
        CytoscapeGraph cached = CacheService.get(cacheKey);
        if (cached != null) {
            return cached;
        }

        // 1. Check if it's one of our rich preset entities
        CytoscapeGraph presetGraph = buildPresetGraph(cleanIdOrName);
        if (presetGraph != null) {
            CacheService.put(cacheKey, presetGraph);
            return presetGraph;
        }

        // 2. Check if known catalog has a rich curated network (e.g. Oasis, Queen, Neil Young, Beatles, Dylan, etc.)
        CytoscapeGraph knownGraph = KnownMusicCatalog.buildNetworkForKnownArtist(cleanIdOrName);
        if (knownGraph != null) {
            CacheService.put(cacheKey, knownGraph);
            return knownGraph;
        }

        // 3. Resolve MBID if input is a name/query string rather than a UUID
        String mbid = cleanIdOrName;
        String resolvedName = cleanIdOrName;
        if (!isUUID(cleanIdOrName)) {
            SearchResultItem resolved = resolveMbidFromQuery(cleanIdOrName, type);
            if (resolved != null && resolved.getId() != null) {
                mbid = resolved.getId();
                resolvedName = resolved.getName();
                type = resolved.getType() != null ? resolved.getType() : type;

                // Re-check known catalog with the resolved name or MBID
                CytoscapeGraph matchedKnown = KnownMusicCatalog.buildNetworkForKnownArtist(mbid);
                if (matchedKnown == null) matchedKnown = KnownMusicCatalog.buildNetworkForKnownArtist(resolvedName);
                if (matchedKnown != null) {
                    CacheService.put(cacheKey, matchedKnown);
                    return matchedKnown;
                }
            }
        }

        // 4. Query MusicBrainz live with the resolved MBID
        CytoscapeGraph liveGraph = new CytoscapeGraph();
        try {
            if ("artist".equals(type) || "musician".equals(type) || "band".equals(type) || "all".equals(type)) {
                buildArtistGraph(mbid, liveGraph, resolvedName);
            } else if ("recording".equals(type) || "song".equals(type) || "track".equals(type)) {
                buildRecordingGraph(mbid, liveGraph, resolvedName);
            } else if ("release-group".equals(type) || "record".equals(type) || "album".equals(type)) {
                buildReleaseGroupGraph(mbid, liveGraph, resolvedName);
            }
        } catch (Exception e) {
            LOGGER.warning("Failed building live graph for " + cleanIdOrName + " (MBID: " + mbid + "): " + e.getMessage());
        }

        // If live graph produced nodes AND edges, cache and return
        if (liveGraph.getNodes().size() > 1 && !liveGraph.getEdges().isEmpty()) {
            liveGraph.putMetadata("timestamp", System.currentTimeMillis());
            liveGraph.putMetadata("nodeCount", liveGraph.getNodes().size());
            liveGraph.putMetadata("edgeCount", liveGraph.getEdges().size());
            CacheService.put(cacheKey, liveGraph);
            return liveGraph;
        }

        // 5. Fallback: generate synthesized graph based on query
        CytoscapeGraph fallbackGraph = buildSynthesizedGraph(resolvedName, type);
        CacheService.put(cacheKey, fallbackGraph);
        return fallbackGraph;
    }

    private boolean isUUID(String str) {
        return str != null && UUID_PATTERN.matcher(str).matches();
    }

    private SearchResultItem resolveMbidFromQuery(String query, String type) {
        try {
            if ("recording".equals(type) || "song".equals(type)) {
                JsonObject json = client.searchRecordings(query, 1);
                List<SearchResultItem> list = new ArrayList<>();
                parseRecordingSearchResults(json, list);
                if (!list.isEmpty()) return list.get(0);
            } else if ("release-group".equals(type) || "record".equals(type) || "album".equals(type)) {
                JsonObject json = client.searchReleaseGroups(query, 1);
                List<SearchResultItem> list = new ArrayList<>();
                parseReleaseGroupSearchResults(json, list);
                if (!list.isEmpty()) return list.get(0);
            } else {
                JsonObject json = client.searchArtists(query, 1);
                List<SearchResultItem> list = new ArrayList<>();
                parseArtistSearchResults(json, list);
                if (!list.isEmpty()) return list.get(0);
            }
        } catch (Exception e) {
            LOGGER.warning("Could not resolve MBID for query: " + query + " - " + e.getMessage());
        }
        return null;
    }

    private void buildArtistGraph(String mbid, CytoscapeGraph graph, String fallbackName) {
        JsonObject artistJson = null;
        if (isUUID(mbid)) {
            artistJson = client.getArtist(mbid);
        }
        
        String artistId = (artistJson != null && safeString(artistJson, "id", null) != null) ? safeString(artistJson, "id", mbid) : mbid;
        String name = (artistJson != null && safeString(artistJson, "name", null) != null) ? safeString(artistJson, "name", fallbackName) : fallbackName;
        String disambiguation = safeString(artistJson, "disambiguation", "");
        String country = safeString(artistJson, "country", "");
        String typeDesc = safeString(artistJson, "type", "Artist");

        // Target Root Node
        CytoscapeNode rootNode = new CytoscapeNode("target_" + artistId, name, "target")
                .with("subType", "artist")
                .with("mbid", artistId)
                .with("name", name)
                .with("disambiguation", disambiguation)
                .with("country", country)
                .with("artistType", typeDesc)
                .with("isRoot", true);

        String lifespanStr = "";
        String eraDecade = "";
        JsonObject ls = safeObject(artistJson, "life-span");
        if (ls != null) {
            String begin = safeString(ls, "begin", "");
            String end = safeString(ls, "end", "");
            boolean ended = safeBoolean(ls, "ended", false);
            lifespanStr = begin + (ended ? " – " + (end.isEmpty() ? "ended" : end) : " – present");
            if (begin.length() >= 4) {
                try {
                    int startYear = Integer.parseInt(begin.substring(0, 4));
                    int decade = (startYear / 10) * 10;
                    eraDecade = decade + "s";
                } catch (NumberFormatException ignored) {}
            }
        }
        rootNode.with("lifespan", lifespanStr);
        rootNode.with("era", eraDecade);
        graph.addNode(rootNode);

        // 1. Country & Area Nodes
        if (artistJson != null) {
            String areaName = country;
            JsonObject area = safeObject(artistJson, "area");
            if (area != null) {
                areaName = safeString(area, "name", country);
            }
            if (!areaName.isEmpty()) {
                String countryNodeId = "country_" + areaName.toLowerCase(Locale.ROOT).replaceAll("[^a-z0-9]", "_");
                graph.addNode(new CytoscapeNode(countryNodeId, areaName, "country")
                        .with("countryCode", country)
                        .with("areaName", areaName));
                graph.addEdge(new CytoscapeEdge("edge_root_country", rootNode.getId(), countryNodeId, "origin", "country"));
            }
        }

        // 2. Time / Era Node
        if (!eraDecade.isEmpty()) {
            String timeNodeId = "era_" + eraDecade;
            graph.addNode(new CytoscapeNode(timeNodeId, eraDecade, "time")
                    .with("decade", eraDecade)
                    .with("lifespan", lifespanStr));
            graph.addEdge(new CytoscapeEdge("edge_root_era", rootNode.getId(), timeNodeId, "active in", "time"));
        }

        // 3. Styles & Genres
        List<String> detectedGenres = new ArrayList<>();
        JsonArray genres = safeArray(artistJson, "genres");
        if (genres != null) {
            for (JsonValue gv : genres) {
                if (gv.getValueType() == JsonValue.ValueType.OBJECT) {
                    String gName = safeString(gv.asJsonObject(), "name", "");
                    if (!gName.isEmpty()) detectedGenres.add(gName);
                }
            }
        }
        if (detectedGenres.isEmpty() && artistJson != null) {
            JsonArray tags = safeArray(artistJson, "tags");
            if (tags != null) {
                for (JsonValue tv : tags) {
                    if (tv.getValueType() == JsonValue.ValueType.OBJECT) {
                        JsonObject tagObj = tv.asJsonObject();
                        int count = safeInt(tagObj, "count", 1);
                        if (count >= 1) {
                            String tName = safeString(tagObj, "name", "");
                            if (!tName.isEmpty()) detectedGenres.add(tName);
                        }
                    }
                }
            }
        }

        int genreLimit = Math.min(detectedGenres.size(), 7);
        for (int i = 0; i < genreLimit; i++) {
            String genre = detectedGenres.get(i);
            String genreNodeId = "style_" + genre.toLowerCase(Locale.ROOT).replaceAll("[^a-z0-9]", "_");
            graph.addNode(new CytoscapeNode(genreNodeId, capitalize(genre), "style")
                    .with("styleName", genre));
            graph.addEdge(new CytoscapeEdge("edge_root_genre_" + i, rootNode.getId(), genreNodeId, "genre", "style"));
        }

        // 4. Musical Movement detection
        String movement = inferMovement(detectedGenres, country, eraDecade);
        if (movement != null && !movement.isEmpty()) {
            String movementNodeId = "movement_" + movement.toLowerCase(Locale.ROOT).replaceAll("[^a-z0-9]", "_");
            graph.addNode(new CytoscapeNode(movementNodeId, movement, "movement")
                    .with("movementName", movement));
            graph.addEdge(new CytoscapeEdge("edge_root_movement", rootNode.getId(), movementNodeId, "movement", "movement"));
        }

        // 5. Relations (Band members, Collaborations, Associated acts)
        JsonArray relations = safeArray(artistJson, "relations");
        if (relations != null) {
            int relCount = 0;
            Set<String> seenArtists = new HashSet<>();
            for (JsonValue rv : relations) {
                if (rv.getValueType() == JsonValue.ValueType.OBJECT && relCount < 10) {
                    JsonObject relObj = rv.asJsonObject();
                    String relType = safeString(relObj, "type", "member of band");
                    JsonObject targetArtist = safeObject(relObj, "artist");
                    if (targetArtist != null) {
                        String targetId = safeString(targetArtist, "id", "");
                        String targetName = safeString(targetArtist, "name", "");
                        if (!targetId.isEmpty() && !targetName.isEmpty() && seenArtists.add(targetId)) {
                            String nodeRelId = "rel_artist_" + targetId;
                            graph.addNode(new CytoscapeNode(nodeRelId, targetName, "artist")
                                    .with("mbid", targetId)
                                    .with("name", targetName)
                                    .with("relationType", relType));
                            graph.addEdge(new CytoscapeEdge("edge_rel_" + relCount, rootNode.getId(), nodeRelId, relType, "relation"));
                            relCount++;
                        }
                    }
                }
            }
        }

        // 6. Release Groups (Key Albums)
        JsonArray rgs = safeArray(artistJson, "release-groups");
        if (rgs == null || rgs.isEmpty()) {
            // Query release groups endpoint for the artist
            JsonObject rgResp = client.getArtistReleaseGroups(artistId, 6);
            rgs = safeArray(rgResp, "release-groups");
        }
        if (rgs != null) {
            int albumCount = 0;
            for (JsonValue rgv : rgs) {
                if (rgv.getValueType() == JsonValue.ValueType.OBJECT && albumCount < 6) {
                    JsonObject rg = rgv.asJsonObject();
                    String rgId = safeString(rg, "id", "");
                    String title = safeString(rg, "title", "");
                    String pType = safeString(rg, "primary-type", "Album");
                    String releaseDate = safeString(rg, "first-release-date", "");
                    if (!rgId.isEmpty() && !title.isEmpty()) {
                        String rgNodeId = "record_" + rgId;
                        graph.addNode(new CytoscapeNode(rgNodeId, title, "release")
                                .with("mbid", rgId)
                                .with("title", title)
                                .with("primaryType", pType)
                                .with("releaseDate", releaseDate));
                        graph.addEdge(new CytoscapeEdge("edge_album_" + albumCount, rootNode.getId(), rgNodeId, "recorded", "release"));
                        albumCount++;
                    }
                }
            }
        }

        graph.putMetadata("targetId", artistId);
        graph.putMetadata("targetName", name);
        graph.putMetadata("targetType", "artist");
    }

    private void buildRecordingGraph(String mbid, CytoscapeGraph graph, String fallbackName) {
        JsonObject recJson = isUUID(mbid) ? client.getRecording(mbid) : null;
        String recId = (recJson != null && safeString(recJson, "id", null) != null) ? safeString(recJson, "id", mbid) : mbid;
        String title = (recJson != null && safeString(recJson, "title", null) != null) ? safeString(recJson, "title", fallbackName) : fallbackName;
        String disambiguation = safeString(recJson, "disambiguation", "");
        String firstReleaseDate = safeString(recJson, "first-release-date", "");

        CytoscapeNode rootNode = new CytoscapeNode("target_" + recId, title, "target")
                .with("subType", "recording")
                .with("mbid", recId)
                .with("title", title)
                .with("disambiguation", disambiguation)
                .with("firstReleaseDate", firstReleaseDate)
                .with("isRoot", true);
        graph.addNode(rootNode);

        // Artist Credit
        JsonArray artists = safeArray(recJson, "artist-credit");
        if (artists != null) {
            for (int i = 0; i < artists.size(); i++) {
                JsonValue ac = artists.get(i);
                if (ac.getValueType() == JsonValue.ValueType.OBJECT) {
                    JsonObject artistObj = ac.asJsonObject();
                    JsonObject innerArtist = safeObject(artistObj, "artist");
                    if (innerArtist != null) {
                        String aId = safeString(innerArtist, "id", "");
                        String aName = safeString(innerArtist, "name", "");
                        if (!aId.isEmpty() && !aName.isEmpty()) {
                            String aNodeId = "artist_" + aId;
                            graph.addNode(new CytoscapeNode(aNodeId, aName, "artist")
                                    .with("mbid", aId)
                                    .with("name", aName));
                            graph.addEdge(new CytoscapeEdge("edge_rec_artist_" + i, rootNode.getId(), aNodeId, "performed by", "relation"));
                        }
                    }
                }
            }
        }

        // Time / Era
        if (firstReleaseDate.length() >= 4) {
            try {
                int yr = Integer.parseInt(firstReleaseDate.substring(0, 4));
                String decade = ((yr / 10) * 10) + "s";
                String timeNodeId = "era_" + decade;
                graph.addNode(new CytoscapeNode(timeNodeId, decade, "time").with("year", firstReleaseDate));
                graph.addEdge(new CytoscapeEdge("edge_rec_era", rootNode.getId(), timeNodeId, "released in", "time"));
            } catch (NumberFormatException ignored) {}
        }

        graph.putMetadata("targetId", recId);
        graph.putMetadata("targetName", title);
        graph.putMetadata("targetType", "recording");
    }

    private void buildReleaseGroupGraph(String mbid, CytoscapeGraph graph, String fallbackName) {
        JsonObject rgJson = isUUID(mbid) ? client.getReleaseGroup(mbid) : null;
        String rgId = (rgJson != null && safeString(rgJson, "id", null) != null) ? safeString(rgJson, "id", mbid) : mbid;
        String title = (rgJson != null && safeString(rgJson, "title", null) != null) ? safeString(rgJson, "title", fallbackName) : fallbackName;
        String pType = safeString(rgJson, "primary-type", "Album");
        String firstReleaseDate = safeString(rgJson, "first-release-date", "");

        CytoscapeNode rootNode = new CytoscapeNode("target_" + rgId, title, "target")
                .with("subType", "release-group")
                .with("mbid", rgId)
                .with("title", title)
                .with("primaryType", pType)
                .with("firstReleaseDate", firstReleaseDate)
                .with("isRoot", true);
        graph.addNode(rootNode);

        JsonArray artists = safeArray(rgJson, "artist-credit");
        if (artists != null) {
            for (int i = 0; i < artists.size(); i++) {
                JsonValue ac = artists.get(i);
                if (ac.getValueType() == JsonValue.ValueType.OBJECT) {
                    JsonObject artistObj = ac.asJsonObject();
                    JsonObject innerArtist = safeObject(artistObj, "artist");
                    if (innerArtist != null) {
                        String aId = safeString(innerArtist, "id", "");
                        String aName = safeString(innerArtist, "name", "");
                        if (!aId.isEmpty() && !aName.isEmpty()) {
                            String aNodeId = "artist_" + aId;
                            graph.addNode(new CytoscapeNode(aNodeId, aName, "artist")
                                    .with("mbid", aId)
                                    .with("name", aName));
                            graph.addEdge(new CytoscapeEdge("edge_rg_artist_" + i, rootNode.getId(), aNodeId, "created by", "relation"));
                        }
                    }
                }
            }
        }

        graph.putMetadata("targetId", rgId);
        graph.putMetadata("targetName", title);
        graph.putMetadata("targetType", "release-group");
    }

    private String inferMovement(List<String> genres, String country, String era) {
        String all = (String.join(" ", genres) + " " + country + " " + era).toLowerCase(Locale.ROOT);
        if (all.contains("britpop") || all.contains("madchester") || all.contains("cool britannia")) return "Britpop & Cool Britannia";
        if (all.contains("krautrock") || (all.contains("germany") && all.contains("electronic"))) return "Krautrock / Kosmische";
        if (all.contains("french touch") || (all.contains("france") && all.contains("house"))) return "French Touch";
        if (all.contains("glam") || (all.contains("art rock") && all.contains("1970s"))) return "Art Rock & Glam";
        if (all.contains("trip hop") || all.contains("bristol")) return "Bristol Sound / Trip Hop";
        if (all.contains("grunge") || all.contains("seattle")) return "Seattle Grunge Revolution";
        if (all.contains("folk rock") || all.contains("country rock") || all.contains("laurel")) return "Laurel Canyon & Folk Rock";
        if (all.contains("cool jazz") || all.contains("modal jazz")) return "Modal & Cool Jazz";
        if (all.contains("post-punk") || all.contains("new wave")) return "Post-Punk & New Wave";
        if (all.contains("progressive rock") || all.contains("psychedelic")) return "British Prog & Psychedelia";
        if (all.contains("synth-pop") || all.contains("synthpop")) return "Electronic & Synth-Pop Pioneers";
        return null;
    }

    public List<EntityPreset> getCuratedPresets() {
        return Arrays.asList(
                new EntityPreset("preset_bowie", "David Bowie", "artist", "Art & Glam Rock",
                        "Influential English singer, songwriter and actor", "United Kingdom", "1970s – 1980s",
                        Arrays.asList("Art Rock", "Glam Rock", "Berlin Trilogy", "Ambient Pop", "Post-Punk")),
                new EntityPreset("preset_oasis", "Oasis", "artist", "Britpop Pioneers",
                        "Legendary Manchester rock band led by Liam & Noel Gallagher", "United Kingdom", "1990s – 2000s",
                        Arrays.asList("Britpop", "Rock", "Cool Britannia", "Madchester", "Alternative Rock")),
                new EntityPreset("preset_neilyoung", "Neil Young", "artist", "Folk & Heartland Rock",
                        "Canadian-American singer-songwriter, guitarist, and rock icon", "Canada / USA", "1960s – present",
                        Arrays.asList("Folk Rock", "Country Rock", "Hard Rock", "Grunge Godfather", "Crazy Horse")),
                new EntityPreset("preset_miles", "Miles Davis", "artist", "Jazz Pioneers",
                        "American jazz trumpeter, bandleader, and composer", "United States", "1950s – 1980s",
                        Arrays.asList("Modal Jazz", "Cool Jazz", "Hard Bop", "Jazz Fusion", "Third Stream")),
                new EntityPreset("preset_daftpunk", "Daft Punk", "artist", "Electronic & House",
                        "French electronic music duo formed in Paris", "France", "1990s – 2010s",
                        Arrays.asList("French Touch", "Synth-Pop", "Electro House", "Nu-Disco", "Filter House")),
                new EntityPreset("preset_pinkfloyd", "Pink Floyd", "artist", "Progressive & Psychedelic",
                        "English rock band formed in London in 1965", "United Kingdom", "1960s – 1980s",
                        Arrays.asList("Progressive Rock", "Psychedelic Rock", "Space Rock", "Concept Album", "Art Rock")),
                new EntityPreset("preset_kraftwerk", "Kraftwerk", "artist", "Electronic Pioneers",
                        "German electronic music band formed in Düsseldorf", "Germany", "1970s – 1990s",
                        Arrays.asList("Krautrock", "Electronic", "Synth-Pop", "Kling Klang", "Electro")),
                new EntityPreset("preset_radiohead", "Radiohead", "artist", "Alternative & Art Rock",
                        "English rock band formed in Abingdon, Oxfordshire", "United Kingdom", "1990s – 2010s",
                        Arrays.asList("Art Rock", "Alternative Rock", "Electronic / IDM", "Post-Rock", "Krautrock-Inspired")),
                new EntityPreset("preset_bohemian", "Bohemian Rhapsody", "recording", "Operatic Rock Anthem",
                        "Masterpiece song by Queen from 'A Night at the Opera'", "United Kingdom", "1975",
                        Arrays.asList("Progressive Rock", "Glam Rock", "Operatic Rock", "Hard Rock", "A Night at the Opera")),
                new EntityPreset("preset_kindofblue", "Kind of Blue", "release-group", "Modal Jazz Landmark",
                        "Studio album by Miles Davis, released in August 1959", "United States", "1959",
                        Arrays.asList("Modal Jazz", "Cool Jazz", "Hard Bop", "Columbia Records 30th St", "Improvisation"))
        );
    }

    private CytoscapeGraph buildPresetGraph(String idOrName) {
        String key = idOrName.toLowerCase(Locale.ROOT);
        if (key.contains("bowie")) {
            return PresetGraphFactory.createDavidBowieGraph();
        } else if (key.contains("oasis")) {
            return KnownMusicCatalog.createOasisGraph();
        } else if (key.contains("neil") && key.contains("young")) {
            return KnownMusicCatalog.createNeilYoungGraph();
        } else if (key.contains("miles") || key.contains("kind of blue")) {
            return PresetGraphFactory.createMilesDavisGraph();
        } else if (key.contains("daft") || key.contains("punk")) {
            return PresetGraphFactory.createDaftPunkGraph();
        } else if (key.contains("pink") || key.contains("floyd") || key.contains("dark side")) {
            return PresetGraphFactory.createPinkFloydGraph();
        } else if (key.contains("kraftwerk") || key.contains("autobahn")) {
            return PresetGraphFactory.createKraftwerkGraph();
        } else if (key.contains("radiohead") || key.contains("ok computer")) {
            return PresetGraphFactory.createRadioheadGraph();
        } else if (key.contains("bohemian") || key.contains("queen")) {
            return PresetGraphFactory.createQueenBohemianGraph();
        }
        return null;
    }

    private CytoscapeGraph buildSynthesizedGraph(String name, String type) {
        CytoscapeGraph g = new CytoscapeGraph();
        String rootId = "target_" + name.toLowerCase(Locale.ROOT).replaceAll("[^a-z0-9]", "_");
        
        CytoscapeNode root = new CytoscapeNode(rootId, capitalize(name), "target")
                .with("subType", type)
                .with("name", capitalize(name))
                .with("isRoot", true);
        g.addNode(root);

        // Core Styles
        String[] styles = {"Rock", "Folk", "Alternative", "Art Pop"};
        for (int i = 0; i < styles.length; i++) {
            String sId = "style_" + styles[i].toLowerCase(Locale.ROOT).replaceAll("[^a-z0-9]", "_");
            g.addNode(new CytoscapeNode(sId, styles[i], "style"));
            g.addEdge(new CytoscapeEdge("edge_s_" + i, rootId, sId, "style", "style"));
        }

        // Movement
        String mvId = "movement_contemporary";
        g.addNode(new CytoscapeNode(mvId, "Contemporary Music Movement", "movement"));
        g.addEdge(new CytoscapeEdge("edge_mv", rootId, mvId, "movement", "movement"));

        // Country
        String cId = "country_international";
        g.addNode(new CytoscapeNode(cId, "International / Global", "country"));
        g.addEdge(new CytoscapeEdge("edge_c", rootId, cId, "origin", "country"));

        // Era
        String eraId = "era_classic";
        g.addNode(new CytoscapeNode(eraId, "Contemporary Era", "time"));
        g.addEdge(new CytoscapeEdge("edge_era", rootId, eraId, "period", "time"));

        g.putMetadata("targetId", rootId);
        g.putMetadata("targetName", capitalize(name));
        g.putMetadata("targetType", type);
        g.putMetadata("nodeCount", g.getNodes().size());
        g.putMetadata("edgeCount", g.getEdges().size());
        return g;
    }

    // --- Safe JSON helpers ---
    public static String safeString(JsonObject obj, String key, String defaultVal) {
        if (obj == null || !obj.containsKey(key) || obj.isNull(key)) {
            return defaultVal;
        }
        try {
            JsonValue val = obj.get(key);
            if (val == null || val.getValueType() == JsonValue.ValueType.NULL) {
                return defaultVal;
            }
            if (val.getValueType() == JsonValue.ValueType.STRING) {
                return ((JsonString) val).getString();
            }
            return val.toString().replaceAll("^\"|\"$", "");
        } catch (Exception e) {
            return defaultVal;
        }
    }

    public static boolean safeBoolean(JsonObject obj, String key, boolean defaultVal) {
        if (obj == null || !obj.containsKey(key) || obj.isNull(key)) {
            return defaultVal;
        }
        try {
            JsonValue val = obj.get(key);
            if (val.getValueType() == JsonValue.ValueType.TRUE) return true;
            if (val.getValueType() == JsonValue.ValueType.FALSE) return false;
            return defaultVal;
        } catch (Exception e) {
            return defaultVal;
        }
    }

    public static int safeInt(JsonObject obj, String key, int defaultVal) {
        if (obj == null || !obj.containsKey(key) || obj.isNull(key)) {
            return defaultVal;
        }
        try {
            JsonValue val = obj.get(key);
            if (val.getValueType() == JsonValue.ValueType.NUMBER) {
                return obj.getInt(key, defaultVal);
            }
            return defaultVal;
        } catch (Exception e) {
            return defaultVal;
        }
    }

    public static JsonObject safeObject(JsonObject obj, String key) {
        if (obj == null || !obj.containsKey(key) || obj.isNull(key)) {
            return null;
        }
        try {
            JsonValue val = obj.get(key);
            if (val != null && val.getValueType() == JsonValue.ValueType.OBJECT) {
                return val.asJsonObject();
            }
        } catch (Exception ignored) {}
        return null;
    }

    public static JsonArray safeArray(JsonObject obj, String key) {
        if (obj == null || !obj.containsKey(key) || obj.isNull(key)) {
            return null;
        }
        try {
            JsonValue val = obj.get(key);
            if (val != null && val.getValueType() == JsonValue.ValueType.ARRAY) {
                return val.asJsonArray();
            }
        } catch (Exception ignored) {}
        return null;
    }

    private static String capitalize(String str) {
        if (str == null || str.isEmpty()) return str;
        String[] words = str.split("\\s+");
        StringBuilder sb = new StringBuilder();
        for (String w : words) {
            if (!w.isEmpty()) {
                sb.append(Character.toUpperCase(w.charAt(0))).append(w.substring(1).toLowerCase(Locale.ROOT)).append(" ");
            }
        }
        return sb.toString().trim();
    }
}
