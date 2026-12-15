import { KAABA_COORDS, getQiblaInfo } from '../prayer-calc.js';
import { escapeHtml } from './home.js';

let activeDeviceHeading = null;
let manualHeadingOffset = 0;
let sensorActive = false;
let orientationListener = null;

export function cleanupQiblaSensors() {
  if (orientationListener && typeof window !== 'undefined') {
    window.removeEventListener('deviceorientationabsolute', orientationListener, true);
    window.removeEventListener('deviceorientation', orientationListener, true);
    orientationListener = null;
  }
  sensorActive = false;
}

export function renderQiblaView({ state }) {
  const qibla = getQiblaInfo(state.location.lat, state.location.lng);
  const heading = activeDeviceHeading !== null ? activeDeviceHeading : manualHeadingOffset;
  const relativeAngle = ((qibla.bearing - heading) % 360 + 360) % 360;
  const diffFromZero = relativeAngle > 180 ? 360 - relativeAngle : relativeAngle;
  const isAligned = diffFromZero <= 5;

  return `
    <div class="view-stack">
      <div class="section-header-bar">
        <div>
          <span class="eyebrow">Great-Circle Direction to Kaaba</span>
          <h2>Qibla Compass</h2>
        </div>
        <div class="inline-actions">
          <button class="btn btn-soft" id="btn-qibla-gps">📍 Refresh GPS</button>
          <button class="btn btn-primary" id="btn-qibla-sensor">
            ${sensorActive ? '📡 Live Sensor On' : '🧭 Enable Live Compass'}
          </button>
        </div>
      </div>

      <div class="two-col-layout">
        <section class="card compass-card">
          <div class="compass-status ${isAligned ? 'is-aligned' : ''}" id="qibla-align-status">
            ${isAligned ? '✓ Facing Qibla Direction' : `Turn ${relativeAngle <= 180 ? 'Right' : 'Left'} ${Math.round(diffFromZero)}° toward Qibla`}
          </div>

          <div class="compass-stage">
            <svg viewBox="0 0 320 320" class="compass-svg" aria-label="Qibla Compass">
              <defs>
                <radialGradient id="compassBg" cx="50%" cy="50%" r="50%">
                  <stop offset="0%" stop-color="rgba(216,172,84,0.12)" />
                  <stop offset="100%" stop-color="rgba(15,92,77,0.08)" />
                </radialGradient>
              </defs>
              <circle cx="160" cy="160" r="144" fill="url(#compassBg)" stroke="currentColor" stroke-opacity="0.18" stroke-width="2" />
              <circle cx="160" cy="160" r="118" fill="none" stroke="currentColor" stroke-opacity="0.12" stroke-dasharray="4 6" />

              <!-- Rotating compass dial -->
              <g id="compass-dial" transform="rotate(${-heading} 160 160)">
                ${buildCompassTicks()}
                <text x="160" y="38" text-anchor="middle" class="compass-cardinal is-north">N</text>
                <text x="284" y="165" text-anchor="middle" class="compass-cardinal">E</text>
                <text x="160" y="294" text-anchor="middle" class="compass-cardinal">S</text>
                <text x="36" y="165" text-anchor="middle" class="compass-cardinal">W</text>

                <!-- Qibla Bearing Pointer -->
                <g transform="rotate(${qibla.bearing} 160 160)">
                  <line x1="160" y1="160" x2="160" y2="48" stroke="#d8ac54" stroke-width="4" stroke-linecap="round" />
                  <polygon points="160,34 150,58 170,58" fill="#d8ac54" />
                  <!-- Kaaba Icon at Tip -->
                  <rect x="149" y="58" width="22" height="22" rx="4" fill="#172521" stroke="#d8ac54" stroke-width="2" />
                  <line x1="151" y1="65" x2="169" y2="65" stroke="#d8ac54" stroke-width="2" />
                </g>
              </g>

              <!-- Fixed Top Heading Marker -->
              <polygon points="160,8 154,20 166,20" fill="#0f5c4d" />
              <circle cx="160" cy="160" r="8" fill="#0f5c4d" stroke="#ffffff" stroke-width="2" />
            </svg>
          </div>

          <div class="compass-slider-box">
            <label class="field">
              <span>Simulate / Align Device Heading (True North = 0°): <strong id="heading-readout">${Math.round(heading)}°</strong></span>
              <input type="range" id="manual-heading-slider" min="0" max="359" value="${Math.round(heading)}" />
            </label>
            <p class="muted-text">
              On mobile devices, tap <strong>Enable Live Compass</strong>. On desktop, drag the slider to match North (0°) and follow the gold Kaaba arrow.
            </p>
          </div>
        </section>

        <section class="card">
          <h3>Qibla Details for ${escapeHtml(state.location.name)}</h3>
          <div class="stat-cards">
            <div class="stat-box">
              <span class="muted-label">Qibla Bearing</span>
              <strong class="stat-big">${qibla.bearing}° ${qibla.cardinal}</strong>
              <small>Clockwise from True North</small>
            </div>
            <div class="stat-box">
              <span class="muted-label">Distance to Kaaba</span>
              <strong class="stat-big">${qibla.distanceKm.toLocaleString()} km</strong>
              <small>${qibla.distanceMiles.toLocaleString()} miles</small>
            </div>
            <div class="stat-box">
              <span class="muted-label">Your Coordinates</span>
              <strong class="stat-med">${state.location.lat.toFixed(4)}°, ${state.location.lng.toFixed(4)}°</strong>
              <small>${escapeHtml(state.location.timeZone)}</small>
            </div>
            <div class="stat-box">
              <span class="muted-label">Kaaba Coordinates</span>
              <strong class="stat-med">${KAABA_COORDS.lat}° N, ${KAABA_COORDS.lng}° E</strong>
              <small>Masjid al-Haram, Makkah</small>
            </div>
          </div>

          <div class="divider"></div>
          <h4>How to Use Accurately</h4>
          <ul class="clean-list">
            <li>Keep your phone flat and away from strong magnets or metal cases when using live compass sensors.</li>
            <li>On desktop browsers without a magnetometer, orient yourself toward True North (0°) and turn clockwise to <strong>${qibla.bearing}° (${qibla.cardinal})</strong>.</li>
            <li>Changing your place in <strong>Prayer Times</strong> automatically updates the Qibla bearing and distance.</li>
          </ul>
        </section>
      </div>
    </div>
  `;
}

export function bindQiblaEvents({ root, state, detectGpsLocation, showToast }) {
  const qibla = getQiblaInfo(state.location.lat, state.location.lng);
  const dial = root.querySelector('#compass-dial');
  const statusEl = root.querySelector('#qibla-align-status');
  const readoutEl = root.querySelector('#heading-readout');
  const slider = root.querySelector('#manual-heading-slider');

  const updateCompassUI = (heading) => {
    const h = ((heading % 360) + 360) % 360;
    if (dial) dial.setAttribute('transform', `rotate(${-h} 160 160)`);
    if (readoutEl) readoutEl.textContent = `${Math.round(h)}°`;
    if (slider) slider.value = Math.round(h);

    const relative = ((qibla.bearing - h) % 360 + 360) % 360;
    const diff = relative > 180 ? 360 - relative : relative;
    const aligned = diff <= 5;
    if (statusEl) {
      statusEl.classList.toggle('is-aligned', aligned);
      statusEl.textContent = aligned
        ? '✓ Facing Qibla Direction'
        : `Turn ${relative <= 180 ? 'Right' : 'Left'} ${Math.round(diff)}° toward Qibla`;
    }
  };

  slider?.addEventListener('input', (e) => {
    activeDeviceHeading = null;
    manualHeadingOffset = Number(e.target.value);
    updateCompassUI(manualHeadingOffset);
  });

  root.querySelector('#btn-qibla-gps')?.addEventListener('click', () => detectGpsLocation());

  const sensorBtn = root.querySelector('#btn-qibla-sensor');
  sensorBtn?.addEventListener('click', async () => {
    if (sensorActive) {
      cleanupQiblaSensors();
      sensorBtn.textContent = '🧭 Enable Live Compass';
      showToast('Live compass sensor paused');
      return;
    }

    if (typeof DeviceOrientationEvent !== 'undefined' && typeof DeviceOrientationEvent.requestPermission === 'function') {
      try {
        const perm = await DeviceOrientationEvent.requestPermission();
        if (perm !== 'granted') {
          showToast('Compass sensor permission denied');
          return;
        }
      } catch {
        showToast('Could not request compass permission');
        return;
      }
    }

    if (typeof window === 'undefined' || !('DeviceOrientationEvent' in window)) {
      showToast('Device compass sensor is unavailable in this browser — use manual slider');
      return;
    }

    orientationListener = (event) => {
      let heading = null;
      if (typeof event.webkitCompassHeading === 'number') {
        heading = event.webkitCompassHeading;
      } else if (event.alpha !== null) {
        heading = 360 - event.alpha;
      }
      if (heading !== null && !Number.isNaN(heading)) {
        activeDeviceHeading = heading;
        updateCompassUI(heading);
      }
    };

    window.addEventListener('deviceorientationabsolute', orientationListener, true);
    window.addEventListener('deviceorientation', orientationListener, true);
    sensorActive = true;
    sensorBtn.textContent = '📡 Live Sensor On';
    showToast('Compass sensor listening (tilt phone flat)');
  });
}

function buildCompassTicks() {
  let out = '';
  for (let deg = 0; deg < 360; deg += 15) {
    const isMajor = deg % 90 === 0;
    const r1 = isMajor ? 130 : 135;
    const r2 = 143;
    const rad = ((deg - 90) * Math.PI) / 180;
    const x1 = 160 + r1 * Math.cos(rad);
    const y1 = 160 + r1 * Math.sin(rad);
    const x2 = 160 + r2 * Math.cos(rad);
    const y2 = 160 + r2 * Math.sin(rad);
    out += `<line x1="${x1.toFixed(1)}" y1="${y1.toFixed(1)}" x2="${x2.toFixed(1)}" y2="${y2.toFixed(1)}" stroke="currentColor" stroke-opacity="${isMajor ? 0.5 : 0.22}" stroke-width="${isMajor ? 2 : 1}" />`;
  }
  return out;
}
