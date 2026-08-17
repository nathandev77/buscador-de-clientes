const express = require('express');
const cors = require('cors');
const path = require('path');
const { geocodeAddress, searchNearbyBusinesses, normalizePhoneNumber } = require('./services/overpassService');
const { searchGooglePlaces } = require('./services/googlePlacesService');
const { searchGoogleDirect } = require('./services/googleScraperService');
const { DEFAULT_SCRIPTS, auditWebsiteUrl, renderScriptMessage } = require('./services/auditService');
const CRM = require('./services/crmDatabase');

const app = express();
const PORT = process.env.PORT || 3000;

// Middlewares
app.use(cors());
app.use(express.json());
app.use(express.static(path.join(__dirname, '..', 'public')));

// --- API ROUTES ---

// 1. Geocode address / city / neighborhood
app.get('/api/geocode', async (req, res) => {
  try {
    const { q } = req.query;
    if (!q || q.trim().length === 0) {
      return res.status(400).json({ error: 'Termo de busca obrigatório' });
    }
    const results = await geocodeAddress(q);
    res.json({ results });
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

// 2. Search local businesses by coordinates & radius (Multi-Engine)
app.get('/api/search', async (req, res) => {
  try {
    const lat = parseFloat(req.query.lat);
    const lon = parseFloat(req.query.lon);
    const radius = parseInt(req.query.radius) || 2000;
    const category = req.query.category || 'all';
    const keyword = req.query.keyword || '';
    const city = req.query.city || '';
    const engine = req.query.engine || 'google_direct';

    if (isNaN(lat) || isNaN(lon)) {
      return res.status(400).json({ error: 'Coordenadas de latitude e longitude inválidas' });
    }

    // 1. Direct Web Google Search (No API key / No Credit Card required)
    if (engine === 'google_direct') {
      try {
        const directResults = await searchGoogleDirect({
          cityOrAddress: city || `${lat},${lon}`,
          category,
          keyword,
          lat,
          lon
        });

        if (directResults.leads && directResults.leads.length > 0) {
          return res.json(directResults);
        }
      } catch (err) {
        console.warn('Google Direct search error, falling back to OSM:', err.message);
      }
    }

    // 2. Official Google Places API (if key present)
    const settings = CRM.getSettings();
    const apiKey = settings.googleApiKey;

    if (engine === 'google' && apiKey) {
      try {
        const googleResults = await searchGooglePlaces({
          apiKey,
          lat,
          lon,
          radius,
          category,
          keyword
        });
        return res.json(googleResults);
      } catch (gError) {
        console.warn('Google Places API error, falling back to OSM:', gError.message);
      }
    }

    // 3. OpenStreetMap Extended Engine
    const data = await searchNearbyBusinesses({ lat, lon, radius, category, keyword });
    res.json(data);
  } catch (error) {
    console.error('Search error:', error);
    res.status(500).json({ error: error.message });
  }
});

// 3. Audit website URL
app.post('/api/audit', async (req, res) => {
  try {
    const { url } = req.body;
    if (!url) {
      return res.status(400).json({ error: 'URL do site é obrigatória' });
    }
    const audit = await auditWebsiteUrl(url);
    res.json(audit);
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

// 4. Outreach script templates & custom rendering
app.get('/api/templates', (req, res) => {
  const settings = CRM.getSettings();
  const custom = settings.customScripts || [];
  res.json({
    defaultTemplates: DEFAULT_SCRIPTS,
    customTemplates: custom
  });
});

app.post('/api/templates/render', (req, res) => {
  const { template, lead } = req.body;
  const settings = CRM.getSettings();
  const developerName = settings.developerName || 'Nathan';
  
  if (!template || !lead) {
    return res.status(400).json({ error: 'Template e Lead são obrigatórios' });
  }

  const rendered = renderScriptMessage(template, lead, developerName);
  res.json({ renderedMessage: rendered });
});

// 5. CRM Pipeline Stages
app.get('/api/crm/stages', (req, res) => {
  res.json({ stages: CRM.getPipelineStages() });
});

// 6. CRM Leads Management
app.get('/api/crm/leads', (req, res) => {
  const leads = CRM.getAllLeads();
  res.json({ leads });
});

app.post('/api/crm/leads', (req, res) => {
  const leadData = req.body;
  if (!leadData.name) {
    return res.status(400).json({ error: 'Nome do lead é obrigatório' });
  }
  const saved = CRM.saveLead(leadData);
  res.json({ success: true, lead: saved });
});

app.get('/api/crm/leads/:id', (req, res) => {
  const lead = CRM.getLeadById(req.params.id);
  if (!lead) {
    return res.status(404).json({ error: 'Lead não encontrado' });
  }
  res.json({ lead });
});

app.put('/api/crm/leads/:id', (req, res) => {
  const updated = CRM.updateLead(req.params.id, req.body);
  if (!updated) {
    return res.status(404).json({ error: 'Lead não encontrado' });
  }
  res.json({ success: true, lead: updated });
});

app.delete('/api/crm/leads/:id', (req, res) => {
  const ok = CRM.deleteLead(req.params.id);
  res.json({ success: ok });
});

// 7. CRM Dashboard Stats
app.get('/api/crm/stats', (req, res) => {
  const stats = CRM.getStats();
  res.json({ stats });
});

// 8. User / Developer Profile Settings
app.get('/api/settings', (req, res) => {
  const settings = CRM.getSettings();
  res.json({ settings });
});

app.post('/api/settings', (req, res) => {
  const updated = CRM.saveSettings(req.body);
  res.json({ success: true, settings: updated });
});

// Fallback to index.html
app.get('*', (req, res) => {
  res.sendFile(path.join(__dirname, '..', 'public', 'index.html'));
});

// Start Server
app.listen(PORT, () => {
  console.log(`====================================================`);
  console.log(`🚀 Buscador de Clientes & CRM para Dev Web rodando!`);
  console.log(`🌐 Acesse no seu navegador: http://localhost:${PORT}`);
  console.log(`====================================================`);
});
