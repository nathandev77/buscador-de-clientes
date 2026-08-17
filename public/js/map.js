/**
 * MAP CONTROLLER (Leaflet.js integration)
 */

const MapController = {
  map: null,
  markersLayer: null,
  centerCircle: null,
  currentCenter: null,

  init(containerId = 'leaflet-map') {
    if (this.map) return;

    // Default center: São Paulo coordinates (or will be set by GPS)
    const initialLat = -23.55052;
    const initialLon = -46.633308;

    this.map = L.map(containerId, {
      zoomControl: true,
      attributionControl: true
    }).setView([initialLat, initialLon], 14);

    // Dark styled map tiles (CartoDB Dark Matter)
    L.tileLayer('https://{s}.basemaps.cartocdn.com/rastertiles/voyager/{z}/{x}/{y}{r}.png', {
      attribution: '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> &copy; <a href="https://carto.com/attributions">CARTO</a>',
      subdomains: 'abcd',
      maxZoom: 19
    }).addTo(this.map);

    this.markersLayer = L.layerGroup().addTo(this.map);
  },

  // Set center location and draw radius circle
  setCenter(lat, lon, radiusMeters = 2000) {
    if (!this.map) this.init();

    this.currentCenter = { lat, lon, radiusMeters };
    this.map.setView([lat, lon], this.getZoomForRadius(radiusMeters));

    // Remove previous circle
    if (this.centerCircle) {
      this.map.removeLayer(this.centerCircle);
    }

    // Draw search radius circle
    this.centerCircle = L.circle([lat, lon], {
      radius: radiusMeters,
      color: '#6366f1',
      fillColor: '#6366f1',
      fillOpacity: 0.08,
      weight: 1.5,
      dashArray: '4, 8'
    }).addTo(this.map);

    // Add center pin (Developer's location)
    const centerIcon = L.divIcon({
      className: 'custom-center-pin',
      html: `
        <div style="
          width: 24px;
          height: 24px;
          background: #6366f1;
          border: 3px solid #fff;
          border-radius: 50%;
          box-shadow: 0 0 14px #6366f1;
          display: flex;
          align-items: center;
          justify-content: center;
          color: white;
          font-size: 10px;
        ">
          <i class="fa-solid fa-user"></i>
        </div>
      `,
      iconSize: [24, 24],
      iconAnchor: [12, 12]
    });

    L.marker([lat, lon], { icon: centerIcon })
      .bindPopup('<b>Sua Posição / Ponto Central</b><br>Raio: ' + (radiusMeters/1000).toFixed(1) + ' km')
      .addTo(this.markersLayer);
  },

  // Render business markers
  renderMarkers(leads, onLeadClickCallback) {
    if (!this.map) this.init();
    this.markersLayer.clearLayers();

    if (this.centerCircle && this.currentCenter) {
      // Re-add center marker
      this.setCenter(this.currentCenter.lat, this.currentCenter.lon, this.currentCenter.radiusMeters);
    }

    const bounds = [];

    leads.forEach(lead => {
      if (!lead.lat || !lead.lon) return;

      const isHot = !lead.website;
      const pinColor = isHot ? '#ef4444' : '#06b6d4';
      const pinIcon = isHot ? 'fa-fire' : 'fa-globe';

      const customIcon = L.divIcon({
        className: 'lead-map-pin',
        html: `
          <div style="
            width: 28px;
            height: 28px;
            background: ${pinColor};
            border: 2px solid #ffffff;
            border-radius: 50%;
            display: flex;
            align-items: center;
            justify-content: center;
            color: #fff;
            font-size: 11px;
            box-shadow: 0 3px 8px rgba(0,0,0,0.4);
            cursor: pointer;
            transition: transform 0.2s;
          " title="${lead.name}">
            <i class="fa-solid ${pinIcon}"></i>
          </div>
        `,
        iconSize: [28, 28],
        iconAnchor: [14, 14]
      });

      const marker = L.marker([lead.lat, lead.lon], { icon: customIcon });

      // Popup Content
      const popupHtml = `
        <div style="font-family: 'Plus Jakarta Sans', sans-serif; min-width: 180px; padding: 4px;">
          <strong style="font-size: 13px; color: #0f172a; display: block; margin-bottom: 3px;">${lead.name}</strong>
          <span style="font-size: 11px; color: #64748b; display: block; margin-bottom: 6px;">${lead.category}</span>
          <div style="margin-bottom: 6px;">
            ${isHot 
              ? '<span style="background: #fee2e2; color: #dc2626; font-size: 10px; font-weight: bold; padding: 2px 6px; border-radius: 99px;">🔥 Sem Site</span>' 
              : '<span style="background: #e0f2fe; color: #0284c7; font-size: 10px; font-weight: bold; padding: 2px 6px; border-radius: 99px;">🌐 Com Site</span>'
            }
          </div>
          ${lead.phone.display ? `<div style="font-size: 11px; color: #334155; margin-bottom: 6px;"><i class="fa-solid fa-phone"></i> ${lead.phone.display}</div>` : ''}
          <button id="map-select-btn-${lead.id}" style="
            width: 100%;
            background: #6366f1;
            color: white;
            border: none;
            padding: 4px 8px;
            border-radius: 6px;
            font-size: 11px;
            font-weight: 600;
            cursor: pointer;
          ">Ver Oportunidade</button>
        </div>
      `;

      marker.bindPopup(popupHtml);
      marker.on('popupopen', () => {
        const btn = document.getElementById(`map-select-btn-${lead.id}`);
        if (btn && onLeadClickCallback) {
          btn.addEventListener('click', () => onLeadClickCallback(lead));
        }
      });

      marker.addTo(this.markersLayer);
      bounds.push([lead.lat, lead.lon]);
    });

    if (bounds.length > 0) {
      // Adjust view bounds to fit markers nicely
      this.map.fitBounds(bounds, { padding: [30, 30], maxZoom: 16 });
    }
  },

  // Invalidate map size on layout change (e.g. tab switch or split view)
  invalidateSize() {
    if (this.map) {
      setTimeout(() => {
        this.map.invalidateSize();
      }, 150);
    }
  },

  getZoomForRadius(radiusMeters) {
    if (radiusMeters <= 1000) return 15;
    if (radiusMeters <= 2500) return 14;
    if (radiusMeters <= 5000) return 13;
    if (radiusMeters <= 10000) return 12;
    return 11;
  }
};
