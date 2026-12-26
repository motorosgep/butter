/**
 * Makes the Android build an Android TV app: listed on the TV's home screen, with a banner,
 * and installable on a device without a touch screen.
 */
const { AndroidConfig, withAndroidManifest, withDangerousMod } = require('expo/config-plugins');
const fs = require('node:fs');
const path = require('node:path');

const LEANBACK = 'android.intent.category.LEANBACK_LAUNCHER';

function withTvManifest(config) {
  return withAndroidManifest(config, (mod) => {
    const { manifest } = mod.modResults;
    const features = (manifest['uses-feature'] ??= []);
    for (const name of ['android.software.leanback', 'android.hardware.touchscreen']) {
      if (!features.some((f) => f.$['android:name'] === name)) features.push({ $: { 'android:name': name, 'android:required': 'false' } });
    }

    AndroidConfig.Manifest.getMainApplicationOrThrow(mod.modResults).$['android:banner'] = '@drawable/tv_banner';

    const activity = AndroidConfig.Manifest.getMainActivityOrThrow(mod.modResults);
    const launcher = activity['intent-filter']?.find((f) => f.category?.some((c) => c.$['android:name'] === 'android.intent.category.LAUNCHER'));
    if (!launcher) throw new Error('with-android-tv: the main activity has no LAUNCHER intent filter');
    if (!launcher.category.some((c) => c.$['android:name'] === LEANBACK)) launcher.category.push({ $: { 'android:name': LEANBACK } });
    return mod;
  });
}

function withTvBanner(config) {
  return withDangerousMod(config, [
    'android',
    (mod) => {
      // 320 x 180 px is the banner size Android TV asks for, at xhdpi.
      const dir = path.join(mod.modRequest.platformProjectRoot, 'app/src/main/res/drawable-xhdpi');
      fs.mkdirSync(dir, { recursive: true });
      fs.copyFileSync(path.join(mod.modRequest.projectRoot, 'assets/images/tv-banner.png'), path.join(dir, 'tv_banner.png'));
      return mod;
    },
  ]);
}

module.exports = (config) => withTvBanner(withTvManifest(config));
