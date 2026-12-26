import type { CapacitorConfig } from '@capacitor/cli';

const config: CapacitorConfig = {
  // NOTE (owner): change appId to your own bundle ID if you have one
  // (e.g. from your Apple Developer account), before submitting to the App Store.
  appId: 'com.forge.app',
  appName: 'Forge',
  webDir: 'dist',
  server: {
    // No cleartext HTTP traffic; all API calls go over HTTPS.
    cleartext: false,
  },
};

export default config;
