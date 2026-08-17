const fs = require('fs');
const path = require('path');

const DATA_DIR = path.join(__dirname, '..', 'data');
const LEADS_FILE = path.join(DATA_DIR, 'leads.json');
const SETTINGS_FILE = path.join(DATA_DIR, 'settings.json');

// Ensure data folder exists
if (!fs.existsSync(DATA_DIR)) {
  fs.mkdirSync(DATA_DIR, { recursive: true });
}

// Pipeline Stages configuration
const PIPELINE_STAGES = [
  { id: 'discovered', label: 'Descoberto', color: '#6366f1', icon: 'compass' },
  { id: 'contacted', label: 'Primeiro Contato Feito', color: '#0ea5e9', icon: 'paper-plane' },
  { id: 'in_negotiation', label: 'Em Conversa / ReuniÃ£o', color: '#f59e0b', icon: 'comments' },
  { id: 'proposal_sent', label: 'Proposta Enviada', color: '#8b5cf6', icon: 'file-invoice-dollar' },
  { id: 'won', label: 'Fechado ðŸŽ‰ (Vendido)', color: '#10b981', icon: 'trophy' },
  { id: 'lost', label: 'Recusado / Sem Interesse', color: '#ef4444', icon: 'ban' }
];

// Initialize default files if missing
function initStorage() {
  if (!fs.existsSync(LEADS_FILE)) {
    fs.writeFileSync(LEADS_FILE, JSON.stringify([], null, 2), 'utf-8');
  }
  if (!fs.existsSync(SETTINGS_FILE)) {
    const defaultSettings = {
      developerName: 'Nathan',
      developerRole: 'Desenvolvedor Web & Criador de SoluÃ§Ãµes Digitais',
      defaultCity: 'Minha RegiÃ£o',
      googleApiKey: process.env.GOOGLE_API_KEY || '',
      customScripts: []
    };
    fs.writeFileSync(SETTINGS_FILE, JSON.stringify(defaultSettings, null, 2), 'utf-8');
  } else {
    // Update existing settings with the Google API key
    try {
      const current = JSON.parse(fs.readFileSync(SETTINGS_FILE, 'utf-8'));
      if (!current.googleApiKey || current.googleApiKey.length < 5) {
        current.googleApiKey = '';
        fs.writeFileSync(SETTINGS_FILE, JSON.stringify(current, null, 2), 'utf-8');
      }
    } catch (e) {}
  }
}

initStorage();

function readLeads() {
  try {
    const data = fs.readFileSync(LEADS_FILE, 'utf-8');
    return JSON.parse(data || '[]');
  } catch (err) {
    console.error('Error reading leads:', err);
    return [];
  }
}

function writeLeads(leads) {
  try {
    fs.writeFileSync(LEADS_FILE, JSON.stringify(leads, null, 2), 'utf-8');
    return true;
  } catch (err) {
    console.error('Error writing leads:', err);
    return false;
  }
}

function readSettings() {
  try {
    const data = fs.readFileSync(SETTINGS_FILE, 'utf-8');
    return JSON.parse(data || '{}');
  } catch (err) {
    return { developerName: 'Nathan' };
  }
}

function writeSettings(settings) {
  try {
    fs.writeFileSync(SETTINGS_FILE, JSON.stringify(settings, null, 2), 'utf-8');
    return true;
  } catch (err) {
    return false;
  }
}

// CRM Operations
const CRM = {
  getPipelineStages() {
    return PIPELINE_STAGES;
  },

  getAllLeads() {
    return readLeads();
  },

  getLeadById(id) {
    const leads = readLeads();
    return leads.find(lead => lead.id === id) || null;
  },

  saveLead(leadData) {
    const leads = readLeads();
    const existingIndex = leads.findIndex(l => l.id === leadData.id);

    const now = new Date().toISOString();
    const leadRecord = {
      id: leadData.id || `lead_${Date.now()}_${Math.random().toString(36).substring(2, 7)}`,
      name: leadData.name,
      category: leadData.category || 'ComÃ©rcio Local',
      categoryType: leadData.categoryType || 'general',
      address: leadData.address || '',
      city: leadData.city || '',
      suburb: leadData.suburb || '',
      lat: leadData.lat || null,
      lon: leadData.lon || null,
      phone: leadData.phone || { raw: '', clean: '', whatsappUrl: '' },
      website: leadData.website || null,
      instagram: leadData.instagram || null,
      opportunityType: leadData.opportunityType || 'sem_site',
      opportunityScore: leadData.opportunityScore || 80,
      opportunityBadge: leadData.opportunityBadge || 'Lead Quente',
      suggestedServices: leadData.suggestedServices || [],
      pitchAngle: leadData.pitchAngle || '',
      status: leadData.status || 'discovered',
      dealValue: leadData.dealValue !== undefined ? Number(leadData.dealValue) : 0,
      notes: leadData.notes || '',
      history: leadData.history || [
        { date: now, text: 'Lead salvo no CRM' }
      ],
      createdAt: existingIndex >= 0 ? leads[existingIndex].createdAt : now,
      updatedAt: now
    };

    if (existingIndex >= 0) {
      leads[existingIndex] = { ...leads[existingIndex], ...leadRecord };
    } else {
      leads.unshift(leadRecord);
    }

    writeLeads(leads);
    return leadRecord;
  },

  updateLead(id, updates) {
    const leads = readLeads();
    const index = leads.findIndex(l => l.id === id);
    if (index === -1) return null;

    const current = leads[index];
    const now = new Date().toISOString();

    let history = current.history || [];
    if (updates.status && updates.status !== current.status) {
      const stageName = PIPELINE_STAGES.find(s => s.id === updates.status)?.label || updates.status;
      history.push({
        date: now,
        text: `Status alterado para "${stageName}"`
      });
    }
    if (updates.noteEntry) {
      history.push({
        date: now,
        text: updates.noteEntry
      });
    }

    leads[index] = {
      ...current,
      ...updates,
      history: history,
      updatedAt: now
    };

    writeLeads(leads);
    return leads[index];
  },

  deleteLead(id) {
    const leads = readLeads();
    const filtered = leads.filter(l => l.id !== id);
    writeLeads(filtered);
    return true;
  },

  getStats() {
    const leads = readLeads();
    const stats = {
      totalLeads: leads.length,
      byStage: {},
      totalPipelineValue: 0,
      totalWonValue: 0,
      hotLeadsCount: leads.filter(l => l.opportunityScore >= 85).length,
      withoutWebsiteCount: leads.filter(l => !l.website).length
    };

    for (const stage of PIPELINE_STAGES) {
      stats.byStage[stage.id] = 0;
    }

    for (const lead of leads) {
      const stage = lead.status || 'discovered';
      stats.byStage[stage] = (stats.byStage[stage] || 0) + 1;

      const value = Number(lead.dealValue) || 0;
      stats.totalPipelineValue += value;
      if (stage === 'won') {
        stats.totalWonValue += value;
      }
    }

    return stats;
  },

  getSettings() {
    return readSettings();
  },

  saveSettings(newSettings) {
    const current = readSettings();
    const updated = { ...current, ...newSettings };
    writeSettings(updated);
    return updated;
  }
};

module.exports = CRM;

