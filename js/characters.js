/**
 * Original girl and boy companions drawn as inline SVG.
 * Pure string functions (no DOM) so they can be tested in Node.
 * Front view: idle, wave, cheer, takbir, qiyam, itidal, salam-right, salam-left.
 * Side view (facing right): ruku, sujud, sit.
 */

export const COMPANIONS = {
  girl: { name: 'Ayesha', robe: '#1c856f', trim: '#e0b660', cover: '#d9728f', coverShade: '#bf5a78' },
  boy: { name: 'Mohammed', robe: '#d8c49a', trim: '#0f5c4d', cover: '#ffffff', coverShade: '#cfd8d5' }
};

const SKIN = '#f2c29b';
const DARK = '#3a2a22';

export const FRONT_POSES = ['idle', 'wave', 'cheer', 'takbir', 'qiyam', 'itidal', 'salam-right', 'salam-left'];
export const SIDE_POSES = ['ruku', 'sujud', 'sit'];
export const POSES = [...FRONT_POSES, ...SIDE_POSES];

// Walkthrough step number -> figure(s) shown for that step
export const STEP_POSES = {
  1: [['takbir', 'Takbir'], ['qiyam', 'Then fold hands']],
  2: [['qiyam', 'Stand and recite']],
  3: [['ruku', 'Ruku']],
  4: [['itidal', 'Stand upright']],
  5: [['sujud', 'Sujud']],
  6: [['sit', 'Sit'], ['sujud', 'Then sujud']],
  7: [['sit', 'Sit']],
  8: [['salam-right', 'First right'], ['salam-left', 'Then left']]
};

export function normalizeCompanion(value) {
  return value === 'boy' ? 'boy' : 'girl';
}

const limb = (d, color, width = 15) =>
  `<path d="${d}" fill="none" stroke="${color}" stroke-width="${width}" stroke-linecap="round" stroke-linejoin="round"/>`;

const hand = (x, y) => `<circle cx="${x}" cy="${y}" r="7.5" fill="${SKIN}"/>`;

// Each arm: [path, handX, handY]. "L"/"R" are the viewer's left and right,
// so the viewer's left arm is the character's right arm.
const ARMS = {
  down: { L: ['M76 112 Q60 134 62 158', 62, 160], R: ['M124 112 Q140 134 138 158', 138, 160] },
  takbir: { L: ['M76 114 Q42 126 54 80', 54, 76], R: ['M124 114 Q158 126 146 80', 146, 76] },
  folded: { L: ['M76 112 Q58 132 106 121', 109, 120], R: ['M124 112 Q142 134 94 123', 91, 122] },
  cheer: { L: ['M76 112 Q48 104 40 66', 39, 62], R: ['M124 112 Q152 104 160 66', 161, 62] },
  wave: { R: ['M124 112 Q158 114 156 80', 156, 76] }
};

function frontArms(pose, robe) {
  let left = ARMS.down.L;
  let right = ARMS.down.R;
  if (pose === 'takbir') ({ L: left, R: right } = ARMS.takbir);
  if (pose === 'qiyam') ({ L: left, R: right } = ARMS.folded);
  if (pose === 'cheer') ({ L: left, R: right } = ARMS.cheer);
  if (pose === 'wave') right = ARMS.wave.R;

  const arm = ([d, x, y], cls) =>
    `<g class="${cls}">${limb(d, '#00000040', 18)}${limb(d, robe)}${hand(x, y)}</g>`;
  // Viewer's left arm is drawn last so the right hand rests over the left.
  return arm(right, pose === 'wave' ? 'nc-arm nc-arm-wave' : 'nc-arm') + arm(left, 'nc-arm');
}

function frontFigure(who, pose) {
  const c = COMPANIONS[who];
  const turn = pose === 'salam-right' ? -15 : pose === 'salam-left' ? 15 : 0;

  const headBack =
    who === 'girl'
      ? `<path d="M100 24 C66 24 56 52 60 80 C62 100 52 112 56 122 Q100 140 144 122 C148 112 138 100 140 80 C144 52 134 24 100 24Z" fill="${c.cover}"/>`
      : `<circle cx="73" cy="70" r="7" fill="${SKIN}"/><circle cx="127" cy="70" r="7" fill="${SKIN}"/>`;

  const faceShape = `<ellipse cx="${100 + turn * 0.3}" cy="70" rx="${who === 'girl' ? 26 : 28}" ry="29" fill="${SKIN}"/>`;

  const headTop =
    who === 'girl'
      ? `<path d="M74 60 Q82 40 100 40 Q118 40 126 60 Q112 49 100 49 Q88 49 74 60Z" fill="${c.coverShade}"/>`
      : `<path d="M72 62 Q72 40 100 40 Q128 40 128 62 Q115 50 100 52 Q85 50 72 62Z" fill="${DARK}"/>
         <path d="M74 50 Q76 27 100 27 Q124 27 126 50 Q100 41 74 50Z" fill="${c.cover}" stroke="${c.coverShade}" stroke-width="2"/>`;

  const face = `
    <g transform="translate(${turn} 0)">
      <g class="nc-eyes"><circle cx="90" cy="70" r="3.6" fill="${DARK}"/><circle cx="110" cy="70" r="3.6" fill="${DARK}"/></g>
      <path d="M92 83 Q100 ${pose === 'cheer' ? 93 : 89} 108 83" fill="none" stroke="${DARK}" stroke-width="2.6" stroke-linecap="round"/>
      <circle cx="83" cy="81" r="4.5" fill="#ef8f86" opacity="0.55"/><circle cx="117" cy="81" r="4.5" fill="#ef8f86" opacity="0.55"/>
    </g>`;

  const headAndFace = `<g class="nc-head">${headBack}${faceShape}${headTop}${face}</g>`;

  if (pose === 'salam-right' || pose === 'salam-left') {
    // Kneeling on the heels, seen from the front: knees together and pointing forward
    const thigh = (x) => limb(`M${x} 166 L${x} 190`, '#00000040', 29) + limb(`M${x} 166 L${x} 190`, c.robe, 26);
    const arm = (d) => limb(d, '#00000040', 16) + limb(d, c.robe, 13);
    return `
      <ellipse cx="72" cy="200" rx="10" ry="5" fill="${DARK}"/><ellipse cx="128" cy="200" rx="10" ry="5" fill="${DARK}"/>
      <path d="M80 136 Q100 128 120 136 L130 200 Q100 206 70 200 Z" fill="${c.robe}"/>
      ${thigh(86)}${thigh(114)}
      <g transform="translate(0 34)">${headAndFace}</g>
      ${arm('M124 146 Q140 164 116 182')}${hand(114, 184)}
      ${arm('M76 146 Q60 164 84 182')}${hand(86, 184)}`;
  }

  return `
    <ellipse cx="86" cy="203" rx="12" ry="6" fill="${DARK}"/>
    <ellipse cx="114" cy="203" rx="12" ry="6" fill="${DARK}"/>
    <path d="M80 102 Q100 94 120 102 L${who === 'girl' ? '142 196 Q100 206 58 196' : '132 198 Q100 204 68 198'} Z" fill="${c.robe}"/>
    <path d="M100 ${who === 'girl' ? 120 : 108} L100 ${who === 'girl' ? 196 : 150}" stroke="${c.trim}" stroke-width="3" stroke-linecap="round"/>
    ${headAndFace}
    ${frontArms(pose, c.robe)}`;
}

// Profile head facing right, centred on (0,0)
function sideHead(who, x, y, angle) {
  const c = COMPANIONS[who];
  const parts =
    who === 'girl'
      ? `<circle r="21" fill="${c.cover}"/><ellipse cx="7" cy="2" rx="13" ry="15" fill="${SKIN}"/>`
      : `<circle r="18" fill="${SKIN}"/>
         <path d="M-18 4 Q-20 -18 2 -18 Q14 -18 17 -8 Q2 -10 -5 -2 Q-8 8 -18 4Z" fill="${DARK}"/>
         <path d="M-17 -8 Q-12 -25 3 -23 Q15 -22 17 -10 Q0 -15 -17 -8Z" fill="${c.cover}" stroke="${c.coverShade}" stroke-width="2"/>`;
  return `
    <g transform="translate(${x} ${y}) rotate(${angle})">
      ${parts}
      <circle cx="10" cy="0" r="2.8" fill="${DARK}"/>
      <path d="M9 9 Q13 11 16 8" fill="none" stroke="${DARK}" stroke-width="2" stroke-linecap="round"/>
    </g>`;
}

const foot = (x, y) => `<ellipse cx="${x}" cy="${y}" rx="11" ry="6" fill="${DARK}"/>`;

function sideFigure(who, pose) {
  const c = COMPANIONS[who];
  // Far limbs are slightly darker so the near limbs read clearly
  const far = who === 'girl' ? '#156a58' : '#bda97f';

  if (pose === 'ruku') {
    return `
      ${foot(84, 199)}
      ${limb('M80 196 L80 128', c.robe, 26)}
      ${limb('M80 124 L134 124', c.robe, 32)}
      ${sideHead(who, 163, 122, 30)}
      ${limb('M130 130 L86 161', far, 13)}
      ${hand(84, 163)}`;
  }

  if (pose === 'sujud') {
    return `
      ${foot(46, 199)}
      ${limb('M50 196 L94 194', far, 16)}
      ${limb('M94 192 L76 154', c.robe, 26)}
      ${limb('M76 152 L132 176', c.robe, 32)}
      ${sideHead(who, 160, who === 'girl' ? 184 : 187, 118)}
      ${limb('M130 176 L122 190 L142 199', far, 12)}
      <ellipse cx="148" cy="201" rx="9" ry="4.5" fill="${SKIN}"/>`;
  }

  // sit (between prostrations and Tashahhud)
  return `
    ${foot(56, 199)}
    ${limb('M62 196 L126 196', far, 16)}
    ${limb('M78 182 L128 188', c.robe, 24)}
    ${limb('M80 178 L88 122', c.robe, 32)}
    ${sideHead(who, 92, 92, 0)}
    ${limb('M90 126 L98 158 L122 176', far, 12)}
    ${hand(125, 177)}`;
}

/** Returns an SVG string for one companion in one pose. */
export function characterSvg(companion, pose = 'idle', { className = '' } = {}) {
  const who = normalizeCompanion(companion);
  const safePose = POSES.includes(pose) ? pose : 'idle';
  const side = SIDE_POSES.includes(safePose);
  const label = `${COMPANIONS[who].name}, ${safePose.replace('-', ' ')}`;

  return `<svg class="nc nc-${who} nc-pose-${safePose} ${className}" viewBox="0 0 200 215" role="img" aria-label="${label}">
    <ellipse cx="100" cy="207" rx="${side ? 82 : 52}" ry="5" fill="#000" opacity="0.12"/>
    <g class="nc-body">${side ? sideFigure(who, safePose) : frontFigure(who, safePose)}</g>
  </svg>`;
}

/** Figures for one walkthrough step. */
export function postureFigures(companion, stepNumber) {
  const figures = STEP_POSES[stepNumber] || STEP_POSES[2];
  return `<div class="posture-row">
    ${figures
      .map(
        ([pose, caption]) =>
          `<figure class="posture-figure">${characterSvg(companion, pose)}<figcaption>${caption}</figcaption></figure>`
      )
      .join('')}
  </div>`;
}

export function scenePeriod(prayerKey) {
  if (prayerKey === 'fajr') return 'dawn';
  if (prayerKey === 'sunrise' || prayerKey === 'dhuhr' || prayerKey === 'asr') return 'day';
  if (prayerKey === 'maghrib') return 'sunset';
  return 'night';
}
