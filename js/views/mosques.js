import { bearingDegrees, haversineKm } from '../prayer-calc.js';
import { escapeHtml } from './home.js';

let radiusMeters = 5000;
let mosquesList = [];
let selectedMosqueId = null;
let lastFetchKey = '';
let isSearching = false;
let fetchError = '';

const OVERPASS_ENDPOINTS = [
  'https://overpass-api.de/api/interpreter',
  'https://overpass.kumi.systems/api/interpreter'
];

export async function searchNearbyMosques(location, rerender, force = false) {
  const key = `${location.lat.toFixed(4)},${location.lng.toFixed(4)}:${radiusMeters}`;
  if (!force && lastFetchKey === key && (mosquesList.length || fetchError)) return;
  if (isSearching) return;

  isSearching = true;
  fetchError = '';
  lastFetchKey = key;
  rerender();

  const query = `[out:json][timeout:20];(node["amenity"="place_of_worship"]["religion"="muslim"](around:${radiusMeters},${location.lat},${location.lng});way["amenity"="place_of_worship"]["religion"="muslim"](around:${radiusMeters},${location.lat},${location.lng});node["building"="mosque"](around:${radiusMeters},${location.lat},${location.lng});way["building"="mosque"](around:${radiusMeters},${location.lat},${location.lng}););out center tags 60;`;

  let parsed = null;
  for (const endpoint of OVERPASS_ENDPOINTS) {
    try {
      const res = await fetch(endpoint, {
        method: 'POST',
        headers: { 'Content-Type': 'application/x-www-form-urlencoded; charset=UTF-8' },
        body: `data=${encodeURIComponent(query)}`
      });
      if (!res.ok) continue;
      const data = await res.json();
      if (Array.isArray(data.elements)) {
        parsed = data.elements;
        break;
      }
    } catch {
      // Try next mirror
    }
  }

  if (parsed) {
    const seen = new Set();
    mosquesList = parsed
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

    if (mosquesList.length && !mosquesList.some((m) => m.id === selectedMosqueId)) {
      selectedMosqueId = mosquesList[0].id;
    }

    if (!mosquesList.length) {
      fetchError = `No mosques tagged in OpenStreetMap within ${(radiusMeters / 1000).toFixed(0)} km. Try increasing the radius or viewing mosques on Google.`;
    }
  } else {
    mosquesList = [];
    selectedMosqueId = null;
    fetchError =
      'Could not reach OpenStreetMap Overpass servers (offline or rate-limited). You can still open live Mosque details & directions directly in Google.';
  }

  isSearching = false;
  rerender();
}

export function renderMosquesView({ state }) {
  const { lat, lng, name } = state.location;
  const gmapsNearbyUrl = `https://www.google.com/maps/search/mosque/@${lat},${lng},14z`;
  const googleNearbySearchUrl = `https://www.google.com/search?q=${encodeURIComponent(`mosques near ${name}`)}`;
  const osmNearbyUrl = `https://www.openstreetmap.org/?mlat=${lat}&mlon=${lng}#map=14/${lat}/${lng}`;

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

      <div class="card filter-toolbar">
        <div class="mosque-toolbar-row">
          <div>
            <strong>Searching near ${escapeHtml(name)}</strong>
            <span class="muted-text"> (${lat.toFixed(4)}°, ${lng.toFixed(4)}°)</span>
          </div>
          <div class="chip-row">
            ${[1000, 3000, 5000, 10000, 25000]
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
            <span class="source-pill">${mosquesList.length} found</span>
          </div>
          <div class="radar-wrap">
            ${renderRadarSvg(mosquesList, radiusMeters)}
          </div>
          <div class="inline-actions centered">
            <a class="btn btn-soft btn-sm" href="${gmapsNearbyUrl}" target="_blank" rel="noopener noreferrer">View on Google Maps ↗</a>
            <a class="btn btn-soft btn-sm" href="${googleNearbySearchUrl}" target="_blank" rel="noopener noreferrer">View in Google ↗</a>
            <a class="btn btn-soft btn-sm" href="${osmNearbyUrl}" target="_blank" rel="noopener noreferrer">OpenStreetMap ↗</a>
          </div>
        </section>

        <section class="card">
          <h3>Closest Masjids & Details</h3>
          ${
            isSearching
              ? `<div class="empty-state">Searching nearby mosques around ${escapeHtml(name)}...</div>`
              : fetchError && !mosquesList.length
              ? `<div class="empty-state">
                  <p>${escapeHtml(fetchError)}</p>
                  <div class="inline-actions centered">
                    <button class="btn btn-primary btn-sm" id="btn-mosques-retry">Retry Search</button>
                    <a class="btn btn-soft btn-sm" href="${gmapsNearbyUrl}" target="_blank" rel="noopener noreferrer">View on Google Maps ↗</a>
                    <a class="btn btn-soft btn-sm" href="${googleNearbySearchUrl}" target="_blank" rel="noopener noreferrer">View in Google ↗</a>
                  </div>
                </div>`
              : `<div class="mosque-list">
                  ${mosquesList
                    .map((m, idx) => {
                      const distText =
                        m.distKm < 1
                          ? `${Math.round(m.distKm * 1000)} m`
                          : `${m.distKm.toFixed(2)} km`;
                      const isExpanded = selectedMosqueId === m.id;
                      const dirUrl = `https://www.google.com/maps/dir/?api=1&destination=${m.lat},${m.lng}`;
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
  searchNearbyMosques(state.location, rerender, false);

  root.querySelector('#btn-mosques-gps')?.addEventListener('click', () => {
    lastFetchKey = '';
    detectGpsLocation();
  });

  root.querySelector('#btn-mosques-refresh')?.addEventListener('click', () => {
    searchNearbyMosques(state.location, rerender, true);
  });

  root.querySelector('#btn-mosques-retry')?.addEventListener('click', () => {
    searchNearbyMosques(state.location, rerender, true);
  });

  root.querySelectorAll('[data-radius]').forEach((btn) => {
    btn.addEventListener('click', () => {
      radiusMeters = Number(btn.dataset.radius);
      searchNearbyMosques(state.location, rerender, true);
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
}

function renderRadarSvg(mosques, maxMeters) {
  const maxKm = maxMeters / 1000;
  const cx = 140;
  const cy = 140;
  const maxR = 112;

  const dots = mosques
    .slice(0, 25)
    .map((m, idx) => {
      const ratio = Math.min(1, m.distKm / maxKm);
      const r = Math.max(12, ratio * maxR);
      const rad = ((m.bearing - 90) * Math.PI) / 180;
      const x = cx + r * Math.cos(rad);
      const y = cy + r * Math.sin(rad);
      return `
        <g>
          <circle cx="${x.toFixed(1)}" cy="${y.toFixed(1)}" r="6" fill="#d8ac54" stroke="#0b1613" stroke-width="1.5">
            <title>${escapeHtml(m.name)} (${m.distKm.toFixed(2)} km)</title>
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
