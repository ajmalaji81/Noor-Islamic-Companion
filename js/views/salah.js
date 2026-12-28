import { translitFor } from '../translit.js';
import { escapeHtml } from './home.js';
import { COMPANIONS, normalizeCompanion } from '../characters.js';
import { mediaFor } from '../data/salah-shots.js';
import { getStage3d } from '../salah3d.js';
import { POSES, FRONT_VIEW, SALAH_AUDIO, buildSalah, blendPose, posePath, stageSvg } from '../salah.js';
import { reciteButton, bindReciteButtons, registerRecitations, canRecite, startRecite, stopRecite, recitingId } from '../recite.js';

registerRecitations(SALAH_AUDIO);

const PRAYERS = [['Fajr', 2], ['Maghrib', 3], ['Dhuhr, Asr, Isha', 4]];
let rakats = 2;
let index = 0;
let playing = false;
let autoTimer = null;
let frame = null;
let view = 'angle';
let stage3d; // undefined while loading, null if 3D is not available
let viaTimer = null;
let manifest = null; // real clips/photos supplied by the app owner

export function renderSalahView({ state }) {
  const who = normalizeCompanion(state.companion);
  return `
    <div class="view-stack">
      <div class="section-header-bar">
        <div>
          <span class="eyebrow">Watch, listen and follow</span>
          <h2>Learn Salah</h2>
        </div>
        <div class="chip-row">
          ${PRAYERS.map(([name, n]) => `<button class="filter-pill ${rakats === n ? 'is-active' : ''}" data-salah-rakats="${n}">${name} (${n})</button>`).join('')}
        </div>
      </div>

      <section class="card salah-layout">
        <div class="salah-stage-box">
          <div id="salah-stage"></div>
          <div class="salah-controls">
            <input type="range" id="salah-step" min="1" max="${buildSalah(rakats).length}" value="${index + 1}" aria-label="Prayer step" />
            <div class="salah-buttons">
              <button class="btn btn-soft" data-salah-go="-1">← Back</button>
              <button class="btn btn-primary" id="salah-play">▶ Play prayer</button>
              <button class="btn btn-soft" data-salah-go="1">Next →</button>
            </div>
          </div>
          <div class="chip-row salah-picker" id="salah-views">
            ${[['side', 'Side'], ['angle', '3D'], ['front', 'Front']]
              .map(([id, text]) => `<button class="filter-pill ${view === id ? 'is-active' : ''}" data-salah-view="${id}">${text}</button>`)
              .join('')}
          </div>
          <div class="chip-row salah-picker">
            ${Object.entries(COMPANIONS)
              .map(([id, c]) => `<button class="filter-pill ${who === id ? 'is-active' : ''}" data-salah-who="${id}">${c.name}</button>`)
              .join('')}
          </div>
        </div>
        <div class="salah-info" id="salah-info" aria-live="polite"></div>
      </section>
    </div>`;
}

function infoHtml(steps, prefs) {
  const s = steps[index];
  return `
    <div class="step-counter">Rakat ${s.rakat} of ${rakats} • Step ${index + 1} of ${steps.length}</div>
    <h3>${escapeHtml(s.title)}</h3>
    <p class="walkthrough-note">${escapeHtml(s.note)}</p>
    ${
      s.arabic
        ? `<p class="salah-arabic" dir="rtl">${escapeHtml(s.arabic)}</p>
           ${s.repeat > 1 ? `<span class="source-pill">Say ${s.repeat} times</span>` : ''}
           <p class="ayah-translit">${escapeHtml(translitFor(prefs, 'prayer', s.arabic, s.transliteration))}</p>
           <p class="ayah-english">${escapeHtml(s.english)}</p>
           <div class="card-footer-row">${s.source ? `<span class="source-pill">${escapeHtml(s.source)}</span>` : '<span></span>'}${reciteButton(s.audioId)}</div>`
        : ''
    }`;
}

export function bindSalahEvents({ root, state, updateState, rerender, showToast }) {
  const stage = root.querySelector('#salah-stage');
  const info = root.querySelector('#salah-info');
  let steps = buildSalah(rakats);
  index = Math.min(index, steps.length - 1);
  let shown = null; // pose currently on screen
  let shownName = null;

  const pause = () => {
    playing = false;
    clearTimeout(autoTimer);
    stopRecite();
  };

  const draw = (name, pose) => {
    const s = steps[index];
    stage.innerHTML = stageSvg(state.companion, name, pose, { finger: s.title === 'Tashahhud' });
  };

  // A supplied clip or photo replaces the drawing for that posture
  const showMedia = (name, passing = false) => {
    const s = steps[index];
    const shot = !passing && s.title === 'Tashahhud' ? 'tashahhud' : name;
    const media = mediaFor(manifest, normalizeCompanion(state.companion), shot);
    // The 3D view buttons only apply to the drawn figure
    root.querySelector('#salah-views').hidden = Boolean(media) || stage3d === null;
    if (!media) return false;
    // Load the other pictures early so later steps change without a blank
    Object.values(manifest[normalizeCompanion(state.companion)]).forEach((file) => {
      if (!/\.(mp4|webm)$/i.test(file)) new Image().src = `media/salah/${normalizeCompanion(state.companion)}/${file}`;
    });
    // New picture or clip dissolves in over the one on screen
    const newest = [...stage.querySelectorAll('[data-media]')].at(-1);
    if (newest?.dataset.media !== media.url) {
      const el = document.createElement(media.video ? 'video' : 'img');
      el.dataset.media = media.url;
      if (media.video) Object.assign(el, { muted: true, autoplay: true, playsInline: true });
      else el.alt = s.title;
      el.onerror = () => {
        delete manifest[normalizeCompanion(state.companion)][shot];
        if (el.isConnected) animateTo(name);
      };
      el.src = media.url;
      // keep only the picture being replaced underneath
      stage.replaceChildren(...(newest ? [newest, el] : [el]));
      el.addEventListener('animationend', () => newest?.remove());
    }
    return true;
  };

  const animateTo = (name) => {
    cancelAnimationFrame(frame);
    clearTimeout(viaTimer);
    // Going down to the floor, or getting up, passes through the sitting picture
    const passesSitting = shownName && posePath(shownName, name).length > 2;
    const sitting = passesSitting && mediaFor(manifest, normalizeCompanion(state.companion), 'sit');
    if (sitting && !sitting.video && showMedia('sit', true)) {
      shownName = name; // the follow-up call must not detour again
      shown = POSES[name];
      viaTimer = setTimeout(() => stage.isConnected && animateTo(name), 650);
      return;
    }
    if (showMedia(name)) {
      shownName = name;
      shown = POSES[name];
      return;
    }
    // 3D when the device supports it; the flat drawing otherwise
    if (stage3d === undefined) return;
    if (stage3d) {
      const s = steps[index];
      const who = normalizeCompanion(state.companion);
      stage3d.show(stage, who, name, { finger: s.title === 'Tashahhud', label: `${COMPANIONS[who].name}: ${s.title}` });
      shownName = name;
      shown = POSES[name];
      return;
    }
    const still = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (still || !shownName || FRONT_VIEW[name] || FRONT_VIEW[shownName] || name === shownName) {
      shownName = name;
      shown = POSES[name];
      draw(name, shown);
      return;
    }
    const path = posePath(shownName, name).slice(1).map((n) => POSES[n]);
    shownName = name;
    let from = shown;
    let start = null;
    const tick = (now) => {
      if (!stage.isConnected) return;
      start ??= now;
      const t = Math.min(1, (now - start) / 800);
      shown = blendPose(from, path[0], t * t * (3 - 2 * t));
      draw(name, shown);
      if (t === 1) {
        from = path.shift();
        start = null;
      }
      if (path.length) frame = requestAnimationFrame(tick);
    };
    frame = requestAnimationFrame(tick);
  };

  // Wait for the recitation to finish, or give reading time when there is no sound
  const playStep = () => {
    const s = steps[index];
    const sound = s.audioId && canRecite(s.audioId);
    if (sound) startRecite(s.audioId, showToast);
    const readingMs = sound ? 1800 : Math.max(3500, (s.arabic?.length || 0) * 90 * s.repeat);
    const startedAt = Date.now();
    const wait = () => {
      if (!playing || !stage.isConnected) return pause();
      if ((sound && recitingId() === s.audioId) || Date.now() - startedAt < readingMs) {
        autoTimer = setTimeout(wait, 300);
      } else if (index < steps.length - 1) {
        go(index + 1);
        playStep();
      } else {
        pause();
        show();
      }
    };
    autoTimer = setTimeout(wait, 300);
  };

  const show = () => {
    info.innerHTML = infoHtml(steps, state);
    bindReciteButtons(info, showToast);
    // The controls stay under the picture, so only their state changes
    root.querySelector('[data-salah-go="-1"]').disabled = index === 0;
    root.querySelector('[data-salah-go="1"]').disabled = index === steps.length - 1;
    root.querySelector('#salah-play').textContent = playing ? '⏸ Pause' : '▶ Play prayer';
    root.querySelector('#salah-step').value = index + 1;
  };

  const go = (i) => {
    index = Math.max(0, Math.min(steps.length - 1, i));
    show();
    animateTo(steps[index].pose);
  };

  root.querySelectorAll('[data-salah-go]').forEach((btn) =>
    btn.addEventListener('click', () => {
      pause();
      go(index + Number(btn.dataset.salahGo));
    })
  );
  root.querySelector('#salah-play').addEventListener('click', () => {
    if (playing) {
      pause();
      show();
      return;
    }
    if (index === steps.length - 1) go(0);
    playing = true;
    show();
    playStep();
  });
  root.querySelector('#salah-step').addEventListener('input', (e) => {
    pause();
    go(Number(e.target.value) - 1);
  });

  root.querySelectorAll('[data-salah-rakats]').forEach((btn) =>
    btn.addEventListener('click', () => {
      pause();
      rakats = Number(btn.dataset.salahRakats);
      index = 0;
      rerender();
    })
  );
  root.querySelectorAll('[data-salah-who]').forEach((btn) =>
    btn.addEventListener('click', () => {
      pause();
      updateState((s) => { s.companion = btn.dataset.salahWho; });
    })
  );

  const viewBar = root.querySelector('#salah-views');
  viewBar.hidden = stage3d === null;
  viewBar.querySelectorAll('[data-salah-view]').forEach((btn) =>
    btn.addEventListener('click', () => {
      view = btn.dataset.salahView;
      stage3d?.setView(view);
      viewBar.querySelectorAll('[data-salah-view]').forEach((b) => b.classList.toggle('is-active', b === btn));
    })
  );

  playing = false;
  clearTimeout(autoTimer);
  go(index);

  if (stage3d === undefined) {
    getStage3d().then((loaded) => {
      stage3d = loaded;
      loaded?.setView(view);
      viewBar.hidden = !loaded;
      if (stage.isConnected) animateTo(steps[index].pose);
      else if (document.querySelector('#salah-stage')) rerender();
    });
  }

  if (manifest === null) {
    fetch('media/salah/manifest.json')
      .then((res) => (res.ok ? res.json() : {}))
      .catch(() => ({}))
      .then((data) => {
        manifest = data;
        if (stage.isConnected) animateTo(steps[index].pose);
      });
  }
}
