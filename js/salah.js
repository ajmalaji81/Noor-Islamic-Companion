/**
 * The full prayer as a list of steps, and the jointed figure that performs it.
 * Pure functions (no DOM) so they can be tested in Node.
 */
import { SALAH_SURAHS } from './data/salah-surahs.js';
import { PRAYER_POSTURE_STEPS } from './data/rakat.js';
import { COMPANIONS, characterSvg, normalizeCompanion } from './characters.js';

export const FLOOR = 280;

// Side view, facing right. Each pose is a set of joint positions; `tilt` turns the head.
const feet = { toe: [160, 275], ankle: [138, 270] };
const stand = { ...feet, knee: [140, 214], hip: [138, 156], shoulder: [142, 92], head: [146, 54], tilt: 0, elbow: [140, 132], hand: [146, 170] };
const sit = { toe: [86, 276], ankle: [106, 268], knee: [176, 264], hip: [116, 240], shoulder: [122, 176], head: [126, 138], tilt: 0, elbow: [132, 218], hand: [166, 248] };

export const POSES = {
  stand,
  takbir: { ...stand, elbow: [174, 106], hand: [148, 60] },
  folded: { ...stand, elbow: [132, 130], hand: [168, 114] },
  ruku: { ...feet, knee: [134, 214], hip: [122, 158], shoulder: [188, 154], head: [224, 154], tilt: 25, elbow: [164, 184], hand: [138, 214] },
  kneel: { toe: [86, 276], ankle: [102, 266], knee: [160, 266], hip: [146, 208], shoulder: [154, 144], head: [160, 106], tilt: 5, elbow: [160, 184], hand: [178, 214] },
  sujud: { toe: [86, 276], ankle: [96, 260], knee: [146, 268], hip: [134, 212], shoulder: [192, 244], head: [228, 256], tilt: 115, elbow: [188, 262], hand: [214, 275] },
  sit
};

export const FRONT_VIEW = { 'salam-right': true, 'salam-left': true };

const WORDS = {
  takbir: ['اللَّهُ أَكْبَرُ', 'Allaahu akbar', 'Allah is the Greatest.'],
  thana: ['سُبْحَانَكَ اللَّهُمَّ وَبِحَمْدِكَ، وَتَبَارَكَ اسْمُكَ، وَتَعَالَى جَدُّكَ، وَلَا إِلَٰهَ غَيْرُكَ', 'Subhaanaka-llaahumma wa bihamdika, wa tabaarakasmuka, wa ta’aalaa jadduka, wa laa ilaaha ghayruk.', 'Glory and praise be to You, O Allah. Blessed is Your name, exalted is Your majesty, and there is no god but You.', 'Abu Dawud 775'],
  ruku: ['سُبْحَانَ رَبِّيَ الْعَظِيمِ', 'Subhaana rabbiyal-’azeem', 'Glory be to my Lord, the Almighty.'],
  rise: ['سَمِعَ اللَّهُ لِمَنْ حَمِدَهُ، رَبَّنَا وَلَكَ الْحَمْدُ', 'Sami’allaahu liman hamidah. Rabbanaa wa lakal-hamd.', 'Allah hears the one who praises Him. Our Lord, all praise is Yours.'],
  sujud: ['سُبْحَانَ رَبِّيَ الْأَعْلَى', 'Subhaana rabbiyal-a’laa', 'Glory be to my Lord, the Most High.'],
  between: ['رَبِّ اغْفِرْ لِي', 'Rabbi-ghfir lee', 'My Lord, forgive me.'],
  durood: ['اللَّهُمَّ صَلِّ عَلَى مُحَمَّدٍ وَعَلَى آلِ مُحَمَّدٍ، كَمَا صَلَّيْتَ عَلَى إِبْرَاهِيمَ وَعَلَى آلِ إِبْرَاهِيمَ، إِنَّكَ حَمِيدٌ مَجِيدٌ، اللَّهُمَّ بَارِكْ عَلَى مُحَمَّدٍ وَعَلَى آلِ مُحَمَّدٍ، كَمَا بَارَكْتَ عَلَى إِبْرَاهِيمَ وَعَلَى آلِ إِبْرَاهِيمَ، إِنَّكَ حَمِيدٌ مَجِيدٌ', 'Allaahumma salli ’alaa Muhammadin wa ’alaa aali Muhammad, kamaa sallayta ’alaa Ibraaheema wa ’alaa aali Ibraaheem, innaka hameedun majeed. Allaahumma baarik ’alaa Muhammadin wa ’alaa aali Muhammad, kamaa baarakta ’alaa Ibraaheema wa ’alaa aali Ibraaheem, innaka hameedun majeed.', 'O Allah, send prayers and blessings upon Muhammad and his family, as You did upon Ibrahim and his family. You are Praiseworthy, Glorious.', 'Sahih al-Bukhari 3370'],
  protect: ['اللَّهُمَّ إِنِّي أَعُوذُ بِكَ مِنْ عَذَابِ جَهَنَّمَ، وَمِنْ عَذَابِ الْقَبْرِ، وَمِنْ فِتْنَةِ الْمَحْيَا وَالْمَمَاتِ، وَمِنْ شَرِّ فِتْنَةِ الْمَسِيحِ الدَّجَّالِ', 'Allaahumma innee a’oothu bika min ’athaabi jahannam, wa min ’athaabil-qabr, wa min fitnatil-mahyaa wal-mamaat, wa min sharri fitnatil-maseehid-dajjaal.', 'O Allah, I seek Your protection from the punishment of Hell and of the grave, from the trials of life and death, and from the evil trial of the false messiah.', 'Sahih Muslim 588'],
  salam: ['السَّلَامُ عَلَيْكُمْ وَرَحْمَةُ اللَّهِ', 'As-salaamu ’alaykum wa rahmatullaah', 'Peace and the mercy of Allah be upon you.']
};
const tashahhud = PRAYER_POSTURE_STEPS[6];
WORDS.tashahhud = [tashahhud.arabic, tashahhud.transliteration, tashahhud.english];

/** Arabic (and recitation cut, for Quran) of everything said in the prayer, keyed by recitation id. */
export const SALAH_AUDIO = [
  ...Object.entries(WORDS).map(([key, [arabic]]) => ({ id: `salah-${key}`, arabic })),
  ...Object.entries(SALAH_SURAHS).map(([key, s]) => ({ id: `salah-${key}`, arabic: s.arabic, cut: s.cut }))
];

export function buildSalah(rakats) {
  const steps = [];
  let rakat = 1;
  const add = (pose, title, note, words, repeat = 1) => {
    const quran = SALAH_SURAHS[words];
    const [arabic, transliteration, english, source] = quran
      ? [quran.arabic, quran.transliteration, quran.english, words === 'fatiha' ? 'Quran 1' : 'Quran 112']
      : WORDS[words] || [];
    steps.push({ rakat, pose, title, note, arabic, transliteration, english, source, repeat, audioId: words ? `salah-${words}` : null });
  };

  for (; rakat <= rakats; rakat++) {
    if (rakat === 1) {
      add('stand', 'Stand and make your intention', 'Stand facing the Qibla, feet apart, eyes on the place of prostration. Intend the prayer in your heart.');
      add('takbir', 'Opening Takbir', 'Raise both hands to your ears or shoulders and say this. The prayer has now begun.', 'takbir');
      add('folded', 'Opening dua', 'Place your right hand over your left on your chest. Said quietly, in the first rakat only.', 'thana');
    }
    add('folded', 'Recite Al-Fatihah', 'Begin with “A’oothu billaahi minash-shaytaanir-rajeem” in the first rakat. Al-Fatihah is recited in every rakat.', 'fatiha');
    if (rakat <= 2) add('folded', 'Recite a short surah', 'Al-Ikhlas is shown here; any passage of the Quran you know may be recited.', 'ikhlas');
    add('ruku', 'Ruku (bowing)', 'Say “Allaahu akbar” and bow: back level, hands holding your knees.', 'ruku', 3);
    add('stand', 'Rise from Ruku', 'Stand up straight and be still for a moment.', 'rise');
    add('sujud', 'First Sujud', 'Say “Allaahu akbar” and go down. Forehead, nose, both palms, both knees and the toes touch the floor; elbows stay raised.', 'sujud', 3);
    add('sit', 'Sit between the two Sujud', 'Say “Allaahu akbar” and sit up, hands resting on your thighs.', 'between');
    add('sujud', 'Second Sujud', 'Say “Allaahu akbar” and prostrate again. This completes the rakat.', 'sujud', 3);
    const last = rakat === rakats;
    if (rakat === 2 || last) add('sit', 'Tashahhud', 'Sit and recite. Raise your right index finger at the testimony of faith.', 'tashahhud');
    if (last) {
      add('sit', 'Salawat upon the Prophet', 'In the final sitting only.', 'durood');
      add('sit', 'Dua before Salam', 'A recommended supplication; you may add your own duas.', 'protect');
      add('salam-right', 'Salam to the right', 'Turn your head to your right.', 'salam');
      add('salam-left', 'Salam to the left', 'Turn your head to your left. The prayer is complete.', 'salam');
    }
  }
  return steps;
}

const mix = (a, b, t) => (Array.isArray(a) ? [mix(a[0], b[0], t), mix(a[1], b[1], t)] : a + (b - a) * t);

export function blendPose(from, to, t) {
  return Object.fromEntries(Object.keys(to).map((k) => [k, mix(from[k], to[k], t)]));
}

/** Poses to move through: going down to or up from the floor passes through kneeling. */
export function posePath(from, to) {
  const upright = (p) => ['stand', 'takbir', 'folded', 'ruku'].includes(p);
  const low = (p) => p === 'sujud' || p === 'sit';
  return (upright(from) && low(to)) || (low(from) && upright(to)) ? [from, 'kneel', to] : [from, to];
}

const SKIN = '#eab78f';
const SKIN_SHADE = '#d39c75';
const DARK = '#2f221c';
const p = ([x, y]) => `${x.toFixed(1)} ${y.toFixed(1)}`;
const bone = (points, color, width) =>
  `<path d="M${points.map(p).join(' L')}" fill="none" stroke="${color}" stroke-width="${width}" stroke-linecap="round" stroke-linejoin="round"/>`;
const shaded = (points, color, width) => bone(points, '#00000045', width + 3) + bone(points, color, width);

function head(who, c, [x, y], tilt) {
  const hair =
    who === 'girl'
      ? `<path d="M2 -28 C-24 -28 -32 -4 -26 16 C-24 28 -30 38 -20 44 L12 34 C6 26 2 20 4 8 C6 -8 14 -16 25 -13 C21 -23 14 -28 2 -28Z" fill="${c.cover}" stroke="${c.coverShade}" stroke-width="2"/>`
      : `<path d="M-22 6 C-27 -18 -8 -27 6 -25 C16 -24 22 -16 22 -9 C10 -14 2 -12 -2 -4 C-4 4 -8 12 -22 6Z" fill="${DARK}"/>
         <path d="M-21 -11 C-18 -34 16 -36 21 -14 C6 -22 -10 -20 -21 -11Z" fill="${c.cover}" stroke="${c.coverShade}" stroke-width="2"/>
         <ellipse cx="-4" cy="4" rx="4.5" ry="6.5" fill="${SKIN_SHADE}"/>`;
  return `<g transform="translate(${p([x, y])}) rotate(${tilt.toFixed(1)})">
    <path d="M0 -23 C14 -23 22 -13 22 -3 L27 5 L21 8 C21 17 14 23 4 23 C-12 23 -23 12 -23 0 C-23 -13 -13 -23 0 -23Z" fill="${SKIN}"/>
    ${hair}
    <path d="M9 -8 Q14 -11 18 -8" fill="none" stroke="${DARK}" stroke-width="1.8" stroke-linecap="round"/>
    <ellipse cx="14" cy="-2" rx="2.4" ry="3" fill="${DARK}"/>
    <path d="M14 13 Q18 14 20 12" fill="none" stroke="#8a4b3a" stroke-width="2" stroke-linecap="round"/>
    <circle cx="9" cy="7" r="4" fill="#e58a7c" opacity="0.4"/>
  </g>`;
}

/** SVG for the side-view figure. `finger` raises the index finger in Tashahhud. */
export function figureSvg(companion, pose, { finger = false } = {}) {
  const who = normalizeCompanion(companion);
  const c = COMPANIONS[who];
  const far = who === 'girl' ? '#146151' : '#b7a277';
  const shift = ([x, y], dx = -9, dy = -2) => [x + dx, y + dy];
  const { toe, ankle, knee, hip, shoulder, hand, elbow } = pose;
  const foot = (a, b) => bone([a, b], SKIN_SHADE, 13);
  const robeWidth = who === 'girl' ? 34 : 29;

  return `<ellipse cx="160" cy="${FLOOR + 4}" rx="110" ry="6" fill="#000" opacity="0.12"/>
    ${shaded([shift(hip), shift(knee), shift(ankle)], far, 22)}${foot(shift(ankle), shift(toe))}
    ${shaded([shift(shoulder), shift(elbow), shift(hand)], far, 13)}<circle cx="${(hand[0] - 9).toFixed(1)}" cy="${(hand[1] - 2).toFixed(1)}" r="6" fill="${SKIN_SHADE}"/>
    ${foot(ankle, toe)}
    ${shaded([hip, knee, ankle], c.robe, robeWidth - 4)}
    ${shaded([shoulder, hip], c.robe, robeWidth + 8)}
    ${bone([shoulder, hip], '#ffffff22', 8)}
    ${head(who, c, pose.head, pose.tilt)}
    ${shaded([shoulder, elbow, hand], c.robe, 15)}
    <ellipse cx="${hand[0].toFixed(1)}" cy="${hand[1].toFixed(1)}" rx="8" ry="6.5" fill="${SKIN}" stroke="${SKIN_SHADE}"/>
    ${finger ? bone([hand, [hand[0] + 15, hand[1] - 8]], SKIN, 4.5) : ''}`;
}

/** Full stage drawing for a step's pose (salam is shown from the front). */
export function stageSvg(companion, poseName, pose, options) {
  if (FRONT_VIEW[poseName]) return characterSvg(companion, poseName);
  return `<svg viewBox="0 0 320 295" role="img" aria-label="${COMPANIONS[normalizeCompanion(companion)].name}, ${poseName}">${figureSvg(companion, pose || POSES[poseName], options)}</svg>`;
}
