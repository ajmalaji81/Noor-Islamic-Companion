import { canonicalZone, followsByDefault, hasMoved, methodAfterMove } from '../js/location.js';
import { shouldOffer } from '../js/update.js';
import { isNewer } from '../js/update.js';
import { tamilTranslit } from '../js/translit-ta.js';
import { buildWidgetData, buildAlarms } from '../js/widgets.js';
import { applyTasbihTap } from '../js/views/tasbih.js';
import { validQuotes, applyQuotes } from '../js/online-quotes.js';
import { getQuoteOfTheDay } from '../js/views/home.js';
import { parseVerseNumber, findTimestampAtMs, audioSource } from '../js/quran-store.js';
import assert from 'node:assert/strict';
import {
  computePrayerTimes,
  getQiblaInfo,
  getHijriDate,
  getPrayerProgress,
  PRAYER_ORDER
} from '../js/prayer-calc.js';
import { WORLD_CITIES } from '../js/data/cities.js';
import { SURAHS_META, OFFLINE_STARTER_SURAHS } from '../js/data/surahs-meta.js';
import { DUAS } from '../js/data/duas.js';
import { DAILY_RAKATS, SPECIAL_RAKATS, PRAYER_POSTURE_STEPS } from '../js/data/rakat.js';
import { INSPIRATION_QUOTES } from '../js/data/quotes.js';
import fs from 'node:fs';
import { characterSvg, postureFigures, scenePeriod, normalizeCompanion, COMPANIONS, POSES, STEP_POSES } from '../js/characters.js';
import { RECITATIONS } from '../js/data/recitations.js';
import { reciteButton } from '../js/recite.js';
import { buildSalah, stageSvg, posePath, blendPose, POSES as SALAH_POSES, FRONT_VIEW, FLOOR, SALAH_AUDIO } from '../js/salah.js';
import * as THREE from '../js/vendor/three.module.min.js';
import { createFigure, pose3d } from '../js/salah3d.js';
import { SALAH_SHOTS, mediaFor } from '../js/data/salah-shots.js';
import { nextPosition, prevPosition } from '../js/views/rakat.js';
import { fetchOverpass, parseMosques } from '../js/views/mosques.js';

const testDate = new Date('2026-06-21T12:00:00Z'); // Summer solstice stress test (incl. high latitudes)

// 1. Verify prayer times across diverse cities & calculation methods
const sampleCities = ['Dubai', 'Makkah', 'London', 'New York', 'Jakarta', 'Oslo'];
for (const name of sampleCities) {
  const city = WORLD_CITIES.find((c) => c.name === name);
  assert.ok(city, `Missing city ${name}`);
  const times = computePrayerTimes({
    lat: city.lat,
    lng: city.lng,
    date: testDate,
    timeZone: city.timeZone,
    method: city.method
  });
  for (const key of PRAYER_ORDER) {
    assert.ok(times[key], `${name} missing ${key}`);
    assert.ok(!Number.isNaN(times[key].totalMinutes), `${name} ${key} is NaN`);
  }
  assert.ok(times.fajr.totalMinutes < times.sunrise.totalMinutes, `${name}: fajr < sunrise`);
  assert.ok(times.sunrise.totalMinutes < times.dhuhr.totalMinutes, `${name}: sunrise < dhuhr`);
  assert.ok(times.dhuhr.totalMinutes < times.asr.totalMinutes, `${name}: dhuhr < asr`);
  assert.ok(times.asr.totalMinutes < times.maghrib.totalMinutes, `${name}: asr < maghrib`);
  const ishaChronoMin = times.isha.afterMidnight ? times.isha.totalMinutes + 1440 : times.isha.totalMinutes;
  assert.ok(times.maghrib.totalMinutes < ishaChronoMin, `${name}: maghrib < isha`);

  const progress = getPrayerProgress(times, times.dhuhr.secondsOfDay + 60);
  assert.equal(progress.next.key, 'asr', `${name} next prayer after Dhuhr should be Asr`);
}

// 2. Verify Qibla bearings
const dubaiQibla = getQiblaInfo(25.2048, 55.2708);
assert.ok(dubaiQibla.bearing > 250 && dubaiQibla.bearing < 265, `Dubai Qibla bearing=${dubaiQibla.bearing}`);
const londonQibla = getQiblaInfo(51.5072, -0.1276);
assert.ok(londonQibla.bearing > 115 && londonQibla.bearing < 125, `London Qibla bearing=${londonQibla.bearing}`);
const nyQibla = getQiblaInfo(40.7128, -74.006);

// 3D Qibla view: the camera's heading, and where the Kaaba lands on screen
{
  const THREE = await import('../js/vendor/three.module.min.js');
  const { orientationQuaternion, lookHeading, groundPoint } = await import('../js/qibla-ar.js');
  const look = (alpha, beta, gamma = 0) => orientationQuaternion(THREE, { alpha, beta, gamma });
  const near = (a, b) => assert.ok(Math.abs(((a - b + 540) % 360) - 180) < 0.01, `${a} is not ${b}`);
  near(lookHeading(THREE, look(0, 90)), 0);
  near(lookHeading(THREE, look(270, 90)), 90);
  near(lookHeading(THREE, look(270, 89)), lookHeading(THREE, look(270, 91)));
  near(lookHeading(THREE, look(270, 0)), 90); // lying flat
  assert.equal(lookHeading(THREE, look(0, 135)), null); // tipped back towards the ceiling
  const screenX = (bearing) => {
    const camera = new THREE.PerspectiveCamera(63, 3 / 4, 0.1, 100);
    camera.quaternion.copy(look(270, 90)); // facing east
    camera.updateMatrixWorld();
    return groundPoint(THREE, bearing, 14).project(camera).x;
  };
  assert.ok(Math.abs(screenX(90)) < 0.001);
  assert.ok(screenX(100) > 0 && screenX(80) < 0);
}
assert.ok(nyQibla.bearing > 55 && nyQibla.bearing < 65, `NY Qibla bearing=${nyQibla.bearing}`);

// 3. Verify Hijri date output
const hijri = getHijriDate(testDate, 'Asia/Dubai');
assert.ok(hijri.includes('AH'), `Hijri output: ${hijri}`);

// 4. Verify dataset completeness
assert.equal(SURAHS_META.length, 114, 'All 114 Surahs metadata present');
assert.equal(OFFLINE_STARTER_SURAHS[1].verses.length, 7, 'Al-Fatihah has 7 verses');
assert.equal(OFFLINE_STARTER_SURAHS[112].verses.length, 4, 'Al-Ikhlas has 4 verses');
assert.equal(OFFLINE_STARTER_SURAHS[113].verses.length, 5, 'Al-Falaq has 5 verses');
assert.equal(OFFLINE_STARTER_SURAHS[114].verses.length, 6, 'An-Nas has 6 verses');
assert.ok(DUAS.length >= 25, 'Duas library populated');
assert.equal(DAILY_RAKATS.length, 5, '5 daily prayers in Rakat guide');
assert.ok(SPECIAL_RAKATS.length >= 5, 'Special prayers in Rakat guide');
assert.equal(PRAYER_POSTURE_STEPS.length, 8, '8 posture walkthrough steps');
assert.ok(INSPIRATION_QUOTES.length >= 20, 'Inspiration quotes populated');

// 5. Companion characters render every pose
for (const who of Object.keys(COMPANIONS)) {
  for (const pose of POSES) {
    const svg = characterSvg(who, pose);
    assert.ok(svg.startsWith('<svg') && svg.endsWith('</svg>'), `${who}/${pose} is an SVG`);
    assert.ok(!/undefined|NaN|null/.test(svg), `${who}/${pose} has a broken value`);
    assert.equal((svg.match(/<g[ >]/g) || []).length, (svg.match(/<\/g>/g) || []).length, `${who}/${pose} groups balance`);
  }
}
assert.equal(normalizeCompanion(undefined), 'girl', 'Old saved state falls back to a companion');
assert.ok(characterSvg('<x>', '<y>').includes('nc-girl nc-pose-idle'), 'Unknown input is not echoed');
for (const step of PRAYER_POSTURE_STEPS) {
  assert.ok(STEP_POSES[step.step], `Step ${step.step} has a posture`);
  for (const [pose] of STEP_POSES[step.step]) assert.ok(POSES.includes(pose), `Unknown pose ${pose}`);
  assert.ok(postureFigures('boy', step.step).includes('<figure'), `Step ${step.step} renders`);
}
assert.deepEqual(['fajr', 'sunrise', 'dhuhr', 'asr', 'maghrib', 'isha', undefined].map(scenePeriod),
  ['dawn', 'day', 'day', 'day', 'sunset', 'night', 'night']);

// 6. Walkthrough order, forwards and back
for (const total of [2, 3, 4]) {
  const path = [{ rakat: 1, step: 0 }];
  while (path.at(-1).step !== 7) {
    path.push(nextPosition(path.at(-1), total));
    assert.ok(path.length < 60, 'walkthrough must end');
  }
  const sittings = path.filter((p) => p.step === 6).map((p) => p.rakat);
  assert.deepEqual(sittings, total === 2 ? [2] : [2, total], `${total} rakats: Tashahhud position`);
  assert.equal(path.filter((p) => p.step === 0).length, 1, 'Opening Takbir happens once');
  for (let i = path.length - 1; i > 0; i--) {
    assert.deepEqual(prevPosition(path[i], total), path[i - 1], `${total} rakats: Previous from ${JSON.stringify(path[i])}`);
  }
}

// 7. Every offline asset exists
const swSource = fs.readFileSync(new URL('../sw.js', import.meta.url), 'utf8');
const assets = [...swSource.split('];')[0].matchAll(/'\/([^']+)'/g)].map((m) => m[1]);
assert.ok(assets.includes('js/characters.js') && assets.includes('css/animations.css'), 'New files are precached');
for (const asset of assets) {
  assert.ok(fs.existsSync(new URL(`../${asset}`, import.meta.url)), `Precache file missing: ${asset}`);
}
// ...and every module the app imports is in that list
for (const asset of assets.filter((a) => a.endsWith('.js'))) {
  const code = fs.readFileSync(new URL(`../${asset}`, import.meta.url), 'utf8');
  for (const [, spec] of code.matchAll(/from '(\.[^']+)'/g)) {
    const dep = new URL(spec, `file:///${asset}`).pathname.slice(1);
    assert.ok(assets.includes(dep), `${asset} imports ${dep}, which is not precached`);
  }
}

// 8. Mosque search: 5 km limit, nearest first, backup server
const origin = { lat: 25.2, lng: 55.27, name: 'Test' };
const found = parseMosques([
  { type: 'node', id: 1, lat: 25.23, lon: 55.27 },
  { type: 'way', id: 2, center: { lat: 25.201, lon: 55.27 } },
  { type: 'node', id: 3, lat: 25.3, lon: 55.27 }
], origin);
assert.deepEqual(found.map((m) => m.id), ['way-2', 'node-1'], 'Within 5 km, nearest first');

const ok = { ok: true, json: async () => ({ elements: [1] }) };
const hang = (signal) => new Promise((_, reject) => signal.addEventListener('abort', () => reject(new Error('aborted'))));
let calls = [];
const fake = (first) => async (url, { signal }) => (calls.push(url), calls.length === 1 ? first(signal) : ok);
assert.deepEqual(await fetchOverpass('q', { fetchImpl: fake(async () => ok), backupDelay: 50 }), [1]);
assert.equal(calls.length, 1, 'Fast first server: backup not used');
for (const first of [hang, async () => ({ ok: false, status: 429 })]) {
  calls = [];
  assert.deepEqual(await fetchOverpass('q', { fetchImpl: fake(first), backupDelay: 20 }), [1], 'Backup answers');
  assert.equal(calls.length, 2);
}
await assert.rejects(fetchOverpass('q', { fetchImpl: (u, { signal }) => hang(signal), backupDelay: 10, timeout: 40 }), 'Gives up after the time limit');

// 9. Listen buttons: every Quran entry with Arabic has a valid cut of the recitation
for (const item of [...DUAS, ...INSPIRATION_QUOTES]) {
  if (!item.arabic) {
    assert.equal(reciteButton(item.id), '', `${item.id} has no Arabic, so no button`);
    continue;
  }
  assert.ok(reciteButton(item.id).includes('data-recite'), `${item.id} has a button`);
  if (!/Quran \d+:\d+/.test(item.source)) continue;
  const cut = RECITATIONS[item.id];
  assert.ok(cut && cut.startMs < cut.endMs && cut.endMs - cut.startMs < 60000, `${item.id} recitation cut (rerun scripts/build-recitations.mjs)`);
}

// Quran: typed verse numbers and the boundary between verses
assert.equal(parseVerseNumber(' 255 ', 286), 255);
assert.equal(parseVerseNumber('٢٥٥', 286), 255);
for (const bad of ['', '0', '287', '2.5', 'abc', '-1']) assert.equal(parseVerseNumber(bad, 286), null, bad);
const verseTimes = [{ ayahNum: 1, from: 0, to: 100 }, { ayahNum: 2, from: 100, to: 200 }];
assert.equal(findTimestampAtMs(verseTimes, 99).ayahNum, 1);
assert.equal(findTimestampAtMs(verseTimes, 100).ayahNum, 2, 'Start of a verse belongs to that verse');
assert.equal(findTimestampAtMs(verseTimes, 999).ayahNum, 2);

// Android app: short surahs are inside it, the others come from the web
assert.equal(audioSource('audio/quran/1.mp3', true), 'audio/quran/1.mp3');
assert.match(audioSource('audio/quran/2.mp3', true), /^https:.*audio\/quran\/2\.mp3$/);
assert.match(audioSource('/audio/quran/36.mp3', true), /^https:.*\/36\.mp3$/);
assert.equal(audioSource('audio/quran/2.mp3', false), 'audio/quran/2.mp3');

// Online quotes: only complete entries are used, and a dated one leads that day
const good = { id: 'online-1', arabic: 'ا', text: 'T', source: 'S', date: '2027-01-01' };
assert.equal(validQuotes([good, { ...good }, { id: 'x' }, { ...good, id: '"><img' }, { ...good, id: 'q1' }, null]).length, 1);
assert.deepEqual(validQuotes({}), []);
const total = INSPIRATION_QUOTES.length;
applyQuotes([good]);
applyQuotes([good]);
assert.equal(INSPIRATION_QUOTES.length, total + 1, 'Reloading does not add twice');
assert.equal(getQuoteOfTheDay(new Date(2027, 0, 1)).id, 'online-1');
assert.notEqual(getQuoteOfTheDay(new Date(2027, 0, 2)).date, '2027-01-02');
applyQuotes([]);
assert.equal(INSPIRATION_QUOTES.length, total);

// Tamil translation: every verse of every surah, with the source version recorded
for (let n = 1; n <= 114; n++) {
  const read = (ed) => JSON.parse(fs.readFileSync(new URL(`../data/quran/${ed}/${n}.json`, import.meta.url), 'utf8')).verses;
  const tamil = read('ta.omar');
  assert.equal(tamil.length, read('en.sahih').length, `Tamil surah ${n}`);
  assert.ok(tamil.every((v) => /[\u0B80-\u0BFF]/.test(v.english)), `Tamil text in surah ${n}`);
}

// Home screen widgets: a month of data, prayers in order, and taps counted like in the app
{
  const state = {
    location: { lat: 25.3463, lng: 55.4209, timeZone: 'Asia/Dubai', name: 'Sharjah' },
    prayerSettings: { method: 'MWL', asrMethod: 'Standard', highLatRule: 'AngleBased', offsets: {} },
    tasbih: { activePresetId: 'subhanallah', count: 31, target: 33, cycles: 0, todayCount: 0, totalCount: 0, todayDate: '', customPresets: [] }
  };
  const data = buildWidgetData(state, new Date('2026-12-28T06:00:00Z'));
  assert.equal(data.days.length, 30);
  assert.equal(data.prayers.length, 150);
  assert.ok(data.prayers.every((p, i) => !i || p.at > data.prayers[i - 1].at), 'prayers in time order');
  assert.equal(data.prayers[0].day, '2026-12-28');
  // Fajr in Sharjah on 28 December is a little before 06:00 local, so about 01:40 UTC
  const fajr = new Date(data.prayers[0].at);
  assert.ok(fajr.getUTCHours() === 1, 'prayer time converted from local to UTC');
  assert.ok(data.days.every((d) => d.text && d.source && d.hijri));
  assert.equal(data.qibla.cardinal, 'WSW');
  state.alarms = { masterEnabled: true, preReminderMinutes: 10, soundPreset: 'azaan-short', prayers: { fajr: true, sunrise: false, dhuhr: true, asr: false, maghrib: false, isha: false } };
  const alarms = buildAlarms(state, new Date('2026-12-28T06:00:00Z'), 2);
  assert.ok(alarms.every((a, i) => a.at > Date.parse('2026-12-28T06:00:00Z') && (!i || a.at >= alarms[i - 1].at)));
  assert.equal(alarms.filter((a) => a.key === 'fajr').length, 2, 'today\'s Fajr has passed: tomorrow, plus its reminder');
  assert.equal(alarms.filter((a) => a.key === 'dhuhr').length, 4);
  assert.equal(alarms.filter((a) => a.sound === 'soft-bell').length, 3);
  assert.equal(alarms[1].at - alarms[0].at, 10 * 60000);
  assert.deepEqual(buildAlarms({ ...state, alarms: { ...state.alarms, masterEnabled: false } }), []);
  assert.equal(applyTasbihTap(state.tasbih), false);
  assert.equal(applyTasbihTap(state.tasbih), true);
  assert.deepEqual([state.tasbih.count, state.tasbih.cycles, state.tasbih.todayCount], [0, 1, 2]);
}

// Hijri date: named by the app, whatever month name or era the device uses
{
  const day = new Date('2026-12-28T08:00:00Z');
  assert.equal(getHijriDate(day, 'Asia/Dubai'), 'Rajab 19, 1448 AH');
  const Real = Intl.DateTimeFormat;
  Intl.DateTimeFormat = function () {
    return { formatToParts: () => [{ type: 'month', value: '7' }, { type: 'day', value: '19' }, { type: 'year', value: '1448' }, { type: 'era', value: 'BC' }] };
  };
  try {
    assert.equal(getHijriDate(day, 'Asia/Dubai'), 'Rajab 19, 1448 AH');
  } finally {
    Intl.DateTimeFormat = Real;
  }
}

// Transliteration in Tamil letters, from the vowel marks
{
  assert.equal(tamilTranslit('بِسْمِ ٱللَّهِ ٱلرَّحْمَٰنِ ٱلرَّحِيمِ'), 'பிஸ்மில்லாஹிர்ரஹ்மானிர்ரஹீம்');
  assert.equal(tamilTranslit('ٱللَّهُ ٱلصَّمَدُ'), 'அல்லாஹுஸ்ஸமத்');
  assert.equal(tamilTranslit('بِاسْمِكَ اللَّهُمَّ'), 'பிஸ்மிகல்லாஹும்ம்');
}

// Update check compares versions by number, not as text
{
  assert.equal(isNewer('v1.10.0', '1.9.2'), true);
  assert.equal(isNewer('1.21.0', '1.21.0'), false);
}

// Prayer times follow the user, and a postponed update comes back
{
  const dubai = { lat: 25.2048, lng: 55.2708, timeZone: 'Asia/Dubai', source: 'gps' };
  const london = { lat: 51.5074, lng: -0.1278 };
  assert.equal(hasMoved(dubai, { lat: 25.21, lng: 55.272 }, 'Asia/Dubai'), false);
  assert.equal(hasMoved(dubai, london, 'Europe/London'), true);
  assert.equal(hasMoved({ ...dubai, source: 'city' }, dubai, 'Asia/Dubai'), true);
  assert.notEqual(methodAfterMove('Dubai', dubai, london), 'Dubai');
  assert.equal(methodAfterMove('Karachi', dubai, { lat: 25.3, lng: 55.4 }), 'Karachi');
  assert.equal(canonicalZone('Asia/Calcutta'), 'Asia/Kolkata');
  assert.equal(shouldOffer('2.0.0', null), true);
  assert.equal(followsByDefault({ name: 'Chennai', source: 'city' }, 'Dubai'), false);
  assert.equal(followsByDefault({ name: 'Dubai', source: 'city' }, 'Dubai'), true);
  assert.equal(methodAfterMove('MWL', dubai, london, true), 'MWL');
  // Makkah: Isha is 2 hours after Maghrib in Ramadan, 90 minutes otherwise
  const gap = (day) => {
    const t = computePrayerTimes({ lat: 21.4225, lng: 39.8262, timeZone: 'Asia/Riyadh', method: 'Makkah', date: new Date(day) });
    return t.isha.totalMinutes - t.maghrib.totalMinutes;
  };
  assert.equal(gap('2027-02-20T09:00:00Z'), 120);
  assert.equal(gap('2027-05-20T09:00:00Z'), 90);
  // London, the night the clocks go forward: the same times at 00:30 as at noon
  const spring = (at) => computePrayerTimes({ ...london, date: new Date(at), timeZone: 'Europe/London' }).fajr.formatted24;
  assert.equal(spring('2027-03-28T00:30:00Z'), spring('2027-03-28T12:00:00Z'));
  assert.equal(shouldOffer('2.0.0', { version: '2.0.0', at: 1000 }, 2000), false);
  assert.equal(shouldOffer('2.0.0', { version: '2.0.0', at: 0 }, 86400000), true);
  assert.equal(shouldOffer('2.0.1', { version: '2.0.0', at: 1000 }, 2000), true);
}

// 10. Learn Salah: order of the prayer and the figure's posture
for (const n of [2, 3, 4]) {
  const steps = buildSalah(n);
  const count = (title) => steps.filter((s) => s.title === title).length;
  assert.equal(steps.filter((s) => s.pose === 'sujud').length, n * 2, 'Two Sujud each rakat');
  assert.equal(count('Recite Al-Fatihah'), n);
  assert.equal(count('Recite a short surah'), 2);
  assert.deepEqual(steps.filter((s) => s.title === 'Tashahhud').map((s) => s.rakat), n === 2 ? [2] : [2, n]);
  assert.equal(count('Opening Takbir'), 1);
  assert.equal(steps.at(-1).pose, 'salam-left');
  for (const s of steps) {
    assert.ok(SALAH_POSES[s.pose] || FRONT_VIEW[s.pose], `pose ${s.pose}`);
    if (s.audioId) assert.ok(SALAH_AUDIO.some((a) => a.id === s.audioId) && s.arabic && s.english, s.title);
    for (const who of ['girl', 'boy']) assert.ok(!/undefined|NaN/.test(stageSvg(who, s.pose)), `${who} ${s.pose}`);
  }
}
const { ruku, sujud, sit: sitting } = SALAH_POSES;
assert.ok(Math.abs(ruku.shoulder[1] - ruku.hip[1]) <= 8, 'Ruku: back level');
assert.ok(Math.hypot(ruku.hand[0] - ruku.knee[0], ruku.hand[1] - ruku.knee[1]) < 10, 'Ruku: hand on knee');
for (const part of [sujud.head[1] + 23, sujud.hand[1] + 6, sujud.knee[1] + 13, sujud.toe[1] + 6]) {
  assert.ok(Math.abs(part - FLOOR) <= 4, `Sujud: touches the floor (${part})`);
}
assert.ok(sujud.elbow[1] < FLOOR - 12, 'Sujud: elbow raised');
assert.ok(sitting.head[1] < sitting.hip[1] - 80, 'Sitting: upright');
assert.deepEqual(posePath('stand', 'sujud'), ['stand', 'kneel', 'sujud']);
assert.deepEqual(blendPose(ruku, sujud, 1), sujud);

// 11. Supplied clips and photos
const shots = { boy: { sit: 'sit.jpg', ruku: 'ruku.mp4' } };
assert.deepEqual(mediaFor(shots, 'boy', 'ruku'), { url: 'media/salah/boy/ruku.mp4', video: true });
assert.equal(mediaFor(shots, 'boy', 'tashahhud').url, 'media/salah/boy/sit.jpg');
assert.equal(mediaFor(shots, 'girl', 'ruku'), null, 'No file: the drawing is shown');
assert.equal(mediaFor(null, 'boy', 'ruku'), null);
for (const n of [2, 3, 4]) {
  for (const s of buildSalah(n)) assert.ok(SALAH_SHOTS[s.pose], `A clip can be supplied for ${s.pose}`);
}

// 12. 3D figure: stands on the mat, never sinks through it, head turns the right way
for (const who of ['girl', 'boy']) {
  const figure = createFigure(THREE, who);
  const heights = {};
  for (const name of ['stand', 'takbir', 'folded', 'ruku', 'kneel', 'sujud', 'sit', 'salam-right', 'salam-left']) {
    figure.apply(pose3d(name));
    figure.group.updateMatrixWorld(true);
    const box = new THREE.Box3().setFromObject(figure.group);
    assert.ok(Number.isFinite(box.min.y) && box.min.y > -0.12, `${who} ${name} goes through the floor: ${box.min.y}`);
    assert.ok(box.min.y < 0.08, `${who} ${name} floats: ${box.min.y}`);
    heights[name] = box.max.y;
  }
  assert.ok(heights.stand > heights.ruku && heights.ruku > heights.sujud, 'Stand is taller than Ruku, Ruku than Sujud');
}
assert.ok(pose3d('salam-right').turn > 0 && pose3d('salam-left').turn < 0, 'Right first, then left');

console.log('ALL VERIFICATION CHECKS PASSED:', {
  citiesTested: sampleCities.length,
  dubaiQibla,
  londonQibla,
  nyQibla,
  hijri
});
