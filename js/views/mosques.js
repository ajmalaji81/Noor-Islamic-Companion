import { bearingDegrees, haversineKm } from '../prayer-calc.js';
import { escapeHtml } from './home.js';

const MAX_RADIUS_METERS = 10000;
const CACHE_KEY = 'noor_mosques_v2'; // v2 holds 10 km
const CACHE_FRESH_MS = 24 * 60 * 60 * 1000;
const BACKUP_DELAY_MS = 2500;
const REQUEST_TIMEOUT_MS = 12000;

let radiusMeters = 5000; // filters the results; 10 km is always what gets fetched
let mosquesList = [];
let selectedMosqueId = null;
let lastFetchKey = '';
let isSearching = false;
let fetchError = '';

const OVERPASS_ENDPOINTS = [
  'https://overpass-api.de/api/interpreter',
  'https://overpass.kumi.systems/api/interpreter'
];

/** Asks the first server, adds the backup if it is slow or fails, and takes the first answer. */
export async function fetchOverpass(query, { fetchImpl = fetch, backupDelay = BACKUP_DELAY_MS, timeout = REQUEST_TIMEOUT_MS } = {}) {
  const abort = new AbortController();
  const killTimer = setTimeout(() => abort.abort(), timeout);
  let startBackup;
  const backupDue = new Promise((resolve) => {
    startBackup = resolve;
  });
  const hedgeTimer = setTimeout(startBackup, backupDelay);

  const ask = async (endpoint) => {
    const res = await fetchImpl(endpoint, {
      method: 'POST',
      headers: { 'Content-Type': 'application/x-www-form-urlencoded; charset=UTF-8' },
      body: `data=${encodeURIComponent(query)}`,
      signal: abort.signal
    });
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    const data = await res.json();
    // A server that gave up part way reports it in "remark"
    if (!Array.isArray(data.elements) || /error/i.test(data.remark || '')) throw new Error('Incomplete answer');
    return data.elements;
  };

  try {
    return await Promise.any([
      ask(OVERPASS_ENDPOINTS[0]).catch((err) => {
        startBackup();
        throw err;
      }),
      backupDue.then(() => {
        if (abort.signal.aborted) throw new Error('Not needed');
        return ask(OVERPASS_ENDPOINTS[1]);
      })
    ]);
  } finally {
    clearTimeout(killTimer);
    clearTimeout(hedgeTimer);
    abort.abort(); // cancel the slower request
    startBackup();
  }
}

export function parseMosques(elements, location) {
  const seen = new Set();
  return elements
    .map((el) => {
      const lat = el.lat ?? el.center?.lat;
      const lng = el.lon ?? el.center?.lon;
      if (lat == null || lng == null) return null;
      const tags = el.tags || {};
      const name = tags['name:en'] || tags.name || tags['name:ar'] || 'Mosque / Masjid';
      const dedupeKey = `${name}:${lat.toFixed(4)},${lng.toFixed(4)}`;
      if (seen.has(dedupeKey)) return null;
      seen.add(dedupeKey);

      const distKm = haversineKm(location.lat, location.lng, lat, lng);
      if (distKm > MAX_RADIUS_METERS / 1000) return null;
      const bearing = bearingDegrees(location.lat, location.lng, lat, lng);
      const streetLine = [tags['addr:housenumber'], tags['addr:street']].filter(Boolean).join(' ');
      const address =
        tags['addr:full'] ||
        [streetLine, tags['addr:suburb'], tags['addr:city'], tags['addr:postcode']]
          .filter(Boolean)
          .join(', ');

      return {
        id: `${el.type}-${el.id}`,
        name,
        arabicName: tags['name:ar'] || '',
        lat,
        lng,
        distKm,
        bearing,
        cardinal: toCardinal(bearing),
        address,
        city: tags['addr:city'] || location.name || '',
        phone: tags.phone || tags['contact:phone'] || '',
        website: tags.website || tags['contact:website'] || '',
        openingHours: tags.opening_hours || '',
        wheelchair: tags.wheelchair || '',
        womenArea: tags.female || tags.women || tags['prayer_room:women'] || '',
        capacity: tags.capacity || '',
        denomination: tags.denomination || '',
        operator: tags.operator || '',
        description: tags.description || tags.note || ''
      };
    })
    .filter(Boolean)
    .sort((a, b) => a.distKm - b.distKm);
}

// A straight line can be half the drive, so the listed mosques are measured along the roads
// (the OpenStreetMap routing server). Without it the straight line is shown and labelled.
export async function addRoadDistances(list, location) {
  const near = list.slice(0, 90); // the server takes up to 100 points
  if (!near.length) return false;
  const points = [location, ...near].map((p) => `${p.lng},${p.lat}`).join(';');
  try {
    const res = await fetch(`https://routing.openstreetmap.de/routed-car/table/v1/driving/${points}?sources=0&annotations=distance`,
      { signal: AbortSignal.timeout(8000) });
    const meters = (await res.json()).distances[0];
    near.forEach((m, i) => {
      if (meters[i + 1] != null) m.roadKm = meters[i + 1] / 1000;
    });
    list.sort((a, b) => (a.roadKm ?? Infinity) - (b.roadKm ?? Infinity) || a.distKm - b.distKm);
    return true;
  } catch {
    return false;
  }
}

const distanceOf = (m) => m.roadKm ?? m.distKm;
const kmText = (km) => (km < 1 ? `${Math.round(km * 1000)} m` : `${km.toFixed(2)} km`);

// Last result is kept so the list appears at once, and still works offline
function readCache(location) {
  try {
    const saved = JSON.parse(localStorage.getItem(CACHE_KEY));
    return haversineKm(location.lat, location.lng, saved.lat, saved.lng) < 0.25 ? saved : null;
  } catch {
    return null;
  }
}

function writeCache(location, elements) {
  try {
    localStorage.setItem(CACHE_KEY, JSON.stringify({ lat: location.lat, lng: location.lng, at: Date.now(), elements }));
  } catch {
    // Storage full or unavailable: searching still works
  }
}

function showResults(elements, location) {
  mosquesList = parseMosques(elements, location);
  if (mosquesList.length && !mosquesList.some((m) => m.id === selectedMosqueId)) {
    selectedMosqueId = mosquesList[0].id;
  }
}

export async function searchNearbyMosques(location, rerender, force = false) {
  const key = `${location.lat.toFixed(4)},${location.lng.toFixed(4)}`;
  if (!force && lastFetchKey === key) return;
  lastFetchKey = key;
  fetchError = '';

  const cached = readCache(location);
  showResults(cached?.elements || [], location);
  isSearching = force || !cached || Date.now() - cached.at > CACHE_FRESH_MS;
  rerender();
  const measure = () => {
    const list = mosquesList;
    addRoadDistances(list, location).then((done) => done && list === mosquesList && lastFetchKey === key && rerender());
  };
  if (!isSearching) measure();
  if (!isSearching) return;

  const around = `(around:${MAX_RADIUS_METERS},${location.lat},${location.lng})`;
  const query = `[out:json][timeout:20];(nwr["amenity"="place_of_worship"]["religion"="muslim"]${around};nwr["building"="mosque"]${around};);out center tags;`;

  try {
    const elements = await fetchOverpass(query);
    if (lastFetchKey !== key) return; // the place changed while waiting
    showResults(elements, location);
    writeCache(location, elements);
    measure();
  } catch {
    if (lastFetchKey !== key) return;
    fetchError = 'Could not reach the OpenStreetMap servers (offline or busy). You can still open mosques and directions in Google.';
  }

  isSearching = false;
  rerender();
}

// Where the phone really is. Directions in Google Maps start there, so distances must too.
let here = null;
let locating = false;
let askedHere = false;
const placeFor = (state) => here || state.location;

/** The user has travelled: the remembered position is no longer where they are. */
export function forgetHere() {
  here = null;
  askedHere = false;
}

function findHere(rerender, force = false) {
  if (!navigator.geolocation || locating || (askedHere && !force)) return;
  askedHere = true;
  locating = true;
  navigator.geolocation.getCurrentPosition(
    (pos) => {
      locating = false;
      here = { lat: pos.coords.latitude, lng: pos.coords.longitude, name: 'your location' };
      if (document.getElementById('btn-mosques-gps')) rerender();
    },
    () => { locating = false; },
    { enableHighAccuracy: true, timeout: 15000, maximumAge: 60000 }
  );
}

export function renderMosquesView({ state }) {
  const { lat, lng, name } = placeFor(state);
  const gmapsNearbyUrl = `https://www.google.com/maps/search/mosque/@${lat},${lng},14z`;
  const googleNearbySearchUrl = `https://www.google.com/search?q=${encodeURIComponent(`mosques near ${name}`)}`;
  const osmNearbyUrl = `https://www.openstreetmap.org/?mlat=${lat}&mlon=${lng}#map=14/${lat}/${lng}`;

  const shown = mosquesList.filter((m) => distanceOf(m) <= radiusMeters / 1000);

  return `
    <div class="view-stack">
      <div class="section-header-bar">
        <div>
          <span class="eyebrow">Live Masjid Finder & Details</span>
          <h2>Mosques Nearby</h2>
        </div>
        <div class="inline-actions">
          <button class="btn btn-soft" id="btn-mosques-gps">📍 Use My GPS</button>
          <button class="btn btn-primary" id="btn-mosques-refresh">↻ Search Area</button>
        </div>
      </div>

      ${here ? '' : `<div class="notice-banner"><span>Distances are measured from the centre of ${escapeHtml(state.location.name)}, not from where you are. Allow location and tap Use My GPS.</span></div>`}

      <div class="card filter-toolbar">
        <div class="mosque-toolbar-row">
          <div>
            <strong>Searching near ${escapeHtml(name)}</strong>
            <span class="muted-text"> (${lat.toFixed(4)}°, ${lng.toFixed(4)}°)</span>
          </div>
          <div class="chip-row">
            ${[1000, 3000, 5000, 10000]
              .map(
                (r) => `
                <button class="filter-pill ${radiusMeters === r ? 'is-active' : ''}" data-radius="${r}">
                  ${r / 1000} km
                </button>`
              )
              .join('')}
          </div>
        </div>
      </div>

      <div class="two-col-layout">
        <section class="card radar-card">
          <div class="card-header">
            <h3>Proximity Radar (${radiusMeters / 1000} km)</h3>
            <span class="source-pill">${shown.length} found${isSearching ? ' • updating…' : ''}</span>
          </div>
          <div class="radar-wrap">
            ${renderRadarSvg(shown, radiusMeters)}
          </div>
          <div class="inline-actions centered">
            <a class="btn btn-soft btn-sm" href="${gmapsNearbyUrl}" target="_blank" rel="noopener noreferrer">View on Google Maps ↗</a>
            <a class="btn btn-soft btn-sm" href="${googleNearbySearchUrl}" target="_blank" rel="noopener noreferrer">View in Google ↗</a>
            <a class="btn btn-soft btn-sm" href="${osmNearbyUrl}" target="_blank" rel="noopener noreferrer">OpenStreetMap ↗</a>
          </div>
        </section>

        <section class="card">
          <h3>Closest Masjids & Details</h3>
          ${shown.length > 30 ? '<p class="muted-text">Showing the 30 nearest.</p>' : ''}
          ${
            isSearching && !shown.length
              ? `<div class="empty-state">Searching nearby mosques around ${escapeHtml(name)}...</div>`
              : !shown.length
              ? `<div class="empty-state">
                  <p>${escapeHtml(fetchError || `No mosques listed in OpenStreetMap within ${radiusMeters / 1000} km.`)}</p>
                  <div class="inline-actions centered">
                    <button class="btn btn-primary btn-sm" id="btn-mosques-retry">Retry Search</button>
                    <a class="btn btn-soft btn-sm" href="${gmapsNearbyUrl}" target="_blank" rel="noopener noreferrer">View on Google Maps ↗</a>
                    <a class="btn btn-soft btn-sm" href="${googleNearbySearchUrl}" target="_blank" rel="noopener noreferrer">View in Google ↗</a>
                  </div>
                </div>`
              : `<div class="mosque-list">
                  ${shown
                    .slice(0, 30)
                    .map((m, idx) => {
                      const distText = m.roadKm != null ? `${kmText(m.roadKm)} by road` : `${kmText(m.distKm)} straight line`;
                      const isExpanded = selectedMosqueId === m.id;
                      const dirUrl = `https://www.google.com/maps/dir/?api=1&destination=${m.lat},${m.lng}&travelmode=driving`;
                      const googleMapsPlaceUrl = `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(`${m.name} ${m.lat.toFixed(5)},${m.lng.toFixed(5)}`)}`;
                      const googleWebUrl = `https://www.google.com/search?q=${encodeURIComponent(`${m.name} ${m.city || ''}`)}`;

                      const detailRows = [
                        m.address && ['Address', m.address],
                        ['Distance & Direction', `${distText} (${Math.round(m.bearing)}° ${m.cardinal})`],
                        ['Coordinates', `${m.lat.toFixed(5)}°, ${m.lng.toFixed(5)}°`],
                        m.openingHours && ['Hours', m.openingHours],
                        m.phone && ['Phone', m.phone],
                        m.capacity && ['Capacity', `${m.capacity} worshippers`],
                        m.wheelchair && ['Wheelchair Access', m.wheelchair],
                        m.womenArea && ['Women\'s Prayer Area', m.womenArea],
                        m.denomination && ['Denomination', m.denomination],
                        m.operator && ['Managed By', m.operator],
                        m.description && ['Notes', m.description]
                      ].filter(Boolean);

                      return `
                        <article class="mosque-item-wrap ${isExpanded ? 'is-expanded' : ''}">
                          <div class="mosque-item">
                            <div class="mosque-rank">${idx + 1}</div>
                            <div class="mosque-info" data-toggle-mosque="${escapeHtml(m.id)}" role="button" tabindex="0">
                              <strong>${escapeHtml(m.name)}</strong>
                              ${m.arabicName ? `<span class="arabic-inline">${escapeHtml(m.arabicName)}</span>` : ''}
                              <small class="muted-text">
                                ${distText} • ${Math.round(m.bearing)}° ${m.cardinal}
                                ${m.address ? ` • ${escapeHtml(m.address)}` : ''}
                              </small>
                            </div>
                            <div class="inline-actions">
                              <button class="btn btn-soft btn-sm" data-toggle-mosque="${escapeHtml(m.id)}">
                                ${isExpanded ? 'Hide' : 'Details'}
                              </button>
                              <a class="btn btn-primary btn-sm" href="${dirUrl}" target="_blank" rel="noopener noreferrer">Directions ↗</a>
                            </div>
                          </div>

                          ${
                            isExpanded
                              ? `<div class="mosque-details-panel">
                                  <div class="mosque-details-grid">
                                    ${detailRows
                                      .map(
                                        ([label, val]) => `
                                        <div class="mosque-detail-row">
                                          <span class="muted-label">${escapeHtml(label)}</span>
                                          <strong>${escapeHtml(val)}</strong>
                                        </div>`
                                      )
                                      .join('')}
                                  </div>
                                  <div class="mosque-details-footer">
                                    ${
                                      m.website
                                        ? `<a class="btn btn-soft btn-sm" href="${escapeHtml(m.website)}" target="_blank" rel="noopener noreferrer">Official Website ↗</a>`
                                        : ''
                                    }
                                    <a class="btn btn-soft btn-sm" href="${googleMapsPlaceUrl}" target="_blank" rel="noopener noreferrer">View More in Google Maps ↗</a>
                                    <a class="btn btn-soft btn-sm" href="${googleWebUrl}" target="_blank" rel="noopener noreferrer">Search on Google ↗</a>
                                  </div>
                                </div>`
                              : ''
                          }
                        </article>
                      `;
                    })
                    .join('')}
                </div>`
          }
        </section>
      </div>
    </div>
  `;
}

export function bindMosquesEvents({ root, state, rerender, detectGpsLocation }) {
  root.querySelector('#btn-mosques-gps')?.addEventListener('click', () => {
    lastFetchKey = '';
    findHere(rerender, true);
    detectGpsLocation();
  });

  root.querySelector('#btn-mosques-refresh')?.addEventListener('click', () => {
    findHere(rerender, true);
    searchNearbyMosques(placeFor(state), rerender, true);
  });

  root.querySelector('#btn-mosques-retry')?.addEventListener('click', () => {
    searchNearbyMosques(placeFor(state), rerender, true);
  });

  root.querySelectorAll('[data-radius]').forEach((btn) => {
    btn.addEventListener('click', () => {
      radiusMeters = Number(btn.dataset.radius);
      rerender(); // already fetched: just filter
    });
  });

  root.querySelectorAll('[data-toggle-mosque]').forEach((el) => {
    const toggle = () => {
      const id = el.dataset.toggleMosque;
      selectedMosqueId = selectedMosqueId === id ? null : id;
      rerender();
    };
    el.addEventListener('click', toggle);
    el.addEventListener('keydown', (e) => {
      if (e.key === 'Enter' || e.key === ' ') {
        e.preventDefault();
        toggle();
      }
    });
  });

  findHere(rerender);
  searchNearbyMosques(placeFor(state), rerender);
}

function renderRadarSvg(mosques, maxMeters) {
  const maxKm = maxMeters / 1000;
  const cx = 140;
  const cy = 140;
  const maxR = 112;

  const dots = mosques
    .slice(0, 90)
    .map((m, idx) => {
      const ratio = Math.min(1, distanceOf(m) / maxKm);
      const r = Math.max(12, ratio * maxR);
      const rad = ((m.bearing - 90) * Math.PI) / 180;
      const x = cx + r * Math.cos(rad);
      const y = cy + r * Math.sin(rad);
      return `
        <g>
          <circle cx="${x.toFixed(1)}" cy="${y.toFixed(1)}" r="6" fill="#d8ac54" stroke="#0b1613" stroke-width="1.5">
            <title>${escapeHtml(m.name)} (${kmText(distanceOf(m))})</title>
          </circle>
          ${idx < 5 ? `<text x="${(x + 8).toFixed(1)}" y="${(y + 4).toFixed(1)}" class="radar-label">${idx + 1}</text>` : ''}
        </g>`;
    })
    .join('');

  return `
    <svg viewBox="0 0 280 280" class="radar-svg" aria-label="Nearby mosques radar">
      <circle cx="${cx}" cy="${cy}" r="${maxR}" fill="rgba(15,92,77,0.08)" stroke="currentColor" stroke-opacity="0.2" />
      <circle cx="${cx}" cy="${cy}" r="${(maxR * 0.66).toFixed(1)}" fill="none" stroke="currentColor" stroke-opacity="0.14" stroke-dasharray="4 4" />
      <circle cx="${cx}" cy="${cy}" r="${(maxR * 0.33).toFixed(1)}" fill="none" stroke="currentColor" stroke-opacity="0.14" stroke-dasharray="4 4" />
      <line x1="${cx}" y1="${cy - maxR}" x2="${cx}" y2="${cy + maxR}" stroke="currentColor" stroke-opacity="0.12" />
      <line x1="${cx - maxR}" y1="${cy}" x2="${cx + maxR}" y2="${cy}" stroke="currentColor" stroke-opacity="0.12" />
      <text x="${cx}" y="20" text-anchor="middle" class="radar-dir">N</text>
      <text x="${cx + maxR + 12}" y="${cy + 4}" text-anchor="middle" class="radar-dir">E</text>
      <text x="${cx}" y="270" text-anchor="middle" class="radar-dir">S</text>
      <text x="${cx - maxR - 12}" y="${cy + 4}" text-anchor="middle" class="radar-dir">W</text>
      ${dots}
      <circle cx="${cx}" cy="${cy}" r="6" fill="#0f5c4d" stroke="#ffffff" stroke-width="2" />
    </svg>
  `;
}

function toCardinal(deg) {
  const dirs = ['N', 'NE', 'E', 'SE', 'S', 'SW', 'W', 'NW'];
  return dirs[Math.round(deg / 45) % 8];
}
