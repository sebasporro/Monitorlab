/**
 * Music Network Application Main Controller
 */
(function() {
    'use strict';

    const api = new MusicApiClient();
    let graph = null;
    let selectedNodeData = null;
    let searchDebounceTimer = null;

    // DOM Elements
    const searchInput = document.getElementById('searchInput');
    const searchTypeSelect = document.getElementById('searchTypeSelect');
    const searchSubmitBtn = document.getElementById('searchSubmitBtn');
    const clearSearchBtn = document.getElementById('clearSearchBtn');
    const suggestionsDropdown = document.getElementById('suggestionsDropdown');
    const presetItems = document.getElementById('presetItems');
    const statusText = document.getElementById('statusText');
    const statusStats = document.getElementById('statusStats');
    const loadingOverlay = document.getElementById('loadingOverlay');
    const loadingText = document.getElementById('loadingText');

    // Drawer Elements
    const inspectorDrawer = document.getElementById('inspectorDrawer');
    const drawerTypeBadge = document.getElementById('drawerTypeBadge');
    const drawerTitle = document.getElementById('drawerTitle');
    const drawerSubtitle = document.getElementById('drawerSubtitle');
    const drawerDescription = document.getElementById('drawerDescription');
    const drawerMetaGrid = document.getElementById('drawerMetaGrid');
    const drawerConnectionTags = document.getElementById('drawerConnectionTags');
    const connectedCount = document.getElementById('connectedCount');
    const expandGraphBtn = document.getElementById('expandGraphBtn');
    const drawerMbLink = document.getElementById('drawerMbLink');
    const closeDrawerBtn = document.getElementById('closeDrawerBtn');

    // Initialize Application
    function bootstrap() {
        initGraph();
        bindUIEvents();
        setTimeout(() => {
            loadInitialPreset('preset_bowie');
        }, 50);
    }

    if (document.readyState === 'loading') {
        document.addEventListener('DOMContentLoaded', bootstrap);
    } else {
        bootstrap();
    }

    function initGraph() {
        try {
            graph = new GraphController('cy', handleNodeSelected, handleSelectionCleared);
        } catch (e) {
            console.error('Failed to init GraphController:', e);
        }
    }

    function bindUIEvents() {
        // Search Inputs & Autocomplete
        if (searchInput) {
            searchInput.addEventListener('input', (e) => {
                const query = e.target.value.trim();
                if (clearSearchBtn) clearSearchBtn.style.display = query.length > 0 ? 'block' : 'none';
                
                clearTimeout(searchDebounceTimer);
                if (query.length >= 2) {
                    searchDebounceTimer = setTimeout(() => fetchSuggestions(query), 350);
                } else if (suggestionsDropdown) {
                    suggestionsDropdown.style.display = 'none';
                }
            });

            searchInput.addEventListener('keydown', (e) => {
                if (e.key === 'Enter') {
                    e.preventDefault();
                    if (suggestionsDropdown) suggestionsDropdown.style.display = 'none';
                    performSearch(searchInput.value.trim());
                } else if (e.key === 'Escape' && suggestionsDropdown) {
                    suggestionsDropdown.style.display = 'none';
                }
            });
        }

        if (clearSearchBtn) {
            clearSearchBtn.addEventListener('click', () => {
                if (searchInput) {
                    searchInput.value = '';
                    searchInput.focus();
                }
                clearSearchBtn.style.display = 'none';
                if (suggestionsDropdown) suggestionsDropdown.style.display = 'none';
            });
        }

        if (searchSubmitBtn) {
            searchSubmitBtn.addEventListener('click', () => {
                if (suggestionsDropdown) suggestionsDropdown.style.display = 'none';
                if (searchInput) performSearch(searchInput.value.trim());
            });
        }

        // Close suggestions on outside click
        document.addEventListener('click', (e) => {
            if (suggestionsDropdown && searchInput) {
                if (!searchInput.contains(e.target) && !suggestionsDropdown.contains(e.target)) {
                    suggestionsDropdown.style.display = 'none';
                }
            }
        });

        // Presets Click
        if (presetItems) {
            presetItems.addEventListener('click', (e) => {
                const pill = e.target.closest('.preset-pill');
                if (!pill) return;

                document.querySelectorAll('.preset-pill').forEach(p => p.classList.remove('active'));
                pill.classList.add('active');

                const presetKey = pill.getAttribute('data-preset');
                loadPreset(presetKey, pill.textContent.trim());
            });
        }

        // Dimension Filters
        document.querySelectorAll('.filter-toggle').forEach(label => {
            const checkbox = label.querySelector('input[type="checkbox"]');
            const dimension = label.getAttribute('data-dimension');
            if (checkbox && dimension) {
                checkbox.addEventListener('change', () => {
                    if (graph) {
                        graph.setFilter(dimension, checkbox.checked);
                        updateStats();
                    }
                });
            }
        });

        // Layout Buttons
        document.querySelectorAll('.tool-btn[data-layout]').forEach(btn => {
            btn.addEventListener('click', () => {
                document.querySelectorAll('.tool-btn[data-layout]').forEach(b => b.classList.remove('active'));
                btn.classList.add('active');
                const layout = btn.getAttribute('data-layout');
                if (graph) graph.runLayout(layout);
            });
        });

        // Fit & Zoom Buttons
        const fitBtn = document.getElementById('fitBtn');
        const zoomInBtn = document.getElementById('zoomInBtn');
        const zoomOutBtn = document.getElementById('zoomOutBtn');
        const exportPngBtn = document.getElementById('exportPngBtn');

        if (fitBtn) fitBtn.addEventListener('click', () => graph && graph.fit());
        if (zoomInBtn) zoomInBtn.addEventListener('click', () => graph && graph.zoomIn());
        if (zoomOutBtn) zoomOutBtn.addEventListener('click', () => graph && graph.zoomOut());
        if (exportPngBtn) exportPngBtn.addEventListener('click', () => graph && graph.exportPng());

        // Drawer Close
        if (closeDrawerBtn) {
            closeDrawerBtn.addEventListener('click', () => {
                if (inspectorDrawer) inspectorDrawer.classList.remove('open');
                if (graph) graph.clearHighlight();
            });
        }

        // Expand Graph Button
        if (expandGraphBtn) {
            expandGraphBtn.addEventListener('click', () => {
                if (selectedNodeData) {
                    expandNodeNetwork(selectedNodeData);
                }
            });
        }
    }

    async function fetchSuggestions(query) {
        if (!suggestionsDropdown) return;
        const type = searchTypeSelect ? searchTypeSelect.value : 'all';
        const results = await api.search(query, type, 6);
        if (!results || results.length === 0) {
            suggestionsDropdown.style.display = 'none';
            return;
        }

        suggestionsDropdown.innerHTML = '';
        results.forEach(item => {
            const div = document.createElement('div');
            div.className = 'suggestion-item';
            div.innerHTML = `
                <div class="suggestion-main">
                    <span class="suggestion-title">${escapeHtml(item.name || item.title)}</span>
                    <span class="suggestion-subtitle">${escapeHtml(item.disambiguation || item.artistCredit || item.country || item.lifespan || '')}</span>
                </div>
                <span class="suggestion-tag">${escapeHtml(item.type || 'entry')}</span>
            `;
            div.addEventListener('click', () => {
                if (searchInput) searchInput.value = item.name || item.title;
                suggestionsDropdown.style.display = 'none';
                loadEntity(item.id, item.name || item.title, item.type);
            });
            suggestionsDropdown.appendChild(div);
        });
        suggestionsDropdown.style.display = 'block';
    }

    async function performSearch(query) {
        if (!query) return;
        showLoading(`Searching MusicBrainz for "${query}"...`);
        document.querySelectorAll('.preset-pill').forEach(p => p.classList.remove('active'));
        
        try {
            const type = searchTypeSelect ? searchTypeSelect.value : 'all';
            const network = await api.getNetwork(query, type, 1);
            if (graph) graph.renderGraph(network);
            updateStatusText(`Loaded network for "${query}"`);
            updateStats();
        } catch (err) {
            console.error('Search error, using fallback:', err);
            try {
                const fb = api.clientSideNetworkFallback(query, searchTypeSelect ? searchTypeSelect.value : 'all');
                if (graph) graph.renderGraph(fb);
                updateStatusText(`Loaded "${query}"`);
                updateStats();
            } catch (fbErr) {
                console.error('Fallback error:', fbErr);
                updateStatusText(`Error loading "${query}"`);
            }
        } finally {
            hideLoading();
        }
    }

    async function loadEntity(id, name, type) {
        showLoading(`Building network diagram for "${name}"...`);
        document.querySelectorAll('.preset-pill').forEach(p => p.classList.remove('active'));
        try {
            const network = await api.getNetwork(id, type, 1);
            if (graph) graph.renderGraph(network);
            updateStatusText(`Loaded ${type || 'entity'}: ${name}`);
            updateStats();
        } catch (err) {
            console.error('Entity load error, using fallback:', err);
            try {
                const fb = api.clientSideNetworkFallback(name || id, type);
                if (graph) graph.renderGraph(fb);
                updateStatusText(`Loaded ${type || 'entity'}: ${name}`);
                updateStats();
            } catch (fbErr) {
                console.error('Fallback error:', fbErr);
                updateStatusText(`Failed to load ${name}`);
            }
        } finally {
            hideLoading();
        }
    }

    async function loadPreset(presetKey, title) {
        showLoading(`Loading curated network for ${title}...`);
        try {
            const network = await api.getNetwork(presetKey, 'artist', 1);
            if (graph) graph.renderGraph(network);
            updateStatusText(`Curated network: ${title}`);
            updateStats();
        } catch (err) {
            console.error('Preset load error, using fallback:', err);
            try {
                const fb = api.clientSideNetworkFallback(presetKey, 'artist');
                if (graph) graph.renderGraph(fb);
                updateStatusText(`Curated network: ${title}`);
                updateStats();
            } catch (fbErr) {
                console.error('Preset fallback error:', fbErr);
                updateStatusText(`Failed to load ${title}`);
            }
        } finally {
            hideLoading();
        }
    }

    function loadInitialPreset(presetKey) {
        loadPreset(presetKey, 'David Bowie');
    }

    function handleNodeSelected(data, neighborhood) {
        if (!inspectorDrawer) return;
        selectedNodeData = data;
        const type = data.type || 'node';
        const label = data.label || data.name || data.title || 'Selected Entity';

        if (drawerTypeBadge) {
            drawerTypeBadge.textContent = type.toUpperCase();
            drawerTypeBadge.style.color = getTypeColor(type);
        }

        if (drawerTitle) drawerTitle.textContent = label;
        if (drawerSubtitle) drawerSubtitle.textContent = [data.era || data.lifespan || data.firstReleaseDate || data.year, data.country || data.areaName].filter(Boolean).join(' · ');
        if (drawerDescription) drawerDescription.textContent = data.description || (data.disambiguation ? `MusicBrainz: ${data.disambiguation}` : `Connected ${type} node in the active musical landscape.`);

        // Build Metadata Grid
        if (drawerMetaGrid) {
            drawerMetaGrid.innerHTML = '';
            const metaEntries = [
                ['Type', type],
                ['Category', data.subType || data.primaryType || '—'],
                ['Origin / Area', data.country || data.areaName || '—'],
                ['Timeline', data.lifespan || data.firstReleaseDate || data.era || data.year || '—'],
                ['MusicBrainz ID', data.mbid ? `${data.mbid.substring(0, 8)}...` : 'Synthesized Node']
            ];
            metaEntries.forEach(([k, v]) => {
                if (v && v !== '—') {
                    const item = document.createElement('div');
                    item.className = 'meta-item';
                    item.innerHTML = `<span class="meta-key">${k}</span><span class="meta-val">${escapeHtml(v)}</span>`;
                    drawerMetaGrid.appendChild(item);
                }
            });
        }

        // Connected tags
        if (drawerConnectionTags && neighborhood && graph && graph.cy) {
            drawerConnectionTags.innerHTML = '';
            const neighborNodes = neighborhood.nodes ? neighborhood.nodes().not(`node[id="${data.id}"]`) : [];
            if (connectedCount) connectedCount.textContent = neighborNodes.length || 0;

            if (neighborNodes.forEach) {
                neighborNodes.forEach(n => {
                    const nData = n.data();
                    const tag = document.createElement('span');
                    tag.className = 'connection-tag';
                    tag.textContent = `${nData.label} (${nData.type})`;
                    tag.addEventListener('click', () => {
                        const targetNode = graph.cy.$(`node[id="${nData.id}"]`);
                        targetNode.select();
                        handleNodeSelected(nData, targetNode.neighborhood());
                    });
                    drawerConnectionTags.appendChild(tag);
                });
            }
        }

        // MusicBrainz Link
        if (drawerMbLink) {
            if (data.mbid) {
                let mbType = 'artist';
                if (type === 'release' || data.subType === 'release-group') mbType = 'release-group';
                else if (type === 'recording' || data.subType === 'recording') mbType = 'recording';
                drawerMbLink.href = `https://musicbrainz.org/${mbType}/${data.mbid}`;
                drawerMbLink.style.display = 'inline-flex';
            } else {
                drawerMbLink.href = `https://musicbrainz.org/search?query=${encodeURIComponent(label)}&type=artist`;
                drawerMbLink.style.display = 'inline-flex';
            }
        }

        inspectorDrawer.classList.add('open');
    }

    function handleSelectionCleared() {
        selectedNodeData = null;
        if (inspectorDrawer) inspectorDrawer.classList.remove('open');
    }

    async function expandNodeNetwork(nodeData) {
        if (!nodeData) return;
        const targetId = nodeData.mbid || nodeData.label || nodeData.id;
        const targetType = nodeData.type === 'target' ? (nodeData.subType || 'artist') : nodeData.type;

        showLoading(`Expanding connections for "${nodeData.label}"...`);
        try {
            const subGraph = await api.getNetwork(targetId, targetType, 1);
            if (subGraph && subGraph.elements && graph) {
                graph.expandGraphWithElements(subGraph.elements);
                updateStatusText(`Expanded network with "${nodeData.label}"`);
                updateStats();
            }
        } catch (err) {
            console.error('Failed to expand node:', err);
        } finally {
            hideLoading();
        }
    }

    function updateStats() {
        if (!graph || !statusStats) return;
        const stats = graph.getStats();
        statusStats.textContent = `${stats.nodes} nodes · ${stats.edges} edges`;
    }

    function updateStatusText(txt) {
        if (statusText) statusText.textContent = txt;
    }

    function showLoading(msg) {
        if (loadingText) loadingText.textContent = msg;
        if (loadingOverlay) loadingOverlay.style.display = 'flex';
    }

    function hideLoading() {
        if (loadingOverlay) loadingOverlay.style.display = 'none';
    }

    function getTypeColor(type, alpha = 1) {
        const colors = {
            target: alpha < 1 ? `rgba(2, 132, 199, ${alpha})` : '#0284c7',
            style: alpha < 1 ? `rgba(225, 29, 72, ${alpha})` : '#e11d48',
            movement: alpha < 1 ? `rgba(124, 58, 237, ${alpha})` : '#7c3aed',
            country: alpha < 1 ? `rgba(5, 150, 105, ${alpha})` : '#059669',
            time: alpha < 1 ? `rgba(217, 119, 6, ${alpha})` : '#d97706',
            artist: alpha < 1 ? `rgba(79, 70, 229, ${alpha})` : '#4f46e5',
            release: alpha < 1 ? `rgba(8, 145, 178, ${alpha})` : '#0891b2'
        };
        return colors[type] || (alpha < 1 ? `rgba(100, 116, 139, ${alpha})` : '#64748b');
    }

    function escapeHtml(str) {
        if (!str) return '';
        return String(str)
            .replace(/&/g, '&amp;')
            .replace(/</g, '&lt;')
            .replace(/>/g, '&gt;')
            .replace(/"/g, '&quot;')
            .replace(/'/g, '&#039;');
    }
})();
