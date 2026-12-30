package com.ibm.demo.music.service;

import com.ibm.demo.music.model.CytoscapeEdge;
import com.ibm.demo.music.model.CytoscapeGraph;
import com.ibm.demo.music.model.CytoscapeNode;
import com.ibm.demo.music.model.SearchResultItem;
import java.util.ArrayList;
import java.util.Arrays;
import java.util.List;
import java.util.Locale;

public class KnownMusicCatalog {

    public static List<SearchResultItem> search(String query) {
        List<SearchResultItem> list = new ArrayList<>();
        String q = query.toLowerCase(Locale.ROOT).trim();

        if (q.contains("oasis") || "oasis".startsWith(q)) {
            SearchResultItem item = new SearchResultItem("39ab1aed-75e0-4140-bd47-540276886b60", "Oasis", "artist");
            item.setDisambiguation("Legendary Manchester Britpop & Rock band led by Liam & Noel Gallagher");
            item.setCountry("United Kingdom");
            item.setLifespan("1991 – 2009");
            item.setScore(100);
            item.setTags(Arrays.asList("Britpop", "Rock", "Alternative Rock", "Madchester", "Cool Britannia"));
            list.add(item);
        }
        if (q.contains("queen") || "queen".startsWith(q)) {
            SearchResultItem item = new SearchResultItem("0383dadf-2a4e-4d10-a46a-e9e041da8eb3", "Queen", "artist");
            item.setDisambiguation("Legendary British stadium rock band fronted by Freddie Mercury");
            item.setCountry("United Kingdom");
            item.setLifespan("1970 – present");
            item.setScore(100);
            item.setTags(Arrays.asList("Hard Rock", "Glam Rock", "Operatic Rock", "Progressive Rock"));
            list.add(item);
        }
        if ("neil young".contains(q) || q.contains("neil") || q.contains("young")) {
            SearchResultItem item = new SearchResultItem("7513a8b2-b33f-45e7-99c6-5f576f929d82", "Neil Young", "artist");
            item.setDisambiguation("Canadian-American singer-songwriter, rock icon, Godfather of Grunge");
            item.setCountry("Canada / USA");
            item.setLifespan("1945 – present");
            item.setScore(100);
            item.setTags(Arrays.asList("Folk Rock", "Country Rock", "Hard Rock", "Crazy Horse", "CSNY"));
            list.add(item);
        }
        if ("bob dylan".contains(q) || q.contains("dylan")) {
            SearchResultItem item = new SearchResultItem("1aede56a-13fb-46e3-8027-662f849642e5", "Bob Dylan", "artist");
            item.setDisambiguation("American singer-songwriter, Nobel laureate in Literature");
            item.setCountry("United States");
            item.setLifespan("1941 – present");
            item.setScore(98);
            item.setTags(Arrays.asList("Folk", "Folk Rock", "Greenwich Village", "Protest Song"));
            list.add(item);
        }
        if ("the beatles".contains(q) || q.contains("beatles")) {
            SearchResultItem item = new SearchResultItem("b10bbbfc-cf9e-42e0-be17-e2c3e1d2600d", "The Beatles", "artist");
            item.setDisambiguation("Legendary Liverpool rock & pop group that transformed popular music");
            item.setCountry("United Kingdom");
            item.setLifespan("1960 – 1970");
            item.setScore(100);
            item.setTags(Arrays.asList("Rock", "Psychedelic Pop", "British Invasion", "Abbey Road"));
            list.add(item);
        }
        if ("nirvana".contains(q) || q.contains("kurt cobain") || q.contains("cobain")) {
            SearchResultItem item = new SearchResultItem("5b11f4ce-a62d-471e-81fc-a69a8278c7da", "Nirvana", "artist");
            item.setDisambiguation("Pioneering American grunge band formed in Aberdeen, Washington");
            item.setCountry("United States");
            item.setLifespan("1987 – 1994");
            item.setScore(98);
            item.setTags(Arrays.asList("Grunge", "Alternative Rock", "Punk Rock", "Seattle Sound"));
            list.add(item);
        }
        if ("led zeppelin".contains(q) || q.contains("zeppelin")) {
            SearchResultItem item = new SearchResultItem("678d88b2-87b0-403b-b63d-5da7465aecc3", "Led Zeppelin", "artist");
            item.setDisambiguation("English heavy metal & blues rock pioneers");
            item.setCountry("United Kingdom");
            item.setLifespan("1968 – 1980");
            item.setScore(98);
            item.setTags(Arrays.asList("Hard Rock", "Heavy Metal", "Blues Rock", "Folk Rock"));
            list.add(item);
        }
        if ("the rolling stones".contains(q) || q.contains("rolling stones") || q.contains("mick jagger")) {
            SearchResultItem item = new SearchResultItem("b071f9f8-14b0-4217-8e97-eb41da73f598", "The Rolling Stones", "artist");
            item.setDisambiguation("Iconic English rock & blues band formed in London in 1962");
            item.setCountry("United Kingdom");
            item.setLifespan("1962 – present");
            item.setScore(98);
            item.setTags(Arrays.asList("Rock & Roll", "Blues Rock", "British Invasion", "London"));
            list.add(item);
        }
        if ("coldplay".contains(q)) {
            SearchResultItem item = new SearchResultItem("cc197bad-dc9c-440d-a5b5-d52ba2e14234", "Coldplay", "artist");
            item.setDisambiguation("British alternative rock & pop band formed in London");
            item.setCountry("United Kingdom");
            item.setLifespan("1997 – present");
            item.setScore(95);
            item.setTags(Arrays.asList("Post-Britpop", "Alternative Rock", "Pop Rock"));
            list.add(item);
        }
        if ("blur".contains(q) || q.contains("damon albarn")) {
            SearchResultItem item = new SearchResultItem("ba85387f-355a-4b0c-af20-73dddd64a00f", "Blur", "artist");
            item.setDisambiguation("Pioneering English Britpop & alternative rock band");
            item.setCountry("United Kingdom");
            item.setLifespan("1988 – present");
            item.setScore(95);
            item.setTags(Arrays.asList("Britpop", "Indie Rock", "Art Pop", "Cool Britannia"));
            list.add(item);
        }
        return list;
    }

    public static CytoscapeGraph buildNetworkForKnownArtist(String query) {
        String q = query.toLowerCase(Locale.ROOT).trim();
        if (q.contains("oasis") || "39ab1aed-75e0-4140-bd47-540276886b60".equalsIgnoreCase(q)) {
            return createOasisGraph();
        } else if (q.contains("queen") || "0383dadf-2a4e-4d10-a46a-e9e041da8eb3".equalsIgnoreCase(q)) {
            return createQueenGraph();
        } else if (q.contains("neil") && q.contains("young")) {
            return createNeilYoungGraph();
        } else if (q.contains("dylan")) {
            return createBobDylanGraph();
        } else if (q.contains("beatles")) {
            return createBeatlesGraph();
        } else if (q.contains("nirvana") || q.contains("cobain")) {
            return createNirvanaGraph();
        }
        return null;
    }

    public static CytoscapeGraph createOasisGraph() {
        CytoscapeGraph g = new CytoscapeGraph();
        String rootId = "artist_oasis";

        g.addNode(new CytoscapeNode(rootId, "Oasis", "target")
                .with("subType", "artist")
                .with("mbid", "39ab1aed-75e0-4140-bd47-540276886b60")
                .with("lifespan", "1991 – 2009 (Reunion 2025)")
                .with("country", "United Kingdom")
                .with("isRoot", true)
                .with("description", "Legendary Manchester rock band formed in 1991 whose anthemic songwriting, swagger, and fierce sibling dynamic between Liam and Noel Gallagher defined the 1990s Britpop and Cool Britannia phenomenon."));

        // Styles
        addDimension(g, rootId, "style_britpop_oasis", "Britpop", "style", "spearheaded", "Catchy guitar hooks, working-class swagger, and proud British 1960s pop heritage.");
        addDimension(g, rootId, "style_alt_rock_oasis", "Alternative Rock", "style", "fused", "Loud overdriven amplifiers, wall-of-sound guitar distortion, and driving tempo.");
        addDimension(g, rootId, "style_neo_psych_oasis", "Neo-Psychedelia", "style", "channelled", "Beatles-inspired melodies, swirling echoes, and melodic Lennon-esque harmonies.");
        addDimension(g, rootId, "style_madchester", "Madchester & Indie Rock", "style", "rooted in", "Manchester late-80s indie music scene fused with danceable rhythm.");

        // Movements
        addDimension(g, rootId, "movement_cool_brit", "Cool Britannia & Britpop Era", "movement", "figureheads", "Mid-1990s cultural euphoria celebrating British youth culture, music, and art.");
        addDimension(g, rootId, "movement_knebworth", "Knebworth 1996 Phenomenon", "movement", "historic peak", "Record-breaking concerts playing to 250,000 fans over two historic nights.");
        addDimension(g, rootId, "movement_battle_britpop", "Battle of Britpop (vs Blur)", "movement", "rivalry", "August 1995 chart war between 'Roll With It' and 'Country House'.");

        // Geography
        addDimension(g, rootId, "country_manchester", "United Kingdom (Manchester)", "country", "birthplace", "Burnage, Manchester roots and The Boardwalk rehearsal studios.");
        addDimension(g, rootId, "country_rockfield_oasis", "United Kingdom (Rockfield Studios, Wales)", "country", "recorded in", "Monmouthshire studio where '(What's the Story) Morning Glory?' was recorded.");

        // Time
        addDimension(g, rootId, "time_1990s_oasis", "1990s (Britpop Zenith)", "time", "peak era", "Definitely Maybe (1994) and (What's the Story) Morning Glory? (1995).");
        addDimension(g, rootId, "time_2000s_oasis", "2000s (Stadium Rock Era)", "time", "era", "Standing on the Shoulder of Giants and Dig Out Your Soul.");

        // Lineup & Key Collaborators
        addDimension(g, rootId, "artist_liam_gallagher", "Liam Gallagher", "artist", "lead vocalist / frontman", "Charismatic frontman renowned for his distinctive rasp, swagger, and attitude.");
        addDimension(g, rootId, "artist_noel_gallagher", "Noel Gallagher", "artist", "lead guitarist / primary songwriter", "Chief songwriter and musical mastermind behind Oasis's greatest anthems.");
        addDimension(g, rootId, "artist_bonehead", "Paul 'Bonehead' Arthurs", "artist", "rhythm guitar", "Founding member providing the heavy barre-chord rhythm sound.");
        addDimension(g, rootId, "artist_guigsy", "Paul 'Guigsy' McGuigan", "artist", "bassist", "Founding bassist from the original line-up.");
        addDimension(g, rootId, "artist_alan_white", "Alan White", "artist", "drummer", "Longest-serving drummer during the peak Knebworth and world tours.");
        addDimension(g, rootId, "artist_owen_morris", "Owen Morris", "artist", "producer", "Producer who created the raw, brickwalled 'wall of sound' mix on the early albums.");

        // Milestone Records
        addDimension(g, rootId, "record_definitely_maybe", "Definitely Maybe (1994)", "release", "debut masterpiece", "Fastest-selling debut album in UK history featuring 'Live Forever' and 'Supersonic'.");
        addDimension(g, rootId, "record_morning_glory", "(What's the Story) Morning Glory? (1995)", "release", "diamond album", "Global smash featuring 'Wonderwall', 'Don't Look Back in Anger', and 'Champagne Supernova'.");
        addDimension(g, rootId, "record_be_here_now", "Be Here Now (1997)", "release", "blockbuster release", "Colossal multi-layered release capturing peak Britpop mania.");

        // Cross-network connections
        g.addEdge(new CytoscapeEdge("edge_oas_liam_sing", "artist_liam_gallagher", "record_morning_glory", "sang lead", "release"));
        g.addEdge(new CytoscapeEdge("edge_oas_noel_wrote", "artist_noel_gallagher", "record_definitely_maybe", "composed", "release"));
        g.addEdge(new CytoscapeEdge("edge_oas_mg_coolbrit", "record_morning_glory", "movement_cool_brit", "soundtrack of", "movement"));
        g.addEdge(new CytoscapeEdge("edge_oas_kneb_live", "movement_knebworth", "time_1990s_oasis", "occurred in", "time"));
        g.addEdge(new CytoscapeEdge("edge_oas_prod_dm", "artist_owen_morris", "record_definitely_maybe", "mixed & produced", "release"));

        finalize(g, rootId, "Oasis", "artist");
        return g;
    }

    public static CytoscapeGraph createQueenGraph() {
        CytoscapeGraph g = new CytoscapeGraph();
        String rootId = "artist_queen";

        g.addNode(new CytoscapeNode(rootId, "Queen", "target")
                .with("subType", "artist")
                .with("mbid", "0383dadf-2a4e-4d10-a46a-e9e041da8eb3")
                .with("lifespan", "1970 – present")
                .with("country", "United Kingdom")
                .with("isRoot", true)
                .with("description", "British rock band formed in London in 1970. Renowned for their operatic vocal arrangements, theatricality, complex song suites, and stadium anthems."));

        addDimension(g, rootId, "style_hard_rock_q", "Hard Rock & Heavy Metal", "style", "pioneered", "Brian May's homebuilt 'Red Special' guitar riffs and driving drums.");
        addDimension(g, rootId, "style_glam_rock_q", "Glam Rock & Theatricality", "style", "fused", "Elaborate costumes, dynamic stage presence, and camp irony.");
        addDimension(g, rootId, "style_operatic_rock_q", "Operatic Rock & Progressive Pop", "style", "invented", "Multi-tracked vocal harmonies and multi-part suite compositions.");
        addDimension(g, rootId, "movement_live_aid", "Live Aid 1985 Zenith", "movement", "historic performance", "Acclaimed by critics as the greatest live rock performance in history at Wembley Stadium.");
        addDimension(g, rootId, "movement_stadium_anthem", "Stadium Rock Movement", "movement", "defined", "Universal audience participatory anthems 'We Will Rock You' and 'We Are the Champions'.");
        addDimension(g, rootId, "country_london_q", "United Kingdom (London)", "country", "origin", "Formed at Imperial College London.");
        addDimension(g, rootId, "time_1970s_q", "1970s (Classic Era)", "time", "golden era", "A Night at the Opera, News of the World, and Jazz.");
        addDimension(g, rootId, "time_1980s_q", "1980s (Stadium Era)", "time", "era", "The Game, Live Aid, and A Kind of Magic.");
        addDimension(g, rootId, "artist_freddie_m", "Freddie Mercury", "artist", "lead vocalist / pianist", "Legendary four-octave vocalist and flamboyant theatrical frontman.");
        addDimension(g, rootId, "artist_brian_may", "Brian May", "artist", "lead guitarist / astrophysicist", "Virtuoso guitarist and composer of 'We Will Rock You'.");
        addDimension(g, rootId, "artist_roger_taylor", "Roger Taylor", "artist", "drummer / high harmonies", "Powerhouse drummer providing falsetto vocal harmonies.");
        addDimension(g, rootId, "artist_john_deacon", "John Deacon", "artist", "bassist / electronics", "Composer of bass-driven hits 'Another One Bites the Dust'.");
        addDimension(g, rootId, "record_opera_q", "A Night at the Opera (1975)", "release", "masterpiece album", "Containing the epochal 'Bohemian Rhapsody'.");
        addDimension(g, rootId, "record_news_q", "News of the World (1977)", "release", "classic album", "Featuring dual global anthems 'We Will Rock You' / 'We Are the Champions'.");

        finalize(g, rootId, "Queen", "artist");
        return g;
    }

    public static CytoscapeGraph createNeilYoungGraph() {
        CytoscapeGraph g = new CytoscapeGraph();
        String rootId = "artist_neil_young";

        g.addNode(new CytoscapeNode(rootId, "Neil Young", "target")
                .with("subType", "artist")
                .with("mbid", "7513a8b2-b33f-45e7-99c6-5f576f929d82")
                .with("lifespan", "1945-11-12 – present")
                .with("country", "Canada / USA")
                .with("isRoot", true)
                .with("description", "Canadian-American singer-songwriter, guitarist, and activist revered as the 'Godfather of Grunge', moving seamlessly between acoustic folk-country intimacy and distorted electrical fury."));

        addDimension(g, rootId, "style_folk_rock_ny", "Folk Rock", "style", "pioneered", "Acoustic guitar intimacy, poignant harmonica, and distinctive vulnerable falsetto.");
        addDimension(g, rootId, "style_country_rock_ny", "Country Rock", "style", "shaped", "Pedal steel guitar, rustic storytelling, and acoustic Nashville arrangements.");
        addDimension(g, rootId, "style_hard_rock_ny", "Proto-Grunge & Hard Rock", "style", "innovated", "Roaring, overdriven Gibson Les Paul 'Old Black' feedback and ragged riffs.");
        addDimension(g, rootId, "style_heartland_rock_ny", "Heartland / Roots Rock", "style", "grounded in", "Working-class themes, agrarian solidarity, and organic raw musicianship.");

        addDimension(g, rootId, "movement_laurel_canyon", "Laurel Canyon Folk Scene", "movement", "central figure", "Late 1960s Los Angeles singer-songwriter nexus with Joni Mitchell and CSNY.");
        addDimension(g, rootId, "movement_grunge_godfather", "Godfather of Grunge Movement", "movement", "godfather of", "Direct sonic catalyst for 1990s Seattle grunge (Pearl Jam, Nirvana, Sonic Youth).");
        addDimension(g, rootId, "country_canada_to", "Canada (Toronto & Winnipeg)", "country", "birthplace", "Early formative years in Ontario and Winnipeg folk coffeehouses.");
        addDimension(g, rootId, "country_us_california", "United States (California / Redwood)", "country", "adopted home", "Broken Arrow Ranch in Redwood City, setting for legendary analog recordings.");

        addDimension(g, rootId, "time_1970s_ny", "1970s (Ditch Trilogy & Harvest)", "time", "peak era", "Harvest (1972), Tonight's the Night, and Rust Never Sleeps (1979).");
        addDimension(g, rootId, "time_1990s_ny", "1990s (Grunge Renaissance)", "time", "renaissance", "Ragged Glory and Mirror Ball with Pearl Jam.");

        addDimension(g, rootId, "artist_crazy_horse", "Crazy Horse", "artist", "backing band", "Legendary ragged backing band (Billy Talbot, Ralph Molina, Frank 'Poncho' Sampedro).");
        addDimension(g, rootId, "artist_csny", "Crosby, Stills, Nash & Young", "artist", "supergroup", "Iconic folk-rock supergroup behind 'Déjà Vu' and the protest anthem 'Ohio'.");
        addDimension(g, rootId, "artist_joni_mitchell", "Joni Mitchell", "artist", "contemporary / friend", "Fellow Canadian songwriter and close Laurel Canyon collaborator.");
        addDimension(g, rootId, "artist_pearl_jam", "Pearl Jam", "artist", "collaborators", "Recorded the 1995 album 'Mirror Ball' as Young's backing band.");

        addDimension(g, rootId, "record_harvest", "Harvest (1972)", "release", "masterpiece album", "Best-selling album featuring 'Heart of Gold' and 'Old Man'.");
        addDimension(g, rootId, "record_after_gold_rush", "After the Gold Rush (1970)", "release", "classic album", "Introspective country-folk benchmark addressing environmental decay.");
        addDimension(g, rootId, "record_rust_never_sleeps", "Rust Never Sleeps (1979)", "release", "acoustic/electric split", "Landmark half-acoustic, half-electric live-in-the-studio testament.");

        g.addEdge(new CytoscapeEdge("edge_ny_ch_rust", "artist_crazy_horse", "record_rust_never_sleeps", "powered", "release"));
        g.addEdge(new CytoscapeEdge("edge_ny_pj_grunge", "artist_pearl_jam", "movement_grunge_godfather", "co-spearheaded", "movement"));

        finalize(g, rootId, "Neil Young", "artist");
        return g;
    }

    public static CytoscapeGraph createBobDylanGraph() {
        CytoscapeGraph g = new CytoscapeGraph();
        String rootId = "artist_bob_dylan";

        g.addNode(new CytoscapeNode(rootId, "Bob Dylan", "target")
                .with("subType", "artist")
                .with("mbid", "1aede56a-13fb-46e3-8027-662f849642e5")
                .with("lifespan", "1941-05-24 – present")
                .with("country", "United States")
                .with("isRoot", true)
                .with("description", "American singer-songwriter and Nobel Prize laureate who revolutionized popular songwriting by marrying poetic literature to folk, blues, and rock."));

        addDimension(g, rootId, "style_folk_bd", "Folk & Acoustic Ballads", "style", "reinvented", "Fingerpicked acoustic guitar, harmonica rack, and surreal social lyricism.");
        addDimension(g, rootId, "style_folk_rock_bd", "Folk Rock & Electric Blues", "style", "ignited", "Newport 1965 electric revolution with The Band backing.");
        addDimension(g, rootId, "movement_greenwich_village", "Greenwich Village Folk Revival", "movement", "spearheaded", "Early 1960s coffeehouse revolution on MacDougal Street, NYC.");
        addDimension(g, rootId, "country_us_minnesota", "United States (Duluth & Hibbing, MN)", "country", "origin", "Iron Range roots and Minneapolis coffeehouse beginnings.");
        addDimension(g, rootId, "time_1960s_bd", "1960s (Protest & Electric Trilogy)", "time", "era", "The Freewheelin', Highway 61 Revisited, and Blonde on Blonde.");
        addDimension(g, rootId, "artist_the_band", "The Band", "artist", "backing group", "Legendary roots rock ensemble collaborating on the Basement Tapes and 1966 world tour.");
        addDimension(g, rootId, "artist_woody_guthrie", "Woody Guthrie", "artist", "primary mentor", "Folk icon whose Dust Bowl ballads inspired Dylan's early identity.");
        addDimension(g, rootId, "record_highway61", "Highway 61 Revisited (1965)", "release", "masterpiece album", "Opening with 'Like a Rolling Stone', forever altering the sonic horizon of rock.");

        finalize(g, rootId, "Bob Dylan", "artist");
        return g;
    }

    public static CytoscapeGraph createBeatlesGraph() {
        CytoscapeGraph g = new CytoscapeGraph();
        String rootId = "artist_the_beatles";

        g.addNode(new CytoscapeNode(rootId, "The Beatles", "target")
                .with("subType", "artist")
                .with("mbid", "b10bbbfc-cf9e-42e0-be17-e2c3e1d2600d")
                .with("lifespan", "1960 – 1970")
                .with("country", "United Kingdom")
                .with("isRoot", true)
                .with("description", "English rock band formed in Liverpool whose cultural and musical impact remains the benchmark of modern popular music."));

        addDimension(g, rootId, "style_merseybeat", "Merseybeat & Pop Rock", "style", "pioneered", "Upbeat 4/4 pop harmonies and catchy guitar hooks originating in Liverpool clubs.");
        addDimension(g, rootId, "style_psych_pop", "Psychedelic Pop & Studio Avant-Garde", "style", "crystallized", "Reverse tapes, sitars, Mellotron, and orchestral tape loops at Abbey Road.");
        addDimension(g, rootId, "movement_british_invasion", "The British Invasion", "movement", "led", "1964 transatlantic cultural conquest beginning with The Ed Sullivan Show.");
        addDimension(g, rootId, "country_uk_liverpool", "United Kingdom (Liverpool & Abbey Road)", "country", "birthplace", "The Cavern Club in Liverpool and EMI Studios in London.");
        addDimension(g, rootId, "time_1960s_beatles", "1960s (Beatlemania to Rooftop)", "time", "entire decade", "Spanned 1962 debut through 1970 Let It Be conclusion.");
        addDimension(g, rootId, "artist_george_martin", "George Martin", "artist", "producer (\"5th Beatle\")", "Classical-trained producer and arranger who translated the Beatles' vision into studio wizardry.");
        addDimension(g, rootId, "record_sgt_pepper", "Sgt. Pepper's Lonely Hearts Club Band (1967)", "release", "cultural milestone", "The definitive concept album and psychedelic watershed.");
        addDimension(g, rootId, "record_abbey_road", "Abbey Road (1969)", "release", "masterwork medley", "Featuring the famous multi-song B-side medley and Moog synthesizers.");

        finalize(g, rootId, "The Beatles", "artist");
        return g;
    }

    public static CytoscapeGraph createNirvanaGraph() {
        CytoscapeGraph g = new CytoscapeGraph();
        String rootId = "artist_nirvana";

        g.addNode(new CytoscapeNode(rootId, "Nirvana", "target")
                .with("subType", "artist")
                .with("mbid", "5b11f4ce-a62d-471e-81fc-a69a8278c7da")
                .with("lifespan", "1987 – 1994")
                .with("country", "United States")
                .with("isRoot", true)
                .with("description", "American rock band formed in Aberdeen, Washington that brought grunge and alternative rock into global mainstream consciousness."));

        addDimension(g, rootId, "style_grunge", "Grunge", "style", "defined", "Fusing heavy punk distortion, raw angst, and melodic Beatlesque hooks.");
        addDimension(g, rootId, "movement_seattle_sound", "Seattle Grunge Explosion", "movement", "headlined", "Early 1990s Sub Pop explosion dismantling 80s hair metal.");
        addDimension(g, rootId, "country_us_seattle", "United States (Aberdeen / Seattle, WA)", "country", "origin", "Pacific Northwest underground scene.");
        addDimension(g, rootId, "time_1990s_nirvana", "1990s (Alternative Revolution)", "time", "era", "1991 Nevermind watershed through 1993 In Utero.");
        addDimension(g, rootId, "artist_kurt_cobain", "Kurt Cobain", "artist", "frontman / songwriter", "Iconic songwriter whose raw voice and intimate poetry defined a generation.");
        addDimension(g, rootId, "artist_dave_grohl", "Dave Grohl", "artist", "drummer", "Powerhouse drummer who later founded Foo Fighters.");
        addDimension(g, rootId, "record_nevermind", "Nevermind (1991)", "release", "epochal album", "Diamond-certified masterpiece containing 'Smells Like Teen Spirit'.");

        finalize(g, rootId, "Nirvana", "artist");
        return g;
    }

    private static void addDimension(CytoscapeGraph g, String rootId, String nodeId, String label, String type, String edgeLabel, String desc) {
        g.addNode(new CytoscapeNode(nodeId, label, type).with("description", desc));
        g.addEdge(new CytoscapeEdge("edge_" + rootId + "_" + nodeId, rootId, nodeId, edgeLabel, type));
    }

    private static void finalize(CytoscapeGraph g, String targetId, String targetName, String targetType) {
        g.putMetadata("targetId", targetId);
        g.putMetadata("targetName", targetName);
        g.putMetadata("targetType", targetType);
        g.putMetadata("nodeCount", g.getNodes().size());
        g.putMetadata("edgeCount", g.getEdges().size());
        g.putMetadata("timestamp", System.currentTimeMillis());
    }
}
