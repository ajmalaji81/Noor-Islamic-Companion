// The newest APK is attached to the latest GitHub release under one fixed name,
// so this link never changes.
import { APP_VERSION } from './version.js';

const REPO = 'ajmalaji81/Noor-Islamic-Companion';
export const APK_URL = `https://github.com/${REPO}/releases/latest/download/Noor.apk`;

/** Is version a newer than version b? "1.10.0" is newer than "1.9.2". */
export function isNewer(a, b) {
  const parts = (v) => String(v).replace(/^v/i, '').split('.').map(Number);
  const [x, y] = [parts(a), parts(b)];
  for (let i = 0; i < 3; i++) {
    if ((x[i] || 0) !== (y[i] || 0)) return (x[i] || 0) > (y[i] || 0);
  }
  return false;
}

const LATER_MS = 24 * 60 * 60 * 1000;

/** "Later" silences that version for a day; a still newer one is offered at once. */
export function shouldOffer(version, later, now = Date.now()) {
  return !later || later.version !== version || now - later.at >= LATER_MS;
}

export async function checkForUpdate(fetchImpl = fetch) {
  try {
    const res = await fetchImpl(`https://api.github.com/repos/${REPO}/releases/latest`, { cache: 'no-store' });
    if (res.status === 404) return { message: 'No download has been published yet.' };
    const { tag_name: tag } = await res.json();
    if (!tag) throw new Error('no release');
    const version = tag.replace(/^v/i, '');
    return isNewer(version, APP_VERSION)
      ? { download: true, version, message: `New version ${version} is available. Downloading… open the file to install it.` }
      : { message: `You have the latest version: ${APP_VERSION}.` };
  } catch {
    return { failed: true, message: 'Could not check. Connect to the internet and try again.' };
  }
}
