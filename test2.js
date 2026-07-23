
/* ============================================================
   KSP CrimeIntel — Synthetic Crime Data Generator
   Generates realistic, interconnected crime data for Karnataka
   ============================================================ */

// Seeded PRNG (Mulberry32) for deterministic data
function mulberry32(a) {
    return function () {
        a |= 0; a = a + 0x6D2B79F5 | 0;
        var t = Math.imul(a ^ a >>> 15, 1 | a);
        t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t;
        return ((t ^ t >>> 14) >>> 0) / 4294967296;
    };
}

const seededRng = mulberry32(42);
function rng() { return seededRng(); }
function rngInt(min, max) { return Math.floor(rng() * (max - min + 1)) + min; }
function rngChoice(arr) { return arr[Math.floor(rng() * arr.length)]; }
function rngWeighted(items, weights) {
    const total = weights.reduce((s, w) => s + w, 0);
    let r = rng() * total, acc = 0;
    for (let i = 0; i < items.length; i++) {
        acc += weights[i];
        if (r <= acc) return items[i];
    }
    return items[items.length - 1];
}
function gaussRng(mean = 0, std = 1) {
    const u1 = rng(), u2 = rng();
    return mean + std * Math.sqrt(-2 * Math.log(u1)) * Math.cos(2 * Math.PI * u2);
}

// ── Karnataka Districts (31) ──────────────────────────────────
const DISTRICTS = [
    { id: 1, name: "Bengaluru Urban", lat: 12.9716, lng: 77.5946, population: 12765000, urbanRate: 0.91, literacyRate: 0.88, unemploymentRate: 0.045, gdpPerCapita: 485000, policeStationCount: 8 },
    { id: 2, name: "Mysuru", lat: 12.2958, lng: 76.6394, population: 3122000, urbanRate: 0.42, literacyRate: 0.73, unemploymentRate: 0.052, gdpPerCapita: 195000, policeStationCount: 6 },
    { id: 3, name: "Belagavi", lat: 15.8497, lng: 74.4977, population: 4816000, urbanRate: 0.28, literacyRate: 0.73, unemploymentRate: 0.068, gdpPerCapita: 145000, policeStationCount: 6 },
    { id: 4, name: "Dakshina Kannada", lat: 12.8438, lng: 75.0239, population: 2090000, urbanRate: 0.48, literacyRate: 0.89, unemploymentRate: 0.038, gdpPerCapita: 260000, policeStationCount: 5 },
    { id: 5, name: "Kalaburagi", lat: 17.3297, lng: 76.8343, population: 2664000, urbanRate: 0.22, literacyRate: 0.65, unemploymentRate: 0.092, gdpPerCapita: 98000, policeStationCount: 5 },
    { id: 6, name: "Ballari", lat: 15.1394, lng: 76.9214, population: 2662000, urbanRate: 0.34, literacyRate: 0.68, unemploymentRate: 0.078, gdpPerCapita: 120000, policeStationCount: 5 },
    { id: 7, name: "Dharwad", lat: 15.4589, lng: 75.0078, population: 1847000, urbanRate: 0.52, literacyRate: 0.80, unemploymentRate: 0.055, gdpPerCapita: 175000, policeStationCount: 5 },
    { id: 8, name: "Tumakuru", lat: 13.3379, lng: 77.1173, population: 2678000, urbanRate: 0.23, literacyRate: 0.75, unemploymentRate: 0.061, gdpPerCapita: 135000, policeStationCount: 5 },
    { id: 9, name: "Shivamogga", lat: 13.9299, lng: 75.5681, population: 1756000, urbanRate: 0.32, literacyRate: 0.80, unemploymentRate: 0.058, gdpPerCapita: 148000, policeStationCount: 4 },
    { id: 10, name: "Raichur", lat: 16.2076, lng: 77.3590, population: 1924000, urbanRate: 0.19, literacyRate: 0.60, unemploymentRate: 0.098, gdpPerCapita: 82000, policeStationCount: 4 },
    { id: 11, name: "Hassan", lat: 13.0033, lng: 76.1004, population: 1777000, urbanRate: 0.18, literacyRate: 0.77, unemploymentRate: 0.054, gdpPerCapita: 140000, policeStationCount: 4 },
    { id: 12, name: "Udupi", lat: 13.3409, lng: 74.7421, population: 1178000, urbanRate: 0.36, literacyRate: 0.87, unemploymentRate: 0.035, gdpPerCapita: 230000, policeStationCount: 4 },
    { id: 13, name: "Chitradurga", lat: 14.2226, lng: 76.3980, population: 1660000, urbanRate: 0.21, literacyRate: 0.74, unemploymentRate: 0.072, gdpPerCapita: 112000, policeStationCount: 4 },
    { id: 14, name: "Davangere", lat: 14.4644, lng: 75.9218, population: 1947000, urbanRate: 0.36, literacyRate: 0.76, unemploymentRate: 0.063, gdpPerCapita: 138000, policeStationCount: 5 },
    { id: 15, name: "Uttara Kannada", lat: 14.6819, lng: 74.6899, population: 1437000, urbanRate: 0.26, literacyRate: 0.84, unemploymentRate: 0.048, gdpPerCapita: 155000, policeStationCount: 4 },
    { id: 16, name: "Bengaluru Rural", lat: 13.1287, lng: 77.5714, population: 1137000, urbanRate: 0.38, literacyRate: 0.80, unemploymentRate: 0.050, gdpPerCapita: 195000, policeStationCount: 4 },
    { id: 17, name: "Haveri", lat: 14.7951, lng: 75.4008, population: 1599000, urbanRate: 0.22, literacyRate: 0.78, unemploymentRate: 0.059, gdpPerCapita: 125000, policeStationCount: 4 },
    { id: 18, name: "Bidar", lat: 17.9104, lng: 77.5199, population: 1703000, urbanRate: 0.24, literacyRate: 0.71, unemploymentRate: 0.085, gdpPerCapita: 95000, policeStationCount: 4 },
    { id: 19, name: "Mandya", lat: 12.5244, lng: 76.8958, population: 1808000, urbanRate: 0.15, literacyRate: 0.70, unemploymentRate: 0.066, gdpPerCapita: 118000, policeStationCount: 4 },
    { id: 20, name: "Kolar", lat: 13.1362, lng: 78.1292, population: 1540000, urbanRate: 0.24, literacyRate: 0.74, unemploymentRate: 0.070, gdpPerCapita: 110000, policeStationCount: 4 },
    { id: 21, name: "Chikkamagaluru", lat: 13.3161, lng: 75.7720, population: 1138000, urbanRate: 0.24, literacyRate: 0.80, unemploymentRate: 0.052, gdpPerCapita: 152000, policeStationCount: 4 },
    { id: 22, name: "Bagalkot", lat: 16.1691, lng: 75.6615, population: 1891000, urbanRate: 0.25, literacyRate: 0.69, unemploymentRate: 0.075, gdpPerCapita: 105000, policeStationCount: 4 },
    { id: 23, name: "Vijayapura", lat: 16.8302, lng: 75.7100, population: 2178000, urbanRate: 0.25, literacyRate: 0.68, unemploymentRate: 0.082, gdpPerCapita: 100000, policeStationCount: 5 },
    { id: 24, name: "Koppal", lat: 15.3547, lng: 76.1547, population: 1389000, urbanRate: 0.18, literacyRate: 0.67, unemploymentRate: 0.088, gdpPerCapita: 90000, policeStationCount: 3 },
    { id: 25, name: "Gadag", lat: 15.4166, lng: 75.6268, population: 1065000, urbanRate: 0.27, literacyRate: 0.75, unemploymentRate: 0.065, gdpPerCapita: 115000, policeStationCount: 3 },
    { id: 26, name: "Ramanagara", lat: 12.7159, lng: 77.2810, population: 1083000, urbanRate: 0.19, literacyRate: 0.70, unemploymentRate: 0.058, gdpPerCapita: 128000, policeStationCount: 3 },
    { id: 27, name: "Chamarajanagar", lat: 11.9236, lng: 76.9398, population: 1020000, urbanRate: 0.15, literacyRate: 0.62, unemploymentRate: 0.095, gdpPerCapita: 78000, policeStationCount: 3 },
    { id: 28, name: "Yadgir", lat: 16.7604, lng: 77.1381, population: 1174000, urbanRate: 0.13, literacyRate: 0.52, unemploymentRate: 0.105, gdpPerCapita: 72000, policeStationCount: 3 },
    { id: 29, name: "Chikballapur", lat: 13.4355, lng: 77.7315, population: 1255000, urbanRate: 0.20, literacyRate: 0.70, unemploymentRate: 0.062, gdpPerCapita: 115000, policeStationCount: 3 },
    { id: 30, name: "Kodagu", lat: 12.4244, lng: 75.7382, population: 555000, urbanRate: 0.26, literacyRate: 0.82, unemploymentRate: 0.042, gdpPerCapita: 180000, policeStationCount: 3 },
    { id: 31, name: "Vijayanagara", lat: 15.3350, lng: 76.4620, population: 1157000, urbanRate: 0.22, literacyRate: 0.66, unemploymentRate: 0.080, gdpPerCapita: 95000, policeStationCount: 3 }
];

// ── Crime Types (IPC Sections) ────────────────────────────────
const CRIME_TYPES = [
    { id: 1, name: "Theft", ipc: "379-382", category: "Property", severity: 3, baseWeight: 0.20, urbanBias: 0.6 },
    { id: 2, name: "Robbery", ipc: "392-395", category: "Property", severity: 7, baseWeight: 0.06, urbanBias: 0.5 },
    { id: 3, name: "Burglary", ipc: "449-460", category: "Property", severity: 5, baseWeight: 0.10, urbanBias: 0.4 },
    { id: 4, name: "Murder", ipc: "302-303", category: "Violent", severity: 10, baseWeight: 0.03, urbanBias: 0.3 },
    { id: 5, name: "Attempt to Murder", ipc: "307", category: "Violent", severity: 9, baseWeight: 0.04, urbanBias: 0.3 },
    { id: 6, name: "Assault", ipc: "323-326", category: "Violent", severity: 6, baseWeight: 0.12, urbanBias: 0.3 },
    { id: 7, name: "Kidnapping", ipc: "359-369", category: "Violent", severity: 8, baseWeight: 0.03, urbanBias: 0.4 },
    { id: 8, name: "Cybercrime", ipc: "IT Act 66", category: "White Collar", severity: 5, baseWeight: 0.08, urbanBias: 0.9 },
    { id: 9, name: "Fraud/Cheating", ipc: "415-420", category: "White Collar", severity: 4, baseWeight: 0.09, urbanBias: 0.7 },
    { id: 10, name: "Extortion", ipc: "383-389", category: "Organized", severity: 7, baseWeight: 0.03, urbanBias: 0.5 },
    { id: 11, name: "Drug Offences", ipc: "NDPS Act", category: "Organized", severity: 6, baseWeight: 0.05, urbanBias: 0.6 },
    { id: 12, name: "Arms Act Violation", ipc: "Arms Act", category: "Organized", severity: 7, baseWeight: 0.02, urbanBias: 0.3 },
    { id: 13, name: "Sexual Offences", ipc: "375-376", category: "Violent", severity: 9, baseWeight: 0.04, urbanBias: 0.3 },
    { id: 14, name: "Domestic Violence", ipc: "498A", category: "Violent", severity: 6, baseWeight: 0.06, urbanBias: 0.2 },
    { id: 15, name: "Vehicle Theft", ipc: "379 IPC", category: "Property", severity: 4, baseWeight: 0.07, urbanBias: 0.8 },
    { id: 16, name: "Forgery", ipc: "463-471", category: "White Collar", severity: 4, baseWeight: 0.03, urbanBias: 0.6 },
    { id: 17, name: "Smuggling", ipc: "Customs Act", category: "Organized", severity: 7, baseWeight: 0.02, urbanBias: 0.3 },
    { id: 18, name: "Rioting", ipc: "146-148", category: "Public Order", severity: 5, baseWeight: 0.03, urbanBias: 0.3 }
];

// ── Modus Operandi ────────────────────────────────────────────
const MODUS_OPERANDI = [
    "Lock breaking", "Pickpocketing", "Snatch and run", "Confidence trick",
    "Impersonation", "Housebreaking (night)", "Vehicle jacking", "Phishing/Vishing",
    "Drug peddling", "Armed intimidation", "Honey trap", "SIM swap fraud",
    "Chain snatching", "Shoplifting", "ATM skimming", "Online marketplace fraud",
    "Identity theft", "Distraction theft", "Breaking window entry", "Key duplication",
    "Social engineering", "Poisoning", "Strangulation", "Sharp weapon attack",
    "Gang ambush", "Highway robbery", "Land grabbing fraud", "Ponzi scheme"
];

// ── Name Pools ────────────────────────────────────────────────
const FIRST_NAMES_M = ["Ravi", "Suresh", "Mahesh", "Ganesh", "Ramesh", "Anil", "Vijay", "Rajesh", "Deepak", "Sanjay", "Prakash", "Manoj", "Naveen", "Harish", "Venkatesh", "Santosh", "Kiran", "Basavaraj", "Siddappa", "Manju", "Raghu", "Arjun", "Vinay", "Sharath", "Pradeep", "Shivu", "Umesh", "Ashok", "Krishna", "Mohan", "Girish", "Pavan", "Srinivas", "Nagaraj", "Manjunath", "Shankar", "Raju", "Guru", "Shiva", "Darshan"];
const FIRST_NAMES_F = ["Lakshmi", "Savitri", "Asha", "Rekha", "Meena", "Kavitha", "Sunitha", "Anitha", "Prema", "Geetha", "Shobha", "Divya", "Pooja", "Priya", "Swathi", "Deepa", "Suma", "Roopa", "Nandini", "Bharathi", "Pushpa", "Radha", "Jyothi", "Mamatha", "Pallavi", "Rashmi", "Shwetha", "Chaitra", "Tejaswini", "Akshatha"];
const LAST_NAMES = ["Kumar", "Gowda", "Reddy", "Naik", "Shetty", "Patil", "Hegde", "Rao", "Sharma", "Nayak", "Devadiga", "Poojary", "Babu", "Swamy", "Singh", "Bhat", "Kulkarni", "Desai", "Joshi", "Mistry", "Acharya", "Kini", "Shenoy", "Patel", "Gupta", "Bangera", "Anchan", "Kotian", "Holla", "Kamath"];

const STATION_PREFIXES = ["Town", "City", "Rural", "Traffic", "Central", "South", "North", "East", "West"];
const STATION_AREAS = ["Market", "Station Road", "Gandhi Nagar", "Nehru Nagar", "Industrial Area", "University", "Old Town", "New Extension", "Cantonment", "Bazar", "Circle", "Cross", "Layout", "Colony", "Fort", "Temple Road", "Bus Stand", "Railway"];

// ── Crime Data Store ──────────────────────────────────────────
class CrimeDataStore {
    constructor() {
        this.districts = DISTRICTS;
        this.crimeTypes = CRIME_TYPES;
        this.modusOperandi = MODUS_OPERANDI;
        this.policeStations = this._generateStations();
        this.suspects = [];
        this.victims = [];
        this.incidents = [];
        this.networks = { nodes: [], edges: [] };
        this._generate();
    }

    // ── Police Stations ───────────────────────────────────────
    _generateStations() {
        const stations = [];
        let stationId = 1;
        for (const d of DISTRICTS) {
            const count = d.policeStationCount || 3;
            for (let i = 0; i < count; i++) {
                const prefix = rngChoice(STATION_PREFIXES);
                const area = rngChoice(STATION_AREAS);
                stations.push({
                    id: stationId++,
                    name: `${d.name} ${prefix} ${area} PS`,
                    districtId: d.id,
                    districtName: d.name,
                    lat: d.lat + (rng() - 0.5) * 0.3,
                    lng: d.lng + (rng() - 0.5) * 0.3,
                    officerCount: rngInt(15, 60)
                });
            }
        }
        return stations;
    }

    // ── Suspects ──────────────────────────────────────────────
    _generateSuspects(count = 120) {
        const suspects = [];
        for (let i = 1; i <= count; i++) {
            const isMale = rng() > 0.15;
            const firstName = rngChoice(isMale ? FIRST_NAMES_M : FIRST_NAMES_F);
            const lastName = rngChoice(LAST_NAMES);
            const homeDistrict = rngChoice(DISTRICTS);
            const age = rngInt(18, 55);
            const isRepeat = rng() < 0.35;
            const gangId = rng() < 0.4 ? rngInt(1, 8) : null;

            suspects.push({
                id: `S${String(i).padStart(4, '0')}`,
                name: `${firstName} ${lastName}`,
                gender: isMale ? 'M' : 'F',
                age,
                homeDistrictId: homeDistrict.id,
                homeDistrict: homeDistrict.name,
                isRepeatOffender: isRepeat,
                gangId,
                moProfile: [rngChoice(MODUS_OPERANDI), ...(rng() < 0.4 ? [rngChoice(MODUS_OPERANDI)] : [])],
                riskScore: 0,
                incidentIds: [],
                crimeTypes: [],
                operatingDistricts: [homeDistrict.id]
            });
        }
        this.suspects = suspects;
    }

    // ── Victims ───────────────────────────────────────────────
    _generateVictims(count = 300) {
        const victims = [];
        for (let i = 1; i <= count; i++) {
            const isMale = rng() > 0.45;
            const firstName = rngChoice(isMale ? FIRST_NAMES_M : FIRST_NAMES_F);
            const lastName = rngChoice(LAST_NAMES);
            victims.push({
                id: `V${String(i).padStart(4, '0')}`,
                name: `${firstName} ${lastName}`,
                gender: isMale ? 'M' : 'F',
                age: rngInt(12, 70),
                districtId: rngChoice(DISTRICTS).id,
                incidentIds: []
            });
        }
        this.victims = victims;
    }

    // ── Incidents ─────────────────────────────────────────────
    _generateIncidents(count = 5000) {
        const incidents = [];
        const startDate = new Date('2023-01-01');
        const endDate = new Date('2026-07-01');
        const timeRange = endDate.getTime() - startDate.getTime();

        for (let i = 1; i <= count; i++) {
            const district = this._weightedDistrict();
            const station = rngChoice(this.policeStations.filter(s => s.districtId === district.id));
            const crimeType = this._weightedCrimeType(district);

            // Temporal patterns
            const date = new Date(startDate.getTime() + rng() * timeRange);
            const month = date.getMonth();
            // Summer months (March-June) have slightly more crime
            if (month >= 2 && month <= 5 && rng() < 0.15) {
                date.setTime(startDate.getTime() + rng() * timeRange);
            }

            // Time of day patterns
            let hour;
            if (crimeType.category === 'Property') {
                hour = rng() < 0.6 ? rngInt(20, 28) % 24 : rngInt(0, 23);
            } else if (crimeType.category === 'Violent') {
                hour = rng() < 0.4 ? rngInt(18, 26) % 24 : rngInt(0, 23);
            } else {
                hour = rngInt(0, 23);
            }
            date.setHours(hour, rngInt(0, 59));

            // Location jitter around station
            const lat = station.lat + (rng() - 0.5) * 0.08;
            const lng = station.lng + (rng() - 0.5) * 0.08;

            // Assign suspects (1-3 per incident)
            const suspectCount = crimeType.category === 'Organized' ? rngInt(2, 4) : rngInt(1, 2);
            const assignedSuspects = [];
            for (let s = 0; s < suspectCount && s < this.suspects.length; s++) {
                // Prefer suspects from same district or gang
                let suspect;
                if (rng() < 0.6) {
                    const localSuspects = this.suspects.filter(su => su.homeDistrictId === district.id && !assignedSuspects.includes(su.id));
                    suspect = localSuspects.length > 0 ? rngChoice(localSuspects) : rngChoice(this.suspects);
                } else {
                    suspect = rngChoice(this.suspects);
                }
                if (suspect && !assignedSuspects.includes(suspect.id)) {
                    assignedSuspects.push(suspect.id);
                    suspect.incidentIds.push(`INC${String(i).padStart(5, '0')}`);
                    if (!suspect.crimeTypes.includes(crimeType.name)) suspect.crimeTypes.push(crimeType.name);
                    if (!suspect.operatingDistricts.includes(district.id)) suspect.operatingDistricts.push(district.id);
                }
            }

            // Assign victims (1-2 per incident)
            const victimCount = rngInt(1, 2);
            const assignedVictims = [];
            for (let v = 0; v < victimCount; v++) {
                const victim = rngChoice(this.victims);
                if (victim && !assignedVictims.includes(victim.id)) {
                    assignedVictims.push(victim.id);
                    victim.incidentIds.push(`INC${String(i).padStart(5, '0')}`);
                }
            }

            const statuses = ['Reported', 'Under Investigation', 'Chargesheeted', 'Closed', 'Convicted'];
            const statusWeights = [0.15, 0.25, 0.20, 0.25, 0.15];
            const mo = crimeType.category === 'White Collar'
                ? rngChoice(MODUS_OPERANDI.filter(m => m.includes('fraud') || m.includes('Phishing') || m.includes('Identity') || m.includes('SIM') || m.includes('Social') || m.includes('Ponzi') || m.includes('Online')))
                : rngChoice(MODUS_OPERANDI);

            incidents.push({
                id: `INC${String(i).padStart(5, '0')}`,
                crimeTypeId: crimeType.id,
                crimeType: crimeType.name,
                crimeCategory: crimeType.category,
                ipcSection: crimeType.ipc,
                severity: crimeType.severity,
                districtId: district.id,
                districtName: district.name,
                stationId: station.id,
                stationName: station.name,
                date: date.toISOString(),
                year: date.getFullYear(),
                month: date.getMonth() + 1,
                dayOfWeek: date.getDay(),
                hour,
                lat, lng,
                suspectIds: assignedSuspects,
                victimIds: assignedVictims,
                modusOperandi: mo || rngChoice(MODUS_OPERANDI),
                status: rngWeighted(statuses, statusWeights),
                firNumber: `FIR/${date.getFullYear()}/${String(rngInt(1, 9999)).padStart(4, '0')}`
            });
        }

        this.incidents = incidents;
    }

    _weightedDistrict() {
        // Weight by population + urbanization, then apply real-world NCRB-based multipliers
        const weights = DISTRICTS.map(d => {
            let base = (d.population / 1000000) * (1 + d.urbanRate);
            if (d.name === "Bengaluru Urban") base *= 8.5; // Bengaluru accounts for a massive chunk of state crime
            else if (d.name === "Mysuru" || d.name === "Belagavi" || d.name === "Dakshina Kannada") base *= 1.8;
            else if (d.name === "Hubballi-Dharwad" || d.name === "Dharwad") base *= 1.5;
            return base;
        });
        return rngWeighted(DISTRICTS, weights);
    }

    _weightedCrimeType(district) {
        const weights = CRIME_TYPES.map(ct => {
            let w = ct.baseWeight;
            // Urban bias: cybercrime, vehicle theft higher in urban areas
            w *= (1 + ct.urbanBias * district.urbanRate);
            // Unemployment correlation for property crime
            if (ct.category === 'Property') w *= (1 + district.unemploymentRate * 3);
            return w;
        });
        return rngWeighted(CRIME_TYPES, weights);
    }

    // ── Update suspect risk scores ────────────────────────────
    _computeRiskScores() {
        for (const suspect of this.suspects) {
            let score = 0;
            score += suspect.incidentIds.length * 15;
            score += suspect.isRepeatOffender ? 20 : 0;
            score += suspect.operatingDistricts.length > 1 ? 15 : 0;
            score += suspect.gangId ? 10 : 0;
            const severities = suspect.incidentIds.map(iid => {
                const inc = this.incidents.find(i => i.id === iid);
                return inc ? inc.severity : 0;
            });
            score += severities.reduce((a, b) => a + b, 0) * 2;
            suspect.riskScore = Math.min(100, score);
        }
    }

    // ── Build Network Data ────────────────────────────────────
    _buildNetworkData() {
        const nodes = [];
        const edges = [];
        const edgeSet = new Set();

        // Add suspect nodes
        for (const s of this.suspects) {
            if (s.incidentIds.length === 0) continue;
            nodes.push({
                id: s.id,
                label: s.name,
                type: 'suspect',
                group: s.gangId ? `gang${s.gangId}` : 'lone',
                size: 10 + s.incidentIds.length * 3,
                riskScore: s.riskScore,
                details: s
            });
        }

        // Connect suspects who share incidents
        for (const inc of this.incidents) {
            if (inc.suspectIds.length > 1) {
                for (let i = 0; i < inc.suspectIds.length; i++) {
                    for (let j = i + 1; j < inc.suspectIds.length; j++) {
                        const key = [inc.suspectIds[i], inc.suspectIds[j]].sort().join('-');
                        if (!edgeSet.has(key)) {
                            edgeSet.add(key);
                            edges.push({
                                id: `E_${key}`,
                                source: inc.suspectIds[i],
                                target: inc.suspectIds[j],
                                type: 'co_accused',
                                label: inc.crimeType,
                                incidentId: inc.id
                            });
                        }
                    }
                }
            }
        }

        // Connect suspects in same gang
        const gangs = {};
        for (const s of this.suspects) {
            if (s.gangId && s.incidentIds.length > 0) {
                if (!gangs[s.gangId]) gangs[s.gangId] = [];
                gangs[s.gangId].push(s.id);
            }
        }
        for (const gid in gangs) {
            const members = gangs[gid];
            for (let i = 0; i < members.length; i++) {
                for (let j = i + 1; j < members.length; j++) {
                    const key = [members[i], members[j]].sort().join('-');
                    if (!edgeSet.has(key)) {
                        edgeSet.add(key);
                        edges.push({
                            id: `E_${key}`,
                            source: members[i],
                            target: members[j],
                            type: 'gang_member',
                            label: `Gang ${gid}`
                        });
                    }
                }
            }
        }

        // Add key location nodes
        const locationCounts = {};
        for (const inc of this.incidents) {
            const key = inc.stationName;
            if (!locationCounts[key]) locationCounts[key] = { count: 0, lat: inc.lat, lng: inc.lng, districtName: inc.districtName, stationId: inc.stationId };
            locationCounts[key].count++;
        }
        const topLocations = Object.entries(locationCounts).sort((a, b) => b[1].count - a[1].count).slice(0, 20);
        for (const [name, data] of topLocations) {
            const locId = `LOC_${data.stationId}`;
            nodes.push({
                id: locId,
                label: name,
                type: 'location',
                group: 'location',
                size: 8 + data.count / 10,
                details: data
            });

            // Connect suspects to top locations where they committed crimes
            for (const inc of this.incidents.filter(i => i.stationId === data.stationId)) {
                for (const sid of inc.suspectIds) {
                    const key = `${sid}-${locId}`;
                    if (!edgeSet.has(key)) {
                        edgeSet.add(key);
                        edges.push({
                            id: `E_${key}`,
                            source: sid,
                            target: locId,
                            type: 'operates_at',
                            label: 'Operates'
                        });
                    }
                }
            }
        }

        this.networks = { nodes, edges, gangs };
    }

    // ── Master Generate ───────────────────────────────────────
    _generate() {
        this._generateSuspects(120);
        this._generateVictims(300);
        this._generateIncidents(5000);
        this._computeRiskScores();
        this._buildNetworkData();
    }

    // ═══════════════════════════════════════════════════════════
    // QUERY API
    // ═══════════════════════════════════════════════════════════

    getIncidents(filters = {}) {
        let result = this.incidents;
        if (filters.districtId) result = result.filter(i => i.districtId === filters.districtId);
        if (filters.crimeTypeId) result = result.filter(i => i.crimeTypeId === filters.crimeTypeId);
        if (filters.category) result = result.filter(i => i.crimeCategory === filters.category);
        if (filters.startDate) result = result.filter(i => new Date(i.date) >= new Date(filters.startDate));
        if (filters.endDate) result = result.filter(i => new Date(i.date) <= new Date(filters.endDate));
        if (filters.year) result = result.filter(i => i.year === filters.year);
        if (filters.severity) result = result.filter(i => i.severity >= filters.severity);
        return result;
    }

    getDistrictStats(districtId = null) {
        const districts = districtId ? [this.districts.find(d => d.id === districtId)] : this.districts;
        return districts.map(d => {
            const incidents = this.incidents.filter(i => i.districtId === d.id);
            const crimeRate = (incidents.length / d.population) * 100000;
            const byType = {};
            for (const ct of CRIME_TYPES) {
                byType[ct.name] = incidents.filter(i => i.crimeTypeId === ct.id).length;
            }
            const byYear = {};
            for (const inc of incidents) {
                byYear[inc.year] = (byYear[inc.year] || 0) + 1;
            }
            const clearanceRate = incidents.filter(i => i.status === 'Convicted' || i.status === 'Chargesheeted').length / Math.max(incidents.length, 1);

            return {
                districtId: d.id,
                districtName: d.name,
                totalCrimes: incidents.length,
                crimeRate: Math.round(crimeRate * 10) / 10,
                population: d.population,
                urbanRate: d.urbanRate,
                literacyRate: d.literacyRate,
                unemploymentRate: d.unemploymentRate,
                gdpPerCapita: d.gdpPerCapita,
                clearanceRate: Math.round(clearanceRate * 100),
                byType,
                byYear,
                lat: d.lat,
                lng: d.lng
            };
        });
    }

    getMonthlyTrend(filters = {}) {
        const incidents = this.getIncidents(filters);
        const monthly = {};
        for (const inc of incidents) {
            const key = `${inc.year}-${String(inc.month).padStart(2, '0')}`;
            monthly[key] = (monthly[key] || 0) + 1;
        }
        return Object.entries(monthly).sort((a, b) => a[0].localeCompare(b[0])).map(([month, count]) => ({ month, count }));
    }

    getHourlyDistribution(filters = {}) {
        const incidents = this.getIncidents(filters);
        const hourly = new Array(24).fill(0);
        for (const inc of incidents) hourly[inc.hour]++;
        return hourly.map((count, hour) => ({ hour, count }));
    }

    getDayOfWeekDistribution(filters = {}) {
        const incidents = this.getIncidents(filters);
        const days = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
        const dist = new Array(7).fill(0);
        for (const inc of incidents) dist[inc.dayOfWeek]++;
        return dist.map((count, i) => ({ day: days[i], count }));
    }

    getCrimeTypeDistribution(filters = {}) {
        const incidents = this.getIncidents(filters);
        const dist = {};
        for (const inc of incidents) {
            dist[inc.crimeType] = (dist[inc.crimeType] || 0) + 1;
        }
        return Object.entries(dist).sort((a, b) => b[1] - a[1]).map(([type, count]) => ({ type, count }));
    }

    getCategoryDistribution(filters = {}) {
        const incidents = this.getIncidents(filters);
        const dist = {};
        for (const inc of incidents) {
            dist[inc.crimeCategory] = (dist[inc.crimeCategory] || 0) + 1;
        }
        return Object.entries(dist).sort((a, b) => b[1] - a[1]).map(([category, count]) => ({ category, count }));
    }

    getTopHotspots(n = 10, filters = {}) {
        const stats = this.getDistrictStats();
        return stats.sort((a, b) => b.crimeRate - a.crimeRate).slice(0, n);
    }

    getSuspectProfile(suspectId) {
        const suspect = this.suspects.find(s => s.id === suspectId);
        if (!suspect) return null;
        const incidents = this.incidents.filter(i => suspect.incidentIds.includes(i.id));
        const associates = new Set();
        for (const inc of incidents) {
            for (const sid of inc.suspectIds) {
                if (sid !== suspectId) associates.add(sid);
            }
        }
        return {
            ...suspect,
            incidents,
            associates: [...associates].map(aid => this.suspects.find(s => s.id === aid)).filter(Boolean),
            timeline: incidents.sort((a, b) => new Date(a.date) - new Date(b.date))
        };
    }

    getRepeatOffenders() {
        return this.suspects.filter(s => s.incidentIds.length >= 2).sort((a, b) => b.riskScore - a.riskScore);
    }

    getGangs() {
        const gangs = {};
        for (const s of this.suspects) {
            if (s.gangId && s.incidentIds.length > 0) {
                if (!gangs[s.gangId]) gangs[s.gangId] = { id: s.gangId, members: [], totalIncidents: 0, districts: new Set(), crimeTypes: new Set() };
                gangs[s.gangId].members.push(s);
                gangs[s.gangId].totalIncidents += s.incidentIds.length;
                s.operatingDistricts.forEach(d => gangs[s.gangId].districts.add(d));
                s.crimeTypes.forEach(ct => gangs[s.gangId].crimeTypes.add(ct));
            }
        }
        return Object.values(gangs).map(g => ({
            ...g,
            districts: [...g.districts],
            crimeTypes: [...g.crimeTypes],
            districtNames: [...g.districts].map(did => DISTRICTS.find(d => d.id === did)?.name).filter(Boolean)
        })).sort((a, b) => b.totalIncidents - a.totalIncidents);
    }

    getHeatmapData(filters = {}) {
        const incidents = this.getIncidents(filters);
        return incidents.map(i => [i.lat, i.lng, i.severity / 10]);
    }

    getSummaryStats(filters = {}) {
        const incidents = this.getIncidents(filters);
        const totalCrimes = incidents.length;
        const activeCases = incidents.filter(i => i.status === 'Under Investigation' || i.status === 'Reported').length;
        const solvedCases = incidents.filter(i => i.status === 'Convicted' || i.status === 'Chargesheeted').length;
        const clearanceRate = Math.round((solvedCases / Math.max(totalCrimes, 1)) * 100);
        const avgSeverity = incidents.reduce((s, i) => s + i.severity, 0) / Math.max(totalCrimes, 1);
        const uniqueSuspects = new Set(incidents.flatMap(i => i.suspectIds)).size;
        const uniqueVictims = new Set(incidents.flatMap(i => i.victimIds)).size;
        const highRiskDistricts = this.getTopHotspots(5);

        return {
            totalCrimes,
            activeCases,
            solvedCases,
            clearanceRate,
            avgSeverity: Math.round(avgSeverity * 10) / 10,
            uniqueSuspects,
            uniqueVictims,
            highRiskDistricts,
            repeatOffenders: this.getRepeatOffenders().length,
            gangCount: this.getGangs().length
        };
    }

    getYearlyComparison() {
        const years = [2023, 2024, 2025, 2026];
        return years.map(year => {
            const incidents = this.getIncidents({ year });
            return {
                year,
                total: incidents.length,
                byCategory: this.getCategoryDistribution({ year }),
                byType: this.getCrimeTypeDistribution({ year })
            };
        });
    }

    getDistrictCorrelationData() {
        return this.getDistrictStats().map(ds => ({
            district: ds.districtName,
            crimeRate: ds.crimeRate,
            urbanRate: ds.urbanRate * 100,
            literacyRate: ds.literacyRate * 100,
            unemploymentRate: ds.unemploymentRate * 100,
            population: ds.population,
            gdpPerCapita: ds.gdpPerCapita,
            clearanceRate: ds.clearanceRate
        }));
    }

    // Anomaly detection data
    getAnomalies() {
        const districtStats = this.getDistrictStats();
        const anomalies = [];

        for (const ds of districtStats) {
            // Check for each crime type if current rate deviates from overall mean
            const totalByType = {};
            for (const ct of CRIME_TYPES) {
                totalByType[ct.name] = this.incidents.filter(i => i.crimeTypeId === ct.id).length / DISTRICTS.length;
            }

            for (const ct of CRIME_TYPES) {
                const districtCount = ds.byType[ct.name] || 0;
                const avgCount = totalByType[ct.name];
                const deviation = avgCount > 0 ? (districtCount - avgCount) / Math.max(avgCount, 1) : 0;

                if (Math.abs(deviation) > 1.2) {
                    anomalies.push({
                        districtId: ds.districtId,
                        districtName: ds.districtName,
                        crimeType: ct.name,
                        expected: Math.round(avgCount),
                        actual: districtCount,
                        deviation: Math.round(deviation * 100) / 100,
                        severity: Math.abs(deviation) > 2 ? 'Critical' : Math.abs(deviation) > 1.5 ? 'High' : 'Medium',
                        direction: deviation > 0 ? 'above' : 'below'
                    });
                }
            }
        }

        return anomalies.sort((a, b) => Math.abs(b.deviation) - Math.abs(a.deviation));
    }
}

// ── Global Instance ───────────────────────────────────────────
const crimeData = new CrimeDataStore();
console.log(`[CrimeIntel] Data generated: ${crimeData.incidents.length} incidents, ${crimeData.suspects.length} suspects, ${crimeData.policeStations.length} stations`);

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
            if (Math.abs(z) > 1.8) {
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
