import { alarmEngine } from '../alarm.js';
import { escapeHtml } from './home.js';
import { characterSvg } from '../characters.js';

// Set by a tap, used by the next render only
let reaction = null;

export const TASBIH_PRESETS = [
  { id: 'fatimah', label: 'Tasbih Fatimah (33→33→34)', arabic: 'سُبْحَانَ اللَّهِ • الْحَمْدُ لِلَّهِ • اللَّهُ أَكْبَرُ', meaning: 'Auto-cycles SubhanAllah (33), Alhamdulillah (33), Allahu Akbar (34)', defaultTarget: 33 },
  { id: 'subhanallah', label: 'SubhanAllah', arabic: 'سُبْحَانَ اللَّهِ', meaning: 'Glory be to Allah', defaultTarget: 33 },
  { id: 'alhamdulillah', label: 'Alhamdulillah', arabic: 'الْحَمْدُ لِلَّهِ', meaning: 'All praise is due to Allah', defaultTarget: 33 },
  { id: 'allahuakbar', label: 'Allahu Akbar', arabic: 'اللَّهُ أَكْبَرُ', meaning: 'Allah is the Greatest', defaultTarget: 34 },
  { id: 'astaghfirullah', label: 'Astaghfirullah', arabic: 'أَسْتَغْفِرُ اللَّهَ', meaning: 'I seek forgiveness from Allah', defaultTarget: 100 },
  { id: 'tahlil', label: 'La ilaha illallah', arabic: 'لَا إِلَٰهَ إِلَّا اللَّهُ', meaning: 'There is no deity worthy of worship except Allah', defaultTarget: 100 },
  { id: 'salawat', label: 'Salawat / Durood', arabic: 'اللَّهُمَّ صَلِّ عَلَى مُحَمَّدٍ', meaning: 'O Allah, send blessings upon Muhammad', defaultTarget: 100 }
];

function getFatimahStage(count) {
  if (count < 33) return { phrase: 'SubhanAllah', arabic: 'سُبْحَانَ اللَّهِ', stageTarget: 33, stepCount: count };
  if (count < 66) return { phrase: 'Alhamdulillah', arabic: 'الْحَمْدُ لِلَّهِ', stageTarget: 33, stepCount: count - 33 };
  return { phrase: 'Allahu Akbar', arabic: 'اللَّهُ أَكْبَرُ', stageTarget: 34, stepCount: count - 66 };
}

/** One buzz per tap, two when a set is complete */
export function buzz(completed, onUnsupported) {
  const native = globalThis.Capacitor?.Plugins?.NoorMedia;
  const ms = completed ? 150 : 60;
  if (native?.vibrate) native.vibrate({ ms, times: completed ? 2 : 1 }).catch(() => onUnsupported?.());
  else if (globalThis.navigator?.vibrate) navigator.vibrate(completed ? [ms, 90, ms] : ms);
  else onUnsupported?.();
}

/** One tap, from the app's circle or the home screen widget. Returns true when it completes a set. */
export function applyTasbihTap(t, todayKey = new Date().toLocaleDateString('en-CA')) {
  const target = t.activePresetId === 'fatimah' ? 100 : t.target;
  const next = t.count + 1;
  const completed = target > 0 && next >= target;
  if (t.todayDate !== todayKey) {
    t.todayDate = todayKey;
    t.todayCount = 0;
  }
  t.todayCount += 1;
  t.totalCount += 1;
  if (completed) {
    t.cycles += 1;
    t.count = 0;
  } else {
    t.count = next;
  }
  return completed;
}

/** What the widget needs to go on counting by itself */
export function tasbihSummary(t) {
  const preset = [...TASBIH_PRESETS, ...(t.customPresets || [])].find((p) => p.id === t.activePresetId) || TASBIH_PRESETS[0];
  const fatimah = preset.id === 'fatimah';
  return {
    fatimah,
    label: fatimah ? 'Tasbih Fatimah' : preset.label,
    arabic: fatimah ? '' : preset.arabic,
    count: t.count,
    target: fatimah ? 100 : t.target
  };
}

export function renderTasbihView({ state }) {
  const t = state.tasbih;
  const allPresets = [...TASBIH_PRESETS, ...(t.customPresets || [])];
  const preset = allPresets.find((p) => p.id === t.activePresetId) || TASBIH_PRESETS[0];

  const isFatimah = preset.id === 'fatimah';
  const fatimah = isFatimah ? getFatimahStage(t.count % 100) : null;
  const displayArabic = isFatimah ? fatimah.arabic : preset.arabic;
  const displayPhrase = isFatimah ? fatimah.phrase : preset.label;
  const displayCount = isFatimah ? fatimah.stepCount : t.count;
  const effectiveTarget = isFatimah ? fatimah.stageTarget : t.target;

  const pct = effectiveTarget > 0 ? Math.min(100, (displayCount / effectiveTarget) * 100) : 0;
  const radius = 104;
  const circumference = 2 * Math.PI * radius;
  const dashOffset = circumference * (1 - pct / 100);

  const mood = reaction;
  reaction = null;

  return `
    <div class="view-stack">
      <div class="section-header-bar">
        <div>
          <span class="eyebrow">Digital Dhikr & Bead Counter</span>
          <h2>Tasbih Counter</h2>
        </div>
        <div class="inline-actions">
          <label class="switch-label compact">
            <input type="checkbox" id="tasbih-sound-toggle" ${t.sound ? 'checked' : ''} />
            <span>Sound</span>
          </label>
          <label class="switch-label compact">
            <input type="checkbox" id="tasbih-vibrate-toggle" ${t.vibrate ? 'checked' : ''} />
            <span>Haptic</span>
          </label>
        </div>
      </div>

      <div class="two-col-layout">
        <section class="card tasbih-stage-card">
          <div class="tasbih-phrase-box">
            <span class="eyebrow">${escapeHtml(displayPhrase)}</span>
            <p class="tasbih-arabic" dir="rtl">${escapeHtml(displayArabic)}</p>
            <small class="muted-text">${escapeHtml(preset.meaning || '')}</small>
          </div>

          <div class="tasbih-companion ${mood ? `react-${mood}` : ''}">
            ${mood === 'cheer' ? '<span class="sparkle" aria-hidden="true">✦</span>'.repeat(3) : ''}
            ${characterSvg(state.companion, mood === 'cheer' ? 'cheer' : 'idle')}
          </div>

          <button class="tasbih-tap-ring" id="btn-tasbih-tap" aria-label="Increment Tasbih Count">
            <svg viewBox="0 0 240 240" class="tasbih-ring-svg">
              <circle cx="120" cy="120" r="${radius}" class="ring-track" />
              <circle
                cx="120"
                cy="120"
                r="${radius}"
                class="ring-progress"
                stroke-dasharray="${circumference.toFixed(2)}"
                stroke-dashoffset="${dashOffset.toFixed(2)}"
              />
            </svg>
            <div class="tasbih-center-readout">
              <strong class="tasbih-number">${displayCount}</strong>
              <span class="tasbih-goal">
                ${effectiveTarget > 0 ? `of ${effectiveTarget}` : 'Unlimited'}
              </span>
              <span class="tasbih-tap-hint">Tap anywhere on circle</span>
            </div>
          </button>

          <div class="tasbih-controls-row">
            <button class="btn btn-soft" id="btn-tasbih-undo" ${t.count === 0 ? 'disabled' : ''}>− Undo</button>
            <button class="btn btn-soft" id="btn-tasbih-reset">Reset</button>
            ${
              !isFatimah
                ? `<select id="tasbih-target-select" class="input-control compact">
                    ${[33, 34, 99, 100, 1000, 0]
                      .map(
                        (goal) =>
                          `<option value="${goal}" ${t.target === goal ? 'selected' : ''}>${goal === 0 ? 'No Limit (∞)' : `Goal: ${goal}`}</option>`
                      )
                      .join('')}
                  </select>`
                : `<span class="source-pill">Total in cycle: ${t.count % 100}/100</span>`
            }
          </div>

          <div class="tasbih-stats-row">
            <div class="stat-mini">
              <span class="muted-label">Completed Sets</span>
              <strong>${t.cycles}</strong>
            </div>
            <div class="stat-mini">
              <span class="muted-label">Today's Dhikr</span>
              <strong>${t.todayCount.toLocaleString()}</strong>
            </div>
            <div class="stat-mini">
              <span class="muted-label">All-Time Total</span>
              <strong>${t.totalCount.toLocaleString()}</strong>
            </div>
          </div>
        </section>

        <section class="card">
          <h3>Choose Dhikr</h3>
          <div class="preset-list">
            ${allPresets
              .map(
                (p) => `
              <button class="preset-item ${p.id === preset.id ? 'is-active' : ''}" data-tasbih-preset="${escapeHtml(p.id)}">
                <div>
                  <strong>${escapeHtml(p.label)}</strong>
                  <small>${escapeHtml(p.meaning || 'Custom dhikr')}</small>
                </div>
                <span class="surah-ar">${escapeHtml(p.arabic)}</span>
              </button>`
              )
              .join('')}
          </div>

          <div class="divider"></div>
          <h4>Add Custom Dhikr</h4>
          <form id="custom-dhikr-form" class="custom-dhikr-form">
            <input type="text" id="custom-dhikr-label" class="input-control" placeholder="Title (e.g. Ya Hayyu Ya Qayyum)" required />
            <input type="text" id="custom-dhikr-arabic" class="input-control" placeholder="Arabic text (optional)" dir="rtl" />
            <button type="submit" class="btn btn-primary">Add Preset</button>
          </form>
        </section>
      </div>
    </div>
  `;
}

export function bindTasbihEvents({ root, state, updateState, showToast }) {
  const tapBtn = root.querySelector('#btn-tasbih-tap');
  tapBtn?.addEventListener('click', () => {
    const isFatimah = state.tasbih.activePresetId === 'fatimah';
    const target = isFatimah ? 100 : state.tasbih.target;
    const nextRaw = state.tasbih.count + 1;
    const completedCycle = target > 0 && nextRaw >= target;

    if (state.tasbih.sound) {
      alarmEngine.playTasbihClick(completedCycle || (isFatimah && (nextRaw === 33 || nextRaw === 66)));
    }
    if (state.tasbih.vibrate) buzz(completedCycle);

    reaction = completedCycle ? 'cheer' : 'hop';
    updateState((s) => { applyTasbihTap(s.tasbih); });

    if (completedCycle) {
      showToast('MashaAllah! Completed dhikr set.');
    }
  });

  root.querySelector('#btn-tasbih-undo')?.addEventListener('click', () => {
    if (state.tasbih.count <= 0) return;
    updateState((s) => {
      s.tasbih.count = Math.max(0, s.tasbih.count - 1);
      s.tasbih.todayCount = Math.max(0, s.tasbih.todayCount - 1);
      s.tasbih.totalCount = Math.max(0, s.tasbih.totalCount - 1);
    });
  });

  root.querySelector('#btn-tasbih-reset')?.addEventListener('click', () => {
    updateState((s) => { s.tasbih.count = 0; });
    showToast('Counter reset to 0');
  });

  root.querySelector('#tasbih-target-select')?.addEventListener('change', (e) => {
    updateState((s) => {
      s.tasbih.target = Number(e.target.value);
      s.tasbih.count = 0;
    });
  });

  root.querySelector('#tasbih-sound-toggle')?.addEventListener('change', (e) => {
    if (e.target.checked) alarmEngine.ensureAudioContext();
    updateState((s) => { s.tasbih.sound = e.target.checked; });
  });

  root.querySelector('#tasbih-vibrate-toggle')?.addEventListener('change', (e) => {
    // lets you feel that it works
    if (e.target.checked) buzz(false, () => showToast('This device cannot vibrate'));
    updateState((s) => { s.tasbih.vibrate = e.target.checked; });
  });

  root.querySelectorAll('[data-tasbih-preset]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const id = btn.dataset.tasbihPreset;
      const all = [...TASBIH_PRESETS, ...(state.tasbih.customPresets || [])];
      const chosen = all.find((p) => p.id === id);
      updateState((s) => {
        s.tasbih.activePresetId = id;
        s.tasbih.count = 0;
        if (chosen?.defaultTarget) s.tasbih.target = chosen.defaultTarget;
      });
    });
  });

  root.querySelector('#custom-dhikr-form')?.addEventListener('submit', (e) => {
    e.preventDefault();
    const label = root.querySelector('#custom-dhikr-label').value.trim();
    const arabic = root.querySelector('#custom-dhikr-arabic').value.trim();
    if (!label) return;
    const id = `custom-${Date.now()}`;
    updateState((s) => {
      s.tasbih.customPresets = [...(s.tasbih.customPresets || []), { id, label, arabic: arabic || label, meaning: 'Custom Dhikr', defaultTarget: 33 }];
      s.tasbih.activePresetId = id;
      s.tasbih.count = 0;
      s.tasbih.target = 33;
    });
    showToast(`Added "${label}" preset`);
  });
}
