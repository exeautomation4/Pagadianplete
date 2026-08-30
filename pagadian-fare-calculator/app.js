/**
 * PAGADIAN FARE CALCULATOR - CORE APPLICATION LOGIC
 * City of Pagadian Authorized Fare Matrix (Bag-ong Taripa)
 */

// ==========================================================================
// 1. STATE & CONSTANTS
// ==========================================================================
const PAGADIAN_DEFAULT_COORDS = { lat: 7.8286, lng: 123.4357 }; // Downtown Pagadian City

const DEFAULT_SETTINGS = {
  baseFare: 15.00,
  succRate: 2.00,
  baseDist: 1.0,
  discountVal: 3.00,
  maxPax: 5,
  hotline: '(062) 2144-434',
  pin: '1234'
};

function loadSettings() {
  try {
    const saved = localStorage.getItem('pagadian_fare_settings');
    if (saved) {
      return { ...DEFAULT_SETTINGS, ...JSON.parse(saved) };
    }
  } catch (e) {
    console.error('Error loading settings from localStorage', e);
  }
  return { ...DEFAULT_SETTINGS };
}

const state = {
  origin: { name: 'C3 (Dunkin Donuts / Gaisano Area)', lat: 7.8282, lng: 123.4338 },
  destination: { name: 'Pagadian Airport (Muricay)', lat: 7.8275, lng: 123.4590 },
  distanceKm: 5.5,
  durationMins: 12,
  passengers: 1,
  hasDiscount: false, // Discount per passenger (Student, Senior, PWD)
  calculatedFare: 25.00,
  lang: 'ceb', // 'ceb' (Bisaya) or 'en' (English)
  theme: 'dark',
  mapLayerIdx: 0,
  settings: loadSettings(),
  isAdminUnlocked: false
};

// Translations Dictionary (Bisaya / Cebuano & English)
const I18N = {
  ceb: {
    badgeTaripa: 'Bag-ong Taripa Matrix',
    taripaBannerTitle: '₱15.00 1st km + ₱2.00/km',
    taripaBannerSub: 'Estudyante / Senior / PWD: ₱3.00 Diskwento',
    btnViewMatrix: 'Tan-awa ang Taripa',
    originLabel: 'Gigikanan (Pickup)',
    destLabel: 'Padulngan (Dropoff)',
    btnGps: 'Akong GPS',
    popularHubs: 'Dali nga Pilianan sa Terminal:',
    passengersLabel: 'Pasahero (Max 5)',
    discountLabel: 'Diskwento sa Plete',
    discountName: 'Estudyante/Senior/PWD',
    fareBadge: 'Kalkulado nga Plete',
    perPersonLabel: 'Kada Pasahero:',
    breakdownBase: 'Unang 1.0 km nga Plete:',
    breakdownSucc: 'Sobra nga Distansya',
    breakdownDiscount: 'Diskwento sa Estudyante/Senior/PWD:',
    breakdownGrand: 'Kinatibuk-ang Pletehan:',
    btnReceipt: 'Resibo sa Plete',
    btnGmaps: 'Google Maps',
    btnDispute: 'Isumbong Overcharge',
    btnCenter: 'Sentro',
    mapLayer: 'Kambyo Mapa',
    mapHint: 'Pindota ang mapa aron itakda ang Gigikanan (Berde) & Padulngan (Pula)',
    originPlaceholder: 'Pilia ang gigikanan o pindota ang mapa...',
    destPlaceholder: 'Pangitaa ang padulngan o pindota ang mapa...',
    toastOriginSet: 'Nabutang na ang Gigikanan: ',
    toastDestSet: 'Nabutang na ang Padulngan: ',
    toastRouteCalculated: 'Nakalkula na ang plete sa ruta!',
    toastCopied: 'Nakopya na sa clipboard!'
  },
  en: {
    badgeTaripa: 'Authorized Fare Matrix',
    taripaBannerTitle: '₱15.00 1st km + ₱2.00/km',
    taripaBannerSub: 'Student / Senior / PWD: ₱3.00 Discount',
    btnViewMatrix: 'Taripa Table',
    originLabel: 'Origin (Pickup Point)',
    destLabel: 'Destination (Drop-off)',
    btnGps: 'My GPS',
    popularHubs: 'Quick Select Terminals:',
    passengersLabel: 'Passengers (Max 5)',
    discountLabel: 'Special Fare Discount',
    discountName: 'Student/Senior/PWD',
    fareBadge: 'Estimated Total Fare',
    perPersonLabel: 'Per Passenger:',
    breakdownBase: 'First 1.0 km Base Rate:',
    breakdownSucc: 'Succeeding Distance',
    breakdownDiscount: 'Student/Senior/PWD Discount:',
    breakdownGrand: 'Total Fare for Passengers:',
    btnReceipt: 'Digital Ticket',
    btnGmaps: 'Google Maps',
    btnDispute: 'Report Overcharge',
    btnCenter: 'Center',
    mapLayer: 'Map Style',
    mapHint: 'Click anywhere on the map to set Origin (Green) & Destination (Red)',
    originPlaceholder: 'Select origin or click on map...',
    destPlaceholder: 'Search destination or click on map...',
    toastOriginSet: 'Origin set to: ',
    toastDestSet: 'Destination set to: ',
    toastRouteCalculated: 'Route fare calculated successfully!',
    toastCopied: 'Copied to clipboard!'
  }
};

// Map Layer Tile Providers
const MAP_LAYERS = [
  {
    name: 'Voyager Dark/Subtle',
    url: 'https://{s}.basemaps.cartocdn.com/rastertiles/voyager/{z}/{x}/{y}{r}.png',
    attribution: '&copy; <a href="https://carto.com/">CARTO</a> &copy; OpenStreetMap'
  },
  {
    name: 'OpenStreetMap Standard',
    url: 'https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png',
    attribution: '&copy; OpenStreetMap contributors'
  },
  {
    name: 'Esri Satellite Imagery',
    url: 'https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}',
    attribution: 'Tiles &copy; Esri'
  }
];

// Map Objects
let map = null;
let currentTileLayer = null;
let originMarker = null;
let destMarker = null;
let routePolyline = null;
let clickStep = 0; // 0 = set origin, 1 = set destination

// ==========================================================================
// 2. INITIALIZATION
// ==========================================================================
document.addEventListener('DOMContentLoaded', () => {
  initMap();
  initEventListeners();
  initAutocomplete();
  populateTaripaTable('all');
  calculateFareAndRoute();
  applyLanguage(state.lang);
});

// ==========================================================================
// 3. MAP INITIALIZATION & ROUTING
// ==========================================================================
function initMap() {
  map = L.map('map', {
    center: [PAGADIAN_DEFAULT_COORDS.lat, PAGADIAN_DEFAULT_COORDS.lng],
    zoom: 14,
    zoomControl: true
  });

  // Set default tile layer
  currentTileLayer = L.tileLayer(MAP_LAYERS[state.mapLayerIdx].url, {
    attribution: MAP_LAYERS[state.mapLayerIdx].attribution,
    maxZoom: 19
  }).addTo(map);

  // Map Click Listener to pick points
  map.on('click', (e) => {
    handleMapClick(e.latlng);
  });
}

function switchMapLayer() {
  state.mapLayerIdx = (state.mapLayerIdx + 1) % MAP_LAYERS.length;
  if (currentTileLayer) {
    map.removeLayer(currentTileLayer);
  }
  currentTileLayer = L.tileLayer(MAP_LAYERS[state.mapLayerIdx].url, {
    attribution: MAP_LAYERS[state.mapLayerIdx].attribution,
    maxZoom: 19
  }).addTo(map);
  showToast(`Switched map layer to: ${MAP_LAYERS[state.mapLayerIdx].name}`);
}

function handleMapClick(latlng) {
  // If no origin or clickStep == 0, set origin
  if (!state.origin.lat || clickStep === 0) {
    setOriginFromCoords(latlng.lat, latlng.lng, `Pinned Location (${latlng.lat.toFixed(4)}, ${latlng.lng.toFixed(4)})`);
    clickStep = 1;
    showToast(`${I18N[state.lang].toastOriginSet} Point A`);
  } else {
    // Set destination
    setDestinationFromCoords(latlng.lat, latlng.lng, `Pinned Location (${latlng.lat.toFixed(4)}, ${latlng.lng.toFixed(4)})`);
    clickStep = 0;
    showToast(`${I18N[state.lang].toastDestSet} Point B`);
  }
  calculateFareAndRoute();
}

function createMarkerIcon(isOrigin) {
  return L.divIcon({
    className: 'custom-pin-container',
    html: `
      <div class="custom-pin ${isOrigin ? 'origin' : 'dest'}">
        <i class="fa-solid ${isOrigin ? 'fa-location-dot' : 'fa-flag-checkered'}"></i>
      </div>
    `,
    iconSize: [32, 32],
    iconAnchor: [16, 32],
    popupAnchor: [0, -32]
  });
}

function updateMapMarkers() {
  // Update Origin Marker
  if (state.origin.lat && state.origin.lng) {
    if (originMarker) {
      originMarker.setLatLng([state.origin.lat, state.origin.lng]);
    } else {
      originMarker = L.marker([state.origin.lat, state.origin.lng], {
        icon: createMarkerIcon(true),
        draggable: true
      }).addTo(map);

      originMarker.on('dragend', (e) => {
        const pos = e.target.getLatLng();
        setOriginFromCoords(pos.lat, pos.lng, `Custom Point (${pos.lat.toFixed(4)}, ${pos.lng.toFixed(4)})`);
        calculateFareAndRoute();
      });
    }
    originMarker.bindPopup(`<strong>📍 Origin:</strong><br>${state.origin.name}`);
  }

  // Update Destination Marker
  if (state.destination.lat && state.destination.lng) {
    if (destMarker) {
      destMarker.setLatLng([state.destination.lat, state.destination.lng]);
    } else {
      destMarker = L.marker([state.destination.lat, state.destination.lng], {
        icon: createMarkerIcon(false),
        draggable: true
      }).addTo(map);

      destMarker.on('dragend', (e) => {
        const pos = e.target.getLatLng();
        setDestinationFromCoords(pos.lat, pos.lng, `Custom Point (${pos.lat.toFixed(4)}, ${pos.lng.toFixed(4)})`);
        calculateFareAndRoute();
      });
    }
    destMarker.bindPopup(`<strong>🏁 Destination:</strong><br>${state.destination.name}`);
  }
}

// Route Calculation (OSRM Driving Directions API with Geodesic Fallback)
async function calculateFareAndRoute() {
  if (!state.origin.lat || !state.destination.lat) return;

  updateMapMarkers();

  const oLat = state.origin.lat;
  const oLng = state.origin.lng;
  const dLat = state.destination.lat;
  const dLng = state.destination.lng;

  // Try fetching actual road route from OSRM public routing API
  try {
    const osrmUrl = `https://router.project-osrm.org/route/v1/driving/${oLng},${oLat};${dLng},${dLat}?overview=full&geometries=geojson`;
    const res = await fetch(osrmUrl);
    const data = await res.json();

    if (data.code === 'Ok' && data.routes && data.routes.length > 0) {
      const route = data.routes[0];
      state.distanceKm = parseFloat((route.distance / 1000).toFixed(2));
      state.durationMins = Math.max(1, Math.round(route.duration / 60));

      drawRoutePolyline(route.geometry.coordinates);
      computeTaripaFare();
      return;
    }
  } catch (err) {
    console.warn('OSRM routing fetch fallback to haversine calculation', err);
  }

  // Fallback: Haversine distance with road winding tortuosity factor (~1.25 for Pagadian hilly terrain)
  const straightDist = getHaversineDistance(oLat, oLng, dLat, dLng);
  state.distanceKm = parseFloat((straightDist * 1.25).toFixed(2));
  state.durationMins = Math.max(2, Math.round(state.distanceKm * 2.5)); // ~25 km/h average tricycle speed in city

  // Fallback direct line
  drawRoutePolyline([[oLng, oLat], [dLng, dLat]]);
  computeTaripaFare();
}

function drawRoutePolyline(coords) {
  if (routePolyline) {
    map.removeLayer(routePolyline);
  }

  // Coords in GeoJSON are [lng, lat], Leaflet wants [lat, lng]
  const latLngs = coords.map(c => [c[1], c[0]]);

  routePolyline = L.polyline(latLngs, {
    color: '#F59E0B',
    weight: 5,
    opacity: 0.85,
    dashArray: null,
    lineJoin: 'round'
  }).addTo(map);

  // Fit map bounds to show full route with padding
  const bounds = L.latLngBounds(latLngs);
  map.fitBounds(bounds, { padding: [50, 50], maxZoom: 16 });
}

// Great-circle Haversine formula (km)
function getHaversineDistance(lat1, lon1, lat2, lon2) {
  const R = 6371; // Radius of earth in km
  const dLat = (lat2 - lat1) * Math.PI / 180;
  const dLon = (lon2 - lon1) * Math.PI / 180;
  const a =
    Math.sin(dLat / 2) * Math.sin(dLat / 2) +
    Math.cos(lat1 * Math.PI / 180) * Math.cos(lat2 * Math.PI / 180) *
    Math.sin(dLon / 2) * Math.sin(dLon / 2);
  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
  return R * c;
}

// ==========================================================================
// 4. FARE COMPUTATION ENGINE (DYNAMIC ADMIN SETTINGS MATRIX)
// ==========================================================================
/**
 * Dynamic Fare Calculation Formula:
 * - Base Fare = state.settings.baseFare for the first state.settings.baseDist km
 * - Succeeding km or fraction thereof = state.settings.succRate / km
 * - Discount = state.settings.discountVal off per passenger
 */
function computeTaripaFare() {
  const dist = state.distanceKm;
  const cfg = state.settings;
  const baseRate = cfg.baseFare;
  const succRate = cfg.succRate;
  const baseDist = cfg.baseDist;
  const discountPerPax = state.hasDiscount ? cfg.discountVal : 0.00;

  // Calculate succeeding distance beyond base distance threshold:
  let succeedingKm = 0;
  if (dist > baseDist) {
    succeedingKm = Math.ceil(dist - baseDist);
  }

  const succeedingFare = succeedingKm * succRate;
  const subtotalPerPerson = baseRate + succeedingFare;
  const discountedPerPerson = Math.max(1.00, subtotalPerPerson - discountPerPax);
  const totalFare = discountedPerPerson * state.passengers;

  state.calculatedFare = totalFare;

  // Update UI Distance & Time Elements
  document.getElementById('val-dist').textContent = `${dist.toFixed(1)} km`;
  document.getElementById('val-time').textContent = `${state.durationMins} min`;

  document.getElementById('val-total-fare').textContent = totalFare.toFixed(2);
  document.getElementById('val-per-person-fare').textContent = `₱${discountedPerPerson.toFixed(2)}`;

  // Breakdown values & labels
  const baseLabel = state.lang === 'ceb' 
    ? `Unang ${baseDist.toFixed(1)} km nga Plete:` 
    : `First ${baseDist.toFixed(1)} km Base Rate:`;
  document.getElementById('txt-breakdown-base').textContent = baseLabel;
  document.getElementById('val-breakdown-base').textContent = `₱${baseRate.toFixed(2)}`;
  
  document.getElementById('val-succ-km').textContent = succeedingKm;
  document.getElementById('val-breakdown-succ').textContent = `₱${succeedingFare.toFixed(2)}`;

  const discountRow = document.getElementById('row-discount');
  if (state.hasDiscount) {
    discountRow.style.display = 'flex';
    document.getElementById('val-breakdown-discount').textContent = `-₱${(discountPerPax * state.passengers).toFixed(2)}`;
  } else {
    discountRow.style.display = 'none';
  }

  document.getElementById('val-pax-summary').textContent = state.passengers;
  document.getElementById('val-breakdown-grand').textContent = `₱${totalFare.toFixed(2)}`;

  // Update Dispute Modal pre-calculated value
  const reportAuthorized = document.getElementById('report-authorized-val');
  if (reportAuthorized) {
    reportAuthorized.textContent = `₱${totalFare.toFixed(2)}`;
  }

  // Update dynamic banners
  updateDynamicBanners();
}

function updateDynamicBanners() {
  const cfg = state.settings;
  const bannerTitle = `₱${cfg.baseFare.toFixed(2)} 1st ${cfg.baseDist.toFixed(1)}km + ₱${cfg.succRate.toFixed(2)}/km`;
  const bannerSub = state.lang === 'ceb'
    ? `Estudyante / Senior / PWD: ₱${cfg.discountVal.toFixed(2)} Diskwento`
    : `Student / Senior / PWD: ₱${cfg.discountVal.toFixed(2)} Discount`;

  const bannerTitleEl = document.getElementById('txt-taripa-banner-title');
  const bannerSubEl = document.getElementById('txt-taripa-banner-sub');
  if (bannerTitleEl) bannerTitleEl.textContent = bannerTitle;
  if (bannerSubEl) bannerSubEl.textContent = bannerSub;

  // Hotline numbers
  document.querySelectorAll('.hotline-num, .lbl-hotline-num').forEach(el => {
    el.textContent = cfg.hotline;
    if (el.tagName === 'A') {
      el.href = `tel:${cfg.hotline.replace(/[^0-9]/g, '')}`;
    }
  });
}

// ==========================================================================
// 5. AUTOCOMPLETE & LOCATION HELPERS
// ==========================================================================
function initAutocomplete() {
  const originInput = document.getElementById('input-origin');
  const destInput = document.getElementById('input-dest');
  const originList = document.getElementById('origin-autocomplete');
  const destList = document.getElementById('dest-autocomplete');

  originInput.value = state.origin.name;
  destInput.value = state.destination.name;

  setupAutocomplete(originInput, originList, (landmark) => {
    setOriginFromCoords(landmark.lat, landmark.lng, landmark.name);
    calculateFareAndRoute();
  });

  setupAutocomplete(destInput, destList, (landmark) => {
    setDestinationFromCoords(landmark.lat, landmark.lng, landmark.name);
    calculateFareAndRoute();
  });
}

function setupAutocomplete(inputEl, listEl, onSelect) {
  inputEl.addEventListener('input', () => {
    const query = inputEl.value.trim().toLowerCase();
    if (query.length < 1) {
      listEl.style.display = 'none';
      return;
    }

    const matches = PAGADIAN_LANDMARKS.filter(lm =>
      lm.name.toLowerCase().includes(query) ||
      lm.name_ceb.toLowerCase().includes(query) ||
      lm.desc.toLowerCase().includes(query)
    );

    if (matches.length === 0) {
      listEl.innerHTML = `<div class="autocomplete-item"><span class="autocomplete-desc">No preset landmark found. You can click on the map to drop a pin.</span></div>`;
      listEl.style.display = 'block';
      return;
    }

    listEl.innerHTML = matches.slice(0, 7).map(lm => `
      <div class="autocomplete-item" data-id="${lm.id}">
        <div class="autocomplete-icon"><i class="fa-solid fa-location-dot"></i></div>
        <div class="autocomplete-text">
          <div class="autocomplete-name">${lm.name}</div>
          <div class="autocomplete-desc">${lm.desc}</div>
        </div>
      </div>
    `).join('');

    listEl.style.display = 'block';

    listEl.querySelectorAll('.autocomplete-item').forEach((item, idx) => {
      item.addEventListener('click', () => {
        const landmark = matches[idx];
        inputEl.value = landmark.name;
        listEl.style.display = 'none';
        onSelect(landmark);
      });
    });
  });

  // Hide autocomplete on click outside
  document.addEventListener('click', (e) => {
    if (!inputEl.contains(e.target) && !listEl.contains(e.target)) {
      listEl.style.display = 'none';
    }
  });
}

function setOriginFromCoords(lat, lng, name) {
  state.origin = { name, lat, lng };
  document.getElementById('input-origin').value = name;
  document.getElementById('btn-clear-origin').style.display = 'block';
}

function setDestinationFromCoords(lat, lng, name) {
  state.destination = { name, lat, lng };
  document.getElementById('input-dest').value = name;
  document.getElementById('btn-clear-dest').style.display = 'block';
}

// ==========================================================================
// 6. OFFICIAL TARIPA TABLE POPULATOR
// ==========================================================================
function populateTaripaTable(hubFilter, searchFilter = '') {
  const tbody = document.getElementById('taripa-table-body');
  if (!tbody) return;

  const search = searchFilter.toLowerCase().trim();

  let filtered = OFFICIAL_TARIPA_MATRIX.filter(item => {
    const matchesHub = hubFilter === 'all' || item.from.toLowerCase().includes(hubFilter.toLowerCase());
    const matchesSearch = !search || item.to.toLowerCase().includes(search) || item.from.toLowerCase().includes(search);
    return matchesHub && matchesSearch;
  });

  if (filtered.length === 0) {
    tbody.innerHTML = `<tr><td colspan="5" style="text-align: center; color: var(--text-muted); padding: 20px;">No matching routes found in the official matrix.</td></tr>`;
    return;
  }

  tbody.innerHTML = filtered.map((item, idx) => `
    <tr>
      <td><span style="font-weight: 700; color: var(--primary);">${item.from}</span></td>
      <td><strong>${item.to}</strong></td>
      <td>${item.km} km</td>
      <td><span class="taripa-fare-badge">₱${item.amount.toFixed(2)}</span></td>
      <td>
        <button class="btn-table-plot" data-idx="${idx}" title="Set this route on the map">
          <i class="fa-solid fa-route"></i> Calculate
        </button>
      </td>
    </tr>
  `).join('');

  // Add click events to plot buttons
  tbody.querySelectorAll('.btn-table-plot').forEach(btn => {
    btn.addEventListener('click', (e) => {
      const idx = parseInt(btn.dataset.idx);
      const row = filtered[idx];
      plotMatrixRouteOnMap(row);
      closeModal('modal-taripa');
    });
  });
}

function plotMatrixRouteOnMap(matrixRow) {
  // Find closest landmark for origin & destination
  let originMatch = PAGADIAN_LANDMARKS.find(lm =>
    lm.name.toLowerCase().includes(matrixRow.from.toLowerCase()) ||
    matrixRow.from.toLowerCase().includes(lm.id)
  ) || PAGADIAN_LANDMARKS[0]; // fallback C3

  let destMatch = PAGADIAN_LANDMARKS.find(lm =>
    matrixRow.to.toLowerCase().includes(lm.name.toLowerCase()) ||
    lm.name.toLowerCase().includes(matrixRow.to.toLowerCase())
  );

  // If destination not found in landmark coords, approximate coordinate based on distance from origin
  if (!destMatch) {
    const randomAngle = Math.random() * Math.PI * 2;
    const latOffset = (matrixRow.km / 111) * Math.cos(randomAngle);
    const lngOffset = (matrixRow.km / (111 * Math.cos(originMatch.lat * Math.PI / 180))) * Math.sin(randomAngle);
    destMatch = {
      name: matrixRow.to,
      lat: originMatch.lat + latOffset,
      lng: originMatch.lng + lngOffset
    };
  }

  setOriginFromCoords(originMatch.lat, originMatch.lng, originMatch.name);
  setDestinationFromCoords(destMatch.lat, destMatch.lng, destMatch.name);
  calculateFareAndRoute();
  showToast(`Plotted route: ${matrixRow.from} ➔ ${matrixRow.to}`);
}

// ==========================================================================
// 7. EVENT LISTENERS
// ==========================================================================
function initEventListeners() {
  // Language Toggle
  document.getElementById('btn-lang-toggle').addEventListener('click', () => {
    state.lang = state.lang === 'ceb' ? 'en' : 'ceb';
    applyLanguage(state.lang);
    showToast(`Language switched to: ${state.lang === 'ceb' ? 'Binisaya' : 'English'}`);
  });

  // Theme Toggle (Dark / Light)
  document.getElementById('btn-theme-toggle').addEventListener('click', () => {
    const htmlEl = document.documentElement;
    state.theme = state.theme === 'dark' ? 'light' : 'dark';
    htmlEl.setAttribute('data-theme', state.theme);

    const themeIcon = document.querySelector('#btn-theme-toggle i');
    if (state.theme === 'light') {
      themeIcon.className = 'fa-solid fa-sun';
    } else {
      themeIcon.className = 'fa-solid fa-moon';
    }
  });

  // Swap Route Button
  document.getElementById('btn-swap-route').addEventListener('click', () => {
    const temp = { ...state.origin };
    state.origin = { ...state.destination };
    state.destination = temp;

    document.getElementById('input-origin').value = state.origin.name;
    document.getElementById('input-dest').value = state.destination.name;

    calculateFareAndRoute();
    showToast('Swapped pickup and destination!');
  });

  // Clear Input Buttons
  const clearOriginBtn = document.getElementById('btn-clear-origin');
  const clearDestBtn = document.getElementById('btn-clear-dest');

  clearOriginBtn.addEventListener('click', () => {
    state.origin = { name: '', lat: null, lng: null };
    document.getElementById('input-origin').value = '';
    clearOriginBtn.style.display = 'none';
    if (originMarker) map.removeLayer(originMarker);
    originMarker = null;
  });

  clearDestBtn.addEventListener('click', () => {
    state.destination = { name: '', lat: null, lng: null };
    document.getElementById('input-dest').value = '';
    clearDestBtn.style.display = 'none';
    if (destMarker) map.removeLayer(destMarker);
    destMarker = null;
  });

  // Passenger Stepper
  const paxCountDisplay = document.getElementById('pax-count-display');
  document.getElementById('btn-pax-minus').addEventListener('click', () => {
    if (state.passengers > 1) {
      state.passengers--;
      paxCountDisplay.innerHTML = `${state.passengers} <span style="font-size: 0.72rem; font-weight: normal; color: var(--text-muted);">pax</span>`;
      computeTaripaFare();
    }
  });

  document.getElementById('btn-pax-plus').addEventListener('click', () => {
    const max = state.settings.maxPax || 5;
    if (state.passengers < max) {
      state.passengers++;
      paxCountDisplay.innerHTML = `${state.passengers} <span style="font-size: 0.72rem; font-weight: normal; color: var(--text-muted);">pax</span>`;
      computeTaripaFare();
    } else {
      showToast(`⚠️ Maximum ${max} passengers allowed per ordinance!`);
    }
  });

  // Discount Checkbox
  document.getElementById('check-discount').addEventListener('change', (e) => {
    state.hasDiscount = e.target.checked;
    computeTaripaFare();
    if (state.hasDiscount) {
      showToast('Applied ₱3.00/pax Student/Senior/PWD discount');
    }
  });

  // Quick Chips Buttons
  document.querySelectorAll('.chip-btn').forEach(btn => {
    btn.addEventListener('click', () => {
      const landmarkId = btn.dataset.landmarkId;
      const landmark = PAGADIAN_LANDMARKS.find(lm => lm.id === landmarkId);
      if (landmark) {
        // If origin is already set, set as destination
        if (state.origin.name && !state.destination.name) {
          setDestinationFromCoords(landmark.lat, landmark.lng, landmark.name);
        } else {
          setDestinationFromCoords(landmark.lat, landmark.lng, landmark.name);
        }
        calculateFareAndRoute();
        showToast(`Selected destination: ${landmark.name}`);
      }
    });
  });

  // Geolocation Button (My Location)
  document.getElementById('btn-my-loc').addEventListener('click', () => {
    if ('geolocation' in navigator) {
      showToast('Finding your GPS location...');
      navigator.geolocation.getCurrentPosition(
        (pos) => {
          const lat = pos.coords.latitude;
          const lng = pos.coords.longitude;
          setOriginFromCoords(lat, lng, 'My Current GPS Location');
          map.setView([lat, lng], 15);
          calculateFareAndRoute();
          showToast('GPS Location acquired!');
        },
        (err) => {
          showToast('Could not access GPS. Please allow location permissions.');
        },
        { enableHighAccuracy: true, timeout: 8000 }
      );
    } else {
      showToast('Geolocation is not supported by your browser.');
    }
  });

  // Open Google Maps Directions
  document.getElementById('btn-open-gmaps').addEventListener('click', () => {
    if (!state.origin.lat || !state.destination.lat) return;
    const gmapsUrl = `https://www.google.com/maps/dir/?api=1&origin=${state.origin.lat},${state.origin.lng}&destination=${state.destination.lat},${state.destination.lng}&travelmode=driving`;
    window.open(gmapsUrl, '_blank');
  });

  // Recenter Map
  document.getElementById('btn-map-recenter').addEventListener('click', () => {
    map.setView([PAGADIAN_DEFAULT_COORDS.lat, PAGADIAN_DEFAULT_COORDS.lng], 14);
  });

  // Switch Map Layer Style
  document.getElementById('btn-map-layer').addEventListener('click', () => {
    switchMapLayer();
  });

  // Modal Open Triggers
  document.getElementById('btn-open-matrix').addEventListener('click', () => openModal('modal-taripa'));
  document.getElementById('btn-open-complaint').addEventListener('click', () => {
    updateComplaintModalData();
    openModal('modal-complaint');
  });
  document.getElementById('btn-info-modal').addEventListener('click', () => openModal('modal-info'));
  document.getElementById('btn-admin-modal').addEventListener('click', () => openAdminModal());

  // Admin Modal Form Listeners
  document.getElementById('btn-admin-save').addEventListener('click', saveAdminSettings);
  document.getElementById('btn-admin-reset').addEventListener('click', resetAdminSettings);

  ['cfg-base-fare', 'cfg-succ-rate', 'cfg-base-dist', 'cfg-discount-val'].forEach(id => {
    const el = document.getElementById(id);
    if (el) el.addEventListener('input', updateAdminFormulaPreview);
  });

  // Close Modal Buttons
  document.querySelectorAll('[data-close-modal]').forEach(btn => {
    btn.addEventListener('click', () => {
      const modalId = btn.dataset.closeModal;
      closeModal(modalId);
    });
  });

  // Modal backdrop click to close
  document.querySelectorAll('.modal-overlay').forEach(overlay => {
    overlay.addEventListener('click', (e) => {
      if (e.target === overlay) {
        closeModal(overlay.id);
      }
    });
  });

  // Taripa Matrix Hub Filter Tabs
  document.querySelectorAll('.matrix-tab-btn').forEach(tab => {
    tab.addEventListener('click', () => {
      document.querySelectorAll('.matrix-tab-btn').forEach(t => t.classList.remove('active'));
      tab.classList.add('active');
      const hub = tab.dataset.hub;
      const searchVal = document.getElementById('matrix-search').value;
      populateTaripaTable(hub, searchVal);
    });
  });

  // Taripa Matrix Search Input
  document.getElementById('matrix-search').addEventListener('input', (e) => {
    const activeTab = document.querySelector('.matrix-tab-btn.active');
    const hub = activeTab ? activeTab.dataset.hub : 'all';
    populateTaripaTable(hub, e.target.value);
  });

  // Complaint Calculator Input
  const chargedInput = document.getElementById('report-charged-amount');
  if (chargedInput) {
    chargedInput.addEventListener('input', () => {
      const charged = parseFloat(chargedInput.value) || 0;
      const authorized = state.calculatedFare;
      const diff = Math.max(0, charged - authorized);
      document.getElementById('report-overcharge-diff').textContent = `+₱${diff.toFixed(2)}`;
    });
  }

  document.getElementById('btn-copy-complaint').addEventListener('click', copyComplaintText);
}

// ==========================================================================
// 8. MODALS & DISPUTE HELPERS
// ==========================================================================
function openModal(id) {
  const el = document.getElementById(id);
  if (el) el.classList.add('active');
}

function closeModal(id) {
  const el = document.getElementById(id);
  if (el) el.classList.remove('active');
}

function updateComplaintModalData() {
  document.getElementById('report-authorized-val').textContent = `₱${state.calculatedFare.toFixed(2)}`;
  const chargedInput = document.getElementById('report-charged-amount');
  if (chargedInput && chargedInput.value) {
    const charged = parseFloat(chargedInput.value) || 0;
    const diff = Math.max(0, charged - state.calculatedFare);
    document.getElementById('report-overcharge-diff').textContent = `+₱${diff.toFixed(2)}`;
  }
}

function copyComplaintText() {
  const bodyNo = document.getElementById('report-body-no').value || '[Body Number]';
  const charged = document.getElementById('report-charged-amount').value || '0';
  const notes = document.getElementById('report-notes').value || '';
  const now = new Date().toLocaleString();

  const report = `
[SUMBONG SA MTFRB PAGADIAN - OVERCHARGING REPORT]
Petsa/Oras: ${now}
Tricycle Body #: ${bodyNo}
Ruta: ${state.origin.name} padulong ${state.destination.name}
Distansya: ${state.distanceKm.toFixed(1)} km
Opisyal nga Taripa: ₱${state.calculatedFare.toFixed(2)}
Gisingil sa Drayber: ₱${charged}
Dugang Detalye: ${notes}
  `.trim();

  navigator.clipboard.writeText(report).then(() => {
    showToast('Nakopya na ang Complaint Form text!');
  });
}

// ==========================================================================
// 8.1 ADMIN PANEL CONFIGURATION HANDLERS
// ==========================================================================
function openAdminModal() {
  const cfg = state.settings;
  document.getElementById('cfg-base-fare').value = cfg.baseFare.toFixed(2);
  document.getElementById('cfg-succ-rate').value = cfg.succRate.toFixed(2);
  document.getElementById('cfg-base-dist').value = cfg.baseDist.toFixed(1);
  document.getElementById('cfg-discount-val').value = cfg.discountVal.toFixed(2);
  document.getElementById('cfg-max-pax').value = cfg.maxPax;
  document.getElementById('cfg-hotline').value = cfg.hotline;

  updateAdminFormulaPreview();
  openModal('modal-admin');
}

function updateAdminFormulaPreview() {
  const base = parseFloat(document.getElementById('cfg-base-fare').value) || 0;
  const succ = parseFloat(document.getElementById('cfg-succ-rate').value) || 0;
  const dist = parseFloat(document.getElementById('cfg-base-dist').value) || 1.0;
  const preview = document.getElementById('admin-formula-preview');
  if (preview) {
    preview.textContent = `₱${base.toFixed(2)} (first ${dist.toFixed(1)} km) + ₱${succ.toFixed(2)} / succeeding km`;
  }
}

function saveAdminSettings() {
  const baseFare = parseFloat(document.getElementById('cfg-base-fare').value);
  const succRate = parseFloat(document.getElementById('cfg-succ-rate').value);
  const baseDist = parseFloat(document.getElementById('cfg-base-dist').value);
  const discountVal = parseFloat(document.getElementById('cfg-discount-val').value);
  const maxPax = parseInt(document.getElementById('cfg-max-pax').value, 10);
  const hotline = document.getElementById('cfg-hotline').value.trim();

  if (isNaN(baseFare) || baseFare < 1) {
    showToast('⚠️ Please enter a valid Minimum Base Fare (minimum ₱1.00)');
    return;
  }
  if (isNaN(succRate) || succRate < 0) {
    showToast('⚠️ Please enter a valid Succeeding Rate');
    return;
  }
  if (isNaN(baseDist) || baseDist <= 0) {
    showToast('⚠️ Please enter a valid Base Distance (e.g. 1.0 km)');
    return;
  }

  state.settings = {
    ...state.settings,
    baseFare,
    succRate,
    baseDist,
    discountVal: isNaN(discountVal) ? 3.00 : discountVal,
    maxPax: isNaN(maxPax) ? 5 : Math.max(1, maxPax),
    hotline: hotline || '(062) 2144-434'
  };

  try {
    localStorage.setItem('pagadian_fare_settings', JSON.stringify(state.settings));
  } catch (e) {
    console.error('Failed to persist settings', e);
  }

  computeTaripaFare();
  closeModal('modal-admin');
  showToast('✅ Admin Fare Matrix settings saved & applied live!');
}

function resetAdminSettings() {
  state.settings = { ...DEFAULT_SETTINGS };
  try {
    localStorage.removeItem('pagadian_fare_settings');
  } catch (e) {}

  document.getElementById('cfg-base-fare').value = DEFAULT_SETTINGS.baseFare.toFixed(2);
  document.getElementById('cfg-succ-rate').value = DEFAULT_SETTINGS.succRate.toFixed(2);
  document.getElementById('cfg-base-dist').value = DEFAULT_SETTINGS.baseDist.toFixed(1);
  document.getElementById('cfg-discount-val').value = DEFAULT_SETTINGS.discountVal.toFixed(2);
  document.getElementById('cfg-max-pax').value = DEFAULT_SETTINGS.maxPax;
  document.getElementById('cfg-hotline').value = DEFAULT_SETTINGS.hotline;

  updateAdminFormulaPreview();
  computeTaripaFare();
  showToast('🔄 Fare matrix reset to official MTFRB defaults (₱15 / ₱2)!');
}

// ==========================================================================
// 9. LANGUAGE / I18N SYSTEM
// ==========================================================================
function applyLanguage(lang) {
  const dict = I18N[lang];
  document.getElementById('current-lang-code').textContent = lang.toUpperCase();

  document.getElementById('txt-badge-taripa').textContent = dict.badgeTaripa;
  document.getElementById('txt-btn-view-matrix').textContent = dict.btnViewMatrix;
  updateDynamicBanners();

  document.getElementById('txt-origin-label').textContent = dict.originLabel;
  document.getElementById('txt-dest-label').textContent = dict.destLabel;
  document.getElementById('txt-btn-gps').textContent = dict.btnGps;
  document.getElementById('txt-popular-hubs').textContent = dict.popularHubs;

  document.getElementById('txt-passengers-label').textContent = dict.passengersLabel;
  document.getElementById('txt-discount-label').textContent = dict.discountLabel;
  document.getElementById('txt-discount-name').textContent = dict.discountName;

  document.getElementById('txt-fare-badge').textContent = dict.fareBadge;
  document.getElementById('txt-per-person-label').textContent = dict.perPersonLabel;
  document.getElementById('txt-breakdown-base').textContent = dict.breakdownBase;
  document.getElementById('txt-breakdown-discount').textContent = dict.breakdownDiscount;

  document.getElementById('txt-btn-gmaps').textContent = dict.btnGmaps;
  document.getElementById('txt-btn-dispute').textContent = dict.btnDispute;
  document.getElementById('txt-btn-center').textContent = dict.btnCenter;
  document.getElementById('txt-map-layer').textContent = dict.mapLayer;
  document.getElementById('txt-map-hint').textContent = dict.mapHint;

  document.getElementById('input-origin').placeholder = dict.originPlaceholder;
  document.getElementById('input-dest').placeholder = dict.destPlaceholder;
}

// ==========================================================================
// 10. TOAST NOTIFICATIONS
// ==========================================================================
function showToast(msg) {
  const container = document.getElementById('toast-container');
  if (!container) return;

  const toast = document.createElement('div');
  toast.className = 'toast';
  toast.innerHTML = `<i class="fa-solid fa-circle-info" style="color: var(--primary);"></i> <span>${msg}</span>`;
  container.appendChild(toast);

  setTimeout(() => {
    toast.style.opacity = '0';
    toast.style.transform = 'translateX(100%)';
    toast.style.transition = 'all 0.3s ease';
    setTimeout(() => toast.remove(), 300);
  }, 3500);
}
