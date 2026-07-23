const NetworkModule = (function () {
    let network = null;
    let nodesDataset = null;
    let edgesDataset = null;
    let allNodes = [];
    let allEdges = [];
    
    // UI Elements
    let container = null;
    let searchInput = null;
    let typeFilter = null;
    let gangFilter = null;
    let profilePanel = null;
    let profileContent = null;
    let statsContainer = null;
    
    // Config for colors
    const colors = {
        suspect: {
            high: '#ff4444', // Red
            medium: '#ff9800', // Orange
            low: '#ffeb3b' // Yellow
        },
        location: '#00d4ff', // Cyan
        edge: {
            co_accused: { color: '#ff4444', dashes: true, width: 2 },
            gang_member: { color: '#ff006e', dashes: false, width: 3 },
            operates_at: { color: '#00d4ff', dashes: [2, 4], width: 1 }
        },
        highlight: '#ffffff',
        font: '#e0e0e0'
    };

    function init() {
        // Initialize UI References
        container = document.getElementById('network-container');
        searchInput = document.getElementById('network-search');
        typeFilter = document.getElementById('network-filter-type');
        gangFilter = document.getElementById('network-filter-gang');
        profilePanel = document.getElementById('network-profile-panel');
        profileContent = document.getElementById('network-profile-content');
        statsContainer = document.getElementById('network-stats');

        if (!container) return;

        // Setup event listeners
        if (searchInput) {
            searchInput.addEventListener('input', debounce(handleSearch, 300));
        }
        if (typeFilter) {
            typeFilter.addEventListener('change', applyFilters);
        }
        if (gangFilter) {
            populateGangFilter();
            gangFilter.addEventListener('change', applyFilters);
        }

        // Initialize Vis Network
        nodesDataset = new vis.DataSet([]);
        edgesDataset = new vis.DataSet([]);
        
        const data = {
            nodes: nodesDataset,
            edges: edgesDataset
        };
        
        const options = {
            nodes: {
                font: {
                    color: colors.font,
                    size: 12,
                    face: 'system-ui, sans-serif'
                },
                borderWidth: 1,
                borderWidthSelected: 2
            },
            edges: {
                smooth: {
                    type: 'continuous',
                    forceDirection: 'none'
                }
            },
            physics: {
                solver: 'barnesHut',
                barnesHut: {
                    gravitationalConstant: -2000,
                    centralGravity: 0.1,
                    springLength: 150,
                    springConstant: 0.04,
                    damping: 0.09,
                    avoidOverlap: 0.1
                },
                stabilization: {
                    iterations: 100
                }
            },
            interaction: {
                hover: true,
                tooltipDelay: 200,
                hideEdgesOnDrag: true
            }
        };

        network = new vis.Network(container, data, options);

        // Network Events
        network.on('click', handleNodeClick);
        network.on('doubleClick', handleNodeDoubleClick);
        
        // Initial load
        update({});
    }
    
    function populateGangFilter() {
        if (!gangFilter || !window.crimeData) return;
        const gangs = window.crimeData.getGangs();
        
        gangs.forEach(gang => {
            const option = document.createElement('option');
            option.value = String(gang.id);
            option.textContent = `Gang ${gang.id} (${gang.members.length} members)`;
            gangFilter.appendChild(option);
        });
    }

    function update(filters) {
        if (!window.crimeData || !network) return;

        const networkData = window.crimeData.networks;
        
        // Process nodes
        allNodes = networkData.nodes.map(node => {
            let processed = {
                id: node.id,
                label: node.label || node.name || 'Unknown',
                title: `<b>${node.name || node.label}</b><br/>Type: ${node.type}`
            };

            if (node.type === 'suspect') {
                const profile = window.crimeData.getSuspectProfile(node.id) || node;
                const riskScore = profile.riskScore || 0;
                let color = colors.suspect.low;
                if (riskScore > 60) color = colors.suspect.high;
                else if (riskScore > 30) color = colors.suspect.medium;

                const incidentCount = profile.incidentIds ? profile.incidentIds.length : (node.incidents || 1);
                
                processed.shape = 'dot';
                processed.color = {
                    background: color,
                    border: '#333',
                    highlight: { background: colors.highlight, border: color },
                    hover: { background: color, border: colors.highlight }
                };
                processed.size = Math.max(10, Math.min(30, 10 + incidentCount * 3));
                processed.title += `<br/>Risk Score: ${riskScore}<br/>Incidents: ${incidentCount}`;
                processed.originalColor = color;
                processed.nodeType = 'suspect';
                processed.gangId = profile.gangId;
            } else if (node.type === 'location') {
                const count = node.count || 1;
                processed.shape = 'square';
                processed.color = {
                    background: colors.location,
                    border: '#222',
                    highlight: { background: colors.highlight, border: colors.location },
                    hover: { background: colors.location, border: colors.highlight }
                };
                processed.size = Math.max(12, Math.min(25, 10 + count * 2));
                processed.title += `<br/>Crimes: ${count}`;
                processed.originalColor = colors.location;
                processed.nodeType = 'location';
            }
            return processed;
        });

        // Process edges - data.js uses 'source'/'target', vis.js needs 'from'/'to'
        allEdges = networkData.edges.map(edge => {
            let processed = {
                from: edge.source,
                to: edge.target,
                type: edge.type,
                title: edge.type.replace(/_/g, ' ')
            };

            const style = colors.edge[edge.type] || { color: '#777', dashes: false, width: 1 };
            processed.color = { color: style.color, highlight: colors.highlight, hover: style.color };
            processed.dashes = style.dashes;
            processed.width = style.width;
            
            return processed;
        });

        applyFilters();
        updateStats();
    }

    function applyFilters() {
        const typeVal = typeFilter ? typeFilter.value : 'all';
        const gangVal = gangFilter ? gangFilter.value : 'all';
        
        let filteredEdges = allEdges;
        if (typeVal !== 'all') {
            filteredEdges = allEdges.filter(e => e.type === typeVal);
        }

        let filteredNodes = allNodes;
        if (gangVal && gangVal !== '' && gangVal !== 'all') {
            // Include nodes in the gang, plus connected nodes
            const gangIdNum = parseInt(gangVal);
            const gangNodes = new Set(allNodes.filter(n => n.gangId === gangIdNum).map(n => n.id));
            const connectedNodes = new Set();
            
            filteredEdges.forEach(e => {
                if (gangNodes.has(e.from) || gangNodes.has(e.to)) {
                    connectedNodes.add(e.from);
                    connectedNodes.add(e.to);
                }
            });
            
            // Union of gang members and their immediate connections
            filteredNodes = allNodes.filter(n => gangNodes.has(n.id) || connectedNodes.has(n.id));
            
            // Further filter edges to only those between the filtered nodes
            const filteredNodeIds = new Set(filteredNodes.map(n => n.id));
            filteredEdges = filteredEdges.filter(e => filteredNodeIds.has(e.from) && filteredNodeIds.has(e.to));
        }

        nodesDataset.clear();
        nodesDataset.add(filteredNodes);
        
        edgesDataset.clear();
        edgesDataset.add(filteredEdges);
    }

    function handleSearch(e) {
        const term = e.target.value.toLowerCase().trim();
        if (!term) {
            // reset highlight
            nodesDataset.update(allNodes.map(n => ({
                id: n.id,
                color: { background: n.originalColor }
            })));
            return;
        }

        const match = allNodes.find(n => n.label.toLowerCase().includes(term));
        if (match) {
            // highlight match and zoom
            nodesDataset.update(allNodes.map(n => {
                if (n.id === match.id) {
                    return { id: n.id, color: { background: colors.highlight, border: n.originalColor }};
                }
                return { id: n.id, color: { background: n.originalColor }};
            }));
            
            network.focus(match.id, {
                scale: 1.5,
                animation: { duration: 1000, easingFunction: 'easeInOutQuad' }
            });
            
            showProfile(match.id);
        }
    }

    function handleNodeClick(params) {
        if (params.nodes.length > 0) {
            const nodeId = params.nodes[0];
            const node = nodesDataset.get(nodeId);
            if (node.nodeType === 'suspect') {
                showProfile(nodeId);
            } else {
                hideProfile();
            }
        } else {
            hideProfile();
        }
    }

    function handleNodeDoubleClick(params) {
        if (params.nodes.length > 0) {
            const nodeId = params.nodes[0];
            network.focus(nodeId, {
                scale: 1.5,
                animation: { duration: 1000, easingFunction: 'easeInOutQuad' }
            });
            
            // Select neighborhood
            const connectedNodes = network.getConnectedNodes(nodeId);
            network.setSelection({ nodes: [nodeId, ...connectedNodes] });
        }
    }

    function showProfile(nodeId) {
        if (!profilePanel || !profileContent || !window.crimeData) return;
        
        const profile = window.crimeData.getSuspectProfile(nodeId);
        if (!profile) return;

        let riskColor = colors.suspect.low;
        if (profile.riskScore > 60) riskColor = colors.suspect.high;
        else if (profile.riskScore > 30) riskColor = colors.suspect.medium;

        const html = `
            <div style="margin-bottom: 15px;">
                <h3 style="margin: 0; color: #fff;">${profile.name}</h3>
                <div style="color: #aaa; font-size: 0.9em;">${profile.gender}, ${profile.age} yrs | ${profile.homeDistrict || 'Unknown District'}</div>
            </div>
            
            <div style="margin-bottom: 15px;">
                <div style="display: flex; justify-content: space-between; margin-bottom: 5px;">
                    <span style="color: #ccc;">Risk Score</span>
                    <span style="color: ${riskColor}; font-weight: bold;">${profile.riskScore}</span>
                </div>
                <div style="width: 100%; background: #333; height: 8px; border-radius: 4px;">
                    <div style="width: ${profile.riskScore}%; background: ${riskColor}; height: 100%; border-radius: 4px;"></div>
                </div>
            </div>

            <div style="margin-bottom: 15px;">
                <div style="color: #ccc; margin-bottom: 5px;">MO Profile</div>
                <div style="color: #fff; font-size: 0.9em;">${profile.moProfile || 'Not specified'}</div>
            </div>

            <div style="margin-bottom: 15px;">
                <div style="color: #ccc; margin-bottom: 5px;">Operating Districts</div>
                <div style="color: #fff; font-size: 0.9em;">${profile.operatingDistricts ? profile.operatingDistricts.join(', ') : 'None'}</div>
            </div>
            
            <div style="margin-bottom: 15px;">
                <div style="color: #ccc; margin-bottom: 5px;">Incidents (${profile.incidentIds ? profile.incidentIds.length : 0})</div>
                <div style="color: #fff; font-size: 0.85em; max-height: 100px; overflow-y: auto;">
                    ${(profile.incidentIds || []).join('<br/>')}
                </div>
            </div>
            
            <div>
                <div style="color: #ccc; margin-bottom: 5px;">Linked Associates</div>
                <div style="color: #fff; font-size: 0.85em;">
                    ${getAssociates(nodeId).join(', ') || 'None found'}
                </div>
            </div>
        `;
        
        profileContent.innerHTML = html;
        profilePanel.style.display = 'block';
    }

    function hideProfile() {
        if (profilePanel) {
            profilePanel.style.display = 'none';
        }
    }

    function getAssociates(nodeId) {
        if (!allEdges) return [];
        const associates = new Set();
        allEdges.forEach(e => {
            if (e.from === nodeId) {
                const node = allNodes.find(n => n.id === e.to);
                if (node && node.nodeType === 'suspect') associates.add(node.label);
            }
            if (e.to === nodeId) {
                const node = allNodes.find(n => n.id === e.from);
                if (node && node.nodeType === 'suspect') associates.add(node.label);
            }
        });
        return Array.from(associates);
    }

    function updateStats() {
        if (!statsContainer || !window.crimeData) return;
        
        const totalNodes = allNodes.length;
        const totalEdges = allEdges.length;
        const gangs = window.crimeData.getGangs().length;
        const repeatOffenders = window.crimeData.getRepeatOffenders().length;
        const avgConn = totalNodes > 0 ? (totalEdges / totalNodes).toFixed(1) : 0;

        statsContainer.innerHTML = `
            <div style="display: flex; gap: 20px; font-size: 0.9em; color: #ccc;">
                <div><strong style="color: #fff;">Nodes:</strong> ${totalNodes}</div>
                <div><strong style="color: #fff;">Edges:</strong> ${totalEdges}</div>
                <div><strong style="color: #fff;">Gangs:</strong> ${gangs}</div>
                <div><strong style="color: #fff;">Repeat Offenders:</strong> ${repeatOffenders}</div>
                <div><strong style="color: #fff;">Avg Connections:</strong> ${avgConn}</div>
            </div>
        `;
    }

    function debounce(func, wait) {
        let timeout;
        return function executedFunction(...args) {
            const later = () => {
                clearTimeout(timeout);
                func(...args);
            };
            clearTimeout(timeout);
            timeout = setTimeout(later, wait);
        };
    }

    function destroy() {
        if (network) {
            network.destroy();
            network = null;
        }
        if (searchInput) {
            const newSearch = searchInput.cloneNode(true);
            searchInput.parentNode.replaceChild(newSearch, searchInput);
            searchInput = newSearch;
        }
    }

    return {
        init,
        update,
        destroy
    };
})();

// Automatically assign to window object
if (typeof window !== 'undefined') {
    window.NetworkModule = NetworkModule;
}
