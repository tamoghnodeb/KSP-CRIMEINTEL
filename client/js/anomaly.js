// Anomaly Detection Dashboard Module
window.AnomalyModule = (function() {
    let deviationChart = null;
    let timelineChart = null;
    let heatmapChart = null;
    
    let anomaliesData = [];
    let filteredAnomalies = [];
    
    let currentSeverityFilter = 'all';
    let currentTypeFilter = 'all';
    
    const colors = {
        bg: '#0a0e17',
        card: '#0f1423',
        cyan: '#00d4ff',
        magenta: '#ff006e',
        amber: '#ffd60a',
        emerald: '#00e676',
        red: '#ff4444',
        text: '#e8eaf0',
        grid: 'rgba(255,255,255,0.04)'
    };
    
    function init() {
        // Setup event listeners for filters
        const sevFilter = document.getElementById('anomaly-severity-filter');
        if (sevFilter) {
            sevFilter.addEventListener('change', (e) => {
                currentSeverityFilter = e.target.value ? e.target.value.toLowerCase() : 'all';
                applyLocalFiltersAndRender();
            });
        }
        
        const typeFilter = document.getElementById('anomaly-type-filter');
        if (typeFilter) {
            typeFilter.addEventListener('change', (e) => {
                currentTypeFilter = e.target.value ? e.target.value.toLowerCase() : 'all';
                applyLocalFiltersAndRender();
            });
        }
        
        // Enable basic header sorting if possible
        const table = document.getElementById('anomaly-table-body');
        if (table && table.parentElement) {
            const headers = table.parentElement.querySelectorAll('th');
            headers.forEach((th, idx) => {
                th.style.cursor = 'pointer';
                th.addEventListener('click', () => {
                    // Reverse the array as a simple toggle for now
                    filteredAnomalies.reverse();
                    renderTable();
                });
            });
        }
        
        update({});
    }
    
    function update(filters) {
        if (typeof Analytics === 'undefined' || typeof crimeData === 'undefined') return;
        
        // Fetch anomalies
        anomaliesData = Analytics.detectAnomalies(crimeData) || [];
        
        // Pre-process anomalies
        anomaliesData.forEach(a => {
            // Calculate deviation if missing
            if (a.deviation === undefined) {
                if (a.expected > 0) {
                    a.deviation = ((a.actual - a.expected) / a.expected) * 100;
                } else {
                    a.deviation = a.actual > 0 ? 100 : 0;
                }
            }
            // Assign type if missing based on description keywords
            if (!a.type) {
                const desc = (a.description || '').toLowerCase();
                a.type = (desc.includes('month') || desc.includes('spike') || desc.includes('trend')) ? 'temporal' : 'spatial';
            }
        });
        
        applyLocalFiltersAndRender();
        renderTimeline(filters);
    }
    
    function applyLocalFiltersAndRender() {
        filteredAnomalies = anomaliesData.filter(a => {
            const matchSev = currentSeverityFilter === 'all' || (a.severity || '').toLowerCase() === currentSeverityFilter;
            const matchType = currentTypeFilter === 'all' || (a.type || '').toLowerCase() === currentTypeFilter;
            return matchSev && matchType;
        });
        
        // Default sort by absolute z-score descending
        filteredAnomalies.sort((a, b) => Math.abs(b.zScore || 0) - Math.abs(a.zScore || 0));
        
        renderSummaryCards();
        renderDeviationChart();
        renderHeatmap();
        renderTable();
        renderInsights();
    }
    
    function renderSummaryCards() {
        const container = document.getElementById('anomaly-summary-cards');
        if (!container) return;
        
        const total = filteredAnomalies.length;
        const critical = filteredAnomalies.filter(a => (a.severity||'').toLowerCase() === 'critical').length;
        const spatial = filteredAnomalies.filter(a => (a.type||'').toLowerCase() === 'spatial').length;
        const temporal = filteredAnomalies.filter(a => (a.type||'').toLowerCase() === 'temporal').length;
        
        container.innerHTML = `
            <div style="background: ${colors.card}; padding: 20px; border-radius: 8px; border: 1px solid rgba(255,255,255,0.05);">
                <div style="color: #8b949e; font-size: 0.9rem; margin-bottom: 8px;">Total Anomalies</div>
                <div style="color: ${colors.text}; font-size: 2rem; font-weight: bold;">${total}</div>
            </div>
            <div style="background: ${colors.card}; padding: 20px; border-radius: 8px; border: 1px solid rgba(255,255,255,0.05);">
                <div style="color: #8b949e; font-size: 0.9rem; margin-bottom: 8px;">Critical Anomalies</div>
                <div style="color: ${colors.red}; font-size: 2rem; font-weight: bold;">${critical}</div>
            </div>
            <div style="background: ${colors.card}; padding: 20px; border-radius: 8px; border: 1px solid rgba(255,255,255,0.05);">
                <div style="color: #8b949e; font-size: 0.9rem; margin-bottom: 8px;">Spatial Anomalies</div>
                <div style="color: ${colors.cyan}; font-size: 2rem; font-weight: bold;">${spatial}</div>
            </div>
            <div style="background: ${colors.card}; padding: 20px; border-radius: 8px; border: 1px solid rgba(255,255,255,0.05);">
                <div style="color: #8b949e; font-size: 0.9rem; margin-bottom: 8px;">Temporal Anomalies</div>
                <div style="color: ${colors.amber}; font-size: 2rem; font-weight: bold;">${temporal}</div>
            </div>
        `;
    }
    
    function getCommonChartOptions() {
        return {
            chart: { background: 'transparent', toolbar: { show: false }, animations: { enabled: true } },
            theme: { mode: 'dark' },
            tooltip: { theme: 'dark' },
            grid: { borderColor: colors.grid, strokeDashArray: 4 }
        };
    }

    function renderDeviationChart() {
        const devContainer = document.getElementById('anomaly-deviation-chart');
        if (!devContainer) return;
        
        const top = [...filteredAnomalies].sort((a,b) => Math.abs(b.deviation) - Math.abs(a.deviation)).slice(0, 15);
        
        const categories = top.map(a => {
            const dist = a.districtName || 'N/A';
            const ctype = a.crimeType || 'All';
            return dist + ' - ' + ctype;
        });
        const data = top.map(a => parseFloat(a.deviation.toFixed(2)));
        
        const devOptions = {
            ...getCommonChartOptions(),
            chart: { type: 'bar', height: 400, background: 'transparent', toolbar: {show: false} },
            plotOptions: {
                bar: {
                    horizontal: true,
                    colors: {
                        ranges: [
                            { from: -10000, to: -0.01, color: colors.emerald },
                            { from: 0.01, to: 10000, color: colors.red }
                        ]
                    }
                }
            },
            dataLabels: { enabled: false },
            series: [{ name: 'Deviation %', data }],
            xaxis: {
                categories,
                labels: { style: { colors: colors.text } },
                title: { text: 'Deviation (%)', style: { color: colors.text } }
            },
            yaxis: {
                labels: { style: { colors: colors.text, maxWidth: 150 } }
            }
        };

        if (deviationChart) deviationChart.destroy();
        deviationChart = new ApexCharts(devContainer, devOptions);
        deviationChart.render();
    }
    
    function renderTimeline(filters) {
        const timeContainer = document.getElementById('anomaly-timeline-chart');
        if (!timeContainer || typeof crimeData === 'undefined') return;
        
        const trendData = crimeData.getMonthlyTrend(filters || {});
        if (!trendData || trendData.length === 0) return;
        
        const categories = trendData.map(d => d.month);
        const lineData = trendData.map(d => d.count);
        
        const tempAnomalies = filteredAnomalies.filter(a => a.type === 'temporal');
        const scatterData = [];
        const annotations = [];
        
        trendData.forEach(d => {
            const anom = tempAnomalies.find(a => 
                (a.month === d.month) || 
                (a.description && a.description.includes(d.month))
            );
            if (anom) {
                scatterData.push(d.count);
                annotations.push({
                    x: d.month,
                    strokeDashArray: 0,
                    borderColor: colors.red,
                    label: {
                        borderColor: colors.red,
                        style: { color: '#fff', background: colors.red },
                        text: 'Anomaly'
                    }
                });
            } else {
                scatterData.push(null);
            }
        });
        
        const timeOptions = {
            ...getCommonChartOptions(),
            chart: { type: 'line', height: 350, background: 'transparent' },
            series: [
                { name: 'Trend', type: 'line', data: lineData },
                { name: 'Anomalies', type: 'scatter', data: scatterData }
            ],
            stroke: { width: [3, 0], curve: 'smooth' },
            colors: [colors.cyan, colors.red],
            markers: { size: [0, 6] },
            xaxis: {
                categories,
                labels: { style: { colors: colors.text } }
            },
            yaxis: {
                labels: { style: { colors: colors.text } }
            },
            annotations: { xaxis: annotations }
        };

        if (timelineChart) timelineChart.destroy();
        timelineChart = new ApexCharts(timeContainer, timeOptions);
        timelineChart.render();
    }
    
    function renderHeatmap() {
        const heatContainer = document.getElementById('anomaly-heatmap-chart');
        if (!heatContainer) return;
        
        const districtScores = {};
        filteredAnomalies.forEach(a => {
            if (!a.districtName || !a.crimeType) return;
            if (!districtScores[a.districtName]) districtScores[a.districtName] = {};
            // Favor the most extreme z-score if multiple exist
            const existingScore = districtScores[a.districtName][a.crimeType];
            const newScore = a.zScore || (a.deviation / 10);
            if (existingScore === undefined || Math.abs(newScore) > Math.abs(existingScore)) {
                districtScores[a.districtName][a.crimeType] = newScore;
            }
        });
        
        const districts = Object.keys(districtScores).slice(0, 10);
        let series = [];
        let crimeTypes = [];
        
        if (districts.length > 0) {
            const crimeTypesSet = new Set();
            districts.forEach(d => {
                Object.keys(districtScores[d]).forEach(c => crimeTypesSet.add(c));
            });
            crimeTypes = Array.from(crimeTypesSet).slice(0, 10);
            
            series = districts.map(d => {
                const data = crimeTypes.map(c => {
                    return {
                        x: c,
                        y: parseFloat((districtScores[d][c] || 0).toFixed(2))
                    };
                });
                return { name: d, data };
            });
        }
        
        const heatOptions = {
            ...getCommonChartOptions(),
            chart: { type: 'heatmap', height: 400, background: 'transparent' },
            series: series,
            plotOptions: {
                heatmap: {
                    shadeIntensity: 0.5,
                    useFillColorAsStroke: false,
                    colorScale: {
                        ranges: [
                            { from: -10, to: -1.5, color: colors.emerald, name: 'Below Avg' },
                            { from: -1.5, to: 1.5, color: '#1e293b', name: 'Normal' },
                            { from: 1.5, to: 10, color: colors.red, name: 'Above Avg' }
                        ]
                    }
                }
            },
            dataLabels: { enabled: false },
            xaxis: { labels: { style: { colors: colors.text }, trim: true, hideOverlappingLabels: false } },
            yaxis: { labels: { style: { colors: colors.text } } }
        };

        if (heatmapChart) heatmapChart.destroy();
        heatmapChart = new ApexCharts(heatContainer, heatOptions);
        heatmapChart.render();
    }
    
    function renderTable() {
        const tbody = document.getElementById('anomaly-table-body');
        if (!tbody) return;
        
        if (filteredAnomalies.length === 0) {
            tbody.innerHTML = `<tr><td colspan="8" style="text-align: center; padding: 20px; color: #8b949e;">No anomalies detected matching current filters.</td></tr>`;
            return;
        }
        
        tbody.innerHTML = filteredAnomalies.map(a => {
            let badgeColor = colors.emerald;
            let sev = (a.severity || 'low').toLowerCase();
            if (sev === 'critical') badgeColor = colors.red;
            else if (sev === 'high') badgeColor = colors.magenta;
            else if (sev === 'medium') badgeColor = colors.amber;
            
            const dirColor = a.direction === 'above' ? colors.red : colors.emerald;
            const dirIcon = a.direction === 'above' ? '↑' : '↓';
            const devValue = a.deviation !== undefined ? a.deviation.toFixed(1) : '0.0';
            const zValue = a.zScore !== undefined ? a.zScore.toFixed(2) : '-';
            const actValue = a.actual !== undefined ? Math.round(a.actual) : '-';
            const expValue = a.expected !== undefined ? Math.round(a.expected) : '-';
            
            return `
                <tr style="border-bottom: 1px solid ${colors.grid};">
                    <td style="padding: 12px 10px;">
                        <span style="background: ${badgeColor}20; color: ${badgeColor}; padding: 4px 10px; border-radius: 12px; font-size: 0.8rem; font-weight: 500; text-transform: capitalize;">
                            ${a.severity || 'Unknown'}
                        </span>
                    </td>
                    <td style="padding: 12px 10px; color: ${colors.text};">${a.districtName || '-'}</td>
                    <td style="padding: 12px 10px; color: ${colors.text};">${a.crimeType || '-'}</td>
                    <td style="padding: 12px 10px; color: #8b949e;">${expValue}</td>
                    <td style="padding: 12px 10px; color: ${colors.text}; font-weight: bold;">${actValue}</td>
                    <td style="padding: 12px 10px; color: ${dirColor};">${a.deviation > 0 ? '+' : ''}${devValue}%</td>
                    <td style="padding: 12px 10px; color: ${colors.text};">${zValue}</td>
                    <td style="padding: 12px 10px; color: ${dirColor}; font-weight: bold;">${dirIcon} ${a.direction || '-'}</td>
                </tr>
            `;
        }).join('');
    }
    
    function renderInsights() {
        const container = document.getElementById('anomaly-insights');
        if (!container) return;
        
        if (filteredAnomalies.length === 0) {
            container.innerHTML = `<div style="color: #8b949e; padding: 15px;">No pattern insights available for current selection.</div>`;
            return;
        }
        
        const criticals = filteredAnomalies.filter(a => (a.severity||'').toLowerCase() === 'critical');
        const topCritical = criticals.length > 0 ? criticals[0] : filteredAnomalies[0];
        
        const distCount = {};
        let topDistrict = { name: '-', count: 0 };
        filteredAnomalies.forEach(a => {
            if (!a.districtName) return;
            distCount[a.districtName] = (distCount[a.districtName] || 0) + 1;
            if (distCount[a.districtName] > topDistrict.count) {
                topDistrict = { name: a.districtName, count: distCount[a.districtName] };
            }
        });
        
        const crimeCount = {};
        let topCrime = { name: '-', count: 0 };
        filteredAnomalies.forEach(a => {
            if (!a.crimeType) return;
            crimeCount[a.crimeType] = (crimeCount[a.crimeType] || 0) + 1;
            if (crimeCount[a.crimeType] > topCrime.count) {
                topCrime = { name: a.crimeType, count: crimeCount[a.crimeType] };
            }
        });
        
        container.innerHTML = `
            <div style="display: grid; grid-template-columns: repeat(auto-fit, minmax(280px, 1fr)); gap: 20px;">
                <div style="background: ${colors.card}; padding: 20px; border-radius: 8px; border-left: 4px solid ${colors.red};">
                    <h4 style="color: #8b949e; margin: 0 0 10px 0; font-size: 0.9rem; text-transform: uppercase; letter-spacing: 0.5px;">Top Critical Anomaly</h4>
                    <div style="color: ${colors.text}; font-size: 1.1rem; margin-bottom: 8px;">
                        ${topCritical.districtName || '-'} - ${topCritical.crimeType || '-'} 
                        <span style="color: ${colors.red}; font-size: 0.9rem; margin-left: 5px;">(${topCritical.deviation > 0 ? '+' : ''}${topCritical.deviation !== undefined ? topCritical.deviation.toFixed(1) : 0}%)</span>
                    </div>
                    <div style="color: #8b949e; font-size: 0.9rem; line-height: 1.4;">
                        ${topCritical.description || `Expected ${Math.round(topCritical.expected)}, but observed ${Math.round(topCritical.actual)}.`}
                    </div>
                </div>
                
                <div style="background: ${colors.card}; padding: 20px; border-radius: 8px; border-left: 4px solid ${colors.amber};">
                    <h4 style="color: #8b949e; margin: 0 0 10px 0; font-size: 0.9rem; text-transform: uppercase; letter-spacing: 0.5px;">Most Anomalous District</h4>
                    <div style="color: ${colors.text}; font-size: 1.1rem; margin-bottom: 8px;">
                        ${topDistrict.name}
                    </div>
                    <div style="color: #8b949e; font-size: 0.9rem; line-height: 1.4;">
                        Exhibits ${topDistrict.count} distinct anomalous patterns across multiple crime types.
                    </div>
                </div>
                
                <div style="background: ${colors.card}; padding: 20px; border-radius: 8px; border-left: 4px solid ${colors.cyan};">
                    <h4 style="color: #8b949e; margin: 0 0 10px 0; font-size: 0.9rem; text-transform: uppercase; letter-spacing: 0.5px;">Most Anomalous Crime Type</h4>
                    <div style="color: ${colors.text}; font-size: 1.1rem; margin-bottom: 8px;">
                        ${topCrime.name}
                    </div>
                    <div style="color: #8b949e; font-size: 0.9rem; line-height: 1.4;">
                        Flagged ${topCrime.count} times as an anomaly across all selected districts.
                    </div>
                </div>
            </div>
        `;
    }
    
    function destroy() {
        if (deviationChart) { deviationChart.destroy(); deviationChart = null; }
        if (timelineChart) { timelineChart.destroy(); timelineChart = null; }
        if (heatmapChart) { heatmapChart.destroy(); heatmapChart = null; }
    }
    
    return {
        init,
        update,
        destroy
    };
})();
