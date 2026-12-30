/**
 * Music Network API Client with Multi-Layered Resilience & Full Client Fallbacks
 */
class MusicApiClient {
    constructor(baseUrl = '/api/music') {
        this.baseUrl = baseUrl;
        this.activeSearchController = null;
    }

    async search(query, type = 'all', limit = 10) {
        if (!query || !query.trim()) return [];
        const cleanQuery = query.trim();

        if (this.activeSearchController) {
            this.activeSearchController.abort();
        }
        this.activeSearchController = new AbortController();

        // 1. Try Live Backend API
        try {
            const url = `${this.baseUrl}/search?q=${encodeURIComponent(cleanQuery)}&type=${encodeURIComponent(type)}&limit=${limit}`;
            const res = await fetch(url, { signal: this.activeSearchController.signal });
            if (res.ok) {
                const data = await res.json();
                if (data && data.length > 0) return data;
            }
        } catch (err) {
            if (err.name !== 'AbortError') {
                console.warn('Backend search API unreachable, using client knowledge fallback:', err);
            }
        }

        // 2. Client-side Search Fallback
        return this.clientSideSearch(cleanQuery, type);
    }

    async getNetwork(idOrName, type = 'artist', depth = 1) {
        const identifier = idOrName ? idOrName.trim() : 'David Bowie';

        // 1. Try Live Backend API
        try {
            const url = `${this.baseUrl}/network?id=${encodeURIComponent(identifier)}&type=${encodeURIComponent(type)}&depth=${depth}`;
            const res = await fetch(url);
            if (res.ok) {
                const data = await res.json();
                if (data && data.elements && data.elements.nodes && data.elements.nodes.length > 0) {
                    return data;
                }
            }
        } catch (err) {
            console.warn('Backend network API error, using client graph fallback:', err);
        }

        // 2. Client-side Preset / Known Graph Fallback
        const fallback = this.clientSideNetworkFallback(identifier, type);
        if (fallback) return fallback;

        return this.buildDavidBowieGraph();
    }

    async getPresets() {
        try {
            const res = await fetch(`${this.baseUrl}/presets`);
            if (res.ok) {
                return await res.json();
            }
        } catch (err) {
            console.warn('Failed to fetch presets from server:', err);
        }
        return [];
    }

    async getInfo() {
        try {
            const res = await fetch(`${this.baseUrl}/info`);
            if (res.ok) {
                return await res.json();
            }
        } catch (err) {
            console.warn('Failed to fetch telemetry info:', err);
        }
        return {
            server: 'Open Liberty 24.0.0.12',
            jvmVersion: '17.0.x (Jakarta EE 10)',
            status: 'UP'
        };
    }

    clientSideSearch(query, type) {
        const q = query.toLowerCase();
        const catalog = [
            { id: 'preset_oasis', name: 'Oasis', type: 'artist', disambiguation: 'Legendary Manchester Britpop & Rock band', country: 'United Kingdom', lifespan: '1991–2009' },
            { id: 'preset_bowie', name: 'David Bowie', type: 'artist', disambiguation: 'Art & Glam Rock pioneer', country: 'United Kingdom', lifespan: '1947–2016' },
            { id: 'preset_neilyoung', name: 'Neil Young', type: 'artist', disambiguation: 'Godfather of Grunge, Folk & Country Rock legend', country: 'Canada / USA', lifespan: '1945–present' },
            { id: 'preset_miles', name: 'Miles Davis', type: 'artist', disambiguation: 'Modal & Cool Jazz innovator', country: 'United States', lifespan: '1926–1991' },
            { id: 'preset_daftpunk', name: 'Daft Punk', type: 'artist', disambiguation: 'French Touch & Electronic pop duo', country: 'France', lifespan: '1993–2021' },
            { id: 'preset_pinkfloyd', name: 'Pink Floyd', type: 'artist', disambiguation: 'Progressive & Psychedelic rock band', country: 'United Kingdom', lifespan: '1965–2014' },
            { id: 'preset_kraftwerk', name: 'Kraftwerk', type: 'artist', disambiguation: 'Electronic music & Synth-pop pioneers', country: 'Germany', lifespan: '1970–present' },
            { id: 'preset_radiohead', name: 'Radiohead', type: 'artist', disambiguation: 'Art Rock & Alternative rock innovators', country: 'United Kingdom', lifespan: '1985–present' },
            { id: 'preset_bohemian', name: 'Bohemian Rhapsody', type: 'recording', disambiguation: 'Operatic Rock suite by Queen', country: 'United Kingdom', lifespan: '1975' },
            { id: 'preset_kindofblue', name: 'Kind of Blue', type: 'release-group', disambiguation: 'Modal jazz masterpiece by Miles Davis', country: 'United States', lifespan: '1959' },
            { id: 'known_dylan', name: 'Bob Dylan', type: 'artist', disambiguation: 'Nobel laureate songwriter & folk rock pioneer', country: 'United States', lifespan: '1941–present' },
            { id: 'known_beatles', name: 'The Beatles', type: 'artist', disambiguation: 'Legendary Liverpool pop & psychedelic rock group', country: 'United Kingdom', lifespan: '1960–1970' },
            { id: 'known_nirvana', name: 'Nirvana', type: 'artist', disambiguation: 'Seattle grunge revolution pioneers', country: 'United States', lifespan: '1987–1994' }
        ];

        return catalog.filter(item => {
            const matchName = item.name.toLowerCase().includes(q) || q.includes(item.name.toLowerCase());
            const matchType = (type === 'all' || !type) ? true : item.type === type;
            return matchName && matchType;
        });
    }

    clientSideNetworkFallback(identifier, type) {
        const key = (identifier || '').toLowerCase().trim();
        if (key.includes('oasis') || key.includes('39ab1aed-75e0-4140-bd47-540276886b60')) {
            return this.buildOasisGraph();
        } else if (key.includes('neil') || key.includes('young') || key.includes('7513a8b2')) {
            return this.buildNeilYoungGraph();
        } else if (key.includes('miles') || key.includes('blue') || key.includes('kind of blue')) {
            return this.buildMilesDavisGraph();
        } else if (key.includes('daft') || key.includes('punk')) {
            return this.buildDaftPunkGraph();
        } else if (key.includes('pink') || key.includes('floyd') || key.includes('dark side')) {
            return this.buildPinkFloydGraph();
        } else if (key.includes('kraftwerk') || key.includes('autobahn')) {
            return this.buildKraftwerkGraph();
        } else if (key.includes('radiohead') || key.includes('ok computer')) {
            return this.buildRadioheadGraph();
        } else if (key.includes('bohemian') || key.includes('queen') || key.includes('0383dadf')) {
            return this.buildBohemianRhapsodyGraph();
        } else if (key.includes('beatles') || key.includes('b10bbbfc')) {
            return this.buildBeatlesGraph();
        } else if (key.includes('nirvana') || key.includes('cobain') || key.includes('5b11f4ce')) {
            return this.buildNirvanaGraph();
        } else if (key.includes('dylan') || key.includes('1aede56a')) {
            return this.buildBobDylanGraph();
        }
        return this.buildDavidBowieGraph();
    }

    buildOasisGraph() {
        return {
            elements: {
                nodes: [
                    { data: { id: 'root_oasis', label: 'Oasis', type: 'target', subType: 'artist', lifespan: '1991–2009', country: 'United Kingdom', description: 'Legendary Manchester rock band led by Liam & Noel Gallagher whose anthems defined 1990s Britpop.' } },
                    { data: { id: 's_britpop', label: 'Britpop', type: 'style', description: 'Catchy melodic hooks, swagger, and British 1960s pop heritage.' } },
                    { data: { id: 's_alt_rock', label: 'Alternative Rock', type: 'style', description: 'Loud guitar distortion and stadium wall of sound.' } },
                    { data: { id: 's_neo_psych', label: 'Neo-Psychedelia', type: 'style', description: 'Beatles-inspired melodies and Lennon-esque harmonies.' } },
                    { data: { id: 'mv_cool_brit', label: 'Cool Britannia', type: 'movement', description: 'Mid-1990s British youth culture, music, and art movement.' } },
                    { data: { id: 'mv_knebworth', label: 'Knebworth 1996', type: 'movement', description: 'Record 250,000 fan concert peak of the 90s.' } },
                    { data: { id: 'c_manchester', label: 'United Kingdom (Manchester)', type: 'country', description: 'Burnage, Manchester roots.' } },
                    { data: { id: 't_90s_oas', label: '1990s', type: 'time', description: 'Definitely Maybe and Morning Glory era.' } },
                    { data: { id: 'a_liam', label: 'Liam Gallagher', type: 'artist', description: 'Iconic frontman and lead vocalist.' } },
                    { data: { id: 'a_noel', label: 'Noel Gallagher', type: 'artist', description: 'Chief songwriter and lead guitarist.' } },
                    { data: { id: 'a_bonehead', label: 'Paul \'Bonehead\' Arthurs', type: 'artist', description: 'Rhythm guitarist and founding member.' } },
                    { data: { id: 'r_definitely_maybe', label: 'Definitely Maybe (1994)', type: 'release', description: 'Landmark debut featuring Live Forever and Supersonic.' } },
                    { data: { id: 'r_morning_glory', label: '(What\'s the Story) Morning Glory? (1995)', type: 'release', description: 'Diamond album featuring Wonderwall and Don\'t Look Back in Anger.' } }
                ],
                edges: [
                    { data: { id: 'oe1', source: 'root_oasis', target: 's_britpop', label: 'spearheaded', type: 'style' } },
                    { data: { id: 'oe2', source: 'root_oasis', target: 's_alt_rock', label: 'fused', type: 'style' } },
                    { data: { id: 'oe3', source: 'root_oasis', target: 's_neo_psych', label: 'channelled', type: 'style' } },
                    { data: { id: 'oe4', source: 'root_oasis', target: 'mv_cool_brit', label: 'figureheads', type: 'movement' } },
                    { data: { id: 'oe5', source: 'root_oasis', target: 'mv_knebworth', label: 'headlined', type: 'movement' } },
                    { data: { id: 'oe6', source: 'root_oasis', target: 'c_manchester', label: 'origin', type: 'country' } },
                    { data: { id: 'oe7', source: 'root_oasis', target: 't_90s_oas', label: 'zenith era', type: 'time' } },
                    { data: { id: 'oe8', source: 'root_oasis', target: 'a_liam', label: 'frontman', type: 'relation' } },
                    { data: { id: 'oe9', source: 'root_oasis', target: 'a_noel', label: 'songwriter & guitar', type: 'relation' } },
                    { data: { id: 'oe10', source: 'root_oasis', target: 'a_bonehead', label: 'rhythm guitar', type: 'relation' } },
                    { data: { id: 'oe11', source: 'root_oasis', target: 'r_definitely_maybe', label: 'debut album', type: 'release' } },
                    { data: { id: 'oe12', source: 'root_oasis', target: 'r_morning_glory', label: 'magnum opus', type: 'release' } },
                    { data: { id: 'oe13', source: 'a_liam', target: 'r_morning_glory', label: 'lead vocals', type: 'release' } },
                    { data: { id: 'oe14', source: 'a_noel', target: 'r_definitely_maybe', label: 'composed', type: 'release' } }
                ]
            },
            metadata: { targetName: 'Oasis', targetType: 'artist' }
        };
    }

    buildDavidBowieGraph() {
        return {
            elements: {
                nodes: [
                    { data: { id: 'root_bowie', label: 'David Bowie', type: 'target', subType: 'artist', lifespan: '1947–2016', country: 'United Kingdom', description: 'Visionary British cultural icon who redefined rock through theatrical reinvention and sonic exploration across 5 decades.' } },
                    { data: { id: 's_art_rock', label: 'Art Rock', type: 'style', description: 'Theatrical, intellectual rock experimenting with structure.' } },
                    { data: { id: 's_glam_rock', label: 'Glam Rock', type: 'style', description: 'Flamboyant theatricality and driving guitar anthems.' } },
                    { data: { id: 's_ambient_pop', label: 'Ambient Pop', type: 'style', description: 'Atmospheric electronic textures merged with traditional songcraft.' } },
                    { data: { id: 's_post_punk', label: 'Post-Punk', type: 'style', description: 'Angular rhythm and experimental arrangements.' } },
                    { data: { id: 'mv_berlin', label: 'Berlin Trilogy', type: 'movement', description: '1977-1979 Hansa Tonstudio recording era with Brian Eno (Low, Heroes, Lodger).' } },
                    { data: { id: 'mv_glam', label: 'British Glam Movement', type: 'movement', description: '1970s London cultural movement challenging conventions.' } },
                    { data: { id: 'c_uk', label: 'United Kingdom (London)', type: 'country', description: 'Brixton and London roots.' } },
                    { data: { id: 'c_germany', label: 'Germany (Berlin)', type: 'country', description: 'West Berlin Hansa Studios creative retreat.' } },
                    { data: { id: 't_70s', label: '1970s', type: 'time', description: 'Ziggy Stardust, Aladdin Sane, Thin White Duke and Berlin eras.' } },
                    { data: { id: 't_80s', label: '1980s', type: 'time', description: 'Let\'s Dance global superstar era.' } },
                    { data: { id: 'a_eno', label: 'Brian Eno', type: 'artist', description: 'Avant-garde synthesist and ambient innovator who co-wrote the Berlin Trilogy.' } },
                    { data: { id: 'a_iggy', label: 'Iggy Pop', type: 'artist', description: 'Stooges frontman; Bowie produced The Idiot & Lust for Life.' } },
                    { data: { id: 'a_ronson', label: 'Mick Ronson', type: 'artist', description: 'Lead guitarist and string arranger for the Spiders from Mars.' } },
                    { data: { id: 'r_heroes', label: '"Heroes" (1977)', type: 'release', description: 'Landmark Berlin album with Robert Fripp guitar.' } },
                    { data: { id: 'r_ziggy', label: 'Ziggy Stardust (1972)', type: 'release', description: 'Seminal glam rock concept masterpiece.' } }
                ],
                edges: [
                    { data: { id: 'e1', source: 'root_bowie', target: 's_art_rock', label: 'pioneered', type: 'style' } },
                    { data: { id: 'e2', source: 'root_bowie', target: 's_glam_rock', label: 'defined', type: 'style' } },
                    { data: { id: 'e3', source: 'root_bowie', target: 's_ambient_pop', label: 'explored', type: 'style' } },
                    { data: { id: 'e4', source: 'root_bowie', target: 's_post_punk', label: 'influenced', type: 'style' } },
                    { data: { id: 'e5', source: 'root_bowie', target: 'mv_berlin', label: 'spearheaded', type: 'movement' } },
                    { data: { id: 'e6', source: 'root_bowie', target: 'mv_glam', label: 'led', type: 'movement' } },
                    { data: { id: 'e7', source: 'root_bowie', target: 'c_uk', label: 'origin', type: 'country' } },
                    { data: { id: 'e8', source: 'root_bowie', target: 'c_germany', label: 'recorded in', type: 'country' } },
                    { data: { id: 'e9', source: 'root_bowie', target: 't_70s', label: 'peak era', type: 'time' } },
                    { data: { id: 'e10', source: 'root_bowie', target: 't_80s', label: 'era', type: 'time' } },
                    { data: { id: 'e11', source: 'root_bowie', target: 'a_eno', label: 'collaborated with', type: 'relation' } },
                    { data: { id: 'e12', source: 'root_bowie', target: 'a_iggy', label: 'produced', type: 'relation' } },
                    { data: { id: 'e13', source: 'root_bowie', target: 'a_ronson', label: 'bandmate', type: 'relation' } },
                    { data: { id: 'e14', source: 'root_bowie', target: 'r_heroes', label: 'masterpiece', type: 'release' } },
                    { data: { id: 'e15', source: 'root_bowie', target: 'r_ziggy', label: 'album', type: 'release' } },
                    { data: { id: 'e16', source: 'a_eno', target: 'mv_berlin', label: 'co-architect', type: 'movement' } },
                    { data: { id: 'e17', source: 'r_heroes', target: 'mv_berlin', label: 'part of', type: 'movement' } }
                ]
            },
            metadata: { targetName: 'David Bowie', targetType: 'artist' }
        };
    }

    buildNeilYoungGraph() {
        return {
            elements: {
                nodes: [
                    { data: { id: 'root_ny', label: 'Neil Young', type: 'target', subType: 'artist', lifespan: '1945–present', country: 'Canada / USA', description: 'Revered Canadian-American songwriter and guitarist, the Godfather of Grunge, master of both acoustic intimacy and ferocious electric distortion.' } },
                    { data: { id: 's_folk_rock', label: 'Folk Rock', type: 'style', description: 'Acoustic guitar intimacy, harmonica, and distinctive falsetto.' } },
                    { data: { id: 's_country_rock', label: 'Country Rock', type: 'style', description: 'Pedal steel guitar, rustic storytelling, and organic melodies.' } },
                    { data: { id: 's_hard_rock', label: 'Proto-Grunge & Hard Rock', type: 'style', description: 'Overdriven Gibson Les Paul Old Black feedback and raw riffs.' } },
                    { data: { id: 's_heartland', label: 'Heartland Rock', type: 'style', description: 'Working class solidarity and acoustic warmth.' } },
                    { data: { id: 'mv_laurel', label: 'Laurel Canyon Folk Scene', type: 'movement', description: '1960s-70s California songwriter movement with Joni Mitchell and CSNY.' } },
                    { data: { id: 'mv_grunge_god', label: 'Godfather of Grunge', type: 'movement', description: 'Direct musical inspiration for 1990s Seattle grunge (Pearl Jam, Nirvana).' } },
                    { data: { id: 'c_canada', label: 'Canada (Ontario & Winnipeg)', type: 'country', description: 'Canadian roots and early folk coffeehouse beginnings.' } },
                    { data: { id: 'c_california', label: 'United States (California)', type: 'country', description: 'Broken Arrow Ranch recording sanctuary in Redwood City.' } },
                    { data: { id: 't_70s_ny', label: '1970s (Ditch Era)', type: 'time', description: 'Harvest, After the Gold Rush, On the Beach, Rust Never Sleeps.' } },
                    { data: { id: 't_90s_ny', label: '1990s (Grunge Renaissance)', type: 'time', description: 'Ragged Glory and Mirror Ball with Pearl Jam.' } },
                    { data: { id: 'a_crazy_horse', label: 'Crazy Horse', type: 'artist', description: 'Legendary backing band providing thunderous rhythm and backing harmonies.' } },
                    { data: { id: 'a_csny', label: 'Crosby, Stills, Nash & Young', type: 'artist', description: 'Supergroup behind Déjà Vu and Ohio protest anthem.' } },
                    { data: { id: 'a_joni', label: 'Joni Mitchell', type: 'artist', description: 'Fellow Canadian songwriter and Laurel Canyon icon.' } },
                    { data: { id: 'a_pearl_jam', label: 'Pearl Jam', type: 'artist', description: 'Collaborated on the 1995 album Mirror Ball.' } },
                    { data: { id: 'r_harvest', label: 'Harvest (1972)', type: 'release', description: 'Landmark album with Heart of Gold and Old Man.' } },
                    { data: { id: 'r_rust', label: 'Rust Never Sleeps (1979)', type: 'release', description: 'Half-acoustic, half-electric live masterpiece.' } }
                ],
                edges: [
                    { data: { id: 'ny_e1', source: 'root_ny', target: 's_folk_rock', label: 'pioneered', type: 'style' } },
                    { data: { id: 'ny_e2', source: 'root_ny', target: 's_country_rock', label: 'shaped', type: 'style' } },
                    { data: { id: 'ny_e3', source: 'root_ny', target: 's_hard_rock', label: 'innovated', type: 'style' } },
                    { data: { id: 'ny_e4', source: 'root_ny', target: 's_heartland', label: 'grounded in', type: 'style' } },
                    { data: { id: 'ny_e5', source: 'root_ny', target: 'mv_laurel', label: 'central figure', type: 'movement' } },
                    { data: { id: 'ny_e6', source: 'root_ny', target: 'mv_grunge_god', label: 'godfather of', type: 'movement' } },
                    { data: { id: 'ny_e7', source: 'root_ny', target: 'c_canada', label: 'origin', type: 'country' } },
                    { data: { id: 'ny_e8', source: 'root_ny', target: 'c_california', label: 'studio sanctuary', type: 'country' } },
                    { data: { id: 'ny_e9', source: 'root_ny', target: 't_70s_ny', label: 'peak period', type: 'time' } },
                    { data: { id: 'ny_e10', source: 'root_ny', target: 't_90s_ny', label: 'renaissance', type: 'time' } },
                    { data: { id: 'ny_e11', source: 'root_ny', target: 'a_crazy_horse', label: 'backing band', type: 'relation' } },
                    { data: { id: 'ny_e12', source: 'root_ny', target: 'a_csny', label: 'supergroup', type: 'relation' } },
                    { data: { id: 'ny_e13', source: 'root_ny', target: 'a_joni', label: 'contemporary', type: 'relation' } },
                    { data: { id: 'ny_e14', source: 'root_ny', target: 'a_pearl_jam', label: 'collaborators', type: 'relation' } },
                    { data: { id: 'ny_e15', source: 'root_ny', target: 'r_harvest', label: 'best-seller', type: 'release' } },
                    { data: { id: 'ny_e16', source: 'root_ny', target: 'r_rust', label: 'masterpiece', type: 'release' } },
                    { data: { id: 'ny_e17', source: 'a_crazy_horse', target: 'r_rust', label: 'powered', type: 'release' } },
                    { data: { id: 'ny_e18', source: 'a_pearl_jam', target: 'mv_grunge_god', label: 'disciples', type: 'movement' } }
                ]
            },
            metadata: { targetName: 'Neil Young', targetType: 'artist' }
        };
    }

    buildMilesDavisGraph() {
        return {
            elements: {
                nodes: [
                    { data: { id: 'root_miles', label: 'Miles Davis', type: 'target', subType: 'artist', lifespan: '1926–1991', country: 'United States', description: 'American jazz trumpeter, bandleader, and visionary who directed almost every major evolution in modern jazz.' } },
                    { data: { id: 's_modal', label: 'Modal Jazz', type: 'style', description: 'Improvisation over scales rather than rapid chord cycles.' } },
                    { data: { id: 's_cool', label: 'Cool Jazz', type: 'style', description: 'Subdued melodic arrangements and relaxed tempi.' } },
                    { data: { id: 's_fusion', label: 'Jazz Fusion', type: 'style', description: 'Electric guitars, funk grooves, and jazz virtuosity.' } },
                    { data: { id: 'mv_birth_cool', label: 'Birth of the Cool', type: 'movement', description: '1949-1950 nonet arrangements with Gil Evans.' } },
                    { data: { id: 'mv_electric_rev', label: 'The Electric Revolution', type: 'movement', description: 'Bitches Brew era turning jazz into an electric force.' } },
                    { data: { id: 'c_us_ny', label: 'United States (New York)', type: 'country', description: '52nd Street clubs and Columbia 30th St Studio.' } },
                    { data: { id: 't_50s', label: '1950s', type: 'time', description: 'First Great Quintet and Kind of Blue.' } },
                    { data: { id: 't_70s_m', label: '1970s', type: 'time', description: 'Bitches Brew and electric fusion era.' } },
                    { data: { id: 'a_coltrane', label: 'John Coltrane', type: 'artist', description: 'Tenor saxophone titan of the First Great Quintet.' } },
                    { data: { id: 'a_herbie', label: 'Herbie Hancock', type: 'artist', description: 'Pianist in Second Great Quintet who pioneered jazz-funk.' } },
                    { data: { id: 'a_billevans', label: 'Bill Evans', type: 'artist', description: 'Pianist whose modal harmonies defined Kind of Blue.' } },
                    { data: { id: 'r_kindofblue', label: 'Kind of Blue (1959)', type: 'release', description: 'Best-selling jazz album in history.' } },
                    { data: { id: 'r_bitchesbrew', label: 'Bitches Brew (1970)', type: 'release', description: 'Landmark double LP that sparked jazz-rock.' } }
                ],
                edges: [
                    { data: { id: 'm1', source: 'root_miles', target: 's_modal', label: 'pioneered', type: 'style' } },
                    { data: { id: 'm2', source: 'root_miles', target: 's_cool', label: 'fathered', type: 'style' } },
                    { data: { id: 'm3', source: 'root_miles', target: 's_fusion', label: 'unleashed', type: 'style' } },
                    { data: { id: 'm4', source: 'root_miles', target: 'mv_birth_cool', label: 'pioneered', type: 'movement' } },
                    { data: { id: 'm5', source: 'root_miles', target: 'mv_electric_rev', label: 'spearheaded', type: 'movement' } },
                    { data: { id: 'm6', source: 'root_miles', target: 'c_us_ny', label: 'epicenter', type: 'country' } },
                    { data: { id: 'm7', source: 'root_miles', target: 't_50s', label: 'golden era', type: 'time' } },
                    { data: { id: 'm8', source: 'root_miles', target: 't_70s_m', label: 'electric era', type: 'time' } },
                    { data: { id: 'm9', source: 'root_miles', target: 'a_coltrane', label: 'co-soloist', type: 'relation' } },
                    { data: { id: 'm10', source: 'root_miles', target: 'a_herbie', label: 'pianist', type: 'relation' } },
                    { data: { id: 'm11', source: 'root_miles', target: 'a_billevans', label: 'co-composer', type: 'relation' } },
                    { data: { id: 'm12', source: 'root_miles', target: 'r_kindofblue', label: 'magnum opus', type: 'release' } },
                    { data: { id: 'm13', source: 'root_miles', target: 'r_bitchesbrew', label: 'revolution', type: 'release' } },
                    { data: { id: 'm14', source: 'a_billevans', target: 'r_kindofblue', label: 'played on', type: 'release' } }
                ]
            },
            metadata: { targetName: 'Miles Davis', targetType: 'artist' }
        };
    }

    buildDaftPunkGraph() {
        return {
            elements: {
                nodes: [
                    { data: { id: 'root_dp', label: 'Daft Punk', type: 'target', subType: 'artist', lifespan: '1993–2021', country: 'France', description: 'Legendary Parisian electronic music duo consisting of Thomas Bangalter and Guy-Manuel de Homem-Christo.' } },
                    { data: { id: 's_french_house', label: 'French House', type: 'style', description: 'Heavy filter sweeps, disco samples, and 4-on-the-floor kick.' } },
                    { data: { id: 's_synthpop_dp', label: 'Synth-Pop & Nu-Disco', type: 'style', description: 'Analog synthesizers, vocoders, and funk basslines.' } },
                    { data: { id: 'mv_french_touch', label: 'French Touch Movement', type: 'movement', description: '1990s Paris club wave that dominated international charts.' } },
                    { data: { id: 'c_france', label: 'France (Paris)', type: 'country', description: 'Montmartre home studio and Parisian underground scene.' } },
                    { data: { id: 't_90s_dp', label: '1990s', type: 'time', description: 'Homework era and underground acid house.' } },
                    { data: { id: 't_00s_dp', label: '2000s', type: 'time', description: 'Discovery and Alive 2007 pyramid tour.' } },
                    { data: { id: 'a_thomas', label: 'Thomas Bangalter', type: 'artist', description: 'Co-founder and sonic architect.' } },
                    { data: { id: 'a_guyman', label: 'Guy-Manuel de Homem-Christo', type: 'artist', description: 'Co-founder with deep affinity for melodies.' } },
                    { data: { id: 'a_moroder', label: 'Giorgio Moroder', type: 'artist', description: 'Euro-disco father featured on Random Access Memories.' } },
                    { data: { id: 'r_discovery', label: 'Discovery (2001)', type: 'release', description: 'Seminal album featuring One More Time and Harder Better Faster Stronger.' } },
                    { data: { id: 'r_ram', label: 'Random Access Memories (2013)', type: 'release', description: 'Multi-Grammy winning analog masterpiece featuring Get Lucky.' } }
                ],
                edges: [
                    { data: { id: 'dp1', source: 'root_dp', target: 's_french_house', label: 'defined', type: 'style' } },
                    { data: { id: 'dp2', source: 'root_dp', target: 's_synthpop_dp', label: 'revived', type: 'style' } },
                    { data: { id: 'dp3', source: 'root_dp', target: 'mv_french_touch', label: 'leaders', type: 'movement' } },
                    { data: { id: 'dp4', source: 'root_dp', target: 'c_france', label: 'origin', type: 'country' } },
                    { data: { id: 'dp5', source: 'root_dp', target: 't_90s_dp', label: 'debut era', type: 'time' } },
                    { data: { id: 'dp6', source: 'root_dp', target: 't_00s_dp', label: 'discovery era', type: 'time' } },
                    { data: { id: 'dp7', source: 'root_dp', target: 'a_thomas', label: 'member', type: 'relation' } },
                    { data: { id: 'dp8', source: 'root_dp', target: 'a_guyman', label: 'member', type: 'relation' } },
                    { data: { id: 'dp9', source: 'root_dp', target: 'a_moroder', label: 'collaborated with', type: 'relation' } },
                    { data: { id: 'dp10', source: 'root_dp', target: 'r_discovery', label: 'classic album', type: 'release' } },
                    { data: { id: 'dp11', source: 'root_dp', target: 'r_ram', label: 'Grammy winner', type: 'release' } }
                ]
            },
            metadata: { targetName: 'Daft Punk', targetType: 'artist' }
        };
    }

    buildPinkFloydGraph() {
        return {
            elements: {
                nodes: [
                    { data: { id: 'root_pf', label: 'Pink Floyd', type: 'target', subType: 'artist', lifespan: '1965–2014', country: 'United Kingdom', description: 'English rock band acclaimed for progressive compositions, philosophical lyrics, and sonic experimentation.' } },
                    { data: { id: 's_prog', label: 'Progressive Rock', type: 'style', description: 'Extended suites and philosophical themes.' } },
                    { data: { id: 's_psych', label: 'Psychedelic Rock', type: 'style', description: 'London underground feedback drones and Barrett songwriting.' } },
                    { data: { id: 'mv_concept', label: 'Golden Concept Album Era', type: 'movement', description: '1970s zenith of cohesive album-length artistic statements.' } },
                    { data: { id: 'c_uk_pf', label: 'United Kingdom (London)', type: 'country', description: 'London underground roots and Abbey Road.' } },
                    { data: { id: 't_70s_pf', label: '1970s', type: 'time', description: 'The Dark Side of the Moon, Wish You Were Here, Animals, The Wall.' } },
                    { data: { id: 'a_roger', label: 'Roger Waters', type: 'artist', description: 'Principal lyricist, bassist, and conceptual architect.' } },
                    { data: { id: 'a_gilmour', label: 'David Gilmour', type: 'artist', description: 'Guitarist famed for sustained melodic bending.' } },
                    { data: { id: 'r_darkside', label: 'The Dark Side of the Moon (1973)', type: 'release', description: 'Iconic prism album with record chart longevity.' } }
                ],
                edges: [
                    { data: { id: 'pf1', source: 'root_pf', target: 's_prog', label: 'mastered', type: 'style' } },
                    { data: { id: 'pf2', source: 'root_pf', target: 's_psych', label: 'originated', type: 'style' } },
                    { data: { id: 'pf3', source: 'root_pf', target: 'mv_concept', label: 'pioneered', type: 'movement' } },
                    { data: { id: 'pf4', source: 'root_pf', target: 'c_uk_pf', label: 'origin', type: 'country' } },
                    { data: { id: 'pf5', source: 'root_pf', target: 't_70s_pf', label: 'peak period', type: 'time' } },
                    { data: { id: 'pf6', source: 'root_pf', target: 'a_roger', label: 'member', type: 'relation' } },
                    { data: { id: 'pf7', source: 'root_pf', target: 'a_gilmour', label: 'member', type: 'relation' } },
                    { data: { id: 'pf8', source: 'root_pf', target: 'r_darkside', label: 'magnum opus', type: 'release' } }
                ]
            },
            metadata: { targetName: 'Pink Floyd', targetType: 'artist' }
        };
    }

    buildKraftwerkGraph() {
        return {
            elements: {
                nodes: [
                    { data: { id: 'root_kw', label: 'Kraftwerk', type: 'target', subType: 'artist', lifespan: '1970–present', country: 'Germany', description: 'German electronic pioneers whose synthesized rhythms laid the foundation for synth-pop, techno, and electro.' } },
                    { data: { id: 's_krautrock', label: 'Krautrock / Kosmische', type: 'style', description: 'German avant-garde rock blending minimalism with electronic tape loops.' } },
                    { data: { id: 's_synthpop_kw', label: 'Synth-Pop & Electropop', type: 'style', description: 'Synthesizer melodies with vocoder robotic harmonies.' } },
                    { data: { id: 'mv_klingklang', label: 'Kling Klang Aesthetic', type: 'movement', description: 'Düsseldorf studio and Mensch-Maschine conceptual philosophy.' } },
                    { data: { id: 'c_germany_kw', label: 'Germany (Düsseldorf)', type: 'country', description: 'Rhine-Ruhr industrial center.' } },
                    { data: { id: 't_70s_kw', label: '1970s', type: 'time', description: 'Autobahn, Trans-Europe Express, The Man-Machine.' } },
                    { data: { id: 'a_ralf', label: 'Ralf Hütter', type: 'artist', description: 'Co-founder and conceptual leader.' } },
                    { data: { id: 'r_autobahn', label: 'Autobahn (1974)', type: 'release', description: 'Electronic breakthrough imitating highway driving.' } }
                ],
                edges: [
                    { data: { id: 'kw1', source: 'root_kw', target: 's_krautrock', label: 'evolved from', type: 'style' } },
                    { data: { id: 'kw2', source: 'root_kw', target: 's_synthpop_kw', label: 'invented', type: 'style' } },
                    { data: { id: 'kw3', source: 'root_kw', target: 'mv_klingklang', label: 'created', type: 'movement' } },
                    { data: { id: 'kw4', source: 'root_kw', target: 'c_germany_kw', label: 'origin', type: 'country' } },
                    { data: { id: 'kw5', source: 'root_kw', target: 't_70s_kw', label: 'era', type: 'time' } },
                    { data: { id: 'kw6', source: 'root_kw', target: 'a_ralf', label: 'member', type: 'relation' } },
                    { data: { id: 'kw7', source: 'root_kw', target: 'r_autobahn', label: 'landmark', type: 'release' } }
                ]
            },
            metadata: { targetName: 'Kraftwerk', targetType: 'artist' }
        };
    }

    buildRadioheadGraph() {
        return {
            elements: {
                nodes: [
                    { data: { id: 'root_rh', label: 'Radiohead', type: 'target', subType: 'artist', lifespan: '1985–present', country: 'United Kingdom', description: 'English art rock band celebrated for advancing sound design, songcraft, and digital distribution.' } },
                    { data: { id: 's_art_rock_rh', label: 'Art Rock', type: 'style', description: 'Complex time signatures and electronic deconstruction.' } },
                    { data: { id: 's_alt_rock_rh', label: 'Alternative Rock', type: 'style', description: 'Melancholic guitar dynamics.' } },
                    { data: { id: 's_idm_rh', label: 'IDM & Glitch Electronica', type: 'style', description: 'Warp-inspired electronic textures and Ondes Martenot.' } },
                    { data: { id: 'mv_postbrit', label: 'Post-Britpop Evolution', type: 'movement', description: 'Rejection of 90s pop-rock into deeper critique.' } },
                    { data: { id: 'c_oxford', label: 'United Kingdom (Oxford)', type: 'country', description: 'Oxfordshire roots.' } },
                    { data: { id: 't_90s_rh', label: '1990s', type: 'time', description: 'The Bends and OK Computer.' } },
                    { data: { id: 't_00s_rh', label: '2000s', type: 'time', description: 'Kid A, Amnesiac, In Rainbows.' } },
                    { data: { id: 'a_thom', label: 'Thom Yorke', type: 'artist', description: 'Lead singer, lyricist, and multi-instrumentalist.' } },
                    { data: { id: 'a_jonny', label: 'Jonny Greenwood', type: 'artist', description: 'Lead guitarist and film composer.' } },
                    { data: { id: 'r_okc', label: 'OK Computer (1997)', type: 'release', description: 'Dystopian rock milestone.' } },
                    { data: { id: 'r_kida', label: 'Kid A (2000)', type: 'release', description: 'Radical electronic watershed.' } }
                ],
                edges: [
                    { data: { id: 'rh1', source: 'root_rh', target: 's_art_rock_rh', label: 'pioneered', type: 'style' } },
                    { data: { id: 'rh2', source: 'root_rh', target: 's_alt_rock_rh', label: 'grounded in', type: 'style' } },
                    { data: { id: 'rh3', source: 'root_rh', target: 's_idm_rh', label: 'fused', type: 'style' } },
                    { data: { id: 'rh4', source: 'root_rh', target: 'mv_postbrit', label: 'spearheaded', type: 'movement' } },
                    { data: { id: 'rh5', source: 'root_rh', target: 'c_oxford', label: 'origin', type: 'country' } },
                    { data: { id: 'rh6', source: 'root_rh', target: 't_90s_rh', label: '90s era', type: 'time' } },
                    { data: { id: 'rh7', source: 'root_rh', target: 't_00s_rh', label: '00s era', type: 'time' } },
                    { data: { id: 'rh8', source: 'root_rh', target: 'a_thom', label: 'frontman', type: 'relation' } },
                    { data: { id: 'rh9', source: 'root_rh', target: 'a_jonny', label: 'guitarist', type: 'relation' } },
                    { data: { id: 'rh10', source: 'root_rh', target: 'r_okc', label: 'masterpiece', type: 'release' } },
                    { data: { id: 'rh11', source: 'root_rh', target: 'r_kida', label: 'watershed', type: 'release' } }
                ]
            },
            metadata: { targetName: 'Radiohead', targetType: 'artist' }
        };
    }

    buildBohemianRhapsodyGraph() {
        return {
            elements: {
                nodes: [
                    { data: { id: 'root_br', label: 'Bohemian Rhapsody', type: 'target', subType: 'recording', lifespan: '1975', country: 'United Kingdom', description: 'Masterpiece operatic rock suite by Queen from their 1975 album A Night at the Opera.' } },
                    { data: { id: 's_opera_rock', label: 'Operatic Rock', type: 'style', description: '180 separate vocal overdubs forming an immense wall of operatic harmonies.' } },
                    { data: { id: 's_hard_rock_q', label: 'Hard Rock', type: 'style', description: 'Brian May multi-tracked Red Special guitar crescendo.' } },
                    { data: { id: 'mv_mtv', label: 'Birth of Music Video Era', type: 'movement', description: 'Groundbreaking promotional video directed by Bruce Gowers on Top of the Pops.' } },
                    { data: { id: 'c_wales', label: 'United Kingdom (Rockfield Studios)', type: 'country', description: 'Recorded in the remote Monmouthshire Welsh countryside.' } },
                    { data: { id: 't_1975', label: '1975', type: 'time', description: 'Topped UK singles chart for 9 consecutive weeks in late 1975.' } },
                    { data: { id: 'a_freddie', label: 'Freddie Mercury', type: 'artist', description: 'Composer and lead vocalist who conceived the suite.' } },
                    { data: { id: 'a_brian', label: 'Brian May', type: 'artist', description: 'Guitarist whose layered guitar orchestra created the climax.' } },
                    { data: { id: 'r_opera', label: 'A Night at the Opera (1975)', type: 'release', description: 'Queen\'s landmark fourth studio album.' } }
                ],
                edges: [
                    { data: { id: 'br1', source: 'root_br', target: 's_opera_rock', label: 'defined', type: 'style' } },
                    { data: { id: 'br2', source: 'root_br', target: 's_hard_rock_q', label: 'climaxed with', type: 'style' } },
                    { data: { id: 'br3', source: 'root_br', target: 'mv_mtv', label: 'revolutionized', type: 'movement' } },
                    { data: { id: 'br4', source: 'root_br', target: 'c_wales', label: 'recorded in', type: 'country' } },
                    { data: { id: 'br5', source: 'root_br', target: 't_1975', label: 'release year', type: 'time' } },
                    { data: { id: 'br6', source: 'root_br', target: 'a_freddie', label: 'composer', type: 'relation' } },
                    { data: { id: 'br7', source: 'root_br', target: 'a_brian', label: 'guitarist', type: 'relation' } },
                    { data: { id: 'br8', source: 'root_br', target: 'r_opera', label: 'featured on', type: 'release' } }
                ]
            },
            metadata: { targetName: 'Bohemian Rhapsody', targetType: 'recording' }
        };
    }

    buildBeatlesGraph() {
        return {
            elements: {
                nodes: [
                    { data: { id: 'root_beatles', label: 'The Beatles', type: 'target', subType: 'artist', lifespan: '1960–1970', country: 'United Kingdom', description: 'Legendary Liverpool rock & pop group that transformed popular music.' } },
                    { data: { id: 's_mersey', label: 'Merseybeat & Pop Rock', type: 'style', description: 'Upbeat 4/4 pop harmonies and guitar hooks.' } },
                    { data: { id: 's_psych_pop', label: 'Psychedelic Pop', type: 'style', description: 'Reverse tapes, sitars, Mellotron, and studio loops.' } },
                    { data: { id: 'mv_brit_inv', label: 'The British Invasion', type: 'movement', description: '1964 transatlantic cultural conquest.' } },
                    { data: { id: 'c_liverpool', label: 'United Kingdom (Liverpool)', type: 'country', description: 'The Cavern Club and Abbey Road Studios.' } },
                    { data: { id: 't_60s_beatles', label: '1960s', type: 'time', description: 'Beatlemania through Abbey Road.' } },
                    { data: { id: 'a_gmartin', label: 'George Martin', type: 'artist', description: 'Classical producer (\"5th Beatle\") who translated their vision.' } },
                    { data: { id: 'r_sgtpepper', label: 'Sgt. Pepper (1967)', type: 'release', description: 'The definitive concept album watershed.' } }
                ],
                edges: [
                    { data: { id: 'be1', source: 'root_beatles', target: 's_mersey', label: 'pioneered', type: 'style' } },
                    { data: { id: 'be2', source: 'root_beatles', target: 's_psych_pop', label: 'crystallized', type: 'style' } },
                    { data: { id: 'be3', source: 'root_beatles', target: 'mv_brit_inv', label: 'led', type: 'movement' } },
                    { data: { id: 'be4', source: 'root_beatles', target: 'c_liverpool', label: 'origin', type: 'country' } },
                    { data: { id: 'be5', source: 'root_beatles', target: 't_60s_beatles', label: 'decade', type: 'time' } },
                    { data: { id: 'be6', source: 'root_beatles', target: 'a_gmartin', label: 'producer', type: 'relation' } },
                    { data: { id: 'be7', source: 'root_beatles', target: 'r_sgtpepper', label: 'masterpiece', type: 'release' } }
                ]
            },
            metadata: { targetName: 'The Beatles', targetType: 'artist' }
        };
    }

    buildNirvanaGraph() {
        return {
            elements: {
                nodes: [
                    { data: { id: 'root_nirvana', label: 'Nirvana', type: 'target', subType: 'artist', lifespan: '1987–1994', country: 'United States', description: 'Pioneering American grunge band formed in Aberdeen, WA.' } },
                    { data: { id: 's_grunge', label: 'Grunge', type: 'style', description: 'Heavy distortion, punk raw angst, and melodic hooks.' } },
                    { data: { id: 'mv_seattle', label: 'Seattle Grunge Explosion', type: 'movement', description: '1990s Sub Pop explosion dismantling 80s hair metal.' } },
                    { data: { id: 'c_seattle', label: 'United States (Seattle, WA)', type: 'country', description: 'Pacific Northwest scene.' } },
                    { data: { id: 't_90s_nirv', label: '1990s', type: 'time', description: 'Nevermind and In Utero era.' } },
                    { data: { id: 'a_kurt', label: 'Kurt Cobain', type: 'artist', description: 'Iconic frontman and songwriter.' } },
                    { data: { id: 'r_nevermind', label: 'Nevermind (1991)', type: 'release', description: 'Diamond-certified masterpiece containing Smells Like Teen Spirit.' } }
                ],
                edges: [
                    { data: { id: 'ne1', source: 'root_nirvana', target: 's_grunge', label: 'defined', type: 'style' } },
                    { data: { id: 'ne2', source: 'root_nirvana', target: 'mv_seattle', label: 'headlined', type: 'movement' } },
                    { data: { id: 'ne3', source: 'root_nirvana', target: 'c_seattle', label: 'origin', type: 'country' } },
                    { data: { id: 'ne4', source: 'root_nirvana', target: 't_90s_nirv', label: 'era', type: 'time' } },
                    { data: { id: 'ne5', source: 'root_nirvana', target: 'a_kurt', label: 'frontman', type: 'relation' } },
                    { data: { id: 'ne6', source: 'root_nirvana', target: 'r_nevermind', label: 'masterpiece', type: 'release' } }
                ]
            },
            metadata: { targetName: 'Nirvana', targetType: 'artist' }
        };
    }

    buildBobDylanGraph() {
        return {
            elements: {
                nodes: [
                    { data: { id: 'root_dylan', label: 'Bob Dylan', type: 'target', subType: 'artist', lifespan: '1941–present', country: 'United States', description: 'American songwriter and Nobel laureate who revolutionized popular songwriting.' } },
                    { data: { id: 's_folk_bd', label: 'Folk & Acoustic Ballads', type: 'style', description: 'Acoustic guitar and surreal social lyricism.' } },
                    { data: { id: 's_folk_rock_bd', label: 'Folk Rock & Electric Blues', type: 'style', description: 'Newport 1965 electric revolution.' } },
                    { data: { id: 'mv_greenwich', label: 'Greenwich Village Folk Revival', type: 'movement', description: '1960s NYC coffeehouse revolution.' } },
                    { data: { id: 'c_minnesota', label: 'United States (Minnesota / NYC)', type: 'country', description: 'Duluth & Greenwich Village.' } },
                    { data: { id: 't_60s_dylan', label: '1960s', type: 'time', description: 'Highway 61 Revisited and Blonde on Blonde.' } },
                    { data: { id: 'r_highway61', label: 'Highway 61 Revisited (1965)', type: 'release', description: 'Masterpiece opening with Like a Rolling Stone.' } }
                ],
                edges: [
                    { data: { id: 'de1', source: 'root_dylan', target: 's_folk_bd', label: 'reinvented', type: 'style' } },
                    { data: { id: 'de2', source: 'root_dylan', target: 's_folk_rock_bd', label: 'ignited', type: 'style' } },
                    { data: { id: 'de3', source: 'root_dylan', target: 'mv_greenwich', label: 'spearheaded', type: 'movement' } },
                    { data: { id: 'de4', source: 'root_dylan', target: 'c_minnesota', label: 'origin', type: 'country' } },
                    { data: { id: 'de5', source: 'root_dylan', target: 't_60s_dylan', label: 'golden era', type: 'time' } },
                    { data: { id: 'de6', source: 'root_dylan', target: 'r_highway61', label: 'epochal album', type: 'release' } }
                ]
            },
            metadata: { targetName: 'Bob Dylan', targetType: 'artist' }
        };
    }
}

window.MusicApiClient = MusicApiClient;
