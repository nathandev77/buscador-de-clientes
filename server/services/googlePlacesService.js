const axios = require('axios');
const { normalizePhoneNumber } = require('./overpassService');

// Map Google Place types to human readable category info
function identifyGoogleCategory(types = [], name = '') {
  const typeStr = types.join(' ').toLowerCase();
  const nameLower = name.toLowerCase();

  if (typeStr.includes('dentist') || nameLower.includes('odonto') || nameLower.includes('dentista')) {
    return { label: 'Dentista / Odontologia', type: 'health', icon: 'tooth' };
  }
  if (typeStr.includes('doctor') || typeStr.includes('hospital') || typeStr.includes('health') || nameLower.includes('clinica') || nameLower.includes('médic')) {
    return { label: 'Clínica Médica / Saúde', type: 'health', icon: 'stethoscope' };
  }
  if (typeStr.includes('beauty_salon') || typeStr.includes('hair_care') || typeStr.includes('spa') || nameLower.includes('salao') || nameLower.includes('barbearia') || nameLower.includes('estetica')) {
    return { label: 'Salão de Beleza / Estética / Barbearia', type: 'services', icon: 'scissors' };
  }
  if (typeStr.includes('restaurant') || typeStr.includes('meal_takeaway') || typeStr.includes('food') || nameLower.includes('restaurante') || nameLower.includes('pizzaria') || nameLower.includes('hamburgueria')) {
    return { label: 'Restaurante / Alimentação', type: 'food', icon: 'utensils' };
  }
  if (typeStr.includes('cafe') || typeStr.includes('bakery') || nameLower.includes('cafe') || nameLower.includes('padaria')) {
    return { label: 'Café / Padaria', type: 'food', icon: 'coffee' };
  }
  if (typeStr.includes('bar') || typeStr.includes('night_club') || nameLower.includes('bar') || nameLower.includes('pub')) {
    return { label: 'Bar / Gastrobar', type: 'food', icon: 'beer' };
  }
  if (typeStr.includes('veterinary_care') || typeStr.includes('pet_store') || nameLower.includes('pet') || nameLower.includes('vet')) {
    return { label: 'Pet Shop / Veterinária', type: 'services', icon: 'paw' };
  }
  if (typeStr.includes('gym') || nameLower.includes('academia') || nameLower.includes('crossfit') || nameLower.includes('pilates')) {
    return { label: 'Academia / Fitness', type: 'fitness', icon: 'dumbbell' };
  }
  if (typeStr.includes('car_repair') || typeStr.includes('car_wash') || nameLower.includes('oficina') || nameLower.includes('mecanica') || nameLower.includes('auto')) {
    return { label: 'Oficina / Automotivo', type: 'auto', icon: 'car' };
  }
  if (typeStr.includes('lawyer') || nameLower.includes('advoc') || nameLower.includes('juridico')) {
    return { label: 'Advocacia / Jurídico', type: 'office', icon: 'scale-balanced' };
  }
  if (typeStr.includes('accounting') || nameLower.includes('contabil') || nameLower.includes('contabilidade')) {
    return { label: 'Contabilidade / Financeiro', type: 'office', icon: 'calculator' };
  }
  if (typeStr.includes('real_estate_agency') || nameLower.includes('imobiliaria')) {
    return { label: 'Imobiliária / Corretora', type: 'office', icon: 'building' };
  }
  if (typeStr.includes('clothing_store') || typeStr.includes('shoe_store') || typeStr.includes('store') || nameLower.includes('loja') || nameLower.includes('boutique') || nameLower.includes('calcados')) {
    return { label: 'Loja / Comércio Varejista', type: 'retail', icon: 'shopping-bag' };
  }

  return { label: 'Comércio / Empresa Local', type: 'general', icon: 'store' };
}

// Calculate distance in meters between two points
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

// Category keywords for search queries
const CATEGORY_SEARCH_QUERIES = {
  all: 'comércios lojas clínicas restaurantes serviços',
  health_beauty: 'clínicas médicas odontológicas consultórios salão estética farmácias',
  food: 'restaurantes bares pizzarias lanchonetes cafeterias padarias',
  retail_shops: 'lojas roupas sapatos óticas petshops boutiques comércio',
  services_offices: 'advocacia contabilidade imobiliária escritórios agências',
  fitness_sports: 'academias crossfit estúdios pilates fitness',
  auto: 'oficinas mecânicas auto peças lava rápido estética automotiva'
};

// 1. Primary Method: Google Places API (New) - v1
async function searchPlacesNewAPI({ apiKey, lat, lon, radius = 2000, category = 'all', keyword = '' }) {
  const endpoint = 'https://places.googleapis.com/v1/places:searchText';
  const categoryQuery = CATEGORY_SEARCH_QUERIES[category] || CATEGORY_SEARCH_QUERIES.all;
  const queryText = keyword ? `${keyword} ${categoryQuery}` : categoryQuery;

  const body = {
    textQuery: queryText,
    languageCode: 'pt-BR',
    maxResultCount: 20,
    locationBias: {
      circle: {
        center: {
          latitude: lat,
          longitude: lon
        },
        radius: Math.min(parseFloat(radius), 50000)
      }
    }
  };

  const response = await axios.post(endpoint, body, {
    headers: {
      'Content-Type': 'application/json',
      'X-Goog-Api-Key': apiKey,
      'X-Goog-FieldMask': 'places.id,places.displayName,places.formattedAddress,places.location,places.types,places.nationalPhoneNumber,places.internationalPhoneNumber,places.websiteUri,places.rating,places.userRatingCount,places.googleMapsUri,places.addressComponents'
    },
    timeout: 12000
  });

  const places = response.data?.places || [];
  const leads = [];

  for (const place of places) {
    const itemLat = place.location?.latitude;
    const itemLon = place.location?.longitude;
    if (!itemLat || !itemLon) continue;

    const name = place.displayName?.text || 'Comércio Local';
    const distanceMeters = calculateDistance(lat, lon, itemLat, itemLon);
    const categoryInfo = identifyGoogleCategory(place.types || [], name);

    const rawPhone = place.nationalPhoneNumber || place.internationalPhoneNumber;
    const phoneInfo = normalizePhoneNumber(rawPhone);

    const website = place.websiteUri || null;
    const hasWebsite = Boolean(website);
    const hasPhone = Boolean(phoneInfo.clean);
    const hasWhatsapp = Boolean(phoneInfo.whatsappUrl);
    const rating = place.rating || null;
    const userRatingsTotal = place.userRatingCount || 0;

    const address = place.formattedAddress || 'Endereço local';
    let city = '';
    let suburb = '';

    if (place.addressComponents) {
      const admin2 = place.addressComponents.find(c => c.types?.includes('administrative_area_level_2'));
      const sub = place.addressComponents.find(c => c.types?.includes('sublocality') || c.types?.includes('sublocality_level_1') || c.types?.includes('neighborhood'));
      if (admin2) city = admin2.longText || admin2.shortText;
      if (sub) suburb = sub.longText || sub.shortText;
    }

    // Opportunity Detection
    let opportunityType = 'landing_page';
    let opportunityScore = 85;
    let opportunityBadge = 'Sem Website Detectado';
    let suggestedServices = ['Landing Page Profissional', 'Site Institucional', 'SEO Google'];
    let pitchAngle = 'Negócio com boa visibilidade no Google Maps porém sem site institucional próprio.';

    if (!hasWebsite) {
      opportunityType = 'sem_site';
      opportunityScore = 96;
      opportunityBadge = '🔥 Altíssima Oportunidade: Sem Site';
      suggestedServices = ['Landing Page de Alta Conversão', 'Site Institucional Responsivo', 'SEO Local Google'];
      pitchAngle = `Empresa ativa com ${userRatingsTotal > 0 ? `${userRatingsTotal} avaliações no Google` : 'presença no Google Maps'}, mas sem site oficial cadastrado.`;
    } else if (categoryInfo.type === 'retail') {
      opportunityType = 'ecommerce';
      opportunityScore = 88;
      opportunityBadge = '🛍️ Oportunidade E-commerce / Catálogo';
      suggestedServices = ['Loja Virtual Integrada', 'Catálogo Digital no WhatsApp', 'E-commerce'];
      pitchAngle = 'Loja física com forte potencial para vender 24h por dia via catálogo digital ou e-commerce.';
    } else if (categoryInfo.type === 'health' || categoryInfo.type === 'services' || categoryInfo.type === 'fitness' || categoryInfo.type === 'auto') {
      opportunityType = 'erp_system';
      opportunityScore = 82;
      opportunityBadge = '📅 Oportunidade Sistema / Agendamento';
      suggestedServices = ['Sistema de Agendamento Online', 'Painel de Gestão / CRM Próprio', 'Site com Captação Automática'];
      pitchAngle = 'Negócio de prestação de serviços. Agrega muito valor com agendamento online e sistema de gestão.';
    } else {
      opportunityType = 'redesign';
      opportunityScore = 72;
      opportunityBadge = '⚡ Oportunidade Redesign / Otimização';
      suggestedServices = ['Redesign Moderno', 'Otimização Mobile', 'Aceleração de Velocidade'];
      pitchAngle = 'Possui site cadastrado, ideal para proposta de modernização visual, velocidade e conversão.';
    }

    const googleMapsLink = place.googleMapsUri || `https://www.google.com/maps/place/?q=place_id:${place.id}`;
    const googleSearchQuery = `https://www.google.com/search?q=${encodeURIComponent(`${name} ${city || suburb || ''}`)}`;
    const instagramSearchQuery = `https://www.google.com/search?q=${encodeURIComponent(`site:instagram.com "${name}" ${city || ''}`)}`;

    leads.push({
      id: `google_${place.id}`,
      placeId: place.id,
      source: 'google',
      name: name,
      category: categoryInfo.label,
      categoryType: categoryInfo.type,
      categoryIcon: categoryInfo.icon,
      distanceMeters: distanceMeters,
      distanceKm: (distanceMeters / 1000).toFixed(1),
      address: address,
      city: city,
      suburb: suburb,
      lat: itemLat,
      lon: itemLon,
      phone: phoneInfo,
      website: website,
      rating: rating,
      userRatingsTotal: userRatingsTotal,
      hasWebsite: hasWebsite,
      hasPhone: hasPhone,
      hasWhatsapp: hasWhatsapp,
      hasInstagram: false,
      opportunityType: opportunityType,
      opportunityScore: opportunityScore,
      opportunityBadge: opportunityBadge,
      suggestedServices: suggestedServices,
      pitchAngle: pitchAngle,
      googleSearchQuery: googleSearchQuery,
      instagramSearchQuery: instagramSearchQuery,
      googleMapsLink: googleMapsLink,
      types: place.types || []
    });
  }

  // Sort by opportunity score descending, then distance
  leads.sort((a, b) => {
    if (b.opportunityScore !== a.opportunityScore) {
      return b.opportunityScore - a.opportunityScore;
    }
    return a.distanceMeters - b.distanceMeters;
  });

  return {
    total: leads.length,
    source: 'google',
    center: { lat, lon },
    radiusMeters: radius,
    leads: leads
  };
}

// 2. Main Search Entry point with automatic Fallback to Legacy if needed
async function searchGooglePlaces(params) {
  try {
    return await searchPlacesNewAPI(params);
  } catch (err) {
    console.error('Places API (New) error:', err.response?.data || err.message);
    throw new Error(err.response?.data?.error?.message || err.message);
  }
}

module.exports = {
  searchGooglePlaces
};
