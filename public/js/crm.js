/**
 * CRM CONTROLLER (Kanban Pipeline & Lead Lifecycle Management)
 */

const CRMController = {
  stages: [
    { id: 'discovered', label: 'Descoberto', color: '#6366f1', icon: 'compass' },
    { id: 'contacted', label: 'Primeiro Contato Feito', color: '#0ea5e9', icon: 'paper-plane' },
    { id: 'in_negotiation', label: 'Em Conversa / Reunião', color: '#f59e0b', icon: 'comments' },
    { id: 'proposal_sent', label: 'Proposta Enviada', color: '#8b5cf6', icon: 'file-invoice-dollar' },
    { id: 'won', label: 'Fechado 🎉 (Vendido)', color: '#10b981', icon: 'trophy' },
    { id: 'lost', label: 'Recusado / Sem Interesse', color: '#ef4444', icon: 'ban' }
  ],
  leads: [],
  draggedLeadId: null,

  init() {
    this.bindEvents();
    this.loadLeads();
  },

  bindEvents() {
    const searchFilter = document.getElementById('crm-search-filter');
    const exportBtn = document.getElementById('btn-export-crm-csv');
    const addManualBtn = document.getElementById('btn-add-manual-lead');

    if (searchFilter) {
      searchFilter.addEventListener('input', (e) => {
        this.renderKanbanBoard(e.target.value.toLowerCase().trim());
      });
    }

    if (exportBtn) {
      exportBtn.addEventListener('click', () => this.exportCRMToCSV());
    }

    if (addManualBtn) {
      addManualBtn.addEventListener('click', () => this.openManualLeadModal());
    }
  },

  async loadLeads() {
    try {
      const res = await fetch('/api/crm/leads');
      const data = await res.json();
      this.leads = data.leads || [];
      this.renderKanbanBoard();
      this.updateCRMStats();
    } catch (err) {
      console.error('Error loading CRM leads:', err);
    }
  },

  renderKanbanBoard(filterQuery = '') {
    const boardContainer = document.getElementById('kanban-board-container');
    if (!boardContainer) return;

    boardContainer.innerHTML = '';

    this.stages.forEach(stage => {
      // Filter leads for this stage
      let stageLeads = this.leads.filter(l => (l.status || 'discovered') === stage.id);
      
      if (filterQuery) {
        stageLeads = stageLeads.filter(l => 
          (l.name && l.name.toLowerCase().includes(filterQuery)) ||
          (l.category && l.category.toLowerCase().includes(filterQuery)) ||
          (l.notes && l.notes.toLowerCase().includes(filterQuery))
        );
      }

      const column = document.createElement('div');
      column.className = 'kanban-column';
      column.dataset.stageId = stage.id;

      // Header
      column.innerHTML = `
        <div class="kanban-column-header">
          <div class="column-title-group">
            <span class="column-badge-dot" style="background-color: ${stage.color}; box-shadow: 0 0 8px ${stage.color};"></span>
            <h4>${stage.label}</h4>
          </div>
          <span class="column-count-badge">${stageLeads.length}</span>
        </div>
        <div class="kanban-cards-list" data-stage-id="${stage.id}"></div>
      `;

      const cardsList = column.querySelector('.kanban-cards-list');

      // Add Drag & Drop listeners to column
      cardsList.addEventListener('dragover', (e) => {
        e.preventDefault();
        column.classList.add('drag-over');
      });

      cardsList.addEventListener('dragleave', () => {
        column.classList.remove('drag-over');
      });

      cardsList.addEventListener('drop', (e) => {
        e.preventDefault();
        column.classList.remove('drag-over');
        if (this.draggedLeadId) {
          this.moveLeadStage(this.draggedLeadId, stage.id);
        }
      });

      // Render cards inside stage
      stageLeads.forEach(lead => {
        const card = this.createKanbanCard(lead);
        cardsList.appendChild(card);
      });

      boardContainer.appendChild(column);
    });

    // Update global badge
    const badge = document.getElementById('crm-count-badge');
    if (badge) badge.textContent = this.leads.length;
  },

  createKanbanCard(lead) {
    const card = document.createElement('div');
    card.className = 'kanban-card';
    card.draggable = true;
    card.dataset.leadId = lead.id;

    const isHot = !lead.website;
    const dealValueFormatted = lead.dealValue 
      ? new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' }).format(lead.dealValue) 
      : 'R$ 0,00';

    card.innerHTML = `
      <div class="kanban-card-header">
        <div>
          <h5 class="kanban-lead-name">${lead.name}</h5>
          <span class="kanban-card-category">${lead.category || 'Comércio Local'}</span>
        </div>
      </div>

      <div class="kanban-card-tags">
        ${isHot ? '<span class="kanban-tag kanban-tag-hot"><i class="fa-solid fa-fire"></i> Sem Site</span>' : '<span class="kanban-tag">🌐 Com Site</span>'}
        ${lead.city ? `<span class="kanban-tag">${lead.city}</span>` : ''}
      </div>

      <div class="kanban-card-deal">
        <span class="deal-label">Orçamento:</span>
        <span class="deal-value-text">${dealValueFormatted}</span>
      </div>

      <div class="kanban-card-footer">
        <div class="kanban-actions-left">
          ${lead.phone && lead.phone.clean ? `
            <button class="kanban-btn-action kanban-btn-wa btn-wa-trigger" title="Conversar no WhatsApp">
              <i class="fa-brands fa-whatsapp"></i>
            </button>
          ` : ''}
          <button class="kanban-btn-action btn-edit-lead" title="Editar / Ver Anotações">
            <i class="fa-solid fa-pen-to-square"></i>
          </button>
        </div>
        <span class="kanban-date">${new Date(lead.updatedAt || lead.createdAt).toLocaleDateString('pt-BR')}</span>
      </div>
    `;

    // Drag events
    card.addEventListener('dragstart', () => {
      this.draggedLeadId = lead.id;
      card.classList.add('dragging');
    });

    card.addEventListener('dragend', () => {
      this.draggedLeadId = null;
      card.classList.remove('dragging');
    });

    // Button events
    const editBtn = card.querySelector('.btn-edit-lead');
    if (editBtn) {
      editBtn.addEventListener('click', (e) => {
        e.stopPropagation();
        App.openLeadEditModal(lead);
      });
    }

    const waBtn = card.querySelector('.btn-wa-trigger');
    if (waBtn) {
      waBtn.addEventListener('click', (e) => {
        e.stopPropagation();
        App.openWhatsAppModal(lead);
      });
    }

    // Card click opens edit modal
    card.addEventListener('click', () => {
      App.openLeadEditModal(lead);
    });

    return card;
  },

  async moveLeadStage(leadId, newStage) {
    try {
      const res = await fetch(`/api/crm/leads/${leadId}`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ status: newStage })
      });

      if (res.ok) {
        const data = await res.json();
        const index = this.leads.findIndex(l => l.id === leadId);
        if (index >= 0) {
          this.leads[index] = data.lead;
        }
        this.renderKanbanBoard();
        this.updateCRMStats();
        App.showToast(`Lead movido para ${this.getStageLabel(newStage)}`, 'info');
      }
    } catch (err) {
      console.error('Error updating stage:', err);
    }
  },

  getStageLabel(stageId) {
    const s = this.stages.find(st => st.id === stageId);
    return s ? s.label : stageId;
  },

  async saveLeadFromRadar(leadData) {
    try {
      const res = await fetch('/api/crm/leads', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          ...leadData,
          status: 'discovered'
        })
      });

      const data = await res.json();
      if (res.ok) {
        // Check if already in array or add
        const existingIdx = this.leads.findIndex(l => l.id === data.lead.id);
        if (existingIdx >= 0) {
          this.leads[existingIdx] = data.lead;
        } else {
          this.leads.unshift(data.lead);
        }
        this.renderKanbanBoard();
        this.updateCRMStats();
        App.showToast(`"${leadData.name}" salvo no seu Funil CRM!`, 'success');
      }
    } catch (err) {
      console.error('Error saving lead to CRM:', err);
      App.showToast('Erro ao salvar lead.', 'error');
    }
  },

  async updateLeadDetails(id, updates) {
    try {
      const res = await fetch(`/api/crm/leads/${id}`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(updates)
      });

      const data = await res.json();
      if (res.ok) {
        const index = this.leads.findIndex(l => l.id === id);
        if (index >= 0) {
          this.leads[index] = data.lead;
        }
        this.renderKanbanBoard();
        this.updateCRMStats();
        App.showToast('Lead atualizado com sucesso!', 'success');
        return data.lead;
      }
    } catch (err) {
      console.error('Error updating lead:', err);
      App.showToast('Erro ao salvar alterações.', 'error');
    }
  },

  async deleteLead(id) {
    if (!confirm('Deseja realmente remover este lead do CRM?')) return;

    try {
      const res = await fetch(`/api/crm/leads/${id}`, { method: 'DELETE' });
      if (res.ok) {
        this.leads = this.leads.filter(l => l.id !== id);
        this.renderKanbanBoard();
        this.updateCRMStats();
        App.showToast('Lead excluído.', 'info');
      }
    } catch (err) {
      console.error('Error deleting lead:', err);
    }
  },

  openManualLeadModal() {
    const newLead = {
      id: `manual_${Date.now()}`,
      name: '',
      category: 'Comércio Local',
      phone: { raw: '', clean: '', display: '' },
      website: '',
      status: 'discovered',
      dealValue: 1200,
      notes: '',
      address: '',
      isManual: true
    };
    App.openLeadEditModal(newLead, true);
  },

  updateCRMStats() {
    const total = this.leads.length;
    const inNeg = this.leads.filter(l => l.status === 'in_negotiation' || l.status === 'proposal_sent').length;
    
    let pipelineValue = 0;
    let wonValue = 0;
    let wonCount = 0;

    this.leads.forEach(l => {
      const val = Number(l.dealValue) || 0;
      if (l.status !== 'won' && l.status !== 'lost') {
        pipelineValue += val;
      }
      if (l.status === 'won') {
        wonValue += val;
        wonCount++;
      }
    });

    const formatBRL = (val) => new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' }).format(val);

    const totalEl = document.getElementById('stat-total-leads');
    const inNegEl = document.getElementById('stat-in-negotiation');
    const pipeValEl = document.getElementById('stat-pipeline-value');
    const wonValEl = document.getElementById('stat-won-value');
    const wonCountEl = document.getElementById('stat-won-count');

    if (totalEl) totalEl.textContent = total;
    if (inNegEl) inNegEl.textContent = inNeg;
    if (pipeValEl) pipeValEl.textContent = formatBRL(pipelineValue);
    if (wonValEl) wonValEl.textContent = formatBRL(wonValue);
    if (wonCountEl) wonCountEl.textContent = wonCount;
  },

  exportCRMToCSV() {
    if (this.leads.length === 0) {
      App.showToast('Nenhum lead no CRM para exportar.', 'info');
      return;
    }

    const headers = ['ID', 'Nome', 'Categoria', 'Status_Funil', 'Valor_Orcamento_BRL', 'Telefone', 'WhatsApp_Link', 'Website', 'Endereco', 'Anotacoes', 'Data_Atualizacao'];
    const rows = this.leads.map(l => [
      `"${l.id}"`,
      `"${(l.name || '').replace(/"/g, '""')}"`,
      `"${(l.category || '').replace(/"/g, '""')}"`,
      `"${this.getStageLabel(l.status || 'discovered')}"`,
      l.dealValue || 0,
      `"${(l.phone?.display || l.phone?.raw || '').replace(/"/g, '""')}"`,
      `"${(l.phone?.whatsappUrl || '').replace(/"/g, '""')}"`,
      `"${(l.website || '').replace(/"/g, '""')}"`,
      `"${(l.address || '').replace(/"/g, '""')}"`,
      `"${(l.notes || '').replace(/"/g, '""')}"`,
      `"${new Date(l.updatedAt || l.createdAt).toLocaleString('pt-BR')}"`
    ]);

    const csvContent = '\uFEFF' + [headers.join(';'), ...rows.map(r => r.join(';'))].join('\n');
    const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.setAttribute('href', url);
    link.setAttribute('download', `funil_vendas_dev_${new Date().toISOString().slice(0, 10)}.csv`);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    App.showToast('Funil CRM exportado em CSV com sucesso!', 'success');
  }
};
