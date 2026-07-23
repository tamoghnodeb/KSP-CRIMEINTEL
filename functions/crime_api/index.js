const express = require('express');
const catalyst = require('zcatalyst-sdk-node');

const app = express();
app.use(express.json());

// Helper to initialize Catalyst SDK
const initializeCatalyst = (req) => {
    return catalyst.initialize(req);
};

// API: Get incidents (mapped from CaseMaster)
app.get('/api/incidents', async (req, res) => {
    try {
        const app = initializeCatalyst(req);
        const datastore = app.datastore();
        
        // ZCQL Query to fetch data joining CaseMaster, CrimeHead, CaseStatus
        const zcql = app.zcql();
        const query = `
            SELECT 
                CaseMaster.CrimeNo,
                CaseMaster.CaseMasterID,
                CaseMaster.CrimeRegisteredDate,
                CrimeHead.CrimeGroupName,
                CaseStatusMaster.CaseStatusName,
                Unit.UnitName,
                District.DistrictName,
                Inv_OccuranceTime.latitude,
                Inv_OccuranceTime.longitude
            FROM CaseMaster 
            LEFT JOIN CrimeHead ON CaseMaster.CrimeMajorHeadID = CrimeHead.CrimeHeadID
            LEFT JOIN CaseStatusMaster ON CaseMaster.CaseStatusID = CaseStatusMaster.CaseStatusID
            LEFT JOIN Unit ON CaseMaster.PoliceStationID = Unit.UnitID
            LEFT JOIN District ON Unit.DistrictID = District.DistrictID
            LEFT JOIN Inv_OccuranceTime ON CaseMaster.CaseMasterID = Inv_OccuranceTime.CaseMasterID
            LIMIT 500
        `;
        
        const result = await zcql.executeZCQLQuery(query);
        
        // Transform for frontend
        const incidents = result.map(row => ({
            id: row.CaseMaster.CaseMasterID,
            crimeNo: row.CaseMaster.CrimeNo,
            crimeType: row.CrimeHead.CrimeGroupName || "General",
            date: row.CaseMaster.CrimeRegisteredDate,
            status: row.CaseStatusMaster.CaseStatusName,
            stationName: row.Unit.UnitName,
            districtName: row.District.DistrictName,
            lat: row.Inv_OccuranceTime.latitude || 15.3173,
            lng: row.Inv_OccuranceTime.longitude || 75.7139,
            severity: 5 // Default derived severity
        }));
        
        res.status(200).json(incidents);
    } catch (err) {
        // Fallback for when tables are not yet initialized or empty
        res.status(500).json({ error: err.message, fallbackSuggested: true });
    }
});

// API: Get Network Data (Accused, Victims, Co-accused)
app.get('/api/network', async (req, res) => {
    try {
        const app = initializeCatalyst(req);
        const zcql = app.zcql();
        
        // Fetch all accused grouped by CaseMaster to form networks
        const query = `
            SELECT Accused.AccusedName, Accused.AgeYear, Accused.GenderID, Accused.CaseMasterID
            FROM Accused
            LIMIT 500
        `;
        const result = await zcql.executeZCQLQuery(query);
        
        res.status(200).json(result);
    } catch (err) {
        res.status(500).json({ error: err.message, fallbackSuggested: true });
    }
});

// API: Health check
app.get('/api/health', (req, res) => {
    res.status(200).json({ status: 'Catalyst API Active', version: '2.0' });
});

module.exports = app;
