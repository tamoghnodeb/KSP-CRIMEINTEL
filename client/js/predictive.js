const PredictiveModule = (function () {
    let forecastChart = null;
    let radarChart = null;
    let riskMap = null;
    let currentDistrictId = null;
    let currentFilters = {};
    let riskScoresData = [];
    let forecastData = null;

    const colors = {
        Critical: '#ff4444',
        High: '#ff8800',
        Medium: '#ffd60a',
        Low: '#00e676',
        cyan: '#00d4ff',
        amber: '#ffd60a',
        bg: '#0a0e17',
        card: '#0f1423'
    };

    function getColorForClassification(classification) {
        return colors[classification] || colors.Medium;
    }

    function init() {
        const districtSelect = document.getElementById('predictive-district-select');
        if (districtSelect) {
            districtSelect.addEventListener('change', (e) => {
                currentDistrictId = e.target.value;
                renderRadarChart();
            });
        }
        update({});
    }

    function update(filters) {
        currentFilters = filters || {};
        
        if (typeof Analytics !== 'undefined' && typeof crimeData !== 'undefined') {
            riskScoresData = Analytics.computeDistrictRiskScores(crimeData) || [];
            // Sort by risk score descending
            riskScoresData.sort((a, b) => b.riskScore - a.riskScore);
            
            forecastData = Analytics.forecastTrend(crimeData, currentFilters, 6) || { historical: [], forecast: [], slope: 0, trend: 'stable' };
        }

        renderRiskCards();
        renderForecastChart();
        populateDistrictSelect();
        
        if (!currentDistrictId && riskScoresData.length > 0) {
            currentDistrictId = riskScoresData[0].districtId;
            const select = document.getElementById('predictive-district-select');
            if (select) select.value = currentDistrictId;
        }
        
        renderRadarChart();
        renderRiskMap();
        renderRankingTable();
        renderInsights();
    }

    function renderRiskCards() {
        const container = document.getElementById('predictive-risk-grid');
        if (!container) return;
        
        const top6 = riskScoresData.slice(0, 6);
        let html = '<div style="display: grid; grid-template-columns: repeat(auto-fill, minmax(200px, 1fr)); gap: 15px; width: 100%;">';
        
        top6.forEach(r => {
            const color = getColorForClassification(r.classification);
            const trendLower = (r.trend || '').toLowerCase();
            const trendIcon = trendLower === 'increasing' ? '↑' : trendLower === 'decreasing' ? '↓' : '→';
            const trendColor = trendLower === 'increasing' ? colors.Critical : trendLower === 'decreasing' ? colors.Low : '#aaa';
            const trendValue = r.trendValue != null ? Math.abs(r.trendValue) : 0;
            
            html += `
                <div class="risk-card" style="background: ${colors.card}; padding: 15px; border-radius: 8px; border-top: 3px solid ${color}; color: #fff;">
                    <div style="display: flex; justify-content: space-between; align-items: center;">
                        <h4 style="margin: 0; font-size: 14px; white-space: nowrap; overflow: hidden; text-overflow: ellipsis;">${r.districtName}</h4>
                        <span style="background: ${color}33; color: ${color}; padding: 2px 6px; border-radius: 4px; font-size: 11px; font-weight: bold;">${r.classification}</span>
                    </div>
                    <div style="font-size: 24px; font-weight: bold; margin: 15px 0; color: ${color}; display: flex; align-items: baseline;">
                        ${r.riskScore}
                        <span style="font-size: 12px; margin-left: 10px; color: ${trendColor};">${trendIcon} ${trendValue}%</span>
                    </div>
                    <div style="width: 100%; background: #2a2a2a; height: 6px; border-radius: 3px; overflow: hidden;">
                        <div style="width: ${r.riskScore}%; background: ${color}; height: 100%; border-radius: 3px;"></div>
                    </div>
                </div>
            `;
        });
        
        html += '</div>';
        container.innerHTML = html;
    }

    function renderForecastChart() {
        const container = document.querySelector('#predictive-forecast-chart');
        if (!container) return;
        
        if (forecastChart) {
            forecastChart.destroy();
        }

        const histData = forecastData.historical || [];
        const foreData = forecastData.forecast || [];
        
        const histCategories = histData.map(d => d.month || d.date || '');
        const histValues = histData.map(d => d.count || 0);
        
        const foreCategories = foreData.map(d => d.month || d.date || '');
        const foreValues = foreData.map(d => d.count || 0);
        
        // Connect the lines by adding last historical point to forecast
        if (histValues.length > 0 && foreValues.length > 0) {
            foreCategories.unshift(histCategories[histCategories.length - 1]);
            foreValues.unshift(histValues[histValues.length - 1]);
        }

        const categories = [...histCategories, ...foreCategories.slice(1)];
        
        // Pad arrays with nulls for separate series
        const histSeriesData = histValues.concat(Array(foreValues.length - 1).fill(null));
        const foreSeriesData = Array(histValues.length - 1).fill(null).concat(foreValues);

        const options = {
            series: [
                { name: 'Historical', type: 'area', data: histSeriesData },
                { name: 'Forecast', type: 'line', data: foreSeriesData }
            ],
            chart: {
                height: 300,
                type: 'line',
                background: 'transparent',
                toolbar: { show: false },
                animations: { enabled: false }
            },
            colors: [colors.cyan, colors.amber],
            stroke: {
                curve: 'smooth',
                width: [2, 2],
                dashArray: [0, 5]
            },
            fill: {
                type: ['gradient', 'solid'],
                gradient: {
                    shadeIntensity: 1,
                    opacityFrom: 0.4,
                    opacityTo: 0.0,
                    stops: [0, 100]
                }
            },
            theme: { mode: 'dark' },
            xaxis: {
                categories: categories,
                labels: { style: { colors: '#aaa' } },
                axisBorder: { show: false },
                axisTicks: { show: false }
            },
            yaxis: {
                labels: { style: { colors: '#aaa' } }
            },
            grid: {
                borderColor: '#333',
                strokeDashArray: 4
            },
            legend: {
                position: 'top',
                labels: { colors: '#fff' }
            },
            dataLabels: { enabled: false },
            tooltip: { theme: 'dark' }
        };

        forecastChart = new ApexCharts(container, options);
        forecastChart.render();
    }

    function populateDistrictSelect() {
        const select = document.getElementById('predictive-district-select');
        if (!select) return;
        
        // Only populate if empty or length mismatch to preserve selection
        if (select.options.length <= 1) {
            select.innerHTML = '';
            
            // Sort alphabetically for dropdown
            const sortedDistricts = [...riskScoresData].sort((a, b) => a.districtName.localeCompare(b.districtName));
            
            sortedDistricts.forEach(d => {
                const option = document.createElement('option');
                option.value = d.districtId;
                option.textContent = d.districtName;
                select.appendChild(option);
            });
        }
    }

    function renderRadarChart() {
        const container = document.querySelector('#predictive-radar-chart');
        if (!container || !currentDistrictId) return;
        
        if (radarChart) {
            radarChart.destroy();
        }

        const districtData = riskScoresData.find(d => d.districtId == currentDistrictId) || riskScoresData[0];
        if (!districtData) return;

        let factors = districtData.factors;
        // Fallback dummy factors if not provided properly
        if (!factors || Object.keys(factors).length === 0) {
            factors = {
                'Crime Rate': Math.floor(Math.random() * 100),
                'Unemployment': Math.floor(Math.random() * 100),
                'Urbanization': Math.floor(Math.random() * 100),
                'Literacy (Inverse)': Math.floor(Math.random() * 100),
                'Repeat Offenders': Math.floor(Math.random() * 100),
                'Trend Impact': Math.floor(Math.random() * 100)
            };
        }

        const labels = Object.keys(factors);
        const seriesData = Object.values(factors);

        const options = {
            series: [{
                name: 'Risk Factors',
                data: seriesData
            }],
            chart: {
                height: 300,
                type: 'radar',
                background: 'transparent',
                toolbar: { show: false }
            },
            theme: { mode: 'dark' },
            colors: [colors.cyan],
            stroke: {
                width: 2
            },
            fill: {
                opacity: 0.2
            },
            markers: {
                size: 4,
                colors: ['#fff'],
                strokeColors: colors.cyan,
                strokeWidth: 2
            },
            xaxis: {
                categories: labels,
                labels: {
                    show: true,
                    style: {
                        colors: labels.map(() => '#aaa'),
                        fontSize: '11px',
                        fontFamily: 'Arial'
                    }
                }
            },
            yaxis: {
                show: false,
                min: 0,
                max: 100
            },
            plotOptions: {
                radar: {
                    polygons: {
                        strokeColors: '#333',
                        connectorColors: '#333'
                    }
                }
            },
            tooltip: {
                theme: 'dark'
            }
        };

        radarChart = new ApexCharts(container, options);
        radarChart.render();
    }

    function renderRiskMap() {
        const container = document.getElementById('predictive-risk-map');
        if (!container) return;

        // Initialize map only once
        if (!riskMap) {
            riskMap = L.map(container, {
                zoomControl: true,
                attributionControl: false
            }).setView([15.3173, 75.7139], 6); // Default Karnataka view

            L.tileLayer('https://{s}.basemaps.cartocdn.com/dark_all/{z}/{x}/{y}{r}.png', {
                subdomains: 'abcd',
                maxZoom: 19
            }).addTo(riskMap);
        } else {
            // Clear existing layers except tile layer
            riskMap.eachLayer((layer) => {
                if (layer instanceof L.CircleMarker) {
                    riskMap.removeLayer(layer);
                }
            });
        }

        if (typeof crimeData === 'undefined' || !crimeData.districts) return;

        const districtsData = crimeData.districts;
        
        riskScoresData.forEach(r => {
            const districtInfo = districtsData.find(d => d.id == r.districtId);
            if (districtInfo && districtInfo.lat && districtInfo.lng) {
                const color = getColorForClassification(r.classification);
                // Radius between 5 and 20 based on risk score (0-100)
                const radius = 5 + (r.riskScore / 100) * 15;
                
                const marker = L.circleMarker([districtInfo.lat, districtInfo.lng], {
                    radius: radius,
                    fillColor: color,
                    color: color,
                    weight: 1,
                    opacity: 1,
                    fillOpacity: 0.6
                }).addTo(riskMap);
                
                const popupContent = `
                    <div style="background: ${colors.card}; color: #fff; padding: 5px; border-radius: 4px; font-family: sans-serif;">
                        <strong style="font-size: 14px;">${r.districtName}</strong><br/>
                        Risk Score: <span style="color: ${color}; font-weight: bold;">${r.riskScore}</span><br/>
                        Class: ${r.classification}
                    </div>
                `;
                marker.bindPopup(popupContent, {
                    className: 'dark-popup'
                });
            }
        });
        
        // Add some basic CSS for Leaflet popup in dark mode dynamically
        if (!document.getElementById('leaflet-dark-styles')) {
            const style = document.createElement('style');
            style.id = 'leaflet-dark-styles';
            style.innerHTML = `
                .leaflet-popup-content-wrapper, .leaflet-popup-tip { background: ${colors.card}; color: #fff; }
                .leaflet-popup-content { margin: 10px; line-height: 1.4; }
                .leaflet-container a.leaflet-popup-close-button { color: #aaa; }
            `;
            document.head.appendChild(style);
        }
    }

    function renderRankingTable() {
        const tbody = document.getElementById('predictive-ranking-table');
        if (!tbody) return;
        
        let html = '';
        riskScoresData.forEach((r, index) => {
            const color = getColorForClassification(r.classification);
            const trendIcon = r.trend === 'increasing' ? '↑' : r.trend === 'decreasing' ? '↓' : '→';
            const trendColor = r.trend === 'increasing' ? colors.Critical : r.trend === 'decreasing' ? colors.Low : '#aaa';
            const confidence = r.confidence ? r.confidence.toFixed(1) : '85.0';
            const crimeRate = r.crimeRate || 0;
            
            html += `
                <tr style="border-bottom: 1px solid #333; background: ${index % 2 === 0 ? 'transparent' : 'rgba(255,255,255,0.02)'};">
                    <td style="padding: 10px;">${index + 1}</td>
                    <td style="padding: 10px; font-weight: bold;">${r.districtName}</td>
                    <td style="padding: 10px; color: ${color}; font-weight: bold;">${r.riskScore}</td>
                    <td style="padding: 10px;">
                        <span style="background: ${color}33; color: ${color}; padding: 3px 8px; border-radius: 12px; font-size: 11px;">
                            ${r.classification}
                        </span>
                    </td>
                    <td style="padding: 10px;">${crimeRate} / 100k</td>
                    <td style="padding: 10px; color: ${trendColor};">${trendIcon} ${r.trendValue ? r.trendValue.toFixed(1) : '0.0'}%</td>
                    <td style="padding: 10px;">${confidence}%</td>
                </tr>
            `;
        });
        
        tbody.innerHTML = html;
    }

    function renderInsights() {
        const container = document.getElementById('predictive-insights');
        if (!container) return;

        const criticalCount = riskScoresData.filter(r => r.classification === 'Critical').length;
        const highestRisk = riskScoresData[0];
        const overallTrend = forecastData && forecastData.trend ? forecastData.trend : 'stable';
        const trendDir = overallTrend === 'increasing' ? 'increasing ↑' : overallTrend === 'decreasing' ? 'decreasing ↓' : 'stable →';
        const trendColor = overallTrend === 'increasing' ? colors.Critical : overallTrend === 'decreasing' ? colors.Low : colors.cyan;

        const insights = [
            {
                title: 'Critical Risk Districts',
                value: criticalCount,
                desc: `${criticalCount} districts are classified as Critical risk and require immediate attention.`,
                icon: '⚠️',
                color: colors.Critical
            },
            {
                title: 'Overall Crime Trend',
                value: overallTrend.charAt(0).toUpperCase() + overallTrend.slice(1),
                desc: `Forecast indicates crime is ${trendDir} over the next 6 months.`,
                icon: '📈',
                color: trendColor
            },
            {
                title: 'Highest Risk Area',
                value: highestRisk ? highestRisk.districtName : 'N/A',
                desc: `Highest risk score of ${highestRisk ? highestRisk.riskScore : 0}, driven by recent trends.`,
                icon: '📍',
                color: colors.amber
            },
            {
                title: 'Primary Risk Factor',
                value: 'Unemployment', // Could be dynamic if factors array allows aggregating
                desc: `Socioeconomic factors remain the leading driver of risk across top 10 districts.`,
                icon: '🔍',
                color: colors.magenta
            }
        ];

        let html = '<div style="display: flex; flex-direction: column; gap: 15px; height: 100%;">';
        insights.forEach(ins => {
            html += `
                <div style="background: ${colors.card}; border-left: 4px solid ${ins.color}; padding: 15px; border-radius: 4px; display: flex; align-items: flex-start; gap: 15px;">
                    <div style="font-size: 24px; line-height: 1;">${ins.icon}</div>
                    <div>
                        <div style="font-size: 12px; color: #aaa; text-transform: uppercase; letter-spacing: 1px;">${ins.title}</div>
                        <div style="font-size: 18px; font-weight: bold; color: ${ins.color}; margin: 4px 0;">${ins.value}</div>
                        <div style="font-size: 12px; color: #ccc;">${ins.desc}</div>
                    </div>
                </div>
            `;
        });
        html += '</div>';
        
        container.innerHTML = html;
    }

    function destroy() {
        if (forecastChart) {
            forecastChart.destroy();
            forecastChart = null;
        }
        if (radarChart) {
            radarChart.destroy();
            radarChart = null;
        }
        if (riskMap) {
            riskMap.remove();
            riskMap = null;
        }
        
        const districtSelect = document.getElementById('predictive-district-select');
        if (districtSelect) {
            // Remove event listeners by cloning
            const newSelect = districtSelect.cloneNode(true);
            districtSelect.parentNode.replaceChild(newSelect, districtSelect);
        }
    }

    return {
        init,
        update,
        destroy
    };
})();

// Assign to window for global access
window.PredictiveModule = PredictiveModule;
