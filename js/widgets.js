import { t as tr, isTamil } from './i18n.js';
// What the Android home screen widgets show. The app works it out a month ahead and hands it over;
// the widgets (native-android/) only draw it.
import {
  computePrayerTimes, getZonedParts, getTimeZoneOffsetHours, getHijriDate, getQiblaInfo
} from './prayer-calc.js';
import { getQuoteOfTheDay } from './views/home.js';
import { tasbihSummary } from './views/tasbih.js';

const PRAYERS = ['fajr', 'dhuhr', 'asr', 'maghrib', 'isha'];
const pad = (n) => String(n).padStart(2, '0');
const dayKey = (y, m, d) => `${y}-${pad(m)}-${pad(d)}`;

const translated = (summary) => ({ ...summary, label: tr(summary.label) });

export function buildWidgetData(state, now = new Date(), days = 30) {
  const { lat, lng, timeZone, name } = state.location;
  const today = getZonedParts(now, timeZone);
  const prayers = [];
  const calendar = [];
  for (let i = -1; i < days; i++) {
    const noon = new Date(Date.UTC(today.year, today.month - 1, today.day + i, 12));
    // local noon: 12:00 UTC is already tomorrow in New Zealand
    const local = new Date(noon.getTime() - (lng / 15) * 3600000);
    const [y, m, d] = [noon.getUTCFullYear(), noon.getUTCMonth() + 1, noon.getUTCDate()];
    const times = computePrayerTimes({ lat, lng, date: local, timeZone, ...state.prayerSettings });
    const offset = getTimeZoneOffsetHours(local, timeZone);
    for (const key of PRAYERS) {
      const t = times[key];
      if (!t) continue;
      const at = Date.UTC(y, m - 1, d + (t.afterMidnight ? 1 : 0), t.hour, t.minute) - offset * 3600000;
      if (i < 0 && at <= now.getTime()) continue;
      prayers.push({ at, day: dayKey(y, m, d), name: tr(t.label), time: tr(t.formatted12) });
    }
    if (i < 0) continue;
    const quote = getQuoteOfTheDay(new Date(y, m - 1, d));
    calendar.push({
      day: dayKey(y, m, d),
      hijri: tr(getHijriDate(local, timeZone)),
      arabic: quote.arabic || '',
      text: tr(quote.text),
      source: tr(quote.source)
    });
  }
  const qibla = getQiblaInfo(lat, lng);
  return {
    lang: isTamil() ? 'ta' : 'en',
    place: tr(name || ''),
    colours: state.widgetColours || {},
    prayers,
    days: calendar,
    qibla: { bearing: qibla.bearing, cardinal: qibla.cardinal, km: qibla.distanceKm, lat, lng },
    tasbih: translated(tasbihSummary(state.tasbih))
  };
}

/** Every alarm of the next days, for Android to ring even when the app is closed */
export function buildAlarms(state, now = new Date(), days = 30) {
  const { alarms } = state;
  if (!alarms?.masterEnabled) return [];
  const { lat, lng, timeZone, name } = state.location;
  const today = getZonedParts(now, timeZone);
  const pre = Number(alarms.preReminderMinutes || 0);
  const use24 = state.prayerSettings.timeFormat === '24';
  const list = [];
  for (let i = -1; i < days; i++) {
    const noon = new Date(Date.UTC(today.year, today.month - 1, today.day + i, 12));
    // local noon: 12:00 UTC is already tomorrow in New Zealand
    const local = new Date(noon.getTime() - (lng / 15) * 3600000);
    const times = computePrayerTimes({ lat, lng, date: local, timeZone, ...state.prayerSettings });
    const offset = getTimeZoneOffsetHours(local, timeZone);
    for (const [key, on] of Object.entries(alarms.prayers || {})) {
      const t = times[key];
      if (!on || !t) continue;
      const at = Date.UTC(noon.getUTCFullYear(), noon.getUTCMonth(), noon.getUTCDate() + (t.afterMidnight ? 1 : 0), t.hour, t.minute) - offset * 3600000;
      const text = `${name} • ${use24 ? t.formatted24 : t.formatted12}`;
      const title = key === 'sunrise' ? 'Sunrise' : `Time for ${t.label} prayer`;
      list.push({ at, key, title: tr(title), text: tr(text), sound: alarms.soundPreset, lang: isTamil() ? 'ta' : 'en' });
      if (pre > 0) list.push({ at: at - pre * 60000, key, title: tr(`${t.label} in ${pre} minutes`), text: tr(text), sound: 'soft-bell', lang: isTamil() ? 'ta' : 'en' });
    }
  }
  return list.filter((a) => a.at > now.getTime()).sort((a, b) => a.at - b.at);
}
