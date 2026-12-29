/**
 * Astronomical Prayer Times, Qibla Bearing, and Hijri Date Utilities.
 * Computes solar coordinates and prayer times offline for any location & IANA timezone.
 */

export const KAABA_COORDS = { lat: 21.422487, lng: 39.826206 };

export const CALCULATION_METHODS = {
  MWL: {
    name: 'Muslim World League',
    fajr: 18,
    isha: 17,
    maghrib: 0,
    ishaMinutes: null
  },
  ISNA: {
    name: 'Islamic Society of North America (ISNA)',
    fajr: 15,
    isha: 15,
    maghrib: 0,
    ishaMinutes: null
  },
  Makkah: {
    name: 'Umm Al-Qura University, Makkah',
    fajr: 18.5,
    isha: null,
    maghrib: 0,
    ishaMinutes: 90
  },
  Dubai: {
    name: 'Dubai / UAE (IACAD)',
    fajr: 18.2,
    isha: 18.2,
    maghrib: 0,
    ishaMinutes: null
  },
  Egypt: {
    name: 'Egyptian General Authority of Survey',
    fajr: 19.5,
    isha: 17.5,
    maghrib: 0,
    ishaMinutes: null
  },
  Karachi: {
    name: 'University of Islamic Sciences, Karachi',
    fajr: 18,
    isha: 18,
    maghrib: 0,
    ishaMinutes: null
  },
  Singapore: {
    name: 'MUIS Singapore / JAKIM Malaysia',
    fajr: 20,
    isha: 18,
    maghrib: 0,
    ishaMinutes: null
  },
  Tehran: {
    name: 'Institute of Geophysics, Tehran',
    fajr: 17.7,
    isha: 14,
    maghrib: 4.5,
    ishaMinutes: null
  }
};

export const PRAYER_ORDER = ['fajr', 'sunrise', 'dhuhr', 'asr', 'maghrib', 'isha'];
export const PRAYER_LABELS = {
  fajr: 'Fajr',
  sunrise: 'Sunrise',
  dhuhr: 'Dhuhr',
  asr: 'Asr',
  maghrib: 'Maghrib',
  isha: 'Isha'
};

export const PRAYER_ARABIC = {
  fajr: 'الفجر',
  sunrise: 'الشروق',
  dhuhr: 'الظهر',
  asr: 'العصر',
  maghrib: 'المغرب',
  isha: 'العشاء'
};

const D2R = Math.PI / 180;
const R2D = 180 / Math.PI;

const sin = (d) => Math.sin(d * D2R);
const cos = (d) => Math.cos(d * D2R);
const tan = (d) => Math.tan(d * D2R);
const arcsin = (x) => Math.asin(Math.max(-1, Math.min(1, x))) * R2D;
const arccos = (x) => Math.acos(Math.max(-1, Math.min(1, x))) * R2D;
const arctan2 = (y, x) => Math.atan2(y, x) * R2D;
const arccot = (x) => Math.atan(1 / x) * R2D;

function fixAngle(a) {
  return ((a % 360) + 360) % 360;
}

function fixHour(h) {
  return ((h % 24) + 24) % 24;
}

/**
 * Returns local calendar & clock parts for a given Date in an IANA timeZone.
 */
export function getZonedParts(date = new Date(), timeZone = Intl.DateTimeFormat().resolvedOptions().timeZone) {
  try {
    const fmt = new Intl.DateTimeFormat('en-CA', {
      timeZone,
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
      hour: '2-digit',
      minute: '2-digit',
      second: '2-digit',
      hourCycle: 'h23'
    });
    const parts = Object.fromEntries(fmt.formatToParts(date).map((p) => [p.type, p.value]));
    const year = Number(parts.year);
    const month = Number(parts.month);
    const day = Number(parts.day);
    const hour = Number(parts.hour) % 24;
    const minute = Number(parts.minute);
    const second = Number(parts.second);
    return {
      year,
      month,
      day,
      hour,
      minute,
      second,
      secondsOfDay: hour * 3600 + minute * 60 + second
    };
  } catch {
    const hour = date.getHours();
    const minute = date.getMinutes();
    const second = date.getSeconds();
    return {
      year: date.getFullYear(),
      month: date.getMonth() + 1,
      day: date.getDate(),
      hour,
      minute,
      second,
      secondsOfDay: hour * 3600 + minute * 60 + second
    };
  }
}

/**
 * Returns UTC offset in hours (e.g., +4 for Dubai, -4 for EDT) for an IANA timeZone on a given Date.
 */
export function getTimeZoneOffsetHours(date = new Date(), timeZone) {
  if (!timeZone) return -date.getTimezoneOffset() / 60;
  try {
    const p = getZonedParts(date, timeZone);
    const utcFromZoned = Date.UTC(p.year, p.month - 1, p.day, p.hour, p.minute, p.second);
    const utcNow = Date.UTC(
      date.getUTCFullYear(),
      date.getUTCMonth(),
      date.getUTCDate(),
      date.getUTCHours(),
      date.getUTCMinutes(),
      date.getUTCSeconds()
    );
    return Math.round(((utcFromZoned - utcNow) / 3600000) * 60) / 60;
  } catch {
    return -date.getTimezoneOffset() / 60;
  }
}

function julianDay(year, month, day) {
  let y = year;
  let m = month;
  if (m <= 2) {
    y -= 1;
    m += 12;
  }
  const A = Math.floor(y / 100);
  const B = 2 - A + Math.floor(A / 4);
  return Math.floor(365.25 * (y + 4716)) + Math.floor(30.6001 * (m + 1)) + day + B - 1524.5;
}

function sunPosition(jd) {
  const D = jd - 2451545.0;
  const g = fixAngle(357.529 + 0.98560028 * D);
  const q = fixAngle(280.459 + 0.98564736 * D);
  const L = fixAngle(q + 1.915 * sin(g) + 0.020 * sin(2 * g));
  const e = 23.439 - 0.00000036 * D;
  const RA = arctan2(cos(e) * sin(L), cos(L)) / 15;
  const eqt = q / 15 - fixHour(RA);
  const decl = arcsin(sin(e) * sin(L));
  return { decl, eqt };
}

function sunAngleTime(jd, lat, angle, direction) {
  const { decl } = sunPosition(jd);
  const num = -sin(angle) - sin(lat) * sin(decl);
  const den = cos(lat) * cos(decl);
  if (Math.abs(den) < 1e-10) return NaN;
  const ratio = num / den;
  if (ratio < -1 || ratio > 1) return NaN;
  const T = arccos(ratio) / 15;
  const noon = midDay(jd);
  return noon + (direction === 'ccw' ? -T : T);
}

function midDay(jd) {
  const { eqt } = sunPosition(jd);
  return fixHour(12 - eqt);
}

function asrTime(jd, lat, factor) {
  const { decl } = sunPosition(jd);
  const angle = -arccot(factor + tan(Math.abs(lat - decl)));
  return sunAngleTime(jd, lat, angle, 'cw');
}

function timeDiff(t1, t2) {
  return fixHour(t2 - t1);
}

// getHijriDate also copes with phones that lack the Islamic calendar
const isRamadan = (date) => getHijriDate(date, 'UTC').startsWith('Ramadan ');

/**
 * Computes prayer times (in decimal local hours, 0..24) for a place and date.
 */
export function computePrayerTimes({
  lat,
  lng,
  date = new Date(),
  timeZone,
  method = 'MWL',
  asrMethod = 'Standard',
  highLatRule = 'AngleBased',
  offsets = {}
}) {
  const params = CALCULATION_METHODS[method] || CALCULATION_METHODS.MWL;
  const zoned = getZonedParts(date, timeZone);
  const localNoon = new Date(Date.UTC(zoned.year, zoned.month - 1, zoned.day, 12) - (lng / 15) * 3600000);
  const tzOffset = getTimeZoneOffsetHours(localNoon, timeZone);
  const jDate = julianDay(zoned.year, zoned.month, zoned.day) - lng / (15 * 24);

  // Initial estimates in day-fraction
  let times = {
    fajr: 5 / 24,
    sunrise: 6 / 24,
    dhuhr: 12 / 24,
    asr: 15 / 24,
    sunset: 18 / 24,
    maghrib: 18 / 24,
    isha: 19.5 / 24
  };

  // Umm al-Qura sets Isha two hours after Maghrib in Ramadan, not one and a half
  const ishaMinutes = method === 'Makkah' && isRamadan(localNoon) ? 120 : params.ishaMinutes;

  // Iterative solar refinement
  for (let i = 0; i < 2; i++) {
    const asrFactor = asrMethod === 'Hanafi' ? 2 : 1;
    const fajr = sunAngleTime(jDate + times.fajr, lat, params.fajr, 'ccw');
    const sunrise = sunAngleTime(jDate + times.sunrise, lat, 0.833, 'ccw');
    const dhuhr = midDay(jDate + times.dhuhr);
    const asr = asrTime(jDate + times.asr, lat, asrFactor);
    const sunset = sunAngleTime(jDate + times.sunset, lat, 0.833, 'cw');
    const maghrib =
      params.maghrib > 0
        ? sunAngleTime(jDate + times.maghrib, lat, params.maghrib, 'cw')
        : sunset;
    const isha =
      ishaMinutes != null
        ? sunset + ishaMinutes / 60
        : sunAngleTime(jDate + times.isha, lat, params.isha, 'cw');

    times = {
      fajr: fajr / 24,
      sunrise: sunrise / 24,
      dhuhr: dhuhr / 24,
      asr: asr / 24,
      sunset: sunset / 24,
      maghrib: maghrib / 24,
      isha: isha / 24
    };
  }

  // Convert back to local hours
  let local = {};
  for (const k of Object.keys(times)) {
    local[k] = Number.isNaN(times[k]) ? NaN : times[k] * 24 + tzOffset - lng / 15;
  }

  // High-latitude fallback if Fajr or Isha didn't reach threshold
  const night = Number.isNaN(local.sunrise) || Number.isNaN(local.sunset)
    ? 8
    : timeDiff(local.sunset, local.sunrise);

  const adjustHighLat = (time, base, angle, direction) => {
    let portion = 0.5;
    if (highLatRule === 'OneSeventh') portion = 1 / 7;
    else if (highLatRule === 'AngleBased') portion = angle / 60;
    const maxDiff = portion * night;
    if (Number.isNaN(time) || (direction === 'ccw' ? timeDiff(time, base) : timeDiff(base, time)) > maxDiff) {
      return direction === 'ccw' ? base - maxDiff : base + maxDiff;
    }
    return time;
  };

  local.fajr = adjustHighLat(local.fajr, local.sunrise, params.fajr, 'ccw');
  if (ishaMinutes == null) {
    local.isha = adjustHighLat(local.isha, local.sunset, params.isha, 'cw');
  } else if (!Number.isNaN(local.maghrib)) {
    local.isha = local.maghrib + ishaMinutes / 60;
  }

  // Apply manual minute offsets & normalize to [0, 24)
  const result = {};
  for (const key of PRAYER_ORDER) {
    const raw = local[key];
    if (Number.isNaN(raw)) {
      result[key] = null;
      continue;
    }
    const minsOffset = Number(offsets[key] || 0) / 60;
    const h = fixHour(raw + minsOffset);
    const totalMinutes = Math.round(h * 60) % 1440;
    const hour = Math.floor(totalMinutes / 60);
    const minute = totalMinutes % 60;
    result[key] = {
      key,
      label: PRAYER_LABELS[key],
      arabic: PRAYER_ARABIC[key],
      hour,
      minute,
      totalMinutes,
      secondsOfDay: totalMinutes * 60,
      afterMidnight: false,
      formatted24: `${String(hour).padStart(2, '0')}:${String(minute).padStart(2, '0')}`,
      formatted12: format12Hour(hour, minute)
    };
  }

  if (result.isha && result.maghrib && result.isha.totalMinutes < result.maghrib.totalMinutes) {
    result.isha.afterMidnight = true;
  }

  // Calculate Islamic Midnight and Last Third of Night
  if (result.maghrib && result.fajr) {
    let nightMinutes = result.fajr.totalMinutes - result.maghrib.totalMinutes;
    if (nightMinutes <= 0) nightMinutes += 1440;
    const midnightMin = (result.maghrib.totalMinutes + Math.round(nightMinutes / 2)) % 1440;
    const lastThirdMin = (result.maghrib.totalMinutes + Math.round((nightMinutes * 2) / 3)) % 1440;
    result.midnight = formatMinutesEntry('midnight', 'Islamic Midnight', midnightMin);
    result.lastThird = formatMinutesEntry('lastThird', 'Last Third of Night', lastThirdMin);
  }

  return result;
}

function formatMinutesEntry(key, label, totalMinutes) {
  const hour = Math.floor(totalMinutes / 60);
  const minute = totalMinutes % 60;
  return {
    key,
    label,
    hour,
    minute,
    totalMinutes,
    secondsOfDay: totalMinutes * 60,
    formatted24: `${String(hour).padStart(2, '0')}:${String(minute).padStart(2, '0')}`,
    formatted12: format12Hour(hour, minute)
  };
}

export function format12Hour(hour, minute) {
  const period = hour >= 12 ? 'PM' : 'AM';
  const h12 = hour % 12 === 0 ? 12 : hour % 12;
  return `${h12}:${String(minute).padStart(2, '0')} ${period}`;
}

export function formatCountdown(totalSeconds) {
  const s = Math.max(0, Math.floor(totalSeconds));
  const hrs = Math.floor(s / 3600);
  const mins = Math.floor((s % 3600) / 60);
  const secs = s % 60;
  return `${String(hrs).padStart(2, '0')}:${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
}

/**
 * Determines the current active prayer window and the upcoming prayer with countdown seconds.
 */
export function getPrayerProgress(times, nowSeconds) {
  const ordered = PRAYER_ORDER.map((k) => times[k]).filter(Boolean);
  if (!ordered.length) return { current: null, next: null, remainingSeconds: 0, progressPct: 0 };

  const timeline = ordered.map((entry) => ({
    entry,
    sec: entry.afterMidnight ? entry.secondsOfDay + 86400 : entry.secondsOfDay
  }));

  // If Isha is after midnight and nowSeconds is in the early post-midnight window (before Fajr), shift nowSeconds into [86400, ...)
  const last = timeline[timeline.length - 1];
  const first = timeline[0];
  let effectiveNow = nowSeconds;
  if (last.entry.afterMidnight && nowSeconds < last.entry.secondsOfDay && nowSeconds < first.sec) {
    effectiveNow = nowSeconds + 86400;
  }

  let current = last.entry;
  let next = first.entry;
  let remainingSeconds = 0;
  let windowSeconds = 1;

  for (let i = 0; i < timeline.length; i++) {
    if (effectiveNow < timeline[i].sec) {
      next = timeline[i].entry;
      current = i === 0 ? last.entry : timeline[i - 1].entry;
      const prevSec = i === 0 ? last.sec - 86400 : timeline[i - 1].sec;
      remainingSeconds = timeline[i].sec - effectiveNow;
      windowSeconds = timeline[i].sec - prevSec;
      break;
    }
    if (i === timeline.length - 1) {
      current = last.entry;
      next = first.entry;
      remainingSeconds = first.sec + 86400 - effectiveNow;
      windowSeconds = first.sec + 86400 - last.sec;
    }
  }

  const elapsed = Math.max(0, windowSeconds - remainingSeconds);
  const progressPct = Math.min(100, Math.max(0, (elapsed / Math.max(1, windowSeconds)) * 100));

  return { current, next, remainingSeconds, progressPct };
}

/**
 * Computes Qibla bearing (degrees clockwise from True North) and distance to Kaaba.
 */
export function getQiblaInfo(lat, lng) {
  const dLng = (KAABA_COORDS.lng - lng) * D2R;
  const lat1 = lat * D2R;
  const lat2 = KAABA_COORDS.lat * D2R;

  const y = Math.sin(dLng) * Math.cos(lat2);
  const x = Math.cos(lat1) * Math.sin(lat2) - Math.sin(lat1) * Math.cos(lat2) * Math.cos(dLng);
  const bearing = fixAngle(Math.atan2(y, x) * R2D);

  // Haversine distance
  const dLat = lat2 - lat1;
  const a =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(lat1) * Math.cos(lat2) * Math.sin(dLng / 2) ** 2;
  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
  const distanceKm = 6371 * c;
  const distanceMiles = distanceKm * 0.621371;

  const cardinals = ['N', 'NNE', 'NE', 'ENE', 'E', 'ESE', 'SE', 'SSE', 'S', 'SSW', 'SW', 'WSW', 'W', 'WNW', 'NW', 'NNW'];
  const cardinal = cardinals[Math.round(bearing / 22.5) % 16];

  return {
    bearing: Math.round(bearing * 10) / 10,
    cardinal,
    distanceKm: Math.round(distanceKm),
    distanceMiles: Math.round(distanceMiles)
  };
}

const HIJRI_MONTHS = [
  'Muharram', 'Safar', "Rabi' al-Awwal", "Rabi' al-Thani",
  'Jumada al-Ula', 'Jumada al-Akhirah', 'Rajab', "Sha'ban",
  'Ramadan', 'Shawwal', "Dhu al-Qi'dah", 'Dhu al-Hijjah'
];

/**
 * Returns formatted Hijri date string for the given Date and IANA timeZone.
 */
export function getHijriDate(date = new Date(), timeZone) {
  try {
    // Only the numbers are taken from the device: some Android phones name Islamic
    // month 7 "July" and add "BC", so the month is named here
    const parts = new Intl.DateTimeFormat('en-US-u-ca-islamic-umalqura-nu-latn', {
      timeZone,
      day: 'numeric',
      month: 'numeric',
      year: 'numeric'
    }).formatToParts(date);
    const value = (type) => parseInt(parts.find((p) => p.type === type)?.value, 10);
    const day = value('day');
    const month = value('month');
    const year = value('year') || value('relatedYear');
    // a device without the Islamic calendar answers with a Gregorian year
    if (day && HIJRI_MONTHS[month - 1] && year > 1300 && year < 1800) {
      return `${HIJRI_MONTHS[month - 1]} ${day}, ${year} AH`;
    }
  } catch {
    // Fallback below
  }
  return fallbackHijriDate(date);
}

function fallbackHijriDate(date) {
  let day = date.getDate();
  let month = date.getMonth() + 1;
  let year = date.getFullYear();
  if (month < 3) {
    year -= 1;
    month += 12;
  }
  const a = Math.floor(year / 100);
  const b = 2 - a + Math.floor(a / 4);
  const jd = Math.floor(365.25 * (year + 4716)) + Math.floor(30.6001 * (month + 1)) + day + b - 1524;
  const l = jd - 1948440 + 10632;
  const n = Math.floor((l - 1) / 10631);
  const l2 = l - 10631 * n + 354;
  const j =
    Math.floor((10985 - l2) / 5316) * Math.floor((50 * l2) / 17719) +
    Math.floor(l2 / 5670) * Math.floor((43 * l2) / 15238);
  const l3 =
    l2 -
    Math.floor((30 - j) / 15) * Math.floor((17719 * j) / 50) -
    Math.floor(j / 16) * Math.floor((15238 * j) / 43) +
    29;
  const hMonth = Math.floor((24 * l3) / 709);
  const hDay = l3 - Math.floor((709 * hMonth) / 24);
  const hYear = 30 * n + j - 30;
  return `${HIJRI_MONTHS[Math.max(0, Math.min(11, hMonth - 1))]} ${hDay}, ${hYear} AH`;
}

export function getGregorianDate(date = new Date(), timeZone) {
  try {
    return new Intl.DateTimeFormat('en-US', {
      timeZone,
      weekday: 'long',
      month: 'long',
      day: 'numeric',
      year: 'numeric'
    }).format(date);
  } catch {
    return date.toDateString();
  }
}

export function haversineKm(lat1, lng1, lat2, lng2) {
  const dLat = (lat2 - lat1) * D2R;
  const dLng = (lng2 - lng1) * D2R;
  const a =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(lat1 * D2R) * Math.cos(lat2 * D2R) * Math.sin(dLng / 2) ** 2;
  return 6371 * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
}

export function bearingDegrees(lat1, lng1, lat2, lng2) {
  const dLng = (lng2 - lng1) * D2R;
  const y = Math.sin(dLng) * Math.cos(lat2 * D2R);
  const x =
    Math.cos(lat1 * D2R) * Math.sin(lat2 * D2R) -
    Math.sin(lat1 * D2R) * Math.cos(lat2 * D2R) * Math.cos(dLng);
  return fixAngle(Math.atan2(y, x) * R2D);
}
