/**
 * Cytoscape.js Graph Controller for MusicBrainz Network Explorer
 * Configured for Pure White Minimalist Canvas & High Legibility
 */
class GraphController {
    constructor(containerId, onNodeSelect, onSelectionCleared) {
        this.container = document.getElementById(containerId);
        this.onNodeSelect = onNodeSelect;
        this.onSelectionCleared = onSelectionCleared;
        this.cy = null;
        this.currentLayoutName = 'cose';
        this.activeFilters = {
            style: true,
            movement: true,
            country: true,
            time: true,
            artist: true,
            release: true
        };
        this.init();
    }

    init() {
        if (!window.cytoscape) {
            console.warn('Cytoscape.js is not yet available in window.');
            return;
        }

        try {
            const containerElem = typeof this.container === 'string' ? document.getElementById(this.container) : this.container;
            if (!containerElem) {
                console.error('Container element not found for Cytoscape.');
                return;
            }
            this.container = containerElem;
            this.cy = window.cytoscape({
                container: this.container,
                boxSelectionEnabled: false,
                autounselectify: false,
                selectionType: 'single',
                style: this.getStyleSheet(),
                elements: [],
                layout: { name: 'preset' }
            });

            this.bindEvents();
        } catch (err) {
            console.error('Error initializing Cytoscape instance:', err);
        }
    }

    getStyleSheet() {
        return [
            // Core Node Base — High Legibility & Crisp Typography
            {
                selector: 'node',
                style: {
                    'label': 'data(label)',
                    'font-family': 'Inter, system-ui, sans-serif',
                    'font-size': '13px',
                    'font-weight': '700',
                    'text-valign': 'bottom',
                    'text-margin-y': 8,
                    'color': '#0f172a',
                    'text-outline-color': '#ffffff',
                    'text-outline-width': 3,
                    'text-outline-opacity': 1,
                    'text-max-width': 150,
                    'text-wrap': 'ellipsis',
                    'transition-property': 'background-color, border-color, width, height, opacity',
                    'transition-duration': '0.2s'
                }
            },

            // Central / Target Root Node
            {
                selector: 'node[type="target"]',
                style: {
                    'shape': 'ellipse',
                    'width': 78,
                    'height': 78,
                    'background-color': '#0284c7',
                    'border-width': 4,
                    'border-color': '#0369a1',
                    'font-size': '15px',
                    'font-weight': '800',
                    'color': '#0369a1',
                    'z-index': 20
                }
            },

            // Style / Genre Node (Rose / Red)
            {
                selector: 'node[type="style"]',
                style: {
                    'shape': 'round-rectangle',
                    'width': 44,
                    'height': 44,
                    'background-color': '#e11d48',
                    'border-width': 2.5,
                    'border-color': '#be123c',
                    'corner-radius': 10
                }
            },

            // Movement Node (Purple Hexagon)
            {
                selector: 'node[type="movement"]',
                style: {
                    'shape': 'hexagon',
                    'width': 50,
                    'height': 50,
                    'background-color': '#7c3aed',
                    'border-width': 2.5,
                    'border-color': '#6d28d9'
                }
            },

            // Country / Geography Node (Emerald Green Rectangle)
            {
                selector: 'node[type="country"]',
                style: {
                    'shape': 'rectangle',
                    'width': 44,
                    'height': 44,
                    'background-color': '#059669',
                    'border-width': 2.5,
                    'border-color': '#047857',
                    'corner-radius': 8
                }
            },

            // Time / Era Node (Amber Diamond)
            {
                selector: 'node[type="time"]',
                style: {
                    'shape': 'diamond',
                    'width': 46,
                    'height': 46,
                    'background-color': '#d97706',
                    'border-width': 2.5,
                    'border-color': '#b45309'
                }
            },

            // Relational Artist / Musician Node (Indigo Circle)
            {
                selector: 'node[type="artist"]',
                style: {
                    'shape': 'ellipse',
                    'width': 46,
                    'height': 46,
                    'background-color': '#4f46e5',
                    'border-width': 2.5,
                    'border-color': '#4338ca'
                }
            },

            // Work / Release / Recording Node (Teal Rounded Rectangle)
            {
                selector: 'node[type="release"], node[type="recording"]',
                style: {
                    'shape': 'round-rectangle',
                    'width': 44,
                    'height': 44,
                    'background-color': '#0891b2',
                    'border-width': 2.5,
                    'border-color': '#0e7490',
                    'corner-radius': 12
                }
            },

            // Edge Base Styling — Crisp Contrast on White Canvas
            {
                selector: 'edge',
                style: {
                    'width': 2,
                    'line-color': '#cbd5e1',
                    'curve-style': 'bezier',
                    'target-arrow-shape': 'none',
                    'opacity': 0.85,
                    'label': 'data(label)',
                    'font-family': 'JetBrains Mono, monospace',
                    'font-size': '10px',
                    'font-weight': '600',
                    'color': '#475569',
                    'text-background-opacity': 1,
                    'text-background-color': '#ffffff',
                    'text-background-padding': 3,
                    'text-background-shape': 'roundrectangle',
                    'text-rotation': 'autorotate',
                    'text-opacity': 0.95
                }
            },

            // Edge Dimensional Highlights
            {
                selector: 'edge[type="style"]',
                style: { 'line-color': 'rgba(225, 29, 72, 0.45)' }
            },
            {
                selector: 'edge[type="movement"]',
                style: { 'line-color': 'rgba(124, 58, 237, 0.45)' }
            },
            {
                selector: 'edge[type="country"]',
                style: { 'line-color': 'rgba(5, 150, 105, 0.45)' }
            },
            {
                selector: 'edge[type="time"]',
                style: { 'line-color': 'rgba(217, 119, 6, 0.45)' }
            },
            {
                selector: 'edge[type="relation"]',
                style: { 'line-color': 'rgba(79, 70, 229, 0.45)' }
            },
            {
                selector: 'edge[type="release"]',
                style: { 'line-color': 'rgba(8, 145, 178, 0.45)' }
            },

            // Selected & Hover Highlights
            {
                selector: 'node:selected',
                style: {
                    'border-width': 4.5,
                    'border-color': '#0f172a',
                    'shadow-blur': 18,
                    'shadow-color': 'rgba(2, 132, 199, 0.6)',
                    'shadow-opacity': 0.9
                }
            },
            {
                selector: 'node.highlighted',
                style: {
                    'opacity': 1,
                    'border-width': 3.5,
                    'border-color': '#0284c7'
                }
            },
            {
                selector: 'edge.highlighted',
                style: {
                    'width': 3.5,
                    'line-color': '#0284c7',
                    'opacity': 1,
                    'text-opacity': 1
                }
            },
            {
                selector: '.dimmed',
                style: {
                    'opacity': 0.12,
                    'text-opacity': 0.05
                }
            },
            {
                selector: '.hidden',
                style: {
                    'display': 'none'
                }
            }
        ];
    }

    bindEvents() {
        if (!this.cy) return;

        // Node Tap / Select
        this.cy.on('tap', 'node', (evt) => {
            const node = evt.target;
            this.highlightNeighbors(node);
            if (this.onNodeSelect) {
                this.onNodeSelect(node.data(), node.neighborhood());
            }
        });

        // Background Tap / Clear Selection
        this.cy.on('tap', (evt) => {
            if (evt.target === this.cy) {
                this.clearHighlight();
                if (this.onSelectionCleared) {
                    this.onSelectionCleared();
                }
            }
        });

        // Node Hover
        this.cy.on('mouseover', 'node', (evt) => {
            const node = evt.target;
            if (!this.cy.$('node:selected').length) {
                this.highlightNeighbors(node);
            }
        });

        this.cy.on('mouseout', 'node', () => {
            if (!this.cy.$('node:selected').length) {
                this.clearHighlight();
            }
        });
    }

    highlightNeighbors(node) {
        if (!this.cy) return;
        this.cy.batch(() => {
            const neighborhood = node.neighborhood().add(node);
            this.cy.elements().addClass('dimmed').removeClass('highlighted');
            neighborhood.removeClass('dimmed').addClass('highlighted');
        });
    }

    clearHighlight() {
        if (!this.cy) return;
        this.cy.batch(() => {
            this.cy.elements().removeClass('dimmed').removeClass('highlighted');
        });
    }

    renderGraph(graphData, layoutName = null) {
        if (!this.cy) {
            this.init();
        }
        if (!this.cy) {
            console.error('Cannot render graph: Cytoscape instance not available.');
            return;
        }
        if (!graphData) {
            console.warn('Cannot render graph: empty data payload.');
            return;
        }

        const rawNodes = (graphData.elements && graphData.elements.nodes) || graphData.nodes || [];
        const rawEdges = (graphData.elements && graphData.elements.edges) || graphData.edges || [];

        // Clean & normalize node elements
        const cleanNodes = [];
        const nodeIds = new Set();
        rawNodes.forEach((n, idx) => {
            const data = n.data ? { ...n.data } : { ...n };
            const id = data.id || `node_${idx}`;
            data.id = id;
            data.label = data.label || data.name || data.title || id;
            cleanNodes.push({ group: 'nodes', data });
            nodeIds.add(id);
        });

        // Clean & normalize edge elements (skip dangling edges)
        const cleanEdges = [];
        rawEdges.forEach((e, idx) => {
            const data = e.data ? { ...e.data } : { ...e };
            const id = data.id || `edge_${idx}`;
            data.id = id;
            if (data.source && data.target && nodeIds.has(data.source) && nodeIds.has(data.target)) {
                cleanEdges.push({ group: 'edges', data });
            }
        });

        const targetLayout = layoutName || this.currentLayoutName || 'cose';
        this.currentLayoutName = targetLayout;

        this.cy.resize();
        this.cy.batch(() => {
            this.cy.elements().remove();
            this.cy.add(cleanNodes);
            this.cy.add(cleanEdges);
            this.applyFilters();
        });

        this.runLayout(targetLayout);
    }

    expandGraphWithElements(newElements) {
        if (!this.cy || !newElements) return;
        const newNodes = newElements.nodes || [];
        const newEdges = newElements.edges || [];

        this.cy.batch(() => {
            newNodes.forEach(n => {
                if (!this.cy.getElementById(n.data.id).length) {
                    this.cy.add(n);
                }
            });
            newEdges.forEach(e => {
                if (!this.cy.getElementById(e.data.id).length) {
                    this.cy.add(e);
                }
            });
            this.applyFilters();
        });

        this.runLayout(this.currentLayoutName);
    }

    runLayout(layoutName = 'cose') {
        if (!this.cy) return;
        this.currentLayoutName = layoutName;

        let layoutConfig = {
            animate: true,
            animationDuration: 750,
            animationEasing: 'ease-out-cubic'
        };

        switch (layoutName) {
            case 'concentric':
                layoutConfig = {
                    ...layoutConfig,
                    name: 'concentric',
                    concentric: (node) => (node.data('type') === 'target' ? 10 : (node.data('type') === 'movement' ? 6 : 2)),
                    levelWidth: () => 2,
                    padding: 60,
                    minNodeSpacing: 80
                };
                break;
            case 'circle':
                layoutConfig = {
                    ...layoutConfig,
                    name: 'circle',
                    padding: 60,
                    radius: Math.min(this.container.clientWidth || 700, this.container.clientHeight || 600) * 0.38
                };
                break;
            case 'breadthfirst':
                layoutConfig = {
                    ...layoutConfig,
                    name: 'breadthfirst',
                    directed: false,
                    roots: 'node[type="target"]',
                    padding: 60,
                    spacingFactor: 1.4
                };
                break;
            case 'cose':
            default:
                layoutConfig = {
                    ...layoutConfig,
                    name: 'cose',
                    componentSpacing: 120,
                    nodeRepulsion: 900000,
                    nodeOverlap: 30,
                    idealEdgeLength: 140,
                    edgeElasticity: 100,
                    nestingFactor: 5,
                    gravity: 35,
                    numIter: 1000,
                    padding: 60
                };
                break;
        }

        const layout = this.cy.layout(layoutConfig);
        layout.run();
    }

    setFilter(dimension, isVisible) {
        this.activeFilters[dimension] = isVisible;
        this.applyFilters();
    }

    applyFilters() {
        if (!this.cy) return;
        this.cy.batch(() => {
            this.cy.nodes().forEach(node => {
                const type = node.data('type');
                if (type === 'target') {
                    node.removeClass('hidden');
                    return;
                }
                const visible = this.activeFilters[type] !== false;
                if (visible) {
                    node.removeClass('hidden');
                } else {
                    node.addClass('hidden');
                }
            });

            this.cy.edges().forEach(edge => {
                const sourceVisible = !edge.source().hasClass('hidden');
                const targetVisible = !edge.target().hasClass('hidden');
                if (sourceVisible && targetVisible) {
                    edge.removeClass('hidden');
                } else {
                    edge.addClass('hidden');
                }
            });
        });
    }

    updateTheme() {
        if (!this.cy) return;
        this.cy.style(this.getStyleSheet());
    }

    fit() {
        if (this.cy) {
            this.cy.animate({
                fit: { padding: 60 },
                duration: 400
            });
        }
    }

    zoomIn() {
        if (this.cy) {
            this.cy.zoom({
                level: this.cy.zoom() * 1.25,
                renderedPosition: { x: this.container.clientWidth / 2, y: this.container.clientHeight / 2 }
            });
        }
    }

    zoomOut() {
        if (this.cy) {
            this.cy.zoom({
                level: this.cy.zoom() * 0.8,
                renderedPosition: { x: this.container.clientWidth / 2, y: this.container.clientHeight / 2 }
            });
        }
    }

    exportPng() {
        if (!this.cy) return;
        const pngData = this.cy.png({ full: true, bg: '#ffffff', scale: 2 });
        const a = document.createElement('a');
        a.href = pngData;
        a.download = `music-network-${Date.now()}.png`;
        a.click();
    }

    exportJson() {
        if (!this.cy) return;
        const json = JSON.stringify(this.cy.json(), null, 2);
        const blob = new Blob([json], { type: 'application/json' });
        const url = URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url;
        a.download = `music-network-${Date.now()}.json`;
        a.click();
        URL.revokeObjectURL(url);
    }

    getStats() {
        if (!this.cy) return { nodes: 0, edges: 0 };
        try {
            const visibleNodes = this.cy.nodes().filter(n => !n.hasClass('hidden')).length;
            const visibleEdges = this.cy.edges().filter(e => !e.hasClass('hidden')).length;
            return {
                nodes: visibleNodes,
                edges: visibleEdges
            };
        } catch (e) {
            return {
                nodes: this.cy.nodes().length,
                edges: this.cy.edges().length
            };
        }
    }
}

window.GraphController = GraphController;
