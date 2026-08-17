/**
 * PROSPECTOR ENGINE (Lead Radar & Opportunity Evaluation)
 */

const Prospector = {
  currentLeads: [],
  filteredLeads: [],
  currentCoords: null,
  activeFilter: 'all',
  geocodeTimeout: null,

  init() {
    this.bindEvents();
  },

  bindEvents() {
    const searchBtn = document.getElementById('btn-search-leads');
    const myLocationBtn = document.getElementById('btn-my-location');
    const addressInput = document.getElementById('address-input');
    const exportSearchBtn = document.getElementById('btn-export-search-csv');

    if (searchBtn) searchBtn.addEventListener('click', () => this.handleSearch());
    if (myLocationBtn) myLocationBtn.addEventListener('click', () => this.getUserGPSLocation());
    if (exportSearchBtn) exportSearchBtn.addEventListener('click', () => this.exportCurrentLeadsCSV());

    // Autocomplete on typing address
    if (addressInput) {
      addressInput.addEventListener('input', (e) => {
        clearTimeout(this.geocodeTimeout);
        const query = e.target.value.trim();
        if (query.length >= 3) {
          this.geocodeTimeout = setTimeout(() => this.fetchAddressSuggestions(query), 400);
        } else {
          this.hideSuggestions();
        }
      });

      // Press Enter to search
      addressInput.addEventListener('keydown', (e) => {
        if (e.key === 'Enter') {
          e.preventDefault();
          this.handleSearch();
        }
      });
    }

    // Filter Chips
    const chips = document.querySelectorAll('.chip-filter');
    chips.forEach(chip => {
      chip.addEventListener('click', (e) => {
        chips.forEach(c => c.classList.remove('active'));
        const target = e.currentTarget;
        target.classList.add('active');
        this.activeFilter = target.dataset.filter;
        this.applyFilters();
      });
    });

    // View toggles (Split, List Only, Map Only)
    const splitBtn = document.getElementById('view-split-btn');
    const listBtn = document.getElementById('view-list-btn');
    const mapBtn = document.getElementById('view-map-btn');
    const grid = document.getElementById('radar-grid');

    const setActiveToggle = (btn) => {
      [splitBtn, listBtn, mapBtn].forEach(b => b.classList.remove('active'));
      btn.classList.add('active');
    };

    if (splitBtn && grid) {
      splitBtn.addEventListener('click', () => {
        setActiveToggle(splitBtn);
        grid.className = 'radar-content-grid';
        MapController.invalidateSize();
      });
    }
    if (listBtn && grid) {
      listBtn.addEventListener('click', () => {
        setActiveToggle(listBtn);
        grid.className = 'radar-content-grid view-list-only';
      });
    }
    if (mapBtn && grid) {
      mapBtn.addEventListener('click', () => {
        setActiveToggle(mapBtn);
        grid.className = 'radar-content-grid view-map-only';
        MapController.invalidateSize();
      });
    }
  },

  // Get current user coordinates using Browser Geolocation API
  getUserGPSLocation() {
    if (!navigator.geolocation) {
      App.showToast('Geolocalização não suportada pelo seu navegador', 'error');
      return;
    }

    App.showToast('Obtendo sua localização GPS...', 'info');
    const myLocationBtn = document.getElementById('btn-my-location');
    if (myLocationBtn) myLocationBtn.innerHTML = '<i class="fa-solid fa-spinner fa-spin"></i><span>Localizando</span>';

    navigator.geolocation.getCurrentPosition(
      (position) => {
        const lat = position.coords.latitude;
        const lon = position.coords.longitude;
        this.currentCoords = { lat, lon };

        const addressInput = document.getElementById('address-input');
        if (addressInput) addressInput.value = 'Minha Localização GPS Atual';
        if (myLocationBtn) myLocationBtn.innerHTML = '<i class="fa-solid fa-location-crosshairs"></i><span>Meu GPS</span>';

        App.showToast('Localização GPS detectada!', 'success');
        this.handleSearch();
      },
      (error) => {
        console.warn('Geolocation error:', error);
        if (myLocationBtn) myLocationBtn.innerHTML = '<i class="fa-solid fa-location-crosshairs"></i><span>Meu GPS</span>';
        App.showToast('Não foi possível obter GPS automático. Digite sua cidade ou bairro no campo.', 'info');
      },
      { timeout: 10000, enableHighAccuracy: true }
    );
  },

  // Fetch address autocomplete suggestions from backend
  async fetchAddressSuggestions(query) {
    try {
      const response = await fetch(`/api/geocode?q=${encodeURIComponent(query)}`);
      const data = await response.json();

      if (data.results && data.results.length > 0) {
        this.showSuggestions(data.results);
      } else {
        this.hideSuggestions();
      }
    } catch (err) {
      console.error('Error fetching suggestions:', err);
    }
  },

  showSuggestions(results) {
    const dropdown = document.getElementById('address-suggestions');
    if (!dropdown) return;

    dropdown.innerHTML = '';
    results.forEach(item => {
      const div = document.createElement('div');
      div.className = 'suggestion-item';
      div.innerHTML = `<i class="fa-solid fa-map-pin" style="margin-right: 6px; color: #818cf8;"></i>${item.displayName}`;
      div.addEventListener('click', () => {
        document.getElementById('address-input').value = item.displayName;
        this.currentCoords = { lat: item.lat, lon: item.lon };
        this.hideSuggestions();
        this.handleSearch();
      });
      dropdown.appendChild(div);
    });

    dropdown.classList.remove('hidden');
  },

  hideSuggestions() {
    const dropdown = document.getElementById('address-suggestions');
    if (dropdown) dropdown.classList.add('hidden');
  },

  // Perform search
  async handleSearch() {
    const addressInput = document.getElementById('address-input');
    const radius = document.getElementById('radius-select').value;
    const category = document.getElementById('category-select').value;
    const keyword = document.getElementById('keyword-input').value;
    const engineSelect = document.getElementById('engine-select');
    const engine = engineSelect ? engineSelect.value : 'google';

    let coords = this.currentCoords;

    // If no coordinates yet or address changed manually, geocode first
    if (!coords && addressInput && addressInput.value.trim().length > 0) {
      try {
        const query = addressInput.value.trim();
        const geoRes = await fetch(`/api/geocode?q=${encodeURIComponent(query)}`);
        const geoData = await geoRes.json();
        if (geoData.results && geoData.results.length > 0) {
          coords = { lat: geoData.results[0].lat, lon: geoData.results[0].lon };
          this.currentCoords = coords;
        } else {
          App.showToast('Endereço não encontrado. Tente especificar rua, bairro ou cidade.', 'error');
          return;
        }
      } catch (err) {
        App.showToast('Erro ao localizar endereço.', 'error');
        return;
      }
    }

    if (!coords) {
      // Default to São Paulo center if nothing provided
      coords = { lat: -23.55052, lon: -46.633308 };
      this.currentCoords = coords;
      if (addressInput) addressInput.value = 'São Paulo, SP (Região Central)';
    }

    this.showLoading(true);

    try {
      const cityName = addressInput ? addressInput.value.trim() : '';
      const url = `/api/search?lat=${coords.lat}&lon=${coords.lon}&radius=${radius}&category=${category}&keyword=${encodeURIComponent(keyword)}&engine=${engine}&city=${encodeURIComponent(cityName)}`;
      const res = await fetch(url);
      const data = await res.json();

      if (!res.ok) {
        throw new Error(data.error || 'Erro na busca');
      }

      if (data.warning) {
        App.showToast(data.warning, 'info');
      }

      this.currentLeads = data.leads || [];
      this.updateCounts();
      this.applyFilters();

      // Update Map
      MapController.setCenter(coords.lat, coords.lon, parseInt(radius));
      MapController.renderMarkers(this.currentLeads, (lead) => {
        App.openWhatsAppModal(lead);
      });

      const sourceLabel = data.source === 'google' ? 'Google Maps' : 'OpenStreetMap';
      App.showToast(`Encontrados ${this.currentLeads.length} comércios locais via ${sourceLabel}!`, 'success');
    } catch (error) {
      console.error('Search error:', error);
      App.showToast(`Erro na busca: ${error.message}`, 'error');
      this.showEmptyState();
    } finally {
      this.showLoading(false);
    }
  },

  // Apply chip filters
  applyFilters() {
    let filtered = [...this.currentLeads];

    if (this.activeFilter === 'sem_site') {
      filtered = filtered.filter(l => !l.website);
    } else if (this.activeFilter === 'with_whatsapp') {
      filtered = filtered.filter(l => l.phone && l.phone.clean);
    } else if (this.activeFilter === 'ecommerce') {
      filtered = filtered.filter(l => l.opportunityType === 'ecommerce');
    } else if (this.activeFilter === 'erp_system') {
      filtered = filtered.filter(l => l.opportunityType === 'erp_system');
    }

    this.filteredLeads = filtered;
    this.renderLeadsList(filtered);
  },

  updateCounts() {
    const total = this.currentLeads.length;
    const semSite = this.currentLeads.filter(l => !l.website).length;
    const withWa = this.currentLeads.filter(l => l.phone && l.phone.clean).length;
    const ecommerce = this.currentLeads.filter(l => l.opportunityType === 'ecommerce').length;
    const erp = this.currentLeads.filter(l => l.opportunityType === 'erp_system').length;

    document.getElementById('count-chip-all').textContent = total;
    document.getElementById('count-chip-sem-site').textContent = semSite;
    document.getElementById('count-chip-whatsapp').textContent = withWa;
    document.getElementById('count-chip-ecommerce').textContent = ecommerce;
    document.getElementById('count-chip-erp').textContent = erp;

    const countBadge = document.getElementById('radar-count-badge');
    if (countBadge) countBadge.textContent = total;

    const resultsCountText = document.getElementById('results-count-text');
    if (resultsCountText) {
      resultsCountText.textContent = `${total} comércios encontrados (${semSite} sem site)`;
    }
  },

  renderLeadsList(leads) {
    const container = document.getElementById('leads-items-container');
    const emptyState = document.getElementById('leads-empty');
    if (!container) return;

    if (leads.length === 0) {
      container.innerHTML = '';
      container.classList.add('hidden');
      if (emptyState) {
        emptyState.classList.remove('hidden');
        emptyState.querySelector('h4').textContent = 'Nenhum lead encontrado com esse filtro';
        emptyState.querySelector('p').textContent = 'Experimente selecionar outro filtro acima ou aumentar o raio de busca.';
      }
      return;
    }

    if (emptyState) emptyState.classList.add('hidden');
    container.classList.remove('hidden');
    container.innerHTML = '';

    leads.forEach(lead => {
      const isHot = !lead.website;
      const card = document.createElement('div');
      card.className = `lead-item-card ${isHot ? 'is-hot' : ''}`;

      card.innerHTML = `
        <div class="lead-card-top">
          <div class="lead-title-area">
            <div class="lead-category-icon">
              <i class="fa-solid fa-${lead.categoryIcon || 'store'}"></i>
            </div>
            <div class="lead-name-box">
              <h4>${lead.name}</h4>
              <span class="lead-category-text">${lead.category}</span>
            </div>
          </div>
          <div class="lead-badges-area">
            ${lead.rating ? `
              <span class="badge-pill" style="background: rgba(245, 158, 11, 0.2); color: #fbbf24; border: 1px solid rgba(245, 158, 11, 0.3);" title="${lead.userRatingsTotal || 0} avaliações no Google">
                <i class="fa-solid fa-star"></i> ${lead.rating.toFixed(1)} (${lead.userRatingsTotal || 0})
              </span>
            ` : ''}
            ${isHot 
              ? `<span class="badge-pill badge-sem-site"><i class="fa-solid fa-fire"></i> Sem Site</span>`
              : `<span class="badge-pill badge-com-site"><i class="fa-solid fa-globe"></i> Com Site</span>`
            }
            <span class="badge-pill badge-distance"><i class="fa-solid fa-person-walking"></i> ${lead.distanceKm} km</span>
          </div>
        </div>

        <div class="lead-info-list">
          <div class="lead-info-item">
            <i class="fa-solid fa-location-dot"></i>
            <span>${lead.address}</span>
          </div>
          ${lead.phone.display ? `
            <div class="lead-info-item">
              <i class="fa-solid fa-phone"></i>
              <span>${lead.phone.display}</span>
            </div>
          ` : `
            <div class="lead-info-item text-muted">
              <i class="fa-solid fa-phone-slash"></i>
              <span>Telefone não catalogado</span>
            </div>
          `}
          ${lead.website ? `
            <div class="lead-info-item">
              <i class="fa-solid fa-link"></i>
              <a href="${lead.website}" target="_blank" rel="noopener noreferrer">${lead.website}</a>
            </div>
          ` : ''}
        </div>

        <div class="lead-pitch-box">
          <strong><i class="fa-solid fa-bullhorn"></i> Oportunidade:</strong> ${lead.pitchAngle}
        </div>

        <div class="lead-card-actions">
          <div class="action-links-left">
            <a href="${lead.googleSearchQuery}" target="_blank" class="btn-icon-sm" title="Pesquisar empresa no Google">
              <i class="fa-brands fa-google"></i>
            </a>
            <a href="${lead.instagramSearchQuery}" target="_blank" class="btn-icon-sm" title="Buscar Instagram do comércio">
              <i class="fa-brands fa-instagram"></i>
            </a>
            <a href="${lead.googleMapsLink}" target="_blank" class="btn-icon-sm" title="Ver no Google Maps">
              <i class="fa-solid fa-map-location-dot"></i>
            </a>
            ${lead.website ? `
              <button class="btn-icon-sm btn-audit-trigger" data-url="${lead.website}" title="Fazer auditoria rápida de desempenho/SSL deste site">
                <i class="fa-solid fa-stethoscope"></i>
              </button>
            ` : ''}
          </div>

          <div class="action-buttons-right">
            <button class="btn btn-secondary btn-sm btn-save-crm" data-id="${lead.id}">
              <i class="fa-solid fa-bookmark"></i> Salvar no CRM
            </button>
            <button class="btn btn-whatsapp btn-sm btn-open-wa" data-id="${lead.id}">
              <i class="fa-brands fa-whatsapp"></i> Abordar
            </button>
          </div>
        </div>
      `;

      // Event listeners on card buttons
      const btnSaveCrm = card.querySelector('.btn-save-crm');
      if (btnSaveCrm) {
        btnSaveCrm.addEventListener('click', () => {
          CRMController.saveLeadFromRadar(lead);
        });
      }

      const btnOpenWa = card.querySelector('.btn-open-wa');
      if (btnOpenWa) {
        btnOpenWa.addEventListener('click', () => {
          App.openWhatsAppModal(lead);
        });
      }

      const btnAudit = card.querySelector('.btn-audit-trigger');
      if (btnAudit) {
        btnAudit.addEventListener('click', () => {
          App.openAuditModal(lead.website);
        });
      }

      container.appendChild(card);
    });
  },

  showLoading(isLoading) {
    const loading = document.getElementById('leads-loading');
    const container = document.getElementById('leads-items-container');
    const emptyState = document.getElementById('leads-empty');

    if (isLoading) {
      if (loading) loading.classList.remove('hidden');
      if (container) container.classList.add('hidden');
      if (emptyState) emptyState.classList.add('hidden');
    } else {
      if (loading) loading.classList.add('hidden');
    }
  },

  showEmptyState() {
    const emptyState = document.getElementById('leads-empty');
    const container = document.getElementById('leads-items-container');
    if (emptyState) emptyState.classList.remove('hidden');
    if (container) container.classList.add('hidden');
  },

  // Export current search results to CSV
  exportCurrentLeadsCSV() {
    if (this.currentLeads.length === 0) {
      App.showToast('Faça uma busca antes de exportar.', 'info');
      return;
    }

    const headers = ['Nome', 'Categoria', 'Telefone', 'WhatsApp_Link', 'Website', 'Tem_Site', 'Distancia_KM', 'Endereco', 'Oportunidade'];
    const rows = this.currentLeads.map(l => [
      `"${(l.name || '').replace(/"/g, '""')}"`,
      `"${(l.category || '').replace(/"/g, '""')}"`,
      `"${(l.phone.display || l.phone.raw || '').replace(/"/g, '""')}"`,
      `"${(l.phone.whatsappUrl || '').replace(/"/g, '""')}"`,
      `"${(l.website || '').replace(/"/g, '""')}"`,
      l.website ? 'Sim' : 'Não',
      l.distanceKm || '',
      `"${(l.address || '').replace(/"/g, '""')}"`,
      `"${(l.pitchAngle || '').replace(/"/g, '""')}"`
    ]);

    const csvContent = '\uFEFF' + [headers.join(';'), ...rows.map(r => r.join(';'))].join('\n');
    const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.setAttribute('href', url);
    link.setAttribute('download', `leads_radar_${new Date().toISOString().slice(0, 10)}.csv`);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    App.showToast('CSV exportado com sucesso!', 'success');
  }
};
