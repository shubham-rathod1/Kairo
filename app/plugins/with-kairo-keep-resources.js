// Release builds shrink unused Android resources (expo-build-properties enableShrinkResourcesInReleaseBuilds).
// The shrinker only sees names used from Java/Kotlin, but some of ours are looked up by name at runtime:
// - images, fonts and sounds from the JS bundle (React Native turns assets/exercises/x.webp into @drawable/assets_exercises_x)
// - the notification tones expo-notifications copies to res/raw (channels name them in JS, see src/lib/tones.ts)
// This keep file marks all of them as used, so nothing the app needs is dropped.
const fs = require('fs');
const path = require('path');
const { withDangerousMod } = require('expo/config-plugins');

const KEEP = [
  '@drawable/assets_*', '@drawable/node_modules_*', '@drawable/src_*',
  '@raw/assets_*', '@raw/node_modules_*', '@raw/src_*',
  '@raw/kairo_alarm', '@raw/moon_box', '@raw/kairo_ca',
];

const XML = `<?xml version="1.0" encoding="utf-8"?>
<resources xmlns:tools="http://schemas.android.com/tools"
    tools:keep="${KEEP.join(',')}" />
`;

module.exports = function withKairoKeepResources(config) {
  return withDangerousMod(config, [
    'android',
    async (cfg) => {
      const raw = path.join(cfg.modRequest.platformProjectRoot, 'app/src/main/res/raw');
      fs.mkdirSync(raw, { recursive: true });
      fs.writeFileSync(path.join(raw, 'kairo_keep.xml'), XML);
      return cfg;
    },
  ]);
};
