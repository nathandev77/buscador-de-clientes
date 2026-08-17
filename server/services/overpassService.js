const axios = require('axios');

// Overpass API public endpoints (with fallback in case of rate limits)
const OVERPASS_ENDPOINTS = [
  'https://overpass-api.de/api/interpreter',
  'https://overpass.kumi.systems/api/interpreter',
  'https://lz4.overpass-api.de/api/interpreter',
  'https://z.overpass-api.de/api/interpreter'
];

// Geocoding using Nominatim (OpenStreetMap)
async function geocodeAddress(query) {
  try {
    const url = `https://nominatim.openstreetmap.org/search`;
    const response = await axios.get(url, {
      params: {
        q: query,
        format: 'json',
        addressdetails: 1,
        limit: 5,
        countrycodes: 'br'
      },
      headers: {
        'User-Agent': 'LeadHunterDevApp/1.0 (contact@devprospector.local)'
      },
      timeout: 8000
    });

    return response.data.map(item => ({
      displayName: item.display_name,
      lat: parseFloat(item.lat),
      lon: parseFloat(item.lon),
      type: item.type,
      importance: item.importance,
      address: item.address
    }));
  } catch (error) {
    console.error('Geocoding error:', error.message);
    throw new Error('Não foi possível localizar o endereço informado. Verifique o termo e tente novamente.');
  }
}

// Category mappings for OSM tags - Focused purely on commercial private businesses
const CATEGORY_MAP = {
  all: [
    '["amenity"~"restaurant|cafe|bar|fast_food|clinic|dentist|beauty_salon|hairdresser|pub|ice_cream|bakery|spa|veterinary"]',
    '["shop"]',
    '["office"~"lawyer|accountant|real_estate|insurance|architect|it|company|travel_agency|financial|advertising_agency|consulting"]',
    '["craft"]',
    '["healthcare"~"dentist|physiotherapist|doctor|clinic|alternative|podiatrist|optometrist"]',
    '["leisure"~"fitness_centre|sports_centre"]'
  ],
  food: [
    '["amenity"~"restaurant|cafe|bar|fast_food|pub|ice_cream|bakery|food_court|pizzeria|bbq"]',
    '["shop"~"bakery|deli|confectionery|pastry|butcher"]'
  ],
  health_beauty: [
    '["amenity"~"clinic|dentist|veterinary|beauty_salon|hairdresser|spa"]',
    '["healthcare"~"dentist|physiotherapist|doctor|clinic|alternative"]',
    '["shop"~"hairdresser|cosmetics|beauty|optician|massage|tatoo"]'
  ],
  services_offices: [
    '["office"~"lawyer|accountant|real_estate|insurance|architect|it|company|financial|travel_agency|advertising_agency|consulting"]',
    '["amenity"~"car_wash|car_rental|veterinary|driving_school"]',
    '["craft"]'
  ],
  fitness_sports: [
    '["leisure"~"fitness_centre|sports_centre"]',
    '["amenity"~"gym"]'
  ],
  retail_shops: [
    '["shop"~"clothes|shoes|boutique|furniture|hardware|electronics|pet|florist|jewelry|car_repair|auto_parts|motorcycle|bicycle|books|stationery|optician|gift|baby_goods|bag|tailor|curtain|paint|glaziery"]'
  ],
  auto: [
    '["shop"~"car|car_repair|auto_parts|motorcycle|car_parts|tyres"]',
    '["amenity"~"car_wash|car_repair|vehicle_inspection"]',
    '["craft"~"car_repair|auto_body"]'
  ]
};

// 1. NON-COMMERCIAL / PUBLIC / RELIGIOUS AMENITIES & OFFICES (EXCLUDE 100%)
const NON_COMMERCIAL_AMENITIES = new Set([
  'place_of_worship', 'bus_station', 'parking', 'parking_space', 'parking_entrance',
  'fountain', 'bench', 'post_box', 'toilets', 'waste_basket', 'recycling', 'telephone',
  'shelter', 'bicycle_parking', 'motorcycle_parking', 'taxi', 'ferry_terminal',
  'police', 'fire_station', 'townhall', 'courthouse', 'prison', 'embassy',
  'monastery', 'grave_yard', 'cemetery', 'public_building', 'social_facility',
  'waste_disposal', 'drinking_water', 'vending_machine', 'charging_station',
  'government', 'polling_station', 'post_office', 'bank', 'fuel', 'school', 'kindergarten',
  'college', 'university', 'hospital'
]);

const NON_COMMERCIAL_OFFICES = new Set([
  'government', 'public', 'administrative', 'political_party', 'ngo', 'association', 'educational_institution'
]);

// 2. PUBLIC / GOVERNMENT / RELIGIOUS KEYWORD REGEX
const NON_COMMERCIAL_NAME_REGEX = /\b(igreja|paróquia|paroquia|templo|capela|basilica|basílica|santuário|santuario|catedral|terminal|ponto de ônibus|estação|estacao|estação de trem|metrô|metro|posto de saúde|posto de saude|upa\b|ubs\b|ama\b|caps\b|unidade básica|ambulatório da criança|ambulatorio|hospital municipal|hospital geral|hospital público|cemitério|cemiterio|delegacia|prefeitura|fórum|forum|escola municipal|creche municipal|secretaria municipal|secretaria do|secretaria de|rotatória|praça|conselho tutelar|poupatempo|correios|detran|inss|tribunal|guarda municipal|polícia|policia|bombeiros|ceaf|emef|etec|fatec|senai|senac|sesi|sesc)\b/i;

// 3. GIANT MULTINATIONAL CORPORATIONS & CHAINS (NOT TARGETS FOR FREELANCE DEVS)
const BIG_CHAINS_REGEX = /\b(assaí|assai|atacadão|atacadao|carrefour|pão de açúcar|pao de acucar|extra|sam's club|sams club|roldão|roldao|tenda atacado|dia supermercado|mcdonald'?s|burger king|habib'?s|subway|bob'?s|kfc|pizza hut|popeyes|drogasil|droga raia|drogaria são paulo|drogaria sao paulo|ultrafarma|bifarma|pague menos|drogaria pacheco|itaú|itau|bradesco|santander|caixa econômica|banco do brasil|nubank|petrobras|ipiranga|shell|posto br|vivo|claro|tim|oi|c&a|renner|riachuelo|lojas americanas|magazine luiza|casas bahia|ponto frio|leroy merlin|telhanorte|decathlon|smart fit|bluefit|bioritmo)\b/i;

// Clean and normalize Brazilian / International phone number
function normalizePhoneNumber(rawPhone) {
  if (!rawPhone) return { raw: null, clean: null, whatsappUrl: null, display: null };
  
  let digits = rawPhone.replace(/\D/g, '');
  if (digits.startsWith('0') && digits.length >= 11) {
    digits = digits.substring(1);
  }
  
  let internationalNumber = digits;
  if (digits.length === 10 || digits.length === 11) {
    internationalNumber = '55' + digits;
  }
  
  let display = rawPhone;
  if (digits.length === 11) {
    display = `(${digits.slice(0, 2)}) ${digits.slice(2, 7)}-${digits.slice(7)}`;
  } else if (digits.length === 10) {
    display = `(${digits.slice(0, 2)}) ${digits.slice(2, 6)}-${digits.slice(6)}`;
  } else if (internationalNumber.startsWith('55') && internationalNumber.length === 13) {
    const ddd = internationalNumber.slice(2, 4);
    const num = internationalNumber.slice(4);
    display = `+55 (${ddd}) ${num.slice(0, 5)}-${num.slice(5)}`;
  }

  const whatsappUrl = internationalNumber.length >= 10 
    ? `https://wa.me/${internationalNumber}` 
    : null;

  return {
    raw: rawPhone,
    clean: digits,
    international: internationalNumber,
    display: display,
    whatsappUrl: whatsappUrl
  };
}

// Human readable category badge
function identifyCategory(tags) {
  if (tags.amenity === 'restaurant' || tags.amenity === 'fast_food' || tags.amenity === 'pizzeria') return { label: 'Restaurante / Alimentação', type: 'food', icon: 'utensils' };
  if (tags.amenity === 'cafe' || tags.amenity === 'bakery' || tags.shop === 'bakery') return { label: 'Café / Padaria', type: 'food', icon: 'coffee' };
  if (tags.amenity === 'bar' || tags.amenity === 'pub') return { label: 'Bar / Gastrobar', type: 'food', icon: 'beer' };
  if (tags.amenity === 'clinic' || tags.healthcare === 'clinic' || tags.amenity === 'doctors') return { label: 'Clínica Médica / Saúde', type: 'health', icon: 'stethoscope' };
  if (tags.amenity === 'dentist' || tags.healthcare === 'dentist') return { label: 'Dentista / Odontologia', type: 'health', icon: 'tooth' };
  if (tags.amenity === 'veterinary' || tags.shop === 'pet') return { label: 'Pet Shop / Veterinária', type: 'services', icon: 'paw' };
  if (tags.amenity === 'beauty_salon' || tags.shop === 'hairdresser') return { label: 'Salão de Beleza / Estética', type: 'services', icon: 'scissors' };
  if (tags.amenity === 'gym' || tags.leisure === 'fitness_centre') return { label: 'Academia / Fitness', type: 'fitness', icon: 'dumbbell' };
  if (tags.office === 'lawyer') return { label: 'Advocacia / Escritório Jurídico', type: 'office', icon: 'scale-balanced' };
  if (tags.office === 'accountant') return { label: 'Contabilidade / Financeiro', type: 'office', icon: 'calculator' };
  if (tags.office === 'real_estate') return { label: 'Imobiliária / Corretora', type: 'office', icon: 'building' };
  if (tags.office) return { label: `Escritório / Serviços (${tags.office})`, type: 'office', icon: 'briefcase' };
  if (tags.shop === 'clothes' || tags.shop === 'boutique' || tags.shop === 'shoes') return { label: 'Loja de Moda / Roupas', type: 'retail', icon: 'shirt' };
  if (tags.shop === 'car_repair' || tags.craft === 'car_repair' || tags.shop === 'auto_parts') return { label: 'Oficina Mecânica / Auto Peças', type: 'auto', icon: 'wrench' };
  if (tags.amenity === 'car_wash') return { label: 'Estética Automotiva / Lava Rápido', type: 'auto', icon: 'car' };
  if (tags.shop) return { label: `Comércio Varejista (${tags.shop})`, type: 'retail', icon: 'shopping-bag' };
  
  return { label: tags.amenity || tags.shop || tags.office || 'Comércio Local', type: 'general', icon: 'store' };
}

// Calculate distance in meters between two lat/lon points
function calculateDistance(lat1, lon1, lat2, lon2) {
  const R = 6371e3;
  const phi1 = (lat1 * Math.PI) / 180;
  const phi2 = (lat2 * Math.PI) / 180;
  const deltaPhi = ((lat2 - lat1) * Math.PI) / 180;
  const deltaLambda = ((lon2 - lon1) * Math.PI) / 180;

  const a = Math.sin(deltaPhi / 2) * Math.sin(deltaPhi / 2) +
            Math.cos(phi1) * Math.cos(phi2) *
            Math.sin(deltaLambda / 2) * Math.sin(deltaLambda / 2);
  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));

  return Math.round(R * c);
}

// Build Overpass QL query string
function buildOverpassQuery(lat, lon, radiusMeters, category = 'all', keyword = '') {
  const selectedTags = CATEGORY_MAP[category] || CATEGORY_MAP.all;
  
  let queryParts = [];
  for (const tag of selectedTags) {
    queryParts.push(`node${tag}(around:${radiusMeters},${lat},${lon});`);
    queryParts.push(`way${tag}(around:${radiusMeters},${lat},${lon});`);
  }

  return `
    [out:json][timeout:35];
    (
      ${queryParts.join('\n      ')}
    );
    out center tags;
  `;
}

// Search nearby businesses
async function searchNearbyBusinesses({ lat, lon, radius = 2000, category = 'all', keyword = '' }) {
  const overpassQuery = buildOverpassQuery(lat, lon, radius, category, keyword);
  let lastError = null;

  for (const endpoint of OVERPASS_ENDPOINTS) {
    try {
      const params = new URLSearchParams();
      params.append('data', overpassQuery);

      const response = await axios.post(
        endpoint,
        params.toString(),
        {
          headers: {
            'Content-Type': 'application/x-www-form-urlencoded; charset=UTF-8',
            'User-Agent': 'LeadHunterApp/1.0 (Windows NT 10.0; Win64; x64)'
          },
          timeout: 25000
        }
      );

      if (response.data && response.data.elements) {
        const elements = response.data.elements;
        const leads = [];

        for (const item of elements) {
          const tags = item.tags || {};
          const name = tags.name || tags['name:pt'] || tags.brand || tags.operator;
          
          // Skip unnamed points
          if (!name || name.trim().length < 2) continue;

          // Normalize string without accents for bulletproof filtering
          const normalizedName = name.normalize('NFD').replace(/[\u0300-\u036f]/g, "").toLowerCase();

          // 1. FILTER: Exclude Non-commercial entities (Churches, public bus stations, public administration, public parking)
          if (NON_COMMERCIAL_AMENITIES.has(tags.amenity) || NON_COMMERCIAL_AMENITIES.has(tags.highway) || NON_COMMERCIAL_AMENITIES.has(tags.leisure) || NON_COMMERCIAL_OFFICES.has(tags.office)) {
            continue;
          }
          if (NON_COMMERCIAL_NAME_REGEX.test(name) || NON_COMMERCIAL_NAME_REGEX.test(normalizedName)) {
            continue;
          }

          // 2. FILTER: Exclude Giant Multinational Franchises & Chains (Assaí, Carrefour, McDonald's, Vivo, etc.)
          if (BIG_CHAINS_REGEX.test(name) || BIG_CHAINS_REGEX.test(normalizedName)) {
            continue;
          }

          // 3. Keyword search filter
          if (keyword && keyword.trim().length > 0) {
            const searchTarget = `${name} ${tags.amenity || ''} ${tags.shop || ''} ${tags.office || ''}`.toLowerCase();
            if (!searchTarget.includes(keyword.toLowerCase().trim())) {
              continue;
            }
          }

          const itemLat = item.lat || (item.center && item.center.lat);
          const itemLon = item.lon || (item.center && item.center.lon);

          if (!itemLat || !itemLon) continue;

          const distanceMeters = calculateDistance(lat, lon, itemLat, itemLon);
          const phoneRaw = tags.phone || tags['contact:phone'] || tags['contact:mobile'] || tags['contact:whatsapp'] || tags.mobile;
          const phoneInfo = normalizePhoneNumber(phoneRaw);
          
          const rawWebsite = tags.website || tags['contact:website'] || tags['url'];
          let website = null;
          if (rawWebsite) {
            website = rawWebsite.startsWith('http') ? rawWebsite : `https://${rawWebsite}`;
          }

          const instagram = tags['contact:instagram'] || tags['social:instagram'] || (tags.instagram ? `https://instagram.com/${tags.instagram.replace('@','')}` : null);
          const facebook = tags['contact:facebook'] || tags['social:facebook'] || tags.facebook;

          const street = tags['addr:street'] || tags['addr:place'] || '';
          const houseNumber = tags['addr:housenumber'] || '';
          const suburb = tags['addr:suburb'] || tags['addr:district'] || tags['addr:neighbourhood'] || '';
          const city = tags['addr:city'] || '';
          const postcode = tags['addr:postcode'] || '';
          
          let fullAddress = [
            street ? `${street}${houseNumber ? `, ${houseNumber}` : ''}` : '',
            suburb,
            city,
            postcode
          ].filter(Boolean).join(' - ');

          if (!fullAddress) {
            fullAddress = 'Comércio Local (Guarulhos - SP)';
          }

          const categoryInfo = identifyCategory(tags);

          // Digital Presence Scoring
          const hasWebsite = Boolean(website);
          const hasPhone = Boolean(phoneInfo.clean);
          const hasWhatsapp = Boolean(phoneInfo.whatsappUrl);
          const hasInstagram = Boolean(instagram);

          let opportunityType = 'landing_page';
          let opportunityScore = 85;
          let opportunityBadge = 'Sem Website Detectado';
          let suggestedServices = ['Landing Page Profissional', 'Site Institucional', 'Google Meu Negócio'];
          let pitchAngle = 'Comércio local sem site próprio no Google. Oportunidade excelente para criar a presença digital e captar novos clientes.';

          if (!hasWebsite) {
            opportunityType = 'sem_site';
            opportunityScore = 96;
            opportunityBadge = '🔥 Altíssima Oportunidade: Sem Site';
            suggestedServices = ['Landing Page de Alta Conversão', 'Site Institucional Responsivo', 'SEO Local Google'];
            pitchAngle = 'O comércio não tem site próprio registrado. Oportunidade perfeita para criar a página oficial e colocar no topo das buscas.';
          } else if (categoryInfo.type === 'retail' || tags.shop) {
            opportunityType = 'ecommerce';
            opportunityScore = 88;
            opportunityBadge = '🛍️ Oportunidade E-commerce / Catálogo';
            suggestedServices = ['Loja Virtual Integrada', 'Catálogo Digital no WhatsApp', 'E-commerce com Pagamento Online'];
            pitchAngle = 'Loja física com grande potencial de vender 24h por dia via catálogo digital ou loja virtual própria.';
          } else if (categoryInfo.type === 'health' || categoryInfo.type === 'services' || categoryInfo.type === 'fitness' || categoryInfo.type === 'auto') {
            opportunityType = 'erp_system';
            opportunityScore = 82;
            opportunityBadge = '📅 Oportunidade Sistema / Agendamento';
            suggestedServices = ['Sistema de Agendamento Online', 'Painel de Gestão / CRM Próprio', 'Site com Captação Automática de Leads'];
            pitchAngle = 'Negócio baseado em serviços. Agrega muito valor com sistema de agendamento online e painel de clientes.';
          } else {
            opportunityType = 'redesign';
            opportunityScore = 70;
            opportunityBadge = '⚡ Oportunidade Redesign / Otimização';
            suggestedServices = ['Redesign Moderno & Ultra-rápido', 'Otimização Mobile', 'Manutenção & SEO'];
            pitchAngle = 'Possui site existente, ideal para proposta de modernização visual, velocidade e conversão.';
          }

          const googleSearchQuery = `https://www.google.com/search?q=${encodeURIComponent(`${name} ${city || suburb || 'Guarulhos'}`)}`;
          const instagramSearchQuery = `https://www.google.com/search?q=${encodeURIComponent(`site:instagram.com "${name}" ${city || suburb || 'Guarulhos'}`)}`;
          const googleMapsLink = `https://www.google.com/maps/search/?api=1&query=${itemLat},${itemLon}`;

          leads.push({
            id: `osm_${item.type}_${item.id}`,
            osmId: item.id,
            name: name,
            category: categoryInfo.label,
            categoryType: categoryInfo.type,
            categoryIcon: categoryInfo.icon,
            distanceMeters: distanceMeters,
            distanceKm: (distanceMeters / 1000).toFixed(1),
            address: fullAddress,
            city: city,
            suburb: suburb,
            lat: itemLat,
            lon: itemLon,
            phone: phoneInfo,
            website: website,
            instagram: instagram,
            facebook: facebook,
            hasWebsite: hasWebsite,
            hasPhone: hasPhone,
            hasWhatsapp: hasWhatsapp,
            hasInstagram: hasInstagram,
            opportunityType: opportunityType,
            opportunityScore: opportunityScore,
            opportunityBadge: opportunityBadge,
            suggestedServices: suggestedServices,
            pitchAngle: pitchAngle,
            googleSearchQuery: googleSearchQuery,
            instagramSearchQuery: instagramSearchQuery,
            googleMapsLink: googleMapsLink,
            tags: tags
          });
        }

        // Sort by opportunity score descending, then distance ascending
        leads.sort((a, b) => {
          if (b.opportunityScore !== a.opportunityScore) {
            return b.opportunityScore - a.opportunityScore;
          }
          return a.distanceMeters - b.distanceMeters;
        });

        return {
          total: leads.length,
          center: { lat, lon },
          radiusMeters: radius,
          leads: leads
        };
      }
    } catch (err) {
      console.warn(`Endpoint ${endpoint} failed: ${err.message}. Trying next endpoint...`);
      lastError = err;
    }
  }

  throw new Error(`Falha ao consultar base de comércios: ${lastError ? lastError.message : 'Serviço temporariamente indisponível'}`);
}

module.exports = {
  geocodeAddress,
  searchNearbyBusinesses,
  normalizePhoneNumber
};
