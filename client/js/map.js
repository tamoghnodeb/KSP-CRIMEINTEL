const MapModule = (function () {
    let map = null;
    let currentView = 'heatmap'; // 'heatmap', 'markers', 'choropleth'
    let heatLayer = null;
    let markersLayer = null;
    let choroplethLayer = null;
    let pulseLayer = null;
    
    let drillCharts = [];
    let currentFilters = {};

    function init() {
        // Initialize Map
        const mapContainer = document.getElementById('map-container');
        if (!mapContainer) return;
        
        map = L.map('map-container').setView([15.3173, 75.7139], 7);
        
        L.tileLayer('https://{s}.basemaps.cartocdn.com/dark_all/{z}/{x}/{y}{r}.png', {
            attribution: '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors &copy; <a href="https://carto.com/attributions">CARTO</a>',
            subdomains: 'abcd',
            maxZoom: 20
        }).addTo(map);

        // Layer groups
        markersLayer = L.layerGroup().addTo(map);
        choroplethLayer = L.layerGroup().addTo(map);
        pulseLayer = L.layerGroup().addTo(map);
        
        bindEvents();
        update({}); // Initial load
    }

    function bindEvents() {
        const timeSlider = document.getElementById('map-time-slider');
        const timeLabel = document.getElementById('map-time-label');
        const crimeFilter = document.getElementById('map-crime-filter');
        const viewToggleBtns = document.querySelectorAll('#map-view-toggle button');
        const drillCloseBtn = document.getElementById('map-drill-close');
        
        if (timeSlider && timeLabel) {
            timeSlider.addEventListener('input', (e) => {
                const hour = parseInt(e.target.value);
                timeLabel.textContent = hour < 0 ? 'All Hours' : `${String(hour).padStart(2,'0')}:00 - ${String((hour+1)%24).padStart(2,'0')}:00`;
                currentFilters.hour = hour < 0 ? null : hour;
                renderCurrentView();
            });
        }
        
        if (crimeFilter) {
            // Populate crime filter options
            crimeFilter.innerHTML = '<option value="">All Crime Types</option>' +
                window.crimeData.crimeTypes.map(ct => `<option value="${ct.id}">${ct.name}</option>`).join('');
            crimeFilter.addEventListener('change', (e) => {
                const val = e.target.value;
                currentFilters.crimeTypeId = val ? parseInt(val) : null;
                renderCurrentView();
            });
        }
        
        if (viewToggleBtns.length > 0) {
            viewToggleBtns.forEach(btn => {
                btn.addEventListener('click', (e) => {
                    viewToggleBtns.forEach(b => b.classList.remove('active'));
                    e.target.classList.add('active');
                    currentView = e.target.dataset.view;
                    renderCurrentView();
                });
            });
        }
        
        if (drillCloseBtn) {
            drillCloseBtn.addEventListener('click', closeDrillPanel);
        }
    }

    function update(filters = {}) {
        currentFilters = { ...currentFilters, ...filters };
        renderCurrentView();
    }
    
    function renderCurrentView() {
        clearLayers();
        
        if (currentView === 'heatmap') {
            renderHeatmap();
        } else if (currentView === 'markers') {
            renderMarkers();
        } else if (currentView === 'choropleth') {
            renderChoropleth();
        }
        
        renderHotspots();
    }
    
    function clearLayers() {
        if (heatLayer && map.hasLayer(heatLayer)) {
            map.removeLayer(heatLayer);
            heatLayer = null;
        }
        markersLayer.clearLayers();
        choroplethLayer.clearLayers();
        pulseLayer.clearLayers();
    }

    function renderHeatmap() {
        if (typeof L.heatLayer === 'undefined') {
            console.warn('leaflet-heat.js is required for heatmap view');
            return;
        }
        
        // getHeatmapData returns [[lat, lng, intensity], ...] arrays directly
        let filters = {};
        if (currentFilters.crimeTypeId) filters.crimeTypeId = currentFilters.crimeTypeId;
        const heatData = window.crimeData.getHeatmapData(filters);
        
        // Filter by hour if set
        let points = heatData;
        if (currentFilters.hour !== null && currentFilters.hour !== undefined) {
            const hourIncidents = window.crimeData.getIncidents(filters).filter(i => i.hour === currentFilters.hour);
            points = hourIncidents.map(i => [i.lat, i.lng, i.severity / 10]);
        }
        
        heatLayer = L.heatLayer(points, {
            radius: 22,
            blur: 18,
            maxZoom: 17,
            gradient: {0.2: '#0000ff', 0.4: '#00d4ff', 0.6: '#00e676', 0.8: '#ffd60a', 1.0: '#ff4444'}
        }).addTo(map);
    }

    function renderMarkers() {
        const districtStats = window.crimeData.getDistrictStats();
        
        districtStats.forEach(ds => {
            const district = window.crimeData.districts.find(d => d.id === ds.districtId);
            if (!district) return;
            
            const count = ds.totalCrimes;
            let colorClass = 'marker-green';
            if (count > 500) colorClass = 'marker-red';
            else if (count > 200) colorClass = 'marker-yellow';
            
            const crimeTypeDist = window.crimeData.getCrimeTypeDistribution({ districtId: district.id });
            const topCrime = crimeTypeDist.length > 0 ? crimeTypeDist[0].type : 'N/A';
            const breakdownStr = crimeTypeDist.map(c => `${c.type}: ${c.count}`).join('&#10;');
            
            const iconHtml = `<div class="district-marker-container" title="Total Registered Cases: ${count}&#10;&#10;Crime Breakdown:&#10;${breakdownStr}">
                <div class="district-marker ${colorClass}">
                    <span class="count">${count}</span>
                </div>
                <div class="district-top-crime">
                    Top: ${topCrime}
                </div>
            </div>`;
            
            const icon = L.divIcon({
                html: iconHtml,
                className: 'custom-div-icon',
                iconSize: [80, 60],
                iconAnchor: [40, 20]
            });
            
            const marker = L.marker([district.lat, district.lng], { icon: icon });
            marker.on('click', () => openDrillPanel(district.id, district.name));
            markersLayer.addLayer(marker);
        });
    }

    function renderChoropleth() {
        const districtStats = window.crimeData.getDistrictStats();
        let maxRate = 1;
        districtStats.forEach(d => {
            if (d.crimeRate > maxRate) maxRate = d.crimeRate;
        });

        districtStats.forEach(ds => {
            const district = window.crimeData.districts.find(d => d.id === ds.districtId);
            if (!district) return;
            
            const radius = Math.max(10, (ds.crimeRate / maxRate) * 40);
            let color = '#00e676';
            if (ds.crimeRate > maxRate * 0.7) color = '#ff4444';
            else if (ds.crimeRate > maxRate * 0.4) color = '#ffd60a';
            
            const circle = L.circleMarker([district.lat, district.lng], {
                radius: radius,
                fillColor: color,
                color: color,
                weight: 1,
                opacity: 0.8,
                fillOpacity: 0.5
            });
            
            circle.bindTooltip(`${district.name}: ${ds.crimeRate.toFixed(2)} rate`);
            circle.on('click', () => openDrillPanel(district.id, district.name));
            choroplethLayer.addLayer(circle);
        });
    }

    function renderHotspots() {
        const topHotspots = window.crimeData.getTopHotspots(5);
        
        topHotspots.forEach(hs => {
            const iconHtml = `<div class="pulse-marker critical"></div>`;
            const icon = L.divIcon({
                html: iconHtml,
                className: 'pulse-icon',
                iconSize: [20, 20],
                iconAnchor: [10, 10]
            });
            
            const marker = L.marker([hs.lat, hs.lng], { icon: icon, interactive: false });
            pulseLayer.addLayer(marker);
        });
    }

    function openDrillPanel(districtId, districtName) {
        const panel = document.getElementById('map-drill-panel');
        const content = document.getElementById('map-drill-content');
        if (!panel || !content) return;
        
        // Clean up previous charts
        drillCharts.forEach(chart => chart.destroy());
        drillCharts = [];
        
        const districtStats = window.crimeData.getDistrictStats().find(d => d.districtId === districtId);
        if (!districtStats) return;
        
        const crimeTypeDist = window.crimeData.getCrimeTypeDistribution({ districtId });
        const monthlyTrend = window.crimeData.getMonthlyTrend({ districtId });
        
        const topTypes = crimeTypeDist.slice(0, 3);
        
        let html = `
            <div class="drill-header">
                <h3>${districtName} Analytics</h3>
            </div>
            <div class="drill-stats">
                <div class="stat-item">
                    <span class="label">Total Crimes</span>
                    <span class="value">${districtStats.totalCrimes}</span>
                </div>
                <div class="stat-item">
                    <span class="label">Crime Rate</span>
                    <span class="value">${districtStats.crimeRate.toFixed(2)}</span>
                </div>
                <div class="stat-item">
                    <span class="label">Clearance</span>
                    <span class="value">${districtStats.clearanceRate}%</span>
                </div>
            </div>
            <div style="margin-top:12px;">
                <div>
                    <h4 style="color:#8892a4;font-size:12px;margin-bottom:8px;">Crime Types</h4>
                    <div id="drill-donut-chart"></div>
                </div>
                <div style="margin-top:12px;">
                    <h4 style="color:#8892a4;font-size:12px;margin-bottom:8px;">Monthly Trend</h4>
                    <div id="drill-line-chart"></div>
                </div>
            </div>
            <div class="drill-top-crimes">
                <h4>Top Concerns</h4>
                <ul>
                    ${topTypes.map(t => `<li>${t.type}: ${t.count}</li>`).join('')}
                </ul>
            </div>
        `;
        
        content.innerHTML = html;
        panel.style.display = 'block';
        
        // Render Donut Chart
        if (document.getElementById('drill-donut-chart')) {
            const donutOptions = {
                series: crimeTypeDist.map(d => d.count),
                labels: crimeTypeDist.map(d => d.type),
                chart: { type: 'donut', height: 180, background: 'transparent' },
                theme: { mode: 'dark' },
                dataLabels: { enabled: false },
                legend: { show: false },
                stroke: { show: false },
                colors: ['#ff006e', '#00d4ff', '#ffd60a', '#00e676', '#ff4444']
            };
            const donutChart = new ApexCharts(document.querySelector("#drill-donut-chart"), donutOptions);
            donutChart.render();
            drillCharts.push(donutChart);
        }
        
        // Render Line Chart
        if (document.getElementById('drill-line-chart')) {
            const lineOptions = {
                series: [{ name: 'Incidents', data: monthlyTrend.map(d => d.count) }],
                chart: { type: 'area', height: 180, background: 'transparent', toolbar: {show: false} },
                theme: { mode: 'dark' },
                xaxis: { categories: monthlyTrend.map(d => d.month), labels: {show: false} },
                yaxis: { labels: {show: false} },
                dataLabels: { enabled: false },
                stroke: { curve: 'smooth', width: 2 },
                colors: ['#00d4ff'],
                fill: {
                    type: 'gradient',
                    gradient: { shadeIntensity: 1, opacityFrom: 0.7, opacityTo: 0.1, stops: [0, 90, 100] }
                }
            };
            const lineChart = new ApexCharts(document.querySelector("#drill-line-chart"), lineOptions);
            lineChart.render();
            drillCharts.push(lineChart);
        }
    }

    function closeDrillPanel() {
        const panel = document.getElementById('map-drill-panel');
        if (panel) panel.style.display = 'none';
        
        drillCharts.forEach(chart => chart.destroy());
        drillCharts = [];
    }
    
    function destroy() {
        closeDrillPanel();
        if (map) {
            map.remove();
            map = null;
        }
    }

    return {
        init,
        update,
        destroy
    };
})();

window.MapModule = MapModule;
