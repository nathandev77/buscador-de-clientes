/**
 * APP ORCHESTRATOR & MAIN APPLICATION CONTROLLER
 */

const App = {
  activeTab: 'radar',
  settings: {
    developerName: 'Nathan',
    developerRole: 'Desenvolvedor Web & Criador de Soluções Digitais',
    defaultCity: 'Minha Região'
  },
  currentLeadForWhatsApp: null,
  currentLeadForEdit: null,

  async init() {
    await this.loadSettings();
    MapController.init();
    Prospector.init();
    CRMController.init();
    this.bindGlobalEvents();
    this.renderScriptsTab();
  },

  async loadSettings() {
    try {
      const res = await fetch('/api/settings');
      const data = await res.json();
      if (data.settings) {
        this.settings = { ...this.settings, ...data.settings };
        this.updateProfileUI();
      }
    } catch (err) {
      console.warn('Could not load settings:', err);
    }
  },

  updateProfileUI() {
    const devNameEl = document.getElementById('header-dev-name');
    const waDevNameInput = document.getElementById('wa-dev-name-input');
    const settingsNameInput = document.getElementById('settings-dev-name');
    const settingsRoleInput = document.getElementById('settings-dev-role');
    const settingsCityInput = document.getElementById('settings-default-city');
    const settingsGoogleApiKey = document.getElementById('settings-google-api-key');

    if (devNameEl) devNameEl.textContent = this.settings.developerName || 'Nathan Dev';
    if (waDevNameInput) waDevNameInput.value = this.settings.developerName || 'Nathan';
    if (settingsNameInput) settingsNameInput.value = this.settings.developerName || '';
    if (settingsRoleInput) settingsRoleInput.value = this.settings.developerRole || '';
    if (settingsCityInput) settingsCityInput.value = this.settings.defaultCity || '';
    if (settingsGoogleApiKey) settingsGoogleApiKey.value = this.settings.googleApiKey || '';
  },

  bindGlobalEvents() {
    // Navigation Tabs
    const tabs = document.querySelectorAll('.nav-tab');
    tabs.forEach(tab => {
      tab.addEventListener('click', (e) => {
        const targetTab = e.currentTarget.dataset.tab;
        this.switchTab(targetTab);
      });
    });

    // Settings Modal
    const openSettingsBtn = document.getElementById('open-settings-btn');
    const closeSettingsBtn = document.getElementById('btn-close-settings-modal');
    const cancelSettingsBtn = document.getElementById('btn-cancel-settings');
    const saveSettingsBtn = document.getElementById('btn-save-settings');

    if (openSettingsBtn) openSettingsBtn.addEventListener('click', () => this.openSettingsModal());
    if (closeSettingsBtn) closeSettingsBtn.addEventListener('click', () => this.closeSettingsModal());
    if (cancelSettingsBtn) cancelSettingsBtn.addEventListener('click', () => this.closeSettingsModal());
    if (saveSettingsBtn) saveSettingsBtn.addEventListener('click', () => this.saveSettings());

    // WhatsApp Modal
    const closeWaBtn = document.getElementById('btn-close-wa-modal');
    const cancelWaBtn = document.getElementById('btn-cancel-wa-modal');
    const copyWaBtn = document.getElementById('btn-copy-wa-text');
    const launchWaBtn = document.getElementById('btn-launch-whatsapp');
    const scriptSelector = document.getElementById('wa-script-selector');
    const waDevNameInput = document.getElementById('wa-dev-name-input');

    if (closeWaBtn) closeWaBtn.addEventListener('click', () => this.closeWhatsAppModal());
    if (cancelWaBtn) cancelWaBtn.addEventListener('click', () => this.closeWhatsAppModal());
    if (copyWaBtn) copyWaBtn.addEventListener('click', () => this.copyWhatsAppMessage());
    if (launchWaBtn) launchWaBtn.addEventListener('click', () => this.launchWhatsAppOutreach());

    if (scriptSelector) {
      scriptSelector.addEventListener('change', (e) => {
        this.onWhatsAppScriptChange(e.target.value);
      });
    }

    if (waDevNameInput) {
      waDevNameInput.addEventListener('input', () => {
        const currentScriptId = scriptSelector.value;
        this.onWhatsAppScriptChange(currentScriptId);
      });
    }

    // Lead Edit Modal
    const closeLeadBtn = document.getElementById('btn-close-lead-modal');
    const cancelLeadBtn = document.getElementById('btn-cancel-lead-edit');
    const saveLeadBtn = document.getElementById('btn-save-lead-edit');
    const deleteLeadBtn = document.getElementById('btn-delete-lead');

    if (closeLeadBtn) closeLeadBtn.addEventListener('click', () => this.closeLeadEditModal());
    if (cancelLeadBtn) cancelLeadBtn.addEventListener('click', () => this.closeLeadEditModal());
    if (saveLeadBtn) saveLeadBtn.addEventListener('click', () => this.saveLeadEdit());
    if (deleteLeadBtn) deleteLeadBtn.addEventListener('click', () => {
      if (this.currentLeadForEdit) {
        CRMController.deleteLead(this.currentLeadForEdit.id);
        this.closeLeadEditModal();
      }
    });

    // Audit Modal
    const closeAuditBtn = document.getElementById('btn-close-audit-modal');
    const closeAuditFooterBtn = document.getElementById('btn-close-audit-btn');
    if (closeAuditBtn) closeAuditBtn.addEventListener('click', () => this.closeAuditModal());
    if (closeAuditFooterBtn) closeAuditFooterBtn.addEventListener('click', () => this.closeAuditModal());
  },

  switchTab(tabName) {
    this.activeTab = tabName;

    // Update tab buttons
    document.querySelectorAll('.nav-tab').forEach(t => {
      t.classList.toggle('active', t.dataset.tab === tabName);
    });

    // Update views
    document.querySelectorAll('.tab-view').forEach(v => {
      v.classList.toggle('active', v.id === `view-${tabName}`);
      v.classList.toggle('hidden', v.id !== `view-${tabName}`);
    });

    if (tabName === 'radar') {
      MapController.invalidateSize();
    } else if (tabName === 'crm') {
      CRMController.loadLeads();
    }
  },

  // ==================== WHATSAPP OUTREACH MODAL ====================
  openWhatsAppModal(lead) {
    this.currentLeadForWhatsApp = lead;

    const modal = document.getElementById('whatsapp-modal');
    const leadNameEl = document.getElementById('wa-modal-lead-name');
    const leadCatEl = document.getElementById('wa-modal-lead-category');
    const phoneEl = document.getElementById('wa-modal-phone-display');
    const oppBadgeEl = document.getElementById('wa-modal-opp-badge');
    const addressEl = document.getElementById('wa-modal-address-display');
    const scriptSelector = document.getElementById('wa-script-selector');

    if (leadNameEl) leadNameEl.textContent = lead.name;
    if (leadCatEl) leadCatEl.textContent = lead.category || 'Comércio Local';
    if (phoneEl) phoneEl.textContent = lead.phone?.display || lead.phone?.raw || 'Sem telefone registrado';
    if (oppBadgeEl) oppBadgeEl.innerHTML = `<i class="fa-solid fa-bolt"></i><span>${lead.opportunityBadge || 'Oportunidade'}</span>`;
    if (addressEl) addressEl.textContent = lead.address || 'Região Local';

    // Populate scripts
    scriptSelector.innerHTML = '';
    CopyGenerator.scripts.forEach(script => {
      const opt = document.createElement('option');
      opt.value = script.id;
      opt.textContent = script.title;
      // Select best matching script
      if (lead.opportunityType && script.type === lead.opportunityType) {
        opt.selected = true;
      }
      scriptSelector.appendChild(opt);
    });

    // Initial render of textarea
    this.onWhatsAppScriptChange(scriptSelector.value);

    modal.classList.remove('hidden');
  },

  closeWhatsAppModal() {
    const modal = document.getElementById('whatsapp-modal');
    if (modal) modal.classList.add('hidden');
    this.currentLeadForWhatsApp = null;
  },

  onWhatsAppScriptChange(scriptId) {
    if (!this.currentLeadForWhatsApp) return;

    const script = CopyGenerator.scripts.find(s => s.id === scriptId) || CopyGenerator.scripts[0];
    const devName = document.getElementById('wa-dev-name-input').value.trim() || this.settings.developerName;
    const rendered = CopyGenerator.render(script.template, this.currentLeadForWhatsApp, devName);

    const textarea = document.getElementById('wa-message-textarea');
    if (textarea) textarea.value = rendered;
  },

  async copyWhatsAppMessage() {
    const textarea = document.getElementById('wa-message-textarea');
    if (!textarea) return;

    const ok = await CopyGenerator.copyToClipboard(textarea.value);
    if (ok) {
      this.showToast('Mensagem copiada para a área de transferência!', 'success');
    } else {
      this.showToast('Não foi possível copiar automaticamente.', 'error');
    }
  },

  launchWhatsAppOutreach() {
    if (!this.currentLeadForWhatsApp) return;

    const lead = this.currentLeadForWhatsApp;
    const textarea = document.getElementById('wa-message-textarea');
    const message = textarea ? textarea.value : '';
    const nextStage = document.getElementById('wa-move-stage-select').value;

    const rawPhone = lead.phone?.clean || lead.phone?.raw;
    if (!rawPhone) {
      this.showToast('Este comércio não possui telefone registrado. Copie a mensagem para enviar via Instagram ou E-mail!', 'info');
      this.copyWhatsAppMessage();
      return;
    }

    const waUrl = CopyGenerator.buildWhatsAppUrl(rawPhone, message);
    if (waUrl) {
      window.open(waUrl, '_blank');
      this.showToast('Abrindo WhatsApp Web...', 'success');

      // Save or update lead in CRM automatically
      const stageToSave = (nextStage !== 'no_change') ? nextStage : (lead.status || 'contacted');
      CRMController.saveLeadFromRadar({
        ...lead,
        status: stageToSave,
        history: [
          ...(lead.history || []),
          { date: new Date().toISOString(), text: `Abordagem enviada via WhatsApp (${stageToSave})` }
        ]
      });

      this.closeWhatsAppModal();
    }
  },

  // ==================== LEAD EDIT MODAL ====================
  openLeadEditModal(lead, isNewManual = false) {
    this.currentLeadForEdit = lead;

    const modal = document.getElementById('lead-details-modal');
    const title = document.getElementById('lead-modal-title');
    const subtitle = document.getElementById('lead-modal-subtitle');
    const deleteBtn = document.getElementById('btn-delete-lead');

    if (title) title.textContent = isNewManual ? 'Adicionar Novo Lead Manual' : `Editar: ${lead.name}`;
    if (subtitle) subtitle.textContent = lead.category || 'Comércio Local';
    if (deleteBtn) deleteBtn.style.display = isNewManual ? 'none' : 'inline-flex';

    document.getElementById('edit-lead-id').value = lead.id || '';
    document.getElementById('edit-lead-name').value = lead.name || '';
    document.getElementById('edit-lead-category').value = lead.category || '';
    document.getElementById('edit-lead-phone').value = lead.phone?.display || lead.phone?.raw || '';
    document.getElementById('edit-lead-website').value = lead.website || '';
    document.getElementById('edit-lead-stage').value = lead.status || 'discovered';
    document.getElementById('edit-lead-deal-value').value = lead.dealValue || 0;
    document.getElementById('edit-lead-address').value = lead.address || '';
    document.getElementById('edit-lead-notes').value = lead.notes || '';

    // Render history timeline
    const historyContainer = document.getElementById('lead-history-list');
    if (historyContainer) {
      historyContainer.innerHTML = '';
      const history = lead.history || [];
      if (history.length === 0) {
        historyContainer.innerHTML = '<span class="text-muted" style="font-size: 11px;">Nenhuma interação registrada ainda.</span>';
      } else {
        history.slice().reverse().forEach(item => {
          const div = document.createElement('div');
          div.className = 'history-item';
          div.innerHTML = `
            <span>${item.text}</span>
            <span class="history-date">${new Date(item.date).toLocaleDateString('pt-BR')} ${new Date(item.date).toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' })}</span>
          `;
          historyContainer.appendChild(div);
        });
      }
    }

    modal.classList.remove('hidden');
  },

  closeLeadEditModal() {
    const modal = document.getElementById('lead-details-modal');
    if (modal) modal.classList.add('hidden');
    this.currentLeadForEdit = null;
  },

  async saveLeadEdit() {
    const id = document.getElementById('edit-lead-id').value;
    const name = document.getElementById('edit-lead-name').value.trim();
    if (!name) {
      this.showToast('O nome do comércio é obrigatório.', 'error');
      return;
    }

    const rawPhone = document.getElementById('edit-lead-phone').value.trim();
    const phoneClean = rawPhone.replace(/\D/g, '');
    const phoneObj = {
      raw: rawPhone,
      clean: phoneClean,
      display: rawPhone,
      whatsappUrl: phoneClean ? `https://wa.me/55${phoneClean}` : null
    };

    const updates = {
      id: id || `lead_${Date.now()}`,
      name: name,
      category: document.getElementById('edit-lead-category').value.trim(),
      phone: phoneObj,
      website: document.getElementById('edit-lead-website').value.trim() || null,
      status: document.getElementById('edit-lead-stage').value,
      dealValue: parseFloat(document.getElementById('edit-lead-deal-value').value) || 0,
      address: document.getElementById('edit-lead-address').value.trim(),
      notes: document.getElementById('edit-lead-notes').value.trim()
    };

    if (id && !id.startsWith('manual_')) {
      await CRMController.updateLeadDetails(id, updates);
    } else {
      await CRMController.saveLeadFromRadar(updates);
    }

    this.closeLeadEditModal();
  },

  // ==================== AUDIT MODAL ====================
  async openAuditModal(url) {
    const modal = document.getElementById('audit-modal');
    const targetUrlSpan = document.getElementById('audit-modal-target-url');
    const content = document.getElementById('audit-modal-content');

    if (targetUrlSpan) targetUrlSpan.textContent = url;
    if (content) content.innerHTML = '<div class="spinner"></div><p class="text-center">Realizando diagnóstico em tempo real do site...</p>';

    modal.classList.remove('hidden');

    try {
      const res = await fetch('/api/audit', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ url })
      });
      const data = await res.json();

      let issuesHtml = '';
      if (data.issues && data.issues.length > 0) {
        issuesHtml = `<ul style="margin-top: 10px; color: #fbbf24; font-size: 12px; padding-left: 20px;">
          ${data.issues.map(iss => `<li>${iss}</li>`).join('')}
        </ul>`;
      }

      content.innerHTML = `
        <div style="background: rgba(0,0,0,0.3); padding: 15px; border-radius: 8px; margin-bottom: 12px;">
          <div style="display: flex; justify-content: space-between; margin-bottom: 8px;">
            <span>Status:</span>
            <strong style="color: ${data.isOnline ? '#34d399' : '#ef4444'}">${data.isOnline ? 'Online (Ativo)' : 'Fora do Ar / Inacessível'}</strong>
          </div>
          <div style="display: flex; justify-content: space-between; margin-bottom: 8px;">
            <span>Segurança (SSL/HTTPS):</span>
            <strong style="color: ${data.isHttps ? '#34d399' : '#ef4444'}">${data.isHttps ? 'Protegido (HTTPS)' : 'Não Seguro (HTTP)'}</strong>
          </div>
          <div style="display: flex; justify-content: space-between;">
            <span>Velocidade de Resposta:</span>
            <strong>${data.responseTimeMs ? `${data.responseTimeMs} ms` : 'N/A'}</strong>
          </div>
          ${issuesHtml}
        </div>
        <div style="background: rgba(99,102,241,0.1); border: 1px dashed rgba(99,102,241,0.3); padding: 12px; border-radius: 8px; font-size: 13px;">
          <strong style="color: #a5b4fc;"><i class="fa-solid fa-lightbulb"></i> Diagnóstico para o Pitch:</strong>
          <p style="margin-top: 4px; color: #cbd5e1;">${data.verdict}</p>
        </div>
      `;
    } catch (err) {
      content.innerHTML = '<p class="text-danger">Erro ao realizar diagnóstico do site.</p>';
    }
  },

  closeAuditModal() {
    const modal = document.getElementById('audit-modal');
    if (modal) modal.classList.add('hidden');
  },

  // ==================== SETTINGS MODAL ====================
  openSettingsModal() {
    this.updateProfileUI();
    const modal = document.getElementById('settings-modal');
    if (modal) modal.classList.remove('hidden');
  },

  closeSettingsModal() {
    const modal = document.getElementById('settings-modal');
    if (modal) modal.classList.add('hidden');
  },

  async saveSettings() {
    const name = document.getElementById('settings-dev-name').value.trim() || 'Nathan';
    const role = document.getElementById('settings-dev-role').value.trim();
    const city = document.getElementById('settings-default-city').value.trim();
    const apiKey = document.getElementById('settings-google-api-key').value.trim();

    try {
      const res = await fetch('/api/settings', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          developerName: name,
          developerRole: role,
          defaultCity: city,
          googleApiKey: apiKey
        })
      });

      if (res.ok) {
        const data = await res.json();
        this.settings = data.settings;
        this.updateProfileUI();
        this.closeSettingsModal();
        this.showToast('Configurações e Chave Google salvas com sucesso!', 'success');
      }
    } catch (err) {
      this.showToast('Erro ao salvar perfil.', 'error');
    }
  },

  // ==================== SCRIPTS TAB VIEW ====================
  renderScriptsTab() {
    const container = document.getElementById('scripts-cards-grid');
    if (!container) return;

    container.innerHTML = '';

    CopyGenerator.scripts.forEach(script => {
      const card = document.createElement('div');
      card.className = 'script-card';

      card.innerHTML = `
        <div class="script-card-header">
          <h4 class="script-card-title">${script.title}</h4>
          <span class="badge-pill badge-distance">${script.tag}</span>
        </div>
        <div class="script-card-content">${script.template}</div>
        <div class="script-card-footer">
          <small class="text-muted"><i class="fa-solid fa-code"></i> Variáveis: {NOME_EMPRESA}, {CIDADE}, {CATEGORIA}</small>
          <button class="btn btn-secondary btn-sm btn-copy-script">
            <i class="fa-regular fa-copy"></i> Copiar Script
          </button>
        </div>
      `;

      const btnCopy = card.querySelector('.btn-copy-script');
      btnCopy.addEventListener('click', async () => {
        const ok = await CopyGenerator.copyToClipboard(script.template);
        if (ok) this.showToast('Modelo de script copiado!', 'success');
      });

      container.appendChild(card);
    });
  },

  // Toast Notification System
  showToast(message, type = 'info') {
    const container = document.getElementById('toast-container');
    if (!container) return;

    const toast = document.createElement('div');
    toast.className = `toast toast-${type}`;
    
    let icon = 'fa-circle-info';
    if (type === 'success') icon = 'fa-circle-check';
    if (type === 'error') icon = 'fa-triangle-exclamation';

    toast.innerHTML = `<i class="fa-solid ${icon}"></i><span>${message}</span>`;
    container.appendChild(toast);

    setTimeout(() => {
      toast.style.opacity = '0';
      toast.style.transform = 'translateX(100%)';
      toast.style.transition = 'all 0.3s ease';
      setTimeout(() => toast.remove(), 300);
    }, 4000);
  }
};

// Launch App on DOM Ready
document.addEventListener('DOMContentLoaded', () => {
  App.init();
});
