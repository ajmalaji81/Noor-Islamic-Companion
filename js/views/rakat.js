import { translitFor } from '../translit.js';
import { DAILY_RAKATS, SPECIAL_RAKATS, PRAYER_POSTURE_STEPS } from '../data/rakat.js';
import { escapeHtml } from './home.js';
import { postureFigures } from '../characters.js';
import { renderSalahView, bindSalahEvents } from './salah.js';

let activeTab = 'daily';
let simulatorPrayer = 'Fajr (2 Fard)';
let currentRakat = 1;
let currentStepIdx = 0;

const SIMULATOR_CONFIGS = {
  'Fajr (2 Fard)': 2,
  'Dhuhr / Asr / Isha (4 Fard)': 4,
  'Maghrib (3 Fard)': 3,
  'Sunnah / Nafl (2 Rakats)': 2
};

// Step indexes: 0 Takbir, 1 Recitation, 5 second Sujud, 6 Tashahhud, 7 Taslim
const needsTashahhud = (rakat, total) => rakat === 2 || rakat === total;

export function nextPosition({ rakat, step }, total) {
  const isFinal = rakat === total;
  if (step === 5) return needsTashahhud(rakat, total) ? { rakat, step: 6 } : { rakat: rakat + 1, step: 1 };
  if (step === 6) return isFinal ? { rakat, step: 7 } : { rakat: rakat + 1, step: 1 };
  return { rakat, step: Math.min(step + 1, PRAYER_POSTURE_STEPS.length - 1) };
}

export function prevPosition({ rakat, step }, total) {
  // Later rakats begin at Recitation, so go back to the end of the previous rakat
  if (rakat > 1 && step <= 1) {
    return { rakat: rakat - 1, step: needsTashahhud(rakat - 1, total) ? 6 : 5 };
  }
  // The final sitting follows the second Sujud
  return { rakat, step: Math.max(step - 1, 0) };
}

export function renderRakatView({ state }) {
  const totalRakats = SIMULATOR_CONFIGS[simulatorPrayer] || 2;
  const step = PRAYER_POSTURE_STEPS[currentStepIdx];

  return `
    <div class="view-stack">
      <div class="section-header-bar">
        <div>
          <span class="eyebrow">Salah Structure & Step-by-Step Guide</span>
          <h2>Rakat &amp; Salah</h2>
        </div>
        <div class="chip-row">
          <button class="filter-pill ${activeTab === 'daily' ? 'is-active' : ''}" data-rakat-tab="daily">5 Daily Prayers</button>
          <button class="filter-pill ${activeTab === 'special' ? 'is-active' : ''}" data-rakat-tab="special">Special Prayers</button>
          <button class="filter-pill ${activeTab === 'walkthrough' ? 'is-active' : ''}" data-rakat-tab="walkthrough">Step by Step: Cartoon</button>
          <button class="filter-pill ${activeTab === 'virtual' ? 'is-active' : ''}" data-rakat-tab="virtual">Step by Step: Virtual</button>
        </div>
      </div>

      ${
        activeTab === 'daily'
          ? `<div class="rakat-grid">
              ${DAILY_RAKATS.map(
                (p) => `
                <article class="card rakat-card">
                  <div class="card-header">
                    <div>
                      <h3>${escapeHtml(p.prayer)} <span class="arabic-inline">${escapeHtml(p.arabic)}</span></h3>
                      <small class="muted-text">${escapeHtml(p.timing)}</small>
                    </div>
                    <span class="source-pill">${escapeHtml(p.summary)}</span>
                  </div>
                  <div class="rakat-segments">
                    ${p.segments
                      .map(
                        (seg) => `
                      <div class="rakat-seg seg-${seg.type}">
                        <div class="rakat-seg-head">
                          <strong>${seg.count} ${seg.count === 1 ? 'Rakat' : 'Rakats'} — ${escapeHtml(seg.label)}</strong>
                          <span class="seg-badge">${seg.type.toUpperCase()}</span>
                        </div>
                        <p>${escapeHtml(seg.note)}</p>
                      </div>`
                      )
                      .join('')}
                  </div>
                </article>`
              ).join('')}
            </div>`
          : activeTab === 'special'
          ? `<div class="cards-grid">
              ${SPECIAL_RAKATS.map(
                (sp) => `
                <article class="card">
                  <div class="card-header">
                    <h3>${escapeHtml(sp.name)} <span class="arabic-inline">${escapeHtml(sp.arabic)}</span></h3>
                  </div>
                  <p class="pill-badge">${escapeHtml(sp.rakats)}</p>
                  <p class="body-copy">${escapeHtml(sp.description)}</p>
                </article>`
              ).join('')}
            </div>`
          : activeTab === 'virtual'
          ? renderSalahView({ state })
          : `<section class="card walkthrough-card">
              <div class="walkthrough-top">
                <label class="inline-control">
                  <span>Select Prayer:</span>
                  <select id="sim-prayer-select" class="input-control compact">
                    ${Object.keys(SIMULATOR_CONFIGS)
                      .map((k) => `<option value="${escapeHtml(k)}" ${simulatorPrayer === k ? 'selected' : ''}>${escapeHtml(k)}</option>`)
                      .join('')}
                  </select>
                </label>
                <div class="rakat-tracker">
                  ${Array.from({ length: totalRakats }, (_, idx) => {
                    const r = idx + 1;
                    return `<button class="rakat-pill ${r === currentRakat ? 'is-active' : r < currentRakat ? 'is-done' : ''}" data-pick-rakat="${r}">Rakat ${r}</button>`;
                  }).join('')}
                </div>
              </div>

              <div class="walkthrough-stage">
                <div class="step-counter">Rakat ${currentRakat} of ${totalRakats} • Step ${step.step} of ${PRAYER_POSTURE_STEPS.length}</div>
                ${postureFigures(state.companion, step.step)}
                <h3>${escapeHtml(step.posture)} <span class="arabic-inline">${escapeHtml(step.arabicTitle)}</span></h3>
                <p class="ayah-arabic" dir="rtl" style="font-size:28px">${escapeHtml(step.arabic)}</p>
                <p class="ayah-translit">${escapeHtml(translitFor(state, 'prayer', step.arabic, step.transliteration))}</p>
                <p class="ayah-english">“${escapeHtml(step.english)}”</p>
                <p class="walkthrough-note">${escapeHtml(step.instruction)}</p>
              </div>

              <div class="walkthrough-nav">
                <button class="btn btn-soft" id="btn-step-prev" ${currentRakat === 1 && currentStepIdx === 0 ? 'disabled' : ''}>← Previous</button>
                <button class="btn btn-soft" id="btn-step-reset">Reset</button>
                <button class="btn btn-primary" id="btn-step-next">
                  ${currentRakat === totalRakats && currentStepIdx === PRAYER_POSTURE_STEPS.length - 1 ? 'Completed ✓' : 'Next Step →'}
                </button>
              </div>
            </section>`
      }
    </div>
  `;
}

export function bindRakatEvents(ctx) {
  const { root, rerender } = ctx;
  if (activeTab === 'virtual') bindSalahEvents(ctx);
  root.querySelectorAll('[data-rakat-tab]').forEach((btn) => {
    btn.addEventListener('click', () => {
      activeTab = btn.dataset.rakatTab;
      rerender();
    });
  });

  root.querySelector('#sim-prayer-select')?.addEventListener('change', (e) => {
    simulatorPrayer = e.target.value;
    currentRakat = 1;
    currentStepIdx = 0;
    rerender();
  });

  root.querySelectorAll('[data-pick-rakat]').forEach((btn) => {
    btn.addEventListener('click', () => {
      currentRakat = Number(btn.dataset.pickRakat);
      currentStepIdx = currentRakat === 1 ? 0 : 1;
      rerender();
    });
  });

  root.querySelector('#btn-step-prev')?.addEventListener('click', () => {
    const total = SIMULATOR_CONFIGS[simulatorPrayer] || 2;
    const pos = prevPosition({ rakat: currentRakat, step: currentStepIdx }, total);
    currentRakat = pos.rakat;
    currentStepIdx = pos.step;
    rerender();
  });

  root.querySelector('#btn-step-reset')?.addEventListener('click', () => {
    currentRakat = 1;
    currentStepIdx = 0;
    rerender();
  });

  root.querySelector('#btn-step-next')?.addEventListener('click', () => {
    const total = SIMULATOR_CONFIGS[simulatorPrayer] || 2;
    const pos = nextPosition({ rakat: currentRakat, step: currentStepIdx }, total);
    currentRakat = pos.rakat;
    currentStepIdx = pos.step;
    rerender();
  });
}
