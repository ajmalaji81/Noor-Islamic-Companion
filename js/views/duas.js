import { DUA_CATEGORIES, DUAS } from '../data/duas.js';
import { escapeHtml } from './home.js';
import { reciteButton, bindReciteButtons } from '../recite.js';

let activeCategory = 'All';
let searchQuery = '';
let favoritesOnly = false;

export function renderDuasView({ state }) {
  const favSet = new Set(state.favorites.duas || []);
  const filtered = DUAS.filter((d) => {
    if (activeCategory !== 'All' && d.category !== activeCategory) return false;
    if (favoritesOnly && !favSet.has(d.id)) return false;
    if (searchQuery) {
      const q = searchQuery.toLowerCase();
      return (
        d.title.toLowerCase().includes(q) ||
        d.english.toLowerCase().includes(q) ||
        d.transliteration.toLowerCase().includes(q) ||
        d.category.toLowerCase().includes(q)
      );
    }
    return true;
  });

  return `
    <div class="view-stack">
      <div class="section-header-bar">
        <div>
          <span class="eyebrow">Hisn al-Muslim & Quranic Supplications</span>
          <h2>Authentic Duas</h2>
        </div>
        <button class="btn btn-soft ${favoritesOnly ? 'is-active' : ''}" id="btn-dua-favs">
          ★ Favorites (${favSet.size})
        </button>
      </div>

      <div class="card filter-toolbar">
        <input
          type="text"
          id="dua-search-input"
          class="input-control"
          placeholder="Search duas by keyword, topic, or translation..."
          value="${escapeHtml(searchQuery)}"
        />
        <div class="chip-row">
          ${DUA_CATEGORIES.map(
            (cat) => `
            <button class="filter-pill ${activeCategory === cat ? 'is-active' : ''}" data-dua-cat="${escapeHtml(cat)}">
              ${escapeHtml(cat)}
            </button>`
          ).join('')}
        </div>
      </div>

      ${
        !filtered.length
          ? `<div class="card empty-state">No duas match your filter. Try clearing search or category.</div>`
          : `<div class="duas-grid">
              ${filtered
                .map((d) => {
                  const isFav = favSet.has(d.id);
                  return `
                    <article class="card dua-card">
                      <div class="card-header">
                        <div>
                          <span class="eyebrow">${escapeHtml(d.category)}</span>
                          <h3>${escapeHtml(d.title)}</h3>
                        </div>
                        <div class="ayah-actions">
                          <button class="icon-mini-btn ${isFav ? 'is-on' : ''}" data-fav-dua="${d.id}" title="Save favorite">
                            ${isFav ? '★' : '☆'}
                          </button>
                          <button class="icon-mini-btn" data-copy-dua="${d.id}" title="Copy Dua">📋</button>
                        </div>
                      </div>
                      <p class="dua-arabic" dir="rtl">${escapeHtml(d.arabic)}</p>
                      <p class="ayah-translit">${escapeHtml(d.transliteration)}</p>
                      <p class="dua-english">${escapeHtml(d.english)}</p>
                      <div class="card-footer-row">
                        <span class="source-pill">${escapeHtml(d.source)}</span>
                        ${reciteButton(d.id)}
                      </div>
                    </article>
                  `;
                })
                .join('')}
            </div>`
      }
    </div>
  `;
}

export function bindDuasEvents({ root, updateState, rerender, showToast }) {
  bindReciteButtons(root, showToast);
  const input = root.querySelector('#dua-search-input');
  input?.addEventListener('input', (e) => {
    searchQuery = e.target.value;
    const pos = e.target.selectionStart;
    rerender();
    const el = document.querySelector('#dua-search-input');
    if (el) {
      el.focus();
      el.setSelectionRange(pos, pos);
    }
  });

  root.querySelectorAll('[data-dua-cat]').forEach((btn) => {
    btn.addEventListener('click', () => {
      activeCategory = btn.dataset.duaCat;
      rerender();
    });
  });

  root.querySelector('#btn-dua-favs')?.addEventListener('click', () => {
    favoritesOnly = !favoritesOnly;
    rerender();
  });

  root.querySelectorAll('[data-fav-dua]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const id = btn.dataset.favDua;
      updateState((s) => {
        const idx = s.favorites.duas.indexOf(id);
        if (idx >= 0) s.favorites.duas.splice(idx, 1);
        else s.favorites.duas.push(id);
      });
    });
  });

  root.querySelectorAll('[data-copy-dua]').forEach((btn) => {
    btn.addEventListener('click', async () => {
      const dua = DUAS.find((d) => d.id === btn.dataset.copyDua);
      if (!dua) return;
      const text = `${dua.title}\n${dua.arabic}\n${dua.transliteration}\n"${dua.english}"\n— ${dua.source}`;
      try {
        await navigator.clipboard.writeText(text);
        showToast('Dua copied to clipboard');
      } catch {
        showToast('Copy failed');
      }
    });
  });
}
