const fs = require('fs');
const path = require('path');

const dataCode = fs.readFileSync('c:/Users/tamog/Desktop/datathon/client/js/data.js', 'utf8');
const analyticsCode = fs.readFileSync('c:/Users/tamog/Desktop/datathon/client/js/analytics.js', 'utf8');

// Combine into one script execution context
const script = `
${dataCode}
${analyticsCode}

const cd = new CrimeDataStore();
const anoms = Analytics.detectAnomalies(cd);
console.log("Anomalies generated:", anoms.length);
if (anoms.length > 0) {
    console.log("First 3:", JSON.stringify(anoms.slice(0, 3), null, 2));
} else {
    // Debug why it's empty
    const stats = cd.getDistrictStats();
    console.log("Stats length:", stats.length);
    const counts = stats.map(ds => ds.byType["Theft"] || 0);
    const mean = Analytics._mean(counts);
    const std = Analytics._std(counts);
    console.log("Theft Counts:", counts.slice(0, 5));
    console.log("Mean:", mean, "Std:", std);
}
`;

fs.writeFileSync('c:/Users/tamog/Desktop/datathon/test2.js', script);
