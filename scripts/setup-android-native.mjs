// Puts the app's own Android code into the generated android/ project (which is not in git)
import fs from 'node:fs';

const root = new URL('../', import.meta.url);
const main = new URL('android/app/src/main/', root);

if (fs.existsSync(main)) {
  for (const file of fs.readdirSync(new URL('native-android/', root))) {
    fs.copyFileSync(new URL(`native-android/${file}`, root), new URL(`java/com/noor/islamiccompanion/${file}`, main));
  }
  const manifestUrl = new URL('AndroidManifest.xml', main);
  let manifest = fs.readFileSync(manifestUrl, 'utf8');
  if (!manifest.includes('NoorMediaService')) {
    manifest = manifest
      .replace('</application>', '    <service\n            android:name=".NoorMediaService"\n            android:exported="false"\n            android:foregroundServiceType="mediaPlayback" />\n    </application>')
      .replace('</manifest>', '    <uses-permission android:name="android.permission.FOREGROUND_SERVICE" />\n    <uses-permission android:name="android.permission.FOREGROUND_SERVICE_MEDIA_PLAYBACK" />\n</manifest>');
    fs.writeFileSync(manifestUrl, manifest);
  }
  // without this permission the web view ignores navigator.vibrate
  if (!manifest.includes('android.permission.VIBRATE')) {
    fs.writeFileSync(manifestUrl, fs.readFileSync(manifestUrl, 'utf8')
      .replace('</manifest>', '    <uses-permission android:name="android.permission.VIBRATE" />\n</manifest>'));
  }
  const { APP_VERSION, APP_VERSION_CODE } = await import('../js/version.js');
  const gradle = new URL('android/app/build.gradle', root);
  fs.writeFileSync(gradle, fs.readFileSync(gradle, 'utf8')
    .replace(/versionCode \d+/, `versionCode ${APP_VERSION_CODE}`)
    .replace(/versionName "[^"]*"/, `versionName "${APP_VERSION}"`));
  console.log(`Android native code in place, version ${APP_VERSION}`);
}
