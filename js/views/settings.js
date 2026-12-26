import { TAMIL_VERSION } from '../data/tamil-source.js';
import { escapeHtml } from './home.js';
import { APP_VERSION } from '../version.js';

const TRANSLATION_EDITIONS = [
  { id: 'en.sahih', name: 'Sahih International' },
  { id: 'en.asad', name: 'Muhammad Asad' },
  { id: 'en.yusufali', name: 'Abdullah Yusuf Ali' },
  { id: 'en.pickthall', name: 'Marmaduke Pickthall' }
];

const TAMIL_EDITION = 'ta.omar';

const HIGHLIGHT_COLORS = [
  { id: '#0e7a65', name: 'Emerald' },
  { id: '#c19036', name: 'Warm Gold' },
  { id: '#1d6fa5', name: 'Ocean Blue' },
  { id: '#a8445c', name: 'Soft Rose' },
  { id: '#6d4aff', name: 'Amethyst' }
];

export function renderSettingsView({ state }) {
  const q = state.quran;
  const color = q.highlightColor || '#0e7a65';
  const isTamil = q.translationEdition === TAMIL_EDITION;
  return `
    <div class="view-stack">
      <div class="section-header-bar"><div><h2>Settings</h2></div></div>

      <section class="card settings-card">
        <h3>Quran Settings</h3>

        <label class="settings-row">
          <span>Translation language</span>
          <select id="quran-language-select" class="input-control compact">
            <option value="en" ${isTamil ? '' : 'selected'}>English</option>
            <option value="ta" ${isTamil ? 'selected' : ''}>தமிழ் (Tamil)</option>
          </select>
        </label>
        ${isTamil ? `<p class="muted-text">Tamil translation and audio: Omar Sharif (abridged), from <a href="https://quranenc.com" target="_blank" rel="noopener">QuranEnc.com</a>, version ${TAMIL_VERSION}</p>` : ''}

        <label class="settings-row" ${isTamil ? 'style="display:none"' : ''}>
          <span>English translator</span>
          <select id="quran-edition-select" class="input-control compact">
            ${TRANSLATION_EDITIONS.map(
              (ed) => `<option value="${ed.id}" ${q.translationEdition === ed.id ? 'selected' : ''}>${escapeHtml(ed.name)}</option>`
            ).join('')}
          </select>
        </label>

        <label class="settings-row">
          <span>Arabic size</span>
          <input type="range" id="quran-font-slider" min="22" max="44" value="${q.arabicSize}" />
        </label>

        <label class="settings-row">
          <span>Show transliteration</span>
          <input type="checkbox" id="quran-translit-toggle" ${q.showTransliteration ? 'checked' : ''} />
        </label>

        <label class="settings-row">
          <span>Highlight style</span>
          <select id="quran-highlight-style" class="input-control compact">
            <option value="text" ${(q.highlightStyle || 'text') === 'text' ? 'selected' : ''}>Text Color Only</option>
            <option value="box" ${q.highlightStyle === 'box' ? 'selected' : ''}>Box Highlight</option>
          </select>
        </label>

        <div class="settings-row">
          <span>Highlight colour</span>
          <div class="color-swatches" role="group" aria-label="Word highlight colour">
            ${HIGHLIGHT_COLORS.map(
              (c) => `<button type="button" class="color-swatch ${color.toLowerCase() === c.id ? 'is-active' : ''}" data-hl-color="${c.id}" style="background:${c.id}" title="${c.name}" aria-label="${c.name}"></button>`
            ).join('')}
            <input type="color" id="quran-highlight-color" class="color-picker-input" value="${escapeHtml(color)}" aria-label="Custom highlight colour" />
          </div>
        </div>

        <p class="ayah-arabic settings-preview" id="settings-preview" dir="rtl" style="font-size:${q.arabicSize}px">
          بِسْمِ ٱللَّهِ <span style="color:${escapeHtml(color)}">ٱلرَّحْمَٰنِ</span> ٱلرَّحِيمِ
        </p>
      </section>

      <p class="app-version">Noor • Version ${APP_VERSION}</p>
    </div>
  `;
}

export function bindSettingsEvents({ root, updateState }) {
  const on = (selector, event, handler) => root.querySelector(selector)?.addEventListener(event, handler);
  const set = (key, value) => updateState((s) => { s.quran[key] = value; });

  on('#quran-language-select', 'change', (e) => {
    updateState((s) => {
      if (e.target.value === 'ta') {
        // remember the English translator for switching back
        s.quran.englishEdition = s.quran.translationEdition;
        s.quran.translationEdition = TAMIL_EDITION;
      } else {
        s.quran.translationEdition = s.quran.englishEdition || 'en.sahih';
      }
    });
  });
  on('#quran-edition-select', 'change', (e) => set('translationEdition', e.target.value));
  on('#quran-font-slider', 'input', (e) => { root.querySelector('#settings-preview').style.fontSize = `${e.target.value}px`; });
  on('#quran-font-slider', 'change', (e) => set('arabicSize', Number(e.target.value)));
  on('#quran-translit-toggle', 'change', (e) => set('showTransliteration', e.target.checked));
  on('#quran-highlight-style', 'change', (e) => set('highlightStyle', e.target.value === 'box' ? 'box' : 'text'));
  on('#quran-highlight-color', 'change', (e) => set('highlightColor', e.target.value));
  root.querySelectorAll('[data-hl-color]').forEach((btn) => {
    btn.addEventListener('click', () => set('highlightColor', btn.dataset.hlColor));
  });
}
