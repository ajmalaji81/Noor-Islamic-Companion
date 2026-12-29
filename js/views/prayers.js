import { lookupTimeZone, methodAfterMove, nearestCity } from '../location.js';
import {
  CALCULATION_METHODS,
  PRAYER_ORDER,
  formatCountdown,
  getHijriDate
} from '../prayer-calc.js';
import { WORLD_CITIES } from '../data/cities.js';
import { alarmEngine } from '../alarm.js';
import { escapeHtml, formatClock } from './home.js';

export function renderPrayersView({ state, times, progress, zoned }) {
  const use12 = state.prayerSettings.timeFormat !== '24';
  const hijri = getHijriDate(new Date(), state.location.timeZone);
  const notifPerm = typeof Notification !== 'undefined' ? Notification.permission : 'unsupported';

  return `
    <div class="view-stack">
      <div class="section-header-bar">
        <div>
          <span class="eyebrow">Location-Aware Schedule & Alarms</span>
          <h2>Prayer Times & Prayer Alarm</h2>
        </div>
        <div class="inline-actions">
          <button class="btn btn-soft" id="btn-gps-location">📍 Use My GPS</button>
          <button class="btn btn-soft" id="btn-stop-alarm-sound">🔇 Stop Sound</button>
          <button class="btn btn-primary" id="btn-test-alarm">🔔 Test Alarm</button>
        </div>
      </div>

      <div class="two-col-layout">
        <section class="card">
          <div class="card-header">
            <div>
              <h3>Today's Schedule & Alarm Controls</h3>
              <p class="muted-text">
                Place clock: <strong id="prayers-place-clock">${formatClock(zoned, use12)}</strong>
                ${progress.next ? ` • Next: <strong>${progress.next.label}</strong> in <strong id="prayers-countdown">${formatCountdown(progress.remainingSeconds)}</strong>` : ''}
              </p>
            </div>
            <label class="switch-label">
              <input type="checkbox" id="alarm-master-toggle" ${state.alarms.masterEnabled ? 'checked' : ''} />
              <span>Master Alarm</span>
            </label>
          </div>

          <div class="prayer-table">
            ${PRAYER_ORDER.map((key) => {
              const p = times[key];
              if (!p) return '';
              const isNext = progress.next && progress.next.key === key;
              const alarmOn = Boolean(state.alarms.prayers[key]);
              const offsetVal = Number(state.prayerSettings.offsets?.[key] || 0);
              return `
                <div class="prayer-row ${isNext ? 'is-next' : ''}">
                  <div class="prayer-row-main">
                    <span class="prayer-dot ${isNext ? 'is-next' : ''}"></span>
                    <div>
                      <strong>${p.label} <span class="arabic-inline">${p.arabic}</span></strong>
                      ${isNext ? '<span class="tag-next">Up Next</span>' : ''}
                    </div>
                  </div>
                  <div class="prayer-row-controls">
                    <div class="offset-stepper" title="Fine-tune minutes">
                      <button class="step-btn" data-offset-key="${key}" data-delta="-1">−</button>
                      <span>${offsetVal >= 0 ? `+${offsetVal}` : offsetVal}m</span>
                      <button class="step-btn" data-offset-key="${key}" data-delta="1">+</button>
                    </div>
                    <strong class="prayer-row-time">${use12 ? p.formatted12 : p.formatted24}</strong>
                    <label class="switch-label compact">
                      <input type="checkbox" data-alarm-prayer="${key}" ${alarmOn ? 'checked' : ''} />
                      <span>${alarmOn ? 'On' : 'Off'}</span>
                    </label>
                  </div>
                </div>
              `;
            }).join('')}
          </div>

          <div id="alarm-status"></div>

          <div class="alarm-settings-row">
            <label class="field">
              <span>Alarm Sound</span>
              <select id="alarm-sound-select" class="input-control">
                <option value="azaan-short" ${state.alarms.soundPreset === 'azaan-short' ? 'selected' : ''}>Adhan Short (Islamic Call • ~15 sec)</option>
                <option value="azaan-long" ${state.alarms.soundPreset === 'azaan-long' ? 'selected' : ''}>Adhan Long (Full Islamic Call)</option>
                <option value="adhan-chime" ${state.alarms.soundPreset === 'adhan-chime' ? 'selected' : ''}>Hijaz Adhan Chime (Offline)</option>
                <option value="soft-bell" ${state.alarms.soundPreset === 'soft-bell' ? 'selected' : ''}>Soft Crystal Bell (Offline)</option>
                <option value="gentle-pulse" ${state.alarms.soundPreset === 'gentle-pulse' ? 'selected' : ''}>Gentle Harmonic Tone (Offline)</option>
              </select>
            </label>

            <label class="field">
              <span>Pre-Prayer Reminder</span>
              <select id="alarm-prereminder-select" class="input-control">
                <option value="0" ${state.alarms.preReminderMinutes === 0 ? 'selected' : ''}>At exact prayer time</option>
                <option value="5" ${state.alarms.preReminderMinutes === 5 ? 'selected' : ''}>5 minutes before + exact</option>
                <option value="10" ${state.alarms.preReminderMinutes === 10 ? 'selected' : ''}>10 minutes before + exact</option>
                <option value="15" ${state.alarms.preReminderMinutes === 15 ? 'selected' : ''}>15 minutes before + exact</option>
              </select>
            </label>
          </div>

          ${
            !globalThis.Capacitor?.Plugins?.NoorMedia && notifPerm !== 'granted' && notifPerm !== 'unsupported'
              ? `<div class="notice-banner">
                  <span>Enable desktop/browser notifications so prayer alarms notify you even in another tab.</span>
                  <button class="btn btn-sm btn-soft" id="btn-enable-notifs">Allow Notifications</button>
                </div>`
              : ''
          }

          ${
            times.midnight && times.lastThird
              ? `<div class="night-times-row">
                  <div><span>Islamic Midnight:</span> <strong>${use12 ? times.midnight.formatted12 : times.midnight.formatted24}</strong></div>
                  <div><span>Last Third (Tahajjud):</span> <strong>${use12 ? times.lastThird.formatted12 : times.lastThird.formatted24}</strong></div>
                </div>`
              : ''
          }
        </section>

        <section class="card">
          <div class="card-header">
            <div>
              <h3>Place & Timing Selection</h3>
              <p class="muted-text">
                Active: <strong>${escapeHtml(state.location.name)}</strong>
                ${state.location.country ? `(${escapeHtml(state.location.country)})` : ''}
                • ${escapeHtml(state.location.timeZone)}
              </p>
            </div>
            <span class="source-pill">${escapeHtml(hijri)}</span>
          </div>

          <label class="auto-location">
            <input type="checkbox" id="auto-location-toggle" ${state.autoLocation ? 'checked' : ''} />
            <span>Follow my location automatically</span>
          </label>

          <div class="place-search-box">
            <input
              type="text"
              id="city-search-input"
              class="input-control"
              placeholder="Search city worldwide (e.g. Makkah, London, Dubai, Tokyo, Jakarta)..."
              autocomplete="off"
            />
            <button class="btn btn-soft" id="btn-online-geocode">Search Anywhere</button>
          </div>
          <div id="city-search-results" class="city-results"></div>

          <div class="saved-places-bar">
            <span class="muted-label">Quick Places</span>
            <div class="chip-row">
              ${state.savedPlaces
                .map(
                  (p, idx) => `
                  <button class="filter-pill ${p.name === state.location.name ? 'is-active' : ''}" data-select-saved="${idx}">
                    ${escapeHtml(p.name)}
                  </button>`
                )
                .join('')}
            </div>
          </div>

          <div class="divider"></div>

          <div class="settings-grid">
            <label class="field">
              <span>Time Format</span>
              <select id="time-format-select" class="input-control">
                <option value="12" ${use12 ? 'selected' : ''}>12-Hour (AM / PM)</option>
                <option value="24" ${!use12 ? 'selected' : ''}>24-Hour</option>
              </select>
            </label>
          </div>

          <details class="advanced-fold" id="advanced-prayer" ${advancedOpen ? 'open' : ''}>
            <summary>Advanced prayer settings</summary>
            <p class="muted-text">Change these only if the times differ from your local mosque.</p>
            <div class="settings-grid">
            <label class="field">
              <span>Calculation Method</span>
              <select id="calc-method-select" class="input-control">
                <option value="auto" ${state.prayerSettings.methodChosen ? '' : 'selected'}>Automatic (recommended): ${escapeHtml((CALCULATION_METHODS[autoMethod(state)] || CALCULATION_METHODS.MWL).name)}</option>
                ${Object.entries(CALCULATION_METHODS)
                  .map(
                    ([key, m]) =>
                      `<option value="${key}" ${state.prayerSettings.methodChosen && state.prayerSettings.method === key ? 'selected' : ''}>${escapeHtml(m.name)}</option>`
                  )
                  .join('')}
              </select>
            </label>
            <label class="field">
              <span>Asr Juristic Method</span>
              <select id="asr-method-select" class="input-control">
                <option value="Standard" ${state.prayerSettings.asrMethod === 'Standard' ? 'selected' : ''}>Standard (Shafi'i, Maliki, Hanbali)</option>
                <option value="Hanafi" ${state.prayerSettings.asrMethod === 'Hanafi' ? 'selected' : ''}>Hanafi</option>
              </select>
            </label>
            <label class="field">
              <span>High Latitude Rule</span>
              <select id="high-lat-select" class="input-control">
                <option value="NightMiddle" ${state.prayerSettings.highLatRule === 'NightMiddle' ? 'selected' : ''}>Middle of Night</option>
                <option value="OneSeventh" ${state.prayerSettings.highLatRule === 'OneSeventh' ? 'selected' : ''}>One-Seventh of Night</option>
                <option value="AngleBased" ${state.prayerSettings.highLatRule === 'AngleBased' ? 'selected' : ''}>Angle Based</option>
              </select>
            </label>
            </div>
          </details>
        </section>
      </div>
    </div>
  `;
}

let advancedOpen = false;

// while the user has not picked a method, the one in use is the automatic one
const autoMethod = (state) =>
  state.prayerSettings.methodChosen ? nearestCity(state.location).city.method : state.prayerSettings.method;

export function bindPrayersEvents({ root, state, updateState, detectGpsLocation, followLocation, showToast }) {
  root.querySelector('#auto-location-toggle')?.addEventListener('change', (e) => followLocation(e.target.checked));
  root.querySelector('#advanced-prayer')?.addEventListener('toggle', (e) => { advancedOpen = e.target.open; });
  const searchInput = root.querySelector('#city-search-input');
  const resultsEl = root.querySelector('#city-search-results');

  const renderCityMatches = (matches) => {
    if (!matches.length) {
      resultsEl.innerHTML = '';
      return;
    }
    resultsEl.innerHTML = matches
      .slice(0, 8)
      .map(
        (c, i) => `
        <button class="city-result-item" data-pick-city="${i}">
          <strong>${escapeHtml(c.name)}</strong>
          <span>${escapeHtml(c.country || '')} • ${escapeHtml(c.timeZone || '')}</span>
        </button>`
      )
      .join('');

    resultsEl.querySelectorAll('[data-pick-city]').forEach((btn) => {
      btn.addEventListener('click', () => applyCity(matches[Number(btn.dataset.pickCity)]));
    });
  };

  const applyCity = async (picked) => {
    let city = picked;
    let estimated = false;
    // a searched place needs its real time zone, also when tapped again in Quick Places
    if (city.source === 'search' && !city.zoneChecked) {
      const zone = await lookupTimeZone(city.lat, city.lng);
      if (zone) city = { ...city, timeZone: zone, zoneChecked: true };
      else estimated = true;
    }
    updateState((s) => {
      s.autoLocation = false; // a place picked by hand stays put
      s.askFollow = false;
      const from = s.location;
      s.location = {
        name: city.name,
        country: city.country || '',
        lat: Number(city.lat),
        lng: Number(city.lng),
        timeZone: city.timeZone || Intl.DateTimeFormat().resolvedOptions().timeZone,
        source: city.source || 'city',
        zoneChecked: city.zoneChecked
      };
      // search results carry no method of their own: take it from the nearest known city
      if (!s.prayerSettings.methodChosen) {
        s.prayerSettings.method = CALCULATION_METHODS[city.method]
          ? city.method
          : methodAfterMove(s.prayerSettings.method, from, s.location);
      }
      const known = s.savedPlaces.findIndex((p) => p.name === s.location.name);
      if (known < 0) s.savedPlaces = [s.location, ...s.savedPlaces].slice(0, 8);
      else s.savedPlaces[known] = s.location;
    });
    showToast(estimated
      ? `Switched to ${city.name}. Its time zone is estimated; connect to the internet to check it.`
      : `Switched place to ${city.name}. Prayer times & alarms updated.`);
  };

  if (searchInput) {
    searchInput.addEventListener('input', () => {
      const q = searchInput.value.trim().toLowerCase();
      if (!q) {
        resultsEl.innerHTML = '';
        return;
      }
      const localMatches = WORLD_CITIES.filter(
        (c) =>
          c.name.toLowerCase().includes(q) ||
          c.country.toLowerCase().includes(q) ||
          c.timeZone.toLowerCase().includes(q)
      );
      renderCityMatches(localMatches);
    });
  }

  const onlineBtn = root.querySelector('#btn-online-geocode');
  if (onlineBtn) {
    onlineBtn.addEventListener('click', async () => {
      const q = searchInput.value.trim();
      if (!q) {
        showToast('Type a city or town name first');
        return;
      }
      onlineBtn.disabled = true;
      onlineBtn.textContent = 'Searching...';
      try {
        const res = await fetch(
          `https://nominatim.openstreetmap.org/search?format=json&limit=5&q=${encodeURIComponent(q)}`,
          { headers: { Accept: 'application/json' } }
        );
        const data = await res.json();
        if (!Array.isArray(data) || !data.length) {
          showToast('No places found online');
        } else {
          const mapped = data.map((item) => {
            const parts = String(item.display_name || '').split(',').map((s) => s.trim());
            const lat = Number(item.lat);
            const lng = Number(item.lon);
            return {
              name: parts[0] || q,
              country: parts[parts.length - 1] || '',
              lat,
              lng,
              timeZone: estimateNearestTimezone(lat, lng),
              source: 'search'
            };
          });
          renderCityMatches(mapped);
        }
      } catch {
        showToast('Online search unavailable — showing built-in cities');
      } finally {
        onlineBtn.disabled = false;
        onlineBtn.textContent = 'Search Anywhere';
      }
    });
  }

  root.querySelectorAll('[data-select-saved]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const place = state.savedPlaces[Number(btn.dataset.selectSaved)];
      if (place) applyCity(place);
    });
  });

  showAlarmStatus(root.querySelector('#alarm-status'));

  root.querySelector('#btn-gps-location')?.addEventListener('click', () => detectGpsLocation());

  root.querySelector('#btn-stop-alarm-sound')?.addEventListener('click', () => {
    alarmEngine.stopSound();
    globalThis.Capacitor?.Plugins?.NoorMedia?.stopAlarm?.({}).catch(() => {});
    showToast('Alarm sound stopped');
  });

  root.querySelector('#btn-test-alarm')?.addEventListener('click', () => {
    const native = globalThis.Capacitor?.Plugins?.NoorMedia;
    if (native?.testAlarm) {
      native.testAlarm({ sound: state.alarms.soundPreset })
        .then(() => showToast('Alarm in 15 seconds. Lock the phone now to test it.'))
        .catch(() => showToast('Could not set the test alarm'));
      return;
    }
    alarmEngine.testAlarm(state.location.name, state.alarms.soundPreset);
  });

  root.querySelector('#btn-enable-notifs')?.addEventListener('click', async () => {
    const perm = await alarmEngine.requestNotificationPermission();
    showToast(perm === 'granted' ? 'Browser notifications enabled' : 'Notifications not permitted by browser');
  });

  root.querySelector('#calc-method-select')?.addEventListener('change', (e) => {
    updateState((s) => {
      const auto = e.target.value === 'auto';
      s.prayerSettings.method = auto ? nearestCity(s.location).city.method || 'MWL' : e.target.value;
      s.prayerSettings.methodChosen = !auto;
    });
  });

  root.querySelector('#asr-method-select')?.addEventListener('change', (e) => {
    updateState((s) => { s.prayerSettings.asrMethod = e.target.value; });
  });

  root.querySelector('#time-format-select')?.addEventListener('change', (e) => {
    updateState((s) => { s.prayerSettings.timeFormat = e.target.value; });
  });

  root.querySelector('#high-lat-select')?.addEventListener('change', (e) => {
    updateState((s) => { s.prayerSettings.highLatRule = e.target.value; });
  });

  root.querySelector('#alarm-master-toggle')?.addEventListener('change', (e) => {
    const checked = e.target.checked;
    if (checked) alarmEngine.ensureAudioContext();
    updateState((s) => { s.alarms.masterEnabled = checked; });
    showToast(`Prayer alarms ${checked ? 'activated' : 'paused'}`);
  });

  root.querySelector('#alarm-sound-select')?.addEventListener('change', (e) => {
    const preset = e.target.value;
    updateState((s) => { s.alarms.soundPreset = preset; });
    alarmEngine.playSound(preset);
  });

  root.querySelector('#alarm-prereminder-select')?.addEventListener('change', (e) => {
    updateState((s) => { s.alarms.preReminderMinutes = Number(e.target.value); });
  });

  root.querySelectorAll('[data-alarm-prayer]').forEach((el) => {
    el.addEventListener('change', () => {
      const key = el.dataset.alarmPrayer;
      if (el.checked) alarmEngine.ensureAudioContext();
      updateState((s) => { s.alarms.prayers[key] = el.checked; });
    });
  });

  root.querySelectorAll('[data-offset-key]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const key = btn.dataset.offsetKey;
      const delta = Number(btn.dataset.delta);
      updateState((s) => {
        s.prayerSettings.offsets[key] = (Number(s.prayerSettings.offsets[key] || 0)) + delta;
      });
    });
  });
}

/** Android app only: what still stops alarms from ringing on time, each with a button to fix it */
async function showAlarmStatus(box) {
  const native = globalThis.Capacitor?.Plugins?.NoorMedia;
  if (!box || !native?.alarmStatus) return;
  const status = await native.alarmStatus().catch(() => null);
  if (!status) return;
  const problems = [
    !status.notifications && ['notifications', 'Notifications are off, so alarms cannot show.', 'Allow notifications'],
    !status.exact && ['exact', 'Exact alarms are not allowed, so the adhan may be late.', 'Allow exact alarms'],
    !status.battery && ['battery', 'Battery saving may delay or block alarms. Set Noor to "Not optimised" or "Unrestricted".', 'Battery settings']
  ].filter(Boolean);
  box.innerHTML = problems
    .map(([type, text, label]) => `<div class="notice-banner"><span>${text}</span><button type="button" class="btn btn-sm btn-soft" data-alarm-fix="${type}">${label}</button></div>`)
    .join('');
  box.querySelectorAll('[data-alarm-fix]').forEach((btn) => {
    btn.addEventListener('click', () => native.openAlarmSettings({ type: btn.dataset.alarmFix }).catch(() => {}));
  });
}

function estimateNearestTimezone(lat, lng) {
  let best = WORLD_CITIES[0];
  let bestDist = Infinity;
  for (const c of WORLD_CITIES) {
    const d = (c.lat - lat) ** 2 + (c.lng - lng) ** 2;
    if (d < bestDist) {
      bestDist = d;
      best = c;
    }
  }
  return best.timeZone;
}
