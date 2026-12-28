import { t as tr } from '../i18n.js';
import { INSPIRATION_QUOTES } from '../data/quotes.js';
import { escapeHtml, getQuoteOfTheDay } from './home.js';
import { reciteButton, bindReciteButtons } from '../recite.js';

let activeTopic = 'All';
let favoritesOnly = false;
let spotlightId = null;
let shareQuoteId = null;
let selectedNatureTheme = 'forest';

const NATURE_THEMES = [
  { id: 'forest', name: 'Misty Forest', badge: '🌲 Pine Mist' },
  { id: 'desert', name: 'Desert Sunset', badge: '🌅 Golden Dunes' },
  { id: 'lake', name: 'Mountain Lake', badge: '🏔️ Alpine Lake' },
  { id: 'night', name: 'Starry Night', badge: '🌙 Night Meadow' }
];

export function renderQuotesView({ state }) {
  const topics = ['All', ...new Set(INSPIRATION_QUOTES.map((q) => q.topic))];
  const favSet = new Set(state.favorites.quotes || []);
  const dailyQuote = getQuoteOfTheDay();
  const spotlight =
    (spotlightId && INSPIRATION_QUOTES.find((q) => q.id === spotlightId)) || dailyQuote;
  const shareQuote = shareQuoteId
    ? INSPIRATION_QUOTES.find((q) => q.id === shareQuoteId)
    : null;

  const list = INSPIRATION_QUOTES.filter((q) => {
    if (activeTopic !== 'All' && q.topic !== activeTopic) return false;
    if (favoritesOnly && !favSet.has(q.id)) return false;
    return true;
  });

  return `
    <div class="view-stack">
      <div class="section-header-bar">
        <div>
          <span class="eyebrow">Daily Quranic Verses & Hadith Wisdom</span>
          <h2>Inspiration Daily Quotes</h2>
        </div>
        <div class="inline-actions">
          <button class="btn btn-soft" id="btn-random-quote">✨ Inspire Me</button>
          <button class="btn btn-soft ${favoritesOnly ? 'is-active' : ''}" id="btn-quotes-favs">
            ★ Saved (${INSPIRATION_QUOTES.filter((q) => favSet.has(q.id)).length})
          </button>
        </div>
      </div>

      <section class="hero-card quote-hero">
        <div class="hero-pattern" aria-hidden="true"></div>
        <div class="card-header">
          <span class="pill-badge">
            ${spotlight.id === dailyQuote.id ? 'Today\'s Featured Reflection' : `Featured • ${escapeHtml(spotlight.topic)}`}
          </span>
          <div class="inline-actions">
            <button class="btn btn-soft btn-sm" data-fav-quote="${spotlight.id}">
              ${favSet.has(spotlight.id) ? '★ Saved' : '☆ Save'}
            </button>
            ${reciteButton(spotlight.id)}
            <button class="btn btn-soft btn-sm" data-copy-quote="${spotlight.id}">Copy</button>
            <button class="btn btn-whatsapp btn-sm" data-whatsapp-quote="${spotlight.id}">💬 WhatsApp</button>
          </div>
        </div>
        ${spotlight.arabic ? `<p class="arabic-quote-hero" dir="rtl">${escapeHtml(spotlight.arabic)}</p>` : ''}
        <blockquote class="hero-quote-text">“${escapeHtml(spotlight.text)}”</blockquote>
        <p class="hero-dates">— ${escapeHtml(spotlight.source)}</p>
      </section>

      <div class="card filter-toolbar">
        <div class="chip-row">
          ${topics
            .map(
              (topic) => `
              <button class="filter-pill ${activeTopic === topic ? 'is-active' : ''}" data-quote-topic="${escapeHtml(topic)}">
                ${escapeHtml(topic)}
              </button>`
            )
            .join('')}
        </div>
      </div>

      ${
        !list.length
          ? `<div class="card empty-state">No saved quotes in this topic yet.</div>`
          : `<div class="cards-grid">
              ${list
                .map((q) => {
                  const isFav = favSet.has(q.id);
                  return `
                    <article class="card quote-card">
                      <div class="card-header">
                        <span class="eyebrow">${escapeHtml(q.topic)}</span>
                        <div class="ayah-actions">
                          <button class="icon-mini-btn ${isFav ? 'is-on' : ''}" data-fav-quote="${q.id}" title="Save quote">
                            ${isFav ? '★' : '☆'}
                          </button>
                          <button class="icon-mini-btn" data-copy-quote="${q.id}" title="Copy quote">📋</button>
                        </div>
                      </div>
                      ${q.arabic ? `<p class="arabic-quote" dir="rtl">${escapeHtml(q.arabic)}</p>` : ''}
                      <p class="quote-text">“${escapeHtml(q.text)}”</p>
                      <div class="card-footer-row">
                        <span class="source-pill">${escapeHtml(q.source)}</span>
                        <div class="inline-actions">
                          ${reciteButton(q.id)}
                          <button class="btn btn-ghost btn-sm" data-focus-quote="${q.id}">Feature</button>
                          <button class="btn btn-whatsapp btn-sm" data-whatsapp-quote="${q.id}" title="Share to WhatsApp with Nature Background">
                            💬 WhatsApp
                          </button>
                        </div>
                      </div>
                    </article>
                  `;
                })
                .join('')}
            </div>`
      }
    </div>

    ${
      shareQuote
        ? `<div class="alarm-modal is-open" id="wa-share-modal" role="dialog" aria-modal="true" aria-labelledby="wa-modal-title">
            <div class="wa-modal-card">
              <div class="card-header">
                <div>
                  <span class="eyebrow">Share to WhatsApp • Nature Card</span>
                  <h3 id="wa-modal-title">Choose Nature Background</h3>
                </div>
                <button class="icon-mini-btn" id="btn-wa-close" aria-label="Close">✕</button>
              </div>

              <div class="chip-row wa-theme-row">
                ${NATURE_THEMES.map(
                  (t) => `
                  <button class="filter-pill ${selectedNatureTheme === t.id ? 'is-active' : ''}" data-nature-theme="${t.id}">
                    ${t.badge}
                  </button>`
                ).join('')}
              </div>

              <div class="wa-canvas-wrap">
                <canvas id="wa-nature-canvas" width="1080" height="1080" class="wa-nature-canvas"></canvas>
              </div>

              <div class="wa-share-actions">
                <button class="btn btn-whatsapp" id="btn-wa-open-link">💬 Send to WhatsApp</button>
                <button class="btn btn-primary" id="btn-wa-native-share">📤 Share Image Card</button>
                <button class="btn btn-soft" id="btn-wa-download">⬇ Download PNG</button>
              </div>
              <p class="muted-text wa-hint">
                "Send to WhatsApp" opens WhatsApp with the formatted quote. Use "Share Image Card" or "Download PNG" to send the Nature Background card on WhatsApp or Status.
              </p>
            </div>
          </div>`
        : ''
    }
  `;
}

export function bindQuotesEvents({ root, updateState, rerender, showToast }) {
  bindReciteButtons(root, showToast);
  root.querySelector('#btn-random-quote')?.addEventListener('click', () => {
    const idx = Math.floor(Math.random() * INSPIRATION_QUOTES.length);
    spotlightId = INSPIRATION_QUOTES[idx].id;
    rerender();
  });

  root.querySelector('#btn-quotes-favs')?.addEventListener('click', () => {
    favoritesOnly = !favoritesOnly;
    rerender();
  });

  root.querySelectorAll('[data-quote-topic]').forEach((btn) => {
    btn.addEventListener('click', () => {
      activeTopic = btn.dataset.quoteTopic;
      rerender();
    });
  });

  root.querySelectorAll('[data-focus-quote]').forEach((btn) => {
    btn.addEventListener('click', () => {
      spotlightId = btn.dataset.focusQuote;
      rerender();
    });
  });

  root.querySelectorAll('[data-fav-quote]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const id = btn.dataset.favQuote;
      updateState((s) => {
        const idx = s.favorites.quotes.indexOf(id);
        if (idx >= 0) s.favorites.quotes.splice(idx, 1);
        else s.favorites.quotes.push(id);
      });
    });
  });

  root.querySelectorAll('[data-copy-quote]').forEach((btn) => {
    btn.addEventListener('click', async () => {
      const q = INSPIRATION_QUOTES.find((item) => item.id === btn.dataset.copyQuote);
      if (!q) return;
      const text = formatQuoteMessage(q);
      try {
        await navigator.clipboard.writeText(text);
        showToast('Quote copied to clipboard');
      } catch {
        showToast('Unable to copy');
      }
    });
  });

  // Open WhatsApp Nature Share Modal
  root.querySelectorAll('[data-whatsapp-quote]').forEach((btn) => {
    btn.addEventListener('click', () => {
      shareQuoteId = btn.dataset.whatsappQuote;
      rerender();
    });
  });

  // Render canvas if modal is open
  const canvas = root.querySelector('#wa-nature-canvas');
  const shareQuote = shareQuoteId ? INSPIRATION_QUOTES.find((q) => q.id === shareQuoteId) : null;
  if (canvas && shareQuote) {
    drawNatureQuoteCard(canvas, shareQuote, selectedNatureTheme);
  }

  root.querySelector('#btn-wa-close')?.addEventListener('click', () => {
    shareQuoteId = null;
    rerender();
  });

  root.querySelector('#wa-share-modal')?.addEventListener('click', (e) => {
    if (e.target.id === 'wa-share-modal') {
      shareQuoteId = null;
      rerender();
    }
  });

  root.querySelectorAll('[data-nature-theme]').forEach((btn) => {
    btn.addEventListener('click', () => {
      selectedNatureTheme = btn.dataset.natureTheme;
      rerender();
    });
  });

  root.querySelector('#btn-wa-open-link')?.addEventListener('click', () => {
    if (!shareQuote) return;
    const msg = formatQuoteMessage(shareQuote);
    const url = `https://wa.me/?text=${encodeURIComponent(msg)}`;
    window.open(url, '_blank', 'noopener,noreferrer');
  });

  root.querySelector('#btn-wa-download')?.addEventListener('click', () => {
    if (!canvas || !shareQuote) return;
    const link = document.createElement('a');
    link.download = `noor-quote-${shareQuote.id}-${selectedNatureTheme}.png`;
    link.href = canvas.toDataURL('image/png');
    link.click();
    showToast('Nature quote card downloaded!');
  });

  root.querySelector('#btn-wa-native-share')?.addEventListener('click', async () => {
    if (!canvas || !shareQuote) return;
    const msg = formatQuoteMessage(shareQuote);
    try {
      const blob = await new Promise((resolve) => canvas.toBlob(resolve, 'image/png'));
      const file = blob ? new File([blob], `noor-quote-${shareQuote.id}.png`, { type: 'image/png' }) : null;
      if (file && navigator.canShare && navigator.canShare({ files: [file] })) {
        await navigator.share({
          title: 'Daily Islamic Inspiration',
          text: msg,
          files: [file]
        });
        return;
      }
      if (navigator.share) {
        await navigator.share({ title: 'Daily Islamic Inspiration', text: msg });
        return;
      }
    } catch (err) {
      if (err?.name === 'AbortError') return;
    }
    // Fallback if Web Share API with files isn't supported on this desktop browser
    const link = document.createElement('a');
    link.download = `noor-quote-${shareQuote.id}-${selectedNatureTheme}.png`;
    link.href = canvas.toDataURL('image/png');
    link.click();
    window.open(`https://wa.me/?text=${encodeURIComponent(msg)}`, '_blank', 'noopener,noreferrer');
    showToast('Downloaded Nature Card & opened WhatsApp — attach the PNG to send!');
  });
}

function formatQuoteMessage(q) {
  return `${q.arabic ? q.arabic + '\n\n' : ''}“${tr(q.text)}”\n— ${tr(q.source)}\n\n${tr('Shared via Noor Islamic Companion')} 🌙`;
}

/**
 * Draws a serene 1080x1080 nature-background Islamic quote card onto an HTML5 Canvas.
 */
function drawNatureQuoteCard(canvas, quote, themeId) {
  const ctx = canvas.getContext('2d');
  if (!ctx) return;
  const W = canvas.width;
  const H = canvas.height;

  ctx.clearRect(0, 0, W, H);

  // 1. Nature Sky & Backdrop
  if (themeId === 'desert') {
    const sky = ctx.createLinearGradient(0, 0, 0, H);
    sky.addColorStop(0, '#1f2344');
    sky.addColorStop(0.45, '#8c3d4b');
    sky.addColorStop(0.75, '#d97d48');
    sky.addColorStop(1, '#3a1f16');
    ctx.fillStyle = sky;
    ctx.fillRect(0, 0, W, H);

    // Sun glow & crescent
    const glow = ctx.createRadialGradient(W * 0.72, H * 0.34, 10, W * 0.72, H * 0.34, 280);
    glow.addColorStop(0, 'rgba(255, 221, 148, 0.7)');
    glow.addColorStop(1, 'rgba(255, 221, 148, 0)');
    ctx.fillStyle = glow;
    ctx.fillRect(0, 0, W, H);

    drawCrescent(ctx, W * 0.78, H * 0.22, 34, '#fde6a8');

    // Rolling desert dunes
    drawWaveLayer(ctx, W, H, 0.68, 42, 0.004, '#8a4829');
    drawWaveLayer(ctx, W, H, 0.78, 55, 0.0032, '#5e2e1a');
    drawWaveLayer(ctx, W, H, 0.87, 36, 0.005, '#3b1b10');
  } else if (themeId === 'lake') {
    const sky = ctx.createLinearGradient(0, 0, 0, H);
    sky.addColorStop(0, '#0f2938');
    sky.addColorStop(0.5, '#1d5669');
    sky.addColorStop(0.68, '#4f8f96');
    sky.addColorStop(1, '#0c232d');
    ctx.fillStyle = sky;
    ctx.fillRect(0, 0, W, H);

    // Soft clouds & moon glow
    drawCrescent(ctx, W * 0.22, H * 0.2, 30, '#e8f7f5');

    // Distant mountain peaks
    ctx.fillStyle = '#153a47';
    ctx.beginPath();
    ctx.moveTo(0, H * 0.68);
    ctx.lineTo(180, H * 0.48);
    ctx.lineTo(390, H * 0.62);
    ctx.lineTo(620, H * 0.43);
    ctx.lineTo(860, H * 0.6);
    ctx.lineTo(W, H * 0.5);
    ctx.lineTo(W, H);
    ctx.lineTo(0, H);
    ctx.closePath();
    ctx.fill();

    // Calm water surface shimmer
    const water = ctx.createLinearGradient(0, H * 0.68, 0, H);
    water.addColorStop(0, 'rgba(22, 66, 78, 0.85)');
    water.addColorStop(1, 'rgba(9, 26, 33, 0.96)');
    ctx.fillStyle = water;
    ctx.fillRect(0, H * 0.68, W, H * 0.32);

    ctx.strokeStyle = 'rgba(220, 250, 246, 0.22)';
    ctx.lineWidth = 2;
    for (let y = H * 0.72; y < H * 0.94; y += 22) {
      ctx.beginPath();
      ctx.moveTo(W * 0.18 + (y % 40), y);
      ctx.lineTo(W * 0.78 - (y % 30), y);
      ctx.stroke();
    }
  } else if (themeId === 'night') {
    const sky = ctx.createLinearGradient(0, 0, 0, H);
    sky.addColorStop(0, '#090d24');
    sky.addColorStop(0.55, '#132248');
    sky.addColorStop(1, '#08111f');
    ctx.fillStyle = sky;
    ctx.fillRect(0, 0, W, H);

    // Stars
    for (let i = 0; i < 65; i++) {
      const sx = ((i * 173) % (W - 60)) + 30;
      const sy = ((i * 251) % (H * 0.58)) + 30;
      const r = (i % 3) + 1;
      ctx.fillStyle = `rgba(255, 248, 220, ${0.35 + (i % 5) * 0.12})`;
      ctx.beginPath();
      ctx.arc(sx, sy, r, 0, Math.PI * 2);
      ctx.fill();
    }

    drawCrescent(ctx, W * 0.8, H * 0.2, 36, '#f6dfb0');
    drawWaveLayer(ctx, W, H, 0.74, 48, 0.004, '#0d1d33');
    drawWaveLayer(ctx, W, H, 0.84, 34, 0.0055, '#071222');
  } else {
    // Misty Pine Forest (default)
    const sky = ctx.createLinearGradient(0, 0, 0, H);
    sky.addColorStop(0, '#0b3830');
    sky.addColorStop(0.45, '#175b4d');
    sky.addColorStop(0.78, '#6ca38b');
    sky.addColorStop(1, '#0c2620');
    ctx.fillStyle = sky;
    ctx.fillRect(0, 0, W, H);

    // Morning sun rays glow
    const sun = ctx.createRadialGradient(W * 0.5, H * 0.26, 20, W * 0.5, H * 0.26, 460);
    sun.addColorStop(0, 'rgba(247, 229, 178, 0.48)');
    sun.addColorStop(1, 'rgba(247, 229, 178, 0)');
    ctx.fillStyle = sun;
    ctx.fillRect(0, 0, W, H);

    drawWaveLayer(ctx, W, H, 0.66, 34, 0.0042, 'rgba(18, 69, 58, 0.82)');
    drawWaveLayer(ctx, W, H, 0.76, 40, 0.005, 'rgba(13, 52, 44, 0.92)');
    drawPineRow(ctx, W, H, H * 0.86, '#09261f');
  }

  // 2. Soft dark scrim so quote text stays crisp & legible over any nature scene
  const scrim = ctx.createRadialGradient(W / 2, H / 2, 120, W / 2, H / 2, 620);
  scrim.addColorStop(0, 'rgba(7, 20, 17, 0.54)');
  scrim.addColorStop(1, 'rgba(7, 20, 17, 0.34)');
  ctx.fillStyle = scrim;
  ctx.fillRect(0, 0, W, H);

  // 3. Subtle decorative gold frame
  ctx.strokeStyle = 'rgba(244, 211, 140, 0.5)';
  ctx.lineWidth = 3;
  ctx.strokeRect(52, 52, W - 104, H - 104);
  ctx.strokeStyle = 'rgba(244, 211, 140, 0.22)';
  ctx.lineWidth = 1.5;
  ctx.strokeRect(66, 66, W - 132, H - 132);

  // 4. Topic Pill
  ctx.textAlign = 'center';
  ctx.fillStyle = '#f4d38c';
  ctx.font = '700 26px "Plus Jakarta Sans", system-ui, sans-serif';
  ctx.fillText(tr(quote.topic).toUpperCase(), W / 2, 145);

  // 5. Arabic + English Quote Typography
  let yCursor = 240;
  if (quote.arabic) {
    ctx.fillStyle = '#fde6ab';
    ctx.font = '400 50px "Amiri", "Traditional Arabic", serif';
    const arLines = wrapCanvasText(ctx, quote.arabic, W - 200);
    for (const line of arLines) {
      ctx.fillText(line, W / 2, yCursor);
      yCursor += 74;
    }
    yCursor += 28;
  } else {
    yCursor = 360;
  }

  ctx.fillStyle = '#ffffff';
  ctx.font = '600 40px "Plus Jakarta Sans", system-ui, sans-serif';
  const enLines = wrapCanvasText(ctx, `“${tr(quote.text)}”`, W - 190);
  for (const line of enLines) {
    ctx.fillText(line, W / 2, yCursor);
    yCursor += 56;
  }

  // 6. Source & Footer Watermark
  ctx.fillStyle = '#f4d38c';
  ctx.font = '600 28px "Plus Jakarta Sans", system-ui, sans-serif';
  ctx.fillText(`— ${tr(quote.source)}`, W / 2, Math.min(H - 170, yCursor + 36));

  ctx.fillStyle = 'rgba(255, 255, 255, 0.72)';
  ctx.font = '500 22px "Plus Jakarta Sans", system-ui, sans-serif';
  ctx.fillText(tr('Noor • Islamic Companion'), W / 2, H - 96);
}

function drawCrescent(ctx, cx, cy, r, color) {
  const size = Math.ceil(r * 3);
  const off = document.createElement('canvas');
  off.width = size;
  off.height = size;
  const octx = off.getContext('2d');
  if (!octx) return;
  const c = size / 2;
  octx.fillStyle = color;
  octx.beginPath();
  octx.arc(c, c, r, 0, Math.PI * 2);
  octx.fill();
  octx.globalCompositeOperation = 'destination-out';
  octx.beginPath();
  octx.arc(c + r * 0.36, c - r * 0.16, r * 0.85, 0, Math.PI * 2);
  octx.fill();
  ctx.drawImage(off, cx - c, cy - c);
}

function drawWaveLayer(ctx, W, H, yFrac, amp, freq, color) {
  ctx.fillStyle = color;
  ctx.beginPath();
  ctx.moveTo(0, H);
  for (let x = 0; x <= W; x += 20) {
    const y = H * yFrac + Math.sin(x * freq) * amp + Math.cos(x * freq * 0.5) * (amp * 0.4);
    ctx.lineTo(x, y);
  }
  ctx.lineTo(W, H);
  ctx.closePath();
  ctx.fill();
}

function drawPineRow(ctx, W, H, baseY, color) {
  ctx.fillStyle = color;
  ctx.fillRect(0, baseY, W, H - baseY);
  for (let x = 15; x < W + 40; x += 48) {
    const treeH = 70 + ((x * 37) % 85);
    ctx.beginPath();
    ctx.moveTo(x, baseY - treeH);
    ctx.lineTo(x - 28, baseY + 6);
    ctx.lineTo(x + 28, baseY + 6);
    ctx.closePath();
    ctx.fill();
  }
}

function wrapCanvasText(ctx, text, maxWidth) {
  const words = String(text || '').split(/\s+/);
  const lines = [];
  let current = '';
  for (const w of words) {
    const test = current ? `${current} ${w}` : w;
    if (ctx.measureText(test).width > maxWidth && current) {
      lines.push(current);
      current = w;
    } else {
      current = test;
    }
  }
  if (current) lines.push(current);
  return lines;
}
