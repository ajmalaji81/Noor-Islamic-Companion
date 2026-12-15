import { KAABA_COORDS, getQiblaInfo } from '../prayer-calc.js';
import { escapeHtml } from './home.js';

let activeDeviceHeading = null;
let smoothedHeading = null;
let continuousDialRotation = null;
let manualHeadingOffset = 0;
let sensorActive = false;
let hasAbsoluteSensor = false;
let absListener = null;
let relListener = null;
let compassRafId = null;
let sensorStartTime = 0;
let wasAligned = false;

export function cleanupQiblaSensors() {
  if (typeof window !== 'undefined') {
    if (absListener) window.removeEventListener('deviceorientationabsolute', absListener, true);
    if (relListener) window.removeEventListener('deviceorientation', relListener, true);
  }
  absListener = null;
  relListener = null;
  sensorActive = false;
  hasAbsoluteSensor = false;
  if (compassRafId != null) {
    cancelAnimationFrame(compassRafId);
    compassRafId = null;
  }
}

function normalizeDeg(deg) {
  return ((deg % 360) + 360) % 360;
}

function shortestAngleDiff(fromDeg, toDeg) {
  return ((toDeg - fromDeg + 540) % 360) - 180;
}

export function renderQiblaView({ state }) {
  const qibla = getQiblaInfo(state.location.lat, state.location.lng);
  const heading = activeDeviceHeading !== null ? activeDeviceHeading : manualHeadingOffset;
  const relativeAngle = normalizeDeg(qibla.bearing - heading);
  const diffFromZero = relativeAngle > 180 ? 360 - relativeAngle : relativeAngle;
  const isAligned = diffFromZero <= 5;
  const dialRot = continuousDialRotation !== null ? continuousDialRotation : -heading;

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
              <g id="compass-dial" transform="rotate(${dialRot.toFixed(2)} 160 160)">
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

  let lastUiRounded = -1;
  let lastStatusText = '';

  const applyDialAndText = (headingDeg, instant = false) => {
    const h = normalizeDeg(headingDeg);
    if (continuousDialRotation === null || instant) {
      continuousDialRotation = -h;
    } else {
      const currentVisualHeading = normalizeDeg(-continuousDialRotation);
      const stepDelta = shortestAngleDiff(currentVisualHeading, h);
      continuousDialRotation -= stepDelta;
    }

    if (dial) {
      dial.setAttribute('transform', `rotate(${continuousDialRotation.toFixed(2)} 160 160)`);
    }

    const rounded = Math.round(h) % 360;
    if (rounded !== lastUiRounded) {
      lastUiRounded = rounded;
      if (readoutEl) readoutEl.textContent = `${rounded}°`;
      if (slider) slider.value = rounded;
    }

    const relative = normalizeDeg(qibla.bearing - h);
    const diff = relative > 180 ? 360 - relative : relative;

    // Hysteresis prevents rapid flicker when hovering near +-5 degrees
    if (!wasAligned && diff <= 5) wasAligned = true;
    else if (wasAligned && diff > 7) wasAligned = false;

    const statusText = wasAligned
      ? '✓ Facing Qibla Direction'
      : `Turn ${relative <= 180 ? 'Right' : 'Left'} ${Math.round(diff)}° toward Qibla`;

    if (statusEl && statusText !== lastStatusText) {
      lastStatusText = statusText;
      statusEl.classList.toggle('is-aligned', wasAligned);
      statusEl.textContent = statusText;
    }
  };

  const startCompassSmoothingLoop = () => {
    if (compassRafId != null) cancelAnimationFrame(compassRafId);
    const step = () => {
      if (!sensorActive) {
        compassRafId = null;
        return;
      }
      if (activeDeviceHeading !== null) {
        if (smoothedHeading === null) {
          smoothedHeading = activeDeviceHeading;
        } else {
          const delta = shortestAngleDiff(smoothedHeading, activeDeviceHeading);
          // Deadband (< 0.25 deg) + smooth low-pass filter eliminates magnetometer jitter
          if (Math.abs(delta) > 0.25) {
            smoothedHeading = normalizeDeg(smoothedHeading + delta * 0.14);
          }
        }
        applyDialAndText(smoothedHeading, false);
      }
      compassRafId = requestAnimationFrame(step);
    };
    compassRafId = requestAnimationFrame(step);
  };

  slider?.addEventListener('input', (e) => {
    activeDeviceHeading = null;
    smoothedHeading = null;
    manualHeadingOffset = Number(e.target.value);
    applyDialAndText(manualHeadingOffset, true);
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

    const extractHeading = (event) => {
      let heading = null;
      if (typeof event.webkitCompassHeading === 'number' && !Number.isNaN(event.webkitCompassHeading)) {
        heading = event.webkitCompassHeading;
      } else if (event.alpha !== null && !Number.isNaN(event.alpha)) {
        const screenAngle =
          (typeof screen !== 'undefined' && screen.orientation && typeof screen.orientation.angle === 'number')
            ? screen.orientation.angle
            : (typeof window.orientation === 'number' ? window.orientation : 0);
        heading = 360 - event.alpha + screenAngle;
      }
      return heading !== null ? normalizeDeg(heading) : null;
    };

    hasAbsoluteSensor = false;
    sensorStartTime = Date.now();
    smoothedHeading = null;

    // Authoritative absolute orientation listener (North-referenced)
    absListener = (event) => {
      const h = extractHeading(event);
      if (h !== null) {
        hasAbsoluteSensor = true;
        activeDeviceHeading = h;
      }
    };

    // Fallback listener: only used if browser does NOT emit absolute events after 400ms
    relListener = (event) => {
      if (hasAbsoluteSensor) return;
      if (typeof event.webkitCompassHeading === 'number' || event.absolute === true) {
        const h = extractHeading(event);
        if (h !== null) {
          hasAbsoluteSensor = true;
          activeDeviceHeading = h;
        }
        return;
      }
      if (Date.now() - sensorStartTime > 400) {
        const h = extractHeading(event);
        if (h !== null) activeDeviceHeading = h;
      }
    };

    window.addEventListener('deviceorientationabsolute', absListener, true);
    window.addEventListener('deviceorientation', relListener, true);
    sensorActive = true;
    sensorBtn.textContent = '📡 Live Sensor On';
    startCompassSmoothingLoop();
    showToast('Compass sensor listening (hold phone flat)');
  });

  if (sensorActive) {
    startCompassSmoothingLoop();
  }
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
