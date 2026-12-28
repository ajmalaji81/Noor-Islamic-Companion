import { translitFor, translitScript } from '../translit.js';
import { APK_URL, checkForUpdate } from '../update.js';
import { renderPrayersView, bindPrayersEvents } from './prayers.js';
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

const WIDGETS = [
  ['next', 'Next Prayer', 'Name, time and countdown'],
  ['day', "Today's Prayers", 'All five times'],
  ['quote', 'Daily Quote', 'Arabic with English'],
  ['mini', 'Small Compass', 'One-cell Qibla dial'],
  ['tasbih', 'Tasbih Counter', 'Tap to count'],
  ['qibla', 'Qibla', 'Tap for a 30 second live compass']
];

// sections that are open stay open when the screen is redrawn
const openFolds = new Set();
export const openSettingsSection = (id) => openFolds.add(id);
export const closeSettingsSections = () => openFolds.clear();

const fold = (id, title, note, body) => `<details class="settings-fold" data-fold="${id}" ${openFolds.has(id) ? 'open' : ''}>
        <summary class="card"><span><strong>${title}</strong><small class="muted-text">${note}</small></span></summary>
        ${body}
      </details>`;

const WIDGET_COLOURS = [['green', 'Green'], ['translucent', 'Translucent'], ['dark', 'Transparent black']];
const widgetColour = (state, id) => state.widgetColours?.[id] || 'green';

const TRANSLIT_SCREENS = [['quran', 'Quran'], ['duas', 'Duas'], ['prayer', 'Rakat & Salah']];

const TEXT_SIZES = [
  ['quotes', 'Quotes', 'arabic-quote'],
  ['tasbih', 'Tasbih', 'tasbih-arabic'],
  ['duas', 'Duas', 'dua-arabic']
];

export function renderSettingsView(ctx) {
  const { state } = ctx;
  const q = state.quran;
  const color = q.highlightColor || '#0e7a65';
  const isTamil = q.translationEdition === TAMIL_EDITION;
  return `
    <div class="view-stack">
      <div class="section-header-bar"><div><h2>Settings</h2></div></div>

      ${fold('language', '🌐 Language / மொழி', 'English or Tamil', `<section class="card settings-card">
        <label class="settings-row">
          <span>App language</span>
          <select id="app-language-select" class="input-control compact" data-no-translate>
            <option value="en" ${state.appLanguage === 'ta' ? '' : 'selected'}>English</option>
            <option value="ta" ${state.appLanguage === 'ta' ? 'selected' : ''}>தமிழ்</option>
          </select>
        </label>
      </section>`)}

      ${fold('prayers', '⏰ Prayer &amp; Alarm', 'Prayer times, adhan and location', renderPrayersView(ctx))}

      ${fold('quran', '📖 Quran Settings', 'Translation, Arabic size and colours', `<section class="card settings-card">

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

        <div class="settings-row">
          <span>Colour while playing</span>
          <span class="inline-actions">
            ${[['colorArabic', 'Arabic'], ['colorTranslit', 'Transliteration'], ['colorTranslation', 'Translation']]
              .map(([key, label]) => `<label class="switch-label compact"><input type="checkbox" data-colour-text="${key}" ${q[key] !== false ? 'checked' : ''} /><span>${label}</span></label>`)
              .join('')}
          </span>
        </div>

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
      </section>`)}

      ${fold('translit', '🔤 Transliteration letters', 'English or Tamil, for each screen', `<section class="card settings-card">
        ${TRANSLIT_SCREENS.map(([key, label]) => `<label class="settings-row">
          <span>${label}</span>
          <select class="input-control compact" data-translit="${key}">
            <option value="en" ${translitScript(state, key) === 'en' ? 'selected' : ''}>English</option>
            <option value="ta" ${translitScript(state, key) === 'ta' ? 'selected' : ''}>தமிழ்</option>
          </select>
        </label>
        <p class="ayah-translit">${escapeHtml(translitFor(state, key, 'بِسْمِ ٱللَّهِ ٱلرَّحْمَٰنِ ٱلرَّحِيمِ', 'Bismillaahir Rahmaanir Raheem'))}</p>`).join('')}
        <p class="muted-text">Tamil letters cannot show every Arabic sound. Follow the recitation for the exact pronunciation.</p>
      </section>`)}

      ${fold('text', '🔠 Arabic text size & colour', 'Quotes, Tasbih and Duas', `<section class="card settings-card">
        ${TEXT_SIZES.map(([key, label, cls]) => {
          const size = state.textSize?.[key] || 100;
          return `<label class="settings-row">
            <span>${label} <small class="muted-text">${size}%</small></span>
            <input type="range" data-text-size="${key}" min="80" max="200" step="10" value="${size}" />
          </label>
          <div class="settings-row">
            <span>${label} colour</span>
            <div class="color-swatches" role="group" aria-label="${label} Arabic colour">
              <button type="button" class="filter-pill ${state.textColor?.[key] ? '' : 'is-active'}" data-text-colour="${key}" data-value="">Default</button>
              ${HIGHLIGHT_COLORS.map(
                (c) => `<button type="button" class="color-swatch ${state.textColor?.[key] === c.id ? 'is-active' : ''}" data-text-colour="${key}" data-value="${c.id}" style="background:${c.id}" title="${c.name}" aria-label="${c.name}"></button>`
              ).join('')}
              <input type="color" class="color-picker-input" data-text-picker="${key}" value="${escapeHtml(state.textColor?.[key] || '#0e7a65')}" aria-label="Custom ${label} colour" />
            </div>
          </div>
          <p class="${cls} settings-preview" dir="rtl">سُبْحَانَ اللَّهِ</p>`;
        }).join('')}
      </section>`)}

      ${
        globalThis.Capacitor?.Plugins?.NoorMedia?.pinWidget
          ? fold('widgets', '🧩 Home screen widgets', 'See them and add them', `<section class="card settings-card">
        <p class="muted-text">Pick a colour, then add the widget. You can also pick the colour on the phone: it asks when you add a widget from the home screen, and on many phones when you long-press a widget and choose its settings.</p>
        <div class="widget-gallery">
          ${WIDGETS.map(([id, name, note]) => `<figure>
            <div class="widget-wall"><img class="widget-shot bg-${widgetColour(state, id)}" src="icons/widgets/${id}-bare.png" alt="${name} widget example" /></div>
            <figcaption><strong>${name}</strong><small class="muted-text">${note}</small></figcaption>
            <select class="input-control compact" data-widget-colour="${id}" aria-label="${name} background colour">
              ${WIDGET_COLOURS.map(([value, label]) => `<option value="${value}" ${widgetColour(state, id) === value ? 'selected' : ''}>${label}</option>`).join('')}
            </select>
            <button type="button" class="btn btn-soft btn-sm" data-pin-widget="${id}">Add to home screen</button>
          </figure>`).join('')}
        </div>
        <p class="muted-text">Pictures show sample information.</p>
      </section>`)
          : ''
      }

      ${fold('update', '⬇ Get the latest app', 'Download or share the Android app', `<section class="card settings-card">
        <div class="inline-actions">
          <button type="button" class="btn btn-soft btn-sm" id="btn-check-update">Check for update</button>
          <a class="btn btn-primary btn-sm" href="${APK_URL}" target="_blank" rel="noopener noreferrer">Download latest APK</a>
          <button type="button" class="btn btn-soft btn-sm" id="btn-share-app">Copy download link</button>
        </div>
        <p class="muted-text" id="update-status" aria-live="polite"></p>
      </section>`)}

      <p class="app-version">Noor • Version ${APP_VERSION}</p>
    </div>
  `;
}

export function bindSettingsEvents(ctx) {
  const { root, updateState } = ctx;
  root.querySelectorAll('[data-fold]').forEach((el) => {
    el.addEventListener('toggle', () => (el.open ? openFolds.add(el.dataset.fold) : openFolds.delete(el.dataset.fold)));
  });
  bindPrayersEvents(ctx);
  const status = root.querySelector('#update-status');
  root.querySelector('#btn-check-update').addEventListener('click', async () => {
    status.textContent = 'Checking…';
    status.textContent = await checkForUpdate();
  });
  root.querySelector('#btn-share-app').addEventListener('click', async () => {
    try {
      await navigator.clipboard.writeText(APK_URL);
      status.textContent = 'Link copied. Paste it into a message.';
    } catch {
      status.textContent = APK_URL;
    }
  });
  root.querySelectorAll('[data-translit]').forEach((select) => {
    select.addEventListener('change', () => updateState((s) => {
      s.translit = { ...s.translit, [select.dataset.translit]: select.value };
    }));
  });
  root.querySelector('#app-language-select').addEventListener('change', (e) => {
    const ta = e.target.value === 'ta';
    updateState((s) => {
      s.appLanguage = ta ? 'ta' : 'en';
      // the Quran translation follows; it can still be changed on its own
      if (ta && s.quran.translationEdition !== TAMIL_EDITION) {
        s.quran.englishEdition = s.quran.translationEdition;
        s.quran.translationEdition = TAMIL_EDITION;
      } else if (!ta && s.quran.translationEdition === TAMIL_EDITION) {
        s.quran.translationEdition = s.quran.englishEdition || 'en.sahih';
      }
    });
    location.reload();
  });
  root.querySelectorAll('[data-text-size]').forEach((slider) => {
    slider.addEventListener('change', () => updateState((s) => {
      s.textSize = { ...s.textSize, [slider.dataset.textSize]: Number(slider.value) };
    }));
  });
  root.querySelectorAll('[data-widget-colour]').forEach((select) => {
    select.addEventListener('change', () => updateState((s) => {
      s.widgetColours = { ...s.widgetColours, [select.dataset.widgetColour]: select.value };
    }));
  });
  const setTextColour = (key, value) => updateState((s) => { s.textColor = { ...s.textColor, [key]: value }; });
  root.querySelectorAll('[data-text-colour]').forEach((btn) => {
    btn.addEventListener('click', () => setTextColour(btn.dataset.textColour, btn.dataset.value));
  });
  root.querySelectorAll('[data-text-picker]').forEach((input) => {
    input.addEventListener('change', () => setTextColour(input.dataset.textPicker, input.value));
  });
  const on = (selector, event, handler) => root.querySelector(selector)?.addEventListener(event, handler);
  const set = (key, value) => updateState((s) => { s.quran[key] = value; });

  root.querySelectorAll('[data-pin-widget]').forEach((btn) => {
    btn.addEventListener('click', () => {
      globalThis.Capacitor.Plugins.NoorMedia.pinWidget({ name: btn.dataset.pinWidget, colour: widgetColour(ctx.state, btn.dataset.pinWidget) }).catch(() => {
        btn.textContent = 'Long-press your home screen → Widgets';
      });
    });
  });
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
  root.querySelectorAll('[data-colour-text]').forEach((box) => {
    box.addEventListener('change', () => set(box.dataset.colourText, box.checked));
  });
  on('#quran-highlight-style', 'change', (e) => set('highlightStyle', e.target.value === 'box' ? 'box' : 'text'));
  on('#quran-highlight-color', 'change', (e) => set('highlightColor', e.target.value));
  root.querySelectorAll('[data-hl-color]').forEach((btn) => {
    btn.addEventListener('click', () => set('highlightColor', btn.dataset.hlColor));
  });
}
