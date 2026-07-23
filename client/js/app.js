/* ============================================================
   KSP CrimeIntel — SPA Router & State Management
   Hash-based routing, global filters, animated counters
   ============================================================ */

const App = {
    currentSection: 'command',
    charts: {},
    filters: {
        districtId: null,
        crimeTypeId: null,
        year: null,
        startDate: null,
        endDate: null
    },
    initialized: {},

    // ── Initialize ────────────────────────────────────────────
    init() {
        this._setupNavigation();
        this._setupFilters();
        
        let apiStatusBadge = document.createElement('div');
        apiStatusBadge.className = 'catalyst-badge';
        apiStatusBadge.innerHTML = '<span class="pulse-dot"></span> Checking Catalyst Backend...';
        document.querySelector('.top-bar-spacer').appendChild(apiStatusBadge);

        // Try connecting to Catalyst Serverless Backend
        this._checkCatalystBackend().then(status => {
            if (status.online) {
                apiStatusBadge.innerHTML = '<span class="pulse-dot" style="background:#00e676"></span> Catalyst API Active';
                apiStatusBadge.style.color = '#00e676';
            } else {
                apiStatusBadge.innerHTML = '<span class="pulse-dot" style="background:#ffd60a"></span> Edge Simulation Mode (Catalyst Ready)';
                apiStatusBadge.style.color = '#ffd60a';
            }
            
            // Initialize data engine (Synthetic fallback is guaranteed to work)
            window.crimeData = new CrimeDataStore();
            this._handleRoute();
            window.addEventListener('hashchange', () => this._handleRoute());
            console.log('[App] Initialized');
        });
    },

    // ── Navigation ────────────────────────────────────────────
    _setupNavigation() {
        document.querySelectorAll('.nav-item[data-section]').forEach(item => {
            item.addEventListener('click', (e) => {
                e.preventDefault();
                const section = item.dataset.section;
                window.location.hash = section;
            });
        });
    },

    _handleRoute() {
        const hash = window.location.hash.slice(1) || 'command';
        this._navigateTo(hash);
    },

    async _checkCatalystBackend() {
        try {
            const controller = new AbortController();
            const timeoutId = setTimeout(() => controller.abort(), 2000);
            const res = await fetch('/server/crime_api/api/health', { method: 'GET', signal: controller.signal });
            clearTimeout(timeoutId);
            if (res.ok) return { online: true };
            return { online: false };
        } catch (e) {
            return { online: false };
        }
    },

    _navigateTo(section) {
        // Update nav active state
        document.querySelectorAll('.nav-item').forEach(item => {
            item.classList.toggle('active', item.dataset.section === section);
        });

        // Update page sections
        document.querySelectorAll('.page-section').forEach(sec => {
            sec.classList.toggle('active', sec.id === `section-${section}`);
        });

        // Update top bar title
        const titles = {
            command: { title: 'Command Center', subtitle: 'Real-time Crime Intelligence Overview', icon: '⌂' },
            geospatial: { title: 'Geospatial Intelligence', subtitle: 'Interactive Maps & Spatial Analysis', icon: '⚲' },
            network: { title: 'Network Analysis', subtitle: 'Criminal Links & Relationship Mapping', icon: '☍' },
            predictive: { title: 'Predictive Analytics', subtitle: 'AI-Driven Risk Scoring & Forecasting', icon: '◠' },
            anomaly: { title: 'Anomaly Detection', subtitle: 'Statistical Deviation & Pattern Alerts', icon: '⚲' },
            socioeconomic: { title: 'Socio-Economic Insights', subtitle: 'Crime & Demographics Correlation', icon: '◱' }
        };

        const info = titles[section] || titles.command;
        const titleEl = document.getElementById('top-bar-title');
        const subtitleEl = document.getElementById('top-bar-subtitle');
        if (titleEl) titleEl.textContent = `${info.icon} ${info.title}`;
        if (subtitleEl) subtitleEl.textContent = info.subtitle;

        this.currentSection = section;
        this._initSection(section);
    },

    // ── Section Initialization ────────────────────────────────
    _initSection(section) {
        switch (section) {
            case 'command':
                this._initCommandCenter();
                break;
            case 'geospatial':
                if (!this.initialized.geospatial && typeof MapModule !== 'undefined') {
                    MapModule.init();
                    this.initialized.geospatial = true;
                }
                break;
            case 'network':
                if (!this.initialized.network && typeof NetworkModule !== 'undefined') {
                    NetworkModule.init();
                    this.initialized.network = true;
                }
                break;
            case 'predictive':
                if (!this.initialized.predictive && typeof PredictiveModule !== 'undefined') {
                    PredictiveModule.init();
                    this.initialized.predictive = true;
                }
                break;
            case 'anomaly':
                if (!this.initialized.anomaly && typeof AnomalyModule !== 'undefined') {
                    AnomalyModule.init();
                    this.initialized.anomaly = true;
                }
                break;
            case 'socioeconomic':
                if (!this.initialized.socioeconomic && typeof SocioModule !== 'undefined') {
                    SocioModule.init();
                    this.initialized.socioeconomic = true;
                }
                break;
        }
    },

    // ── Command Center ────────────────────────────────────────
    _initCommandCenter() {
        if (this.initialized.command) return;
        this.initialized.command = true;

        const summary = crimeData.getSummaryStats();
        const riskScores = Analytics.computeDistrictRiskScores(crimeData);
        const anomalies = Analytics.detectAnomalies(crimeData);
        const patterns = Analytics.discoverPatterns(crimeData);

        // Animate KPI counters
        this._animateCounter('kpi-total-crimes', summary.totalCrimes);
        this._animateCounter('kpi-active-cases', summary.activeCases);
        this._animateCounter('kpi-clearance-rate', summary.clearanceRate, '%');
        this._animateCounter('kpi-repeat-offenders', summary.repeatOffenders);
        this._animateCounter('kpi-risk-alerts', riskScores.filter(r => r.classification === 'Critical').length);
        this._animateCounter('kpi-networks', summary.gangCount);

        // Crime Trend Chart
        this._renderTrendChart();

        // Crime Type Distribution
        this._renderCrimeTypeChart();

        // Category Donut
        this._renderCategoryChart();

        // Hourly Distribution
        this._renderHourlyChart();

        // Top Hotspots Table
        this._renderHotspotsTable(riskScores);

        // Recent Alerts
        this._renderAlerts(anomalies, riskScores);

        // Quick Patterns
        this._renderQuickPatterns(patterns);
    },

    _animateCounter(elementId, target, suffix = '') {
        const el = document.getElementById(elementId);
        if (!el) return;
        const duration = 1500;
        const start = performance.now();
        const startVal = 0;

        function update(now) {
            const elapsed = now - start;
            const progress = Math.min(elapsed / duration, 1);
            const eased = 1 - Math.pow(1 - progress, 3); // ease-out cubic
            const current = Math.round(startVal + (target - startVal) * eased);
            el.textContent = current.toLocaleString() + suffix;
            if (progress < 1) requestAnimationFrame(update);
        }
        requestAnimationFrame(update);
    },

    _renderTrendChart() {
        const trend = crimeData.getMonthlyTrend();
        const categories = trend.map(t => t.month);
        const values = trend.map(t => t.count);

        const options = {
            chart: { type: 'area', height: 280, background: 'transparent', toolbar: { show: false },
                animations: { enabled: true, speed: 800 }, fontFamily: 'Inter, sans-serif' },
            series: [{ name: 'Incidents', data: values }],
            xaxis: { categories, labels: { style: { colors: '#8892a4', fontSize: '10px' }, rotate: -45, rotateAlways: true },
                tickAmount: 12 },
            yaxis: { labels: { style: { colors: '#8892a4' } } },
            colors: ['#00d4ff'],
            stroke: { curve: 'smooth', width: 2 },
            fill: { type: 'gradient', gradient: { shadeIntensity: 1, opacityFrom: 0.4, opacityTo: 0.05, stops: [0, 100] } },
            grid: { borderColor: 'rgba(255,255,255,0.04)', strokeDashArray: 3 },
            theme: { mode: 'dark' },
            tooltip: { theme: 'dark' },
            dataLabels: { enabled: false }
        };

        if (this.charts.trend) this.charts.trend.destroy();
        this.charts.trend = new ApexCharts(document.getElementById('cmd-trend-chart'), options);
        this.charts.trend.render();
    },

    _renderCrimeTypeChart() {
        const dist = crimeData.getCrimeTypeDistribution().slice(0, 8);

        const options = {
            chart: { type: 'bar', height: 280, background: 'transparent', toolbar: { show: false },
                fontFamily: 'Inter, sans-serif' },
            series: [{ name: 'Cases', data: dist.map(d => d.count) }],
            xaxis: { categories: dist.map(d => d.type), labels: { style: { colors: '#8892a4', fontSize: '10px' }, rotate: -45, rotateAlways: true } },
            yaxis: { labels: { style: { colors: '#8892a4' } } },
            colors: ['#00d4ff'],
            plotOptions: { bar: { borderRadius: 4, columnWidth: '60%',
                distributed: true } },
            grid: { borderColor: 'rgba(255,255,255,0.04)' },
            theme: { mode: 'dark' },
            legend: { show: false },
            dataLabels: { enabled: false },
            tooltip: { theme: 'dark' },
            fill: { type: 'gradient', gradient: { shade: 'dark', type: 'vertical', opacityFrom: 1, opacityTo: 0.7 } }
        };

        if (this.charts.crimeType) this.charts.crimeType.destroy();
        this.charts.crimeType = new ApexCharts(document.getElementById('cmd-crime-type-chart'), options);
        this.charts.crimeType.render();
    },

    _renderCategoryChart() {
        const dist = crimeData.getCategoryDistribution();

        const options = {
            chart: { type: 'donut', height: 260, background: 'transparent', fontFamily: 'Inter, sans-serif' },
            series: dist.map(d => d.count),
            labels: dist.map(d => d.category),
            colors: ['#ff006e', '#00d4ff', '#ffd60a', '#00e676', '#b388ff', '#ff9100'],
            theme: { mode: 'dark' },
            stroke: { width: 0 },
            plotOptions: { pie: { donut: { size: '68%', labels: { show: true, name: { color: '#e8eaf0' },
                value: { color: '#8892a4', formatter: v => parseInt(v).toLocaleString() },
                total: { show: true, label: 'Total', color: '#8892a4',
                    formatter: w => w.globals.seriesTotals.reduce((a, b) => a + b, 0).toLocaleString() } } } } },
            legend: { position: 'bottom', labels: { colors: '#8892a4' }, fontSize: '11px' },
            dataLabels: { enabled: false },
            tooltip: { theme: 'dark' }
        };

        if (this.charts.category) this.charts.category.destroy();
        this.charts.category = new ApexCharts(document.getElementById('cmd-category-chart'), options);
        this.charts.category.render();
    },

    _renderHourlyChart() {
        const hourly = crimeData.getHourlyDistribution();

        const options = {
            chart: { type: 'bar', height: 260, background: 'transparent', toolbar: { show: false },
                fontFamily: 'Inter, sans-serif', sparkline: { enabled: false } },
            series: [{ name: 'Incidents', data: hourly.map(h => h.count) }],
            xaxis: { categories: hourly.map(h => `${String(h.hour).padStart(2, '0')}:00`),
                labels: { style: { colors: '#8892a4', fontSize: '9px' }, rotate: -45, rotateAlways: true },
                tickAmount: 12 },
            yaxis: { labels: { style: { colors: '#8892a4' } } },
            colors: ['#b388ff'],
            plotOptions: { bar: { borderRadius: 2, columnWidth: '70%' } },
            grid: { borderColor: 'rgba(255,255,255,0.04)' },
            theme: { mode: 'dark' },
            dataLabels: { enabled: false },
            tooltip: { theme: 'dark' }
        };

        if (this.charts.hourly) this.charts.hourly.destroy();
        this.charts.hourly = new ApexCharts(document.getElementById('cmd-hourly-chart'), options);
        this.charts.hourly.render();
    },

    _renderHotspotsTable(riskScores) {
        const tbody = document.getElementById('cmd-hotspots-body');
        if (!tbody) return;
        const top10 = riskScores.slice(0, 10);
        tbody.innerHTML = top10.map((r, i) => `
            <tr>
                <td class="mono">${i + 1}</td>
                <td style="font-weight:600">${r.districtName}</td>
                <td class="mono">${r.riskScore}</td>
                <td><span class="status-badge ${r.classification.toLowerCase()}">${r.classification}</span></td>
                <td class="mono">${r.crimeRate}</td>
                <td style="color:${r.trend === 'Increasing' ? '#ff4444' : r.trend === 'Decreasing' ? '#00e676' : '#ffd60a'}">
                    ${r.trend === 'Increasing' ? '↑' : r.trend === 'Decreasing' ? '↓' : '→'} ${r.trend}
                </td>
            </tr>
        `).join('');
    },

    _renderAlerts(anomalies, riskScores) {
        const container = document.getElementById('cmd-alerts');
        if (!container) return;
        const criticalAnomalies = anomalies.filter(a => a.severity === 'Critical' || a.severity === 'High').slice(0, 5);
        const criticalDistricts = riskScores.filter(r => r.classification === 'Critical').slice(0, 3);

        let html = '';
        criticalDistricts.forEach(d => {
            html += `<div class="insight-card danger">
                <div class="insight-title">! High Risk: ${d.districtName}</div>
                <div class="insight-text">Risk score ${d.riskScore}/100 (${d.classification}). Crime trend: ${d.trend}. ${d.repeatOffenderCount} repeat offenders active.</div>
            </div>`;
        });
        criticalAnomalies.forEach(a => {
            html += `<div class="insight-card ${a.severity === 'Critical' ? 'danger' : 'warning'}">
                <div class="insight-title">[!] Anomaly: ${a.description || `${a.crimeType} in ${a.districtName}`}</div>
                <div class="insight-text">${a.description || `Deviation: ${a.deviation}%. Z-Score: ${a.zScore}`}</div>
            </div>`;
        });
        container.innerHTML = html || '<div class="empty-state"><div class="empty-state-icon">✓</div><div class="empty-state-text">No critical alerts</div></div>';
    },

    _renderQuickPatterns(patterns) {
        const container = document.getElementById('cmd-patterns');
        if (!container) return;
        container.innerHTML = patterns.map(p => `
            <div class="insight-card">
                <div class="insight-title">${p.icon} ${p.title}</div>
                <div class="insight-text">${p.description}</div>
            </div>
        `).join('');
    },

    // ── Global Filters ────────────────────────────────────────
    _setupFilters() {
        // Populate district filter
        const districtSelect = document.getElementById('filter-district');
        if (districtSelect) {
            districtSelect.innerHTML = '<option value="">All Districts</option>' +
                crimeData.districts.map(d => `<option value="${d.id}">${d.name}</option>`).join('');
        }

        // Populate crime type filter
        const crimeSelect = document.getElementById('filter-crime-type');
        if (crimeSelect) {
            crimeSelect.innerHTML = '<option value="">All Crime Types</option>' +
                crimeData.crimeTypes.map(ct => `<option value="${ct.id}">${ct.name}</option>`).join('');
        }

        // Populate year filter
        const yearSelect = document.getElementById('filter-year');
        if (yearSelect) {
            yearSelect.innerHTML = '<option value="">All Years</option>' +
                [2023, 2024, 2025, 2026].map(y => `<option value="${y}">${y}</option>`).join('');
        }

        // Apply button
        const applyBtn = document.getElementById('filter-apply');
        if (applyBtn) {
            applyBtn.addEventListener('click', () => this._applyFilters());
        }
    },

    _applyFilters() {
        const districtId = document.getElementById('filter-district')?.value;
        const crimeTypeId = document.getElementById('filter-crime-type')?.value;
        const year = document.getElementById('filter-year')?.value;

        this.filters = {
            districtId: districtId ? parseInt(districtId) : null,
            crimeTypeId: crimeTypeId ? parseInt(crimeTypeId) : null,
            year: year ? parseInt(year) : null
        };

        // Update current section
        if (this.currentSection === 'geospatial' && typeof MapModule !== 'undefined') {
            MapModule.update(this.filters);
        }

        console.log('[App] Filters applied:', this.filters);
    }
};

// ── Auto-init on DOM ready ────────────────────────────────────
document.addEventListener('DOMContentLoaded', () => {
    // Short delay to ensure all scripts are loaded
    setTimeout(() => App.init(), 100);
});
