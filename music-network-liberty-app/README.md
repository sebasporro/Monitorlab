# MusicBrainz Network Explorer on Open Liberty

A Java web application running on **Open Liberty** and **Jakarta EE 10** that visualizes musical knowledge graphs powered by **MusicBrainz** and **Cytoscape.js** with a completely minimalistic UI.

---

## 🌟 Features

- **Input Any Entry**: Search by **Musician** (e.g. David Bowie, Miles Davis), **Song** (e.g. "Bohemian Rhapsody", "Heroes"), or **Record / Album** (e.g. "Kind of Blue", "The Dark Side of the Moon").
- **Multi-Dimensional Network Mapping**:
  - 🎨 **Style & Genre**: Art Rock, Modal Jazz, Krautrock, French Touch, Psychedelic Rock, Synth-Pop.
  - ⚡ **Musical Movements & Scenes**: Berlin Trilogy, British Glam, Kling Klang Studio, London Underground, Post-Britpop.
  - 🌍 **Geography & Country**: United Kingdom, United States, Germany, France, etc.
  - ⏳ **Time & Era**: Decades (1950s, 1970s, 1990s, 2010s) and timeline release anchors.
  - 🤝 **Collaborations & Lineups**: Band members, producers, co-composers, associated acts.
  - 💿 **Key Records & Works**: Connected albums and milestone releases.
- **Minimalist Aesthetic & Cytoscape.js**:
  - High-performance physics layouts: **Force (fCoSE / CoSE)**, **Concentric rings**, **Circular orbits**, and **Hierarchy trees**.
  - Dimension toggles to dynamically show/hide Style, Movement, Country, Time, Relations, and Works.
  - Node inspection drawer with metadata and an **"Expand Network From Here"** button to dynamically fetch and merge sub-graphs.
  - Export to PNG image and Cytoscape JSON.
  - Dark / Light minimalist theme toggle.
- **Resilient Open Liberty Backend**:
  - Jakarta RESTful Web Services 3.1, JSON-B 3.0, JSON-P 2.1, Servlet 6.0, MicroProfile Health 4.0.
  - Compliant MusicBrainz API client with rate-limiting (1 req/sec), custom User-Agent, and TTL in-memory caching.
  - Pre-cached zero-latency curated presets for instant exploration and offline demoing.

---

## 🚀 How to Run

### Using the startup script:
```bash
cd music-network-liberty-app
./scripts/run.sh
```

### Or using Maven:
```bash
cd music-network-liberty-app
mvn liberty:run
```

Open **[http://localhost:9080/](http://localhost:9080/)** in your browser.

---

## 📡 REST API Endpoints

| Endpoint | Description |
|---|---|
| `GET /api/music/search?q={query}&type={all|artist|recording|release-group}` | Live autocomplete & search across MusicBrainz |
| `GET /api/music/network?id={mbid|name}&type={artist|recording|release-group}` | Generates Cytoscape-formatted network graph |
| `GET /api/music/presets` | Curated presets across styles and movements |
| `GET /api/music/info` | Open Liberty JVM telemetry, memory & cache stats |
| `GET /health` | MicroProfile Health Check |
