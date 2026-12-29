// Decides how prayer times follow the user from place to place. No DOM here, so it can be tested.
import { WORLD_CITIES } from './data/cities.js';

export const MOVE_KM = 3;

export function distanceKm(a, b) {
  const rad = Math.PI / 180;
  const h =
    Math.sin(((b.lat - a.lat) * rad) / 2) ** 2 +
    Math.cos(a.lat * rad) * Math.cos(b.lat * rad) * Math.sin(((b.lng - a.lng) * rad) / 2) ** 2;
  return 12742 * Math.asin(Math.min(1, Math.sqrt(h)));
}

export function nearestCity(place) {
  let city = WORLD_CITIES[0];
  let km = Infinity;
  for (const c of WORLD_CITIES) {
    const d = distanceKm(place, c);
    if (d < km) {
      km = d;
      city = c;
    }
  }
  return { city, km };
}

/** A saved state from before automatic location: keep a city the user had picked by hand. */
export function followsByDefault(saved, defaultName) {
  return !saved || saved.source === 'gps' || saved.name === defaultName;
}

/** The real time zone of a searched place; null when offline. */
export async function lookupTimeZone(lat, lng, fetchImpl = fetch) {
  try {
    const res = await fetchImpl(`https://api.open-meteo.com/v1/forecast?latitude=${lat}&longitude=${lng}&timezone=auto`, {
      signal: AbortSignal.timeout?.(8000)
    });
    const zone = (await res.json()).timezone;
    return zone && zone !== 'GMT' ? canonicalZone(zone) : null;
  } catch {
    return null;
  }
}

/** Older Android phones report some zones under their former names. */
export function canonicalZone(zone) {
  const renamed = { 'Asia/Calcutta': 'Asia/Kolkata', 'Asia/Katmandu': 'Asia/Kathmandu', 'Asia/Saigon': 'Asia/Ho_Chi_Minh', 'Europe/Kiev': 'Europe/Kyiv' };
  return renamed[zone] || zone;
}

/** Is the new fix far enough from the saved place to work the times out again? */
export function hasMoved(saved, fix, zone) {
  return saved.source !== 'gps' || saved.timeZone !== zone || distanceKm(saved, fix) >= MOVE_KM;
}

/**
 * The calculation method to use after a move. It changes only when the two places are served by
 * different methods, so a method the user chose by hand survives moving around one region.
 */
export function methodAfterMove(current, from, to, chosenByUser = false) {
  if (chosenByUser) return current;
  const before = nearestCity(from).city.method;
  const after = nearestCity(to).city.method;
  return after && after !== before ? after : current;
}
