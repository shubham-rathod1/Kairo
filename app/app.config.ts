import type { ConfigContext, ExpoConfig } from 'expo/config';

/**
 * app.json is the production app and is returned untouched unless APP_VARIANT=dev (set in eas.json for the
 * test builds). Dev is a separate app on the phone, so it can sit next to the Play build: its own name,
 * package, link scheme and icon. Any other value stops, so a typo can't quietly make a production app.
 */
export default ({ config }: ConfigContext): ExpoConfig => {
  const prod = config as ExpoConfig;
  const variant = process.env.APP_VARIANT;
  if (!variant || variant === 'production') return prod;
  if (variant !== 'dev') throw new Error(`Unknown APP_VARIANT "${variant}": use "dev", or leave it unset for production.`);

  return {
    ...prod,
    name: 'Kairo Dev',
    scheme: 'kairo-dev',
    icon: './assets/images/icon-dev.png',
    ios: { ...prod.ios, icon: './assets/images/icon-dev.png', bundleIdentifier: 'com.nitara.kairo.dev' },
    android: {
      ...prod.android,
      package: 'com.nitara.kairo.dev',
      adaptiveIcon: {
        backgroundColor: '#EDB158',
        foregroundImage: './assets/images/android-icon-foreground-dev.png',
        monochromeImage: './assets/images/android-icon-monochrome-dev.png',
      },
    },
  };
};
