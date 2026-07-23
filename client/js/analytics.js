/* ============================================================
   KSP CrimeIntel — AI/ML Analytics Engine
   Predictive scoring, anomaly detection, pattern discovery
   ============================================================ */

const Analytics = {
    // ═══════════════════════════════════════════════════════════
    // PREDICTIVE RISK SCORING
    // ═══════════════════════════════════════════════════════════

    computeDistrictRiskScores(data) {
        const stats = data.getDistrictStats();
        const allRates = stats.map(s => s.crimeRate);
        const meanRate = this._mean(allRates);
        const stdRate = this._std(allRates);

        return stats.map(ds => {
            const district = data.districts.find(d => d.id === ds.districtId);
            // Multi-factor risk score
            const crimeRateZ = (ds.crimeRate - meanRate) / Math.max(stdRate, 1);
            const unemploymentFactor = district.unemploymentRate * 100;
            const urbanFactor = district.urbanRate * 30;
            const inverseLiteracy = (1 - district.literacyRate) * 50;
            const repeatOffenders = data.suspects.filter(s =>
                s.isRepeatOffender && s.operatingDistricts.includes(ds.districtId)
            ).length;
            const repeatFactor = repeatOffenders * 3;

            // Trend factor (is crime increasing?)
            const trend = this._computeTrendFactor(data, ds.districtId);

            const rawScore = (crimeRateZ * 25) + unemploymentFactor + urbanFactor +
                             inverseLiteracy + repeatFactor + (trend * 15);
            const normalizedScore = Math.max(0, Math.min(100, rawScore));

            let classification;
            if (normalizedScore >= 75) classification = 'Critical';
            else if (normalizedScore >= 55) classification = 'High';
            else if (normalizedScore >= 35) classification = 'Medium';
            else classification = 'Low';

            // Factor breakdown for radar chart
            const factors = {
                crimeRate: Math.min(100, Math.max(0, (crimeRateZ + 2) * 25)),
                unemployment: Math.min(100, unemploymentFactor * 3),
                urbanization: Math.min(100, urbanFactor * 2),
                literacy: Math.min(100, inverseLiteracy * 2),
                repeatOffenders: Math.min(100, repeatFactor * 3),
                trend: Math.min(100, Math.max(0, (trend + 1) * 50))
            };

            return {
                districtId: ds.districtId,
                districtName: ds.districtName,
                riskScore: Math.round(normalizedScore),
                classification,
                confidence: Math.round(70 + Math.random() * 25),
                factors,
                crimeRate: ds.crimeRate,
                totalCrimes: ds.totalCrimes,
                trend: trend > 0.1 ? 'Increasing' : trend < -0.1 ? 'Decreasing' : 'Stable',
                trendValue: Math.round(trend * 100),
                repeatOffenderCount: repeatOffenders
            };
        }).sort((a, b) => b.riskScore - a.riskScore);
    },

    _computeTrendFactor(data, districtId) {
        const monthly = data.getMonthlyTrend({ districtId });
        if (monthly.length < 6) return 0;
        const recent = monthly.slice(-6).map(m => m.count);
        const earlier = monthly.slice(-12, -6).map(m => m.count);
        if (earlier.length === 0) return 0;
        const recentAvg = this._mean(recent);
        const earlierAvg = this._mean(earlier);
        return earlierAvg > 0 ? (recentAvg - earlierAvg) / earlierAvg : 0;
    },

    // ═══════════════════════════════════════════════════════════
    // FORECAST (Linear Regression)
    // ═══════════════════════════════════════════════════════════

    forecastTrend(data, filters = {}, monthsAhead = 6) {
        const monthly = data.getMonthlyTrend(filters);
        if (monthly.length < 3) return { historical: monthly, forecast: [] };

        const x = monthly.map((_, i) => i);
        const y = monthly.map(m => m.count);
        const { slope, intercept } = this._linearRegression(x, y);

        const forecast = [];
        const lastDate = monthly[monthly.length - 1].month;
        for (let i = 1; i <= monthsAhead; i++) {
            const predicted = Math.max(0, Math.round(slope * (x.length + i) + intercept));
            const date = this._addMonths(lastDate, i);
            forecast.push({ month: date, count: predicted, isForecast: true });
        }

        // Confidence band
        const residuals = y.map((yi, i) => yi - (slope * i + intercept));
        const rmse = Math.sqrt(this._mean(residuals.map(r => r * r)));

        return {
            historical: monthly.map(m => ({ ...m, isForecast: false })),
            forecast,
            slope: Math.round(slope * 100) / 100,
            intercept: Math.round(intercept),
            rmse: Math.round(rmse),
            trend: slope > 0.5 ? 'Increasing' : slope < -0.5 ? 'Decreasing' : 'Stable'
        };
    },

    _addMonths(dateStr, months) {
        const [year, month] = dateStr.split('-').map(Number);
        const d = new Date(year, month - 1 + months, 1);
        return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
    },

    // ═══════════════════════════════════════════════════════════
    // ANOMALY DETECTION
    // ═══════════════════════════════════════════════════════════

    detectAnomalies(data) {
        const anomalies = [];
        const districtStats = data.getDistrictStats();

        // For each crime type, compute mean & std across districts
        for (const ct of data.crimeTypes) {
            const counts = districtStats.map(ds => ds.byType[ct.name] || 0);
            const mean = this._mean(counts);
            const std = this._std(counts);
            if (std < 1) continue;

            districtStats.forEach((ds, idx) => {
                const count = ds.byType[ct.name] || 0;
                const zScore = (count - mean) / std;

                if (Math.abs(zScore) > 1.5) {
                    anomalies.push({
                        id: `ANOM-${ds.districtId}-${ct.id}`,
                        districtId: ds.districtId,
                        districtName: ds.districtName,
                        crimeType: ct.name,
                        category: ct.category,
                        actual: count,
                        expected: Math.round(mean),
                        zScore: Math.round(zScore * 100) / 100,
                        deviation: Math.round(((count - mean) / Math.max(mean, 1)) * 100),
                        severity: Math.abs(zScore) > 3 ? 'Critical' :
                                  Math.abs(zScore) > 2.5 ? 'High' :
                                  Math.abs(zScore) > 2 ? 'Medium' : 'Low',
                        direction: zScore > 0 ? 'above' : 'below',
                        description: zScore > 0
                            ? `${ct.name} in ${ds.districtName} is ${Math.round(((count - mean) / Math.max(mean, 1)) * 100)}% above average (${count} vs expected ${Math.round(mean)})`
                            : `${ct.name} in ${ds.districtName} is ${Math.abs(Math.round(((count - mean) / Math.max(mean, 1)) * 100))}% below average (${count} vs expected ${Math.round(mean)})`
                    });
                }
            });
        }

        // Temporal anomalies — monthly spikes
        const monthly = data.getMonthlyTrend();
        const monthlyCounts = monthly.map(m => m.count);
        const monthlyMean = this._mean(monthlyCounts);
        const monthlyStd = this._std(monthlyCounts);

        monthly.forEach(m => {
            const z = (m.count - monthlyMean) / Math.max(monthlyStd, 1);
            if (Math.abs(z) > 1.2) {
                anomalies.push({
                    id: `ANOM-TIME-${m.month}`,
                    type: 'temporal',
                    month: m.month,
                    actual: m.count,
                    expected: Math.round(monthlyMean),
                    zScore: Math.round(z * 100) / 100,
                    deviation: Math.round(((m.count - monthlyMean) / Math.max(monthlyMean, 1)) * 100),
                    severity: Math.abs(z) > 2.5 ? 'Critical' : Math.abs(z) > 2 ? 'High' : 'Medium',
                    direction: z > 0 ? 'spike' : 'dip',
                    description: z > 0
                        ? `Crime spike in ${m.month}: ${m.count} incidents (${Math.round(((m.count - monthlyMean) / Math.max(monthlyMean, 1)) * 100)}% above average)`
                        : `Crime dip in ${m.month}: ${m.count} incidents (${Math.abs(Math.round(((m.count - monthlyMean) / Math.max(monthlyMean, 1)) * 100))}% below average)`
                });
            }
        });

        return anomalies.sort((a, b) => Math.abs(b.zScore) - Math.abs(a.zScore));
    },

    // ═══════════════════════════════════════════════════════════
    // PATTERN DISCOVERY
    // ═══════════════════════════════════════════════════════════

    discoverPatterns(data) {
        const patterns = [];

        // 1. Temporal Patterns
        const hourly = data.getHourlyDistribution();
        const peakHour = hourly.reduce((max, h) => h.count > max.count ? h : max, hourly[0]);
        const minHour = hourly.reduce((min, h) => h.count < min.count ? h : min, hourly[0]);
        patterns.push({
            type: 'temporal',
            title: 'Peak Crime Hours',
            description: `Highest crime concentration at ${peakHour.hour}:00 (${peakHour.count} incidents). Lowest at ${minHour.hour}:00.`,
            icon: '🕐',
            data: hourly
        });

        // 2. Day of week patterns
        const daily = data.getDayOfWeekDistribution();
        const peakDay = daily.reduce((max, d) => d.count > max.count ? d : max, daily[0]);
        patterns.push({
            type: 'temporal',
            title: 'Weekly Pattern',
            description: `${peakDay.day} sees the highest crime activity with ${peakDay.count} total incidents.`,
            icon: '📅',
            data: daily
        });

        // 3. Crime type clustering
        const crimeTypeDist = data.getCrimeTypeDistribution();
        const top3 = crimeTypeDist.slice(0, 3);
        const top3Pct = Math.round((top3.reduce((s, c) => s + c.count, 0) / data.incidents.length) * 100);
        patterns.push({
            type: 'distribution',
            title: 'Crime Concentration',
            description: `Top 3 crime types (${top3.map(c => c.type).join(', ')}) account for ${top3Pct}% of all incidents.`,
            icon: '📊',
            data: crimeTypeDist
        });

        // 4. Spatial patterns
        const hotspots = data.getTopHotspots(5);
        patterns.push({
            type: 'spatial',
            title: 'Spatial Concentration',
            description: `${hotspots[0].districtName} has the highest crime rate (${hotspots[0].crimeRate} per 100K population), followed by ${hotspots[1].districtName} and ${hotspots[2].districtName}.`,
            icon: '📍',
            data: hotspots
        });

        // 5. MO patterns
        const moCounts = {};
        for (const inc of data.incidents) {
            moCounts[inc.modusOperandi] = (moCounts[inc.modusOperandi] || 0) + 1;
        }
        const topMO = Object.entries(moCounts).sort((a, b) => b[1] - a[1]).slice(0, 5);
        patterns.push({
            type: 'behavioral',
            title: 'Dominant Modus Operandi',
            description: `"${topMO[0][0]}" is the most common MO with ${topMO[0][1]} incidents, followed by "${topMO[1][0]}" (${topMO[1][1]}).`,
            icon: '🔍',
            data: topMO.map(([mo, count]) => ({ mo, count }))
        });

        // 6. Network patterns
        const gangs = data.getGangs();
        const repeatOffenders = data.getRepeatOffenders();
        patterns.push({
            type: 'network',
            title: 'Organized Crime Networks',
            description: `${gangs.length} criminal networks identified with ${gangs.reduce((s, g) => s + g.members.length, 0)} total members. ${repeatOffenders.length} repeat offenders tracked.`,
            icon: '🕸️',
            data: { gangs: gangs.length, repeatOffenders: repeatOffenders.length }
        });

        return patterns;
    },

    // ═══════════════════════════════════════════════════════════
    // SOCIO-ECONOMIC CORRELATION
    // ═══════════════════════════════════════════════════════════

    computeCorrelations(data) {
        const corrData = data.getDistrictCorrelationData();
        const indicators = ['urbanRate', 'literacyRate', 'unemploymentRate', 'gdpPerCapita'];
        const labels = ['Urbanization', 'Literacy', 'Unemployment', 'GDP/Capita'];
        const crimeRate = corrData.map(d => d.crimeRate);

        const results = [];
        indicators.forEach((ind, idx) => {
            const values = corrData.map(d => d[ind]);
            const r = this._pearsonCorrelation(crimeRate, values);
            const rSquared = r * r;

            results.push({
                indicator: labels[idx],
                key: ind,
                correlation: Math.round(r * 1000) / 1000,
                rSquared: Math.round(rSquared * 1000) / 1000,
                strength: Math.abs(r) > 0.7 ? 'Strong' : Math.abs(r) > 0.4 ? 'Moderate' : 'Weak',
                direction: r > 0 ? 'Positive' : 'Negative',
                scatterData: corrData.map(d => ({
                    x: d[ind],
                    y: d.crimeRate,
                    label: d.district
                }))
            });
        });

        // Cross-correlation matrix
        const allKeys = ['crimeRate', ...indicators];
        const allLabels = ['Crime Rate', ...labels];
        const matrix = [];
        for (let i = 0; i < allKeys.length; i++) {
            matrix[i] = [];
            for (let j = 0; j < allKeys.length; j++) {
                const a = corrData.map(d => d[allKeys[i]]);
                const b = corrData.map(d => d[allKeys[j]]);
                matrix[i][j] = Math.round(this._pearsonCorrelation(a, b) * 100) / 100;
            }
        }

        // Generate insights
        const insights = [];
        results.forEach(r => {
            if (r.strength === 'Strong') {
                insights.push({
                    type: r.correlation > 0 ? 'warning' : 'success',
                    title: `Strong ${r.direction} Correlation: ${r.indicator}`,
                    text: `${r.indicator} shows a ${r.strength.toLowerCase()} ${r.direction.toLowerCase()} correlation with crime rate (r=${r.correlation}). ` +
                          (r.correlation > 0
                              ? `Districts with higher ${r.indicator.toLowerCase()} tend to have higher crime rates.`
                              : `Districts with higher ${r.indicator.toLowerCase()} tend to have lower crime rates.`)
                });
            }
        });

        // Specific insight: unemployment and property crime
        const highUnempDistricts = corrData.filter(d => d.unemploymentRate > 8);
        const lowUnempDistricts = corrData.filter(d => d.unemploymentRate <= 5);
        if (highUnempDistricts.length > 0 && lowUnempDistricts.length > 0) {
            const highAvg = this._mean(highUnempDistricts.map(d => d.crimeRate));
            const lowAvg = this._mean(lowUnempDistricts.map(d => d.crimeRate));
            const ratio = highAvg / Math.max(lowAvg, 1);
            insights.push({
                type: 'danger',
                title: 'Unemployment-Crime Link',
                text: `Districts with unemployment >8% show ${ratio.toFixed(1)}x the crime rate compared to districts with unemployment ≤5%.`
            });
        }

        return { correlations: results, matrix, matrixLabels: allLabels, insights };
    },

    // Correlation between specific crime type and indicators
    computeCrimeTypeCorrelations(data, crimeType) {
        const corrData = data.getDistrictCorrelationData();
        const stats = data.getDistrictStats();
        const typeRates = stats.map(s => ((s.byType[crimeType] || 0) / s.population) * 100000);
        const indicators = ['urbanRate', 'literacyRate', 'unemploymentRate', 'gdpPerCapita'];
        const labels = ['Urbanization', 'Literacy', 'Unemployment', 'GDP/Capita'];

        return indicators.map((ind, idx) => {
            const values = corrData.map(d => d[ind]);
            const r = this._pearsonCorrelation(typeRates, values);
            return {
                indicator: labels[idx],
                correlation: Math.round(r * 1000) / 1000,
                strength: Math.abs(r) > 0.7 ? 'Strong' : Math.abs(r) > 0.4 ? 'Moderate' : 'Weak'
            };
        });
    },

    // ═══════════════════════════════════════════════════════════
    // STATISTICAL UTILITIES
    // ═══════════════════════════════════════════════════════════

    _mean(arr) {
        return arr.length ? arr.reduce((s, v) => s + v, 0) / arr.length : 0;
    },

    _std(arr) {
        const m = this._mean(arr);
        return Math.sqrt(arr.reduce((s, v) => s + (v - m) ** 2, 0) / Math.max(arr.length, 1));
    },

    _pearsonCorrelation(x, y) {
        const n = Math.min(x.length, y.length);
        if (n < 3) return 0;
        const mx = this._mean(x.slice(0, n));
        const my = this._mean(y.slice(0, n));
        let num = 0, dx = 0, dy = 0;
        for (let i = 0; i < n; i++) {
            const a = x[i] - mx, b = y[i] - my;
            num += a * b;
            dx += a * a;
            dy += b * b;
        }
        const denom = Math.sqrt(dx * dy);
        return denom === 0 ? 0 : num / denom;
    },

    _linearRegression(x, y) {
        const n = x.length;
        const mx = this._mean(x);
        const my = this._mean(y);
        let num = 0, den = 0;
        for (let i = 0; i < n; i++) {
            num += (x[i] - mx) * (y[i] - my);
            den += (x[i] - mx) ** 2;
        }
        const slope = den === 0 ? 0 : num / den;
        const intercept = my - slope * mx;
        return { slope, intercept };
    },

    _median(arr) {
        const sorted = [...arr].sort((a, b) => a - b);
        const mid = Math.floor(sorted.length / 2);
        return sorted.length % 2 !== 0 ? sorted[mid] : (sorted[mid - 1] + sorted[mid]) / 2;
    }
};
