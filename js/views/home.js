import {
  PRAYER_ORDER,
  formatCountdown,
  getHijriDate,
  getGregorianDate,
  getQiblaInfo
} from '../prayer-calc.js';
import { INSPIRATION_QUOTES } from '../data/quotes.js';
import { SURAHS_META } from '../data/surahs-meta.js';
import { reciteButton, bindReciteButtons } from '../recite.js';
import { characterSvg, COMPANIONS, normalizeCompanion, scenePeriod } from '../characters.js';

export function getQuoteOfTheDay(date = new Date()) {
  const dayIndex = Math.floor(
    Date.UTC(date.getFullYear(), date.getMonth(), date.getDate()) / 86400000
  );
  return INSPIRATION_QUOTES[((dayIndex % INSPIRATION_QUOTES.length) + INSPIRATION_QUOTES.length) % INSPIRATION_QUOTES.length];
}

export function renderHomeView({ state, times, progress, zoned, navigate, updateState }) {
  const quote = getQuoteOfTheDay();
  const qibla = getQiblaInfo(state.location.lat, state.location.lng);
  const lastSurahMeta = SURAHS_META.find((s) => s.number === state.quran.lastSurah) || SURAHS_META[0];
  const hijri = getHijriDate(new Date(), state.location.timeZone);
  const gregorian = getGregorianDate(new Date(), state.location.timeZone);
  const use12 = state.prayerSettings.timeFormat !== '24';

  const nextPrayer = progress.next;
  const activeAlarmsCount = Object.entries(state.alarms.prayers).filter(([, v]) => v).length;

  return `
    <div class="view-stack">
      ${renderCompanionScene(state, progress)}
      <section class="hero-card">
        <div class="hero-pattern" aria-hidden="true"></div>
        <div class="hero-top">
          <div>
            <div class="pill-badge">
              <span class="dot-live"></span>
              <span>${escapeHtml(state.location.name)}${state.location.country ? `, ${escapeHtml(state.location.country)}` : ''}</span>
            </div>
            <p class="hero-dates">${escapeHtml(hijri)} &nbsp;•&nbsp; ${escapeHtml(gregorian)}</p>
          </div>
          <div class="hero-clock-box">
            <span class="muted-label">Local Time</span>
            <strong class="hero-local-time" id="live-place-clock">${formatClock(zoned, use12)}</strong>
          </div>
        </div>

        <div class="hero-countdown-row">
          <div>
            <span class="muted-label">Next Prayer</span>
            <h2 class="hero-next-name" id="home-next-name">
              ${nextPrayer ? `${nextPrayer.label} <span class="arabic-inline">${nextPrayer.arabic}</span>` : '—'}
            </h2>
            <p class="hero-next-at" id="home-next-at">
              ${nextPrayer ? `Scheduled at ${use12 ? nextPrayer.formatted12 : nextPrayer.formatted24}` : ''}
            </p>
          </div>
          <div class="countdown-box">
            <span class="muted-label">Time Remaining</span>
            <div class="countdown-digits" id="home-countdown">${formatCountdown(progress.remainingSeconds)}</div>
          </div>
        </div>

        <div class="progress-track" aria-label="Prayer window progress">
          <div class="progress-fill" id="home-progress-fill" style="width:${progress.progressPct.toFixed(1)}%"></div>
        </div>

        <div class="prayer-strip">
          ${PRAYER_ORDER.map((key) => {
            const p = times[key];
            if (!p) return '';
            const isNext = nextPrayer && nextPrayer.key === key;
            const isCurrent = progress.current && progress.current.key === key;
            const alarmOn = Boolean(state.alarms.masterEnabled && state.alarms.prayers[key]);
            return `
              <div class="prayer-chip ${isNext ? 'is-next' : ''} ${isCurrent ? 'is-current' : ''}">
                <div class="prayer-chip-top">
                  <span class="prayer-chip-name">${p.label}</span>
                  <button
                    class="icon-mini-btn ${alarmOn ? 'is-on' : ''}"
                    data-toggle-alarm="${key}"
                    title="${alarmOn ? 'Disable alarm' : 'Enable alarm'} for ${p.label}"
                    aria-label="Toggle alarm for ${p.label}"
                  >${alarmOn ? '🔔' : '🔕'}</button>
                </div>
                <strong class="prayer-chip-time">${use12 ? p.formatted12 : p.formatted24}</strong>
                <span class="prayer-chip-ar">${p.arabic}</span>
              </div>
            `;
          }).join('')}
        </div>
      </section>

      <div class="dashboard-grid">
        <section class="card quote-spotlight">
          <div class="card-header">
            <div>
              <span class="eyebrow">Inspiration • Quote of the Day</span>
              <h3>Daily Wisdom</h3>
            </div>
            <button class="btn btn-ghost btn-sm" data-nav="quotes">Explore All →</button>
          </div>
          ${quote.arabic ? `<p class="arabic-quote" dir="rtl">${escapeHtml(quote.arabic)}</p>` : ''}
          <blockquote class="quote-text">“${escapeHtml(quote.text)}”</blockquote>
          <div class="card-footer-row">
            <span class="source-pill">${escapeHtml(quote.source)}</span>
            ${reciteButton(quote.id)}
            <button class="btn btn-soft btn-sm" id="home-copy-quote">Copy Quote</button>
          </div>
        </section>

        <section class="card quick-grid-card">
          <div class="card-header">
            <div>
              <span class="eyebrow">Shortcuts</span>
              <h3>Essential Companion</h3>
            </div>
          </div>
          <div class="quick-tiles">
            <button class="quick-tile" data-nav="quran">
              <span class="qt-icon">📖</span>
              <strong>Quran</strong>
              <small>Surah ${lastSurahMeta.english} • Arabic & English</small>
            </button>
            <button class="quick-tile" data-nav="qibla">
              <span class="qt-icon">🧭</span>
              <strong>Qibla</strong>
              <small>${qibla.bearing}° ${qibla.cardinal} • ${qibla.distanceKm.toLocaleString()} km</small>
            </button>
            <button class="quick-tile" data-nav="prayers">
              <span class="qt-icon">⏰</span>
              <strong>Prayer Alarms</strong>
              <small>${state.alarms.masterEnabled ? `${activeAlarmsCount} active for ${state.location.name}` : 'Paused'}</small>
            </button>
            <button class="quick-tile" data-nav="tasbih">
              <span class="qt-icon">📿</span>
              <strong>Tasbih</strong>
              <small>Today: ${state.tasbih.todayCount} dhikr</small>
            </button>
            <button class="quick-tile" data-nav="rakat">
              <span class="qt-icon">🕌</span>
              <strong>Rakat Guide</strong>
              <small>Daily & Special Prayers</small>
            </button>
            <button class="quick-tile" data-nav="mosques">
              <span class="qt-icon">📍</span>
              <strong>Mosques Nearby</strong>
              <small>Find masjids around you</small>
            </button>
            <button class="quick-tile" data-nav="duas">
              <span class="qt-icon">🤲</span>
              <strong>Duas</strong>
              <small>Authentic daily adhkar</small>
            </button>
            <button class="quick-tile" data-nav="quotes">
              <span class="qt-icon">✨</span>
              <strong>Daily Quotes</strong>
              <small>Quran & Hadith wisdom</small>
            </button>
          </div>
        </section>
      </div>
    </div>
  `;
}

function renderCompanionScene(state, progress) {
  const who = normalizeCompanion(state.companion);
  const period = scenePeriod(progress.current?.key);
  // Sunrise is a time marker, not a prayer
  const upNext = progress.next?.key === 'sunrise' ? 'Sunrise is coming.' : `${progress.next?.label} is next.`;
  const greeting = progress.next ? `Assalamu alaikum! ${upNext}` : 'Assalamu alaikum!';
  const stars = [[8, 14], [22, 34], [38, 10], [55, 26], [68, 12], [78, 38], [92, 58]]
    .map(([x, y], i) => `<span class="scene-star" style="left:${x}%;top:${y}px;animation-delay:${i * 0.3}s"></span>`)
    .join('');

  return `
    <section class="companion-scene scene-${period}" aria-label="Your companion">
      <div class="scene-orb" aria-hidden="true"></div>
      ${stars}
      <svg class="scene-mosque" viewBox="0 0 200 90" aria-hidden="true">
        <path d="M10 90V30l7-14 7 14v60ZM176 90V30l7-14 7 14v60ZM40 90V55h20q0-28 40-40 40 12 40 40h20v35Z"/>
      </svg>
      <div class="scene-ground" aria-hidden="true"></div>
      <div class="scene-character">${characterSvg(who, 'wave')}</div>
      <div class="scene-talk">
        <p class="speech-bubble">${escapeHtml(greeting)}</p>
        <div class="companion-picker" role="group" aria-label="Choose your companion">
          ${Object.entries(COMPANIONS)
            .map(([id, c]) => `<button type="button" data-companion="${id}" aria-pressed="${id === who}">${c.name}</button>`)
            .join('')}
        </div>
      </div>
    </section>`;
}

export function bindHomeEvents({ root, state, updateState, navigate, showToast }) {
  bindReciteButtons(root, showToast);
  root.querySelectorAll('[data-companion]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const id = btn.dataset.companion;
      updateState((s) => { s.companion = id; });
      // The view was rebuilt, so put keyboard focus back
      root.querySelector(`[data-companion="${id}"]`)?.focus();
    });
  });

  root.querySelectorAll('[data-nav]').forEach((btn) => {
    btn.addEventListener('click', () => navigate(btn.dataset.nav));
  });

  root.querySelectorAll('[data-toggle-alarm]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const key = btn.dataset.toggleAlarm;
      const nextVal = !state.alarms.prayers[key];
      updateState((s) => {
        s.alarms.prayers[key] = nextVal;
      });
      showToast(`${key.toUpperCase()} alarm ${nextVal ? 'enabled' : 'muted'} for ${state.location.name}`);
    });
  });

  const copyBtn = root.querySelector('#home-copy-quote');
  if (copyBtn) {
    copyBtn.addEventListener('click', async () => {
      const q = getQuoteOfTheDay();
      const text = `${q.arabic ? q.arabic + '\n' : ''}"${q.text}" — ${q.source}`;
      try {
        await navigator.clipboard.writeText(text);
        showToast('Quote copied to clipboard');
      } catch {
        showToast('Copy failed — please copy manually');
      }
    });
  }
}

export function formatClock(zoned, use12 = true) {
  const h = zoned.hour;
  const m = String(zoned.minute).padStart(2, '0');
  const s = String(zoned.second).padStart(2, '0');
  if (!use12) {
    return `${String(h).padStart(2, '0')}:${m}:${s}`;
  }
  const period = h >= 12 ? 'PM' : 'AM';
  const h12 = h % 12 === 0 ? 12 : h % 12;
  return `${h12}:${m}:${s} ${period}`;
}

export function escapeHtml(str) {
  return String(str ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}
