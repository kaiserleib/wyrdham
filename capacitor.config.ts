import type { CapacitorConfig } from '@capacitor/cli';

const config: CapacitorConfig = {
  // Published under 302 Comedy LLC. This id is permanent once a build is uploaded.
  appId: 'com.comedy302.wyrdham',
  appName: 'Wyrdham',
  webDir: 'dist',
  backgroundColor: '#382818',
  // Nothing is sold, so the purchases plugin (StoreKit / Play Billing) stays out of the
  // native projects: add it back here on the day the app sells something.
  includePlugins: [
    '@capacitor/app',
    '@capacitor/haptics',
    '@capacitor/preferences',
    '@capacitor/screen-orientation',
  ],
  ios: {
    // The game handles safe areas itself through env(safe-area-inset-*).
    contentInset: 'never',
  },
  plugins: {
    SystemBars: {
      hidden: true,
      style: 'DARK',
      insetsHandling: 'css',
      initialViewportFitValueHint: 'cover',
    },
  },
};

export default config;
