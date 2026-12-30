package com.ibm.demo.music.service;

import com.ibm.demo.music.model.CytoscapeEdge;
import com.ibm.demo.music.model.CytoscapeGraph;
import com.ibm.demo.music.model.CytoscapeNode;

/**
 * Factory for rich, curated music networks spanning style, movement, country, time, and relationships.
 */
public class PresetGraphFactory {

    public static CytoscapeGraph createDavidBowieGraph() {
        CytoscapeGraph g = new CytoscapeGraph();
        String rootId = "artist_david_bowie";

        // Root
        g.addNode(new CytoscapeNode(rootId, "David Bowie", "target")
                .with("subType", "artist")
                .with("mbid", "5441c29d-3602-4898-b1a1-b77fa23b8e50")
                .with("lifespan", "1947-01-08 – 2016-01-10")
                .with("country", "United Kingdom")
                .with("isRoot", true)
                .with("description", "Visionary British music and cultural icon who redefined rock music through theatrical reinvention and sonic innovation across 5 decades."));

        // Styles / Genres
        addDimension(g, rootId, "style_art_rock", "Art Rock", "style", "pioneered", "Complex sonic structures, intellectual lyrics and theatrical experimentation.");
        addDimension(g, rootId, "style_glam_rock", "Glam Rock", "style", "defined", "Flamboyant fashion, visual theatrics and anthemic rock riffs.");
        addDimension(g, rootId, "style_ambient_pop", "Ambient Pop", "style", "explored", "Atmospheric electronic textures merged with traditional songcraft.");
        addDimension(g, rootId, "style_post_punk", "Post-Punk", "style", "influenced", "Darker, angular rhythm aesthetics and experimental arrangements.");
        addDimension(g, rootId, "style_soul_funk", "Plastic Soul", "style", "innovated", "Bowie's British interpretation of American Philadelphia Soul & Funk.");
        addDimension(g, rootId, "style_electronic", "Electronic / Experimental", "style", "adopted", "Synthesizers and tape loop techniques pioneering modern electronica.");

        // Movements / Scenes
        addDimension(g, rootId, "movement_berlin_trilogy", "Berlin Trilogy (1977-1979)", "movement", "spearheaded", "Seminal recording era at Hansa Tonstudio Berlin producing 'Low', 'Heroes', and 'Lodger'.");
        addDimension(g, rootId, "movement_glam_movement", "British Glam Movement", "movement", "led", "Early 1970s London cultural movement challenging gender norms and rock conventions.");
        addDimension(g, rootId, "movement_krautrock_bridge", "Krautrock / Kosmische Exchange", "movement", "cross-pollinated", "Creative cross-pollination between West German kosmische musik (Neu!, Kraftwerk, Can) and British art rock.");

        // Country & Geography
        addDimension(g, rootId, "country_uk", "United Kingdom (London)", "country", "origin", "Brixton and Bromley, London roots shaping the British art-school rock tradition.");
        addDimension(g, rootId, "country_germany", "Germany (West Berlin)", "country", "creative haven", "Hansa Studios next to the Berlin Wall, pivotal setting for electronic reinvention.");
        addDimension(g, rootId, "country_us", "United States (New York)", "country", "residence", "Downtown Manhattan recording scene and Sigma Sound Studios Philadelphia.");

        // Time / Eras
        addDimension(g, rootId, "time_1970s", "1970s (Golden Era)", "time", "peak period", "The Ziggy Stardust, Aladdin Sane, Thin White Duke and Berlin eras.");
        addDimension(g, rootId, "time_1980s", "1980s (Commercial Peak)", "time", "era", "Global pop super-stardom starting with 'Let's Dance' (1983).");
        addDimension(g, rootId, "time_2010s", "2010s (Final Masterpieces)", "time", "era", "The Next Day (2013) and final opus Blackstar (2016).");

        // Key Collaborators & Artists
        addDimension(g, rootId, "artist_brian_eno", "Brian Eno", "artist", "collaborated with", "Avant-garde synthesist and ambient innovator who co-wrote and produced the Berlin Trilogy.");
        addDimension(g, rootId, "artist_iggy_pop", "Iggy Pop", "artist", "produced & co-wrote", "Stooges frontman; Bowie produced and co-wrote 'The Idiot' and 'Lust for Life' in Berlin.");
        addDimension(g, rootId, "artist_mick_ronson", "Mick Ronson", "artist", "arranged & played", "Lead guitarist of the Spiders from Mars and visionary string arranger.");
        addDimension(g, rootId, "artist_nile_rodgers", "Nile Rodgers", "artist", "produced with", "Chic mastermind who co-produced the multi-platinum 'Let\\'s Dance' album.");
        addDimension(g, rootId, "artist_tony_visconti", "Tony Visconti", "artist", "produced with", "Lifelong producer and sonic architect from Space Oddity through Blackstar.");

        // Key Records & Works
        addDimension(g, rootId, "record_heroes", "\"Heroes\" (1977)", "release", "masterpiece album", "Iconic Berlin album featuring Robert Fripp's sustained guitar feedback.");
        addDimension(g, rootId, "record_ziggy", "The Rise and Fall of Ziggy Stardust (1972)", "release", "breakthrough concept album", "The seminal glam rock concept masterpiece introducing Ziggy.");
        addDimension(g, rootId, "record_blackstar", "Blackstar (2016)", "release", "final album", "Avant-garde jazz-rock testament released days before his death.");

        // Cross-connections between sub-nodes (Rich Network Topology)
        g.addEdge(new CytoscapeEdge("edge_eno_berlin", "artist_brian_eno", "movement_berlin_trilogy", "architect of", "movement"));
        g.addEdge(new CytoscapeEdge("edge_eno_ambient", "artist_brian_eno", "style_ambient_pop", "invented", "style"));
        g.addEdge(new CytoscapeEdge("edge_iggy_berlin", "artist_iggy_pop", "movement_berlin_trilogy", "co-created in", "movement"));
        g.addEdge(new CytoscapeEdge("edge_berlin_germany", "movement_berlin_trilogy", "country_germany", "located in", "country"));
        g.addEdge(new CytoscapeEdge("edge_glam_70s", "movement_glam_movement", "time_1970s", "flourished in", "time"));
        g.addEdge(new CytoscapeEdge("edge_glam_style", "movement_glam_movement", "style_glam_rock", "expressed through", "style"));
        g.addEdge(new CytoscapeEdge("edge_krautrock_electronic", "movement_krautrock_bridge", "style_electronic", "fused", "style"));
        g.addEdge(new CytoscapeEdge("edge_heroes_berlin", "record_heroes", "movement_berlin_trilogy", "part of", "movement"));
        g.addEdge(new CytoscapeEdge("edge_ziggy_glam", "record_ziggy", "style_glam_rock", "monument of", "style"));

        finalizeMetadata(g, rootId, "David Bowie", "artist");
        return g;
    }

    public static CytoscapeGraph createMilesDavisGraph() {
        CytoscapeGraph g = new CytoscapeGraph();
        String rootId = "artist_miles_davis";

        // Root
        g.addNode(new CytoscapeNode(rootId, "Miles Davis", "target")
                .with("subType", "artist")
                .with("mbid", "561d854a-6a28-4aa7-8c99-324e6ce6c06f")
                .with("lifespan", "1926-05-26 – 1991-09-28")
                .with("country", "United States")
                .with("isRoot", true)
                .with("description", "American trumpeter, composer, and bandleader who stood at the forefront of virtually every major postwar innovation in jazz."));

        // Styles
        addDimension(g, rootId, "style_modal_jazz", "Modal Jazz", "style", "pioneered", "Improvisation based on modes and scales rather than rigid chord progressions.");
        addDimension(g, rootId, "style_cool_jazz", "Cool Jazz", "style", "fathered", "Subdued, melodic, relaxed tempo and lighter tone than bebop.");
        addDimension(g, rootId, "style_jazz_fusion", "Jazz Fusion", "style", "unleashed", "Electric instruments, funk rhythms, and rock energy combined with jazz complexity.");
        addDimension(g, rootId, "style_hard_bop", "Hard Bop", "style", "mastered", "Soul, gospel, and rhythm & blues infused into bebop.");

        // Movements
        addDimension(g, rootId, "movement_birth_of_cool", "Birth of the Cool (1949-1950)", "movement", "pioneered", "Nonet arrangements blending classical chamber music with jazz swing.");
        addDimension(g, rootId, "movement_electric_period", "The Electric Revolution (1969-1975)", "movement", "spearheaded", "Bitches Brew era turning jazz into an electric psych-funk force.");
        addDimension(g, rootId, "movement_modal_movement", "Modal Jazz Landmark", "movement", "established", "The Kind of Blue revolution establishing modern improvisation rules.");

        // Geography
        addDimension(g, rootId, "country_us_ny", "United States (New York / 52nd St)", "country", "epicenter", "52nd Street bebop clubs and Columbia 30th Street Studio.");
        addDimension(g, rootId, "country_us_stlouis", "United States (East St. Louis)", "country", "roots", "Illinois jazz upbringing with trumpet mentor Elwood Buchanan.");

        // Time
        addDimension(g, rootId, "time_1950s", "1950s (Cool & Modal Era)", "time", "era", "Birth of Cool, First Great Quintet, and Kind of Blue.");
        addDimension(g, rootId, "time_1960s", "1960s (Second Great Quintet)", "time", "era", "Wayne Shorter, Herbie Hancock, Ron Carter, Tony Williams era.");
        addDimension(g, rootId, "time_1970s_jazz", "1970s (Electric Jazz-Rock)", "time", "era", "Bitches Brew, On the Corner, and Agharta.");

        // Key Collaborators
        addDimension(g, rootId, "artist_john_coltrane", "John Coltrane", "artist", "co-soloist", "Tenor saxophone giant featured in the legendary First Great Quintet.");
        addDimension(g, rootId, "artist_herbie_hancock", "Herbie Hancock", "artist", "pianist / composer", "Pivotal pianist in the Second Great Quintet who evolved into jazz-funk.");
        addDimension(g, rootId, "artist_bill_evans", "Bill Evans", "artist", "pianist / co-composer", "Classical-influenced jazz pianist who shaped the modal voicings on Kind of Blue.");
        addDimension(g, rootId, "artist_wayne_shorter", "Wayne Shorter", "artist", "tenor sax / composer", "Chief composer for the Second Great Quintet.");
        addDimension(g, rootId, "artist_gil_evans", "Gil Evans", "artist", "arranger / orchestrator", "Visionary Canadian-American orchestrator of Sketches of Spain and Porgy & Bess.");

        // Records
        addDimension(g, rootId, "record_kind_of_blue", "Kind of Blue (1959)", "release", "magnum opus", "The best-selling jazz album of all time and definitive modal masterpiece.");
        addDimension(g, rootId, "record_bitches_brew", "Bitches Brew (1970)", "release", "landmark album", "Groundbreaking double LP that sparked the entire jazz-rock fusion movement.");

        // Inter-connections
        g.addEdge(new CytoscapeEdge("edge_bill_kindofblue", "artist_bill_evans", "record_kind_of_blue", "co-wrote & played", "release"));
        g.addEdge(new CytoscapeEdge("edge_coltrane_kindofblue", "artist_john_coltrane", "record_kind_of_blue", "soloist on", "release"));
        g.addEdge(new CytoscapeEdge("edge_kindofblue_modal", "record_kind_of_blue", "style_modal_jazz", "definitive work", "style"));
        g.addEdge(new CytoscapeEdge("edge_bitchesbrew_fusion", "record_bitches_brew", "style_jazz_fusion", "ignited", "style"));
        g.addEdge(new CytoscapeEdge("edge_herbie_fusion", "artist_herbie_hancock", "style_jazz_fusion", "carried forward", "style"));
        g.addEdge(new CytoscapeEdge("edge_gilevans_cool", "artist_gil_evans", "movement_birth_of_cool", "orchestrated", "movement"));

        finalizeMetadata(g, rootId, "Miles Davis", "artist");
        return g;
    }

    public static CytoscapeGraph createDaftPunkGraph() {
        CytoscapeGraph g = new CytoscapeGraph();
        String rootId = "artist_daft_punk";

        g.addNode(new CytoscapeNode(rootId, "Daft Punk", "target")
                .with("subType", "artist")
                .with("mbid", "056e4f3e-d505-4dad-8ec1-d04f521cbb56")
                .with("lifespan", "1993 – 2021")
                .with("country", "France")
                .with("isRoot", true)
                .with("description", "Iconic French electronic music duo consisting of Thomas Bangalter and Guy-Manuel de Homem-Christo."));

        // Styles
        addDimension(g, rootId, "style_french_house", "French House / Filter House", "style", "defined", "Heavy filter sweeps, disco vocal chops, and four-on-the-floor kick drums.");
        addDimension(g, rootId, "style_synthpop", "Synth-Pop & Nu-Disco", "style", "revived", "Vintage analog synthesizers, talkboxes, and infectious funk grooves.");
        addDimension(g, rootId, "style_electro_house", "Electro House", "style", "popularized", "Abrasive sawtooth basslines and compressed club anthems.");

        // Movements
        addDimension(g, rootId, "movement_french_touch", "French Touch Movement", "movement", "frontrunners", "The late 1990s Paris electronic dance wave that conquered global charts.");
        addDimension(g, rootId, "movement_robot_identity", "Robotic Persona & Live Pyramids", "movement", "visual universe", "Distinct aesthetic fusion of Japanese anime (Interstella 5555) and futuristic robotic anonymity.");

        // Geography
        addDimension(g, rootId, "country_france", "France (Paris / Montmartre)", "country", "birthplace", "Underground Parisian club circuit and home studio production.");

        // Time
        addDimension(g, rootId, "time_1990s", "1990s (Homework Era)", "time", "era", "Raw acid house and underground club dominance with 'Da Funk' & 'Around the World'.");
        addDimension(g, rootId, "time_2000s", "2000s (Discovery & Alive Era)", "time", "era", "The legendary Discovery album, Alive 2007 pyramid tour.");
        addDimension(g, rootId, "time_2010s", "2010s (Random Access Memories)", "time", "era", "Organic analog tribute to 1970s Los Angeles studio musicianship.");

        // Collaborators
        addDimension(g, rootId, "artist_thomas_bangalter", "Thomas Bangalter", "artist", "co-founder", "Roulé label boss and sonic genius behind the distinctive phaser-heavy basslines.");
        addDimension(g, rootId, "artist_guymanuel", "Guy-Manuel de Homem-Christo", "artist", "co-founder", "Crydamoure label founder with deep affinity for melodic chords and disco riffs.");
        addDimension(g, rootId, "artist_giorgio_moroder", "Giorgio Moroder", "artist", "collaborated with", "Father of Euro-Disco who recorded 'Giorgio by Moroder' on RAM.");
        addDimension(g, rootId, "artist_nile_rodgers_dp", "Nile Rodgers", "artist", "collaborated with", "Chic guitarist who played the immortal rhythm guitar on 'Get Lucky'.");

        // Records
        addDimension(g, rootId, "record_discovery", "Discovery (2001)", "release", "seminal album", "One of the most acclaimed electronic pop albums of all time.");
        addDimension(g, rootId, "record_ram", "Random Access Memories (2013)", "release", "Grammy winner", "Multi-Grammy Album of the Year recorded in legendary analog studios.");

        // Topology connections
        g.addEdge(new CytoscapeEdge("edge_dp_french_touch", "movement_french_touch", "country_france", "centered in", "country"));
        g.addEdge(new CytoscapeEdge("edge_dp_moroder_disco", "artist_giorgio_moroder", "style_synthpop", "pioneered", "style"));
        g.addEdge(new CytoscapeEdge("edge_dp_nile_ram", "artist_nile_rodgers_dp", "record_ram", "featured on", "release"));
        g.addEdge(new CytoscapeEdge("edge_dp_discovery_anime", "record_discovery", "movement_robot_identity", "animated through", "movement"));

        finalizeMetadata(g, rootId, "Daft Punk", "artist");
        return g;
    }

    public static CytoscapeGraph createPinkFloydGraph() {
        CytoscapeGraph g = new CytoscapeGraph();
        String rootId = "artist_pink_floyd";

        g.addNode(new CytoscapeNode(rootId, "Pink Floyd", "target")
                .with("subType", "artist")
                .with("mbid", "83d91898-7763-47d7-b03b-b92132375c47")
                .with("lifespan", "1965 – 2014")
                .with("country", "United Kingdom")
                .with("isRoot", true)
                .with("description", "English rock band famed for progressive compositions, philosophical lyrics, sonic experimentation, and elaborate live shows."));

        // Styles
        addDimension(g, rootId, "style_prog_rock", "Progressive Rock", "style", "mastered", "Epic song structures, conceptual themes, and instrumental virtuosity.");
        addDimension(g, rootId, "style_psych_rock", "Psychedelic Rock", "style", "originated", "London underground light-shows, feedback drones, and whimsical Syd Barrett songwriting.");
        addDimension(g, rootId, "style_space_rock", "Space Rock", "style", "defined", "Ethereal Hammond organ passages, delay effects, and celestial soundscapes.");

        // Movements
        addDimension(g, rootId, "movement_london_underground", "London Psychedelic Underground", "movement", "spearheaded", "The UFO Club and Middle Earth underground counterculture scene of 1966-1967.");
        addDimension(g, rootId, "movement_concept_album", "Golden Concept Album Era", "movement", "defined", "The 1970s zenith of cohesive album-length artistic statements.");

        // Geography
        addDimension(g, rootId, "country_uk_london", "United Kingdom (London & Cambridge)", "country", "origin", "Cambridge roots and London Polytechnic architectural student beginnings.");

        // Time
        addDimension(g, rootId, "time_1960s_pf", "1960s (Syd Barrett & Psychedelia)", "time", "era", "The Piper at the Gates of Dawn and psychedelic dawn.");
        addDimension(g, rootId, "time_1970s_pf", "1970s (Classic Masterpieces)", "time", "era", "The Dark Side of the Moon, Wish You Were Here, Animals, and The Wall.");

        // Collaborators / Members
        addDimension(g, rootId, "artist_roger_waters", "Roger Waters", "artist", "bassist / lyricist", "Principal lyricist, bassist, and conceptual architect behind The Dark Side, Animals, and The Wall.");
        addDimension(g, rootId, "artist_david_gilmour", "David Gilmour", "artist", "guitarist / vocalist", "Master of melodic sustain, expressive blues-inflected bending, and soaring vocals.");
        addDimension(g, rootId, "artist_syd_barrett", "Syd Barrett", "artist", "original frontman", "Founding visionary whose idiosyncratic psychedelia launched the group.");
        addDimension(g, rootId, "artist_richard_wright", "Richard Wright", "artist", "keyboardist", "Harmonic backbone providing lush Farfisa, Hammond, and synth voicings.");
        addDimension(g, rootId, "artist_alan_parsons", "Alan Parsons", "artist", "sound engineer", "Abbey Road audio engineer responsible for revolutionary sound effects and tape loops on Dark Side.");

        // Records
        addDimension(g, rootId, "record_dark_side", "The Dark Side of the Moon (1973)", "release", "magnum opus", "Iconic prism artwork and record-breaking chart longevity.");
        addDimension(g, rootId, "record_wish_you_were_here", "Wish You Were Here (1975)", "release", "tribute album", "Heartfelt multi-movement tribute to Syd Barrett.");

        // Topology
        g.addEdge(new CytoscapeEdge("edge_pf_alan_darkside", "artist_alan_parsons", "record_dark_side", "engineered", "release"));
        g.addEdge(new CytoscapeEdge("edge_pf_syd_psych", "artist_syd_barrett", "style_psych_rock", "pioneered", "style"));
        g.addEdge(new CytoscapeEdge("edge_pf_darkside_concept", "record_dark_side", "movement_concept_album", "crystallized", "movement"));

        finalizeMetadata(g, rootId, "Pink Floyd", "artist");
        return g;
    }

    public static CytoscapeGraph createKraftwerkGraph() {
        CytoscapeGraph g = new CytoscapeGraph();
        String rootId = "artist_kraftwerk";

        g.addNode(new CytoscapeNode(rootId, "Kraftwerk", "target")
                .with("subType", "artist")
                .with("mbid", "b3858c8a-7e77-493f-a320-3b8c66e74b3e")
                .with("lifespan", "1970 – present")
                .with("country", "Germany")
                .with("isRoot", true)
                .with("description", "German electronic music band widely regarded as innovators and pioneers of electronic music and synth-pop."));

        addDimension(g, rootId, "style_krautrock", "Krautrock / Kosmische", "style", "born from", "West German avant-garde rock blending minimalism with electronic tape loops.");
        addDimension(g, rootId, "style_synth_pop_kw", "Synth-Pop & Electropop", "style", "invented", "Pure synthesized melodies with Vocoder robotic harmonies.");
        addDimension(g, rootId, "style_electro_hiphop", "Electro & Early Hip-Hop Catalyst", "style", "fathered", "Trans-Europe Express beat became the foundation of Afrika Bambaataa's Planet Rock.");

        addDimension(g, rootId, "movement_kling_klang", "Kling Klang Studio Aesthetic", "movement", "manifesto", "Custom-built electronic studio in Düsseldorf and 'Mensch-Maschine' philosophy.");
        addDimension(g, rootId, "movement_german_avantgarde", "Post-War West German Avant-Garde", "movement", "cultural movement", "Search for a distinct modern German sonic identity after WWII.");

        addDimension(g, rootId, "country_germany_dus", "Germany (Düsseldorf / Rhine-Ruhr)", "country", "birthplace", "Industrial hub of the Rhine-Ruhr region inspiring robotic and automotive themes.");

        addDimension(g, rootId, "time_1970s_kw", "1970s (Electronic Breakthrough)", "time", "era", "Autobahn (1974), Radio-Activity (1975), Trans-Europe Express (1977), The Man-Machine (1978).");
        addDimension(g, rootId, "time_1980s_kw", "1980s (Computer World Era)", "time", "era", "Computer World (1981) predicting ubiquitous computing and internet culture.");

        addDimension(g, rootId, "artist_ralf_hutter", "Ralf Hütter", "artist", "co-founder / synthesizer", "Architect of Kraftwerk's conceptual vision, cycling passion, and vocal synthesis.");
        addDimension(g, rootId, "artist_florian_schneider", "Florian Schneider", "artist", "co-founder / electronic flute", "Master of acoustic-electronic synthesis and robotic vocoder voice modulations.");

        addDimension(g, rootId, "record_autobahn", "Autobahn (1974)", "release", "international breakthrough", "22-minute electronic journey imitating the rhythmic flow of highway driving.");
        addDimension(g, rootId, "record_trans_europe", "Trans-Europe Express (1977)", "release", "hip-hop catalyst", "Sleek synthesizer textures celebrating European rail transport.");

        g.addEdge(new CytoscapeEdge("edge_kw_hutter_kling", "artist_ralf_hutter", "movement_kling_klang", "directed", "movement"));
        g.addEdge(new CytoscapeEdge("edge_kw_trans_electro", "record_trans_europe", "style_electro_hiphop", "directly spawned", "style"));

        finalizeMetadata(g, rootId, "Kraftwerk", "artist");
        return g;
    }

    public static CytoscapeGraph createRadioheadGraph() {
        CytoscapeGraph g = new CytoscapeGraph();
        String rootId = "artist_radiohead";

        g.addNode(new CytoscapeNode(rootId, "Radiohead", "target")
                .with("subType", "artist")
                .with("mbid", "a74b1b7f-71a5-4011-9441-d0b5e4122711")
                .with("lifespan", "1985 – present")
                .with("country", "United Kingdom")
                .with("isRoot", true)
                .with("description", "English art rock band celebrated for advancing sound design, songcraft, and digital music distribution."));

        addDimension(g, rootId, "style_art_rock_rh", "Art Rock & Experimental Rock", "style", "mastered", "Unconventional time signatures, classical strings, and electronic distortion.");
        addDimension(g, rootId, "style_alt_rock_rh", "Alternative Rock", "style", "grounded in", "Guitar textures, melancholic lyricism, and 1990s anthem dynamics.");
        addDimension(g, rootId, "style_idm_rh", "IDM / Electronic Deconstruction", "style", "fused", "Warp Records-inspired glitch beats, Ondes Martenot, and modular synth textures.");

        addDimension(g, rootId, "movement_post_britpop", "Post-Britpop Evolution", "movement", "reaction against", "Divergence from 1990s pop-rock into deeper existential and political critique.");
        addDimension(g, rootId, "movement_digital_revolution", "Self-Release & Digital Vanguard", "movement", "pioneered", "In Rainbows pay-what-you-want release reshaping modern music business.");

        addDimension(g, rootId, "country_uk_oxford", "United Kingdom (Oxford / Abingdon)", "country", "origin", "School beginnings at Abingdon School in Oxfordshire.");

        addDimension(g, rootId, "time_1990s_rh", "1990s (OK Computer Era)", "time", "era", "The Bends (1995) and the dystopian cyber-critique of OK Computer (1997).");
        addDimension(g, rootId, "time_2000s_rh", "2000s (Kid A & In Rainbows)", "time", "era", "Electronic reinvention with Kid A (2000) and lush warmth of In Rainbows (2007).");

        addDimension(g, rootId, "artist_thom_yorke", "Thom Yorke", "artist", "lead singer / multi-instrumentalist", "Haunting falsetto, lyrics on alienation and technology, and electronic solo works.");
        addDimension(g, rootId, "artist_jonny_greenwood", "Jonny Greenwood", "artist", "lead guitar / composer", "Virtuoso multi-instrumentalist, Ondes Martenot player, and Oscar-nominated film composer.");
        addDimension(g, rootId, "artist_nigel_godrich", "Nigel Godrich", "artist", "producer (\"6th member\")", "Long-term producer responsible for the spatial clarity and sonic depth of Radiohead.");

        addDimension(g, rootId, "record_ok_computer", "OK Computer (1997)", "release", "modern masterpiece", "Landmark dystopian rock album addressing technology, transport, and consumerism.");
        addDimension(g, rootId, "record_kid_a", "Kid A (2000)", "release", "electronic watershed", "Radical departure from guitar rock embracing Warp-style electronica and jazz.");

        g.addEdge(new CytoscapeEdge("edge_rh_kida_idm", "record_kid_a", "style_idm_rh", "embraced", "style"));
        g.addEdge(new CytoscapeEdge("edge_rh_nigel_ok", "artist_nigel_godrich", "record_ok_computer", "engineered & produced", "release"));

        finalizeMetadata(g, rootId, "Radiohead", "artist");
        return g;
    }

    public static CytoscapeGraph createQueenBohemianGraph() {
        CytoscapeGraph g = new CytoscapeGraph();
        String rootId = "song_bohemian_rhapsody";

        g.addNode(new CytoscapeNode(rootId, "Bohemian Rhapsody", "target")
                .with("subType", "recording")
                .with("mbid", "6860d5dd-243e-46a2-a0e4-9d48b1d3ef16")
                .with("lifespan", "1975-10-31")
                .with("country", "United Kingdom")
                .with("isRoot", true)
                .with("description", "Masterpiece suite composed by Freddie Mercury for Queen's 1975 album 'A Night at the Opera'."));

        addDimension(g, rootId, "style_operatic_rock", "Operatic Rock / Rock Opera", "style", "invented", "180 separate vocal overdubs creating a massive choir effect.");
        addDimension(g, rootId, "style_prog_rock_q", "Progressive Rock Suite", "style", "composed as", "Multi-section structure without a standard chorus: Intro, Ballad, Opera, Hard Rock, Coda.");
        addDimension(g, rootId, "style_hard_rock_q", "Hard Rock & Heavy Metal", "style", "climaxed with", "Thunderous Brian May guitar riffs and dynamic headbanging crescendo.");

        addDimension(g, rootId, "movement_music_video", "Birth of the Music Video Era", "movement", "revolutionized", "Promotional video directed by Bruce Gowers on Top of the Pops set the standard for MTV video culture.");
        addDimension(g, rootId, "movement_studio_excess", "1970s Abbey Road / Trident Studio Alchemy", "movement", "technical feat", "Pushed 24-track analog tape to its physical limits through obsessive bouncing.");

        addDimension(g, rootId, "country_uk_wales", "United Kingdom (Rockfield Studios, Wales)", "country", "recording site", "Recorded in remote Monmouthshire countryside to escape distractions.");

        addDimension(g, rootId, "time_1975", "1975 (Peak 70s Rock)", "time", "release year", "Topped UK Singles Chart for 9 consecutive weeks in late 1975.");

        addDimension(g, rootId, "artist_freddie_mercury", "Freddie Mercury", "artist", "composer / lead vocals", "Conceived the entire complex structure, piano motifs, and operatic references.");
        addDimension(g, rootId, "artist_brian_may", "Brian May", "artist", "guitarist / Red Special", "Orchestrated layered guitar harmonies on his handmade 'Red Special'.");
        addDimension(g, rootId, "artist_roy_thomas_baker", "Roy Thomas Baker", "artist", "producer", "Producer who pushed Queen to layer the tape until it went transparent.");
        addDimension(g, rootId, "record_night_at_opera", "A Night at the Opera (1975)", "release", "parent album", "Queen's fourth studio album and commercial high point.");

        g.addEdge(new CytoscapeEdge("edge_q_freddie_opera", "artist_freddie_mercury", "style_operatic_rock", "conceptualized", "style"));
        g.addEdge(new CytoscapeEdge("edge_q_brian_hardrock", "artist_brian_may", "style_hard_rock_q", "soloed on", "style"));
        g.addEdge(new CytoscapeEdge("edge_q_album_video", "record_night_at_opera", "movement_music_video", "promoted via", "movement"));

        finalizeMetadata(g, rootId, "Bohemian Rhapsody", "recording");
        return g;
    }

    private static void addDimension(CytoscapeGraph g, String rootId, String nodeId, String label, String type, String edgeLabel, String desc) {
        g.addNode(new CytoscapeNode(nodeId, label, type)
                .with("description", desc));
        g.addEdge(new CytoscapeEdge("edge_" + rootId + "_" + nodeId, rootId, nodeId, edgeLabel, type));
    }

    private static void finalizeMetadata(CytoscapeGraph g, String targetId, String targetName, String targetType) {
        g.putMetadata("targetId", targetId);
        g.putMetadata("targetName", targetName);
        g.putMetadata("targetType", targetType);
        g.putMetadata("nodeCount", g.getNodes().size());
        g.putMetadata("edgeCount", g.getEdges().size());
        g.putMetadata("timestamp", System.currentTimeMillis());
    }
}
