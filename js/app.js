import { initLanguage } from './i18n.js';
import {
  computePrayerTimes,
  formatCountdown,
  getPrayerProgress,
  getZonedParts,
  haversineKm
} from './prayer-calc.js';
import { alarmEngine } from './alarm.js';
import { WORLD_CITIES } from './data/cities.js';
import { characterSvg } from './characters.js';
import { stopRecite } from './recite.js';
import { renderHomeView, bindHomeEvents, formatClock, escapeHtml } from './views/home.js';
import { renderQiblaView, bindQiblaEvents, cleanupQiblaSensors } from './views/qibla.js';
import { renderQuranView, bindQuranEvents, showSurahList, openPlayingSurah, pauseQuranForAlarm } from './views/quran.js';
import { loadOnlineQuotes } from './online-quotes.js';
import { buildWidgetData, buildAlarms } from './widgets.js';
import { renderSettingsView, bindSettingsEvents, openSettingsSection, closeSettingsSections } from './views/settings.js';
import { renderRakatView, bindRakatEvents } from './views/rakat.js';
import { renderDuasView, bindDuasEvents, showDuaList } from './views/duas.js';
import { renderTasbihView, bindTasbihEvents, applyTasbihTap } from './views/tasbih.js';
import { renderQuotesView, bindQuotesEvents } from './views/quotes.js';
import { renderMosquesView, bindMosquesEvents } from './views/mosques.js';

const STORAGE_KEY = 'noor_islamic_app_v1';

const NAV_ITEMS = [
  { id: 'home', label: 'Home', icon: '🌙' },
  { id: 'qibla', label: 'Qibla', icon: '🧭' },
  { id: 'quran', label: 'Quran', icon: '📖' },
  { id: 'rakat', label: 'Rakat & Salah', icon: '🕌' },
  { id: 'duas', label: 'Duas', icon: '🤲' },
  { id: 'tasbih', label: 'Tasbih', icon: '📿' },
  { id: 'quotes', label: 'Quotes', icon: '✨' },
  { id: 'mosques', label: 'Mosques', icon: '📍' },
  { id: 'settings', label: 'Settings', icon: '⚙️' }
];

function createDefaultState() {
  const browserTz = Intl.DateTimeFormat().resolvedOptions().timeZone || 'Asia/Dubai';
  const matchedCity =
    WORLD_CITIES.find((c) => c.timeZone === browserTz) ||
    WORLD_CITIES.find((c) => c.name === 'Dubai') ||
    WORLD_CITIES[0];

  const defaultPlace = {
    name: matchedCity.name,
    country: matchedCity.country,
    lat: matchedCity.lat,
    lng: matchedCity.lng,
    timeZone: matchedCity.timeZone,
    source: 'city'
  };

  const savedDefaults = [
    defaultPlace,
    WORLD_CITIES.find((c) => c.name === 'Makkah'),
    WORLD_CITIES.find((c) => c.name === 'Madinah'),
    WORLD_CITIES.find((c) => c.name === 'London'),
    WORLD_CITIES.find((c) => c.name === 'New York')
  ]
    .filter(Boolean)
    .filter((city, idx, arr) => arr.findIndex((x) => x.name === city.name) === idx)
    .map((c) => ({
      name: c.name,
      country: c.country,
      lat: c.lat,
      lng: c.lng,
      timeZone: c.timeZone,
      method: c.method
    }));

  return {
    theme: 'light',
    companion: 'girl',
    activeView: 'home',
    location: defaultPlace,
    savedPlaces: savedDefaults,
    prayerSettings: {
      method: matchedCity.method || 'MWL',
      asrMethod: 'Standard',
      highLatRule: 'AngleBased',
      timeFormat: '12',
      offsets: { fajr: 0, sunrise: 0, dhuhr: 0, asr: 0, maghrib: 0, isha: 0 }
    },
    alarms: {
      masterEnabled: true,
      soundPreset: 'azaan-short',
      preReminderMinutes: 0,
      prayers: {
        fajr: true,
        sunrise: false,
        dhuhr: true,
        asr: true,
        maghrib: true,
        isha: true
      }
    },
    quran: {
      lastSurah: 1,
      lastAyah: 1,
      arabicSize: 30,
      showTransliteration: true,
      translationEdition: 'en.sahih',
      highlightStyle: 'text',
      highlightColor: '#0e7a65',
      bookmarks: []
    },
    tasbih: {
      activePresetId: 'fatimah',
      count: 0,
      target: 33,
      cycles: 0,
      todayCount: 0,
      todayDate: new Date().toISOString().slice(0, 10),
      totalCount: 0,
      sound: true,
      vibrate: true,
      customPresets: []
    },
    favorites: {
      duas: [],
      quotes: []
    }
  };
}

function loadState() {
  const base = createDefaultState();
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return base;
    const parsed = JSON.parse(raw);
    return {
      ...base,
      ...parsed,
      location: { ...base.location, ...(parsed.location || {}) },
      prayerSettings: {
        ...base.prayerSettings,
        ...(parsed.prayerSettings || {}),
        offsets: { ...base.prayerSettings.offsets, ...(parsed.prayerSettings?.offsets || {}) }
      },
      alarms: {
        ...base.alarms,
        ...(parsed.alarms || {}),
        prayers: { ...base.alarms.prayers, ...(parsed.alarms?.prayers || {}) }
      },
      quran: {
        ...base.quran,
        ...(parsed.quran || {}),
        ...(parsed.quran?.translationEdition === 'ta.tamil' ? { translationEdition: 'ta.omar' } : {})
      },
      tasbih: { ...base.tasbih, ...(parsed.tasbih || {}) },
      favorites: { ...base.favorites, ...(parsed.favorites || {}) }
    };
  } catch {
    return base;
  }
}

let state = loadState();
if (state.activeView === 'prayers') state.activeView = 'settings';
if (state.activeView === 'salah') state.activeView = 'rakat';
initLanguage(state.appLanguage);
let toastTimer = null;
let lastRenderedPrayerDay = '';
let lastRenderedNextPrayer = '';

function saveState() {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
  } catch {
    // Ignore storage quota issues
  }
  scheduleWidgetPush();
}

const nativeAlarms = () => (globalThis.Capacitor?.Plugins?.NoorMedia?.setAlarms ? globalThis.Capacitor.Plugins.NoorMedia : null);

// a native alarm started or stopped while the app is open
function watchAlarms() {
  nativeAlarms()?.addListener?.('alarm', ({ on, title, text }) => {
    if (!on) {
      hideAlarmModal();
      return;
    }
    pauseQuranForAlarm();
    stopRecite();
    const modal = document.getElementById('alarm-modal');
    if (!modal) return;
    modal.querySelector('#alarm-modal-title').textContent = title;
    modal.querySelector('#alarm-modal-sub').textContent = text;
    modal.querySelector('#alarm-companion').innerHTML = characterSvg(state.companion, 'wave');
    modal.classList.add('is-open');
  });
}

// Android home screen widgets (see widgets.js)
let widgetTimer = null;
function scheduleWidgetPush() {
  const native = globalThis.Capacitor?.Plugins?.NoorMedia;
  if (!native?.setWidgetData) return;
  clearTimeout(widgetTimer);
  widgetTimer = setTimeout(() => {
    native.setWidgetData({ json: JSON.stringify(buildWidgetData(state)) }).catch(() => {});
    native.setAlarms?.({ json: JSON.stringify(buildAlarms(state)) }).catch(() => {});
  }, 800);
}

// on start and every return to the app: count the widget's tasbih taps, open what a widget asked for
async function syncWidgets() {
  const native = globalThis.Capacitor?.Plugins?.NoorMedia;
  if (!native?.takeWidgetState) return;
  try {
    const { taps, open } = await native.takeWidgetState();
    if (taps > 0) updateState((s) => { for (let i = 0; i < taps; i++) applyTasbihTap(s.tasbih); });
    if (open) navigate(open);
  } catch {
    // an older app shell without widgets
  }
  scheduleWidgetPush();
}

function updateState(mutator) {
  mutator(state);
  saveState();
  applyTheme();
  renderApp();
}

function applyTheme() {
  document.documentElement.dataset.theme = state.theme === 'dark' ? 'dark' : 'light';
  // Arabic size for Quotes, Tasbih and Duas (Settings)
  for (const key of ['quotes', 'tasbih', 'duas']) {
    document.documentElement.style.setProperty(`--ar-${key}`, (state.textSize?.[key] || 100) / 100);
    const colour = state.textColor?.[key];
    if (colour) document.documentElement.style.setProperty(`--col-${key}`, colour);
    else document.documentElement.style.removeProperty(`--col-${key}`);
  }
}

function navigate(viewId) {
  // Prayer & Alarm lives inside Settings; old links and widgets still ask for 'prayers'
  const openPrayers = viewId === 'prayers';
  if (openPrayers) {
    openSettingsSection('prayers');
    viewId = 'settings';
  } else if (viewId === 'settings' && state.activeView !== 'settings') {
    closeSettingsSections();
  }
  if (!NAV_ITEMS.some((n) => n.id === viewId)) return;
  if (state.activeView === 'qibla' && viewId !== 'qibla') {
    cleanupQiblaSensors();
  }
  if (viewId === 'quran') showSurahList();
  if (viewId === 'duas') showDuaList();
  stopRecite();
  state.activeView = viewId;
  saveState();
  renderApp();
  playViewEnter();
  window.scrollTo(0, 0);
}

// Restart the page-enter animation; re-renders of the same view do not replay it
function playViewEnter() {
  const main = document.getElementById('app-main');
  if (!main) return;
  main.classList.remove('view-enter');
  void main.offsetWidth;
  main.classList.add('view-enter');
}

function showToast(message) {
  const toastEl = document.getElementById('app-toast');
  if (!toastEl) return;
  toastEl.textContent = message;
  toastEl.classList.add('is-visible');
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => {
    toastEl.classList.remove('is-visible');
  }, 3000);
}

function showAlarmModal(info) {
  stopRecite();
  const modal = document.getElementById('alarm-modal');
  if (!modal) return;
  modal.querySelector('#alarm-modal-title').textContent = info.isPreReminder
    ? `Upcoming: ${info.label}`
    : `${info.label} Prayer Time`;
  modal.querySelector('#alarm-modal-arabic').textContent = info.arabic || 'الصلاة';
  modal.querySelector('#alarm-modal-sub').textContent = `${info.placeName} • ${info.timeText}`;
  const companion = modal.querySelector('#alarm-companion');
  if (companion) companion.innerHTML = characterSvg(state.companion, 'wave');
  modal.classList.add('is-open');
}

function hideAlarmModal() {
  const modal = document.getElementById('alarm-modal');
  if (modal) modal.classList.remove('is-open');
}

// Android's Back button (see MainActivity): one step back inside the app.
// false means there is nowhere to go, so the app is only sent to the background.
window.noorBack = () => {
  if (document.getElementById('alarm-modal')?.classList.contains('is-open')) {
    document.getElementById('btn-alarm-dismiss')?.click();
    return true;
  }
  // an open surah or dua goes back to its list
  const up = document.querySelector('#btn-surah-back, #btn-dua-back');
  if (up) {
    up.click();
    return true;
  }
  if (state.activeView !== 'home') {
    navigate('home');
    return true;
  }
  return false;
};

window.noorSync = syncWidgets;

// Tapping the Quran notification (see MainActivity)
window.noorOpenPlaying = () => {
  if (state.activeView !== 'quran') navigate('quran');
  openPlayingSurah();
};

function detectGpsLocation() {
  if (!navigator.geolocation) {
    showToast('Geolocation is not supported by this browser');
    return;
  }
  showToast('Detecting your GPS location...');
  navigator.geolocation.getCurrentPosition(
    async (pos) => {
      const lat = pos.coords.latitude;
      const lng = pos.coords.longitude;
      const tz = Intl.DateTimeFormat().resolvedOptions().timeZone || state.location.timeZone;

      let nearest = WORLD_CITIES[0];
      let bestKm = Infinity;
      for (const c of WORLD_CITIES) {
        const d = haversineKm(lat, lng, c.lat, c.lng);
        if (d < bestKm) {
          bestKm = d;
          nearest = c;
        }
      }

      let name = bestKm < 35 ? nearest.name : `GPS (${lat.toFixed(2)}°, ${lng.toFixed(2)}°)`;
      let country = bestKm < 35 ? nearest.country : '';

      // Try reverse geocoding when online
      try {
        const res = await fetch(
          `https://nominatim.openstreetmap.org/reverse?format=json&lat=${lat}&lon=${lng}`,
          { headers: { Accept: 'application/json' } }
        );
        if (res.ok) {
          const data = await res.json();
          const addr = data.address || {};
          name = addr.city || addr.town || addr.village || addr.suburb || name;
          country = addr.country || country;
        }
      } catch {
        // Offline fallback keeps nearest city / coordinates
      }

      updateState((s) => {
        s.location = { name, country, lat, lng, timeZone: tz, source: 'gps' };
      });
      showToast(`Location updated to ${name}`);
    },
    (err) => {
      showToast(err.code === 1 ? 'Location permission denied — select a city manually' : 'Unable to determine GPS location');
    },
    { enableHighAccuracy: true, timeout: 10000 }
  );
}

function getComputedSnapshot() {
  const now = new Date();
  const times = computePrayerTimes({
    lat: state.location.lat,
    lng: state.location.lng,
    date: now,
    timeZone: state.location.timeZone,
    method: state.prayerSettings.method,
    asrMethod: state.prayerSettings.asrMethod,
    highLatRule: state.prayerSettings.highLatRule,
    offsets: state.prayerSettings.offsets
  });
  const zoned = getZonedParts(now, state.location.timeZone);
  const progress = getPrayerProgress(times, zoned.secondsOfDay);
  return { times, zoned, progress };
}

function renderNavigation() {
  const sidebarNav = document.getElementById('sidebar-nav');
  const mobileNav = document.getElementById('mobile-nav');

  if (sidebarNav) {
    sidebarNav.innerHTML = NAV_ITEMS.map(
      (item) => `
      <button class="nav-btn ${state.activeView === item.id ? 'is-active' : ''}" data-nav-id="${item.id}">
        <span class="nav-icon">${item.icon}</span>
        <span>${item.label}</span>
      </button>`
    ).join('');

    sidebarNav.querySelectorAll('[data-nav-id]').forEach((btn) => {
      btn.addEventListener('click', () => navigate(btn.dataset.navId));
    });
  }

  if (mobileNav) {
    mobileNav.innerHTML = NAV_ITEMS.map(
      (item) => `
      <button class="mobile-nav-btn ${state.activeView === item.id ? 'is-active' : ''}" data-nav-id="${item.id}">
        <span class="nav-icon">${item.icon}</span>
        <span class="mobile-nav-label">${item.label}</span>
      </button>`
    ).join('');

    mobileNav.querySelectorAll('[data-nav-id]').forEach((btn) => {
      btn.addEventListener('click', () => navigate(btn.dataset.navId));
    });

    // Keep the open tab in view on the scrolling bar
    const active = mobileNav.querySelector('.is-active');
    if (active) mobileNav.scrollLeft = active.offsetLeft - (mobileNav.clientWidth - active.offsetWidth) / 2;
  }
}

function renderHeaderStatus({ progress }) {
  const placeEl = document.getElementById('topbar-place');
  const nextEl = document.getElementById('topbar-next');
  const themeBtn = document.getElementById('btn-theme-toggle');

  if (placeEl) {
    placeEl.textContent = `${state.location.name}${state.location.country ? `, ${state.location.country}` : ''}`;
  }
  if (nextEl && progress.next) {
    nextEl.textContent = `${progress.next.label} in ${formatCountdown(progress.remainingSeconds)}`;
  }
  if (themeBtn) {
    themeBtn.textContent = state.theme === 'dark' ? '☀️ Light' : '🌙 Dark';
  }
}

function renderApp() {
  applyTheme();
  const snapshot = getComputedSnapshot();
  lastRenderedPrayerDay = `${snapshot.zoned.year}-${snapshot.zoned.month}-${snapshot.zoned.day}`;

  lastRenderedNextPrayer = snapshot.progress.next?.key || '';

  renderNavigation();
  renderHeaderStatus(snapshot);

  const main = document.getElementById('app-main');
  if (!main) return;

  const ctx = {
    state,
    times: snapshot.times,
    progress: snapshot.progress,
    zoned: snapshot.zoned,
    navigate,
    updateState,
    rerender: renderApp,
    detectGpsLocation,
    showToast
  };

  switch (state.activeView) {
    case 'qibla':
      main.innerHTML = renderQiblaView(ctx);
      bindQiblaEvents({ root: main, ...ctx });
      break;
    case 'quran':
      main.innerHTML = renderQuranView(ctx);
      bindQuranEvents({ root: main, ...ctx });
      break;
    case 'settings':
      main.innerHTML = renderSettingsView(ctx);
      bindSettingsEvents({ root: main, ...ctx });
      break;
    case 'rakat':
      main.innerHTML = renderRakatView(ctx);
      bindRakatEvents({ root: main, ...ctx });
      break;
    case 'duas':
      main.innerHTML = renderDuasView(ctx);
      bindDuasEvents({ root: main, ...ctx });
      break;
    case 'tasbih':
      main.innerHTML = renderTasbihView(ctx);
      bindTasbihEvents({ root: main, ...ctx });
      break;
    case 'quotes':
      main.innerHTML = renderQuotesView(ctx);
      bindQuotesEvents({ root: main, ...ctx });
      break;
    case 'mosques':
      main.innerHTML = renderMosquesView(ctx);
      bindMosquesEvents({ root: main, ...ctx });
      break;
    case 'home':
    default:
      main.innerHTML = renderHomeView(ctx);
      bindHomeEvents({ root: main, ...ctx });
      break;
  }
}

function tickEverySecond() {
  const snapshot = getComputedSnapshot();
  const use12 = state.prayerSettings.timeFormat !== '24';
  const dayKey = `${snapshot.zoned.year}-${snapshot.zoned.month}-${snapshot.zoned.day}`;

  // If date rolled over at midnight in the selected place, refresh active view
  if (lastRenderedPrayerDay && dayKey !== lastRenderedPrayerDay) {
    renderApp();
    return;
  }

  // A prayer time has passed: refresh Home so the name, sky and greeting follow it
  if (state.activeView === 'home' && (snapshot.progress.next?.key || '') !== lastRenderedNextPrayer) {
    renderApp();
  }

  // Update live elements without disturbing DOM focus/scroll
  const clockText = formatClock(snapshot.zoned, use12);
  const countdownText = formatCountdown(snapshot.progress.remainingSeconds);

  const liveClock = document.getElementById('live-place-clock');
  if (liveClock) liveClock.textContent = clockText;

  const homeCountdown = document.getElementById('home-countdown');
  if (homeCountdown) homeCountdown.textContent = countdownText;

  const homeProgress = document.getElementById('home-progress-fill');
  if (homeProgress) homeProgress.style.width = `${snapshot.progress.progressPct.toFixed(1)}%`;

  const prayersClock = document.getElementById('prayers-place-clock');
  if (prayersClock) prayersClock.textContent = clockText;

  const prayersCountdown = document.getElementById('prayers-countdown');
  if (prayersCountdown) prayersCountdown.textContent = countdownText;

  const topNext = document.getElementById('topbar-next');
  if (topNext && snapshot.progress.next) {
    topNext.textContent = `${snapshot.progress.next.label} in ${countdownText}`;
  }

  if (!nativeAlarms()) alarmEngine.tick({
    times: snapshot.times,
    location: state.location,
    alarms: state.alarms,
    onTrigger: (info) => {
      window.dispatchEvent(new Event('noor:other-audio'));
      showAlarmModal(info);
    }
  });
}

let deferredInstallPrompt = null;

function setupPwaInstall() {
  const installBtn = document.getElementById('btn-install-app');
  if (!installBtn) return;

  // The Android app is already installed
  if (window.Capacitor?.isNativePlatform?.()) {
    installBtn.remove();
    return;
  }

  const isStandalone =
    window.matchMedia('(display-mode: standalone)').matches ||
    window.navigator.standalone === true;

  if (isStandalone) {
    installBtn.hidden = true;
    return;
  }

  // Show subtle install button on mobile/Android/Chrome so user can install anytime
  const isMobileUa = /Android|iPhone|iPad|iPod/i.test(navigator.userAgent);
  if (isMobileUa) {
    installBtn.hidden = false;
  }

  window.addEventListener('beforeinstallprompt', (e) => {
    e.preventDefault();
    deferredInstallPrompt = e;
    installBtn.hidden = false;
  });

  window.addEventListener('appinstalled', () => {
    deferredInstallPrompt = null;
    installBtn.hidden = true;
    showToast('Noor installed on your device!');
  });

  installBtn.addEventListener('click', async () => {
    if (deferredInstallPrompt) {
      deferredInstallPrompt.prompt();
      const choice = await deferredInstallPrompt.userChoice;
      if (choice?.outcome === 'accepted') {
        installBtn.hidden = true;
      }
      deferredInstallPrompt = null;
      return;
    }
    const isIos = /iPhone|iPad|iPod/i.test(navigator.userAgent);
    showToast(
      isIos
        ? 'Tap Share (↑) → "Add to Home Screen" to install Noor'
        : 'In Chrome tap ⋮ Menu → "Install App" or "Add to Home screen"'
    );
  });
}

function init() {
  applyTheme();
  setupPwaInstall();
  loadOnlineQuotes(() => {
    if (state.activeView === 'home' || state.activeView === 'quotes') renderApp();
    scheduleWidgetPush();
  });

  document.getElementById('btn-theme-toggle')?.addEventListener('click', () => {
    updateState((s) => {
      s.theme = s.theme === 'dark' ? 'light' : 'dark';
    });
  });

  document.getElementById('topbar-place-btn')?.addEventListener('click', () => navigate('prayers'));
  document.getElementById('btn-alarm-dismiss')?.addEventListener('click', () => {
    alarmEngine.dismiss();
    nativeAlarms()?.stopAlarm({}).catch(() => {});
    hideAlarmModal();
  });
  document.getElementById('btn-alarm-snooze')?.addEventListener('click', () => {
    if (nativeAlarms()) nativeAlarms().stopAlarm({ snooze: 5 }).catch(() => {});
    else alarmEngine.snooze(5);
    hideAlarmModal();
    showToast('Prayer alarm snoozed for 5 minutes');
  });

  renderApp();
  playViewEnter();
  syncWidgets();
  watchAlarms();
  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'visible') syncWidgets();
  });
  setInterval(tickEverySecond, 1000);

  if ('serviceWorker' in navigator && location.protocol.startsWith('http')) {
    navigator.serviceWorker.register('/sw.js').catch(() => {});
  }
}

init();
