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

console.log('ALL VERIFICATION CHECKS PASSED:', {
  citiesTested: sampleCities.length,
  dubaiQibla,
  londonQibla,
  nyQibla,
  hijri
});
