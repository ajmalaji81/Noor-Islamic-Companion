// Puts the app's own Android code into the generated android/ project (which is not in git)
import fs from 'node:fs';

const root = new URL('../', import.meta.url);
const main = new URL('android/app/src/main/', root);

if (fs.existsSync(main)) {
  for (const file of fs.readdirSync(new URL('native-android/', root))) {
    if (!file.endsWith('.java')) continue;
    fs.copyFileSync(new URL(`native-android/${file}`, root), new URL(`java/com/noor/islamiccompanion/${file}`, main));
  }
  // widget layouts and descriptions
  fs.cpSync(new URL('native-android/res/', root), new URL('res/', main), { recursive: true });
  const previews = new URL('res/drawable-nodpi/', main);
  fs.mkdirSync(previews, { recursive: true });
  for (const name of ['next', 'day', 'quote', 'tasbih', 'qibla', 'mini']) {
    fs.copyFileSync(new URL(`icons/widgets/${name}-bare.png`, root), new URL(`widget_bare_${name}.png`, previews));
    fs.copyFileSync(new URL(`icons/widgets/${name}.png`, root), new URL(`widget_preview_${name}.png`, previews));
  }
  fs.copyFileSync(new URL('icons/widgets/kaaba.png', root), new URL('widget_kaaba.png', previews));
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
  const widgets = [['Next', 'Next Prayer'], ['Day', "Today's Prayers"], ['Quote', 'Daily Quote'], ['Tasbih', 'Tasbih Counter'], ['Qibla', 'Qibla Direction']];
  manifest = fs.readFileSync(manifestUrl, 'utf8');
  if (!manifest.includes('.WidgetNext')) {
    const receivers = widgets.map(([id, label]) => `        <receiver android:name=".Widget${id}" android:label="Noor: ${label}" android:exported="false">
            <intent-filter><action android:name="android.appwidget.action.APPWIDGET_UPDATE" /></intent-filter>
            <meta-data android:name="android.appwidget.provider" android:resource="@xml/widget_${id.toLowerCase()}_info" />
        </receiver>
`).join('');
    fs.writeFileSync(manifestUrl, manifest.replace('</application>', `${receivers}    </application>`));
  }
  // the widget's live compass: a short service, which Android stops after a few minutes at most
  manifest = fs.readFileSync(manifestUrl, 'utf8');
  if (!manifest.includes('WidgetCompassService')) {
    fs.writeFileSync(manifestUrl, manifest.replace('</application>', '    <service\n            android:name=".WidgetCompassService"\n            android:exported="false"\n            android:foregroundServiceType="shortService" />\n    </application>'));
  }
  manifest = fs.readFileSync(manifestUrl, 'utf8');
  if (!manifest.includes('.WidgetMini')) {
    fs.writeFileSync(manifestUrl, manifest.replace('</application>', `        <receiver android:name=".WidgetMini" android:label="Noor: Small compass" android:exported="false">
            <intent-filter><action android:name="android.appwidget.action.APPWIDGET_UPDATE" /></intent-filter>
            <meta-data android:name="android.appwidget.provider" android:resource="@xml/widget_mini_info" />
        </receiver>
    </application>`));
  }
  manifest = fs.readFileSync(manifestUrl, 'utf8');
  if (!manifest.includes('WidgetConfigActivity')) {
    fs.writeFileSync(manifestUrl, manifest.replace('</application>', `        <activity android:name=".WidgetConfigActivity" android:exported="true" android:theme="@android:style/Theme.DeviceDefault.Light.Dialog">
            <intent-filter><action android:name="android.appwidget.action.APPWIDGET_CONFIGURE" /></intent-filter>
        </activity>
    </application>`));
  }
  // prayer alarms: exact timing, notifications, and set again after a restart
  const addPermission = (name, extra = '') => {
    const text = fs.readFileSync(manifestUrl, 'utf8');
    if (!text.includes(`android.permission.${name}"`)) {
      fs.writeFileSync(manifestUrl, text.replace('</manifest>', `    <uses-permission android:name="android.permission.${name}"${extra} />\n</manifest>`));
    }
  };
  addPermission('POST_NOTIFICATIONS');
  addPermission('USE_EXACT_ALARM');
  addPermission('SCHEDULE_EXACT_ALARM', ' android:maxSdkVersion="32"');
  addPermission('RECEIVE_BOOT_COMPLETED');
  addPermission('WAKE_LOCK');
  // the 3D Qibla view
  addPermission('CAMERA');
  manifest = fs.readFileSync(manifestUrl, 'utf8');
  if (!manifest.includes('android.hardware.camera')) {
    fs.writeFileSync(manifestUrl, manifest.replace('</manifest>', '    <uses-feature android:name="android.hardware.camera" android:required="false" />\n</manifest>'));
  }
  // without these the app cannot read GPS and distances come from the chosen city's centre
  addPermission('ACCESS_COARSE_LOCATION');
  addPermission('ACCESS_FINE_LOCATION');
  // the app is laid out for an upright phone
  const activity = fs.readFileSync(manifestUrl, 'utf8');
  if (!activity.includes('android:screenOrientation')) {
    fs.writeFileSync(manifestUrl, activity.replace('android:name=".MainActivity"', 'android:name=".MainActivity"\n            android:screenOrientation="portrait"'));
  }
  manifest = fs.readFileSync(manifestUrl, 'utf8');
  if (!manifest.includes('NoorAlarmReceiver')) {
    fs.writeFileSync(manifestUrl, manifest.replace('</application>', `    <receiver android:name=".NoorAlarmReceiver" android:exported="false">
            <intent-filter>
                <action android:name="android.intent.action.BOOT_COMPLETED" />
                <action android:name="android.intent.action.MY_PACKAGE_REPLACED" />
                <action android:name="android.intent.action.TIME_SET" />
                <action android:name="android.intent.action.TIMEZONE_CHANGED" />
            </intent-filter>
        </receiver>
        <service android:name=".NoorAlarmService" android:exported="false" android:foregroundServiceType="mediaPlayback" />
    </application>`));
  }
  const { APP_VERSION, APP_VERSION_CODE } = await import('../js/version.js');
  const gradle = new URL('android/app/build.gradle', root);
  fs.writeFileSync(gradle, fs.readFileSync(gradle, 'utf8')
    .replace(/versionCode \d+/, `versionCode ${APP_VERSION_CODE}`)
    .replace(/versionName "[^"]*"/, `versionName "${APP_VERSION}"`));
  console.log(`Android native code in place, version ${APP_VERSION}`);
}
