import { KAABA_COORDS, getQiblaInfo } from '../prayer-calc.js';
import { escapeHtml } from './home.js';
import { buzz } from './tasbih.js';
import { createQiblaScene, orientationQuaternion, lookHeading } from '../qibla-ar.js';

let activeDeviceHeading = null;
let smoothedHeading = null;
let continuousDialRotation = null;
let needsPermission = false; // iOS only allows the compass after a tap
let noSensor = false;
let sensorTimer = null;
let sensorActive = false;
let absListener = null;
let relListener = null;
let compassRafId = null;
let wasAligned = false;
let declination = 0; // the phone's compass points to magnetic north; the Qibla is measured from true north
// 3D camera view
let orientation = null; // latest north-referenced alpha, beta, gamma
let cameraStream = null;
let cameraRequest = 0; // raised to drop a camera that opens after the view was left
let cameraPending = false;
let resumeCamera = null;
let arScene = null;

function stopCamera() {
  cameraStream?.getTracks().forEach((track) => track.stop());
  cameraStream = null;
}

function disposeScene() {
  arScene?.dispose();
  arScene = null;
}

// the camera is not left on while the app is in the background
if (typeof document !== 'undefined') {
  document.addEventListener('visibilitychange', () => {
    if (document.hidden) stopCamera();
    else resumeCamera?.();
  });
}

export function cleanupQiblaSensors() {
  if (typeof window !== 'undefined') {
    if (absListener) window.removeEventListener('deviceorientationabsolute', absListener, true);
    if (relListener) window.removeEventListener('deviceorientation', relListener, true);
  }
  absListener = null;
  relListener = null;
  sensorActive = false;
  activeDeviceHeading = null;
  orientation = null;
  cameraRequest += 1;
  cameraPending = false;
  resumeCamera = null;
  stopCamera();
  disposeScene();
  smoothedHeading = null;
  continuousDialRotation = null;
  wasAligned = false;
  noSensor = false;
  clearTimeout(sensorTimer);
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

function modeSwitch(camera) {
  return `
          <div class="segmented" role="group" aria-label="Qibla view">
            <button type="button" data-qibla-mode="basic" class="${camera ? '' : 'is-active'}" aria-pressed="${!camera}">Basic Compass</button>
            <button type="button" data-qibla-mode="camera" class="${camera ? 'is-active' : ''}" aria-pressed="${camera}">3D Camera</button>
          </div>`;
}

export function renderQiblaView({ state }) {
  const camera = state.qiblaMode === 'camera';
  const qibla = getQiblaInfo(state.location.lat, state.location.lng);
  const live = activeDeviceHeading !== null;
  const heading = live ? activeDeviceHeading : 0;
  const relativeAngle = normalizeDeg(qibla.bearing - heading);
  const diffFromZero = relativeAngle > 180 ? 360 - relativeAngle : relativeAngle;
  // the camera view works out its own heading, on the next frame
  const isAligned = !camera && live && diffFromZero <= 5;
  const dialRot = continuousDialRotation !== null ? continuousDialRotation : -heading;
  const statusText = !live || camera
    ? waitingText(qibla)
    : isAligned
      ? '✓ Facing Qibla Direction'
      : `Turn ${relativeAngle <= 180 ? 'Right' : 'Left'} ${Math.round(diffFromZero)}° toward Qibla`;

  return `
    <div class="view-stack">
      <div class="section-header-bar">
        <div>
          <span class="eyebrow">Great-Circle Direction to Kaaba</span>
          <h2>Qibla Compass</h2>
        </div>
        <div class="inline-actions">
          <button class="btn btn-soft" id="btn-qibla-gps">📍 Refresh GPS</button>
          ${needsPermission ? '<button class="btn btn-primary" id="btn-qibla-sensor">🧭 Allow Compass</button>' : ''}
        </div>
      </div>

      ${camera ? `
      <div class="qibla-ar">
        <video id="qibla-video" autoplay muted playsinline></video>
        <canvas id="qibla-ar-canvas"></canvas>
        <div class="qibla-ar-top">
          <button type="button" class="qibla-ar-close" data-qibla-mode="basic" aria-label="Close 3D Camera">✕</button>
          <div class="compass-status" id="qibla-align-status">${statusText}</div>
        </div>
        <div class="qibla-ar-turn" id="qibla-turn" aria-hidden="true"></div>
        <div class="qibla-ar-info">
          ${modeSwitch(camera)}
          <strong>🕋 <span>Kaaba</span> • <span>${qibla.distanceKm.toLocaleString()} km</span></strong>
          <span>Point your phone ahead and follow the blue line.</span>
        </div>
      </div>
      ` : ''}

      <div class="two-col-layout">
        <section class="card compass-card">
          ${camera ? '' : `<div class="compass-status ${isAligned ? 'is-aligned' : ''}" id="qibla-align-status">${statusText}</div>`}

          ${camera ? '' : modeSwitch(camera)}

          ${camera ? '' : `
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
                  <!-- Kaaba Icon at Tip, drawn as a cube -->
                  <polygon points="160,54 174,61 160,68 146,61" fill="#4a5a55" />
                  <polygon points="146,61 160,68 160,86 146,79" fill="#24332e" />
                  <polygon points="160,68 174,61 174,79 160,86" fill="#0d1513" />
                  <polygon points="146,65 160,72 160,75.5 146,68.5" fill="#f0bf55" />
                  <polygon points="160,72 174,65 174,68.5 160,75.5" fill="#b9882c" />
                  <path d="M160 54 174 61 174 79 160 86 146 79 146 61Z M146 61 160 68 174 61 M160 68V86" fill="none" stroke="#d8ac54" stroke-width="1" stroke-linejoin="round" />
                </g>
              </g>

              <!-- Fixed Top Heading Marker -->
              <polygon points="160,8 154,20 166,20" fill="#0f5c4d" />
              <circle cx="160" cy="160" r="8" fill="#0f5c4d" stroke="#ffffff" stroke-width="2" />
            </svg>
          </div>
          `}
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
            <li>${camera ? 'Keep away from strong magnets or metal cases, as they turn the line the wrong way.' : 'Keep your phone flat and away from strong magnets or metal cases when using live compass sensors.'}</li>
            <li>Without a compass sensor, find North and turn clockwise to <strong>${qibla.bearing}° (${qibla.cardinal})</strong>.</li>
            <li>Changing your place in <strong>Prayer Times</strong> automatically updates the Qibla bearing and distance.</li>
          </ul>
        </section>
      </div>
    </div>
  `;
}

export function bindQiblaEvents({ root, state, detectGpsLocation, showToast, rerender, updateState }) {
  const qibla = getQiblaInfo(state.location.lat, state.location.lng);
  const dial = root.querySelector('#compass-dial');
  const statusEl = root.querySelector('#qibla-align-status');

  let lastStatusText = '';
  const camera = state.qiblaMode === 'camera';
  const video = root.querySelector('#qibla-video');
  const canvas = root.querySelector('#qibla-ar-canvas');
  const turnEl = root.querySelector('#qibla-turn');
  let target = null;
  let view = null; // smoothed camera direction
  let THREE = null;
  disposeScene(); // its canvas belonged to the last render

  // only the Android app can work this out; a browser keeps the magnetic reading
  globalThis.Capacitor?.Plugins?.NoorMedia?.declination?.({ lat: state.location.lat, lng: state.location.lng })
    .then(({ degrees }) => { declination = degrees; })
    .catch(() => {});

  const setStatus = (text, aligned) => {
    if (!statusEl || text === lastStatusText) return;
    lastStatusText = text;
    statusEl.classList.toggle('is-aligned', aligned);
    statusEl.textContent = text;
  };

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

    const relative = normalizeDeg(qibla.bearing - h);
    const diff = relative > 180 ? 360 - relative : relative;

    // Hysteresis prevents rapid flicker when hovering near +-5 degrees
    if (!wasAligned && diff <= 5) {
      wasAligned = true;
      buzz(true);
    } else if (wasAligned && diff > 7) wasAligned = false;

    const statusText = wasAligned
      ? '✓ Facing Qibla Direction'
      : `Turn ${relative <= 180 ? 'Right' : 'Left'} ${Math.round(diff)}° toward Qibla`;

    setStatus(statusText, wasAligned);
    // a big pointer for when the line is out of the picture
    if (turnEl) turnEl.dataset.side = diff > 30 ? (relative <= 180 ? 'right' : 'left') : '';
  };

  const drawCamera = (time) => {
    if (!THREE || !orientation) return;
    const angle = screen.orientation?.angle ?? window.orientation ?? 0;
    target = orientationQuaternion(THREE, orientation, angle);
    view = view ? view.slerp(target, 0.18) : target;
    const h = lookHeading(THREE, view);
    if (h === null) {
      wasAligned = false;
      setStatus('Hold your phone upright', false);
    } else {
      applyDialAndText(h);
    }
    arScene?.render(view, wasAligned, time);
  };

  const startCompassSmoothingLoop = () => {
    if (compassRafId != null) cancelAnimationFrame(compassRafId);
    const step = (time) => {
      if (!sensorActive) {
        compassRafId = null;
        return;
      }
      if (camera) {
        drawCamera(time);
      } else if (activeDeviceHeading !== null) {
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

  root.querySelector('#btn-qibla-gps')?.addEventListener('click', () => detectGpsLocation());

  // Only North-referenced readings are used; a relative angle would point the wrong way
  const onOrientation = (event) => {
    let heading = null;
    if (typeof event.webkitCompassHeading === 'number') {
      heading = event.webkitCompassHeading;
    } else if ((event.absolute || event.type === 'deviceorientationabsolute') && typeof event.alpha === 'number') {
      const screenAngle = screen.orientation?.angle ?? window.orientation ?? 0;
      heading = 360 - event.alpha + screenAngle;
    }
    if (heading !== null && !Number.isNaN(heading)) {
      activeDeviceHeading = normalizeDeg(heading + declination);
      noSensor = false;
      if (typeof event.beta === 'number' && typeof event.gamma === 'number') {
        // iOS alpha does not start from North, so its compass reading stands in
        const alpha = typeof event.webkitCompassHeading === 'number' ? 360 - event.webkitCompassHeading : event.alpha;
        // alpha counts anticlockwise, so the correction is taken away
        orientation = { alpha: alpha - declination, beta: event.beta, gamma: event.gamma };
      }
    }
  };

  const startSensor = () => {
    absListener = onOrientation;
    relListener = onOrientation;
    window.addEventListener('deviceorientationabsolute', absListener, true);
    window.addEventListener('deviceorientation', relListener, true);
    sensorActive = true;
    startCompassSmoothingLoop();
    sensorTimer = setTimeout(() => {
      if (activeDeviceHeading === null && statusEl?.isConnected) {
        noSensor = true;
        statusEl.textContent = waitingText(qibla);
      }
    }, 2500);
  };

  const askPermission = async () => {
    try {
      return (await DeviceOrientationEvent.requestPermission()) === 'granted';
    } catch {
      return false; // no user tap yet
    }
  };

  root.querySelector('#btn-qibla-sensor')?.addEventListener('click', async (e) => {
    if (!(await askPermission())) {
      showToast('Compass permission denied');
      return;
    }
    needsPermission = false;
    e.target.remove();
    if (!sensorActive) startSensor();
  });

  if (sensorActive) {
    startCompassSmoothingLoop();
  } else if (typeof DeviceOrientationEvent?.requestPermission === 'function') {
    askPermission().then((granted) => {
      if (!statusEl?.isConnected || sensorActive) return;
      if (granted) startSensor();
      else if (!needsPermission) {
        needsPermission = true;
        rerender();
      }
    });
  } else {
    startSensor();
  }

  root.querySelectorAll('[data-qibla-mode]').forEach((button) => button.addEventListener('click', () => {
    const mode = button.dataset.qiblaMode;
    if (mode === (state.qiblaMode || 'basic')) return;
    cleanupQiblaSensors();
    updateState((s) => { s.qiblaMode = mode; });
  }));

  if (!camera) return;

  const leaveCamera = () => {
    showToast('Camera could not be opened');
    cleanupQiblaSensors();
    updateState((s) => { s.qiblaMode = 'basic'; });
  };

  const openCamera = async () => {
    if (!video.isConnected || cameraPending) return;
    if (!cameraStream) {
      const request = cameraRequest;
      cameraPending = true;
      let stream;
      try {
        stream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: { ideal: 'environment' }, width: { ideal: 1920 }, height: { ideal: 1080 } }, audio: false });
      } catch {
        if (request === cameraRequest) leaveCamera();
        return;
      }
      if (request !== cameraRequest || document.hidden) {
        stream.getTracks().forEach((track) => track.stop());
        if (request === cameraRequest) cameraPending = false;
        return;
      }
      cameraPending = false;
      cameraStream = stream;
    }
    // the page may have been drawn again while the camera was opening
    const screenVideo = document.getElementById('qibla-video');
    if (screenVideo) screenVideo.srcObject = cameraStream;
  };

  resumeCamera = openCamera;
  openCamera();

  import('../vendor/three.module.min.js').then((module) => {
    if (!canvas.isConnected) return;
    THREE = module;
    arScene = createQiblaScene(THREE, canvas, qibla.bearing);
  }).catch(() => {
    if (canvas.isConnected) showToast('3D view is not supported on this device');
  });
}

function waitingText(qibla) {
  if (needsPermission) return 'Tap Allow Compass to start';
  if (noSensor) return `No compass found. Qibla is ${qibla.bearing}° ${qibla.cardinal} from North`;
  return 'Starting compass…';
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
